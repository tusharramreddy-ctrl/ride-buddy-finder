import { fail, readJson } from "@/lib/http";
import { mintWebCallSession, voiceConfig, VoiceUnavailableError } from "@/lib/bolna";
import { voiceSessionSchema, voiceUserData } from "@/lib/voice";

// Starts a "Talk to Ride Buddy" web call. The browser's Bolna SDK posts here;
// we ask Bolna for a one-time call session with our secret key and pass it
// back unchanged. The rider's profile goes along as prompt variables.
export async function POST(request: Request) {
  // Only our own pages may start calls (each minute costs credit).
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let sameOrigin = false;
  try {
    sameOrigin = !!origin && !!host && new URL(origin).host === host;
  } catch {}
  if (!sameOrigin) return fail(403, "Voice calls can only be started from the Ride Buddy app.");

  if (!voiceConfig()) {
    console.error("BOLNA_API_KEY or BOLNA_AGENT_ID is not set, so voice calls are switched off.");
    return fail(503, "Talking to Ride Buddy isn't set up yet. You can still type your question.");
  }

  const body = voiceSessionSchema.safeParse(await readJson(request));
  if (!body.success) return fail(400, "Something about this call request looks wrong. Please reload and try again.");

  try {
    const result = await mintWebCallSession(voiceUserData(body.data.user_data));
    if (result.ok) return Response.json(result.session);
    if (result.status === 429) {
      // The SDK reads `scope` from a 429 to tell which call limit was hit.
      const scope = (result.body as { scope?: unknown } | null)?.scope;
      return Response.json(
        { error: "Ride Buddy is on too many calls right now. Please try again in a minute.", ...(typeof scope === "string" ? { scope } : {}) },
        { status: 429 },
      );
    }
    return fail(502, "Ride Buddy couldn't pick up right now. Please try again in a little while.");
  } catch (error) {
    if (!(error instanceof VoiceUnavailableError)) throw error;
    return fail(503, "Ride Buddy's voice service can't be reached right now. Please try again in a little while.");
  }
}
