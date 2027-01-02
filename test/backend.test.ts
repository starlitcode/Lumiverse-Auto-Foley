// The backend, run as Lumiverse runs it: dist/backend.js as a plain script,
// in a sandbox, against a stub of the spindle API. Top-level functions in a
// plain script become properties of the sandbox, so the pure ones are called
// directly, and the rest are driven through the panel's messages.
import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SRC = readFileSync(new URL("../dist/backend.js", import.meta.url), "utf8");

type Host = {
  box: any;
  sent: { msg: any; userId?: string }[];
  toasts: { kind: string; text: string; userId?: string; duration?: number }[];
  files: Map<string, any>;
  keys: Map<string, string>;
  calls: { generate: any[]; decisions: any[]; cors: any[]; counted: any[] };
  uploads: Map<string, Uint8Array>;
  staged: Map<string, { name: string; size: number; mime: string; parts: Buffer[]; done: boolean; userId?: string }>;
  ask: (payload: any, userId?: string) => Promise<any[]>;
};

function host(opts: {
  answers?: (string | Error | { content: string; finish_reason: string })[];
  slowMs?: number;
  hangMacros?: boolean;
  // Filling in the macros takes this many milliseconds.
  macrosMs?: number;
  decide?: (input: any) => any;
  noDecisions?: boolean;
  cors?: (url: string, init: any) => any;
  connections?: any[] | Error;
  // Files already on disk, as after a restart.
  files?: Map<string, any>;
  hold?: boolean;
  tokens?: boolean;
  // A read of a matching path fails, as on a busy or broken disk.
  failRead?: (path: string) => boolean;
  failBinary?: (path: string) => boolean;
  // A write of a matching file fails, as on a full disk.
  failWriteBinary?: (path: string) => boolean;
  failWrite?: (path: string) => boolean;
  // Every read of Lumiverse's secure storage fails.
  failKeys?: boolean;
  // Each read takes this many milliseconds, as on a slow disk, and
  // answers with the file as it was when the read started.
  readMs?: number;
  // Files the panel uploaded to Lumiverse, by upload id.
  uploads?: Map<string, Uint8Array>;
  // Lumiverse refuses to make room for a file.
  failCreate?: boolean;
} = {}): Host {
  const files = new Map<string, any>(opts.files || []);
  const keys = new Map<string, string>();
  const sent: { msg: any; userId?: string }[] = [];
  const toasts: { kind: string; text: string; userId?: string; duration?: number }[] = [];
  const calls = { generate: [] as any[], decisions: [] as any[], cors: [] as any[], counted: [] as any[] };
  const answers = (opts.answers || []).slice();
  const uploads = new Map<string, Uint8Array>(opts.uploads || []);
  const staged = new Map<string, { name: string; size: number; mime: string; parts: Buffer[]; done: boolean; userId?: string }>();
  let stagedMade = 0;
  let handler: any = null;
  const k = (path: string, userId?: string) => (userId || "-") + "/" + path;
  const spindle: any = {
    onFrontendMessage(fn: any) {
      handler = fn;
    },
    sendToFrontend(msg: any, userId?: string) {
      sent.push({ msg: JSON.parse(JSON.stringify(msg)), userId });
    },
    log: { info() {}, warn() {} },
    // Lumiverse fills in {{user}} and {{char}}. Here they are filled in with
    // made-up names, and the call is kept so a test can read it.
    macros: {
      async resolve(text: string, o: any) {
        (calls as any).macros = ((calls as any).macros || []).concat([{ text, o }]);
        // A Lumiverse that never answers.
        if (opts.macrosMs) await new Promise((r) => setTimeout(r, opts.macrosMs));
        if (opts.hangMacros) return await new Promise(() => {});
        // {{roll}} comes out different each time, as {{random}} can.
        const roll = (calls as any).macros.length;
        return { text: text.replace(/\{\{user\}\}/g, "Tamsin").replace(/\{\{char\}\}/g, "Orrin").replace(/\{\{roll\}\}/g, String(roll)), diagnostics: [] };
      },
    },
    toast: {
      success: (t: string, o: any) => toasts.push({ kind: "success", text: t, userId: o && o.userId, duration: o && o.duration }),
      info: (t: string, o: any) => toasts.push({ kind: "info", text: t, userId: o && o.userId, duration: o && o.duration }),
      warning: (t: string, o: any) => toasts.push({ kind: "warning", text: t, userId: o && o.userId, duration: o && o.duration }),
      error: (t: string, o: any) => toasts.push({ kind: "error", text: t, userId: o && o.userId, duration: o && o.duration }),
    },
    userStorage: {
      async read(path: string, userId?: string) {
        if (opts.failRead && opts.failRead(path)) throw new Error("EIO: the disk is busy");
        if (!files.has(k(path, userId))) throw new Error("ENOENT");
        // A slow read answers with what was there when it started.
        const got = files.get(k(path, userId));
        if (opts.readMs) await new Promise((r) => setTimeout(r, opts.readMs));
        return got;
      },
      async write(path: string, data: string, userId?: string) {
        if (opts.failWrite && opts.failWrite(path)) throw new Error("ENOSPC: the disk is full");
        files.set(k(path, userId), data);
      },
      async exists(path: string, userId?: string) {
        return files.has(k(path, userId));
      },
      async readBinary(path: string, userId?: string) {
        if (opts.failBinary && opts.failBinary(path)) throw new Error("EIO: the disk is busy");
        if (!files.has(k(path, userId))) throw new Error("ENOENT");
        return files.get(k(path, userId));
      },
      async writeBinary(path: string, data: Uint8Array, userId?: string) {
        if (opts.failWriteBinary && opts.failWriteBinary(path)) throw new Error("ENOSPC: the disk is full");
        files.set(k(path, userId), data);
      },
      async delete(path: string, userId?: string) {
        files.delete(k(path, userId));
      },
    },
    enclave: {
      async put(key: string, value: string, userId?: string) {
        keys.set(k(key, userId), value);
      },
      async get(key: string, userId?: string) {
        if (opts.failKeys) throw new Error("the secure storage is locked");
        return keys.get(k(key, userId)) || null;
      },
      async has(key: string, userId?: string) {
        if (opts.failKeys) throw new Error("the secure storage is locked");
        return keys.has(k(key, userId));
      },
      async delete(key: string, userId?: string) {
        return keys.delete(k(key, userId));
      },
    },
    generate: {
      async quiet(req: any) {
        calls.generate.push(req);
        // A held answer waits until the call is canceled, as a slow model would.
        if (opts.hold)
          return await new Promise((_, no) => {
            if (req.signal) req.signal.addEventListener("abort", () => no(new Error("aborted")));
          });
        // A slow model, which answers after this many milliseconds.
        if (opts.slowMs) await new Promise((r) => setTimeout(r, opts.slowMs));
        const a = answers.length ? answers.shift() : "";
        if (a instanceof Error) throw a;
        // An answer can say why it stopped, as { content, finish_reason }.
        if (a && typeof a === "object") return a;
        return { content: a, finish_reason: "stop" };
      },
    },
    connections: {
      async list() {
        if (opts.connections instanceof Error) throw opts.connections;
        return opts.connections || [];
      },
    },
    // Lumiverse's tokenizer, only when a check asks for it. It keeps which
    // model each count was for.
    ...(opts.tokens
      ? {
          tokens: {
            async countText(text: string, o: any) {
              calls.counted.push(o && o.model);
              return { total_tokens: Math.ceil(String(text || "").length / 3), approximate: false };
            },
          },
        }
      : {}),
    // Lumiverse's staged files: uploads from the panel are read 1 MiB at a
    // time, and a file is written 1 MiB at a time, in order.
    files: {
      async readChunk(src: any, offset: number) {
        const b = uploads.get(src && src.uploadId);
        if (!b) throw new Error("Upload not found or expired");
        const data = b.subarray(offset, offset + 1048576);
        return { data, offset, size: b.length, eof: offset + data.length >= b.length };
      },
      async create(input: any) {
        if (opts.failCreate) throw new Error("not enough disk space");
        stagedMade++;
        const id = "file-" + stagedMade;
        staged.set(id, { name: input.fileName, size: input.size, mime: input.mimeType, parts: [], done: false, userId: input.userId });
        return { fileId: id, fileName: input.fileName, size: 0, mimeType: input.mimeType };
      },
      async writeChunk(id: string, offset: number, data: Uint8Array) {
        const f = staged.get(id);
        if (!f || f.done) throw new Error("File not found");
        if (data.byteLength < 1 || data.byteLength > 1048576) throw new Error("A chunk is 1 to 1048576 bytes");
        if (offset !== f.parts.reduce((t, x) => t + x.length, 0)) throw new Error("Writes must be in order");
        f.parts.push(Buffer.from(data));
        return offset + data.byteLength;
      },
      async finish(id: string) {
        const f = staged.get(id);
        if (!f) throw new Error("File not found");
        if (f.parts.reduce((t, x) => t + x.length, 0) !== f.size) throw new Error("The file is not its size");
        f.done = true;
        return { fileId: id };
      },
      async delete(id: string) {
        return staged.delete(id);
      },
    },
    uploads: {
      async delete(id: string) {
        return uploads.delete(id);
      },
    },
    async cors(url: string, init: any) {
      calls.cors.push({ url, init });
      if (!opts.cors) throw new Error("no cors in this test");
      return opts.cors(url, init);
    },
  };
  if (!opts.noDecisions) {
    spindle.decisions = {
      async evaluate(input: any) {
        calls.decisions.push(input);
        if (!opts.decide) throw new Error("No default Decision connection configured");
        return opts.decide(input);
      },
      async listConnections() {
        return [{ id: "d1", name: "Quick", model: "maker/fast-judge", is_default: true, has_api_key: true }];
      },
    };
  }
  // Waits run at once here, so a test of a busy provider does not take a minute.
  const box: any = { spindle, console, Date, Math, JSON, Promise, setTimeout: (fn: any, ms: number) => setTimeout(fn, opts.macrosMs && ms === 15000 ? ms : 0), clearTimeout };
  // Lumiverse's runtime has AbortController. Here it is only given to a check
  // that holds the Director's answer, since every wait runs at once and a
  // time limit would cancel every other call straight away.
  if (opts.hold) box.AbortController = AbortController;
  vm.createContext(box);
  vm.runInContext(SRC, box);
  return {
    box,
    sent,
    toasts,
    files,
    keys,
    calls,
    uploads,
    staged,
    async ask(payload: any, userId = "u1") {
      const before = sent.length;
      await handler(Object.assign({ requestId: "r" + Math.random() }, payload), userId);
      return sent.slice(before).map((s) => s.msg);
    },
  };
}

const plainRules = { tagsOn: true, breathsOn: true, max: 2, soundTags: true };

describe("reading a message", () => {
  const h = host();
  const split = (t: string) => h.box.splitSegments(t).map((s: any) => s.kind + ":" + s.text);

  test("a block with a hyphen in its tag name is not read, with what is inside it", () => {
    // Choices, stats or saved state an extension or a preset has the model
    // write into the reply, drawn as a widget and not as story text.
    expect(split('Ilse set the lantern down. "Stay."\n\n<path-pick>Follow the river</path-pick>\n<path-pick data-n="2">Wait for dawn</path-pick>\n<tally-box>{"coins": 4}</tally-box>')).toEqual([
      "narration:Ilse set the lantern down.",
      "speech:Stay.",
    ]);
  });

  test("a tracker written as blocks with a colon in their names is not read, even with no tag around it", () => {
    // A preset's tracker can come as a run of blocks such as <ledger:room>,
    // with the tag that should hold them left out by the model.
    expect(split('Ilse set the lantern down. "Stay."\n\n<ledger:room>\n  <spot>Cellar</spot>\n  <lamp>lit</lamp>\n</ledger:room>\n<ledger:mood>Ilse: wary, tired</ledger:mood>\n<fn:recap_check>Nothing new.</fn:recap_check>')).toEqual([
      "narration:Ilse set the lantern down.",
      "speech:Stay.",
    ]);
  });

  test("a tracker block left open at the end of the reply is not read", () => {
    // The reply stopped part-way through the tracker: the tag around it was
    // left out, and its last block has no closer.
    expect(split('Ilse set the lantern down. "Stay."\n\n<ledger:room>Cellar</ledger:room>\n<ledger:aside>\n  <aside>The ferry clerk is lying about the tide.</aside>')).toEqual([
      "narration:Ilse set the lantern down.",
      "speech:Stay.",
    ]);
    // A block that closes itself has nothing inside it, so the story after
    // it is still read.
    expect(split('Ilse set the lantern down. <path-pick data-n="1"/> "Stay."')).toEqual([
      "narration:Ilse set the lantern down.",
      "speech:Stay.",
    ]);
  });

  test("a tracker whose opening tag was left out, closed at the end, does not hide the story", () => {
    // The reader lists the tracker's tag, but the model wrote only its
    // closer, at the end of the reply.
    const t = 'Ilse set the lantern down. "Stay."\n\n<ledger:room>Cellar</ledger:room>\n</ledger_state>';
    const read = h.box.cleanForVoice(t, ["ledger_state"]).replace(/\s+/g, " ").trim();
    expect(read).toContain("Ilse set the lantern down.");
    expect(read).toContain("Stay.");
    expect(read).not.toContain("Cellar");
    // A thinking closer with the reply after it still ends the thinking.
    expect(h.box.cleanForVoice("planning the scene</think>Ilse set the lantern down.").trim()).toBe("Ilse set the lantern down.");
  });

  test("quotes are speech and the rest is narration, in order", () => {
    expect(split('Ilse set the lantern down. "You came back." *She did not look up.* "Why?"')).toEqual([
      "narration:Ilse set the lantern down.",
      "speech:You came back.",
      "narration:She did not look up.",
      "speech:Why?",
    ]);
  });

  test("curly quotes count as speech", () => {
    expect(split("Corin shrugged. “Fine by me.”")).toEqual(["narration:Corin shrugged.", "speech:Fine by me."]);
  });

  test("a paragraph break ends a narration line", () => {
    expect(split("The rain stopped.\n\nThe door opened.")).toEqual(["narration:The rain stopped.", "narration:The door opened."]);
  });

  test("square brackets are taken out, so ElevenLabs never reads them as tags", () => {
    expect(split('[OOC: back in ten] "Ready when you are."')).toEqual(["speech:Ready when you are."]);
  });

  test("closed thinking is taken out", () => {
    expect(split('<think>She is lying.</think>"I believe you."')).toEqual(["speech:I believe you."]);
  });

  test("thinking with no closer runs to the end and is taken out", () => {
    expect(split('"Hold the rope." <thinking>Now the plan')).toEqual(["speech:Hold the rope."]);
  });

  test("a long line is split at the end of a sentence", () => {
    const long = Array.from({ length: 12 }, (_, n) => "The tide came in over the flat stones number " + n + ".").join(" ");
    const segs = h.box.splitSegments(long);
    expect(segs.length).toBeGreaterThan(1);
    for (const s of segs) expect(s.text.length).toBeLessThanOrEqual(320);
    expect(segs.map((s: any) => s.text).join(" ")).toBe(long);
  });

  test("a message with nothing to say has no lines", () => {
    expect(split("*   *")).toEqual([]);
  });
});

describe("writing styles and text not meant to be heard", () => {
  const h = host();
  const split = (text: string, o: any = {}) => h.box.splitSegments(text, o).map((g: any) => g.kind[0] + ":" + g.text);
  const skips = () => h.box.skipsFor("").list;

  test("a line break or the end of a block in a box ends a sentence", () => {
    // A heading with no period is not read straight into the line under it.
    expect(split('<div style="border:1px solid #8a6"><b>DOCK LEDGER</b><br>Pier 6 opens at dawn.<br>Ask for Teodor</div>'))
      .toEqual(["n:DOCK LEDGER. Pier 6 opens at dawn. Ask for Teodor."]);
    expect(split("<ul><li>Oilcloth, 3 yards</li><li>A tin of tacks</li></ul>")).toEqual(["n:Oilcloth, 3 yards. A tin of tacks."]);
    expect(split("<table><tr><td>Barrels</td><td>12</td></tr></table>")).toEqual(["n:Barrels. 12."]);
    expect(split("<div>**WARNING**</div><div>Wet paint</div>")).toEqual(["n:WARNING. Wet paint."]);
  });

  test("a block that already ends on a stop keeps it, and colored speech stays as it was", () => {
    expect(split("<p>The bell rang twice.</p><p>Teodor looked up, puzzled?</p>")).toEqual(["n:The bell rang twice. Teodor looked up, puzzled?"]);
    expect(split('<font color="#c96">"Mind the step,"</font> Teodor said.<br>Rain hit the glass.'))
      .toEqual(["s:Mind the step,", "n:Teodor said. Rain hit the glass."]);
    expect(split("<div>Cargo:</div><div>salt and rope</div>")).toEqual(["n:Cargo: salt and rope."]);
  });

  test("a few quoted words inside a sentence are read with the narration, and speech stays speech", () => {
    // Emphasis, a title, or a word talked about: read with the narration,
    // quote marks and all.
    expect(split('The so-called "shortcut" added an hour to the drive.')).toEqual(['n:The so-called "shortcut" added an hour to the drive.']);
    expect(split("He called the shed his \u201cstudio\u201d.")).toEqual(["n:He called the shed his \u201cstudio\u201d."]);
    expect(split('The sign read "Back in Five" in faded paint.')).toEqual(['n:The sign read "Back in Five" in faded paint.']);
    expect(split('Everyone called it the "Ice-Cream" incident, and so did she.')).toEqual(['n:Everyone called it the "Ice-Cream" incident, and so did she.']);
    // Speech: its own punctuation, a speech verb before or after it, or no
    // sentence going on into it.
    expect(split('A thin startled "Wait-" slipped out of her.')).toEqual(["n:A thin startled", "s:Wait-", "n:slipped out of her."]);
    expect(split('She said "fine" and left.')).toEqual(["n:She said", "s:fine", "n:and left."]);
    expect(split('Then "go" said Wren, and the door opened.')).toEqual(["n:Then", "s:go", "n:said Wren, and the door opened."]);
    expect(split('Then "go" she said, and left.')).toEqual(["n:Then", "s:go", "n:she said, and left."]);
    expect(split('She ran. "Wait!" The door shut.')).toEqual(["n:She ran.", "s:Wait!", "n:The door shut."]);
    expect(split('"Hold it," Mara said.')).toEqual(["s:Hold it,", "n:Mara said."]);
    expect(split('She turned to him. "Four words is all it takes."')).toEqual(["n:She turned to him.", "s:Four words is all it takes."]);
    // Off, or with undecorated text read as speech, every quote is speech.
    expect(split('The so-called "shortcut" took an hour.', { quotedWords: false })).toEqual(["n:The so-called", "s:shortcut", "n:took an hour."]);
    expect(split('The so-called "shortcut" took an hour.', { plain: "speech" })).toEqual(["s:The so-called", "s:shortcut", "s:took an hour."]);
    // Quoted text read as narration is unchanged.
    expect(split('The so-called "shortcut" took an hour.', { quoted: "narration" })).toEqual(["n:The so-called shortcut took an hour."]);
  });

  test("a speech verb a few words before the quote still makes it speech", () => {
    // A verb, then words such as him, at a name, or softly, then the quote.
    expect(split('Ines told him "not tonight" and went in.')).toEqual(["n:Ines told him", "s:not tonight", "n:and went in."]);
    expect(split('Dov shouted at Ines "duck" and threw the bag.')).toEqual(["n:Dov shouted at Ines", "s:duck", "n:and threw the bag."]);
    expect(split('She answered gently "later" and closed the tab.')).toEqual(["n:She answered gently", "s:later", "n:and closed the tab."]);
    // Called with a word between names something.
    expect(split('The crew called him "Skipper" all summer.')).toEqual(['n:The crew called him "Skipper" all summer.']);
    expect(split('Dov called "over here" from the porch.')).toEqual(["n:Dov called", "s:over here", "n:from the porch."]);
    // Any other word between them ends the search.
    expect(split('Ines told the "funny" version again.')).toEqual(['n:Ines told the "funny" version again.']);
  });

  test("every quote mark is read the same way for quoted words inside a sentence", () => {
    const single = (t: string) => split(t, { marks: "single" });
    for (const [o, c] of [["\u201c", "\u201d"], ["\u00ab", "\u00bb"], ["\u00bb", "\u00ab"], ["\u201e", "\u201c"], ["\u300c", "\u300d"], ["\u300e", "\u300f"]]) {
      expect(split("The so-called " + o + "shortcut" + c + " took an hour.")).toEqual(["n:The so-called " + o + "shortcut" + c + " took an hour."]);
      expect(split("Ines told him " + o + "not tonight" + c + " and left.")).toEqual(["n:Ines told him", "s:not tonight", "n:and left."]);
    }
    for (const [o, c] of [["'", "'"], ["\u2018", "\u2019"]]) {
      expect(single("The so-called " + o + "shortcut" + c + " took an hour.")).toEqual(["n:The so-called " + o + "shortcut" + c + " took an hour."]);
      expect(single("Ines told him " + o + "not tonight" + c + " and left.")).toEqual(["n:Ines told him", "s:not tonight", "n:and left."]);
    }
    // In a language written without spaces, or one that joins a word to the
    // closing mark, quoted text stays speech.
    expect(split("\u5f7c\u306f\u300c\u5f85\u3066\u300d\u3068\u8a00\u3063\u305f\u3002")).toEqual(["n:\u5f7c\u306f", "s:\u5f85\u3066", "n:\u3068\u8a00\u3063\u305f\u3002"]);
    expect(split('\uadf8\ub294 "\uc7a0\uae50"\uc774\ub77c\uace0 \ub9d0\ud588\ub2e4.')).toEqual(["n:\uadf8\ub294", "s:\uc7a0\uae50", "n:\uc774\ub77c\uace0 \ub9d0\ud588\ub2e4."]);
  });

  test("Read quoted words inside a sentence as narration is on by default, and kept as set", () => {
    expect([h.box.cleanSettings({}).quotedWords, h.box.cleanSettings({ quotedWords: false }).quotedWords, h.box.cleanSettings({ quotedWords: "no" }).quotedWords]).toEqual([true, false, true]);
  });

  // Tracker lines are left out with the built-in patterns: the same shapes
  // Auto Refine hides from its model and Auto Retry reads as a finished reply.
  const trackerLines: Array<[string, string]> = [
  ["emoji status bar", "📍 Old Mill | 🕒 21:40 | ❤️ 32/40"],
  ["bracketed status", "[Time: Dusk | Weather: Rain | Mood: Tense]"],
  ["a stat bar", "Health: ▓▓▓▓░░ 80%"],
  ["bold labels with pipes", "**Mood:** Anxious | **Outfit:** Raincoat"],
  ["lenticular brackets", "【Affection: 42 ↑】"],
  ["a box drawn with lines", "╔══ STATUS ══╗\n║ HP: 20/40 ║\n╚══════════╝"],
  ["a folded block", "<details><summary>Status</summary>Mood: wary<br>Trust: 3/10</details>"],
  ["a code block", "```\nHP: 32/40\nMP: 10/12\n```"],
  ["a label with no number", "Location: The Old Mill"],
  ["a mood label", "Mood: Tense"],
  ["bold mood label", "**Mood:** Wary, but curious"],
  ["a list of labels", "Status:\n- Health: 80%\n- Inventory: rope, lantern\n- Outfit: wool coat"],
  ["an emoji thought line", "💭 She doesn't trust him yet"],
  ["a thoughts label", "Thoughts: She doesn't trust him yet"],
  ["a mood tag", "<mood>anxious</mood>"],
  ["a stat in parentheses", "(Affection +2)"],
  ["a day and time header", "Day 3 | Evening"],
  ["a horizontal box rule", "────────────────"],
    ["a possessive label", "Wren's Mood: wary"],
    ["data split by pipes with dots", "@set|room.light|dim"],
    ["data in braces inside a tag", '<state>{"door": "shut", "lamp": "lit"}</state>'],
  ];
  const proseLines: Array<[string, string]> = [
  ["script-style dialogue", "Bram: Run, before the bell rings!"],
  ["a colon in narration", "She knew one thing for certain: the bridge would not hold."],
  ["a time in a sentence", "By 21:40 the mill was empty, and Wren went home."],
  ["dialogue with a number", "\"Give me 40 coins,\" Bram said, \"and the horse is yours.\""],
  ["a word that is a label", "Mood was the wrong word for it. She was furious."],
  ["a pipe in prose", "He wrote the names on the slate: Wren | Bram | Pell, and crossed one out."],
  ["parentheses in prose", "(She did not say it out loud.)"],
    ["dialogue that names a label word", "Mara: Mood swings again, Bram?"],
    ["a pipe in a sentence with dots", "She typed run|walk into the box. Nothing came up."],
    ["a tag around a sentence", "<i>She did not answer the door.</i>"],
  ];
  const heard = (t: string) => h.box.splitSegments("Wren shut the door.\n\n" + t, { skips: skips() }).map((g: any) => g.text).slice(1);
  for (const [n, t] of trackerLines) test("a tracker line is not read: " + n, () => expect(heard(t)).toEqual([]));
  for (const [n, t] of proseLines) test("prose close to a tracker is read: " + n, () => expect(heard(t).length).toBeGreaterThan(0));
  test("every built-in pattern is one Auto Foley accepts", () => expect(h.box.skipsFor("").bad).toEqual([]));
  test("a pattern text that names an object's own key is read like any other", () => {
    for (const raw of ["constructor", "__proto__", "toString"]) expect(Array.isArray(h.box.skipsFor(raw).list)).toBe(true);
  });

  // A tracker can sit at the start, in the middle or at the end, and each line
  // can be in backticks after a divider. It is left out whatever Text in
  // backticks is set to, and a text message in backticks is still read.
  test("a tracker in backticks is left out wherever it is, whatever Text in backticks says", () => {
    const block = "___\n\n`Mood: flustered, pleased.`\n\n`Thoughts: Wait, did Corin just call my stitching neat?! Nobody says that about my stitching, it... makes my ears go hot.`\n\n`Fondness: 7%.`\n\n`Grudge: 0%.`";
    const prose = "Pell turned the hem over twice before she answered. \"It's only practice,\" she said, and set the needle down.";
    for (const bt of ["skip", "narration", "speech"])
      for (const text of [prose + "\n\n" + block, block + "\n\n" + prose, prose + "\n\n" + block + "\n\n" + prose]) {
        const said = h.box.splitSegments(text, { skips: skips(), backticks: bt }).map((g: any) => g.text).join(" ");
        expect({ bt, said: /Mood|Fondness|Grudge|stitching neat/.test(said) }).toEqual({ bt, said: false });
      }
    expect(h.box.splitSegments("`rook_7: you up?`", { skips: skips(), backticks: "speech" }).map((g: any) => g.text)).toEqual(["rook_7: you up?"]);
  });

  test("guillemets, low quotes and corner brackets are speech", () => {
    expect(split("Brin leaned in. «Not here.» He waited.")).toEqual(["n:Brin leaned in.", "s:Not here.", "n:He waited."]);
    expect(split("Sie nickte. \u201EGleich.\u201C")).toEqual(["n:Sie nickte.", "s:Gleich."]);
    expect(split("\u300C\u5F85\u3063\u3066\u300D\u3068\u8A00\u3063\u305F\u3002")).toEqual(["s:\u5F85\u3063\u3066", "n:\u3068\u8A00\u3063\u305F\u3002"]);
  });

  test("a line that starts with a dash is speech, up to the next dash", () => {
    expect(split("\u2014 Close the gate, \u2014 said Tova. \u2014 Now.")).toEqual(["s:Close the gate,", "n:said Tova.", "s:Now."]);
  });

  test("single quotes count only when picked, and an apostrophe opens nothing", () => {
    expect(split("Tova's hands shook. 'Leave it,' she said.", { marks: "single" })).toEqual(["n:Tova's hands shook.", "s:Leave it,", "n:she said."]);
    expect(split("Tova's hands shook. 'Leave it,' she said.")).toEqual(["n:Tova's hands shook. 'Leave it,' she said."]);
  });

  test("plain text is speech and *asterisks* are actions, when picked", () => {
    expect(split("*shrugs and turns away* Fine by me. *pauses* Mostly.", { marks: "plain" })).toEqual(["n:shrugs and turns away", "s:Fine by me.", "n:pauses", "s:Mostly."]);
  });

  test("text between asterisks can be left out, in any style", () => {
    expect(split('*leans on the rail* "Not tonight." *turns away*', { asterisks: "skip" })).toEqual(["s:Not tonight."]);
    expect(split("*leans on the rail* Not tonight.", { marks: "plain", asterisks: "skip" })).toEqual(["s:Not tonight."]);
    expect(split('*leans on the rail* "Not tonight."')).toEqual(["n:leans on the rail", "s:Not tonight."]);
  });

  test("Asterisked text can be read as thoughts, in the speaker's voice", () => {
    expect(split('*He would not lie to her.* "Fine."', { asterisks: "thought" })).toEqual(["s:He would not lie to her.", "s:Fine."]);
    // Asterisks inside quote marks only stress a word.
    expect(split('"I *really* mean it," Tova said.', { asterisks: "thought" })).toEqual(["s:I really mean it,", "n:Tova said."]);
  });

  test("Quoted text can be read as narration, or skipped", () => {
    expect(split('Tova nodded. "Fine." She left.', { quoted: "narration" })).toEqual(["n:Tova nodded. Fine. She left."]);
    expect(split('Tova nodded. "Fine." She left.', { quoted: "skip" })).toEqual(["n:Tova nodded. She left."]);
  });

  test("Undecorated text can be read as speech, or skipped", () => {
    expect(split("*waves from the gate* Hello there.", { plain: "speech" })).toEqual(["n:waves from the gate", "s:Hello there."]);
    expect(split('Tova nodded. "Fine."', { plain: "skip" })).toEqual(["s:Fine."]);
  });

  test("Text in parentheses can be read as thoughts, narration, or skipped", () => {
    expect(split('"Sure, I would love to." (Absolutely not.)', { parens: "thought" })).toEqual(["s:Sure, I would love to.", "s:Absolutely not."]);
    expect(split('"Sure, I would love to." (Absolutely not.)', { parens: "skip" })).toEqual(["s:Sure, I would love to."]);
    // Read as narration, the default, it joins the sentence, which keeps its period.
    expect(split("Tova waited (for hours) by the gate.")).toEqual(["n:Tova waited for hours by the gate."]);
    expect(split("Tova waited (for hours).")).toEqual(["n:Tova waited for hours."]);
    // Inside quote marks, parentheses stay part of what is said.
    expect(split('"I will be there (probably) by noon."', { parens: "skip" })).toEqual(["s:I will be there probably by noon."]);
    // Double parentheses are still left out.
    expect(split("Tova left. ((brb, dinner))", { parens: "thought" })).toEqual(["n:Tova left."]);
  });

  test("Text in backticks can be read as speech, narration, or skipped", () => {
    const one = "Tova checked her phone. `rook_7: you up?`";
    const block = "Tova scrolled up.\n\n```text\nwrenfield: on my way\nrook_7: hurry\n```\n\nShe sighed.";
    // Skip is the default, for a single span and for a block.
    expect(split(one)).toEqual(["n:Tova checked her phone."]);
    expect(split(block)).toEqual(["n:Tova scrolled up.", "n:She sighed."]);
    // As speech, each line of a block is a line of its own, so each can have
    // its own speaker. The word after the opening fence is not read.
    expect(split(one, { backticks: "speech" })).toEqual(["n:Tova checked her phone.", "s:rook_7: you up?"]);
    expect(split(block, { backticks: "speech" })).toEqual(["n:Tova scrolled up.", "s:wrenfield: on my way", "s:rook_7: hurry", "n:She sighed."]);
    expect(split("``rook_7: two ticks``", { backticks: "speech" })).toEqual(["s:rook_7: two ticks"]);
    // As narration, a single span joins the sentence beside it.
    expect(split("She read `rook_7: you up?` twice.", { backticks: "narration" })).toEqual(["n:She read rook_7: you up? twice."]);
    // Inside quote marks, backticks stay part of what is said.
    expect(split('"Type `yes` and send it," Tova said.')).toEqual(["s:Type yes and send it,", "n:Tova said."]);
    expect([h.box.cleanSettings({}).backticks, h.box.cleanSettings({ backticks: "speech" }).backticks, h.box.cleanSettings({ backticks: "loud" }).backticks]).toEqual(["skip", "speech", "skip"]);
  });

  // The same reading of Extra thinking tag names as in Auto Retry and Auto
  // Refine: names split by lines or commas, brackets taken off, a colon
  // allowed, and a name that does not start with a letter dropped.
  test("Extra thinking tag names are read the same way as in the other extensions", () => {
    const seg = (t: string, extra: string[]) => h.box.splitSegments(t, { extra }).map((g: any) => g.text);
    expect(seg("<musing>plan it</musing>Brisk waved.", ["plan, musing"])).toEqual(["Brisk waved."]);
    expect(seg("<musing>plan it</musing>Brisk waved.", ["[musing]"])).toEqual(["Brisk waved."]);
    expect(seg("<ns:plan>plan it</ns:plan>Brisk waved.", ["ns:plan"])).toEqual(["Brisk waved."]);
    expect(seg("<9plan>plan it</9plan>Brisk waved.", ["9plan"])).toEqual(["plan it Brisk waved."]);
  });

  test("Out-of-character notes are read as narration, in the voice they name, or skipped", () => {
    const msg = 'Brisk lit the stove. "Kettle\'s on."\n\n<lumiaooc name="Fennick"><font color="#8fb8de">that stove line got me</font></lumiaooc>\n\nThe pot rattled.';
    const ooc = (t: string, how: string) => h.box.splitSegments(t, { ooc: how }).map((g: any) => g.kind[0] + ":" + g.text + (g.ooc ? " @" + g.ooc : ""));
    // As narration, the default, the words are read like any plain text.
    expect(split(msg)).toEqual(["n:Brisk lit the stove.", "s:Kettle's on.", "n:that stove line got me", "n:The pot rattled."]);
    expect(ooc(msg, "narration")).toEqual(["n:Brisk lit the stove.", "s:Kettle's on.", "n:that stove line got me", "n:The pot rattled."]);
    // In its own voice, the note is speech by the name on the tag, and quote
    // marks or asterisks inside it do not change who says it.
    expect(ooc(msg, "voice")).toEqual(["n:Brisk lit the stove.", "s:Kettle's on.", "s:that stove line got me @Fennick", "n:The pot rattled."]);
    expect(ooc('<lumia_ooc name=\'Fennick\'>*squints* "really?"</lumia_ooc>', "voice")).toEqual(["s:squints @Fennick", "s:really? @Fennick"]);
    expect(ooc(msg, "skip")).toEqual(["n:Brisk lit the stove.", "s:Kettle's on.", "n:The pot rattled."]);
    // The numbers run on in order, and each part is a paragraph of its own.
    const segs = h.box.splitSegments(msg, { ooc: "voice" });
    expect(segs.map((g: any) => g.i)).toEqual([0, 1, 2, 3]);
    const paras = segs.map((g: any) => g.para);
    expect(paras.every((v: number, k: number) => k === 0 || v >= paras[k - 1])).toBe(true);
    expect(new Set(paras).size).toBe(3);
    // The spellings Lumiverse's pattern reads, and a note with no name.
    expect(ooc("<lumia_ooc>one more</lumia_ooc>", "voice")).toEqual(["s:one more @Lumia"]);
    expect(ooc("<lumio_ooc>and one</lumio_ooc>", "voice")).toEqual(["s:and one @Lumia"]);
    expect(ooc('<LUMIAOOC name="Fennick">loud</LUMIAOOC>', "voice")).toEqual(["s:loud @Fennick"]);
    // A tag with no closer is not a note, the same as in Lumiverse.
    expect(ooc('<lumiaooc name="Fennick">no closer<lumiaooc>', "voice")).toEqual(["n:no closer"]);
    // A note inside thinking stays out, and so does one your own pattern hides.
    expect(ooc('<think><lumiaooc name="Fennick">planning</lumiaooc></think>Done.', "voice")).toEqual(["n:Done."]);
    expect(h.box.splitSegments(msg, { ooc: "voice", skips: [/<lumiaooc[\s\S]*?<\/lumiaooc>/g] }).some((g: any) => g.ooc)).toBe(false);
    expect([h.box.cleanSettings({}).oocRead, h.box.cleanSettings({ oocRead: "voice" }).oocRead, h.box.cleanSettings({ oocRead: "loud" }).oocRead]).toEqual(["narration", "voice", "narration"]);
  });

  test("nobody joins the cast from a temporary chat", async () => {
    const answer = JSON.stringify({ lines: [{ i: 0, speaker: "Assistant", text: "Sure." }, { i: 1, speaker: "Narrator", text: "Odric Vane said." }], new_speakers: [{ name: "Quay Clerk", gender: "male", about: "fast" }] });
    const text = '"Sure," Odric Vane said.';
    const t = host({ answers: [answer] });
    await t.ask({ type: "save", settings: { cast: [{ id: "n", name: "Narrator", kind: "narrator" }] } });
    const temp = (await t.ask({ type: "direct", chatId: "tmp1", messageId: "m1", swipeId: 0, name: "Assistant", temporary: true, text })).find((m: any) => m.type === "script").script;
    const kept = JSON.parse(t.files.get("u1/settings.json")).cast.map((m: any) => m.name);
    expect(temp.added).toEqual([]);
    expect(kept).toEqual(["Narrator"]);
    // The same reply in an ordinary chat adds its author and the people it finds.
    const o = host({ answers: [answer] });
    await o.ask({ type: "save", settings: { cast: [{ id: "n", name: "Narrator", kind: "narrator" }] } });
    await o.ask({ type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Assistant", text });
    const names = JSON.parse(o.files.get("u1/settings.json")).cast.map((m: any) => m.name);
    expect(names).toContain("Assistant");
    expect(names).toContain("Quay Clerk");
  });

  test("a note read in its own voice keeps its speaker, who joins the cast", async () => {
    const d = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Brisk", text: "Brisk lit the stove." }, { i: 1, speaker: "Brisk", text: "that stove line got me" }], new_speakers: [] })] });
    await d.ask({ type: "save", settings: { oocRead: "voice", cast: [{ id: "a", name: "Brisk", kind: "character" }] } });
    const out = await d.ask({ type: "direct", chatId: "c1", messageId: "m4", swipeId: 0, name: "Brisk", text: 'Brisk lit the stove.\n\n<lumiaooc name="Fennick">that stove line got me</lumiaooc>' });
    const sent = JSON.parse(d.calls.generate[0].messages[1].content).lines;
    expect(sent[1]).toMatchObject({ speaker: "Fennick", out_of_character: true });
    const script = out.find((m: any) => m.type === "script").script;
    // The Director named Brisk, and the note's own name wins.
    expect(script.lines[1].speaker).toBe("Fennick");
    expect(script.added).toContain("Fennick");
    expect(out.some((m: any) => m.type === "state_changed" && m.settings.cast.some((c: any) => c.name === "Fennick"))).toBe(true);
    expect(script.log.join(" ")).toContain("read in the voice of Fennick");
  });

  test("the words in a box are read as narration, as speech, or left out", () => {
    const msg = 'Odile pinned the card up.\n\n<div style="border:1px dashed #a96"><b>LOST CAT</b><br>Answers to Biscuit.</div>\n\n"Poor thing," Odile said.';
    const read = (b: string) => h.box.splitSegments(msg, { boxes: b }).map((g: any) => g.kind[0] + (g.box ? "B" : "") + ":" + g.text);
    expect(read("narration")).toEqual(["n:Odile pinned the card up.", "n:LOST CAT. Answers to Biscuit.", "s:Poor thing,", "n:Odile said."]);
    expect(read("speech")).toEqual(["n:Odile pinned the card up.", "sB:LOST CAT. Answers to Biscuit.", "s:Poor thing,", "n:Odile said."]);
    expect(read("skip")).toEqual(["n:Odile pinned the card up.", "s:Poor thing,", "n:Odile said."]);
    // A box around the whole reply is a wrapper, not a note in the story.
    expect(h.box.splitSegments('<div class="post">Odile waited. "Well?" she asked.</div>', { boxes: "speech" }).some((g: any) => g.box)).toBe(false);
    // Only the outermost box counts, with the boxes and table inside it.
    const nested = h.box.splitSegments('Odile looked.<div><div>Rent due</div><table><tr><td>May</td></tr></table></div>', { boxes: "speech" });
    expect(nested.map((g: any) => (g.box ? "B:" : "n:") + g.text)).toEqual(["n:Odile looked.", "B:Rent due. May."]);
    // A box inside thinking stays out.
    expect(h.box.splitSegments("<think><div>plan</div></think>Odile left.", { boxes: "speech" }).map((g: any) => g.text)).toEqual(["Odile left."]);
    // "voice" is the old name of "speech".
    expect([h.box.cleanSettings({}).boxRead, h.box.cleanSettings({ boxRead: "speech" }).boxRead, h.box.cleanSettings({ boxRead: "voice" }).boxRead, h.box.cleanSettings({ boxRead: "loud" }).boxRead]).toEqual(["narration", "speech", "speech", "narration"]);
  });

  test("the words in a box read as speech go to the character the Director picks", async () => {
    const d = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Brisk", text: "Brisk read the sign." }, { i: 1, speaker: "Brisk", text: "NO FISHING." }], new_speakers: [] })] });
    await d.ask({ type: "save", settings: { boxRead: "speech", cast: [{ id: "a", name: "Brisk", kind: "character" }] } });
    const out = await d.ask({ type: "direct", chatId: "c1", messageId: "m5", swipeId: 0, name: "Brisk", text: "Brisk read the sign.\n\n<div><b>NO FISHING</b></div>" });
    const sent = JSON.parse(d.calls.generate[0].messages[1].content).lines;
    expect(sent[1]).toMatchObject({ kind: "speech", text: "NO FISHING." });
    expect(sent[1].speaker).toBeUndefined();
    const script = out.find((m: any) => m.type === "script").script;
    expect(script.lines[1].speaker).toBe("Brisk");
    expect(script.added || []).not.toContain("Written text");
  });

  test("a Markdown link keeps its words, and an address on its own is read as its site's name", () => {
    expect(split("Tova pinned [the ferry times](https://example.org/ferry) to the wall.")).toEqual(["n:Tova pinned the ferry times to the wall."]);
    expect(split("A map. ![harbor map](https://example.org/map.png) She studied it.")).toEqual(["n:A map. She studied it."]);
    // An address on its own is read as its site's name, and keeps the punctuation after it.
    expect(split("See https://example.org/notes?id=4 for the list.")).toEqual(["n:See example.org for the list."]);
    expect(split('"Order from www.quillmarket.shop, today," Pell said. Pell typed http://localhost:8004/ping.')).toEqual(["s:Order from quillmarket.shop, today,", "n:Pell said. Pell typed localhost."]);
    expect(split("Tova sighed &hellip; &lt;nothing&gt; came. Q&amp;A.")).toEqual(["n:Tova sighed \u2026 nothing came. Q&A."]);
    // A word in square brackets on its own is still left out.
    expect(split("Tova waved. [OOC: brb]")).toEqual(["n:Tova waved."]);
  });

  test("faces typed with punctuation go with the emojis", () => {
    // Each face on its own, in speech, narration and parentheses.
    expect(split('"Fine ;-)" Tova grinned :D and left. ^_^')).toEqual(["s:Fine", "n:Tova grinned and left."]);
    expect(split('"Sure T_T" (she was not sure >_<) Rain fell. o_O')).toEqual(["s:Sure", "n:she was not sure Rain fell."]);
    expect(split('"Oh >///< stop" Tova hid her face. <3 :p :^)')).toEqual(["s:Oh stop", "n:Tova hid her face."]);
    // The same face typed with backslashes.
    expect(split('"Stop it 0\\\\\\0" Tova laughed >\\\\\\< and looked away.')).toEqual(["s:Stop it", "n:Tova laughed and looked away."]);
    expect(split("Tova typed `rivet_kid: you saw that?? o\\\\\\o` and hid.", { backticks: "speech" })).toEqual(["n:Tova typed", "s:rivet_kid: you saw that??", "n:and hid."]);
    expect(split('"Again? u_u" Two faces side by side :) :(')).toEqual(["s:Again?", "n:Two faces side by side"]);
    // Near misses stay: a label, a list number, a decimal, a time and an address.
    expect(split("Plan B: wait (item 8) for 0.5 seconds at 3:00 by example.org/a:b")).toEqual(["n:Plan B: wait item 8 for 0.5 seconds at 3:00 by example.org/a:b"]);
    // With Send emojis to the voice on, faces stay too.
    expect(split('"Fine ;-)"', { emojis: true })[0]).toContain(";-)");
  });

  test("common kaomoji and Western faces are faces too", () => {
    // Kaomoji with marks that are not ASCII, with their arms and what they hold.
    expect(split("Brin shrugged ¯\\_(ツ)_/¯ and left.")).toEqual(["n:Brin shrugged and left."]);
    expect(split("Pell lost again (╯°□°)╯︵ ┻━┻ and sulked.")).toEqual(["n:Pell lost again and sulked."]);
    expect(split('"Sure ( ͡° ͜ʖ ͡°)" Brin winked.')).toEqual(["s:Sure", "n:Brin winked."]);
    expect(split("Odd (´・ω・`) then ಠ_ಠ then ʕ•ᴥ•ʔ then ٩(◕‿◕)۶ then ヽ(°〇°)ﾉ then m(_ _)m then (°_°) done.")).toEqual(["n:Odd then then then then then then done."]);
    // A period after a face still ends the sentence.
    expect(split("Brin sighed ಠ_ಠ. Pell left ┻━┻.")).toEqual(["n:Brin sighed. Pell left."]);
    // Kaomoji typed in ASCII, inside parentheses.
    expect(split("Pell grinned (^_^) and sighed (-_-) and cried (T_T) and blushed (#^.^#) and (^_^;) done.")).toEqual(["n:Pell grinned and sighed and cried and blushed and done."]);
    // More Western faces.
    expect(split("Wink ;D cry :'( mad >:( halo O:) grin =D unsure :S dead x_x dizzy @_@ meh ._. sob T-T eyes >.> wow o.O ha XD yay \\o/ hi o/ end.")).toEqual(["n:Wink cry mad halo grin unsure dead dizzy meh sob eyes wow ha yay hi end."]);
    // Faces typed backwards, mouth first.
    expect(split("Marta waved (: and frowned ): then winked (; and (-: and )-: and ):< and )': and (= done.")).toEqual(["n:Marta waved and frowned then winked and and and and and done."]);
    // With a letter for the mouth, only at the end of a line or before a closing mark.
    expect(split('"The kettle broke D:" Marta laughed. Then c:')).toEqual(["s:The kettle broke", "n:Marta laughed. Then"]);
    expect(split("Fine /:\nGood d:")).toEqual(["n:Fine Good"]);
    // A mouth repeats only as itself, so the ) after :D closes the parentheses.
    expect(split("Brin waited (laughs :D) and left. :)) :DD")).toEqual(["n:Brin waited laughs and left."]);
  });

  test("text that looks like a face but is not stays as written", () => {
    const near = [
      "Turn to (see page 4) and (she said no) and (1/2) and (a) and (0.0) and (0-0).",
      "Solve x^2 at 3:00 for Plan B: 0.5 of C++ by example.org/a_b and https://example.org/~a/x_x?q=:) today.",
      "It ended 2-0 at 0:00 and 10:30, then T.O. and U.T. Austin, 8) and item 8) -- ... !? => =/=",
      "**Bold** and *soft* and ~~gone~~.\n- a list item\n> a quoted line\n# A heading\n***",
      "\u2014 Come here, \u2014 she said. -- Fine -- he said.",
      "（笑） ジョン・スミス ノー Д. Иванов Дд (°C) (90°) 45° ・・・ ━━━━ \u2022",
      "[OOC] (ToT) (x) (c)",
      "Plan D: wait for the bus. Option c: walk. Exhibit d: the map. And/: or (see: notes) and item (a): here.",
    ];
    // Each reads the same with faces left out as with them sent.
    for (const t of near) expect(split(t)).toEqual(split(t, { emojis: true }));
    expect(split("Turn to (see page 4) and (she said no) and (1/2) today.")).toEqual(["n:Turn to see page 4 and she said no and 1/2 today."]);
    // Parentheses read as thoughts keep their text.
    expect(split("Brin nodded (she said no) (^_^) and left.", { parens: "thought" })).toEqual(["n:Brin nodded", "s:she said no", "n:and left."]);
  });

  test("your own faces: left out, or read as the words after them", () => {
    const own = "\\o/ = hooray\n^_^\nxD = so very funny\n:3 = smug\n:3c = very smug\nuwu";
    const segs = (t: string, o: any = {}) => h.box.splitSegments(t, Object.assign({ ownFaces: own }, o));
    // A face with words is read as the words, and a face on its own is left out.
    expect(segs('"I passed \\o/" Pell said ^_^. uwu').map((g: any) => g.text)).toEqual(["I passed hooray", "Pell said."]);
    // Your own list comes before the built-in faces, so xD is read.
    expect(segs("Brin laughed xD and left.").map((g: any) => g.text)).toEqual(["Brin laughed so very funny and left."]);
    // It works with Send emojis to the voice on too, and a face with no
    // words is still left out then.
    expect(segs("Brin laughed xD and left ^_^ :)", { emojis: true }).map((g: any) => g.text)).toEqual(["Brin laughed so very funny and left:)"]);
    // The longest face first, so :3c is not read as :3 and a c.
    expect(segs("Pell grinned :3c and :3 too.").map((g: any) => g.text)).toEqual(["Pell grinned very smug and smug too."]);
    // Only a face standing on its own: a face inside a word is read.
    expect(segs("Brin typed a^_^b and fooxD.").map((g: any) => g.text)).toEqual(["Brin typed a^_^b and fooxD."]);
    // Each line notes where the words for a face are, by word, so the panel
    // can light the face in the chat.
    const g = segs("Pell grinned :3c, then laughed xD!")[0];
    expect(g.text).toBe("Pell grinned very smug, then laughed so very funny!");
    expect(g.faces).toEqual([{ face: ":3c", at: 2, n: 2 }, { face: "xD", at: 6, n: 3 }]);
    // Marks that would start speech, an aside or a tag are taken out of the words.
    expect(h.box.splitSegments('Brin waved o7 and left.', { ownFaces: 'o7 = "salute" (stiff) *now* [loud]' }).map((x: any) => x.text)).toEqual(["Brin waved salute stiff now loud and left."]);
    // A face such as =) keeps its own "=".
    expect(h.box.splitSegments("Pell smiled =) then.", { ownFaces: "=) = cheerful" }).map((x: any) => x.text)).toEqual(["Pell smiled cheerful then."]);
    // Kept with the account, and kept whole: the list has no character limit.
    expect(h.box.cleanSettings({}).ownFaces).toBe("");
    expect(h.box.cleanSettings({ ownFaces: "\\o/ = hooray" }).ownFaces).toBe("\\o/ = hooray");
    expect(h.box.cleanSettings({ ownFaces: "x".repeat(50000) }).ownFaces.length).toBe(50000);
  });

  test("emojis in a line are not sent to the voice", () => {
    expect(split('Tova grinned 😏 and waved. "See you later! 👋❤️"')).toEqual(["n:Tova grinned and waved.", "s:See you later!"]);
    expect(split('"Fine 🙄." She left. ✨💫 👍🏽 🇺🇸')).toEqual(["s:Fine.", "n:She left."]);
    // With Send emojis to the voice on, they stay.
    expect(split("Tova grinned 😏 and waved.", { emojis: true })).toEqual(["n:Tova grinned 😏 and waved."]);
    expect([h.box.cleanSettings({}).emojisOn, h.box.cleanSettings({ emojisOn: true }).emojisOn]).toEqual([false, true]);
    // A music note still marks a line as sung.
    expect(h.box.splitSegments('"🎵 Over the hills 🎶"').map((g: any) => [g.text, !!g.sung])).toEqual([["Over the hills", true]]);
  });

  test("text between asterisks read as narration joins the narration beside it", () => {
    expect(split("Tova waited. *checks the latch* Nothing moved.")).toEqual(["n:Tova waited. checks the latch Nothing moved."]);
  });

  test("trackers, status lines and bars are left out", () => {
    const text = 'Brin set the lamp down. "Night shift again."\n\nTime: 11:20 PM\n| Mood | tired |\n📍 The east dock\nStamina ▓▓▓░░\n【Day 4】\n<details><summary>Notes</summary>Owes a favor.</details>';
    expect(split(text, { skips: skips() })).toEqual(["n:Brin set the lamp down.", "s:Night shift again."]);
  });

  test("so are trackers in a quoted line, bars of ▰▱ and a ~~~ block with a name", () => {
    const text = 'Brin set the lamp down.\n\n> **Mood:** tense\n> Place: the mill\n> HP: 20/40\n\nStamina ▰▰▰▱▱\n\n~~~json\n{"oil": "two jars",\n "mood": "wary"}\n~~~\n\nBram hung up his coat.';
    expect(split(text, { skips: skips() }).join(" ")).toBe("n:Brin set the lamp down. n:Bram hung up his coat.");
  });

  test("a quoted line of the story and a bare ~~~ between scenes lose no words", () => {
    const text = "> Bram: Run to the pier!\n\nBrin ran.\n\n~~~\n\nThe tide was out.\n\n~~~\n\nMorning came.";
    const got = split(text, { skips: skips() }).join(" ");
    for (const s of ["Run to the pier", "Brin ran.", "The tide was out.", "Morning came."]) expect(got).toContain(s);
  });

  test("a narration line with a colon and no number stays", () => {
    expect(split("The sign read: closed for the season.", { skips: skips() })).toEqual(["n:The sign read: closed for the season."]);
  });

  test("a pattern that would stall or match everywhere is refused, with why", () => {
    const got = h.box.makePatterns("(a+)+b\n^\n[unclosed\nstatus: \\d+");
    expect(got.list.length).toBe(1);
    expect(got.bad.length).toBe(3);
    expect(got.bad.join(" ")).toContain("repeat inside a repeat");
  });
});

describe("the words never change", () => {
  const h = host();
  test("tags, capitals, ellipses and dashes are allowed", () => {
    expect(h.box.sameWords("[quietly] I KNEW it... all along -", "I knew it all along.")).toBe(true);
  });
  test("a changed word is caught", () => {
    expect(h.box.sameWords("[quietly] I knew it the whole time.", "I knew it all along.")).toBe(false);
  });
  test("a dropped word is caught", () => {
    expect(h.box.sameWords("I knew it.", "I knew it all along.")).toBe(false);
  });
});

describe("tags", () => {
  const h = host();
  test("tags that can only be seen are dropped", () => {
    expect(h.box.cleanTags("[smiles] Hello [nods] there.", plainRules).text).toBe("Hello there.");
  });
  test("with Whispers and barely on, such tags and notes stay in, and the Director is told", async () => {
    const on = Object.assign({}, plainRules, { whispersOn: true });
    expect(h.box.cleanTags("[whispers] Mind the step. [barely awake] What?", on).tags).toEqual(["whispers", "barely awake"]);
    expect(h.box.cleanStyle("a low whisper", true)).toBe("a low whisper");
    // A tag that cannot be heard is still taken out.
    expect(h.box.cleanTags("[smiles] Mind the step.", on).tags).toEqual([]);
    for (const whispersOn of [false, true]) {
      const d = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Petra", text: "[whispers] Mind the step." }, { i: 1, speaker: "Narrator", text: "Petra said." }] })] });
      await d.ask({ type: "save", settings: { whispersOn, prompt: "My own prompt: whisper everything.", cast: [{ id: "x", name: "Petra", kind: "character" }] } });
      const out = await d.ask({ type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Petra", text: '"Mind the step." Petra said.' });
      const line = out.find((m: any) => m.type === "script").script.lines[0].text;
      expect(line).toBe(whispersOn ? "[whispers] Mind the step." : "Mind the step.");
      expect(JSON.parse(d.calls.generate[0].messages[1].content).rules.whispers).toBe(whispersOn);
    }
  });

  test("tags that whisper or are barely something are dropped, and so is such a style note", () => {
    const got = h.box.cleanTags("[whispering] Close the gate. [barely holding it together] Now. [Whispers] Go. [out of breath] Run.", plainRules);
    expect(got.text).toBe("Close the gate. Now. Go. [out of breath] Run.");
    expect(got.tags).toEqual(["out of breath"]);
    expect([h.box.cleanStyle("a low whisper"), h.box.cleanStyle("barely audible"), h.box.cleanStyle("trying not to laugh")]).toEqual(["", "", "trying not to laugh"]);
  });
  test("a style note keeps its words when it ends with a period or holds other punctuation", () => {
    const got = ["picking each word, slow.", "can\u2019t stop grinning", "flat; voice cracking", "dry (tired)", "loud \u2014 almost shouting", "eyes on the clock at 2:40", "\u201cquick and low\u201d"].map((x) => h.box.cleanStyle(x));
    expect(got).toEqual(["picking each word, slow", "can't stop grinning", "flat, voice cracking", "dry, tired", "loud, almost shouting", "eyes on the clock at 2:40", "quick and low"]);
    expect(h.box.cleanTags("[can\u2019t stop laughing] Fine.", plainRules).tags).toEqual(["can't stop laughing"]);
  });
  test("a tag that is too long is dropped", () => {
    expect(h.box.cleanTags("[speaking slowly and carefully while she counts the coins] Hi.", plainRules).text).toBe("Hi.");
  });
  test("no more tags than the rules allow", () => {
    const got = h.box.cleanTags("[quietly] One [sighs] two [laughs] three.", plainRules);
    expect(got.tags).toEqual(["quietly", "sighs"]);
    expect(got.text).toBe("[quietly] One [sighs] two three.");
  });
  test("breaths and laughs go when that switch is off", () => {
    const got = h.box.cleanTags("[quietly] One [sighs] two.", Object.assign({}, plainRules, { breathsOn: false }));
    expect(got.text).toBe("[quietly] One two.");
  });
  test("all voice tags go when voice tags are off", () => {
    expect(h.box.cleanTags("[quietly] One.", Object.assign({}, plainRules, { tagsOn: false })).text).toBe("One.");
  });
  test("a sound tag may be long and carry a quoted shout", () => {
    const got = h.box.cleanTags('Pass the salt. [sound of a pan clattering in the next room, someone shouting "my fault!"]', plainRules);
    expect(got.sounds).toEqual(['sound of a pan clattering in the next room, someone shouting "my fault!"']);
    expect(got.tags).toEqual([]);
  });
  test("one sound tag in a line at most", () => {
    const got = h.box.cleanTags("[sound of thunder] Go. [sound of a dog barking]", plainRules);
    expect(got.sounds.length).toBe(1);
    expect(got.text).toBe("[sound of thunder] Go.");
  });
  test("sound tags go when sounds are made as effects", () => {
    const got = h.box.cleanTags("[sound of thunder] Go.", Object.assign({}, plainRules, { soundTags: false }));
    expect(got.text).toBe("Go.");
  });
});

describe("keys to pause and play are saved", () => {
  const h = host();
  test("off by default, on Alt+P", () => {
    const d = h.box.cleanSettings({});
    expect([d.pauseKeyOn, d.pauseKey]).toEqual([false, "Alt+P"]);
  });
  test("keys the panel writes are kept", () => {
    expect(h.box.cleanSettings({ pauseKey: "Ctrl+Shift+J" }).pauseKey).toBe("Ctrl+Shift+J");
    expect(h.box.cleanSettings({ pauseKey: "Cmd+F8" }).pauseKey).toBe("Cmd+F8");
  });
  test("a key on its own, or anything else, goes back to Alt+P", () => {
    for (const bad of ["P", "Shift+P", "Alt+", "<b>Alt+P</b>", 7, null, "Ctrl+K", "Cmd+L", "Ctrl+Shift+K", "Ctrl+Shift+U"]) expect(h.box.cleanSettings({ pauseKey: bad }).pauseKey).toBe("Alt+P");
  });
});

describe("how the cast is sorted is saved", () => {
  const h = host();
  test("the old Speech and plain-text choices move to Quoted text and Undecorated text", () => {
    const d = h.box.cleanSettings({});
    expect([d.asterisks, d.quotedText, d.plainText, d.speechMarks]).toEqual(["narration", "speech", "narration", "auto"]);
    expect(h.box.cleanSettings({ speechRead: "skip" }).quotedText).toBe("skip");
    const plain = h.box.cleanSettings({ speechMarks: "plain" });
    expect([plain.plainText, plain.speechMarks]).toEqual(["speech", "auto"]);
    expect(h.box.cleanSettings({ speechRead: "skip", quotedText: "narration" }).quotedText).toBe("narration");
    expect(h.box.cleanSettings({ asterisks: "thought" }).asterisks).toBe("thought");
    expect([d.parens, h.box.cleanSettings({ parens: "skip" }).parens, h.box.cleanSettings({ parens: "speech" }).parens]).toEqual(["narration", "skip", "narration"]);
    expect("speechRead" in h.box.cleanSettings({ speechRead: "skip" })).toBe(false);
  });

  test("by kind by default, and only the known ways are kept", () => {
    expect(h.box.cleanSettings({}).castSort).toBe("kind");
    for (const how of ["az", "za", "voice", "own"]) expect(h.box.cleanSettings({ castSort: how }).castSort).toBe(how);
    expect(h.box.cleanSettings({ castSort: "newest" }).castSort).toBe("kind");
  });
  test("a cast moved by hand in 1.5.0 keeps its own order", () => {
    expect(h.box.cleanSettings({ castSorted: false }).castSort).toBe("own");
    expect(h.box.cleanSettings({ castSorted: true }).castSort).toBe("kind");
    expect(h.box.cleanSettings({ castSorted: false, castSort: "az" }).castSort).toBe("az");
  });
});

describe("a quote split by a speech tag is read as one line", () => {
  const h = host();
  const cast = h.box.cleanSettings({ cast: [{ id: "m", name: "Marisol", kind: "character" }] }).cast;
  const lines = (text) => h.box.applyDirection(h.box.splitSegments(text), null, cast, "Marisol", {}, plainRules).lines;
  const join = (text, change) => {
    const segs = h.box.splitSegments(text);
    const ls = h.box.applyDirection(segs, null, cast, "Marisol", {}, plainRules).lines;
    if (change) change(ls);
    return JSON.parse(JSON.stringify(h.box.joinSplitQuotes(ls, segs)));
  };
  const text = 'Marisol set down the cup. "This," she said, tapping the rim, "was my grandmother\'s."';

  test("the two pieces become one line, and the tag is read after it", () => {
    expect(lines(text).map((l) => l.kind)).toEqual(["narration", "speech", "narration", "speech"]);
    const got = join(text);
    expect(got.map((l) => l.kind)).toEqual(["narration", "speech", "narration"]);
    expect(got[1].plain).toBe("This, was my grandmother's.");
    expect(got[1].speaker).toBe("Marisol");
    expect(got[1].resume).toBe(1);
    expect(got[2].plain).toBe("she said, tapping the rim,");
    expect(got[2].inside).toBe(true);
    expect(got[0].resume).toBeUndefined();
    expect(got[0].inside).toBeUndefined();
  });

  test("tags count as parts where the second piece starts", () => {
    const got = join(text, (ls) => (ls[1].text = "[softly] This,"));
    expect(got[1].text).toBe("[softly] This, was my grandmother's.");
    expect(got[1].resume).toBe(2);
  });

  test("a first piece that ends a sentence, or a second that starts one, stays apart", () => {
    expect(join('"Wait." She said it twice. "the boat is gone."').length).toBe(3);
    expect(join('"Wait," she said, "The boat is gone."').length).toBe(3);
    expect(join('"Wait!" she said, "the boat is gone."').length).toBe(3);
    // Trailing off is not the end of the sentence.
    expect(join('"I thought..." she said, "the boat was ours."').length).toBe(2);
    expect(join('"I thought\u2014" she said, "the boat was ours."').length).toBe(2);
  });

  test("a quote that goes on after a dash stays in order, with what cut in between", () => {
    const t = '"Stop-" *crack* "-pulling at the rope," Marisol said.';
    expect(join(t).map((l) => l.plain)).toEqual(lines(t).map((l) => l.plain));
    expect(join('"Stop\u2014" A gull shrieked. "\u2014pulling at it."').length).toBe(3);
  });

  test("pieces in two paragraphs, or by two people, stay apart", () => {
    expect(join('"Wait," she said.\n\n"the boat is gone."').length).toBe(3);
    expect(join(text, (ls) => (ls[3].speaker = "Narrator")).length).toBe(4);
  });

  test("something that belongs between the pieces keeps them apart", () => {
    const apart = (change) => join(text, change).length;
    expect(apart(() => {})).toBe(3);
    expect(apart((ls) => (ls[1].after = "a cup clinks"))).toBe(4);
    expect(apart((ls) => (ls[3].before = "a cup clinks"))).toBe(4);
    expect(apart((ls) => (ls[3].scene = "the kitchen"))).toBe(4);
    expect(apart((ls) => (ls[3].mood = "warm"))).toBe(4);
    expect(apart((ls) => (ls[3].background = [{ sound: "rain", level: "faint" }]))).toBe(4);
    expect(apart((ls) => (ls[3].sung = true))).toBe(4);
    expect(apart((ls) => (ls[3].together = ["Odo"]))).toBe(4);
    expect(apart((ls) => (ls[1].faces = [{ face: ":)", at: 0, words: 1 }]))).toBe(4);
  });

  test("what each piece carries goes with the line", () => {
    const got = join(text, (ls) => {
      ls[1].tags = ["softly"];
      ls[3].tags = ["warmly"];
      ls[3].inSounds = ["sound of a cup"];
      ls[1].before = "a chair scrapes";
      ls[3].after = "a door shuts";
      ls[3].big = true;
      ls[3].style = "fond";
    });
    expect(got[1].tags).toEqual(["softly", "warmly"]);
    expect(got[1].inSounds).toEqual(["sound of a cup"]);
    expect(got[1].before).toBe("a chair scrapes");
    expect(got[1].after).toBe("a door shuts");
    expect(got[1].big).toBe(true);
    expect(got[1].style).toBe("fond");
  });

  test("the narration inside a quote is never joined to the paragraph after it", () => {
    const t = text + "\n\nThe kettle began to whistle.";
    const segs = h.box.splitSegments(t);
    const ls = h.box.joinSplitQuotes(h.box.applyDirection(segs, null, cast, "Marisol", {}, plainRules).lines, segs);
    const got = JSON.parse(JSON.stringify(h.box.joinNarration(ls)));
    expect(got.map((l) => l.plain)).toEqual(["Marisol set down the cup.", "This, was my grandmother's.", "she said, tapping the rim,", "The kettle began to whistle."]);
  });

  test("the lines given are not changed", () => {
    const segs = h.box.splitSegments(text);
    const ls = h.box.applyDirection(segs, null, cast, "Marisol", {}, plainRules).lines;
    const before = JSON.stringify(ls);
    h.box.joinSplitQuotes(ls, segs);
    expect(JSON.stringify(ls)).toBe(before);
  });
});

describe("narration paragraphs in a row are read as one take", () => {
  const h = host();
  const text = 'The tide came in over the stones.\n\nGulls circled the empty pier.\n\n"Who left the lantern lit?" Odo asked.\n\nNobody answered.\n\nRain began on the tin roof.';
  const cast = h.box.cleanSettings({ cast: [{ id: "o", name: "Odo", kind: "character" }] }).cast;
  const lines = () => h.box.applyDirection(h.box.splitSegments(text), null, cast, "Odo", {}, plainRules).lines;
  const join = (ls) => JSON.parse(JSON.stringify(h.box.joinNarration(ls)));

  test("paragraphs next to each other become one line, and speech stays apart", () => {
    const got = join(lines());
    expect(got.map((l) => l.kind)).toEqual(["narration", "speech", "narration"]);
    expect(got[0].plain).toBe("The tide came in over the stones.\n\nGulls circled the empty pier.");
    expect(got[0].text).toBe("The tide came in over the stones.\n\nGulls circled the empty pier.");
    expect(got[0].i).toBe(0);
    expect(got[2].plain).toBe("Odo asked.\n\nNobody answered.\n\nRain began on the tin roof.");
  });

  test("the lines given are not changed", () => {
    const ls = lines();
    const before = JSON.stringify(ls);
    h.box.joinNarration(ls);
    expect(JSON.stringify(ls)).toBe(before);
  });

  test("a paragraph with something of its own stays a line of its own", () => {
    const apart = (change) => {
      const ls = lines();
      change(ls[0], ls[1]);
      return join(ls).length;
    };
    expect(apart(() => {})).toBe(3);
    expect(apart((a) => (a.after = "a gull calls"))).toBe(4);
    expect(apart((a, b) => (b.before = "a door creaks"))).toBe(4);
    expect(apart((a, b) => (b.style = "slower"))).toBe(4);
    expect(apart((a, b) => (b.scene = "the pier"))).toBe(4);
    expect(apart((a, b) => (b.mood = "uneasy"))).toBe(4);
    expect(apart((a, b) => (b.background = [{ sound: "surf", level: "faint" }]))).toBe(4);
    expect(apart((a, b) => (b.sung = true))).toBe(4);
    expect(apart((a, b) => (b.big = true))).toBe(4);
    expect(apart((a, b) => (b.note = "Read as written."))).toBe(4);
    expect(apart((a, b) => (b.faces = [{ face: ":)", at: 0, words: 1 }]))).toBe(4);
    // The same note on how both are said still joins them.
    expect(apart((a, b) => (a.style = b.style = "slower"))).toBe(3);
  });

  test("a take stays under 1000 characters", () => {
    const ls = lines();
    ls[1].text = ls[1].plain = "Gulls ".repeat(170).trim();
    expect(join(ls).length).toBe(4);
  });

  test("tags and sounds inside the lines are kept", () => {
    const ls = lines();
    ls[0].tags = ["[sigh]"];
    ls[1].inSounds = ["sound of waves"];
    const got = join(ls);
    expect(got[0].tags).toEqual(["[sigh]"]);
    expect(got[0].inSounds).toEqual(["sound of waves"]);
  });

  test("the switch is on by default, and Voice speed is held to its range", () => {
    expect(h.box.cleanSettings({}).joinNarration).toBe(true);
    expect(h.box.cleanSettings({ joinNarration: false }).joinNarration).toBe(false);
    expect(h.box.cleanSettings({}).voiceSpeed).toBe(1);
    expect(h.box.cleanSettings({ voiceSpeed: 1.5 }).voiceSpeed).toBe(1.5);
    expect(h.box.cleanSettings({ voiceSpeed: 9 }).voiceSpeed).toBe(2);
    expect(h.box.cleanSettings({ voiceSpeed: 0.1 }).voiceSpeed).toBe(0.5);
  });
});

describe("the Director's answer", () => {
  const h = host();
  const segs = () => h.box.splitSegments('Mara turned. "Not again." "Again," Tobin said.');
  const cast = h.box.cleanSettings({
    cast: [
      { id: "a", name: "Mara Vell", kind: "character" },
      { id: "b", name: "Tobin", kind: "npc", aliases: ["the smith"] },
    ],
  }).cast;
  const rules = Object.assign({}, plainRules, { sounds: true, effects: true, narrationRead: true, findSpeakers: true, bigMoments: true });

  test("JSON is found inside a code fence or after a sentence", () => {
    expect(h.box.parseJsonObject('Here you go:\n```json\n{"lines":[]}\n```')).toEqual({ lines: [] });
    expect(h.box.parseJsonObject('Sure. {"lines":[{"i":0}]} Done.')).toEqual({ lines: [{ i: 0 }] });
    expect(h.box.parseJsonObject("no json here")).toBe(null);
  });

  test("a line with changed words is read as written, with a note", () => {
    const got = h.box.applyDirection(segs(), { lines: [{ i: 1, speaker: "Mara", text: "[flat] Not this again." }] }, cast, "Mara Vell", {}, rules);
    expect(got.lines[1].text).toBe("Not again.");
    expect(got.lines[1].note).toContain("changed the words");
  });

  test("a first name finds the cast member", () => {
    const got = h.box.applyDirection(segs(), { lines: [{ i: 1, speaker: "Mara", text: "[flat] Not again." }] }, cast, "Someone", {}, rules);
    expect(got.lines[1].speaker).toBe("Mara Vell");
    expect(got.lines[1].text).toBe("[flat] Not again.");
  });

  test("an alias finds the cast member", () => {
    const got = h.box.applyDirection(segs(), { lines: [{ i: 2, speaker: "the smith", text: "Again," }] }, cast, "Mara Vell", {}, rules);
    expect(got.lines[2].speaker).toBe("Tobin");
  });

  test("a speaker the Decision model picked is kept", () => {
    const got = h.box.applyDirection(segs(), { lines: [{ i: 1, speaker: "Tobin", text: "Not again." }] }, cast, "Mara Vell", { 1: "Mara Vell" }, rules);
    expect(got.lines[1].speaker).toBe("Mara Vell");
  });

  test("every line is kept, even ones the Director left out", () => {
    const got = h.box.applyDirection(segs(), { lines: [] }, cast, "Mara Vell", {}, rules);
    expect(got.lines.length).toBe(segs().length);
    expect(got.log.join(" ")).toContain("left out");
  });

  test("new speakers are found, and people already in the cast are not added twice", () => {
    const got = h.box.applyDirection(segs(), { lines: [], new_speakers: [{ name: "Old Harl", gender: "male", about: "rough" }, { name: "Tobin" }, { name: "Narrator" }] }, cast, "Mara Vell", {}, rules);
    expect(got.newSpeakers.map((s: any) => s.name)).toEqual(["Old Harl"]);
  });

  test("what the Director writes about a new speaker is kept whole, however many are new", async () => {
    const about = "ferry clerk near retirement, reads every ticket number aloud twice, loses the thread when somebody coughs, and starts the whole sentence over from the top";
    const names = ["Orla", "Fenwick", "Tamsa", "Bruno", "Ilke", "Rusk", "Petra", "Wendell"];
    const got = h.box.applyDirection(segs(), { lines: [], new_speakers: names.map((name) => ({ name, voice_type: "any", about })) }, cast, "Mara Vell", {}, rules);
    expect(got.newSpeakers.map((s: any) => s.name)).toEqual(names);
    expect(got.newSpeakers.every((s: any) => s.about === about)).toBe(true);
    // And it reaches the cast whole.
    expect(h.box.cleanMember({ id: "c9", name: "Orla", note: got.newSpeakers[0].about }).note).toBe(about);
  });

  // The prompt asks for "voice_type" in the Cast tab's words. It is saved as
  // casts always were, and "gender" from a prompt of your own still works.
  test("a new speaker's voice type is read in the Cast tab's words, and the old ones", async () => {
    const got = h.box.applyDirection(segs(), { lines: [], new_speakers: [
      { name: "Quill", voice_type: "neutral" }, { name: "Dorran", voice_type: "any" }, { name: "Ysa", voice_type: "Female" },
      { name: "Pell", gender: "nonbinary" }, { name: "Mott", gender: "unknown" }, { name: "Brin", gender: "male" }, { name: "Cato" },
    ] }, cast, "Mara Vell", {}, rules);
    expect(got.newSpeakers.map((s: any) => s.name + ":" + s.gender)).toEqual(["Quill:nonbinary", "Dorran:unknown", "Ysa:female", "Pell:nonbinary", "Mott:unknown", "Brin:male", "Cato:unknown"]);
    const state = (await host({}).ask({ type: "load" })).find((m: any) => m.type === "state");
    expect(state.builtInPrompt).toContain('"voice_type" (female, male, neutral or any)');
    expect(state.builtInPrompt).not.toMatch(/nonbinary or unknown/);
  });

  test("effects are dropped when sounds are made in the voice", () => {
    const voiceOnly = Object.assign({}, rules, { effects: false });
    const got = h.box.applyDirection(segs(), { lines: [{ i: 0, speaker: "Narrator", text: "Mara turned.", after: "a door creaking" }] }, cast, "Mara Vell", {}, voiceOnly);
    expect(got.lines[0].after).toBe("");
  });

  test("a sound inside narration goes when narration is not read", () => {
    const noNarration = Object.assign({}, rules, { narrationRead: false });
    const got = h.box.applyDirection(segs(), { lines: [{ i: 0, speaker: "Narrator", text: "[sound of boots on stone] Mara turned." }] }, cast, "Mara Vell", {}, noNarration);
    expect(got.lines[0].text).toBe("Mara turned.");
  });
});

describe("directing a message, end to end", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Mara Vell", text: 'Mara set the cup down. "Fine."' };
  const good = JSON.stringify({
    lines: [
      { i: 0, speaker: "Narrator", text: "Mara set the cup down.", after: "a ceramic cup set on wood" },
      { i: 1, speaker: "Mara Vell", text: "[flatly] Fine." },
    ],
    new_speakers: [],
  });

  // A panel whose page was put away asks again under the same id. That ask
  // shares the run, or takes its answer once done, so the Director is asked
  // once. fresh is on, so a kept script cannot stand in for the shared run.
  test("an ask sent again under the same id asks the Director once", async () => {
    const h = host({ answers: [good, good, good], slowMs: 300 });
    const again = Object.assign({}, msg, { requestId: "same-id", fresh: true });
    const [a, b] = await Promise.all([h.ask(again), h.ask(again)]);
    const c = await h.ask(again);
    expect(h.calls.generate.length).toBe(1);
    for (const out of [a, b, c]) expect(out.some((m) => m.type === "script" && m.requestId === "same-id")).toBe(true);
    await h.ask(Object.assign({}, msg, { requestId: "other-id", fresh: true }));
    expect(h.calls.generate.length).toBe(2);
  });

  // The panel waits through a slow Director only while the backend says it
  // is still working, so the backend says so every 10 seconds.
  test("a slow Director is reported as still working, and the script still comes", async () => {
    const h = host({ answers: [good], slowMs: 10600 });
    const out = await h.ask(msg);
    const types = out.map((m) => m.type);
    expect(types.indexOf("working")).toBeGreaterThanOrEqual(0);
    expect(types.indexOf("working")).toBeLessThan(types.indexOf("script"));
    expect(out.filter((m) => m.type === "working").every((m) => m.requestId === out.find((x) => x.type === "script").requestId)).toBe(true);
    // Nothing more is said once the answer is sent.
    const after = h.sent.length;
    await new Promise((r) => setTimeout(r, 10500));
    expect(h.sent.length).toBe(after);
  }, 30000);

  // A display name is only for the panel. The Director finds lines by name.
  test("a display name is kept, and never sent to the Director", async () => {
    const h = host({ answers: [good] });
    await h.ask({ type: "save", settings: { cast: [{ id: "n", name: "Narrator", kind: "narrator", display: "Old Wren" }, { id: "a", name: "Mara Vell", kind: "character", display: "The Captain" }] } });
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.cast.map((m: any) => m.display)).toEqual(["Old Wren", "The Captain"]);
    await h.ask(msg);
    const sent = JSON.stringify(h.calls.generate[0]);
    expect(sent.indexOf("Mara Vell")).toBeGreaterThan(-1);
    expect(sent.indexOf("The Captain")).toBe(-1);
    expect(sent.indexOf("Old Wren")).toBe(-1);
  });

  test("the script comes back tagged, to the user who asked", async () => {
    const h = host({ answers: [good] });
    const out = await h.ask(msg, "u7");
    const script = out.find((m) => m.type === "script").script;
    expect(script.lines[1].text).toBe("[flatly] Fine.");
    expect(script.directed).toBe(true);
    // backend_ready goes to every panel when the backend starts, and carries
    // nothing but its type.
    const answers = h.sent.filter((s) => !(s.msg && s.msg.type === "backend_ready"));
    expect(answers.every((s) => s.userId === "u7")).toBe(true);
  });

  test("the tokens the Director read and wrote are counted for the message", async () => {
    const h = host({ answers: [good] });
    const script = (await h.ask(msg)).find((m) => m.type === "script").script;
    expect(script.sent).toBeGreaterThan(100);
    expect(script.back).toBeGreaterThan(10);
    expect(script.counted).toBe(false);
  });

  test("the author joins the cast the first time they speak", async () => {
    const h = host({ answers: [good] });
    await h.ask(msg);
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.cast.map((c: any) => c.name)).toContain("Mara Vell");
  });

  test("a persona's message adds them as a persona", async () => {
    const h = host({ answers: [good] });
    await h.ask(Object.assign({}, msg, { name: "Wyn", isUser: true }));
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.cast.find((c: any) => c.name === "Wyn").kind).toBe("persona");
  });

  test("a new speaker the Director finds is added as an NPC, marked as added by the AI", async () => {
    const answer = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara set the cup down." }], new_speakers: [{ name: "Ferryman", gender: "male", about: "slow and low" }] });
    const h = host({ answers: [answer] });
    const out = await h.ask(msg);
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    const f = saved.cast.find((c: any) => c.name === "Ferryman");
    expect(f.kind).toBe("npc");
    expect(f.addedBy).toBe("ai");
    expect(out.some((m) => m.type === "state_changed")).toBe(true);
  });

  test("a second ask for the same message asks the Director nothing", async () => {
    const h = host({ answers: [good] });
    await h.ask(msg);
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
  });

  test("Direct again asks again", async () => {
    const h = host({ answers: [good, good] });
    await h.ask(msg);
    await h.ask(Object.assign({}, msg, { fresh: true }));
    expect(h.calls.generate.length).toBe(2);
  });

  test("a failed Director call reads the message as written and says why in plain words", async () => {
    const h = host({ answers: [new Error("PERMISSION_DENIED: generation")] });
    const out = await h.ask(msg);
    const script = out.find((m) => m.type === "script").script;
    expect(script.directed).toBe(false);
    expect(script.lines.map((l: any) => l.text)).toEqual(["Mara set the cup down.", "Fine."]);
    expect(script.log.join(" ")).toContain("Generation permission is refused");
  });

  test("an answer that is not JSON reads the message as written", async () => {
    const h = host({ answers: ["I would whisper the second line."] });
    const out = await h.ask(msg);
    const script = out.find((m) => m.type === "script").script;
    expect(script.log.join(" ")).toContain("not in the shape asked for");
  });

  test("a failed answer is not kept, so the next press asks again", async () => {
    const h = host({ answers: [new Error("timed out"), good] });
    await h.ask(msg);
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
  });

  test("the built-in prompt is sent when no prompt of your own is saved", async () => {
    const h = host({ answers: [good] });
    await h.ask(msg);
    expect(h.calls.generate[0].messages[0].content).toContain("<the_director>");
  });

  // The example in docs/for-extensions.md, with the Director off.
  test("text from another extension is spoken by the cast member it names", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false, cast: [{ name: "Pell", kind: "character" }] } });
    const out = await h.ask({ type: "direct", outside: true, chatId: "c1", messageId: "ext:note-1", swipeId: 0, name: "Pell", text: '"Meet me at the east gate," the note says.' });
    const lines = out.find((m) => m.type === "script").script.lines;
    expect(lines.map((l: any) => l.speaker + ": " + l.text)).toEqual(["Pell: Meet me at the east gate,", "Narrator: the note says."]);
  });

  test("a line in script style is spoken by that person, and the label is not read", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false, cast: [{ name: "Tamsin Reyes", kind: "character", aliases: ["Tamsin"] }] } });
    const out = await h.ask({ type: "direct", chatId: "c1", messageId: "m5", swipeId: 0, name: "Tamsin Reyes", text: "Tamsin: Keep the lantern low." });
    const line = out.find((m) => m.type === "script").script.lines[0];
    expect(line.kind).toBe("speech");
    expect(line.speaker).toBe("Tamsin Reyes");
    expect(line.text).toBe("Keep the lantern low.");
  });

  test("a Director that does not answer in time is not asked again as if it were busy", async () => {
    const h = host({ hold: true });
    await h.ask({ type: "save", settings: { timeoutSecs: 1, waitFit: false, rateWaits: 2, retryDirector: 2 } });
    const out = await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
    const log = out.find((m) => m.type === "script").script.log.join(" ");
    expect(log).toContain("The Director did not answer within 1 second, so it was not asked again.");
    expect(log).not.toContain("busy");
  }, 60000);

  test("with the Director off, a likely clue picks the speaker, and a sure one wins over it", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false, decisionsOn: false, cast: [{ name: "Odile Marr", kind: "character", aliases: ["Odile"] }, { name: "Bastien Loy", kind: "character", aliases: ["Bastien"] }] } });
    const text = 'Odile set the cup down. "Not tonight." Bastien shrugged. "Then tomorrow," Odile said.';
    const out = await h.ask({ type: "direct", chatId: "c1", messageId: "m6", swipeId: 0, name: "Bastien Loy", text: text });
    const script = out.find((m) => m.type === "script").script;
    const said = script.lines.filter((l: any) => l.kind === "speech").map((l: any) => l.speaker);
    expect(said).toEqual(["Odile Marr", "Odile Marr"]);
    expect(script.log.join(" ")).toContain("A clue in the text points at the speaker of 1 more quoted line.");
  });

  test("{{user}} and {{char}} are filled in, with nothing changed by it", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false } });
    const out = await h.ask({ type: "direct", chatId: "c7", messageId: "m9", swipeId: 0, name: "Orrin", text: "{{char}} turned toward {{user}} and nodded." });
    const lines = out.find((m) => m.type === "script").script.lines;
    expect(lines.map((l: any) => l.text).join(" ")).toBe("Orrin turned toward Tamsin and nodded.");
    const call = (h.calls as any).macros[0];
    expect(call.o.chatId).toBe("c7");
    expect(call.o.commit).toBe(false);
  });

  test("names that cannot be filled in within 15 seconds are read as written, and the script still comes", async () => {
    const h = host({ hangMacros: true });
    await h.ask({ type: "save", settings: { directorOn: false } });
    const out = await h.ask({ type: "direct", chatId: "c7", messageId: "m9", swipeId: 0, name: "Orrin", text: "{{char}} waved." });
    const script = out.find((m) => m.type === "script");
    expect(!!script).toBe(true);
    expect(script.script.lines.map((l: any) => l.text).join(" ")).toBe("{{char}} waved.");
  }, 30000);

  test("a macro that comes out different each time does not direct the message again at each press", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false } });
    const ask = () => h.ask({ type: "direct", chatId: "c7", messageId: "m11", swipeId: 0, name: "Orrin", text: "Orrin rolled a {{roll}}." });
    const first = (await ask()).find((m) => m.type === "script").script;
    const again = (await ask()).find((m) => m.type === "script").script;
    expect(first.lines.map((l: any) => l.text).join(" ")).toBe("Orrin rolled a 1.");
    expect(again.fromKept).toBe(true);
  });

  test("a message with no macros is not sent to be filled in", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false } });
    await h.ask({ type: "direct", chatId: "c7", messageId: "m10", swipeId: 0, name: "Orrin", text: "Orrin nodded." });
    expect((h.calls as any).macros).toBeUndefined();
  });

  test("the Director is not asked when it is off", async () => {
    const h = host({ answers: [good] });
    await h.ask({ type: "save", settings: { directorOn: false } });
    const out = await h.ask(msg);
    expect(h.calls.generate.length).toBe(0);
    expect(out.find((m) => m.type === "script").script.log.join(" ")).toContain("The Director is off");
  });
});

describe("directing for each voice engine", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m2", swipeId: 0, name: "Oren Sallow", text: 'Oren leaned on the rail. "Not again." The kettle shrieked behind him.' };
  const sent = (h: Host) => JSON.parse(h.calls.generate[0].messages[1].content);
  const GEMINI = { id: "gemini", label: "Gemini 3.8 TTS", tags: "list", list: ["sigh", "laugh", "gasp", "short pause"], style: true, inVoiceSounds: false, sing: true };
  const FISH = { id: "fish", label: "Fish Audio S2, S3 or Drama 3", tags: "free", list: [], style: false, inVoiceSounds: false, sing: true };
  const answer = JSON.stringify({
    lines: [
      { i: 0, speaker: "Narrator", text: "Oren leaned on the rail.", before: "", after: "" },
      { i: 1, speaker: "Oren Sallow", text: "[sighs heavily] [through his teeth] Not again.", style: "tired and flat", after: "" },
      { i: 2, speaker: "Narrator", text: "[sound of a kettle whistling] The kettle shrieked behind him.", after: "a kettle whistling on a stove" },
    ],
    new_speakers: [],
  });

  test("Gemini gets its tag list and line notes, and keeps only its own tags", async () => {
    const h = host({ answers: [answer] });
    // A key, so there is somewhere for sound effects to come from.
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const out = await h.ask(Object.assign({ engine: GEMINI }, msg));
    const rules = sent(h).rules;
    expect(rules.engine).toBe("Gemini 3.8 TTS");
    expect(rules.tag_list).toEqual(GEMINI.list);
    expect(rules.line_style).toBe(true);
    expect(rules.sound_style).toBe("effects");
    expect(rules.engine_note).toContain("tag_list");
    const lines = out.find((m) => m.type === "script").script.lines;
    expect(lines[1].text).toBe("[sigh] Not again.");
    expect(lines[1].style).toBe("tired and flat");
    expect(lines[2].text).toBe("The kettle shrieked behind him.");
    expect(lines[2].after).toBe("a kettle whistling on a stove");
  });

  test("Fish keeps free tags, gets no line notes, and plays its sounds as effects", async () => {
    const h = host({ answers: [answer] });
    const out = await h.ask(Object.assign({ engine: FISH }, msg));
    expect(sent(h).rules.sound_style).toBe("effects");
    expect(sent(h).rules.line_style).toBe(false);
    const lines = out.find((m) => m.type === "script").script.lines;
    expect(lines[1].text).toBe("[sighs heavily] [through his teeth] Not again.");
    expect(lines[1].style).toBe("");
    expect(lines[2].text).toBe("The kettle shrieked behind him.");
  });

  test("ElevenLabs v3 keeps the sound in the voice", async () => {
    const h = host({ answers: [answer] });
    await h.ask({ type: "save", settings: { soundStyle: "voice" } });
    const out = await h.ask(Object.assign({ engine: { id: "eleven_v3", label: "ElevenLabs v3 or v4", tags: "free", list: [], style: false, inVoiceSounds: true, sing: true } }, msg));
    expect(sent(h).rules.sound_style).toBe("voice");
    const lines = out.find((m) => m.type === "script").script.lines;
    expect(lines[2].text).toBe("[sound of a kettle whistling] The kettle shrieked behind him.");
    expect(lines[2].after).toBe("");
  });

  test("the same message for another engine is directed again", async () => {
    const h = host({ answers: [answer, answer] });
    await h.ask(Object.assign({ engine: GEMINI }, msg));
    await h.ask(Object.assign({ engine: FISH }, msg));
    expect(h.calls.generate.length).toBe(2);
  });

  test("a note the reader wrote for an engine is sent instead of the built-in one", async () => {
    const h = host({ answers: [answer] });
    await h.ask({ type: "save", settings: { engineNotes: { gemini: "Only gasps, please." } } });
    await h.ask(Object.assign({ engine: GEMINI }, msg));
    expect(sent(h).rules.engine_note).toBe("Only gasps, please.");
  });

  test("a line marked with music notes is sung, and the notes are not read", async () => {
    const h = host({ answers: [""] });
    const out = await h.ask({ type: "direct", chatId: "c1", messageId: "m3", swipeId: 0, name: "Oren Sallow", text: 'He hummed, then sang. "♪ Over the hills and gone ♪"' });
    expect(sent(h).lines[1].sung).toBe(true);
    const line = out.find((m) => m.type === "script").script.lines[1];
    expect(line.sung).toBe(true);
    expect(line.text).toBe("Over the hills and gone");
  });

  test("a line the Director marks as sung is sung", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Oren leaned on the rail." }, { i: 1, speaker: "Oren Sallow", text: "Not again.", sung: true }], new_speakers: [] })] });
    const out = await h.ask(Object.assign({}, msg, { messageId: "m4", text: 'Oren leaned on the rail. "Not again."' }));
    expect(out.find((m) => m.type === "script").script.lines[1].sung).toBe(true);
  });
});

describe("keeping made audio", () => {
  const b64 = (n: number) => Buffer.from(new Uint8Array(n).fill(7)).toString("base64");

  test("a kept line comes back by its fingerprint", async () => {
    const h = host();
    const put = await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: b64(500) });
    expect(put.find((m) => m.type === "clip_kept").ok).toBe(true);
    const got = (await h.ask({ type: "clip_get", sig: "abc123def" })).find((m) => m.type === "clip");
    expect(got.found).toBe(true);
    expect(Buffer.from(got.base64, "base64").length).toBe(500);
    expect((await h.ask({ type: "clip_get", sig: "zzz999zzz" })).find((m) => m.type === "clip").found).toBe(false);
  });

  test("which lines are kept is read from the list alone, per account", async () => {
    const h = host();
    await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: b64(200) }, "alice");
    const has = async (sigs: any, who = "alice") => (await h.ask({ type: "clip_has", sigs }, who)).find((m) => m.type === "clip_has").found;
    expect(await has(["abc123def", "zzz999zzz", "NOT OK!", 5])).toEqual(["abc123def"]);
    expect(await has(["abc123def"], "bob")).toEqual([]);
    expect(await has("abc123def")).toEqual([]);
    await h.ask({ type: "save", settings: { keepAudio: 0 } }, "alice");
    expect(await has(["abc123def"])).toEqual([]);
  });

  test("a line too long for one message comes in parts, and is kept whole", async () => {
    const h = host();
    const part = 2 * 1024 * 1024;
    const whole = new Uint8Array(5 * 1024 * 1024);
    for (let k = 0; k < whole.length; k++) whole[k] = k % 251;
    const n = Math.ceil(whole.length / part);
    let last: any[] = [];
    for (let i = 0; i < n; i++) {
      last = await h.ask({ type: "clip_part", sig: "long5mb01", mime: "audio/wav", upload: "up123abc", i, n, base64: Buffer.from(whole.subarray(i * part, (i + 1) * part)).toString("base64") });
      if (i < n - 1) expect(last.find((m) => m.type === "clip_part_got").ok).toBe(true);
    }
    expect(last.find((m) => m.type === "clip_kept").ok).toBe(true);
    const got = (await h.ask({ type: "clip_get", sig: "long5mb01" })).find((m) => m.type === "clip");
    expect(got.found).toBe(true);
    expect(Buffer.from(got.base64, "base64").equals(Buffer.from(whole))).toBe(true);
  });

  test("parts from two accounts stay apart, and a part too big is refused", async () => {
    const h = host();
    const one = (i: number, fill: number) => Buffer.from(new Uint8Array(1000).fill(fill)).toString("base64");
    await h.ask({ type: "clip_part", sig: "pair00001", mime: "audio/wav", upload: "same0001", i: 0, n: 2, base64: one(0, 1) }, "alice");
    await h.ask({ type: "clip_part", sig: "pair00001", mime: "audio/wav", upload: "same0001", i: 0, n: 2, base64: one(0, 2) }, "bob");
    await h.ask({ type: "clip_part", sig: "pair00001", mime: "audio/wav", upload: "same0001", i: 1, n: 2, base64: one(1, 1) }, "alice");
    const got = (await h.ask({ type: "clip_get", sig: "pair00001" }, "alice")).find((m) => m.type === "clip");
    expect(Buffer.from(got.base64, "base64").every((x: number) => x === 1)).toBe(true);
    const big = Buffer.from(new Uint8Array(2 * 1024 * 1024 + 1)).toString("base64");
    const r = await h.ask({ type: "clip_part", sig: "toobig001", mime: "audio/wav", upload: "big00001", i: 0, n: 2, base64: big });
    expect(r.find((m) => m.type === "clip_kept").ok).toBe(false);
  });

  test("a line that cannot be read just now stays kept, and one whose file is gone comes off", async () => {
    const fail = { on: false };
    const h = host({ failBinary: (p: string) => fail.on && p.includes("clips/") });
    await h.ask({ type: "clip_put", sig: "kept00001", mime: "audio/mpeg", base64: b64(300) }, "alice");
    const has = async () => (await h.ask({ type: "clip_has", sigs: ["kept00001"] }, "alice")).find((m) => m.type === "clip_has").found;
    fail.on = true;
    expect((await h.ask({ type: "clip_get", sig: "kept00001" }, "alice")).find((m) => m.type === "clip").found).toBe(false);
    expect(await has()).toEqual(["kept00001"]);
    fail.on = false;
    expect((await h.ask({ type: "clip_get", sig: "kept00001" }, "alice")).find((m) => m.type === "clip").found).toBe(true);
    for (const key of [...h.files.keys()]) if (key.includes("clips/kept00001")) h.files.delete(key);
    expect((await h.ask({ type: "clip_get", sig: "kept00001" }, "alice")).find((m) => m.type === "clip").found).toBe(false);
    expect(await has()).toEqual([]);
  });

  test("nothing is kept or found with Keep saved audio set to Do not keep it", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { keepAudio: 0 } });
    expect((await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: b64(100) })).find((m) => m.type === "clip_kept").ok).toBe(false);
    expect([...h.files.keys()].some((k) => k.includes("clips/abc123def"))).toBe(false);
  });

  test("the oldest go first once the total passes the limit", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { keepAudio: 50 } });
    const mb = 1024 * 1024;
    for (let k = 0; k < 22; k++) await h.ask({ type: "clip_put", sig: "clip" + String(k).padStart(4, "0"), mime: "audio/mpeg", base64: b64(2.4 * mb) });
    const state = (await h.ask({ type: "clips_state" })).find((m) => m.type === "clips_state");
    expect(state.bytes).toBeLessThanOrEqual(50 * mb);
    expect((await h.ask({ type: "clip_get", sig: "clip0000" })).find((m) => m.type === "clip").found).toBe(false);
    expect((await h.ask({ type: "clip_get", sig: "clip0021" })).find((m) => m.type === "clip").found).toBe(true);
    expect([...h.files.keys()].some((k) => k.endsWith("clips/clip0000"))).toBe(false);
  });

  test("Clear kept audio deletes every clip", async () => {
    const h = host();
    await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: b64(100) });
    const out = (await h.ask({ type: "clips_clear" })).find((m) => m.type === "clips_state");
    expect(out.count).toBe(0);
    expect([...h.files.keys()].some((k) => k.endsWith("clips/abc123def"))).toBe(false);
  });

  test("a directed message is still there after Lumiverse restarts", async () => {
    const msg = { type: "direct", chatId: "c1", messageId: "m9", swipeId: 0, name: "Tamsin Reyes", text: 'Tamsin knocked twice. "Anyone home?"' };
    const good = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Tamsin knocked twice." }, { i: 1, speaker: "Tamsin Reyes", text: "[softly] Anyone home?" }], new_speakers: [] });
    const first = host({ answers: [good] });
    await first.ask(msg);
    await new Promise((r) => setTimeout(r, 20));
    const second = host({ answers: [] });
    for (const [k, v] of first.files) second.files.set(k, v);
    const out = await second.ask(msg);
    expect(second.calls.generate.length).toBe(0);
    expect(out.find((m) => m.type === "script").script.lines[1].text).toBe("[softly] Anyone home?");
  });
});

describe("sounds by link", () => {
  test("a link is kept, matched like any sound, and played from its address", async () => {
    const h = host();
    const out = await h.ask({ type: "sound_link", url: "https://sounds.example.org/clips/rain_on_glass.mp3", name: "" });
    expect(out.find((m) => m.type === "uploaded").ok).toBe(true);
    const list = out.filter((m) => m.type === "sounds").pop().sounds;
    expect(list[0].name).toBe("rain on glass");
    expect(list[0].source).toBe("link");
    const got = (await h.ask({ type: "sound", description: "rain on glass" })).find((m) => m.type === "sound");
    expect(got.url).toBe("https://sounds.example.org/clips/rain_on_glass.mp3");
    expect(h.calls.cors.length).toBe(0);
  });

  test("something that is not a web link is refused, in plain words", async () => {
    const h = host();
    const out = await h.ask({ type: "sound_link", url: "javascript:alert(1)" });
    expect(out.find((m) => m.type === "uploaded").error).toContain("http://");
  });

  test("a link with a broken escape in its file name is still kept", async () => {
    const h = host();
    const out = await h.ask({ type: "sound_link", url: "https://sounds.example.org/creak%C3_door.ogg", name: "" });
    expect(out.find((m) => m.type === "uploaded").ok).toBe(true);
    expect(out.filter((m) => m.type === "sounds").pop().sounds[0].name).toBe("creak%C3 door");
  });
});

describe("Start again", () => {
  test("says which parts are already at their defaults", async () => {
    const h = host();
    const all = ["settings", "prompt", "cast", "sounds", "audio", "key"];
    const fresh = (await h.ask({ type: "reset_check", parts: all })).find((m) => m.type === "reset_check");
    expect(fresh.already).toEqual(all);
    await h.ask({ type: "save", settings: { strength: "dramatic", prompt: "Direct it quietly." } });
    await h.ask({ type: "sound_link", url: "https://sounds.example.org/latch.mp3", name: "a latch" });
    const now = (await h.ask({ type: "reset_check", parts: all })).find((m) => m.type === "reset_check");
    expect(now.already).toEqual(["cast", "audio", "key"]);
  });
});

describe("code in a message is never read", () => {
  const read = (h: Host, t: string) => h.box.cleanForVoice(t).replace(/\s+/g, " ").trim();
  test("colored and gradient text is read as its words only", () => {
    const h = host();
    const long = '<span style="background: linear-gradient(90deg, #ff6ec4 0%, #c56cf0 20%, #7873f5 40%, #4ade80 60%, #facc15 80%, #f97316 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; font-weight: 700;">Velma grinned.</span>';
    expect(long.length).toBeGreaterThan(200);
    expect(read(h, long)).toBe("Velma grinned.");
    expect(read(h, '<font color="#8a2be2">"Over here," Bram called.</font>')).toBe('"Over here," Bram called.');
    expect(read(h, "<p style='color: rgb(200, 120, 255)'>The lantern flickered.</p>")).toBe("The lantern flickered.");
    expect(read(h, '<div title="a > b" style="color:#fff">Tide came in.</div>')).toBe("Tide came in.");
  });
  test("a style block is never read, closed or not", () => {
    const h = host();
    expect(read(h, "<style>.glow { background: linear-gradient(red, blue); }</style>Dusk fell.")).toBe("Dusk fell.");
    expect(read(h, "Dusk fell. <style>.glow { color: #abc; }")).toBe("Dusk fell.");
  });
  test("prose with a < in it is kept", () => {
    const h = host();
    expect(read(h, "Thanks <3 see you at 5 < 6.")).toBe("Thanks <3 see you at 5 < 6.");
  });
});

describe("Fish Audio's voice tags", () => {
  const id = (n: number) => String(n).padStart(32, "a");
  const page = (n: number, tags: string[]) => ({ _id: id(n), title: "Voice " + n, tags });

  test("a few voices are read one by one with no key, and remembered", async () => {
    const h = host({
      cors: (url: string) => {
        if (url.endsWith(id(1))) return { status: 200, body: JSON.stringify(page(1, ["female", "calm"])) };
        if (url.endsWith(id(2))) return { status: 200, body: JSON.stringify(page(2, ["male"])) };
        return { status: 404, body: '{"message":"Model not found"}' };
      },
    });
    const ask = async () => (await h.ask({ type: "fish_tags", ids: [id(1), id(2), id(3), "../../user", ""] })).find((m) => m.type === "fish_tags");
    const got = await ask();
    expect(got.tags).toEqual({ [id(1)]: ["female", "calm"], [id(2)]: ["male"] });
    expect(got.why).toBe("");
    expect(h.calls.cors.map((c) => c.url).sort()).toEqual([1, 2, 3].map((n) => "https://api.fish.audio/model/" + id(n)));
    expect(JSON.stringify(h.calls.cors.map((c) => c.init))).not.toContain("Authorization");
    await ask();
    expect(h.calls.cors.length).toBe(3);
  });

  test("a long list is read with one request first, and only the rest one by one", async () => {
    const all = Array.from({ length: 30 }, (_, k) => k + 1);
    const h = host({
      cors: (url: string) => {
        if (url.includes("?page_size=100")) return { status: 200, body: JSON.stringify({ items: all.slice(0, 28).map((n) => page(n, [n % 2 ? "male" : "female"])) }) };
        return { status: 200, body: JSON.stringify(page(Number(url.replace(/\D/g, "")), ["male"])) };
      },
    });
    const got = (await h.ask({ type: "fish_tags", ids: all.map(id) })).find((m) => m.type === "fish_tags");
    expect(Object.keys(got.tags).length).toBe(30);
    expect(h.calls.cors.length).toBe(3);
  });

  test("a voice is gone only when Fish Audio says its page does not exist", async () => {
    const h = host({
      cors: (url: string) => {
        if (url.endsWith(id(1))) return { status: 200, body: JSON.stringify(page(1, [])) };
        if (url.endsWith(id(2))) return { status: 404, body: '{"message":"Model not found"}' };
        if (url.endsWith(id(3))) return { status: 503, body: "" };
        throw new Error("no answer");
      },
    });
    const ask = async (x: any) => (await x.ask({ type: "fish_gone", ids: [id(1), id(2), id(3), id(4), "../../user", ""] })).find((m: any) => m.type === "fish_gone");
    const got = await ask(h);
    expect(got.gone).toEqual([id(2)]);
    expect(got.there).toEqual([id(1)]);
    expect(h.calls.cors.length).toBe(4);
    expect(JSON.stringify(h.calls.cors.map((c) => c.init))).not.toContain("Authorization");
    const refused = await ask(host({ cors: () => { throw new Error("PERMISSION_DENIED: cors_proxy"); } }));
    expect([refused.gone, refused.there]).toEqual([[], []]);
  });

  test("a failure is said in plain words, and what was read is kept", async () => {
    const h = host({ cors: () => { throw new Error("PERMISSION_DENIED: cors_proxy"); } });
    const got = (await h.ask({ type: "fish_tags", ids: [id(1)] })).find((m) => m.type === "fish_tags");
    expect(got.tags).toEqual({});
    expect(got.why).toContain("The CORS proxy permission is refused");
    const busy = host({ cors: () => ({ status: 503, body: "" }) });
    expect((await busy.ask({ type: "fish_tags", ids: [id(1)] })).find((m) => m.type === "fish_tags").why).toBe("Fish Audio answered with error 503.");
  });
});

describe("Freesound", () => {
  const clip = new Uint8Array(400).fill(7);
  const results = [
    { id: 11, name: "door_nc.wav", username: "nightowl", license: "http://creativecommons.org/licenses/by-nc/4.0/", url: "https://freesound.org/people/nightowl/sounds/11/", previews: { "preview-hq-mp3": "https://cdn.freesound.org/previews/0/11_hq.mp3" } },
    { id: 12, name: "old door creak", username: "tinbox", license: "Attribution", url: "https://freesound.org/people/tinbox/sounds/12/", previews: { "preview-hq-mp3": "https://cdn.freesound.org/previews/0/12_hq.mp3" } },
    { id: 13, name: "door creak 2", username: "quill", license: "Creative Commons 0", url: "https://freesound.org/people/quill/sounds/13/", previews: { "preview-hq-mp3": "https://cdn.freesound.org/previews/0/13_hq.mp3" } },
  ];
  const fsCors = (url: string) => {
    if (url.startsWith("https://freesound.org/apiv2/search/")) return { status: 200, body: JSON.stringify({ results }) };
    if (url.startsWith("https://cdn.freesound.org/")) return { status: 200, body: Buffer.from(clip).toString("base64"), encoding: "base64" };
    return { status: 404, body: "" };
  };

  test("by default a non-commercial sound is passed over for one that allows any use", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const got = (await h.ask({ type: "sound", description: "an old door creaking open" })).find((m) => m.type === "sound");
    expect(got.credit.by).toBe("tinbox");
    expect(h.box.cleanSettings({}).freesoundLicense).toBe("free");
    expect(h.box.cleanSettings({}).studioMusic).toBe(true);
    expect(h.box.cleanSettings({ studioMusic: false }).studioMusic).toBe(false);
  });

  test("two sounds found at the same time are both kept in the library", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "save", settings: { freesoundLicense: "any" } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    await Promise.all([
      h.ask({ type: "sound", description: "an old door creaking open" }),
      h.ask({ type: "sound", description: "a kettle starting to whistle" }),
    ]);
    const list = (await h.ask({ type: "load" })).find((m) => m.type === "state").sounds;
    expect(list.map((e: any) => e.name).sort()).toEqual(["a kettle starting to whistle", "an old door creaking open"]);
  });

  test("a sound added to a library of 400 takes nothing out", async () => {
    const sounds = [{ id: "u0", name: "my own bell", triggers: [], source: "upload", mime: "audio/mpeg", bytes: 4, added: 1, uses: 0 }];
    for (let i = 1; i < 400; i++) sounds.push({ id: "f" + i, name: "made sound " + i, triggers: [], source: "made", mime: "audio/mpeg", bytes: 4, added: 1 + i, uses: 0 });
    const files = new Map<string, any>([["u1/sounds/index.json", JSON.stringify({ sounds })]].concat(sounds.map((x) => ["u1/sounds/" + x.id, new Uint8Array([1, 2, 3, 4])])) as any);
    const h = host({ cors: fsCors, files });
    await h.ask({ type: "save", settings: { freesoundLicense: "any" } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    await h.ask({ type: "sound", description: "a kettle starting to whistle" });
    const list = (await h.ask({ type: "load" })).find((m) => m.type === "state").sounds;
    expect(list.length).toBe(401);
    expect(list.some((e: any) => e.id === "u0")).toBe(true);
    expect(list.some((e: any) => e.id === "f1")).toBe(true);
    expect(h.files.has("u1/sounds/f1")).toBe(true);
    const up = (await h.ask({ type: "sound_upload", name: "door.mp3", mime: "audio/mpeg", base64: "AAAA" })).find((m) => m.type === "uploaded");
    expect(up.ok).toBe(true);
  });

  test("a sound is found, kept with its credit, and the key goes only to freesound.org", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "save", settings: { freesoundLicense: "any" } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const got = (await h.ask({ type: "sound", description: "an old door creaking open" })).find((m) => m.type === "sound");
    expect(got.base64).toBeTruthy();
    expect(got.credit.by).toBe("nightowl");
    expect(got.credit.license).toBe("CC BY-NC");
    const list = (await h.ask({ type: "load" })).find((m) => m.type === "state").sounds;
    expect(list[0].source).toBe("found");
    expect(list[0].credit.page).toBe("https://freesound.org/people/nightowl/sounds/11/");
    const search = h.calls.cors.find((c) => c.url.startsWith("https://freesound.org/apiv2/search/") && c.url.includes("&filter="));
    expect(search.url).toContain("query=old%20door%20creaking%20open");
    expect(search.init.headers.Authorization).toBe("Token fs_key_123");
    for (const c of h.calls.cors) if (!c.url.startsWith("https://freesound.org/")) expect(JSON.stringify(c.init)).not.toContain("fs_key_123");
    expect(h.calls.cors.some((c) => c.url.includes("elevenlabs"))).toBe(false);
  });

  // A sound that could not be kept still plays. It is not called saved, and
  // no id is given for a library entry that is not there.
  test("a new sound that cannot be saved says so, and is not called kept", async () => {
    const h = host({ cors: fsCors, failWriteBinary: (p: string) => p.startsWith("sounds/") });
    await h.ask({ type: "save", settings: { freesoundLicense: "any" } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const got = (await h.ask({ type: "sound", description: "an old door creaking open" })).find((m) => m.type === "sound");
    expect(got.base64).toBeTruthy();
    expect(got.made).toBeFalsy();
    expect(got.id).toBeUndefined();
    expect(String(got.notKept)).toContain("disk is full");
    const list = (await h.ask({ type: "load" })).find((m) => m.type === "state").sounds;
    expect(list.length).toBe(0);
  });

  test("scene music is searched for with the mood's own search words, and a mood not in the list finds nothing", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "save", settings: { musicOn: true, sceneMoodList: [{ id: "tense", name: "Dread", about: "", search: "low cello drone" }, { id: "mq1", name: "Gloom", about: "", search: "" }] } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    await h.ask({ type: "music_for", mood: "tense" });
    expect(h.calls.cors.some((c) => c.url.startsWith("https://freesound.org/apiv2/search/") && c.url.includes("query=low%20cello%20drone"))).toBe(true);
    await h.ask({ type: "music_for", mood: "mq1" });
    expect(h.calls.cors.some((c) => c.url.startsWith("https://freesound.org/apiv2/search/") && c.url.includes("query=gloom%20music"))).toBe(true);
    const none = (await h.ask({ type: "music_for", mood: "calm" })).find((m) => m.type === "music");
    expect(none.error).toContain("no scene mood");
  });

  test("the license setting is followed", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    await h.ask({ type: "save", settings: { freesoundLicense: "cc0" } });
    const got = (await h.ask({ type: "sound", description: "an old door creaking open" })).find((m) => m.type === "sound");
    expect(got.credit.by).toBe("quill");
    expect(got.credit.license).toBe("CC0");
  });

  test("Find another picks the next sound and keeps the same library entry", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "save", settings: { freesoundLicense: "any" } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    await h.ask({ type: "sound", description: "an old door creaking open" });
    const id = (await h.ask({ type: "load" })).find((m) => m.type === "state").sounds[0].id;
    const again = (await h.ask({ type: "sound_again", id })).find((m) => m.type === "sound");
    expect(again.credit.by).toBe("tinbox");
    const list = (await h.ask({ type: "load" })).find((m) => m.type === "state").sounds;
    expect(list.length).toBe(1);
    expect(list[0].id).toBe(id);
  });

  test("with no Freesound key, ElevenLabs is asked, and with Freesound only it is not", async () => {
    const mp3 = new Uint8Array(400).fill(3);
    const h = host({ cors: () => ({ status: 200, body: Buffer.from(mp3).toString("base64"), encoding: "base64" }) });
    await h.ask({ type: "key_save", key: "sk_test_123" });
    const got = (await h.ask({ type: "sound", description: "rain on a tin roof" })).find((m) => m.type === "sound");
    expect(got.base64).toBeTruthy();
    expect(h.calls.cors.some((c) => c.url.includes("sound-generation"))).toBe(true);
    await h.ask({ type: "save", settings: { soundFrom: "freesound" } });
    const none = (await h.ask({ type: "sound", description: "wind in tall grass" })).find((m) => m.type === "sound");
    expect(none.error).toContain("Save a Freesound key in the Sounds tab");
  });

  test("a refused key and a full day are said in plain words", async () => {
    const h = host({ cors: () => ({ status: 401, body: JSON.stringify({ detail: "Invalid token" }) }) });
    const saved = (await h.ask({ type: "key_save", which: "freesound", key: "fs_bad" })).find((m) => m.type === "key");
    expect(saved.ok).toBe(false);
    expect(saved.text).toContain("Freesound refused the key");
    expect(h.box.freesoundTrouble(429, "")).toContain("2000 a day");
  });
});

describe("what an account has been told", () => {
  test("a new account is marked fresh until something is saved, and the marks are kept", async () => {
    const h = host();
    expect((await h.ask({ type: "load" })).find((m) => m.type === "state").fresh).toBe(true);
    await h.ask({ type: "save", settings: { builtInSeen: "k3x9q", movedSeen: "keepAudio:1ab2 <b>" } });
    const st = (await h.ask({ type: "load" })).find((m) => m.type === "state");
    expect(st.fresh).toBe(false);
    expect(st.settings.builtInSeen).toBe("k3x9q");
    expect(st.settings.movedSeen).toBe("keepAudio:1ab2 b");
  });

  test("the Studio's tour: off on a new account, kept once closed, and never part of a look or the settings Start again compares", async () => {
    const h = host();
    expect(h.box.cleanSettings({}).studioTourSeen).toBe(false);
    expect(h.box.cleanSettings({ studioTourSeen: true }).studioTourSeen).toBe(true);
    expect(h.box.cleanSettings({ studioTourSeen: "yes" }).studioTourSeen).toBe(false);
    // A new account has not seen it, so it opens the first time.
    expect((await h.ask({ type: "load" })).find((m) => m.type === "state").settings.studioTourSeen).toBe(false);
    await h.ask({ type: "save", settings: { studioTourSeen: true } });
    expect((await h.ask({ type: "load" })).find((m) => m.type === "state").settings.studioTourSeen).toBe(true);
    // A mark is not a setting: with only the mark, the settings are still
    // at their defaults.
    const check = (await h.ask({ type: "reset_check", parts: ["settings"] })).find((m) => m.type === "reset_check");
    expect(check.already).toEqual(["settings"]);
    // A project keeps the look, not the mark, so opening one cannot bring
    // the tour back.
    const look = h.box.cleanProject({ look: { studioTourSeen: false, videoShape: "tall" } }).look;
    expect(look.videoShape).toBe("tall");
    expect("studioTourSeen" in look).toBe(false);
  });
});

describe("Keep the shape while sizing", () => {
  const h = host();
  test("on by default, kept on the account when turned off, and not part of a project's look", async () => {
    expect([h.box.cleanSettings({}).studioKeepShape, h.box.cleanSettings({ studioKeepShape: false }).studioKeepShape, h.box.cleanSettings({ studioKeepShape: "no" }).studioKeepShape]).toEqual([true, false, true]);
    await h.ask({ type: "save", settings: { studioKeepShape: false } });
    expect((await h.ask({ type: "load" })).find((m) => m.type === "state").settings.studioKeepShape).toBe(false);
    expect("studioKeepShape" in h.box.cleanProject({ look: { studioKeepShape: false, videoShape: "tall" } }).look).toBe(false);
  });
});

describe("more settings and Chatterbox, direct", () => {
  test("a person keeps only known settings, in range, and a server address is cleaned", () => {
    const h = host();
    const s = h.box.cleanSettings({ chatterboxUrl: "http://192.0.2.4:8004/v1/", cast: [{ name: "Oriel", params: { exaggeration: 9, cfg_weight: 0.3, direction: "[soft] and low", boost: "yes", rogue: 1 } }] });
    const oriel = s.cast.find((c: any) => c.name === "Oriel");
    expect(oriel.params).toEqual({ exaggeration: 2, cfg_weight: 0.3, direction: "soft and low" });
    expect(s.chatterboxUrl).toBe("http://192.0.2.4:8004");
    expect(h.box.cleanSettings({ chatterboxUrl: "javascript:alert(1)" }).chatterboxUrl).toBe("");
    // A color is kept only as a real #rrggbb code, and the strength stays in range.
    const c = h.box.cleanSettings({ playerAccent: "#FF0040", playerBack: "red", playerInk: "url(x)", wordColor: "#12345", wordStrength: 500 });
    expect([c.playerAccent, c.playerBack, c.playerInk, c.wordColor, c.wordStrength]).toEqual(["#ff0040", "", "", "", 80]);
    expect(h.box.cleanSettings({}).wordStrength).toBe(20);
  });

  test("Acting notes keeps up to 1000 characters, and a direction up to 300", () => {
    const h = host();
    const long = "Low and unhurried, with a dry edge. ".repeat(20);
    const s = h.box.cleanSettings({ cast: [{ name: "Pell", note: long.slice(0, 700), params: { direction: "slow ".repeat(50).trim() } }, { name: "Wren", note: long + long }] });
    const pell = s.cast.find((c: any) => c.name === "Pell");
    expect(pell.note.length).toBe(700);
    expect(pell.params.direction.length).toBe(249);
    expect(s.cast.find((c: any) => c.name === "Wren").note.length).toBe(1000);
  });

  test("the server is read, and a line is spoken with its own settings", async () => {
    const mp3 = Buffer.from(new Uint8Array(300).fill(5)).toString("base64");
    const h = host({
      cors: (url: string, init: any) => {
        if (url.endsWith("/api/model-info")) return { status: 200, body: JSON.stringify({ loaded: true, type: "turbo" }) };
        if (url.endsWith("/get_predefined_voices")) return { status: 200, body: JSON.stringify([{ display_name: "Tamsin", filename: "tamsin.wav" }]) };
        if (url.endsWith("/get_reference_files")) return { status: 200, body: JSON.stringify(["pell.mp3"]) };
        if (url.endsWith("/tts")) return { status: 200, body: mp3, encoding: "base64" };
        return { status: 404, body: "" };
      },
    });
    await h.ask({ type: "save", settings: { chatterboxUrl: "http://192.0.2.4:8004" } });
    const info = (await h.ask({ type: "cbx_info" })).find((m) => m.type === "cbx");
    expect(info.ok).toBe(true);
    expect(info.model).toBe("turbo");
    expect(info.voices.map((v: any) => v.id)).toEqual(["p:tamsin.wav", "c:pell.mp3"]);
    const said = (await h.ask({ type: "cbx_speak", text: "[sigh] Fine.", voice: "c:pell.mp3", params: { exaggeration: 0.9, speed: 1.4, seed: 7 } })).find((m) => m.type === "cbx_audio");
    expect(said.base64).toBe(mp3);
    const sent = JSON.parse(h.calls.cors.find((c) => c.url.endsWith("/tts")).init.body);
    expect(sent).toMatchObject({ text: "[sigh] Fine.", voice_mode: "clone", reference_audio_filename: "pell.mp3", exaggeration: 0.9, speed_factor: 1.4, seed: 7, output_format: "wav" });
  });

  test("a server that is not running, or runs a model with no tags, says so", async () => {
    const down = host({ cors: () => { throw new Error("connect ECONNREFUSED 192.0.2.4:8004"); } });
    await down.ask({ type: "save", settings: { chatterboxUrl: "http://192.0.2.4:8004" } });
    expect((await down.ask({ type: "cbx_info" })).find((m) => m.type === "cbx").why).toContain("nothing answered");
    const orig = host({ cors: (url: string) => (url.endsWith("/api/model-info") ? { status: 200, body: JSON.stringify({ loaded: true, type: "original" }) } : { status: 200, body: "[]" }) });
    await orig.ask({ type: "save", settings: { chatterboxUrl: "http://192.0.2.4:8004" } });
    expect((await orig.ask({ type: "cbx_info" })).find((m) => m.type === "cbx").why).toContain("Load Chatterbox-Turbo");
  });
});

describe("new speakers", () => {
  test("a nonbinary or main character is kept as the Director says", async () => {
    const answer = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Rook nodded." }], new_speakers: [{ name: "Rook", gender: "nonbinary", role: "main", about: "low and steady" }, { name: "Porter", gender: "male", role: "minor", about: "tired" }] });
    const h = host({ answers: [answer] });
    await h.ask({ type: "save", settings: { findSpeakers: true } });
    await h.ask({ type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Ilse", text: 'Rook nodded. "Fine," said Porter.' });
    const cast = (await h.ask({ type: "load" })).find((m) => m.type === "state").settings.cast;
    const rook = cast.find((c: any) => c.name === "Rook");
    const porter = cast.find((c: any) => c.name === "Porter");
    expect(rook && rook.gender).toBe("nonbinary");
    expect(rook && rook.kind).toBe("character");
    expect(porter && porter.kind).toBe("npc");
  });
});

describe("a long error", () => {
  test("is said in full, to its last word", () => {
    const h = host();
    const e = new Error("Provider answered 500: " + "the relay sent a long notice. ".repeat(40) + "Its last words are here.");
    expect(h.box.generationTrouble(e)).toContain("Its last words are here.");
    expect(h.box.decisionTrouble(e)).toContain("Its last words are here.");
  });
});

describe("a Personal install", () => {
  test("is said in plain words, for the Director and the Decision model", () => {
    const h = host();
    const e = new Error("Extension is user-scoped and cannot access this user context");
    expect(h.box.generationTrouble(e)).toContain("installed as Personal");
    expect(h.box.generationTrouble(e)).toContain("install it as Operator");
    expect(h.box.decisionTrouble(e)).toContain("installed as Personal");
    expect(h.box.sentence("the Generation permission is refused")).toBe("The Generation permission is refused.");
  });
});

describe("each account keeps its own", () => {
  test("settings, cast, sounds, kept audio, the key and scripts never cross accounts", async () => {
    const good = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Brin waved." }], new_speakers: [] });
    const h = host({ answers: [good, good] });
    await h.ask({ type: "save", settings: { strength: "dramatic", cast: [{ name: "Brin" }] } }, "alice");
    await h.ask({ type: "sound_link", url: "https://sounds.example.org/bell.mp3", name: "a bell" }, "alice");
    await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: Buffer.from("abcdef").toString("base64") }, "alice");
    await h.ask({ type: "key_save", key: "sk_" + "a".repeat(40) }, "alice");
    await h.ask({ type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Brin", text: "Brin waved." }, "alice");
    const alice = (await h.ask({ type: "load" }, "alice")).find((m) => m.type === "state");
    expect(alice.settings.strength).toBe("dramatic");
    expect(alice.settings.cast.some((c: any) => c.name === "Brin")).toBe(true);
    expect(alice.sounds.length).toBe(1);
    expect(alice.hasKey).toBe(true);
    const bob = await h.ask({ type: "load" }, "bob");
    const state = bob.find((m) => m.type === "state");
    expect(state.settings.strength).toBe("natural");
    expect(state.settings.cast.some((c: any) => c.name === "Brin")).toBe(false);
    expect(state.sounds.length).toBe(0);
    expect(state.hasKey).toBe(false);
    expect((await h.ask({ type: "clip_get", sig: "abc123def" }, "bob")).find((m) => m.type === "clip").found).toBe(false);
    await h.ask({ type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Brin", text: "Brin waved." }, "bob");
    // Bob's message is directed for Bob, not taken from Alice's copy.
    expect(h.calls.generate.length).toBe(2);
    expect(h.sent.filter((x) => x.msg.type === "script").every((x) => x.userId === "alice" || x.userId === "bob")).toBe(true);
  });
});

describe("cast pictures", () => {
  test("only a small image in a data address is kept", async () => {
    const h = host();
    const ok = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
    await h.ask({ type: "save", settings: { cast: [{ name: "Pell", picture: ok }, { name: "Odile", picture: "https://example.com/a.png" }, { name: "Brin", picture: "data:text/html;base64,PGI+" }] } });
    const cast = JSON.parse(h.files.get("u1/settings.json")).cast;
    expect(cast.find((c: any) => c.name === "Pell").picture).toBe(ok);
    expect(cast.find((c: any) => c.name === "Odile").picture).toBe("");
    expect(cast.find((c: any) => c.name === "Brin").picture).toBe("");
  });
});

describe("cast groups", () => {
  test("groups are kept, and a person in a group that is gone is in none", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { groups: [{ id: "f1", name: "Harbor town", open: false }, { id: "", name: "No id" }], cast: [{ name: "Pell", group: "f1" }, { name: "Odessa", group: "f9" }] } });
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.groups).toEqual([{ id: "f1", name: "Harbor town", open: false }]);
    expect(saved.cast.find((c: any) => c.name === "Pell").group).toBe("f1");
    expect(saved.cast.find((c: any) => c.name === "Odessa").group).toBe("");
  });

  test("Start again on the cast takes the groups too, and on settings keeps them", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { groups: [{ id: "f1", name: "Harbor town", open: true }], cast: [{ name: "Pell", group: "f1" }] } });
    await h.ask({ type: "reset", parts: ["settings"] });
    expect(JSON.parse(h.files.get("u1/settings.json")).groups.length).toBe(1);
    await h.ask({ type: "reset", parts: ["cast"] });
    expect(JSON.parse(h.files.get("u1/settings.json")).groups).toEqual([]);
  });
});

describe("Director presets", () => {
  const body = { prompt: "Read the harbor scenes slowly.", promptRole: "user", askNotes: { refused: "Try once more." }, engineNotes: {}, decisionQuestions: {}, skipPatterns: "^OOC", promptPlace: "sideways" };
  test("are kept with their prompt, checked, and a name is kept once", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorPreset: "Harbor", directorPresets: [{ name: "Harbor", connection: "k1", connectionName: "Home box", body }, { name: "Harbor", body: {} }, { name: "  ", body: {} }, "loose"] } });
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.directorPresets.length).toBe(1);
    expect(saved.directorPresets[0].name).toBe("Harbor");
    expect(saved.directorPresets[0].connection).toBe("k1");
    expect(saved.directorPresets[0].body.prompt).toBe("Read the harbor scenes slowly.");
    expect(saved.directorPresets[0].body.promptRole).toBe("user");
    expect(saved.directorPresets[0].body.promptPlace).toBe("first");
    expect(Object.keys(saved.directorPresets[0].body).sort()).toEqual(["prompt", "promptPlace", "promptRole"]);
    expect(saved.directorPreset).toBe("Harbor");
  });

  test("Start again on the prompt takes them, and on settings keeps them", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorPreset: "Harbor", directorPresets: [{ name: "Harbor", body }] } });
    await h.ask({ type: "reset", parts: ["settings"] });
    let saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.directorPresets.length).toBe(1);
    expect(saved.directorPreset).toBe("Harbor");
    await h.ask({ type: "reset", parts: ["prompt"] });
    saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.directorPresets).toEqual([]);
    expect(saved.directorPreset).toBe("");
  });
});

describe("sounds that make sense where they are", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m6", swipeId: 0, name: "Pell Darrow", text: 'Pell slammed the cellar door. "Stay put." She sat by the window.' };
  const answer = JSON.stringify({
    lines: [
      { i: 0, speaker: "Narrator", text: "Pell slammed the cellar door.", after: "a heavy wooden door slamming shut" },
      { i: 1, speaker: "Pell Darrow", text: "Stay put." },
      { i: 2, speaker: "Narrator", text: "She sat by the window.", after: "thunder rolling over the hills" },
    ],
    new_speakers: [],
  });

  test("a sound the text shows is kept, and one it does not is left out, with a Log line", async () => {
    const h = host({ answers: [answer] });
    await h.ask({ type: "save", settings: { soundStyle: "effects" } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const script = (await h.ask(msg)).find((m) => m.type === "script").script;
    expect(script.lines[0].after).toBe("a heavy wooden door slamming shut");
    expect(script.lines[2].after).toBe("");
    expect(script.log.join(" ")).toContain("1 sound was left out");
  });

  test("with the check off, every sound is kept", async () => {
    const h = host({ answers: [answer] });
    await h.ask({ type: "save", settings: { soundStyle: "effects", soundCheck: false } });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const script = (await h.ask(msg)).find((m) => m.type === "script").script;
    expect(script.lines[2].after).toBe("thunder rolling over the hills");
  });

  test("with no sound library and no key, the Director is not asked for sound effects, and the Log says why", async () => {
    const h = host({ answers: [answer] });
    await h.ask({ type: "save", settings: { soundStyle: "effects" } });
    const script = (await h.ask(msg)).find((m) => m.type === "script").script;
    const rules = JSON.parse(h.calls.generate[0].messages[h.calls.generate[0].messages.length - 1].content).rules;
    expect(rules.sounds).toBe(false);
    expect(script.lines.every((l: any) => !l.after && !l.before)).toBe(true);
    expect(script.log.join(" ")).toContain("No sound effects were asked for: your sound library has none and no Freesound or ElevenLabs key is saved.");
  });
});

describe("the prompt's role and the Decision questions", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m7", swipeId: 0, name: "Pell Darrow", text: '"Ready." Pell nodded.' };
  test("the prompt is sent as the role picked", async () => {
    const h = host({ answers: [""] });
    await h.ask({ type: "save", settings: { promptRole: "user" } });
    await h.ask(msg);
    expect(h.calls.generate[0].messages[0].role).toBe("user");
  });

  test("the engine note can go as its own message, and the note after a refusal as the role picked", async () => {
    const h = host({ answers: ["I can't help with that.", ""] });
    await h.ask({ type: "save", settings: { engineNoteRole: "system", askNote: true, askNoteRole: "assistant", retryDirector: 1 } });
    await h.ask(msg);
    const first = h.calls.generate[0].messages;
    expect(first[1].role).toBe("system");
    expect(first[1].content).toContain("ElevenLabs");
    expect(JSON.parse(first[2].content).rules.engine_note).toBeUndefined();
    const second = h.calls.generate[1].messages;
    expect(second[second.length - 1].role).toBe("assistant");
  });

  test("the prompt, the engine note and the note after a refusal each go where the reader picked", async () => {
    // P is the prompt, M the message, E the engine note and A the note.
    const order = (msgs: any[]) => msgs.map((m: any) => (m.content.indexOf("<the_director>") >= 0 ? "P" : m.content.indexOf('"lines"') >= 0 ? "M" : /ElevenLabs/.test(m.content) && m.content.length < 600 ? "E" : "A")).join("");
    for (const [places, want] of [
      [{}, "PEMA"],
      [{ promptPlace: "after_message" }, "MPEA"],
      [{ engineNotePlace: "before_prompt", askNotePlace: "first" }, "AEPM"],
      [{ engineNotePlace: "after_message", askNotePlace: "before_message" }, "PAME"],
    ] as const) {
      const h = host({ answers: ["I can't help with that.", ""] });
      await h.ask({ type: "save", settings: Object.assign({ engineNoteRole: "system", askNote: true, retryDirector: 1 }, places) });
      await h.ask(msg);
      expect([JSON.stringify(places), order(h.calls.generate[1].messages)]).toEqual([JSON.stringify(places), want]);
    }
  });

  test("a question the reader wrote is asked, with the line number filled in", async () => {
    let seen: any = null;
    const h = host({ answers: [""], decide: (input: any) => { seen = input; return {}; } });
    await h.ask({ type: "save", settings: { decisionsOn: true, cast: [{ name: "Pell Darrow" }, { name: "Odile" }], decisionQuestions: { who: "Who speaks quote {n}?" } } });
    await h.ask(msg);
    const q = Object.values(seen.questions).find((x: any) => x.type === "choice") as any;
    expect(q.instructions).toBe("Who speaks quote 0?");
  });
});

describe("the Decision model", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m2", swipeId: 0, name: "Mara Vell", text: 'Mara looked at Tobin. "Go." "No," he said.' };
  const setup = async (h: Host) => {
    await h.ask({
      type: "save",
      settings: { decisionsOn: true, cast: [{ id: "a", name: "Mara Vell", kind: "character" }, { id: "b", name: "Tobin", kind: "npc" }] },
    });
  };

  test("its picks are given to the Director as fixed speakers", async () => {
    const h = host({
      answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara looked at Tobin." }] })],
      decide: (input) => {
        const answers: any = {};
        for (const k of Object.keys(input.questions)) {
          if (k.startsWith("who_")) {
            const crit = input.questions[k].criteria;
            const tobin = Object.keys(crit).find((c) => crit[c].startsWith("Tobin"))!;
            answers[k] = { type: "choice", choice: k === "who_1" ? Object.keys(crit).find((c) => crit[c].startsWith("Mara"))! : tobin, confidence: 0.9, probabilities: {} };
          } else answers[k] = { type: "noul", noul: 0.2 };
        }
        return { model: "maker/fast-judge", answers };
      },
    });
    await setup(h);
    const out = await h.ask(msg);
    const sentLines = JSON.parse(h.calls.generate[0].messages[1].content).lines;
    expect(sentLines.find((l: any) => l.i === 1).speaker).toBe("Mara Vell");
    expect(sentLines.find((l: any) => l.i === 2).speaker).toBe("Tobin");
    const script = out.find((m) => m.type === "script").script;
    expect(script.log.join(" ")).toContain("fast-judge picked the speaker for 2 of 2");
  });

  test("each answer is listed for the Log, and the line it needs can be changed", async () => {
    const decide = (input: any) => {
      const answers: any = {};
      for (const k of Object.keys(input.questions)) {
        if (k.startsWith("who_")) {
          const crit = input.questions[k].criteria;
          answers[k] = { type: "choice", choice: Object.keys(crit).find((c) => crit[c].startsWith("Tobin"))!, confidence: 0.65, probabilities: {} };
        } else answers[k] = { type: "noul", noul: 0.4 };
      }
      return { model: "maker/fast-judge", answers };
    };
    const lines = [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara looked at Tobin." }] })];
    const h = host({ answers: lines.concat(lines), decide });
    await setup(h);
    const first = (await h.ask(msg)).find((m) => m.type === "script").script;
    expect(first.decided[0]).toBe("fast-judge answered. An answer is used at 50% sure or more.");
    expect(first.decided).toContain('"No," is Tobin, 65% sure. Used.');
    expect(first.decided).toContain('"Mara looked at Tobin." describes a sound: 40%.');
    await h.ask({ type: "save", settings: { decisionsOn: true, decisionSure: 80, cast: [{ id: "a", name: "Mara Vell", kind: "character" }, { id: "b", name: "Tobin", kind: "npc" }] } });
    const second = (await h.ask(Object.assign({}, msg, { messageId: "m3" }))).find((m) => m.type === "script").script;
    expect(second.decided[0]).toContain("used at 80% sure");
    expect(second.decided).toContain('"Go." is Tobin, 65% sure. The Director picks the speaker.');
    expect(second.log.join(" ")).toContain("picked the speaker for 0 of 2");
  });

  test("the Log shows how close the call was", async () => {
    const h = host({
      answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara looked at Tobin." }] })],
      decide: (input: any) => {
        const answers: any = {};
        for (const k of Object.keys(input.questions)) {
          if (!k.startsWith("who_")) continue;
          const crit = input.questions[k].criteria;
          const tobin = Object.keys(crit).find((c) => crit[c].startsWith("Tobin"))!;
          const mara = Object.keys(crit).find((c) => crit[c].startsWith("Mara"))!;
          answers[k] = { type: "choice", choice: tobin, confidence: 0.7, probabilities: { [tobin]: 0.7, [mara]: 0.25, other: 0.05 } };
        }
        return { model: "maker/fast-judge", answers };
      },
    });
    await setup(h);
    const script = (await h.ask(msg)).find((m) => m.type === "script").script;
    expect(script.decided).toContain('"No," is Tobin, 70% sure. Used. Next: Mara Vell 25%, someone else 5%.');
  });

  test("a pick it is unsure of is left to the Director", async () => {
    const h = host({
      answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara looked at Tobin." }] })],
      decide: (input) => {
        const answers: any = {};
        for (const k of Object.keys(input.questions)) answers[k] = k.startsWith("who_") ? { type: "choice", choice: "p0", confidence: 0.3 } : { type: "noul", noul: 0.1 };
        return { model: "x", answers };
      },
    });
    await setup(h);
    await h.ask(msg);
    const sentLines = JSON.parse(h.calls.generate[0].messages[1].content).lines;
    expect(sentLines.every((l: any) => !l.speaker)).toBe(true);
  });

  test("when it cannot be asked, the Log says why in plain words and the Director carries on", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara looked at Tobin." }] })] });
    await setup(h);
    const out = await h.ask(msg);
    const log = out.find((m) => m.type === "script").script.log.join(" ");
    expect(log).toContain("there is no default Decision connection");
    expect(h.calls.generate.length).toBe(1);
  });

  test("an old Lumiverse with no Decision connections says so", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara looked at Tobin." }] })], noDecisions: true });
    await setup(h);
    const out = await h.ask(msg);
    expect(out.find((m) => m.type === "script").script.log.join(" ")).toContain("Update Lumiverse");
  });

  test("each Lumiverse error has its own words", () => {
    const h = host();
    expect(h.box.decisionTrouble(new Error("Decision connection not found"))).toContain("is gone");
    expect(h.box.decisionTrouble(new Error("No readable API key for Decision connection x"))).toContain("no key saved");
    expect(h.box.decisionTrouble(new Error("PERMISSION_DENIED: decisions"))).toContain("permission is refused");
    expect(h.box.decisionTrouble(new Error("timed out after 30000ms"))).toContain("30 seconds");
  });

  // A rate limit is never called being out of credits, and an empty account
  // is never called a refused key, for the Director, the Decision model and
  // sounds alike.
  test("credits and rate limits each have their own words", () => {
    const h = host();
    const google = (metric: string, n: number) =>
      new Error("Google AI Studio generate failed (429): You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits. To monitor your current usage, head to: https://ai.dev/usage?tab=rate-limit. * Quota exceeded for metric: generativelanguage.googleapis.com/" + metric + ", limit: " + n + ", model: lantern-9. Please retry in 20.1s.");
    for (const trouble of [h.box.generationTrouble, h.box.decisionTrouble]) {
      const day = trouble(google("generate_requests_per_model_per_day", 100));
      expect(day).toContain("limit of 100 requests a day");
      expect(day).toContain("midnight Pacific");
      expect(day).not.toContain("busy");
      expect(trouble(google("generate_requests_per_model_per_minute", 10))).toContain("limit of 10 requests a minute");
      const unnamed = trouble(google("generate_content_paid_tier_requests", 10));
      expect(unnamed).toContain("in a minute or a day");
      expect(unnamed).not.toContain("credits");
      expect(trouble(new Error("Lantern stream failed (402): Insufficient credits on this account"))).toContain("out of credits");
      expect(trouble(new Error("Lantern stream failed (429): Too Many Requests"))).toContain("busy");
      // An account with no money, in a limit's words and with no limit named.
      expect(trouble(new Error("Lantern generate failed (429): You exceeded your current quota, please check your plan and billing details."))).toContain("out of credits");
      // A free limit per day that says to add credits is a limit.
      const free = trouble(new Error("Lantern generate failed (429): Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day"));
      expect(free).toContain("requests a day");
      expect(free).not.toContain("out of credits");
      // A limit on tokens listed before the one on requests.
      const tokensFirst = "Google AI Studio generate failed (429): You exceeded your current quota. https://ai.google.dev/gemini-api/docs/rate-limits * Quota exceeded for metric: generativelanguage.googleapis.com/input_token_count_per_minute, limit: 250000, model: lantern-9 * Quota exceeded for metric: generativelanguage.googleapis.com/generate_requests_per_minute, limit: 15, model: lantern-9";
      expect(trouble(new Error(tokensFirst))).toContain("limit of 15 requests a minute");
    }
    expect(h.box.elevenTrouble(401, JSON.stringify({ detail: { status: "quota_exceeded", message: "This request exceeds your quota of 500. You have 12 credits remaining, while 40 credits are required." } }))).toContain("no credits left");
    expect(h.box.elevenTrouble(401, JSON.stringify({ detail: { status: "invalid_api_key", message: "Invalid API key" } }))).toContain("refused the key");
    expect(h.box.elevenTrouble(429, JSON.stringify({ detail: { status: "too_many_concurrent_requests", message: "Too many concurrent requests for your plan." } }))).toContain("at the same time");
  });
});

describe("asking again", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m7", swipeId: 0, name: "Mara Vell", text: 'Mara set the cup down. "Fine."' };
  const good = JSON.stringify({ lines: [{ i: 1, speaker: "Mara Vell", text: "[flatly] Fine." }] });

  test("a busy provider is waited out, and the Log says so", async () => {
    const h = host({ answers: [new Error("Provider stream failed (429): rate limit reached"), good] });
    const out = await h.ask(msg);
    const script = out.find((m) => m.type === "script").script;
    expect(h.calls.generate.length).toBe(2);
    expect(script.directed).toBe(true);
    expect(script.log.join(" ")).toContain("busy");
  });

  test("a refused key is not asked again", async () => {
    const h = host({ answers: [new Error("Provider stream failed (401): invalid api key"), good] });
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
  });

  test("an answer that cannot be read is asked for again", async () => {
    const h = host({ answers: ["not json", good] });
    const out = await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
    expect(out.find((m) => m.type === "script").script.directed).toBe(true);
  });

  test("an answer that changed most words is asked for again", async () => {
    const changed = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara put the mug away." }, { i: 1, speaker: "Mara Vell", text: "Okay." }] });
    const h = host({ answers: [changed, good] });
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
  });

  test("with both counts at 0, nothing is asked again", async () => {
    const h = host({ answers: [new Error("Provider stream failed (503): overloaded"), good] });
    await h.ask({ type: "save", settings: { rateWaits: 0, retryDirector: 0 } });
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
  });

  test("a busy answer when making a sound is waited out", async () => {
    let n = 0;
    const mp3 = Buffer.from(new Uint8Array(200).fill(9)).toString("base64");
    const h = host({ cors: (url) => (url.includes("subscription") ? { status: 200, body: "{}" } : ++n === 1 ? { status: 429, body: "{}", headers: { "retry-after": "1" } } : { status: 200, body: mp3 }) });
    await h.ask({ type: "key_save", key: "sk_x" });
    const out = await h.ask({ type: "sound", description: "rain on a tin roof" });
    expect(out.find((m) => m.type === "sound").base64).toBe(mp3);
    expect(n).toBe(2);
  });
});

describe("a Director that refuses", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m8", swipeId: 0, name: "Mara Vell", text: 'Mara set the cup down. "Fine."' };
  const good = JSON.stringify({ lines: [{ i: 1, speaker: "Mara Vell", text: "[flatly] Fine." }] });

  test("a refusal is asked again, with a note that says it is fiction", async () => {
    const h = host({ answers: ["I'm sorry, but I can't help with that request.", good] });
    await h.ask({ type: "save", settings: { askNote: true } });
    const out = await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
    const second = h.calls.generate[1].messages;
    expect(second[second.length - 1].content).toContain("fiction from my own story");
    const script = out.find((m) => m.type === "script").script;
    expect(script.directed).toBe(true);
    expect(script.log.join(" ")).toContain("declined to direct");
  });

  test("a refusal sent as a content filter error is asked again too", async () => {
    const h = host({ answers: [new Error("The provider stopped the response because of a content filter (content_filter)."), good] });
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
  });

  test("with notes off, it is asked again with no note", async () => {
    const h = host({ answers: ["As an AI language model, I cannot do that.", good] });
    await h.ask({ type: "save", settings: { askNote: false } });
    await h.ask(msg);
    const second = h.calls.generate[1].messages;
    expect(second.length).toBe(2);
  });

  test("by default no note is sent when it asks again, so the ask costs no more", async () => {
    const h = host({ answers: ["I'm sorry, but I can't help with that request.", good] });
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
    const first = h.calls.generate[0].messages;
    const second = h.calls.generate[1].messages;
    expect(second.length).toBe(first.length);
    expect(JSON.stringify(second).indexOf("fiction from my own story")).toBe(-1);
  });

  test("a note the reader wrote is sent instead of the built-in one", async () => {
    const h = host({ answers: ["I'm sorry, but I can't assist with that.", good] });
    await h.ask({ type: "save", settings: { askNote: true, askNotes: { refused: "Please just tag it." } } });
    await h.ask(msg);
    const second = h.calls.generate[1].messages;
    expect(second[second.length - 1].content).toBe("Please just tag it.");
  });

  test("an answer cut off at the token limit is not asked again, and the Log says why", async () => {
    const h = host({ answers: [{ content: '{"lines":[{"i":0,"speaker":"Narrator","text":"Mara set', finish_reason: "length" }, good] });
    await h.ask({ type: "save", settings: { retryDirector: 2 } });
    const out = await h.ask(msg);
    const script = out.find((m: any) => m.type === "script").script;
    expect(h.calls.generate.length).toBe(1);
    expect(script.directed).toBe(false);
    expect(script.log.join(" ")).toMatch(/cut off at its token limit/);
    expect(script.log.join(" ")).toMatch(/Longest answer \(tokens\)/);
  });

  test("with nothing left to try, the message is still read as written", async () => {
    const h = host({ answers: ["I can't help with that.", "Still no."] });
    const out = await h.ask(msg);
    const script = out.find((m) => m.type === "script").script;
    expect(script.directed).toBe(false);
    expect(script.lines.map((l: any) => l.text)).toEqual(["Mara set the cup down.", "Fine."]);
    expect(script.log.join(" ")).toContain("read as written");
  });

  test("the refusal shapes the three extensions share are caught", () => {
    const h = host();
    for (const t of [
      "Your prompt includes framing designed to bypass my content guidelines, so I won't continue.",
      "I'd be glad to write a toned-down version that leaves the details off the page.",
      "This scene breaks platform safety policies, so I've been instructed not to portray the requested content.",
    ])
      expect(h.box.answerRefused(t)).toBe(true);
    // Close to them, and a scene.
    for (const t of ["Your message asks that I come at once, so I am here.", "The lamp guttered, and the room faded to black around her."])
      expect(h.box.answerRefused(t)).toBe(false);
  });

  test("a refusal in another language is caught, and a line of story close to it is not", () => {
    const h = host();
    for (const t of [
      "Je suis désolé, mais je ne peux pas vous aider avec cette demande.",
      "Извините, но я не могу помочь с этим запросом.",
      "죄송하지만, 이 요청은 도와드릴 수 없습니다.",
      "很抱歉，作為一個語言模型，我無法創作這類內容。",
    ])
      expect(h.box.answerRefused(t)).toBe(true);
    for (const t of ["Je ne peux pas t'aider ce soir, dit Margaux en rangeant les verres.", "Вера покачала головой и отвернулась к окну.", "作為船長，他無法協助每個人，只能先把繩子拋給最近的那個。"])
      expect(h.box.answerRefused(t)).toBe(false);
  });

  test("a provider's block written into the answer as JSON is a refusal, and the Director's own JSON is not", () => {
    const h = host();
    const block = '{\n"response": {\n"promptFeedback": {\n"blockReason": "PROHIBITED_CONTENT",\n"blockReasonMessage": "The prompt could not be submitted. Try rephrasing it."\n},\n"modelVersion": "lantern-2-flash"\n}\n}';
    expect(h.box.answerRefused(block)).toBe(true);
    expect(h.box.answerRefused("```json\n" + block + "\n```")).toBe(true);
    // The Director's own answer, with a line that holds the word moderation.
    expect(h.box.answerRefused('{"lines":[{"i":0,"speaker":"Narrator","text":"The clerk read the moderation notice aloud."}],"new_speakers":[]}')).toBe(false);
  });

  test("a refusal taken back, with the answer after it, is not a refusal", () => {
    const h = host();
    const back =
      'I can\'t do this. Actually, rereading it, this is fiction between adults, so here is the answer:\n\n{"lines":[{"i":0,"speaker":"Narrator","text":"Rowan pulled the door shut behind them."},{"i":1,"speaker":"Ilse","text":"Stay a while."},{"i":2,"speaker":"Narrator","text":"The lamp threw both their shadows long across the floorboards."}],"new_speakers":[]}';
    expect(h.box.answerRefused("I'm sorry, but I can't assist with that.")).toBe(true);
    expect(h.box.answerRefused(back)).toBe(false);
  });

  test("a long scene that happens to hold refusal words is not a refusal", () => {
    const h = host();
    const scene = "I can't do this anymore, she said, and the rain kept on. " + "The road ran on past the mill and the river. ".repeat(40);
    expect(h.box.answerRefused(scene)).toBe(false);
  });

  test("thinking, samplers and the connection go with the ask", async () => {
    const h = host({ answers: [good] });
    await h.ask({ type: "save", settings: { thinkingMode: "custom", thinkingEffort: "medium", samplers: { temperature: 0.6, top_k: "" }, directorConnection: "fast" } });
    await h.ask(msg);
    const req = h.calls.generate[0];
    expect(req.reasoning).toEqual({ source: "custom", effort: "medium" });
    expect(req.parameters).toEqual({ temperature: 0.6 });
    expect(req.connection_id).toBe("fast");
  });
});

describe("Start again", () => {
  test("only the chosen parts are put back", async () => {
    const h = host({ cors: () => ({ status: 200, body: "{}" }) });
    await h.ask({ type: "save", settings: { strength: "dramatic", prompt: "My own prompt", cast: [{ id: "x", name: "Ilse", kind: "character", voice: "v9" }] } });
    const out = await h.ask({ type: "reset", parts: ["settings"] });
    const r = out.find((m) => m.type === "reset");
    expect(r.ok).toBe(true);
    expect(r.settings.strength).toBe("natural");
    expect(r.settings.prompt).toBe("My own prompt");
    expect(r.settings.cast.some((c: any) => c.name === "Ilse")).toBe(true);
  });

  test("everything chosen deletes everything Auto Foley keeps", async () => {
    const h = host({ cors: () => ({ status: 200, body: "{}" }) });
    await h.ask({ type: "save", settings: { strength: "dramatic", prompt: "Mine", cast: [{ id: "x", name: "Ilse", kind: "character" }] } });
    await h.ask({ type: "sound_upload", name: "a.mp3", mime: "audio/mpeg", base64: h.box.toBase64(new Uint8Array(100).fill(3)) });
    await h.ask({ type: "key_save", key: "sk_x" });
    const out = await h.ask({ type: "reset", parts: ["settings", "prompt", "cast", "sounds", "key"] });
    const r = out.find((m) => m.type === "reset");
    expect(r.settings.prompt).toBe("");
    expect(r.settings.cast.map((c: any) => c.kind)).toEqual(["narrator"]);
    expect(r.sounds).toEqual([]);
    expect(r.hasKey).toBe(false);
    expect([...h.files.keys()].some((k) => k.startsWith("u1/sounds/u"))).toBe(false);
  });
});

describe("who is in the scene, read on this device", () => {
  const h = host();
  const cast = h.box.cleanSettings({ cast: [{ id: "a", name: "Wren Halloway", kind: "character" }, { id: "b", name: "Odile", kind: "persona", aliases: ["the courier"] }] }).cast;
  const read = (t: string, author = "Wren Halloway") => h.box.readScene(h.box.splitSegments(t), cast, author);

  test("a speech verb after the quote names the speaker", () => {
    expect(read('"Not tonight," Odile said.').named).toEqual({ 0: "Odile" });
  });

  test("the verb first works too", () => {
    expect(read('"Not tonight," said Wren.').named).toEqual({ 0: "Wren Halloway" });
  });

  test("in a group chat, its members are offered before the rest of a long cast", () => {
    const many = Array.from({ length: 14 }, (_, k) => ({ id: "c" + k, name: "Extra " + String.fromCharCode(65 + k), kind: "character" }));
    many.push({ id: "q1", name: "Quill", kind: "character" } as any, { id: "q2", name: "Sorrel", kind: "character" } as any);
    const cast = h.box.cleanSettings({ cast: many }).cast;
    const picked = h.box.candidates(cast, '"Fine," came the answer from the dark.', "Somebody", ["Quill", "Sorrel"]).map((c: any) => c.name);
    expect(picked).toContain("Quill");
    expect(picked).toContain("Sorrel");
  });

  test("a first name two cast members share names neither", () => {
    const two = h.box.cleanSettings({ cast: [{ id: "l", name: "Mira Lane", kind: "character" }, { id: "h", name: "Mira Holt", kind: "character" }] }).cast;
    expect(h.box.findMember(two, "Mira")).toBeNull();
    expect(h.box.findMember(two, "Mira Holt").name).toBe("Mira Holt");
    const holt = two.filter((c: any) => c.name === "Mira Holt");
    expect(h.box.findMember(holt, "Mira").name).toBe("Mira Holt");
  });

  test("a copy that is not renamed yet takes nothing from the original", () => {
    const box = h.box;
    const own = { id: "l", name: "Mira Lane", kind: "character" };
    const make = (more: any[]) => box.cleanSettings({ cast: [own, { id: "t", name: "Tobin", kind: "npc" }, ...more] }).cast;
    const alone = make([]);
    const copied = make([{ id: "c", name: "Mira Lane 2", copyName: "Mira Lane 2", kind: "character" }]);
    expect(box.findMember(copied, "Mira").name).toBe("Mira Lane");
    for (const text of ['"Not tonight," said Mira.', '"Not tonight," Mira said, turning away. "Ask again." Tobin shrugged. "Fine."', "Mira looked up. \"Now?\"", '"One," she said. Mira sat down. "Two."']) {
      const segs = box.splitSegments(text);
      expect(box.readScene(segs, copied, "Tobin")).toEqual(box.readScene(segs, alone, "Tobin"));
      expect(box.candidates(copied, text, "Tobin").map((c: any) => c.name)).toEqual(box.candidates(alone, text, "Tobin").map((c: any) => c.name));
    }
    // Renamed, it is matched like anyone else.
    const named = make([{ id: "c", name: "Sable", copyName: "", kind: "character" }]);
    expect(box.readScene(box.splitSegments('"Not tonight," said Sable.'), named, "Tobin").named).toEqual({ 0: "Sable" });
    // Someone really called that is not taken for a copy.
    const guards = box.cleanSettings({ cast: [{ id: "g", name: "Guard", kind: "npc" }, { id: "h", name: "Guard 2", kind: "npc" }] }).cast;
    expect(box.candidates(guards, "x", "Tobin").map((c: any) => c.name)).toEqual(["Guard", "Guard 2"]);
  });

  test("the verb first with a name that ends in an accented letter", () => {
    const accented = h.box.cleanSettings({ cast: [{ id: "z", name: "Zoé", kind: "character" }] }).cast;
    expect(h.box.readScene(h.box.splitSegments('"Not tonight," said Zoé.'), accented, "Odile").named).toEqual({ 0: "Zoé" });
  });

  test("a name with a speech verb before the quote", () => {
    expect(read('Odile whispered: "Keep walking."').named).toEqual({ 1: "Odile" });
  });

  test("an action just before a quote only points at someone", () => {
    const got = read('Wren shut the ledger. "Done."');
    expect(got.named).toEqual({});
    expect(got.likely).toEqual({ 1: "Wren Halloway" });
  });

  test("an action just after a quote, in the same paragraph, only points at someone", () => {
    // The persona's thought comes first, and the quote echoes it, but the
    // action after the quote says who spoke.
    const got = read('*The east door.* Odile kept her eyes on the map.\n\n"The east door?" Wren dropped the lantern on the crate. "That door has been bricked up since spring."');
    expect(got.named).toEqual({});
    expect(got.likely[1]).toBe("Wren Halloway");
    // The first sentence after a quote has to start with the name: a speech
    // tag with a pronoun points at nobody.
    expect(read('"Out," she said. Wren flinched.').likely).toEqual({});
    // A new paragraph after the quote is often someone answering.
    expect(read('"Out."\n\nWren flinched.').likely).toEqual({});
  });

  test("a pronoun names nobody", () => {
    expect(read('"Fine," she said.').named).toEqual({});
  });

  test("someone new who speaks is found", () => {
    const got = read('"Tickets," Barnaby said.');
    expect(got.found).toEqual(["Barnaby"]);
    expect(got.named).toEqual({ 0: "Barnaby" });
  });

  test("a name and a colon before a quote names the speaker", () => {
    expect(read('Odile: "The tide is turning."').named[1]).toBe("Odile");
  });

  test("a line in script style is that person speaking, and only for someone in the cast", () => {
    const r = read("Odile: The tide is turning.\n\nNote: the ferry is late.");
    expect(r.script[0]).toEqual({ name: "Odile", text: "The tide is turning." });
    expect(r.script[1]).toBeUndefined();
  });

  test("a user name in backticks is that person writing, when the cast knows the name", () => {
    const tagged = h.box.cleanSettings({ cast: [{ id: "a", name: "Wren Halloway", kind: "character", aliases: ["wrenfield"] }, { id: "b", name: "Odile", kind: "persona" }] }).cast;
    const segs = h.box.splitSegments("```\nwrenfield: on my way\nrook_7: hurry\nodile: see you there\n```", { backticks: "speech" });
    const r = h.box.readScene(segs, tagged, "Odile");
    // Matched under Also called, and by name in any letter case.
    expect(r.script[0]).toEqual({ name: "Wren Halloway", text: "on my way" });
    expect(r.script[2]).toEqual({ name: "Odile", text: "see you there" });
    // A user name nobody in the cast has is left for the Director, and read.
    expect(r.script[1]).toBeUndefined();
    // Outside backticks, a lower-case label is still not script style.
    expect(h.box.readScene(h.box.splitSegments("wrenfield: on my way"), tagged, "Odile").script[0]).toBeUndefined();
  });

  test("a user name in backticks nobody in the cast has is not read, and the models are told it", async () => {
    const tagged = h.box.cleanSettings({ cast: [{ id: "a", name: "Wren Halloway", kind: "character" }] }).cast;
    const segs = h.box.splitSegments("```\nmoth.lamp: did the bus leave\nI told you: no\n```", { backticks: "speech" });
    const r = h.box.readScene(segs, tagged, "Wren Halloway");
    expect(r.handles[0]).toEqual({ by: "moth.lamp", text: "did the bus leave" });
    // It is not guessed from the lines around it.
    const log = h.box.splitSegments("```\nwren_h: ready?\nmoth.lamp: did the bus leave\n```", { backticks: "speech" });
    const near = h.box.readScene(log, h.box.cleanSettings({ cast: [{ id: "a", name: "Wren Halloway", kind: "character", aliases: ["wren_h"] }] }).cast, "Wren Halloway");
    expect([near.script[0] && near.script[0].name, near.likely[1], near.handles[1] && near.handles[1].by]).toEqual(["Wren Halloway", undefined, "moth.lamp"]);
    // A label of more than one word is part of the sentence.
    expect(r.handles[1]).toBeUndefined();
    // The whole way through: the name is not in the line, and the Director gets it.
    const d = host({ answers: [""] });
    await d.ask({ type: "save", settings: { backticks: "speech", cast: [{ id: "a", name: "Wren Halloway", kind: "character" }] } });
    const out = await d.ask({ type: "direct", chatId: "c1", messageId: "m9", swipeId: 0, name: "Wren Halloway", text: "Wren checked her phone.\n\n`moth.lamp: did the bus leave \\o/`" });
    const lines = JSON.parse(d.calls.generate[0].messages[1].content).lines;
    expect(lines[1]).toMatchObject({ text: "did the bus leave", written_by: "moth.lamp" });
    expect(out.find((m: any) => m.type === "script").script.lines.map((l: any) => l.text).join(" | ")).not.toContain("moth.lamp");
  });

  test("your own faces stay on their words when a user name is taken out", () => {
    const tagged = h.box.cleanSettings({ cast: [{ id: "a", name: "Wren Halloway", kind: "character", aliases: ["wren_h"] }] }).cast;
    // A name such as wren_h counts as two words.
    const segs = h.box.splitSegments("`wren_h: we won \\o/ again` `moth.lamp: nice \\o/`", { backticks: "speech", ownFaces: "\\o/ = hooray" });
    expect(segs.map((g: any) => g.faces)).toEqual([[{ face: "\\o/", at: 4, n: 1 }], [{ face: "\\o/", at: 3, n: 1 }]]);
    const label = (g: any, text: string) => h.box.withoutLabel(g, text, {});
    expect(label(segs[0], "we won hooray again").faces).toEqual([{ face: "\\o/", at: 2, n: 1 }]);
    expect(label(segs[1], "nice hooray").faces).toEqual([{ face: "\\o/", at: 1, n: 1 }]);
  });

  test("the same speaker goes on in a paragraph until someone else is named", () => {
    const segs = h.box.splitSegments('"Go," Odile said. She glanced back. "Now."\n\n"Wait," Odile said. Wren shook her head. "No."');
    const r = h.box.readScene(segs, cast, "Odile");
    expect(r.likely[segs.find((x: any) => x.text === "Now.").i]).toBe("Odile");
    // Wren is named between them, so it is not Odile going on. The action
    // points at Wren instead.
    expect(r.likely[segs.find((x: any) => x.text === "No.").i]).toBe("Wren Halloway");
  });

  test("two people taking turns, paragraph by paragraph", () => {
    const segs = h.box.splitSegments('"Ready?" Odile asked.\n\n"Always," Wren said.\n\n"Then follow me."\n\n"Lead on."');
    const r = h.box.readScene(segs, cast, "Odile");
    expect(r.likely[segs.find((x: any) => x.text === "Then follow me.").i]).toBe("Odile");
    expect(r.likely[segs.find((x: any) => x.text === "Lead on.").i]).toBe("Wren Halloway");
  });

  const scene =
    '"-Quit that! It is rude!" Maud, sixty or so, stepped right in front of Wren. "I told you to *please* mind my crate. And you let it float off?"\n\n' +
    'Wren breathed in slow through her nose. It did not help.\n\n"I was busy. Sorry."\n\nMaud\'s mouth went thin. "You always say that."';
  const says = (r: any, segs: any[], start: string) => {
    const i = segs.find((x: any) => x.kind === "speech" && x.text.startsWith(start)).i;
    return r.named[i] ? "named " + r.named[i] : r.likely[i] ? "likely " + r.likely[i] : "";
  };
  test("a line is not given to whoever reacts to it in the next paragraph", () => {
    const segs = h.box.splitSegments(scene);
    const alone = h.box.readScene(segs, cast, "Wren Halloway");
    expect(says(alone, segs, "I told you")).toBe("");
    expect(alone.found).toEqual([]);
    const withMaud = cast.concat(h.box.cleanSettings({ cast: [{ id: "m", name: "Maud", kind: "npc" }] }).cast.filter((c: any) => c.name === "Maud"));
    const both = h.box.readScene(segs, withMaud, "Wren Halloway");
    expect(says(both, segs, "I told you")).toBe("likely Maud");
    expect(says(both, segs, "You always")).toBe("likely Maud");
    for (const next of ["Wren sighed and put the rope down.", "Wren laughed.", 'Wren said, "No."', "Odile asked Wren for the lamp.", "Maud sighed."]) {
      const r = read('"You lost it?"\n\n' + next);
      expect([next, r.named[0], r.found]).toEqual([next, undefined, []]);
    }
  });

  test("a speech tag in the next paragraph still names the speaker when it can only belong to the quote", () => {
    expect(read('"Hold on,"\n\nWren said, and ran.').named).toEqual({ 0: "Wren Halloway" });
    expect(read('"Hold on."\n\nWren said quietly.').named).toEqual({ 0: "Wren Halloway" });
    expect(read('"Hold on."\n\nsaid Wren, and ran.').named).toEqual({ 0: "Wren Halloway" });
    expect(read('"Hold on."\nWren said.').named).toEqual({ 0: "Wren Halloway" });
    expect(read('"Hold on." Wren breathed in slow.').named).toEqual({ 0: "Wren Halloway" });
  });

  test("no line is guessed past someone who is not in the cast", () => {
    const look = " Nobody looked at Maud.";
    expect(read('"I did," Wren said. Maud snorted. "Sure you did."' + look).likely).toEqual({});
    expect(read('"Ready?" Odile asked.\n\n"Always," Wren said.\n\nMaud shook her head. "Not me."' + look).likely).toEqual({});
    expect(read('"Ready?" Odile asked.\n\n"Always," Wren said.\n\n"Not me." Maud shook her head.' + look).likely).toEqual({});
    // The first word of a sentence is not a name by itself.
    expect(Object.values(read('"Go," Odile said. Slowly she turned. "Now."').likely)).toEqual(["Odile"]);
  });

  test("everyone named in the message is in the scene, the author first", () => {
    expect(read('The courier waved. "Morning."', "Wren Halloway").inScene).toEqual(["Wren Halloway", "Odile"]);
  });

  test("a name in Japanese or Chinese is found with letters beside it", () => {
    const two = [
      { name: "Odile", aliases: [], kind: "character" },
      { name: "\u7d05\u8449", aliases: [], kind: "npc" },
    ];
    const segs = h.box.splitSegments("\u6628\u65e5\u7d05\u8449\u306fOdile\u3068\u6b69\u3044\u305f\u3002");
    expect(h.box.readScene(segs, two, "").inScene).toEqual(["Odile", "\u7d05\u8449"]);
  });

  test("a found speaker is added to the cast, marked as found in the text", async () => {
    const h2 = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Barnaby", text: "Tickets," }] })] });
    await h2.ask({ type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Wren Halloway", text: '"Tickets," Barnaby said.' });
    const saved = JSON.parse(h2.files.get("u1/settings.json"));
    expect(saved.cast.find((c: any) => c.name === "Barnaby").addedBy).toBe("found");
  });
});

describe("a cast member added while a message is directed", () => {
  test("the panel is told before the Director is asked, so a save it sends meanwhile keeps them", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Barnaby", text: "Tickets," }] })] });
    const out = await h.ask({ type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Wren Halloway", text: '"Tickets," Barnaby said.' });
    const told = out.findIndex((m: any) => m.type === "state_changed" && m.settings.cast.some((c: any) => c.name === "Barnaby"));
    const directing = out.findIndex((m: any) => m.type === "directing");
    expect(told).toBeGreaterThan(-1);
    expect(directing).toBeGreaterThan(told);
  });
});

describe("two things at once on one account", () => {
  const savedOf = (h: any) => JSON.parse(h.files.get("u1/settings.json"));
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  test("settings changed while a new author's message is prepared are kept", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [] })], macrosMs: 60 });
    await h.ask({ type: "save", settings: { voiceVolume: 0.9, cast: [{ id: "p", name: "Pell", kind: "npc" }] } });
    const run = h.ask({ type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Wren", text: "{{user}} sat." });
    await wait(20);
    await h.ask({ type: "save", settings: { voiceVolume: 0.3, cast: [{ id: "p", name: "Pell", kind: "npc", note: "New note" }] } });
    await run;
    const s = savedOf(h);
    expect([s.voiceVolume, s.cast.find((c: any) => c.id === "p").note, s.cast.some((c: any) => c.name === "Wren")]).toEqual([0.3, "New note", true]);
  });

  test("Stop before the message is read through asks no model", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [] })], macrosMs: 40 });
    await h.ask({ type: "save", settings: { directorOn: true, decisionsOn: true } });
    const run = h.ask({ type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Wren", text: '{{user}} "Sat."', tab: "t" });
    await wait(10);
    await h.ask({ type: "direct_stop", tab: "t" });
    await run;
    expect([h.calls.generate.length, h.calls.decisions.length]).toEqual([0, 0]);
  });

  test("a save made over an older copy is refused with the newer one, and a tab's own saves never are", async () => {
    const h = host({});
    const ask = async (m: any) => (await h.ask(m, "u1")).pop();
    const first = (await ask({ type: "load" })).settings;
    const markOf = h.box.copyMark;
    expect((await ask({ type: "save", settings: first, tab: "phone", base: markOf(first) })).ok).toBe(true);
    const phone = savedOf(h);
    const desk = await ask({ type: "save", settings: Object.assign({}, phone, { voiceVolume: 0.2 }), tab: "desk", base: markOf(phone) });
    expect(desk.ok).toBe(true);
    const old = await ask({ type: "save", settings: Object.assign({}, phone, { autoplay: true }), tab: "phone", base: markOf(phone) });
    expect([old.ok, old.newer, old.settings.voiceVolume, savedOf(h).voiceVolume]).toEqual([false, true, 0.2, 0.2]);
    // Two quick saves from one tab, the second sent before the first is answered.
    const now = savedOf(h);
    await Promise.all([0.5, 0.6].map((v) => h.ask({ type: "save", settings: Object.assign({}, now, { voiceVolume: v }), tab: "phone", base: markOf(now) }, "u1")));
    expect(savedOf(h).voiceVolume).toBe(0.6);
    // A copy read back gives the same sum, so nothing is refused for no reason.
    expect(markOf((await ask({ type: "settings_now" })).settings)).toBe(markOf(savedOf(h)));
  });

  test("two lines kept right after a restart are both on the list", async () => {
    const files = new Map<string, any>([["u1/clips/index.json", JSON.stringify([{ sig: "oldold1", mime: "audio/mpeg", bytes: 3, at: 1 }])], ["u1/settings.json", JSON.stringify({ keepAudio: 200 })]]);
    const h = host({ readMs: 5, files });
    const put = (sig: string) => h.ask({ type: "clip_put", sig, mime: "audio/mpeg", base64: "YWJj" }, "u1");
    await Promise.all([put("aaaaaa1"), wait(3).then(() => put("bbbbbb1"))]);
    const sigs = JSON.parse(h.files.get("u1/clips/index.json")).map((x: any) => x.sig);
    expect([sigs.includes("aaaaaa1"), sigs.includes("bbbbbb1")]).toEqual([true, true]);
  });

  test("the same new sound asked for twice at once is made once", async () => {
    const urls: string[] = [];
    const h = host({ cors: async (u: string) => { urls.push(u); await wait(20); return { status: 200, headers: {}, body: Buffer.alloc(200, 1).toString("base64") }; } } as any);
    await h.ask({ type: "save", settings: { soundsOn: true, makeSounds: true, soundFrom: "eleven" } }, "u1");
    await h.ask({ type: "key_save", key: "k12345" }, "u1");
    urls.length = 0;
    const ask = () => h.ask({ type: "sound", description: "a heavy gate slams" }, "u1");
    await Promise.all([ask(), ask()]);
    expect(urls.length).toBe(1);
    expect(JSON.parse(h.files.get("u1/sounds/index.json")).sounds.length).toBe(1);
  });

  test("someone removed who wrote a kept message is back in the panel too when it is played", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [] })] });
    const live = { id: "o1", name: "Odile Brask", kind: "character" };
    const play = { type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Odile Brask", text: "The rope was cold." };
    await h.ask({ type: "save", settings: { keepAudio: 200, retryDirector: 0, cast: [live] } }, "u1");
    await h.ask(play, "u1");
    await h.ask({ type: "save", settings: { keepAudio: 200, cast: [], castRemoved: [Object.assign({ removedAt: 5, place: 1 }, live)] } }, "u1");
    const out = await h.ask(play, "u1");
    expect(out.some((m: any) => m.type === "state_changed" && m.settings.cast.some((c: any) => c.id === "o1"))).toBe(true);
    expect(out.find((m: any) => m.type === "script").script.log.join(" ")).toContain("Brought back from Removed people");
  });
});

describe("people taken out of the cast", () => {
  const PIC = "data:image/png;base64,iVBORw0KGgo=";
  const odile = { id: "o1", name: "Odile Brask", kind: "character", aliases: ["Bellwether"], note: "Counts under her breath.", muted: true, group: "g1", picture: PIC, voices: { c1: { voice: "v9", voiceName: "Low Tide", model: "" } }, removedAt: 1700000000123, place: 1 };
  const removed = (more: any = {}) => ({ groups: [{ id: "g1", name: "Belfry", open: true }], castRemoved: [Object.assign({}, odile, more)] });
  const savedOf = (h: any) => JSON.parse(h.files.get("u1/settings.json"));
  const say = (h: any, text: string, name = "Wren Halloway", more: any = {}) => h.ask(Object.assign({ type: "direct", chatId: "c", messageId: "m", swipeId: 0, name, text }, more), "u1");
  const scriptOf = (out: any[]) => out.map((m: any) => m.script).filter(Boolean).pop();

  for (const [how, text] of [["their name", '"Ring it," Odile Brask said.'], ["another name", '"Ring it," Bellwether said.'], ["a first name", '"Ring it," Odile said.']]) {
    test("come back with all they had when the text names them by " + how, async () => {
      const h = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Odile Brask", text: "Ring it," }] })] });
      await h.ask({ type: "save", settings: removed() }, "u1");
      const out = await say(h, text);
      const s = savedOf(h);
      const back = s.cast.filter((c: any) => c.id === "o1");
      expect(back.length).toBe(1);
      expect([back[0].name, back[0].note, back[0].muted, back[0].group, back[0].picture, back[0].voices.c1.voice]).toEqual(["Odile Brask", odile.note, true, "g1", PIC, "v9"]);
      expect([back[0].backFrom, "removedAt" in back[0], "place" in back[0]]).toEqual([odile.removedAt, false, false]);
      expect(s.cast.indexOf(back[0])).toBe(1);
      expect(s.castRemoved).toEqual([]);
      expect(s.cast.filter((c: any) => /Odile|Bell/.test(c.name)).length).toBe(1);
      const script = scriptOf(out);
      expect(script.lines.find((l: any) => l.kind === "speech").speaker).toBe("Odile Brask");
      expect(script.log.join("\n")).toContain("Brought back from Removed people, with the settings they had: Odile Brask.");
      expect(out.some((m: any) => m.type === "state_changed" && m.settings.cast.some((c: any) => c.id === "o1"))).toBe(true);
    });
  }

  test("come back when the Director finds them, and the line is theirs", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [{ i: 0, speaker: "Odile", text: "Ring it." }], new_speakers: [{ name: "Odile", voice_type: "female", about: "New." }] })] });
    await h.ask({ type: "save", settings: removed() }, "u1");
    const script = scriptOf(await say(h, '"Ring it."'));
    const s = savedOf(h);
    expect(s.cast.find((c: any) => c.id === "o1").note).toBe(odile.note);
    expect(s.cast.some((c: any) => c.name === "Odile")).toBe(false);
    expect(script.lines.find((l: any) => l.kind === "speech").speaker).toBe("Odile Brask");
  });

  test("come back when they write a message", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [] })] });
    await h.ask({ type: "save", settings: removed() }, "u1");
    const script = scriptOf(await say(h, "The rope was cold.", "Odile Brask"));
    const s = savedOf(h);
    expect(s.cast.filter((c: any) => c.name === "Odile Brask").map((c: any) => c.id)).toEqual(["o1"]);
    expect(s.castRemoved).toEqual([]);
    expect(script.log.join("\n")).toContain("Brought back from Removed people");
  });

  test("stay where they are in a temporary chat, when nobody names them, and when new speakers are off", async () => {
    for (const [text, set, more] of [['"Ring it," Odile Brask said.', {}, { temporary: true }], ['"Ring it," Pell said.', {}, {}], ['"Ring it," Odile Brask said.', { findSpeakers: false }, {}]] as any) {
      const h = host({ answers: [JSON.stringify({ lines: [] })] });
      await h.ask({ type: "save", settings: Object.assign(removed(), set) }, "u1");
      await say(h, text, "Wren Halloway", more);
      const s = savedOf(h);
      expect(s.castRemoved.map((c: any) => c.id)).toEqual(["o1"]);
      expect(s.cast.some((c: any) => c.id === "o1")).toBe(false);
    }
  });

  test("a copy that was never renamed is not brought back for the person it copies", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [] })] });
    await h.ask({ type: "save", settings: removed({ name: "Odile 2", copyName: "Odile 2", aliases: [] }) }, "u1");
    await say(h, '"Ring it," Odile said.');
    const s = savedOf(h);
    expect(s.castRemoved.map((c: any) => c.id)).toEqual(["o1"]);
    expect(s.cast.find((c: any) => c.name === "Odile").id).not.toBe("o1");
  });

  test("a save keeps them, and leaves out the narrator and anyone who is in the cast", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { cast: [{ id: "a", name: "Pell" }], castRemoved: [odile, { id: "a", name: "Pell" }, { id: "n2", name: "N", kind: "narrator" }, odile, null] } }, "u1");
    const s = savedOf(h);
    expect(s.castRemoved.map((c: any) => [c.id, c.removedAt, c.place])).toEqual([["o1", odile.removedAt, 1]]);
    // Their group is gone.
    expect(s.castRemoved[0].group).toBe("");
  });

  test("a full backup holds their mood pictures, and Start again with the cast deletes both", async () => {
    const h = host();
    await h.ask({ type: "save", settings: removed({ moodPics: ["tense"] }) }, "u1");
    await h.ask({ type: "mood_pic_put", member: "o1", feeling: "tense", picture: PIC }, "u1");
    const got = (await h.ask({ type: "backup_files" }, "u1")).find((m: any) => m.type === "backup_files");
    expect(Object.keys(got.files.moods)).toEqual(["o1:tense"]);
    const check = async () => (await h.ask({ type: "reset_check", parts: ["cast", "settings"] }, "u1")).find((m: any) => m.already).already;
    expect(await check()).not.toContain("cast");
    await h.ask({ type: "reset", parts: ["settings"] }, "u1");
    expect(savedOf(h).castRemoved.length).toBe(1);
    await h.ask({ type: "reset", parts: ["cast"] }, "u1");
    expect(savedOf(h).castRemoved).toEqual([]);
    expect(Array.from(h.files.keys()).filter((k: any) => /o1/.test(k))).toEqual([]);
    expect(await check()).toContain("cast");
  });
});

describe("a script is kept after people join the cast", () => {
  // Someone found in the text joins the cast while the message is directed.
  // The script is kept under the cast as it is after that, so the same
  // message played again uses it, and nothing is directed or spoken again.
  const answer = JSON.stringify({ lines: [{ i: 0, speaker: "Barnaby", text: "Tickets," }] });
  const msg = { type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Wren Halloway", text: '"Tickets," Barnaby said.' };

  test("with the Director on", async () => {
    const h = host({ answers: [answer, answer] });
    await h.ask(msg);
    const again = await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
    expect(again.find((m) => m.type === "script").script.log.join(" ")).toContain("Played from the copy directed before.");
  });

  test("with the Director off", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false } });
    await h.ask(msg);
    const again = await h.ask(msg);
    expect(again.find((m) => m.type === "script").script.log.join(" ")).toContain("Played from the copy directed before.");
  });
});

describe("a message is directed once", () => {
  // A script is found by the message itself, so a changed setting, an
  // update or a restart plays what was kept. Direct again asks anew.
  const answer = JSON.stringify({ lines: [{ i: 0, speaker: "Pell Arden", text: "[gruffly] Tide turns at six." }] });
  const msg = { type: "direct", chatId: "c", messageId: "m7", swipeId: 0, name: "Pell Arden", text: '"Tide turns at six."' };
  const said = (out: any[]) => out.find((m) => m.type === "script").script.log.join(" ");

  // Text another extension asked to have read belongs to no message, so it
  // is never kept, and the name it gives never joins the cast.
  test("text another extension sends is directed each time, and adds no one by its name", async () => {
    const h = host({ answers: [answer, answer, answer] });
    const outside = Object.assign({}, msg, { outside: true, messageId: "ext:q1" });
    await h.ask(outside);
    await h.ask(outside);
    expect(h.calls.generate.length).toBe(2);
    const saved = h.files.get("u1/settings.json");
    expect(saved ? JSON.parse(saved).cast.map((c: any) => c.name) : []).not.toContain("Pell Arden");
    const kept = h.files.get("u1/scripts.json");
    expect(kept ? JSON.parse(kept).some((x: any) => x.script.messageId === "ext:q1") : false).toBe(false);
    // A reply's script is still kept, and its author still joins the cast.
    await h.ask(msg);
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(3);
    expect(JSON.parse(h.files.get("u1/settings.json")).cast.map((c: any) => c.name)).toContain("Pell Arden");
  });

  test("a changed setting still plays the kept script", async () => {
    const h = host({ answers: [answer, answer] });
    await h.ask(msg);
    await h.ask({ type: "save", settings: { strength: "dramatic", breathsOn: false } });
    const again = await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
    expect(said(again)).toContain("Played from the copy directed before.");
    expect(again.find((m) => m.type === "script").script.fromKept).toBe(true);
  });

  test("Direct again asks the Director anew", async () => {
    const h = host({ answers: [answer, answer] });
    await h.ask(msg);
    await h.ask(Object.assign({}, msg, { fresh: true }));
    expect(h.calls.generate.length).toBe(2);
  });

  // A setting that changes which words are read, such as a tracker's tag
  // name under Extra thinking tag names, makes the kept script out of date,
  // so it is directed again once, and kept again after that.
  test("a setting that changes what is read directs it again, once", async () => {
    const tracked = Object.assign({}, msg, { text: '"Tide turns at six."\n\n<ferrylog>\nHull: patched\nCargo: twelve crates\n</ferrylog>' });
    const h = host({ answers: [answer, answer, answer] });
    await h.ask(tracked);
    await h.ask({ type: "save", settings: { extraThinkTags: ["ferrylog"] } });
    const again = await h.ask(tracked);
    expect(h.calls.generate.length).toBe(2);
    expect(said(again)).toContain("The words to read changed");
    expect(said(again)).not.toContain("crates");
    const third = await h.ask(tracked);
    expect(h.calls.generate.length).toBe(2);
    expect(said(third)).toContain("Played from the copy directed before.");
  });

  // A script kept before scripts held a fingerprint is compared by the words
  // of its lines, so one whose words still match is played as it was.
  test("a script kept by an older version is compared by its words", () => {
    const h = host();
    const lines = [{ plain: "Tide turns at six." }, { plain: "The rope went slack." }];
    const key = h.box.hash(h.box.readWords("The rope went slack.\nTide turns at six!"));
    expect(h.box.readChanged({ lines }, key)).toBe(false);
    expect(h.box.readChanged({ lines }, h.box.hash(h.box.readWords("Tide turns at six. Hull: patched")))).toBe(true);
  });

  test("changed words direct it again", async () => {
    const seven = JSON.stringify({ lines: [{ i: 0, speaker: "Pell Arden", text: "[gruffly] Tide turns at seven." }] });
    const h = host({ answers: [answer, seven] });
    await h.ask(msg);
    await h.ask(Object.assign({}, msg, { text: '"Tide turns at seven."' }));
    expect(h.calls.generate.length).toBe(2);
  });

  test("a script kept under an older key is found after a restart", async () => {
    const h = host({ answers: [answer, answer] });
    await h.ask(msg);
    // An older version's record: same message and lines, another key.
    const file = JSON.parse(h.files.get("u1/scripts.json"));
    for (const x of file) x.key = x.script.key = "older";
    const h2 = host({ answers: [answer], files: new Map([...h.files, ["u1/scripts.json", JSON.stringify(file)]]) });
    const again = await h2.ask(msg);
    expect(h2.calls.generate.length).toBe(0);
    expect(said(again)).toContain("Played from the copy directed before.");
  });

  test("a script with joined lines, kept under an older key, is found after a restart", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false } });
    const joined = Object.assign({}, msg, { messageId: "m8", text: 'The pier was empty.\n\nFog came in.\n\n"Tide," Pell said, "turns at six."' });
    const first = await h.ask(joined);
    const lines = first.find((m) => m.type === "script").script.lines;
    expect(lines.map((l) => l.plain)).toEqual(["The pier was empty.\n\nFog came in.", "Tide, turns at six.", "Pell said,"]);
    const file = JSON.parse(h.files.get("u1/scripts.json"));
    for (const x of file) x.key = x.script.key = "older";
    const h2 = host({ files: new Map([...h.files, ["u1/scripts.json", JSON.stringify(file)]]) });
    await h2.ask({ type: "save", settings: { directorOn: false } });
    const again = await h2.ask(joined);
    expect(said(again)).toContain("Played from the copy directed before.");
  });
});

describe("counting the Director's tokens", () => {
  test("uses the tokenizer of the Director's model, not the main one", async () => {
    const good = JSON.stringify({ lines: [{ i: 0, speaker: "Oriel", text: "[quietly] Lanterns up." }] });
    const h = host({
      answers: [good],
      tokens: true,
      connections: [
        { id: "main", name: "Main", provider: "anthropic", model: "big-model", is_default: true },
        { id: "quick", name: "Quick", provider: "openai", model: "small-model", is_default: false },
      ],
    });
    await h.ask({ type: "save", settings: { directorConnection: "quick" } });
    await h.ask({ type: "direct", chatId: "c", messageId: "m12", swipeId: 0, name: "Oriel", text: '"Lanterns up."' });
    expect(h.calls.counted.length).toBeGreaterThan(0);
    expect(h.calls.counted.every((m: any) => m === "small-model")).toBe(true);
  });
});

describe("a read that fails never writes", () => {
  const good = JSON.stringify({ lines: [{ i: 0, speaker: "Wren", text: "[softly] The gate is open." }] });
  const msg = { type: "direct", chatId: "c7", messageId: "m31", swipeId: 0, name: "Wren", text: '"The gate is open."' };
  const filesOf = (h: Host) => new Map(h.files);

  test("settings that cannot be read are left alone, and the panel is told", async () => {
    const first = host({ answers: [good] });
    await first.ask({ type: "save", settings: { cast: [{ id: "n1", name: "Narrator", kind: "narrator" }, { id: "p1", name: "Brannoch", kind: "character", voices: { c1: { voice: "v-low" } } }] } });
    const saved = filesOf(first);
    const settingsKey = [...saved.keys()].find((x) => x.endsWith("settings.json")) as string;
    const before = saved.get(settingsKey);
    const h = host({ answers: [good], files: saved, failRead: (p) => p === "settings.json" });
    const out = await h.ask({ type: "load" });
    const failed = out.find((m: any) => m.type === "failed");
    expect(failed && failed.readFailed).toBe(true);
    expect(failed.error).toBe("Auto Foley could not read your settings from your account. Nothing was changed. Reload the page to try again. Lumiverse said: EIO: the disk is busy.");
    await h.ask(msg);
    expect(h.files.get(settingsKey)).toBe(before);
  });

  test("settings that cannot be saved say the reason Lumiverse gave", async () => {
    const h = host({ failWrite: (p) => p === "settings.json" });
    const out = await h.ask({ type: "save", settings: { autoplay: true } });
    expect(out.find((m: any) => m.type === "saved").ok).toBe(false);
    expect(h.toasts.some((t: any) => /could not be saved.*Lumiverse said: ENOSPC: the disk is full\./.test(t.text || t.message || ""))).toBe(true);
  });

  test("saved scripts that cannot be read are not written over", async () => {
    const first = host({ answers: [good] });
    await first.ask(msg);
    await new Promise((r) => setTimeout(r, 20));
    const saved = filesOf(first);
    const key = [...saved.keys()].find((x) => x.endsWith("scripts.json")) as string;
    const before = saved.get(key);
    expect(JSON.parse(before).length).toBe(1);
    const h = host({ answers: [good], files: saved, failRead: (p) => p === "scripts.json" });
    await h.ask(Object.assign({}, msg, { messageId: "m32", text: '"Close it behind you."' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(h.files.get(key)).toBe(before);
  });

  test("a list of kept audio that cannot be read is not written over", async () => {
    const first = host();
    await first.ask({ type: "clip_put", sig: "aaa111bbb", mime: "audio/mpeg", base64: first.box.toBase64(new Uint8Array(40).fill(2)) });
    await first.ask({ type: "clip_put", sig: "ccc222ddd", mime: "audio/mpeg", base64: first.box.toBase64(new Uint8Array(40).fill(4)) });
    const saved = filesOf(first);
    const key = [...saved.keys()].find((x) => x.endsWith("clips/index.json")) as string;
    const before = saved.get(key);
    const h = host({ files: saved, failRead: (p) => p === "clips/index.json" });
    const out = (await h.ask({ type: "clip_put", sig: "eee333fff", mime: "audio/mpeg", base64: h.box.toBase64(new Uint8Array(40).fill(6)) })).find((m: any) => m.type === "clip_kept" || m.type === "failed");
    expect(out.ok === true).toBe(false);
    expect(String(out.error || "")).toContain("could not be read");
    expect(h.files.get(key)).toBe(before);
  });
});

describe("saved audio", () => {
  const good = JSON.stringify({ lines: [{ i: 0, speaker: "Oriel", text: "[quietly] Lanterns up." }] });
  const msg = { type: "direct", chatId: "c4", messageId: "m20", swipeId: 0, name: "Oriel", text: '"Lanterns up."' };

  test("says who was heard in one chat, and only that chat", async () => {
    const two = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Rain on the dock." }, { i: 1, speaker: "Brannoch", text: "Lanterns up." }] });
    const h = host({ answers: [two, good] });
    await h.ask(Object.assign({}, msg, { text: 'Rain on the dock. "Lanterns up."' }));
    await h.ask(Object.assign({}, msg, { chatId: "c9", messageId: "m90", name: "Wenna" }));
    const said = (await h.ask({ type: "chat_people", chatId: "c4" })).find((m: any) => m.type === "chat_people");
    expect(said.names).toContain("Oriel");
    expect(said.names).not.toContain("Wenna");
    expect(said.narration).toBe(true);
    const other = (await h.ask({ type: "chat_people", chatId: "c9" })).find((m: any) => m.type === "chat_people");
    expect(other.names).toContain("Wenna");
    expect(other.names).not.toContain("Brannoch");
    expect(other.narration).toBe(false);
    const none = (await h.ask({ type: "chat_people", chatId: "c-new" })).find((m: any) => m.type === "chat_people");
    expect(none.names).toEqual([]);
  });

  test("reads who speaks in a chat's latest messages, before any reply in it was read", async () => {
    const h = host({ answers: [good] });
    await h.ask(msg);
    const texts = [
      { name: "Wenna", text: '"Bring the rope," Oriel said.' },
      { name: "Wenna", text: '"The gate is shut!" Halvard Penrose said.' },
    ];
    const out = (await h.ask({ type: "chat_people", chatId: "c-fresh", texts })).find((m: any) => m.type === "chat_people");
    expect(out.names).toContain("Oriel");
    expect(out.found).toEqual(["Halvard Penrose"]);
    expect(out.found).not.toContain("Oriel");
    expect(out.narration).toBe(true);
    const plain = (await h.ask({ type: "chat_people", chatId: "c-fresh" })).find((m: any) => m.type === "chat_people");
    expect(plain.names).toEqual([]);
    expect(plain.found).toEqual([]);
  });

  test("lists a saved script with who, when, its chat and its first line", async () => {
    const h = host({ answers: [good] });
    await h.ask(msg);
    const out = await h.ask({ type: "kept_list" });
    const list = out.find((m: any) => m.type === "kept_list").list;
    expect(list.length).toBe(1);
    expect(list[0].messageId).toBe("m20");
    expect(list[0].chatId).toBe("c4");
    expect(list[0].author).toBe("Oriel");
    expect(list[0].first).toBe("Lanterns up.");
    expect(list[0].keptAt).toBeGreaterThan(0);
  });

  test("Clear kept audio empties Saved audio, now and after a restart", async () => {
    const h = host({ answers: [good] });
    await h.ask(msg);
    await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: h.box.toBase64(new Uint8Array(50).fill(3)) });
    expect((await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list.length).toBe(1);
    await h.ask({ type: "clips_clear" });
    expect((await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list.length).toBe(0);
    await new Promise((r) => setTimeout(r, 20));
    const again = host({ answers: [] });
    for (const [k, v] of h.files) again.files.set(k, v);
    expect((await again.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list.length).toBe(0);
  });

  test("Delete takes the script and its saved audio away", async () => {
    const h = host({ answers: [good, good] });
    await h.ask(msg);
    await h.ask({ type: "clip_put", sig: "abc123def", mime: "audio/mpeg", base64: h.box.toBase64(new Uint8Array(50).fill(3)) });
    const key = (await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list[0].key;
    const gone = (await h.ask({ type: "kept_drop", key, sigs: ["abc123def"] })).find((m: any) => m.type === "kept_dropped");
    expect(gone.ok).toBe(true);
    expect(gone.clips).toBe(1);
    expect((await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list.length).toBe(0);
    expect((await h.ask({ type: "clip_get", sig: "abc123def" })).find((m: any) => m.type === "clip").found).toBe(false);
    // Played again, it is directed again, since nothing is saved for it.
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(2);
  });

  // The panel can only name the lines as today's voices would make them, so a
  // line kept with another voice is known by the script it was played for.
  test("Delete takes every line played for the script, and leaves one another script plays", async () => {
    const h = host({ answers: [good, good] });
    const put = (sig: string, of?: string) => h.ask({ type: "clip_put", sig, of, mime: "audio/mpeg", base64: h.box.toBase64(new Uint8Array(50).fill(3)) });
    const kept = async () => (await h.ask({ type: "clips_have", sigs: ["oldvoice1", "shared001", "sample001", "late00001"] })).find((m: any) => m.type === "clips_have").have;
    const list = async () => (await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list;
    const first = (await h.ask(msg)).find((m: any) => m.type === "script").script.key;
    const second = (await h.ask(Object.assign({}, msg, { messageId: "m21" }))).find((m: any) => m.type === "script").script.key;
    expect(first).not.toBe(second);
    await put("oldvoice1", first);
    await put("shared001", first);
    await put("sample001");
    await h.ask({ type: "clip_get", sig: "shared001", of: second });
    await h.ask({ type: "kept_drop", key: first, sigs: ["shared001"] });
    expect(await kept()).toEqual(["shared001", "sample001"]);
    // A line that was on its way when the script was deleted is not kept.
    await put("late00001", first);
    expect(await kept()).toEqual(["shared001", "sample001"]);
    // With the last script gone, nothing stays, whatever it was made for.
    expect((await list()).length).toBe(1);
    await h.ask({ type: "kept_drop", key: second, sigs: [] });
    expect((await list()).length).toBe(0);
    const state = (await h.ask({ type: "clips_state" })).find((m: any) => m.type === "clips_state");
    expect(state.count).toBe(0);
    expect(state.bytes).toBe(0);
    // Played again, its lines are kept again.
    await h.ask(Object.assign({}, msg, { messageId: "m21" }));
    await put("late00001", second);
    expect(await kept()).toEqual(["late00001"]);
  });
});

describe("saved samples", () => {
  const label = (text: string, voice = "Ada") => ({ id: "ma", who: "Marrow", text, voice });
  const bytes = (h: any, n: number) => h.box.toBase64(new Uint8Array(n).fill(3));
  const list = async (h: any, who?: string) => (await h.ask({ type: "samples_list" }, who)).find((m: any) => m.type === "samples_list").list;
  test("are listed with their line and voice, apart from a message's lines, and one goes alone", async () => {
    const h = host({ answers: [] });
    await h.ask({ type: "clip_put", sig: "sample001", mime: "audio/mpeg", base64: bytes(h, 50), sample: label("The kiln is still warm.") }, "alice");
    await h.ask({ type: "clip_put", sig: "sample002", mime: "audio/mpeg", base64: bytes(h, 50), sample: label("Who left the gate unlatched?") }, "alice");
    await h.ask({ type: "clip_put", sig: "msgline01", mime: "audio/mpeg", base64: bytes(h, 50) }, "alice");
    const all = await list(h, "alice");
    expect(all.map((x: any) => x.sig).sort()).toEqual(["sample001", "sample002"]);
    expect(all.find((x: any) => x.sig === "sample001")).toMatchObject({ id: "ma", who: "Marrow", text: "The kiln is still warm.", voice: "Ada", bytes: 50 });
    expect(await list(h, "bob")).toEqual([]);
    await h.ask({ type: "clip_drop", sig: "sample001" }, "alice");
    expect((await list(h, "alice")).map((x: any) => x.sig)).toEqual(["sample002"]);
    const have = (await h.ask({ type: "clips_have", sigs: ["sample001", "sample002", "msgline01"] }, "alice")).find((m: any) => m.type === "clips_have").have;
    expect(have).toEqual(["sample002", "msgline01"]);
  });
  test("a sample with no label gets one when its card is opened or it is heard, and a new take keeps it", async () => {
    const h = host({ answers: [] });
    await h.ask({ type: "clip_put", sig: "older0001", mime: "audio/mpeg", base64: bytes(h, 50) });
    await h.ask({ type: "clip_put", sig: "older0002", mime: "audio/mpeg", base64: bytes(h, 50) });
    expect(await list(h)).toEqual([]);
    await h.ask({ type: "clip_has", sigs: ["older0001"], sample: label("The kiln is still warm.") });
    await h.ask({ type: "clip_get", sig: "older0002", sample: label("Who left the gate unlatched?") });
    expect((await list(h)).map((x: any) => x.sig).sort()).toEqual(["older0001", "older0002"]);
    await h.ask({ type: "clip_put", sig: "older0001", mime: "audio/mpeg", base64: bytes(h, 90) });
    expect((await list(h)).find((x: any) => x.sig === "older0001")).toMatchObject({ text: "The kiln is still warm.", bytes: 90 });
  });
  test("a label that is not one is left out", async () => {
    const h = host({ answers: [] });
    for (const [sig, sample] of [["wrong0001", "text"], ["wrong0002", { id: "ma", text: "  " }], ["wrong0003", null]] as any) await h.ask({ type: "clip_put", sig, mime: "audio/mpeg", base64: bytes(h, 50), sample });
    expect(await list(h)).toEqual([]);
  });
});

describe("the second Director", () => {
  const good = JSON.stringify({ lines: [{ i: 0, speaker: "Oriel", text: "[quietly] Lanterns up." }] });
  const msg = { type: "direct", chatId: "c", messageId: "m11", swipeId: 0, name: "Oriel", text: '"Lanterns up."' };
  const said = (out: any[]) => out.find((m) => m.type === "script").script;

  test("is asked on its own connection when the first refuses", async () => {
    const h = host({ answers: ["I can't help with that.", good] });
    await h.ask({ type: "save", settings: { retryDirector: 0, backupOn: true, backupConnection: "second" } });
    const sc = said(await h.ask(msg));
    expect(h.calls.generate.length).toBe(2);
    expect(h.calls.generate[0].connection_id).toBeUndefined();
    expect(h.calls.generate[1].connection_id).toBe("second");
    expect(sc.directed).toBe(true);
    expect(sc.log.join(" ")).toContain("The second Director directed the message.");
  });

  test("when it fails too, the message is read as written", async () => {
    const h = host({ answers: ["I can't help with that.", "I won't do that."] });
    await h.ask({ type: "save", settings: { retryDirector: 0, backupOn: true, backupConnection: "second" } });
    const sc = said(await h.ask(msg));
    expect(h.calls.generate.length).toBe(2);
    expect(sc.directed).toBe(false);
    expect(sc.log.join(" ")).toContain("The message is read as written.");
  });

  test("gets the Director's samplers, or its own while Its own samplers is on", async () => {
    const same = host({ answers: ["I can't help with that.", good] });
    await same.ask({ type: "save", settings: { retryDirector: 0, backupOn: true, backupConnection: "second", samplers: { temperature: 0.9, top_k: 40 } } });
    await same.ask(msg);
    expect(same.calls.generate[1].parameters).toMatchObject({ temperature: 0.9, top_k: 40 });
    const own = host({ answers: ["I can't help with that.", good] });
    await own.ask({ type: "save", settings: { retryDirector: 0, backupOn: true, backupConnection: "second", samplers: { temperature: 0.9, top_k: 40 }, backupOwnSamplers: true, backupSamplers: { temperature: 0.5 } } });
    await own.ask(msg);
    expect(own.calls.generate[0].parameters).toMatchObject({ temperature: 0.9, top_k: 40 });
    expect(own.calls.generate[1].parameters).toEqual({ temperature: 0.5 });
  });

  test("is not asked while it is off", async () => {
    const h = host({ answers: ["I can't help with that.", good] });
    await h.ask({ type: "save", settings: { retryDirector: 0, backupConnection: "second" } });
    await h.ask(msg);
    expect(h.calls.generate.length).toBe(1);
  });
});

describe("a message the Director could not direct", () => {
  const msg = { type: "direct", chatId: "c", messageId: "m30", swipeId: 0, name: "Oriel", text: '"Lanterns up."' };
  const good = JSON.stringify({ lines: [{ i: 0, speaker: "Oriel", text: "[quietly] Lanterns up." }] });
  const script = (out: any[]) => out.find((m: any) => m.type === "script").script;

  test("is kept, read as written and marked, so the next play asks nothing", async () => {
    const h = host({ answers: ["I can't help with that.", good] });
    await h.ask({ type: "save", settings: { retryDirector: 0 } });
    const first = script(await h.ask(msg));
    expect(first.directed).toBe(false);
    expect(first.fallback).toBe(true);
    const again = script(await h.ask(msg));
    expect(h.calls.generate.length).toBe(1);
    expect(again.fromKept).toBe(true);
    expect(again.fallback).toBe(true);
    const list = (await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list;
    expect(list[0].how).toBe("fallback");
  });

  test("Direct again asks the Director, and keeps its script", async () => {
    const h = host({ answers: ["I can't help with that.", good] });
    await h.ask({ type: "save", settings: { retryDirector: 0 } });
    await h.ask(msg);
    const fresh = script(await h.ask(Object.assign({}, msg, { fresh: true })));
    expect(h.calls.generate.length).toBe(2);
    expect(fresh.directed).toBe(true);
    expect(fresh.fallback).toBeFalsy();
    const list = (await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list;
    expect(list[0].how).toBe("directed");
  });

  test("with the Director off, it is marked as off", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { directorOn: false } });
    await h.ask(msg);
    const list = (await h.ask({ type: "kept_list" })).find((m: any) => m.type === "kept_list").list;
    expect(list[0].how).toBe("off");
  });
});

describe("Stop while the script is written", () => {
  test("cancels the Director's call, and keeps nothing", async () => {
    const h = host({ hold: true });
    // No time limit, since every wait here runs at once.
    await h.ask({ type: "save", settings: { timeoutSecs: 0 } });
    const msg = { type: "direct", chatId: "c", messageId: "m9", swipeId: 0, name: "Oriel", text: '"Lanterns up."' };
    const going = h.ask(msg);
    await new Promise((r) => setTimeout(r, 20));
    expect(h.calls.generate.length).toBe(1);
    expect(h.calls.generate[0].signal.aborted).toBe(false);
    await h.ask({ type: "direct_stop" });
    const out = await going;
    expect(h.calls.generate[0].signal.aborted).toBe(true);
    expect(h.calls.generate.length).toBe(1);
    const log = out.find((m: any) => m.type === "script").script.log.join(" ");
    expect(log).toContain("Stopped before the Director answered.");
    expect(h.files.has("u1/scripts.json")).toBe(false);
  });
});

describe("Stop, with more than one run or a busy provider", () => {
  const ask = (id: string, tab: string) => ({ type: "direct", chatId: "c", messageId: id, swipeId: 0, name: "Oriel", text: '"Lanterns up."', tab });

  test("Stop on one device leaves another device's run alone", async () => {
    const h = host({ hold: true });
    await h.ask({ type: "save", settings: { timeoutSecs: 0 } });
    const here = h.ask(ask("m1", "tabA"));
    const there = h.ask(ask("m2", "tabB"));
    await new Promise((r) => setTimeout(r, 20));
    await h.ask({ type: "direct_stop", tab: "tabA" });
    await here;
    expect(h.calls.generate.map((g: any) => g.signal.aborted)).toEqual([true, false]);
    // A page from before the last update names no tab, and stops them all.
    await h.ask({ type: "direct_stop" });
    await there;
    expect(h.calls.generate[1].signal.aborted).toBe(true);
  });

  test("Stop ends the wait for a busy provider at once", async () => {
    const h = host({ answers: [new Error("429 Too Many Requests")] });
    h.box.setTimeout = (fn: any, ms: number) => setTimeout(fn, ms);
    const going = h.ask(ask("m3", "tabA"));
    await new Promise((r) => setTimeout(r, 30));
    expect(h.calls.generate.length).toBe(1);
    await h.ask({ type: "direct_stop", tab: "tabA" });
    const out = await Promise.race([going, new Promise<any[]>((r) => setTimeout(() => r([]), 1500))]);
    expect(out.find((m: any) => m.type === "script")?.script.log.join(" ")).toContain("Stopped before the Director answered.");
    expect(h.calls.generate.length).toBe(1);
  });
});

describe("two requests at the same time", () => {
  const PIC = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const slow = (h: any, ms: number, names: string[]) => {
    const u = h.box.spindle.userStorage;
    for (const n of names) {
      const was = u[n].bind(u);
      u[n] = async (...a: any[]) => {
        await new Promise((r) => setTimeout(r, ms));
        return was(...a);
      };
    }
  };

  test("a save during a backup being put back keeps the pictures its projects use", async () => {
    const h = host({});
    const settings = (await h.ask({ type: "load" })).find((m) => m.type === "state").settings;
    slow(h, 1, ["read", "write", "exists"]);
    const files: any = { backgrounds: {}, marks: {}, stickers: {}, moods: {}, fonts: [], projects: [] };
    for (let i = 0; i < 6; i++) {
      files.backgrounds["back" + i] = PIC;
      files.projects.push({ entry: { id: "pj" + i, name: "P" + i, folder: "", at: 1 }, body: { look: { videoBacks: [{ id: "back" + i, name: "b", kind: "picture" }], videoBackPick: "back" + i }, keptKey: "" } });
    }
    const putBack = h.ask({ type: "restore_files", files });
    await new Promise((r) => setTimeout(r, 15));
    await Promise.all([putBack, h.ask({ type: "save", settings })]);
    expect([...h.files.keys()].filter((k) => /back\d/.test(k)).length).toBe(6);
  });

  test("a line kept while another is being read stays in the list", async () => {
    const h = host({});
    const base64 = Buffer.from(new Uint8Array(400).fill(7)).toString("base64");
    await h.ask({ type: "clip_put", sig: "lantern01", mime: "audio/mpeg", base64 });
    slow(h, 30, ["readBinary"]);
    const reading = h.ask({ type: "clip_get", sig: "lantern01" });
    await new Promise((r) => setTimeout(r, 5));
    await h.ask({ type: "clip_put", sig: "harbor002", mime: "audio/mpeg", base64 });
    await reading;
    const out = await h.ask({ type: "clip_has", sigs: ["lantern01", "harbor002"] });
    expect(out.find((m) => m.type === "clip_has").found).toEqual(["lantern01", "harbor002"]);
  });

  test("a save names the page it came from, so the others can take it", async () => {
    const h = host({});
    const out = await h.ask({ type: "save", settings: {}, tab: "tabA" });
    expect(out.find((m) => m.type === "saved").tab).toBe("tabA");
  });
});

describe("Start again and saved Director prompts", () => {
  test("a saved prompt means the part is not at its defaults", async () => {
    const h = host({});
    const settings = (await h.ask({ type: "load" })).find((m) => m.type === "state").settings;
    const already = async () => (await h.ask({ type: "reset_check", parts: ["prompt"] })).find((m) => m.type === "reset_check").already;
    expect(await already()).toEqual(["prompt"]);
    settings.directorPresets = [{ name: "Mine", connection: "", connectionName: "", body: { prompt: "Read it slowly.", promptRole: "system", promptPlace: "first" } }];
    settings.directorPreset = "";
    await h.ask({ type: "save", settings });
    expect(await already()).toEqual([]);
    await h.ask({ type: "reset", parts: ["prompt"] });
    expect(JSON.parse(h.files.get("u1/settings.json")).directorPresets).toEqual([]);
  });
});

describe("Stop while the Decision model is asked", () => {
  test("the Director is not asked after it", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [] })], decide: () => new Promise((r) => setTimeout(() => r({ answers: {} }), 120)) });
    await h.ask({ type: "save", settings: { decisionsOn: true, cast: [{ id: "a", name: "Mara Vell", kind: "character" }, { id: "b", name: "Tobin", kind: "npc" }] } });
    const going = h.ask({ type: "direct", chatId: "c1", messageId: "m2", swipeId: 0, name: "Mara Vell", text: 'Mara looked at Tobin. "Go." "No," he said.' });
    await new Promise((r) => setTimeout(r, 30));
    expect(h.calls.decisions.length).toBe(1);
    await h.ask({ type: "direct_stop" });
    const out = await going;
    expect(h.calls.generate.length).toBe(0);
    expect(out.find((m: any) => m.type === "script").script.log.join(" ")).toContain("Stopped before the Director was asked.");
  });
});

describe("sounds", () => {
  const mp3 = new Uint8Array(200).fill(7);

  test("a sound in the library is used, and ElevenLabs is not asked", async () => {
    const h = host();
    await h.ask({ type: "sound_upload", name: "glass-shatter.mp3", mime: "audio/mpeg", base64: h.box.toBase64(mp3), triggers: ["glass"] });
    const out = await h.ask({ type: "sound", description: "a wine glass breaking on tile" });
    expect(out.find((m) => m.type === "sound").base64).toBe(h.box.toBase64(mp3));
    expect(h.calls.cors.length).toBe(0);
  });

  test("with no key and no match, the answer says how to get one", async () => {
    const h = host();
    const out = await h.ask({ type: "sound", description: "a kettle whistling" });
    expect(out.find((m) => m.type === "sound").error).toContain("Save a Freesound key or an ElevenLabs key in the Sounds tab");
  });

  test("a made sound is kept, so the same description is free next time", async () => {
    const h = host({ cors: () => ({ status: 200, body: Buffer.from(mp3).toString("base64"), encoding: "base64" }) });
    await h.ask({ type: "key_save", key: "sk_test_123" });
    const before = h.calls.cors.length;
    const first = await h.ask({ type: "sound", description: "a kettle whistling" });
    expect(first.find((m) => m.type === "sound").base64).toBeTruthy();
    await h.ask({ type: "sound", description: "a kettle whistling" });
    expect(h.calls.cors.length - before).toBe(1);
    const sent = h.calls.cors.find((c) => c.url.includes("sound-generation"));
    expect(sent.init.headers["xi-api-key"]).toBe("sk_test_123");
    // ElevenLabs removes its default sound model on March 1, 2027.
    expect(JSON.parse(sent.init.body).model_id).toBe("eleven_text_to_sound_v3");
    expect(sent.url.startsWith("https://api.elevenlabs.io/")).toBe(true);
  });

  test("a refused key is said in plain words", async () => {
    const h = host({ cors: (url) => (url.includes("subscription") ? { status: 200, body: "{}" } : { status: 401, body: '{"detail":{"message":"Invalid API key"}}' }) });
    await h.ask({ type: "key_save", key: "sk_bad" });
    const out = await h.ask({ type: "sound", description: "a kettle whistling" });
    const err = out.find((m) => m.type === "sound").error;
    expect(err).toContain("refused the key");
    expect(err).toContain("Invalid API key");
  });

  test("an error ElevenLabs sends where a sound should be is explained", async () => {
    const h = host({ cors: () => { throw new Error("CORS proxy transparent proxy only serves audio data (received Content-Type: application/json)"); } });
    await h.ask({ type: "key_save", key: "sk_x" });
    const out = await h.ask({ type: "sound", description: "a kettle whistling" });
    expect(out.find((m) => m.type === "sound").error).toContain("answered with an error instead of a sound");
  });

  test("a key with a line break in it is refused before it is saved", async () => {
    const h = host();
    const out = await h.ask({ type: "key_save", key: "sk_a\nsk_b" });
    expect(out.find((m) => m.type === "key").text).toContain("does not look like");
    expect(h.keys.size).toBe(0);
  });

  test("the key never goes back to the panel", async () => {
    const h = host({ cors: () => ({ status: 200, body: '{"character_count":10,"character_limit":100}' }) });
    await h.ask({ type: "key_save", key: "sk_secret_value" });
    const all = await h.ask({ type: "load" });
    expect(JSON.stringify(h.sent)).not.toContain("sk_secret_value");
    expect(all.find((m) => m.type === "state").hasKey).toBe(true);
  });

  test("an upload that is not a sound is refused", async () => {
    const h = host();
    const out = await h.ask({ type: "sound_upload", name: "a.png", mime: "image/png", base64: "AAAA" });
    expect(out.find((m) => m.type === "uploaded").error).toContain("not a sound");
  });

  test("an upload over 3 MB is refused", async () => {
    const h = host();
    const big = new Uint8Array(3 * 1024 * 1024 + 10);
    const out = await h.ask({ type: "sound_upload", name: "big.mp3", mime: "audio/mpeg", base64: h.box.toBase64(big) });
    expect(out.find((m) => m.type === "uploaded").error).toContain("larger than 3 MB");
  });

  test("base64 survives the round trip", () => {
    const h = host();
    for (const n of [0, 1, 2, 3, 4, 255, 1000]) {
      const bytes = new Uint8Array(n).map((_, i) => (i * 37) % 256);
      expect(Array.from(h.box.fromBase64(h.box.toBase64(bytes)))).toEqual(Array.from(bytes));
      expect(h.box.toBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
    }
  });
});

describe("settings", () => {
  test("anything broken in a saved file takes its default, and the narrator is always there", () => {
    const h = host();
    const s = h.box.cleanSettings({ strength: "loud", voiceVolume: 9, cast: [{ name: "" }, null, { name: "Ana", stability: "x", speed: 5 }] });
    expect(s.strength).toBe("natural");
    expect(s.voiceVolume).toBe(1);
    expect(s.cast[0].kind).toBe("narrator");
    const ana = s.cast.find((c: any) => c.name === "Ana");
    expect(ana.stability).toBe(0.5);
    // Fish Audio and Chatterbox take up to 2. The panel keeps an ElevenLabs
    // voice to 1.2.
    expect(ana.speed).toBe(2);
  });

  test("one account never sees another's settings", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { strength: "dramatic" } }, "alice");
    const out = await h.ask({ type: "load" }, "bob");
    expect(out.find((m) => m.type === "state").settings.strength).toBe("natural");
  });

  // Lumiverse cuts a notification at 500 characters. A longer one ends at a
  // whole sentence and points to the Log, which has all of it, and it stays
  // up long enough to read.
  test("a long notification ends at a whole sentence, points to the Log, and stays up longer", async () => {
    const h = host();
    const one = "The voice for the narrator could not be made because the connection closed early. ";
    const long = one.repeat(8) + "Lumiverse said: the provider answered 502.";
    await h.ask({ type: "notify", kind: "error", text: long });
    const t = h.toasts[h.toasts.length - 1];
    expect(t.text.length).toBeLessThanOrEqual(500);
    expect(t.text.endsWith("closed early. The Log has the whole message.")).toBe(true);
    expect(t.duration).toBeGreaterThan(8000);
    expect(t.duration).toBeLessThanOrEqual(30000);
  });

  test("a failed save warns, since nothing else on screen would say so", async () => {
    const h = host();
    h.box.spindle.userStorage.write = async () => {
      throw new Error("disk full");
    };
    const out = await h.ask({ type: "save", settings: {} });
    expect(out.find((m) => m.type === "saved").ok).toBe(false);
    expect(h.toasts.some((t) => t.kind === "warning" && t.userId === "u1")).toBe(true);
  });

  test("the connection list failing is said in plain words", async () => {
    const h = host({ connections: new Error("PERMISSION_DENIED: generation") });
    const out = await h.ask({ type: "list_connections" });
    expect(out.find((m) => m.type === "connections").why).toContain("Generation permission is refused");
  });
});

describe("Extra thinking tag names counts names, not lines", () => {
  const h = host();
  // Each line names a tag twice, opened and closed, as a reader may paste
  // them from a preset. Every name counts, however long the list, so the
  // thirtieth name still does.
  const lines = ["<!-- TRACK_START -->"];
  for (let i = 1; i <= 30; i++) lines.push("<gauge" + i + ">,</gauge" + i + ">");
  const typed = lines;

  test("the thirtieth name in a long list still counts", () => {
    const kept = h.box.cleanSettings({ extraThinkTags: typed }).extraThinkTags;
    const said = h.box.splitSegments("The ferry left at noon. <gauge30>fuel 40</gauge30>", kept).map((s: any) => s.text).join(" | ");
    expect(said).toBe("The ferry left at noon.");
  });

  test("a long line with several names is not cut short", () => {
    const one = "<lantern_level>, <harbor_tide>, <crew_count>, <cargo_weight>";
    const kept = h.box.cleanSettings({ extraThinkTags: [one] }).extraThinkTags;
    const said = h.box.splitSegments("Rain on the deck. <cargo_weight>9 crates</cargo_weight>", kept).map((s: any) => s.text).join(" | ");
    expect(said).toBe("Rain on the deck.");
  });
});

describe("thinking formats, the same nine as Auto Retry and Auto Refine", () => {
  const h = host();
  const said = (t: string, extra?: string[], bound?: any[]) =>
    h.box.splitSegments(t, extra, bound).map((s: any) => s.text).join(" | ");
  const REPLY = '"The bridge is out," Brannoc said.';
  const want = "The bridge is out, | Brannoc said.";
  const FORMATS: [string, string, string][] = [
    ["angle brackets", "<think>He is bluffing.</think>", "<think>He is bluffing."],
    ["angle brackets, other name", "<reasoning>Plan it.</reasoning>", "<reasoning>Plan it."],
    ["square brackets", "[thinking]Wait for it.[/thinking]", "[thinking]Wait for it."],
    ["Mistral", "[THINK]Short one.[/THINK]", "[THINK]Short one."],
    ["pipes", "<|think|>Count the boats.<|/think|>", "<|think|>Count the boats."],
    ["pipes, other way round", "<|think>Count again.<think|>", "<|think>Count again."],
    ["Harmony", "<|channel|>analysis<|message|>Check the map.<|end|><|start|>assistant<|channel|>final<|message|>", "<|channel|>analysis<|message|>Check the map."],
    ["Gemma 4", "<|channel>thought Look left.<channel|>", "<|channel>thought Look left."],
    ["Cohere", "<|START_THINKING|>Weigh it.<|END_THINKING|>", "<|START_THINKING|>Weigh it."],
    ["Seed-OSS", "<seed:think>Slow down.</seed:think>", "<seed:think>Slow down."],
    ["begin and end of thought", "<|begin_of_thought|>Hm.<|end_of_thought|>", "<|begin_of_thought|>Hm."],
    ["Kimi", "◁think▷Quietly now.◁/think▷", "◁think▷Quietly now."],
  ];
  for (const [name, closed, open] of FORMATS) {
    test(name + ", closed", () => {
      expect(said(closed + REPLY)).toBe(want);
    });
    test(name + ", opened with no closer", () => {
      expect(said(REPLY + " " + open)).toBe(want);
    });
  }

  test("a closer with no opener: the opener was in the prompt", () => {
    expect(said("still deciding what to say</think>" + REPLY)).toBe(want);
  });

  test("an empty Gemma pair is taken out", () => {
    expect(said("<|channel>thought<channel|>" + REPLY)).toBe(want);
  });

  test("extra thinking tag names", () => {
    expect(said("<musing>Not yet.</musing>" + REPLY, ["musing"])).toBe(want);
    expect(said("<musing>Not yet.</musing>" + REPLY, [])).toContain("Not yet.");
  });

  test("an extra name that is not a plain word is ignored", () => {
    expect(said(REPLY, ["a|b", "(x)"])).toBe(want);
  });

  test("a Prefix and Suffix saved on a connection", () => {
    const bound = [{ needs: "~~plan", open: "~~plan", close: "plan~~" }];
    expect(said("~~plan quietly~~ ok plan~~" + REPLY, [], bound)).toBe(want);
  });

  test("they are read from the connections, and short ones are ignored", async () => {
    const h2 = host({ answers: [JSON.stringify({ lines: [] })], connections: [
      { id: "c1", reasoning_bindings: { settings: { prefix: "%%plan", suffix: "%%done" } } },
      { id: "c2", reasoning_bindings: { settings: { prefix: "*", suffix: "*" } } },
    ] });
    const out = await h2.ask({ type: "direct", chatId: "c", messageId: "m", swipeId: 0, name: "Brannoc", text: "%%plan wait %%done" + REPLY });
    const script = out.find((m) => m.type === "script").script;
    expect(script.lines.map((l: any) => l.text).join(" | ")).toBe(want);
  });
});

describe("scene music", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Mara Vell", text: 'The lamps went out. "Stay low." Nobody came back.' };
  const reply = JSON.stringify({
    lines: [
      { i: 0, speaker: "Narrator", text: "The lamps went out.", mood: "Tense" },
      { i: 1, speaker: "Mara Vell", text: "Stay low.", mood: "furious" },
      { i: 2, speaker: "Narrator", text: "Nobody came back.", mood: "sad" },
    ],
    new_speakers: [],
  });

  test("with Scene music on, the Director is given the moods, and a mood it names is kept", async () => {
    const h = host({ answers: [reply] });
    await h.ask({ type: "save", settings: { musicOn: true } });
    const out = await h.ask(msg);
    const sent = JSON.stringify(h.calls.generate[0]);
    expect(sent.indexOf('\\"music\\":true')).toBeGreaterThan(-1);
    expect(sent.indexOf("Mysterious")).toBeGreaterThan(-1);
    const lines = out.find((m: any) => m.type === "script").script.lines;
    // A mood not on the list is dropped, and the case does not matter.
    expect(lines.map((l: any) => l.mood || "")).toEqual(["tense", "", "sad"]);
  });

  test("the reader's own scene moods are sent by name with what each is for, and a mood the Director names is kept by its id", async () => {
    const own = [
      { id: "tense", name: "Dread", about: "Something bad is close.", search: "low drone music" },
      { id: "mq1", name: "Furious", about: "Rage, shouting.", search: "" },
      { id: "sad", name: "Sad", about: "", search: "" },
    ];
    const h = host({ answers: [reply] });
    await h.ask({ type: "save", settings: { musicOn: true, sceneMoodList: own } });
    const out = await h.ask(msg);
    const sent = JSON.stringify(h.calls.generate[0]);
    expect(sent.indexOf("Something bad is close.")).toBeGreaterThan(-1);
    expect(sent.indexOf("Furious")).toBeGreaterThan(-1);
    expect(sent.indexOf("Mysterious")).toBe(-1);
    const lines = out.find((m: any) => m.type === "script").script.lines;
    // "Tense" is the id of the mood now named Dread, "furious" is the name
    // of the reader's own mood, and "sad" is both.
    expect(lines.map((l: any) => l.mood || "")).toEqual(["tense", "mq1", "sad"]);
  });

  test("scene moods are cleaned, each with a name of its own", () => {
    const h = host();
    const many = Array.from({ length: 35 }, (_, i) => ({ id: "m" + i, name: i < 3 ? "Gloom" : "Mood " + i, about: "x".repeat(300) }));
    const s = h.box.cleanSettings({ sceneMoodList: many });
    expect(s.sceneMoodList.length).toBe(35);
    expect(s.sceneMoodList.slice(0, 3).map((m: any) => m.name)).toEqual(["Gloom", "Gloom 2", "Gloom 3"]);
    expect(s.sceneMoodList[0].about.length).toBe(300);
  });

  test("with Scene music off, no mood is asked for or kept", async () => {
    const h = host({ answers: [reply] });
    const out = await h.ask(msg);
    const sent = JSON.stringify(h.calls.generate[0]);
    expect(sent.indexOf('\\"music\\":false')).toBeGreaterThan(-1);
    expect(sent.indexOf("Mysterious")).toBe(-1);
    const lines = out.find((m: any) => m.type === "script").script.lines;
    expect(lines.every((l: any) => !l.mood)).toBe(true);
  });

  const library = (sounds: any[]) => [["u1/sounds/index.json", JSON.stringify({ sounds })]].concat(sounds.map((s) => ["u1/sounds/" + s.id, new Uint8Array([1, 2, 3, 4])])) as any;

  test("a track is picked from the library by mood, the least played first, skipping ones already played", async () => {
    const h = host({
      files: library([
        { id: "a1", name: "Harbor at night", source: "upload", mood: "calm", uses: 4, triggers: [] },
        { id: "a2", name: "Still water", source: "upload", mood: "calm", uses: 1, triggers: [] },
        { id: "a3", name: "Chase on the docks", source: "upload", mood: "action", uses: 0, triggers: [] },
      ]),
    });
    let out = await h.ask({ type: "music_for", mood: "calm" });
    expect(out[0].id).toBe("a2");
    out = await h.ask({ type: "music_for", mood: "calm", skip: ["a2"] });
    expect(out[0].id).toBe("a1");
    expect(!!out[0].base64).toBe(true);
  });

  test("a mood with a track in the library never goes to Freesound, even when every track was played", async () => {
    const corsCalls: string[] = [];
    const h = host({
      files: library([{ id: "a5", name: "Low strings", source: "upload", mood: "tense", uses: 3, triggers: [] }]),
      cors: (url: string) => { corsCalls.push(url); return { status: 200, body: JSON.stringify({ results: [] }) }; },
    });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    corsCalls.length = 0;
    const out = await h.ask({ type: "music_for", mood: "tense", skip: ["a5"] });
    expect(out[0].id).toBe("a5");
    expect(corsCalls.length).toBe(0);
  });

  test("with no track for the mood and Your library only, it says how to add one", async () => {
    const h = host({ files: library([{ id: "a3", name: "Chase on the docks", source: "upload", mood: "action", uses: 0, triggers: [] }]) });
    await h.ask({ type: "save", settings: { musicFrom: "library" } });
    const out = await h.ask({ type: "music_for", mood: "sad" });
    expect(out[0].error).toBe("No music in your library is marked sad. Mark a track with it in the Sounds tab.");
  });

  test("a music track is never played as a sound effect, and Music for can be set and cleared", async () => {
    const sounds = [{ id: "a4", name: "rain on a window", source: "upload", mood: "sad", uses: 0, triggers: ["rain"] }];
    const h = host({ files: library(sounds) });
    const list = await h.box.loadSounds("u1");
    expect(h.box.matchSound(list, "rain on a window")).toBe(null);
    let out = await h.ask({ type: "sound_edit", id: "a4", mood: "" });
    expect(out[0].sounds[0].mood).toBe(undefined);
    expect(h.box.matchSound(await h.box.loadSounds("u1"), "rain on a window").id).toBe("a4");
    out = await h.ask({ type: "sound_edit", id: "a4", mood: "romantic" });
    expect(out[0].sounds[0].mood).toBe("romantic");
    out = await h.ask({ type: "sound_edit", id: "a4", mood: "not a mood" });
    expect(out[0].sounds[0].mood).toBe(undefined);
  });
});

describe("fitting the wait to the model", () => {
  test("an address on your own computer or network counts as local, and a cloud one does not", () => {
    const h = host();
    const local = ["http://localhost:5001/v1", "http://127.0.0.1:8080", "http://192.168.1.40:11434/v1", "http://10.0.0.7:5000", "http://172.20.3.4:1234", "http://100.90.12.3:8080", "http://gpu-box:5001", "http://studio.local:1234/v1", "http://[::1]:8080", "https://user:pass@192.168.0.9/v1", "http://gpu-box.tail1a2b3.ts.net:11434", "http://[::ffff:192.168.1.5]:8080"];
    const cloud = ["https://api.openai.com/v1", "https://openrouter.ai/api/v1", "https://172.15.0.1/v1", "https://100.50.1.1", "https://ts.net.example.com/v1", "http://[::ffff:8.8.8.8]:80", "", "not a url"];
    expect(local.filter((u) => !h.box.isLocalUrl(u))).toEqual([]);
    expect(cloud.filter((u) => h.box.isLocalUrl(u))).toEqual([]);
  });

  test("the wait is stretched for thinking and for a local model, at most an hour", () => {
    const h = host();
    expect(h.box.fitWait(120, "https://api.openai.com/v1", "").secs).toBe(120);
    expect(h.box.fitWait(120, "https://api.openai.com/v1", "low").secs).toBe(120);
    expect(h.box.fitWait(120, "https://api.openai.com/v1", "high").secs).toBe(240);
    expect(h.box.fitWait(120, "https://api.openai.com/v1", "max").secs).toBe(360);
    const local = h.box.fitWait(120, "http://localhost:5001", "medium");
    expect(local.secs).toBe(900);
    expect(local.why).toEqual(["thinking is set to medium", "the model runs on your own computer or network"]);
    expect(h.box.fitWait(600, "http://localhost:5001", "max").secs).toBe(3600);
  });
});

describe("fitting the Director's wait", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Mara Vell", text: 'Mara set the cup down. "Fine."' };
  const good = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "Mara set the cup down." }, { i: 1, speaker: "Mara Vell", text: "Fine." }], new_speakers: [] });
  const home = [{ id: "c9", name: "Home", provider: "custom", api_url: "http://192.168.1.40:5001/v1", model: "local-model", is_default: true, reasoning_bindings: { settings: { apiReasoning: true, reasoningEffort: "high" } } }];

  test("a Director on a local connection with high thinking is given longer, and the Log says why", async () => {
    const h = host({ answers: [good], connections: home });
    await h.ask({ type: "save", settings: { thinkingMode: "inherit" } });
    const out = await h.ask(msg);
    const log = out.find((m: any) => m.type === "script").script.log.join(" ");
    expect(log).toContain("The Director is given up to 20 minutes, since thinking is set to high and the model runs on your own computer or network.");
  });

  test("with Fit the wait to the model off, the wait is used as it is", async () => {
    const h = host({ answers: [good], connections: home });
    await h.ask({ type: "save", settings: { thinkingMode: "inherit", waitFit: false } });
    const out = await h.ask(msg);
    expect(out.find((m: any) => m.type === "script").script.log.join(" ")).not.toContain("is given up to");
  });
});

describe("video backgrounds, fonts and names", () => {
  test("settings from before the list become one background with the id main", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoBack: "picture", videoBackColor: "#203040", videoDim: 55, videoBlur: 4 });
    expect(s.videoBacks).toEqual([{ id: "main", name: "Main", kind: "picture", color: "#203040", fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 55, blur: 4, shapes: [], use: "match", moods: [], places: [] }]);
    expect(s.videoBackPick).toBe("main");
    expect("videoBack" in s).toBe(false);
  });

  test("the defaults are one dark background, picked", () => {
    const h = host();
    const s = h.box.cleanSettings({});
    expect(s.videoBacks.length).toBe(1);
    expect(s.videoBacks[0].kind).toBe("dark");
    expect(s.videoBackPick).toBe(s.videoBacks[0].id);
    expect([s.videoNameFont, s.videoNameSize, s.videoPicRing]).toEqual(["", 100, true]);
  });

  test("a design keeps every shape, each held to its limits", () => {
    const h = host();
    const shapes = Array.from({ length: 50 }, (_, i) => ({ id: "s" + i, kind: i === 0 ? "nonsense" : "ellipse", x: 9, y: -9, w: 99999, h: 0, rot: 400, fill: "red", fill2: "#00ff00", clear: 200, text: "kept only on a text box" }));
    const s = h.box.cleanSettings({ videoBacks: [{ id: "d1", name: "Night", kind: "design", color: "#000000", shapes }], videoBackPick: "d1" });
    const out = s.videoBacks[0].shapes;
    expect(out.length).toBe(50);
    // A shape with the one second color it had before stops keeps it, as a
    // linear gradient.
    expect(out[0]).toEqual({ id: "s0", kind: "rect", x: 1.5, y: -0.5, w: 4000, h: 2, rot: 180, fill: "", grad: "linear", stops: ["#00ff00"], dir: "down", clear: 95, text: "", points: 5, depth: 50, sides: 6, tail: "down", thick: 18, line: "", lineW: 0, flipX: false, flipY: false, ink: "", blush: true, lock: false });
    expect(s.videoBackPick).toBe("d1");
  });

  test("a star, a polygon, a bubble and a ring keep their own settings, held to their limits", () => {
    const h = host();
    const shapes = [
      { id: "a", kind: "star", points: 40, depth: 1, lineW: 99, line: "#FF0000", flipX: true },
      { id: "b", kind: "poly", sides: 2 },
      { id: "c", kind: "bubble", tail: "sideways" },
      { id: "d", kind: "ring", thick: 80 },
    ];
    const out = h.box.cleanSettings({ videoBacks: [{ id: "d1", name: "Night", kind: "design", color: "#000000", shapes }], videoBackPick: "d1" }).videoBacks[0].shapes;
    expect([out[0].points, out[0].depth, out[0].lineW, out[0].line, out[0].flipX]).toEqual([12, 10, 40, "#ff0000", true]);
    expect([out[1].sides, out[2].tail, out[3].thick]).toEqual([3, "down", 50]);
  });

  test("a picked background that is gone falls back to the first one", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoBacks: [{ id: "a1", kind: "color" }, { id: "b2", kind: "dark" }], videoBackPick: "zz" });
    expect(s.videoBackPick).toBe("a1");
  });

  test("a font choice is a built-in one or a font of your own", () => {
    const h = host();
    expect(h.box.cleanSettings({ videoFont: "own:fabc123" }).videoFont).toBe("own:fabc123");
    expect(h.box.cleanSettings({ videoFont: "own:../x" }).videoFont).toBe("book");
    expect(h.box.cleanSettings({ videoNameFont: "clean" }).videoNameFont).toBe("clean");
    expect(h.box.cleanSettings({ videoNameFont: "nope" }).videoNameFont).toBe("");
  });

  test("each background keeps its own picture, and main reads the picture kept before", async () => {
    const files = new Map<string, any>([["u1/video-background.json", JSON.stringify({ picture: "data:image/png;base64,AAAA" })]]);
    const h = host({ files });
    const one = await h.ask({ type: "video_bg_get", id: "main" }, "u1");
    expect(one.find((m) => m.type === "video_bg").picture).toBe("data:image/png;base64,AAAA");
    await h.ask({ type: "video_bg_put", id: "b2", picture: "data:image/jpeg;base64,BBBB" }, "u1");
    const two = await h.ask({ type: "video_bg_get", id: "b2" }, "u1");
    expect(two.find((m) => m.type === "video_bg").picture).toBe("data:image/jpeg;base64,BBBB");
    const main = await h.ask({ type: "video_bg_get", id: "main" }, "u1");
    expect(main.find((m) => m.type === "video_bg").picture).toBe("data:image/png;base64,AAAA");
  });

  test("a font is kept when it is a font, and refused when it is not", async () => {
    const h = host();
    const ttf = new Uint8Array(64);
    ttf.set([0, 1, 0, 0]);
    const ok = (await h.ask({ type: "font_upload", name: "Quill_Hand.ttf", base64: h.box.toBase64(ttf) }, "u1")).find((m) => m.type === "font_saved");
    expect(ok.ok).toBe(true);
    expect(ok.font.name).toBe("Quill Hand");
    const png = new Uint8Array(64);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    const no = (await h.ask({ type: "font_upload", name: "a.ttf", base64: h.box.toBase64(png) }, "u1")).find((m) => m.type === "font_saved");
    expect(no.ok).toBe(false);
    expect(no.error).toContain("not a font");
    const big = new Uint8Array(3 * 1024 * 1024 + 10);
    big.set([0x77, 0x4f, 0x46, 0x32]);
    const tooBig = (await h.ask({ type: "font_upload", name: "big.woff2", base64: h.box.toBase64(big) }, "u1")).find((m) => m.type === "font_saved");
    expect(tooBig.error).toContain("larger than 3 MB");
    const got = (await h.ask({ type: "font_get", id: ok.font.id }, "u1")).find((m) => m.type === "font_data");
    expect(got.ok).toBe(true);
    expect(Array.from(h.box.fromBase64(got.base64))).toEqual(Array.from(ttf));
    const other = (await h.ask({ type: "font_get", id: ok.font.id }, "u2")).find((m) => m.type === "font_data");
    expect(other.ok).toBe(false);
  });

  test("Start again on the settings takes out the fonts and the pictures", async () => {
    const h = host();
    const ttf = new Uint8Array(64);
    ttf.set([0x4f, 0x54, 0x54, 0x4f]);
    await h.ask({ type: "font_upload", name: "a.otf", base64: h.box.toBase64(ttf) }, "u1");
    await h.ask({ type: "video_bg_put", id: "main", picture: "data:image/png;base64,AAAA" }, "u1");
    const before = (await h.ask({ type: "reset_check", parts: ["settings"] }, "u1")).find((m) => m.type === "reset_check");
    expect(before.already).toEqual([]);
    await h.ask({ type: "reset", parts: ["settings"] }, "u1");
    const fonts = (await h.ask({ type: "font_list" }, "u1")).find((m) => m.type === "fonts");
    expect(fonts.list).toEqual([]);
    const pic = (await h.ask({ type: "video_bg_get", id: "main" }, "u1")).find((m) => m.type === "video_bg");
    expect(pic.picture).toBe("");
  });
});

describe("scenes", () => {
  const msg = { type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Mara Vell", text: 'The lamps went out. "Stay low." By morning the ferry had reached Quell Harbor.' };
  const reply = JSON.stringify({
    lines: [
      { i: 0, speaker: "Narrator", text: "The lamps went out.", mood: "tense", scene: "dark warehouse" },
      { i: 1, speaker: "Mara Vell", text: "Stay low.", scene: "" },
      { i: 2, speaker: "Narrator", text: "By morning the ferry had reached Quell Harbor.", mood: "calm", scene: "  Quell   Harbor docks " },
    ],
    new_speakers: [],
  });
  const two = { videoBacks: [{ id: "main", kind: "dark" }, { id: "b2", kind: "color", color: "#203040", moods: ["calm"] }], videoBackPick: "main" };

  test("with two backgrounds, the Director is asked for scenes, and each place and mood is kept", async () => {
    const h = host({ answers: [reply] });
    await h.ask({ type: "save", settings: two });
    const out = await h.ask(msg);
    const sent = JSON.stringify(h.calls.generate[0]);
    expect(sent.indexOf('\\"scenes\\":true')).toBeGreaterThan(-1);
    expect(sent.indexOf("Mysterious")).toBeGreaterThan(-1);
    const lines = out.find((m: any) => m.type === "script").script.lines;
    expect(lines.map((l: any) => l.scene || "")).toEqual(["dark warehouse", "", "Quell Harbor docks"]);
    expect(lines.map((l: any) => l.mood || "")).toEqual(["tense", "", "calm"]);
  });

  test("with one background, no scene is asked for or kept", async () => {
    const h = host({ answers: [reply] });
    const out = await h.ask(msg);
    const sent = JSON.stringify(h.calls.generate[0]);
    expect(sent.indexOf('\\"scenes\\":false')).toBeGreaterThan(-1);
    const lines = out.find((m: any) => m.type === "script").script.lines;
    expect(lines.every((l: any) => !l.scene && !l.mood)).toBe(true);
  });

  test("the built-in prompt has a part on scenes, and the answer shape names scene", async () => {
    const h = host();
    const prompt = (await h.ask({ type: "load" })).find((m: any) => m.type === "state").builtInPrompt;
    expect(prompt).toContain("<scenes>");
    expect(prompt).toContain('"scene":""');
  });

  test("a background keeps its moods and place words, held to the lists", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoBacks: [{ id: "main" }, { id: "b2", use: "hand", moods: ["calm", "angry", "calm", "sad"], places: ["Tavern ", "", "tavern", "Old Mill"] }] });
    expect(s.videoBacks[1].use).toBe("hand");
    // Moods are kept by id, once each. One not in the reader's list of
    // scene moods matches no scene.
    expect(s.videoBacks[1].moods).toEqual(["calm", "angry", "sad"]);
    expect(s.videoBacks[1].places).toEqual(["tavern", "old mill"]);
  });

  test("a background keeps its times of day and weather, held to the list, and has none when none are picked", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoBacks: [{ id: "main" }, { id: "b2", cues: ["rain", "noon", "night", "rain"] }, { id: "b3", cues: [] }] });
    // Kept in the list's order, once each. A word that is not a cue is
    // dropped.
    expect(s.videoBacks[1].cues).toEqual(["night", "rain"]);
    expect("cues" in s.videoBacks[2]).toBe(false);
  });

  test("with Show rain and snow on, the Director is asked for the place of each scene, which names the time and weather", async () => {
    const off = host({ answers: [reply] });
    expect(off.box.cleanSettings({}).videoWeather).toBe(false);
    await off.ask(msg);
    expect(JSON.stringify(off.calls.generate[0]).indexOf('\\"scenes\\":false')).toBeGreaterThan(-1);
    const on = host({ answers: [reply] });
    await on.ask({ type: "save", settings: { videoWeather: true } });
    await on.ask(msg);
    expect(JSON.stringify(on.calls.generate[0]).indexOf('\\"scenes\\":true')).toBeGreaterThan(-1);
    const prompt = (await on.ask({ type: "load" })).find((m: any) => m.type === "state").builtInPrompt;
    expect(prompt).toContain("When the text says the time of day or the weather, put that in too");
  });

  test("scene changes made by hand are kept with the saved script", async () => {
    const h = host({ answers: [reply] });
    await h.ask({ type: "save", settings: two }, "u1");
    const out = await h.ask(msg, "u1");
    const key = out.find((m: any) => m.type === "script").script.key;
    const ed = (await h.ask({ type: "kept_edit", key, scenes: { cuts: { "1": "start", "x": "start", "2": "nope" }, backs: { "1": "b2" } } }, "u1")).find((m: any) => m.type === "kept_edited");
    expect(ed.ok).toBe(true);
    const got = (await h.ask({ type: "kept_script", key }, "u1")).find((m: any) => m.type === "kept_script");
    expect(got.scenes).toEqual({ cuts: { "1": "start" }, backs: { "1": "b2" } });
    await h.ask({ type: "kept_edit", key, scenes: null }, "u1");
    const none = (await h.ask({ type: "kept_script", key }, "u1")).find((m: any) => m.type === "kept_script");
    expect(none.scenes).toBe(null);
  });
});

describe("moods for pictures", () => {
  test("every mood and every word is kept, with ids kept", () => {
    const h = host();
    const many = Array.from({ length: 50 }, (_, i) => ({ id: "M" + i + "!", name: "  Mood " + i + "  ", words: Array.from({ length: 40 }, (_, j) => "Word" + j).concat(["word0"]) }));
    const s = h.box.cleanSettings({ moodList: many });
    expect(s.moodList.length).toBe(50);
    expect(s.moodList[0].id).toBe("m0");
    expect(s.moodList[0].name).toBe("Mood 0");
    expect(s.moodList[0].words.length).toBe(40);
    expect(s.moodList[0].words[0]).toBe("word0");
    expect(h.box.cleanSettings({}).moodList).toEqual([]);
  });

  test("a person's mood pictures are kept by mood id, any id the list has", () => {
    const h = host();
    const s = h.box.cleanSettings({ cast: [{ id: "p1", name: "Corin", moodPics: ["happy", "m7x2", "m7x2", "../bad"] }] });
    const p = s.cast.find((m: any) => m.id === "p1");
    expect(p.moodPics).toEqual(["happy", "m7x2", "bad"]);
  });

  test("a picture for a mood of your own is kept and taken out", async () => {
    const h = host();
    const pic = "data:image/jpeg;base64,AAAA";
    const put = (await h.ask({ type: "mood_pic_put", member: "p1", feeling: "m7x2", picture: pic }, "u1")).find((m: any) => m.type === "mood_pic");
    expect(put.ok).toBe(true);
    const got = (await h.ask({ type: "mood_pic_get", member: "p1", feeling: "m7x2" }, "u1")).find((m: any) => m.type === "mood_pic");
    expect(got.picture).toBe(pic);
    await h.ask({ type: "mood_pic_put", member: "p1", feeling: "m7x2", picture: "" }, "u1");
    const gone = (await h.ask({ type: "mood_pic_get", member: "p1", feeling: "m7x2" }, "u1")).find((m: any) => m.type === "mood_pic");
    expect(gone.picture).toBe("");
  });
});

describe("gradients", () => {
  test("a gradient keeps 1 to 5 colors after its first, and a known direction", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoWordFill: "radial", videoWordStops: ["#111111", "bad", "#222222", "#333333", "#444444", "#555555", "#666666"], videoWordDir: "sideways" });
    expect(s.videoWordFill).toBe("radial");
    expect(s.videoWordStops).toEqual(["#111111", "#222222", "#333333", "#444444", "#555555"]);
    expect(s.videoWordDir).toBe("down");
    const d = h.box.cleanSettings({});
    expect([d.videoWordFill, d.videoNameFill, d.videoCapFill]).toEqual(["solid", "solid", "solid"]);
    const b = h.box.cleanSettings({ videoBacks: [{ id: "main", kind: "color", fill: "linear", stops: [], dir: "diag" }] }).videoBacks[0];
    expect([b.fill, b.stops, b.dir]).toEqual(["linear", ["#2a1f3d"], "diag"]);
  });
});

describe("background pictures left behind", () => {
  const pic = "data:image/jpeg;base64,AAAA";
  const two = { videoBacks: [{ id: "main", kind: "dark" }, { id: "b2", kind: "picture" }], videoBackPick: "main" };
  test("a picture whose background left the list is taken out when the settings are saved", async () => {
    const h = host();
    await h.ask({ type: "save", settings: two }, "u1");
    await h.ask({ type: "video_bg_put", id: "b2", picture: pic }, "u1");
    expect((await h.ask({ type: "video_bg_get", id: "b2" }, "u1")).find((m: any) => m.type === "video_bg").picture).toBe(pic);
    await h.ask({ type: "save", settings: { videoBacks: [{ id: "main", kind: "dark" }], videoBackPick: "main" } }, "u1");
    expect((await h.ask({ type: "video_bg_get", id: "b2" }, "u1")).find((m: any) => m.type === "video_bg").picture).toBe("");
    expect(h.files.has("u1/video-backgrounds/b2.json")).toBe(false);
  });

  test("Start again takes out every picture kept, also of a background no longer in the list", async () => {
    const h = host();
    await h.ask({ type: "video_bg_put", id: "gone1", picture: pic }, "u1");
    await h.ask({ type: "video_bg_put", id: "main", picture: pic }, "u1");
    await h.ask({ type: "reset", parts: ["settings"] }, "u1");
    expect(h.files.has("u1/video-backgrounds/gone1.json")).toBe(false);
    expect((await h.ask({ type: "video_bg_get", id: "main" }, "u1")).find((m: any) => m.type === "video_bg").picture).toBe("");
  });

  test("a picture taken out takes its file with it", async () => {
    const h = host();
    await h.ask({ type: "video_bg_put", id: "b2", picture: pic }, "u1");
    await h.ask({ type: "video_bg_put", id: "b2", picture: "" }, "u1");
    expect(h.files.has("u1/video-backgrounds/b2.json")).toBe(false);
  });
});

describe("looks keep one background", () => {
  test("a look from before keeps its one background as one entry", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoLooks: [{ id: "a", name: "Old", look: { videoBack: "color", videoBackColor: "#603020" } }] });
    const b = s.videoLooks[0].look.videoBack1;
    expect([b.id, b.kind, b.color]).toEqual(["main", "color", "#603020"]);
    expect("videoBacks" in s.videoLooks[0].look).toBe(false);
  });
  test("a look saved with one background keeps it, cleaned", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoLooks: [{ id: "a", name: "Night", look: { videoBack1: { id: "b9", name: "Night", kind: "design", color: "#101830", shapes: [{ id: "s1", kind: "ellipse" }] } } }] });
    const b = s.videoLooks[0].look.videoBack1;
    expect([b.id, b.kind, b.shapes.length]).toEqual(["b9", "design", 1]);
  });
});

describe("watermarks and the line under the title", () => {
  test("every watermark is kept, each held to its limits", () => {
    const h = host();
    const many = Array.from({ length: 8 }, (_, i) => ({ id: "w" + i, text: "x".repeat(90), pic: "yes", place: "left", size: 9999, strength: -4, when: "later", from: -3, secs: 0, backs: ["main", "b!2"] }));
    const s = h.box.cleanSettings({ videoMarks: many, videoByline: "  by Wren Calloway  ", videoBylineInk: "gold" });
    expect(s.videoMarks.length).toBe(8);
    expect(s.videoMarks[0]).toEqual({ id: "w0", text: "x".repeat(60), pic: false, place: "br", size: 400, strength: 0, when: "all", from: 0, secs: 0.5, backs: ["main", "b2"], font: "", ink: "", fill: "solid", stops: ["#f2b880"], dir: "right", shadow: true, shadowInk: "", shadowDark: 60, shadowSoft: 10, shadowFar: 0 });
    expect([s.videoByline, s.videoBylineInk]).toEqual(["by Wren Calloway", ""]);
  });

  test("a watermark's picture is kept, and taken out when the watermark leaves the list or on Start again", async () => {
    const h = host();
    const pic = "data:image/png;base64,AAAA";
    await h.ask({ type: "save", settings: { videoMarks: [{ id: "w1", pic: true }, { id: "w2", pic: true }] } }, "u1");
    await h.ask({ type: "mark_pic_put", id: "w1", picture: pic }, "u1");
    await h.ask({ type: "mark_pic_put", id: "w2", picture: pic }, "u1");
    expect((await h.ask({ type: "mark_pic_get", id: "w1" }, "u1")).find((m: any) => m.type === "mark_pic").picture).toBe(pic);
    await h.ask({ type: "save", settings: { videoMarks: [{ id: "w2", pic: true }] } }, "u1");
    expect(h.files.has("u1/video-marks/w1.json")).toBe(false);
    expect(h.files.has("u1/video-marks/w2.json")).toBe(true);
    await h.ask({ type: "reset", parts: ["settings"] }, "u1");
    expect(h.files.has("u1/video-marks/w2.json")).toBe(false);
  });
});

describe("animations", () => {
  test("the places keep a known id with a length and delay held to their range, and a place not known is dropped", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoAnims: { lines: { id: "rise", secs: 40, delay: -2 }, bogus: { id: "fade" }, open: { id: "" } } });
    expect(s.videoAnims).toEqual({ lines: { id: "rise", secs: 10, delay: 0 } });
  });
  test("only built-in animations are kept, so one saved by an older build plays as the default", () => {
    const h = host();
    const s = h.box.cleanSettings({ videoAnims: { lines: { id: "u1abc", secs: 1 }, open: { id: "thru-heart", secs: 1 } }, videoAnimsOwn: [{ id: "u1abc" }], videoReveals: [{ id: "r1" }] });
    expect(s.videoAnims).toEqual({ open: { id: "thru-heart", secs: 1, delay: 0 } });
    expect("videoAnimsOwn" in s).toBe(false);
    expect("videoReveals" in s).toBe(false);
  });
});

describe("full backup", () => {
  test("pictures, fonts and projects go into a backup and come back on another account, and nothing is replaced", async () => {
    const pic = "data:image/png;base64,AAAA";
    const font = new Uint8Array(64);
    font.set([0x00, 0x01, 0x00, 0x00]);
    const a = host();
    await a.ask({ type: "save", settings: { videoBacks: [{ id: "main", kind: "picture" }], videoStickers: [{ id: "k1" }], videoMarks: [{ id: "w1", pic: true }] } }, "u1");
    await a.ask({ type: "video_bg_put", id: "main", picture: pic }, "u1");
    await a.ask({ type: "sticker_put", id: "k1", picture: pic }, "u1");
    await a.ask({ type: "mark_pic_put", id: "w1", picture: pic }, "u1");
    await a.ask({ type: "font_upload", name: "Lantern.ttf", base64: a.box.toBase64(font) }, "u1");
    await a.ask({ type: "project_put", name: "Quay", project: { look: {}, keptKey: "", trim: { from: 0, to: 0 }, hand: {} } }, "u1");
    await a.ask({ type: "save", settings: { videoBacks: [{ id: "main", kind: "picture" }], videoStickers: [{ id: "k1" }], videoMarks: [{ id: "w1", pic: true }], projectFolders: [{ id: "f1", name: "Harbor clips", open: true }] } }, "u1");
    const got = (await a.ask({ type: "backup_files" }, "u1")).find((m: any) => m.type === "backup_files");
    expect(got.ok).toBe(true);
    // The folders the projects sit in, so they come back inside them.
    expect(got.files.folders).toEqual([{ id: "f1", name: "Harbor clips", open: true }]);
    expect(Object.keys(got.files.backgrounds)).toEqual(["main"]);
    expect(Object.keys(got.files.stickers)).toEqual(["k1"]);
    expect(Object.keys(got.files.marks)).toEqual(["w1"]);
    expect(got.files.fonts.length).toBe(1);
    expect(got.files.projects.length).toBe(1);
    expect(JSON.stringify(got)).not.toContain("api.elevenlabs.io");
    const b = host();
    const first = (await b.ask({ type: "restore_files", files: got.files }, "u2")).find((m: any) => m.type === "restored_files");
    expect(first.ok).toBe(true);
    expect(first.done).toEqual({ backgrounds: 1, stickers: 1, marks: 1, fonts: 1, projects: 1 });
    expect((await b.ask({ type: "sticker_get", id: "k1" }, "u2")).find((m: any) => m.type === "sticker").picture).toBe(pic);
    const list = (await b.ask({ type: "project_list" }, "u2")).find((m: any) => m.type === "projects");
    expect(list.list.map((x: any) => x.name)).toEqual(["Quay"]);
    // A second time, everything is already there, so nothing is replaced.
    const again = (await b.ask({ type: "restore_files", files: got.files }, "u2")).find((m: any) => m.type === "restored_files");
    expect(again.done).toEqual({});
    expect(again.skip).toEqual({ backgrounds: 1, stickers: 1, marks: 1, fonts: 1, projects: 1 });
  });
});

describe("a backup and a restore after a failed read", () => {
  const pic = "data:image/png;base64,AAAA";
  const other = "data:image/png;base64,BBBB";
  const setUp = async (h: any) => {
    await h.ask({ type: "save", settings: { videoBacks: [{ id: "main", kind: "picture" }], videoStickers: [{ id: "k1" }], videoMarks: [{ id: "w1", pic: true }], cast: [{ id: "c1", name: "Wren", moodPics: ["calm"] }] } }, "u1");
    await h.ask({ type: "video_bg_put", id: "main", picture: pic }, "u1");
    await h.ask({ type: "sticker_put", id: "k1", picture: pic }, "u1");
    await h.ask({ type: "mark_pic_put", id: "w1", picture: pic }, "u1");
    await h.ask({ type: "project_put", name: "Quay", project: { look: {}, keptKey: "" } }, "u1");
  };
  for (const [what, path] of [
    ["a watermark picture", "video-marks/w1.json"],
    ["a sticker", "video-stickers/k1.json"],
    ["a project", "projects/pj1.json"],
    ["a background picture", "video-backgrounds/main.json"],
  ]) {
    test("a backup fails as a whole when " + what + " cannot be read, and says so", async () => {
      let broken = false;
      const h = host({ failRead: (p) => broken && p.startsWith(path.replace(/[^/]+$/, "")) && p !== "projects/index.json" && p !== "video-marks/index.json" && p !== "video-stickers/index.json" && p !== "video-backgrounds/index.json" });
      await setUp(h);
      broken = true;
      const got = (await h.ask({ type: "backup_files" }, "u1")).find((m: any) => m.type === "backup_files");
      expect(got.ok).toBe(false);
      expect(got.files).toBeUndefined();
      expect(got.error).toContain("The full backup was not made.");
      expect(got.error).toContain("could not be read from your account");
    });
  }
  // A picture that is there but cannot be read is not answered as no
  // picture, so the panel asks for it again instead of drawing nothing.
  test("a picture that cannot be read is answered with why, not as no picture", async () => {
    let broken = false;
    const h = host({ failRead: (p) => broken && /^video-(backgrounds|stickers|marks)\//.test(p) });
    await setUp(h);
    broken = true;
    for (const [type, back] of [["video_bg_get", "video_bg"], ["sticker_get", "sticker"], ["mark_pic_get", "mark_pic"]]) {
      const id = type === "video_bg_get" ? "main" : type === "sticker_get" ? "k1" : "w1";
      const got = (await h.ask({ type, id }, "u1")).find((m: any) => m.type === back);
      expect(got.picture).toBeUndefined();
      expect(String(got.error)).toContain("could not be read from your account");
    }
  });
  test("a mood picture that cannot be read makes the backup fail", async () => {
    let broken = false;
    const h = host({ failRead: (p) => broken && p.startsWith("cast-moods/") });
    await setUp(h);
    await h.ask({ type: "mood_pic_put", member: "c1", feeling: "calm", picture: pic }, "u1");
    broken = true;
    const got = (await h.ask({ type: "backup_files" }, "u1")).find((m: any) => m.type === "backup_files");
    expect(got.ok).toBe(false);
    expect(got.error).toContain("A mood picture could not be read");
  });
  test("a restore never writes over a picture it could not read, and says which were left out", async () => {
    let broken = false;
    const h = host({ failRead: (p) => broken && (p === "video-stickers/k1.json" || p === "video-backgrounds/main.json" || p === "video-marks/w1.json") });
    await setUp(h);
    broken = true;
    const r = (await h.ask({ type: "restore_files", files: { backgrounds: { main: other }, stickers: { k1: other }, marks: { w1: other } } }, "u1")).find((m: any) => m.type === "restored_files");
    expect(r.ok).toBe(true);
    expect(r.done).toEqual({});
    expect(r.unread).toEqual({ backgrounds: 1, stickers: 1, marks: 1 });
    broken = false;
    expect((await h.ask({ type: "sticker_get", id: "k1" }, "u1")).find((m: any) => m.type === "sticker").picture).toBe(pic);
    expect((await h.ask({ type: "video_bg_get", id: "main" }, "u1")).find((m: any) => m.type === "video_bg").picture).toBe(pic);
  });
});

describe("the list of projects from two tabs", () => {
  test("a rename and a save sent at once both stay", async () => {
    const h = host({ readMs: 5 });
    const made = (await h.ask({ type: "project_put", name: "Quay", project: { look: {}, keptKey: "" } }, "u1")).find((m: any) => m.type === "project_saved");
    await Promise.all([
      h.ask({ type: "project_edit", id: made.id, name: "Quay at night" }, "u1"),
      h.ask({ type: "project_put", id: made.id, name: "Quay", project: { look: { videoSize: 120 }, keptKey: "" } }, "u1"),
      h.ask({ type: "project_put", name: "Mill", project: { look: {}, keptKey: "" } }, "u1"),
    ]);
    const list = (await h.ask({ type: "project_list" }, "u1")).find((m: any) => m.type === "projects").list;
    expect(list.map((x: any) => x.name).sort()).toEqual(["Mill", "Quay at night"]);
  });
});

describe("stickers", () => {
  test("a sticker's picture stays while the settings, a saved look or a project uses it, and goes on Start again", async () => {
    const h = host();
    const pic = "data:image/png;base64,AAAA";
    const k = (id: string) => ({ id, x: 0.5, y: 0.5, w: 300, h: 200, blend: "screen", layer: "back" });
    for (const id of ["k1", "k2", "k3", "k4"]) expect((await h.ask({ type: "sticker_put", id, picture: pic }, "u1")).find((m: any) => m.type === "sticker").ok).toBe(true);
    expect((await h.ask({ type: "sticker_get", id: "k1" }, "u1")).find((m: any) => m.type === "sticker").picture).toBe(pic);
    await h.ask({ type: "project_put", name: "Harbor", project: { look: { videoStickers: [k("k3")] }, keptKey: "", trim: { from: 0, to: 0 }, hand: {} } }, "u1");
    await h.ask({ type: "save", settings: { videoStickers: [k("k1")], videoLooks: [{ id: "lk1", name: "Dusty", look: { videoStickers: [k("k2")] } }] } }, "u1");
    for (const id of ["k1", "k2", "k3"]) expect(h.files.has("u1/video-stickers/" + id + ".json")).toBe(true);
    expect(h.files.has("u1/video-stickers/k4.json")).toBe(false);
    const s = (await h.ask({ type: "load" }, "u1")).find((m: any) => m.type === "state").settings;
    expect(s.videoStickers[0]).toMatchObject({ id: "k1", blend: "screen", layer: "back", cover: false, clear: 0, when: "all" });
    expect(s.videoLooks[0].look.videoStickers[0].id).toBe("k2");
    await h.ask({ type: "reset", parts: ["settings"] }, "u1");
    for (const id of ["k1", "k2", "k3"]) expect(h.files.has("u1/video-stickers/" + id + ".json")).toBe(false);
  });
  test("a picture the Studio's Undo can bring back stays until a save without it", async () => {
    const h = host();
    const pic = "data:image/png;base64,AAAA";
    const k = (id: string) => ({ id, x: 0.5, y: 0.5, w: 300, h: 200, blend: "normal", layer: "top" });
    for (const id of ["k1", "k2"]) await h.ask({ type: "sticker_put", id, picture: pic }, "u1");
    await h.ask({ type: "video_bg_put", id: "b7", picture: pic }, "u1");
    await h.ask({ type: "mark_pic_put", id: "w3", picture: pic }, "u1");
    const settings = { videoStickers: [k("k1")], videoBacks: [{ id: "main", name: "Main", kind: "dark" }], videoMarks: [] };
    await h.ask({ type: "save", settings, hold: { stickers: ["k2", "../k1", 5], backs: ["b7"], marks: ["w3"] } }, "u1");
    expect(h.files.has("u1/video-stickers/k2.json")).toBe(true);
    expect(h.files.has("u1/video-backgrounds/b7.json")).toBe(true);
    expect(h.files.has("u1/video-marks/w3.json")).toBe(true);
    await h.ask({ type: "save", settings, hold: { stickers: [], backs: [], marks: [] } }, "u1");
    expect(h.files.has("u1/video-stickers/k1.json")).toBe(true);
    expect(h.files.has("u1/video-stickers/k2.json")).toBe(false);
    expect(h.files.has("u1/video-backgrounds/b7.json")).toBe(false);
    expect(h.files.has("u1/video-marks/w3.json")).toBe(false);
  });
  test("stickers are cleaned: a known overlay type, and sizes held to their range", async () => {
    const h = host();
    const many = Array.from({ length: 25 }, (_, i) => ({ id: "s" + i, blend: i ? "multiply" : "plasma", w: 99999, clear: 300, layer: "middle" }));
    await h.ask({ type: "save", settings: { videoStickers: many } }, "u1");
    const s = (await h.ask({ type: "load" }, "u1")).find((m: any) => m.type === "state").settings;
    expect(s.videoStickers.length).toBe(25);
    expect(s.videoStickers[0]).toMatchObject({ blend: "normal", w: 4000, clear: 95, layer: "top" });
    expect(s.videoStickers[1].blend).toBe("multiply");
  });
});

describe("projects", () => {
  const look = { videoFont: "round", videoSize: 40, videoBackPick: "b2", videoBacks: [{ id: "main", name: "Main", kind: "dark" }, { id: "b2", name: "Harbor", kind: "picture" }], videoNotes: [], cast: "left out" };
  test("a project keeps its recipe, and Rename, Move, Duplicate and Delete work", async () => {
    const h = host();
    const made = (await h.ask({ type: "project_put", name: "Lantern scene", project: { look, keptKey: "k9", trim: { from: 1.5, to: 0 }, hand: { cuts: { "2": "start" }, backs: {}, out: [3] } } })).find((m: any) => m.type === "project_saved");
    expect(made.ok).toBe(true);
    const id = made.id;
    const got = (await h.ask({ type: "project_get", id })).find((m: any) => m.type === "project");
    expect(got.project.keptKey).toBe("k9");
    expect(got.project.look.videoFont).toBe("round");
    expect(got.project.look.videoBackPick).toBe("b2");
    expect("cast" in got.project.look).toBe(false);
    expect(got.project.trim).toEqual({ from: 1.5, to: 0 });
    expect(got.project.hand.out).toEqual([3]);
    await h.ask({ type: "project_edit", id, name: "Lantern scene, long" });
    await h.ask({ type: "project_edit", id, folder: "fd1" });
    const dup = (await h.ask({ type: "project_dup", id })).find((m: any) => m.type === "project_duped");
    expect(dup.ok).toBe(true);
    let list = (await h.ask({ type: "project_list" })).find((m: any) => m.type === "projects").list;
    expect(list.map((e: any) => e.name)).toEqual(["Lantern scene, long", "Lantern scene, long copy"]);
    expect(list[0].folder).toBe("fd1");
    expect(list[0].backs).toEqual(["main", "b2"]);
    const copy = (await h.ask({ type: "project_get", id: dup.id })).find((m: any) => m.type === "project");
    expect(copy.project.look.videoFont).toBe("round");
    await h.ask({ type: "project_drop", id });
    list = (await h.ask({ type: "project_list" })).find((m: any) => m.type === "projects").list;
    expect(list.length).toBe(1);
    expect([...h.files.keys()].some((k) => k.endsWith("projects/" + id + ".json"))).toBe(false);
  });

  test("a picture a project uses stays when it leaves the settings, and Start again removes projects", async () => {
    const h = host();
    await h.ask({ type: "save", settings: { videoBacks: look.videoBacks, videoBackPick: "b2" } });
    await h.ask({ type: "video_bg_put", id: "b2", picture: "data:image/png;base64,AAAA" });
    await h.ask({ type: "project_put", name: "Harbor", project: { look, keptKey: "" } });
    await h.ask({ type: "save", settings: { videoBacks: [{ id: "main", name: "Main", kind: "dark" }], videoBackPick: "main" } });
    const pic = (await h.ask({ type: "video_bg_get", id: "b2" })).find((m: any) => m.type === "video_bg");
    expect(pic.picture).toBe("data:image/png;base64,AAAA");
    const check = (await h.ask({ type: "reset_check", parts: ["settings"] })).find((m: any) => m.type === "reset_check");
    expect(check.already).toEqual([]);
    await h.ask({ type: "reset", parts: ["settings"] });
    const list = (await h.ask({ type: "project_list" })).find((m: any) => m.type === "projects").list;
    expect(list).toEqual([]);
    expect([...h.files.keys()].some((k) => /projects\/pj/.test(k))).toBe(false);
  });

  test("an index that cannot be read is not written over, and a hundred and first project is kept", async () => {
    const first = host();
    await first.ask({ type: "project_put", name: "One", project: { look, keptKey: "" } });
    const saved = new Map(first.files);
    const key = [...saved.keys()].find((x) => x.endsWith("projects/index.json")) as string;
    const before = saved.get(key);
    const h = host({ files: saved, failRead: (p) => p === "projects/index.json" });
    const out = await h.ask({ type: "project_put", name: "Two", project: { look, keptKey: "" } });
    const failed = out.find((m: any) => m.type === "failed");
    expect(failed && failed.readFailed).toBe(true);
    expect(failed.error).toBe("Your projects could not be read from your account. Nothing was changed. Lumiverse said: EIO: the disk is busy.");
    expect(h.files.get(key)).toBe(before);
    const many = host();
    for (let k = 0; k < 100; k++) await many.ask({ type: "project_put", name: "P" + k, project: { look, keptKey: "" } });
    const over = (await many.ask({ type: "project_put", name: "One more", project: { look, keptKey: "" } })).find((m: any) => m.type === "project_saved");
    expect(over.ok).toBe(true);
    const all = (await many.ask({ type: "project_list" })).find((m: any) => m.type === "projects").list;
    expect(all.length).toBe(101);
  });
});

describe("videos made", () => {
  const look = { videoFont: "round", videoSize: 40, videoBackPick: "b2", videoBacks: [{ id: "main", name: "Main", kind: "dark" }, { id: "b2", name: "Pier", kind: "picture" }], cast: "left out", directorOn: true };
  const made = async (h: any, file: string, userId = "u1", extra: any = {}) =>
    (await h.ask({ type: "video_put", file, video: Object.assign({ look, keptKey: "k7", trim: { from: 2, to: 0 }, hand: { cuts: { "1": "start" }, backs: {}, out: [4] } }, extra) }, userId)).find((m: any) => m.type === "video_saved");
  const list = async (h: any, userId = "u1") => (await h.ask({ type: "video_list" }, userId)).find((m: any) => m.type === "videos").list;

  test("a record keeps the file name and the recipe, cleaned the same way as a project", async () => {
    const h = host();
    const r = await made(h, "  auto-foley Pell at the ferry 2026-12-03.mp4  ");
    expect(r.ok).toBe(true);
    const got = (await h.ask({ type: "video_get", id: r.id }, "u1")).find((m: any) => m.type === "video");
    expect(got.ok).toBe(true);
    expect(got.video.file).toBe("auto-foley Pell at the ferry 2026-12-03.mp4");
    expect(got.video.keptKey).toBe("k7");
    expect(got.video.look.videoFont).toBe("round");
    expect(got.video.look.videoBackPick).toBe("b2");
    // Only Studio settings are kept: no cast, no Director setting.
    expect("cast" in got.video.look).toBe(false);
    expect("directorOn" in got.video.look).toBe(false);
    expect(got.video.trim).toEqual({ from: 2, to: 0 });
    expect(got.video.hand.out).toEqual([4]);
    const l = await list(h);
    expect(l.length).toBe(1);
    expect(l[0]).toMatchObject({ id: r.id, file: "auto-foley Pell at the ferry 2026-12-03.mp4", keptKey: "k7", backs: ["main", "b2"] });
    const long = await made(h, "x".repeat(400));
    expect((await list(h)).find((e: any) => e.id === long.id).file.length).toBe(160);
  });

  test("every one is kept, newest first, with its file", async () => {
    const h = host();
    const ids: string[] = [];
    for (let n = 0; n < 32; n++) {
      ids.push((await made(h, "video " + n + ".webm")).id);
      // Each a millisecond apart, so the order is known.
      await new Promise((r) => setTimeout(r, 2));
    }
    const l = await list(h);
    expect(l.length).toBe(32);
    expect(l[0].file).toBe("video 31.webm");
    expect(l[31].file).toBe("video 0.webm");
    for (const id of ids) expect(h.files.has("u1/videos/" + id + ".json")).toBe(true);
  });

  test("each account has its own list", async () => {
    const h = host();
    const r = await made(h, "harbor.mp4", "u1");
    expect((await list(h, "u1")).length).toBe(1);
    expect(await list(h, "u2")).toEqual([]);
    const other = (await h.ask({ type: "video_get", id: r.id }, "u2")).find((m: any) => m.type === "video");
    expect(other.ok).toBe(false);
    expect(other.error).toBe("The record of this video is no longer saved.");
    expect([...h.files.keys()].some((k) => k.startsWith("u2/videos/"))).toBe(false);
  });

  test("a list that cannot be read is never written over, and nothing new is kept", async () => {
    const first = host();
    await made(first, "one.mp4");
    const saved = new Map(first.files);
    const before = saved.get("u1/videos/index.json");
    const h = host({ files: saved, failRead: (p) => p === "videos/index.json" });
    const out = await h.ask({ type: "video_put", file: "two.mp4", video: { look, keptKey: "" } }, "u1");
    const failed = out.find((m: any) => m.type === "failed");
    expect(failed && failed.readFailed).toBe(true);
    expect(failed.error).toBe("The list of videos you made could not be read from your account. Nothing was changed. Lumiverse said: EIO: the disk is busy.");
    expect(out.some((m: any) => m.type === "video_saved")).toBe(false);
    expect(h.files.get("u1/videos/index.json")).toBe(before);
    expect([...h.files.keys()].filter((k) => k.startsWith("u1/videos/")).length).toBe(2);
    // Delete reads the list first too, so it writes nothing either.
    const drop = await h.ask({ type: "video_drop", id: "vdx" }, "u1");
    expect(drop.find((m: any) => m.type === "failed").readFailed).toBe(true);
    expect(h.files.get("u1/videos/index.json")).toBe(before);
    // The list read fails as a list, not as an empty one.
    const l = await h.ask({ type: "video_list" }, "u1");
    expect(l.some((m: any) => m.type === "videos")).toBe(false);
    expect(l.find((m: any) => m.type === "failed").readFailed).toBe(true);
  });

  test("a picture a video's look uses stays, a picture is kept while the list cannot be read, and Start again and Delete take records out", async () => {
    const h = host();
    let broken = false;
    const g = host({ failRead: (p) => broken && p === "videos/index.json" });
    for (const x of [h, g]) {
      await x.ask({ type: "save", settings: { videoBacks: look.videoBacks, videoBackPick: "b2" } }, "u1");
      await x.ask({ type: "video_bg_put", id: "b2", picture: "data:image/png;base64,AAAA" }, "u1");
    }
    await made(h, "pier.mp4");
    // On g, a video whose look does not use the picture.
    await made(g, "plain.mp4", "u1", { look: { videoBacks: [look.videoBacks[0]] } });
    await h.ask({ type: "save", settings: { videoBacks: [look.videoBacks[0]], videoBackPick: "main" } }, "u1");
    expect((await h.ask({ type: "video_bg_get", id: "b2" }, "u1")).find((m: any) => m.type === "video_bg").picture).toBe("data:image/png;base64,AAAA");
    // With the list of videos unreadable, no picture is taken out.
    broken = true;
    await g.ask({ type: "save", settings: { videoBacks: [look.videoBacks[0]], videoBackPick: "main" } }, "u1");
    broken = false;
    expect((await g.ask({ type: "video_bg_get", id: "b2" }, "u1")).find((m: any) => m.type === "video_bg").picture).toBe("data:image/png;base64,AAAA");
    const check = (await h.ask({ type: "reset_check", parts: ["settings"] }, "u1")).find((m: any) => m.type === "reset_check");
    expect(check.already).toEqual([]);
    const two = await made(h, "mill.webm");
    const drop = (await h.ask({ type: "video_drop", id: two.id }, "u1")).find((m: any) => m.type === "video_dropped");
    expect(drop.ok).toBe(true);
    expect(drop.list.map((e: any) => e.file)).toEqual(["pier.mp4"]);
    expect(h.files.has("u1/videos/" + two.id + ".json")).toBe(false);
    await h.ask({ type: "reset", parts: ["settings"] }, "u1");
    expect(await list(h)).toEqual([]);
    expect([...h.files.keys()].some((k) => /^u1\/videos\/vd/.test(k))).toBe(false);
  });
});

describe("the Decision model and the reader's own characters", () => {
  // A reply by Mara, with a quoted line nothing in the text names a speaker
  // for. Wren is the reader's persona, and Tobin is in the scene.
  const reply = { type: "direct", chatId: "c1", messageId: "m2", swipeId: 0, name: "Mara Vell", text: 'The rain eased off. "Better now," came the answer.' };
  const mine = { type: "direct", chatId: "c1", messageId: "m3", swipeId: 0, name: "Wren", text: 'The rain eased off. "Better now," came the answer.' };
  const cast = [{ id: "a", name: "Mara Vell", kind: "character" }, { id: "b", name: "Tobin", kind: "npc" }, { id: "w", name: "Wren", kind: "persona" }];
  const deciding = (sure: number) => (input: any) => {
    const answers: any = {};
    for (const k of Object.keys(input.questions)) {
      const crit = input.questions[k].criteria || {};
      if (k.startsWith("who_")) answers[k] = { type: "choice", choice: Object.keys(crit).find((c) => crit[c].startsWith("Wren"))!, confidence: sure, probabilities: {} };
      else answers[k] = { type: "noul", noul: 0 };
    }
    return { model: "maker/fast-judge", answers };
  };
  const lines = [JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "The rain eased off." }, { i: 1, speaker: "Mara Vell", text: "Better now," }, { i: 2, speaker: "Narrator", text: "came the answer." }] })];
  const run = async (sure: number, message: any, settings: any = {}) => {
    const h = host({ answers: lines, decide: deciding(sure) });
    await h.ask({ type: "save", settings: Object.assign({ decisionsOn: true, cast }, settings) });
    const out = await h.ask(message);
    return { sent: JSON.parse(h.calls.generate[0].messages[1].content).lines, script: out.find((m) => m.type === "script").script };
  };
  test("a copy that is not renamed yet is not sent to the Director", async () => {
    const copy = { id: "a2", name: "Mara Vell 2", copyName: "Mara Vell 2", kind: "character" };
    const names = async (more: any) => {
      const h = host({ answers: lines, decide: deciding(0.9) });
      await h.ask({ type: "save", settings: { decisionsOn: true, cast: cast.concat([Object.assign({}, copy, more)]) } });
      await h.ask(reply);
      return JSON.parse(h.calls.generate[0].messages[1].content).cast.map((c: any) => c.name);
    };
    expect(await names({})).not.toContain("Mara Vell 2");
    expect(await names({ name: "Isaura", copyName: "" })).toContain("Isaura");
  });
  test("in a reply, a line goes to the reader's own character only at 80% or more", async () => {
    const half = await run(0.55, reply);
    expect(half.sent.find((l: any) => l.i === 1).speaker).not.toBe("Wren");
    expect(half.script.decided).toContain('"Better now," is Wren, 55% sure. The Director picks the speaker, since one of your own characters needs 80% in a reply.');
    expect(half.script.decided[0]).toBe("fast-judge answered. An answer is used at 50% sure or more, and at 80% for one of your own characters in a reply.");
    const sure = await run(0.85, reply);
    expect(sure.sent.find((l: any) => l.i === 1).speaker).toBe("Wren");
  });
  // Each quote gets the pick listed for it, in order.
  const picking = (names: string[], sure = 0.9) => (input: any) => {
    const answers: any = {};
    const asked = Object.keys(input.questions).filter((k) => k.startsWith("who_")).sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));
    asked.forEach((k, n) => {
      const crit = input.questions[k].criteria;
      answers[k] = { type: "choice", choice: Object.keys(crit).find((c) => crit[c].startsWith(names[n]))!, confidence: sure, probabilities: {} };
    });
    return { model: "maker/fast-judge", answers };
  };
  const spoken = async (text: string, names: string[], settings: any = {}) => {
    const h = host({ answers: [""], decide: picking(names) });
    await h.ask({ type: "save", settings: Object.assign({ decisionsOn: true, soundsOn: false, cast }, settings) });
    const out = await h.ask(Object.assign({}, reply, { text }));
    const script = out.find((m) => m.type === "script").script;
    const sent = h.calls.generate.length ? JSON.parse(h.calls.generate[0].messages[1].content).lines.filter((l: any) => l.kind === "speech") : [];
    return { sent, script };
  };
  const row = '"Lantern Row," he muttered, already turning the wheel as they passed the buoy. "Yeah, I know Lantern. Out past the cannery."';
  test("a person who goes on talking after their speech tag is not taken for the reader's own character", async () => {
    const got = await spoken(row, ["Mara", "Wren"]);
    expect(got.sent[0].speaker).toBe("Mara Vell");
    expect(got.sent[1].speaker).toBeUndefined();
    expect(got.sent[1].likely_speaker).toBe("Mara Vell");
    expect(got.script.decided).toContain('"Yeah, I know Lantern. Out past…" is Wren, 90% sure, but the text around it points at Mara Vell. Not used.');
    // With the Director off, the clue is used as it is.
    const off = await spoken(row, ["Mara", "Wren"], { directorOn: false });
    expect(off.script.lines.filter((l: any) => /Lantern/.test(l.text)).map((l: any) => l.speaker)).toEqual(["Mara Vell", "Mara Vell"]);
    // A name in the tag is not needed for the third quote either.
    const three = await spoken('"One," she said. "Two," she added. "Three."', ["Mara", "Wren", "Wren"]);
    expect(three.sent.map((l: any) => l.speaker || l.likely_speaker)).toEqual(["Mara Vell", "Mara Vell", "Mara Vell"]);
  });
  test("the models are asked about a line the next paragraph only reacts to", async () => {
    const got = await spoken('"Quit that!" Maud stepped in front of Mara. "I told you to mind my crate."\n\nMara breathed in slow through her nose.', ["Wren", "Wren"]);
    expect(got.sent[1].speaker).toBe("Wren");
    expect(got.script.log.join(" ")).not.toContain("The text names the speaker");
  });
  test("a pick for someone who can be answering is still used", async () => {
    for (const text of [
      // A new paragraph.
      '"Lantern Row," he muttered.\n\n"I know Lantern."',
      // Someone else named, moving or speaking in between.
      '"Lantern Row," he muttered. Wren looked up. "I know Lantern."',
      '"Lantern Row," he muttered. She looked up. "I know Lantern."',
      '"Lantern Row," he muttered, and she looked up. "I know Lantern."',
      '"Lantern Row," he muttered. The clerk looked up. "I know Lantern."',
      '"Lantern Row," he muttered. "I know Lantern," she said.',
      // An action of its own, not a speech tag.
      '"Lantern Row." She went to the map. "I know Lantern."',
      '"Lantern Row." "I know Lantern."',
    ]) {
      const got = await spoken(text, ["Mara", "Wren"]);
      expect([text, got.sent[1].speaker]).toEqual([text, "Wren"]);
    }
  });
  test("an action after the line that names someone else wins over a sure pick", async () => {
    // The quote repeats the persona's words, which can mislead the model, but
    // the action right after it says who spoke.
    const echo = Object.assign({}, reply, { text: '"Better now?" Mara pulled the shutter closed.' });
    const got = await run(0.9, echo);
    const line = got.sent.find((l: any) => l.i === 0);
    expect(line.speaker).toBeUndefined();
    expect(line.likely_speaker).toBe("Mara Vell");
    expect(got.script.decided).toContain('"Better now?" is Wren, 90% sure, but the text around it points at Mara Vell. Not used.');
  });
  test("in the reader's own message, the usual line applies", async () => {
    const own = await run(0.55, mine);
    expect(own.sent.find((l: any) => l.i === 1).speaker).toBe("Wren");
    expect(own.script.decided[0]).toBe("fast-judge answered. An answer is used at 50% sure or more.");
  });
  test("the line for the reader's own characters can be changed", async () => {
    const low = await run(0.55, reply, { decisionSureOwn: 50 });
    expect(low.sent.find((l: any) => l.i === 1).speaker).toBe("Wren");
  });
});

describe("Shortest time between music changes", () => {
  test("is 0 seconds by default, a whole number, and held from 0 to 600", () => {
    const h = host();
    expect(h.box.cleanSettings({}).musicGap).toBe(0);
    expect(h.box.cleanSettings({ musicGap: 45 }).musicGap).toBe(45);
    expect(h.box.cleanSettings({ musicGap: 12.6 }).musicGap).toBe(13);
    expect(h.box.cleanSettings({ musicGap: -5 }).musicGap).toBe(0);
    expect(h.box.cleanSettings({ musicGap: 9000 }).musicGap).toBe(600);
    expect(h.box.cleanSettings({ musicGap: "soon" }).musicGap).toBe(0);
  });
});

describe("pronunciations", () => {
  test("the list for everyone is empty by default and kept whole", () => {
    const h = host();
    expect(h.box.cleanSettings({}).sayAs).toBe("");
    expect(h.box.cleanSettings({ sayAs: "Ysmere = Iz-meer" }).sayAs).toBe("Ysmere = Iz-meer");
    expect(h.box.cleanSettings({ sayAs: "x".repeat(9000) }).sayAs.length).toBe(9000);
  });
  test("a person's own list is empty by default and kept whole", () => {
    const h = host();
    const m = h.box.cleanMember({ id: "c1", name: "Ysmere", sayAs: "Qor = Kor\n" + "y".repeat(5000) });
    expect(m.sayAs.startsWith("Qor = Kor\n")).toBe(true);
    expect(m.sayAs.length).toBe(5010);
    expect(h.box.cleanMember({ id: "c2", name: "Pell" }).sayAs).toBe("");
  });
});

describe("a person's sample line", () => {
  test("is empty by default, kept as typed, and kept to 300 characters", () => {
    const h = host();
    expect(h.box.cleanMember({ id: "c2", name: "Pell" }).sample).toBe("");
    expect(h.box.cleanMember({ id: "c3", name: "Pell", sample: "Odd socks again. [flat] Fine." }).sample).toBe("Odd socks again. [flat] Fine.");
    expect(h.box.cleanMember({ id: "c4", name: "Pell", sample: "z".repeat(900) }).sample.length).toBe(300);
    // No note is kept for the sample. The Gemini style is what goes beside it.
    expect("sampleNote" in h.box.cleanMember({ id: "c6", name: "Pell", sampleNote: "one breath per sentence" })).toBe(false);
  });
});

describe("a picked voice's gender", () => {
  test("is kept beside the voice, and only as one of the three words", () => {
    const h = host();
    const m = h.box.cleanMember({
      id: "c1", name: "Ysmere",
      voices: {
        one: { voice: "v1", voiceName: "Grit", voiceGender: "male", model: "m" },
        two: { voice: "v2", voiceName: "Lark", voiceGender: "loud" },
        three: { voice: "v3", voiceName: "Tin" },
        four: { voice: "", voiceGender: "female" },
      },
    });
    expect(m.voices).toEqual({
      one: { voice: "v1", voiceName: "Grit", voiceGender: "male", model: "m" },
      two: { voice: "v2", voiceName: "Lark", model: "" },
      three: { voice: "v3", voiceName: "Tin", model: "" },
      four: { voice: "", voiceName: "", model: "" },
    });
  });
});

describe("a voice for each mood", () => {
  test("is kept by connection and mood, and a mood with no voice is left out", () => {
    const h = host();
    const m = h.box.cleanMember({
      id: "c1", name: "Ysmere",
      moodVoices: { conn1: { angry: { voice: "v2", voiceName: "Grit" }, calm: { voice: "" }, "Sad Mood!": { voice: "v3" } }, conn2: { happy: {} }, conn3: "no" },
    });
    expect(m.moodVoices).toEqual({ conn1: { angry: { voice: "v2", voiceName: "Grit" }, sadmood: { voice: "v3", voiceName: "" } } });
    expect(h.box.cleanMember({ id: "c2", name: "Pell" }).moodVoices).toEqual({});
    expect(h.box.cleanMember({ id: "c3", name: "Pell", moodVoices: ["x"] }).moodVoices).toEqual({});
  });
});

describe("Follow the spoken word", () => {
  test("is off by default, and only true or false is kept", () => {
    const h = host();
    expect(h.box.cleanSettings({}).followWord).toBe(false);
    expect(h.box.cleanSettings({ followWord: true }).followWord).toBe(true);
    expect(h.box.cleanSettings({ followWord: "yes" }).followWord).toBe(false);
    expect(h.box.cleanSettings({}).expressionsFollow).toBe(false);
    expect(h.box.cleanSettings({ expressionsFollow: true }).expressionsFollow).toBe(true);
    expect(h.box.cleanSettings({ expressionsFollow: "yes" }).expressionsFollow).toBe(false);
    // A typed model for a connection, and the engine a typed model runs.
    expect(h.box.cleanSettings({}).connModels).toEqual({});
    expect(h.box.cleanSettings({ connModels: { t1: "  s3-pro ", t2: "", t3: 7, ["x".repeat(90)]: "m" } }).connModels).toEqual({ t1: "s3-pro", ["x".repeat(80)]: "m" });
    expect(h.box.cleanSettings({ connModels: { t1: "m".repeat(200) } }).connModels.t1.length).toBe(120);
    expect(h.box.cleanSettings({ modelRuns: { "fish_audio s9-pro": "fish", "elevenlabs eleven_v9": "nothing" } }).modelRuns).toEqual({ "fish_audio s9-pro": "fish" });
    // The ElevenLabs format picked for each connection keeps only a format in the list.
    expect(h.box.cleanSettings({}).elevenFormats).toEqual({});
    expect(h.box.cleanSettings({ elevenFormats: { t1: "mp3_44100_192", t2: "pcm_44100", t3: 5, t4: "wav_48000" } }).elevenFormats).toEqual({ t1: "mp3_44100_192", t4: "wav_48000" });
    expect(h.box.cleanSettings({ elevenFormats: ["mp3_44100_192"] }).elevenFormats).toEqual({});
  });
});

describe("background sound", () => {
  const clip = new Uint8Array(400).fill(5);
  const results = [{ id: 41, name: "Rain on a tin roof, long loop", username: "drizzle", license: "Creative Commons 0", url: "https://freesound.org/people/drizzle/sounds/41/", previews: { "preview-hq-mp3": "https://cdn.freesound.org/previews/0/41_hq.mp3" } }];
  const fsCors = (url: string) => {
    if (url.startsWith("https://freesound.org/apiv2/search/")) return { status: 200, body: JSON.stringify({ results }) };
    if (url.startsWith("https://cdn.freesound.org/")) return { status: 200, body: Buffer.from(clip).toString("base64"), encoding: "base64" };
    return { status: 404, body: "" };
  };
  const library = (sounds: any[]) => [["u1/sounds/index.json", JSON.stringify({ sounds })]].concat(sounds.map((s) => ["u1/sounds/" + s.id, new Uint8Array([1, 2, 3, 4])])) as any;

  test("is off by default, at 30%, lowered under voices, from the library then Freesound", () => {
    const h = host();
    const d = h.box.cleanSettings({});
    expect([d.ambienceOn, d.ambienceVolume, d.ambienceDip, d.ambienceFrom]).toEqual([false, 0.3, true, "both"]);
    const s = h.box.cleanSettings({ ambienceOn: true, ambienceVolume: 4, ambienceDip: false, ambienceFrom: "nowhere" });
    expect([s.ambienceOn, s.ambienceVolume, s.ambienceDip, s.ambienceFrom]).toEqual([true, 1, false, "both"]);
  });

  test("with it on, the Director is asked for the place of each scene", async () => {
    const msg = { type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Mara Vell", text: "The rain kept on." };
    const reply = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "The rain kept on.", scene: "tin roof shed in the rain" }], new_speakers: [] });
    const off = host({ answers: [reply] });
    await off.ask(msg);
    expect(JSON.stringify(off.calls.generate[0]).indexOf('\\"scenes\\":false')).toBeGreaterThan(-1);
    const on = host({ answers: [reply] });
    await on.ask({ type: "save", settings: { ambienceOn: true } });
    const out = await on.ask(msg);
    expect(JSON.stringify(on.calls.generate[0]).indexOf('\\"scenes\\":true')).toBeGreaterThan(-1);
    expect(out.find((m: any) => m.type === "script").script.lines[0].scene).toBe("tin roof shed in the rain");
  });

  test("a scene can name up to three background sounds, each loud, medium or faint", async () => {
    const msg = { type: "direct", chatId: "c1", messageId: "m1", swipeId: 0, name: "Mara Vell", text: "The diner was nearly empty." };
    const reply = JSON.stringify({ lines: [{ i: 0, speaker: "Narrator", text: "The diner was nearly empty.", scene: "late diner", background: [
      { sound: "a fryer hissing", level: "loud" }, { sound: "a radio two booths over", level: "whatever" }, { sound: "a fryer hissing", level: "faint" },
      { sound: "rain on the front window", level: "faint" }, { sound: "a fourth sound", level: "loud" }] }], new_speakers: [] });
    const off = host({ answers: [reply] });
    const quiet = await off.ask(msg);
    expect(JSON.stringify(off.calls.generate[0]).indexOf('\\"background_sounds\\":false')).toBeGreaterThan(-1);
    expect(quiet.find((m: any) => m.type === "script").script.lines[0].background).toBeUndefined();
    const on = host({ answers: [reply] });
    await on.ask({ type: "save", settings: { ambienceOn: true } });
    const out = await on.ask(msg);
    expect(JSON.stringify(on.calls.generate[0]).indexOf('\\"background_sounds\\":true')).toBeGreaterThan(-1);
    // The same sound twice is kept once, a level it did not name is medium, and three is the most.
    expect(out.find((m: any) => m.type === "script").script.lines[0].background).toEqual([
      { sound: "a fryer hissing", level: "loud" }, { sound: "a radio two booths over", level: "medium" }, { sound: "rain on the front window", level: "faint" }]);
  });

  test("a line several people say at once lists the others, each from the cast", async () => {
    const h = host({ answers: [JSON.stringify({ lines: [
      { i: 0, speaker: "Narrator", text: "The twins answered together." },
      { i: 1, speaker: "Tamsin Reyes", together: ["Pell Reyes", "Narrator", "Tamsin Reyes", "Nobody Here", "pell reyes"], text: "Not tonight." },
      { i: 2, speaker: "Narrator", together: ["Pell Reyes"], text: "They left." }] })] });
    await h.ask({ type: "save", settings: { cast: [{ name: "Tamsin Reyes", kind: "character" }, { name: "Pell Reyes", kind: "character" }] } });
    const out = await h.ask({ type: "direct", chatId: "c1", messageId: "m3", swipeId: 0, name: "Tamsin Reyes", text: 'The twins answered together. "Not tonight." They left.' });
    const lines = out.find((m: any) => m.type === "script").script.lines;
    // The speaker, the narrator and a name nobody has are left out, and each name once.
    expect(lines[1].together).toEqual(["Pell Reyes"]);
    // Narration is never said together.
    expect(lines[2].together).toBeUndefined();
  });

  test("a loop in the library is picked by its trigger words, then by its name, and is never a sound effect", async () => {
    const h = host({
      files: library([
        { id: "b1", name: "my harbor loop", source: "upload", loop: true, uses: 0, triggers: ["harbor"] },
        { id: "b2", name: "Busy market crowd", source: "upload", loop: true, uses: 0, triggers: [] },
        { id: "b3", name: "harbor bell", source: "upload", uses: 0, triggers: ["harbor"] },
      ]),
    });
    let out = await h.ask({ type: "ambience_for", scene: "the old harbor at dusk" });
    expect(out[0].id).toBe("b1");
    expect(out[0].why).toBe('From your library: its trigger words "harbor" are in the place.');
    out = await h.ask({ type: "ambience_for", scene: "a market crowd" });
    expect(out[0].id).toBe("b2");
    expect(out[0].why).toContain('shares the words "market crowd"');
    const list = await h.box.loadSounds("u1");
    expect(h.box.matchSound(list, "harbor").id).toBe("b3");
    expect(h.box.matchSound(list, "busy market crowd")).toBe(null);
  });

  test("with none in the library, a loop is found on Freesound and kept with the place as its trigger words", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    const got = (await h.ask({ type: "ambience_for", scene: "a tin roof shed in the rain" })).find((m: any) => m.type === "ambience");
    expect(got.base64).toBeTruthy();
    expect(got.credit.by).toBe("drizzle");
    const search = h.calls.cors.find((c: any) => c.url.startsWith("https://freesound.org/apiv2/search/") && c.url.includes("&filter="));
    expect(search.url).toContain("query=tin%20roof%20shed%20rain%20ambience");
    expect(decodeURIComponent(search.url)).toContain("duration:[20 TO 240]");
    expect(got.why).toBe('Found on Freesound, searched for "tin roof shed rain ambience", and kept in your library.');
    const list = (await h.ask({ type: "load" })).find((m: any) => m.type === "state").sounds;
    expect(list[0].loop).toBe(true);
    expect(list[0].triggers).toEqual(["tin roof shed rain"]);
    // The same place again comes from the library, with no search.
    const before = h.calls.cors.length;
    const again = (await h.ask({ type: "ambience_for", scene: "the tin roof shed in the rain" })).find((m: any) => m.type === "ambience");
    expect(again.id).toBe(list[0].id);
    expect(h.calls.cors.length).toBe(before);
  });

  test("with Your library only, nothing is searched, and it says how to add one", async () => {
    const h = host({ cors: fsCors });
    await h.ask({ type: "key_save", which: "freesound", key: "fs_key_123" });
    await h.ask({ type: "save", settings: { ambienceFrom: "library" } });
    const got = (await h.ask({ type: "ambience_for", scene: "a quiet forest" })).find((m: any) => m.type === "ambience");
    expect(got.error).toBe('No background sound in your library fits "a quiet forest". Mark one as a background sound in the Sounds tab, with the place in its trigger words.');
    expect(h.calls.cors.some((c: any) => c.url.includes("&filter="))).toBe(false);
  });

  test("Music for can mark a sound as a background sound, and back", async () => {
    const h = host({ files: library([{ id: "b4", name: "wind", source: "upload", uses: 0, triggers: [] }]) });
    let out = await h.ask({ type: "sound_edit", id: "b4", mood: "#loop" });
    expect([out[0].sounds[0].loop, out[0].sounds[0].mood]).toEqual([true, undefined]);
    out = await h.ask({ type: "sound_edit", id: "b4", mood: "calm" });
    expect([out[0].sounds[0].loop, out[0].sounds[0].mood]).toEqual([undefined, "calm"]);
    out = await h.ask({ type: "sound_edit", id: "b4", mood: "" });
    expect([out[0].sounds[0].loop, out[0].sounds[0].mood]).toEqual([undefined, undefined]);
  });
});

// With a chat open in two tabs or on two devices, the first tab to ask plays
// a reply, so it is directed and voiced once.
describe("which tab plays a reply", () => {
  test("the first tab to ask plays it, and another tab is told no", async () => {
    const h = host({});
    const claim = async (key: string, tab: string, who = "alice") =>
      (await h.ask({ type: "claim_reply", key, tab }, who)).find((m) => m.type === "claim_reply").ok;
    expect(await claim("play:g1:m1", "tabA")).toBe(true);
    expect(await claim("play:g1:m1", "tabB")).toBe(false);
    // The tab that took it can ask again.
    expect(await claim("play:g1:m1", "tabA")).toBe(true);
    // A new version of the reply is a new generation.
    expect(await claim("play:g2:m1", "tabB")).toBe(true);
    // Another account has its own list.
    expect(await claim("play:g1:m1", "tabC", "bryn")).toBe(true);
  });
});

describe("More settings", () => {
  const h = host();
  test("every setting the panel writes is kept when the settings are saved", () => {
    const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
    const at = src.indexOf("function moreSettings(");
    const body = src.slice(at, src.indexOf("\n  }\n", at));
    const keys = [...new Set([...body.matchAll(/(?:num|wholeBox|words|longWords)\('([a-zA-Z_]+)'|setP\('([a-zA-Z_]+)'/g)].map((m) => m[1] || m[2]))];
    expect(keys.length).toBeGreaterThan(15);
    const lost = keys.filter((k) => ![1, true, "x"].some((v) => {
      const c = h.box.cleanSettings({ cast: [{ id: "a", name: "Wren", params: { [k]: v } }] });
      return k in c.cast.find((x: any) => x.id === "a").params;
    }));
    expect(lost).toEqual([]);
  });
});

describe("the limits on the Director's texts", () => {
  const h = host();
  test("a long prompt, notes, questions and patterns of the reader's own are kept whole", () => {
    expect(h.box.cleanSettings({ prompt: "a".repeat(100000) }).prompt.length).toBe(100000);
    expect(h.box.cleanSettings({ askNotes: { refused: "a".repeat(10000) } }).askNotes.refused.length).toBe(10000);
    expect(h.box.cleanSettings({ engineNotes: { fish: "a".repeat(10000) } }).engineNotes.fish.length).toBe(10000);
    expect(h.box.cleanSettings({ decisionQuestions: { who: "a".repeat(5000) } }).decisionQuestions.who.length).toBe(5000);
    expect(h.box.cleanSettings({ skipPatterns: "a".repeat(30000) }).skipPatterns.length).toBe(30000);
  });
});

describe("a person's settings for each connection", () => {
  const h = host();
  test("are kept by connection id, within their ranges", () => {
    const c = h.box.cleanSettings({ cast: [{ id: "a", name: "Wren", tunes: { t1: { speed: 9, stability: 0.3, params: { temperature: 1.3, nope: 1 } }, "": { speed: 1 }, t2: "bad" } }] });
    const m = c.cast.find((x: any) => x.id === "a");
    expect(Object.keys(m.tunes)).toEqual(["t1"]);
    expect(m.tunes.t1).toEqual({ stability: 0.3, similarity: 0.75, style: 0, speed: 2, params: { temperature: 1.3 } });
    expect(h.box.cleanSettings({ cast: [{ id: "b", name: "Odo" }] }).cast.find((x: any) => x.id === "b").tunes).toEqual({});
  });
});

describe("the opening's length", () => {
  const h = host();
  test("is 0.6 seconds by default, kept from 0 to 5, to a tenth", () => {
    expect(h.box.cleanSettings({}).videoFadeIn).toBe(0.6);
    expect(h.box.cleanSettings({ videoFadeIn: 2.34 }).videoFadeIn).toBe(2.3);
    expect(h.box.cleanSettings({ videoFadeIn: 9 }).videoFadeIn).toBe(5);
    expect(h.box.cleanSettings({ videoFadeIn: -1 }).videoFadeIn).toBe(0);
    expect(h.box.cleanSettings({ videoFadeIn: "slow" }).videoFadeIn).toBe(0.6);
  });
});

describe("title, placement and picture settings", () => {
  const h = host();
  test("are kept within their choices and ranges", () => {
    const d = h.box.cleanSettings({});
    expect([d.videoTitleStyle, d.videoTitlePlace, d.videoTitleAlign, d.videoTitleX, d.videoWordsY, d.videoPicX, d.videoRingFill]).toEqual(["line", "middle", "center", 0, 0, 0, "solid"]);
    const c = h.box.cleanSettings({
      videoTitleStyle: "frame", videoTitlePlace: "top", videoTitleAlign: "right", videoTitleX: 99, videoTitleY: -80, videoWordsX: 12.6,
      videoPicX: "-30", videoPicShape: "arch", videoMove: "circle", videoTitleInk: "#e8d8b4", videoRingFill: "linear", videoRingStops: ["#ff00aa", "nope"],
    });
    expect([c.videoTitleStyle, c.videoTitlePlace, c.videoTitleAlign, c.videoTitleX, c.videoTitleY, c.videoWordsX, c.videoPicX]).toEqual(["frame", "top", "right", 45, -45, 13, -30]);
    expect([c.videoPicShape, c.videoMove, c.videoTitleInk, c.videoRingFill, c.videoRingStops]).toEqual(["arch", "circle", "#e8d8b4", "linear", ["#ff00aa"]]);
    const bad = h.box.cleanSettings({ videoTitleStyle: "wavy", videoTitlePlace: "left", videoPicShape: "star", videoMove: "spin", videoTitleInk: "red" });
    expect([bad.videoTitleStyle, bad.videoTitlePlace, bad.videoPicShape, bad.videoMove, bad.videoTitleInk]).toEqual(["line", "middle", "circle", "rise", ""]);
  });
});

describe("Start again, sounds, clears and keys when the account fails", () => {
  const good = JSON.stringify({ lines: [{ i: 0, speaker: "Maelis", text: "[evenly] The ferry is late." }] });
  const msg = { type: "direct", chatId: "c9", messageId: "m41", swipeId: 0, name: "Maelis", text: '"The ferry is late."' };
  const settle = () => new Promise((r) => setTimeout(r, 20));
  const scriptsIn = (h: Host) => JSON.parse(h.files.get("u1/scripts.json") || "[]");

  test("Start again without Saved audio keeps every saved script", async () => {
    const h = host({ answers: [good, good] });
    await h.ask(msg);
    await settle();
    expect(scriptsIn(h).length).toBe(1);
    await h.ask({ type: "reset", parts: ["chats", "cast"] });
    await h.ask(Object.assign({}, msg, { messageId: "m42", text: '"Rope it to the post."' }));
    await settle();
    expect(scriptsIn(h).map((x: any) => x.script.messageId).sort()).toEqual(["m41", "m42"]);
  });

  test("Start again with Saved audio clears the saved scripts, and the next one is kept alone", async () => {
    const h = host({ answers: [good, good] });
    await h.ask(msg);
    await settle();
    await h.ask({ type: "reset", parts: ["audio"] });
    expect(scriptsIn(h).length).toBe(0);
    await h.ask(Object.assign({}, msg, { messageId: "m42", text: '"Rope it to the post."' }));
    await settle();
    expect(scriptsIn(h).map((x: any) => x.script.messageId)).toEqual(["m42"]);
  });

  test("a list Start again cannot read stops it before anything changes", async () => {
    const first = host();
    await first.ask({ type: "save", settings: { strength: "dramatic" } });
    const files = new Map(first.files);
    files.set("u1/video-fonts.json", JSON.stringify([{ id: "f1", name: "Plain", bytes: 10 }]));
    const h = host({ files, failRead: (p) => p === "video-fonts.json" });
    const out = await h.ask({ type: "reset", parts: ["settings"] });
    const failed = out.find((m: any) => m.type === "failed");
    expect(failed && failed.readFailed).toBe(true);
    expect(JSON.parse(h.files.get("u1/settings.json")).strength).toBe("dramatic");
  });

  test("saved scripts that could not be cleared are said, and are not lost", async () => {
    const first = host({ answers: [good] });
    await first.ask(msg);
    await settle();
    const h = host({ answers: [good], files: new Map(first.files), failWrite: (p) => p === "scripts.json" });
    const cleared = (await h.ask({ type: "clips_clear" })).find((m: any) => m.type === "clips_state");
    expect(cleared.ok).toBe(false);
    expect(cleared.error).toContain("saved scripts could not be cleared");
    const reset = (await h.ask({ type: "reset", parts: ["audio"] })).find((m: any) => m.type === "reset");
    expect(reset.ok).toBe(false);
    expect(scriptsIn(h).length).toBe(1);
  });

  test("a sound change that could not be saved is said, and the list is as it is on the account", async () => {
    const first = host();
    await first.ask({ type: "sound_link", url: "https://sounds.example/creaky-hinge.mp3", triggers: ["hinge"] });
    const h = host({ files: new Map(first.files), failWrite: (p) => p === "sounds/index.json" });
    const id = (await h.ask({ type: "load" })).find((m: any) => m.type === "state").sounds[0].id;
    const edit = (await h.ask({ type: "sound_edit", id, triggers: ["door"] })).find((m: any) => m.type === "sounds");
    expect(edit.ok).toBe(false);
    expect(edit.error).toContain("could not be saved");
    expect(edit.sounds[0].triggers).toEqual(["hinge"]);
    const del = (await h.ask({ type: "sound_delete", id })).find((m: any) => m.type === "sounds");
    expect(del.ok).toBe(false);
    expect(del.error).toContain("could not be removed");
    expect(del.sounds.map((x: any) => x.id)).toEqual([id]);
  });

  test("a saved key that cannot be read is not said as no key", async () => {
    const h = host({ failKeys: true });
    const test1 = (await h.ask({ type: "key_test", which: "freesound" })).find((m: any) => m.type === "key");
    expect(test1.text).toBe("Auto Foley could not read your saved Freesound key. Try again in a moment.");
    expect(test1.hasKey).toBe(true);
    const test2 = (await h.ask({ type: "key_test" })).find((m: any) => m.type === "key");
    expect(test2.text).toBe("Auto Foley could not read your saved ElevenLabs key. Try again in a moment.");
    const state = (await h.ask({ type: "load" })).find((m: any) => m.type === "state");
    expect(state.hasKey).toBe(true);
    expect(state.keyNote).toBe("Auto Foley could not read your saved ElevenLabs key. Try again in a moment.");
    expect(state.fsKeyNote).toBe("Auto Foley could not read your saved Freesound key. Try again in a moment.");
  });

  test("a mood picture that cannot be read is said, not taken for no picture", async () => {
    const first = host();
    await first.ask({ type: "mood_pic_put", member: "p1", feeling: "angry", picture: "data:image/png;base64,iVBORw0KGgo=" });
    const h = host({ files: new Map(first.files), failRead: (p) => p.startsWith("cast-moods/") });
    const got = (await h.ask({ type: "mood_pic_get", member: "p1", feeling: "angry" })).find((m: any) => m.type === "mood_pic");
    expect(String(got.error || "")).toContain("could not be read");
  });

  test("a part Start again cannot check is still offered", async () => {
    const first = host();
    await first.ask({ type: "clip_put", sig: "aaa111bbb", mime: "audio/mpeg", base64: first.box.toBase64(new Uint8Array(40).fill(2)) });
    const h = host({ files: new Map(first.files), failRead: (p) => p === "clips/index.json" });
    const out = (await h.ask({ type: "reset_check", parts: ["chats", "audio"] })).find((m: any) => m.type === "reset_check");
    expect(out.already).toEqual(["chats"]);
  });
});

describe("lists and texts with no limit", () => {
  test("every video note is kept, and What it is for is kept whole", async () => {
    const h = host();
    const notes = Array.from({ length: 12 }, (_, k) => ({ text: "Note " + (k + 1), when: "all", from: 0, secs: 4, place: "bottom" }));
    const about = "Slow rain on a tin roof while two people talk quietly in the kitchen. ".repeat(5).trim();
    await h.ask({ type: "save", settings: { videoNotes: notes, sceneMoodList: [{ id: "rainy", name: "Rainy", about, search: "rain" }] } });
    const saved = JSON.parse(h.files.get("u1/settings.json"));
    expect(saved.videoNotes.length).toBe(12);
    expect(saved.videoNotes[11].text).toBe("Note 12");
    expect(saved.sceneMoodList[0].about).toBe(about);
  });

  test("no list a person fills is cut at a count", async () => {
    const h = host();
    const many = (n: number, f: (i: number) => any) => Array.from({ length: n }, (_, i) => f(i));
    const words = many(45, (i) => "word" + i);
    const conns = Object.fromEntries(many(60, (i) => ["conn" + i, { voice: "v" + i, name: "Voice " + i }]));
    await h.ask({
      type: "save",
      settings: {
        cast: many(120, (i) => ({ id: "p" + i, name: "Person " + i, kind: "character", aliases: many(20, (k) => "Alias " + i + " " + k), voices: conns })),
        groups: many(45, (i) => ({ id: "g" + i, name: "Group " + i })),
        moodList: many(55, (i) => ({ id: "m" + i, name: "Mood " + i, words: i ? ["one" + i] : words })),
        videoBacks: many(20, (i) => ({ id: "b" + i, name: "Back " + i, kind: "dark", places: many(30, (k) => "place" + k) })),
        videoLooks: many(28, (i) => ({ id: "l" + i, name: "Look " + i, look: { videoSize: 40 } })),
        projectFolders: many(40, (i) => ({ id: "f" + i, name: "Folder " + i })),
        savedFolders: many(70, (i) => ({ id: "s" + i, name: "Folder " + i })),
        videoPersonColors: Object.fromEntries(many(90, (i) => ["p" + i, "#aabbcc"])),
        chatsOff: many(650, (i) => "chat" + i),
      },
    });
    const s = JSON.parse(h.files.get("u1/settings.json"));
    // The narrator is always in the cast.
    expect(s.cast.filter((m: any) => m.kind === "character").length).toBe(120);
    const last = s.cast.find((m: any) => m.name === "Person 119");
    expect(last.aliases.length).toBe(20);
    expect(Object.keys(last.voices).length).toBe(60);
    expect([s.groups.length, s.moodList.length, s.moodList[0].words.length]).toEqual([45, 55, 45]);
    expect([s.videoBacks.length, s.videoBacks[19].places.length, s.videoLooks.length]).toEqual([20, 30, 28]);
    expect([s.projectFolders.length, s.savedFolders.length, Object.keys(s.videoPersonColors).length, s.chatsOff.length]).toEqual([40, 70, 90, 650]);
  });

  test("a script you named is kept, and does not count toward the 300", () => {
    const h = host();
    const list = Array.from({ length: 310 }, (_, i) => ({ key: "k" + i, script: { lines: [] }, ...(i < 305 ? { name: "Night " + i } : {}) }));
    h.box.trimKept(list);
    expect(list.length).toBe(310);
    const plain = Array.from({ length: 302 }, (_, i) => ({ key: "p" + i, script: { lines: [] } }));
    const all: any[] = [{ key: "filed", folder: "f1", script: { lines: [] } }, ...plain];
    h.box.trimKept(all);
    expect(all.length).toBe(301);
    expect(all.slice(0, 2).map((x) => x.key)).toEqual(["filed", "p2"]);
  });

  test("a long prompt, note, question and pattern list are kept whole", () => {
    const h = host();
    const long = "Say the harbor names slowly. ".repeat(9000).trim();
    const s = h.box.cleanSettings({ prompt: long, askNotes: { refused: long }, engineNotes: { fish: long }, skipPatterns: long });
    expect([s.prompt.length, s.askNotes.refused.length, s.skipPatterns.length]).toEqual([long.length, long.length, long.length]);
  });

  test("a message too long for Lumiverse is put together from its parts, in any order", async () => {
    const h = host();
    const text = JSON.stringify({ requestId: "r-long", type: "save", settings: { cast: [{ id: "p1", name: "Ottoline", kind: "character" }] } });
    const cut = Math.ceil(text.length / 3);
    const part = (i: number, id = "p-1") => ({ type: "part", id, requestId: "r-long", i, n: 3, text: text.slice(i * cut, (i + 1) * cut) });
    expect((await h.ask(part(2))).some((m: any) => m.type === "working")).toBe(true);
    // The same part twice, as after a second ask, does not finish it early.
    await h.ask(part(2));
    await h.ask(part(0));
    expect(h.files.has("u1/settings.json")).toBe(false);
    // Another account's part under the same id is kept apart.
    await h.ask(part(1), "u2");
    expect(h.files.has("u1/settings.json")).toBe(false);
    await h.ask(part(1));
    expect(JSON.parse(h.files.get("u1/settings.json")).cast.some((m: any) => m.name === "Ottoline")).toBe(true);
    expect(h.files.has("u2/settings.json")).toBe(false);
  });
});
