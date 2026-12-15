import { isBolnaRequest } from "@/lib/bolna";
import { rankByCode, shortlist } from "@/lib/filters";
import { fail, readJson } from "@/lib/http";
import { buildMatches } from "@/lib/matching";
import { riderBike, RIDERS } from "@/lib/riders";
import { CHARACTERS } from "@/lib/constants";
import type { MatchPrefs } from "@/lib/prefs";
import { askFor, parseYes, riderFromVoice, riderToolSchema, slotsForVoice } from "@/lib/voice";

// Voice agent tool: "find_riding_buddies". The same plain-code matching as the
// Find page (hard filters for time, area, safety and women-only, then the
// code ranking), without the AI ranking step, so the answer comes back fast.
export async function POST(request: Request) {
  if (!isBolnaRequest(request)) return fail(401, "Not allowed.");
  const body = riderToolSchema.safeParse(await readJson(request));
  if (!body.success) return fail(400, "Some of the rider's details were too long.");

  const result = riderFromVoice(body.data);
  if (!result.ok) return Response.json(askFor(result.missing));
  const { rider } = result;

  const prefs: MatchPrefs = {
    name: rider.name,
    level: rider.level,
    bike: null,
    area: rider.area!,
    availability: rider.availability,
    // Matching needs a style; an unknown one counts as a relaxed cruiser.
    style: result.style ?? "cruiser",
    gender: body.data.gender && /^(woman|female|girl|lady)/i.test(body.data.gender.trim()) ? "woman" : null,
    womenOnly: parseYes(body.data.women_only),
  };

  const candidates = rankByCode(prefs, shortlist(prefs, RIDERS)).slice(0, 10);
  const matches = buildMatches(prefs, candidates, null);
  if (!matches.length) {
    return Response.json({
      ok: true,
      matches: [],
      say: `None of Ride Buddy's demo riders fit ${rider.area} and ${slotsForVoice(rider.availability)} right now. Suggest a nearby area or more free times.`,
    });
  }
  return Response.json({
    ok: true,
    note: "These are demo riders (fictional examples). The rider can see their profiles on the Find page and message them in the app.",
    matches: matches.map((m) => ({
      buddy_id: m.rider.id,
      name: m.rider.name,
      level: m.rider.level,
      area: m.rider.area,
      style: CHARACTERS[m.rider.character].name,
      bike: riderBike(m.rider).label,
      why: m.reason,
    })),
  });
}
