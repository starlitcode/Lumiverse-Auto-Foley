// Things about the repository that nobody can check by reading one diff: that
// the version is the same everywhere, that every permission is used, that the
// docs link to pages and headings that exist, and that the writing rules hold
// in every file a reader sees.
import { test, expect, describe } from "bun:test";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import vm from "node:vm";

const root = join(import.meta.dir, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

const DOCS = ["README.md", "CHANGELOG.md", "SECURITY.md", ...readdirSync(join(root, "docs")).filter((f) => f.endsWith(".md")).map((f) => "docs/" + f)];
const CODE = ["src/backend.ts", "src/frontend.ts"];
const RULES = ["CLAUDE.md", ...readdirSync(join(root, ".claude", "rules")).map((f) => ".claude/rules/" + f)];

describe("version", () => {
  const manifest = JSON.parse(read("spindle.json")).version;
  const grab = (p: string) => (read(p).match(/const VERSION = '([^']+)'/) || [])[1];

  test("spindle.json, package.json and the four VERSION constants agree", () => {
    expect(JSON.parse(read("package.json")).version).toBe(manifest);
    for (const p of ["src/frontend.ts", "src/backend.ts", "dist/frontend.js", "dist/backend.js"]) expect(grab(p)).toBe(manifest);
  });

  test("the changelog has an entry for it", () => {
    expect(read("CHANGELOG.md")).toMatch(new RegExp("\\n## " + manifest.replace(/\./g, "\\.") + "\\s"));
  });
});

describe("the permissions it asks for", () => {
  const asked: string[] = JSON.parse(read("spindle.json")).permissions || [];
  const SRC = read("src/backend.ts") + read("src/frontend.ts");
  // permission -> what using it looks like. A permission with no entry fails,
  // so adding one means saying here what it is for.
  const EARNS: Record<string, RegExp> = {
    generation: /spindle\.generate\.quiet\(/,
    decisions: /spindle\.decisions\.evaluate\(/,
    cors_proxy: /spindle\.cors\(/,
    ui_panels: /ui\.createFloatWidget\(/,
    app_manipulation: /ui\.mountApp\(/,
    // All three let Lumiverse fill in the macros of a chat's message.
    chats: /spindle\.macros\.resolve\(/,
    characters: /spindle\.macros\.resolve\(/,
    personas: /spindle\.macros\.resolve\(/,
  };

  test("every one is used by the code", () => {
    expect(asked.filter((p) => !EARNS[p] || !EARNS[p].test(SRC))).toEqual([]);
  });

  test("and nothing is used that was not asked for", () => {
    expect(Object.keys(EARNS).filter((p) => EARNS[p].test(SRC) && asked.indexOf(p) < 0)).toEqual([]);
  });

  test("the privacy page lists each one", () => {
    const page = read("docs/privacy.md");
    const names: Record<string, string> = { generation: "Generation", decisions: "Decision models", cors_proxy: "CORS proxy", ui_panels: "UI panels", app_manipulation: "App manipulation", chats: "Chats", characters: "Characters", personas: "Personas" };
    for (const p of asked) expect(page).toContain("| " + names[p] + " |");
  });
});

describe("installing runs nothing", () => {
  test("package.json has no install scripts", () => {
    const scripts = JSON.parse(read("package.json")).scripts || {};
    for (const k of ["preinstall", "install", "postinstall", "prepare"]) expect(scripts[k]).toBeUndefined();
  });
});

// Code blocks and quoted prompt text are left out of the prose checks: they
// show what a model reads or writes, which has its own rules.
function prose(md: string): string {
  return md.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "").replace(/^>.*$/gm, "");
}

describe("the writing rules", () => {
  test("no em dash, and no en dash used as one", () => {
    const hits: string[] = [];
    for (const f of [...DOCS, ...CODE, "spindle.json", "package.json", ...RULES]) {
      if (/[\u2014\u2013]/.test(read(f))) hits.push(f);
    }
    expect(hits).toEqual([]);
  });

  test("American spelling", () => {
    // aria-labelledby is a fixed HTML name, spelled that way everywhere.
    const british = /\b(colour|grey|behaviour|recognis\w*|cancelled|(?<!aria-)labelled|centre|favourite|organis\w*|realis(e|ed|es|ing|ation)\b|analys(e|ing)|licence|judgement|travell\w*)/i;
    const hits = [...DOCS, ...CODE, ...RULES].filter((f) => british.test(read(f)));
    expect(hits).toEqual([]);
  });

  test("never the word ship", () => {
    const hits = [...DOCS, ...CODE, "spindle.json", "package.json"].filter((f) => /\bship(s|ped|ping)?\b/i.test(read(f)));
    expect(hits).toEqual([]);
  });

  test("no contractions in the docs", () => {
    const hits: string[] = [];
    for (const f of DOCS) {
      const m = prose(read(f)).match(/\b[A-Za-z]+(n't|'re|'ll|'ve|'d|'m)\b|\b(it's|that's|there's|what's|here's|let's)\b/i);
      if (m) hits.push(f + ": " + m[0]);
    }
    expect(hits).toEqual([]);
  });

  test("no contractions in the text the panel shows", () => {
    // Text in quotes in the panel's code. The built-in prompt lives in the
    // backend and has its own voice, so only the frontend is read.
    const src = read("src/frontend.ts");
    const strings = [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]).filter((t) => /\s/.test(t));
    const hits = strings.filter((t) => /\b[A-Za-z]+\\'(t|re|ll|ve|d|m)\b/.test(t));
    expect(hits).toEqual([]);
  });
});

describe("marks for what an account has been told", () => {
  // A mark such as guideSeen or studioTourSeen says what this account has
  // read. It is never written to an export file, never compared by Start
  // again, and never part of a project's look or an Undo step.
  const front = read("src/frontend.ts");
  const back = read("src/backend.ts");
  const defaults = (front.match(/\nconst DEFAULTS[^=]*= \{([\s\S]*?)\n\};/) || [])[1] || "";
  const marks = [...defaults.matchAll(/\n  ([a-zA-Z]+Seen):/g)].map((m) => m[1]);
  const listOf = (src: string, name: string) => ((src.match(new RegExp("const " + name + " = \\[([^\\]]*)\\]")) || [])[1] || "");

  test("the marks are found", () => {
    expect(marks).toContain("guideSeen");
    expect(marks).toContain("studioTourSeen");
  });

  test("each one is left out of the export, the import and Start again's comparison", () => {
    for (const k of marks) {
      expect(listOf(front, "NOT_SETTINGS")).toContain("'" + k + "'");
      expect(listOf(back, "NOT")).toContain("'" + k + "'");
    }
  });

  test("a mark that starts with studio or video is not part of a look", () => {
    for (const k of marks.filter((x) => /^(video|studio|censor|audioSplit)/.test(x))) {
      expect([k, new RegExp("const studioKey = [^\\n]*k !== '" + k + "'").test(front)]).toEqual([k, true]);
      expect([k, new RegExp("function cleanProject[\\s\\S]*?k !== '" + k + "'").test(back)]).toEqual([k, true]);
    }
  });
});

describe("panel text", () => {
  // Text shown in Lumiverse names no other extension. Comments may, so only
  // quoted strings are read, with comment lines left out.
  test("names neither sister extension", () => {
    const code = read("src/frontend.ts").split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join("\n");
    const found = code.match(/'[^'\n]*Auto (Refine|Retry)[^'\n]*'/g) || [];
    expect(found).toEqual([]);
  });
});

describe("links in the docs", () => {
  const slug = (h: string) => h.trim().toLowerCase().replace(/[^\p{L}\p{N} -]/gu, "").replace(/ /g, "-");

  test("every relative link and anchor resolves", () => {
    const broken: string[] = [];
    for (const f of [...DOCS]) {
      const text = read(f);
      for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        const href = m[1];
        if (/^(https?:|mailto:)/.test(href)) continue;
        const [path, anchor] = href.split("#");
        const target = path ? join(dirname(join(root, f)), path) : join(root, f);
        if (!existsSync(target)) {
          broken.push(f + " -> " + href);
          continue;
        }
        if (anchor && target.endsWith(".md")) {
          const heads = readFileSync(target, "utf8").split("\n").filter((l) => /^#{1,6} /.test(l)).map((l) => slug(l.replace(/^#+ /, "")));
          if (heads.indexOf(anchor) < 0) broken.push(f + " -> " + href);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  test("the README lists the docs in three groups", () => {
    const r = read("README.md");
    for (const g of ["**Start here**", "**Going further**", "**About it**"]) expect(r).toContain(g);
    for (const f of readdirSync(join(root, "docs")).filter((x) => x.endsWith(".md"))) expect(r).toContain("docs/" + f);
  });
});

describe("the paragraph about adults", () => {
  test("the docs quote it word for word from the built-in prompt", () => {
    const box: any = { spindle: { onFrontendMessage() {}, log: { info() {} } }, console, Date, Math, JSON, Promise };
    vm.createContext(box);
    vm.runInContext(read("dist/backend.js") + "\n;globalThis.__prompt = BUILT_IN_PROMPT;", box);
    const para = String(box.__prompt).split("\n").find((l: string) => l.startsWith("Sex scenes are between adults"));
    expect(para).toBeTruthy();
    expect(read("docs/director.md")).toContain("> " + para);
  });
});

// The mark is computed from the refusal lists' text, ignoring comments,
// indentation and quote style, and must match in Auto Retry, Auto Refine and
// Auto Foley.
describe("the refusal lists are the same in all three extensions", () => {
  const SRC = read("src/backend.ts");
  const strip = (t: string) => t.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).join("\n");
  const listText = (name: string) => {
    const m = new RegExp("\\nconst " + name + "[ :=]").exec(SRC);
    if (!m) throw new Error(name + " was not found");
    const rest = strip(SRC.slice(m.index, SRC.indexOf("\n\n", m.index)));
    return rest.slice(0, (rest + "\n").indexOf(";\n"));
  };
  const fnText = (name: string) => {
    const at = SRC.indexOf("\nfunction " + name + "(");
    if (at < 0) throw new Error(name + " was not found");
    return strip(SRC.slice(at, SRC.indexOf("\n}\n", at)));
  };
  test("their mark matches", () => {
    const all = ["REFUSAL_STRONG", "REFUSED_SUBJECT", "REFUSAL_SUBJECT", "REFUSAL_PHRASES", "REFUSAL_ERROR", "TAKE_BACK", "TAKE_BACK_MIN"]
      .map(listText)
      .concat(fnText("tookItBack"))
      .join("\n")
      .replace(/'/g, '"');
    let h = 2166136261;
    for (let i = 0; i < all.length; i++) {
      h ^= all.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    expect(h.toString(16)).toBe("12200853");
  });
});

// The tracker label words, the same in Auto Retry, Auto Refine and Auto
// Foley, so a line one of them reads as a tracker is one all three do.
describe("the tracker labels are the same in all three extensions", () => {
  test("their list matches", () => {
    const m = /\nconst TRACKER_LABELS =\s*["']([^"']+)["'];/.exec(read("src/backend.ts"));
    expect(m && m[1]).toBe("location|place|time|date|day|weather|season|mood|emotions?|feelings?|outfit|clothing|wearing|inventory|status|trust|relationship|arousal|position|thoughts?|goals?|objective|quest|condition|injur(?:y|ies)|scene|notes?|present|appearance|tracker");
  });
});

// The code that finds trackers with no dash or colon in the tag name, the same
// in all three. A change to it goes into Auto Retry, Auto Refine and Auto
// Foley, with the new mark.
describe("the tracker code is the same in all three extensions", () => {
  test("its text matches", () => {
    const src = read("src/backend.ts");
    const end = "// ---- end of tracker blocks ----";
    const from = src.indexOf("// ---- tracker blocks ----");
    expect(from).toBeGreaterThan(0);
    const all = src.slice(from, src.indexOf(end) + end.length);
    let h = 2166136261;
    for (let i = 0; i < all.length; i++) h = Math.imul(h ^ all.charCodeAt(i), 16777619) >>> 0;
    expect(h.toString(16)).toBe("52e8b57d");
  });
});
