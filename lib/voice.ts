import { z } from "zod";
import {
  AREAS,
  BIKE_TYPES,
  CHARACTERS,
  CHARACTER_IDS,
  LEVELS,
  SLOT_IDS,
  slotLabel,
  type Area,
  type BikeType,
  type CharacterId,
  type Level,
  type SlotId,
} from "./constants";
import { formatClock, type PlanRider, type RidePlan } from "./plan";

// Shared pieces of the "Talk to Ride Buddy" voice agent (built on Bolna).
// The agent hears the rider, and when it needs facts it calls our tool
// routes in app/api/voice/tools. Those routes reuse the same code as the app:
// the Pinecone knowledge base, ride planning and matching. This file holds the
// parts with no secrets: reading what the agent sends, and shaping replies
// the agent can read out loud.

// ---------- What the agent sends ----------

// Bolna fills each tool's fields from the conversation. Every field is a
// string, and one the agent couldn't fill may arrive empty, as "unknown", or
// as the untouched template ("%(area)s"), so all of them are optional here.
const field = z.string().max(300).optional();

export const knowledgeToolSchema = z.object({ question: z.string().trim().min(2).max(500) });

export const riderToolSchema = z.object({
  name: field,
  level: field,
  area: field,
  free_times: field,
  style: field,
  bike_type: field,
  women_only: field,
  gender: field,
  buddy: field,
});
export type RiderToolInput = z.infer<typeof riderToolSchema>;

// The rider's profile, sent from the browser when a web call starts. It is
// passed to Bolna as prompt variables, so the agent knows who it's talking to.
export const voiceSessionSchema = z.object({
  user_data: z
    .object({
      name: z.string().max(80).optional(),
      level: z.string().max(40).optional(),
      area: z.string().max(40).optional(),
      style: z.string().max(40).optional(),
      free_times: z.string().max(200).optional(),
      bike: z.string().max(80).optional(),
    })
    .default({}),
});
export type VoiceRider = z.infer<typeof voiceSessionSchema>["user_data"];

// ---------- Reading loose spoken values ----------

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

// Empty, "unknown" or an unfilled template all mean "not said".
export function said(value: string | undefined): string | null {
  const v = value?.trim() ?? "";
  if (!v || v.includes("%(") || /^(unknown|none|null|n\/?a|not (sure|known|given|set)|-)$/i.test(v)) return null;
  return v;
}

export function parseLevel(value: string | undefined): Level | null {
  const v = said(value)?.toLowerCase();
  if (!v) return null;
  if (/advanc|expert|experienced|pro\b/.test(v)) return "Advanced";
  if (/intermediate|medium|some experience|average/.test(v)) return "Intermediate";
  if (/beginner|new|novice|learn|first/.test(v)) return "Beginner";
  return LEVELS.find((l) => l.toLowerCase() === v) ?? null;
}

export function parseArea(value: string | undefined): Area | null {
  const v = said(value);
  if (!v) return null;
  const n = norm(v);
  if (n.length < 2) return null;
  if (/^(ecity|electroniccity)/.test(n)) return "Electronic City";
  return AREAS.find((a) => norm(a) === n) ?? AREAS.find((a) => norm(a).startsWith(n) || n.includes(norm(a))) ?? null;
}

// "weekend mornings and weekday evenings", "Saturday morning", "weekends",
// "anytime" or the slot ids themselves.
export function parseSlots(value: string | undefined): SlotId[] {
  const v = said(value)?.toLowerCase();
  if (!v) return [];
  if (/\b(any ?time|whenever|always|all)\b/.test(v)) return [...SLOT_IDS];
  const found = new Set<SlotId>();
  for (const part of v.split(/,|;|\band\b|\bor\b|&|\//)) {
    const id = SLOT_IDS.find((s) => part.includes(s));
    if (id) {
      found.add(id);
      continue;
    }
    const weekend = /weekend|saturday|sunday|\bsat\b|\bsun\b/.test(part);
    const weekday = /weekday|week day|monday|tuesday|wednesday|thursday|friday|before work|after work|work ?days?/.test(part);
    const early = /morning|early|sunrise|before work|\bam\b/.test(part);
    const late = /afternoon|noon|lunch|evening|after work|sunset|night|\bpm\b/.test(part);
    // No time of day said: count the whole day.
    const mornings = early || !late;
    const laters = late || !early;
    if (weekend) {
      if (mornings) found.add("weekend-mornings");
      if (laters) found.add("weekend-afternoons");
    }
    if (weekday) {
      if (mornings) found.add("weekday-mornings");
      if (laters) found.add("weekday-evenings");
    }
  }
  return SLOT_IDS.filter((s) => found.has(s));
}

const STYLE_WORDS: [RegExp, CharacterId][] = [
  [/carv|twist|spirit|\bfast\b|sport|corner/, "carver"],
  [/explor|tour|adventur|long|trail|off ?road/, "explorer"],
  [/social|group|breakfast|chai|friends/, "social"],
  [/cruis|scenic|relax|easy|chill|slow/, "cruiser"],
];

export function parseStyle(value: string | undefined): CharacterId | null {
  const v = said(value)?.toLowerCase();
  if (!v) return null;
  return CHARACTER_IDS.find((c) => c === v) ?? STYLE_WORDS.find(([re]) => re.test(v))?.[1] ?? null;
}

export function parseBikeType(value: string | undefined): BikeType | null {
  const v = said(value)?.toLowerCase();
  if (!v) return null;
  return BIKE_TYPES.find((t) => v.includes(t.toLowerCase())) ?? null;
}

export function parseYes(value: string | undefined): boolean {
  return /^(yes|yeah|yep|true|y|haan|ha|sure)\b/i.test(said(value) ?? "");
}

// ---------- The rider, from what the agent sent ----------

export type VoiceRiderResult =
  | { ok: true; rider: PlanRider; style: CharacterId | null }
  | { ok: false; missing: string[] };

// Ride planning and matching need the rider's level, area and free times.
// When one is missing the agent is told exactly what to ask for.
export function riderFromVoice(input: RiderToolInput): VoiceRiderResult {
  const level = parseLevel(input.level);
  const area = parseArea(input.area);
  const availability = parseSlots(input.free_times);
  const missing: string[] = [];
  if (!level) missing.push("their riding level (beginner, intermediate or advanced)");
  if (!area) missing.push(`which Bengaluru area they ride from (one of: ${AREAS.join(", ")})`);
  if (!availability.length) missing.push("when they're free to ride (weekday mornings or evenings, weekend mornings or afternoons)");
  if (!level || !area || !availability.length) return { ok: false, missing };
  const style = parseStyle(input.style);
  const name = said(input.name)?.slice(0, 40) ?? "Rider";
  return {
    ok: true,
    rider: { name: name.length >= 2 ? name : "Rider", level, style, area, availability, bikeType: parseBikeType(input.bike_type) },
    style,
  };
}

export function askFor(missing: string[]): { ok: false; need: string[]; say: string } {
  return { ok: false, need: missing, say: `Before I can do that, ask the rider for ${missing.join("; and ")}. Then try again.` };
}

// ---------- Replies the agent reads out ----------

// Passages from the knowledge base, kept short: the agent's model reads every
// word, and a voice reply has to come back quickly.
export const VOICE_PASSAGES = 3;
export const VOICE_PASSAGE_CHARS = 1500;

export function clipForVoice(text: string, max = VOICE_PASSAGE_CHARS): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

const PACE_WORDS = { relaxed: "relaxed", moderate: "moderate", spirited: "spirited" } as const;

// A ride plan as a few short sentences, plus the safety notes from code.
export function planForVoice(plan: RidePlan, buddyName: string | null) {
  const d = plan.destination;
  const parts = [
    `${buddyName ? `A ride with ${buddyName}` : "A ride"} to ${d.name}, about ${d.km} km each way: ${d.road}.`,
    `Go on ${plan.when}, starting around ${formatClock(plan.startTime)}.`,
    `Meet ${/^(between|a spot)/.test(plan.meetArea) ? plan.meetArea : `in ${plan.meetArea}`}, and ride at a ${PACE_WORDS[plan.pace]} pace.`,
    `Plan a stop: ${plan.stops}`,
    plan.backup ? `If that doesn't work out, ${plan.backup.name} is a good backup (about ${plan.backup.km} km).` : "",
  ];
  return {
    ok: true as const,
    say: parts.filter(Boolean).join(" "),
    safety: plan.safety,
    destination: d.name,
    km_each_way: d.km,
    start_time: formatClock(plan.startTime),
    when: plan.when,
    map_link: plan.routeUrl ?? plan.destinationUrl,
  };
}

// The prompt variables sent to Bolna for a web call. Every value is plain,
// short text (no braces or new lines), so it can't change the prompt's shape.
export function voiceUserData(rider: VoiceRider): Record<string, string> {
  const clean = (v: string | undefined, max: number) => {
    const s = (v ?? "").replace(/[{}\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
    return s || "unknown";
  };
  const style = parseStyle(rider.style);
  return {
    rider_name: clean(rider.name, 40),
    rider_level: clean(rider.level, 20),
    rider_area: clean(rider.area, 30),
    rider_style: style ? `${CHARACTERS[style].name} (${CHARACTERS[style].short})` : "unknown",
    rider_free_times: clean(rider.free_times, 120),
    rider_bike: clean(rider.bike, 60),
    call_source: "app",
  };
}

export function slotsForVoice(slots: SlotId[]): string {
  return slots.map((s) => slotLabel(s).toLowerCase()).join(", ");
}
