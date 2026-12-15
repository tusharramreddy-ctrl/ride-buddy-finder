"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Mic, RotateCcw, Sparkles, X } from "lucide-react";
import { MAX_HISTORY, MAX_HISTORY_TEXT, type AssistantReply, type AssistantSource } from "@/lib/assistant";
import { Composer } from "../chat/Composer";
import { IconButton, pillClass, postJson, Tabs } from "../ui";
import { VoiceCall } from "./VoiceCall";

type Turn =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; text: string; sources: AssistantSource[]; error?: boolean };

type Mode = "type" | "talk";
const MODES = [
  { id: "type", label: "Type" },
  { id: "talk", label: "Talk" },
] as const;

const SUGGESTIONS = [
  "What is the penalty for riding without a helmet?",
  "How many people can ride on a two-wheeler?",
  "What happens if I ride after drinking?",
];

// "Ask Ride Buddy": a floating button that opens a chat panel. Answers come
// from the Ride Buddy knowledge base (app/api/assistant), with the passages
// they're based on listed underneath. The Talk tab is a voice call with the
// same assistant (components/assistant/VoiceCall.tsx). The conversation lives
// in memory, so it stays while you move between pages and clears on reload.
export function AssistantPanel() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("type");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // The map is full-screen and an open conversation has its own message box
  // at the bottom, so the floating button stays out of the way there.
  const hideButton = pathname.startsWith("/map") || /^\/chat\/.+/.test(pathname);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector("textarea")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      // Keep keyboard focus inside the open panel.
      if (e.key !== "Tab" || !panel.current) return;
      const els = [...panel.current.querySelectorAll<HTMLElement>("button:not(:disabled), textarea:not(:disabled), a[href]")];
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns.length, pending, open]);

  async function ask(question: string) {
    if (pending) return;
    const history = turns
      .filter((t) => !(t.role === "assistant" && t.error))
      .slice(-MAX_HISTORY)
      .map((t) => ({ role: t.role, text: t.text.slice(0, MAX_HISTORY_TEXT) }));
    setTurns((all) => [...all, { id: nextId.current++, role: "user", text: question }]);
    setPending(true);
    const res = await postJson<AssistantReply>("/api/assistant", { question, history });
    setPending(false);
    setTurns((all) => [
      ...all,
      res.ok
        ? { id: nextId.current++, role: "assistant", text: res.data.answer, sources: res.data.sources }
        : { id: nextId.current++, role: "assistant", text: res.error, sources: [], error: true },
    ]);
  }

  return (
    <>
      {!open && !hideButton && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask Ride Buddy"
          title="Ask Ride Buddy"
          className="press fixed bottom-20 right-4 z-40 inline-flex h-12 min-w-12 animate-pop-in items-center justify-center gap-2 rounded-full bg-accent px-3.5 text-sm font-semibold text-on-accent shadow-lg hover:bg-accent-hover sm:px-4 lg:bottom-6 lg:right-6"
        >
          <Sparkles aria-hidden className="h-5 w-5" />
          <span className="hidden sm:inline">Ask Ride Buddy</span>
        </button>
      )}

      {open && (
        <div aria-hidden className="fixed inset-0 z-50 animate-fade-in bg-[var(--scrim)] sm:hidden" onClick={() => setOpen(false)} />
      )}
      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label="Ask Ride Buddy"
          aria-modal="true"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] animate-sheet-up flex-col overflow-hidden rounded-t-2xl border border-line bg-surface text-ink shadow-lg sm:inset-x-auto sm:bottom-20 sm:right-4 sm:h-[min(620px,80dvh)] sm:w-[400px] sm:origin-bottom-right sm:animate-pop-in sm:rounded-2xl lg:bottom-6 lg:right-6"
        >
          <div className="relative flex items-center gap-3 border-b border-line py-3 pl-4 pr-2">
            <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line-strong sm:hidden" />
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-inverse">
              <Sparkles aria-hidden className="h-5 w-5 text-inverse-accent" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold uppercase leading-tight tracking-wide">Ask Ride Buddy</h2>
              <p className="truncate text-xs text-muted">
                {mode === "talk" ? "Road rules, ride plans and riding buddies" : "Answers from the Motor Vehicles Act"}
              </p>
            </div>
            {mode === "type" && turns.length > 0 && (
              <IconButton label="Start over" onClick={() => setTurns([])} disabled={pending}>
                <RotateCcw className="h-4 w-4" />
              </IconButton>
            )}
            <IconButton label="Close" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </IconButton>
          </div>

          <div className="px-2">
            <Tabs tabs={MODES} value={mode} onChange={setMode} label="Type or talk to Ride Buddy" />
          </div>

          {mode === "talk" ? (
            <VoiceCall />
          ) : (
            <>
              <div ref={log} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                {turns.length === 0 ? (
                  <div className="flex animate-fade-in flex-col items-start gap-4">
                    <p className="text-sm text-ink-2">
                      Ask about road rules, licences or fines. I answer only from the Motor Vehicles Act, its 2019 amendment and a
                      Maharashtra fines chart, and show the pages each answer comes from. This isn&apos;t legal advice.
                    </p>
                    <div className="flex flex-col items-start gap-2">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void ask(s)}
                          className={pillClass(false, "py-2 text-left leading-snug")}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setMode("talk")}
                      className="press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline"
                    >
                      <Mic aria-hidden className="h-4 w-4" /> Rather talk? Call Ride Buddy
                    </button>
                  </div>
                ) : (
                  <div role="log" aria-label="Conversation with Ride Buddy" aria-live="polite" className="flex flex-col gap-3">
                    {turns.map((t) => (t.role === "user" ? <UserBubble key={t.id} text={t.text} /> : <AnswerBubble key={t.id} turn={t} />))}
                  </div>
                )}
                {pending && (
                  <p
                    role="status"
                    className="mt-3 inline-flex animate-fade-in items-center gap-1.5 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-3"
                  >
                    <span className="sr-only">Ride Buddy is looking that up</span>
                    <span aria-hidden className="h-1.5 animate-pulse motion-reduce:animate-none w-1.5 rounded-full bg-muted" />
                    <span
                      aria-hidden
                      className="h-1.5 animate-pulse motion-reduce:animate-none w-1.5 rounded-full bg-muted [animation-delay:150ms]"
                    />
                    <span
                      aria-hidden
                      className="h-1.5 animate-pulse motion-reduce:animate-none w-1.5 rounded-full bg-muted [animation-delay:300ms]"
                    />
                  </p>
                )}
              </div>

              <Composer onSend={(q) => void ask(q)} placeholder="Ask about riding…" disabled={pending} />
            </>
          )}
        </div>
      )}
    </>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] animate-rise-in whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-inverse px-3.5 py-2 text-md leading-snug text-on-inverse">
        <span className="sr-only">You: </span>
        {text}
      </p>
    </div>
  );
}

function AnswerBubble({ turn }: { turn: Extract<Turn, { role: "assistant" }> }) {
  return (
    <div className="max-w-[92%] animate-rise-in">
      <p
        className={`whitespace-pre-wrap break-words rounded-2xl rounded-bl-md px-3.5 py-2 text-md leading-snug ${turn.error ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}
      >
        <span className="sr-only">Ride Buddy: </span>
        {turn.text}
      </p>
      {turn.sources.length > 0 && (
        <div className="mt-2">
          <p className="mb-1.5 flex items-center gap-1.5 px-1 text-xs font-semibold text-muted">
            <BookOpen aria-hidden className="h-3.5 w-3.5" /> Sources
          </p>
          <ol className="flex flex-col gap-1.5">
            {turn.sources.map((s, i) => (
              <li key={s.id} className="rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                <p className="flex items-start gap-1.5 font-semibold text-ink-2">
                  <span className="nums text-muted">{i + 1}.</span>
                  <span>{s.title}</span>
                </p>
                <p className="mt-0.5 line-clamp-3 text-muted">{s.snippet}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
