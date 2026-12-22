// A list a reader fills, such as tag names, words or saved prompts, is never
// cut short at a count. A cap drops entries with no warning, and a tracker
// or a word the reader added stops working with nothing to say why.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("no list is cut off once it reaches a fixed count", () => {
  const found: string[] = [];
  for (const f of ["src/frontend.ts", "src/backend.ts"]) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    // A saved list cleaned and then cut, a list or a set of names walked only
    // part-way, and a number kept as the most a list may hold.
    for (const cut of [/\.filter\([^\n]*\)\n\s*\.slice\((?:0, ?|-)\d+\)/g, /\bof (?:v|list|got|raw)\.slice\(0, ?(?:\d{2,}|[A-Z_]+)\)/g, /Object\.keys\(v[^)]*\)\.slice\(0, ?\w+\)/g, /\b(?:CHATS_OFF_CAP|MAX_(?:CAST|GROUPS|SOUNDS)|(?:SHAPES|STICKERS|BACKS|MARKS|MOODS|MOOD_WORDS|FONTS|LOOKS|PROJECTS|VIDEOS|SAY|SKIP|OWN_FACES)_MAX)\b/g])
      for (const m of text.matchAll(cut)) found.push(f + ":" + text.slice(0, m.index).split("\n").length + ": " + m[0].trim());
    const lines = text.split("\n");
    lines.forEach((l, i) => {
      if (/^\s*\/\//.test(l)) return;
      if (/\.length\s*>=?\s*\d{2,}\s*\)\s*break\b/.test(l)) found.push(f + ":" + (i + 1) + ": " + l.trim());
    });
  }
  expect(found).toEqual([]);
});
