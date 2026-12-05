import "server-only";
import { z } from "zod";
import type { Snippet } from "./assistant";

// Searches the rider knowledge base: PDFs uploaded to a Pinecone Assistant.
// We only use the Assistant's context API, which returns the passages that
// best match the question (Pinecone chunks and embeds the files itself).
// Writing the answer stays with our own AI call in lib/ai.ts.
// This file only runs on the server, so PINECONE_API_KEY never reaches the browser.

const CONTROL_PLANE = "https://api.pinecone.io";
const API_VERSION = "2025-10";

export class SearchUnavailableError extends Error {}

type AssistantInfo = { name: string; host: string };

const listSchema = z.object({ assistants: z.array(z.object({ name: z.string() })).default([]) });
const describeSchema = z.object({ name: z.string(), host: z.string(), status: z.string() });
// A snippet is plain text, or (for pages read as images) a list of parts.
const contentSchema = z.union([
  z.string(),
  z.array(z.object({ text: z.string().nullish(), caption: z.string().nullish() }).loose()),
]);
const contextSchema = z.object({
  snippets: z.array(
    z.object({
      score: z.number(),
      content: contentSchema,
      reference: z
        .object({
          pages: z.array(z.number()).nullish(),
          file: z.object({ id: z.string(), name: z.string() }).loose(),
        })
        .loose(),
    }),
  ),
});

function apiKey(): string {
  const key = process.env.PINECONE_API_KEY?.trim();
  if (!key) {
    console.error("PINECONE_API_KEY is not set, so the assistant is switched off.");
    throw new SearchUnavailableError("PINECONE_API_KEY is not set");
  }
  return key;
}

async function pinecone(url: string, init: RequestInit = {}, timeoutMs = 10000): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Api-Key": apiKey(),
      "X-Pinecone-Api-Version": API_VERSION,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // Log the status and message only. Never log request headers (they hold the key).
    const detail = await res.text().catch(() => "");
    console.error(`Pinecone error ${res.status} on ${new URL(url).pathname}:`, detail.slice(0, 300));
    throw new SearchUnavailableError(`Pinecone answered ${res.status}`);
  }
  return res.json();
}

async function loadAssistant(): Promise<AssistantInfo> {
  let name = process.env.PINECONE_ASSISTANT?.trim();
  if (!name) {
    // None named: use the project's only assistant, if there is exactly one.
    const { assistants } = listSchema.parse(await pinecone(`${CONTROL_PLANE}/assistant/assistants`));
    if (assistants.length !== 1) {
      console.error(`PINECONE_ASSISTANT is not set and the project has ${assistants.length} assistants; set it in .env.local.`);
      throw new SearchUnavailableError("PINECONE_ASSISTANT is not set");
    }
    name = assistants[0].name;
  }
  const info = describeSchema.parse(await pinecone(`${CONTROL_PLANE}/assistant/assistants/${encodeURIComponent(name)}`));
  if (info.status !== "Ready") console.warn(`Pinecone assistant "${name}" is ${info.status}; answers may be incomplete.`);
  return { name: info.name, host: info.host.replace(/\/+$/, "") };
}

// The assistant's address doesn't change, so look it up once per server.
let assistant: Promise<AssistantInfo> | null = null;
function getAssistant(): Promise<AssistantInfo> {
  assistant ??= loadAssistant().catch((error) => {
    assistant = null;
    throw error;
  });
  return assistant;
}

// Each snippet can be several pages long, and every one is sent on to the AI,
// so a handful is plenty.
export async function searchKnowledge(question: string, topK = 5): Promise<Snippet[]> {
  try {
    const { name, host } = await getAssistant();
    const data = contextSchema.parse(
      await pinecone(`${host}/assistant/chat/${encodeURIComponent(name)}/context`, {
        method: "POST",
        body: JSON.stringify({ query: question, top_k: topK }),
      }),
    );
    return data.snippets.map((s) => ({
      score: s.score,
      text: typeof s.content === "string" ? s.content : s.content.map((p) => p.text || p.caption || "").join("\n"),
      fileId: s.reference.file.id,
      fileName: s.reference.file.name,
      pages: s.reference.pages ?? [],
    }));
  } catch (error) {
    if (error instanceof SearchUnavailableError) throw error;
    console.error("Pinecone search failed:", error instanceof Error ? error.message : error);
    throw new SearchUnavailableError("Pinecone search failed");
  }
}
