// The Director's built-in prompt and engine notes tell the model to cut
// filler and stock phrases. A prompt that uses them itself teaches them,
// since a model copies the words it is given. The lists that name them on
// purpose, the worn-out tags and the stock voice words, are left out.
import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BACK = readFileSync(join(import.meta.dir, "..", "src", "backend.ts"), "utf8");
const start = BACK.indexOf("const BUILT_IN_PROMPT = `");
const prompt = BACK.slice(start, BACK.indexOf("`;", start));
const notesStart = BACK.indexOf("const ENGINE_NOTES");
const notes = BACK.slice(notesStart, BACK.indexOf("\n};", notesStart));
const own = (prompt
  .replace(/<worn_out_tags>[\s\S]*?<\/worn_out_tags>/, "")
  .replace(/Models describe voices with the same small pile of words:[^.]*\./, "")) + "\n" + notes;

const FILLER = ["just", "really", "very", "actually", "basically", "literally", "simply", "merely", "truly", "utterly", "somehow"];
const STOCK = ["into the ground", "a million times", "cracks somebody open", "kills the heat", "land it", "land big", "hushed"];

describe("the Director's built-in text follows its own rules", () => {
  test("the prompt and the notes were read", () => {
    expect(prompt.length).toBeGreaterThan(5000);
    expect(notes.length).toBeGreaterThan(500);
  });
  test("no filler word", () => {
    expect(FILLER.filter((w) => new RegExp("\\b" + w + "\\b", "i").test(own))).toEqual([]);
  });
  test("no stock phrase", () => {
    expect(STOCK.filter((p) => own.toLowerCase().includes(p))).toEqual([]);
  });
  test("no \"not in X and not in Y\"", () => {
    expect(/not in an? [^,.]+ and not in/i.test(own)).toBe(false);
  });
});
