import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// Talking to Bolna (bolna.ai), which runs the "Talk to Ride Buddy" voice agent.
// This file only runs on the server, so BOLNA_API_KEY and BOLNA_TOOL_SECRET
// never reach the browser.

const API = "https://api.bolna.ai";

export class VoiceUnavailableError extends Error {}

function env(name: string): string | null {
  return process.env[name]?.trim() || null;
}

// What a web call needs: the account key and the agent to talk to.
export function voiceConfig(): { apiKey: string; agentId: string } | null {
  const apiKey = env("BOLNA_API_KEY");
  const agentId = env("BOLNA_AGENT_ID");
  if (!apiKey || !agentId) return null;
  return { apiKey, agentId };
}

// Bolna's agent calls our tool routes with "Authorization: Bearer <BOLNA_TOOL_SECRET>"
// (set as the tools' api_token by scripts/bolna-agent.mjs). Anyone else is turned away.
export function isBolnaRequest(request: Request): boolean {
  const secret = env("BOLNA_TOOL_SECRET");
  if (!secret) {
    console.error("BOLNA_TOOL_SECRET is not set, so the voice agent's tools are switched off.");
    return false;
  }
  const sent = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  // Compare fixed-length hashes, so the check takes the same time whatever was sent.
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(sent), digest(secret));
}

export type MintResult =
  | { ok: true; session: unknown }
  | { ok: false; status: number; body: unknown };

// Asks Bolna for a one-time web call session (SIP login details that last about
// two minutes). The browser SDK uses it to connect; the API key stays here.
// The docs name the endpoint /web-call/session and the SDK names
// /web-call/freeswitch-session, so the second is tried if the first is missing.
export async function mintWebCallSession(userData: Record<string, string>): Promise<MintResult> {
  const config = voiceConfig();
  if (!config) throw new VoiceUnavailableError("BOLNA_API_KEY or BOLNA_AGENT_ID is not set");
  const body = JSON.stringify({ agent_id: config.agentId, user_data: userData });

  for (const path of ["/web-call/session", "/web-call/freeswitch-session"]) {
    let res: Response;
    try {
      res = await fetch(`${API}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      console.error("Bolna web call session failed:", error instanceof Error ? error.message : error);
      throw new VoiceUnavailableError("Bolna could not be reached");
    }
    if (res.status === 404 && path === "/web-call/session") continue;
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true, session: json };
    // Log the status and message only, never the request (it holds the key).
    console.error(`Bolna error ${res.status} on ${path}:`, JSON.stringify(json)?.slice(0, 300));
    return { ok: false, status: res.status, body: json };
  }
  throw new VoiceUnavailableError("Bolna has no web call session endpoint");
}
