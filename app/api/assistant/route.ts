import { AiUnavailableError, answerFromPassages } from "@/lib/ai";
import {
  assistantRequestSchema,
  NOTHING_FOUND,
  pickUsedSources,
  searchOnlyReply,
  snippetToPassage,
  type AssistantReply,
  type Passage,
} from "@/lib/assistant";
import { fail, readJson } from "@/lib/http";
import { searchKnowledge, SearchUnavailableError } from "@/lib/pinecone";

// "Ask Ride Buddy": finds the closest passages in the Pinecone knowledge base
// (the Motor Vehicles Act, its 2019 amendment and a traffic fines chart),
// then has the AI answer from those passages only.
export async function POST(request: Request) {
  const body = assistantRequestSchema.safeParse(await readJson(request));
  if (!body.success) return fail(400, "Please type a question (a few words, up to 1,000 characters).");
  const { question, history } = body.data;

  let passages: Passage[];
  try {
    const snippets = await searchKnowledge(question);
    passages = snippets.map(snippetToPassage).filter((p): p is Passage => p !== null);
  } catch (error) {
    if (!(error instanceof SearchUnavailableError)) throw error;
    return fail(503, "The assistant can't reach its knowledge base right now. Please try again in a little while.");
  }

  if (!passages.length) return Response.json({ answer: NOTHING_FOUND, sources: [], source: "search" } satisfies AssistantReply);

  try {
    const result = await answerFromPassages(question, history, passages);
    const reply: AssistantReply = {
      answer: result.answer.trim(),
      sources: result.found ? pickUsedSources(passages, result.usedPassages) : [],
      source: "ai",
    };
    return Response.json(reply);
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) throw error;
    return Response.json(searchOnlyReply(passages));
  }
}
