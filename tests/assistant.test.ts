import { describe, expect, it } from "vitest";
import { assistantRequestSchema, pagesLabel, pickUsedSources, searchOnlyReply, snippetToPassage, type Passage } from "@/lib/assistant";

const snippet = (fileName: string, pages: number[], text = "Section 129. Wearing of protective headgear.") => ({
  score: 0.5,
  text,
  fileId: "f1",
  fileName,
  pages,
});

describe("turning Pinecone snippets into passages", () => {
  it("names known documents and their pages", () => {
    const p = snippetToPassage(snippet("202501082085049752.pdf", [41, 42, 43]), 0);
    expect(p?.title).toBe("Motor Vehicles Act, 1988, pp. 41–43");
    expect(p?.text).toBe("Section 129. Wearing of protective headgear.");
  });

  it("falls back to the file name and skips empty snippets", () => {
    expect(snippetToPassage(snippet("other.pdf", []), 0)?.title).toBe("other.pdf");
    expect(snippetToPassage(snippet("other.pdf", [3], "   "), 0)).toBeNull();
  });

  it("labels single, running and scattered pages", () => {
    expect(pagesLabel([7])).toBe("p. 7");
    expect(pagesLabel([9, 8, 7])).toBe("pp. 7–9");
    expect(pagesLabel([2, 5])).toBe("pp. 2, 5");
    expect(pagesLabel([])).toBe("");
  });
});

describe("choosing sources", () => {
  const passages: Passage[] = ["one", "two", "three"].map((t, i) => ({ id: `p${i}`, title: `Doc ${i}`, text: t }));

  it("keeps only valid passage numbers the AI used, once each", () => {
    expect(pickUsedSources(passages, [2, 2, 9, 0, 1]).map((s) => s.id)).toEqual(["p1", "p0"]);
  });

  it("still shows the closest passages when the AI is unavailable", () => {
    const reply = searchOnlyReply(passages);
    expect(reply.source).toBe("search");
    expect(reply.sources).toHaveLength(3);
  });
});

describe("validating questions", () => {
  it("accepts a question with a short history", () => {
    const ok = assistantRequestSchema.safeParse({ question: "Is a helmet required?", history: [{ role: "user", text: "hi" }] });
    expect(ok.success).toBe(true);
  });

  it("rejects empty questions and unknown roles", () => {
    expect(assistantRequestSchema.safeParse({ question: " " }).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ question: "ok?", history: [{ role: "system", text: "x" }] }).success).toBe(false);
  });
});
