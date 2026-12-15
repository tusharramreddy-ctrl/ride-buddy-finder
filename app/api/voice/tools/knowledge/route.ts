import { isBolnaRequest } from "@/lib/bolna";
import { fail, readJson } from "@/lib/http";
import { snippetToPassage, type Passage } from "@/lib/assistant";
import { searchKnowledge, SearchUnavailableError } from "@/lib/pinecone";
import { clipForVoice, knowledgeToolSchema, VOICE_PASSAGES } from "@/lib/voice";

// Voice agent tool: "search_rider_knowledge". Searches the same Pinecone
// knowledge base as Ask Ride Buddy (the Motor Vehicles Act, its 2019
// amendment and a Maharashtra fines chart) and returns the closest passages.
// The agent's own model writes the spoken answer from them.
export async function POST(request: Request) {
  if (!isBolnaRequest(request)) return fail(401, "Not allowed.");
  const body = knowledgeToolSchema.safeParse(await readJson(request));
  if (!body.success) return fail(400, "Send the rider's question as `question`.");

  let passages: Passage[];
  try {
    const snippets = await searchKnowledge(body.data.question, VOICE_PASSAGES);
    passages = snippets.map(snippetToPassage).filter((p): p is Passage => p !== null);
  } catch (error) {
    if (!(error instanceof SearchUnavailableError)) throw error;
    return Response.json({
      found: false,
      say: "The knowledge base can't be reached right now. Tell the rider you can't check that at the moment and suggest trying Ask Ride Buddy in the app later.",
    });
  }

  if (!passages.length) {
    return Response.json({
      found: false,
      say: "Nothing about this is in the Ride Buddy knowledge base. Tell the rider you don't know, rather than guessing.",
    });
  }
  return Response.json({
    found: true,
    instructions:
      "Answer in one to three short spoken sentences, using only these passages. Name the source briefly (for example, 'the Motor Vehicles Act says'). If they don't answer the question, say you're not sure. This isn't legal advice.",
    passages: passages.map((p) => ({ source: p.title, text: clipForVoice(p.text) })),
  });
}
