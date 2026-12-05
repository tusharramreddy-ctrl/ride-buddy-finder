import { z } from "zod";

// Shared pieces of the "Ask Ride Buddy" assistant: what the browser sends,
// what it gets back, and how a Pinecone search snippet becomes a source the rider
// can see. No secrets here; the Pinecone and AI calls live in lib/pinecone.ts
// and lib/ai.ts, which only run on the server.

export const MAX_QUESTION = 1000;
// Earlier turns sent along so follow-up questions make sense. Kept short so
// the request stays under readJson's size limit.
export const MAX_HISTORY = 4;
export const MAX_HISTORY_TEXT = 1500;

export const assistantRequestSchema = z.object({
  question: z.string().trim().min(2).max(MAX_QUESTION),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(MAX_HISTORY_TEXT) }))
    .max(MAX_HISTORY)
    .default([]),
});
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
export type AssistantTurn = AssistantRequest["history"][number];

// A passage found in the knowledge base. `text` is what the AI reads;
// the browser only gets the title, pages and a short snippet.
export type Snippet = { score: number; text: string; fileId: string; fileName: string; pages: number[] };
export type Passage = { id: string; title: string; text: string };
export type AssistantSource = { id: string; title: string; snippet: string };
export type AssistantReply = { answer: string; sources: AssistantSource[]; source: "ai" | "search" };

// Readable names for the PDFs uploaded to the Pinecone Assistant (their file
// names are just numbers). An unknown file shows its file name instead.
const DOCUMENT_TITLES: Record<string, string> = {
  "202501082085049752.pdf": "Motor Vehicles Act, 1988",
  "20250108736472987.pdf": "Motor Vehicles (Amendment) Act, 2019",
  "20250108215375951.pdf": "Traffic fines chart (Maharashtra)",
};

// Snippets span a few pages, and every one is sent to the AI; this keeps the
// prompt (and the OpenRouter bill) bounded.
const PASSAGE_CHARS = 7000;
const SNIPPET_CHARS = 280;

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

export function pagesLabel(pages: number[]): string {
  const sorted = [...new Set(pages)].filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b);
  if (!sorted.length) return "";
  if (sorted.length === 1) return `p. ${sorted[0]}`;
  const contiguous = sorted.at(-1)! - sorted[0] === sorted.length - 1;
  return contiguous ? `pp. ${sorted[0]}–${sorted.at(-1)}` : `pp. ${sorted.join(", ")}`;
}

// Turns a search snippet into a passage, or null if it has no text.
export function snippetToPassage(s: Snippet, index: number): Passage | null {
  const text = clip(s.text, PASSAGE_CHARS);
  if (!text) return null;
  const doc = DOCUMENT_TITLES[s.fileName] ?? s.fileName;
  const pages = pagesLabel(s.pages);
  return { id: `${s.fileId}:${s.pages.join("-") || index}`, title: pages ? `${doc}, ${pages}` : doc, text };
}

export function toSource(p: Passage): AssistantSource {
  return { id: p.id, title: p.title, snippet: clip(p.text, SNIPPET_CHARS) };
}

export const NOTHING_FOUND =
  "I couldn't find anything about that in the Ride Buddy knowledge base. Try asking it another way.";

// When the AI can't be reached, the rider still gets the closest passages.
export function searchOnlyReply(passages: Passage[]): AssistantReply {
  return {
    answer: "I can't write an answer right now, but these passages from the knowledge base look closest to your question:",
    sources: passages.slice(0, 3).map(toSource),
    source: "search",
  };
}

// Keeps only the sources the AI says it used (1-based numbers), in order.
export function pickUsedSources(passages: Passage[], used: number[]): AssistantSource[] {
  const seen = new Set<number>();
  const picked: AssistantSource[] = [];
  for (const n of used) {
    if (!Number.isInteger(n) || n < 1 || n > passages.length || seen.has(n)) continue;
    seen.add(n);
    picked.push(toSource(passages[n - 1]));
  }
  return picked;
}
