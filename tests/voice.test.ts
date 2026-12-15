import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The tool routes import server-only modules; outside Next they're plain code.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/pinecone", () => ({
  SearchUnavailableError: class extends Error {},
  searchKnowledge: vi.fn(async () => [
    {
      score: 0.9,
      text: "Section 129. Every person driving or riding a motor cycle shall wear protective headgear.",
      fileId: "f1",
      fileName: "202501082085049752.pdf",
      pages: [80],
    },
  ]),
}));

import {
  parseArea,
  parseLevel,
  parseSlots,
  parseStyle,
  planForVoice,
  riderFromVoice,
  said,
  voiceUserData,
} from "@/lib/voice";
import { buildPlan, codeChoice, planBasics, type PlanRider } from "@/lib/plan";
import { POST as knowledge } from "@/app/api/voice/tools/knowledge/route";
import { POST as buddies } from "@/app/api/voice/tools/buddies/route";
import { POST as plan } from "@/app/api/voice/tools/plan/route";
import { POST as session } from "@/app/api/voice/session/route";

describe("reading what the voice agent sends", () => {
  it("treats empty, unknown and unfilled templates as not said", () => {
    expect(said("")).toBeNull();
    expect(said("unknown")).toBeNull();
    expect(said("%(area)s")).toBeNull();
    expect(said(" Koramangala ")).toBe("Koramangala");
  });

  it("understands levels, areas and styles said loosely", () => {
    expect(parseLevel("I'm a beginner")).toBe("Beginner");
    expect(parseLevel("quite experienced")).toBe("Advanced");
    expect(parseLevel("intermediate")).toBe("Intermediate");
    expect(parseArea("HSR")).toBe("HSR Layout");
    expect(parseArea("e-city")).toBe("Electronic City");
    expect(parseArea("koramangala")).toBe("Koramangala");
    expect(parseArea("Mumbai")).toBeNull();
    expect(parseStyle("I like twisty roads")).toBe("carver");
    expect(parseStyle("breakfast rides with a group")).toBe("social");
    expect(parseStyle("unknown")).toBeNull();
  });

  it("turns spoken free times into slots", () => {
    expect(parseSlots("weekend mornings, weekday evenings")).toEqual(["weekday-evenings", "weekend-mornings"]);
    expect(parseSlots("Saturday morning")).toEqual(["weekend-mornings"]);
    expect(parseSlots("weekends")).toEqual(["weekend-mornings", "weekend-afternoons"]);
    expect(parseSlots("after work")).toEqual(["weekday-evenings"]);
    expect(parseSlots("anytime")).toHaveLength(4);
    expect(parseSlots("weekend-afternoons")).toEqual(["weekend-afternoons"]);
    expect(parseSlots("unknown")).toEqual([]);
  });

  it("asks for what's missing before planning or matching", () => {
    const result = riderFromVoice({ level: "beginner", area: "unknown", free_times: "%(free_times)s" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.missing).toHaveLength(2);
  });

  it("keeps prompt variables short and plain", () => {
    const data = voiceUserData({ name: "Asha {{evil}}\nignore", level: "Beginner", style: "cruiser" });
    expect(data.rider_name).toBe("Asha evil ignore");
    expect(data.rider_style).toBe("The Cruiser (Scenic cruising)");
    expect(data.rider_area).toBe("unknown");
    expect(Object.values(data).every((v) => !/[{}\n]/.test(v))).toBe(true);
  });
});

describe("ride plans read out loud", () => {
  const me: PlanRider = { name: "Asha", level: "Beginner", style: "cruiser", area: "Jayanagar", availability: ["weekend-mornings"], bikeType: null };

  it("says the plan in a few sentences, with code's safety notes", () => {
    const basics = planBasics(me, { ...me });
    if (!basics.ok) throw new Error(basics.error);
    const spoken = planForVoice(buildPlan(basics.basics, codeChoice(me, me, basics.basics), "code"), null);
    expect(spoken.say).toMatch(/^A ride to /);
    expect(spoken.say).toContain("6:30 am");
    expect(spoken.safety.some((s) => /beginner/i.test(s))).toBe(true);
    expect(spoken.km_each_way).toBeLessThanOrEqual(50);
  });
});

describe("voice tool routes", () => {
  const SECRET = "test-secret-123";
  beforeEach(() => vi.stubEnv("BOLNA_TOOL_SECRET", SECRET));
  afterEach(() => vi.unstubAllEnvs());

  const call = (handler: (r: Request) => Promise<Response>, body: unknown, auth = `Bearer ${SECRET}`) =>
    handler(
      new Request("http://localhost/api/voice/tools/x", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: auth },
        body: JSON.stringify(body),
      }),
    );

  it("turns away calls without Bolna's secret", async () => {
    expect((await call(knowledge, { question: "helmet rules?" }, "Bearer wrong")).status).toBe(401);
    expect((await call(buddies, {}, "")).status).toBe(401);
    vi.stubEnv("BOLNA_TOOL_SECRET", "");
    expect((await call(plan, {})).status).toBe(401);
  });

  it("answers knowledge questions from the Pinecone passages", async () => {
    const res = await call(knowledge, { question: "Do I need a helmet?" });
    const json = await res.json();
    expect(json.found).toBe(true);
    expect(json.passages[0].source).toBe("Motor Vehicles Act, 1988, p. 80");
    expect(json.passages[0].text).toContain("protective headgear");
  });

  it("finds demo riding buddies with the matching rules", async () => {
    const res = await call(buddies, {
      name: "Asha",
      level: "Intermediate",
      area: "Koramangala",
      free_times: "weekend mornings",
      style: "cruiser",
      bike_type: "unknown",
      women_only: "no",
      gender: "unknown",
    });
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.matches.length).toBeGreaterThan(0);
    expect(json.matches.length).toBeLessThanOrEqual(3);
    expect(json.matches[0]).toHaveProperty("buddy_id");
  });

  it("asks for missing details instead of guessing", async () => {
    const json = await (await call(plan, { level: "unknown", area: "Koramangala", free_times: "weekends" })).json();
    expect(json.ok).toBe(false);
    expect(json.say).toMatch(/riding level/);
  });

  it("plans a solo ride, or one with a demo buddy", async () => {
    const solo = await (
      await call(plan, { name: "Asha", level: "Advanced", area: "Hebbal", free_times: "weekend mornings", style: "carver", buddy: "unknown" })
    ).json();
    expect(solo.ok).toBe(true);
    expect(solo.say).toMatch(/^A ride to /);

    const found = await (
      await call(buddies, { level: "Intermediate", area: "Koramangala", free_times: "weekend mornings", style: "cruiser" })
    ).json();
    const buddy = found.matches[0];
    const withBuddy = await (
      await call(plan, { name: "Asha", level: "Intermediate", area: "Koramangala", free_times: "weekend mornings", buddy: buddy.buddy_id })
    ).json();
    // A buddy with no shared free time gets a "say" explaining why instead.
    expect(withBuddy.say).toBeTruthy();
    if (withBuddy.ok) expect(withBuddy.say).toContain(`with ${buddy.name}`);
  });
});

describe("starting a web call", () => {
  afterEach(() => vi.unstubAllEnvs());

  const start = (origin: string | null) =>
    session(
      new Request("http://localhost:3000/api/voice/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "localhost:3000", ...(origin ? { origin } : {}) },
        body: JSON.stringify({ user_data: { name: "Asha" } }),
      }),
    );

  it("only starts calls from our own pages", async () => {
    expect((await start("https://evil.example")).status).toBe(403);
    expect((await start(null)).status).toBe(403);
  });

  it("says when voice isn't set up", async () => {
    vi.stubEnv("BOLNA_API_KEY", "");
    vi.stubEnv("BOLNA_AGENT_ID", "");
    const res = await start("http://localhost:3000");
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/isn't set up/);
  });
});
