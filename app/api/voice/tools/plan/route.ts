import { isBolnaRequest } from "@/lib/bolna";
import { fail, readJson } from "@/lib/http";
import { buildPlan, codeChoice, demoPlanRider, planBasics, type PlanRider } from "@/lib/plan";
import { RIDERS } from "@/lib/riders";
import { askFor, planForVoice, riderFromVoice, riderToolSchema, said } from "@/lib/voice";

// Voice agent tool: "plan_a_ride". Uses the same rules as "Plan a ride" in
// chat (lib/plan.ts): a shared free time, the slower rider's pace, a shorter
// ride with a beginner, and safety notes from code. On a call we use the
// plain-code plan, so the rider isn't left waiting for a second AI.
export async function POST(request: Request) {
  if (!isBolnaRequest(request)) return fail(401, "Not allowed.");
  const body = riderToolSchema.safeParse(await readJson(request));
  if (!body.success) return fail(400, "Some of the rider's details were too long.");

  const result = riderFromVoice(body.data);
  if (!result.ok) return Response.json(askFor(result.missing));
  const me = result.rider;

  // A buddy from find_riding_buddies (by id or name), or a solo ride.
  const wanted = said(body.data.buddy)?.toLowerCase();
  const buddy = wanted ? RIDERS.find((r) => r.id === wanted || r.name.toLowerCase() === wanted) : undefined;
  if (wanted && !buddy) {
    return Response.json({
      ok: false,
      say: "That buddy isn't one of Ride Buddy's riders. Plan a solo ride instead, or find riding buddies first.",
    });
  }
  const partner: PlanRider = buddy ? demoPlanRider(buddy) : { ...me };

  const basics = planBasics(me, partner);
  if (!basics.ok) return Response.json({ ok: false, say: basics.error });
  const plan = buildPlan(basics.basics, codeChoice(me, partner, basics.basics), "code");
  return Response.json(planForVoice(plan, buddy?.name ?? null));
}
