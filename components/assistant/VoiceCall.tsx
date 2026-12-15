"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff } from "lucide-react";
import type { BolnaWebCall, CallError } from "@bolna/web-call";
import { slotLabel } from "@/lib/constants";
import { bikeInfo } from "@/lib/bikes";
import { useStore } from "@/lib/store";
import type { VoiceRider } from "@/lib/voice";
import { Button, ErrorMessage } from "../ui";

type Status = "idle" | "connecting" | "active" | "ended";

const EXAMPLES = [
  "What's the fine for riding without a helmet?",
  "Plan me a weekend ride",
  "Find me someone to ride with",
];

// Turns the SDK's error codes into something a rider can act on.
function errorText(error: CallError): string {
  switch (error.code) {
    case "microphone_denied":
      return "Ride Buddy needs your microphone. Allow it in your browser's site settings, then try again.";
    case "at_capacity":
      return "Ride Buddy is on too many calls right now. Please try again in a minute.";
    case "connect_failed":
      return "We couldn't connect the call. Check your internet connection and try again.";
    case "call_rejected":
      return "Ride Buddy couldn't take the call. Please try again in a little while.";
    case "autoplay_blocked":
      return "Your browser blocked the call's sound. Tap the button again to start.";
    case "already_active":
      return "You're already on a call with Ride Buddy.";
    default:
      // A message from our own session route is already written for riders.
      return error.message && !/HTTP|shape|session/i.test(error.message)
        ? error.message
        : "Ride Buddy couldn't pick up right now. Please try again in a little while.";
  }
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// "Talk to Ride Buddy": a voice call in the browser with the Bolna voice agent.
// Our server starts the call (app/api/voice/session) so the Bolna key stays
// secret, and passes the rider's profile along so the agent knows them.
// Unmounting (closing the panel) hangs up.
export function VoiceCall() {
  const { state } = useStore();
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const call = useRef<BolnaWebCall | null>(null);

  useEffect(() => {
    // Fetch the calling library early, so the click that starts a call
    // still counts as the rider's own action when audio begins.
    void import("@bolna/web-call");
    return () => void call.current?.stop();
  }, []);

  useEffect(() => {
    if (status !== "active") return;
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  function rider(): VoiceRider {
    const me = state.me;
    if (!me) return {};
    const bike = state.garage.find((b) => b.primary) ?? state.garage[0];
    return {
      name: me.displayName,
      level: me.level,
      area: me.region ?? undefined,
      style: me.style ?? undefined,
      free_times: me.availability.map((s) => slotLabel(s).toLowerCase()).join(", ") || undefined,
      bike: bike ? `${bikeInfo(bike.bike).label} (${bikeInfo(bike.bike).type})` : undefined,
    };
  }

  async function start() {
    setError("");
    setMuted(false);
    setSeconds(0);
    setLevel(0);
    setStatus("connecting");
    // Loaded on first use: the calling library is only needed once a rider talks.
    const { BolnaWebCall } = await import("@bolna/web-call");
    const c = new BolnaWebCall({
      getSession: async () => {
        const res = await fetch("/api/voice/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_data: rider() }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json) throw new Error(json?.error ?? "Ride Buddy couldn't pick up right now. Please try again in a little while.");
        return json;
      },
    });
    c.on("call-start", () => setStatus("active"));
    c.on("volume-level", (v) => setLevel(v));
    c.on("call-end", () => {
      // "Call ended" only after a call that connected; a failed start goes back to the start.
      setStatus((s) => (s === "active" ? "ended" : "idle"));
      setLevel(0);
    });
    c.on("error", (e) => setError(errorText(e)));
    call.current = c;
    try {
      await c.start();
    } catch {
      // The "error" event has usually said what went wrong already.
      setError((shown) => shown || "Ride Buddy couldn't pick up right now. Please try again in a little while.");
      setStatus((s) => (s === "ended" ? "ended" : "idle"));
    }
  }

  function toggleMute() {
    const next = !muted;
    call.current?.setMuted(next);
    setMuted(next);
  }

  const live = status === "active";
  const busy = status === "connecting";

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-5 pb-4 pt-3 text-center">
      <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
        {/* The ring swells with Ride Buddy's voice while it speaks. */}
        <span
          aria-hidden
          className={`absolute inset-3 rounded-full bg-accent-soft transition-transform duration-100 motion-reduce:transform-none! motion-reduce:transition-none ${live ? "" : "scale-90 opacity-0"}`}
          style={live ? { transform: `scale(${1 + Math.min(level, 1) * 0.35})` } : undefined}
        />
        {busy && <span aria-hidden className="absolute inset-3 animate-pulse rounded-full bg-accent-soft motion-reduce:animate-none" />}
        <span
          className={`relative flex h-24 w-24 items-center justify-center rounded-full shadow-lg ${live || busy ? "bg-accent text-on-accent" : "bg-inverse text-inverse-accent"}`}
        >
          {muted ? <MicOff aria-hidden className="h-10 w-10" /> : <Mic aria-hidden className="h-10 w-10" />}
        </span>
      </div>

      <p role="status" aria-live="polite" className="mt-2 font-display text-xl font-bold uppercase tracking-wide">
        {busy ? "Calling Ride Buddy…" : live ? (muted ? "You're muted" : "Ride Buddy is listening") : status === "ended" ? "Call ended" : "Talk to Ride Buddy"}
      </p>
      <p className="nums mt-1 min-h-5 text-sm text-muted">
        {live ? clock(seconds) : busy ? "Allow your microphone if your browser asks." : "Ask out loud, in English or Hindi."}
      </p>

      <div className="mt-4 flex items-center gap-2">
        {live || busy ? (
          <>
            <Button variant="secondary" onClick={toggleMute} disabled={!live} aria-pressed={muted}>
              {muted ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              {muted ? "Unmute" : "Mute"}
            </Button>
            <Button variant="dark" onClick={() => void call.current?.stop()}>
              <PhoneOff className="h-4 w-4" /> End call
            </Button>
          </>
        ) : (
          <Button size="lg" onClick={() => void start()}>
            <Mic className="h-5 w-5" /> {status === "ended" ? "Talk again" : "Start talking"}
          </Button>
        )}
      </div>

      {error && (
        <div className="mt-4 w-full text-left">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}

      <div className="mt-5 w-full rounded-2xl bg-surface-2 px-4 py-3 text-left">
        <p className="text-xs font-semibold text-muted">Try saying</p>
        <ul className="mt-1.5 flex flex-col gap-1 text-sm text-ink-2">
          {EXAMPLES.map((e) => (
            <li key={e}>&ldquo;{e}&rdquo;</li>
          ))}
        </ul>
      </div>
      <p className="mt-auto pt-4 text-xs leading-relaxed text-muted">
        Calls run on Bolna, which processes your voice and keeps the conversation in its call history. Ride Buddy shares
        your level, area, free times and bike so it can help. Closing this panel ends the call. Not legal advice; in an
        emergency, call 112.
      </p>
    </div>
  );
}
