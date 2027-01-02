// The panel's pure parts: which engine a connection runs, how a line is
// fitted to it, how stability is set, and how a line is drawn.
import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { __testing } from "../src/frontend";

const { engineOf, noTagsWhy, vertexRegionNote, openRouterVoices, colorCode, hexHsl, hslHex, computedHex, fitTag, tagSound, textFor, styleFor, stripTags, stabilityFor, ENGINES, audioExt, typedFor, builtInSample } = __testing;

describe("which engine a connection runs", () => {
  test("ElevenLabs: v3 and v4 act, and the older models are not used", () => {
    expect(engineOf({ provider: "elevenlabs" }, "eleven_v3").id).toBe("eleven_v3");
    expect(engineOf({ provider: "elevenlabs" }, "eleven_v4_turbo").id).toBe("eleven_v3");
    expect(engineOf({ provider: "elevenlabs" }, "eleven_multilingual_v2").supported).toBe(false);
    expect(engineOf({ provider: "elevenlabs" }, "").supported).toBe(false);
  });

  test("Fish Audio: S2, S2.1 and Drama 3 act, S1 does not", () => {
    for (const m of ["s3-pro", "s3-pro-free", "s2-pro", "s2.1-pro", "s2.1-pro-free", "drama-3-preview", ""]) expect(engineOf({ provider: "fish_audio" }, m).id).toBe("fish");
    expect(engineOf({ provider: "fish_audio" }, "s1").supported).toBe(false);
  });

  test("a typed model: older models are never offered an engine, and an unknown name can be", () => {
    const { runsFor } = __testing as any;
    const cases: [string, string, boolean][] = [
      ["fish_audio", "s1-mini", false], ["fish_audio", "speech-1.6", false], ["fish_audio", "speech-1.5", false], ["fish_audio", "nova-9", true],
      ["elevenlabs", "eleven_turbo_v2_5", false], ["elevenlabs", "eleven_flash_v2_5", false], ["elevenlabs", "eleven_v2_flash", false], ["elevenlabs", "eleven_english_sts_v2", false], ["elevenlabs", "eleven_ttv_v3", false], ["elevenlabs", "eleven_monolingual_v1", false], ["elevenlabs", "eleven_v9", true],
      ["google_tts", "gemini-2.0-flash", false], ["google_tts", "gemini-3.5-tts", false], ["google_tts", "gemini-3.1-flash-tts", false], ["google_tts", "gemini-4-flash-tts", true],
      ["cartesia", "sonic", false], ["cartesia", "sonic-2-2025-03-07", false], ["cartesia", "sonic-english", false], ["cartesia", "sonic-turbo", false], ["cartesia", "sonic-4", true],
      ["openrouter_tts", "resembleai/chatterbox-multilingual", false],
      ["openvox_tts", "kokoro-82m", false], ["openvox_tts", "chatterbox", false], ["openvox_tts", "new-voice-x", true],
      ["openrouter_tts", "fish-audio/speech-1.6", false], ["openrouter_tts", "minimax/speech-2.8-hd", false], ["openrouter_tts", "newco/acting-1", false], ["openrouter_tts", "fish-audio/new-x", true],
    ];
    for (const [provider, m, offered] of cases) {
      expect(engineOf({ provider }, m).supported).toBe(false);
      expect(runsFor({ provider }, m).length > 0).toBe(offered);
    }
    // On OpenRouter, only the engine of the model's maker.
    expect(runsFor({ provider: "openrouter_tts" }, "elevenlabs/eleven-v9")).toEqual(["eleven_v3"]);
    expect(runsFor({ provider: "openrouter_tts" }, "google/gemini-4-tts")).toEqual(["gemini"]);
    expect(runsFor({ provider: "openrouter_tts" }, "resembleai/new-x")).toEqual(["chatterbox_turbo"]);
    expect(noTagsWhy({ provider: "fish_audio" }, "nova-9")).toContain("What this model runs");
    expect(noTagsWhy({ provider: "fish_audio" }, "speech-1.6")).toContain("speech-1.6 does not");
  });

  test("a model the voice service does not know is said in plain words", () => {
    const { modelTrouble, modelTroubleWhy } = __testing as any;
    for (const raw of [
      'failed (502): ElevenLabs tts synthesize failed (400): {"detail":{"status":"model_not_found"}}',
      "failed (404): models/gemini-3.9-flash-tts is not found for API version v1beta",
      "failed (400): fish-audio/s9-pro is not a valid model ID",
      "failed (400): Invalid model: sonic-9",
      "failed (400): Unknown model 'ember-voice'",
    ]) expect(modelTrouble(raw)).toBe(true);
    for (const raw of ["failed (401): Invalid API key for this model", "failed (429): Rate limit reached for model sonic-3", "failed (402): Not enough credits for this model", "failed (500): Internal error", "failed (400): Text is too long"]) expect(modelTrouble(raw)).toBe(false);
    const why = modelTroubleWhy("Speaking line 2", "ElevenLabs", "eleven_v4_mistyped", "failed (400): model_not_found");
    expect(why).toBe("Speaking line 2 failed because ElevenLabs does not know the model eleven_v4_mistyped. If it was typed under Or type a model ID, check its spelling, or empty the box to use the model saved in Lumiverse. Lumiverse said: model_not_found");
  });

  test("a voice the voice service does not know is told apart from a model it does not know", () => {
    const { voiceTrouble, modelTrouble, voiceTroubleWhy, notListedWhy } = __testing as any;
    for (const raw of [
      "failed (400): ElevenLabs tts synthesize failed (404): A voice with voice_id 'q7Rk2mWnE0' was not found.",
      'failed (502): ElevenLabs tts synthesize failed (404): {"detail":{"code":"voice_not_found"}}',
      "failed (400): ElevenLabs tts synthesize failed (400): A voice with voice_id q7Rk2mWnE0 does not exist.",
      "failed (400): Fish Audio tts synthesize failed (400): Reference not found",
      "failed (502): Google AI Studio TTS tts synthesize failed (400): No matching speaker voice found for name: voice_q1 and language: en-US",
      "failed (400): Cartesia tts synthesize failed (404): Voice not found",
      "failed (502): The voice is not valid, make sure it is a valid voice ID.",
    ]) {
      expect(raw + voiceTrouble(raw)).toBe(raw + true);
      expect(raw + modelTrouble(raw)).toBe(raw + false);
    }
    for (const raw of [
      "failed (400): models/gemini-3.9-flash-tts is not found for API version v1beta",
      'failed (400): ElevenLabs tts synthesize failed (400): {"detail":{"status":"model_not_found","message":"A model with model ID x does not exist."}}',
      "failed (502): Cartesia tts synthesize failed (400): The voice cannot be used, since the model is not valid",
      "failed (400): No matching speaker voice found for name: Kore and language: xx-XX",
      "failed (402): Free users cannot use library voices via the API. Please upgrade your subscription to use this voice.",
      "failed (401): Invalid API key",
      "failed (429): Rate limit reached",
      "failed (500): Voice synthesis service failed to process the request.",
      "failed (400): Text is too long",
    ]) expect(raw + voiceTrouble(raw)).toBe(raw + false);
    const by = { who: "Tamsin", name: "Soft Reed", mood: "" };
    expect(voiceTroubleWhy("Speaking line 2", "Fish Audio", by, "failed (400): Reference not found")).toBe(
      "Speaking line 2 failed because Fish Audio could not find the voice “Soft Reed”, which Tamsin uses. It may have been deleted there. Pick another voice for Tamsin on the Cast tab. Lumiverse said: Reference not found",
    );
    expect(voiceTroubleWhy("Speaking line 2", "Fish Audio", { ...by, mood: "Anger" }, "")).toContain("which Tamsin uses for Anger. It may have been deleted there. Pick another one under Voices for moods, on the card of Tamsin on the Cast tab.");
    expect(voiceTroubleWhy("Speaking line 2", "Fish Audio", { ...by, name: "" }, "")).toContain("could not find the voice saved on the connection");
    expect(notListedWhy(by)).toBe(" The voice “Soft Reed”, which Tamsin uses, is not in the connection’s list of voices, so it may have been deleted. Pick another voice for Tamsin on the Cast tab.");
  });

  test("an OpenAI-style server: a model that takes no tags is never read as Chatterbox or OmniVoice, even when picked", () => {
    const home = { provider: "openai_tts", name: "Home server", api_url: "http://localhost:8004/v1" };
    for (const m of ["kokoro", "chatterbox-multilingual", "xtts-v2", "piper-en", "orpheus-3b", "f5-tts"]) {
      for (const chosen of ["", "chatterbox_turbo", "omnivoice"]) expect(engineOf(home, m, chosen).supported).toBe(false);
      expect(noTagsWhy(home, m)).toContain("Chatterbox-Turbo");
    }
    // A Chatterbox server can be set to answer to OpenAI's names, so a pick
    // is trusted there, but never on OpenAI's own service.
    expect(engineOf(home, "tts-1", "chatterbox_turbo").id).toBe("chatterbox_turbo");
    const openai = { provider: "openai_tts", name: "Chatterbox", api_url: "https://api.openai.com/v1" };
    for (const chosen of ["", "chatterbox_turbo", "omnivoice"]) expect(engineOf(openai, "tts-1", chosen).supported).toBe(false);
    expect(noTagsWhy(openai, "gpt-4o-mini-tts")).toContain("OpenAI");
    expect(engineOf(home, "chatterbox").id).toBe("chatterbox_turbo");
  });

  test("Gemini: 3.8 takes tags and line notes, and 2.5 and 3.1 are not used, since Google is retiring them", () => {
    expect(engineOf({ provider: "google_tts" }, "gemini-3.8-flash-tts").id).toBe("gemini");
    expect(engineOf({ provider: "google_vertex_tts" }, "gemini-3.8-flash-lite-tts").id).toBe("gemini");
    for (const m of ["gemini-2.5-pro-preview-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-tts", "gemini-2.5-flash-lite-preview-tts"]) {
      for (const provider of ["google_tts", "google_vertex_tts", "openrouter_tts"]) {
        expect(engineOf({ provider }, m).supported).toBe(false);
        const why = noTagsWhy({ provider }, m);
        expect(why).toContain("Google is retiring");
        // Google AI Studio and Google Cloud have dates of their own.
        expect(why.includes("January 30, 2027")).toBe(provider === "google_tts");
        expect(why.includes("Google Cloud retires them during 2027")).toBe(provider !== "google_tts");
      }
    }
    expect(Object.keys(ENGINES).sort()).toEqual(["cartesia", "chatterbox_turbo", "eleven_v3", "fish", "gemini", "omnivoice"]);
    expect(engineOf({ provider: "google_tts" }, "gemini-2.0-flash").supported).toBe(false);
  });

  test("OpenRouter: ElevenLabs v3 and v4, Fish Audio S2, S3 and Drama 3, Gemini 3.8 and Chatterbox-Turbo act, and the rest are not used", () => {
    const or = { provider: "openrouter_tts" };
    for (const m of ["elevenlabs/eleven-v4", "elevenlabs/eleven-v4-turbo", "elevenlabs/eleven-v3", "elevenlabs/eleven-v3-conversational"]) expect(engineOf(or, m).id).toBe("eleven_v3");
    for (const m of ["fish-audio/s2.1-pro", "fish-audio/s2.1-pro-free", "fish-audio/s2.1-pro-free:free", "fish-audio/s2-pro", "fish-audio/drama-3", "fish-audio/s3-pro", "fish-audio/s3-pro:free"]) expect(engineOf(or, m).id).toBe("fish");
    for (const m of ["google/gemini-3.8-flash-tts", "google/gemini-3.8-flash-lite-tts"]) expect(engineOf(or, m).id).toBe("gemini");
    expect(engineOf(or, "resembleai/chatterbox-turbo").id).toBe("chatterbox_turbo");
    for (const m of ["resembleai/chatterbox-multilingual", "fish-audio/s1", "elevenlabs/eleven-multilingual-v2", "elevenlabs/eleven-flash-v2.5", "elevenlabs/eleven-turbo-v2.5", "hexgrad/kokoro-82m", "openai/gpt-4o-mini-tts-2025-12-15", "microsoft/mai-voice-2.1", "minimax/speech-2.8-hd", "qwen/qwen-audio-3.1-tts-plus", "deepgram/aura-2"]) {
      expect(engineOf(or, m).supported).toBe(false);
      expect(noTagsWhy(or, m)).toContain("elevenlabs/eleven-v4");
    }
  });

  test("OpenVox: OmniVoice and Chatterbox Turbo act, its other models are not used", () => {
    const ov = { provider: "openvox_tts" };
    expect(engineOf(ov, "omnivoice").id).toBe("omnivoice");
    expect(engineOf(ov, "chatterbox-turbo-small").id).toBe("chatterbox_turbo");
    expect(engineOf(ov, "chatterbox-nano").id).toBe("chatterbox_turbo");
    for (const m of ["kokoro", "pocket-tts", "supertonic-3", "chatterbox-multilingual", "qwen3-tts"]) {
      expect(engineOf(ov, m).supported).toBe(false);
      expect(noTagsWhy(ov, m)).toContain("OmniVoice and Chatterbox Turbo");
    }
  });

  test("Cartesia: Sonic 3 and later act, older Sonic models are not used", () => {
    const ca = { provider: "cartesia" };
    for (const m of ["sonic-3", "sonic-3.5", "sonic-3.6", "sonic-latest", "sonic-preview"]) expect(engineOf(ca, m).id).toBe("cartesia");
    for (const m of ["sonic-2", "sonic-english", "sonic-turbo"]) expect(engineOf(ca, m).supported).toBe(false);
    expect(ENGINES.cartesia.emotions.length).toBe(58);
    expect(ENGINES.cartesia.speed).toEqual([0.6, 1.5]);
  });

  test("OpenRouter voices come from the model's own list", () => {
    const eleven = openRouterVoices("elevenlabs/eleven-v3");
    expect(eleven.length).toBe(21);
    expect(eleven.find((v: any) => v.id === "river").gender).toBe("neutral");
    expect(eleven.every((v: any) => /^[a-z]+$/.test(v.id) && /^(male|female|neutral)$/.test(v.gender))).toBe(true);
    const gemini = openRouterVoices("google/gemini-3.8-flash-tts");
    expect(gemini.length).toBe(30);
    expect(gemini.every((v: any) => /^(male|female)$/.test(v.gender))).toBe(true);
    expect(openRouterVoices("fish-audio/s2.1-pro")).toEqual([]);
    expect(openRouterVoices("resembleai/chatterbox-turbo").map((v: any) => v.id)).toEqual(["default"]);
    expect(openRouterVoices("openai/gpt-4o-mini-tts-2025-12-15")).toBe(null);
  });

  test("Chatterbox found by name on an OpenAI-style connection, and other engines not used", () => {
    expect(engineOf({ provider: "qwen3_tts_server" }, "auto").supported).toBe(false);
    expect(engineOf({ provider: "openai_tts", name: "Local Chatterbox", api_url: "http://localhost:8004/v1" }, "tts-1").id).toBe("chatterbox_turbo");
    expect(engineOf({ provider: "openai_tts", api_url: "http://box:8004/v1" }, "chatterbox-multilingual").supported).toBe(false);
    expect(engineOf({ provider: "openai_tts", api_url: "https://api.openai.com/v1" }, "tts-1").supported).toBe(false);
    expect(engineOf({ provider: "kokoro" }, "").supported).toBe(false);
  });

  test("a Vertex connection in a region without Gemini 3.8 says so, and global does not", () => {
    const vx = (vertex_region?: string) => vertexRegionNote({ provider: "google_vertex_tts", metadata: vertex_region === undefined ? {} : { vertex_region } });
    expect(vx("us-central1")).toContain("us-central1");
    expect(vx("us-central1")).toContain("Set Region to global");
    for (const r of ["global", "", undefined]) expect(vx(r)).toBe("");
    expect(vertexRegionNote({ provider: "google_tts", metadata: { vertex_region: "us-central1" } })).toBe("");
    expect(vertexRegionNote({ provider: "google_vertex_tts" })).toBe("");
  });

  test("a Chatterbox server reached directly acts only while it runs Turbo", () => {
    expect(engineOf({ provider: "chatterbox_direct" }, "turbo").id).toBe("chatterbox_turbo");
    expect(engineOf({ provider: "chatterbox_direct" }, "original").supported).toBe(false);
    expect(engineOf({ provider: "chatterbox_direct" }, "multilingual").supported).toBe(false);
  });

  test("an OpenAI-style connection can be named a Chatterbox-Turbo server in Settings", () => {
    expect(engineOf({ provider: "openai_tts", name: "Box" }, "tts-1", "chatterbox_turbo").id).toBe("chatterbox_turbo");
    // It names only that. A model with no tags stays unused.
    expect(engineOf({ provider: "elevenlabs" }, "eleven_flash_v2_5", "chatterbox_turbo").supported).toBe(false);
  });

  test("OmniVoice found by name on an OpenAI-style connection, or picked in Settings", () => {
    const { maybeOldChatterbox } = __testing as any;
    expect(engineOf({ provider: "openai_tts", api_url: "http://127.0.0.1:8880/v1" }, "omnivoice").id).toBe("omnivoice");
    expect(engineOf({ provider: "openai_tts", name: "OmniVoice at home", api_url: "http://127.0.0.1:8880/v1" }, "tts-1").id).toBe("omnivoice");
    expect(engineOf({ provider: "openai_tts", name: "Box", api_url: "http://omni-voice.lan/v1" }, "tts-1").id).toBe("omnivoice");
    expect(engineOf({ provider: "openai_tts", name: "Box" }, "tts-1", "omnivoice").id).toBe("omnivoice");
    // The model is read before the name: a Chatterbox model on a connection
    // named for OmniVoice is Chatterbox.
    expect(engineOf({ provider: "openai_tts", name: "OmniVoice box" }, "chatterbox-turbo").id).toBe("chatterbox_turbo");
    expect(noTagsWhy({ provider: "openai_tts" }, "tts-1")).toContain("Chatterbox-Turbo or OmniVoice");
    // A Chatterbox connection whose name does not say Turbo is flagged,
    // since the first Chatterbox reads tags aloud.
    expect(maybeOldChatterbox({ provider: "openai_tts", name: "Local Chatterbox" }, "tts-1")).toBe(true);
    expect(maybeOldChatterbox({ provider: "openai_tts", name: "Local Chatterbox Turbo" }, "tts-1")).toBe(false);
    expect(maybeOldChatterbox({ provider: "openai_tts", name: "Box" }, "chatterbox-turbo")).toBe(false);
    expect(maybeOldChatterbox({ provider: "openai_tts", name: "Local Chatterbox" }, "tts-1", "chatterbox_turbo")).toBe(false);
    expect(maybeOldChatterbox({ provider: "openai_tts", name: "OmniVoice" }, "tts-1")).toBe(false);
  });
});

describe("fitting a line to its engine", () => {
  test("a tag becomes the vocal sound it names", () => {
    expect(tagSound("laughs softly")).toBe("laugh");
    expect(tagSound("Sighing")).toBe("sigh");
    expect(tagSound("clears his throat")).toBe("throat");
    expect(tagSound("a long pause")).toBe("long pause");
    expect(tagSound("through gritted teeth")).toBe("");
  });

  test("each list keeps its own spelling", () => {
    expect(fitTag("clears her throat", ENGINES.chatterbox_turbo.list)).toBe("clear throat");
    expect(fitTag("clears her throat", ENGINES.gemini.list)).toBe("throat-clearing");
    expect(fitTag("whispering", ENGINES.gemini.list)).toBe("");
    expect(fitTag("whispering", ENGINES.chatterbox_turbo.list)).toBe("");
  });

  const line = { text: '[quietly] Stay down. [exhales] [sound of boots on gravel] They are close.' };

  test("ElevenLabs v3 keeps every tag and the sound in the voice", () => {
    expect(textFor(line, ENGINES.eleven_v3)).toBe("[quietly] Stay down. [exhales] [sound of boots on gravel] They are close.");
  });

  test("Fish keeps free tags and drops the sound it cannot make", () => {
    expect(textFor(line, ENGINES.fish)).toBe("[quietly] Stay down. [quietly] [exhales] They are close.");
  });

  test("Gemini keeps only its own tags, in angle brackets", () => {
    expect(textFor(line, ENGINES.gemini)).toBe("Stay down. <exhales> They are close.");
  });

  test("Gemini 3.8 gets no pipes, stray angle brackets or slash pairs from the message", () => {
    const odd = { text: "[sighs] Fine |whatever| <3 the /north/ gate, 24/7." };
    expect(textFor(odd, ENGINES.gemini)).toBe("<sigh> Fine whatever 3 the north gate, 24/7.");
  });

  test("OmniVoice keeps its own sounds, and a gasp or a tsk becomes its nearest one", () => {
    expect(textFor({ text: "[laughs] Fine. [hmm] Sure? [gasps] Oh. [tsk] No. [whispers] Go." }, ENGINES.omnivoice)).toBe("[laughter] Fine. [question-en] Sure? [surprise-ah] Oh. [dissatisfaction-hnn] No. Go.");
    // An engine with its own gasp keeps it.
    expect(fitTag("gasps", ENGINES.chatterbox_turbo.list)).toBe("gasp");
    expect(fitTag("tsk", ENGINES.chatterbox_turbo.list)).toBe("");
  });

  test("Cartesia keeps only [laughter] in the text, and an emotion is fitted to its list", () => {
    expect(textFor({ text: "[nervously] I checked twice. [laughs] Really." }, ENGINES.cartesia)).toBe("I checked twice. [laughter] Really.");
    expect(fitTag("nervously", ENGINES.cartesia.list)).toBe("anxious");
    expect(fitTag("terrified", ENGINES.cartesia.list)).toBe("panicked");
    expect(fitTag("sarcastically", ENGINES.cartesia.list)).toBe("sarcastic");
    expect(fitTag("angry", ENGINES.cartesia.list)).toBe("angry");
    expect(fitTag("quietly", ENGINES.cartesia.list)).toBe("");
    // Other engines are not given an emotion.
    expect(fitTag("angrily", ENGINES.chatterbox_turbo.list)).toBe("");
  });

  test("Chatterbox keeps only its nine tags", () => {
    expect(textFor({ text: "[chuckles] Fine. [whispers] Go." }, ENGINES.chatterbox_turbo)).toBe("[chuckle] Fine. Go.");
  });

  test("an engine with no tags gets none", () => {
    expect(textFor(line, Object.assign({}, ENGINES.fish, { tags: "none" }))).toBe("Stay down. They are close.");
    expect(stripTags("[quietly] Leave it, [sighs] please.")).toBe("Leave it, please.");
  });

  test("a sung line is marked the way each engine sings", () => {
    const sung = { text: "Row, row, row the boat.", sung: true };
    expect(textFor(sung, ENGINES.eleven_v3)).toBe("[sings] Row, row, row the boat.");
    expect(textFor(sung, ENGINES.fish)).toBe("[singing] Row, row, row the boat.");
    expect(textFor(sung, ENGINES.chatterbox_turbo)).toBe("Row, row, row the boat.");
    expect(styleFor(sung, ENGINES.gemini)).toBe("singing the words to a simple tune");
    expect(styleFor({ sung: true, style: "soft and slow" }, ENGINES.gemini)).toBe("singing, soft and slow");
    expect(styleFor({ style: "soft and slow" }, ENGINES.eleven_v3)).toBe("");
  });

  test("Gemini: a delivery tag it cannot take in the text goes in the line's style", () => {
    const g = ENGINES.gemini;
    const line = { text: "[chuckles] You found it. [nervously] I hid it well, I thought." };
    expect(textFor(line, g)).toBe("<chuckle> You found it. I hid it well, I thought.");
    expect(styleFor(line, g)).toBe("nervously");
    // After the line's own note, with no repeat and no stray period.
    expect(styleFor({ text: "[voice cracking] Wait. [voice cracking] Please.", style: "pleading." }, g)).toBe("pleading, voice cracking");
    expect(styleFor({ text: "[hoarse] Wait.", style: "hoarse and tired" }, g)).toBe("hoarse and tired");
    // A note with no tag to add is sent as written.
    expect(styleFor({ text: "Wait.", style: "pleading." }, g)).toBe("pleading.");
    // A sound effect, a listed sound, whispering and a sung tag stay out.
    expect(styleFor({ text: "[sound of a kettle] [sighs] [whispering] [sings softly] Tea." }, g)).toBe("");
    // Whispers and "barely" on: only the whisper joins the note.
    expect(styleFor({ text: "[sound of a kettle] [sighs] [whispering] [sings softly] Tea." }, g, true).toLowerCase()).toContain("whispering");
    expect(styleFor({ text: "[sound of a kettle] [sings softly] Tea." }, g, true)).toBe("");
    expect(styleFor({ text: "[deadpan] Lovely.", sung: true }, g)).toBe("singing, deadpan");
    // At most three.
    expect(styleFor({ text: "[a] [b] [c] [d] Go." }, g)).toBe("a, b, c");
    // Engines that take free tags, or take no style, are not changed.
    expect(styleFor({ text: "[nervously] Hi." }, ENGINES.eleven_v3)).toBe("");
    expect(styleFor({ text: "[nervously] Hi." }, ENGINES.chatterbox_turbo)).toBe("");
  });
});

describe("the backend fits tags the same way", () => {
  const box: any = { spindle: { onFrontendMessage() {}, log: { info() {}, warn() {} } }, console, Date, Math, JSON, Promise };
  vm.createContext(box);
  vm.runInContext(readFileSync(join(import.meta.dir, "..", "dist", "backend.js"), "utf8") + "\n;globalThis.__fit = fitTag;", box);
  const tags = ["nervously", "terrified", "hmm", "tsk", "angry", "laughs", "a soft sigh", "clears throat", "whispering", "beat", "long pause", "medium pause", "sniffles", "gasping", "deadpan", "shh", "heavy breathing", "yells", "um", "sarcastic", "rapidly", "scared"];
  test("for every list", () => {
    for (const list of [ENGINES.gemini.list, ENGINES.chatterbox_turbo.list, ENGINES.omnivoice.list, ENGINES.cartesia.list]) for (const t of tags) expect(box.__fit(t, list)).toBe(fitTag(t, list));
  });
});

describe("stability", () => {
  test("Eleven v3 snaps to Creative, Natural or Robust", () => {
    expect(stabilityFor("eleven_v3", 0.3, false)).toBe(0.5);
    expect(stabilityFor("eleven_v3", 0.2, false)).toBe(0);
    expect(stabilityFor("eleven_v3", 0.8, false)).toBe(1);
  });

  test("a big moment on v3 goes one step looser, and Creative stays Creative", () => {
    expect(stabilityFor("eleven_v3", 1, true)).toBe(0.5);
    expect(stabilityFor("eleven_v3", 0, true)).toBe(0);
  });

  test("a big moment on v4 loosens the voice, down to 0.1", () => {
    expect(stabilityFor("eleven_v4", 0.5, true)).toBe(0.25);
    expect(stabilityFor("eleven_v4", 0.2, true)).toBe(0.1);
    expect(stabilityFor("eleven_v4", 0.5, false)).toBe(0.5);
  });
});


describe("word timing from the sound", () => {
  const { voicedFrames, wordWeight, partTimes } = __testing;
  // Half a second of quiet, a second of tone, a third of quiet, a second of
  // tone, and quiet to the end, at 8000 samples a second.
  const rate = 8000;
  const wave: number[] = [];
  const add = (secs: number, loud: number) => {
    for (let k = 0; k < secs * rate; k++) wave.push(loud ? loud * Math.sin(k / 3) : 0.0005 * Math.sin(k));
  };
  add(0.5, 0);
  add(1, 0.5);
  add(0.34, 0);
  add(1, 0.5);
  add(0.5, 0);

  test("only the frames with a voice in them count as voiced", () => {
    const v = voicedFrames(wave, rate);
    expect(v.slice(0, 24).some(Boolean)).toBe(false);
    expect(v.slice(26, 74).every(Boolean)).toBe(true);
    expect(v.slice(77, 91).some(Boolean)).toBe(false);
    expect(v.slice(95, 140).every(Boolean)).toBe(true);
    expect(v.slice(-20).some(Boolean)).toBe(false);
  });

  test("words wait out the silence at the start and a pause in the middle", () => {
    const v = voicedFrames(wave, rate);
    const at = partTimes([1, 1, 1, 1], v, 3.34);
    expect(at[0]).toBeGreaterThanOrEqual(0.48);
    expect(at[0]).toBeLessThan(0.56);
    // The third word starts after the pause, not inside it.
    expect(at[2]).toBeGreaterThan(1.82);
    expect(at[2]).toBeLessThan(1.9);
  });

  // Five sentences, the third short and said fast, with a long pause after
  // each. A pause of a second is a sentence end, so the short sentence keeps
  // its own pause and the sentences after it do not fall one behind.
  test("a long pause outweighs a short sentence said fast", () => {
    // Voiced frames, 20 ms each, as start and end, measured from a real clip.
    const runs: Array<[number, number]> = [
      [20, 26], [31, 70], [78, 89], [94, 117], [125, 149], [182, 208], [214, 224], [230, 271], [282, 303], [311, 319],
      [324, 326], [369, 384], [389, 397], [434, 443], [450, 483], [488, 490], [514, 541], [552, 553], [558, 559],
      [626, 649], [659, 693], [715, 750], [766, 795],
    ];
    const v = new Array(864).fill(false);
    for (const [a, b] of runs) for (let k = a; k < b; k++) v[k] = true;
    const weights = [3, 1, 1, 1, 1, 2, 2, 1, 2, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 2, 2, 1, 2, 1, 2, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    const ends = weights.map(() => 0);
    ends[6] = 1;
    ends[16] = 2;
    ends[19] = 2;
    ends[26] = 2;
    const at = partTimes(weights, v, 17.28, ends);
    // The third sentence starts at frame 369, the fourth at 434 and the
    // fifth at 626.
    expect(Math.abs(at[17] - 7.38)).toBeLessThan(0.1);
    expect(Math.abs(at[20] - 8.68)).toBeLessThan(0.1);
    expect(Math.abs(at[27] - 12.52)).toBeLessThan(0.1);
  });

  test("with no sound read, the words are spread over the clip", () => {
    expect(partTimes([1, 1], [], 2)).toEqual([0, 1]);
  });

  // A made-up voice: a tone with its loud part between 300 and 2500 Hz, at
  // 16000 samples a second, that swells once for each syllable: it rises
  // over 0.1 seconds, holds, and falls over 0.1 seconds. Between two
  // syllables it falls to a third as loud, which is still voiced.
  const voice = (syllables: number[]) => {
    const r = 16000;
    const out: number[] = [];
    for (let k = 0; k < 0.3 * r; k++) out.push(0);
    for (const secs of syllables) {
      const n = Math.round(secs * r);
      for (let k = 0; k < n; k++) {
        const swell = 0.35 + 0.65 * Math.sin((Math.PI / 2) * Math.min(1, k / 1600, (n - k) / 1600)) ** 2;
        const t = out.length / r;
        out.push(0.3 * swell * (Math.sin(2 * Math.PI * 450 * t) + Math.sin(2 * Math.PI * 900 * t) + Math.sin(2 * Math.PI * 1350 * t)) / 3);
      }
    }
    for (let k = 0; k < 0.3 * r; k++) out.push(0);
    return out;
  };

  test("each syllable of a voice is found once, where it starts", () => {
    const { syllablesOf } = __testing;
    const wave2 = voice([0.2, 0.25, 0.2, 0.3, 0.2, 0.25]);
    const s = syllablesOf(wave2, 16000, voicedFrames(wave2, 16000));
    expect(s.peaks.length).toBe(6);
    const begins = [0.3, 0.5, 0.75, 0.95, 1.25, 1.45];
    s.starts.forEach((t: number, i: number) => expect(Math.abs(t - begins[i])).toBeLessThan(0.08));
  });

  // Five words of one syllable each, with the third held for a second. The
  // voice never stops, so spreading the words over the voiced time would
  // light the fourth word while the third is still being said.
  test("a word held long keeps the words after it from lighting early", () => {
    const { syllablesOf } = __testing;
    const wave2 = voice([0.2, 0.2, 1, 0.2, 0.2]);
    const v = voicedFrames(wave2, 16000);
    const at = partTimes([1, 1, 1, 1, 1], v, wave2.length / 16000, [0, 0, 0, 0, 2], syllablesOf(wave2, 16000, v));
    const begins = [0.3, 0.5, 0.7, 1.7, 1.9];
    at.forEach((t: number, i: number) => expect(Math.abs(t - begins[i])).toBeLessThan(0.08));
  });

  // Three words of one syllable each by their vowels, the middle one ten
  // letters long. The voice says the long word in two syllables. The extra
  // syllable goes to the long word, so the last word is not lit early.
  test("a syllable more than the words weigh goes to the longest word", () => {
    const { syllablesOf } = __testing;
    const wave2 = voice([0.15, 0.25, 0.25, 0.15]);
    const v = voicedFrames(wave2, 16000);
    const at = partTimes([1, 1, 1], v, wave2.length / 16000, [0, 0, 2], syllablesOf(wave2, 16000, v), [2, 10, 2]);
    const begins = [0.3, 0.45, 0.95];
    at.forEach((t: number, i: number) => expect(Math.abs(t - begins[i])).toBeLessThan(0.08));
  });

  // "Fine. [laughs] So then we go." The laugh is three short syllables,
  // then a pause. A tag's weight says nothing of how long a laugh goes on,
  // so the word after it starts after the pause, not on the laugh's last
  // syllable.
  test("the word after a laugh starts after the laugh", () => {
    const { syllableTimes } = __testing;
    const peaks = [0.05, 0.55, 0.75, 0.95, 1.45, 1.65, 1.85, 2.05];
    const v: boolean[] = [];
    for (let f = 0; f < 120; f++) v.push(peaks.some((p) => f * 0.02 >= p - 0.04 && f * 0.02 < p + 0.14));
    const starts = peaks.map((p) => p - 0.03);
    const at = syllableTimes([1, 2, 1, 1, 1, 1], v, { peaks, starts }, [2, 0, 0, 0, 0, 2], [4, 0, 2, 4, 2, 2]);
    expect(at[1]).toBeCloseTo(0.52, 5);
    expect(at[2]).toBeCloseTo(1.42, 5);
    expect(at[5]).toBeCloseTo(2.02, 5);
  });

  // One long swell under ten words is not speech, such as a held note, so
  // the words are spread over the voiced time as before.
  test("a clip with far fewer syllables than words is spread by length", () => {
    const { syllablesOf } = __testing;
    const wave2 = voice([2]);
    const v = voicedFrames(wave2, 16000);
    const weights = new Array(10).fill(1);
    const s = syllablesOf(wave2, 16000, v);
    expect(s.peaks.length).toBeLessThan(5);
    expect(partTimes(weights, v, wave2.length / 16000, [], s)).toEqual(partTimes(weights, v, wave2.length / 16000));
  });

  test("a word weighs about its syllables", () => {
    expect(wordWeight("go")).toBe(1);
    expect(wordWeight("tomorrow")).toBe(3);
    expect(wordWeight("stone")).toBe(1);
    expect(wordWeight("...")).toBe(0);
  });
});

describe("the chat's title", () => {
  const { looksLikeDate } = __testing;
  test("the date Lumiverse gives a new chat is told apart from a title someone wrote", () => {
    expect(looksLikeDate("Mar 3, 2026, 4:12:09 PM")).toBe(true);
    expect(looksLikeDate("3 mars 2026, 16:12:09")).toBe(true);
    expect(looksLikeDate("2026/3/3 16:12")).toBe(true);
    expect(looksLikeDate("The lighthouse at 9")).toBe(false);
    expect(looksLikeDate("Winter of 1999")).toBe(false);
  });
});

describe("defaults that change after a release", () => {
  const { movedFor, movedRowMark, MOVED_DEFAULTS, markText } = __testing as any;
  const row = { key: "keepAudio", was: 100, label: "Keep saved audio", why: "the new default keeps more." };
  test("only a reader still on the old value, who has not answered, is told", () => {
    expect(movedFor({ keepAudio: 100 }, "", [row]).length).toBe(1);
    expect(movedFor({ keepAudio: 250 }, "", [row]).length).toBe(0);
    expect(movedFor({ keepAudio: 100 }, movedRowMark(row), [row]).length).toBe(0);
  });
  test("a row with another old value is told again", () => {
    const later = Object.assign({}, row, { was: 250 });
    expect(movedFor({ keepAudio: 250 }, movedRowMark(row), [row, later]).length).toBe(1);
  });
  test("marks are short and change with the text", () => {
    expect(markText("abc")).toBe(markText("abc"));
    expect(markText("abc")).not.toBe(markText("abd"));
  });
  test("every row names a real setting", () => {
    for (const m of MOVED_DEFAULTS) expect(typeof m.label).toBe("string");
  });
  test("the Studio's new look tells a reader on the old one, and leaves one with their own", () => {
    const rows = MOVED_DEFAULTS.filter((m: any) => ["videoWords", "videoMoveSecs", "videoEdges", "videoBacks"].includes(m.key));
    expect(rows.length).toBe(4);
    const old = { videoWords: "light", videoMoveSecs: 0.4, videoEdges: 50, videoBacks: rows.find((m: any) => m.key === "videoBacks").was };
    expect(movedFor(old, "", rows).length).toBe(4);
    const own = { videoWords: "all", videoMoveSecs: 0.8, videoEdges: 10, videoBacks: [{ id: "main", name: "Mine", kind: "color", color: "#203040" }] };
    expect(movedFor(own, "", rows).length).toBe(0);
  });
});

describe("picking a voice for someone new", () => {
  const { voiceGender, describeWords } = __testing as any;
  test("every way a voice list writes gender is understood", () => {
    expect(voiceGender("female")).toBe("female");
    expect(voiceGender("Feminine")).toBe("female");
    expect(voiceGender("male")).toBe("male");
    expect(voiceGender("masculine")).toBe("male");
    expect(voiceGender("nonbinary")).toBe("neutral");
    expect(voiceGender("Neutral")).toBe("neutral");
    expect(voiceGender("")).toBe("");
  });
  test("a description gives the words worth matching", () => {
    expect(Array.from(describeWords("Gravelly, textured voice.")).sort()).toEqual(["gravelly", "textured"]);
  });
  // A list with no gender, such as Fish Audio's: the voice's own words say it.
  test("a voice with no gender in its list gets one from its description and name", () => {
    const { voiceGenderFromWords } = __testing as any;
    expect(voiceGenderFromWords("Young woman, soft and slow")).toBe("female");
    expect(voiceGenderFromWords("Deep male narrator")).toBe("male");
    expect(voiceGenderFromWords("An old man by the fire")).toBe("male");
    expect(voiceGenderFromWords("Mandy")).toBe("");
    expect(voiceGenderFromWords("Friendly narrator")).toBe("");
    expect(voiceGenderFromWords("A man and a woman reading together")).toBe("");
    expect(voiceGenderFromWords("Warm grandmother telling stories")).toBe("female");
    expect(voiceGenderFromWords("Gruff old king")).toBe("male");
    expect(voiceGenderFromWords("温柔女声")).toBe("female");
    expect(voiceGenderFromWords("落ち着いた男性の声")).toBe("male");
    expect(voiceGenderFromWords("밝은 여자 목소리")).toBe("female");
    expect(voiceGenderFromWords("voz de mujer joven")).toBe("female");
    expect(voiceGenderFromWords("Kingsley")).toBe("");
    expect(voiceGenderFromWords("Voix douce, son accent est léger")).toBe("");
    // Tags count too, when the list has them.
    const { voiceGenderOf, voiceLabel } = __testing as any;
    expect(voiceGenderOf({ name: "Lyra", description: "", tags: ["female", "soft"] })).toBe("female");
    expect(voiceGenderOf({ name: "Orrin", tags: ["Male", "young"] })).toBe("male");
    expect(voiceGenderOf({ name: "Lyra" })).toBe("");
    // The list's own answer comes first.
    expect(voiceGenderOf({ name: "Old king", gender: "neutral", tags: ["male"] })).toBe("neutral");
    // Tags that say one and words that say the other are not believed.
    expect(voiceGenderOf({ name: "Halden", description: "A tired old man", tags: ["female"] })).toBe("");
    expect(voiceGenderOf({ name: "Halden", tags: ["male", "female"] })).toBe("");
    expect(voiceLabel({ id: "x1", name: "Halden", tags: ["male"] })).toBe("Halden (male)");
    expect(voiceLabel({ id: "x1", name: "Halden" })).toBe("Halden");
    // Every list's own word for a gender is shown the same way.
    expect(voiceLabel({ id: "Orus", name: "Orus", gender: "masculine" })).toBe("Orus (male)");
    expect(voiceLabel({ id: "Kore", name: "Kore", gender: "feminine" })).toBe("Kore (female)");
    expect(voiceLabel({ id: "x2", name: "Halden", gender: "GENDER_UNSPECIFIED" })).toBe("Halden");
  });
  test("a custom voice's name fits a person when the whole of the shorter name matches", () => {
    const { voiceNameFit } = __testing as any;
    for (const [voice, names, fit] of [
      ["Corin", ["Corin Ashdale"], 1],
      ["Corin Ashdale", ["Corin"], 1],
      ["corin ashdale v2", ["Corin Ashdale"], 2],
      ["Corin (tired)", ["Corin"], 1],
      ["Corin Vale", ["Corin Ashdale"], 0],
      ["Corinne", ["Corin"], 0],
      ["Ashdale", ["Corin Ashdale"], 0],
      ["Ashdale", ["Corin Ashdale", "Ashdale"], 1],
      ["桐島", ["桐島"], 1],
      ["Zo\u00eb", ["Zoe\u0308"], 1],
      ["", ["Corin"], 0],
      ["Corin", ["", ""], 0],
      ["voice_a1b2", ["Corin"], 0],
    ] as [string, string[], number][]) expect([voice, voiceNameFit(voice, names)]).toEqual([voice, fit]);
  });
  test("only a list with custom Gemini voices has headings", () => {
    const { voiceGroup } = __testing as any;
    const mixed = [{ id: "voice_a1", name: "Corin" }, { id: "Kore", name: "Kore" }];
    expect(mixed.map((v) => voiceGroup(v, mixed))).toEqual(["Yours", "Comes with it"]);
    const plain = [{ id: "Kore" }, { id: "Puck" }];
    expect(plain.map((v) => voiceGroup(v, plain))).toEqual(["", ""]);
  });
  test("the common words for a man or a woman count in more languages", () => {
    const { voiceGenderFromWords } = __testing as any;
    for (const t of ["Спокойный женский голос", "صوت امرأة هادئ", "genç kadın sesi", "ciepły kobiecy głos", "warme vrouw", "locutora de radio", "voz feminina calma", "언니 목소리"]) expect(voiceGenderFromWords(t)).toBe("female");
    for (const t of ["Молодой мужской голос", "صوت رجل عميق", "صوت شاب", "tok erkek sesi", "niski męski głos", "mannelijk en rustig", "voz masculina grave", "voce maschile"]) expect(voiceGenderFromWords(t)).toBe("male");
    // A young woman in Arabic, which holds the letters for a young man.
    expect(voiceGenderFromWords("صوت شابة")).toBe("female");
  });
});


describe("Fish delivery tags per sentence", () => {
  const { perSentence, textFor, ENGINES } = __testing as any;
  const fish = ENGINES.fish;

  test("the leading delivery tag goes again at each sentence", () => {
    expect(perSentence("[half asleep] The lantern is out. Stay close to the wall.")).toBe("[half asleep] The lantern is out. [half asleep] Stay close to the wall.");
    // The example in docs/engines.md.
    expect(perSentence("[half asleep] The lantern is out. Stay close.")).toBe("[half asleep] The lantern is out. [half asleep] Stay close.");
  });

  test("a sound or a pause is never repeated", () => {
    expect(perSentence("[sighs] Fine. We go at dawn.")).toBe("[sighs] Fine. We go at dawn.");
    expect(perSentence("[weary] [sighs] Fine. We go at dawn.")).toBe("[weary] [sighs] Fine. [weary] We go at dawn.");
  });

  test("a sentence with its own delivery tag starts a new one", () => {
    expect(perSentence("[cheerful] Morning, Orrin. [worried] Where is Wren? She was here.")).toBe("[cheerful] Morning, Orrin. [worried] Where is Wren? [worried] She was here.");
  });

  test("a title with a period is not the end of a sentence", () => {
    expect(perSentence("[tense] Ask Dr. Pell first. Then wait.")).toBe("[tense] Ask Dr. Pell first. [tense] Then wait.");
  });

  test("one sentence, or no tag, is left as it is", () => {
    expect(perSentence("[calm] Sit down.")).toBe("[calm] Sit down.");
    expect(perSentence("Sit down. Now.")).toBe("Sit down. Now.");
  });

  test("only Fish Audio repeats tags", () => {
    expect(textFor({ text: "[hushed] Go. Now." }, fish)).toBe("[hushed] Go. [hushed] Now.");
    expect(textFor({ text: "[hushed] Go. Now." }, ENGINES.eleven_v3)).toBe("[hushed] Go. Now.");
  });
});

describe("Even out voice levels", () => {
  const { clipLevel, levelGain, voicedFrames } = __testing as any;
  const tone = (amp: number, secs: number, rate = 8000) => Array.from({ length: Math.round(secs * rate) }, (_, k) => amp * Math.sin((2 * Math.PI * 220 * k) / rate));

  test("the level counts only voiced frames", () => {
    const rate = 8000;
    const spoken = tone(0.5, 0.5, rate);
    const withSilence = [...new Array(rate).fill(0), ...spoken, ...new Array(rate).fill(0)];
    const a = clipLevel(spoken, rate, voicedFrames(spoken, rate));
    const b = clipLevel(withSilence, rate, voicedFrames(withSilence, rate));
    expect(Math.abs(a - b)).toBeLessThan(0.5);
    // A sine at 0.5 has an RMS of about 0.354, which is -9 dB.
    expect(Math.round(a)).toBe(-9);
  });

  test("silence has no level", () => {
    const quiet = new Array(4000).fill(0);
    expect(clipLevel(quiet, 8000, voicedFrames(quiet, 8000))).toBe(null);
  });

  test("a louder voice is turned down, by 6 dB at most", () => {
    expect(levelGain(-20, -20)).toBe(1);
    expect(levelGain(-17, -20)).toBe(0.708);
    expect(levelGain(-5, -20)).toBe(0.501);
  });

  test("a quieter voice is never turned up", () => {
    expect(levelGain(-26, -20)).toBe(1);
  });
});

describe("Download audio", () => {
  const { wavBlob } = __testing as any;
  test("a WAV file has the right header and length, in 24 bits", async () => {
    const left = new Float32Array([0, 0.5, -0.5, 1]);
    const right = new Float32Array([0, -0.25, 0.25, -1]);
    const b = wavBlob([left, right], 48000);
    const v = new DataView(await b.arrayBuffer());
    const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
    const s24 = (o: number) => {
      const u = v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getUint8(o + 2) << 16);
      return u & 0x800000 ? u - 0x1000000 : u;
    };
    expect(tag(0)).toBe("RIFF");
    expect(tag(8)).toBe("WAVE");
    expect(v.getUint16(22, true)).toBe(2);
    expect(v.getUint32(24, true)).toBe(48000);
    expect(v.getUint16(34, true)).toBe(24);
    expect(v.getUint32(28, true)).toBe(48000 * 2 * 3);
    expect(v.getUint32(40, true)).toBe(4 * 2 * 3);
    expect(s24(44 + 6)).toBe(4194304);
    expect(s24(44 + 21)).toBe(-8388608);
    expect(s24(44 + 9)).toBe(-2097152);
    expect(s24(44 + 12)).toBe(-4194304);
    expect(b.type).toBe("audio/wav");
  });
});

describe("color codes for the color editor", () => {
  test("a code is taken with or without the #, and in the short form", () => {
    expect(colorCode("#FF0040")).toBe("#ff0040");
    expect(colorCode("ff0040")).toBe("#ff0040");
    expect(colorCode("#0f8")).toBe("#00ff88");
    expect(colorCode("#ff004")).toBe(null);
    expect(colorCode("teal")).toBe(null);
  });
  test("hue, saturation and lightness go there and back", () => {
    for (const hex of ["#ff0040", "#3a7bd5", "#808080", "#000000", "#ffffff", "#9370db"]) {
      const { h, s, l } = hexHsl(hex);
      const back = hslHex(h, s, l);
      const diff = [1, 3, 5].map((i) => Math.abs(parseInt(back.slice(i, i + 2), 16) - parseInt(hex.slice(i, i + 2), 16)));
      expect(Math.max(...diff)).toBeLessThanOrEqual(3);
    }
  });
  test("a color the browser computed is read as a code", () => {
    expect(computedHex("rgb(147, 112, 219)")).toBe("#9370db");
    expect(computedHex("rgba(10 20 30 / 0.5)")).toBe("#0a141e");
    expect(computedHex("hsl(0 0% 0%)")).toBe(null);
  });
});

describe("keys to pause and play", () => {
  const { keyCombo, PAUSE_KEY_DEFAULT } = __testing;

  test("a key is read by its place, so Option+P on a Mac is still P", () => {
    expect(keyCombo({ code: "KeyP", key: "π", altKey: true })).toBe("Alt+P");
    expect(PAUSE_KEY_DEFAULT).toBe("Alt+P");
  });

  test("the keys held with it are named in one order", () => {
    expect(keyCombo({ code: "KeyK", ctrlKey: true, shiftKey: true })).toBe("Ctrl+Shift+K");
    expect(keyCombo({ code: "Digit5", metaKey: true })).toBe("Cmd+5");
    expect(keyCombo({ code: "F8", ctrlKey: true, altKey: true })).toBe("Ctrl+Alt+F8");
  });

  test("a key with no Ctrl, Alt or Cmd is not taken, so typing is never caught", () => {
    expect(keyCombo({ code: "KeyP" })).toBe("");
    expect(keyCombo({ code: "KeyP", shiftKey: true })).toBe("");
  });

  test("holding only Ctrl, Alt, Shift or Cmd is not a whole set of keys yet", () => {
    expect(keyCombo({ code: "AltLeft", altKey: true })).toBe("");
    expect(keyCombo({ code: "ControlRight", ctrlKey: true })).toBe("");
    expect(keyCombo({ code: "MetaLeft", metaKey: true })).toBe("");
  });
});

describe("sorting the cast", () => {
  const { sortCast } = __testing;
  const cast = [
    { name: "ilsa", kind: "npc", gender: "unknown" },
    { name: "Narrator", kind: "narrator", gender: "unknown" },
    { name: "Bram", kind: "character", gender: "male" },
    { name: "Corrie", kind: "persona", gender: "female" },
    { name: "Tamsin 10", kind: "character", gender: "nonbinary" },
    { name: "Tamsin 9", kind: "npc", gender: "female" },
  ];
  const names = (how: string) => sortCast(cast, how).map((m: any) => m.name);

  test("by kind: the narrator, personas, characters, then NPCs, ties kept in order", () => {
    expect(names("kind")).toEqual(["Narrator", "Corrie", "Bram", "Tamsin 10", "ilsa", "Tamsin 9"]);
  });
  test("A to Z ignores capitals and reads numbers as numbers", () => {
    expect(names("az")).toEqual(["Bram", "Corrie", "ilsa", "Narrator", "Tamsin 9", "Tamsin 10"]);
  });
  test("Z to A is the other way round", () => {
    expect(names("za")).toEqual(["Tamsin 10", "Tamsin 9", "Narrator", "ilsa", "Corrie", "Bram"]);
  });
  test("by voice type: female, male, neutral, then any, A to Z inside each", () => {
    expect(names("voice")).toEqual(["Corrie", "Tamsin 9", "Bram", "Tamsin 10", "ilsa", "Narrator"]);
  });
  test("my own order leaves the cast as it is, and the cast itself is never changed", () => {
    expect(names("own")).toEqual(cast.map((m) => m.name));
    sortCast(cast, "az");
    expect(cast[0].name).toBe("ilsa");
  });
});

describe("what Gemini is told about how a line is said", () => {
  const { geminiStyle } = __testing;
  test("the person's Gemini style comes first, then the line's own note", () => {
    expect(geminiStyle("Warm and unhurried, with a light Southern accent.", "quiet and hurt")).toBe("Warm and unhurried, with a light Southern accent. This line: quiet and hurt");
  });
  test("either one alone is sent as it is", () => {
    expect(geminiStyle("calm and dry", "")).toBe("calm and dry");
    expect(geminiStyle("", "quiet and hurt")).toBe("quiet and hurt");
    expect(geminiStyle("  ", "  ")).toBe("");
  });
});

describe("Hide words", () => {
  const { hideList, hiddenWords, plainWord } = __testing as any;
  test("a word is matched with its marks and a final 's taken off", () => {
    expect(plainWord("Ilse's,")).toBe("ilse");
    expect(plainWord("“Ilse’s")).toBe("ilse");
    expect(plainWord("lamp.")).toBe("lamp");
  });
  test("the example in docs/studio.md", () => {
    const list = hideList("Ilse\nCorvin Ashby");
    const line = "Pass me the lamp, Ilse. Ilse's hands are steadier than mine.".split(" ");
    expect(hiddenWords(line, list)).toEqual([false, false, false, false, true, true, false, false, false, false, false]);
  });
  test("a name of two words is hidden only where both are said together", () => {
    const list = hideList("Corvin Ashby");
    expect(hiddenWords("Ask Corvin about it.".split(" "), list)).toEqual([false, false, false, false]);
    expect(hiddenWords("Corvin Ashby waved.".split(" "), list)).toEqual([true, true, false]);
  });
  test("a straight apostrophe and a curly one are the same", () => {
    expect(hiddenWords(["O\u2019Dell\u2019s", "Odell"], hideList("O'Dell"))).toEqual([true, false]);
  });
  test("in writing without spaces, the words up to the next space are hidden", () => {
    expect(hiddenWords(["\u6628\u65e5\u7d05\u8449\u306f\u7b11\u3063\u305f\u3002", "\u96e8\u3060\u3002"], hideList("\u7d05\u8449"))).toEqual([true, false]);
  });
  test("an empty list hides nothing", () => {
    expect(hiddenWords(["Ilse"], hideList("\n  \n"))).toEqual([false]);
  });
});

describe("Download audio, odd lengths", () => {
  const { wavBlob } = __testing as any;
  test("a data chunk of an odd length is followed by one zero byte", async () => {
    const b = wavBlob([new Float32Array([0.25])], 48000);
    const v = new DataView(await b.arrayBuffer());
    expect(v.getUint32(40, true)).toBe(3);
    expect(b.size).toBe(44 + 3 + 1);
    expect(v.getUint32(4, true)).toBe(36 + 3 + 1);
    expect(v.getUint8(47)).toBe(0);
  });
});

describe("the mood of a line, for a mood picture", () => {
  const { feelingOf, BUILT_IN_MOODS } = __testing;
  test("the mood whose words its tags and note name most is used", () => {
    expect(feelingOf({ tags: ["angrily"], text: "[angrily] Give the map back." }, "calm")).toBe("angry");
    expect(feelingOf({ tags: [], style: "teasing, with a grin" }, "")).toBe("playful");
    // A tie goes to the mood higher in the list.
    expect(feelingOf({ tags: ["softly", "tearfully"], text: "[softly] [tearfully] Stay." }, "")).toBe("sad");
  });
  test("with no word matched, the first mood whose words hold the scene's mood", () => {
    expect(feelingOf({ tags: [], text: "The rain had stopped." }, "scary")).toBe("scared");
    expect(feelingOf({ tags: [], text: "The rain had stopped." }, "tense")).toBe("nervousness");
    // A calm or cozy scene uses the main picture.
    expect(feelingOf({ tags: [], text: "The rain had stopped." }, "cozy")).toBe("");
    expect(feelingOf({ tags: [], text: "The rain had stopped." }, "")).toBe("");
  });
  test("words are matched whole", () => {
    expect(feelingOf({ tags: ["flatter"], text: "" }, "")).toBe("");
    expect(feelingOf({ tags: ["flatly"], text: "" }, "")).toBe("annoyance");
  });
  test("a stern, caring, smug, relieved, deflated or sneering line has a mood of its own", () => {
    expect(feelingOf({ tags: ["sternly"], text: "" }, "")).toBe("serious");
    expect(feelingOf({ tags: [], style: "gravely, then firmly", text: "" }, "")).toBe("serious");
    expect(feelingOf({ tags: ["comfortingly"], text: "" }, "")).toBe("concern");
    expect(feelingOf({ tags: ["smugly"], text: "" }, "")).toBe("pride");
    expect(feelingOf({ tags: ["relieved"], text: "" }, "")).toBe("relief");
    expect(feelingOf({ tags: ["deflated"], text: "" }, "")).toBe("disappointment");
    expect(feelingOf({ tags: ["sneering"], text: "" }, "")).toBe("disgust");
  });
  test("a suspicious or wary line is suspicion, and a nervous one is still nervousness", () => {
    expect(feelingOf({ tags: ["suspiciously"], text: "" }, "")).toBe("suspicion");
    expect(feelingOf({ tags: [], style: "warily, eyes narrowed", text: "" }, "")).toBe("suspicion");
    expect(feelingOf({ tags: [], text: "[skeptically] Says who?" }, "")).toBe("suspicion");
    expect(feelingOf({ tags: ["nervously"], text: "" }, "")).toBe("nervousness");
  });
  test("a mood finds a character's expression by its name, its id or one of its words, without case", () => {
    const { expressionLabel } = __testing as any;
    const mood = (id: string) => BUILT_IN_MOODS.find((m: any) => m.id === id);
    expect(expressionLabel(mood("angry"), ["neutral", "Anger"])).toBe("Anger");
    expect(expressionLabel(mood("happy"), ["happy", "joy"])).toBe("joy");
    expect(expressionLabel(mood("suspicion"), ["neutral", "suspicious"])).toBe("suspicious");
    expect(expressionLabel(mood("concern"), ["caring"])).toBe("caring");
    expect(expressionLabel(mood("scared"), ["neutral", "joy"])).toBe("");
    expect(expressionLabel(undefined, ["joy"])).toBe("");
  });
  test("a speaker is matched to a character by whole name, or by a first name only one character has", () => {
    const { characterNamed } = __testing as any;
    const chars = [{ id: "c1", name: "Odile Varga" }, { id: "c2", name: "Bram Okafor" }, { id: "c3", name: "Bram Lisle" }];
    expect(characterNamed(["odile varga"], chars).id).toBe("c1");
    expect(characterNamed(["Odile"], chars).id).toBe("c1");
    expect(characterNamed(["Bram"], chars)).toBe(null);
    expect(characterNamed(["Bram", "Bram Lisle"], chars).id).toBe("c3");
    expect(characterNamed(["Narrator"], chars)).toBe(null);
    expect(characterNamed([""], chars)).toBe(null);
  });
  test("a list of your own is used in its own order", () => {
    const mine = [{ id: "m1", name: "Smug", words: ["smugly", "smirks"] }, { id: "playful", name: "Playful", words: ["smirks", "teasing"] }];
    expect(feelingOf({ tags: ["smirks"], text: "" }, "", mine)).toBe("m1");
    expect(feelingOf({ tags: ["teasing"], text: "" }, "", mine)).toBe("playful");
    expect(feelingOf({ tags: ["angrily"], text: "" }, "", mine)).toBe("");
  });
  test("every built-in mood has words, no word is in two, and the scene moods are in them", () => {
    for (const m of BUILT_IN_MOODS) expect(m.words.length).toBeGreaterThan(5);
    const all = BUILT_IN_MOODS.flatMap((m) => m.words);
    expect(new Set(all).size).toBe(all.length);
    for (const mood of ["happy", "playful", "romantic", "sad", "tense", "scary", "mysterious"]) expect(all).toContain(mood);
    // These use the main picture, which is the one for no mood.
    for (const mood of ["calm", "cozy", "action"]) expect(all).not.toContain(mood);
  });
  test("the built-in moods are the common emotions, and the ones carried over keep their ids", () => {
    expect(BUILT_IN_MOODS.map((m: any) => m.name)).toEqual(["Joy", "Amusement", "Love", "Desire", "Pride", "Relief", "Embarrassment", "Surprise", "Curiosity", "Confusion", "Suspicion", "Serious", "Concern", "Disappointment", "Annoyance", "Disgust", "Anger", "Sadness", "Fear", "Nervousness"]);
    const id = (name: string) => BUILT_IN_MOODS.find((m: any) => m.name === name).id;
    expect([id("Joy"), id("Amusement"), id("Love"), id("Anger"), id("Sadness"), id("Fear")]).toEqual(["happy", "playful", "romantic", "angry", "sad", "scared"]);
  });
});

describe("the templates mark", () => {
  const { markOfTemplates, templateMarksBefore, revealPart } = __testing as any;
  const base = [
    { id: "lantern", look: { videoInk: "#ffffff" }, back: { color: "#101010" } },
    { id: "harbor", look: { videoInk: "#eeeeee" }, back: { color: "#202020" } },
  ];
  test("a mark saved before templates were only added is still counted as seen", () => {
    const old = markOfTemplates(base);
    const now = base.concat([{ id: "orchard", look: { videoInk: "#dddddd" }, back: { color: "#303030" }, added: "1.12.0" } as any]);
    expect(markOfTemplates(now)).not.toBe(old);
    expect(templateMarksBefore(now)).toContain(old);
  });
  test("a mark saved before a template that was there changed is not", () => {
    const old = markOfTemplates(base);
    const changed = [{ ...base[0], look: { videoInk: "#000000" } }, base[1], { id: "orchard", look: {}, back: {}, added: "1.12.0" } as any];
    expect(templateMarksBefore(changed)).not.toContain(old);
  });
  test("Appear and Light up bring a word in over a short fade, not between two frames", () => {
    const { wordShown } = __testing as any;
    expect(wordShown("appear", -1)).toBe(0);
    const mid = wordShown("appear", 0.06);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
    expect(wordShown("appear", 0.2)).toBe(1);
    expect(wordShown("light", -1)).toBeCloseTo(0.45);
    const lit = wordShown("light", 0.06);
    expect(lit).toBeGreaterThan(0.5);
    expect(lit).toBeLessThan(0.95);
    expect(wordShown("light", 0.2)).toBe(1);
    expect(wordShown("fade", 0.35)).toBe(1);
    expect(wordShown("all", -1)).toBe(1);
  });
  test("a reveal shows whole letters, and the next one partway into its fade", () => {
    expect(revealPart("ember", 2.25)).toEqual({ text: "em", tail: "b", tailA: 0.25 });
    expect(revealPart("ember", 5)).toEqual({ text: "ember", tail: "", tailA: 0 });
    expect(revealPart("ember", 0.5)).toEqual({ text: "", tail: "e", tailA: 0.5 });
  });
});

describe("templates", () => {
  test("every template gives a value for every look setting, so nothing is left from the look before", () => {
    const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
    const look = (src.match(/const LOOK_KEYS = \[([\s\S]*?)\];/) as RegExpMatchArray)[1].match(/'(\w+)'/g)!.map((x) => x.slice(1, -1));
    const want = look.filter((k) => k !== "videoByline" && k !== "videoMarks" && k !== "videoStickers" && k !== "videoAnimsOwn" && k !== "videoReveals" && k !== "videoShape"
      // Every template opens with the default fade, which templateLook fills
      // in, so the templates and their mark stay as they were.
      && k !== "videoFadeIn").concat(["studioMusic"]).sort();
    const found = [...src.matchAll(/\n      id: '([a-z]+)',\n[^\n]*\n[^\n]*\n      look: (\{[\s\S]*?\n      \}),\n/g)];
    expect(found.length).toBeGreaterThanOrEqual(8);
    for (const m of found) {
      const keys = Object.keys(new Function("return " + m[2])()).sort();
      expect({ id: m[1], keys }).toEqual({ id: m[1], keys: want });
    }
  });
});

describe("scene moods", () => {
  test("the panel's built-in scene moods are the same as the backend's", () => {
    const list = (file: string) => {
      const src = readFileSync(join(import.meta.dir, "..", "src", file), "utf8");
      const m = src.match(/const BUILT_IN_SCENE_MOODS: SceneMood\[\] = (\[[\s\S]*?\n\]);/);
      expect(m).toBeTruthy();
      return vm.runInNewContext("(" + (m as RegExpMatchArray)[1] + ")");
    };
    const front = list("frontend.ts");
    expect(front.length).toBe(10);
    expect(JSON.stringify(front)).toBe(JSON.stringify(list("backend.ts")));
  });
});

describe("animations", () => {
  const { bezier, animAt, BUILT_IN_ANIMS, ANIM_PLACES, EASES } = __testing as any;
  test("the easing curves start at 0, end at 1, and Even is a straight line", () => {
    for (const e of EASES) {
      expect(bezier(e.curve, 0)).toBeCloseTo(0, 3);
      expect(bezier(e.curve, 1)).toBeCloseTo(1, 3);
    }
    expect(bezier([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 3);
  });
  test("each built-in comes in to rest and leaves from rest, with unique ids and no change in brightness", () => {
    const ids = BUILT_IN_ANIMS.map((a: any) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of BUILT_IN_ANIMS) {
      const end = animAt(a, "in", 1);
      const start = animAt(a, "out", 0);
      for (const s of [end, start]) {
        expect(s.x).toBeCloseTo(0, 3);
        expect(s.y).toBeCloseTo(0, 3);
        expect(s.s).toBeCloseTo(100, 3);
        expect(s.b).toBeCloseTo(0, 3);
        expect(s.l).toBe(100);
      }
      expect(end.o).toBeCloseTo(1, 3);
    }
    const rise = BUILT_IN_ANIMS.find((a: any) => a.id === "rise");
    expect(animAt(rise, "in", 0)).toMatchObject({ o: 0, y: 24 });
    expect(animAt(rise, "out", 1)).toMatchObject({ o: 0, y: -24 });
  });
  test("there are eleven places, five of text and six of the frame", () => {
    expect(ANIM_PLACES.length).toBe(11);
    expect(ANIM_PLACES.filter((p: any) => p.kind === "text").length).toBe(5);
  });
});

describe("templates and animations", () => {
  test("a template uses only built-in animations, and never one that flashes", () => {
    const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
    const { BUILT_IN_ANIMS } = __testing as any;
    const calm = new Set(BUILT_IN_ANIMS.filter((a: any) => !a.flash).map((a: any) => a.id));
    const block = src.slice(src.indexOf("  const TEMPLATES: Template[] = ["), src.indexOf("\n  ];\n", src.indexOf("  const TEMPLATES: Template[] = [")));
    const used = [...block.matchAll(/videoAnims: \{([^\n]*?)\},\s/g)].flatMap((m) => [...m[1].matchAll(/id: '([^']+)'/g)].map((x) => x[1]));
    expect(used.length).toBeGreaterThan(10);
    for (const id of used) expect(calm.has(id)).toBe(true);
  });
});

describe("built-in animation ids", () => {
  test("the backend keeps exactly the panel's built-in animations", () => {
    const { BUILT_IN_ANIMS } = __testing as any;
    const src = readFileSync(new URL("../src/backend.ts", import.meta.url), "utf8");
    const back = JSON.parse((src.match(/const BUILT_IN_ANIM_IDS = (\[[^\]]*\]);/) as RegExpMatchArray)[1].replace(/'/g, '"'));
    expect(back.slice().sort()).toEqual(BUILT_IN_ANIMS.map((a: any) => a.id).sort());
  });
});

// A connection that goes to another host than its service's own is named
// as a proxy, since a proxy can drop settings on the way.
describe("proxyNote", () => {
  const { proxyNote } = __testing as any;
  test("a direct connection, or one with no address, has none", () => {
    expect(proxyNote({ provider: "fish_audio", api_url: "" })).toBe("");
    expect(proxyNote({ provider: "fish_audio", api_url: "https://api.fish.audio/v1" })).toBe("");
    expect(proxyNote({ provider: "elevenlabs", api_url: "https://api.eu.residency.elevenlabs.io" })).toBe("");
    expect(proxyNote({ provider: "google_tts", api_url: "https://generativelanguage.googleapis.com/v1beta" })).toBe("");
  });
  test("another host is named as a proxy", () => {
    expect(proxyNote({ provider: "fish_audio", api_url: "https://relay.example.net/fish" })).toBe(
      "This connection goes through relay.example.net, not straight to Fish Audio. A proxy may drop some settings, so if a voice sounds off, compare it on a direct connection.",
    );
    expect(proxyNote({ provider: "elevenlabs", api_url: "https://notelevenlabs.io.example.com" })).toContain("goes through notelevenlabs.io.example.com");
  });
  test("a server of the reader's own is not a proxy", () => {
    expect(proxyNote({ provider: "openai_tts", api_url: "http://192.0.2.10:8004/v1" })).toBe("");
    expect(proxyNote({ provider: "openvox_tts", api_url: "http://localhost:7860" })).toBe("");
  });
});


describe("a line with far too little voice for its words", () => {
  const { spokenWords, tooShort } = __testing;
  test("words are counted with the tags left out", () => {
    expect(spokenWords("[softly] Mira turns the lamp down, <whisper> and waits by the door.")).toBe(10);
    expect(spokenWords("[sighs] ...")).toBe(0);
  });
  test("a long line with almost no voice is too short", () => {
    expect(tooShort(24, 0.3)).toBe(true);
    expect(tooShort(24, 2)).toBe(true);
  });
  test("a fast line said in full is not", () => {
    expect(tooShort(24, 2.5)).toBe(false);
    expect(tooShort(24, 9)).toBe(false);
  });
  test("a short line counts only with no voice at all", () => {
    expect(tooShort(5, 0)).toBe(true);
    expect(tooShort(1, 0)).toBe(true);
    expect(tooShort(5, 0.1)).toBe(false);
    expect(tooShort(1, 0.1)).toBe(false);
    expect(tooShort(0, 0)).toBe(false);
  });
});

describe("a take that starts with a long silence", () => {
  const { lateStart } = __testing;
  const take = (quiet: number, voice = 50) => new Array(Math.round(quiet * 50)).fill(false).concat(new Array(voice).fill(true));
  test("a second or more before the first word counts", () => {
    expect(lateStart(take(1.5), "Hush. Keep rowing.", "")).toBe(1.5);
    expect(lateStart(take(0.9), "Hush. Keep rowing.", "")).toBe(0);
    expect(lateStart(new Array(100).fill(false), "Hush.", "")).toBe(0);
  });
  test("a silence the line asks for does not", () => {
    for (const text of ["[sighs] Keep rowing.", "<breath> Keep rowing.", "...Keep rowing.", "\u2026Keep rowing.", '"\u2014keep rowing."']) expect([text, lateStart(take(1.5), text, "")]).toEqual([text, 0]);
    for (const how of ["a long pause first", "takes a beat, then flat", "silence, then quick", "a slow breath before it"]) expect([how, lateStart(take(1.5), "Keep rowing.", how)]).toEqual([how, 0]);
    expect(lateStart(take(1.5), "Keep rowing.", "flat and fast")).toBe(1.5);
  });
});

describe("words pinned to the pauses at punctuation", () => {
  const { partTimes, phraseEnd } = __testing;
  test("a word ending a sentence or a phrase is marked", () => {
    expect(["dusk.", "Wait!", "Why?”", "fine,", "so;", "this:", "(aside)", "word"].map(phraseEnd)).toEqual([2, 2, 2, 1, 1, 1, 1, 0]);
  });
  test("the phrase after a comma starts when the pause ends", () => {
    // "Rook waited, then the lantern went out": 2 words, a pause, 5 words.
    // The first phrase is short, so by weight alone "then" would start
    // late, in the middle of the second phrase's sound.
    const voiced = [...new Array(20).fill(true), ...new Array(30).fill(false), ...new Array(80).fill(true)];
    const weights = [1, 1, 1, 1, 1, 1, 1];
    const ends = [0, 1, 0, 0, 0, 0, 0];
    const plain = partTimes(weights, voiced, 2.6);
    const pinned = partTimes(weights, voiced, 2.6, ends);
    expect(plain[2]).not.toBeCloseTo(1.0, 1);
    expect(pinned[2]).toBeCloseTo(1.0, 5);
    expect(pinned[0]).toBe(0);
  });
  test("a pause far from where the end is expected is not used", () => {
    // One comma near the start, and the only pause near the end.
    const voiced = [...new Array(90).fill(true), ...new Array(20).fill(false), ...new Array(10).fill(true)];
    const weights = new Array(10).fill(1);
    const ends = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(partTimes(weights, voiced, 2.4, ends)).toEqual(partTimes(weights, voiced, 2.4));
  });
  test("with no voiced frames the words are spread over the clip", () => {
    expect(partTimes([1, 1], [], 2, [1, 0])).toEqual([0, 1]);
  });
});

describe("a comma said with no pause", () => {
  const { partTimes, wordWeight, phraseEnd } = __testing;
  test("does not take the pause after the sentence end, so no phrase starts a pause early", () => {
    const text = "Wren is not asking them, honestly. Pell keeps humming old songs and Dace keeps tapping the table by the door. You owe me, friend.";
    const words = text.split(/\s+/);
    const w = words.map(wordWeight);
    const ends = words.map(phraseEnd);
    // The first sentence is said slowly, with no pause at its comma. The
    // second has a short stop in the middle. Each full stop has a pause.
    const voiced: boolean[] = new Array(10).fill(false);
    const starts: number[] = [];
    words.forEach((_, i) => {
      starts.push(voiced.length * 0.02);
      voiced.push(...new Array(Math.round(w[i] * (i < 6 ? 11 : 6))).fill(true));
      if (words[i] === "songs") voiced.push(...new Array(9).fill(false));
      if (ends[i] === 2) voiced.push(...new Array(25).fill(false));
    });
    const t = partTimes(w, voiced, voiced.length * 0.02, ends);
    // Each sentence's first word starts when the pause before it ends.
    for (const word of ["Pell", "You"]) {
      const i = words.indexOf(word);
      expect(Math.abs(t[i] - starts[i])).toBeLessThan(0.05);
    }
  });
});

describe("a comma said with a clear pause", () => {
  const { partTimes } = __testing;
  test("is paired with it, so the next phrase starts when the voice does", () => {
    // The on and off pattern of a real narrator line, in 20 ms frames,
    // starting with quiet: a quick first phrase with short stops in it, a
    // clear pause at its comma, a second comma with a pause, then the rest.
    // The weights are of 15 words, with a comma after the 5th and the 8th.
    const runs = [41, 30, 10, 7, 5, 1, 7, 2, 39, 36, 8, 12, 27, 17, 11, 21, 9, 18, 9, 38];
    const voiced: boolean[] = [];
    runs.forEach((n, k) => voiced.push(...new Array(n).fill(k % 2 === 1)));
    const weights = [1, 3, 1, 1, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 1];
    const ends = [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2];
    const t = partTimes(weights, voiced, voiced.length * 0.02, ends);
    // The 6th word starts when the voice comes back after the first comma's
    // pause, and the 9th after the second's.
    const back = (pause: number) => runs.slice(0, pause + 1).reduce((a, b) => a + b, 0) * 0.02;
    expect(Math.abs(t[5] - back(8))).toBeLessThan(0.05);
    expect(Math.abs(t[8] - back(12))).toBeLessThan(0.05);
  });
});

describe("an error from the voice service", () => {
  const { readTrouble, bodyWords } = __testing as any;
  test("is said in full, to its last word", async () => {
    const long = "The quota notice goes on. ".repeat(30) + "To check your use, open the dashboard.";
    const res = new Response(JSON.stringify({ error: long }), { status: 429 });
    const got = await readTrouble(res, "Speaking line 1");
    expect(got.why).toContain("To check your use, open the dashboard.");
  });
  test("an answer in HTML is read as its words", () => {
    const page = "<html><head><style>p{color:red}</style><script>var a=1</script></head><body><h1>502 Bad Gateway</h1><p>The relay&nbsp;did not answer.</p></body></html>";
    expect(bodyWords(page)).toBe("502 Bad Gateway The relay did not answer.");
  });
});

describe("pronunciations", () => {
  const { sayList, sayWith } = __testing as any;
  test("a list is read one pair on each line, and a line with no = or an empty side is left out", () => {
    expect(sayList("Ysmere = Iz-meer\nno pair here\n= nothing\nQorvath =\n  Dunmallow   Reach  =  Dun mallow reach ")).toEqual([
      { from: "Ysmere", to: "Iz-meer" },
      { from: "Dunmallow Reach", to: "Dun mallow reach" },
    ]);
  });
  test("whole words are matched, capitals ignored, and tags are left as they are", () => {
    const list = sayList("Ysmere = Iz-meer\nQor = Kor");
    expect(sayWith("[softly] ysmere? YSMERE's lantern, not Ysmerelda. [Ysmere]", [list])).toBe("[softly] Iz-meer? Iz-meer's lantern, not Ysmerelda. [Ysmere]");
    expect(sayWith("Qorvath met Qor at <sigh> the gate.", [list])).toBe("Qorvath met Kor at <sigh> the gate.");
  });
  test("a person's list comes first, a word put in is not changed again, and the longest match wins", () => {
    const mine = sayList("Ysmere = Izzy");
    const all = sayList("Ysmere = Iz-meer\nIzzy = Iz-ee\nYsmere Vale = Iz-meer Vail");
    expect(sayWith("Ysmere waved.", [mine, all])).toBe("Izzy waved.");
    expect(sayWith("Ysmere waved.", [[], all])).toBe("Iz-meer waved.");
    expect(sayWith("Down in Ysmere  Vale.", [[], all])).toBe("Down in Iz-meer Vail.");
    expect(sayWith("A (b) c. A b c.", [sayList("(b) = bee")])).toBe("A bee c. A b c.");
    expect(sayWith("Dr. Pell = no", [sayList("Dr. = Doctor")])).toBe("Doctor Pell = no");
  });
  test("a straight apostrophe and a curly one are the same", () => {
    expect(sayWith("O\u2019Dell and O'Dell.", [sayList("O'Dell = Oh-dell")])).toBe("Oh-dell and Oh-dell.");
    expect(sayWith("O\u2019Dell and O'Dell.", [sayList("O\u2019Dell = Oh-dell")])).toBe("Oh-dell and Oh-dell.");
  });
  test("a word is found in writing without spaces, the longest first", () => {
    const list = sayList("\u7d05\u8449 = \u3053\u3046\u3088\u3046\n\u7d05\u8449\u5c71 = \u3082\u307f\u3058\u3084\u307e\nYsmere = Iz-meer");
    expect(sayWith("\u6628\u65e5\u7d05\u8449\u3092\u898b\u305f\u3002", [list])).toBe("\u6628\u65e5\u3053\u3046\u3088\u3046\u3092\u898b\u305f\u3002");
    expect(sayWith("\u7d05\u8449\u5c71\u3067\u7d05\u8449\u3002", [list])).toBe("\u3082\u307f\u3058\u3084\u307e\u3067\u3053\u3046\u3088\u3046\u3002");
    expect(sayWith("\u6628\u65e5Ysmere\u306f\u7b11\u3063\u305f\u3002Ysmerelda", [list])).toBe("\u6628\u65e5Iz-meer\u306f\u7b11\u3063\u305f\u3002Ysmerelda");
  });
});

describe("names in Debug info", () => {
  const { namesOut } = __testing as any;
  const roles = [
    { role: "narrator", names: ["Narrator"] },
    { role: "character 1", names: ["Ysolde O'Dell", "Yso"] },
    { role: "character 2", names: ["\u7d05\u8449", "\u8475"] },
    { role: "npc 1", names: ["\uc720\ub098"] },
    { role: "npc 2", names: ["The Ferryman", "Q"] },
  ];
  test("a name is its role, in any case and with either apostrophe", () => {
    expect(namesOut("ysolde o\u2019dell and Yso, not Ysolden.", roles)).toBe("[character 1] and [character 1], not Ysolden.");
    expect(namesOut("The Ferryman has the voice. Q.", roles)).toBe("[npc 2] has the voice. Q.");
  });
  test("one word of a longer name is its role too, with the same capitals", () => {
    expect(namesOut("Ysolde hides it. The Ferryman's boat, Ferryman.", roles)).toBe("[character 1] hides it. [npc 2]'s boat, [npc 2].");
    expect(namesOut("The ferryman waits.", [{ role: "npc 1", names: ["Old Ferryman"] }])).toBe("The ferryman waits.");
  });
  test("a name in Japanese, Chinese or Korean is found with letters beside it", () => {
    expect(namesOut("\u7d05\u8449\u306f\u8475\u3092\u898b\u305f\u3002", roles)).toBe("[character 2]\u306f[character 2]\u3092\u898b\u305f\u3002");
    expect(namesOut("\uc720\ub098\ub294 now has the voice", roles)).toBe("[npc 1]\ub294 now has the voice");
  });
});

describe("your own faces in a line", () => {
  const { wordCount, faceGroups } = __testing as any;
  // A line cut into parts the way the Stage cuts it: tags, and words split at spaces.
  const parts = (t: string) => t.split(/(\[[^\]]*\])/g).filter(Boolean).flatMap((p) => (/^\[/.test(p) ? [{ kind: "tag", text: p }] : p.split(/\s+/).filter(Boolean).map((w) => ({ kind: "word", text: w }))));
  test("words are counted the way the backend counts them", () => {
    expect(wordCount("[softly] Pell's café, well-known!")).toBe(5);
    expect(wordCount("so very funny")).toBe(3);
    expect(wordCount("...")).toBe(0);
  });
  test("the words put in for a face are joined into the face, with the Director's tags and capitals", () => {
    const line = parts("[laughs] Pell grinned VERY smug, then laughed so very funny!");
    const got = faceGroups(line, [{ face: ":3c", at: 2, n: 2 }, { face: "xD", at: 6, n: 3 }]);
    expect(got.map((g: any) => [line.slice(g.from, g.to).map((p: any) => p.text).join(" "), g.face])).toEqual([["VERY smug,", ":3c"], ["so very funny!", "xD"]]);
  });
  test("a face is left as words when the parts do not cover it exactly", () => {
    // A tag between its words.
    expect(faceGroups(parts("Pell grinned very [beat] smug."), [{ face: ":3c", at: 2, n: 2 }])).toEqual([]);
    // Words joined by a dash into one part with the next word.
    expect(faceGroups(parts("Pell grinned very smug\u2014then left."), [{ face: ":3c", at: 2, n: 2 }])).toEqual([]);
    // Nothing to join, or a broken entry.
    expect(faceGroups(parts("Pell grinned."), undefined)).toEqual([]);
    expect(faceGroups(parts("Pell grinned."), [{ face: "", at: 0, n: 1 }, { face: ":3", at: 9, n: 1 }])).toEqual([]);
  });
});

describe("a line's mood, for a voice for each mood", () => {
  const { sceneMoodOf, feelingOf } = __testing as any;
  test("the scene's mood is the last one set on or before the line, in its script", () => {
    const lines = [
      { i: 0, mood: "scary" },
      { i: 1 },
      { i: 2, mood: "cozy" },
      { i: 3 },
    ];
    expect(sceneMoodOf(lines[1], lines)).toBe("scary");
    expect(sceneMoodOf(lines[3], lines)).toBe("cozy");
    expect(sceneMoodOf({ i: 1 }, lines)).toBe("scary");
    expect(sceneMoodOf({ i: 1 }, undefined)).toBe("");
    expect(sceneMoodOf({ i: 0 }, [{ i: 0 }])).toBe("");
  });
  test("a line's own tags come before the scene's mood", () => {
    const lines = [{ i: 0, mood: "scary", tags: [] as string[] }, { i: 1, tags: ["angrily"] }, { i: 2, tags: [] as string[] }];
    expect(feelingOf(lines[1], sceneMoodOf(lines[1], lines))).toBe("angry");
    expect(feelingOf(lines[2], sceneMoodOf(lines[2], lines))).toBe("scared");
  });
});

describe("voices said together", () => {
  const { mixTogether } = __testing as any;
  test("one voice stays as it is, in the middle", () => {
    const [l, r] = mixTogether([new Float32Array([0.5, -0.25])], 1000);
    expect(Array.from(l).map((x: number) => Math.round(x * 1000) / 1000)).toEqual([0.5, -0.25]);
    expect(Array.from(r).map((x: number) => Math.round(x * 1000) / 1000)).toEqual([0.5, -0.25]);
  });
  test("each next voice starts a little later, and the mix never clips", () => {
    const loud = new Float32Array(1000).fill(0.9);
    const [l, r] = mixTogether([loud, loud, loud], 1000);
    // 40 ms apart at 1000 samples a second: the third ends 80 samples later.
    expect(l.length).toBe(1080);
    let peak = 0;
    for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    expect(peak).toBeLessThanOrEqual(0.9500001);
    // The first voice stands to the left and the last to the right.
    expect(l[10]).toBeGreaterThan(r[10]);
    expect(r[1075]).toBeGreaterThan(l[1075]);
  });
});


describe("a sample saved to a file", () => {
  const bytes = (...b: Array<number | string>) => new Uint8Array(b.flatMap((x) => (typeof x === "string" ? x.split("").map((c) => c.charCodeAt(0)) : [x])));
  test("the ending comes from the first bytes, whatever type was sent", () => {
    expect(audioExt(bytes("RIFF"), "audio/mpeg")).toBe("wav");
    expect(audioExt(bytes("OggS"), "")).toBe("ogg");
    expect(audioExt(bytes("fLaC"), "")).toBe("flac");
    expect(audioExt(bytes("ID3", 4), "audio/wav")).toBe("mp3");
    expect(audioExt(bytes(0xff, 0xfb, 0x90, 0x00), "")).toBe("mp3");
  });
  test("bytes it does not know fall back to the type, then to mp3", () => {
    expect(audioExt(bytes(0, 0, 0, 0), "audio/x-wav")).toBe("wav");
    expect(audioExt(bytes(0, 0, 0, 0), "audio/opus")).toBe("ogg");
    expect(audioExt(bytes(0, 0, 0, 0), "audio/mp4")).toBe("m4a");
    expect(audioExt(bytes(0, 0, 0, 0), "")).toBe("mp3");
    expect(audioExt(new Uint8Array(0), "")).toBe("mp3");
  });
  test("a file is saved with the type its name says", () => {
    const t = (type: string, name: string) => typedFor(new Blob(["x"], { type }), name).type;
    expect(t("audio/mpeg", "Tamsin sample.wav")).toBe("audio/wav");
    expect(t("", "Harbor part 2.mp3")).toBe("audio/mpeg");
    expect(t("video/webm", "Harbor.webm")).toBe("video/webm");
    expect(t("audio/webm", "Harbor part 3.webm")).toBe("audio/webm");
    expect(t("", "auto-foley-backup.json")).toMatch(/^application\/json/);
    expect(t("", "Harbor.zip")).toBe("application/zip");
    expect(t("image/png", "notes")).toBe("image/png");
  });
  test("each kind of engine has its own built-in line", () => {
    expect(builtInSample({ tags: "free" })).toContain("[softly]");
    expect(builtInSample({ tags: "list" })).toContain("[sigh]");
    expect(builtInSample({ tags: "none" })).not.toContain("[");
  });
});

describe("a person's picture", () => {
  const { faceHtml } = __testing;
  test("a picture is drawn, escaped", () => {
    expect(faceHtml({ picture: "data:image/png;base64,iVBORw0KGgo=" }, "Wren")).toBe('<img src="data:image/png;base64,iVBORw0KGgo=" alt="">');
  });
  test("a picture with anything after its data is not drawn, so a shared file cannot add to the tag", () => {
    const html = faceHtml({ picture: 'data:image/png;base64,AA" onerror="alert(1)' }, "Wren");
    expect(html).toBe("W");
    expect(html.indexOf("onerror")).toBe(-1);
  });
});

describe("the pause key", () => {
  const { keyTaken } = __testing as any;
  test("keys Lumiverse and the browser use are never taken", () => {
    for (const k of ["Ctrl+K", "Cmd+K", "Ctrl+L", "Ctrl+Shift+L", "Cmd+Shift+K", "Ctrl+Shift+U", "Ctrl+Alt+Shift+U"]) expect(keyTaken(k)).toBe(true);
    for (const k of ["Alt+P", "Alt+K", "Ctrl+U", "Alt+Shift+U", "Ctrl+Shift+P"]) expect(keyTaken(k)).toBe(false);
  });
});

describe("time until Gemini's limits reset", () => {
  const { untilPacificMidnight } = __testing as any;
  test("an ordinary day: 9 pm Pacific is three hours from midnight", () => {
    // July 15 2026, 21:00 in Los Angeles is 04:00 UTC on July 16.
    expect(untilPacificMidnight(Date.UTC(2026, 6, 16, 4, 0, 0))).toBe(3 * 3600 * 1000);
  });
  test("the day the clocks go back has 25 hours", () => {
    // November 1 2026, 00:30 in Los Angeles (PDT) is 07:30 UTC. Midnight on
    // November 2 (PST) is 08:00 UTC, 24.5 hours later.
    expect(untilPacificMidnight(Date.UTC(2026, 10, 1, 7, 30, 0))).toBe(24.5 * 3600 * 1000);
  });
  test("the day the clocks go forward has 23 hours", () => {
    // March 8 2026, 00:30 in Los Angeles (PST) is 08:30 UTC. Midnight on
    // March 9 (PDT) is 07:00 UTC, 22.5 hours later.
    expect(untilPacificMidnight(Date.UTC(2026, 2, 8, 8, 30, 0))).toBe(22.5 * 3600 * 1000);
  });
});

describe("file names", () => {
  const { fileName } = __testing as any;
  test("an accent written after its letter stays in the name", () => {
    expect(fileName("Zoé at the pier")).toBe("Zoé at the pier");
    expect(fileName("नमस्ते दोस्त")).toBe("नमस्ते दोस्त");
  });
  test("marks that are not letters still go", () => {
    expect(fileName('Wren: "Hold on!"')).toBe("Wren Hold on");
  });
});

describe("names in a message, filled in as Lumiverse shows them", () => {
  const { fillShownNames } = __testing;
  test("{{user}} and {{char}} become the names", () => {
    expect(fillShownNames("At dawn, Wren leaned on {{user}} and said nothing to {{char}}.", "Ilse", "Wren")).toBe("At dawn, Wren leaned on Ilse and said nothing to Wren.");
    expect(fillShownNames("{{user}}'s coat hung by the door.", "Ilse", "Wren")).toBe("Ilse's coat hung by the door.");
  });
  test("the other names Lumiverse fills in, and the older forms", () => {
    expect(fillShownNames("{{charName}} waved. {{notChar}} and {{not_char}} waved back. <USER> met <BOT> and <CHAR>.", "Ilse", "Wren")).toBe("Wren waved. Ilse and Ilse waved back. Ilse met Wren and Wren.");
  });
  test("a macro that sets a value is taken out, and others stay", () => {
    expect(fillShownNames("The kettle sang.{{setvar::mood::calm}} {{random::a::b}}", "Ilse", "Wren")).toBe("The kettle sang. {{random::a::b}}");
  });
  test("a <json> block is left as it is", () => {
    expect(fillShownNames('{{user}} nods. <json>{"who":"{{user}}"}</json>', "Ilse", "Wren")).toBe('Ilse nods. <json>{"who":"{{user}}"}</json>');
  });
  test("text with no names is left as it is", () => {
    expect(fillShownNames("Rain on the tin roof.", "Ilse", "Wren")).toBe("Rain on the tin roof.");
  });
});

describe("a number with its unit", () => {
  const { inUnits } = __testing;
  test("one is said in the singular, any other number in the plural", () => {
    expect(inUnits(1, "decibel")).toBe("1 decibel");
    expect(inUnits(6, "decibel")).toBe("6 decibels");
    expect(inUnits(0, "millisecond")).toBe("0 milliseconds");
    expect(inUnits(-1, "decibel")).toBe("-1 decibel");
  });
});

describe("the floating player's words, one span each", () => {
  const { saidWords, stripTags } = __testing as any;
  const shown = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const parts = (html: string) => [...html.matchAll(/data-af-part="(\d+)">([^<]*)</g)].map((m) => m[1] + ":" + m[2]);
  test("shows the same text as before, with tags left out", () => {
    for (const line of [
      "The kettle [sighs], then hissed again.",
      "[laughs] Fine. Have it your way.",
      "Rook counted the coins.\n\nThen he counted them again [pause] … slower.",
      "Wait, what?  Two   spaces & a <tag>.",
      "[whistles]",
    ]) expect(shown(saidWords(line))).toBe(stripTags(line));
  });
  test("each word has the number lineParts gives its part, a tag counting as one", () => {
    expect(parts(saidWords("Go [sighs] home now"))).toEqual(["0:Go", "2:home", "3:now"]);
  });
  test("the words one of your own faces stands for share one part", () => {
    expect(parts(saidWords("Oh no that hurts", [{ face: ":(", at: 1, n: 2 }]))).toEqual(["0:Oh", "1:no", "1:that", "2:hurts"]);
  });
});

describe("how long words stay on screen", () => {
  test("short words stay the least time, and longer ones long enough to read", () => {
    expect(__testing.timeToRead("Saved.", 4000)).toBe(4000);
    expect(__testing.timeToRead("x".repeat(50), 4000)).toBe(5500);
    expect(__testing.timeToRead("x".repeat(150), 6000)).toBe(12500);
  });
});
