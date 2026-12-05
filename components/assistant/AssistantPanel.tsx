"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookOpen, RotateCcw, Sparkles, X } from "lucide-react";
import { MAX_HISTORY, MAX_HISTORY_TEXT, type AssistantReply, type AssistantSource } from "@/lib/assistant";
import { Composer } from "../chat/Composer";
import { IconButton, postJson } from "../ui";

type Turn =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; text: string; sources: AssistantSource[]; error?: boolean };

const SUGGESTIONS = [
  "What is the penalty for riding without a helmet?",
  "How many people can ride on a two-wheeler?",
  "What happens if I ride after drinking?",
];

// "Ask Ride Buddy": a floating button that opens a chat panel. Answers come
// from the Ride Buddy knowledge base (app/api/assistant), with the passages
// they're based on listed underneath. The conversation lives in memory, so it
// stays while you move between pages and clears on reload.
export function AssistantPanel() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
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
          className="fixed bottom-20 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-md transition-colors hover:bg-accent-hover lg:bottom-6 lg:right-6"
        >
          <Sparkles aria-hidden className="h-5 w-5" />
          <span className="hidden sm:inline">Ask Ride Buddy</span>
        </button>
      )}

      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label="Ask Ride Buddy"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-line bg-surface text-ink shadow-md sm:inset-x-auto sm:bottom-20 sm:right-4 sm:h-[min(600px,80dvh)] sm:w-[400px] sm:rounded-2xl lg:bottom-6 lg:right-6"
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink">
              <Sparkles aria-hidden className="h-5 w-5 text-on-ink-accent" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold uppercase leading-tight tracking-wide">Ask Ride Buddy</h2>
              <p className="truncate text-xs text-muted">Answers from the Motor Vehicles Act</p>
            </div>
            {turns.length > 0 && (
              <IconButton label="Start over" onClick={() => setTurns([])} disabled={pending}>
                <RotateCcw className="h-4 w-4" />
              </IconButton>
            )}
            <IconButton label="Close" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </IconButton>
          </div>

          <div ref={log} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            {turns.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-ink-2">
                  Ask about road rules, licences or fines. I answer only from the Motor Vehicles Act, its 2019 amendment
                  and a Maharashtra fines chart, and show the pages each answer comes from. This isn&apos;t legal advice.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void ask(s)}
                      className="rounded-full border border-line-strong bg-surface px-3 py-1.5 text-left text-sm text-ink-2 hover:border-ink-2 hover:text-ink"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div role="log" aria-label="Conversation with Ride Buddy" aria-live="polite" className="flex flex-col gap-3">
                {turns.map((t) => (t.role === "user" ? <UserBubble key={t.id} text={t.text} /> : <AnswerBubble key={t.id} turn={t} />))}
              </div>
            )}
            {pending && (
              <p role="status" className="mt-3 inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2.5">
                <span className="sr-only">Ride Buddy is looking that up</span>
                <span aria-hidden className="h-1.5 animate-bounce motion-reduce:animate-none w-1.5 rounded-full bg-muted" />
                <span aria-hidden className="h-1.5 animate-bounce motion-reduce:animate-none w-1.5 rounded-full bg-muted [animation-delay:150ms]" />
                <span aria-hidden className="h-1.5 animate-bounce motion-reduce:animate-none w-1.5 rounded-full bg-muted [animation-delay:300ms]" />
              </p>
            )}
          </div>

          <Composer onSend={(q) => void ask(q)} placeholder="Ask about riding…" disabled={pending} />
        </div>
      )}
    </>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-[15px] leading-snug text-on-ink">
        <span className="sr-only">You: </span>
        {text}
      </p>
    </div>
  );
}

function AnswerBubble({ turn }: { turn: Extract<Turn, { role: "assistant" }> }) {
  return (
    <div className="max-w-[92%]">
      <p
        className={`whitespace-pre-wrap break-words rounded-2xl rounded-bl-md px-3.5 py-2 text-[15px] leading-snug ${turn.error ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}
      >
        <span className="sr-only">Ride Buddy: </span>
        {turn.text}
      </p>
      {turn.sources.length > 0 && (
        <div className="mt-2">
          <p className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
            <BookOpen aria-hidden className="h-3.5 w-3.5" /> Sources
          </p>
          <ol className="flex flex-col gap-1.5">
            {turn.sources.map((s, i) => (
              <li key={s.id} className="rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                <p className="flex items-start gap-1.5 font-semibold text-ink-2">
                  <span className="text-muted">{i + 1}.</span>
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
