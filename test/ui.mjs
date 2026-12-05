// Panel checks that need a real browser.
//
// The drawer is drawn with the reader's theme, which this repository has
// never seen, and on screens from a phone to a laptop. Whether a label is
// readable, and whether the panel fits, are measurements. These drive the
// built dist/frontend.js in headless Chromium against a stub of Lumiverse and
// measure what was painted.
//
//   bun run test:ui
//
// Playwright is not a dependency of this project: the install path is
// "Lumiverse clones the repo", and Playwright pulls a few hundred megabytes of
// browsers. When it is missing, this skips and exits cleanly. CI adds it for
// this run only, and turns a skip into a failure.

import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const root = join(import.meta.dir, "..");

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (_) {
  try {
    ({ chromium } = createRequire(import.meta.url)("playwright"));
  } catch (_) {
    console.log("playwright is not installed, skipping the browser checks.\n  bun add -d playwright && bunx playwright install chromium");
    process.exit(0);
  }
}

const bundle = join(root, "dist", "frontend.js");
if (!existsSync(bundle)) {
  console.error("dist/frontend.js is missing. Run `bun run build` first.");
  process.exit(1);
}
// Each built-in template's look, read from the source, for the checks
// that compare a template's settings or use its transition.
const TEMPLATE_LOOKS = (() => {
  const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
  const out = [];
  for (const m of src.matchAll(/\n      id: '([a-z]+)',\n[^\n]*\n[^\n]*\n      look: (\{[\s\S]*?\n      \}),\n/g)) out.push({ id: m[1], look: new Function("return " + m[2])() });
  return out;
})();
// The player symbols, read from the source, so a check can compare what a
// button draws with the symbol it should have.
const ICONS = (() => {
  const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
  const get = (n) => (src.match(new RegExp("\\nconst " + n + " = '([^']+)';")) || [])[1] || "";
  return { back: get("ICON_BACK"), play: get("ICON_PLAY"), pause: get("ICON_PAUSE"), next: get("ICON_SKIP"), stop: get("ICON_STOP") };
})();
const SOURCE = readFileSync(bundle, "utf8").replace(/^export /gm, "") + "\nwindow.__setup = setup;\n";

// Lumiverse's own page-wide rules, from its reset.css and global.css. Every
// part of the extension sits under these in Lumiverse, so every check does
// too. A rule here can outrank one of the extension's: its slider rules beat a
// selector of one class, and phones get a 16px floor on every text box.
const HOST_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
img,picture,video,canvas,svg{display:block;max-width:100%;-webkit-user-select:none;user-select:none}
input,button,textarea,select{font:inherit;color:inherit}
@media screen and (max-width:600px){input,textarea,select{font-size:max(16px,1em)!important}}
button,a,[role="button"]{-webkit-user-select:none;user-select:none}
button{cursor:pointer;border:none;background:none}
a{color:inherit;text-decoration:none}
ul,ol{list-style:none}
input[type="range"]{-webkit-appearance:none;appearance:none;min-height:44px;background:transparent;cursor:pointer;touch-action:none}
input[type="range"]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:var(--lumiverse-fill-medium,rgba(0,0,0,.15))}
input[type="range"]::-moz-range-track{height:4px;border-radius:2px;background:var(--lumiverse-fill-medium,rgba(0,0,0,.15));border:none}
input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:var(--lumiverse-primary,#8c82ff);border:2px solid var(--lumiverse-bg,#1c1826);box-shadow:0 0 0 1px var(--lumiverse-primary-020,rgba(140,130,255,.2)),0 1px 4px rgba(0,0,0,.3);margin-top:-9px;cursor:pointer}
input[type="range"]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--lumiverse-primary,#8c82ff);border:2px solid var(--lumiverse-bg,#1c1826);box-shadow:0 0 0 1px var(--lumiverse-primary-020,rgba(140,130,255,.2)),0 1px 4px rgba(0,0,0,.3);cursor:pointer}
select{background-color:var(--lumiverse-bg-deep,#0a0812);color:var(--lumiverse-text,rgba(255,255,255,.9))}
select option{background-color:var(--lumiverse-bg-deep,#0a0812);color:var(--lumiverse-text,rgba(255,255,255,.9))}
::-webkit-scrollbar{width:6px;height:6px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--lumiverse-primary-020);border-radius:3px}
:focus-visible{outline:1.5px solid var(--lumiverse-primary-050);outline-offset:2px}
input:focus-visible,textarea:focus-visible,select:focus-visible,[contenteditable]:focus-visible{outline:none;border-color:var(--lumiverse-primary-050)}
`;

// The colors Lumiverse's own theme engine writes, dark and light.
const ENGINE = JSON.parse(readFileSync(join(root, "test", "lumiverse-themes.json"), "utf8"));

// A palette built to break a panel: a light accent and a near-white surface,
// where a label colored by hand instead of by the theme turns invisible.
const HOSTILE = `:root{--lumiverse-primary:hsl(55,90%,75%);--lumiverse-primary-text:hsl(55,60%,30%);--lumiverse-primary-contrast:hsl(55,40%,10%);--lumiverse-primary-010:hsla(55,90%,45%,.12);--lumiverse-primary-020:hsla(55,90%,45%,.22);--lumiverse-bg:#fbfaf2;--lumiverse-bg-elevated:#ffffff;--lumiverse-text:#1d1b10;--lumiverse-text-muted:#57543f;--lumiverse-text-dim:#6b6852;--lumiverse-border:rgba(0,0,0,.18);--lumiverse-warning:hsl(30,80%,32%);--lumiverse-warning-015:hsla(30,80%,45%,.15);--lumiverse-danger:hsl(0,70%,38%);--lumiverse-success:hsl(140,60%,28%)}`;

const THEMES = [
  { name: "dark", css: ENGINE.dark, bg: "var(--lumiverse-bg, #1b1a22)" },
  { name: "light", css: ENGINE.light, bg: "var(--lumiverse-bg, #f6f5fa)" },
  { name: "hostile light", css: HOSTILE, bg: "#fbfaf2" },
];

const SIZES = [
  { name: "phone", width: 390, height: 844, touch: true },
  { name: "laptop", width: 1280, height: 800, touch: false },
];

const TABS = ["stage", "cast", "director", "sounds", "studio", "settings"];

// The stub host. It answers the panel's backend messages and Lumiverse's own
// routes with fixed data, and plays audio with a fake that ends after 40 ms.
const STUB = `
window.__log = [];
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
const listeners = {};
const backendFns = new Set();
const styles = [];
const decorators = [];
window.__sent = [];
window.__settings = {
  enabled: true, ttsConnection: '', autoplay: false, prepareAhead: true, narration: 'read', soundsOn: true, soundStyle: 'both',
  directorOn: true, decisionsOn: true, strength: 'natural', tagsOn: true, breathsOn: true, findSpeakers: true, bigMoments: true,
  makeSounds: true, soundSeconds: 0, voiceVolume: 1, soundVolume: 0.8, prompt: '',
  // Off by default. On here, since most checks press them.
  messageButton: true, barButton: true, extrasMenu: true,
  // The Studio's first tour is marked read, so it does not stand in front of
  // the checks that open the Studio. The tour's own section turns it back.
  studioTourSeen: true,
  cast: [
    { id: 'n', name: 'Narrator', kind: 'narrator', addedBy: 'you', aliases: [], voice: '', voiceName: '', model: '', stability: 0.5, similarity: 0.75, style: 0, speed: 1, note: 'Calm and clear.', gender: 'unknown', muted: false },
    { id: 'a', name: 'Ysolde Marrow-Kestrel of the Lower Quays', kind: 'character', addedBy: 'chat', aliases: ['Ysolde'], voice: 'v1', voiceName: 'Hollow Bell', model: 'eleven_v3', stability: 0.5, similarity: 0.75, style: 0.2, speed: 1, note: 'Dry and low.', gender: 'female', muted: false },
    { id: 'b', name: 'Ferryman', kind: 'npc', addedBy: 'ai', aliases: [], voice: '', voiceName: '', model: '', stability: 0.5, similarity: 0.75, style: 0, speed: 1, note: 'slow and gravelly', gender: 'male', muted: false },
    { id: 'c', name: 'Wyn', kind: 'persona', addedBy: 'chat', aliases: [], voice: '', voiceName: '', model: 'eleven_v4', stability: 0.4, similarity: 0.75, style: 0, speed: 1.1, note: '', gender: 'unknown', muted: false },
  ],
};
const SCRIPT = {
  key: 'k', messageId: 'm1', author: 'Ysolde Marrow-Kestrel of the Lower Quays', directed: true, added: [], sent: 1840, back: 212, counted: true,
  log: ['The Director tagged 2 of 3 lines and added 2 sounds.'],
  lines: [
    { i: 0, kind: 'narration', speaker: 'Narrator', text: 'She set the cup down on the long table by the window.', plain: '', tags: [], inSounds: [], big: false, before: '', after: 'a ceramic cup set down on a wooden table', note: '' },
    { i: 1, kind: 'speech', speaker: 'Ysolde Marrow-Kestrel of the Lower Quays', text: '[flatly] You are late. [sound of a door banging shut upstairs, someone yelling "sorry!"] Again.', plain: '', tags: ['flatly'], inSounds: ['x'], big: true, before: '', after: '', note: '' },
    { i: 2, kind: 'speech', speaker: 'Ferryman', text: 'The tide does not wait for anyone, and neither does the boat that runs on it.', plain: '', tags: [], inSounds: [], big: false, before: '', after: '', note: 'The Director changed the words of this line, so it is read as written.' },
  ],
};
window.__sounds = [
  { id: 'u1', name: 'glass shatter on a very long tile floor in the old kitchen', triggers: ['glass'], source: 'upload', mime: 'audio/mpeg', bytes: 40000, added: 1, uses: 3 },
  { id: 's1', name: 'a ceramic cup set down on a wooden table', triggers: [], source: 'made', mime: 'audio/mpeg', bytes: 12000, added: 2, uses: 1 },
];
function answer(msg) {
  const reply = (m) => setTimeout(() => backendFns.forEach((fn) => fn(Object.assign({ requestId: msg.requestId }, m))), 5);
  switch (msg.type) {
    case 'load':
      // An account whose settings cannot be read, for as many tries as set.
      if (window.__loadFails > 0) { window.__loadFails--; window.__loadAsks = (window.__loadAsks || 0) + 1; return reply({ type: 'failed', of: 'load', readFailed: true, error: 'Auto Foley could not read your settings from your account. Nothing was changed. Reload the page to try again.' }); }
      window.__loadAsks = (window.__loadAsks || 0) + 1;
      return reply({ type: 'state', fresh: window.__fresh !== false, settings: window.__settings, sounds: window.__sounds, hasKey: true, builtInPrompt: '<the_director>\\nYou direct.\\n</the_director>', builtInSkips: '^[ \\\\t]*\\\\|.*\\\\|[ \\\\t]*$\\n【[^】\\\\n]*】', version: '0', decisions: true });
    case 'save': window.__saves = (window.__saves || 0) + 1; window.__hold = msg.hold; window.__settings = msg.settings; return reply({ type: 'saved', ok: true, settings: msg.settings });
    case 'direct': {
      // Each ask's id, so a check can see an ask sent again under its own id.
      window.__directIds = (window.__directIds || []).concat(msg.requestId);
      // An answer lost while the page was put away: nothing comes back, not
      // even the word that the backend is still working.
      if (window.__directLost > 0) { window.__directLost--; return; }
      // A check can hold the answer, and send the note that the Director is
      // being asked, as the backend does when no kept script is found.
      if (window.__directingAt != null) setTimeout(() => backendFns.forEach((fn) => fn({ type: 'directing', messageId: msg.messageId })), window.__directingAt);
      const base = window.__script || SCRIPT;
      let sc = window.__fromKept ? Object.assign({}, base, { fromKept: true }) : base;
      if (window.__fallback) sc = Object.assign({}, sc, { directed: false, fallback: true });
      if (window.__directHold) {
        // A slow Director: the backend says it is still working while it
        // holds the answer, as the real one does every 10 seconds.
        if (window.__workingEvery) {
          const beat = setInterval(() => reply({ type: 'working' }), window.__workingEvery);
          setTimeout(() => clearInterval(beat), window.__directHold);
        }
        return setTimeout(() => reply({ type: 'script', script: sc }), window.__directHold);
      }
      return reply({ type: 'script', script: sc });
    }
    case 'sound': return reply({ type: 'sound', base64: window.__soundB64 || 'AAAA', mime: window.__soundB64 ? 'audio/wav' : 'audio/mpeg' });
    case 'list_connections': return reply({ type: 'connections', list: window.__llmList || [{ id: 'l1', name: 'Fast helper with a very long connection name for testing', model: 'maker/tiny-fast-model' }] });
    case 'list_decision_connections': return reply({ type: 'decision_connections', list: window.__decList || [{ id: 'd1', name: 'Quick', model: 'fast-judge', isDefault: true, hasKey: true }], state: 'ok' });
    case 'key_test': return reply({ type: 'key', hasKey: true, ok: true, text: 'The key works.' });
    case 'key_save': return reply({ type: 'key', which: msg.which || 'eleven', hasKey: true, ok: true, text: 'The key works.' });
    case 'reset_check': return reply({ type: 'reset_check', already: window.__already || [] });
    case 'reset': return reply({ type: 'reset', ok: true, settings: window.__settings, sounds: window.__sounds, hasKey: true });
    case 'check_director': return reply({ type: 'check', ok: true, text: 'The Director answered.' });
    case 'check_decisions': return reply({ type: 'check', ok: true, text: 'Ready.' });
    // The kept audio, as the backend keeps it: by fingerprint.
    case 'sound_link': window.__sounds = window.__sounds.concat([{ id: 'l9', name: msg.name || 'a linked sound', triggers: [], source: 'link', url: msg.url, mime: 'audio/mpeg', bytes: 0, added: 9, uses: 0 }]); reply({ type: 'uploaded', ok: true }); return reply({ type: 'sounds', sounds: window.__sounds });
    case 'skip_check': return reply({ type: 'skip_check', bad: /\(a\+\)\+/.test(msg.text) ? ['(a+)+ (a repeat inside a repeat)'] : [], count: 2 });
    case 'clip_get': {
      const c = (window.__clips || {})[msg.sig];
      const r = c ? { type: 'clip', found: true, base64: c.base64, mime: c.mime } : { type: 'clip', found: false };
      // A slow account, for the checks on Getting ready. The most read at
      // once is kept, to see the lines are read side by side.
      if (!window.__clipGetMs) return reply(r);
      window.__clipGetNow = (window.__clipGetNow || 0) + 1;
      window.__clipGetMost = Math.max(window.__clipGetMost || 0, window.__clipGetNow);
      return setTimeout(() => { window.__clipGetNow--; reply(r); }, window.__clipGetMs);
    }
    case 'clip_put': window.__clips = Object.assign(window.__clips || {}, { [msg.sig]: { base64: msg.base64, mime: msg.mime } }); return reply({ type: 'clip_kept', ok: true });
    // A long line in parts, put together as the backend does.
    case 'clip_part': {
      window.__partMsgs = (window.__partMsgs || 0) + 1;
      const up = (window.__ups = window.__ups || {})[msg.upload + msg.sig] = window.__ups[msg.upload + msg.sig] || [];
      up[msg.i] = atob(msg.base64);
      if (up.filter((x) => x != null).length < msg.n) return reply({ type: 'clip_part_got', ok: true });
      window.__clips = Object.assign(window.__clips || {}, { [msg.sig]: { base64: btoa(up.join('')), mime: msg.mime } });
      return reply({ type: 'clip_kept', ok: true });
    }
    // A file uploaded to Lumiverse, made ready to download, as the backend
    // does. window.__fileReadyFail makes it fail.
    case 'file_ready': {
      window.__fileReady = (window.__fileReady || []).concat({ uploadId: msg.uploadId, name: msg.name, mime: msg.mime });
      if (window.__fileReadyFail) return reply({ type: 'file_ready', ok: false, error: 'not enough disk space' });
      return reply({ type: 'file_ready', ok: true, fileId: 'file-' + window.__fileReady.length });
    }
    case 'clips_state': { const c = window.__clips || {}; return reply({ type: 'clips_state', count: Object.keys(c).length, bytes: Object.values(c).reduce((n, x) => n + x.base64.length * 0.75, 0) }); }
    // As the backend does: the kept audio and the scripts go together.
    case 'clips_clear': window.__clips = {}; window.__keptList = []; return reply({ type: 'clips_state', ok: true, count: 0, bytes: 0 });
    case 'clips_have': return reply({ type: 'clips_have', have: (msg.sigs || []).filter((x) => (window.__clips || {})[x]) });
    // Lumiverse closes its drawer when asked. window.__drawerLumi draws the
    // drawer as Lumiverse does, over the app overlay.
    case 'close_drawer': { window.__drawerCloses = (window.__drawerCloses || 0) + 1; if (window.__drawerLumi) document.getElementById('drawer').style.display = 'none'; return reply({ type: 'close_drawer', ok: !window.__drawerStays }); }
    case 'kept_list': return reply({ type: 'kept_list', list: window.__keptList || [] });
    // Projects, as the backend keeps them: an index and one file each.
    case 'project_list': return reply({ type: 'projects', ok: true, list: JSON.parse(JSON.stringify(window.__projIndex || [])), folders: [] });
    case 'project_get': { const v = (window.__projects || {})[msg.id]; return reply(v ? { type: 'project', ok: true, id: msg.id, project: JSON.parse(JSON.stringify(v)) } : { type: 'project', ok: false, error: 'This project is no longer saved.' }); }
    case 'project_put': {
      if (window.__projFail) return reply({ type: 'project_saved', ok: false, error: 'The project could not be saved to your account.' });
      const list = (window.__projIndex = window.__projIndex || []);
      window.__projects = window.__projects || {};
      let e = list.find((x) => x.id === msg.id);
      if (!e) { window.__projN = (window.__projN || 0) + 1; e = { id: 'pj' + window.__projN, name: msg.name, folder: '', at: 0, keptKey: '', backs: [], marks: [] }; list.push(e); }
      e.at = Date.now();
      e.keptKey = msg.project.keptKey || '';
      window.__projects[e.id] = JSON.parse(JSON.stringify(Object.assign({ name: e.name }, msg.project)));
      window.__projPuts = (window.__projPuts || 0) + 1;
      return reply({ type: 'project_saved', ok: true, id: e.id, list: JSON.parse(JSON.stringify(list)) });
    }
    case 'project_edit': { const list = window.__projIndex || []; const e = list.find((x) => x.id === msg.id); if (!e) return reply({ type: 'project_edited', ok: false, error: 'This project is no longer saved.' }); if (typeof msg.name === 'string') e.name = msg.name; if (typeof msg.folder === 'string') e.folder = msg.folder; return reply({ type: 'project_edited', ok: true, list: JSON.parse(JSON.stringify(list)) }); }
    case 'project_dup': { const list = window.__projIndex || []; const e = list.find((x) => x.id === msg.id); window.__projN = (window.__projN || 0) + 1; const id = 'pj' + window.__projN; list.push(Object.assign({}, e, { id, name: e.name + ' copy' })); window.__projects[id] = JSON.parse(JSON.stringify(window.__projects[e.id])); return reply({ type: 'project_duped', ok: true, id, list: JSON.parse(JSON.stringify(list)) }); }
    case 'project_drop': { window.__projIndex = (window.__projIndex || []).filter((x) => x.id !== msg.id); delete (window.__projects || {})[msg.id]; return reply({ type: 'project_dropped', ok: true, list: JSON.parse(JSON.stringify(window.__projIndex)) }); }
    // Videos made, as the backend keeps them: the newest first, 30 at most.
    // window.__videoListFail makes a read of the list fail, as a busy disk does.
    case 'video_list': if (window.__videoListFail) { window.__videoListReads = (window.__videoListReads || 0) + 1; return reply({ type: 'failed', of: 'video_list', readFailed: true, error: 'The list of videos you made could not be read from your account. Nothing was changed.' }); } return reply({ type: 'videos', ok: true, list: JSON.parse(JSON.stringify(window.__videoIndex || [])) });
    case 'video_get': { const v = (window.__videos || {})[msg.id]; return reply(v ? { type: 'video', ok: true, id: msg.id, video: JSON.parse(JSON.stringify(v)) } : { type: 'video', ok: false, error: 'The record of this video is no longer saved.' }); }
    case 'video_put': {
      window.__videoN = (window.__videoN || 0) + 1;
      const id = 'vd' + window.__videoN;
      (window.__videos = window.__videos || {})[id] = JSON.parse(JSON.stringify(Object.assign({ file: msg.file }, msg.video)));
      window.__videoIndex = [{ id, at: Date.now(), file: msg.file, keptKey: msg.video.keptKey || '' }].concat(window.__videoIndex || []).slice(0, 30);
      return reply({ type: 'video_saved', ok: true, id, list: JSON.parse(JSON.stringify(window.__videoIndex)) });
    }
    case 'video_drop': { window.__videoIndex = (window.__videoIndex || []).filter((x) => x.id !== msg.id); delete (window.__videos || {})[msg.id]; return reply({ type: 'video_dropped', ok: true, list: JSON.parse(JSON.stringify(window.__videoIndex)) }); }
    case 'kept_edit': { if (msg.scenes !== undefined) (window.__sceneEdits = window.__sceneEdits || []).push(msg.scenes); const e = (window.__keptList || []).find((x) => x.key === msg.key); if (!e) return reply({ type: 'kept_edited', ok: false }); if (typeof msg.name === 'string') e.name = msg.name; if (typeof msg.folder === 'string') e.folder = msg.folder; return reply({ type: 'kept_edited', ok: true, name: e.name || '', folder: e.folder || '' }); }
    case 'sound_kept': return reply({ type: 'sound', missing: true });
    // Each background's picture, by its id, as the backend keeps them.
    case 'video_bg_get': return reply({ type: 'video_bg', id: msg.id || 'main', picture: (window.__videoBgs || {})[msg.id || 'main'] || ((msg.id || 'main') === 'main' ? window.__videoBg || '' : '') });
    case 'video_bg_put': window.__videoBgs = Object.assign(window.__videoBgs || {}, { [msg.id || 'main']: msg.picture || '' }); if ((msg.id || 'main') === 'main') window.__videoBg = msg.picture || ''; return reply({ type: 'video_bg', id: msg.id || 'main', ok: true, picture: msg.picture || '' });
    // Watermark pictures, by id.
    case 'mark_pic_get': { const r = { type: 'mark_pic', id: msg.id, picture: (window.__markPics || {})[msg.id] || '' }; if (window.__markDelay) { setTimeout(() => reply(r), window.__markDelay); return; } return reply(r); }
    case 'sound_delete': window.__sounds = window.__sounds.filter((x) => x.id !== msg.id); return reply({ type: 'sounds', sounds: window.__sounds });
    case 'backup_files': return reply({ type: 'backup_files', ok: true, files: window.__backupFiles || { backgrounds: {}, marks: {}, stickers: { k9: 'data:image/png;base64,AAAA' }, moods: {}, fonts: [], projects: [] } });
    case 'restore_files': (window.__restored = window.__restored || []).push(msg.files); return reply({ type: 'restored_files', ok: true, done: { stickers: Object.keys(msg.files.stickers || {}).length }, skip: { fonts: (msg.files.fonts || []).length } });
    case 'sticker_get': return reply({ type: 'sticker', id: msg.id, picture: (window.__stickers || {})[msg.id] || '' });
    case 'sticker_put': window.__stickers = Object.assign(window.__stickers || {}, { [msg.id]: msg.picture || '' }); return reply({ type: 'sticker', id: msg.id, ok: true });
    case 'mark_pic_put': window.__markPics = Object.assign(window.__markPics || {}, { [msg.id]: msg.picture || '' }); return reply({ type: 'mark_pic', id: msg.id, ok: true });
    // Mood pictures, by person and feeling.
    case 'mood_pic_get': return reply({ type: 'mood_pic', member: msg.member, feeling: msg.feeling, picture: (window.__moodPics || {})[msg.member + ':' + msg.feeling] || '' });
    case 'mood_pic_put': if (window.__moodPutFail && !msg.picture) return reply({ type: 'mood_pic', ok: false, error: 'The account did not answer.' }); window.__moodPics = Object.assign(window.__moodPics || {}, { [msg.member + ':' + msg.feeling]: msg.picture || '' }); return reply({ type: 'mood_pic', ok: true, member: msg.member, feeling: msg.feeling, picture: msg.picture || '' });
    // Fonts of your own: a list, and each font's bytes by id.
    case 'font_list': return reply({ type: 'fonts', ok: true, list: window.__fonts || [] });
    case 'font_upload': {
      window.__fonts = window.__fonts || [];
      window.__fontData = window.__fontData || {};
      const id = 'f' + (window.__fonts.length + 1);
      const font = { id, name: String(msg.name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim() || 'My font', bytes: Math.round(String(msg.base64 || '').length * 0.75) };
      window.__fonts.push(font);
      window.__fontData[id] = msg.base64;
      return reply({ type: 'font_saved', ok: true, font, list: window.__fonts });
    }
    case 'font_get': window.__fontGets = (window.__fontGets || 0) + 1; return (window.__fontData || {})[msg.id] ? reply({ type: 'font_data', ok: true, id: msg.id, base64: window.__fontData[msg.id] }) : reply({ type: 'font_data', ok: false, id: msg.id, error: 'That font is no longer kept.' });
    case 'font_delete': window.__fonts = (window.__fonts || []).filter((f) => f.id !== msg.id); return reply({ type: 'fonts', ok: true, list: window.__fonts });
    case 'kept_script': return reply({ type: 'kept_script', script: (window.__keptList || []).some((e) => e.key === msg.key) ? SCRIPT : null });
    case 'sound_play': if (String(msg.id).indexOf('mu-') === 0 && window.__musicB64) return reply({ type: 'sound', base64: window.__musicB64, mime: 'audio/wav' }); return;
    case 'direct_stop': (window.__stops = window.__stops || []).push(Date.now()); return;
    case 'ambience_for': (window.__ambAsked = window.__ambAsked || []).push(msg.scene); return reply(/forest/.test(msg.scene) ? { type: 'ambience', error: 'No background sound in your library fits "' + msg.scene + '".' } : { type: 'ambience', id: 'am-' + msg.scene.length, url: 'https://example.invalid/amb-' + msg.scene.split(' ').join('-') + '.mp3', name: 'Rain on a tin roof', credit: { title: 'Rain on a tin roof', by: 'drizzle', license: 'CC0', page: 'https://freesound.org/s/41/', fsId: 41, seen: [] }, why: 'Found on Freesound, searched for "' + msg.scene + ' ambience", and kept in your library.' });
    case 'music_for': (window.__musicAsked = window.__musicAsked || []).push(msg.mood); return reply({ type: 'music', id: 'mu-' + msg.mood, url: 'https://example.invalid/' + msg.mood + '.mp3', name: 'A ' + msg.mood + ' track' });
    case 'sound_edit': (window.__soundEdits = window.__soundEdits || []).push(msg); { const e = (window.__sounds || []).find((x) => x.id === msg.id); if (e && typeof msg.mood === 'string') { if (msg.mood) e.mood = msg.mood; else delete e.mood; } } return reply({ type: 'sounds', sounds: window.__sounds });
    // window.__dropMs: a backend that takes that long to delete.
    case 'kept_drop': { const done = () => { (window.__dropped = window.__dropped || []).push(msg); window.__keptList = (window.__keptList || []).filter((e) => e.key !== msg.key); reply({ type: 'kept_dropped', ok: true, clips: (msg.sigs || []).length }); }; return window.__dropMs ? setTimeout(done, window.__dropMs) : done(); }
    default: return;
  }
}
window.__fetch = async (url, init) => {
  const u = String(url);
  // Lumiverse's upload route for extensions, as tus 1.0.0.
  if (u.includes('/spindle-uploads')) {
    const h = (init && init.headers) || {};
    if (init && init.method === 'POST') {
      const meta = Object.fromEntries(String(h['Upload-Metadata'] || '').split(',').map((x) => x.trim().split(' ')).map(([k, v]) => [k, v ? decodeURIComponent(escape(atob(v))) : '']));
      const id = '0d7c1f3a-2b4e-4c6d-9e8f-' + String(100000000000 + (window.__uploads || []).length);
      window.__uploads = (window.__uploads || []).concat({ id, meta, length: Number(h['Upload-Length']), tus: h['Tus-Resumable'], bytes: [] });
      return new Response(null, { status: 201, headers: { Location: '/api/v1/spindle-uploads/' + id, 'Upload-Offset': '0', 'Tus-Resumable': '1.0.0' } });
    }
    if (init && init.method === 'PATCH') {
      const up = (window.__uploads || []).find((x) => u.endsWith('/' + x.id));
      const got = new Uint8Array(await init.body.arrayBuffer());
      const at = up.bytes.length;
      if (Number(h['Upload-Offset']) !== at || h['Content-Type'] !== 'application/offset+octet-stream') return new Response(null, { status: 409 });
      for (const b of got) up.bytes.push(b);
      return new Response(null, { status: 204, headers: { 'Upload-Offset': String(up.bytes.length), 'Tus-Resumable': '1.0.0' } });
    }
  }
  const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (u.includes('/tts-connections?') && window.__ttsList) return json({ data: window.__ttsList, total: window.__ttsList.length });
  if (u.includes('/tts-connections?')) return json({ data: [{ id: 't1', name: 'My ElevenLabs', provider: 'elevenlabs', model: 'eleven_v3', voice: 'v0', is_default: true, has_api_key: true }, { id: 't2', name: 'Fish on the side', provider: 'fish_audio', model: 's2.1-pro', has_api_key: true }, { id: 't3', name: 'Box at home', provider: 'openai_tts', api_url: 'http://192.0.2.10:8004/v1', model: 'chatterbox', has_api_key: true }, { id: 't4', name: 'Old flash', provider: 'elevenlabs', model: 'eleven_flash_v2_5', has_api_key: true }, { id: 't5', name: 'Kokoro here', provider: 'kokoro', has_api_key: true }], total: 5 });
  if (u.includes('/models')) return json({ models: [{ id: 's2.1-pro', label: 'Fish S2.1 Pro' }, { id: 'drama-3-preview', label: 'Drama 3 (Preview)' }], provider: 'fish_audio' });
  if (u.includes('/voices')) return json({ voices: [{ id: 'v1', name: 'Hollow Bell', gender: 'female' }, { id: 'v2', name: 'Grit', gender: 'male' }, { id: 'v3', name: 'Lark', gender: 'female' }], provider: 'elevenlabs' });
  if (u.includes('/chats/chat1?messages=false')) return json({ id: 'chat1', name: 'Mar 3, 2026, 4:12:09 PM', character_id: 'c', metadata: {} });
  // A picture for the character and for one persona, drawn in one color
  // each, so a check can tell which it got.
  const pic = async (color) => { const c = document.createElement('canvas'); c.width = 40; c.height = 40; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 40, 40); return new Response(await new Promise((r) => c.toBlob(r, 'image/png')), { status: 200, headers: { 'Content-Type': 'image/png' } }); };
  if (u.includes('/characters/c/avatar')) return pic('#2060e0');
  if (u.includes('/personas/p1/avatar')) return pic('#30c060');
  if (u.includes('/characters/summary')) return json({ data: /ysolde/i.test(decodeURIComponent(u)) ? [{ id: 'c', name: 'Ysolde Marrow-Kestrel of the Lower Quays' }] : [], total: 0 });
  if (u.includes('/personas?')) return json({ data: [{ id: 'p1', name: 'Wyn' }], total: 1 });
  if (u.includes('/characters/c')) return json({ id: 'c', name: 'Ysolde Marrow-Kestrel of the Lower Quays' });
  if (u.includes('/settings/voiceSettings')) return json({ key: 'voiceSettings', value: { ttsEnabled: true, ttsAutoPlay: true, ttsConnectionId: 't1' } });
  if (u.includes('/messages')) return json({ data: [{ id: 'm1', name: 'Ysolde Marrow-Kestrel of the Lower Quays', is_user: false, content: 'text', swipe_id: 0 }].concat(window.__moreMessages || []), total: 1 + (window.__moreMessages || []).length });
  // window.__quota429: that many lines come back with Google's rate limit
  // answer, as Lumiverse passes it on.
  if (u.includes('/tts/synthesize') && window.__quota429) { window.__quota429--; window.__limitAt = (window.__limitAt || []).concat(Date.now()); return new Response(JSON.stringify({ error: 'Google AI Studio TTS tts synthesize failed (429): You exceeded your current quota, please check your plan and billing details. Please retry in 1.5s.' }), { status: 429, headers: { 'Content-Type': 'application/json' } }); }
  // window.__quotaUnnamed: every line comes back with a limit that does not
  // say whether it is per minute or per day.
  if (u.includes('/tts/synthesize') && window.__quotaUnnamed) { window.__unnamedAsks = (window.__unnamedAsks || 0) + 1; return new Response(JSON.stringify({ error: 'Google AI Studio TTS tts synthesize failed (429): You exceeded your current quota, please check your plan and billing details. * Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_paid_tier_requests, limit: 100, model: gemini-3.8-flash-tts. Please retry in 0.4s.' }), { status: 502, headers: { 'Content-Type': 'application/json' } }); }
  // window.__noMoney: every line comes back with an account that has no money,
  // in the words Google uses for a limit, from a service that names none.
  if (u.includes('/tts/synthesize') && window.__noMoney) { window.__moneyAsks = (window.__moneyAsks || 0) + 1; return new Response(JSON.stringify({ error: 'OpenAI TTS tts synthesize failed (429): You exceeded your current quota, please check your plan and billing details.' }), { status: 429, headers: { 'Content-Type': 'application/json' } }); }
  // window.__quotaDay: every line comes back with Google's daily limit.
  if (u.includes('/tts/synthesize') && window.__quotaDay) { window.__dayAsks = (window.__dayAsks || 0) + 1; return new Response(JSON.stringify({ error: 'Google AI Studio TTS tts synthesize failed (429): You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits. To monitor your current usage, head to: https://ai.dev/usage?tab=rate-limit. \\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_requests_per_model_per_day, limit: 100, model: gemini-3.8-flash-tts\\nPlease retry in 41.5s.' }), { status: 429, headers: { 'Content-Type': 'application/json' } }); }
  if (u.includes('/tts/synthesize') && window.__emptyOnce) { window.__emptyOnce--; window.__emptyAt = (window.__emptyAt || []).concat(Date.now()); return new Response(JSON.stringify({ error: 'Google AI Studio tts synthesize failed: No audio payload in Gemini TTS response' }), { status: 502, headers: { 'Content-Type': 'application/json' } }); }
  if (u.includes('/tts/synthesize') && window.__synthMs) await new Promise((r) => setTimeout(r, window.__synthMs));
  if (u.includes('/tts/synthesize') && window.__bigClip) { window.__synth = (window.__synth || []).concat(JSON.parse(init.body)); const b = new Uint8Array(window.__bigClip); for (let k = 0; k < b.length; k++) b[k] = k % 251; return new Response(new Blob([b], { type: 'audio/wav' }), { status: 200 }); }
  // window.__silentFirst: that many clips for the line holding
  // window.__silentText come back with no voice in them.
  if (u.includes('/tts/synthesize') && window.__silentFirst && JSON.parse(init.body).text.includes(window.__silentText || '')) { window.__silentFirst--; window.__synth = (window.__synth || []).concat(JSON.parse(init.body)); return new Response(window.__makeWav(2, 0), { status: 200 }); }
  if (u.includes('/tts/synthesize')) { window.__synthAt = (window.__synthAt || []).concat(Date.now()); window.__synth = (window.__synth || []).concat(JSON.parse(init.body)); const body = JSON.parse(init.body); return new Response(window.__wav ? window.__makeWav(window.__wav[0], window.__wav[1], (window.__amps || {})[body.voice || '']) : new Blob([new Uint8Array(64)], { type: 'audio/mpeg' }), { status: 200 }); }
  return new Response('{}', { status: 404 });
};
// A real WAV: some seconds of quiet, then some seconds of a tone, so the
// panel can read where the voice is.
window.__makeWav = (quiet, loud, amp = 12000) => {
  const rate = 8000, n = Math.round((quiet + loud) * rate);
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const ascii = (o, t) => { for (let k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); };
  ascii(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ascii(8, 'WAVE'); ascii(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ascii(36, 'data'); v.setUint32(40, n * 2, true);
  for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, k < quiet * rate ? 0 : Math.round(amp * Math.sin(k / 3)), true);
  return new Blob([buf], { type: 'audio/wav' });
};
class FakeAudio {
  constructor() { this.dataset = {}; this.volume = 1; this.paused = true; this.at = 0; FakeAudio.all.push(this); }
  get duration() { return (window.__clipMs || 40) / 1000; }
  // window.__coarseClock: the clock moves on in steps of that many seconds,
  // as on some devices.
  get currentTime() { const t = this.paused ? this.at : this.at + (Date.now() - this.t0) / 1000; const q = window.__coarseClock; return q ? Math.floor(t / q) * q : t; }
  play() { if (window.__badAudio) { setTimeout(() => this.onerror && this.onerror(), 5); return Promise.resolve(); } this.paused = false; this.t0 = Date.now(); window.__played = (window.__played || 0) + 1; clearTimeout(this.t); this.t = setTimeout(() => { this.paused = true; this.onended && this.onended(); }, (window.__clipMs || 40) - this.at * 1000); return Promise.resolve(); }
  pause() { const was = !this.paused; if (was) this.at = this.currentTime; this.paused = true; clearTimeout(this.t); if (was && this.onpause) this.onpause(); }
  // A jump within the clip, as Back one part and Next part do in Saved
  // audio. While it plays, the clip ends that much sooner or later.
  set currentTime(t) { this.at = Math.max(0, Number(t) || 0); if (!this.paused) { this.t0 = Date.now(); clearTimeout(this.t); this.t = setTimeout(() => { this.paused = true; this.onended && this.onended(); }, Math.max(0, (window.__clipMs || 40) - this.at * 1000)); } }
}
FakeAudio.all = [];
window.__Audio = FakeAudio;
window.__ctx = {
  // Lumiverse's own downloads for extensions, only when a check turns them on.
  host: { get capabilities() { return window.__hostFiles ? { 'file-transfers-v1': 1 } : {}; } },
  files: { download(id) { window.__downloads = (window.__downloads || []).concat(id); } },
  dom: {
    addStyle(css) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); styles.push(s); return () => s.remove(); },
    cleanup() {},
  },
  ui: {
    registerDrawerTab(spec) {
      window.__tabSpec = spec;
      const r = document.getElementById('drawer');
      return { root: r, setBadge() {}, activate() {}, destroy() { window.__tabDestroyed = true; }, onActivate() { return () => {}; } };
    },
    // The full-screen place, as Lumiverse gives it with App manipulation.
    // window.__noApp stands for the permission refused.
    mountApp(o) {
      if (window.__noApp) throw new Error('Permission denied: app_manipulation');
      const r = document.createElement('div');
      r.setAttribute('data-spindle-extension-root', 'auto_foley');
      r.setAttribute('data-spindle-app-mount', 'auto_foley');
      if (o && o.className) r.className = o.className;
      // Lumiverse puts the overlay in a box of its own at z-index 9990,
      // under its drawer at 9992.
      const box = document.createElement('div');
      box.style.cssText = 'position:relative;z-index:9990';
      box.appendChild(r);
      document.body.appendChild(box);
      window.__appMounts = (window.__appMounts || 0) + 1;
      return { root: r, mountId: 'm1', setVisible() {}, destroy() { box.remove(); window.__appMounts--; } };
    },
    // Lumiverse's extension window, with its title row, body and root.
    showModal(o) {
      const backdrop = document.createElement('div');
      backdrop.style.cssText = 'position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5)';
      const box = document.createElement('div');
      const w = Math.min((o && o.width) || 420, innerWidth - 40), h = Math.min((o && o.maxHeight) || 520, innerHeight - 40);
      box.style.cssText = 'width:' + w + 'px;max-height:' + h + 'px;background:var(--lumiverse-bg);border-radius:12px;display:flex;flex-direction:column;overflow:hidden';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;padding:12px 16px';
      const h3 = document.createElement('h3');
      h3.textContent = (o && o.title) || '';
      head.appendChild(h3);
      const body = document.createElement('div');
      body.style.cssText = 'padding:16px;overflow-y:auto;flex:1';
      const r = document.createElement('div');
      r.setAttribute('data-spindle-extension-root', 'auto_foley');
      r.setAttribute('data-spindle-modal', 'x1');
      body.appendChild(r);
      box.appendChild(head);
      box.appendChild(body);
      backdrop.appendChild(box);
      document.body.appendChild(backdrop);
      const gone = new Set();
      window.__modals = (window.__modals || 0) + 1;
      const handle = { root: r, dismiss() { if (!backdrop.isConnected) return; backdrop.remove(); window.__modals--; gone.forEach((f) => f()); }, setTitle() {}, onDismiss(f) { gone.add(f); return () => gone.delete(f); } };
      return handle;
    },
    showConfirm: async (o) => { window.__asked = (window.__asked || 0) + 1; window.__askedTitle = o && o.title; window.__askedText = o && o.message; window.__askedLabels = [o && o.confirmLabel, o && o.cancelLabel]; window.__askedVariant = o && o.variant; return { confirmed: !window.__confirmNo }; },
    showContextMenu: async (o) => { window.__menu = o; return { selectedKey: window.__menuPick || null }; },
    registerInputBarAction: (o) => {
      const fns = [];
      window.__actions = window.__actions || {};
      window.__actions[o.id] = { label: o.label, press: () => fns.forEach((f) => f()) };
      return { onClick(f) { fns.push(f); return () => {}; }, destroy() { delete window.__actions[o.id]; } };
    },
    createFloatWidget: (o) => {
      // As Lumiverse draws it: a sized, placed surface, with the root the
      // extension fills inside it.
      const surface = document.createElement('div');
      surface.style.cssText = 'position:fixed;z-index:50;left:' + o.initialPosition.x + 'px;top:' + o.initialPosition.y + 'px;width:' + o.width + 'px;height:' + o.height + 'px';
      const r = document.createElement('div');
      r.setAttribute('data-spindle-extension-root', 'auto_foley');
      surface.appendChild(r);
      document.body.appendChild(surface);
      window.__widget = surface;
      // Lumiverse starts a drag from a press that reaches the surface, unless
      // it is on a text box, a slider or a link. The count is what a check
      // reads.
      surface.addEventListener('pointerdown', (e) => {
        if (e.target.closest && e.target.closest('input, textarea, select, a[href], [role="slider"]')) return;
        window.__dragStarts = (window.__dragStarts || 0) + 1;
      });
      let at = { x: o.initialPosition.x, y: o.initialPosition.y };
      return (window.__floatApi = {
        root: r,
        destroy() { surface.remove(); window.__widgetGone = true; },
        setSize(w, h) { surface.style.width = w + 'px'; surface.style.height = h + 'px'; },
        getPosition() { return at; },
        // Lumiverse draws a move on its next render. A check can ask for that.
        moveTo(x, y) { at = { x, y }; const put = () => { surface.style.left = x + 'px'; surface.style.top = y + 'px'; }; if (window.__lateMove) requestAnimationFrame(() => requestAnimationFrame(put)); else put(); },
      });
    },
  },
  uploads: {
    // A picture asked for gets a small drawn one, so a picture can be chosen.
    pickFile: async (o) => {
      // A font asked for gets the one the check put on the page.
      if (o && (o.accept || []).some((x) => /woff|ttf/.test(x))) {
        if (!window.__fontFile) return [];
        const bin = atob(window.__fontFile.base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return [{ name: window.__fontFile.name, mimeType: 'font/ttf', bytes }];
      }
      // A file the check made, such as a shared animation.
      if (o && (o.accept || []).some((x) => /json/.test(x))) {
        if (!window.__pickJson) return [];
        return [{ name: 'shared.json', mimeType: 'application/json', bytes: new TextEncoder().encode(window.__pickJson) }];
      }
      if (!o || !(o.accept || []).some((x) => /image/.test(x))) return [];
      // A picture the check made, such as a sticker with see-through parts.
      if (window.__pickPic) {
        const b = await (await fetch(window.__pickPic.url)).blob();
        return [{ name: window.__pickPic.name, mimeType: b.type, bytes: new Uint8Array(await b.arrayBuffer()) }];
      }
      // Narrow stripes, for a check that needs to see a picture move.
      if (window.__stripes) {
        const c = document.createElement('canvas');
        c.width = 400;
        c.height = 200;
        const g = c.getContext('2d');
        for (let x = 0; x < 400; x += 8) {
          g.fillStyle = (x / 8) % 2 ? '#f0f0f0' : '#101010';
          g.fillRect(x, 0, 8, 200);
        }
        const b = await new Promise((r) => c.toBlob(r, 'image/png'));
        return [{ name: 'stripes.png', mimeType: 'image/png', bytes: new Uint8Array(await b.arrayBuffer()) }];
      }
      const c = document.createElement('canvas');
      // Red on the left, blue on the right, so a crop that moves can be told
      // from one that does not.
      c.width = 80;
      c.height = 40;
      const g = c.getContext('2d');
      g.fillStyle = '#e02020';
      g.fillRect(0, 0, 40, 40);
      g.fillStyle = '#2040e0';
      g.fillRect(40, 0, 40, 40);
      const b = await new Promise((r) => c.toBlob(r, 'image/png'));
      return [{ name: 'face.png', mimeType: 'image/png', bytes: new Uint8Array(await b.arrayBuffer()) }];
    },
  },
  permissions: { getGranted: async () => (window.__granted || ['generation', 'decisions', 'cors_proxy', 'ui_panels', 'app_manipulation']).slice() },
  events: { on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); return () => { listeners[name] = listeners[name].filter((f) => f !== fn); }; } },
  sendToBackend(msg) { window.__sent.push(msg); answer(msg); },
  onBackendMessage(fn) { backendFns.add(fn); return () => backendFns.delete(fn); },
  getActiveChat() { return { chatId: 'chat1', characterId: 'c' }; },
};
window.__counts = () => ({ backend: backendFns.size, listeners: Object.values(listeners).reduce((n, l) => n + l.length, 0) });
window.__emit = (name, p) => (listeners[name] || []).forEach((fn) => fn(p));
// Lumiverse changing a permission: the backend passes the new list on.
window.__permChange = (list) => { window.__granted = list.slice(); backendFns.forEach((fn) => fn({ type: 'permissions', granted: list.slice() })); };
`;

// A message row as Lumiverse draws it: the host's own buttons, with an empty
// mount point among them.
function pageHtml(theme) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${HOST_CSS}</style><style>${theme.css}</style>
<style>body{background:${theme.bg};color:var(--lumiverse-text);font-family:system-ui,sans-serif;font-size:14px}
.hostbtn{display:inline-grid;place-items:center;width:30px;height:30px;color:var(--lumiverse-text-muted)} .hostbtn svg{width:16px;height:16px}
#row{display:flex;gap:4px;padding:8px}</style></head>
<body><div id="bar"><button class="hostbtn _barBtn_cd34e_1" title="Send"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg></button><span id="barmount" data-spindle-mount="chat_actions" data-spindle-scope="chat:chat1:actions" style="display:contents"></span></div>
<div data-message-id="m1"><p>A message.</p><div id="row"><button class="hostbtn _actionBtn_ab12c_3" title="Edit"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/></svg></button><span id="mount" data-spindle-mount="message_actions" data-spindle-scope="message:m1:actions" style="display:contents"></span></div></div>
<div id="drawer" style="background:var(--lumiverse-bg)"></div></body></html>`;
}

let failures = 0;
let checks = 0;
function check(ok, what) {
  checks++;
  if (!ok) {
    failures++;
    console.log("  FAIL " + what);
  }
}
const only = process.env.UI_ONLY || "";
// UI_ONLY can name several sections, joined with |, so the suite can be run
// in parts, each in a browser of its own.
const onlyList = only.split("|").map((x) => x.trim().toLowerCase()).filter(Boolean);
const section = (name) => !onlyList.length || onlyList.some((x) => name.toLowerCase().includes(x));

const shots = process.env.UI_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });

// CHROMIUM_PATH names a browser to use, as setup.sh reports.
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

async function open(theme, size, zoom = 1, pre = null) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    else if (process.env.UI_DEBUG && m.type() === "log") console.log("  page: " + m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e.message)));
  await page.setContent(pageHtml(theme));
  if (zoom !== 1) await page.evaluate((z) => (document.documentElement.style.zoom = String(z)), zoom);
  await page.addScriptTag({ content: STUB });
  if (pre) await page.evaluate(pre);
  await page.addScriptTag({ content: SOURCE });
  await page.evaluate(() => {
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio, directWaitMs: window.__directWait, previewScale: window.__previewScale === undefined ? 1 : window.__previewScale === null ? undefined : window.__previewScale });
  });
  await page.waitForTimeout(120);
  return { context, page, errors };
}

// The message's own button. While the Studio is open it covers the chat,
// so the button is pressed through the page, as Autoplay starts a reply.
async function pressMessage(page) {
  if (await page.locator("[data-af-ws]").count()) await page.evaluate(() => document.querySelector('#mount [data-af-slot="message"]').click());
  else await page.click('#mount [data-af-slot="message"]');
}

// A tab of the drawer. The Studio covers the drawer while it is open, so
// it is closed first, as a reader would.
async function toTab(page, id) {
  if (await page.locator("[data-af-ws]").count()) {
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(350);
  }
  await page.click('.af-tab[data-tab="' + id + '"]');
}

// Lumiverse's UI Scale zooms the page and gives the screen's size in its
// own pixels, which the Studio's workspace is sized by. Passed to open()
// with the same zoom.
const scale = (z) => `(() => {
  const r = document.documentElement;
  r.style.setProperty('--lumiverse-ui-scale', '${z}');
  r.style.setProperty('--app-scaled-viewport-width', (innerWidth / ${z}) + 'px');
  r.style.setProperty('--app-scaled-viewport-height', (innerHeight / ${z}) + 'px');
})()`;

// Opens the Studio's workspace from the drawer's Studio tab.
async function openWs(page) {
  // Open already, it covers the drawer, so there is nothing to press.
  if (await page.locator("[data-af-ws]").count()) return;
  await page.click('.af-tab[data-tab="studio"]');
  await page.waitForTimeout(150);
  await page.click("[data-af-studio-open]");
  await page.waitForSelector("[data-af-ws] [data-af-videopreview]", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
}
// Shows one part of the workspace, by its name, through the dropdown that
// is there at every width.
async function wsSec(page, title) {
  await page.evaluate((title) => {
    const sel = document.querySelector("[data-af-ws] .af-ws-picker select");
    const opt = [...sel.options].find((o) => o.textContent === title);
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }, title);
  await page.waitForTimeout(250);
}

async function showTab(page, id) {
  // The Studio covers the drawer while it is open, so it is closed first.
  if (await page.locator("[data-af-ws]").count()) {
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(350);
  }
  await page.click(`.af-tab[data-tab="${id}"]`);
  await page.waitForTimeout(320);
  // Every closed row opens, so its contents are measured too.
  await page.evaluate(() => document.querySelectorAll('.af-person-head[aria-expanded="false"]').forEach((b) => b.click()));
  await page.waitForTimeout(350);
}

// What is drawn: overflow past the side, tap targets, and contrast measured
// against the nearest painted surface behind each piece of text.
const MEASURE = (touch) => {
  const out = { overflow: [], small: [], contrast: [] };
  // The Studio's workspace, while it is open, or else the drawer.
  const af = document.querySelector('[data-af-ws]') || document.querySelector('.af');
  const box = af.getBoundingClientRect();
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.overflow.push('page scrolls sideways: ' + document.documentElement.scrollWidth + ' > ' + window.innerWidth);
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const behind = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) layers.push(c);
      if (c && c.a >= 1) break;
    }
    let base = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    if (base.a < 1) base = over(base, { r: 255, g: 255, b: 255, a: 1 });
    for (let k = layers.length - 1; k >= 0; k--) base = over(layers[k], base);
    return base;
  };
  for (const el of af.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    if (el.closest('.af-sub') && el.closest('.af-sub').hidden) continue;
    const name = (el.className && String(el.className)) || el.tagName;
    if (r.right > box.right + 1.5 || r.left < box.left - 1.5) out.overflow.push(name + ' runs off the side (' + Math.round(r.left) + '..' + Math.round(r.right) + ' in ' + Math.round(box.left) + '..' + Math.round(box.right) + ')');
    const tappable = el.matches('button, select, input, .af-box');
    if (touch && tappable && r.height < 32) out.small.push(name + ' is ' + Math.round(r.height) + 'px tall');
    const ownText = Array.prototype.some.call(el.childNodes, (n) => n.nodeType === 3 && n.textContent.trim());
    if (!ownText) continue;
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = behind(el);
    const col = over(fg, bg);
    const L1 = lum(col), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const disabled = el.closest('button:disabled');
    const floor = disabled ? 1.5 : 3;
    if (ratio < floor) out.contrast.push(name + ' "' + el.textContent.trim().slice(0, 30) + '" is ' + ratio.toFixed(2) + ':1');
  }
  return out;
};

if (section("layout")) {
  console.log("Every tab, at phone and laptop widths, on dark, light and a hostile theme");
  for (const theme of THEMES) {
    for (const size of SIZES) {
      const { context, page, errors } = await open(theme, size);
      // A message is performed first, so the Stage has a script to measure.
      await pressMessage(page);
      await page.waitForTimeout(900);
      for (const id of TABS) {
        await showTab(page, id);
        const m = await page.evaluate(MEASURE, size.touch);
        const where = theme.name + ", " + size.name + ", " + id;
        check(!m.overflow.length, where + ": nothing runs off the side. " + m.overflow.slice(0, 3).join("; "));
        check(!m.small.length, where + ": tap targets are at least 32px. " + m.small.slice(0, 3).join("; "));
        check(!m.contrast.length, where + ": text is readable. " + m.contrast.slice(0, 3).join("; "));
        if (shots && theme.name !== "hostile light") await page.screenshot({ path: join(shots, `${theme.name}-${size.name}-${id}.png`), fullPage: true });
      }
      check(!errors.length, theme.name + ", " + size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
      await context.close();
    }
  }
}

if (section("scale")) {
  console.log("UI Scale at 85%, 100% and 125%");
  for (const zoom of [0.85, 1, 1.25]) {
    for (const size of SIZES) {
      const { context, page } = await open(THEMES[0], size, zoom);
      for (const id of TABS) {
        await showTab(page, id);
        const m = await page.evaluate(MEASURE, false);
        check(!m.overflow.length, "zoom " + zoom + ", " + size.name + ", " + id + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
      }
      await context.close();
    }
  }
}

if (section("perform")) {
  console.log("Performing a message from its button");
  // CORS proxy refused, so Debug info can be seen to name it.
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, "window.__granted = ['generation', 'decisions', 'ui_panels', 'app_manipulation'];");
  const btn = page.locator('#mount [data-af-slot="message"]');
  check((await btn.count()) === 1, "the message gets one Auto Foley button");
  check((await btn.getAttribute("class")).includes("_actionBtn_ab12c_3"), "the button wears the host button's class");
  check((await page.evaluate(() => document.querySelector('#mount [data-af-slot="message"] svg').getAttribute("width"))) === "16", "its icon is the host icon's size");
  // A card another extension draws in the message, with a text box in it, is
  // not the message open for editing: the button stays.
  const besideCard = await page.evaluate(async () => {
    const card = document.createElement("div");
    card.setAttribute("data-spindle-extension-root", "other-ext");
    card.innerHTML = "<textarea>Notes</textarea>";
    document.querySelector('[data-message-id="m1"]').insertBefore(card, document.getElementById("row"));
    await new Promise((r) => setTimeout(r, 700));
    const kept = !!document.querySelector('#mount [data-af-slot="message"]');
    card.remove();
    await new Promise((r) => setTimeout(r, 700));
    return kept;
  });
  check(besideCard, "a text box another extension draws in the message leaves the button there");
  await btn.click();
  await page.waitForTimeout(150);
  check((await page.evaluate(() => window.__sent.some((m) => m.type === "direct" && m.messageId === "m1" && m.chatId === "chat1"))), "the message is sent to be directed, with its chat");
  check((await page.locator('[data-af="parts"] [data-at]').count()) >= 3, "Now playing has a mark for each part of the message");
  check((await page.locator('[data-af="parts"] [data-k="sound"]').count()) === 1, "a separate sound effect has a mark of its own");
  check((await page.locator(".af-script, .af-line").count()) === 0, "there is no script list beside Now playing");
  check(((await page.locator('[data-af="used"]').textContent()) || "").includes("1,840 input tokens and 212 output tokens"), "Now playing says how many input and output tokens the script used");
  check(!((await page.locator('[data-af="used"]').textContent()) || "").includes("Cost"), "with no prices set, no cost is shown");
  await page.waitForTimeout(700);
  const synth = await page.evaluate(() => window.__synth || []);
  check(synth.length >= 2, "lines are spoken through Lumiverse's TTS route (" + synth.length + ")");
  const ys = synth.find((b) => /You are late/.test(b.text));
  check(ys && ys.voice === "v1" && ys.model === "eleven_v3" && ys.connectionId === "t1", "a line goes out with its speaker's voice, model and the ElevenLabs connection");
  check(ys && ys.text.includes("[flatly]") && ys.text.includes("[sound of"), "a v3 line keeps its tags");
  check(ys && ys.parameters.stability === 0, "a big moment on v3 steps stability down from Natural to Creative");
  const ferry = synth.find((b) => /tide/.test(b.text));
  check(ferry && ferry.voice && ferry.voice !== "v1", "someone the AI added gets a voice nobody else uses (" + (ferry && ferry.voice) + ")");
  const played = await page.evaluate(() => window.__played || 0);
  check(played >= 4, "every part plays, voices and sounds (" + played + ")");
  check((await page.locator('[data-af="sub"]').textContent()).includes("Finished") || (await page.locator('[data-af="title"]').textContent()).length > 0, "the status line says where it is");
  // Each clip lasts long enough here for the second press to land mid-play.
  await page.evaluate(() => (window.__clipMs = 600));
  await btn.click();
  await page.waitForTimeout(80);
  check((await btn.getAttribute("aria-busy")) === "true", "the button shows the message is playing");
  await btn.click();
  await page.waitForTimeout(80);
  check((await btn.getAttribute("aria-busy")) === null, "pressing it again stops it");
  await page.evaluate(() => (window.__clipMs = 40));
  check(!errors.length, "no console errors while performing. " + errors.slice(0, 2).join("; "));

  console.log("The audience");
  await page.evaluate(() => {
    window.__played = 0;
  });
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelector('[data-af-row="applauseOn"] .af-box').click());
  await page.waitForTimeout(350);
  check((await page.locator('[data-af-row="applauseForUser"]').count()) === 1, "Cheer for you sits under Applause once it is on");
  await toTab(page, "stage");
  await page.waitForTimeout(250);
  await page.evaluate(() => (window.__clipMs = 120));
  await btn.click();
  let sawCheer = false;
  for (let k = 0; k < 40 && !sawCheer; k++) {
    await page.waitForTimeout(50);
    sawCheer = (await page.locator('.af-cue:has-text("The audience cheers")').count()) > 0;
  }
  check(sawCheer, "after the message, the audience cheers, and the subtitles say so");
  await page.waitForTimeout(400);
  await page.evaluate(() => (window.__clipMs = 40));
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelector('[data-af-row="applauseOn"] .af-box').click());
  await toTab(page, "stage");
  await page.waitForTimeout(250);

  console.log("A message edited while it plays");
  await btn.click();
  await page.waitForTimeout(120);
  const directsBefore = await page.evaluate(() => window.__sent.filter((m) => m.type === "direct").length);
  await page.evaluate(() => window.__emit("MESSAGE_EDITED", { chatId: "chat1", message: { id: "m1", content: "A rewritten reply." } }));
  await page.waitForTimeout(30);
  check((await btn.getAttribute("aria-busy")) === "true", "it starts again at once");
  await page.waitForTimeout(170);
  const directsAfter = await page.evaluate(() => window.__sent.filter((m) => m.type === "direct").length);
  check(directsAfter === directsBefore + 1, "an edit to the playing message directs it again (" + directsBefore + " then " + directsAfter + ")");
  await page.evaluate(() => window.__emit("MESSAGE_EDITED", { chatId: "chat1", message: { id: "m9", content: "x" } }));
  await page.waitForTimeout(100);
  check((await page.evaluate(() => window.__sent.filter((m) => m.type === "direct").length)) === directsAfter, "an edit to a message it never read does nothing");
  await page.waitForTimeout(900);

  console.log("Narration skipped, and a muted speaker");
  await page.evaluate(() => {
    window.__synth = [];
  });
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  await page.click('.af-segbtn[data-v="skip"]');
  await page.waitForTimeout(500);
  await toTab(page, "stage");
  await page.waitForTimeout(250);
  await page.click('[data-af="parts"] [data-at] >> nth=0');
  await page.waitForTimeout(500);
  const s2 = await page.evaluate(() => window.__synth || []);
  check(!s2.some((b) => /set the cup down/.test(b.text)), "narration is not spoken when it is skipped");

  console.log("Switches open and close what sits under them");
  await toTab(page, "director");
  await page.waitForTimeout(250);
  const subOf = () => page.evaluate(() => {
    const wrap = document.querySelector('[data-af-row="soundsOn"]');
    const box = wrap && wrap.querySelector(':scope > .af-sub');
    return box ? { hidden: box.hidden, h: box.getBoundingClientRect().height } : null;
  });
  const before = await subOf();
  check(before && !before.hidden && before.h > 20, "the rows under Sounds show while it is on");
  await page.evaluate(() => document.querySelector('[data-af-row="soundsOn"] .af-box').click());
  await page.waitForTimeout(90);
  const mid = await subOf();
  check(mid && !mid.hidden && mid.h > 0 && mid.h < before.h, "they close over several frames (" + (mid && Math.round(mid.h)) + "px part way)");
  await page.waitForTimeout(300);
  const after = await subOf();
  check(after && after.hidden, "and are hidden once closed");

  console.log("Debug info");
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  await page.locator('.af-btn:has-text("Build preview")').click();
  await page.waitForTimeout(150);
  const report = await page.locator('textarea[aria-label="Debug info"]').inputValue();
  check(report.startsWith("Auto Foley v"), "the report says which version it is from");
  check(report.includes("cors_proxy = MISSING"), "a missing permission is named");
  check(!/Ysolde|Ferryman|Wyn/.test(report), "no cast name is in the report");
  check(report.includes("[npc 1] now has the voice"), "a Log line that names someone uses their role instead");
  check(!report.includes("You are late"), "no message text is in the report");
  await page.evaluate(() => Array.from(document.querySelectorAll('.af-between')).find((r) => r.textContent.startsWith('The last script')).querySelector('.af-box').click());
  await page.locator('.af-btn:has-text("Build preview")').click();
  await page.waitForTimeout(150);
  check(!(await page.locator('textarea[aria-label="Debug info"]').inputValue()).includes("recent activity"), "an unticked part is left out");

  console.log("Chat, buttons and hints");
  check((await page.locator('[data-af="chatline"]').textContent()).includes("Chat with Ysolde"), "the panel says which chat is open");
  check((await page.locator('#barmount [data-af-slot="bar"]').count()) === 1, "the chat's own row gets a button for the newest reply");
  check(((await page.locator('#barmount [data-af-slot="bar"]').getAttribute("class")) || "").includes("_barBtn_cd34e_1"), "and it wears that row's button class");
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  // Scrolled into view first: a scroll closes a description, and Playwright
  // scrolls just before it clicks.
  const q = page.locator('[data-af-row="autoplay"] > .af-between .af-q');
  await q.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await q.click();
  await page.waitForTimeout(200);
  check((await page.locator(".af-hint[data-af-open]").count()) === 1, "a ? opens its description");
  check((await page.locator(".af-hint").textContent()).includes("Off by default"), "and the description says the default");
  await page.mouse.click(5, 5);
  await page.waitForTimeout(250);
  check((await page.locator(".af-hint").count()) === 0, "a tap elsewhere closes it");

  console.log("Expand");
  await toTab(page, "director");
  await page.waitForTimeout(250);
  await page.locator('.af-card:has(textarea.af-tall) .af-btn:has-text("Expand")').click();
  await page.waitForTimeout(250);
  check((await page.locator(".af-bigbox textarea").count()) === 1, "Expand opens the text at full size");
  await page.locator(".af-bigbox textarea").fill("<my_prompt>Tag lightly.</my_prompt>");
  await page.locator('.af-bigbox .af-btn:has-text("Done")').click();
  await page.waitForTimeout(600);
  check((await page.evaluate(() => window.__settings.prompt)) === "<my_prompt>Tag lightly.</my_prompt>", "Done writes the text back and saves it");
  check((await page.locator(".af-over").count()) === 0, "and the big editor closes");

  console.log("Look and the floating player");
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = Array.from(document.querySelectorAll('.af-col')).find((c) => c.textContent.startsWith('Pattern behind the panel'));
    const sel = s.querySelector('select');
    sel.value = 'stars';
    sel.dispatchEvent(new Event('change'));
  });
  await page.waitForTimeout(250);
  check((await page.evaluate(() => document.querySelector(".af").getAttribute("data-af-pattern"))) === "stars", "a pattern can be put behind the panel");
  check((await page.locator('.af-col:has-text("How solid the boxes are")').count()) > 0, "and How solid the boxes are shows under it");
  await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
  await page.waitForTimeout(250);
  check(await page.evaluate(() => !!window.__widget && !!window.__widget.querySelector(".af-float")), "the floating player appears, closed, as a round button");

  console.log("Teardown");
  await page.evaluate(() => window.__teardown());
  const left = await page.evaluate(() => ({
    root: !!document.querySelector(".af"),
    btn: !!document.querySelector("[data-af-slot]"),
    counts: window.__counts(),
    tab: !!window.__tabDestroyed,
    deco: !document.querySelector('[data-af-slot]') && !document.querySelector('.af-slot-row'),
    style: Array.from(document.querySelectorAll("style")).some((s) => s.textContent.includes(".af-tabs")),
  }));
  check(!left.root && !left.btn && !left.style, "nothing of the panel is left on the page");
  check(left.counts.backend === 0 && left.counts.listeners === 0, "every listener is gone (" + JSON.stringify(left.counts) + ")");
  check(left.tab && left.deco, "the drawer tab and every button on the page are handed back");
  await context.close();
}


if (section("no stuck hover")) {
  console.log("On a phone, a button tapped off is not left lit");
  const size = SIZES[0];
  const { context, page, errors } = await open(THEMES[0], size);
  await toTab(page, "settings");
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
  await page.waitForTimeout(250);
  await page.evaluate(() => window.__widget.querySelector(".af-float").click());
  await page.waitForTimeout(400);
  const prep = page.locator('[data-p="prep"]');
  const look = () => page.evaluate(() => { const b = window.__widget.querySelector('[data-p="prep"]'); const c = getComputedStyle(b); return { pressed: b.getAttribute("aria-pressed"), bg: c.backgroundColor }; });
  const was = await look();
  await prep.tap();
  await page.waitForTimeout(200);
  const on = await look();
  await prep.tap();
  await page.waitForTimeout(300);
  const off = await look();
  check(on.pressed !== was.pressed && off.pressed === was.pressed, "the button turns on and off (" + [was.pressed, on.pressed, off.pressed].join(" ") + ")");
  check(off.bg === was.bg, "tapped off, it looks as it did before it was turned on (" + was.bg + " then " + off.bg + ")");
  // A real phone keeps :hover on the last thing tapped, which the test
  // browser does not copy. So the rule is read: every hover style of Auto
  // Foley's sits inside @media (hover: hover), where a phone never uses it.
  const loose = await page.evaluate(() => {
    const out = [];
    const walk = (rules, inHover) => {
      for (const r of rules) {
        if (r.cssRules && r.media) walk(r.cssRules, inHover || /hover:\s*hover/.test(r.media.mediaText));
        else if (r.selectorText && /:hover/.test(r.selectorText) && /\.af-/.test(r.selectorText) && !inHover) out.push(r.selectorText);
      }
    };
    for (const sh of document.styleSheets) {
      try { walk(sh.cssRules, false); } catch (_) {}
    }
    return out;
  });
  check(!loose.length, "every hover color is only for a device that hovers (" + loose.slice(0, 4).join(" | ") + ")");
  check(!errors.length, "no errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("lumiverse pictures")) {
  console.log("Pictures for the cast from their characters and personas in Lumiverse");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.click("[data-af-lvpics]");
    await page.waitForTimeout(1200);
    const said = await page.locator("[data-af-lvpicsaid]").textContent().catch(() => "");
    check(/Pictures added for 2 of 3/.test(said), where + ": it fills the people Lumiverse has, and says who it could not (" + said + ")");
    const colors = await page.evaluate(async () => {
      const at = async (url) => { if (!url) return ""; const i = new Image(); await new Promise((r) => { i.onload = r; i.src = url; }); const c = document.createElement("canvas"); c.width = 4; c.height = 4; c.getContext("2d").drawImage(i, 0, 0, 4, 4); const d = c.getContext("2d").getImageData(2, 2, 1, 1).data; return d[2] > 150 && d[1] < 140 ? "blue" : d[1] > 150 ? "green" : "other"; };
      const cast = window.__settings.cast;
      return { a: await at(cast[1].picture), b: cast[2].picture ? "some" : "", c: await at(cast[3].picture) };
    });
    check(colors.a === "blue" && colors.c === "green" && colors.b === "", where + ": the character gets the character's picture, the persona the persona's, and nobody else one (" + JSON.stringify(colors) + ")");
    await page.click("[data-af-lvpics]");
    await page.waitForTimeout(800);
    check(/Pictures added for 0 of 1/.test(await page.locator("[data-af-lvpicsaid]").textContent()), where + ": a picture already there is kept, and only the one without is tried again");
    // One person, from their card.
    const card = page.locator('.af-person[data-person="b"]');
    await card.locator(".af-person-head").click();
    await page.waitForTimeout(400);
    await card.locator("[data-af-lvpic]").click();
    await page.waitForTimeout(800);
    check(/No character or persona in Lumiverse has this name/.test(await card.textContent()), where + ": someone with no picture in Lumiverse is told so on their card");
    // Pressed again for someone who already has it: told so, and nothing is saved.
    const wyn = page.locator('.af-person[data-person="c"]');
    await wyn.locator(".af-person-head").click();
    await page.waitForTimeout(400);
    const saves = await page.evaluate(() => window.__sent.filter((m) => /save|settings/.test(String(m.type))).length);
    await wyn.locator("[data-af-lvpic]").click();
    await page.waitForTimeout(800);
    check(/Wyn already has their Lumiverse picture, so nothing changed\./.test(await wyn.textContent()), where + ": someone who already has their Lumiverse picture is told so on their card");
    check(await page.evaluate((n) => window.__sent.filter((m) => /save|settings/.test(String(m.type))).length === n, saves), where + ": and nothing is saved");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the buttons fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, where + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("saved looks")) {
  console.log("A video look can be saved under a name, used, renamed and deleted");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await openWs(page);
    await page.waitForTimeout(500);
    await wsSec(page, "Saved looks");
    await page.waitForTimeout(300);
    // A look of its own: Typewriter, tall.
    await page.evaluate(() => { window.__settings.videoFont = "type"; });
    await page.evaluate(() => {});
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(300);
    await page.selectOption('[data-af-section="shape"] select >> nth=0', "tall");
    await page.waitForTimeout(300);
    await wsSec(page, "Saved looks");
    await page.fill("[data-af-lookname]", "Noir");
    await page.click("[data-af-looksave]");
    await page.waitForTimeout(300);
    const saved = await page.evaluate(() => window.__settings.videoLooks);
    check(saved.length === 1 && saved[0].name === "Noir" && saved[0].look.videoShape === "tall", where + ": Save this look keeps the look under its name (" + JSON.stringify(saved.map((l) => [l.name, l.look.videoShape])) + ")");
    check(!("videoNames" in saved[0].look) && !("videoNotes" in saved[0].look), where + ": names and notes are not part of a look");
    // Change the shape, then use the look again.
    await wsSec(page, "Shape and words");
    await page.selectOption('[data-af-section="shape"] select >> nth=0', "square");
    await page.waitForTimeout(300);
    await wsSec(page, "Saved looks");
    await page.click("[data-af-lookuse]");
    await page.waitForTimeout(600);
    check(await page.evaluate(() => window.__settings.videoShape === "tall"), where + ": Use puts the look back");
    // Put the look back asks first, then puts the built-in look back. The
    // saved look stays.
    const asked = await page.evaluate(() => window.__asked || 0);
    await page.click('[data-af-studio="lookback"]');
    await page.waitForTimeout(600);
    check((await page.evaluate(() => window.__asked || 0)) === asked + 1, where + ": Back to the built-in look asks first");
    // The shape of the video is the reader's choice, kept as templates keep it.
    check(await page.evaluate(() => window.__settings.videoFont === "book" && window.__settings.videoShape === "tall" && window.__settings.videoLooks.length === 1), where + ": then puts the built-in look back, keeps the shape, and the saved look stays");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the saved looks fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, where + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("smooth close")) {
  console.log("Who is voiced closes to the end with no jump in the last frame");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__widget.querySelector(".af-float").click());
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__widget.querySelector('[data-p="fold"]').click());
    await page.waitForTimeout(800);
    // The player's height on every frame as it closes. The gap above the
    // list goes with it, so the last step is as small as the ones before.
    const steps = await page.evaluate(async () => {
      const card = window.__widget.querySelector(".af-pl");
      const hs = [];
      window.__widget.querySelector('[data-p="fold"]').click();
      const t0 = performance.now();
      while (performance.now() - t0 < 500) {
        await new Promise((r) => requestAnimationFrame(r));
        hs.push(card.getBoundingClientRect().height);
      }
      return hs.slice(1).map((h, i) => hs[i] - h).filter((d) => Math.abs(d) > 0.5);
    });
    const last = steps.length ? steps[steps.length - 1] : 0;
    check(steps.length > 4 && last <= 6, size.name + ": it closes over several frames, and the last step is a small one (" + steps.map((x) => x.toFixed(0)).join(",") + ")");
    check(!errors.length, size.name + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("find someone")) {
  console.log("Find someone lists only the people who match, for a large cast");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    const cards = () => page.evaluate(() => [...document.querySelectorAll(".af-person")].map((c) => c.dataset.person));
    const all = await cards();
    await page.fill("[data-af-castfind]", "FERRY");
    await page.waitForTimeout(500);
    const got = await cards();
    check(got.join() === "b", where + ": typing part of a name lists only who matches, in any case (" + got.join() + ")");
    check(/1 of 4 people match/.test(await page.locator("[data-af-castfound]").textContent()), where + ": and says how many match");
    check(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute("data-af-castfind")), where + ": the box keeps the typing");
    const box = await page.evaluate(() => {
      const f = document.querySelector("[data-af-castfind]");
      const c = getComputedStyle(f);
      // The x is drawn by a rule the test browser does not report on the
      // element, so the rule itself is looked for.
      let x = "";
      for (const sh of document.styleSheets) {
        try {
          for (const r of sh.cssRules) if (r.selectorText && /search-cancel-button/.test(r.selectorText) && /\.af-field/.test(r.selectorText) && r.style) x = r.style.webkitMaskImage || r.style.maskImage || x;
        } catch (_) {}
      }
      return { shadow: c.boxShadow, border: c.borderColor, x };
    });
    const quiet = await page.evaluate(() => { const f = document.createElement("input"); f.className = "af-field"; document.querySelector(".af").appendChild(f); const b = getComputedStyle(f).borderColor; f.remove(); return b; });
    check(box.shadow === "none" && box.border === quiet, where + ": focused, the box has no highlight (" + box.shadow + ", " + box.border + " vs " + quiet + ")");
    check(/svg/.test(box.x), where + ": it has the same x as Auto Retry and Auto Refine to clear it");
    if (shots) await page.locator("[data-af-castfind]").screenshot({ path: shots + "/castfind-" + where + ".png" });
    check(await page.evaluate(() => [...document.querySelectorAll(".af-grip")].every((g) => getComputedStyle(g).display === "none")), where + ": people cannot be moved while it lists them");
    await page.fill("[data-af-castfind]", "zzz");
    await page.waitForTimeout(500);
    check((await cards()).length === 0 && /Nobody in the cast matches/.test(await page.locator("[data-af-castfound]").textContent()), where + ": no match says so");
    await page.fill("[data-af-castfind]", "");
    await page.waitForTimeout(500);
    check((await cards()).join() === all.join(), where + ": an empty box shows everyone again");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the box fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, where + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("voice call")) {
  console.log("Who is voiced looks like a voice call: a green ring while speaking, red when not voiced");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => { window.__wav = [0.2, 3]; window.__clipMs = 6000; window.__widget.querySelector(".af-float").click(); });
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__widget.querySelector('[data-p="fold"]').click());
    await page.waitForTimeout(500);
    const rows = () =>
      page.evaluate(() =>
        [...window.__widget.querySelectorAll(".af-pl-ch")].filter((ch) => !ch.closest("[hidden]")).map((ch) => ({
          id: ch.dataset.person,
          speaking: ch.dataset.speaking,
          off: ch.dataset.off,
          state: ch.querySelector(".af-pl-state").textContent,
          ring: getComputedStyle(ch.querySelector(".af-avatar")).boxShadow,
          badge: getComputedStyle(ch.querySelector(".af-pl-badge")).display,
        })),
      );
    const quiet = await rows();
    const quietMore = await page.evaluate(() => !!window.__widget.querySelector('[data-p="more"]'));
    check(quiet.length > 1 && quiet.every((r) => r.speaking === "false" && !/rgb\(34, 197, 94\)/.test(r.ring)), where + ": with nothing playing, nobody has a ring");
    check(quiet.every((r) => r.state && r.state !== "Speaking"), where + ": each name has a line under it saying what kind of part it is (" + quiet.map((r) => r.state).join(", ") + ")");
    await page.evaluate(() => window.__widget.querySelector('[data-p="play"]').click());
    await page.waitForTimeout(1500);
    const live = await rows();
    // The people in the message come first, in the order they speak, and the
    // rest of the cast is behind one fold.
    check(quiet.length === 4 && !quietMore, where + ": with no message yet, everyone is listed");
    const order = live.map((r) => r.id).join(",");
    const more = await page.evaluate(() => { const b = window.__widget.querySelector('[data-p="more"]'); return b ? b.textContent : ""; });
    check(order === "n,a,b" && /Everyone else \(1\)/.test(more), where + ": during a message, its people are listed in the order they speak, with Everyone else (1) under them (" + order + " | " + more + ")");
    const grow = await page.evaluate(async () => {
      window.__widget.querySelector('[data-p="more"]').click();
      await new Promise((r) => setTimeout(r, 90));
      const mid = window.__widget.querySelector('[data-p="rest"]').getBoundingClientRect().height;
      await new Promise((r) => setTimeout(r, 600));
      return [mid, window.__widget.querySelector('[data-p="rest"]').getBoundingClientRect().height];
    });
    check(grow[0] > 0 && grow[0] < grow[1], where + ": Everyone else opens over several frames (" + grow.map((x) => x.toFixed(1)).join(" of ") + " px)");
    check((await rows()).map((r) => r.id).join(",") === "n,a,b,c", where + ": and shows the rest of the cast");
    const look = await page.evaluate(() => ({
      caret: getComputedStyle(window.__widget.querySelector('[data-p="more"] .af-caret')).transform,
      text: window.__widget.querySelector('[data-p="more"] .af-caret').textContent,
      list: getComputedStyle(window.__widget.querySelector(".af-pl-cast")).overflowY,
      bar: getComputedStyle(window.__widget.querySelector(".af-pl")).scrollbarWidth,
    }));
    // ▶ turned a quarter turn is ▼, so an open fold points down.
    check(look.text === "▶" && /matrix\(6\.\d+e-17, 1, -1, 6\.\d+e-17|matrix\(0, 1, -1, 0/.test(look.caret), where + ": open, its arrow points down, as on every fold (" + look.caret + ")");
    check(look.list === "visible" && look.bar === "none", where + ": the list has no scroll box of its own, and the player draws no scroll bar (" + look.list + ", " + look.bar + ")");
    // With the whole cast open the player is taller than the screen. Nothing
    // in it is squeezed: each part is as tall as what it holds.
    const squeezed = await page.evaluate(() => [...window.__widget.querySelectorAll(".af-pl > *")].filter((n) => !n.hidden && getComputedStyle(n).display !== "none" && n.scrollHeight > n.clientHeight + 2 && getComputedStyle(n).overflowY !== "visible").map((n) => n.className + " " + n.clientHeight + "/" + n.scrollHeight));
    check(!squeezed.length, where + ": no part of the player is squeezed to fit (" + squeezed.join(" | ") + ")");
    const seg = await page.evaluate(() => { const b = window.__widget.querySelector('.af-pl .af-seg .af-segbtn'); return b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().height >= 28; });
    check(seg, where + ": Latest reply and My latest message keep their full height");
    await page.evaluate(() => window.__widget.querySelector('[data-p="more"]').click());
    await page.waitForTimeout(600);
    check((await rows()).map((r) => r.id).join(",") === "n,a,b", where + ": pressed again, it closes");
    const on = live.filter((r) => r.speaking === "true");
    check(on.length === 1 && on[0].state === "Speaking", where + ": the person speaking is marked, and says Speaking (" + JSON.stringify(on.map((r) => r.id)) + ")");
    check(on.length === 1 && /rgb\(34, 197, 94\)/.test(on[0].ring), where + ": with a green ring (" + (on[0] && on[0].ring) + ")");
    check(live.filter((r) => r.speaking === "false").every((r) => !/rgb\(34, 197, 94\)/.test(r.ring)), where + ": and nobody else has one");
    if (shots) await page.locator('[data-p="cast"]').screenshot({ path: shots + "/voice-call-" + where + ".png" });
    // Paused, nobody is speaking.
    await page.evaluate(() => window.__widget.querySelector('[data-p="play"]').click());
    await page.waitForTimeout(500);
    check((await rows()).every((r) => r.speaking === "false"), where + ": paused, the ring goes");
    // Not voiced: a red mic on the picture, and the words say so.
    await page.evaluate(() => window.__widget.querySelectorAll(".af-pl-ch .af-round")[1].click());
    await page.waitForTimeout(300);
    const muted = (await rows())[1];
    check(muted.off === "true" && muted.state === "Not voiced" && muted.badge === "grid", where + ": someone not voiced has a red mic on their picture and says Not voiced (" + JSON.stringify(muted) + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length, where + ": the list fits. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, where + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("video edges")) {
  console.log("Darken the edges of a video, or leave them as they are");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await openWs(page);
  await page.waitForTimeout(600);
  await wsSec(page, "Background");
  await page.waitForTimeout(300);
  const corner = () => page.evaluate(() => { const d = document.querySelector("[data-af-videopreview]").getContext("2d").getImageData(20, 20, 1, 1).data; return d[0] + d[1] + d[2]; });
  const set = async (v) => {
    await page.evaluate((v) => { const r = document.querySelector('[data-af-row="videoEdges"] input[type="range"]'); r.value = String(v); r.dispatchEvent(new Event("input", { bubbles: true })); }, v);
    await page.waitForTimeout(500);
  };
  const half = await corner();
  await set(0);
  const none = await corner();
  await set(100);
  const full = await corner();
  check(none > half && half > full, "the corners are darkest at 100, lighter at 50, and lightest when off (" + [full, half, none].join(", ") + ")");
  check(await page.evaluate(() => window.__settings.videoEdges === 100), "and the choice is saved");
  // A color of their own: the corner takes it on.
  await page.locator('[data-af-colorswatch="videoEdgeColor"]').click();
  await page.waitForTimeout(300);
  await page.fill('[data-af-colorcode="videoEdgeColor"]', "#c02040");
  await page.locator('[data-af-colorcode="videoEdgeColor"]').dispatchEvent("change");
  await page.waitForTimeout(600);
  const tint = await page.evaluate(() => { const d = document.querySelector("[data-af-videopreview]").getContext("2d").getImageData(20, 20, 1, 1).data; return [d[0], d[1], d[2]]; });
  check(tint[0] > tint[1] + 40 && tint[0] > tint[2] + 20, "Color of the edges colors the edges (" + tint.join(",") + ")");
  check(await page.evaluate(() => window.__settings.videoEdgeColor === "#c02040"), "and is saved");
  check(!errors.length, "no errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("on air")) {
  console.log("The On air light and the script page");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => { window.__wav = [0.2, 3]; window.__clipMs = 6000; window.__widget.querySelector(".af-float").click(); });
    await page.waitForTimeout(500);
    const air = () => page.evaluate(() => Array.from(document.querySelectorAll(".af-air")).map((a) => a.dataset.on));
    check((await air()).every((x) => x === "off"), where + ": the light is dim before anything plays");
    await page.evaluate(() => window.__widget.querySelector('[data-p="play"]').click());
    await page.waitForTimeout(1500);
    await toTab(page, "stage");
    await page.waitForTimeout(400);
    const lit = await air();
    check(lit.length === 2 && lit.every((x) => x === "on"), where + ": the light is on in the player and on the Stage while it plays (" + lit.join(",") + ")");
    const page1 = await page.evaluate(() => ({
      rule: getComputedStyle(window.__widget.querySelector('[data-p="said"]')).borderLeftWidth,
      who: window.__widget.querySelector('[data-p="said"]').dataset.who,
      cap: window.__widget.querySelector('[data-p="cap"]').textContent,
      capFits: (() => { const c = window.__widget.querySelector('[data-p="cap"]'); return c.scrollWidth <= c.clientWidth + 1 && c.getBoundingClientRect().height < 16; })(),
    }));
    check(page1.rule === "3px" && page1.who === "narrator", where + ": the line has a margin rule in the speaker's color (" + JSON.stringify(page1) + ")");
    check(/^Part 1 of \d+$/.test(page1.cap) && page1.capFits, where + ": the part count fits on one line beside the light (" + page1.cap + ")");
    await page.evaluate(() => window.__widget.querySelector('[data-p="play"]').click());
    await page.waitForTimeout(400);
    check((await air()).every((x) => x === "paused"), where + ": the light turns amber while paused");
    await page.evaluate(() => window.__widget.querySelector('[data-p="stop"]').click());
    await page.waitForTimeout(400);
    check((await air()).every((x) => x === "off"), where + ": the light goes dim when it stops");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length, where + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("player")) {
  console.log("The floating player");
  for (const size of SIZES) {
    for (const zoom of [0.85, 1, 1.25]) {
      const { context, page, errors } = await open(THEMES[0], size, zoom);
      const where = size.name + ", zoom " + zoom;
      await toTab(page, "settings");
      await page.waitForTimeout(200);
      await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
      await page.waitForTimeout(250);
      const moving = await page.evaluate(() => {
        window.__widget.querySelector(".af-float").click();
        const card = window.__widget.querySelector(".af-pl");
        return !!card && card.getAnimations().some((x) => /circle/.test(JSON.stringify(x.effect.getKeyframes())));
      });
      check(moving, where + ": the player opens out of the round button as a growing circle");
      await page.waitForTimeout(400);
      check(await page.evaluate(() => !!window.__widget.querySelector(".af-pl")), where + ": a tap opens the player");
      const fit = await page.evaluate(() => {
        const w = window.__widget.getBoundingClientRect();
        const c = window.__widget.querySelector(".af-pl").getBoundingClientRect();
        return { w: w.width, h: w.height, cw: c.width, ch: c.height, right: w.right, vw: window.innerWidth };
      });
      check(fit.h + 0.5 >= fit.ch && fit.right <= fit.vw + 0.5, where + ": the widget holds the whole card and stays on screen (" + JSON.stringify(fit) + ")");
      if (size.touch) {
        const small = await page.evaluate(() => Array.from(window.__widget.querySelectorAll("button")).filter((b) => b.getBoundingClientRect().height && b.getBoundingClientRect().height / (parseFloat(getComputedStyle(document.documentElement).zoom) || 1) < 32).map((b) => (b.getAttribute("aria-label") || b.textContent) + " " + Math.round(b.getBoundingClientRect().height)));
        check(!small.length, where + ": the player's tap targets are at least 32px. " + small.slice(0, 3).join("; "));
      }
      const before = await page.evaluate(() => (window.__sent || []).filter((m) => m.type === "direct").length);
      // Long clips, so the message is still playing when the strip is read.
      await page.evaluate(() => (window.__clipMs = 4000));
      await page.evaluate(() => window.__widget.querySelector('[data-p="play"]').click());
      await page.waitForTimeout(600);
      check((await page.evaluate(() => (window.__sent || []).filter((m) => m.type === "direct").length)) > before, where + ": Play performs the latest reply");
      const prep = await page.evaluate(async () => {
        const b = window.__widget.querySelector('[data-p="prep"]');
        const was = b.getAttribute("aria-pressed");
        b.click();
        await new Promise((r) => setTimeout(r, 30));
        const mid = b.getAttribute("aria-pressed");
        b.click();
        await new Promise((r) => setTimeout(r, 30));
        return [was, mid, b.getAttribute("aria-pressed")];
      });
      check(prep[0] !== prep[1] && prep[2] === prep[0], where + ": Prepare replies ahead switches over and back again from the player (" + prep.join() + ")");
      const chip = await page.evaluate(async () => {
        const b = window.__widget.querySelector('[data-sw="soundsOn"]');
        const was = b.checked;
        b.click();
        await new Promise((r) => setTimeout(r, 50));
        return [was, b.checked, window.__settings.soundsOn];
      });
      check(chip[0] === true && chip[1] === false, where + ": a quick switch is the panel's own switch, and turns its setting off");
      const fmid = await page.evaluate(async () => {
        window.__widget.querySelector('[data-p="fold"]').click();
        await new Promise((r) => setTimeout(r, 120));
        return window.__widget.querySelector('[data-p="cast"]').getBoundingClientRect().height;
      });
      await page.waitForTimeout(500);
      const fend = await page.evaluate(() => window.__widget.querySelector('[data-p="cast"]').getBoundingClientRect().height);
      check(fmid > 0 && fmid < fend, where + ": Who is voiced opens over several frames (" + fmid.toFixed(1) + " of " + fend.toFixed(1) + " px)");
      const lv = await page.evaluate(() => {
        const w = window.__widget.getBoundingClientRect();
        const c = window.__widget.querySelector(".af-pl").getBoundingClientRect();
        return { n: window.__widget.querySelectorAll(".af-pl-ch").length, fits: w.height + 0.5 >= c.height };
      });
      check(lv.n > 0 && lv.fits, where + ": Who is voiced lists the cast, and the widget grows with it (" + JSON.stringify(lv) + ")");
      const strip = await page.evaluate(() => window.__widget.querySelectorAll('[data-p="strip"] [data-at]').length);
      check(strip > 0, where + ": the strip has a mark for each part of the message (" + strip + ")");
      if (zoom === 1 && shots) {
        await page.evaluate(() => (window.__widget.style.zIndex = "9999"));
        await page.screenshot({ path: join(shots, "player-" + size.name + ".png") });
      }
      await page.evaluate(() => window.__widget.querySelector('[data-p="menu"]').click());
      await page.waitForTimeout(150);
      check(await page.evaluate(() => !!window.__menu && ["hide", "open"].every((k) => window.__menu.items.some((i) => i.key === k))), where + ": More offers Open the Auto Foley tab and Hide the player");
      const closing = await page.evaluate(() => {
        const card = window.__widget.querySelector(".af-pl");
        window.__widget.querySelector('[data-p="close"]').click();
        return card.getAnimations().some((x) => /circle/.test(JSON.stringify(x.effect.getKeyframes())));
      });
      check(closing, where + ": the player draws back into the round button over several frames");
      await page.waitForTimeout(600);
      check(await page.evaluate(() => !!window.__widget.querySelector(".af-float") && !window.__widget.querySelector(".af-pl")), where + ": closing it leaves the round button");
      check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
      await context.close();
    }
  }
}

if (section("hold")) {
  console.log("Press and hold on the floating player");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1);
    const where = size.name;
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(250);
    const hold = await page.evaluate(async () => {
      window.__menu = null;
      const b = window.__widget.querySelector(".af-float");
      const r = b.getBoundingClientRect();
      const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true };
      b.dispatchEvent(new PointerEvent("pointerdown", at));
      await new Promise((r2) => setTimeout(r2, 60));
      const early = parseFloat(getComputedStyle(b.querySelector(".af-hold")).opacity);
      await new Promise((r2) => setTimeout(r2, 280));
      const mid = parseFloat(getComputedStyle(b.querySelector(".af-hold")).opacity);
      await new Promise((r2) => setTimeout(r2, 300));
      const menu = window.__menu;
      window.dispatchEvent(new PointerEvent("pointerup", at));
      b.click();
      await new Promise((r2) => setTimeout(r2, 50));
      return { early, mid, menu, opened: !!window.__widget.querySelector(".af-pl") };
    });
    check(hold.early < 0.2 && hold.mid > 0.8, where + ": the hold ring shows only once a press outlasts a tap (" + hold.early + ", " + hold.mid + ")");
    check(!!hold.menu, where + ": a press and hold opens the menu");
    const items = (hold.menu && hold.menu.items) || [];
    const lines = items.filter((i) => i.type === "divider").length;
    check(lines >= 1 && items[0].type !== "divider" && items[items.length - 1].type !== "divider", where + ": the menu is in groups, with a line between them (" + items.map((i) => i.type === "divider" ? "|" : i.key).join(" ") + ")");
    check(["player", "open", "hide"].every((k) => items.some((i) => i.key === k)), where + ": the menu opens the player, the tab, and hides the button");
    check(!hold.opened, where + ": letting go after the menu opened does not also open the player");
    const drag = await page.evaluate(async () => {
      window.__menu = null;
      const b = window.__widget.querySelector(".af-float");
      b.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100, bubbles: true }));
      window.dispatchEvent(new PointerEvent("pointermove", { clientX: 130, clientY: 100 }));
      await new Promise((r2) => setTimeout(r2, 620));
      window.dispatchEvent(new PointerEvent("pointerup", { clientX: 130, clientY: 100 }));
      return !!window.__menu;
    });
    check(!drag, where + ": dragging the button opens no menu");
    const right = await page.evaluate(async () => {
      window.__menu = null;
      window.__widget.querySelector(".af-float").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      await new Promise((r2) => setTimeout(r2, 50));
      return !!window.__menu;
    });
    check(right, where + ": a right click opens the menu");
    const tap = await page.evaluate(async () => {
      window.__menu = null;
      const b = window.__widget.querySelector(".af-float");
      b.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100, bubbles: true }));
      window.dispatchEvent(new PointerEvent("pointerup", { clientX: 100, clientY: 100 }));
      b.click();
      await new Promise((r2) => setTimeout(r2, 650));
      return { menu: !!window.__menu, opened: !!window.__widget.querySelector(".af-pl") };
    });
    check(tap.opened && !tap.menu, where + ": a tap opens the player and no menu");
    const line = await page.evaluate(() => {
      const hr = window.__widget.querySelector(".af-pl-line");
      if (!hr) return null;
      const r = hr.getBoundingClientRect();
      const seg = window.__widget.querySelector(".af-pl .af-seg").getBoundingClientRect();
      const mix = window.__widget.querySelector(".af-pl-mix").getBoundingClientRect();
      return { w: r.width, top: parseFloat(getComputedStyle(hr).borderTopWidth), below: r.top >= seg.bottom - 0.5, above: r.bottom <= mix.top + 0.5 };
    });
    check(!!line && line.w > 100 && line.top >= 1 && line.below && line.above, where + ": a line divides playing from the options under it (" + JSON.stringify(line) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  {
    const { context, page } = await open(THEMES[0], SIZES[0], 1);
    // After the teardown, which sends any save still waiting, so that save
    // cannot write over this one.
    await page.evaluate(() => window.__teardown());
    await page.evaluate(() => (window.__settings.reduceMotion = true));
    await page.evaluate(() => {
      document.getElementById("drawer").innerHTML = "";
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(150);
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(250);
    const still = await page.evaluate(async () => {
      window.__menu = null;
      const b = window.__widget.querySelector(".af-float");
      b.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100, bubbles: true }));
      await new Promise((r2) => setTimeout(r2, 300));
      const shown = getComputedStyle(b.querySelector(".af-hold")).display;
      await new Promise((r2) => setTimeout(r2, 300));
      window.dispatchEvent(new PointerEvent("pointerup", { clientX: 100, clientY: 100 }));
      return { shown, menu: !!window.__menu };
    });
    check(still.shown === "none" && still.menu, "with Reduce motion on, a hold opens the menu with no ring drawn (" + still.shown + ")");
    await context.close();
  }
}

if (section("engines")) {
  console.log("Voice engines in the Cast and Settings tabs");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "cast");
    await page.waitForTimeout(250);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(400);
    const first = page.locator(".af-person").first();
    check((await first.locator('label:has-text("Connection")').count()) >= 1, size.name + ": a person can speak through another connection");
    check((await first.locator(".af-note", { hasText: "Engine: ElevenLabs v3 or v4" }).count()) === 1, size.name + ": the person card names the engine and what it can do");
    const sel = first.locator(".af-voicebox select").first();
    await sel.selectOption("t2");
    await page.waitForTimeout(400);
    check((await first.locator(".af-note", { hasText: "Engine: Fish Audio S2 or Drama 3" }).count()) === 1, size.name + ": picking Fish shows the Fish engine");
    check((await first.locator('label:has-text("Similarity")').count()) === 0, size.name + ": ElevenLabs-only settings are hidden for Fish");
    const options = await sel.locator("option").allTextContents();
    check(!options.some((o) => /Kokoro/.test(o)), size.name + ": a provider that cannot act is not listed (" + options.join(" | ") + ")");
    await sel.selectOption("t4");
    await page.waitForTimeout(400);
    check((await first.locator(".af-bad", { hasText: "works only with models that act out tags" }).count()) >= 1, size.name + ": a model with no tags says it cannot be used, and what to pick");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length, size.name + ": the cast card fits. " + m.overflow.slice(0, 2).join("; "));
    check(!m.small.length, size.name + ": its tap targets are big enough. " + m.small.slice(0, 2).join("; "));
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    check((await page.locator('label:has-text("What this connection runs")').count()) === 0, size.name + ": an ElevenLabs connection is not asked what it runs");
    await page.locator('[data-af-row] select').filter({ has: page.locator('option[value="t3"]') }).first().selectOption("t3");
    await page.waitForTimeout(300);
    check((await page.locator('label:has-text("What this connection runs")').count()) === 1, size.name + ": an OpenAI-style connection can be named a Chatterbox-Turbo server");
    check((await page.locator(".af-note", { hasText: "Engine: Chatterbox-Turbo" }).count()) === 1, size.name + ": a server named Chatterbox is found as Chatterbox-Turbo");
    await toTab(page, "director");
    await page.waitForTimeout(300);
    const notes = await page.evaluate(() => {
      const card = Array.from(document.querySelectorAll(".af-card")).find((c) => /Notes for each voice engine/.test(c.textContent));
      const now = card.querySelector("[data-af-engine-now]");
      const folds = Array.from(card.querySelectorAll(".af-fold")).map((f) => f.textContent.replace("▶", "").trim());
      return { now: now ? now.textContent : "", first: card.querySelector("[data-af-engine-now], .af-fold") === now, folds };
    });
    check(/In use now: Chatterbox-Turbo/.test(notes.now) && notes.first && notes.folds.length === 1 && notes.folds[0] === "Other engines (5)", size.name + ": the engine in use is first and open, and the others are in one fold (" + notes.folds.join(" | ") + ")");
    check((await page.locator('[data-af-engine-note="chatterbox_turbo"] textarea').count()) === 1, size.name + ": the note for the engine in use can be read and changed");
    const rest = page.locator("[data-af-engine-rest] > .af-fold");
    await rest.scrollIntoViewIfNeeded();
    await rest.click();
    await page.waitForTimeout(500);
    const inner = await page.evaluate(() => Array.from(document.querySelectorAll("[data-af-engine-rest] .af-foldbody .af-fold")).map((f) => f.textContent.replace("▶", "").replace("▼", "").trim()));
    check(inner.length === 5 && inner.indexOf("Chatterbox-Turbo") < 0, size.name + ": opened, it holds a fold for each other engine (" + inner.join(" | ") + ")");
    const dm = await page.evaluate(MEASURE, size.touch);
    check(!dm.overflow.length, size.name + ": the Director tab fits with Other engines open. " + dm.overflow.slice(0, 2).join("; "));
    check(!dm.small.length, size.name + ": its tap targets are big enough. " + dm.small.slice(0, 2).join("; "));
    check((await page.locator("[data-af-engine-rest] .af-note", { hasText: "Their notes are not sent while Auto Foley’s connection runs Chatterbox-Turbo." }).count()) === 1, size.name + ": it says their notes are not sent");
    // Chatterbox-Turbo cannot make a sound inside a line, so there is no
    // choice of how sounds are made.
    check((await page.locator("[data-af-soundstyle]").count()) === 0, size.name + ": on Chatterbox-Turbo, How sounds are made is not shown");
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    await page.locator('[data-af-row] select').filter({ has: page.locator('option[value="t3"]') }).first().selectOption("");
    await page.waitForTimeout(300);
    await toTab(page, "director");
    await page.waitForTimeout(300);
    check((await page.locator("[data-af-soundstyle]").count()) === 1, size.name + ": on ElevenLabs, How sounds are made is shown");
    check((await page.locator("[data-af-engine-now]", { hasText: "In use now: ElevenLabs" }).count()) === 1, size.name + ": the engine in use follows the connection");
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("sync")) {
  console.log("The words light up with the voice");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  // Each clip: 0.8 s of quiet, then 1.6 s of voice.
  await page.evaluate(() => {
    window.__wav = [0.8, 1.6];
    window.__clipMs = 2400;
  });
  await toTab(page, "stage");
  await page.waitForTimeout(200);
  await pressMessage(page);
  await page.waitForFunction(() => document.querySelector('[data-af="theater"]') && document.querySelector('[data-af="theater"]').dataset.state === "voice", null, { timeout: 8000 });
  const t0 = Date.now();
  const lit = () => page.evaluate(() => [document.querySelectorAll('[data-af="line"] .af-w.af-said').length, document.querySelectorAll('[data-af="line"] .af-w').length]);
  await page.waitForTimeout(Math.max(0, 450 - (Date.now() - t0)));
  const early = await lit();
  check(early[1] > 0 && early[0] === 0, "no word is lit while the clip is still quiet (" + early.join(" of ") + ")");
  await page.waitForTimeout(Math.max(0, 2250 - (Date.now() - t0)));
  const late = await lit();
  check(late[1] > 0 && late[0] === late[1], "every word is lit by the end of the voice (" + late.join(" of ") + ")");
  // The word being said is lit whole, with only its color changing, so it
  // stays in place in the theme's own font. Nothing is drawn on top of it.
  const looks = await page.evaluate(async () => {
    window.__clipMs = 2400;
    const out = [];
    for (let k = 0; k < 30; k++) {
      for (const w of document.querySelectorAll('[data-af="line"] .af-w.af-said')) {
        out.push([w.children.length, getComputedStyle(w, "::after").content, getComputedStyle(w).color]);
      }
      await new Promise((r) => requestAnimationFrame(r));
    }
    return out;
  });
  check(looks.length > 0 && looks.every((x) => x[0] === 0 && (x[1] === "none" || x[1] === "normal")), "a lit word is the word itself, with nothing drawn over it");
  check(looks.every((x) => !/rgba\(0, 0, 0, 0\)|transparent/.test(x[2])), "a lit word is never see-through");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1]);
    await page.evaluate(() => {
      window.__wav = [0.8, 1.6];
      window.__clipMs = 2400;
    });
    await toTab(page, "stage");
    await page.waitForTimeout(200);
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('[data-af="theater"]') && document.querySelector('[data-af="theater"]').dataset.state === "voice", null, { timeout: 8000 });
  // The first word lights when the voice starts, at 0.8 s on the clip's
    // clock, and not before it.
    const first = await page.evaluate(async () => {
      const playing = () => window.__Audio.all.filter((a) => !a.paused && a.dataset && a.dataset.kind === "voice").pop();
      for (let k = 0; k < 120; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        const a = playing();
        if (a && document.querySelectorAll('[data-af="line"] .af-w.af-said').length) return a.currentTime;
      }
      return null;
    });
    check(first !== null && first >= 0.78, "the first word lights when the voice starts, not before it (at " + (first === null ? "never" : first.toFixed(3)) + " s of 0.8)");
    check(!errors.length, "first word: no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
  // A device that reports a delay on its sound output. The audio's own clock
  // already allows for it, so the first word still lights when the voice
  // starts, and not that delay later.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      try {
        const A = window.AudioContext || window.webkitAudioContext;
        if (A) Object.defineProperty(A.prototype, "outputLatency", { get: () => 0.3, configurable: true });
      } catch (_) {}
    });
    await page.evaluate(() => {
      window.__wav = [0.8, 1.6];
      window.__clipMs = 2400;
    });
    await toTab(page, "stage");
    await page.waitForTimeout(600);
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('[data-af="theater"]') && document.querySelector('[data-af="theater"]').dataset.state === "voice", null, { timeout: 8000 });
    const first = await page.evaluate(async () => {
      const playing = () => window.__Audio.all.filter((a) => !a.paused && a.dataset && a.dataset.kind === "voice").pop();
      for (let k = 0; k < 150; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        const a = playing();
        if (a && document.querySelectorAll('[data-af="line"] .af-w.af-said').length) return a.currentTime;
      }
      return null;
    });
    check(first !== null && first >= 0.78 && first < 0.95, "with a sound delay reported, the first word still lights when the voice starts (at " + (first === null ? "never" : first.toFixed(3)) + " s of 0.8)");
    check(!errors.length, "sound delay: no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("steady clock")) {
  console.log("On a device whose audio clock moves in steps, the lit words still move one at a time");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  // 12 words over 1.2 s of voice, and a clock that moves every 0.25 s, so
  // each step of the clock is about 2.5 words.
  await page.evaluate(() => {
    window.__wav = [0.05, 1.2];
    window.__clipMs = 1300;
    window.__coarseClock = 0.25;
  });
  await toTab(page, "stage");
  await page.waitForTimeout(200);
  await pressMessage(page);
  await page.waitForFunction(() => document.querySelector('[data-af="theater"]') && document.querySelector('[data-af="theater"]').dataset.state === "voice", null, { timeout: 8000 });
  const counts = await page.evaluate(async () => {
    const out = [];
    for (let k = 0; k < 75; k++) {
      await new Promise((r) => requestAnimationFrame(r));
      out.push(document.querySelectorAll('[data-af="line"] .af-w.af-said').length);
    }
    return out;
  });
  let most = 0;
  for (let k = 1; k < counts.length; k++) if (counts[k] > counts[k - 1]) most = Math.max(most, counts[k] - counts[k - 1]);
  check(Math.max(...counts) >= 8, "the words light as the voice goes (" + Math.max(...counts) + " lit)");
  check(most <= 2, "at most 2 words light in one frame (most: " + most + ", " + counts.join(",") + ")");
  check(counts.every((c, k) => k === 0 || c >= counts[k - 1]), "a lit word never goes dark again while the line plays (" + counts.join(",") + ")");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("script status")) {
  console.log("The status says the Director is writing only when it is asked, and prices give a cost");
  for (const asked of [false, true]) {
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.evaluate((asked) => {
      window.__directHold = 900;
      if (asked) window.__directingAt = 100;
    }, asked);
    await toTab(page, "stage");
    await page.waitForTimeout(150);
    await pressMessage(page);
    await page.waitForTimeout(400);
    const said = (await page.locator('[data-af="sub"]').textContent()) || "";
    if (!asked) check(said.includes("Getting the script") && !said.includes("Director is writing"), "a kept script says it is getting the script (" + said + ")");
    else check(said.includes("The Director is writing the script"), "once the Director is asked, it says so (" + said + ")");
    check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
  {
    // A script played from what was kept says so.
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.evaluate(() => { window.__fromKept = true; });
    await toTab(page, "stage");
    await page.waitForTimeout(150);
    await pressMessage(page);
    await page.waitForTimeout(300);
    const used = (await page.locator('[data-af="used"]').textContent()) || "";
    check(used.startsWith("Saved script. The Director was not asked again."), "a saved script says so in Now playing (" + used + ")");
    // A script the Director could not direct says so, and what to press.
    await page.evaluate(() => { window.__fallback = true; });
    await page.evaluate(() => document.querySelector('[data-af="stop"]').click());
    await page.waitForTimeout(200);
    await pressMessage(page);
    await page.waitForTimeout(400);
    const fell = (await page.locator('[data-af="used"]').textContent()) || "";
    check(fell.startsWith("Saved script, read as written: the Director could not direct this message.") && fell.includes("Direct again tries the Director."), "a script read as written says why, and what Direct again does (" + fell + ")");
    check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await toTab(page, "director");
  await page.waitForTimeout(150);
  check(await page.evaluate(() => { const b = document.querySelector('[data-af-row="costOut"] input'); return b.value === "0" && !b.placeholder; }), "a price box shows its number, 0 by default, with no gray placeholder, as in Auto Refine");
  // Pasted, as a price is copied off a provider's page.
  await page.evaluate(() => {
    const box = document.querySelector('[data-af-row="costIn"] input');
    const data = new DataTransfer();
    data.setData("text", "$1.00 / 1M input tokens");
    box.focus();
    box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    box.blur();
  });
  check(await page.evaluate(() => { const b = document.querySelector('[data-af-row="costIn"] input'); return b.type === "number" && b.min === "0" && b.max === "10000"; }), "a price box is a number box from 0 to 10000, as in Auto Retry and Auto Refine");
  await page.fill('[data-af-row="costOut"] input', "2");
  await page.locator('[data-af-row="costOut"] input').blur();
  await page.waitForTimeout(100);
  check((await page.locator('[data-af-row="costIn"] input').inputValue()) === "1", "a pasted price line keeps its number");
  await toTab(page, "stage");
  await page.waitForTimeout(150);
  await pressMessage(page);
  await page.waitForTimeout(300);
  const used = (await page.locator('[data-af="used"]').textContent()) || "";
  check(used.includes("Cost: about 0.0023"), "with prices set, Now playing gives the cost (" + used + ")");
  const m = await page.evaluate(MEASURE, true);
  check(!m.overflow.length && !m.small.length, "the Stage fits on a phone. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("message player shadow")) {
  console.log("The player under each message has a shadow of its own, and it is not cut off");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      const msg = document.querySelector('[data-message-id="m1"]');
      const p = msg.querySelector("p");
      const content = document.createElement("div");
      content.setAttribute("data-component", "MessageContent");
      p.replaceWith(content);
      content.appendChild(p);
      // Room around the message, so a shadow that is drawn can be seen.
      msg.style.padding = "0 40px";
      const mount = document.createElement("span");
      mount.setAttribute("data-spindle-mount", "message_body_after");
      mount.setAttribute("data-spindle-scope", "message:m1:minimal:body-after");
      mount.style.display = "contents";
      content.after(mount);
      window.__clipMs = 4000;
      window.__wav = [0.05, 0.5];
    });
    await pressMessage(page);
    await page.waitForTimeout(2200);
    await toTab(page, "settings");
    await page.waitForTimeout(400);
    const shadow = () => page.evaluate(() => getComputedStyle(document.querySelector("[data-af-player] .af-mp-box")).boxShadow);
    const theme = await shadow();
    // A strong red shadow, then the pixels just left of the player.
    await page.evaluate(() => document.querySelector('[data-af-colorswatch="mpShadowInk"]').click());
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const box = document.querySelector('[data-af-colorcode="mpShadowInk"]');
      box.value = "#ff0000";
      box.dispatchEvent(new Event("change", { bubbles: true }));
      for (const [key, v] of [["mpShadowDark", 100], ["mpShadowSoft", 16]]) {
        const r = document.querySelector('[data-af-row="' + key + '"] input[type=range]');
        r.value = String(v);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        r.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    await page.waitForTimeout(400);
    const red = await shadow();
    await page.evaluate(() => document.querySelector("[data-af-player]").scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const pill = await page.evaluate(() => {
      const r = document.querySelector("[data-af-player] .af-mp-box").getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    // The six pixels just left of the player, where a soft shadow is
    // strongest. Cut off at the edge, they are the page's own color.
    const shot = await page.screenshot({ clip: { x: Math.max(0, pill.x - 7), y: pill.y + pill.h / 2 - 2, width: 6, height: 4 } });
    const reds = await page.evaluate(async (b64) => {
      const im = new Image();
      im.src = "data:image/png;base64," + b64;
      await im.decode();
      const c = document.createElement("canvas");
      c.width = im.width;
      c.height = im.height;
      const g = c.getContext("2d");
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 70 && d[i] > d[i + 1] * 2 && d[i] > d[i + 2] * 1.6) n++;
      return n;
    }, shot.toString("base64"));
    check(theme !== "none" && /255, 0, 0/.test(red), size.name + ": it is the theme's shadow by default, and the color picked at once (" + [theme, red].join(" | ") + ")");
    check(reds > 4, size.name + ": the shadow shows past the player's edge, not cut off (" + reds + " red pixels left of it)");
    await page.evaluate(() => document.querySelector('[data-af-row="mpShadow"] .af-box').click());
    await page.waitForTimeout(300);
    check((await shadow()) === "none", size.name + ": off, the player has no shadow");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Settings tab fits with the shadow rows open. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("message player")) {
  console.log("A performed message gets a player under its text, lined up with it, in both chat modes");
  for (const mode of ["bubble", "minimal"]) for (const size of SIZES) {
    const where = mode + ", " + size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    // As Lumiverse lays a message out. Bubble: the text in a padded box,
    // then the place it leaves for an extension. Minimal: the message text
    // with no padding of its own, then the same place.
    await page.evaluate((mode) => {
      const msg = document.querySelector('[data-message-id="m1"]');
      const p = msg.querySelector("p");
      const content = document.createElement("div");
      if (mode === "bubble") {
        content.className = "content";
        content.style.padding = "0 22px";
      } else content.setAttribute("data-component", "MessageContent");
      p.replaceWith(content);
      content.appendChild(p);
      const mount = document.createElement("span");
      mount.setAttribute("data-spindle-mount", "message_body_after");
      mount.setAttribute("data-spindle-scope", "message:m1:" + mode + ":body-after");
      mount.style.display = "contents";
      content.after(mount);
      window.__clipMs = 4000;
      window.__wav = [0.05, 0.5];
    }, mode);
    await page.waitForTimeout(400);
    check((await page.locator("[data-af-player]").count()) === 0, where + ": no player before the message is performed");
    const look = () =>
      page.evaluate(() => {
        const box = document.querySelector("[data-af-player]");
        if (!box) return null;
        const inner = box.firstElementChild;
        const pill = box.querySelector(".af-mp-box").getBoundingClientRect();
        const text = box.querySelector("[data-af-mp=text]").getBoundingClientRect();
        const btn = box.querySelector("[data-af-mp=play]").getBoundingClientRect();
        const msg = document.querySelector('[data-message-id="m1"]').getBoundingClientRect();
        return {
          open: box.hasAttribute("data-open"),
          pad: getComputedStyle(inner).paddingLeft,
          label: box.querySelector("[data-af-mp=play]").getAttribute("aria-label"),
          text: box.querySelector("[data-af-mp=text]").textContent,
          btnH: btn.height,
          inside: pill.left >= msg.left - 1 && pill.right <= msg.right + 1 && text.right <= pill.right + 1,
          mid: Math.abs((pill.left + pill.right) / 2 - (msg.left + msg.right) / 2),
          sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          cut: box.querySelector("[data-af-mp=text]").scrollWidth > box.querySelector("[data-af-mp=text]").clientWidth,
        };
      });
    // While the Director writes, with the longest words it shows and a
    // large font, it still fits inside the message.
    await page.evaluate(() => {
      window.__directHold = 1500;
      window.__directingAt = 50;
    });
    const bigStyle = await page.addStyleTag({ content: '[data-message-id="m1"]{font-size:26px}' });
    await pressMessage(page);
    await page.waitForTimeout(400);
    const busy = await look();
    // The wait counts its seconds, so the words are the longest they get.
    check(!!busy && /^Writing the script, \d+ s$/.test(busy.text) && busy.inside && !busy.sideways, where + ": while the script is written, with a large font, it fits inside the message (" + JSON.stringify(busy) + ")");
    await bigStyle.evaluate((n) => n.remove());
    await page.waitForTimeout(1800);
    const got = await look();
    if (shots) await page.locator('[data-message-id="m1"]').screenshot({ path: shots + "/message-player-" + mode + "-" + size.name + ".png" });
    check(!!got && got.open, where + ": the player opens under the message");
    check(!!got && got.pad === (mode === "bubble" ? "22px" : "0px"), where + ": it has the message text's side padding (" + (got && got.pad) + ")");
    check(!!got && got.label === "Pause" && /^Part \d+ of \d+/.test(got.text), where + ": while it plays, it says the part and offers Pause (" + JSON.stringify(got) + ")");
    check(!!got && got.inside && !got.sideways, where + ": it fits inside the message, with no sideways scrolling");
    check(!!got && !got.cut, where + ": with room to spare, its words are not cut off (" + (got && got.text) + ")");
    if (size.touch) check(!!got && got.btnH >= 32, where + ": its button is at least 32 pixels high (" + (got && got.btnH) + ")");
    // Next and Back move through the message.
    const partNow = () => page.evaluate(() => (document.querySelector("[data-af-player] [data-af-mp=text]").textContent.match(/Part (\d+)/) || [])[1] || "");
    const p0 = await partNow();
    await page.evaluate(() => document.querySelector("[data-af-player] [data-af-mp=next]").click());
    await page.waitForTimeout(300);
    const p1 = await partNow();
    await page.evaluate(() => document.querySelector("[data-af-player] [data-af-mp=back]").click());
    await page.waitForTimeout(300);
    const p2 = await partNow();
    check(Number(p1) === Number(p0) + 1 && Number(p2) === Number(p0), where + ": Next moves on one part and Back returns (" + [p0, p1, p2].join(" ") + ")");
    // A tap near the end of the line goes to the last part.
    const total = await page.evaluate(() => Number((document.querySelector("[data-af-player] [data-af-mp=text]").textContent.match(/of (\d+)/) || [])[1] || 0));
    const seekBox = await page.locator("[data-af-player] [data-af-mp=seek]").boundingBox();
    await page.mouse.click(seekBox.x + seekBox.width - 3, seekBox.y + seekBox.height / 2);
    await page.waitForTimeout(300);
    const p3 = await partNow();
    check(total > 1 && Number(p3) === total, where + ": a tap near the end of the line goes to the last part (" + p3 + " of " + total + ")");
    if (size.touch) check(seekBox.height >= 32, where + ": the line is at least 32 pixels tall to tap (" + seekBox.height + ")");
    if (size.touch) {
      const small = await page.evaluate(() => Array.from(document.querySelectorAll("[data-af-player] button")).filter((b) => b.getBoundingClientRect().height < 32).length);
      check(small === 0, where + ": every button in the player is at least 32 pixels high");
    }
    // The player's words are not cut short at its usual font size.
    // Read from the drawn width of the words, since the box can be short of
    // them by a fraction of a pixel, which scrollWidth rounds away.
    const cut = await page.evaluate(() => { const t = document.querySelector("[data-af-player] [data-af-mp=text]"); const r = document.createRange(); r.selectNodeContents(t); return { cut: r.getBoundingClientRect().width > t.getBoundingClientRect().width + 0.005, text: t.textContent }; });
    check(!cut.cut, where + ": the player's words are shown whole (" + cut.text + ")");
    // In a narrow message the line gives up its room first, so the words
    // stay whole while the line is longer than its smallest.
    const narrow = await page.evaluate(async () => {
      const m = document.querySelector('[data-message-id="m1"]');
      const was = m.style.width;
      const t = document.querySelector("[data-af-player] [data-af-mp=text]");
      const seek = document.querySelector("[data-af-player] [data-af-mp=seek]");
      const r = document.createRange();
      r.selectNodeContents(t);
      const out = [];
      for (const w of [300, 280, 260]) {
        m.style.width = w + "px";
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        out.push({ w, seek: Math.round(seek.getBoundingClientRect().width), cut: r.getBoundingClientRect().width > t.getBoundingClientRect().width + 0.005 });
      }
      m.style.width = was;
      return out;
    });
    check(narrow.every((x) => !x.cut || x.seek <= 25), where + ": in a narrow message the line shrinks before the words are cut (" + JSON.stringify(narrow) + ")");
    // A theme with centered text, a large wide font and its own look for
    // every button centers the player and keeps all of it inside the message.
    await page.addStyleTag({ content: '[data-message-id="m1"]{font-size:26px;font-family:"Comic Sans MS",cursive} [data-message-id="m1"] p{text-align:center} button{padding:6px 14px;min-width:44px;margin:2px 4px;border:2px solid currentColor}' });
    await page.evaluate(() => document.body.appendChild(document.createElement("i")));
    await page.waitForTimeout(500);
    const big = await look();
    const at = await page.evaluate(() => getComputedStyle(document.querySelector("[data-af-player]").firstElementChild).justifyContent);
    check(at === "center" && !!big && big.mid <= 2, where + ": with the message text centered, the player is centered (" + at + ", " + (big && big.mid) + ")");
    check(!!big && big.inside && !big.sideways, where + ": with a large font, it still fits inside the message (" + JSON.stringify(big) + ")");
    const allIn = await page.evaluate(() => {
      const pill = document.querySelector("[data-af-player] .af-mp-box").getBoundingClientRect();
      return Array.from(document.querySelectorAll("[data-af-player] .af-mp-box > *, [data-af-player] .af-mp-run > *")).every((n) => { const r = n.getBoundingClientRect(); return r.left >= pill.left - 1 && r.right <= pill.right + 1; });
    });
    check(allIn, where + ": with a theme that styles every button, every part stays inside the pill");
    // Turned off, it goes.
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.locator('[data-af-row="messagePlayer"] .af-box').first().click();
    await page.waitForTimeout(600);
    check((await page.locator("[data-af-player]").count()) === 0, where + ": switched off, the player goes");
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("message player contrast")) {
  console.log("The player in a message reads clearly on every theme, over a busy picture");
  // The colors drawn, read from a screenshot: the pill's own background
  // beside the words, and the word pixel that differs most from it.
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const theme of THEMES) {
    const { context, page, errors } = await open(theme, SIZES[0]);
    await page.evaluate(() => {
      const msg = document.querySelector('[data-message-id="m1"]');
      // A picture behind the message, in bright and dark stripes.
      msg.style.background = "repeating-linear-gradient(90deg,#fff 0 6px,#111 6px 12px,#c9a 12px 18px)";
      const p = msg.querySelector("p");
      const content = document.createElement("div");
      content.setAttribute("data-component", "MessageContent");
      p.replaceWith(content);
      content.appendChild(p);
      const mount = document.createElement("span");
      mount.setAttribute("data-spindle-mount", "message_body_after");
      mount.setAttribute("data-spindle-scope", "message:m1:minimal:body-after");
      mount.style.display = "contents";
      content.after(mount);
      window.__clipMs = 4000;
    });
    await pressMessage(page);
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const t = document.querySelector("[data-af-player] [data-af-mp=text]").getBoundingClientRect();
      const b = document.querySelector("[data-af-player] .af-mp-box").getBoundingClientRect();
      const i = document.querySelector("[data-af-player] [data-af-mp=play] svg").getBoundingClientRect();
      return { t: { x: t.left, y: t.top, w: t.width, h: t.height }, bg: { x: b.right - 6, y: b.top + b.height / 2 }, icon: { x: i.left, y: i.top, w: i.width, h: i.height }, btn: document.querySelector("[data-af-player] [data-af-mp=play]").getBoundingClientRect().left + 2 };
    });
    const shot = (await page.screenshot()).toString("base64");
    const px = await page.evaluate(async ({ shot, r }) => {
      const img = new Image();
      await new Promise((ok) => { img.onload = ok; img.src = "data:image/png;base64," + shot; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const s = img.naturalWidth / innerWidth;
      const at = (x, y) => Array.from(g.getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data).slice(0, 3);
      const area = (q) => Array.from(g.getImageData(Math.round(q.x * s), Math.round(q.y * s), Math.max(1, Math.round(q.w * s)), Math.max(1, Math.round(q.h * s))).data);
      return { bg: at(r.bg.x, r.bg.y), text: area(r.t), icon: area(r.icon), btnBg: at(r.btn, r.icon.y + r.icon.h / 2) };
    }, { shot, r });
    const most = (data, from) => {
      let best = from, d = -1;
      for (let k = 0; k < data.length; k += 4) {
        const c = [data[k], data[k + 1], data[k + 2]];
        const e = Math.abs(c[0] - from[0]) + Math.abs(c[1] - from[1]) + Math.abs(c[2] - from[2]);
        if (e > d) { d = e; best = c; }
      }
      return best;
    };
    const words = ratio(most(px.text, px.bg), px.bg);
    const icon = ratio(most(px.icon, px.btnBg), px.btnBg);
    check(words >= 4.5, theme.name + ": the words read clearly on the player (" + words.toFixed(1) + ")");
    check(icon >= 3, theme.name + ": the play button's icon stands out (" + icon.toFixed(1) + ")");
    check(!errors.length, theme.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("saved audio")) {
  console.log("Saved audio, in the Studio, lists every saved script, and plays, opens and deletes them");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    // A message is played once, so its lines are saved. The backend then
    // lists its script.
    await page.evaluate(() => {
      window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.UTC(2026, 10, 20, 15), lines: 3, first: "The quay was empty but for the ferry." }];
      window.__clipMs = 300;
      window.__wav = [0.05, 0.25];
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 10000 });
    await page.waitForTimeout(400);
    const made = await page.evaluate(() => (window.__synth || []).length);
    await openWs(page);
    await wsSec(page, "Saved audio");
    await page.waitForTimeout(200);
    // The list shows with no fold to open.
    await page.waitForTimeout(400);
    const row = page.locator("[data-af-saved-row]");
    check((await row.count()) === 1, size.name + ": the saved script is listed");
    check(((await row.textContent()) || "").includes("Ysolde’s script") && ((await row.textContent()) || "").includes("The quay was empty"), size.name + ": the row names whose script it is and its first line");
    // Open in the Studio builds the performance from saved audio alone.
    const spentBefore = await page.evaluate(() => (window.__synth || []).length);
    await row.locator("[data-af-saved-open]").click();
    await page.waitForFunction(() => !!document.querySelector("[data-af-ws] [data-af-videopreview]"), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    check(await page.evaluate(() => !!document.querySelector("[data-af-ws] [data-af-videopreview]")), size.name + ": Open in the Studio opens the Studio");
    check((await page.locator(".af-fold", { hasText: "Which parts go in" }).count()) === 1, size.name + ": with the saved performance in it");
    check((await page.evaluate(() => (window.__synth || []).length)) === spentBefore, size.name + ": and nothing is spoken again to make it");
    const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
    await page.click('[data-af-studio="dlall"]');
    const file = await dl;
    check(!!file && /^auto-foley Ysolde 2026-11-20\.wav$/.test(file.suggestedFilename()), size.name + ": its audio downloads, named for whose script it is and the day it was saved (" + (file && file.suggestedFilename()) + ")");
    await openWs(page);
    await wsSec(page, "Saved audio");
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__clipMs = 4000; });
    await row.locator("[data-af-saved-play]").click();
    await page.waitForTimeout(500);
    check(((await row.locator("[data-af-saved-play]").textContent()) || "") === "Pause", size.name + ": Play plays it, and the button turns to Pause");
    check((await page.evaluate(() => (window.__synth || []).length)) === made, size.name + ": playing and opening it in the Studio make nothing new");
    // With a slow account, Play says Getting ready while the lines are
    // read and waits, and Stop lets it go, so nothing plays twice.
    await row.locator('[data-af-saved-tr="stop"]').click();
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.__clipGetMs = 1500; window.__clipGetMost = 0; window.__played = 0; });
    await row.locator("[data-af-saved-play]").click();
    await page.waitForTimeout(100);
    check(((await row.locator("[data-af-saved-play]").textContent()) || "") === "Getting ready" && ((await row.textContent()) || "").includes("Reading the saved audio"), size.name + ": while the saved lines are read, Play says Getting ready (" + (await row.locator("[data-af-saved-play]").textContent()) + ")");
    await wsSec(page, "Audio");
    await wsSec(page, "Saved audio");
    await page.waitForTimeout(100);
    check(((await row.locator("[data-af-saved-play]").textContent()) || "") === "Getting ready", size.name + ": and still says so when the Studio is drawn again (" + (await row.locator("[data-af-saved-play]").textContent()) + ")");
    await row.locator('[data-af-saved-tr="stop"]').click();
    await page.waitForTimeout(1800);
    check((await page.evaluate(() => window.__played || 0)) === 0 && ((await row.locator("[data-af-saved-play]").textContent()) || "") === "Play", size.name + ": Stop while it gets ready lets it go, and nothing plays (" + (await page.evaluate(() => window.__played || 0)) + ")");
    // Pressed through the page, since Play waits while it gets ready and a
    // press on a button that waits is held back until it can be pressed.
    await page.evaluate(() => { const b = document.querySelector("[data-af-saved-row] [data-af-saved-play]"); b.click(); b.click(); b.click(); });
    await page.waitForTimeout(1800);
    check((await page.evaluate(() => window.__played || 0)) === 1 && ((await row.locator("[data-af-saved-play]").textContent()) || "") === "Pause", size.name + ": three quick presses play it once (" + (await page.evaluate(() => window.__played || 0)) + " times)");
    await row.locator('[data-af-saved-tr="stop"]').click();
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.__clipGetMost = 0; });
    await row.locator("[data-af-saved-play]").click();
    await page.waitForTimeout(1800);
    check((await page.evaluate(() => window.__clipGetMost || 0)) > 1, size.name + ": one press reads the saved lines side by side (" + (await page.evaluate(() => window.__clipGetMost || 0)) + " at once)");
    await page.evaluate(() => { window.__clipGetMs = 0; });
    // One thing plays at a time. A message started while a saved script
    // plays stops the saved script, and the other way round.
    // The message's own button says Stop Auto Foley while it plays.
    const playLabel = () => page.evaluate(() => (document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-label") === "Stop Auto Foley" ? "Pause" : "not playing"));
    // The Studio covers the chat, so the message's button is pressed
    // through the page, as Autoplay would start it.
    await page.evaluate(() => document.querySelector('#mount [data-af-slot="message"]').click());
    await page.waitForTimeout(700);
    check(((await row.locator("[data-af-saved-play]").textContent()) || "") === "Play", size.name + ": starting a message stops the saved script");
    check((await playLabel()) === "Pause", size.name + ": and the message plays (" + (await playLabel()) + ")");
    await row.locator("[data-af-saved-play]").click();
    await page.waitForTimeout(700);
    check((await playLabel()) !== "Pause", size.name + ": starting the saved script stops the message (" + (await playLabel()) + ")");
    check(((await row.locator("[data-af-saved-play]").textContent()) || "") === "Pause", size.name + ": and the saved script plays");
    await row.locator('[data-af-saved-tr="stop"]').click();
    await page.waitForTimeout(200);
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the list fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    // Its file name shows, and it can be renamed, which changes the file
    // name too.
    check(/^auto-foley Ysolde 2026-11-20\.wav$/.test(((await row.locator("[data-af-savedfile]").textContent()) || "").trim()), size.name + ": the tile shows the name its files are saved under");
    await row.locator("[data-af-savedmore-btn]").click();
    await page.waitForTimeout(450);
    await row.locator("[data-af-savedrename]").fill("The ferry at dawn");
    await row.locator("[data-af-savedrename]").dispatchEvent("change");
    await page.waitForTimeout(400);
    check(((await row.locator("[data-af-savedname]").textContent()) || "") === "The ferry at dawn" && /^auto-foley The ferry at dawn 2026-11-20\.wav$/.test(((await row.locator("[data-af-savedfile]").textContent()) || "").trim()), size.name + ": renamed, its name and file name change");
    check(await page.evaluate(() => window.__keptList[0].name === "The ferry at dawn"), size.name + ": and the name is saved");
    // Folders: a new one, and the script moved into it.
    await page.click("[data-af-newfolder]");
    await page.waitForTimeout(400);
    check(await page.evaluate(() => (window.__settings.savedFolders || []).length === 1), size.name + ": New folder makes a folder, saved to the account");
    await row.locator("[data-af-savedmore-btn]").click().catch(() => {});
    await page.waitForTimeout(450);
    const moreOpen = await row.locator("[data-af-savedmove] select").isVisible().catch(() => false);
    if (!moreOpen) { await row.locator("[data-af-savedmore-btn]").click(); await page.waitForTimeout(450); }
    const fid = await page.evaluate(() => window.__settings.savedFolders[0].id);
    await row.locator("[data-af-savedmove] select").selectOption(fid);
    await page.waitForTimeout(500);
    check(await page.evaluate((fid) => !!document.querySelector('[data-af-folderid="' + fid + '"] [data-af-saved-row]') && window.__keptList[0].folder === fid, fid), size.name + ": Folder moves the script into the folder");
    // Find.
    await page.fill("[data-af-savedfind]", "nothing like it");
    await page.waitForTimeout(400);
    check((await row.count()) === 0 && /0 of 1 match/.test(await page.locator('[data-af="savedsaid"]').textContent()), size.name + ": Find lists only what matches");
    await page.fill("[data-af-savedfind]", "dawn");
    await page.waitForTimeout(400);
    check((await row.count()) === 1, size.name + ": and finds it by its new name");
    await page.fill("[data-af-savedfind]", "");
    await page.waitForTimeout(400);
    const mg = await page.evaluate(MEASURE, size.touch);
    check(!mg.overflow.length && !mg.small.length, size.name + ": the gallery fits. " + mg.overflow.concat(mg.small).slice(0, 2).join("; "));
    if (shots) await page.locator("[data-af-saved]").screenshot({ path: shots + "/gallery-" + size.name + ".png" });
    if (!(await row.locator(".af-btn", { hasText: "Delete" }).isVisible())) { await row.locator("[data-af-savedmore-btn]").click(); await page.waitForTimeout(450); }
    // Delete asks in a confirmation. Answered no, nothing is deleted.
    await page.evaluate(() => { window.__confirmNo = true; window.__asked = 0; });
    await row.locator(".af-btn", { hasText: "Delete" }).click();
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__asked)) === 1 && (await page.evaluate(() => window.__askedTitle)) === "Delete this saved script" && (await row.count()) === 1 && !(await page.evaluate(() => (window.__dropped || []).length)), size.name + ": Delete asks first in a confirmation, and No keeps it");
    await page.evaluate(() => { window.__confirmNo = false; });
    await row.locator(".af-btn", { hasText: "Delete" }).click();
    await page.waitForTimeout(600);
    const dropped = await page.evaluate(() => window.__dropped || []);
    check((await page.locator("[data-af-saved-row]").count()) === 0 && dropped.length === 1 && dropped[0].sigs.length > 0, size.name + ": Yes deletes it, with its saved audio");
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("voice levels")) {
  console.log("A louder voice is turned down to match the others");
  for (const even of [true, false]) {
    const { context, page, errors } = await open(THEMES[0], SIZES[1]);
    // One voice four times as loud as every other, which is 12 dB, so it is
    // turned down by the most, 6 dB.
    await page.evaluate(() => {
      window.__wav = [0.1, 4];
      window.__clipMs = 300;
      window.__amps = { v1: 12000, v2: 3000, v3: 3000, "": 3000 };
    });
    if (!even) {
      await toTab(page, "stage");
      await page.waitForTimeout(200);
      await page.locator('[data-af-row="evenVoices"] .af-box').first().click();
      await page.waitForTimeout(100);
    }
    // Twice, so every voice's level is known by the second time through.
    for (let k = 0; k < 2; k++) {
      await pressMessage(page);
      await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null, null, { timeout: 10000 });
      await page.waitForTimeout(200);
    }
    const seen = await page.evaluate(() => ({
      voices: Array.from(new Set((window.__synth || []).map((b) => b.voice || ""))),
      volumes: window.__Audio.all.filter((a) => a.dataset.kind === "voice").map((a) => Math.round(a.volume * 1000) / 1000),
    }));
    const down = seen.volumes.filter((v) => v < 0.99);
    if (even) {
      check(seen.voices.length > 1 && down.length > 0 && down.every((v) => Math.abs(v - 0.501) < 0.01), "the loud voice plays at half volume, 6 dB down (voices " + seen.voices.join(",") + "; volumes " + seen.volumes.join(",") + ")");
      check(seen.volumes.some((v) => v === 1), "the quiet voices play at full volume");
      await toTab(page, "stage");
      await page.waitForTimeout(200);
      check(/turned down by 6 dB/.test(await page.locator(".af-log").first().textContent()), "the Log says which voice was turned down, and by how much");
    } else {
      check(seen.volumes.length > 0 && !down.length, "with Even out voice levels off, every voice plays at its own volume (" + seen.volumes.join(",") + ")");
    }
    check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("connection list")) {
  console.log("The TTS connection list says what Lumiverse sent");
  const cases = [
    { name: "no connections", list: [], want: /Lumiverse found no TTS connection on your account/, usable: false },
    { name: "only an unusable service", list: [{ id: "k1", name: "Read aloud", provider: "kokoro" }], want: /Lumiverse sent: Read aloud \(kokoro\)/, usable: false },
    { name: "Gemini through OpenRouter", list: [{ id: "o1", name: "Router voices", provider: "openrouter_tts", model: "google/gemini-3.8-flash-tts", has_api_key: true }], want: /Router voices/, usable: true },
    { name: "ElevenLabs through OpenRouter", list: [{ id: "o2", name: "Router eleven", provider: "openrouter_tts", model: "elevenlabs/eleven-v4", has_api_key: true }], want: /Router eleven/, usable: true },
    { name: "Fish Audio through OpenRouter", list: [{ id: "o3", name: "Router fish", provider: "openrouter_tts", model: "fish-audio/s2.1-pro", has_api_key: true }], want: /Router fish/, usable: true },
    { name: "OmniVoice through OpenVox", list: [{ id: "v1x", name: "Desk voices", provider: "openvox_tts", model: "omnivoice", has_api_key: true }], want: /Desk voices/, usable: true },
    { name: "Cartesia", list: [{ id: "c1", name: "Sonic line", provider: "cartesia", model: "sonic-3.5", has_api_key: true }], want: /Sonic line/, usable: true },
  ];
  for (const size of SIZES) {
    for (const c of cases) {
      const { context, page, errors } = await open(THEMES[0], size);
      // Set before the panel starts, since it reads the list once at the start.
      await page.evaluate((c) => {
        window.__teardown();
        document.getElementById("drawer").innerHTML = "";
        window.__ttsList = c.list;
        window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      }, c);
      await page.waitForTimeout(200);
      await toTab(page, "settings");
      await page.waitForTimeout(500);
      const text = await page.evaluate(() => document.getElementById("drawer").innerText);
      check(c.want.test(text), size.name + ", " + c.name + ": the Settings tab says so");
      check(/no TTS connection|None of your TTS connections/.test(text) === !c.usable, size.name + ", " + c.name + ": " + (c.usable ? "no warning, since it can be used" : "the warning shows"));
      if (c.name === "Gemini through OpenRouter") check(/Engine: Gemini 3\.8/.test(text), size.name + ": OpenRouter's Gemini 3.8 is read as Gemini 3.8");
      if (c.name === "ElevenLabs through OpenRouter") check(/Engine: ElevenLabs v3 or v4/.test(text), size.name + ": OpenRouter's Eleven v4 is read as ElevenLabs");
      if (c.name === "Fish Audio through OpenRouter") check(/Engine: Fish Audio/.test(text), size.name + ": OpenRouter's Fish Audio S2.1 is read as Fish Audio");
      if (c.name === "OmniVoice through OpenVox") check(/Engine: OmniVoice/.test(text), size.name + ": OpenVox's OmniVoice is read as OmniVoice");
      if (c.name === "Cartesia") {
        check(/Engine: Cartesia Sonic 3/.test(text), size.name + ": Cartesia's Sonic 3.5 is read as Cartesia");
        // A line with a feeling and a laugh: the feeling goes beside the
        // line, and only [laughter] stays in the text.
        await page.evaluate(() => {
          window.__clipMs = 300;
          window.__script = { key: "kc", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
            { i: 0, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", text: "[nervously] We leave at dawn. [laughs] Truly.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
          ] };
        });
        await pressMessage(page);
        await page.waitForTimeout(1500);
        const sent = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, emotion: b.parameters && b.parameters.emotion })));
        check(sent.some((b) => b.text === "We leave at dawn. [laughter] Truly." && b.emotion === "anxious"), size.name + ": Cartesia is sent the feeling beside the line and only [laughter] in it (" + JSON.stringify(sent.slice(0, 2)) + ")");
      }
      if (c.name === "ElevenLabs through OpenRouter") {
        // In the Cast tab: the model's own voices, and no setting that
        // cannot be sent through OpenRouter.
        await toTab(page, "cast");
        await page.waitForTimeout(300);
        await page.locator(".af-person-head").nth(1).click();
        await page.waitForTimeout(900);
        const cast = await page.evaluate(() => {
          const p = Array.from(document.querySelectorAll(".af-person")).find((x) => x.querySelector(".af-person-body:not([hidden])"));
          const labels = Array.from(p.querySelectorAll(".af-lab")).map((x) => x.textContent.trim());
          const opts = Array.from(p.querySelectorAll("select option")).map((o) => o.textContent);
          return { labels, opts };
        });
        check(cast.opts.some((o) => /^George/.test(o)) && !cast.opts.some((o) => /OpenAI|Alloy/i.test(o)), size.name + ": the voice list is ElevenLabs' own on OpenRouter (" + cast.opts.slice(0, 4).join(", ") + ")");
        check(["Stability", "Similarity", "Speed"].every((x) => cast.labels.indexOf(x) < 0), size.name + ": no Stability, Similarity or Speed, which OpenRouter cannot be sent (" + cast.labels.join(", ") + ")");
      }
      const m = await page.evaluate(MEASURE, true);
      check(!m.overflow.length, size.name + ", " + c.name + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
      check(!errors.length, size.name + ", " + c.name + ": no console errors. " + errors.slice(0, 2).join("; "));
      await context.close();
    }
  }
}

if (section("note limit")) {
  console.log("Acting notes keeps what is typed, and counts it");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const box = page.locator(".af-person [data-af-speak] textarea").first();
    await box.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Delete");
    // 14 times 50 characters is 700.
    await page.keyboard.insertText("Slow and careful, like each word costs something. ".repeat(14));
    await box.evaluate((t) => t.blur());
    await page.waitForTimeout(900);
    const a = await page.evaluate(() => ({
      len: document.querySelector(".af-person [data-af-speak] textarea").value.length,
      saved: (window.__settings.cast[0].note || "").length,
      count: (document.querySelector(".af-person [data-af-speak] .af-count") || {}).textContent || "",
    }));
    check(a.len === 700 && a.saved === 700, where + ": a 700-character note is kept whole (" + a.len + " typed, " + a.saved + " saved)");
    check(a.count === "700 of 1000 characters", where + ": the count under the box says how much is used (" + a.count + ")");
    await box.click();
    await page.keyboard.press("End");
    await page.keyboard.insertText(" More words.".repeat(40));
    await page.waitForTimeout(900);
    const b = await page.evaluate(() => ({
      len: document.querySelector(".af-person [data-af-speak] textarea").value.length,
      saved: (window.__settings.cast[0].note || "").length,
      count: document.querySelector(".af-person [data-af-speak] .af-count"),
    })).then(async (r) => r);
    const near = await page.locator(".af-person [data-af-speak] .af-count[data-near]").count();
    const countText = await page.locator(".af-person [data-af-speak] .af-count").textContent();
    check(b.len === 1000 && b.saved === 1000, where + ": typing stops at 1000 characters, and what shows is what is saved (" + b.len + ", " + b.saved + ")");
    check(countText === "1000 of 1000 characters" && near === 1, where + ": the count stands out at the limit (" + countText + ")");
    const m = await page.evaluate(MEASURE, true);
    check(!m.overflow.length, where + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("sample line")) {
  console.log("Hear a sample says the person's own Sample line, or the built-in line when it is empty");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => { window.__settings.voicePrice = 30; });
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const box = page.locator(".af-person [data-af-sample] textarea").first();
    check((await box.count()) === 1, where + ": a card has a Sample line box");
    const hear = page.locator(".af-person [data-af-hear]").first();
    const stop = page.locator(".af-person [data-af-stopsample]").first();
    const builtIn = page.locator(".af-person [data-af-samplebuiltin]").first();
    // One block holds the boxes, the buttons and the line under them, in
    // that order, apart from Remove.
    const block = await page.evaluate(() => {
      const t = document.querySelector(".af-person [data-af-test]");
      if (!t) return null;
      return {
        head: (t.querySelector("h4") || {}).textContent || "",
        order: Array.from(t.querySelectorAll("[data-af-sample], [data-af-samplenote], [data-af-hear], [data-af-stopsample], [data-af-samplebuiltin], [data-af-samplesaid]")).map((n) => ["afSample", "afSamplenote", "afHear", "afStopsample", "afSamplebuiltin", "afSamplesaid"].find((k) => k in n.dataset) || ""),
        buttons: Array.from(t.querySelectorAll("button")).map((b) => b.textContent.trim()),
      };
    });
    check(!!block && block.head === "Test their voice", where + ": the sample is in a block called Test their voice (" + JSON.stringify(block) + ")");
    check(!!block && block.order.join(",") === "afSample,afSamplenote,afHear,afStopsample,afSamplebuiltin,afSamplesaid", where + ": the line, the note, the three buttons and what was sent, in that order (" + (block && block.order.join(",")) + ")");
    check(!!block && !block.buttons.some((t) => /Remove/.test(t)), where + ": Remove is not in the test block");
    check((await stop.isDisabled()) && (await builtIn.isDisabled()), where + ": with nothing playing and both boxes empty, Stop and Use the built-in text are gray");
    const down = page.locator(".af-person [data-af-downsample]").first();
    check(await down.isDisabled(), where + ": Download is gray until a sample has been heard");
    await page.evaluate(() => { window.__synth = []; });
    await hear.click();
    await page.waitForTimeout(800);
    const builtInSent = await page.evaluate(() => (window.__synth || []).map((b) => b.text));
    const shownLine = await box.getAttribute("placeholder");
    check(builtInSent.length === 1 && builtInSent[0] === shownLine && shownLine === "This is how I sound. [softly] And this is how I sound when I lower my voice.", where + ": with the box empty, the line shown in gray is the one sent (" + builtInSent.join(" | ") + ")");
    // Download saves the sample just heard, as it came, and asks nothing.
    await page.evaluate(() => { window.__synth = []; });
    const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
    await down.click({ timeout: 3000 }).catch(() => {});
    const file = await dl;
    const name = file ? file.suggestedFilename() : "";
    const today = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); });
    check(name === "auto-foley sample Narrator " + today + ".mp3", where + ": Download saves the sample, named for them and the day (" + name + ")");
    const sizeOf = file ? (await import("node:fs")).statSync(await file.path()).size : -1;
    check(sizeOf === 64, where + ": the file is the audio the voice service sent (" + sizeOf + " bytes)");
    check((await page.evaluate(() => (window.__synth || []).length)) === 0, where + ": Download asks the voice service nothing");
    // A connection on another engine shows that engine's built-in line.
    await page.locator(".af-person .af-voicebox select").first().selectOption("t3");
    await page.waitForTimeout(400);
    const listLine = await box.getAttribute("placeholder");
    check(listLine === "This is how I sound. [sigh] And this is how I sound after a long day.", where + ": on Chatterbox, the gray line is the one written for its tags (" + listLine + ")");
    await page.locator(".af-person .af-voicebox select").first().selectOption("");
    await page.waitForTimeout(400);
    check((await box.getAttribute("placeholder")) === shownLine, where + ": back on the first connection, the gray line is back too");
    await box.click();
    await page.keyboard.insertText("Kettle's on. [fast] Who moved the blue mug off the hook?");
    await box.evaluate((t) => t.blur());
    await page.waitForTimeout(900);
    const saved = await page.evaluate(() => window.__settings.cast[0].sample);
    check(saved === "Kettle's on. [fast] Who moved the blue mug off the hook?", where + ": the line is saved on the person (" + saved + ")");
    await page.evaluate(() => { window.__synth = []; });
    await hear.click();
    await page.waitForTimeout(800);
    const own = await page.evaluate(() => (window.__synth || []).map((b) => b.text));
    check(own.length === 1 && /^Kettle's on\. \[fast\] Who moved the blue mug off the hook\?$/.test(own[0]), where + ": Hear a sample sends their own line (" + own.join(" | ") + ")");
    const said = await page.locator(".af-person [data-af-samplesaid]").first().textContent();
    check(said === "Sent 56 characters, about 0.0017. Text: “" + own[0] + "”", where + ": the line under the button says what was sent and what it cost (" + said + ")");
    check(!(await builtIn.isDisabled()), where + ": with a line of their own, Use the built-in text can be pressed");
    check(await page.locator(".af-person [data-af-samplenote]").first().isHidden(), where + ": on ElevenLabs, which takes no note beside a line, the note box is hidden");
    const count = await page.locator(".af-person [data-af-sample] .af-count").textContent();
    check(count === "56 of 300 characters", where + ": the count under the box says how much is used (" + count + ")");
    // Stop stops a sample that plays.
    await page.evaluate(() => { window.__clipMs = 4000; window.__synth = []; });
    await box.click();
    await page.keyboard.press("End");
    await page.keyboard.insertText(" Twice.");
    await box.evaluate((t) => t.blur());
    await page.waitForTimeout(300);
    await hear.click();
    await page.waitForTimeout(500);
    const playing = await page.evaluate(() => window.__Audio.all.filter((a) => !a.paused).length);
    check(playing === 1 && !(await stop.isDisabled()), where + ": while the sample plays, Stop can be pressed (" + playing + " playing)");
    // A press elsewhere in the block leaves the line up while it plays.
    const heading = page.locator(".af-person [data-af-test] .af-quickh").first();
    const saidNow = () => page.locator(".af-person [data-af-samplesaid]").first().textContent();
    await heading.click();
    await page.waitForTimeout(600);
    check(/^Sent \d+ characters/.test(await saidNow()), where + ": while the sample plays, a press in the block leaves the line under the buttons up");
    await stop.click();
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => window.__Audio.all.filter((a) => !a.paused).length);
    check(after === 0 && (await stop.isDisabled()), where + ": Stop stops it, and goes gray (" + after + " playing)");
    check(/^Sent \d+ characters/.test(await saidNow()), where + ": after Stop, the line is still there");
    await page.waitForTimeout(400);
    await heading.click();
    await page.waitForTimeout(900);
    check((await saidNow()) === "", where + ": once it has stopped, the next press takes the line away");
    // While it is being made, the button cannot pay for it twice, a count
    // of seconds moves, and Stop calls it off.
    await page.evaluate(() => { window.__clipMs = 40; window.__synthMs = 2500; window.__synth = []; window.__played = 0; });
    await box.click();
    await page.keyboard.press("End");
    await page.keyboard.insertText(" Three times.");
    await box.evaluate((t) => t.blur());
    await page.waitForTimeout(300);
    await hear.click();
    await page.waitForTimeout(100);
    const busy0 = await page.locator(".af-person [data-af-samplesaid]").first().textContent();
    check(await hear.isDisabled(), where + ": Hear a sample is gray while the sample is made");
    await page.waitForTimeout(1300);
    const busy1 = await page.locator(".af-person [data-af-samplesaid]").first().textContent();
    check(/^Getting the sample from ElevenLabs, 0\u00a0s$/.test(busy0) && /^Getting the sample from ElevenLabs, 1\u00a0s$/.test(busy1), where + ": the line counts the seconds (" + busy0 + " then " + busy1 + ")");
    await stop.click();
    await page.waitForTimeout(1600);
    const stopped = await page.evaluate(() => ({ said: document.querySelector(".af-person [data-af-samplesaid]").textContent, played: window.__played || 0 }));
    check(stopped.said === "Stopped. Nothing was played." && stopped.played === 0, where + ": Stop calls it off, and nothing plays (" + JSON.stringify(stopped) + ")");
    check(!(await hear.isDisabled()) && (await stop.isDisabled()), where + ": after Stop, Hear a sample can be pressed again");
    // A card drawn again while its sample is made still knows: the new
    // Hear a sample is gray, its line counts on, and the answer lands there.
    await page.evaluate(() => { window.__synthMs = 2500; window.__synth = []; });
    await box.click();
    await page.keyboard.press("End");
    await page.keyboard.insertText(" Four.");
    await box.evaluate((t) => t.blur());
    await page.waitForTimeout(300);
    await hear.click();
    await page.waitForTimeout(300);
    await toTab(page, "stage");
    await page.waitForTimeout(200);
    await toTab(page, "cast");
    await page.waitForTimeout(1200);
    const redrawn = await page.evaluate(() => ({
      open: !!document.querySelector(".af-person [data-af-hear]"),
      gray: !!(document.querySelector(".af-person [data-af-hear]") || {}).disabled,
      said: (document.querySelector(".af-person [data-af-samplesaid]") || {}).textContent || "",
    }));
    check(redrawn.open && redrawn.gray && /^Getting the sample from ElevenLabs, [12]\u00a0s$/.test(redrawn.said), where + ": after the tab is drawn again, the new card shows the sample still being made (" + JSON.stringify(redrawn) + ")");
    await page.locator(".af-person [data-af-hear]").first().click({ force: true });
    await page.waitForTimeout(1800);
    const landed = await page.evaluate(() => ({
      asked: (window.__synth || []).length,
      gray: !!document.querySelector(".af-person [data-af-hear]").disabled,
      said: document.querySelector(".af-person [data-af-samplesaid]").textContent,
    }));
    check(landed.asked === 1 && !landed.gray && /^Sent \d+ characters/.test(landed.said), where + ": a press on the new card asks nothing more, and the answer lands on it (" + JSON.stringify(landed) + ")");
    await page.evaluate(() => { window.__synthMs = 0; });
    // Use the built-in text empties the box, and the gray line is used again.
    await builtIn.click();
    await page.waitForTimeout(900);
    const back = await page.evaluate(() => ({ box: document.querySelector(".af-person [data-af-sample] textarea").value, saved: window.__settings.cast[0].sample }));
    check(back.box === "" && back.saved === "" && (await builtIn.isDisabled()), where + ": Use the built-in text empties the box and is saved (" + JSON.stringify(back) + ")");
    const m = await page.evaluate(MEASURE, true);
    check(!m.overflow.length, where + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("sample line")) {
  console.log("On Gemini, the note sent with the sample line is shown in its own box, and what is sent is said");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }];
      window.__settings.ttsConnection = "t1";
      window.__settings.voicePrice = 30;
      window.__settings.videoNames = false;
      window.__wav = [0.1, 4];
    });
    const where = size.name + ", Gemini";
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const note = page.locator(".af-person [data-af-samplenote] textarea").first();
    check(await note.isVisible(), where + ": the note box shows");
    check((await note.getAttribute("placeholder")) === "slows down on the last three words", where + ": the note box shows the built-in note in gray");
    const hear = page.locator(".af-person button", { hasText: "Hear a sample" }).first();
    await page.evaluate(() => { window.__synth = []; });
    await hear.click();
    await page.waitForTimeout(800);
    const first = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, style: (b.parameters || {}).speech_style })));
    check(first.length === 1 && first[0].style === "slows down on the last three words" && first[0].text === "This is how I sound. <sigh> And this is how I sound after a long day.", where + ": empty boxes send the gray line and the gray note (" + JSON.stringify(first) + ")");
    let said = await page.locator(".af-person [data-af-samplesaid]").first().textContent();
    // With Show names off, the file is not named for them. Gemini here
    // sends WAV, so the file is a .wav.
    const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
    await page.locator(".af-person [data-af-downsample]").first().click({ timeout: 3000 }).catch(() => {});
    const file = await dl;
    const name = file ? file.suggestedFilename() : "";
    check(/^auto-foley sample \d{4}-\d{2}-\d{2}\.wav$/.test(name), where + ": with Show names off, the file has no name in it, and WAV is saved as .wav (" + name + ")");
    check(said === "Sent 69 characters, about 0.0021. Text: “This is how I sound. <sigh> And this is how I sound after a long day.” How it is said: “slows down on the last three words”", where + ": the line under the button says the text and the note sent (" + said + ")");
    await note.click();
    await page.keyboard.insertText("louder on every name, and a gap before the last one");
    await note.evaluate((t) => t.blur());
    await page.waitForTimeout(900);
    check((await page.evaluate(() => window.__settings.cast[0].sampleNote)) === "louder on every name, and a gap before the last one", where + ": the note is saved on the person");
    await page.evaluate(() => { window.__synth = []; });
    await hear.click();
    await page.waitForTimeout(800);
    const second = await page.evaluate(() => (window.__synth || []).map((b) => (b.parameters || {}).speech_style));
    check(second.length === 1 && second[0] === "louder on every name, and a gap before the last one", where + ": their own note is sent (" + second.join(" | ") + ")");
    await page.evaluate(() => { window.__synth = []; });
    await hear.click();
    await page.waitForTimeout(800);
    said = await page.locator(".af-person [data-af-samplesaid]").first().textContent();
    const asked = await page.evaluate(() => (window.__synth || []).length);
    check(asked === 0 && /^Played from saved audio, with nothing spent\. Text: “This is how I sound\. <sigh> And this is how I sound after a long day\.” How it is said: “louder on every name, and a gap before the last one”$/.test(said), where + ": the same sample again plays saved audio and says so (" + asked + " sent, " + said + ")");
    const m = await page.evaluate(MEASURE, true);
    check(!m.overflow.length, where + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("sample line")) {
  console.log("The example in docs/cast.md, under Test their voice, is what the panel sends and says");
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
    window.__settings = Object.assign({}, window.__settings, {
      cast: window.__settings.cast.concat([{ id: "od", name: "Odile", kind: "character", addedBy: "you", aliases: [], voice: "Kore", voiceName: "Kore", model: "", stability: 0.5, similarity: 0.75, style: 0, speed: 1, note: "", gender: "female", muted: false, params: { style_base: "says numbers slowly and everything else fast" } }]),
    });
  });
  await toTab(page, "cast");
  await page.waitForTimeout(300);
  await page.locator(".af-person-head", { hasText: "Odile" }).first().click();
  await page.waitForTimeout(600);
  const card = page.locator('.af-person[data-person="od"]');
  await card.locator("[data-af-sample] textarea").fill("Third bell already? [short pause] Then the ferry left without us.");
  await card.locator("[data-af-samplenote] textarea").fill("flat until the last word, which goes up");
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__synth = []; });
  await card.locator("[data-af-hear]").click();
  await page.waitForTimeout(800);
  const sent = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, style: (b.parameters || {}).speech_style, voice: b.voice })));
  check(sent.length === 1 && sent[0].text === "Third bell already? <short pause> Then the ferry left without us." && sent[0].style === "says numbers slowly and everything else fast. This line: flat until the last word, which goes up", "Gemini is sent the text and note the example shows (" + JSON.stringify(sent) + ")");
  const said = await card.locator("[data-af-samplesaid]").textContent();
  check(said === "Sent 65 characters. Text: “Third bell already? <short pause> Then the ferry left without us.” How it is said: “says numbers slowly and everything else fast. This line: flat until the last word, which goes up”", "the line under the buttons is the one the example quotes (" + said + ")");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("sample line")) {
  console.log("On Fish Audio S2.1, the line under the buttons shows the direction Lumiverse puts at the start of the line");
  const { context, page, errors } = await open(THEMES[0], SIZES[0], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
    window.__settings = Object.assign({}, window.__settings, {
      cast: window.__settings.cast.concat([{ id: "br", name: "Bram", kind: "character", addedBy: "you", aliases: [], voice: "f1", voiceName: "f1", model: "", stability: 0.5, similarity: 0.75, style: 0, speed: 1, note: "", gender: "male", muted: false, params: { direction: "speeds up in a [list]" } }]),
    });
  });
  await toTab(page, "cast");
  await page.waitForTimeout(300);
  await page.locator(".af-person-head", { hasText: "Bram" }).first().click();
  await page.waitForTimeout(600);
  const card = page.locator('.af-person[data-person="br"]');
  check(await card.locator("[data-af-samplenote]").isHidden(), "Fish Audio takes no note beside the line, so the note box is hidden");
  await card.locator("[data-af-sample] textarea").fill("[half asleep] The lantern is out. Stay close.");
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__synth = []; });
  await card.locator("[data-af-hear]").click();
  await page.waitForTimeout(800);
  const sent = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, dir: (b.parameters || {}).voice_direction })));
  check(sent.length === 1 && sent[0].text === "[half asleep] The lantern is out. [half asleep] Stay close." && sent[0].dir === "speeds up in a [list]", "Auto Foley hands Lumiverse the line and the direction apart (" + JSON.stringify(sent) + ")");
  const said = await card.locator("[data-af-samplesaid]").textContent();
  const want = "[speeds up in a list] [half asleep] The lantern is out. [half asleep] Stay close.";
  check(said === "Sent " + Array.from(want).length + " characters. Text: “" + want + "”", "the line under the buttons shows the direction where Fish Audio gets it, as Lumiverse cleans it (" + said + ")");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("sample line")) {
  console.log("The Sample line's description speaks of angle brackets only on an engine that takes them");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      window.__ttsList = [
        { id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", is_default: true, has_api_key: true },
        { id: "t2", name: "Gemini there", provider: "google_tts", model: "gemini-3.8-flash-tts", has_api_key: true },
      ];
      window.__settings.ttsConnection = "t1";
    });
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const card = page.locator(".af-person").first();
    const help = async () => {
      // Scrolled into view first, since a scroll closes a description.
      const q = card.locator("[data-af-sample] .af-q");
      await q.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      await q.click();
      await page.waitForTimeout(250);
      const t = (await page.locator(".af-hint[data-af-open]").textContent({ timeout: 2000 }).catch(() => "")) || "";
      await page.mouse.click(5, 5);
      await page.waitForTimeout(250);
      return t;
    };
    const onFish = await help();
    check(/Tags in square brackets are fitted to their engine/.test(onFish) && !/angle/.test(onFish), where + ": on Fish Audio, the description says nothing of angle brackets (" + onFish + ")");
    await card.locator(".af-voicebox select").first().selectOption("t2");
    await page.waitForTimeout(400);
    const onGemini = await help();
    check(/angle brackets you type are taken out/.test(onGemini), where + ": moved to Gemini 3.8, it says that angle brackets typed are taken out (" + onGemini + ")");
    check((await card.locator("[data-af-sample] .af-q").count()) === 1, where + ": the row still has one \"?\"");
    await card.locator(".af-voicebox select").first().selectOption("");
    await page.waitForTimeout(400);
    check(!/angle/.test(await help()), where + ": back on Fish Audio, that part is gone again");
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("kept")) {
  console.log("Kept audio plays again without being made again");
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await toTab(page, "settings");
  await page.waitForTimeout(200);
  await page.fill('[data-af-row="voicePrice"] input', "30");
  await page.locator('[data-af-row="voicePrice"] input').blur();
  await toTab(page, "stage");
  await page.waitForTimeout(200);
  await pressMessage(page);
  await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 8000 });
  await page.waitForTimeout(300);
  const made = await page.evaluate(() => (window.__synth || []).length);
  {
    const chars = await page.evaluate(() => (window.__synth || []).reduce((n, b) => n + Array.from(String(b.text || "")).length, 0));
    const firstSaid = (await page.locator('[data-af="used"]').textContent()) || "";
    const cost = Number(((chars / 1e6) * 30).toPrecision(2));
    check(firstSaid.includes("Voice: " + chars.toLocaleString("en-US") + " characters, about " + cost + "."), "Now playing gives the characters sent for new audio, and their cost (" + firstSaid + ")");
  }
  check(made > 0 && (await page.evaluate(() => Object.keys(window.__clips || {}).length)) === made, "each line made is kept (" + made + ")");
  await page.evaluate(() => {
    window.__clipMs = 700;
    // The place Lumiverse leaves under a message, where the player goes.
    const mount = document.createElement("span");
    mount.setAttribute("data-spindle-mount", "message_body_after");
    mount.setAttribute("data-spindle-scope", "message:m1:minimal:body-after");
    mount.style.display = "contents";
    document.querySelector('[data-message-id="m1"] p').after(mount);
    // The drawer closed, as on a phone: Lumiverse takes it off the page, so
    // Now playing is not drawn and nothing else changes as the parts go by.
    window.__drawerBox = document.getElementById("drawer");
    window.__drawerNext = window.__drawerBox.nextSibling;
    window.__drawerBox.remove();
  });
  await page.waitForTimeout(400);
  await pressMessage(page);
  // The player under the message moves through the parts while saved audio
  // plays, with nothing new being made to repaint it.
  const parts = await page.evaluate(async () => {
    const seen = [];
    for (let k = 0; k < 60; k++) {
      const t = document.querySelector("[data-af-player] [data-af-mp=text]");
      const m = t && t.textContent.match(/^Part (\d+)/);
      if (m && seen.indexOf(m[1]) < 0) seen.push(m[1]);
      await new Promise((r) => setTimeout(r, 50));
    }
    return seen;
  });
  check(parts.length >= 2, "while saved audio plays, the player under the message says each part in turn (" + parts.join(", ") + ")");
  await page.evaluate(() => document.body.insertBefore(window.__drawerBox, window.__drawerNext));
  await page.waitForTimeout(1500);
  check((await page.evaluate(() => (window.__synth || []).length)) === made, "playing it again makes nothing new");
  await toTab(page, "stage");
  await page.waitForTimeout(200);
  const savedSaid = (await page.locator('[data-af="used"]').textContent()) || "";
  check(/\d+ of \d+ lines?(?: so far)? played from saved audio, with nothing spent\./.test(savedSaid), "Now playing says the lines came from saved audio (" + savedSaid + ")");
  check(!savedSaid.includes("Voice:"), "audio played from what was saved adds no characters");
  await toTab(page, "settings");
  await page.waitForTimeout(300);
  check((await page.locator('[data-af="kept"]').textContent()).includes("Kept now: " + made), "Settings says how much is kept");
  await page.locator('[data-af-row="keepAudio"] .af-btn', { hasText: "Clear saved audio" }).click();
  await page.waitForTimeout(300);
  check((await page.locator('[data-af="kept"]').textContent()).includes("Nothing is kept"), "Clear saved audio empties it");
  const m = await page.evaluate(MEASURE, true);
  check(!m.overflow.length && !m.small.length, "the Keep saved audio rows fit on a phone. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("steady")) {
  console.log("The Stage stays still while lines play");
  for (const zoom of [0.85, 1, 1.25]) {
    for (const size of SIZES) {
      const { context, page, errors } = await open(THEMES[0], size, zoom);
      const where = "zoom " + zoom + ", " + size.name;
      await page.evaluate(() => window.__teardown());
      await page.evaluate(() => {
        const d = document.getElementById("drawer");
        d.innerHTML = "";
        d.style.height = "520px";
        d.style.overflowY = "auto";
        window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      });
      await page.waitForTimeout(200);
      await toTab(page, "stage");
      await page.waitForTimeout(200);
      await page.evaluate(() => (window.__clipMs = 500));
      await pressMessage(page);
      await page.waitForTimeout(400);
      await page.evaluate(() => (document.getElementById("drawer").scrollTop = 60));
      await page.waitForTimeout(100);
      const at = await page.evaluate(() => [document.getElementById("drawer").scrollTop, document.querySelector('[data-af="theater"]').getBoundingClientRect().top]);
      let moved = 0;
      for (let k = 0; k < 8; k++) {
        await page.waitForTimeout(250);
        const now = await page.evaluate(() => [document.getElementById("drawer").scrollTop, document.querySelector('[data-af="theater"]') ? document.querySelector('[data-af="theater"]').getBoundingClientRect().top : null]);
        if (now[1] != null && (Math.abs(now[0] - at[0]) > 1 || Math.abs(now[1] - at[1]) > 1)) moved++;
      }
      check(moved === 0, where + ": the drawer does not scroll and Now playing does not move as lines change (" + moved + " moves)");
      const redrawn = await page.evaluate(async () => {
        const now = document.querySelector('[data-af="theater"]').closest(".af-card");
        let n = 0;
        const mo = new MutationObserver((list) => {
          for (const m of list) if (m.type === "childList" && m.target.closest && !m.target.closest('[data-af="line"],[data-af="who"],[data-af="cue"],[data-af="sub"]')) n++;
        });
        mo.observe(now, { childList: true, subtree: true });
        await new Promise((r) => setTimeout(r, 1000));
        mo.disconnect();
        return n;
      });
      check(redrawn <= 3, where + ": Now playing is not drawn again while a part plays (" + redrawn + " times in 1 s)");
      check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
      await context.close();
    }
  }
}

if (section("groups")) {
  console.log("Groups in the Cast tab");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(250);
    await page.locator('.af-btn', { hasText: "New group" }).click();
    await page.waitForTimeout(300);
    const ed = page.locator("[data-af-group-edit]");
    check((await ed.count()) === 1, where + ": New group opens the group editor");
    // Nothing is focused, so a phone does not raise its keyboard on its own.
    check(await page.evaluate(() => !document.activeElement || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)), where + ": no box is focused when the editor opens");
    const people = await ed.locator('input[role="switch"]').count();
    check(people >= 4, where + ": the editor has a switch for each person in the cast (" + people + ")");
    // Save with no name says what is missing, and saves nothing.
    await ed.locator(".af-btn", { hasText: "Save" }).click();
    await page.waitForTimeout(200);
    check((await ed.locator("[data-af-already]").textContent()) === "Type a name for the group first." && (await page.locator(".af-group").count()) === 0, where + ": Save with no name asks for one");
    const m0 = await page.evaluate(MEASURE, size.touch);
    check(!m0.overflow.length && !m0.small.length, where + ": the editor fits and its switches are big enough. " + m0.overflow.concat(m0.small).slice(0, 3).join("; "));
    await ed.locator('input[type="text"]').fill("Harbor town");
    // The second person goes in, by its switch.
    await ed.locator('input[role="switch"]').nth(1).click();
    await ed.locator(".af-btn", { hasText: "Save" }).click();
    await page.waitForTimeout(300);
    check((await page.locator(".af-group-toggle", { hasText: "Harbor town" }).count()) === 1, where + ": the group takes its name");
    check((await page.locator(".af-group .af-person").count()) === 1, where + ": a person moves into the group");
    check((await page.locator(".af-group-count").textContent()).includes("1 person"), where + ": the group says how many are in it");
    await page.locator(".af-group-toggle").click();
    await page.waitForTimeout(400);
    check(await page.evaluate(() => document.querySelector(".af-group-body").hidden), where + ": a tap closes the group");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the group row fits and its buttons are big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    // Edit opens the same editor, with the group as it is. Cancel changes
    // nothing.
    await page.locator(".af-group-head .af-btn", { hasText: "Edit" }).click();
    await page.waitForTimeout(300);
    const ed2 = page.locator("[data-af-group-edit]");
    check((await ed2.locator('input[type="text"]').inputValue()) === "Harbor town" && (await ed2.locator('input[role="switch"]:checked').count()) === 1, where + ": Edit shows the group's name and who is in it");
    check(await page.evaluate(() => !document.activeElement || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)), where + ": no box is focused when Edit opens");
    await ed2.locator('input[role="switch"]').nth(2).click();
    await ed2.locator(".af-btn", { hasText: "Cancel" }).click();
    await page.waitForTimeout(300);
    check((await page.locator(".af-group-count").textContent()).includes("1 person"), where + ": Cancel changes nothing");
    await page.locator(".af-group-head .af-btn", { hasText: "Delete" }).click();
    await page.waitForTimeout(300);
    check((await page.locator(".af-group").count()) === 0 && (await page.locator(".af-page > .af-person").count()) >= 4, where + ": deleting the group keeps its people in the cast");
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("patterns")) {
  console.log("Patterns to leave out");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(250);
    const ta = page.locator("[data-af-skips] textarea");
    check((await ta.inputValue()).includes("【"), size.name + ": the built-in patterns show in the box");
    await ta.fill("(a+)+");
    await page.waitForTimeout(250);
    check((await page.locator('.af-warn', { hasText: "This pattern is not used" }).count()) === 1, size.name + ": a pattern that cannot be used says why");
    await page.locator('[data-af-skips] .af-btn', { hasText: "Use defaults" }).click();
    // Settings are saved to the account a moment after the last change.
    await page.waitForTimeout(800);
    check((await ta.inputValue()).includes("【") && (await page.evaluate(() => window.__settings.skipPatterns)) === "", size.name + ": Use defaults puts the built-in patterns back");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length, size.name + ": nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("one connection")) {
  console.log("With one TTS connection, it is listed once");
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await page.evaluate(() => window.__teardown());
  await page.evaluate(() => {
    const base = window.__fetch;
    window.__fetch = async (url, init) => {
      if (String(url).includes("/tts-connections?")) return new Response(JSON.stringify({ data: [{ id: "t1", name: "My ElevenLabs", provider: "elevenlabs", model: "eleven_v3", has_api_key: true }], total: 1 }), { status: 200, headers: { "Content-Type": "application/json" } });
      if (String(url).includes("/settings/voiceSettings")) return new Response("{}", { status: 404 });
      return base(url, init);
    };
    document.getElementById("drawer").innerHTML = "";
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
  });
  await page.waitForTimeout(250);
  await toTab(page, "settings");
  await page.waitForTimeout(400);
  const opts = await page.locator('.af-col:has(> .af-between label:text-is("TTS connection")) select option, .af-col:has(label:text-is("TTS connection")) select option').allTextContents();
  check(opts.length === 1 && opts[0].includes("My ElevenLabs"), "the only connection is named once (" + opts.join(" | ") + ")");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("listed once")) {
  console.log("A choice the first one already makes is not listed again");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.evaluate(() => window.__teardown());
  await page.evaluate(() => {
    window.__llmList = [{ id: "l1", name: "Brisk", model: "maker/brisk-1", provider: "openai", isDefault: true }, { id: "l2", name: "Slowpoke", model: "maker/slow-2", provider: "openai" }];
    window.__decList = [{ id: "d1", name: "Quick", model: "fast-judge", isDefault: true, hasKey: true }, { id: "d2", name: "Careful", model: "slow-judge", hasKey: true }];
    window.__settings.decisionsOn = true;
    const base = window.__fetch;
    window.__fetch = async (url, init) => {
      if (/\/tts-connections\/t1\/models/.test(String(url))) return new Response(JSON.stringify({ models: [{ id: "eleven_v3", label: "Eleven v3" }, { id: "eleven_v4", label: "Eleven v4" }], provider: "elevenlabs" }), { status: 200, headers: { "Content-Type": "application/json" } });
      if (String(url).includes("/settings/voiceSettings")) return new Response("{}", { status: 404 });
      return base(url, init);
    };
    document.getElementById("drawer").innerHTML = "";
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
  });
  await page.waitForTimeout(300);
  const twice = (opts, name) => opts.filter((o) => o.includes(name)).length;
  await toTab(page, "settings");
  await page.waitForTimeout(400);
  const tts = await page.locator('.af-col:has(label:text-is("TTS connection")) select option').allTextContents();
  check(twice(tts, "My ElevenLabs") === 1 && tts[0].includes("My ElevenLabs") && tts.length === 4, "TTS connection: the default is named in the first choice only (" + tts.join(" | ") + ")");
  await toTab(page, "director");
  await page.waitForTimeout(400);
  const dir = await page.locator('.af-col:has(label:text-is("Which connection")) select option').allTextContents();
  check(twice(dir, "Brisk") === 1 && dir[0].includes("Brisk") && dir.some((o) => o.includes("Slowpoke")), "Which connection: the default is named in the first choice only (" + dir.join(" | ") + ")");
  const dec = await page.locator('.af-col:has(label:text-is("Which Decision connection")) select option').allTextContents();
  check(twice(dec, "Quick") === 1 && dec[0].includes("Quick") && dec.some((o) => o.includes("Careful")), "Which Decision connection: the default is named in the first choice only (" + dec.join(" | ") + ")");
  await toTab(page, "cast");
  await page.waitForTimeout(300);
  await page.locator(".af-person-head").first().click();
  await page.waitForTimeout(600);
  // The options of the one box under the label with these words.
  const box = (words) => page.evaluate((w) => {
    const p = document.querySelector(".af-person");
    const l = Array.from(p.querySelectorAll("label")).find((x) => x.textContent.trim() === w);
    const sel = l && (l.htmlFor ? document.getElementById(l.htmlFor) : l.closest(".af-col").querySelector("select"));
    return sel ? Array.from(sel.options).map((o) => o.textContent) : [];
  }, words);
  const conn = await box("Connection");
  check(twice(conn, "My ElevenLabs") === 1 && conn[0].includes("My ElevenLabs"), "a person's Connection: Auto Foley's own is named in the first choice only (" + conn.join(" | ") + ")");
  const models = await box("Model");
  check(twice(models, "eleven_v3") + twice(models, "Eleven v3") === 1 && models.some((o) => o.includes("Eleven v4")), "a person's Model: the connection's model is named in the first choice only (" + models.join(" | ") + ")");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
  {
    // The same, with every default picked by name.
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.evaluate(() => window.__teardown());
    await page.evaluate(() => {
      window.__llmList = [{ id: "l1", name: "Brisk", model: "maker/brisk-1", provider: "openai", isDefault: true }, { id: "l2", name: "Slowpoke", model: "maker/slow-2", provider: "openai" }];
      window.__decList = [{ id: "d1", name: "Quick", model: "fast-judge", isDefault: true, hasKey: true }];
      Object.assign(window.__settings, { decisionsOn: true, directorConnection: "l1", decisionConnection: "d1", ttsConnection: "t1" });
      window.__settings.cast[0] = Object.assign({}, window.__settings.cast[0], { connection: "t1", voices: { t1: { voice: "", voiceName: "", model: "eleven_v3" } } });
      const base = window.__fetch;
      window.__fetch = async (url, init) => {
        if (/\/tts-connections\/t1\/models/.test(String(url))) return new Response(JSON.stringify({ models: [{ id: "eleven_v3", label: "Eleven v3" }, { id: "eleven_v4", label: "Eleven v4" }], provider: "elevenlabs" }), { status: 200, headers: { "Content-Type": "application/json" } });
        if (String(url).includes("/settings/voiceSettings")) return new Response("{}", { status: 404 });
        return base(url, init);
      };
      document.getElementById("drawer").innerHTML = "";
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(300);
    const read = (words) => page.evaluate((w) => {
      const l = Array.from(document.querySelectorAll(".af label")).find((x) => x.textContent.trim() === w);
      const sel = l && (l.htmlFor ? document.getElementById(l.htmlFor) : l.closest(".af-col").querySelector("select"));
      return sel ? { opts: Array.from(sel.options).map((o) => o.textContent), at: sel.selectedIndex } : null;
    }, words);
    const one = (r, name) => !!r && r.at === 0 && r.opts.filter((o) => o.includes(name)).length === 1 && !r.opts.some((o) => /gone/.test(o));
    await toTab(page, "settings");
    await page.waitForTimeout(400);
    const tts = await read("TTS connection");
    check(one(tts, "My ElevenLabs"), "picked by name, the TTS connection shows once, as the first choice (" + JSON.stringify(tts) + ")");
    await toTab(page, "director");
    await page.waitForTimeout(400);
    const dir = await read("Which connection");
    check(one(dir, "Brisk"), "picked by name, the Director's connection shows once, as the first choice (" + JSON.stringify(dir) + ")");
    const dec = await read("Which Decision connection");
    check(one(dec, "Quick") && dec.opts.length === 1, "the only Decision connection, picked by name, is one choice (" + JSON.stringify(dec) + ")");
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const conn = await read("Connection");
    check(one(conn, "My ElevenLabs"), "picked by name, a person's Connection shows Auto Foley's once (" + JSON.stringify(conn) + ")");
    const model = await read("Model");
    check(!!model && model.at === 0 && model.opts.filter((o) => /eleven_v3|Eleven v3/.test(o)).length === 1, "picked by name, a person's Model shows the connection's model once (" + JSON.stringify(model) + ")");
    check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("erase name")) {
  console.log("Erasing a person's name leaves no old letter behind");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    // The Ferryman, typed into with the keyboard as a person does.
    await page.evaluate(() => document.querySelector('.af-person[data-person="b"] .af-person-head').click());
    await page.waitForTimeout(450);
    const sel = await page.evaluate(() => {
      const c = document.querySelector('.af-person[data-person="b"]');
      const col = Array.from(c.querySelectorAll(".af-col")).find((x) => ((x.querySelector(".af-lab") || {}).textContent || "").trim() === "Name");
      const i = col.querySelector("input");
      i.id = "name-b";
      return "#" + i.id;
    });
    const look = () => page.evaluate((sel) => {
      const c = document.querySelector('.af-person[data-person="b"]');
      return { name: c.querySelector(".af-person-name b").textContent, face: c.querySelector(".af-person-head .af-avatar").textContent, box: document.querySelector(sel).value, saved: window.__settings.cast.find((m) => m.id === "b").name };
    }, sel);
    await page.focus(sel);
    await page.keyboard.press("End");
    for (let k = 0; k < 8; k++) { await page.keyboard.press("Backspace"); await page.waitForTimeout(120); }
    await page.waitForTimeout(700);
    const empty = await look();
    check(empty.name === "No name yet" && empty.face === "?" && empty.box === "", size.name + ": erased, the box is empty, and the card shows No name yet and ? (" + JSON.stringify(empty) + ")");
    check(empty.saved === "Ferryman", size.name + ": while it is being erased, no shorter name is saved, such as its first letter (" + empty.saved + ")");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(700);
    const left = await look();
    check(left.box === "" && left.saved === "" && left.name === "No name yet" && left.face === "?", size.name + ": left empty, it stays empty, with no letter put back (" + JSON.stringify(left) + ")");
    // Drawn again, such as after a tab switch, it is still empty.
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    await page.evaluate(() => { const h = document.querySelector('.af-person[data-person="b"] .af-person-head'); if (h.getAttribute("aria-expanded") !== "true") h.click(); });
    await page.waitForTimeout(450);
    const again = await page.evaluate(() => {
      const c = document.querySelector('.af-person[data-person="b"]');
      const col = Array.from(c.querySelectorAll(".af-col")).find((x) => ((x.querySelector(".af-lab") || {}).textContent || "").trim() === "Name");
      const i = col.querySelector("input");
      i.id = "name-b";
      return { box: i.value, name: c.querySelector(".af-person-name b").textContent, face: c.querySelector(".af-person-head .af-avatar").textContent };
    });
    check(again.box === "" && again.name === "No name yet" && again.face === "?", size.name + ": and is still empty after the tab is drawn again (" + JSON.stringify(again) + ")");
    await page.focus(sel);
    await page.keyboard.press("Control+A");
    await page.keyboard.type("Wren");
    await page.waitForTimeout(150);
    const typed = await look();
    check(typed.name === "Wren" && typed.face === "W", size.name + ": a new name shows at once, with its own first letter (" + JSON.stringify(typed) + ")");
    const hintName = await page.evaluate(() => document.querySelector('.af-person[data-person="b"] [data-af-display] input').placeholder);
    check(hintName === "Wren", size.name + ": the gray name in Display name follows the name as it is typed (" + hintName + ")");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(700);
    const kept = await look();
    check(kept.saved === "Wren" && kept.box === "Wren", size.name + ": and is saved when the box is left (" + JSON.stringify(kept) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("already")) {
  console.log("Pressing a button that would change nothing says so");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "director");
    await page.waitForTimeout(400);
    const prompt = await page.evaluate(async () => {
      window.__asked = 0;
      const b = Array.from(document.querySelectorAll(".af button")).find((x) => x.textContent.trim() === "Back to the built-in prompt");
      b.click();
      await new Promise((r) => setTimeout(r, 100));
      const line = b.parentElement.querySelector(".af-note");
      return { said: line ? line.textContent : "", asked: window.__asked };
    });
    check(prompt.asked === 0 && /already the built-in prompt\. Nothing changed\./.test(prompt.said), where + ": the built-in prompt says it is already in use, and asks nothing (" + JSON.stringify(prompt) + ")");
    const note = await page.evaluate(async () => {
      window.__asked = 0;
      const card = Array.from(document.querySelectorAll(".af-card")).find((c) => /Notes for each voice engine/.test(c.textContent));
      card.querySelector(".af-fold").click();
      await new Promise((r) => setTimeout(r, 400));
      const f = document.querySelector("[data-af-engine-note]");
      if (!f) return null;
      const b = Array.from(f.querySelectorAll("button")).find((x) => x.textContent.trim() === "Back to built-in");
      b.click();
      await new Promise((r) => setTimeout(r, 100));
      const line = f.querySelector("[data-af-already]");
      const said = line ? line.textContent : "";
      const ta = f.querySelector("textarea");
      ta.value = ta.value + " More.";
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      const left = f.querySelector("[data-af-already]");
      return { said, asked: window.__asked, gone: !left || left.hidden || left.hasAttribute("data-af-leaving") };
    });
    check(!!note && note.asked === 0 && note.said === "This is already the built-in note. Nothing changed." && note.gone, where + ": an engine note says the same, and the line goes once the note is changed (" + JSON.stringify(note) + ")");
    await toTab(page, "settings");
    await page.waitForTimeout(400);
    const reset = await page.evaluate(async () => {
      window.__asked = 0;
      window.__already = window.__settings.resetParts && window.__settings.resetParts.length ? window.__settings.resetParts.slice() : ["settings", "prompt", "cast", "sounds", "audio", "key"];
      const b = Array.from(document.querySelectorAll(".af button")).find((x) => /^Reset (everything|the \d+ chosen)$/.test(x.textContent.trim()));
      b.click();
      await new Promise((r) => setTimeout(r, 300));
      const st = Array.from(document.querySelectorAll(".af-status")).find((x) => /defaults/.test(x.textContent));
      window.__already = [];
      return { said: st ? st.textContent : "", kind: st ? st.dataset.kind : "?", asked: window.__asked };
    });
    check(reset.asked === 0 && /already at (its|their) defaults\. Nothing changed\./.test(reset.said) && reset.kind === "", where + ": Start again with nothing to reset says so, asks nothing, and is not shown as done (" + JSON.stringify(reset) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("decision line")) {
  console.log("The Decision model's line can be changed, and its answers have a Log kind");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "director");
    await page.waitForTimeout(400);
    const got = await page.evaluate(async () => {
      const row = document.querySelector("[data-af-sure]");
      if (!row) return null;
      const r = row.querySelector('input[type="number"]');
      const before = r.value;
      r.value = "70";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      r.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((x) => setTimeout(x, 400));
      const box = row.getBoundingClientRect();
      return { before, after: r.value, saved: window.__settings.decisionSure, w: box.width, vw: document.documentElement.clientWidth, right: box.right };
    });
    check(!!got && got.before === "50" && got.after === "70" && got.saved === 70, size.name + ": How sure it must be is a box at 50 and saves a new value (" + JSON.stringify(got) + ")");
    check(!!got && got.right <= got.vw + 0.5, size.name + ": the box stays on screen");
    const own = await page.evaluate(async () => {
      const row = document.querySelector("[data-af-sureown]");
      if (!row) return null;
      const r = row.querySelector('input[type="number"]');
      const before = r.value;
      r.value = "90";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      r.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((x) => setTimeout(x, 400));
      const box = row.getBoundingClientRect();
      return { before, saved: window.__settings.decisionSureOwn, right: box.right, vw: document.documentElement.clientWidth };
    });
    check(!!own && own.before === "80" && own.saved === 90 && own.right <= own.vw + 0.5, size.name + ": How sure for your own characters is a box at 80 that saves a new value and stays on screen (" + JSON.stringify(own) + ")");
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    const kind = await page.evaluate(async () => {
      const fold = Array.from(document.querySelectorAll(".af-fold")).find((x) => /Show in the Log/.test(x.textContent));
      if (fold && fold.getAttribute("aria-expanded") !== "true") fold.click();
      await new Promise((x) => setTimeout(x, 400));
      return Array.from(document.querySelectorAll(".af label, .af span")).some((x) => x.textContent.trim() === "What the Decision model answered");
    });
    check(kind, size.name + ": the Log has a switch for What the Decision model answered");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("freesound")) {
  console.log("Sounds come from Freesound or ElevenLabs, and a found sound shows its credit");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await page.evaluate(() => window.__teardown());
    await page.evaluate(() => {
      window.__sounds = window.__sounds.concat([{ id: "f1", name: "a door creaking open", triggers: [], source: "found", mime: "audio/mpeg", bytes: 30000, added: 3, uses: 2, credit: { title: "old door creak", by: "tinbox", license: "CC BY", page: "https://freesound.org/people/tinbox/sounds/12/", fsId: 12, seen: [12] } }]);
      document.getElementById("drawer").innerHTML = "";
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(300);
    await toTab(page, "sounds");
    await page.waitForTimeout(400);
    const got = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll("[data-af-key]")).map((c) => c.getAttribute("data-af-key"));
      const labels = Array.from(document.querySelectorAll(".af label")).map((x) => x.textContent.trim());
      const row = Array.from(document.querySelectorAll(".af-sound")).find((r) => /a door creaking open/.test(r.textContent));
      const link = row && row.querySelector(".af-credit a");
      const again = row && Array.from(row.querySelectorAll("button")).find((b) => b.textContent.trim() === "Find another");
      const vw = document.documentElement.clientWidth;
      const wide = Array.from(document.querySelectorAll(".af-page *")).filter((e) => e.getBoundingClientRect().right > vw + 0.5).length;
      return { cards, from: labels.indexOf("Where they come from") >= 0, lic: labels.indexOf("Freesound licenses") >= 0, credit: row ? (row.querySelector(".af-credit") || {}).textContent : "", href: link ? link.getAttribute("href") : "", rel: link ? link.getAttribute("rel") : "", again: !!again, wide };
    });
    check(got.cards.join() === "freesound,eleven", where + ": a key card for Freesound, then one for ElevenLabs (" + got.cards.join() + ")");
    check(got.from && got.lic, where + ": Where they come from and Freesound licenses sit under Get new sounds");
    check(got.credit === "From Freesound: old door creak by tinbox, CC BY" && got.href === "https://freesound.org/people/tinbox/sounds/12/" && /noopener/.test(got.rel), where + ": a found sound credits its maker, with a link to its page (" + got.credit + ")");
    check(got.again, where + ": a found sound has Find another");
    check(got.wide === 0, where + ": nothing runs off the side (" + got.wide + ")");
    const key = await page.evaluate(async () => {
      window.__sent = [];
      const c = document.querySelector('[data-af-key="freesound"]');
      c.querySelector("input").value = "fs_try";
      Array.from(c.querySelectorAll("button")).find((b) => b.textContent.trim() === "Save").click();
      await new Promise((r) => setTimeout(r, 200));
      const m = (window.__sent || []).find((x) => x.type === "key_save");
      return { which: m && m.which, said: c.querySelector(".af-status").textContent };
    });
    check(key.which === "freesound" && /works/.test(key.said), where + ": Save on the Freesound card saves the Freesound key (" + JSON.stringify(key) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("reminders")) {
  console.log("A change to the built-in text is said once, to someone with their own version");
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.evaluate(() => {
      window.__teardown();
      window.__fresh = false;
      Object.assign(window.__settings, { movedSeen: "", messageButton: true, barButton: true, extrasMenu: true });
      document.getElementById("drawer").innerHTML = "";
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(300);
    const said = await page.evaluate(() => (document.querySelector("[data-af-moved]") || {}).textContent || "");
    check(/Some default settings have changed in this update/.test(said) && /A button on every message/.test(said), "someone still on the old button defaults is told (" + said.slice(0, 70) + ")");
    for (const z of [0.85, 1, 1.25]) {
      const fit = await page.evaluate((zoom) => {
        document.documentElement.style.zoom = String(zoom);
        const n = document.querySelector("[data-af-moved]");
        const box = n.getBoundingClientRect();
        const out = Array.from(n.querySelectorAll("button")).filter((b) => { const r = b.getBoundingClientRect(); return r.right > box.right + 0.5 || r.left < box.left - 0.5; }).length;
        document.documentElement.style.zoom = "";
        return { out, vw: document.documentElement.clientWidth, right: box.right };
      }, z);
      check(fit.out === 0 && fit.right <= fit.vw * 1.25 + 1, "phone, zoom " + z + ": the notice's buttons stay inside it (" + JSON.stringify(fit) + ")");
    }
    const took = await page.evaluate(async () => {
      Array.from(document.querySelectorAll("[data-af-moved] button")).find((b) => b.textContent.trim() === "Take it").click();
      await new Promise((r) => setTimeout(r, 1500));
      return { gone: !document.querySelector("[data-af-moved]"), s: window.__settings };
    });
    check(took.gone && took.s.messageButton === false && took.s.barButton === false && took.s.extrasMenu === false && took.s.movedSeen.split(" ").length === 3, "Take it turns the three buttons off and marks the rows as answered");
    await page.evaluate(() => { window.__fresh = true; });
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    const restart = (own) => page.evaluate((mine) => {
      window.__teardown();
      Object.assign(window.__settings, { builtInSeen: "oldmark", prompt: mine });
      document.getElementById("drawer").innerHTML = "";
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    }, own);
    await restart("Direct it my way.");
    await page.waitForTimeout(300);
    const shown = await page.evaluate(() => {
      const n = document.querySelector("[data-af-builtin-moved]");
      return n ? n.textContent : "";
    });
    check(/You have your own version of the Director’s prompt\. Yours is untouched\./.test(shown), where + ": someone with their own prompt is told the built-in text changed (" + shown.slice(0, 80) + ")");
    const after = await page.evaluate(async () => {
      const n = document.querySelector("[data-af-builtin-moved]");
      Array.from(n.querySelectorAll("button")).find((b) => b.textContent.trim() === "Got it").click();
      await new Promise((r) => setTimeout(r, 1500));
      return { gone: !document.querySelector("[data-af-builtin-moved]"), seen: window.__settings.builtInSeen };
    });
    check(after.gone && after.seen && after.seen !== "oldmark", where + ": Got it hides it and keeps the new mark in the account (" + JSON.stringify(after) + ")");
    await restart("");
    await page.waitForTimeout(1500);
    const quiet = await page.evaluate(() => ({ shown: !!document.querySelector("[data-af-builtin-moved]"), seen: window.__settings.builtInSeen }));
    check(!quiet.shown && quiet.seen !== "oldmark", where + ": someone on the built-in text is not told, and is marked as told (" + JSON.stringify(quiet) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("widget fixes")) {
  console.log("The open player shows the whole line, and only a switch flips a switch");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__widget.querySelector(".af-float").click());
    await page.waitForTimeout(700);
    const got = await page.evaluate(async () => {
      const w = window.__widget;
      const said = w.querySelector('[data-p="said"]');
      said.textContent = "Brin set the lantern on the step and waited for the gulls to settle before she spoke again, slow and low.";
      await new Promise((r) => setTimeout(r, 50));
      const fits = said.scrollHeight <= said.clientHeight + 1;
      said.textContent = Array.from({ length: 30 }, (_, k) => "Line " + k + " of a very long passage that keeps going.").join(" ");
      await new Promise((r) => setTimeout(r, 50));
      said.scrollTop = 1e6;
      const scrolls = said.scrollTop > 0;
      const sw = w.querySelector('[data-sw="soundsOn"]');
      const words = sw.parentElement.querySelector("span");
      const before = sw.checked;
      words.click();
      await new Promise((r) => setTimeout(r, 50));
      const afterWords = sw.checked;
      sw.click();
      await new Promise((r) => setTimeout(r, 50));
      return {
        fits, scrolls, wordsLeft: afterWords === before, boxFlips: sw.checked !== before,
        label: sw.closest("label") === null && !!sw.getAttribute("aria-labelledby"),
        drag: getComputedStyle(w.querySelector(".af-pl-top")).touchAction,
        bars: !!w.querySelector(".af-pl-bars"),
      };
    });
    check(got.fits, where + ": a three-line line shows in full, with nothing cut off");
    check(got.scrolls, where + ": a very long line scrolls inside its box instead of being cut off");
    check(got.wordsLeft && got.boxFlips && got.label, where + ": pressing a quick switch's words does nothing, pressing the switch flips it (" + JSON.stringify(got) + ")");
    check(got.drag === "none", where + ": the top bar can be dragged on a phone without the page scrolling (" + got.drag + ")");
    check(!got.bars, where + ": no moving bars symbol");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("scroll kept")) {
  console.log("Switching tabs keeps the drawer where it was scrolled to");
  for (const size of SIZES) {
    for (const zoom of [0.85, 1, 1.25]) {
      const { context, page, errors } = await open(THEMES[0], size, zoom);
      const where = size.name + ", zoom " + zoom;
      // Lumiverse's drawer is a box of its own that scrolls, not the page.
      await page.evaluate(() => { const d = document.getElementById("drawer"); d.style.height = "100vh"; d.style.overflowY = "auto"; });
      await toTab(page, "settings");
      await page.waitForTimeout(300);
      const got = await page.evaluate(async () => {
        let box = document.querySelector(".af");
        while (box && !(box.scrollHeight > box.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
        // The test page has no drawer box, so the page itself scrolls.
        if (!box) box = document.scrollingElement;
        box.scrollTop = 400;
        const at = box.scrollTop;
        await new Promise((r) => setTimeout(r, 50));
        document.querySelector('.af-tab[data-tab="director"]').click();
        await new Promise((r) => setTimeout(r, 300));
        const director = box.scrollTop;
        document.querySelector('.af-tab[data-tab="sounds"]').click();
        await new Promise((r) => setTimeout(r, 300));
        return { at, director, sounds: box.scrollTop };
      });
      check(!!got && got.at > 100 && Math.abs(got.director - got.at) <= 1 && Math.abs(got.sounds - got.at) <= 1, where + ": the scroll stays where it was on every tab switch (" + JSON.stringify(got) + ")");
      check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("reused row")) {
  console.log("A row Lumiverse reuses for another message performs that message");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.waitForTimeout(400);
  const got = await page.evaluate(async () => {
    const msg = document.querySelector('[data-message-id="m1"]');
    const btn = msg.querySelector('[data-af-slot="message"]');
    if (!btn) return { none: true };
    // The row now shows another message.
    window.__moreMessages = [{ id: "m7", name: "Pell", is_user: false, content: "Pell shut the gate.", swipe_id: 0 }];
    msg.setAttribute("data-message-id", "m7");
    msg.querySelector("#mount").setAttribute("data-spindle-scope", "message:m7:actions");
    window.__sent = [];
    btn.click();
    await new Promise((r) => setTimeout(r, 300));
    const asked = (window.__sent.find((m) => m.type === "direct") || {}).messageId;
    // The next placement pass replaces a button left with the old id.
    msg.appendChild(document.createElement("span"));
    await new Promise((r) => setTimeout(r, 700));
    const now = msg.querySelector('[data-af-slot="message"]');
    return { asked, id: now && now.getAttribute("data-af-message") };
  });
  check(got.asked === "m7", "pressing a button in a reused row performs the message now in that row (" + JSON.stringify(got) + ")");
  check(got.id === "m7", "the button left with the old message id is replaced");
  await page.evaluate(async () => {
    window.__clipMs = 4000;
    document.querySelector('[data-af-slot="message"]').click();
    await new Promise((r) => setTimeout(r, 600));
  });
  const playing = await page.evaluate(() => !!document.querySelector('[data-af-slot="message"][aria-pressed="true"], [data-af-slot="message"][data-af-state="playing"]'));
  await page.evaluate(() => window.__emit("MESSAGE_DELETED", { chatId: "chat1", messageId: "m7" }));
  await page.waitForTimeout(300);
  await toTab(page, "stage");
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => document.querySelector('[data-af="sub"]').textContent);
  check(/deleted, so it stopped/.test(after) || /Press Play to start/.test(after), "a message deleted while it plays stops, and its script is not kept for Play (" + after + ", playing before: " + playing + ")");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("no audio")) {
  console.log("An answer with no audio is asked for again at once");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.evaluate(() => { window.__emptyOnce = 1; window.__clipMs = 300; });
  await toTab(page, "stage");
  await page.waitForTimeout(150);
  await pressMessage(page);
  await page.waitForTimeout(3500);
  const got = await page.evaluate(() => ({ empty: window.__emptyAt || [], made: window.__synthAt || [], log: (document.querySelector('.af-log') || {}).innerText || '' }));
  const gap = got.empty.length && got.made.length ? Math.min(...got.made.filter((t) => t > got.empty[0])) - got.empty[0] : -1;
  check(got.empty.length === 1 && gap > 0 && gap < 3000, "the line is asked for again within 3 seconds (" + gap + " ms)");
  check(/sent back no audio for line \d+\. Trying again in 2 s/.test(got.log), "the Log says no audio came back and it is asked again");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("pause keys")) {
  console.log("Keys to pause and play");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => { window.__clipMs = 4000; });
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const seen = (sel) => page.evaluate((sel) => { const n = document.querySelector(sel); return !!n && !n.closest("[hidden]") && n.getClientRects().length > 0; }, sel);
    check(await seen('[data-af-row="pauseKeyOn"]'), where + ": the switch is in the Settings tab");
    check(!(await seen("[data-af-pausekey]")), where + ": its keys are hidden while it is off");
    await page.evaluate(() => document.querySelector('[data-af-row="pauseKeyOn"] .af-box').click());
    await page.waitForTimeout(600);
    check(await seen("[data-af-pausekey]"), where + ": switched on, Which keys shows under it");
    check((await page.evaluate(() => document.querySelector("[data-af-pausekey]").textContent)) === "Alt+P", where + ": and says Alt+P");
    const look = await page.evaluate(() => ({ h: document.querySelector("[data-af-pausekey]").getBoundingClientRect().height, side: document.documentElement.scrollWidth > window.innerWidth + 1 }));
    if (size.touch) check(look.h >= 32, where + ": the keys box is at least 32 pixels high (" + look.h + ")");
    check(!look.side, where + ": nothing runs off the side");

    // Picked by pressing them. Escape keeps the keys there were.
    await page.click("[data-af-pausekey]");
    check(/Press the keys now/.test(await page.evaluate(() => document.querySelector("[data-af-pausekey]").textContent)), where + ": tapped, it asks for the keys");
    await page.keyboard.press("Escape");
    check((await page.evaluate(() => document.querySelector("[data-af-pausekey]").textContent)) === "Alt+P", where + ": Escape keeps Alt+P");
    await page.click("[data-af-pausekey]");
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(150);
    check((await page.evaluate(() => document.querySelector("[data-af-pausekey]").textContent)) === "Ctrl+Shift+K", where + ": pressed keys are shown");
    check((await page.evaluate(() => window.__settings.pauseKey)) === "Ctrl+Shift+K", where + ": and saved");

    // While a message plays, the keys pause it and play it again.
    await pressMessage(page);
    await page.waitForTimeout(900);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const playing = () => page.evaluate(() => { const a = FakeAudio.all[FakeAudio.all.length - 1]; return !!a && !a.paused; });
    check(await playing(), where + ": a message is playing");
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);
    check(!(await playing()), where + ": the keys pause it");
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);
    check(await playing(), where + ": pressed again, it plays");

    // Not while typing in a box, and not in another extension's part.
    await page.evaluate(() => {
      const box = document.createElement("textarea");
      box.id = "typing";
      document.body.appendChild(box);
      const other = document.createElement("div");
      other.setAttribute("data-spindle-extension-root", "another_one");
      other.innerHTML = '<button type="button" id="otherbtn">Go</button>';
      document.body.appendChild(other);
    });
    await page.focus("#typing");
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);
    check(await playing(), where + ": typing in a box does not pause it");
    // Back to playing first, so this step is read on its own.
    if (!(await playing())) {
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press("Control+Shift+KeyK");
      await page.waitForTimeout(100);
    }
    await page.focus("#otherbtn");
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);
    check(await playing(), where + ": inside another extension's part it does not pause");

    // Lumiverse marks Auto Foley's own tab the same way, with its id, and
    // the keys still work there.
    await page.evaluate(() => document.querySelector(".af").parentElement.setAttribute("data-spindle-extension-root", "auto_foley"));
    await page.focus('.af-tab[data-tab="settings"]');
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);
    check(!(await playing()), where + ": in Auto Foley's own tab the keys still pause");
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);

        // Switched off, the keys do nothing.
    await page.evaluate(() => document.querySelector('[data-af-row="pauseKeyOn"] .af-box').click());
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press("Control+Shift+KeyK");
    await page.waitForTimeout(100);
    check(await playing(), where + ": switched off, the keys do nothing");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("number boxes")) {
  console.log("Numbers are typed in boxes, as in Auto Retry and Auto Refine");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    const ranges = [];
    for (const tab of TABS) {
      await showTab(page, tab);
      const got = await page.evaluate(() => Array.from(document.querySelectorAll('.af input[type="range"]')).filter((r) => !r.classList.contains("af-colorrange") && !r.closest(".af-mixer") && !r.closest("[data-af-byeye]")).map((r) => (r.closest(".af-col") || r.parentElement).textContent.trim().slice(0, 40)));
      for (const g of got) ranges.push(tab + ": " + g);
    }
    check(ranges.length === 0, where + ": no slider is left outside the color editor and the Mixer (" + ranges.join(" | ") + ")");
    await showTab(page, "stage");
    const mixer = await page.evaluate(() => Array.from(document.querySelectorAll('.af-mixer input[type="range"]')).length);
    check(mixer === 2, where + ": the Mixer's Voices and Sounds volume are sliders (" + mixer + ")");
    await showTab(page, "settings");
    const held = await page.evaluate(async () => {
      const row = Array.from(document.querySelectorAll(".af-col")).find((c) => /^How loud they cheer \(%\)/.test((c.querySelector(".af-lab") || {}).textContent || ""));
      if (!row) return null;
      const box = row.querySelector('input[type="number"]');
      box.value = "150";
      box.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((x) => setTimeout(x, 700));
      return { box: box.value, saved: window.__settings.applauseVolume };
    });
    check(!!held && held.box === "100" && held.saved === 1, where + ": a number above the range is held to the top of it (" + JSON.stringify(held) + ")");
    // A preview follows a number as it is typed, before the box is left.
    const live = await page.evaluate(async () => {
      const bg = () => getComputedStyle(document.querySelector(".af-wordsample")).backgroundColor;
      const row = Array.from(document.querySelectorAll(".af-col")).find((c) => /^How strong it is/.test((c.querySelector(".af-lab") || {}).textContent || ""));
      const box = row.querySelector('input[type="number"]');
      const before = bg();
      box.focus();
      box.value = "70";
      box.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => setTimeout(x, 150));
      return { before, typed: bg(), box: box.value };
    });
    check(/0\.2\)$/.test(live.before) && /0\.7\)$/.test(live.typed) && live.box === "70", where + ": the lit word preview follows How strong it is as it is typed (" + JSON.stringify(live) + ")");
    const look = await page.evaluate((touch) => {
      const small = [];
      for (const b of document.querySelectorAll('.af input[type="number"]')) {
        if (b.closest("[hidden]") || !b.getClientRects().length) continue;
        if (touch && b.getBoundingClientRect().height < 32) small.push(b.id + ":" + b.getBoundingClientRect().height);
      }
      return { small, side: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }, size.touch);
    check(!look.small.length, where + ": every number box is at least 32 pixels high on a phone (" + look.small.join(", ") + ")");
    check(!look.side, where + ": nothing runs off the side");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("dropdown press")) {
  console.log("A pressed dropdown keeps its plain edge, as in Auto Retry and Auto Refine");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const got = await page.evaluate(async () => {
      const sel = Array.from(document.querySelectorAll(".af select.af-field")).find((s) => s.getClientRects().length);
      const edge = () => { const c = getComputedStyle(sel); return [c.borderTopColor, c.boxShadow, c.outlineStyle].join(" | "); };
      sel.blur();
      await new Promise((r) => setTimeout(r, 250));
      const before = edge();
      sel.focus();
      await new Promise((r) => setTimeout(r, 250));
      return { before, after: edge() };
    });
    check(got.before === got.after, size.name + ": the edge does not change when it is pressed (" + JSON.stringify(got) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("bug report edge")) {
  console.log("The Debug info box keeps its plain edge when focused or pointed at, on the card and at full size");
  // What is drawn along the edge, from four thin screenshots around the
  // border, before and after it takes focus. Only the edge: focus moves the
  // cursor and can scroll the text inside, which is not what this is about.
  const drawn = async (page, sel) => {
    const b = await page.locator(sel).first().boundingBox();
    // The border line and the 4 pixels outside it. The padding inside is
    // left out, since scrolled text shows in it.
    const x = Math.max(0, b.x - 4), y = Math.max(0, b.y - 4), w = b.width + 8, h = b.height + 8;
    const strips = [
      { x, y, width: w, height: 5 },
      { x, y: y + h - 5, width: w, height: 5 },
      { x, y, width: 5, height: h },
      { x: x + w - 5, y, width: 5, height: h },
    ];
    const shots = [];
    for (const clip of strips) shots.push(await page.screenshot({ clip }));
    return Buffer.concat(shots);
  };
  // Changes on focus, and on hover where there is a mouse: the edge with
  // the mouse away and nothing focused, then pointed at, then focused.
  const edgeOnFocus = async (page, sel, mouse) => {
    await page.mouse.move(1, 1);
    await page.evaluate((sel) => { document.querySelector(sel).blur(); }, sel);
    await page.waitForTimeout(400);
    const plain = await drawn(page, sel);
    let hover = false;
    if (mouse) {
      const b = await page.locator(sel).first().boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + Math.min(40, b.height / 2));
      await page.waitForTimeout(400);
      hover = !plain.equals(await drawn(page, sel));
      await page.mouse.move(1, 1);
    }
    await page.evaluate((sel) => { document.querySelector(sel).focus(); }, sel);
    await page.waitForTimeout(400);
    return hover || !plain.equals(await drawn(page, sel));
  };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    // A box that does light up, so a screenshot that shows no change is
    // known to be able to show one.
    await toTab(page, "director");
    await page.waitForTimeout(250);
    await page.locator('.af-card:has(textarea.af-tall) .af-btn:has-text("Expand")').click();
    await page.waitForTimeout(400);
    check(await edgeOnFocus(page, ".af-bigbox textarea", false), size.name + ": the Director prompt at full size does light up when focused, so the screenshots can show it");
    if (!size.touch) {
      await page.evaluate(() => document.querySelector(".af-bigbox textarea").blur());
      const b = await page.locator(".af-bigbox textarea").boundingBox();
      await page.mouse.move(1, 1);
      await page.waitForTimeout(400);
      const away = await drawn(page, ".af-bigbox textarea");
      await page.mouse.move(b.x + b.width / 2, b.y + 40);
      await page.waitForTimeout(400);
      check(!away.equals(await drawn(page, ".af-bigbox textarea")), size.name + ": and lights up when pointed at, so the screenshots can show that too");
    }
    await page.locator('.af-bigbox .af-btn:has-text("Cancel")').click();
    await page.waitForTimeout(400);
    await toTab(page, "settings");
    await page.waitForTimeout(250);
    await page.locator('.af-btn:has-text("Build preview")').click();
    await page.waitForTimeout(200);
    await page.locator('textarea[aria-label="Debug info"]').scrollIntoViewIfNeeded();
    check(!(await edgeOnFocus(page, 'textarea.af-debugarea[aria-label="Debug info"]', !size.touch)), size.name + ": the Debug info box on the card looks the same when focused" + (size.touch ? "" : " or pointed at"));
    await page.locator('.af-card:has(textarea.af-debugarea) .af-btn:has-text("Expand")').click();
    await page.waitForTimeout(400);
    check(!(await edgeOnFocus(page, ".af-bigbox textarea", !size.touch)), size.name + ": the Debug info box opened with Expand looks the same when focused" + (size.touch ? "" : " or pointed at"));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("picture edge")) {
  console.log("A picture fills its circle, with no color from behind it at the edge");
  // A plain gray picture: red and green are equal in it, and the panel
  // behind is purple, so any pixel with more green than red is the teal of
  // a persona's circle showing through.
  const GRAY = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFElEQVR4nGNoIBEwjGoY1TB8NQAAJYSAEGy7FvQAAAAASUVORK5CYII=";
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `
      window.__settings = Object.assign({}, window.__settings, { cast: window.__settings.cast.map((m) => m.id === "c" ? Object.assign({}, m, { picture: "${GRAY}" }) : m) });
    `);
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    const face = page.locator('.af-person[data-kind="persona"] .af-person-head .af-avatar').first();
    await face.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const b = await face.boundingBox();
    const shot = (await page.screenshot({ clip: { x: b.x - 2, y: b.y - 2, width: b.width + 4, height: b.height + 4 } })).toString("base64");
    const got = await page.evaluate(async (shot) => {
      const img = new Image();
      await new Promise((ok) => { img.onload = ok; img.src = "data:image/png;base64," + shot; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let green = -999;
      for (let k = 0; k < d.length; k += 4) green = Math.max(green, d[k + 1] - d[k]);
      const m = g.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data;
      return { green, middle: [m[0], m[1], m[2]] };
    }, shot);
    check(got.middle.every((v) => Math.abs(v - 128) <= 6), size.name + ": the picture is in the circle (" + got.middle + ")");
    check(got.green <= 6, size.name + ": no teal shows at its edge (most green over red: " + got.green + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("see-through pictures")) {
  console.log("A picture with see-through parts keeps them, saved sharp, and a video shows the background through them");
  // A picture made on the page: a red ring with a clear middle and clear
  // corners.
  const RING = `(() => { const c = document.createElement("canvas"); c.width = 400; c.height = 400; const g = c.getContext("2d"); g.lineWidth = 60; g.strokeStyle = "#ff0000"; g.beginPath(); g.arc(200, 200, 150, 0, Math.PI * 2); g.stroke(); return c.toDataURL("image/png"); })()`;
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate((ring) => (window.__pickPic = { url: eval(ring), name: "ring.png" }), RING);
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator('.af-person[data-person="a"] .af-person-head').click();
    await page.waitForTimeout(600);
    await page.locator('.af-person[data-person="a"] [data-af-row="castPicture"] button', { hasText: "Choose a picture" }).first().click();
    await page.waitForTimeout(800);
    await page.locator('.af-person[data-person="a"] [data-af-crop] button', { hasText: "Use this" }).first().click();
    await page.waitForTimeout(800);
    const got = await page.evaluate(async () => {
      const pic = (window.__settings.cast.find((m) => m.id === "a") || {}).picture || "";
      if (!pic) return { pic: "" };
      const img = new Image();
      await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = pic; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const at = (x, y) => Array.from(g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data);
      return { pic: pic.slice(0, 16), w: c.width, h: c.height, corner: at(2, 2), middle: at(c.width / 2, c.height / 2), ring: at(c.width / 2, c.height * 0.125) };
    });
    check(/^data:image\/webp/.test(got.pic), where + ": the picture is saved as WebP (" + got.pic + ")");
    check(got.w === 320 && got.h === 320, where + ": it is 320 pixels on a side (" + got.w + " by " + got.h + ")");
    check(got.corner && got.corner[3] < 20 && got.middle[3] < 20, where + ": its corners and middle stay see-through (" + JSON.stringify({ corner: got.corner, middle: got.middle }) + ")");
    check(got.ring && got.ring[3] > 230 && got.ring[0] > 200, where + ": the ring stays solid red (" + JSON.stringify(got.ring) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // In a video, a picture that is all see-through shows the background, with
  // no black circle under it.
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  const run = async (clear) => {
    const o = await open(THEMES[0], size, 1, `(() => { const c = document.createElement("canvas"); c.width = 64; c.height = 64; const g = c.getContext("2d"); if (!${clear}) { g.fillStyle = "#000000"; g.fillRect(0, 0, 64, 64); } g.fillStyle = "#ff0000"; g.fillRect(0, 0, 2, 2); const pic = c.toDataURL("image/png"); window.__settings.cast = window.__settings.cast.map((m) => Object.assign({}, m, { picture: pic })); Object.assign(window.__settings, { videoWords: "all", videoInk: "#ffffff", videoBacks: [{ id: "main", name: "Main", kind: "color", color: "#d06a1a", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }], videoBackPick: "main", videoEdges: 0, videoPicRing: false }); })()`);
    // A message played first, so the video is of the cast and their pictures.
    await o.page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 150; window.__synth = []; });
    await pressMessage(o.page);
    await o.page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length >= 2, null, { timeout: 30000 }).catch(() => {});
    await o.page.waitForTimeout(8000);
    await openWs(o.page);
    await o.page.waitForTimeout(1500);
    const dark = await o.page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      // The most dark pixels on any frame, so a frame with no picture on it
      // does not decide the count.
      let most = 0;
      // Away from the fade in and the fade out.
      for (let t = 2; t <= Number(r.max) - 3; t += 0.5) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let y = Math.floor(c.height * 0.25); y < c.height * 0.6; y += 2) for (let x = 0; x < c.width; x += 2) { const k = (y * c.width + x) * 4; if (d[k] + d[k + 1] + d[k + 2] < 60) n++; }
        if (n >= most) { most = n; window.__shot = c.toDataURL("image/png"); }
      }
      return most;
    });
    const errs = o.errors.slice();
    if (process.env.UI_SHOT_DIR) (await import("node:fs")).writeFileSync(process.env.UI_SHOT_DIR + "/clear-" + clear + ".png", Buffer.from((await o.page.evaluate(() => window.__shot)).split(",")[1], "base64"));
    await o.context.close();
    return { dark, errs };
  };
  const solid = await run(false), clear = await run(true);
  check(solid.dark > 200, "a solid black picture is drawn in the video, so the check reads the pictures (" + solid.dark + " dark pixels)");
  check(clear.dark < 20, "a see-through picture has no black circle under it (" + clear.dark + " dark pixels)");
  check(!solid.errs.length && !clear.errs.length, "video: no page errors. " + solid.errs.concat(clear.errs).slice(0, 2).join(" | "));
}

if (section("play in sight")) {
  console.log("In the Studio, Play the preview and the line that counts a video's seconds are in sight, on a phone too");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 150; });
    await pressMessage(page);
    await page.waitForTimeout(8000);
    await openWs(page);
    await page.waitForTimeout(1500);
    // In sight: inside the preview's part with it scrolled to the top, and
    // inside the window.
    const seen = (sel) => page.evaluate((sel) => {
      const stage = document.querySelector("[data-af-ws-stage]");
      stage.scrollTop = 0;
      const n = stage.querySelector(sel);
      if (!n) return false;
      const b = n.getBoundingClientRect(), s = stage.getBoundingClientRect();
      return b.height > 0 && b.top >= s.top && b.bottom <= s.bottom + 1 && b.bottom <= innerHeight;
    }, sel);
    check(await seen('[data-af-studio="play"]'), where + ": Play the preview is in sight with nothing scrolled");
    check(await seen('[data-af-studio="full"]'), where + ": Full screen is in sight with nothing scrolled");
    // Making a video says so, with a time that moves, where it can be seen.
    const lineTop = () => page.evaluate(() => { const n = document.querySelector("[data-af-ws-stage] [data-af-timeline]"); return n ? Math.round(n.getBoundingClientRect().top) : null; });
    const before = await lineTop();
    await page.locator('[data-af-ws-acts] [data-af-studio="video"]').click();
    await page.waitForTimeout(2500);
    const during = await lineTop();
    check(before !== null && before === during, where + ": the timeline does not move when the line under Play fills (" + before + " then " + during + ")");
    const first = await page.evaluate(() => (document.querySelector('[data-af-ws-stage] [data-af-studio="said"]') || {}).textContent || "");
    const said = await seen('[data-af-studio="said"]');
    await page.waitForTimeout(1500);
    const later = await page.evaluate(() => (document.querySelector('[data-af-ws-stage] [data-af-studio="said"]') || {}).textContent || "");
    check(said && /Making the video|Getting the/.test(first), where + ": making a video says so, in sight (" + first + ")");
    check(first !== later, where + ": and what it says moves on (" + first + " then " + later + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("lumiverse downloads")) {
  console.log("Where Lumiverse offers downloads for extensions, a file goes through it, which the Lumiverse app takes; otherwise the browser download is used");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, () => { window.__hostFiles = true; });
    let pageDownloads = 0;
    page.on("download", () => pageDownloads++);
    await page.click('.af-tab[data-tab="director"]');
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector("[data-af-promptshare]").click());
    await page.waitForTimeout(1200);
    const got = await page.evaluate(() => ({ up: (window.__uploads || [])[0] || null, ready: (window.__fileReady || [])[0] || null, downloads: window.__downloads || [] }));
    const up = got.up || { meta: {}, bytes: [] };
    const text = new TextDecoder().decode(new Uint8Array(up.bytes));
    check(up.tus === "1.0.0" && up.meta.extension === "auto_foley" && up.meta.filename === "auto-foley-director.json" && up.meta.spindle_read_mode === "chunked", where + ": the file is uploaded to Lumiverse, named, for this extension (" + JSON.stringify(up.meta) + ")");
    check(up.length === up.bytes.length && JSON.parse(text || "{}").kind === "director", where + ": all of it arrives (" + up.bytes.length + " of " + up.length + " bytes)");
    check(!!got.ready && got.ready.uploadId === up.id && got.ready.name === "auto-foley-director.json", where + ": the backend is asked to make it ready (" + JSON.stringify(got.ready) + ")");
    check(got.downloads.length === 1 && got.downloads[0] === "file-1", where + ": Lumiverse's own download starts (" + got.downloads.join(",") + ")");
    check(pageDownloads === 0, where + ": the browser download is not used as well (" + pageDownloads + ")");
    // When Lumiverse cannot make it ready, the browser download is used, and
    // the Log says why.
    await page.evaluate(() => { window.__fileReadyFail = true; });
    const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
    await page.evaluate(() => document.querySelector("[data-af-promptshare]").click());
    const d = await dl;
    check(!!d && d.suggestedFilename() === "auto-foley-director.json", where + ": when that fails, the browser download is used (" + (d ? d.suggestedFilename() : "none") + ")");
    await page.click('.af-tab[data-tab="stage"]');
    await page.waitForTimeout(400);
    const said = await page.evaluate(() => Array.from(document.querySelectorAll(".af-log-line")).map((n) => n.textContent).join(" | "));
    check(/could not offer auto-foley-director\.json as a download: not enough disk space/.test(said), where + ": and the Log says why (" + said.slice(-200) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A video goes the same way.
  const size = SIZES[0];
  const { context, page, errors } = await open(THEMES[0], size, 1, () => { window.__hostFiles = true; });
  await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 150; });
  await pressMessage(page);
  await page.waitForTimeout(8000);
  await openWs(page);
  await page.waitForTimeout(1500);
  await page.locator('[data-af-ws-acts] [data-af-studio="video"]').click();
  await page.waitForFunction(() => (window.__downloads || []).length > 0, null, { timeout: 60000 }).catch(() => {});
  const vid = await page.evaluate(() => ({ ready: (window.__fileReady || [])[0] || null, downloads: window.__downloads || [], said: (document.querySelector('[data-af-ws-stage] [data-af-studio="said"]') || {}).textContent || "" }));
  check(!!vid.ready && /\.(mp4|webm)$/.test(vid.ready.name) && /^video\//.test(vid.ready.mime) && vid.downloads.length === 1, size.name + ": a finished video is handed to Lumiverse's own download (" + JSON.stringify(vid.ready) + ")");
  check(/The video is saved/.test(vid.said), size.name + ": and the Studio says it is saved (" + vid.said + ")");
  check(!errors.length, size.name + ": video: no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("picture in videos")) {
  console.log("Picture in videos, on a person: off, a video shows no picture for them");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator('.af-person[data-person="a"] .af-person-head').click();
    await page.waitForTimeout(600);
    const row = page.locator('.af-person[data-person="a"] [data-af-videopic]');
    check((await row.count()) === 1 && (await row.locator("input").isChecked()), where + ": the switch is there, on by default");
    check((await page.locator('.af-person[data-kind="narrator"] [data-af-videopic]').count()) === 0, where + ": the narrator has none, since narration has no picture");
    await row.locator("input").click();
    await page.waitForTimeout(500);
    check(await page.evaluate(() => window.__settings.cast.find((m) => m.id === "a").videoPic === false), where + ": turning it off is saved");
    const m = await page.evaluate(MEASURE, !!size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the row fits, with tap targets big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // In a video: everyone has a solid black picture. With the switch off for
  // all of them, none is drawn.
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  const run = async (shown) => {
    const o = await open(THEMES[0], size, 1, `(() => { const c = document.createElement("canvas"); c.width = 64; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#000000"; g.fillRect(0, 0, 64, 64); const pic = c.toDataURL("image/png"); window.__settings.cast = window.__settings.cast.map((m) => Object.assign({}, m, { picture: pic, videoPic: ${shown} })); Object.assign(window.__settings, { videoWords: "all", videoInk: "#ffffff", videoBacks: [{ id: "main", name: "Main", kind: "color", color: "#d06a1a", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }], videoBackPick: "main", videoEdges: 0, videoPicRing: false }); })()`);
    await o.page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 150; window.__synth = []; });
    await pressMessage(o.page);
    await o.page.waitForTimeout(8000);
    await openWs(o.page);
    await o.page.waitForTimeout(1500);
    const dark = await o.page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      let most = 0;
      for (let t = 2; t <= Number(r.max) - 3; t += 0.5) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let y = Math.floor(c.height * 0.25); y < c.height * 0.6; y += 2) for (let x = 0; x < c.width; x += 2) { const k = (y * c.width + x) * 4; if (d[k] + d[k + 1] + d[k + 2] < 60) n++; }
        most = Math.max(most, n);
      }
      return most;
    });
    const errs = o.errors.slice();
    await o.context.close();
    return { dark, errs };
  };
  const on = await run(true), off = await run(false);
  check(on.dark > 200, "with the switch on, the pictures are drawn (" + on.dark + " dark pixels)");
  check(off.dark < 20, "with it off, no picture is drawn for them (" + off.dark + " dark pixels)");
  check(!on.errs.length && !off.errs.length, "video: no page errors. " + on.errs.concat(off.errs).slice(0, 2).join(" | "));
}

if (section("too little voice")) {
  console.log("A line that comes back with far too little voice for its words is made again once");
  for (const size of SIZES) {
    const where = size.name;
    for (const [label, silent] of [["once", 1], ["twice", 2]]) {
      const { context, page, errors } = await open(THEMES[0], size);
      await page.evaluate((silent) => { window.__wav = [0.1, 3]; window.__clipMs = 150; window.__synth = []; window.__silentFirst = silent; window.__silentText = "She set the cup down"; window.__clips = {}; }, silent);
      await pressMessage(page);
      await page.waitForTimeout(5000);
      const got = await page.evaluate(() => ({ asks: (window.__synth || []).filter((b) => /She set the cup down/.test(b.text)).length, kept: Object.keys(window.__clips || {}).length }));
      await page.click('.af-tab[data-tab="stage"]').catch(() => {});
      await page.waitForTimeout(300);
      const said = await page.evaluate(() => Array.from(document.querySelectorAll(".af-log-line")).map((n) => n.textContent).join(" | "));
      if (silent === 1) {
        check(got.asks === 2, where + ": a silent line is asked for again, once (" + got.asks + " asks)");
        check(/0\.0 s of voice for the 12 words of line 1, so it is made again/.test(said), where + ": the Log says why (" + said.slice(0, 200) + ")");
      } else {
        check(got.asks === 2, where + ": a line silent twice is not asked for a third time (" + got.asks + " asks)");
        check(/too little voice for line 1 again, so it plays as it came/.test(said), where + ": the Log says it plays as it came (" + said.slice(0, 300) + ")");
      }
      check(!errors.length, where + ", " + label + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("picture motion")) {
  console.log("A crop box opens and closes over several frames, and a picture taken out fades; with Reduce motion both happen at once");
  for (const size of SIZES) {
    for (const z of size.touch ? [1] : [1, 1.25, 0.85]) {
      const where = size.name + (z !== 1 ? " at " + z : "");
      const { context, page, errors } = await open(THEMES[0], size, z, () => {
        window.__settings.cast = window.__settings.cast.map((m) => (m.id === "a" ? Object.assign({}, m, { picture: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFElEQVR4nGNoIBEwjGoY1TB8NQAAJYSAEGy7FvQAAAAASUVORK5CYII=" }) : m));
      });
      await page.evaluate(() => (window.__stripes = true));
      await toTab(page, "cast");
      await page.waitForTimeout(300);
      await page.locator('.af-person[data-person="a"] .af-person-head').click();
      await page.waitForTimeout(600);
      // Heights of the crop box frame by frame, from the press.
      const frames = (sel) => page.evaluate(async (sel) => {
        const out = [];
        for (let k = 0; k < 30; k++) {
          await new Promise((r) => requestAnimationFrame(r));
          const n = document.querySelector(sel);
          out.push(n && n.isConnected ? Math.round(n.getBoundingClientRect().height) : -1);
        }
        return out;
      }, sel);
      const crop = '.af-person[data-person="a"] [data-af-row="castPicture"] [data-af-crop]';
      await page.locator('.af-person[data-person="a"] [data-af-row="castPicture"] button', { hasText: "Choose a picture" }).first().click();
      const opening = await frames(crop);
      const top = Math.max(...opening);
      check(opening.some((h) => h > 0 && h < top - 4), where + ": the crop box opens over several frames (" + opening.slice(0, 12).join(",") + ")");
      await page.waitForTimeout(300);
      await page.locator(crop + " .af-btn", { hasText: "Cancel" }).click();
      const closing = await frames(crop);
      check(closing.some((h) => h > 0 && h < top - 4) && closing[closing.length - 1] === -1, where + ": Cancel closes it over several frames, then it is gone (" + closing.slice(0, 16).join(",") + ")");
      // Take it out: the picture fades out, and the letter fades in.
      await page.waitForTimeout(500);
      const fades = await page.evaluate(async () => {
        const face = document.querySelector('.af-person[data-person="a"] [data-af-row="castPicture"] .af-avatar');
        const take = Array.from(document.querySelectorAll('.af-person[data-person="a"] [data-af-row="castPicture"] .af-btn')).find((b) => /Take it out/.test(b.textContent));
        if (!face || !take || take.disabled) return null;
        take.click();
        const out = [];
        for (let k = 0; k < 30; k++) {
          await new Promise((r) => requestAnimationFrame(r));
          out.push(Math.round(parseFloat(getComputedStyle(face).opacity) * 100) / 100);
        }
        return { out, img: !!face.querySelector("img") };
      });
      check(!!fades && fades.out.some((o) => o > 0.05 && o < 0.95) && fades.out[fades.out.length - 1] === 1 && !fades.img, where + ": a picture taken out fades out, and the letter fades in (" + (fades ? fades.out.join(",") : "no picture") + ")");
      check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
  // With Reduce motion the crop box goes at once.
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__settings.reduceMotion = true; });
  await page.evaluate(() => (window.__stripes = true));
  await toTab(page, "cast");
  await page.waitForTimeout(300);
  await page.locator('.af-person[data-person="a"] .af-person-head').click();
  await page.waitForTimeout(600);
  await page.locator('.af-person[data-person="a"] [data-af-row="castPicture"] button', { hasText: "Choose a picture" }).first().click();
  await page.waitForTimeout(400);
  await page.locator('.af-person[data-person="a"] [data-af-crop] .af-btn', { hasText: "Cancel" }).click();
  const gone = await page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(r)); return !document.querySelector('.af-person[data-person="a"] [data-af-crop]'); });
  check(gone, "with Reduce motion, Cancel takes the crop box away at once");
  check(!errors.length, "reduce motion: no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("player at the press")) {
  console.log("A message's player opens at the press, while the script is written, and closes smoothly when its audio is cleared");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      const msg = document.querySelector('[data-message-id="m1"]');
      const p = msg.querySelector("p");
      const content = document.createElement("div");
      content.setAttribute("data-component", "MessageContent");
      p.replaceWith(content);
      content.appendChild(p);
      const mount = document.createElement("span");
      mount.setAttribute("data-spindle-mount", "message_body_after");
      mount.setAttribute("data-spindle-scope", "message:m1:minimal:body-after");
      mount.style.display = "contents";
      content.after(mount);
      window.__directHold = 3000;
      window.__directingAt = 50;
    });
    await page.waitForTimeout(400);
    const opening = await page.evaluate(async () => {
      document.querySelector('#mount [data-af-slot="message"]').click();
      const out = [];
      for (let k = 0; k < 30; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        const b = document.querySelector("[data-af-player]");
        out.push(b ? Math.round(b.getBoundingClientRect().height) : -1);
      }
      return out;
    });
    const top = Math.max(...opening);
    check(opening[0] >= 0, where + ": the player is there in the first frame after the press (" + opening.slice(0, 6).join(",") + ")");
    check(opening.some((h) => h > 0 && h < top - 4), where + ": and it opens over several frames (" + opening.slice(0, 20).join(",") + ")");
    await page.waitForTimeout(6000);
    await page.click('.af-tab[data-tab="settings"]');
    await page.waitForTimeout(500);
    await page.locator('[data-af-row="keepAudio"] .af-btn', { hasText: "Clear saved audio" }).click();
    const closing = await page.evaluate(async () => {
      const out = [];
      for (let k = 0; k < 40; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        const b = document.querySelector("[data-af-player]");
        out.push(b ? Math.round(b.getBoundingClientRect().height) : -1);
      }
      return out;
    });
    check(closing.some((h) => h > 0 && h < top - 4) && closing[closing.length - 1] === -1, where + ": when its audio is cleared, it closes over several frames, then it is gone (" + closing.slice(0, 22).join(",") + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("saved in the drawer")) {
  console.log("Saved audio is on the drawer's Studio tab too, so a saved script can be deleted without opening the Studio");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.UTC(2026, 10, 20, 15), lines: 3, first: "The quay was empty but for the ferry." }];
    });
    await page.click('.af-tab[data-tab="studio"]');
    await page.waitForTimeout(700);
    const row = page.locator('#drawer [data-af-saved-row]');
    check((await row.count()) === 1 && ((await row.textContent()) || "").includes("The quay was empty"), where + ": the saved script is listed on the drawer's Studio tab");
    const m = await page.evaluate(MEASURE, !!size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the list fits, with tap targets big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    await row.locator("[data-af-savedmore-btn]").click();
    await page.waitForTimeout(400);
    await row.locator(".af-btn", { hasText: /^Delete$/ }).click();
    await page.waitForTimeout(1200);
    const after = await page.evaluate(() => ({ dropped: (window.__dropped || []).map((d) => d.key), rows: document.querySelectorAll('#drawer [data-af-saved-row]').length }));
    check(after.dropped.indexOf("k1") >= 0 && after.rows === 0, where + ": Delete there deletes it (" + JSON.stringify(after) + ")");
    // While the Studio is open, it has the only list.
    await openWs(page);
    await page.waitForTimeout(600);
    check((await page.locator('#drawer [data-af-saved-row], #drawer [data-af-saved]').count()) === 0, where + ": with the Studio open, the drawer holds no second list");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("player on delete")) {
  console.log("Deleting a message's saved audio closes its player at once, while the backend deletes it");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      const msg = document.querySelector('[data-message-id="m1"]');
      const p = msg.querySelector("p");
      const content = document.createElement("div");
      content.setAttribute("data-component", "MessageContent");
      p.replaceWith(content);
      content.appendChild(p);
      const mount = document.createElement("span");
      mount.setAttribute("data-spindle-mount", "message_body_after");
      mount.setAttribute("data-spindle-scope", "message:m1:minimal:body-after");
      mount.style.display = "contents";
      content.after(mount);
      window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.UTC(2026, 10, 20, 15), lines: 3, first: "The quay was empty but for the ferry." }];
      window.__wav = [0.05, 0.4];
      window.__clipMs = 4000;
      window.__dropMs = 2000;
    });
    await pressMessage(page);
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => !!document.querySelector("[data-af-player][data-open]")), where + ": the message has its player while it plays");
    await page.click('.af-tab[data-tab="studio"]');
    await page.waitForTimeout(700);
    const row = page.locator('#drawer [data-af-saved-row]');
    await row.locator("[data-af-savedmore-btn]").click();
    await page.waitForTimeout(400);
    await row.locator(".af-btn", { hasText: /^Delete$/ }).click();
    const frames = await page.evaluate(async () => {
      const out = [];
      for (let k = 0; k < 40; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        const b = document.querySelector("[data-af-player]");
        out.push(b ? Math.round(b.getBoundingClientRect().height) : -1);
      }
      return out;
    });
    const top = Math.max(...frames.slice(0, 2));
    check(frames.some((h) => h >= 0 && h < top - 4) && frames[frames.length - 1] === -1, where + ": the player closes over several frames, before the backend has finished (" + frames.slice(0, 24).join(",") + ")");
    check(await page.evaluate(() => !(window.__Audio.all || []).some((a) => !a.paused)), where + ": the message stops, since its audio is going");
    await page.waitForTimeout(2500);
    check(await page.evaluate(() => (window.__dropped || []).some((d) => d.key === "k1") && !document.querySelector("[data-af-player]")), where + ": once deleted, it stays gone");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("rate limit")) {
  console.log("A rate limit is waited out, with every line waiting, and is never called being out of credits");
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
  });
  await page.evaluate(() => { window.__clipMs = 200; window.__synth = []; window.__synthAt = []; window.__quota429 = 2; });
  await toTab(page, "stage");
  await page.waitForTimeout(150);
  await pressMessage(page);
  await page.waitForTimeout(9000);
  const got = await page.evaluate(() => ({ limits: window.__limitAt || [], ok: window.__synthAt || [], played: window.__played || 0 }));
  const said = await page.evaluate(() => Array.from(document.querySelectorAll(".af-log-line")).map((n) => n.textContent).join(" | "));
  check(got.ok.length >= 3 && got.played >= 3, "after waiting, every line is spoken (" + got.ok.length + " spoken, " + got.played + " played)");
  check(/reached its limit on lines in a minute or a day/.test(said) && !/out of credits/.test(said), "the Log calls it a limit, not being out of credits (" + said.slice(0, 300) + ")");
  check(got.ok.length && got.limits.length && got.ok[0] - got.limits[0] >= 1400, "after the first limit answer, no line asks again until the named wait is over (" + (got.ok[0] - got.limits[0]) + " ms)");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();

  console.log("A limit per day is said at once, with the limit and when it resets, and is not waited out");
  const day = await open(THEMES[0], SIZES[1], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
  });
  await day.page.evaluate(() => { window.__clipMs = 200; window.__quotaDay = true; });
  await toTab(day.page, "stage");
  await day.page.waitForTimeout(150);
  await pressMessage(day.page);
  await day.page.waitForTimeout(4000);
  const daySaid = await day.page.evaluate(() => Array.from(document.querySelectorAll(".af-log-line")).map((n) => n.textContent).join(" | "));
  const asks = await day.page.evaluate(() => window.__dayAsks || 0);
  check(/limit of 100 lines a day/.test(daySaid) && /midnight Pacific/.test(daySaid), "the Log names the daily limit and when it resets (" + daySaid.slice(-300) + ")");
  check(!/Trying again/.test(daySaid) && !/out of credits/.test(daySaid), "a daily limit is not waited out, nor called being out of credits");
  check(asks <= 3, "each line asks once (" + asks + " asks)");
  check(!day.errors.length, "no page errors. " + day.errors.slice(0, 2).join(" | "));
  await day.context.close();

  console.log("A limit that is not named and outlasts the waits stops the other lines at once");
  const un = await open(THEMES[0], SIZES[1], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
    window.__settings.rateWaits = 2;
  });
  await un.page.evaluate(() => { window.__clipMs = 200; window.__quotaUnnamed = true; });
  await toTab(un.page, "stage");
  await un.page.waitForTimeout(150);
  await pressMessage(un.page);
  await un.page.waitForTimeout(6000);
  const unSaid = await un.page.evaluate(() => Array.from(document.querySelectorAll(".af-log-line")).map((n) => n.textContent).join(" | "));
  const unAsks = await un.page.evaluate(() => window.__unnamedAsks || 0);
  check(/in a minute or a day \(100\)/.test(unSaid) && /may be for the day/.test(unSaid) && !/out of credits/.test(unSaid), "the Log names the limit and says it may be for the day (" + unSaid.slice(-260) + ")");
  check(unAsks <= 7, "after the lines being made waited twice, the next line asks once (" + unAsks + " asks)");
  check(!un.errors.length, "no page errors. " + un.errors.slice(0, 2).join(" | "));
  await un.context.close();
  // An account with no money, in a limit's words, is said at once.
  const broke = await open(THEMES[0], SIZES[1], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Chatterbox here", provider: "openai_tts", model: "chatterbox-turbo", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
    window.__settings.rateWaits = 2;
  });
  await broke.page.evaluate(() => { window.__clipMs = 200; window.__noMoney = true; });
  await toTab(broke.page, "stage");
  await broke.page.waitForTimeout(150);
  await pressMessage(broke.page);
  await broke.page.waitForTimeout(2500);
  const brokeSaid = await broke.page.evaluate(() => Array.from(document.querySelectorAll(".af-log-line")).map((n) => n.textContent).join(" | "));
  const brokeAsks = await broke.page.evaluate(() => window.__moneyAsks || 0);
  check(/out of credits/.test(brokeSaid) && !/not about the money/.test(brokeSaid) && !/Trying again/.test(brokeSaid), "an account with no money is said as out of credits, with no wait (" + brokeSaid.slice(-260) + ")");
  check(brokeAsks <= 3, "each line asks once (" + brokeAsks + " asks)");
  check(!broke.errors.length, "no page errors. " + broke.errors.slice(0, 2).join(" | "));
  await broke.context.close();
}

if (section("still working")) {
  console.log("A slow Director is waited for while the backend says it is still working");
  for (const size of SIZES) {
    const where = size.name;
    // The backend holds the script for 2.5 seconds, and the panel gives up
    // after 0.8 seconds with no word from it.
    for (const [label, every] of [["still working", 300], ["silent", 0]]) {
      const { context, page, errors } = await open(THEMES[0], size, 1, () => {
        window.__directWait = 800;
      });
      await page.evaluate((every) => { window.__directHold = 2500; window.__workingEvery = every; window.__played = 0; }, every);
      await toTab(page, "stage");
      await page.waitForTimeout(150);
      // The line under Nothing playing shows in two lines at most, so what
      // it says has to fit in them, whole.
      const whole = () => page.evaluate(() => Array.from(document.querySelectorAll(".af-now-sub")).filter((n) => n.getClientRects().length).map((n) => ({ text: n.textContent, cut: n.scrollHeight > n.clientHeight + 1 })));
      const idle = await whole();
      check(idle.length > 0 && idle.every((x) => !x.cut), where + ", " + label + ": the line under Nothing playing is shown whole (" + JSON.stringify(idle) + ")");
      await pressMessage(page);
      await page.waitForTimeout(3600);
      const got = await page.evaluate(() => ({ played: window.__played || 0, said: (document.querySelector(".af") || {}).innerText || "" }));
      if (every) check(got.played > 0 && !/backend stopped/.test(got.said), where + ": a backend that says it is still working is waited for, and the message plays (" + got.played + " played)");
      else {
        check(got.played === 0 && /The backend stopped\. Reload the page\./.test(got.said), where + ": a backend that goes silent is given up on, with a plain reason");
        const said = await whole();
        check(said.every((x) => !x.cut), where + ": and the reason is shown whole (" + JSON.stringify(said) + ")");
      }
      check(!errors.length, where + ", " + label + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("page put away")) {
  console.log("A page put away while the Director writes asks again when it is shown, and the message plays");
  // The first answer is lost while the page is away, as on a phone that
  // drops its connection. The panel gives up after 0.8 seconds with no word.
  // In the second case the timer runs out before the page hears it is back.
  const hide = (page, state, tell) => page.evaluate(([state, tell]) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    if (tell) document.dispatchEvent(new Event("visibilitychange"));
  }, [state, tell]);
  for (const size of SIZES) {
    for (const [label, tellBack] of [["told it is back", true], ["timer runs out first", false]]) {
      const where = size.name + ", " + label;
      const { context, page, errors } = await open(THEMES[0], size, 1, () => {
        window.__directWait = 800;
      });
      await page.evaluate(() => { window.__directLost = 1; window.__directIds = []; window.__played = 0; });
      await toTab(page, "stage");
      await page.waitForTimeout(150);
      await pressMessage(page);
      await page.waitForTimeout(200);
      await hide(page, "hidden", true);
      await page.waitForTimeout(2000);
      const away = await page.evaluate(() => (document.querySelector(".af") || {}).innerText || "");
      check(!/backend stopped/.test(away), where + ": nothing is given up on while the page is away");
      await hide(page, "visible", tellBack);
      await page.waitForTimeout(2500);
      const got = await page.evaluate(() => ({ played: window.__played || 0, ids: window.__directIds || [], said: (document.querySelector(".af") || {}).innerText || "" }));
      check(got.ids.length === 2 && got.ids[0] === got.ids[1], where + ": the ask is sent once more, under the same id (" + JSON.stringify(got.ids) + ")");
      check(got.played > 0 && !/backend stopped/.test(got.said), where + ": the message plays, with no word that the backend stopped (" + got.played + " played)");
      check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("one count")) {
  console.log("While the Director writes, the status line shows one count of seconds, never two in turn");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    // The Director starts 1.2 seconds after the press, and the script comes
    // 5 seconds after it.
    await page.evaluate(() => { window.__directHold = 5000; window.__workingEvery = 400; window.__directingAt = 1200; });
    await toTab(page, "stage");
    await page.waitForTimeout(150);
    await pressMessage(page);
    const seen = await page.evaluate(async () => {
      const out = [];
      for (let k = 0; k < 40; k++) {
        await new Promise((r) => setTimeout(r, 100));
        const n = Array.from(document.querySelectorAll(".af-now-sub")).find((x) => x.getClientRects().length);
        out.push(n ? n.textContent : "");
      }
      return out;
    });
    const writing = seen.filter((t) => /Director is writing the script/.test(t));
    check(writing.length > 10, where + ": the line says the Director is writing (" + writing.length + " of " + seen.length + ")");
    check(writing.every((t) => /writing the script, \d+ s$/.test(t)), where + ": it shows one count, the same way each time (" + Array.from(new Set(writing)).join(" | ") + ")");
    const nums = writing.map((t) => Number((t.match(/(\d+) s$/) || [])[1]));
    check(nums.every((v, k) => k === 0 || v >= nums[k - 1]), where + ": the count never goes back (" + nums.join(",") + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("gemini style")) {
  console.log("Gemini gets the person's Gemini style and the line's own note together");
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
    window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }];
    window.__settings.ttsConnection = "t1";
    window.__settings.cast = window.__settings.cast.map((m) => (m.id === "a" ? Object.assign({}, m, { params: { style_base: "Warm and unhurried, with a light Southern accent." } }) : m));
    window.__script = JSON.parse(JSON.stringify(SCRIPT));
    window.__script.lines[1].style = "quiet and hurt";
  });
  await page.evaluate(() => { window.__clipMs = 200; window.__synth = []; });
  await toTab(page, "stage");
  await page.waitForTimeout(150);
  await pressMessage(page);
  await page.waitForTimeout(2500);
  const sent = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, style: (b.parameters || {}).speech_style })));
  const hers = sent.find((b) => /You are late/.test(b.text || ""));
  check(!!hers && hers.style === "Warm and unhurried, with a light Southern accent. This line: quiet and hurt", "her line is sent with her Gemini style first, then its own note (" + JSON.stringify(hers) + ")");
  const narr = sent.find((b) => /set the cup down/.test(b.text || ""));
  check(!!narr && narr.style === "", "the narrator, with neither, sends an empty style, so Lumiverse adds none of its own (" + JSON.stringify(narr) + ")");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
  // A style saved on the connection is not read on every line.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      window.__ttsList = [{ id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true, default_parameters: { speech_style: "slow and quiet", language_code: "de-DE" } }];
      window.__settings.ttsConnection = "t1";
      window.__script = JSON.parse(JSON.stringify(SCRIPT));
    });
    await page.evaluate(() => { window.__clipMs = 200; window.__synth = []; });
    await toTab(page, "stage");
    await page.waitForTimeout(150);
    await pressMessage(page);
    await page.waitForTimeout(2500);
    const sent = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, style: (b.parameters || {}).speech_style, lang: (b.parameters || {}).language_code })));
    const narr = sent.find((b) => /set the cup down/.test(b.text || ""));
    check(!!narr && narr.style === "" && narr.lang === "", "with a style and a language saved on the connection, a line with no note sends both empty, so neither is read on it (" + JSON.stringify(narr) + ")");
    check(!errors.length, "saved style: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("display name")) {
  console.log("A display name shows in the panel and the players, and the name stays for the Director");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      window.__settings.cast = window.__settings.cast.map((m) => (m.id === "a" ? Object.assign({}, m, { display: "The Harbormistress" }) : m.id === "n" ? Object.assign({}, m, { display: "Old Wren" }) : m));
      window.__settings.widgetOn = true;
    });
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll(".af-person-name b")).map((b) => b.textContent));
    check(heads.indexOf("The Harbormistress") >= 0 && heads.indexOf("Old Wren") >= 0, where + ": the cards show the display names (" + heads.join(", ") + ")");
    // A to Z goes by the name shown.
    await page.selectOption("[data-af-castsort] select", "az");
    await page.waitForTimeout(400);
    const az = await page.evaluate(() => Array.from(document.querySelectorAll(".af-person-name b")).map((b) => b.textContent));
    check(az.join("|") === ["Ferryman", "Old Wren", "The Harbormistress", "Wyn"].join("|"), where + ": A to Z sorts by the name shown (" + az.join(", ") + ")");
    // Typed on a card, it is saved, and the name is kept.
    await page.evaluate(() => document.querySelector('.af-person[data-person="b"] .af-person-head').click());
    await page.waitForTimeout(450);
    await page.fill('.af-person[data-person="b"] [data-af-display] input', "Captain Oarlock");
    await page.waitForTimeout(700);
    const savedB = await page.evaluate(() => window.__settings.cast.find((m) => m.id === "b"));
    check(savedB.display === "Captain Oarlock" && savedB.name === "Ferryman", where + ": a typed display name is saved, and the name is kept (" + JSON.stringify({ display: savedB.display, name: savedB.name }) + ")");
    const tall = await page.evaluate(() => document.querySelector('.af-person[data-person="b"] [data-af-display] input').getBoundingClientRect().height);
    if (size.touch) check(tall >= 32, where + ": the box is at least 32 pixels high (" + tall + ")");
    // While a line plays, the stage shows who says it by the name shown.
    await page.evaluate(() => { window.__clipMs = 1500; });
    await toTab(page, "stage");
    await page.waitForTimeout(200);
    await pressMessage(page);
    const seen = await page.evaluate(async () => {
      const out = new Set();
      for (let k = 0; k < 80; k++) {
        const w = document.querySelector('[data-af="who"]');
        if (w && w.textContent.trim()) out.add(w.textContent.trim());
        await new Promise((r) => setTimeout(r, 60));
      }
      return Array.from(out);
    });
    check(seen.some((t) => /Old Wren/.test(t)) && seen.some((t) => /The Harbormistress/.test(t)) && !seen.some((t) => /^.?Narrator$/.test(t)), where + ": the stage shows the display names while they speak (" + seen.join(" | ") + ")");
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), where + ": nothing runs off the side");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("select several")) {
  console.log("Several people can be picked, then put in a group or removed together");
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      window.__settings.groups = [{ id: "g1", name: "The harbor", open: true }];
    });
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    check(!(await page.$("[data-af-pickbar]")) && !(await page.$("[data-af-pick]")), where + ": no tick boxes or bar until Select is pressed");
    await page.click("[data-af-select]");
    // The bar fades in and slides, rather than appearing at once.
    const fading = await page.evaluate(async () => {
      const seen = [];
      for (let k = 0; k < 8; k++) {
        const b = document.querySelector("[data-af-pickbar]");
        if (b) seen.push(Number(getComputedStyle(b).opacity));
        await new Promise((r) => requestAnimationFrame(r));
      }
      return seen;
    });
    check(fading.length > 0 && fading.some((o) => o > 0 && o < 1), where + ": the bar fades in (" + fading.map((o) => o.toFixed(2)).join(",") + ")");
    await page.waitForTimeout(500);
    check((await page.evaluate(() => Number(getComputedStyle(document.querySelector("[data-af-pickbar]")).opacity))) === 1, where + ": and ends fully shown");
    const picks = await page.evaluate(() => Array.from(document.querySelectorAll("[data-af-pick]")).map((b) => b.getAttribute("data-af-pick")));
    check(picks.sort().join(",") === "a,b,c", where + ": every person but the narrator has a tick box (" + picks.join(",") + ")");
    const tick = await page.evaluate(() => { const b = document.querySelector("[data-af-pick]"); return { type: b.type, role: b.getAttribute("role"), w: b.getBoundingClientRect().width, look: getComputedStyle(b).appearance }; });
    check(tick.type === "checkbox" && tick.role === null && tick.w === 20 && tick.look === "none", where + ": it is a tick box drawn like Auto Retry's, not a switch (" + JSON.stringify(tick) + ")");
    const start = await page.evaluate(() => ({ said: document.querySelector("[data-af-pickcount]").textContent, off: document.querySelector("[data-af-pickremove]").disabled }));
    check(/Nobody is selected/.test(start.said) && start.off, where + ": with nobody picked it says so, and Remove cannot be pressed");
    // Two people go in the group.
    await page.click('[data-af-pick="b"]');
    await page.click('[data-af-pick="c"]');
    await page.waitForTimeout(150);
    check(/2 people are selected/.test(await page.evaluate(() => document.querySelector("[data-af-pickcount]").textContent)), where + ": it counts the people picked");
    await page.selectOption("[data-af-pickbar] select", "g1");
    await page.click("[data-af-pickmove]");
    await page.waitForTimeout(700);
    const grouped = await page.evaluate(() => window.__settings.cast.filter((m) => m.group === "g1").map((m) => m.id).sort().join(","));
    check(grouped === "b,c", where + ": Put them in it puts both in the group (" + grouped + ")");
    check(!(await page.$("[data-af-pickbar]")), where + ": and picking ends");
    // Everyone but the narrator is removed together, after one question.
    await page.click("[data-af-select]");
    await page.waitForTimeout(400);
    await page.click("[data-af-pickall]");
    await page.waitForTimeout(150);
    const look = await page.evaluate((touch) => {
      const small = [];
      for (const n of document.querySelectorAll("[data-af-pickbar] button, [data-af-pickbar] select")) {
        const h = n.getBoundingClientRect().height;
        if (touch && h < 32) small.push((n.textContent || n.tagName).trim().slice(0, 20) + ":" + h);
      }
      // A tick box answers a tap 6 pixels around it on a touch screen, as in
      // Auto Retry, so the place to tap is its size plus 12.
      for (const n of document.querySelectorAll("[data-af-pick]")) {
        const reach = n.getBoundingClientRect().height - 2 * (parseFloat(getComputedStyle(n, "::before").top) || 0);
        if (touch && reach < 32) small.push((n.getAttribute("aria-label") || "tick").slice(0, 20) + ":" + reach);
      }
      return { small, side: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }, size.touch);
    if (size.touch) check(!look.small.length, where + ": everything in the bar is at least 32 pixels high (" + look.small.join(", ") + ")");
    check(!look.side, where + ": nothing runs off the side");
    await page.evaluate(() => { window.__asked = 0; });
    await page.click("[data-af-pickremove]");
    await page.waitForTimeout(700);
    const left = await page.evaluate(() => ({ ids: window.__settings.cast.map((m) => m.id), asked: window.__asked }));
    check(left.asked === 1 && left.ids.join(",") === "n", where + ": Remove asks once, then removes all three and keeps the narrator (" + JSON.stringify(left) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("kind colors")) {
  console.log("Each kind of part can have a color of the reader's own");
  // The color drawn at a point inside an element, read from a screenshot.
  const drawnAt = async (page, sel, fx, fy) => {
    const buf = await page.locator(sel).first().screenshot();
    return page.evaluate(async ([b64, fx, fy]) => {
      const img = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      return Array.from(g.getImageData(Math.floor(img.width * fx), Math.floor(img.height * fy), 1, 1).data).slice(0, 3);
    }, [buf.toString("base64"), fx, fy]);
  };
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    // The NPC's ring, before: the built-in pink.
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    const ring = '.af-person[data-person="b"] .af-person-head .af-avatar';
    const pink = await drawnAt(page, ring, 0.04, 0.5);
    check(pink[0] > 200 && pink[1] < 160 && pink[2] > 140, where + ": an NPC's ring is pink at first (" + pink.join(",") + ")");
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    await page.evaluate(() => Array.from(document.querySelectorAll(".af-fold")).find((b) => /Colors for each kind of part/.test(b.textContent)).click());
    await page.waitForTimeout(400);
    const row = '[data-af-row="colorNpc"]';
    check((await page.locator(row).count()) === 1 && (await page.locator('[data-af-row="colorNarrator"], [data-af-row="colorCharacter"], [data-af-row="colorPersona"], [data-af-row="colorSound"], [data-af-row="colorTag"]').count()) === 5, where + ": the fold has a color for each of the six kinds of part");
    await page.locator(row + " [data-af-colorswatch]").scrollIntoViewIfNeeded();
    await page.click(row + " [data-af-colorswatch]");
    await page.waitForTimeout(400);
    await page.fill(row + " [data-af-colorcode]", "#22cc44");
    await page.locator(row + " [data-af-colorcode]").press("Enter");
    await page.locator(row + " [data-af-colorcode]").blur();
    await page.waitForTimeout(700);
    check(await page.evaluate(() => window.__settings.colorNpc === "#22cc44"), where + ": the NPC color is saved");
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    const green = await drawnAt(page, ring, 0.04, 0.5);
    check(green[1] > 150 && green[0] < 100 && green[2] < 120, where + ": the NPC's ring is drawn in the new color (" + green.join(",") + ")");
    // The built-in color comes back.
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    await page.evaluate(() => Array.from(document.querySelectorAll(".af-fold")).find((b) => /Colors for each kind of part/.test(b.textContent)).click());
    await page.waitForTimeout(400);
    const back = await page.evaluate(() => { const b = document.querySelector('[data-af-row="colorNpc"] [data-af-colorback]'); return b ? b.textContent.trim() : ""; });
    check(back === "Use the built-in color", where + ": its button says Use the built-in color (" + back + ")");
    await page.click(row + " [data-af-colorback]");
    await page.waitForTimeout(500);
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    const again = await drawnAt(page, ring, 0.04, 0.5);
    check(again[0] > 200 && again[2] > 140 && (await page.evaluate(() => window.__settings.colorNpc === "")), where + ": Use the built-in color puts pink back (" + again.join(",") + ")");
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), where + ": nothing runs off the side");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("reorder")) {
  console.log("People and groups can be picked up and moved");
  const order = (page, sel, attr) => page.evaluate(([sel, attr]) => Array.from(document.querySelectorAll(sel)).map((n) => n.getAttribute(attr)), [sel, attr]);
  // Drags a grip to a point with a mouse, or with a finger on a phone, in
  // small steps, and reports how far the row moved on screen halfway.
  const drag = async (page, context, touch, gripSel, toY) => {
    const g = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, gripSel);
    const rowTop = () => page.evaluate((sel) => document.querySelector(sel).closest(".af-person, .af-group").getBoundingClientRect().top, gripSel);
    const start = await rowTop();
    const steps = 12;
    let mid = null;
    if (touch) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: g.x, y: g.y }] });
      for (let k = 1; k <= steps; k++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: g.x, y: g.y + ((toY - g.y) * k) / steps }] });
        await page.waitForTimeout(16);
        if (k === steps / 2) mid = { moved: (await rowTop()) - start, pointer: ((toY - g.y) * k) / steps };
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await page.mouse.move(g.x, g.y);
      await page.mouse.down();
      for (let k = 1; k <= steps; k++) {
        await page.mouse.move(g.x, g.y + ((toY - g.y) * k) / steps);
        await page.waitForTimeout(16);
        if (k === steps / 2) mid = { moved: (await rowTop()) - start, pointer: ((toY - g.y) * k) / steps };
      }
      await page.mouse.up();
    }
    await page.waitForTimeout(700);
    return mid;
  };
  const runs = [[SIZES[0], 1], [SIZES[1], 1], [SIZES[1], 1.25], [SIZES[1], 0.85]];
  for (const [size, zoom] of runs) {
    const where = size.name + (zoom !== 1 ? ", zoom " + zoom : "");
    const { context, page, errors } = await open(THEMES[0], size, zoom, () => {
      window.__settings.groups = [{ id: "g1", name: "The harbor", open: true }, { id: "g2", name: "The mill", open: true }];
    });
    await toTab(page, "cast");
    await page.waitForTimeout(400);
    check(JSON.stringify(await order(page, ".af-page > .af-person, .af > * .af-person", "data-person")) !== "[]", where + ": the cast is shown");
    const before = await order(page, ".af-person", "data-person");
    check(JSON.stringify(before) === JSON.stringify(["n", "c", "a", "b"]), where + ": sorted by kind at first (" + before.join(",") + ")");
    const sortIs = () => page.evaluate(() => document.querySelector("[data-af-castsort] select").value);
    check((await sortIs()) === "kind", where + ": Sort the cast says By kind");
    const tall = await page.evaluate(() => Array.from(document.querySelectorAll(".af-grip")).every((g) => g.getBoundingClientRect().height >= 32));
    if (size.touch) check(tall, where + ": every grip is at least 32 pixels high");

    // The NPC, last, is dragged above the narrator, with both on screen.
    await page.evaluate(() => document.querySelector('.af-person[data-person="n"]').scrollIntoView({ block: "start" }));
    await page.waitForTimeout(100);
    const topY = await page.evaluate(() => document.querySelector('.af-person[data-person="n"]').getBoundingClientRect().top + 4);
    const mid = await drag(page, context, size.touch, '.af-person[data-person="b"] .af-grip', topY);
    check(!!mid && Math.abs(mid.moved - mid.pointer) <= 2, where + ": the row follows the pointer while it is held (" + JSON.stringify(mid) + ")");
    const after = await order(page, ".af-person", "data-person");
    check(JSON.stringify(after) === JSON.stringify(["b", "n", "c", "a"]), where + ": let go above the narrator, it is first (" + after.join(",") + ")");
    const saved = await page.evaluate(() => ({ ids: window.__settings.cast.map((m) => m.id), sort: window.__settings.castSort }));
    check(saved.ids[0] === "b" && saved.sort === "own", where + ": the new order is saved (" + JSON.stringify(saved) + ")");
    check((await sortIs()) === "own", where + ": Sort the cast now says My own order");
    const still = await page.evaluate(() => Array.from(document.querySelectorAll(".af-person, .af-group")).every((n) => !n.style.transform && !n.classList.contains("af-lifted")));
    check(still, where + ": no row is left lifted or moved");

    // The arrow keys move one place.
    await page.focus('.af-person[data-person="c"] .af-grip');
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(100);
    const keyed = await order(page, ".af-person", "data-person");
    check(JSON.stringify(keyed) === JSON.stringify(["b", "n", "a", "c"]), where + ": the down arrow moves a person one place (" + keyed.join(",") + ")");

    // Groups move the same way.
    await page.evaluate(() => document.querySelector('.af-group[data-group="g1"]').scrollIntoView({ block: "start" }));
    await page.waitForTimeout(100);
    const g1Top = await page.evaluate(() => document.querySelector('.af-group[data-group="g1"]').getBoundingClientRect().top + 4);
    await drag(page, context, size.touch, '.af-group[data-group="g2"] .af-grip', g1Top);
    const gOrder = await order(page, ".af-group", "data-group");
    check(JSON.stringify(gOrder) === JSON.stringify(["g2", "g1"]), where + ": a group dragged above another is first (" + gOrder.join(",") + ")");
    await page.waitForTimeout(700);
    check((await page.evaluate(() => window.__settings.groups.map((g) => g.id).join(","))) === "g2,g1", where + ": and the group order is saved");

    // Held near the edge of a drawer that scrolls, the drawer scrolls, and
    // stops at its end even though the lifted row makes it taller.
    if (!size.touch && zoom === 1) {
      await page.evaluate(() => {
        const d = document.querySelector("#drawer");
        d.style.height = "320px";
        d.style.overflowY = "auto";
        d.scrollTop = d.scrollHeight;
      });
      await page.waitForTimeout(100);
      const hold = async (toEdge) => {
        const g = await page.evaluate(() => { const d = document.querySelector("#drawer"); const grips = Array.from(document.querySelectorAll(".af-person .af-grip")); const r = grips[grips.length - 1].getBoundingClientRect(); const b = d.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: b.top, bottom: b.bottom, was: d.scrollTop, most: d.scrollHeight - d.clientHeight }; });
        await page.mouse.move(g.x, g.y);
        await page.mouse.down();
        await page.mouse.move(g.x, g.y + (toEdge === "down" ? 10 : -10));
        await page.mouse.move(g.x, toEdge === "down" ? g.bottom - 8 : g.top + 8);
        await page.waitForTimeout(500);
        const now = await page.evaluate(() => document.querySelector("#drawer").scrollTop);
        await page.mouse.up();
        await page.waitForTimeout(300);
        return { was: g.was, most: g.most, now };
      };
      const down = await hold("down");
      check(down.now <= down.most + 1, where + ": held at the bottom, the drawer does not scroll past its end (" + JSON.stringify(down) + ")");
      await page.evaluate(() => { const d = document.querySelector("#drawer"); d.scrollTop = d.scrollHeight; });
      await page.waitForTimeout(100);
      const up = await hold("up");
      check(up.now < up.was, where + ": held near the top, the drawer scrolls up (" + JSON.stringify(up) + ")");
      await page.evaluate(() => { const d = document.querySelector("#drawer"); d.style.height = ""; d.style.overflowY = ""; });
    }

    // Sort by kind puts it back.
    // The other ways to sort, then back to your own order and to by kind.
    const sortBy = async (how) => {
      await page.selectOption("[data-af-castsort] select", how);
      await page.waitForTimeout(500);
      return (await order(page, ".af-person", "data-person")).join(",");
    };
    const own = (await order(page, ".af-person", "data-person")).join(",");
    check((await sortBy("az")) === "b,n,c,a", where + ": A to Z");
    check((await sortBy("za")) === "a,c,n,b", where + ": Z to A");
    check((await sortBy("voice")) === "a,b,n,c", where + ": by voice type, female, male, then any");
    check((await page.evaluate(() => window.__settings.castSort)) === "voice", where + ": the way it is sorted is saved");
    check((await sortBy("own")) === own, where + ": My own order shows the order it was dragged into (" + own + ")");
    const back = (await sortBy("kind")).split(",");
    check(JSON.stringify(back) === JSON.stringify(["n", "c", "a", "b"]), where + ": By kind puts it back (" + back.join(",") + ")");
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), where + ": nothing runs off the side");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("chat words name")) {
  console.log("Only the message text is lit, not the name above it");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  // As Lumiverse lays a message out: the name, then the text in its own box.
  // The text starts with the same word as the name.
  await page.evaluate(() => {
    window.__wav = [0.05, 2.4];
    window.__clipMs = 2500;
    const msg = document.querySelector('[data-message-id="m1"]');
    const p = msg.querySelector("p");
    const head = document.createElement("div");
    head.className = "name";
    head.textContent = "She";
    const content = document.createElement("div");
    content.setAttribute("data-component", "MessageContent");
    p.replaceWith(content);
    content.appendChild(p);
    msg.insertBefore(head, content);
    p.textContent = 'She set the cup down on the long table by the window.';
  });
  await pressMessage(page);
  const where = await page.evaluate(async () => {
    const out = [];
    for (let k = 0; k < 120; k++) {
      const h = CSS.highlights.get("auto-foley-word");
      if (h) for (const r of h) out.push(r.startContainer.parentElement && r.startContainer.parentElement.closest('[data-component="MessageContent"]') ? "text" : "outside");
      await new Promise((r) => setTimeout(r, 20));
    }
    return out;
  });
  check(where.length > 0 && where.every((x) => x === "text"), "every lit word is in the message text (" + where.filter((x) => x === "outside").length + " outside of " + where.length + ")");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("chat words")) {
  console.log("The word being spoken is lit in the chat, without changing the message");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.evaluate(() => {
    window.__wav = [0.2, 2.2];
    window.__clipMs = 2400;
    document.querySelector('[data-message-id="m1"] p').innerHTML = 'She set the cup down on the long table by the window. <em>"You are late.</em> Again." "The tide does not wait for anyone, and neither does the boat that runs on it."';
  });
  const before = await page.evaluate(() => document.querySelector('[data-message-id="m1"]').innerHTML.replace(/<button[\s\S]*?<\/button>/g, ""));
  await pressMessage(page);
  const seen = await page.evaluate(async () => {
    const out = new Set();
    for (let k = 0; k < 200; k++) {
      const h = CSS.highlights.get("auto-foley-word");
      if (h) for (const r of h) out.add(r.toString());
      await new Promise((r) => setTimeout(r, 25));
    }
    return Array.from(out);
  });
  const after = await page.evaluate(() => document.querySelector('[data-message-id="m1"]').innerHTML.replace(/<button[\s\S]*?<\/button>/g, ""));
  check(seen.length >= 3 && seen.every((w) => /^[A-Za-z]+$/.test(w)) && seen.some((w) => /^(set|cup|table|window|late|Again)$/.test(w)), "words of the line playing are lit in the chat, one at a time (" + seen.slice(0, 8).join(" ") + ")");
  check(before === after, "the message itself is not changed");
  // Lumiverse can draw the message again while it is read, as it does just
  // after a reply finishes. The light finds the words in the new copy.
  await page.waitForTimeout(8000);
  await pressMessage(page);
  const redrawn = await page.evaluate(async () => {
    const p = document.querySelector('[data-message-id="m1"] p');
    const html = p.innerHTML;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // Played again from the start, and the copy swapped while a line is lit.
    for (let k = 0; k < 120; k++) {
      const h = CSS.highlights.get("auto-foley-word");
      if (h && h.size) break;
      await wait(25);
    }
    p.innerHTML = html;
    const lit = [];
    for (let k = 0; k < 12; k++) {
      await wait(40);
      const h = CSS.highlights.get("auto-foley-word");
      let on = false;
      // A word whose text was taken off the page shrinks to nothing, so a
      // lit word is one with its text still in it.
      if (h) for (const r of h) on = on || (!r.collapsed && r.startContainer.isConnected && r.toString().trim().length > 0);
      lit.push(on);
    }
    return lit;
  });
  check(redrawn.slice(4).some((x) => x), "after the message is drawn again, the words are lit in the new copy (" + redrawn.join(",") + ")");
  await toTab(page, "settings");
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-af-row="chatHighlight"] .af-box').click());
  await page.waitForTimeout(150);
  check(await page.evaluate(() => !CSS.highlights.get("auto-foley-word")), "turning Light up words in the chat off clears it");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("chat words jump")) {
  console.log("After Back, Next or a tap on a part, the lit words are in the line playing");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await toTab(page, "stage");
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__wav = [0.1, 2.3];
    window.__clipMs = 2400;
    const line = (i, kind, speaker, text) => ({ i, kind, speaker, text, plain: '', tags: [], inSounds: [], big: false, before: '', after: '', note: '' });
    // Each line starts with the same words, so a search that starts in the
    // wrong place finds them in another line.
    window.__script = { key: 'kj', messageId: 'm1', author: 'Ysolde Marrow-Kestrel of the Lower Quays', directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
      line(0, 'narration', 'Narrator', 'Rain hit the glass of the low window.'),
      line(1, 'speech', 'Ysolde Marrow-Kestrel of the Lower Quays', 'Rain hit the roof and ran down the gutter.'),
      line(2, 'speech', 'Ferryman', 'Rain hit the road as the cart rolled in.'),
    ] };
    document.querySelector('[data-message-id="m1"] p').innerHTML = '<span id="s0">Rain hit the glass of the low window.</span> "<span id="s1">Rain hit the roof and ran down the gutter.</span>" "<span id="s2">Rain hit the road as the cart rolled in.</span>"';
  });
  await pressMessage(page);
  const litIn = () => page.evaluate(async () => {
    const out = new Set();
    for (let k = 0; k < 24; k++) {
      const h = CSS.highlights.get("auto-foley-word");
      if (h) for (const r of h) { const sp = r.startContainer.parentElement && r.startContainer.parentElement.closest("span[id]"); out.add(sp ? sp.id : "none"); }
      await new Promise((r) => setTimeout(r, 25));
    }
    return Array.from(out);
  });
  const first = await litIn();
  await page.click('[data-af="parts"] [data-at="2"]');
  await page.waitForTimeout(150);
  const jumped = await litIn();
  await page.click('[data-af="back"]');
  await page.waitForTimeout(150);
  const back = await litIn();
  await page.click('[data-af="skip"]');
  await page.waitForTimeout(150);
  const next = await litIn();
  check(first.join() === "s0", "the first line lights its own words (" + first.join() + ")");
  check(jumped.join() === "s2", "a tap on the third part lights the third line (" + jumped.join() + ")");
  check(back.join() === "s1", "Back lights the second line (" + back.join() + ")");
  check(next.join() === "s2", "Next lights the third line again (" + next.join() + ")");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("big moments warning")) {
  console.log("The Big moments warning shows only when Big moments do nothing");
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await page.evaluate(() => {
    window.__teardown();
    document.getElementById("drawer").innerHTML = "";
    window.__ttsList = [{ id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", is_default: true, has_api_key: true }];
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
  });
  await page.waitForTimeout(300);
  const shown = async () => {
    await toTab(page, "stage");
    await page.waitForTimeout(200);
    await toTab(page, "director");
    await page.waitForTimeout(400);
    return (await page.locator(".af-warn", { hasText: "Big moments do nothing" }).count()) > 0;
  };
  check(await shown(), "on Fish Audio, with the audience not cheering on big moments, it says Big moments do nothing");
  // Turned off, the warning goes at once.
  await page.locator('[data-af-row="bigMoments"] .af-box').first().click();
  await page.waitForTimeout(300);
  check((await page.locator(".af-warn", { hasText: "Big moments do nothing" }).count()) === 0, "turning Big moments off takes the warning away at once");
  // With the audience cheering on big moments, they do something, so no warning.
  await page.evaluate(() => {
    window.__teardown();
    document.getElementById("drawer").innerHTML = "";
    window.__settings = Object.assign({}, window.__settings, { bigMoments: true, applauseOn: true, applauseWhen: "big" });
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
  });
  await page.waitForTimeout(300);
  check(!(await shown()), "with the audience cheering on big moments, there is no warning");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("fish drama")) {
  console.log("Drama 3 is asked for by the name Fish Audio knows, with the Fish Audio direction in the line");
  for (const [model, expect] of [["drama-3-preview", "drama-3"], ["s2.1-pro", ""]]) {
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.evaluate((model) => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__ttsList = [{ id: "t1", name: "Fish here", provider: "fish_audio", model, is_default: true, has_api_key: true }];
      window.__settings = Object.assign({}, window.__settings, { ttsConnection: "t1", cast: window.__settings.cast.map((m) => Object.assign({}, m, { params: { direction: "low and [tired]" } })) });
      window.__synth = [];
      window.__clipMs = 40;
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    }, model);
    await page.waitForTimeout(400);
    await pressMessage(page);
    await page.waitForFunction(() => (window.__synth || []).length > 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(600);
    const sent = await page.evaluate(() => window.__synth || []);
    const one = sent[0] || {};
    if (expect) {
      check(sent.length > 0 && sent.every((b) => b.model === "drama-3"), model + ": every line asks Fish Audio for drama-3 (" + sent.map((b) => b.model).join(", ") + ")");
      check(sent.length > 0 && sent.every((b) => /^\[low and tired\] /.test(b.text) && !(b.parameters || {}).voice_direction), model + ": the direction is at the start of each line, and not sent beside it (" + String(one.text).slice(0, 40) + ")");
    } else {
      check(sent.length > 0 && sent.every((b) => b.model !== "drama-3" && (b.parameters || {}).voice_direction === "low and [tired]" && !/^\[low and tired\]/.test(b.text)), model + ": other Fish models are sent as before, with the direction beside the line");
    }
    check(sent.length > 0 && sent.every((b) => (b.parameters || {}).latency === "normal" && b.outputFormat === "wav"), model + ": each line asks for latency normal, as WAV (" + JSON.stringify(one.parameters) + ")");
    check(!errors.length, model + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("routes")) {
  console.log("Fish Audio through OpenRouter gets its direction in the line, and a Chatterbox server is asked for WAV");
  const run = async (list, params) => {
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.evaluate(({ list, params }) => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__ttsList = list;
      window.__settings = Object.assign({}, window.__settings, { ttsConnection: "t1", cast: window.__settings.cast.map((m) => Object.assign({}, m, { params })) });
      window.__synth = [];
      window.__clipMs = 40;
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    }, { list, params });
    await page.waitForTimeout(400);
    await pressMessage(page);
    await page.waitForFunction(() => (window.__synth || []).length > 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(600);
    const sent = await page.evaluate(() => window.__synth || []);
    await context.close();
    return { sent, errors };
  };
  let r = await run([{ id: "t1", name: "Router", provider: "openrouter_tts", model: "fish-audio/s2.1-pro", voice: "abc123", is_default: true, has_api_key: true }], { direction: "low and [tired]" });
  check(r.sent.length > 0 && r.sent.every((b) => /^\[low and tired\] /.test(b.text) && !(b.parameters || {}).voice_direction), "OpenRouter Fish: the direction is at the start of each line (" + String((r.sent[0] || {}).text).slice(0, 40) + ")");
  check(!r.errors.length, "OpenRouter Fish: no page errors. " + r.errors.slice(0, 2).join(" | "));
  r = await run([{ id: "t1", name: "Router", provider: "openrouter_tts", model: "google/gemini-3.8-flash-tts", is_default: true, has_api_key: true }], { direction: "low and [tired]" });
  check(r.sent.length > 0 && r.sent.every((b) => !/^\[low and tired\]/.test(b.text)), "OpenRouter Gemini: a Fish direction is not added");
  r = await run([{ id: "t1", name: "Box at home", provider: "openai_tts", api_url: "http://192.0.2.10:8004/v1", model: "chatterbox", is_default: true, has_api_key: true }], {});
  check(r.sent.length > 0 && r.sent.every((b) => b.outputFormat === "wav"), "Chatterbox server: each line asks for WAV (" + (r.sent[0] || {}).outputFormat + ")");
  r = await run([{ id: "t1", name: "Box at home", provider: "openai_tts", api_url: "http://192.0.2.10:8004/v1", model: "chatterbox", is_default: true, has_api_key: true, default_parameters: { output_format: "opus" } }], {});
  check(r.sent.length > 0 && r.sent.every((b) => b.outputFormat === "wav"), "Chatterbox server: WAV is asked for over a format saved on the connection");
  r = await run([{ id: "t1", name: "Eleven", provider: "elevenlabs", model: "eleven_v3", voice: "v0", is_default: true, has_api_key: true, default_parameters: { style: 0.8, language_code: "fr" } }], {});
  check(r.sent.length > 0 && r.sent.every((b) => (b.parameters || {}).style === 0 && (b.parameters || {}).language_code === ""), "ElevenLabs: style 0 and an empty language are sent over the saved ones (" + JSON.stringify((r.sent[0] || {}).parameters) + ")");
  r = await run([{ id: "t1", name: "Sonic", provider: "cartesia", model: "sonic-3", voice: "c0", is_default: true, has_api_key: true, default_parameters: { emotion: "angry" } }], {});
  check(r.sent.length > 0 && r.sent.every((b) => (b.parameters || {}).emotion === ""), "Cartesia: a line with no emotion of its own clears the one saved on the connection (" + JSON.stringify((r.sent[0] || {}).parameters) + ")");
  check(r.sent.length > 0 && r.sent.every((b) => (b.parameters || {}).output_format === "wav"), "Cartesia: each line asks for WAV");
  check(!r.errors.length, "Cartesia: no page errors. " + r.errors.slice(0, 2).join(" | "));
  check(!r.errors.length, "Chatterbox: no page errors. " + r.errors.slice(0, 2).join(" | "));
}

if (section("long lines kept")) {
  console.log("A line too long for one message to the backend is kept in parts, each under Lumiverse's 4 MB");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.evaluate(() => {
    window.__bigClip = 5 * 1024 * 1024;
    window.__clipMs = 40;
    window.__sentSizes = [];
    const send = window.__ctx.sendToBackend;
    window.__ctx.sendToBackend = (m) => {
      window.__sentSizes.push(JSON.stringify(m).length);
      return send(m);
    };
  });
  await pressMessage(page);
  await page.waitForFunction(() => Object.keys(window.__clips || {}).length > 0, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  const got = await page.evaluate(() => {
    const c = Object.values(window.__clips || {});
    return { parts: window.__partMsgs || 0, biggest: Math.max(0, ...window.__sentSizes), kept: c.length, whole: c.every((x) => atob(x.base64).length === 5 * 1024 * 1024) };
  });
  check(got.parts >= 3, "each long line goes in parts (" + got.parts + " parts)");
  check(got.biggest < 4 * 1024 * 1024, "every message to the backend is under 4 MB (largest " + (got.biggest / 1048576).toFixed(2) + " MB)");
  check(got.kept > 0 && got.whole, "and each line is kept whole (" + got.kept + " kept)");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("proxy note")) {
  console.log("A connection through a proxy says so in the Settings tab, and a direct one does not");
  for (const size of SIZES) {
    for (const [label, url, want] of [["proxy", "https://relay.example.net/fish", true], ["direct", "https://api.fish.audio", false]]) {
      const { context, page, errors } = await open(THEMES[0], size, 1, `
        window.__ttsList = [{ id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", api_url: "${url}", is_default: true, has_api_key: true }];
        window.__settings.ttsConnection = "t1";
      `);
      await toTab(page, "settings");
      await page.waitForTimeout(500);
      const got = await page.evaluate(() => {
        const n = document.querySelector("[data-af-proxy]");
        const r = n && n.getBoundingClientRect();
        const box = document.querySelector(".af") && document.querySelector(".af").getBoundingClientRect();
        return { shown: !!n && !!n.offsetParent, text: n ? n.textContent : "", inside: !r || !box || r.right <= box.right + 1, sideways: document.documentElement.scrollWidth > innerWidth + 1 };
      });
      if (want) check(got.shown && /goes through relay\.example\.net, not straight to Fish Audio/.test(got.text), size.name + ", " + label + ": the note names the proxy (" + got.text + ")");
      else check(!got.shown, size.name + ", " + label + ": no note");
      check(got.inside && !got.sideways, size.name + ", " + label + ": nothing runs off the side");
      check(!errors.length, size.name + ", " + label + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("fish saved")) {
  console.log("What is saved on a Fish Audio connection does not sit on top of Auto Foley's own");
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await page.evaluate(() => {
    window.__teardown();
    document.getElementById("drawer").innerHTML = "";
    window.__ttsList = [{ id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", is_default: true, has_api_key: true, default_parameters: { latency: "low", format: "mp3", voice_direction: "cheerful" } }];
    window.__settings = Object.assign({}, window.__settings, { ttsConnection: "t1" });
    window.__synth = [];
    window.__clipMs = 40;
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
  });
  await page.waitForTimeout(400);
  await pressMessage(page);
  await page.waitForFunction(() => (window.__synth || []).length > 0, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(600);
  const sent = await page.evaluate(() => window.__synth || []);
  check(sent.length > 0 && sent.every((b) => (b.parameters || {}).latency === "normal" && b.outputFormat === "wav" && (b.parameters || {}).voice_direction === ""), "latency normal and WAV are sent over the saved ones, and the saved direction is cleared (" + JSON.stringify((sent[0] || {}).parameters) + ")");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("connection settings")) {
  console.log("Every voice setting is the person's own or the service's default, never the one saved on the connection");
  // Fish Audio: every setting Lumiverse would take from the connection.
  const fishSaved = { temperature: 0.3, top_p: 0.2, repetition_penalty: 1.6, volume: 4, normalize: false, quality_guard: true, condition_on_previous_chunks: false, chunk_length: 120, min_chunk_length: 10, max_new_tokens: 200, early_stop_threshold: 0.5, normalize_loudness: false, sample_rate: 24000, mp3_bitrate: "64", speed: 1.4, pronunciation_dictionary_id: "d1", pronunciation_dictionary_version: "v1" };
  const cases = [
    { name: "Fish Audio", conn: { provider: "fish_audio", model: "s2.1-pro", default_parameters: fishSaved }, own: { repetition: 1.4 }, want: (p) => p.repetition_penalty === 1.4 && Object.keys(fishSaved).filter((k) => k !== "repetition_penalty").every((k) => p[k] === "" || (k === "speed" && p[k] === 1)) },
    { name: "ElevenLabs", conn: { provider: "elevenlabs", model: "eleven_v3", default_parameters: { similarity_boost: 0.2, speed: 1.2, use_speaker_boost: false, style: 0.8, output_format: "mp3_22050_32" } }, own: {}, want: (p) => p.similarity_boost === 0.75 && p.speed === 1 && p.use_speaker_boost === true && p.style === 0 && p.output_format === "mp3_44100_128" },
    { name: "Cartesia", conn: { provider: "cartesia", model: "sonic-3.6", default_parameters: { volume: 1.8, language: "de", speed: 1.3 } }, own: { lang: "fr" }, want: (p) => p.volume === 1 && p.language === "fr" && p.speed === 1 },
  ];
  for (const c of cases) {
    // open() runs its setup with no argument, so this case goes in as text.
    const pre = "(" + ((c2) => {
      window.__ttsList = [Object.assign({ id: "t1", name: "Here", is_default: true, has_api_key: true }, c2.conn)];
      window.__settings.ttsConnection = "t1";
      window.__settings.cast = window.__settings.cast.map((m) => (m.id === "a" ? Object.assign({}, m, { params: c2.own }) : m));
    }).toString() + ")(" + JSON.stringify({ conn: c.conn, own: c.own }) + ")";
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, pre);
    await page.evaluate(() => { window.__clipMs = 200; window.__synth = []; });
    await toTab(page, "stage");
    await page.waitForTimeout(150);
    await pressMessage(page);
    await page.waitForTimeout(2500);
    const sent = await page.evaluate(() => (window.__synth || []).map((b) => ({ text: b.text, parameters: b.parameters || {} })));
    const hers = sent.find((b) => /You are late/.test(b.text || ""));
    check(!!hers && c.want(hers.parameters), c.name + ": nothing saved on the connection is used, and the person's own setting is sent (" + JSON.stringify(hers && hers.parameters) + ")");
    check(!errors.length, c.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // The rows, on a phone and on a laptop.
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      window.__ttsList = [{ id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", is_default: true, has_api_key: true }];
      window.__settings.ttsConnection = "t1";
    });
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator('.af-person[data-person="a"] .af-person-head').click();
    await page.waitForTimeout(600);
    await page.locator('.af-person[data-person="a"] [data-af-more] .af-fold').first().click();
    await page.waitForTimeout(500);
    const labels = await page.evaluate(() => Array.from(document.querySelectorAll('.af-person[data-person="a"] [data-af-more] .af-lab')).map((x) => x.textContent.trim()));
    const want = ["Repetition penalty", "Volume (dB)", "Read numbers as words", "Quality guard", "Keep the voice the same across parts", "Part length", "Shortest part", "Most audio per part (tokens)", "Early stop", "Dictionary ID", "Dictionary version"];
    check(want.every((x) => labels.some((l) => l.indexOf(x) === 0)), where + ": More settings has every Fish Audio setting (" + labels.join(", ") + ")");
    // A number is held to its range when the box is left.
    const box = page.locator('.af-person[data-person="a"] [data-af-more] .af-col', { hasText: "Part length" }).locator("input").first();
    await box.fill("999");
    await box.blur();
    await page.waitForTimeout(400);
    const held = await page.evaluate(() => (window.__settings.cast.find((m) => m.id === "a").params || {}).chunk);
    check(held === 300 && (await box.inputValue()) === "300", where + ": Part length is held to 300 (" + held + ")");
    const m = await page.evaluate(MEASURE, !!size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the rows fit, with tap targets big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("colors")) {
  console.log("Colors for the player and the lit word, picked in their own editor");
  // The color drawn at the middle of an element, read from a screenshot.
  // With most, the color drawn most often in it instead: the background of
  // a word, wherever its letters fall in another font.
  const drawn = async (page, sel, most = false) => {
    const buf = await page.locator(sel).first().screenshot();
    return page.evaluate(async ([b64, most]) => {
      const img = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      if (!most) return Array.from(g.getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data).slice(0, 3);
      const d = g.getImageData(0, 0, img.width, img.height).data;
      const seen = new Map();
      let top = "", topN = 0;
      for (let i = 0; i < d.length; i += 4) {
        const k = d[i] + "," + d[i + 1] + "," + d[i + 2];
        const n = (seen.get(k) || 0) + 1;
        seen.set(k, n);
        if (n > topN) { topN = n; top = k; }
      }
      return top.split(",").map(Number);
    }, [buf.toString("base64"), most]);
  };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const row = '[data-af-row="playerAccent"]';
    await page.locator(row + " [data-af-colorswatch]").scrollIntoViewIfNeeded();
    await page.click(row + " [data-af-colorswatch]");
    await page.waitForTimeout(400);
    await page.fill(row + " [data-af-colorcode]", "#ff0040");
    await page.locator(row + " [data-af-colorcode]").press("Enter");
    await page.locator(row + " [data-af-colorcode]").blur();
    await page.waitForTimeout(700);
    const accent = await page.evaluate(() => document.documentElement.style.getPropertyValue("--af-mp-accent"));
    check(accent === "#ff0040", where + ": a typed code is put on the page for the player (" + accent + ")");
    check(await page.evaluate(() => window.__settings.playerAccent === "#ff0040"), where + ": it is saved with the settings");
    const bar = await drawn(page, ".af-mpsample .af-mp-bar i");
    check(bar[0] > 200 && bar[1] < 60 && bar[2] < 110, where + ": the sample player draws its line in that color (" + bar.join(",") + ")");
    // A slider changes the code shown.
    const before = await page.inputValue(row + " [data-af-colorcode]");
    await page.locator(row + ' [data-af-colorpart="h"]').fill("200");
    await page.waitForTimeout(300);
    const after = await page.inputValue(row + " [data-af-colorcode]");
    check(before !== after && /^#[0-9a-f]{6}$/.test(after), where + ": the hue slider changes the color (" + before + " to " + after + ")");
    await page.click(row + " [data-af-colorback]");
    await page.waitForTimeout(400);
    check(await page.evaluate(() => !document.documentElement.style.getPropertyValue("--af-mp-accent") && window.__settings.playerAccent === ""), where + ": Use the theme's color clears it");
    // The lit word.
    const wrow = '[data-af-row="wordColor"]';
    await page.locator(wrow + " [data-af-colorswatch]").scrollIntoViewIfNeeded();
    await page.click(wrow + " [data-af-colorswatch]");
    await page.waitForTimeout(400);
    await page.fill(wrow + " [data-af-colorcode]", "#00ff88");
    await page.locator(wrow + " [data-af-colorcode]").blur();
    await page.waitForTimeout(500);
    const word = await page.evaluate(() => document.documentElement.style.getPropertyValue("--af-word"));
    check(word === "rgba(0,255,136,0.2)", where + ": the lit word takes the color at 20 per cent (" + word + ")");
    const lit = await drawn(page, ".af-wordsample", true);
    check(lit[1] > lit[0] + 20 && lit[1] > lit[2], where + ": the sample word is drawn green (" + lit.join(",") + ")");
    const m = await page.evaluate(MEASURE, !!size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the color rows fit, with tap targets big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    await page.evaluate(() => window.__teardown());
    check(await page.evaluate(() => !document.documentElement.style.getPropertyValue("--af-word")), where + ": teardown takes the colors off the page");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("sampler range")) {
  console.log("A sampler box keeps its number in range, as in Auto Refine");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "director");
    await page.waitForTimeout(300);
    await page.locator(".af-fold", { hasText: "Samplers" }).first().click();
    await page.waitForTimeout(400);
    const box = page.locator('[data-af-sampler="top_p"]');
    await box.scrollIntoViewIfNeeded();
    check((await box.getAttribute("placeholder")) === "Leave to the connection", where + ": an empty box says Leave to the connection");
    await box.fill("5");
    await box.blur();
    await page.waitForTimeout(500);
    const held = await page.evaluate(() => ({ box: document.querySelector('[data-af-sampler="top_p"]').value, saved: (window.__settings.samplers || {}).top_p }));
    check(held.box === "1" && held.saved === 1, where + ": a number above the range is held to the top of it (" + JSON.stringify(held) + ")");
    await box.fill("");
    await box.blur();
    await page.waitForTimeout(500);
    const gone = await page.evaluate(() => !("top_p" in (window.__settings.samplers || {})));
    check(gone, where + ": an emptied box hands it back to the connection");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("size box")) {
  console.log("The floating button's size is a number box held to 28 to 96, as in Auto Retry and Auto Refine");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(500);
    const box = page.locator('[data-af-row="widgetSize"] input');
    await box.scrollIntoViewIfNeeded();
    check((await box.getAttribute("type")) === "number" && (await box.getAttribute("min")) === "28" && (await box.getAttribute("max")) === "96", where + ": it is a number box from 28 to 96");
    await box.fill("200");
    await box.blur();
    await page.waitForTimeout(400);
    const big = await page.evaluate(() => ({ box: document.querySelector('[data-af-row="widgetSize"] input').value, saved: window.__settings.widgetSize, w: parseFloat(window.__widget.style.width) }));
    check(big.box === "96" && big.saved === 96 && big.w === 96, where + ": a number above the range is held to 96, and the button takes it (" + JSON.stringify(big) + ")");
    if (size.touch) check((await box.boundingBox()).height >= 32, where + ": the box is at least 32 pixels tall");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("more settings")) {
  console.log("Each person gets a voice name or ID box and the settings their engine takes");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const got = await page.evaluate(async () => {
      const p = document.querySelector(".af-person");
      const idBox = p.querySelector("[data-af-voiceid] input");
      idBox.value = "my-cloned-voice-77";
      idBox.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 900));
      const cast = window.__settings.cast[0];
      const picked = cast.voices && Object.values(cast.voices).some((v) => v.voice === "my-cloned-voice-77");
      // A name that is in the list, typed in another case, picks that voice.
      const box2 = document.querySelector(".af-person [data-af-voiceid] input");
      box2.value = "grit";
      box2.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 900));
      const named = Object.values(window.__settings.cast[0].voices || {}).some((v) => v.voice === "v2" && v.voiceName === "Grit");
      const fold = document.querySelector(".af-person [data-af-more]");
      const head = fold && fold.querySelector(".af-fold");
      if (head) head.click();
      await new Promise((r) => setTimeout(r, 400));
      const labels = fold ? Array.from(fold.querySelectorAll(".af-lab")).map((x) => x.textContent.trim()) : [];
      const vw = document.documentElement.clientWidth;
      const wide = Array.from(document.querySelectorAll(".af-person *")).filter((e) => e.getBoundingClientRect().right > vw + 0.5).length;
      return { picked, named, engine: fold && fold.getAttribute("data-af-more"), labels, wide };
    });
    check(got.picked, where + ": a typed voice ID is saved as the person's voice");
    check(got.named, where + ": a typed voice name that is in the list picks that voice");
    check(got.engine === "eleven_v3" && got.labels.indexOf("Language") >= 0 && ["Speaker boost", "Style", "Speed", "Similarity"].every((x) => got.labels.indexOf(x) < 0) && got.labels.indexOf("Fish Audio direction") < 0 && got.labels.indexOf("Exaggeration") < 0, where + ": an ElevenLabs voice shows only ElevenLabs settings (" + got.labels.join(", ") + ")");
    check(got.wide === 0, where + ": nothing runs off the side (" + got.wide + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("switch rows")) {
  console.log("Rows under a switch open in place, over several frames");
  const { context, page } = await open(THEMES[0], SIZES[1]);
  await toTab(page, "settings");
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    window.__row = document.querySelector('[data-af-row="autoplay"]');
    // In sight, since a row with none of it in sight opens at once.
    window.__row.scrollIntoView({ block: "start" });
    window.__row.querySelector(".af-box").click();
  });
  const mid = await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const sub = window.__row.querySelector(".af-sub");
    return { same: window.__row.isConnected, h: sub.getBoundingClientRect().height, hidden: sub.hidden };
  });
  await page.waitForTimeout(500);
  const end = await page.evaluate(() => window.__row.querySelector(".af-sub").getBoundingClientRect().height);
  check(mid.same, "the tab is not drawn again when Autoplay changes");
  check(!mid.hidden && mid.h > 0 && mid.h < end, "Wait before autoplay opens over several frames (" + mid.h.toFixed(1) + " of " + end.toFixed(1) + " px)");
  await context.close();
}

if (section("new person")) {
  console.log("A person added with Add someone shows each change in their header as it is made");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Add someone" }).click();
    await page.waitForTimeout(500);
    const card = page.locator('.af-person[data-open="true"]').last();
    const kind = card.locator("select").filter({ has: page.locator('option[value="persona"]') }).first();
    await kind.selectOption("character");
    await page.waitForTimeout(200);
    const got = await card.evaluate((c) => ({ badge: c.querySelector(".af-person-head .af-badge").textContent, kind: c.getAttribute("data-kind") }));
    check(got.badge === "Character" && got.kind === "character", size.name + ": changing Who they are changes the label in their header at once (" + got.badge + ")");
    const name = card.locator('input[type="text"]').first();
    await name.fill("Wrenna Quill");
    await page.waitForTimeout(200);
    check(((await card.locator(".af-person-name b").textContent()) || "") === "Wrenna Quill", size.name + ": typing a name changes the header as it is typed");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("group move")) {
  console.log("A new person put in a folded group stays open and in sight, and moves with a fade");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__settings = Object.assign({}, window.__settings, { groups: [{ id: "g1", name: "Lighthouse crew", open: false }] });
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(300);
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Add someone" }).click();
    await page.waitForTimeout(500);
    const card = page.locator('.af-person[data-open="true"]').last();
    const id = await card.getAttribute("data-person");
    const pick = card.locator("select").filter({ has: page.locator('option[value="g1"]') }).first();
    // Read the card's look every frame while it moves.
    await page.evaluate((id) => {
      window.__fade = [];
      const t0 = performance.now();
      const look = () => {
        const c = document.querySelector('.af-person[data-person="' + id + '"]');
        window.__fade.push(c ? Number(getComputedStyle(c).opacity) : -1);
        if (performance.now() - t0 < 700) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, id);
    await pick.selectOption("g1");
    await page.waitForTimeout(800);
    const got = await page.evaluate((id) => {
      const c = document.querySelector('.af-person[data-person="' + id + '"]');
      const sec = c && c.closest(".af-group");
      const r = c ? c.getBoundingClientRect() : null;
      const hidden = !c || !!c.closest("[hidden]");
      return { inGroup: !!sec && sec.getAttribute("data-group") === "g1", groupOpen: sec && sec.getAttribute("data-open"), open: c && c.getAttribute("data-open"), hidden, seen: !!r && r.height > 0, saved: window.__settings.groups[0].open, fade: window.__fade };
    }, id);
    const mids = got.fade.filter((o) => o > 0.05 && o < 0.95).length;
    check(got.inGroup && got.groupOpen === "true" && got.saved === true, size.name + ": the group they go into opens");
    check(got.open === "true" && !got.hidden && got.seen, size.name + ": their card stays open and in sight");
    check(mids >= 3, size.name + ": the card fades out and in over several frames (" + mids + " frames between)");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("speech detection")) {
  console.log("Reading messages has Asterisked text, Quoted text and Undecorated text, with Lumiverse's choices");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(400);
    const rows = await page.evaluate(() => {
      const out = {};
      for (const name of ["Asterisked text", "Text in parentheses", "Text in backticks", "Out-of-character notes", "Quoted text", "Undecorated text", "How speech is marked"]) {
        const lab = Array.from(document.querySelectorAll(".af-page label, .af-page .af-label")).find((l) => l.textContent.trim().startsWith(name));
        const row = lab && lab.closest(".af-col, .af-field-row, .af-row, div");
        const sel = row && (row.querySelector("select") || (lab.htmlFor && document.getElementById(lab.htmlFor)));
        out[name] = sel ? Array.from(sel.options).map((o) => o.textContent) : null;
      }
      return out;
    });
    check(JSON.stringify(rows["Asterisked text"]) === JSON.stringify(["Skip", "Read as narration", "Read as thoughts (character voice)"]), size.name + ": Asterisked text has Skip, narration and thoughts (" + JSON.stringify(rows["Asterisked text"]) + ")");
    check(JSON.stringify(rows["Text in parentheses"]) === JSON.stringify(["Skip", "Read as narration", "Read as thoughts (character voice)"]), size.name + ": Text in parentheses has Skip, narration and thoughts");
    check(JSON.stringify(rows["Quoted text"]) === JSON.stringify(["Read as speech", "Read as narration", "Skip"]), size.name + ": Quoted text has speech, narration and Skip");
    check(JSON.stringify(rows["Text in backticks"]) === JSON.stringify(["Skip", "Read as narration", "Read as speech (character voice)"]), size.name + ": Text in backticks has Skip, narration and speech (" + JSON.stringify(rows["Text in backticks"]) + ")");
    check(JSON.stringify(rows["Out-of-character notes"]) === JSON.stringify(["Read as narration", "Read in the voice it names", "Skip"]), size.name + ": Out-of-character notes has narration first, then the voice it names and Skip (" + JSON.stringify(rows["Out-of-character notes"]) + ")");
    const emo = page.locator('[data-af-row="emojisOn"]');
    check((await emo.count()) === 1 && (await page.evaluate(() => !window.__settings.emojisOn)), size.name + ": Send emojis to the voice is there, and off");
    await emo.locator(".af-box").first().click();
    await page.waitForTimeout(300);
    check(await page.evaluate(() => window.__settings.emojisOn === true), size.name + ": switching it on is saved");
    check(JSON.stringify(rows["Undecorated text"]) === JSON.stringify(["Read as narration", "Read as speech", "Skip"]), size.name + ": Undecorated text has narration, speech and Skip");
    check(!!rows["How speech is marked"] && rows["How speech is marked"].length === 2, size.name + ": How speech is marked keeps only which quote marks count");
    const sel = page.locator("select").filter({ has: page.locator('option[value="thought"]') }).first();
    await sel.selectOption("thought");
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__settings.asterisks)) === "thought", size.name + ": picking thoughts is saved");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Settings tab fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("scene music")) {
  console.log("Scene music plays the Director's mood under the voices, dips while someone speaks, changes with the mood, and fades out at the end");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__settings = Object.assign({}, window.__settings, { musicOn: true, musicVolume: 0.35, musicDip: true, pauseKeyOn: true, pauseKey: "Alt+P" });
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const base = { key: "km", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "The lamps went out along the quay.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", mood: "tense" },
        { i: 1, kind: "speech", speaker: "Ferryman", text: "Stay low and keep quiet.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 2, kind: "narration", speaker: "Narrator", text: "Nobody came back for the boat.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", mood: "sad" },
      ] };
      window.__script = base;
      window.__clipMs = 1400;
      window.__wav = [0.2, 0.3];
      window.__musicAsked = [];
    });
    await pressMessage(page);
    await page.waitForFunction(() => (window.__musicAsked || []).indexOf("tense") >= 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(900);
    const music = () => page.evaluate(() => window.__Audio.all.filter((a) => a.dataset && a.dataset.kind === "music").map((a) => ({ src: a.src, loop: a.loop, vol: Math.round(a.volume * 100) / 100, paused: a.paused })));
    const m1 = await music();
    check(m1.length === 1 && /tense/.test(m1[0].src) && m1[0].loop === true, size.name + ": the tense track loops under the first line (" + JSON.stringify(m1) + ")");
    // The narrator is a voice too, so the music sits at 45% of the Music
    // volume under it.
    check(m1.length === 1 && m1[0].vol > 0.12 && m1[0].vol < 0.2, size.name + ": it fades up, lowered under the voice reading (" + (m1[0] && m1[0].vol) + ")");
    await page.waitForFunction(() => { const a = window.__Audio.all.filter((x) => x.dataset && x.dataset.kind === "voice" && !x.paused); return a.length && a[a.length - 1] && document.body; }, null, { timeout: 5000 }).catch(() => {});
    // Paused, the music pauses with the performance, and goes on with it.
    await page.keyboard.press("Alt+P");
    await page.waitForTimeout(200);
    const paused = await music();
    check(paused.length >= 1 && paused.every((x) => x.paused), size.name + ": paused, the music pauses too (" + JSON.stringify(paused) + ")");
    await page.keyboard.press("Alt+P");
    await page.waitForFunction(() => (window.__musicAsked || []).indexOf("sad") >= 0, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1300);
    const m3 = await music();
    const sad = m3.find((x) => /sad/.test(x.src));
    const tense = m3.find((x) => /tense/.test(x.src));
    check(!!sad && sad.vol > 0.1 && (!tense || tense.vol < 0.05 || tense.paused), size.name + ": where the mood turns, the music fades to the sad track (" + JSON.stringify(m3) + ")");
    await page.waitForTimeout(2500);
    const m4 = await music();
    check(m4.length > 0 && m4.every((x) => x.vol === 0 || x.paused), size.name + ": when the message ends, the music fades out (" + JSON.stringify(m4) + ")");
    // The Studio keeps the music under the performance, and Music off
    // leaves it out.
    await page.evaluate(async () => {
      const b = window.__makeWav(0, 4, 4000);
      window.__musicB64 = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.readAsDataURL(b); });
    });
    const fsm = await import("node:fs");
    const energy = (path) => {
      const b = fsm.readFileSync(path);
      const ch = b.readUInt16LE(22), bits = b.readUInt16LE(34), n = b.readUInt32LE(40) / (ch * (bits / 8));
      // The test voices start with a stretch of silence. Music fills it.
      let silent = 0;
      for (let i = 0; i < n; i++) {
        const o = 44 + i * ch * (bits / 8);
        let v = bits === 24 ? b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) : b.readInt16LE(o);
        if (bits === 24 && v & 0x800000) v -= 0x1000000;
        if (Math.abs(v) < 64) silent++;
      }
      return { n, silent: Math.round((silent / Math.max(1, n)) * 100) / 100 };
    };
    const takeAudio = async () => {
      const dl = page.waitForEvent("download", { timeout: 30000 }).catch(() => null);
      await page.click('[data-af-studio="dlall"]');
      const d = await dl;
      return d ? energy(await d.path()) : null;
    };
    await openWs(page);
    await page.waitForTimeout(1500);
    const withMusic = await takeAudio();
    await wsSec(page, "Sound effects and music");
    await page.locator('[data-af-row="studioMusic"] .af-box').first().click();
    await page.waitForTimeout(1500);
    const without = await takeAudio();
    check(!!withMusic && !!without && withMusic.n === without.n && without.silent > 0.2 && withMusic.silent < without.silent / 2, size.name + ": the downloaded audio has the music in it, and Music off leaves it out (" + JSON.stringify([withMusic, without]) + ")");
    await page.locator('[data-af-row="studioMusic"] .af-box').first().click();
    await page.waitForTimeout(300);
    // The Mixer has a Music strip while Scene music is on, and the Log names
    // each track.
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => /Music for Tense: A tense track\./.test((document.querySelector(".af-log") || {}).textContent || "")), size.name + ": the Log names the track");
    check((await page.locator(".af-strip", { hasText: "Music" }).count()) === 1, size.name + ": the Mixer has a Music strip");
    // Each library sound can be marked as music for a mood.
    await toTab(page, "sounds");
    await page.waitForTimeout(400);
    const pick = page.locator("[data-af-soundmood] select").first();
    await pick.selectOption("calm");
    await page.waitForTimeout(300);
    const ed = await page.evaluate(() => (window.__soundEdits || []).slice(-1)[0] || null);
    check(!!ed && ed.mood === "calm", size.name + ": Music for marks a sound as a calm track (" + JSON.stringify(ed) + ")");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Sounds tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("music changes")) {
  console.log("Shortest time between music changes holds a mood, says so in the Log, and its box is held to its range");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__settings = Object.assign({}, window.__settings, { musicOn: true, musicVolume: 0.35, musicGap: 30 });
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      window.__script = { key: "kg", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "The bell rang twice over the yard.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", mood: "tense" },
        { i: 1, kind: "narration", speaker: "Narrator", text: "Then the gate swung open and the cart rolled in.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", mood: "happy" },
      ] };
      window.__clipMs = 300;
      window.__musicAsked = [];
    });
    await page.waitForTimeout(300);
    await pressMessage(page);
    await page.waitForFunction(() => (window.__musicAsked || []).length > 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const asked = await page.evaluate(() => window.__musicAsked.slice());
    check(asked.length === 1 && asked[0] === "tense", size.name + ": the mood that turns within 30 seconds does not change the music (" + JSON.stringify(asked) + ")");
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    const said = await page.evaluate(() => (document.querySelector(".af-log") || {}).textContent || "");
    check(/The mood turned to Happy, but the music stays on Tense for \d+ more seconds, under Shortest time between music changes\./.test(said), size.name + ": the Log says why the music stayed");
    // The box sits under Scene music, and is held to 0 to 600 when it is left.
    await toTab(page, "sounds");
    await page.waitForTimeout(400);
    const box = page.locator(".af-col", { hasText: "Shortest time between music changes" }).locator("input[type=number]");
    check((await box.count()) === 1, size.name + ": the box is on the Sounds tab while Scene music is on");
    await box.fill("900");
    await box.blur();
    await page.waitForTimeout(500);
    const held = { box: await box.inputValue(), saved: await page.evaluate(() => window.__settings.musicGap) };
    check(held.box === "600" && held.saved === 600, size.name + ": 900 is held to 600 when the box is left (" + JSON.stringify(held) + ")");
    const h = await box.evaluate((b) => b.getBoundingClientRect().height);
    check(!size.touch || h >= 32, size.name + ": the box is big enough to tap (" + h + ")");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Sounds tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("own faces")) {
  console.log("Your own faces: a box under Send emojis to the voice, saved, never focused on a phone; the chat lights the face while the voice says its words");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const box = page.locator("[data-af-ownfaces] textarea");
    check((await box.count()) === 1, size.name + ": Your own faces is on the Settings tab");
    const order = await page.evaluate(() => {
      const emo = document.querySelector('[data-af-row="emojisOn"]');
      const faces = document.querySelector("[data-af-ownfaces]");
      const say = document.querySelector("[data-af-sayas]");
      return !!(emo && faces && say && emo.nextElementSibling === faces && faces.nextElementSibling === say);
    });
    check(order, size.name + ": it sits straight under Send emojis to the voice, above Pronunciations");
    // Nothing focuses it: not drawing the tab, and not switching emojis on.
    const focused = () => page.evaluate(() => !!(document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-af-ownfaces]")));
    const atDraw = await focused();
    await page.locator('[data-af-row="emojisOn"] .af-box').first().click();
    await page.waitForTimeout(300);
    check(!atDraw && !(await focused()), size.name + ": the box is not focused by the panel");
    await box.fill("\\o/ = hooray\nuwu");
    await box.evaluate((t) => t.blur());
    await page.waitForTimeout(700);
    check((await page.evaluate(() => window.__settings.ownFaces)) === "\\o/ = hooray\nuwu", size.name + ": the list is saved");
    const h = await box.evaluate((t) => t.getBoundingClientRect().height);
    check(!size.touch || h >= 32, size.name + ": the box is big enough to tap (" + h + ")");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Settings tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), size.name + ": nothing runs off the side");
    // A line with a face read as words: the voice is sent the words, and the
    // chat lights the face as the chat shows it.
    await page.evaluate(() => {
      window.__wav = [0.1, 2.3];
      window.__clipMs = 2400;
      document.querySelector('[data-message-id="m1"] p').textContent = "Brin passed the test \\o/ and ran home.";
      window.__script = { key: "kof", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "Brin passed the test HOORAY and ran home.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", faces: [{ face: "\\o/", at: 4, n: 1 }] },
      ] };
      window.__synth = [];
    });
    await toTab(page, "stage");
    await pressMessage(page);
    const seen = await page.evaluate(async () => {
      const out = new Set();
      for (let k = 0; k < 140; k++) {
        const h = CSS.highlights.get("auto-foley-word");
        if (h) for (const r of h) out.add(r.toString());
        await new Promise((r) => setTimeout(r, 25));
      }
      return Array.from(out);
    });
    const sent = await page.evaluate(() => (window.__synth || []).map((b) => b.text));
    check(sent.some((t) => t === "Brin passed the test HOORAY and ran home."), size.name + ": the voice is sent the words (" + sent.join(" | ") + ")");
    check(seen.includes("\\o/") && !seen.some((w) => /hooray/i.test(w)) && seen.includes("ran"), size.name + ": the chat lights the face, and the words after it in their place (" + seen.join(" ") + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("pronunciations")) {
  console.log("Pronunciations change only what the voice is sent: the list for everyone, then a person's own, with tags left alone");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const all = page.locator("[data-af-sayas] textarea");
    check((await all.count()) === 1, size.name + ": Pronunciations is under Reading messages");
    await all.fill("Ysmere = Iz-meer\nQorvath = Kor-vath");
    await all.evaluate((t) => t.blur());
    await page.waitForTimeout(700);
    check((await page.evaluate(() => window.__settings.sayAs)) === "Ysmere = Iz-meer\nQorvath = Kor-vath", size.name + ": the list for everyone is saved");
    const ms1 = await page.evaluate(MEASURE, size.touch);
    check(!ms1.overflow.length && !ms1.small.length, size.name + ": the Settings tab fits. " + ms1.overflow.concat(ms1.small).slice(0, 2).join("; "));
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head").first().click();
    await page.waitForTimeout(600);
    const mine = page.locator(".af-person [data-af-saythem] textarea").first();
    check((await mine.count()) === 1, size.name + ": a card has Pronunciations for them");
    await mine.fill("tide = tyde\nYsmere = Izzy");
    await mine.evaluate((t) => t.blur());
    await page.waitForTimeout(900);
    check((await page.evaluate(() => window.__settings.cast[0].sayAs)) === "tide = tyde\nYsmere = Izzy", size.name + ": the narrator's own list is saved");
    const ms2 = await page.evaluate(MEASURE, size.touch);
    check(!ms2.overflow.length && !ms2.small.length, size.name + ": the Cast tab fits. " + ms2.overflow.concat(ms2.small).slice(0, 2).join("; "));
    await page.evaluate(() => {
      window.__script = { key: "kp", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "Ysmere watched the tide come in.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 1, kind: "speech", speaker: "Ferryman", text: "[sighs] YSMERE, the tide waits for no one. Not even Qorvath.", plain: "", tags: ["sighs"], inSounds: [], big: false, before: "", after: "", note: "" },
      ] };
      window.__synth = [];
    });
    await toTab(page, "stage");
    await pressMessage(page);
    await page.waitForFunction(() => (window.__synth || []).length >= 2, null, { timeout: 8000 }).catch(() => {});
    const sent = await page.evaluate(() => (window.__synth || []).map((b) => b.text));
    check(sent.some((t) => t === "Izzy watched the tyde come in."), size.name + ": the narrator's line uses their own list first (" + sent.join(" | ") + ")");
    check(sent.some((t) => /^\[sighs\] Iz-meer, the tide waits for no one\. Not even Kor-vath\.$/.test(t)), size.name + ": another line uses the list for everyone, with the tag left alone (" + sent.join(" | ") + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("mood voices")) {
  console.log("A person can have a voice for each mood, used for a line in that mood, with their usual voice for the rest");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "cast");
    await page.waitForTimeout(300);
    await page.locator(".af-person-head", { hasText: "Ysolde" }).first().click();
    await page.waitForTimeout(600);
    const fold = page.locator(".af-person [data-af-moodvoices] .af-fold").first();
    check((await fold.count()) === 1, size.name + ": a character's card has Voices for moods");
    await fold.click();
    await page.waitForTimeout(500);
    const moodRow = (id) => page.locator('.af-person [data-af-moodvoice="' + id + '"]').first();
    const heads = await page.locator(".af-person [data-af-moodvoice] > .af-fold").allTextContents();
    check(heads.length >= 8 && heads.every((h) => /: Their usual voice$/.test(h.trim())), size.name + ": each mood is one line with the voice it uses (" + heads.slice(0, 2).join(" | ") + ")");
    // One mood picked from the list.
    await moodRow("angry").locator("> .af-fold").click();
    await page.waitForTimeout(400);
    const angry = moodRow("angry").locator("select").first();
    const opts = await angry.locator("option").allTextContents();
    check(opts[0] === "Their usual voice" && opts.some((o) => /^Grit/.test(o)), size.name + ": each mood offers the connection's voices (" + opts.join(" | ") + ")");
    await angry.selectOption("v2");
    await page.waitForTimeout(300);
    check(/^Anger: Grit$/.test(((await moodRow("angry").locator("> .af-fold span:last-child").textContent()) || "").trim()), size.name + ": the line for the mood shows the voice picked");
    // Two moods, each with a custom voice typed in.
    for (const [id, typed] of [["scared", "ember-clone-1"], ["sad", "frost-clone-2"]]) {
      await moodRow(id).locator("> .af-fold").click();
      await page.waitForTimeout(400);
      const box = moodRow(id).locator("[data-af-moodvoiceid] input").first();
      await box.fill(typed);
      await box.evaluate((i) => i.blur());
      await page.waitForTimeout(300);
    }
    // A typed name that is in the list picks that voice.
    await moodRow("playful").locator("> .af-fold").click();
    await page.waitForTimeout(400);
    const funBox = moodRow("playful").locator("[data-af-moodvoiceid] input").first();
    await funBox.fill("lark");
    await funBox.evaluate((i) => i.blur());
    await page.waitForTimeout(700);
    const saved = await page.evaluate(() => (window.__settings.cast.find((c) => c.id === "a") || {}).moodVoices || {});
    const one = Object.values(saved)[0] || {};
    check(one.angry && one.angry.voice === "v2" && one.angry.voiceName === "Grit", size.name + ": a voice picked from the list is saved for that connection (" + JSON.stringify(saved) + ")");
    check(one.scared && one.scared.voice === "ember-clone-1" && one.sad && one.sad.voice === "frost-clone-2", size.name + ": two typed custom voices are saved, one for each mood");
    check(one.playful && one.playful.voice === "v3" && one.playful.voiceName === "Lark", size.name + ": a typed name in the list picks that voice");
    check(/^Fear: ember-clone-1$/.test(((await moodRow("scared").locator("> .af-fold span:last-child").textContent()) || "").trim()), size.name + ": the line for the mood shows the typed voice");
    check((await page.evaluate(() => document.activeElement && document.activeElement.tagName)) !== "INPUT", size.name + ": no box is left focused by the code");
    await page.locator('.af-person[data-kind="narrator"] .af-person-head').first().click();
    await page.waitForTimeout(600);
    const narr = await page.evaluate(() => ({ open: !!document.querySelector('.af-person[data-kind="narrator"] [data-af-saythem]'), folds: document.querySelectorAll('.af-person[data-kind="narrator"] [data-af-moodvoices]').length }));
    check(narr.open && narr.folds === 0, size.name + ": the narrator has no Voices for moods (" + JSON.stringify(narr) + ")");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Cast tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    await page.evaluate(() => {
      window.__script = { key: "kmv", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "The lamps went out one by one.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", mood: "scary" },
        { i: 1, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", text: "[angrily] Who left the gate open?", plain: "", tags: ["angrily"], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 2, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", text: "Keep close to the wall.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 3, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", text: "[laughs] It is only the wind.", plain: "", tags: ["laughs"], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 4, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", text: "[sadly] I wanted one quiet night.", plain: "", tags: ["sadly"], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 5, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", text: "[cheerfully] Tea, then?", plain: "", tags: ["cheerfully"], inSounds: [], big: false, before: "", after: "", note: "" },
      ] };
      window.__synth = [];
    });
    await toTab(page, "stage");
    await pressMessage(page);
    await page.waitForFunction(() => (window.__synth || []).length >= 6, null, { timeout: 10000 }).catch(() => {});
    const by = await page.evaluate(() => Object.fromEntries((window.__synth || []).map((b) => [b.text.replace(/\[[^\]]*\]\s*/g, ""), b.voice || ""])));
    check(by["Who left the gate open?"] === "v2", size.name + ": an angry line uses the Angry voice (" + JSON.stringify(by) + ")");
    check(by["Keep close to the wall."] === "ember-clone-1", size.name + ": a line with no mood of its own uses the scene's mood, Scared, and its typed voice");
    check(by["I wanted one quiet night."] === "frost-clone-2", size.name + ": a sad line uses the other typed voice");
    check(by["It is only the wind."] === "v3", size.name + ": an amused line uses the voice its typed name picked");
    check(by["Tea, then?"] === "v1", size.name + ": a line in a mood with no voice uses their usual voice");
    check(["v2", "v3", "ember-clone-1"].indexOf(by["The lamps went out one by one."]) < 0, size.name + ": narration keeps the narrator's voice");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("voice examples fit")) {
  console.log("The examples in Gemini style and Fish Audio direction show in full in their boxes");
  for (const size of SIZES) {
    for (const c of [
      { name: "Gemini", conn: { id: "t1", name: "Gemini here", provider: "google_tts", model: "gemini-3.8-flash-tts", is_default: true, has_api_key: true }, label: "Gemini style" },
      { name: "Fish Audio", conn: { id: "t1", name: "Fish here", provider: "fish_audio", model: "s2.1-pro", is_default: true, has_api_key: true }, label: "Fish Audio direction" },
    ]) {
      const { context, page, errors } = await open(THEMES[0], size, 1, "window.__ttsList = [" + JSON.stringify(c.conn) + "]; window.__settings.ttsConnection = 't1';");
      await toTab(page, "cast");
      await page.waitForTimeout(300);
      await page.locator('.af-person[data-person="a"] .af-person-head').click();
      await page.waitForTimeout(600);
      await page.locator('.af-person[data-person="a"] [data-af-more] .af-fold').first().click();
      await page.waitForTimeout(500);
      const box = page.locator('.af-person[data-person="a"] [data-af-more] .af-col', { hasText: c.label }).locator("input").first();
      const fit = await box.evaluate((i) => {
        const ph = i.placeholder;
        i.value = ph;
        const r = { ph, over: i.scrollWidth - i.clientWidth };
        i.value = "";
        return r;
      });
      check(fit.ph.length > 0 && fit.over <= 0, size.name + ", " + c.name + ": the example shows in full (" + fit.ph + ", " + fit.over + " pixels over)");
      check(!errors.length, size.name + ", " + c.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("follow word")) {
  console.log("Follow the spoken word scrolls the chat to the lit word, stops when the reader scrolls by hand, and starts again with the next message");
  // The chat in a box of its own that scrolls, with the message far below.
  const chatBox = () => `(() => {
    window.__settings.followWord = true;
    window.__wav = [0.2, 2.2];
    window.__clipMs = 2400;
    const msg = document.querySelector('[data-message-id="m1"]');
    msg.querySelector('p').innerHTML = 'She set the cup down on the long table by the window. <em>"You are late.</em> Again." "The tide does not wait for anyone, and neither does the boat that runs on it."';
    const box = document.createElement('div');
    box.id = 'chatbox';
    box.style.cssText = 'height:240px;overflow-y:auto';
    const top = document.createElement('div');
    top.style.height = '1400px';
    const bottom = document.createElement('div');
    bottom.style.height = '1400px';
    msg.replaceWith(box);
    box.appendChild(top);
    box.appendChild(msg);
    box.appendChild(bottom);
  })()`;
  const press = (page) => page.evaluate(() => document.querySelector('#mount [data-af-slot="message"]').click());
  const litInView = (page) =>
    page.evaluate(() => {
      const h = CSS.highlights.get("auto-foley-word");
      const box = document.getElementById("chatbox").getBoundingClientRect();
      let r = null;
      if (h) for (const x of h) r = x.getBoundingClientRect();
      return { lit: !!r, inView: !!r && r.top >= box.top && r.bottom <= box.bottom, top: document.getElementById("chatbox").scrollTop };
    });
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, chatBox());
    await page.evaluate(() => (document.getElementById("chatbox").scrollTop = 0));
    await press(page);
    await page.waitForFunction(() => { const h = CSS.highlights.get("auto-foley-word"); return h && h.size > 0; }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(900);
    const a = await litInView(page);
    check(a.lit && a.inView && a.top > 900, size.name + ": the chat scrolls so the lit word is in view (" + JSON.stringify(a) + ")");
    // A scroll by hand stops it for the rest of the message.
    await page.evaluate(() => {
      const box = document.getElementById("chatbox");
      box.dispatchEvent(new WheelEvent("wheel", { deltaY: -400, bubbles: true }));
      box.scrollTop = 0;
    });
    await page.waitForTimeout(1500);
    const b = await page.evaluate(() => document.getElementById("chatbox").scrollTop);
    check(b === 0, size.name + ": after a scroll by hand, the chat stays where the reader put it (" + b + ")");
    // The next message is followed again.
    await page.waitForTimeout(12000);
    await page.evaluate(() => (document.getElementById("chatbox").scrollTop = 0));
    await press(page);
    await page.waitForFunction(() => { const h = CSS.highlights.get("auto-foley-word"); return h && h.size > 0; }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(900);
    const c = await litInView(page);
    check(c.lit && c.inView, size.name + ": the next message is followed again (" + JSON.stringify(c) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // Off, the chat is left where it is.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, chatBox() + "; window.__settings.followWord = false;");
    await page.evaluate(() => (document.getElementById("chatbox").scrollTop = 0));
    await press(page);
    await page.waitForTimeout(2500);
    check((await page.evaluate(() => document.getElementById("chatbox").scrollTop)) === 0, "off, the chat does not scroll");
    check(!errors.length, "off: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // The switch sits under Light up words in the chat.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const under = await page.evaluate(() => {
      const row = document.querySelector('[data-af-row="followWord"]');
      return !!row && !!row.closest('[data-af-row="chatHighlight"]');
    });
    check(under, size.name + ": Follow the spoken word is under Light up words in the chat");
    await page.evaluate(() => document.querySelector('[data-af-row="followWord"] .af-box').click());
    await page.waitForTimeout(300);
    check((await page.evaluate(() => window.__settings.followWord)) === true, size.name + ": turning it on is saved");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Settings tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("background sound")) {
  console.log("Background sound loops a recording for the place of the scene under the voices, apart from the music, and fades it out at the end");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__settings = Object.assign({}, window.__settings, { ambienceOn: true, ambienceVolume: 0.3, ambienceDip: true });
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      window.__script = { key: "kab", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "Rain rattled the tin roof of the shed.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "tin roof shed in the rain" },
        { i: 1, kind: "speech", speaker: "Ferryman", text: "We wait here until it stops.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 2, kind: "narration", speaker: "Narrator", text: "By noon they stood at the edge of the forest.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "quiet forest" },
      ] };
      window.__clipMs = 1400;
      window.__wav = [0.2, 0.3];
      window.__ambAsked = [];
    });
    await page.waitForTimeout(300);
    await pressMessage(page);
    await page.waitForFunction(() => (window.__ambAsked || []).length > 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const amb = () => page.evaluate(() => window.__Audio.all.filter((a) => a.dataset && a.dataset.kind === "ambience").map((a) => ({ src: a.src, loop: a.loop, vol: Math.round(a.volume * 100) / 100, paused: a.paused })));
    const a1 = await amb();
    check(a1.length === 1 && /amb-tin-roof-shed/.test(a1[0].src) && a1[0].loop === true, size.name + ": the loop for the place plays (" + JSON.stringify(a1) + ")");
    // The narrator is a voice, so it sits at 45% of the Background volume
    // while it fades up over about two seconds.
    check(a1.length === 1 && a1[0].vol > 0 && a1[0].vol <= 0.14, size.name + ": it fades up, lowered under the voice (" + (a1[0] && a1[0].vol) + ")");
    await page.waitForFunction(() => (window.__ambAsked || []).indexOf("quiet forest") >= 0, null, { timeout: 8000 }).catch(() => {});
    const asked = await page.evaluate(() => window.__ambAsked.slice());
    check(asked.length === 2 && asked[0] === "tin roof shed in the rain", size.name + ": the same place is asked for once, and a new place again (" + JSON.stringify(asked) + ")");
    await page.waitForTimeout(4500);
    const a2 = await amb();
    check(a2.length > 0 && a2.every((x) => x.vol === 0 || x.paused), size.name + ": when the message ends, it fades out (" + JSON.stringify(a2) + ")");
    check(!(await page.evaluate(() => window.__Audio.all.some((a) => a.dataset && a.dataset.kind === "music"))), size.name + ": no music plays with Scene music off");
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    const said = await page.evaluate(() => (document.querySelector(".af-log") || {}).textContent || "");
    check(said.includes('Background sound for "tin roof shed in the rain": Rain on a tin roof, by drizzle on Freesound. Found on Freesound, searched for'), size.name + ": the Log says what loop was picked and why");
    check(said.includes('No background sound in your library fits "quiet forest".'), size.name + ": the Log says when none is found");
    check((await page.locator(".af-strip", { hasText: "Background" }).count()) === 1, size.name + ": the Mixer has a Background strip");
    // Its rows sit under its switch on the Sounds tab.
    await toTab(page, "sounds");
    await page.waitForTimeout(400);
    const rows = await page.evaluate(() => {
      const row = document.querySelector('[data-af-row="ambienceOn"]');
      return { has: !!row, dip: !!(row && row.querySelector('[data-af-row="ambienceDip"]')), from: !!(row && Array.from(row.querySelectorAll(".af-lab")).some((l) => l.textContent === "Where background sound comes from")) };
    });
    check(rows.has && rows.dip && rows.from, size.name + ": its settings sit under its switch (" + JSON.stringify(rows) + ")");
    const libOpts = await page.evaluate(() => [...(document.querySelector("[data-af-soundmood] select") || { options: [] }).options].map((o) => o.textContent));
    check(libOpts.includes("Not music, a background sound"), size.name + ": a sound in the library can be marked as a background sound (" + libOpts.slice(0, 3).join(", ") + ")");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Sounds tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("several background sounds")) {
  console.log("Several background sounds play at once, each at its own level, and a sound the next scene keeps carries on");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      window.__settings = Object.assign({}, window.__settings, { ambienceOn: true, ambienceVolume: 0.5, ambienceDip: false });
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      window.__script = { key: "kab2", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "The laundromat hummed past midnight.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "laundromat at night",
          background: [{ sound: "dryers tumbling", level: "loud" }, { sound: "a radio between stations", level: "medium" }, { sound: "rain on the glass", level: "faint" }] },
        { i: 1, kind: "speech", speaker: "Ferryman", text: "Your shirts are done.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 2, kind: "narration", speaker: "Narrator", text: "Outside, the street was empty.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "empty street",
          background: [{ sound: "rain on the glass", level: "loud" }] },
      ] };
      window.__clipMs = 1400;
      window.__wav = [0.2, 0.3];
      window.__ambAsked = [];
    });
    await page.waitForTimeout(300);
    await pressMessage(page);
    await page.waitForFunction(() => (window.__ambAsked || []).length >= 3, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(2600);
    // The stand-in player stops after a clip's length even when it loops,
    // so a loop counts as playing once it was started.
    const amb = () => page.evaluate(() => window.__Audio.all.filter((a) => a.dataset && a.dataset.kind === "ambience").map((a) => ({ src: a.src.replace(/^.*amb-/, ""), vol: Math.round(a.volume * 100) / 100, started: !!a.t0, loop: a.loop })));
    const a1 = await amb();
    const vol = (name) => (a1.find((x) => x.src.indexOf(name) === 0) || { vol: -1 }).vol;
    check(a1.length === 3 && a1.every((x) => x.started && x.loop), size.name + ": three loops play at once (" + JSON.stringify(a1) + ")");
    // 0.5 for loud, 0.3 for medium and 0.15 for faint, with Background at 50%.
    check(vol("dryers") === 0.5 && vol("a-radio") === 0.3 && vol("rain") === 0.15, size.name + ": each at its own level (" + JSON.stringify(a1) + ")");
    await page.waitForFunction(() => (window.__ambAsked || []).length >= 3 && window.__Audio.all.some((a) => a.dataset && a.dataset.kind === "ambience" && /amb-rain/.test(a.src) && a.volume >= 0.49), null, { timeout: 12000 }).catch(() => {});
    const asked = await page.evaluate(() => window.__ambAsked.slice());
    const a2 = await amb();
    check(asked.filter((x) => x === "rain on the glass").length === 1, size.name + ": a sound the next scene keeps is not fetched again (" + JSON.stringify(asked) + ")");
    check(a2.filter((x) => /^rain/.test(x.src)).length === 1 && (a2.find((x) => /^rain/.test(x.src)) || {}).vol >= 0.49, size.name + ": it carries on, at the new scene's level (" + JSON.stringify(a2) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("where the prompt and notes go")) {
  console.log("The Director tab picks where the prompt and each note go, and the engine note's place shows only for a message of its own");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "director");
    await page.waitForTimeout(400);
    const rowOf = (label) => page.evaluate((label) => {
      const lab = Array.from(document.querySelectorAll("#drawer .af-col")).find((c) => {
        const l = c.querySelector(".af-lab");
        return l && l.textContent.trim().indexOf(label) === 0;
      });
      if (!lab) return null;
      const hid = !!lab.closest("[hidden]");
      const sel = lab.querySelector("select");
      return { hidden: hid, height: Math.round(lab.getBoundingClientRect().height), buttons: sel ? Array.from(sel.options).map((o) => o.textContent.trim()) : [] };
    }, label);
    const promptPlace = await rowOf("Where it goes");
    check(!!promptPlace && promptPlace.buttons.join("|") === "First|After the message", size.name + ": the prompt has a place to pick (" + JSON.stringify(promptPlace) + ")");
    const before = await page.evaluate(() => Array.from(document.querySelectorAll("#drawer .af-col")).filter((c) => /Where the engine notes go/.test((c.querySelector(".af-lab") || {}).textContent || "")).map((c) => !!c.closest("[hidden]") || c.getBoundingClientRect().height < 2));
    check(before.length >= 1 && before[before.length - 1] === true, size.name + ": the engine note's place is hidden while the note is in the rules (" + JSON.stringify(before) + ")");
    await page.evaluate(() => {
      const row = Array.from(document.querySelectorAll("#drawer .af-col")).find((c) => /^Send the engine notes as/.test(((c.querySelector(".af-lab") || {}).textContent || "").trim()) && c.querySelector('.af-segbtn[data-v="rules"]'));
      row.querySelector('.af-segbtn[data-v="system"]').click();
    });
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => Array.from(document.querySelectorAll("#drawer [data-af-row]")).filter((c) => /Where the engine notes go/.test((c.querySelector(".af-lab") || {}).textContent || "") && c.querySelector('select option[value="before_prompt"]')).map((c) => ({ shown: !c.closest("[hidden]") && c.getBoundingClientRect().height > 20 })));
    check(after.length === 1 && after[0].shown, size.name + ": picking System opens it (" + JSON.stringify(after) + ")");
    await page.evaluate(() => {
      const sel = document.querySelector('#drawer select option[value="before_prompt"]').parentElement;
      sel.value = "before_prompt";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.waitForTimeout(300);
    check((await page.evaluate(() => window.__settings.engineNotePlace)) === "before_prompt", size.name + ": the pick is saved");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Director tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    // With every row under Send a note when it asks again shown, no button in
    // a row of choices has its words cut off.
    await page.evaluate(() => {
      const box = document.querySelector('#drawer [data-af-row="askNote"] .af-box, #drawer [data-af-row="askNote"] input');
      if (box && !window.__settings.askNote) box.click();
    });
    await page.waitForTimeout(800);
    const cut = await page.evaluate(() => Array.from(document.querySelectorAll("#drawer .af-segbtn")).filter((b) => b.getClientRects().length && !b.closest("[hidden]") && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()));
    check((await page.evaluate(() => !!window.__settings.askNote)) && cut.length === 0, size.name + ": no choice on the Director tab is cut off (" + JSON.stringify(cut) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("said together")) {
  console.log("A line several people say at once is made in each voice and played as one mixed clip");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__teardown();
      document.getElementById("drawer").innerHTML = "";
      const cast = window.__settings.cast.map((c) => (c.name === "Wyn" ? Object.assign({}, c, { voice: "v2", voiceName: "Paper Lantern", model: "eleven_v3" }) : c));
      window.__settings = Object.assign({}, window.__settings, { cast });
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      window.__script = { key: "kto", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "speech", speaker: "Ysolde Marrow-Kestrel of the Lower Quays", together: ["Wyn"], text: "Count us in.", plain: "Count us in.", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
      ] };
      window.__wav = [0.1, 0.4];
      window.__synth = [];
      // Each clip the panel makes an address for, so the check can read it.
      window.__blobs = {};
      const make = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (b) => {
        const u = make(b);
        window.__blobs[u] = b;
        return u;
      };
    });
    await page.waitForTimeout(300);
    await pressMessage(page);
    await page.waitForFunction(() => (window.__synth || []).filter((b) => /Count us in/.test(b.text)).length >= 2 && window.__Audio.all.some((a) => a.dataset && a.dataset.kind === "voice"), null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(600);
    const out = await page.evaluate(async () => {
      const asked = window.__synth.filter((b) => /Count us in/.test(b.text)).map((b) => b.voice);
      const el = window.__Audio.all.find((a) => a.dataset && a.dataset.kind === "voice");
      let channels = 0;
      try {
        const buf = await window.__blobs[el.src].arrayBuffer();
        channels = new DataView(buf).getUint16(22, true);
      } catch (_) {}
      return { asked, channels };
    });
    check(out.asked.length === 2 && out.asked.indexOf("v1") >= 0 && out.asked.indexOf("v2") >= 0, size.name + ": the line is made in both voices (" + JSON.stringify(out.asked) + ")");
    check(out.channels === 2, size.name + ": they play as one mixed clip (" + out.channels + " channels)");
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    const said = await page.evaluate(() => (document.querySelector(".af-log") || {}).textContent || "");
    check(/Line 1 is said together by .+ and Wyn\./.test(said), size.name + ": the Log says who says it together");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("omnivoice server")) {
  console.log("An OpenAI-style connection is found as OmniVoice by name, can be picked as OmniVoice, and a Chatterbox name without Turbo is flagged");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      window.__ttsList = [
        { id: "t1", name: "OmniVoice at home", provider: "openai_tts", api_url: "http://192.0.2.10:8880/v1", model: "tts-1", is_default: true, has_api_key: true },
        { id: "t2", name: "Chatterbox in the closet", provider: "openai_tts", api_url: "http://192.0.2.11:8004/v1", model: "tts-1", has_api_key: true },
      ];
      window.__settings.ttsConnection = "t1";
    });
    await toTab(page, "settings");
    await page.waitForTimeout(400);
    check((await page.locator(".af-note", { hasText: "Engine: OmniVoice" }).count()) === 1, size.name + ": a server named OmniVoice is found as OmniVoice");
    check((await page.locator("[data-af-oldcbx]").count()) === 0, size.name + ": an OmniVoice server is not flagged as Chatterbox");
    const runs = page.locator(".af-col", { hasText: "What this connection runs" }).locator("select").last();
    const opts = await runs.locator("option").allTextContents();
    check(opts.some((o) => o === "OmniVoice") && opts.some((o) => o === "Chatterbox-Turbo"), size.name + ": What this connection runs offers OmniVoice (" + opts.join(" | ") + ")");
    // A connection found as Chatterbox by a name with no Turbo in it.
    await page.locator("[data-af-row] select").filter({ has: page.locator('option[value="t2"]') }).first().selectOption("t2");
    await page.waitForTimeout(400);
    check((await page.locator("[data-af-oldcbx]").count()) === 1, size.name + ": a Chatterbox name without Turbo says only Turbo reads tags");
    await page.locator(".af-col", { hasText: "What this connection runs" }).locator("select").last().selectOption("omnivoice");
    await page.waitForTimeout(400);
    const saved = await page.evaluate(() => window.__settings.engines);
    check(!!saved && saved.t2 === "omnivoice", size.name + ": picking OmniVoice is saved for that connection (" + JSON.stringify(saved) + ")");
    check((await page.locator(".af-note", { hasText: "Engine: OmniVoice" }).count()) === 1 && (await page.locator("[data-af-oldcbx]").count()) === 0, size.name + ": the engine is OmniVoice now, and the flag is gone");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, size.name + ": the Settings tab fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    // A line is fitted to OmniVoice's own sounds before it is sent.
    await page.evaluate(() => {
      window.__script = { key: "ko", messageId: "m1", author: "Ysolde Marrow-Kestrel of the Lower Quays", directed: true, added: [], sent: 10, back: 10, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "[laughs] The kettle boiled over again. [whispers]", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
      ] };
      window.__synth = [];
    });
    await pressMessage(page);
    await page.waitForFunction(() => (window.__synth || []).length > 0, null, { timeout: 8000 }).catch(() => {});
    const sent = await page.evaluate(() => (window.__synth[0] || {}).text || "");
    check(/^\[laughter\] The kettle boiled over again\.$/.test(sent.trim()), size.name + ": the line is sent with OmniVoice's own tags (" + sent + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("full screen")) {
  console.log("The Studio's preview opens full screen, fitted to the screen, with its own controls, and closes back");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await page.waitForTimeout(600);
    for (const shape of ["wide", "tall"]) {
      if (shape === "tall") {
        await wsSec(page, "Shape and words");
        await page.waitForTimeout(400);
        await page.locator("select").filter({ has: page.locator('option[value="tall"]') }).first().selectOption("tall");
        await page.waitForTimeout(500);
      }
      await page.click('[data-af-studio="full"]');
      await page.waitForTimeout(400);
      const got = await page.evaluate(() => {
        const root = document.querySelector("[data-af-theater]");
        const c = root && root.querySelector("canvas");
        const r = c ? c.getBoundingClientRect() : null;
        const btns = root ? Array.from(root.querySelectorAll("button")).map((b) => Math.round(b.getBoundingClientRect().height)) : [];
        return { open: !!root && root.hasAttribute("data-af-open"), inside: !!c, r: r && { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: innerWidth, vh: innerHeight, btns, ratio: c ? c.width / c.height : 0, op: root ? getComputedStyle(root).opacity : "" };
      });
      const fits = !!got.r && got.r.l >= 0 && got.r.t >= 0 && got.r.l + got.r.w <= got.vw && got.r.t + got.r.h <= got.vh;
      const big = !!got.r && (got.r.w >= got.vw * 0.94 || got.r.h >= (got.vh - 80) * 0.94);
      check(got.open && got.inside && fits && big, size.name + ", " + shape + ": the preview fills the screen and fits on it (" + JSON.stringify(got.r) + " in " + got.vw + "x" + got.vh + ")");
      check(!!got.r && Math.abs(got.r.w / got.r.h - got.ratio) < 0.05, size.name + ", " + shape + ": in its own shape");
      check(got.btns.length === 5 && got.btns.every((h) => h >= 32), size.name + ", " + shape + ": its buttons are big enough to tap (" + got.btns.join(", ") + ")");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
      const back = await page.evaluate(() => ({ gone: !document.querySelector("[data-af-theater]"), home: !!document.querySelector('[data-af-ws-stage] canvas[data-af-videopreview]'), drawer: !!document.querySelector('.af-tab[data-tab="studio"]') }));
      check(back.gone && back.home && back.drawer, size.name + ", " + shape + ": Escape closes it, the preview is back in the Studio, and the drawer stays open");
    }
    // Smooth: the layer fades in over several frames at one size, and on
    // close the Studio is where it was, with no jump in where it is
    // scrolled to. The browser's own full screen is never asked for, since
    // a phone switches to it in one cut.
    const motion = await page.evaluate(async () => {
      let asked = 0;
      Element.prototype.requestFullscreen = function () { asked++; return Promise.resolve(); };
      const cv = document.querySelector("[data-af-videopreview]");
      let box = cv.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box) box.scrollTop = Math.max(0, cv.getBoundingClientRect().top + box.scrollTop - box.getBoundingClientRect().top - 40);
      const before = box ? box.scrollTop : 0;
      const card = document.querySelector('[data-af-ws-stage]');
      const cardBefore = Math.round(card.getBoundingClientRect().height);
      const frames = [];
      document.querySelector('[data-af-studio="full"]').click();
      const t0 = performance.now();
      while (performance.now() - t0 < 700) {
        await new Promise((r) => requestAnimationFrame(r));
        const r = document.querySelector("[data-af-theater]");
        const c = r && r.querySelector("canvas");
        frames.push([r ? Number(getComputedStyle(r).opacity) : -1, c ? Math.round(c.getBoundingClientRect().width) : 0, box ? box.scrollTop : 0, Math.round(card.getBoundingClientRect().height)]);
      }
      document.querySelector('[data-af-theater] [data-th="close"]').click();
      await new Promise((r) => setTimeout(r, 450));
      return { frames, asked, before, after: box ? box.scrollTop : 0, scrolls: !!box, cardBefore };
    });
    const seen = motion.frames.filter((f) => f[0] > 0.01);
    const widths = new Set(seen.map((f) => f[1]));
    const mids = motion.frames.filter((f) => f[0] > 0.05 && f[0] < 0.95).length;
    check(seen.length > 0 && widths.size === 1, size.name + ": the video fades in at one size, and does not jump while it shows (" + [...widths].join(", ") + ")");
    check(mids >= 3, size.name + ": it fades in over several frames (" + mids + ")");
    check(motion.asked === 0, size.name + ": the phone's own full screen, which switches in one cut, is not asked for");
    check(motion.frames.every((f) => Math.abs(f[3] - motion.cardBefore) <= 1), size.name + ": the Video card keeps its height while the preview is away, so the page does not move (" + motion.cardBefore + " to " + Math.min(...motion.frames.map((f) => f[3])) + ")");
    check(motion.frames.every((f) => f[2] === motion.before) && motion.after === motion.before, size.name + ": the Studio stays scrolled where it was, open and closed (" + motion.before + " to " + motion.after + ", page scrolls: " + motion.scrolls + ")");
    // The Audio card links the guide's section on getting an MP3, in a new
    // tab, and no converter page of its own.
    await wsSec(page, "Audio");
    const conv = await page.evaluate(() => { const a = document.querySelector("a[data-af-mp3help]"); return a ? { href: a.href, target: a.target, rel: a.rel, text: a.textContent, other: !!document.querySelector('a[href*="wave.co"]') } : null; });
    check(!!conv && /github\.com\/starlitcode\/Lumiverse-Auto-Foley\/blob\/stable\/docs\/studio\.md#getting-an-mp3$/.test(conv.href) && conv.target === "_blank" && /noopener/.test(conv.rel) && !conv.other, size.name + ": the Audio card links Getting an MP3 on GitHub in a new tab, and not the converter (" + JSON.stringify(conv) + ")");
    // The close button works too, and Play plays from full screen.
    await page.click('[data-af-studio="full"]');
    await page.waitForTimeout(400);
    await page.click('[data-af-theater] [data-th="close"]');
    await page.waitForTimeout(400);
    check(await page.evaluate(() => !document.querySelector("[data-af-theater]")), size.name + ": the close button closes it");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("studio extras")) {
  console.log("A slow move on pictures, two speakers, mood pictures, shadows and the player's shadow");
  const dot = (color) => { const c = document.createElement("canvas"); c.width = 40; c.height = 40; const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 40, 40); return c.toDataURL("image/png"); };
  // Brisa is green and Tollan orange, and Tollan's angry picture is pink.
  // Marek, purple, speaks last.
  const pre = (dotSrc) => {
    const dot = new Function("return " + dotSrc)();
    const one = (id, name, color, extra) => Object.assign({ id, name, kind: "npc", addedBy: "you", aliases: [], voice: "", voiceName: "", model: "", stability: 0.5, similarity: 0.75, style: 0, speed: 1, note: "", gender: "unknown", muted: false, picture: dot(color) }, extra || {});
    window.__settings.cast = (window.__settings.cast || []).filter((m) => m.kind === "narrator").concat([
      one("pb", "Brisa", "#20c040"),
      one("pt", "Tollan", "#f08010", { moodPics: ["angry"] }),
      one("pm", "Marek", "#8030e0"),
    ]);
    window.__moodPics = { "pt:angry": dot("#ff3090") };
    window.__settings.videoEdges = 0;
    // The quiet one darkened, so each picture keeps its own color to find.
    window.__settings.videoQuiet = "darken";
    window.__script = { key: "k", messageId: "m1", author: "Brisa", directed: true, added: [], sent: 1, back: 1, counted: true, log: [], lines: [
      { i: 0, kind: "speech", speaker: "Brisa", text: "You took it from the desk this morning.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
      { i: 1, kind: "speech", speaker: "Tollan", text: "[angrily] Give the map back.", plain: "", tags: ["angrily"], inSounds: [], big: false, before: "", after: "", note: "" },
      { i: 2, kind: "narration", speaker: "Narrator", text: "Neither of them moved for a long while.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
      { i: 3, kind: "speech", speaker: "Brisa", text: "Then come and take it from me.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
      { i: 4, kind: "speech", speaker: "Marek", text: "Both of you, stop, the boat is leaving now.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
    ] };
  };
  const play = async (page) => {
    await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 300; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length >= 5, null, { timeout: 30000 });
    await page.waitForTimeout(7000);
    await openWs(page);
    await page.waitForTimeout(1500);
  };
  // For each frame, every tenth of a second: how many pixels of each
  // picture's color are on it.
  const faces = (page) => page.evaluate(async () => {
    const r = document.querySelector("[data-af-scrub] input");
    const c = document.querySelector("[data-af-videopreview]");
    const g = c.getContext("2d");
    const near = (d, i, rr, gg, bb) => Math.abs(d[i] - rr) < 40 && Math.abs(d[i + 1] - gg) < 40 && Math.abs(d[i + 2] - bb) < 40;
    const out = [];
    for (let t = 0.8; t <= Number(r.max); t += 0.1) {
      r.value = String(t);
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(x));
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const n = { green: 0, orange: 0, pink: 0, purple: 0 };
      for (let i = 0; i < d.length; i += 4 * 3) {
        if (near(d, i, 0x20, 0xc0, 0x40)) n.green++;
        if (near(d, i, 0xf0, 0x80, 0x10)) n.orange++;
        if (near(d, i, 0xff, 0x30, 0x90)) n.pink++;
        if (near(d, i, 0x80, 0x30, 0xe0)) n.purple++;
      }
      out.push(n);
    }
    return out;
  });
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, new Function("(" + pre.toString() + ")(" + JSON.stringify(dot.toString()) + ")"));
    await play(page);
    const f1 = await faces(page);
    if (process.env.UI_DEBUG) console.log("faces", JSON.stringify(f1));
    const big = 60;
    const both = f1.filter((x) => x.green > big && (x.orange > big || x.pink > big)).length;
    const pinkPair = f1.filter((x) => x.green > big && x.pink > big).length;
    const marekAlone = f1.filter((x) => x.purple > big && x.green < 5 && x.orange < 5 && x.pink < 5).length;
    const orange = f1.filter((x) => x.orange > big).length;
    check(both >= 5 && marekAlone >= 3, size.name + ": two people taking turns show side by side, and a third goes back to one (" + both + " frames with two, " + marekAlone + " with Marek alone)");
    check(pinkPair >= 3 && orange === 0, size.name + ": Tollan's angry line shows his angry picture (" + pinkPair + " pink frames, " + orange + " orange)");
    await wsSec(page, "Speakers");
    await page.waitForTimeout(400);
    await page.locator('[data-af-row="videoMoodPics"] input[type=checkbox]').click();
    await page.waitForTimeout(900);
    const f2 = await faces(page);
    check(f2.filter((x) => x.pink > big).length === 0 && f2.filter((x) => x.orange > big).length >= 3, size.name + ": with A picture for each mood off, the main picture is used");
    await page.locator('[data-af-row="videoTwo"] input[type=checkbox]').click();
    await page.waitForTimeout(900);
    const f3 = await faces(page);
    check(f3.filter((x) => x.green > big && x.orange > big).length === 0, size.name + ": with Two speakers on screen off, one picture shows at a time");
    // The shadows: off draws a different frame, and is saved.
    const sum = () => page.evaluate(async () => {
      const c = document.querySelector("[data-af-videopreview]");
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4 * 5) n += d[i] + d[i + 1] * 3 + d[i + 2] * 5;
      return n;
    });
    await page.evaluate(() => { const r = document.querySelector("[data-af-scrub] input"); r.value = String(Number(r.max) * 0.3); r.dispatchEvent(new Event("input", { bubbles: true })); });
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(400);
    const s0 = await sum();
    await page.locator('[data-af-row="videoWordShadow"] input[type=checkbox]').first().click();
    await page.waitForTimeout(700);
    const s1 = await sum();
    await wsSec(page, "Speakers");
    await page.locator('[data-af-row="videoNameShadow"] input[type=checkbox]').first().click();
    await page.waitForTimeout(700);
    const saved = await page.evaluate(() => [window.__settings.videoWordShadow, window.__settings.videoNameShadow]);
    check(s1 !== s0 && saved[0] === false && saved[1] === false, size.name + ": the shadows behind the words and the names can be turned off, and are saved (" + JSON.stringify(saved) + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits with the new rows open. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("slow move")) {
  console.log("A picture background moves slowly, and holds still when asked");
  // Two moments in one scene differ along a strip at the top of a striped
  // picture, and match with the switch off or Reduce motion on.
  for (const how of ["on", "off", "calm"]) {
    const { context, page, errors } = await open(THEMES[0], SIZES[1] || SIZES[0], 1, how === "calm" ? () => { window.__settings.reduceMotion = true; } : null);
    await page.evaluate(() => { window.__stripes = true; window.__wav = [0.1, 0.3]; window.__clipMs = 300; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(2500);
    await openWs(page);
    await page.waitForTimeout(1200);
    await wsSec(page, "Background");
    await page.waitForTimeout(400);
    await page.selectOption('[data-af-row="videoBack"] select', "picture");
    await page.waitForTimeout(400);
    await page.click('[data-af-videobg="choose"]');
    await page.waitForTimeout(1200);
    if (how === "off") {
      await page.locator('[data-af-row="videoPicMove"] input[type=checkbox]').click();
      await page.waitForTimeout(800);
    }
    // Closed again, so the preview shows the video's own scenes.
    await wsSec(page, "Background");
    await page.waitForTimeout(900);
    const strips = await page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const at = async (t) => {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        return Array.from(g.getImageData(0, Math.round(c.height * 0.06), c.width, 1).data).filter((_, i) => i % 4 === 0);
      };
      const a = await at(1.2);
      const b = await at(Math.max(1.6, Number(r.max) - 1.8));
      let diff = 0;
      for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 40) diff++;
      return { diff, n: a.length };
    });
    if (how === "on") check(strips.diff > strips.n * 0.05, "a picture background moves slowly across the scene (" + strips.diff + " of " + strips.n + " pixels changed)");
    else check(strips.diff === 0, (how === "off" ? "with the switch off" : "with Reduce motion on") + ", the picture holds still in the preview (" + strips.diff + " changed)");
    check(!errors.length, "slow move, " + how + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("player shadow")) {
  console.log("The floating player keeps the theme's own shadow, with no settings of its own");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `document.documentElement.style.setProperty("--lumiverse-shadow-lg", "0 7px 21px rgba(1, 2, 3, 0.4)");`);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__widget.querySelector(".af-float").click());
    await page.waitForTimeout(700);
    const shadow = await page.evaluate(() => getComputedStyle(window.__widget.querySelector(".af-pl")).boxShadow);
    // 1.9.0's rule: the theme's large shadow.
    check(shadow === "rgba(1, 2, 3, 0.4) 0px 7px 21px 0px", size.name + ": the player's shadow is the theme's large shadow, as in 1.9.0 (" + shadow + ")");
    check(!(await page.$('[data-af-row^="playerShadow"]')), size.name + ": there are no shadow settings for the floating player");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("gradients")) {
  console.log("Gradients through three colors, on the words and on the background");
  const top = (c) => (c[0] > c[1] && c[0] > c[2] ? "red" : c[1] > c[2] ? "green" : "blue");
  const setPreview = (page, t) => page.evaluate(async (t) => {
    const r = document.querySelector("[data-af-scrub] input");
    r.value = String(t);
    r.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
  }, t);
  for (const size of SIZES) {
    // A radial background, red in the middle, green half way out and blue
    // at the corners, read at a moment with no words or title on it.
    {
      // No title, so the frame just after the fade from black holds only the
      // background, before the first line has begun to come in.
      const { context, page, errors } = await open(THEMES[0], size, 1, () => {
        Object.assign(window.__settings, {
          videoEdges: 0, videoTitleOn: false, videoMove: "dissolve",
          videoBacks: [{ id: "main", name: "Main", kind: "color", color: "#ff2020", fill: "radial", stops: ["#20ff20", "#2020ff"], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }],
          videoBackPick: "main",
        });
      });
      await openWs(page);
      await page.waitForTimeout(1500);
      await setPreview(page, 0.61);
      const bg = await page.evaluate(() => {
        const c = document.querySelector("[data-af-videopreview]");
        const W = c.width, H = c.height;
        const d = c.getContext("2d").getImageData(0, 0, W, H).data;
        const at = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
        return { mid: at(W / 2, H / 2), half: at(W * 0.75, H * 0.75), corner: at(2, 2) };
      });
      check(top(bg.mid) === "red" && top(bg.half) === "green" && top(bg.corner) === "blue", size.name + ": a radial background is the first color in the middle, the second half way out and the third at the corners (" + JSON.stringify(bg) + ")");
      check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
    // A linear gradient on the words, left to right: red, then green, then
    // blue, on a plain dark background, so only the words are strong colors.
    {
      const { context, page, errors } = await open(THEMES[0], size, 1, () => {
        Object.assign(window.__settings, { videoInk: "#ff2020", videoWordFill: "linear", videoWordStops: ["#20ff20", "#2020ff"], videoWordDir: "right", videoWordShadow: false, videoWords: "all" });
      });
      await openWs(page);
      await page.waitForTimeout(1500);
      await setPreview(page, 4.2);
      const parts = await page.evaluate(() => {
        const c = document.querySelector("[data-af-videopreview]");
        const W = c.width, H = c.height;
        const y0 = Math.round(H * 0.3);
        const d = c.getContext("2d").getImageData(0, y0, W, Math.round(H * 0.4)).data;
        const hits = [];
        for (let i = 0; i < d.length; i += 4) {
          const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]];
          if (Math.max(rr, gg, bb) > 180 && Math.max(rr, gg, bb) - Math.min(rr, gg, bb) > 120) hits.push({ x: (i / 4) % W, c: rr >= gg && rr >= bb ? "r" : gg >= bb ? "g" : "b" });
        }
        if (!hits.length) return null;
        const xs = hits.map((h) => h.x);
        const lo = Math.min(...xs), hi = Math.max(...xs);
        const part = (from, to) => { const n = { r: 0, g: 0, b: 0 }; for (const h of hits) if (h.x >= lo + (hi - lo) * from && h.x <= lo + (hi - lo) * to) n[h.c]++; return n; };
        return { n: hits.length, left: part(0, 0.15), middle: part(0.42, 0.58), right: part(0.85, 1) };
      });
      const most = (n) => (n.r >= n.g && n.r >= n.b ? "red" : n.g >= n.b ? "green" : "blue");
      check(!!parts && most(parts.left) === "red" && most(parts.middle) === "green" && most(parts.right) === "blue", size.name + ": a three-color gradient on the words is red at the start of the line, green in the middle and blue at the end (" + JSON.stringify(parts) + ")");
      // Adding a color, and taking it out again, with no question.
      await wsSec(page, "Shape and words");
      await page.waitForTimeout(400);
      await page.click('[data-af-stop-add="videoWordFill"]');
      await page.waitForTimeout(400);
      const three = await page.evaluate(() => window.__settings.videoWordStops.length);
      await page.click('[data-af-row="videoWordFill"] [data-af-stop-drop="2"]');
      await page.waitForTimeout(400);
      const two = await page.evaluate(() => ({ n: window.__settings.videoWordStops.length, asked: window.__asked || 0 }));
      check(three === 3 && two.n === 2 && two.asked === 0, size.name + ": Add a color adds a stop, and Remove takes it out with no question (" + three + ", " + JSON.stringify(two) + ")");
      await page.selectOption('[data-af-gradkind="videoWordFill"]', "radial");
      await page.waitForTimeout(500);
      const dirHidden = await page.evaluate(() => document.querySelector('[data-af-graddir="videoWordFill"]').closest(".af-col").hidden);
      check(dirHidden && (await page.evaluate(() => window.__settings.videoWordFill)) === "radial", size.name + ": a radial gradient has no direction to pick");
      const m = await page.evaluate(MEASURE, size.touch);
      check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits with a gradient open. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
      check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("example clip")) {
  console.log("With no performance, the preview shows a silent example, and redraws on every change");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await page.waitForTimeout(1500);
    // The sum of the bright pixels, and the yellow ones, at one moment.
    const frame = (t) => page.evaluate(async (t) => {
      const r = document.querySelector("[data-af-scrub] input");
      if (t != null) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
      }
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let bright = 0, yellow = 0, sum = 0;
      for (let i = 0; i < d.length; i += 4 * 3) {
        if (d[i] + d[i + 1] + d[i + 2] > 500) bright++;
        if (d[i] > 200 && d[i + 1] > 160 && d[i + 2] < 90) yellow++;
        sum += d[i] + d[i + 1] * 3 + d[i + 2] * 7;
      }
      return { bright, yellow, sum, at: Number(r.value), max: Number(r.max) };
    }, t);
    const state = await page.evaluate(() => ({
      note: (document.querySelector("[data-af-example]") || {}).textContent || "",
      shown: !!document.querySelector("[data-af-example]") && !document.querySelector("[data-af-example]").hidden,
      make: document.querySelector('[data-af-studio="make"]') ? document.querySelector('[data-af-studio="make"]').disabled : null,
      choice: !!document.querySelector('[data-af-row="studioExample"]'),
    }));
    const title = await frame(1.2);
    const line = await frame(9);
    check(title.max > 15 && title.max < 30 && title.bright > 200 && line.bright > 200 && title.sum !== line.sum, size.name + ": with no performance, the preview draws an example, the title and then lines (" + JSON.stringify([title.max, title.bright, line.bright]) + ")");
    check(state.shown && /no sound/.test(state.note) && !state.choice, size.name + ": it says the example has no sound (" + state.note + ")");
    const makeBtn = page.locator("[data-af-card] button", { hasText: "Make a video" }).first();
    check(await makeBtn.isDisabled(), size.name + ": the example cannot be made into a video");
    // A change redraws at once, at the same moment, with no press of Play.
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(400);
    await page.locator('[data-af-colorswatch="videoInk"]').click();
    await page.waitForTimeout(300);
    await page.fill('[data-af-colorcode="videoInk"]', "#ffd400");
    await page.locator('[data-af-colorcode="videoInk"]').dispatchEvent("change");
    await page.waitForTimeout(700);
    const yellow = await frame(null);
    check(yellow.yellow > 200 && Math.abs(yellow.at - 9) < 0.06, size.name + ": a new color for the words redraws the example at once, at the same moment (" + yellow.yellow + " yellow, at " + yellow.at + ")");
    await page.locator('[data-af-row="videoWordShadow"] input[type=checkbox]').first().click();
    await page.waitForTimeout(700);
    const noShadow = await frame(null);
    check(noShadow.sum !== yellow.sum, size.name + ": turning off the words' shadow redraws it at once");
    await wsSec(page, "Speakers");
    await page.waitForTimeout(400);
    const ring = page.locator('[data-af-row="videoPicRingWidth"] input.af-numbox');
    await ring.fill("14");
    await ring.dispatchEvent("change");
    await page.waitForTimeout(700);
    const thick = await frame(null);
    check(thick.sum !== noShadow.sum, size.name + ": a thicker ring redraws it at once");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits with the example. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    // With a performance: it is shown, and a change redraws it at once too.
    await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 300; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 20000 });
    await page.waitForTimeout(4000);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    await openWs(page);
    await page.waitForTimeout(1500);
    const mine = await page.evaluate(() => ({ choice: !!document.querySelector('[data-af-row="studioExample"]'), note: document.querySelector("[data-af-example]").hidden }));
    check(mine.choice && mine.note, size.name + ": with a performance, it is shown, with a choice of the example");
    const p0 = await frame(3);
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(400);
    await page.locator('[data-af-colorswatch="videoInk"]').click();
    await page.waitForTimeout(300);
    await page.fill('[data-af-colorcode="videoInk"]', "#20d0f0");
    await page.locator('[data-af-colorcode="videoInk"]').dispatchEvent("change");
    await page.waitForTimeout(800);
    const p1 = await frame(null);
    check(p1.sum !== p0.sum && Math.abs(p1.at - 3) < 0.06, size.name + ": with a performance, a change redraws it at once, at the same moment (" + p1.at + ")");
    await page.locator('[data-af-row="studioExample"] .af-segbtn[data-v="example"]').click();
    await page.waitForTimeout(1200);
    const ex = await frame(null);
    check(Math.abs(ex.max - title.max) < 0.1 && !(await page.evaluate(() => document.querySelector("[data-af-example]").hidden)), size.name + ": Example shows the example again, with the note");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("ring width")) {
  console.log("How thick the ring around each picture is");
  for (const size of SIZES) {
    // Everyone has a picture. The ring is the words' color, and names are
    // off, so the same words are drawn both times and only the ring grows.
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      const c = document.createElement("canvas");
      c.width = 40;
      c.height = 40;
      const g = c.getContext("2d");
      g.fillStyle = "#20a0a0";
      g.fillRect(0, 0, 40, 40);
      for (const m of window.__settings.cast || []) m.picture = c.toDataURL("image/png");
      window.__settings.videoNameColor = "words";
      window.__settings.videoNames = false;
    });
    await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 300; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 20000 });
    await page.waitForTimeout(4000);
    await openWs(page);
    await page.waitForTimeout(1500);
    const ink = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      let n = 0;
      for (let t = 0.8; t <= Number(r.max); t += 0.25) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4 * 2) if (d[i] > 200 && d[i + 1] > 190 && d[i + 2] > 170) n++;
      }
      return n;
    });
    await wsSec(page, "Speakers");
    await page.waitForTimeout(400);
    const thin = await ink();
    const box = page.locator('[data-af-row="videoPicRingWidth"] input.af-numbox');
    const start = await box.inputValue();
    await box.fill("40");
    await box.dispatchEvent("change");
    await page.waitForTimeout(900);
    const thick = await ink();
    const held = await box.inputValue();
    check(start === "3" && held === "20" && (await page.evaluate(() => window.__settings.videoPicRingWidth)) === 20, size.name + ": the ring starts at 3, and is held to 20 when the box is left (" + start + ", " + held + ")");
    check(thick > thin * 1.3 + 200, size.name + ": a thicker ring draws more ring pixels (" + thin + " at 3, " + thick + " at 20)");
    await page.locator('[data-af-row="videoPicRing"] input[type=checkbox]').first().click();
    await page.waitForTimeout(600);
    check(await page.evaluate(() => document.querySelector('[data-af-row="videoPicRingWidth"]').closest(".af-sub").hidden), size.name + ": the thickness is hidden while the ring is off");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("review fixes")) {
  console.log("Looks keep the other backgrounds, fonts are let go, failed deletes are said, and a reply settles before it is directed");
  // A look holds one background. Using it, or a look from 1.9.0, puts that
  // one in the list, and the others stay.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      const one = (id, name, kind, color) => ({ id, name, kind, color, fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] });
      window.__settings.videoBacks = [one("main", "Main", "dark", ""), one("b2", "Dock", "color", "#2040c0"), one("b3", "Hall", "design", "#101010")];
      window.__settings.videoBacks[2].shapes = [{ id: "s1", kind: "rect", x: 0.5, y: 0.5, w: 300, h: 200, rot: 0, fill: "", grad: "none", stops: ["#141218"], dir: "down", clear: 0, text: "" }];
      window.__settings.videoBackPick = "main";
      window.__settings.videoLooks = [
        { id: "old", name: "From before", look: { videoShape: "wide", videoBack: "color", videoBackColor: "#603020" } },
        { id: "new", name: "Night", look: { videoShape: "wide", videoBack1: one("b9", "Night", "color", "#101830") } },
      ];
    });
    await openWs(page);
    await page.waitForTimeout(1200);
    await wsSec(page, "Saved looks");
    await page.waitForTimeout(400);
    await page.locator("[data-af-look]").nth(0).locator("[data-af-lookuse]").click();
    await page.waitForTimeout(600);
    const a = await page.evaluate(() => ({ ids: window.__settings.videoBacks.map((b) => b.id), main: window.__settings.videoBacks.find((b) => b.id === "main"), hall: window.__settings.videoBacks.find((b) => b.id === "b3"), pick: window.__settings.videoBackPick }));
    check(JSON.stringify(a.ids) === '["main","b2","b3"]' && a.main.kind === "color" && a.main.color === "#603020" && a.hall.shapes.length === 1 && a.pick === "main", size.name + ": a look from before puts its one background in place of main, and the other two stay (" + JSON.stringify(a.ids) + ")");
    await wsSec(page, "Saved looks");
    await page.waitForTimeout(300);
    if (!(await page.locator("[data-af-look]").count())) await wsSec(page, "Saved looks");
    await page.waitForTimeout(300);
    await page.locator("[data-af-look]").nth(1).locator("[data-af-lookuse]").click();
    await page.waitForTimeout(600);
    const b = await page.evaluate(() => ({ ids: window.__settings.videoBacks.map((b) => b.id), pick: window.__settings.videoBackPick }));
    check(JSON.stringify(b.ids) === '["main","b2","b3","b9"]' && b.pick === "b9", size.name + ": a look whose background is not in the list adds it and uses it, and keeps the rest (" + JSON.stringify(b) + ")");
    await page.click('[data-af-studio="lookback"]');
    await page.waitForTimeout(600);
    const c = await page.evaluate(() => ({ ids: window.__settings.videoBacks.map((b) => b.id), main: window.__settings.videoBacks.find((b) => b.id === "main").kind, pick: window.__settings.videoBackPick }));
    check(JSON.stringify(c.ids) === '["main","b2","b3","b9"]' && c.main === "color" && c.pick === "main", size.name + ": Back to the built-in look puts the built-in background in place of main and keeps the others (" + JSON.stringify(c) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A font taken out is let go by the page, and a font that cannot be read
  // is fetched once, however often the preview is drawn again.
  {
    const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf";
    const b64 = existsSync(FONT) ? readFileSync(FONT).toString("base64") : "";
    const { context, page, errors } = await open(THEMES[0], SIZES[1]);
    await page.evaluate((b64) => { window.__fontFile = { name: "Plain.ttf", base64: b64 }; }, b64);
    await openWs(page);
    await page.waitForTimeout(1200);
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(400);
    await page.click('[data-af-font-add="videoFont"]');
    await page.waitForTimeout(1500);
    const loaded = await page.evaluate(() => Array.from(document.fonts).some((f) => /af-font-/.test(f.family)));
    await page.click('[data-af-font-drop="videoFont"]');
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => Array.from(document.fonts).some((f) => /af-font-/.test(f.family)));
    check(loaded && !after, "a font taken out is taken off the page too (" + loaded + ", " + after + ")");
    check(!errors.length, "fonts: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A font whose file cannot be read, picked when the page opens: the
  // preview is drawn again several times, and the font is fetched once.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      window.__settings.videoFont = "own:fbad";
      window.__fonts = [{ id: "fbad", name: "Broken", bytes: 12 }];
      window.__fontData = { fbad: "AAAAAAAAAAAAAAAA" };
      window.__fontGets = 0;
    });
    await openWs(page);
    await page.waitForTimeout(1500);
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(300);
    const quotes = page.locator('[data-af-row="videoQuotes"] input[type=checkbox]');
    for (let n = 0; n < 4; n++) {
      await quotes.click();
      await page.waitForTimeout(700);
    }
    const gets = await page.evaluate(() => window.__fontGets || 0);
    check(gets === 1, "a font that cannot be read is fetched once, not on every rebuild (" + gets + " fetches)");
    check(!errors.length, "broken font: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A font still loading when the extension is taken away is never added
  // to the page.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      window.__settings.videoFont = "own:fslow";
      window.__fonts = [{ id: "fslow", name: "Slow", bytes: 12 }];
      window.__fontData = { fslow: "AAAAAAAAAAAAAAAA" };
      window.__fontsAdded = [];
      // A font that loads only when the check says so.
      window.FontFace = class {
        constructor(family) { this.family = family; }
        load() { return new Promise((done) => (window.__fontGo = () => done(this))); }
      };
      const real = document.fonts.add.bind(document.fonts);
      document.fonts.add = (f) => { window.__fontsAdded.push(f.family); try { real(f); } catch (_) {} };
    });
    await openWs(page);
    await page.waitForFunction(() => typeof window.__fontGo === "function", null, { timeout: 8000 }).catch(() => {});
    const waiting = await page.evaluate(() => typeof window.__fontGo === "function");
    await page.evaluate(() => window.__teardown());
    await page.evaluate(() => window.__fontGo && window.__fontGo());
    await page.waitForTimeout(400);
    const added = await page.evaluate(() => window.__fontsAdded.length);
    check(waiting && added === 0, "a font that finishes loading after teardown is not added to the page (" + waiting + ", " + added + " added)");
    check(!errors.length, "slow font: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A mood picture that cannot be taken out of the account is said.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0], 1, () => {
      window.__settings.moodList = [{ id: "happy", name: "Happy", words: ["happy"] }, { id: "mx1", name: "Smug", words: ["smugly"] }];
      const m = (window.__settings.cast || []).find((x) => x.name === "Ferryman");
      if (m) m.moodPics = ["mx1"];
      window.__moodPutFail = true;
    });
    await showTab(page, "cast");
    await page.locator(".af-fold", { hasText: "Moods for pictures" }).first().click();
    await page.waitForTimeout(400);
    await page.locator('[data-af-mood="mx1"] [data-af-mood-act="delete"]').click();
    await page.waitForTimeout(800);
    const said = await page.evaluate(() => (document.querySelector("[data-af-moodsaid]") || {}).textContent || "");
    check(/could not be taken out/.test(said), "a mood picture that cannot be taken out of the account is said (" + said + ")");
    check(!errors.length, "mood delete: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // With no wait set, a new reply changed just after it ends is directed
  // once, after the changes stop.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__settings.autoplay = false; window.__settings.prepareAhead = true; window.__settings.autoplayDelay = 0; });
    await page.waitForTimeout(400);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const directs = () => window.__sent.filter((m) => m.type === "direct").length;
      const was = directs();
      window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m1" });
      await wait(600);
      window.__emit("MESSAGE_EDITED", { chatId: "chat1", message: { id: "m1", content: "A reply with one word swapped." } });
      await wait(700);
      const early = directs() - was;
      window.__emit("MESSAGE_EDITED", { chatId: "chat1", message: { id: "m1", content: "A reply with two words swapped." } });
      await wait(1000);
      const mid = directs() - was;
      await wait(1500);
      return { early, mid, late: directs() - was };
    });
    check(out.early === 0 && out.mid === 0 && out.late === 1, "a reply changed just after it ends is directed once, after the changes stop (" + JSON.stringify(out) + ")");
    check(!errors.length, "settle: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("with Auto Retry")) {
  console.log("A reply Auto Retry is about to replace is not played, plays if the retry is called off, and a reroll it adds plays");
  const setup = () => {
    window.__settings.autoplay = true;
    window.__settings.autoplayDelay = 0;
    window.__settings.prepareAhead = false;
    window.__clipMs = 300;
    window.__moreMessages = [{ id: "m2", name: "Bram", is_user: false, content: "Bram shut the gate behind them.", swipe_id: 0 }];
  };
  const directed = (page) => page.evaluate(() => window.__sent.filter((m) => m.type === "direct").map((m) => m.messageId));
  // A retry set while the reply is judged: not played. Called off: played.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, setup);
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent("auto-retry:judging", { detail: { chatId: "chat1" } }));
      window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m1" });
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("auto-retry:retrying", { detail: { chatId: "chat1" } }));
        window.dispatchEvent(new CustomEvent("auto-retry:judged", { detail: { chatId: "chat1" } }));
      }, 600);
    });
    await page.waitForTimeout(2600);
    const held = await directed(page);
    check(held.length === 0, "a reply Auto Retry is going to replace is not directed or played (" + held.join(",") + ")");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("auto-retry:retry-off", { detail: { chatId: "chat1" } })));
    await page.waitForTimeout(2600);
    const off = await directed(page);
    check(off.indexOf("m1") >= 0, "with the retry called off, it plays after all (" + off.join(",") + ")");
    check(!errors.length, "with Auto Retry: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A reroll added with Several tries at once raises no end event.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, setup);
    await page.waitForTimeout(400);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("auto-retry:reroll-added", { detail: { chatId: "chat1", messageId: "m2", swipe: 1 } })));
    await page.waitForTimeout(2600);
    const got = await directed(page);
    check(got.indexOf("m2") >= 0, "a reroll Auto Retry adds is played (" + got.join(",") + ")");
    check(!errors.length, "a reroll: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("replies in a row")) {
  console.log("Replies that end one after another play in order, and an empty reply is not the newest");
  // A reply that ends while another plays waits, and plays next. In a group
  // chat, @mentioning several characters ends one reply while the one before
  // it plays.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      window.__settings.autoplay = true;
      window.__settings.autoplayDelay = 0;
      window.__settings.prepareAhead = false;
      window.__clipMs = 1500;
      window.__moreMessages = [{ id: "m2", name: "Bram", is_user: false, content: "Bram shut the gate behind them.", swipe_id: 0 }];
    });
    await page.waitForTimeout(400);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const directed = () => window.__sent.filter((m) => m.type === "direct").map((m) => m.messageId);
      window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m1" });
      await wait(2200);
      const first = directed().slice();
      window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m2" });
      await wait(2000);
      const during = directed().slice();
      for (let i = 0; i < 80 && directed().indexOf("m2") < 0; i++) await wait(250);
      return { first, during, after: directed(), log: (document.querySelector(".af") || {}).textContent ? document.querySelector(".af").textContent.slice(-900) : "" };
    });
    check(out.first.join(",") === "m1", "the first reply is directed and plays (" + out.first.join(",") + ")");
    check(out.during.indexOf("m2") < 0, "the next reply waits while the first plays (" + out.during.join(",") + ")");
    check(out.after.indexOf("m2") >= 0, "and plays once the first is done (" + out.after.join(",") + ") " + (out.after.indexOf("m2") >= 0 ? "" : out.log));
    check(!errors.length, "in a row: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // The next character's reply starts as an empty message. The button for
  // the newest reply plays the last one with words in it.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      window.__moreMessages = [{ id: "m8", name: "Bram", is_user: false, content: "", swipe_id: 0 }];
    });
    await page.waitForTimeout(400);
    await page.locator('#barmount [data-af-slot="bar"]').click();
    await page.waitForTimeout(600);
    const got = await page.evaluate(() => window.__sent.filter((m) => m.type === "direct").map((m) => m.messageId));
    check(got[0] === "m1", "the newest reply with words in it is played, not one still being written (" + got.join(",") + ")");
    check(!errors.length, "empty newest: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("example faces")) {
  console.log("The example's pictures stand apart from their rings, and move smoothly from one to two");
  for (const size of SIZES) {
    // A black background, so a dimmed picture is never mistaken for the
    // theme's glow behind it.
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      Object.assign(window.__settings, { videoMove: "rise", videoMoveSecs: 0.8, videoEdges: 0 });
      window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#000000", fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }];
      window.__settings.videoBackPick = "main";
    });
    await openWs(page);
    await page.waitForTimeout(1500);
    // Juniper is violet: the ring is the full color, and the picture a
    // darker tint. Ansel is pink. Each frame is read along the row through
    // the middle of the pictures.
    const read = (t) => page.evaluate(async (t) => {
      const r = document.querySelector("[data-af-scrub] input");
      r.value = String(t);
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const W = c.width, H = c.height;
      const d = c.getContext("2d").getImageData(0, 0, W, H).data;
      // Juniper's picture is a darker violet and Ansel's a darker pink.
      // Their rings and names are the full colors, which are brighter.
      const mx = (i) => Math.max(d[i], d[i + 1], d[i + 2]);
      const jun = (i) => mx(i) > 25 && mx(i) < 150 && d[i + 2] > d[i] + 8 && d[i + 2] > d[i + 1] + 14;
      const ans = (i) => mx(i) > 25 && mx(i) < 200 && d[i] > d[i + 1] + 14 && d[i] > d[i + 2] && d[i + 2] > d[i + 1];
      const ringish = (i) => Math.abs(d[i] - 0xa7) < 30 && Math.abs(d[i + 1] - 0x8b) < 30 && Math.abs(d[i + 2] - 0xfa) < 30;
      let best = -1, bestN = 0;
      for (let y = 0; y < H; y += 3) {
        let n = 0;
        for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 4; if (jun(i) || ans(i)) n++; }
        if (n > bestN) { bestN = n; best = y; }
      }
      // Runs of picture along that row, with the gaps left by an initial
      // joined, since a picture is about 150 pixels across.
      const runs = [];
      let ring = 0, inside = 0, from = -1, last = -1;
      if (best >= 0 && bestN > 20) for (let x = 0; x < W; x++) {
        const i = (best * W + x) * 4;
        if (ringish(i)) ring++;
        else if (jun(i)) inside++;
        if (jun(i) || ans(i)) {
          if (from < 0 || x - last > 50) {
            if (from >= 0 && last - from > 20) runs.push((from + last) / 2);
            from = x;
          }
          last = x;
        }
      }
      if (from >= 0 && last - from > 20) runs.push((from + last) / 2);
      return { W, runs, ring, inside };
    }, t);
    // The rings, around Juniper's picture alone, at a moment she speaks.
    const alone = await read(9.2);
    check(alone.ring >= 2 && alone.inside > alone.ring * 2, size.name + ": the example's ring is a band of the kind's full color, apart from the darker picture inside it (" + alone.ring + " ring, " + alone.inside + " inside)");
    // Ansel's line starts at 12 seconds. Every frame of the change has at
    // most two pictures, and Juniper's moves left through places between.
    const frames = [];
    for (let t = 11.95; t <= 12.85; t += 0.05) frames.push(await read(t));
    const most = Math.max(...frames.map((f) => f.runs.length));
    const lefts = frames.map((f) => (f.runs.length ? f.runs[0] / f.W : 0)).filter(Boolean);
    // From the middle, 0.5, to the left of the pair, about 0.44, through
    // the places between.
    const between = lefts.filter((x) => x > 0.445 && x < 0.495).length;
    check(most <= 2, size.name + ": no frame of the change from one to two shows three pictures (" + most + " at most)");
    check(between >= 3 && lefts[0] > 0.49 && lefts[lefts.length - 1] < 0.45, size.name + ": Juniper's picture moves through places between the middle and the left (" + lefts.map((x) => x.toFixed(2)).join(" ") + ")");
    // Fade and rise from the sound caption to Juniper's line: no frame with
    // nearly nothing on it.
    const light = [];
    for (let t = 7.7; t <= 8.7; t += 0.05) {
      light.push(await page.evaluate(async (t) => {
        const r = document.querySelector("[data-af-scrub] input");
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        // All the light in the frame, so two parts each at half strength
        // add up to what one at full strength gives.
        let n = 0;
        for (let i = 0; i < d.length; i += 4 * 3) n += d[i] + d[i + 1] + d[i + 2];
        return Math.round(n / 1000);
      }, t));
    }
    // No frame in the change is much darker than the frames either side.
    const ends = Math.min(light[0], light[light.length - 1]);
    check(Math.min(...light) >= ends * 0.8, size.name + ": Fade and rise from one part to the next has no dark frame between them (" + Math.min(...light) + ", the ends " + light[0] + " and " + light[light.length - 1] + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("caption transitions")) {
  console.log("A sound caption leaves with the transition, the same as a line of words");
  // The captions are yellow, so their pixels can be told from everything
  // else. Juniper's line starts at 7.8 seconds, after "[a door creaking]".
  for (const move of ["rise", "fade", "dissolve", "black", "slide", "wipe", "focus", "zoom", "cut"]) {
    const size = SIZES[1] || SIZES[0];
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      Object.assign(window.__settings, { videoCaptionInk: "#ffd400", videoEdges: 0, videoMoveSecs: 0.8 });
      window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#000000", fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }];
      window.__settings.videoBackPick = "main";
    });
    await page.evaluate((move) => { window.__moveNow = move; }, move);
    await openWs(page);
    await page.waitForTimeout(800);
    await wsSec(page, "Moving between lines");
    await page.waitForTimeout(300);
    await page.selectOption('[data-af-row="videoMove"] select', move);
    await page.waitForTimeout(900);
    const frames = await page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const out = [];
      for (let t = 7.6; t <= 8.8; t += 0.05) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let yellow = 0, face = 0;
        for (let i = 0; i < d.length; i += 4 * 2) {
          const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]];
          // How yellow it is, so a caption blurred by Soft focus still counts.
          if (rr > bb + 20 && gg > bb + 14) yellow += Math.min(rr, gg) - bb;
          // Juniper's picture, a darker violet.
          if (Math.max(rr, gg, bb) > 25 && bb > rr + 8 && bb > gg + 14 && Math.max(rr, gg, bb) < 150) face++;
        }
        out.push({ t: Math.round(t * 100) / 100, yellow: Math.round(yellow), face });
      }
      return out;
    });
    const full = frames[0].yellow;
    const during = frames.filter((f) => f.t > 7.82 && f.t < 8.58);
    const both = during.filter((f) => f.yellow > full * 0.9 && f.face > 30).length;
    check(both === 0, move + ": no frame has the caption at full strength with the next picture partly drawn (" + both + " frames)");
    if (move !== "cut") {
      // Falling over the change: each step at most a little higher than the
      // one before, and gone by the end.
      let rises = 0;
      for (let n = 1; n < during.length; n++) if (during[n].yellow > during[n - 1].yellow * 1.15 + 200) rises++;
      const end = frames[frames.length - 1].yellow;
      check(rises === 0 && end < full * 0.1 && during.some((f) => f.yellow > full * 0.15 && f.yellow < full * 0.85), move + ": the caption fades out over the change (" + during.map((f) => Math.round((f.yellow / Math.max(1, full)) * 100)).join(" ") + ")");
    }
    // The other way: the narration gives way to the caption at 5
    // seconds. The caption comes in with the transition, and is not at
    // full strength at the start of it.
    const coming = await page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const out = [];
      for (let t = 4.9; t <= 6.0; t += 0.05) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let yellow = 0;
        for (let i = 0; i < d.length; i += 4 * 2) {
          const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]];
          if (rr > bb + 20 && gg > bb + 14) yellow += Math.min(rr, gg) - bb;
        }
        out.push({ t: Math.round(t * 100) / 100, yellow });
      }
      return out;
    });
    const top = Math.max(...coming.map((f) => f.yellow));
    const startUp = coming.filter((f) => f.t > 5.02 && f.t < 5.15);
    if (move !== "cut") check(top > 0 && startUp.every((f) => f.yellow < top * 0.7), move + ": a caption coming in after a line comes in with the transition (" + coming.map((f) => Math.round((f.yellow / Math.max(1, top)) * 100)).join(" ") + ")");
    check(!errors.length, move + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("watermarks")) {
  console.log("A line under the title, and watermarks only where and when they are set");
  // The share of a color in each part of the frame at one moment: the
  // whole frame, the top right corner, and the band under the title.
  const look = (page, t, color) => page.evaluate(async ([t, color]) => {
    const r = document.querySelector("[data-af-scrub] input");
    r.value = String(t);
    r.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const c = document.querySelector("[data-af-videopreview]");
    const W = c.width, H = c.height, u = Math.min(W, H) / 1080;
    const d = c.getContext("2d").getImageData(0, 0, W, H).data;
    const is = (i) => color === "yellow" ? d[i] > 200 && d[i + 1] > 160 && d[i + 2] < 90 : d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60;
    let all = 0, corner = 0, under = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      if (!is((y * W + x) * 4)) continue;
      all++;
      if (x > W * 0.6 && y < H * 0.3) corner++;
      if (y > H / 2 + 34 * u && y < H / 2 + 140 * u) under++;
    }
    return { all, corner, under };
  }, [t, color]);
  // A text watermark with a two-color gradient from left to right: red at
  // the start of its text and blue at the end.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1] || SIZES[0], 1, () => {
      Object.assign(window.__settings, {
        videoEdges: 0,
        videoMarks: [{ id: "wgrad", text: "WRENWRENWREN", pic: false, place: "bl", size: 120, strength: 100, when: "all", from: 0, secs: 4, backs: [], font: "", ink: "#ff2020", fill: "linear", stops: ["#2020ff"], dir: "right", shadow: false, shadowInk: "", shadowDark: 60, shadowSoft: 10, shadowFar: 0 }],
      });
    });
    await openWs(page);
    await page.waitForTimeout(1500);
    const both = await page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.value = "1.2";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const W = c.width, H = c.height;
      const y0 = Math.round(H * 0.75);
      const d = c.getContext("2d").getImageData(0, y0, Math.round(W * 0.5), H - y0).data;
      const w = Math.round(W * 0.5);
      const hits = [];
      for (let i = 0; i < d.length; i += 4) {
        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]];
        if (Math.max(rr, bb) > 150 && gg < 90) hits.push({ x: (i / 4) % w, red: rr > bb });
      }
      if (!hits.length) return null;
      const xs = hits.map((h) => h.x);
      const lo = Math.min(...xs), hi = Math.max(...xs);
      const share = (from, to, red) => { const part = hits.filter((h) => h.x >= lo + (hi - lo) * from && h.x <= lo + (hi - lo) * to); return part.filter((h) => h.red === red).length / Math.max(1, part.length); };
      return { n: hits.length, leftRed: share(0, 0.2, true), rightBlue: share(0.8, 1, false) };
    });
    check(!!both && both.leftRed > 0.8 && both.rightBlue > 0.8, "a watermark with a two-color gradient draws the first color at the start of its text and the second at the end (" + JSON.stringify(both) + ")");
    check(!errors.length, "gradient watermark: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      const c = document.createElement("canvas");
      c.width = 80;
      c.height = 80;
      const g = c.getContext("2d");
      g.fillStyle = "#ff1010";
      g.fillRect(0, 0, 80, 80);
      window.__markPics = { wred: c.toDataURL("image/png") };
      Object.assign(window.__settings, {
        videoByline: "by Wren Calloway", videoBylineInk: "#ffd400", videoEdges: 0,
        videoMarks: [{ id: "wred", text: "", pic: true, place: "tr", size: 80, strength: 100, when: "from", from: 5, secs: 3, backs: [] }],
      });
    });
    await openWs(page);
    await page.waitForTimeout(1500);
    const title = await look(page, 1.2, "yellow");
    check(title.under > 50 && title.under >= title.all * 0.95, size.name + ": the line under the title is drawn under it (" + JSON.stringify(title) + ")");
    const before = await look(page, 3, "red");
    const during = await look(page, 6.5, "red");
    const after = await look(page, 9.5, "red");
    check(during.all > 100 && during.corner === during.all, size.name + ": a watermark in the top right shows only in that corner (" + JSON.stringify(during) + ")");
    check(before.all === 0 && after.all === 0, size.name + ": and only at the times chosen (" + before.all + " before, " + after.all + " after)");
    // The panel: its strength at 0 draws nothing.
    await wsSec(page, "Watermarks");
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      const r = document.querySelector('[data-af-markstrength="wred"] input[type=range]');
      r.value = "0";
      r.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForTimeout(700);
    const none = await look(page, 6.5, "red");
    check(none.all === 0 && (await page.evaluate(() => window.__settings.videoMarks[0].strength)) === 0, size.name + ": at strength 0, nothing is drawn (" + none.all + ")");
    // Add one with text, and delete it after asking.
    await page.click("[data-af-markadd]");
    await page.waitForTimeout(500);
    const n = await page.evaluate(() => window.__settings.videoMarks.length);
    const fresh = page.locator("[data-af-mark]").last();
    // White pixels in the bottom right corner, at a moment with only the
    // title on screen.
    const corner = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.value = "1.2";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const W = c.width, H = c.height;
      const d = c.getContext("2d").getImageData(Math.round(W * 0.6), Math.round(H * 0.8), Math.round(W * 0.4), Math.round(H * 0.2)).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i + 1] > 120 && d[i + 2] > 120) n++;
      return n;
    });
    const plainCorner = await corner();
    await fresh.locator("[data-af-marktext]").fill("Studio Wren");
    await fresh.locator("[data-af-marktext]").dispatchEvent("change");
    await page.waitForTimeout(400);
    const text = await page.evaluate(() => window.__settings.videoMarks[1] && window.__settings.videoMarks[1].text);
    const textCorner = await corner();
    check(plainCorner < 20 && textCorner > 100, size.name + ": a text watermark draws its words in its corner at once (" + plainCorner + ", then " + textCorner + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(n === 2 && text === "Studio Wren" && !m.overflow.length && !m.small.length, size.name + ": a watermark is added with its text, and the rows fit (" + m.overflow.concat(m.small).slice(0, 2).join("; ") + ")");
    await page.evaluate(() => (window.__asked = 0));
    await fresh.locator("[data-af-markdel]").click();
    await page.waitForTimeout(600);
    check((await page.evaluate(() => ({ a: window.__asked, n: window.__settings.videoMarks.length }))).a === 1 && (await page.evaluate(() => window.__settings.videoMarks.length)) === 1, size.name + ": deleting a watermark asks first");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("seek bar")) {
  console.log("The full-screen seek bar fills to its knob, and its track shows on black");
  for (const size of SIZES) {
    for (const zoom of [1, 1.25, 0.85]) {
      const { context, page, errors } = await open(THEMES[0], size, zoom);
      await openWs(page);
      await page.waitForTimeout(1500);
      await page.click('[data-af-studio="full"]');
      await page.waitForTimeout(700);
      const say = size.name + (zoom === 1 ? "" : ", zoom " + zoom);
      for (const at of [0.1, 0.5, 0.9]) {
        // The preview set to this share of the way, then the bar read from
        // a screenshot: the accent up to the knob, no dark gap before it,
        // and a track after it that differs from the bar.
        await page.evaluate((at) => {
          const r = document.querySelector('[data-th="scrub"]');
          r.value = String(Number(r.max) * at);
          r.dispatchEvent(new Event("input", { bubbles: true }));
        }, at);
        await page.waitForTimeout(300);
        const bar = page.locator('[data-th="scrub"]');
        const box = await bar.boundingBox();
        const png = await bar.screenshot();
        const out = await page.evaluate(async ([b64, at]) => {
          const im = new Image();
          im.src = "data:image/png;base64," + b64;
          await im.decode();
          const c = document.createElement("canvas");
          c.width = im.width;
          c.height = im.height;
          const g = c.getContext("2d");
          g.drawImage(im, 0, 0);
          const y = Math.round(im.height / 2);
          const row = g.getImageData(0, y, im.width, 1).data;
          const px = (x) => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]];
          const lum = (p) => p[0] + p[1] + p[2];
          // The knob, the brightest run near where it should be.
          const knobAt = Math.round(8 + (im.width - 16) * at);
          // From the left to just before the knob: no pixel as dark as the
          // bar's background.
          let gap = 0;
          for (let x = 4; x < knobAt - 9; x++) if (lum(px(x)) < 120) gap++;
          // After the knob: the track, apart from the bar's color, read
          // from the top of the box, above the 4-pixel track.
          const topRow = g.getImageData(0, 1, im.width, 1).data;
          const bg = [topRow[(im.width - 6) * 4], topRow[(im.width - 6) * 4 + 1], topRow[(im.width - 6) * 4 + 2]];
          let track = 0, n = 0;
          for (let x = knobAt + 12; x < im.width - 4; x++) { n++; if (Math.abs(lum(px(x)) - lum(bg)) > 60) track++; }
          return { gap, track, n, w: im.width };
        }, [png.toString("base64"), at]);
        check(out.gap === 0, say + ", at " + Math.round(at * 100) + "%: the fill reaches the knob with no dark gap (" + out.gap + " dark pixels)");
        if (at < 0.9) check(out.track > out.n * 0.8, say + ", at " + Math.round(at * 100) + "%: the track after the knob shows on the bar (" + out.track + " of " + out.n + ")");
        void box;
      }
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("workspace")) {
  console.log("The Studio opens in a workspace of its own: full screen with App manipulation, Lumiverse's window without it");
  const WS_SIZES = [
    { name: "phone", width: 390, height: 844, touch: true },
    { name: "sideways phone", width: 844, height: 390, touch: true },
    { name: "tablet", width: 820, height: 1180, touch: true },
    { name: "laptop", width: 1280, height: 800, touch: false },
  ];
  for (const size of WS_SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom));
    const say = size.name + " at " + zoom;
    await openWs(page);
    const box = await page.evaluate(() => {
      const w = document.querySelector("[data-af-ws]");
      const r = w.getBoundingClientRect();
      const c = w.querySelector("[data-af-videopreview]").getBoundingClientRect();
      return { how: w.getAttribute("data-af-how"), l: r.left, t: r.top, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, cb: c.bottom, ch: c.height, mounts: window.__appMounts || 0 };
    });
    check(box.how === "app" && box.mounts === 1 && Math.abs(box.l) < 2 && Math.abs(box.t) < 2 && Math.abs(box.w - box.vw) < 3 && Math.abs(box.h - box.vh) < 3, say + ": with App manipulation it covers the whole screen (" + [box.how, Math.round(box.w), Math.round(box.h), box.vw, box.vh].join(" ") + ")");
    check(box.ch > 60 && box.cb <= box.vh + 1, say + ": the preview is in view (" + Math.round(box.ch) + " tall, ending at " + Math.round(box.cb) + ")");
    for (const sec of ["The performance and scenes", "Shape and words", "Background", "Speakers"]) {
      await wsSec(page, sec);
      const m = await page.evaluate(MEASURE, size.touch);
      // A smaller UI Scale makes every button smaller by choice, so sizes
      // are checked at 1, and fit at every scale.
      const small = zoom === 1 ? m.small : [];
      check(!m.overflow.length && !small.length, say + ", " + sec + ": nothing runs off the side" + (zoom === 1 ? ", and every button is big enough. " : ". ") + m.overflow.concat(small).slice(0, 2).join("; "));
    }
    // The settings scroll on their own, and the preview stays in view.
    const kept = await page.evaluate(async () => {
      const panel = document.querySelector("[data-af-ws-panel]");
      const c = document.querySelector("[data-af-videopreview]");
      const before = c.getBoundingClientRect().top;
      panel.scrollTop = 400;
      await new Promise((r) => requestAnimationFrame(r));
      return { moved: panel.scrollTop > 0, still: Math.abs(c.getBoundingClientRect().top - before) < 1 };
    });
    check(kept.still, say + ": scrolling the settings leaves the preview where it is (" + JSON.stringify(kept) + ")");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // Nothing behind the workspace shows through, even with a theme whose
  // page color is see-through: large red words in the drawer are not seen
  // anywhere on the workspace's own surface.
  for (const theme of THEMES.slice(0, 2)) for (const size of SIZES) {
    const { context, page, errors } = await open(theme, size, 1, () => {
      document.documentElement.style.setProperty("--lumiverse-bg", "rgba(30,26,40,0.45)");
      const words = document.createElement("div");
      words.id = "behind";
      words.style.cssText = "position:fixed;inset:0;z-index:1;pointer-events:none;color:#ff0000;font:900 64px/1 sans-serif;overflow:hidden;word-break:break-all";
      words.textContent = "BEHIND ".repeat(200);
      document.body.appendChild(words);
    });
    await openWs(page);
    await page.waitForTimeout(400);
    const shot = await page.screenshot();
    const red = await page.evaluate(async (b64) => {
      const im = new Image();
      await new Promise((ok) => { im.onload = ok; im.src = "data:image/png;base64," + b64; });
      const c = document.createElement("canvas");
      c.width = im.width;
      c.height = im.height;
      const g = c.getContext("2d");
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      // The preview is left out, since it draws its own colors.
      const pv = document.querySelector("[data-af-videopreview]").getBoundingClientRect();
      let n = 0;
      for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
        if (x >= pv.left && x <= pv.right && y >= pv.top && y <= pv.bottom) continue;
        const i = (y * c.width + x) * 4;
        if (d[i] > 120 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
      }
      return n;
    }, shot.toString("base64"));
    check(red < 30, theme.name + ", " + size.name + ": nothing behind the Studio shows through it (" + red + " red pixels)");
    check(!errors.length, theme.name + ", " + size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // Without App manipulation: Lumiverse's own window, as large as it goes,
  // with a note on how to get full screen.
  for (const size of SIZES) {
    // App manipulation refused, as Lumiverse reports it.
    const { context, page, errors } = await open(THEMES[0], size, 1, "window.__noApp = true; window.__granted = ['generation', 'decisions', 'ui_panels'];");
    await openWs(page);
    const m = await page.evaluate(() => {
      const w = document.querySelector("[data-af-ws]");
      const r = w.getBoundingClientRect();
      return { how: w.getAttribute("data-af-how"), modals: window.__modals || 0, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, note: /App manipulation/.test(w.textContent || "") };
    });
    check(m.how === "modal" && m.modals === 1 && m.w > m.vw - 60 && m.h > m.vh - 120 && m.note, size.name + ": without App manipulation it opens in Lumiverse's window, nearly as large as the screen, and says how to get full screen (" + [m.how, Math.round(m.w), Math.round(m.h)].join(" ") + ")");
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__modals || 0)) === 0 && !(await page.locator("[data-af-ws]").count()), size.name + ": Close closes the window");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // The ways in, Close and Escape, and a change kept.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, () => { Object.assign(window.__settings, { extrasMenu: true }); });
    const isOpen = () => page.evaluate(() => !!document.querySelector("[data-af-ws]"));
    const closeIt = async () => {
      await page.click('[data-af-ws="close"]');
      await page.waitForTimeout(400);
    };
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__actions["auto-foley-studio"].press());
    await page.waitForTimeout(400);
    check(await isOpen(), size.name + ": Open the Studio in the Extras menu opens it");
    await closeIt();
    check(!(await isOpen()), size.name + ": Close closes it");
    await page.evaluate(() => { window.__menuPick = "studio"; });
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(300);
    // The player opened, then its menu button.
    await page.evaluate(() => window.__widget.querySelector(".af-float").click());
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__widget.querySelector('[data-p="menu"]').click());
    await page.waitForTimeout(500);
    const menuNow = await page.evaluate(() => ({ open: !!document.querySelector("[data-af-ws]"), listed: !!(window.__menu && window.__menu.items.some((x) => x.key === "studio")) }));
    check(menuNow.listed && menuNow.open, size.name + ": the floating player's menu has Open the Studio, and it opens it (" + JSON.stringify(menuNow) + ")");
    if (menuNow.open) await closeIt();
    await page.evaluate(() => { window.__menuPick = null; document.querySelector('[data-af-row="widgetOn"] .af-box').click(); });
    await page.waitForTimeout(300);
    // The drawer: Open the Studio, then a change in it is kept after Escape.
    await openWs(page);
    await wsSec(page, "Shape and words");
    const before = await page.evaluate(() => document.querySelector("[data-af-videopreview]").getBoundingClientRect().height);
    await page.selectOption('[data-af-section="shape"] select >> nth=0', "square");
    await page.waitForTimeout(120);
    const after = await page.evaluate(() => document.querySelector("[data-af-videopreview]").getBoundingClientRect().height);
    check(Math.abs(after - before) > 10, size.name + ": a setting changed in the Studio redraws the preview at once (" + Math.round(before) + " to " + Math.round(after) + ")");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    check(!(await isOpen()), size.name + ": Escape closes it");
    check(await page.evaluate(() => window.__settings.videoShape === "square"), size.name + ": and the change is kept");
    await openWs(page);
    check(await page.evaluate(() => document.querySelector('[data-af-section]').getAttribute("data-af-section") === "shape"), size.name + ": opened again, it shows the part it showed");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // Keyboard shortcuts, on a laptop.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      const shape = { id: "s1", kind: "rect", x: 0.5, y: 0.5, w: 300, h: 200, rot: 0, fill: "#c03030", grad: "none", stops: ["#141218"], dir: "down", clear: 0, text: "" };
      window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#101018", fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [shape], use: "match", moods: [], places: [] }];
      window.__settings.videoBackPick = "main";
    });
    const MOD = await page.evaluate(() => (/mac|iphone|ipad/i.test(navigator.platform) ? "Meta" : "Control"));
    await openWs(page);
    const at = () => page.evaluate(() => Number(document.querySelector("[data-af-scrub] input").value));
    const playing = () => page.evaluate(() => /Pause the preview/.test(document.querySelector('[data-af-studio="play"]').textContent || ""));
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    check(await playing(), "Space plays the preview");
    await page.keyboard.press("Space");
    await page.waitForTimeout(200);
    check(!(await playing()), "and Space again stops it");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(100);
    check(Math.abs((await at()) - 1) < 0.01, "Right goes forward one second (" + (await at()) + ")");
    await page.keyboard.press("ArrowLeft");
    check(Math.abs(await at()) < 0.01, "Left goes back one second");
    await page.keyboard.press("Shift+ArrowRight");
    const p1 = await at();
    await page.keyboard.press("Shift+ArrowRight");
    const p2 = await at();
    check(p1 > 1 && p2 > p1, "Shift with Right goes to the next part (" + p1.toFixed(2) + ", " + p2.toFixed(2) + ")");
    await page.keyboard.press("End");
    const end = await page.evaluate(() => Number(document.querySelector("[data-af-scrub] input").max));
    check(Math.abs((await at()) - end) < 0.06, "End goes to the end");
    await page.keyboard.press("f");
    await page.waitForTimeout(400);
    check(await page.evaluate(() => !!document.querySelector("[data-af-theater]")), "F opens the preview full screen");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    check(await page.evaluate(() => !document.querySelector("[data-af-theater]") && !!document.querySelector("[data-af-ws]")), "Escape leaves full screen first, and the Studio stays open");
    await page.keyboard.press("?");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => !!document.querySelector("[data-af-keylist][data-af-open]")), "? opens the list of keys");
    const keysTitle = await page.evaluate(() => document.querySelector('[data-af-ws="undo"]').title);
    check(new RegExp((MOD === "Meta" ? "Cmd" : "Ctrl") + "\\+Z").test(keysTitle), "each button's hover text has its key (" + keysTitle + ")");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => !document.querySelector("[data-af-keylist]") && !!document.querySelector("[data-af-ws]")), "Escape closes the list first, and the Studio stays open");
    await page.click('[data-af-ws="keys"]');
    await page.waitForTimeout(300);
    check(await page.evaluate(() => !!document.querySelector("[data-af-keylist][data-af-open]")), "Keyboard shortcuts in the top bar opens the same list");
    await page.click("[data-af-keyclose]");
    await page.waitForTimeout(300);
    // Undo and Redo.
    await wsSec(page, "Shape and words");
    await page.selectOption('[data-af-section="shape"] select >> nth=0', "tall");
    await page.waitForTimeout(700);
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press(MOD + "+z");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => window.__settings.videoShape === "wide"), MOD + "+Z undoes the change");
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press(MOD + "+Shift+z");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => window.__settings.videoShape === "tall"), MOD + "+Shift+Z does it again");
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press(MOD + "+z");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press(MOD + "+y");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => window.__settings.videoShape === "tall"), MOD + "+Y does it again too");
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    const saveEvt = await page.evaluate(() => {
      const e = new KeyboardEvent("keydown", { key: "s", ctrlKey: !/mac/i.test(navigator.platform), metaKey: /mac/i.test(navigator.platform), bubbles: true, cancelable: true });
      document.querySelector("[data-af-ws]").dispatchEvent(e);
      return e.defaultPrevented;
    });
    await page.waitForTimeout(100);
    check(saveEvt && /Saved/.test(await page.evaluate(() => document.querySelector('[data-af-studio="said"]').textContent || "")), MOD + "+S says Saved, and the browser's own save is stopped");
    // The shape: picked in Background, then deleted, copied and moved.
    await wsSec(page, "Background");
    await page.locator('[data-af-shape="s1"]').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press(MOD + "+d");
    await page.waitForTimeout(500);
    check(await page.evaluate(() => window.__settings.videoBacks[0].shapes.length === 2), MOD + "+D makes a copy of the shape picked");
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press(MOD + "+[");
    await page.waitForTimeout(500);
    check(await page.evaluate(() => window.__settings.videoBacks[0].shapes[0].id !== "s1" && window.__settings.videoBacks[0].shapes.length === 2), MOD + "+[ sends the copy back");
    const x0 = await page.evaluate(() => window.__settings.videoBacks[0].shapes.find((x) => x.id !== "s1").x);
    await page.locator("[data-af-videopreview]").focus();
    await page.keyboard.press("Shift+ArrowRight");
    await page.waitForTimeout(600);
    const x1 = await page.evaluate(() => window.__settings.videoBacks[0].shapes.find((x) => x.id !== "s1").x);
    check(x1 > x0, "Shift with Right, with the preview pressed, moves the shape (" + x0.toFixed(4) + " to " + x1.toFixed(4) + ")");
    const asked = await page.evaluate(() => window.__asked || 0);
    await page.evaluate(() => { window.__confirmNo = true; document.querySelector("[data-af-ws]").focus(); });
    await page.keyboard.press("Delete");
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__asked || 0)) === asked + 1 && (await page.evaluate(() => window.__settings.videoBacks[0].shapes.length)) === 2, "Delete asks first, and No keeps the shape");
    await page.evaluate(() => { window.__confirmNo = false; });
    // Typing in a box: no shortcut. Escape still closes.
    await wsSec(page, "Title and ending");
    await page.locator("[data-af-section] input[type=text]").first().focus();
    await page.keyboard.press("f");
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => !document.querySelector("[data-af-theater]")) && !(await playing()), "typing in a box sets off no shortcut");
    // Another extension's pop-up inside the workspace, and a key someone
    // else used first: nothing.
    const others = await page.evaluate(() => {
      const w = document.querySelector("[data-af-ws]");
      const pop = document.createElement("div");
      pop.setAttribute("data-spindle-ext", "someone_else");
      pop.tabIndex = 0;
      w.appendChild(pop);
      const e1 = new KeyboardEvent("keydown", { key: "f", bubbles: true, cancelable: true });
      pop.dispatchEvent(e1);
      const theirs = !!document.querySelector("[data-af-theater]") || e1.defaultPrevented;
      pop.remove();
      const first = (e) => e.preventDefault();
      w.parentElement.addEventListener("keydown", first, true);
      const e2 = new KeyboardEvent("keydown", { key: "f", bubbles: true, cancelable: true });
      w.dispatchEvent(e2);
      w.parentElement.removeEventListener("keydown", first, true);
      const used = !!document.querySelector("[data-af-theater]");
      // Lumiverse's own keys go on through.
      let reached = 0;
      const host = (e) => { if (!e.defaultPrevented) reached++; };
      document.addEventListener("keydown", host);
      for (const k of [{ key: "k", ctrlKey: true }, { key: "k", metaKey: true }, { key: "u", ctrlKey: true, shiftKey: true }, { key: "l", ctrlKey: true }]) w.dispatchEvent(new KeyboardEvent("keydown", Object.assign({ bubbles: true, cancelable: true }, k)));
      document.removeEventListener("keydown", host);
      return { theirs, used, reached };
    });
    check(!others.theirs, "a key pressed in another extension's pop-up over the Studio does nothing");
    check(!others.used, "a key another listener already used does nothing");
    check(others.reached === 4, "Lumiverse's Ctrl+K, Ctrl+Shift+U and Ctrl+L go on through (" + others.reached + " of 4)");
    // The switch off: no shortcut, but Escape still closes.
    await wsSec(page, "Keyboard shortcuts");
    await page.locator('[data-af-row="studioKeys-switch"] input').click();
    await page.waitForTimeout(200);
    check(await page.evaluate(() => window.__settings.studioKeys === false), "Keyboard shortcuts can be turned off, and it is saved");
    await page.evaluate(() => document.querySelector("[data-af-ws]").focus());
    await page.keyboard.press("Space");
    await page.keyboard.press("f");
    await page.waitForTimeout(300);
    check(!(await playing()) && (await page.evaluate(() => !document.querySelector("[data-af-theater]"))), "with them off, no shortcut acts");
    const kPassed = await page.evaluate(() => {
      const e = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true });
      document.querySelector("[data-af-ws]").dispatchEvent(e);
      return !e.defaultPrevented;
    });
    check(kPassed, "and Ctrl+K still reaches the page");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    check(!(await page.evaluate(() => !!document.querySelector("[data-af-ws]"))), "Escape still closes the Studio");
    // Closed: every key goes on to the page untouched.
    const loose = await page.evaluate(() => {
      let n = 0;
      const host = (e) => { if (!e.defaultPrevented) n++; };
      document.addEventListener("keydown", host);
      for (const key of [" ", "f", "ArrowRight", "Escape", "?", "Delete"]) document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      document.removeEventListener("keydown", host);
      return n;
    });
    check(loose === 6, "with the Studio closed, keys reach the page untouched (" + loose + " of 6)");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("workspace motion")) {
  console.log("The Studio fades in and out smoothly, drawn in full before it shows, with nothing moving inside it");
  for (const how of ["app", "modal"]) for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + (how === "modal" ? ";window.__noApp = true;" : ""));
    const say = (how === "app" ? "full screen" : "Lumiverse's window") + ", " + size.name + " at " + zoom;
    await page.click('.af-tab[data-tab="studio"]');
    await page.waitForTimeout(300);
    // A phone is slower than the machine running the checks, so on the
    // phone size the processor is slowed four times.
    if (size.touch) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    // Every frame from the press: how solid it is, where it is, the boxes
    // inside it, and whether the preview has drawn.
    const sample = (press) => page.evaluate(async ([how, press]) => {
      const out = [];
      const drawer = document.querySelector(".af-tabs").getBoundingClientRect();
      document.querySelector(press).click();
      const t0 = performance.now();
      let gone = 0;
      // 900 ms: on the phone size, with the processor slowed, the Studio
      // can take 400 ms to build before its fade starts.
      while (performance.now() - t0 < 900) {
        await new Promise((r) => requestAnimationFrame(r));
        const box = document.querySelector("[data-af-ws]");
        const tabs = document.querySelector(".af-tabs").getBoundingClientRect();
        const still = Math.abs(tabs.left - drawer.left) < 0.5 && Math.abs(tabs.top - drawer.top) < 0.5;
        if (!box) {
          out.push({ t: performance.now() - t0, op: 0, gone: ++gone, still });
          continue;
        }
        let shell = box;
        if (how === "modal") while (shell.parentElement && shell.parentElement !== document.body) shell = shell.parentElement;
        const op = Number(getComputedStyle(shell).opacity) * Number(getComputedStyle(box).opacity);
        const tf = getComputedStyle(box).transform;
        const y = tf && tf !== "none" ? new DOMMatrix(tf).f : 0;
        const boxes = [".af-ws-top", "[data-af-ws-stage]", "[data-af-ws-panel]", "[data-af-videopreview]"].map((q) => {
          const e = box.querySelector(q);
          if (!e) return "none";
          const r = e.getBoundingClientRect();
          return [r.left, r.width, r.height, r.top - box.getBoundingClientRect().top].map((v) => Math.round(v)).join(",");
        }).join(" ");
        const c = box.querySelector("[data-af-videopreview]");
        let drawn = false;
        if (c && c.width) {
          const d = c.getContext("2d").getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data;
          drawn = d[3] > 0;
        }
        out.push({ t: performance.now() - t0, op, y, boxes, drawn, still });
      }
      return out;
    }, [how, press]);
    const opening = await sample("[data-af-studio-open]");
    const seen = opening.filter((f) => f.op > 0.01);
    const ups = seen.slice(1).map((f, n) => f.op - seen[n].op);
    const fading = seen.filter((f) => f.op < 0.98).length;
    check(seen.length > 0 && seen[0].drawn && seen[0].boxes.indexOf("none") < 0, say + ": it shows only once it is drawn, with its preview in it");
    // One frame dropped by a busy machine doubles a step, so up to 0.35;
    // a fade that jumps shows steps of half or more.
    check(ups.every((d) => d > -0.01 && d < 0.35) && fading >= 6 && seen[seen.length - 1].op > 0.99, say + ": it fades in over several frames, a little more each frame (" + fading + " frames, largest step " + Math.max(0, ...ups).toFixed(2) + ")");
    const ys = seen.map((f) => f.y);
    check(ys.every((v, n) => n === 0 || v <= ys[n - 1] + 0.01) && Math.max(...ys) <= 9 && Math.abs(ys[ys.length - 1]) < 0.01, say + ": it slides up a few pixels into place (" + ys.slice(0, 4).map((v) => v.toFixed(1)).join(" ") + ")");
    // No frame is held up while it fades: work done as it shows makes the
    // fade jump, however smooth its timing is.
    const moving = seen.filter((f) => f.op < 0.99);
    const gaps = moving.slice(1).map((f, n) => f.t - moving[n].t);
    // Up to 50 ms, three frames, since the machine running the checks is
    // shared and its own work can hold one frame. With the processor slowed
    // four times on the phone size, up to 64 ms, which is 16 ms on the
    // machine itself.
    const most = size.touch ? 64 : 50;
    check(gaps.every((g) => g < most), say + ": no frame is held up while it fades in (longest " + Math.round(Math.max(0, ...gaps)) + " ms)");
    // Within a pixel, since a box moved by a part of a pixel rounds either
    // way at some UI Scales.
    const nums = (b) => b.split(/[ ,]/).map(Number);
    const moved = seen.filter((f) => nums(f.boxes).some((v, n) => Math.abs(v - nums(seen[0].boxes)[n]) > 1)).length;
    check(moved === 0, say + ": nothing inside it moves or changes size while it fades in (" + moved + " frames differ)");
    check(opening.every((f) => f.still), say + ": the drawer under it does not move");
    await page.waitForTimeout(300);
    const closing = await sample('[data-af-ws="close"]');
    const fall = closing.filter((f) => !f.gone);
    const downs = fall.slice(1).map((f, n) => fall[n].op - f.op);
    const gone = closing.find((f) => f.gone);
    check(downs.every((d) => d > -0.01 && d < 0.3) && fall.filter((f) => f.op > 0.02 && f.op < 0.98).length >= 4, say + ": it fades out over several frames (" + fall.length + " frames)");
    check(!!gone && gone.t < 320, say + ": closing is quicker than opening, gone in " + (gone ? Math.round(gone.t) : "never") + " ms");
    check(closing.every((f) => f.still), say + ": the drawer under it does not move as it closes");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // Reduce motion: shown and taken away at once.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__settings.reduceMotion = true; });
    await page.click('.af-tab[data-tab="studio"]');
    await page.waitForTimeout(200);
    const first = await page.evaluate(async () => {
      document.querySelector("[data-af-studio-open]").click();
      await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => requestAnimationFrame(r));
      const b = document.querySelector("[data-af-ws]");
      return b ? Number(getComputedStyle(b).opacity) : -1;
    });
    check(first === 1, "with Reduce motion, it shows at once (" + first + ")");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("quick shortcuts")) {
  console.log("Quick shortcuts in the drawer's Studio tab make a file in one tap");
  for (const size of SIZES) {
    const say = size.name;
    // Nothing saved and nothing played: both wait, with the reason.
    {
      const { context, page, errors } = await open(THEMES[0], size);
      await page.click('.af-tab[data-tab="studio"]');
      await page.waitForTimeout(500);
      const q = await page.evaluate(() => ({
        audio: !!document.querySelector("[data-af-quickaudio]"), video: !!document.querySelector("[data-af-quickvideo]"),
        off: document.querySelector("[data-af-quickaudio]").disabled && document.querySelector("[data-af-quickvideo]").disabled,
        line: document.querySelector("[data-af-quickfor]").textContent,
        mains: document.querySelectorAll('[data-af-card="studio-summary"] .af-primary').length,
      }));
      check(q.audio && q.video && q.mains === 1, say + ": the tab has Open the Studio as its one main button, and Quick shortcuts with Download audio and Make a video");
      check(q.off && /Play a message first, then it can be downloaded here\./.test(q.line), say + ": with nothing saved, both wait, and say why (" + q.line + ")");
      const mp3 = await page.evaluate(() => {
        const a = document.querySelector("[data-af-quick] a[data-af-quickmp3]");
        return a ? { href: a.getAttribute("href"), shown: !!a.offsetParent, line: a.closest(".af-hint, p, div").textContent } : null;
      });
      check(!!mp3 && mp3.shown && /docs\/studio\.md#getting-an-mp3$/.test(mp3.href) && /Download audio saves a WAV\./.test(mp3.line), say + ": under the buttons, a line says it is a WAV and links to Getting an MP3 (" + JSON.stringify(mp3) + ")");
      const m = await page.evaluate(MEASURE, size.touch);
      check(!m.overflow.length && !m.small.length, say + ": the tab fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
    // A performance played: each makes its file.
    let clips = null;
    {
      const { context, page, errors } = await open(THEMES[0], size);
      await page.evaluate(() => { window.__clipMs = 300; window.__wav = [0.05, 0.25]; });
      await pressMessage(page);
      await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 10000 });
      await page.waitForTimeout(600);
      clips = await page.evaluate(() => window.__clips || {});
      await page.click('.af-tab[data-tab="studio"]');
      await page.waitForTimeout(400);
      check(/which is loaded/.test(await page.textContent("[data-af-quickfor]")), say + ": with a performance loaded, it says it is for that one");
      const dl = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
      await page.click("[data-af-quickaudio]");
      const f = await dl;
      check(!!f && /\.wav$/.test(f.suggestedFilename()), say + ": Download audio saves the audio (" + (f && f.suggestedFilename()) + ")");
      await page.click("[data-af-quickvideo]");
      await page.waitForFunction(() => /Stop the video/.test(document.querySelector("[data-af-quickvideo]").textContent || ""), null, { timeout: 15000 }).catch(() => {});
      const t1 = await page.textContent("[data-af-quicksaid]");
      await page.waitForTimeout(1200);
      const t2 = await page.textContent("[data-af-quicksaid]");
      check(/Stop the video/.test(await page.textContent("[data-af-quickvideo]")) && /Making the video/.test(t2) && t1 !== t2, say + ": Make a video makes it in the tab, with a count that moves and a Stop (" + t2 + ")");
      await page.click("[data-af-quickvideo]");
      await page.waitForTimeout(600);
      check(/Make a video/.test(await page.textContent("[data-af-quickvideo]")), say + ": and Stop stops it");
      check(!(await page.locator("[data-af-ws]").count()), say + ": the Studio was not opened for it");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
    // Nothing loaded, with a saved performance in this chat: it is used,
    // and the line says so.
    {
      const { context, page, errors } = await open(THEMES[0], size, 1, `(() => {
        window.__clips = ${JSON.stringify(clips)};
        window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.now() - 3 * 60000, lines: 3, first: "The quay was empty but for the ferry." }];
        window.__wav = [0.05, 0.25];
      })()`);
      await page.click('.af-tab[data-tab="studio"]');
      await page.waitForTimeout(700);
      const line = await page.textContent("[data-af-quickfor]");
      check(/For: the latest performance in this chat, 3 minutes ago\./.test(line) && (await page.isVisible("[data-af-quickpick]")), say + ": with nothing loaded, it uses the newest saved one and says so, with a way to pick another (" + line + ")");
      const dl = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
      await page.click("[data-af-quickaudio]");
      const f = await dl;
      check(!!f && /Ysolde/.test(f.suggestedFilename()), say + ": and Download audio saves that one (" + (f && f.suggestedFilename()) + ")");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("account read fails")) {
  console.log("When the account's settings cannot be read, nothing is saved over them, the reader is told once, and it asks again");
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__loadFails = 1; });
  await page.waitForTimeout(600);
  // A change made before the account answers is not saved to it.
  await page.click('.af-tab[data-tab="settings"]');
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
  await page.waitForTimeout(800);
  const early = await page.evaluate(() => ({ saves: window.__saves || 0, told: (window.__sent || []).filter((m) => m.type === "notify" && /could not read your settings/.test(m.text)).length }));
  check(early.saves === 0, "nothing is saved to the account while it cannot be read (" + early.saves + " saves)");
  check(early.told === 1, "the reader is told once (" + early.told + ")");
  await page.waitForTimeout(10500);
  check((await page.evaluate(() => window.__loadAsks || 0)) >= 2, "it asks again after 10 seconds");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("error handling")) {
  console.log("A failure is said plainly, nothing is left over the page, and every wait shows a number that moves");
  // Audio the browser cannot read counts as a part that did not play.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__badAudio = true; });
    await pressMessage(page);
    await page.waitForFunction(() => /Finished/.test(document.querySelector(".af").textContent || ""), null, { timeout: 15000 }).catch(() => {});
    const log = await page.evaluate(() => document.querySelector(".af").textContent || "");
    check(/did not play/.test(log), "audio that cannot be read counts as a part that did not play");
    const said = await page.evaluate(() => (window.__sent || []).some((m) => m.type === "notify" && /the browser could not read the audio Lumiverse sent/.test(m.text)) || /the browser could not read the audio Lumiverse sent/.test(document.body.textContent || ""));
    check(said, "and it says why, with the way to fix it");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A line still being made shows the seconds it has taken.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__synthMs = 2600; window.__clipMs = 200; });
    await pressMessage(page);
    await page.waitForTimeout(1200);
    const a = await page.evaluate(() => (document.querySelector(".af").textContent || "").match(/Getting line \d+ from [^,]*, \d+ s/));
    await page.waitForTimeout(1100);
    const b = await page.evaluate(() => (document.querySelector(".af").textContent || "").match(/Getting line \d+ from [^,]*, \d+ s/));
    check(!!a && !!b && a[0] !== b[0], "a line still being made says so, with seconds that move (" + (a && a[0]) + " then " + (b && b[0]) + ")");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // The preview's sound held back by the browser: it says so.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1]);
    await page.evaluate(() => { window.__wav = [0.1, 0.4]; window.__clipMs = 200; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(1200);
    await openWs(page);
    await page.evaluate(() => {
      const AC = window.AudioContext || window.webkitAudioContext;
      AC.prototype.resume = function () { return new Promise(() => {}); };
      Object.defineProperty(AC.prototype, "state", { configurable: true, get: () => "suspended" });
    });
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(2200);
    const said = await page.textContent('[data-af-studio="said"]');
    check(/could not start its sound/.test(said) && /Play the preview/.test(await page.textContent('[data-af-studio="play"]')), "a preview whose sound the browser holds back ends, and says so (" + said + ")");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A Studio that cannot be drawn leaves nothing over the page.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => {
      const real = document.createElement.bind(document);
      document.createElement = (t, o) => { if (window.__breakCanvas && String(t).toLowerCase() === "canvas") throw new Error("no canvas here"); return real(t, o); };
    });
    await page.click('.af-tab[data-tab="studio"]');
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__breakCanvas = true; });
    await page.click("[data-af-studio-open]");
    await page.waitForTimeout(600);
    const left = await page.evaluate(() => ({ ws: !!document.querySelector("[data-af-ws]"), dim: !!document.querySelector("[data-af-ws-dim]"), mounts: window.__appMounts || 0, told: (window.__sent || []).some((m) => m.type === "notify" && /The Studio could not be opened/.test(m.text)) }));
    check(!left.ws && !left.dim && left.mounts === 0 && left.told, "a Studio that cannot be drawn leaves nothing over the page, and says so (" + JSON.stringify(left) + ")");
    await page.evaluate(() => { window.__breakCanvas = false; });
    check(await page.evaluate(() => { const b = document.querySelector('.af-tab[data-tab="stage"]'); const r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b; }), "and the drawer can still be pressed");
    await context.close();
  }
}

if (section("saved in step")) {
  console.log("Saved audio stays in step with the kept audio: Clear empties it at once, and audio that is gone is said plainly");
  for (const size of SIZES) {
    const say = size.name;
    {
      const { context, page, errors } = await open(THEMES[0], size);
      await page.evaluate(() => {
        window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.now() - 60000, lines: 3, first: "The quay was empty but for the ferry." }];
        window.__clipMs = 200;
        window.__wav = [0.05, 0.25];
      });
      await pressMessage(page);
      await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 10000 });
      await page.waitForTimeout(500);
      await openWs(page);
      await wsSec(page, "Saved audio");
      await page.waitForTimeout(500);
      check((await page.locator("[data-af-saved-row]").count()) === 1, say + ": the saved script is listed");
      await toTab(page, "settings");
      await page.waitForTimeout(300);
      await page.locator(".af-btn", { hasText: "Clear saved audio" }).first().click();
      await page.waitForTimeout(500);
      const asked = await page.evaluate(() => window.__askedText || "");
      check(/This deletes the saved audio and its 1 entry in Saved audio\./.test(asked) && /There is no undo\./.test(asked), say + ": Clear saved audio says what goes (" + asked + ")");
      // The gallery is read as it is drawn, before the account answers.
      const shown = await page.evaluate(async () => {
        document.querySelector('.af-tab[data-tab="studio"]').click();
        await new Promise((r) => setTimeout(r, 50));
        document.querySelector("[data-af-studio-open]").click();
        for (let n = 0; n < 40 && !document.querySelector("[data-af-ws] .af-ws-picker select"); n++) await new Promise((r) => setTimeout(r, 10));
        const sel = document.querySelector("[data-af-ws] .af-ws-picker select");
        sel.value = "saved";
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        return document.querySelectorAll("[data-af-saved-row]").length;
      });
      check(shown === 0, say + ": after Clear saved audio, Saved audio is empty at once (" + shown + " shown)");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
    {
      // A saved script with no kept audio left for any of its lines.
      const { context, page, errors } = await open(THEMES[0], size, 1, () => {
        window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.now() - 60000, lines: 3, first: "The quay was empty but for the ferry." }];
        window.__clips = {};
      });
      await page.waitForTimeout(600);
      await openWs(page);
      await wsSec(page, "Saved audio");
      await page.waitForFunction(() => !!document.querySelector("[data-af-savedgone]"), null, { timeout: 8000 }).catch(() => {});
      const gone = await page.evaluate(() => {
        const g = document.querySelector("[data-af-savedgone]");
        return { text: g ? g.textContent : "", again: !!document.querySelector("[data-af-savedagain]"), remove: !!document.querySelector("[data-af-savedremove]") };
      });
      check(/The audio for this is gone\./.test(gone.text) && gone.again && gone.remove, say + ": an entry whose audio is gone says so, with Make it again and Remove it");
      await page.click("[data-af-saved-row] [data-af-saved-play]");
      await page.waitForTimeout(800);
      check(/The audio for this is gone/.test(await page.textContent("[data-af-saved-row]")), say + ": and Play says the same");
      await page.click("[data-af-savedremove]");
      await page.waitForTimeout(500);
      check((await page.locator("[data-af-saved-row]").count()) === 0, say + ": Remove it takes it out");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("timeline taps")) {
  console.log("Every block on the timeline answers a tap or a click, at every UI Scale");
  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom));
    const say = size.name + " at " + zoom;
    await openWs(page);
    await page.waitForTimeout(600);
    const n = await page.locator(".af-ws-part").count();
    const missed = [];
    for (let k = 0; k < n; k++) {
      const b = page.locator(".af-ws-part").nth(k);
      const box = await b.boundingBox();
      if (!box) { missed.push(k + 1 + " has no box"); continue; }
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (size.touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
      await page.waitForTimeout(150);
      const on = await page.evaluate((k) => {
        const b = document.querySelectorAll(".af-ws-part")[k];
        return b && b.getAttribute("aria-current") === "true";
      }, k);
      if (!on) missed.push(k + 1);
    }
    check(n >= 8 && !missed.length, say + ": a tap on each of the " + n + " blocks goes to that part. Missed: " + missed.join(", "));
    const hit = await page.evaluate(() => [...document.querySelectorAll(".af-ws-part")].map((b) => b.getBoundingClientRect().height));
    if (zoom === 1) check(hit.every((h) => h >= 32), say + ": each block is at least 32 pixels tall (" + Math.round(Math.min(...hit)) + ")");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("phone fixes")) {
  console.log("On a phone: mood chips show their names, Undo changes nothing on screen but what it undoes");
  for (const width of [360, 390]) {
    const { context, page, errors } = await open(THEMES[0], { name: "phone", width, height: 800, touch: true }, 1, () => {
      const one = (id, name, kind, color) => ({ id, name, kind, color, fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] });
      window.__settings.videoBacks = [one("main", "Main", "dark", ""), one("b2", "Dock", "color", "#2040c0")];
      window.__settings.videoBackPick = "main";
    });
    await openWs(page);
    await wsSec(page, "Background");
    await page.selectOption('[data-af-row="backList"] select', "b2").catch(() => {});
    await page.waitForTimeout(400);
    const chips = await page.evaluate(() => [...document.querySelectorAll("[data-af-backmood]")].map((b) => ({ name: b.textContent, cut: b.scrollWidth > b.clientWidth + 1, h: b.getBoundingClientRect().height })));
    check(chips.length >= 8 && chips.every((c) => !c.cut && c.name.length > 2 && c.h >= 32), width + " px: every mood chip shows its whole name and is at least 32 pixels tall (" + chips.filter((c) => c.cut).map((c) => c.name).join(", ") + ")");
    check(!errors.length, width + " px: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // Undo: the part on screen stays, its rows do not move or vanish, and the
  // scroll stays.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await wsSec(page, "Shape and words");
    await page.evaluate(() => (document.querySelector("[data-af-ws-panel]").scrollTop = 160));
    await page.selectOption('[data-af-section="shape"] select >> nth=0', "square");
    await page.waitForTimeout(800);
    const frames = await page.evaluate(async () => {
      const panel = document.querySelector("[data-af-ws-panel]");
      const read = () => {
        // Within the panel, since the preview above it changes shape with
        // what is undone.
        const p0 = panel.getBoundingClientRect().top;
        const rows = [...panel.querySelectorAll("[data-af-row]")].slice(0, 8).map((r) => { const b = r.getBoundingClientRect(); return Math.round(b.top - p0) + ":" + Math.round(b.height); });
        const top = document.querySelector(".af-ws-top").getBoundingClientRect().height;
        return { rows: rows.join(" "), n: rows.length, scroll: panel.scrollTop, top, canvas: !!document.querySelector("[data-af-videopreview]") };
      };
      const out = [read()];
      document.querySelector('[data-af-ws="undo"]').click();
      const t0 = performance.now();
      while (performance.now() - t0 < 500) {
        await new Promise((r) => requestAnimationFrame(r));
        out.push(read());
      }
      return out;
    });
    const same = frames.every((f) => f.rows === frames[0].rows && f.n === frames[0].n && Math.abs(f.scroll - frames[0].scroll) < 1 && f.canvas);
    check(same, size.name + ": Undo keeps every row where it was, and the scroll, on every frame (" + new Set(frames.map((f) => f.rows)).size + " layouts, scroll " + frames[0].scroll + " to " + frames[frames.length - 1].scroll + ")");
    check(await page.evaluate(() => window.__settings.videoShape === "wide"), size.name + ": and it undoes the change");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("templates")) {
  console.log("Templates: each drawn and different, tried on the preview, used as one Undo step, and readable");
  const OUT = process.env.UI_TEMPLATES || "";
  const { writeFileSync, mkdirSync } = await import("node:fs");
  if (OUT) mkdirSync(OUT, { recursive: true });
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForFunction(() => [...document.querySelectorAll("[data-af-tpl] img")].every((i) => i.getAttribute("src")), null, { timeout: 30000 }).catch(() => {});
    const thumbs = await page.evaluate(() => [...document.querySelectorAll("[data-af-tpl] img")].map((i) => i.getAttribute("src") || ""));
    check(thumbs.length >= 8 && thumbs.length <= 100 && thumbs.every(Boolean), size.name + ": there are 8 to 100 templates, each with a picture drawn (" + thumbs.length + ")");
    check(new Set(thumbs).size === thumbs.length, size.name + ": no two pictures are the same");
    // Each one tried on the preview, at the same moment: readable words.
    const ids = await page.evaluate(() => [...document.querySelectorAll("[data-af-tpl]")].map((b) => b.getAttribute("data-af-tpl")));
    await page.evaluate(() => { const r = document.querySelector("[data-af-scrub] input"); r.step = "any"; });
    const low = [];
    for (const id of ids) {
      await page.click('[data-af-tpl="' + id + '"]');
      await page.waitForTimeout(700);
      const got = await page.evaluate(async () => {
        const r = document.querySelector("[data-af-scrub] input");
        r.value = "9.0"; // well inside a line, so a slow transition through black is not read as the words
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const g = c.getContext("2d");
        // The words' band: the rows around the line, and the background
        // read from the frame's far corners of that band.
        const H = c.height, W = c.width;
        const d = g.getImageData(0, 0, W, H).data;
        const lum = (i) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); };
        // The background, from the middle row at the left and right edges
        // of the middle half.
        const bgs = [];
        for (let y = Math.floor(H * 0.35); y < H * 0.75; y += 4) for (const x of [Math.floor(W * 0.08), Math.floor(W * 0.92)]) bgs.push(lum((y * W + x) * 4));
        const bg = bgs.sort((a, b) => a - b)[Math.floor(bgs.length / 2)];
        // The words: the pixels with the most contrast against it in the
        // middle band. Contrast, not distance: on a middle tone, the white
        // letter on a picture is further from the background than dark
        // words are, but reads less well.
        const vals = [];
        for (let y = Math.floor(H * 0.35); y < H * 0.85; y += 2) for (let x = Math.floor(W * 0.2); x < W * 0.8; x += 2) vals.push(lum((y * W + x) * 4));
        const ratioOf = (v) => (Math.max(v, bg) + 0.05) / (Math.min(v, bg) + 0.05);
        vals.sort((a, b) => ratioOf(b) - ratioOf(a));
        const ink = vals[Math.floor(vals.length * 0.002)];
        const hi = Math.max(ink, bg), lo = Math.min(ink, bg);
        return { ratio: (hi + 0.05) / (lo + 0.05), png: c.toDataURL("image/png").split(",")[1] };
      });
      if (got.ratio < 4.5) low.push(id + " " + got.ratio.toFixed(1));
      if (OUT && size.name === "laptop") writeFileSync(OUT + "/" + id + ".png", Buffer.from(got.png, "base64"));
    }
    check(!low.length, size.name + ": the words stand out from the background in every template, 4.5 to 1 or more. Low: " + low.join(", "));
    // Use this template is one Undo step.
    await page.click('[data-af-tpl="neon"]');
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.__confirmNo = false; });
    await page.click("[data-af-tpluse]");
    await page.waitForTimeout(700);
    check(await page.evaluate(() => window.__settings.videoFont === "clean" && window.__settings.videoMove === "zoom" && window.__settings.videoInk === "#7df9ff"), size.name + ": Use this template uses it");
    await page.click('[data-af-ws="undo"]');
    await page.waitForTimeout(700);
    check(await page.evaluate(() => window.__settings.videoFont === "book" && window.__settings.videoMove === "rise"), size.name + ": and one Undo puts the look back");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": Templates fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A tall sheet of every template.
  if (OUT) {
    const { context, page } = await open(THEMES[0], SIZES[1], 1, () => { window.__settings.videoShape = "tall"; });
    await openWs(page);
    await wsSec(page, "Templates");
    const ids = await page.evaluate(() => [...document.querySelectorAll("[data-af-tpl]")].map((b) => b.getAttribute("data-af-tpl")));
    const shots = [];
    for (const id of ids) {
      await page.click('[data-af-tpl="' + id + '"]');
      await page.waitForTimeout(700);
      shots.push(await page.evaluate(async () => {
        const r = document.querySelector("[data-af-scrub] input");
        r.step = "any";
        r.value = "9.6";
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const s = document.createElement("canvas");
        s.width = 270;
        s.height = 480;
        s.getContext("2d").drawImage(c, 0, 0, 270, 480);
        return s.toDataURL("image/png");
      }));
    }
    const sheet = await page.evaluate(async (shots) => {
      const ims = await Promise.all(shots.map((src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = src; })));
      const per = 6, w = 270, h = 480;
      const c = document.createElement("canvas");
      c.width = per * (w + 6);
      c.height = Math.ceil(ims.length / per) * (h + 6);
      const g = c.getContext("2d");
      g.fillStyle = "#808080";
      g.fillRect(0, 0, c.width, c.height);
      ims.forEach((im, n) => g.drawImage(im, (n % per) * (w + 6), Math.floor(n / per) * (h + 6)));
      return c.toDataURL("image/png").split(",")[1];
    }, shots);
    writeFileSync(OUT + "/tall-sheet.png", Buffer.from(sheet, "base64"));
    await context.close();
  }
}

if (section("compare side by side")) {
  console.log("Compare side by side: two to four choices drawn on the preview's frame, used with a tap, one Undo step, nothing saved before");
  // Two backgrounds and two saved looks of their own, so each kind has
  // something to compare.
  const SEED = `
    const bk = (id, name, color, use) => ({ id, name, kind: "color", color, fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use, moods: [], places: [] });
    window.__settings.videoBacks = [bk("main", "Ember", "#5a1d1d", "match"), bk("sea", "Harbor", "#1d4e89", "hand")];
    window.__settings.videoBackPick = "main";
    window.__settings.videoLooks = [
      { id: "lk1", name: "Pale paper", look: { videoFont: "type", videoInk: "#3b2a1a", videoBox: true, videoBoxColor: "#f3ead8", videoBoxClear: 0 } },
      { id: "lk2", name: "Night glass", look: { videoFont: "clean", videoInk: "#9ad7ff", videoBox: false } },
    ];
  `;
  const KINDS = [
    { id: "fonts", sec: "Shape and words" },
    { id: "templates", sec: "Templates" },
    { id: "looks", sec: "Saved looks" },
    { id: "backs", sec: "Background" },
  ];
  // Opens one kind's Compare side by side and waits for every picture.
  const openCmp = async (page, k) => {
    await wsSec(page, k.sec);
    // The list of templates draws its own pictures first.
    if (k.id === "templates") await page.waitForFunction(() => [...document.querySelectorAll("[data-af-tpl] img")].every((i) => i.getAttribute("src")), null, { timeout: 60000 }).catch(() => {});
    await page.click('[data-af-compare-open="' + k.id + '"]');
    await page.waitForFunction((id) => {
      const imgs = [...document.querySelectorAll('[data-af-compare="' + id + '"] .af-cmp-pic img')];
      return imgs.length >= 2 && imgs.every((i) => i.hasAttribute("data-ready") && i.complete && i.naturalWidth);
    }, k.id, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);
  };
  // How many pixels of each pair of pictures differ clearly, read from
  // the pictures as drawn.
  const differ = (page, id) => page.evaluate((id) => {
    const imgs = [...document.querySelectorAll('[data-af-compare="' + id + '"] .af-cmp-pic img')];
    const data = imgs.map((im) => {
      const c = document.createElement("canvas");
      c.width = im.naturalWidth || 1;
      c.height = im.naturalHeight || 1;
      const g = c.getContext("2d");
      g.drawImage(im, 0, 0);
      return g.getImageData(0, 0, c.width, c.height).data;
    });
    const out = [];
    for (let i = 0; i < data.length; i++)
      for (let j = i + 1; j < data.length; j++) {
        let n = 0;
        const a = data[i], b = data[j];
        if (a.length !== b.length) { out.push(1e9); continue; }
        for (let p = 0; p < a.length; p += 4) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 40) n++;
        out.push(n);
      }
    return out;
  }, id);
  const tiles = (page, id) => page.evaluate((id) => [...document.querySelectorAll('[data-af-compare="' + id + '"] [data-af-cmptile]')].map((t) => ({ id: t.getAttribute("data-af-cmptile"), on: t.getAttribute("aria-current") === "true", said: t.querySelector(".af-cmp-said").textContent })), id);
  const saves = (page) => page.evaluate(() => window.__saves || 0);
  const pick = (page, id, slot, value) => page.selectOption('[data-af-compare="' + id + '"] [data-af-cmppick="' + slot + '"]', value);
  const tap = async (page, id, choice, touch) => {
    const sel = '[data-af-compare="' + id + '"] [data-af-cmptile="' + choice + '"]';
    const there = await page.evaluate((sel) => {
      const t = document.querySelector(sel);
      if (t) t.scrollIntoView({ block: "center" });
      return !!t;
    }, sel);
    if (!there) return check(false, "the picture of " + choice + " is there to press, in " + id);
    await page.waitForTimeout(150);
    const t = page.locator(sel);
    if (touch) await t.tap({ timeout: 8000 }); else await t.click({ timeout: 8000 });
    await page.waitForTimeout(900);
  };
  const undo = async (page) => {
    // With nothing to undo the button is off, and the check after it says so.
    if (await page.locator('[data-af-ws="undo"]').isDisabled()) return;
    await page.click('[data-af-ws="undo"]');
    await page.waitForTimeout(900);
  };

  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, SEED);
    await openWs(page);
    await page.waitForTimeout(400);

    // Fonts: four pictures, the one in use marked, nothing saved until a tap.
    const s0 = await saves(page);
    await openCmp(page, KINDS[0]);
    let t = await tiles(page, "fonts");
    check(t.map((x) => x.id).join(",") === "book,clean,type,round" && t[0].on && t[0].said === "In use" && t.slice(1).every((x) => !x.on && x.said === "Use it"), where + ": Compare side by side shows four fonts, the one in use first and marked (" + JSON.stringify(t) + ")");
    const fd = await differ(page, "fonts");
    // Book, Clean and Typewriter: serif, sans and mono, in any browser.
    check(fd[0] > 30 && fd[1] > 30 && fd[3] > 30, where + ": the pictures of Book, Clean and Typewriter are drawn differently (" + fd.join(", ") + " pixels differ)");
    await pick(page, "fonts", 3, "theme");
    await page.waitForTimeout(600);
    t = await tiles(page, "fonts");
    check(t[3].id === "theme", where + ": a picture's dropdown changes which font it shows");
    check((await saves(page)) === s0 && (await page.evaluate(() => window.__settings.videoFont)) === "book", where + ": opening it and picking what to compare saves nothing");
    await tap(page, "fonts", "type", size.touch);
    check((await page.evaluate(() => window.__settings.videoFont)) === "type" && (await page.evaluate(() => document.querySelector('[data-af-fontpick="videoFont"]').value)) === "type", where + ": a tap on Typewriter uses it, and the Font dropdown says so");
    t = await tiles(page, "fonts");
    check(t.length === 4 && (t.find((x) => x.id === "type") || {}).on && !(t.find((x) => x.id === "book") || {}).on, where + ": the part is drawn again, still open, with Typewriter marked");
    await undo(page);
    check((await page.evaluate(() => window.__settings.videoFont)) === "book", where + ": one Undo puts Book back");

    // Motion: a picture added fades in and slides, with no zoom.
    await page.click('[data-af-compare="fonts"] [data-af-cmpcount] [data-v="3"]');
    await page.waitForTimeout(500);
    await page.click('[data-af-compare="fonts"] [data-af-cmpcount] [data-v="4"]');
    const move = await page.evaluate(() => {
      const s = [...document.querySelectorAll('[data-af-compare="fonts"] .af-cmp-slot')].pop();
      const a = s.getAnimations()[0];
      const frames = a && a.effect ? a.effect.getKeyframes() : [];
      return { n: document.querySelectorAll('[data-af-compare="fonts"] .af-cmp-slot').length, frames: frames.map((f) => [f.opacity, f.transform]) };
    });
    check(move.n === 4 && move.frames.length === 2 && String(move.frames[0][0]) === "0" && /translateY\(4px\)/.test(move.frames[0][1]) && !/scale/.test(JSON.stringify(move.frames)), where + ": a picture added fades in and slides 4 px, with no zoom (" + JSON.stringify(move) + ")");
    await page.waitForTimeout(800);

    // Templates: a tap tries it, and leaving Templates puts the look back.
    const s1 = await saves(page);
    await openCmp(page, KINDS[1]);
    const td = await differ(page, "templates");
    check(td.length === 6 && td.every((n) => n > 200), where + ": each template's picture is drawn differently (" + td.join(", ") + ")");
    await pick(page, "templates", 1, "neon");
    await page.waitForTimeout(700);
    await tap(page, "templates", "neon", size.touch);
    t = await tiles(page, "templates");
    check((t.find((x) => x.id === "neon") || {}).on && (t.find((x) => x.id === "neon") || {}).said === "Trying", where + ": a tap on a template tries it, and its picture says Trying");
    check(await page.evaluate(() => !document.querySelector("[data-af-cmpacts]").hidden), where + ": Use this template shows under the pictures");
    check((await page.evaluate(() => window.__settings.videoFont)) === "book", where + ": a template being tried is not saved");
    await wsSec(page, "Shape and words");
    check((await page.evaluate(() => document.querySelector('[data-af-fontpick="videoFont"]').value)) === "book", where + ": leaving Templates puts the look back");
    // Tried again, then used from under the pictures: one Undo step.
    await wsSec(page, "Templates");
    await page.waitForTimeout(600);
    await tap(page, "templates", "neon", size.touch);
    await page.click("[data-af-cmpback]", { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
    t = await tiles(page, "templates");
    check(t.every((x) => x.said !== "Trying") && (await page.evaluate(() => document.querySelector("[data-af-cmpacts]").hidden)), where + ": Go back to my look under the pictures stops trying it");
    await tap(page, "templates", "neon", size.touch);
    await page.click("[data-af-cmpuse]", { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(900);
    check((await page.evaluate(() => window.__settings.videoFont)) === "clean" && (await saves(page)) > s1, where + ": Use this template under the pictures uses it");
    await undo(page);
    check((await page.evaluate(() => window.__settings.videoFont)) === "book", where + ": and one Undo puts the look back");

    // Saved looks.
    await openCmp(page, KINDS[2]);
    t = await tiles(page, "looks");
    check(t.length === 2 && t.every((x) => !x.on), where + ": two saved looks are compared, neither in use");
    const ld = await differ(page, "looks");
    check(ld[0] > 200, where + ": the two looks are drawn differently (" + ld[0] + ")");
    await tap(page, "looks", "lk1", size.touch);
    check(await page.evaluate(() => window.__settings.videoFont === "type" && window.__settings.videoBox === true), where + ": a tap uses the saved look");
    check(((await tiles(page, "looks")).find((x) => x.id === "lk1") || {}).on, where + ": and marks it In use");
    await undo(page);
    check(await page.evaluate(() => window.__settings.videoFont === "book" && window.__settings.videoBox !== true), where + ": one Undo puts the look before it back");

    // Backgrounds from the list.
    await openCmp(page, KINDS[3]);
    t = await tiles(page, "backs");
    check(t.length === 2 && t[0].id === "main" && t[0].on, where + ": the backgrounds are compared, the one for every other scene marked");
    const bd = await differ(page, "backs");
    check(bd[0] > 1000, where + ": the two backgrounds are drawn differently (" + bd[0] + ")");
    await tap(page, "backs", "sea", size.touch);
    check((await page.evaluate(() => window.__settings.videoBackPick)) === "sea" && (await page.evaluate(() => document.querySelector("[data-af-backpick]").value)) === "sea", where + ": a tap uses it for every scene nothing else is for, and picks it under Background to change");
    await undo(page);
    check((await page.evaluate(() => window.__settings.videoBackPick)) === "main", where + ": one Undo puts the one before back");
    // Stop comparing closes it.
    const s2 = await saves(page);
    check((await page.textContent('[data-af-compare-open="backs"]')).trim() === "Stop comparing", where + ": while it is open, its button says Stop comparing");
    await page.click('[data-af-compare-open="backs"]');
    await page.waitForTimeout(600);
    check(await page.evaluate(() => document.querySelector('[data-af-compare="backs"] > .af-sub').hidden), where + ": Stop comparing closes it");
    check((await saves(page)) === s2, where + ": closing it saves nothing");

    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // It fits a phone and a laptop at each UI Scale step, with every kind open.
  for (const size of SIZES) {
    for (const z of [1, 1.25, 0.85]) {
      const where = size.name + " at " + z;
      const { context, page, errors } = await open(THEMES[0], size, z, SEED + scale(z) + ";");
      await openWs(page);
      await page.waitForTimeout(400);
      const bad = [];
      for (const k of KINDS) {
        await openCmp(page, k);
        // Tap targets are measured at full size and larger. At 85% every
        // button in the Studio is smaller, by the reader's own choice.
        const m = await page.evaluate(MEASURE, size.touch && z >= 1);
        for (const x of m.overflow.concat(m.small)) bad.push(k.id + ": " + x);
        // Two columns in the tools panel, and no picture wider than it.
        const g = await page.evaluate((id) => {
          const panel = document.querySelector("[data-af-ws-panel]").getBoundingClientRect();
          const ts = [...document.querySelectorAll('[data-af-compare="' + id + '"] .af-cmp-slot')].map((s) => s.getBoundingClientRect());
          return { cols: new Set(ts.map((r) => Math.round(r.left))).size, inside: ts.every((r) => r.left >= panel.left - 1 && r.right <= panel.right + 1), n: ts.length };
        }, k.id);
        if (!g.inside || (g.n >= 2 && g.cols < 2)) bad.push(k.id + ": " + JSON.stringify(g));
        const scrolls = await page.evaluate((id) => {
          const box = document.querySelector('[data-af-compare="' + id + '"] .af-cmp-grid');
          box.scrollTop = 1e6;
          return box.scrollTop;
        }, k.id);
        if (scrolls !== 0) bad.push(k.id + ": the pictures scroll");
      }
      check(!bad.length, where + ": every Compare side by side fits, in two columns, with tap targets 32 px or more at full size and larger. " + bad.slice(0, 3).join("; "));
      check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }

  // Where the pictures have room, such as a narrow window with the tools
  // under the preview, they sit in one row.
  {
    const size = { name: "narrow window", width: 620, height: 900, touch: false };
    const { context, page, errors } = await open(THEMES[0], size, 1, SEED);
    await openWs(page);
    await page.waitForTimeout(400);
    await openCmp(page, KINDS[0]);
    const row = await page.evaluate(() => {
      const ts = [...document.querySelectorAll('[data-af-compare="fonts"] .af-cmp-slot')].map((s) => s.getBoundingClientRect());
      return { n: ts.length, tops: new Set(ts.map((r) => Math.round(r.top))).size };
    });
    check(row.n === 4 && row.tops === 1, "in a narrow window, the four pictures sit in one row (" + JSON.stringify(row) + ")");
    const m = await page.evaluate(MEASURE, false);
    check(!m.overflow.length, "in a narrow window, nothing runs off the side. " + m.overflow.slice(0, 2).join("; "));
    check(!errors.length, "in a narrow window: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // Reduce motion: the part opens at once, and a picture added does not move.
  {
    const size = SIZES[1];
    const { context, page, errors } = await open(THEMES[0], size, 1, SEED + "window.__settings.reduceMotion = true;");
    await openWs(page);
    await page.waitForTimeout(400);
    await wsSec(page, "Shape and words");
    await page.click('[data-af-compare-open="fonts"]');
    const open1 = await page.evaluate(() => { const b = document.querySelector('[data-af-compare="fonts"] > .af-sub'); return !b.hidden && !b.style.transition && !b.style.height; });
    check(open1, "with Reduce motion, Compare side by side opens at once");
    await page.click('[data-af-compare="fonts"] [data-af-cmpcount] [data-v="3"]');
    await page.waitForTimeout(100);
    await page.click('[data-af-compare="fonts"] [data-af-cmpcount] [data-v="4"]');
    const still = await page.evaluate(() => [...document.querySelectorAll('[data-af-compare="fonts"] .af-cmp-slot')].every((s) => !s.getAnimations().length));
    check(still, "with Reduce motion, a picture added does not move");
    check(!errors.length, "with Reduce motion: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("timeline cuts")) {
  console.log("Parts are cut out and put back on the timeline, and the start and end are trimmed with handles");
  const fs = await import("node:fs");
  const secsOf = (path) => { const b = fs.readFileSync(path); return b.readUInt32LE(40) / (b.readUInt16LE(22) * (b.readUInt16LE(34) / 8)) / b.readUInt32LE(24); };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => { window.__wav = [0.2, 0.8]; window.__clipMs = 200; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    await openWs(page);
    await page.waitForTimeout(1200);
    const len = () => page.evaluate(() => Number(document.querySelector("[data-af-scrub] input").max));
    const grab = async () => {
      const dl = page.waitForEvent("download", { timeout: 20000 }).catch(() => null);
      await page.click('[data-af-studio="dlall"]');
      const f = await dl;
      return f ? secsOf(await f.path()) : 0;
    };
    const L0 = await len();
    const A0 = await grab();
    const n0 = await page.locator(".af-ws-part").count();
    // Cut the second part out.
    const b = page.locator(".af-ws-part").nth(1);
    const box = await b.boundingBox();
    if (size.touch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(200);
    await page.click("[data-af-cut]");
    await page.waitForTimeout(1500);
    const L1 = await len();
    const A1 = await grab();
    check(L1 < L0 - 0.3 && (await page.locator(".af-ws-part").count()) === n0 - 1, size.name + ": Cut it out takes the part out of the video (" + L0.toFixed(2) + " s to " + L1.toFixed(2) + " s)");
    check(A1 < A0 - 0.3 && Math.abs((A0 - A1) - (L0 - L1)) < 0.15, size.name + ": and out of the audio by the same length (" + A0.toFixed(2) + " s to " + A1.toFixed(2) + " s)");
    check((await page.locator("[data-af-cutmark]").count()) === 1, size.name + ": a mark shows where it was");
    await page.click("[data-af-cutmark]");
    await page.waitForTimeout(1500);
    check(Math.abs((await len()) - L0) < 0.05 && (await page.locator(".af-ws-part").count()) === n0, size.name + ": the mark puts it back");
    // Drag the start handle a quarter of the way in, then the end handle.
    const line = await page.locator("[data-af-timeline]").boundingBox();
    const drag = async (sel, dx) => {
      const h = await page.locator(sel).boundingBox();
      const x = h.x + h.width / 2, y = h.y + h.height / 2;
      await page.locator(sel).dispatchEvent("pointerdown", { clientX: x, clientY: y, pointerId: 1, pointerType: size.touch ? "touch" : "mouse", isPrimary: true, button: 0 });
      for (let k = 1; k <= 5; k++) await page.locator(sel).dispatchEvent("pointermove", { clientX: x + (dx * k) / 5, clientY: y, pointerId: 1, pointerType: size.touch ? "touch" : "mouse", isPrimary: true });
      await page.locator(sel).dispatchEvent("pointerup", { clientX: x + dx, clientY: y, pointerId: 1, pointerType: size.touch ? "touch" : "mouse", isPrimary: true });
      await page.waitForTimeout(1500);
    };
    await drag('[data-af-trimh="start"]', line.width * 0.3);
    const L2 = await len();
    check(L2 < L0 - 0.5, size.name + ": dragging the start handle cuts the start (" + L0.toFixed(2) + " s to " + L2.toFixed(2) + " s)");
    await drag('[data-af-trimh="end"]', -line.width * 0.25);
    const L3 = await len();
    check(L3 < L2 - 0.3, size.name + ": dragging the end handle cuts the end (" + L2.toFixed(2) + " s to " + L3.toFixed(2) + " s)");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the timeline's buttons fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("projects")) {
  console.log("Projects: saved as the Studio changes, opened as they were saved, renamed, copied, moved, deleted, and said plainly when their audio is gone");
  for (const size of SIZES) {
    const say = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      // As the backend lists it: the script's own author.
      window.__keptList = [{ key: "k", messageId: "m1", chatId: "chat1", author: "Ysolde Marrow-Kestrel of the Lower Quays", keptAt: Date.now() - 60000, lines: 3, first: "She set the cup down." }];
      window.__clipMs = 200;
      window.__wav = [0.2, 0.8];
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(1200);
    await openWs(page);
    await page.waitForTimeout(800);
    // The frame at one moment, as pixels.
    const frame = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      r.value = "1.2";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => setTimeout(x, 300));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      return Array.from(c.getContext("2d").getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 97 === 0));
    });
    const differ = (a, b) => { let n = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) if (Math.abs(a[i] - b[i]) > 24) n++; return n / Math.max(1, a.length); };
    const useTpl = async (id) => {
      await wsSec(page, "Templates");
      await page.click('[data-af-tpl="' + id + '"]');
      await page.waitForTimeout(400);
      await page.click("[data-af-tpluse]");
      await page.waitForTimeout(400);
    };
    await wsSec(page, "Projects");
    check(/No projects yet/.test(await page.textContent('[data-af="projectsaid"]')), say + ": with none, Projects says so");
    await page.click("[data-af-projectnew]");
    await page.waitForTimeout(800);
    check((await page.textContent("[data-af-ws-name]")) === "Project 1" && /^Project/.test(await page.textContent("[data-af-ws-sub]")), say + ": New project opens it, and its name shows at the top");
    // A change is saved to it on its own.
    const puts0 = await page.evaluate(() => window.__projPuts || 0);
    await useTpl("neon");
    await page.waitForTimeout(1600);
    const saved1 = await page.evaluate(() => ({ puts: window.__projPuts || 0, font: window.__projects.pj1.look.videoFont, key: window.__projects.pj1.keptKey, sub: document.querySelector("[data-af-ws-sub]").textContent }));
    check(saved1.puts > puts0 && saved1.font === "clean" && saved1.key === "k", say + ": a change is saved to the project on its own, with its saved performance (" + JSON.stringify(saved1) + ")");
    check(saved1.sub === "Project, saved", say + ": the top says it is saved, with no notification (" + saved1.sub + ")");
    check(!(await page.evaluate(() => (window.__sent || []).some((m) => m.type === "notify" && /saved/i.test(m.text)))), say + ": saving sends no notification");
    const A = await frame();
    // A second project, from the current look, then changed.
    await wsSec(page, "Projects");
    await page.click("[data-af-projectnew]");
    await page.waitForTimeout(800);
    const from2 = await page.evaluate(() => window.__projects.pj2.look.videoFont);
    check(from2 === "clean", say + ": New project starts from the current look");
    await useTpl("paper");
    await page.waitForTimeout(1600);
    const B = await frame();
    check(differ(A, B) > 0.05, say + ": the two looks draw differently (" + differ(A, B).toFixed(3) + ")");
    // Open the first: the look and the frame come back.
    await wsSec(page, "Projects");
    await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectopen-btn]').click();
    await page.waitForTimeout(1500);
    const A2 = await frame();
    const back = await page.evaluate(() => ({ font: window.__settings.videoFont, name: document.querySelector("[data-af-ws-name]").textContent, two: window.__projects.pj2.look.videoFont }));
    check(back.font === "clean" && back.name === "Project 1", say + ": Open puts its look back (" + JSON.stringify(back) + ")");
    check(differ(A, A2) < 0.01, say + ": and the preview shows the same frame (" + differ(A, A2).toFixed(4) + " differ)");
    check(back.two !== "clean", say + ": the project open before was saved first (" + back.two + ")");
    // Rename, Move to a folder, Duplicate and Delete.
    await wsSec(page, "Projects");
    const more = async (id) => { await page.locator('[data-af-project-row][data-af-id="' + id + '"] [data-af-projectmore]').click(); await page.waitForTimeout(400); };
    await more("pj1");
    await page.fill('[data-af-project-row][data-af-id="pj1"] [data-af-projectrename]', "Harbor at night");
    await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectrename]').dispatchEvent("change");
    await page.waitForTimeout(500);
    check((await page.evaluate(() => window.__projIndex.find((x) => x.id === "pj1").name)) === "Harbor at night" && (await page.textContent("[data-af-ws-name]")) === "Harbor at night", say + ": Rename renames it, and the top follows");
    await page.click("[data-af-projectfolder]");
    await page.waitForTimeout(400);
    await more("pj1");
    await page.evaluate(() => { const s = document.querySelector('[data-af-project-row][data-af-id="pj1"] [data-af-projectmove] select'); s.value = s.options[1].value; s.dispatchEvent(new Event("change", { bubbles: true })); });
    await page.waitForTimeout(600);
    const moved = await page.evaluate(() => ({ folder: window.__projIndex.find((x) => x.id === "pj1").folder, inside: !!document.querySelector('[data-af-savedfolder] [data-af-project-row][data-af-id="pj1"]') }));
    check(!!moved.folder && moved.inside, say + ": Move to a folder puts it in the folder (" + JSON.stringify(moved) + ")");
    await page.locator("[data-af-savedfolder] .af-fold").first().click().catch(() => {});
    await page.waitForTimeout(300);
    if (!(await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectdup]').isVisible())) {
      await page.locator("[data-af-savedfolder] .af-fold").first().click();
      await page.waitForTimeout(400);
    }
    if (!(await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectdup]').isVisible())) await more("pj1");
    await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectdup]').click();
    await page.waitForTimeout(500);
    const dup = await page.evaluate(() => window.__projIndex.map((x) => x.name));
    check(dup.indexOf("Harbor at night copy") >= 0 && (await page.evaluate(() => window.__projects.pj3.look.videoFont)) === "clean", say + ": Duplicate makes a copy with the same recipe (" + dup.join(", ") + ")");
    await page.evaluate(() => { window.__confirmNo = true; window.__asked = 0; });
    await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectdel]').click();
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__asked)) === 1 && (await page.evaluate(() => window.__projIndex.length)) === 3, say + ": Delete asks first, and No keeps it");
    await page.evaluate(() => { window.__confirmNo = false; });
    await page.locator('[data-af-project-row][data-af-id="pj1"] [data-af-projectdel]').click();
    await page.waitForTimeout(500);
    check((await page.evaluate(() => window.__projIndex.map((x) => x.id).join(","))) === "pj2,pj3" && (await page.textContent("[data-af-ws-name]")) !== "Harbor at night", say + ": Yes deletes it, and the project is closed");
    // A project whose saved audio has gone.
    await page.evaluate(() => { window.__keptList = [{ key: "k2", messageId: "m2", chatId: "chat1", author: "Ferryman", keptAt: Date.now() - 30000, lines: 2, first: "The tide does not wait." }]; window.__projects.pj2.keptKey = "k"; });
    await page.locator('[data-af-project-row][data-af-id="pj2"] [data-af-projectopen-btn]').click();
    await page.waitForTimeout(1500);
    const gone = await page.evaluate(() => ({ text: (document.querySelector("[data-af-ws-stage] [data-af-projectgone]") || {}).textContent || "", link: !!document.querySelector("[data-af-ws-stage] [data-af-projectlink]"), font: window.__settings.videoFont }));
    check(/The saved audio this project uses has been deleted\./.test(gone.text) && /cannot be made until the project is linked to a saved performance/.test(gone.text) && gone.link, say + ": a project whose audio is gone says so, with Use another saved performance (" + gone.text + ")");
    check(gone.font === "book", say + ": and the rest of it still opens, with its own look (" + gone.font + ")");
    // A save that fails warns, in plain words.
    await page.evaluate(() => { window.__projFail = true; });
    await useTpl("neon");
    await page.waitForTimeout(1600);
    const failed = await page.evaluate(() => ({ sub: document.querySelector("[data-af-ws-sub]").textContent, told: (window.__sent || []).filter((m) => m.type === "notify" && /could not be saved/.test(m.text)).map((m) => m.text) }));
    check(failed.sub === "Project, not saved" && failed.told.length === 1, say + ": a save that fails warns once, in plain words (" + JSON.stringify(failed) + ")");
    await page.evaluate(() => { window.__projFail = false; });
    await wsSec(page, "Projects");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, say + ": Projects fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("still being written")) {
  console.log("A reply pressed while Lumiverse still writes it waits, plays once it is done, and a second press or Stop lets it go");
  // The message gets a player mount after its text, as Lumiverse draws it.
  const mount = () => {
    const mount = document.createElement("span");
    mount.setAttribute("data-spindle-mount", "message_body_after");
    mount.setAttribute("data-spindle-scope", "message:m1:minimal:body-after");
    mount.style.display = "contents";
    document.querySelector('[data-message-id="m1"] p').after(mount);
  };
  for (const size of SIZES) {
    const say = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, () => { window.__settings.autoplay = false; window.__settings.prepareAhead = false; window.__settings.messagePlayer = true; });
    await page.evaluate(mount);
    await page.waitForTimeout(300);
    const btn = page.locator('#mount [data-af-slot="message"]');
    const press = async () => {
      if (size.touch) await btn.tap();
      else await btn.click();
      await page.waitForTimeout(450);
    };
    const directs = () => page.evaluate(() => window.__sent.filter((m) => m.type === "direct").length);
    const player = () => page.evaluate(() => {
      const box = document.querySelector('[data-af-player][data-af-message="m1"]:not([data-af-closing])');
      if (!box) return null;
      return { text: box.querySelector('[data-af-mp="text"]').textContent, play: box.querySelector('[data-af-mp="play"]').disabled, stop: box.querySelector('[data-af-mp="stop"]').disabled };
    });
    const lit = () => btn.getAttribute("aria-busy");
    await page.evaluate(() => window.__emit("GENERATION_STARTED", { chatId: "chat1", generationId: "g1", targetMessageId: "m1" }));
    await press();
    const waiting = await player();
    check(!!waiting && waiting.text === "Plays when it is done" && waiting.play && !waiting.stop, say + ": pressed while it is written, its player says it plays when it is done (" + JSON.stringify(waiting) + ")");
    check((await directs()) === 0 && (await lit()) === "true", say + ": nothing is read yet, and the button is lit");
    await press();
    check((await player()) === null && (await lit()) === null && (await directs()) === 0, say + ": a second press lets it go and closes the player");
    await press();
    await page.evaluate(() => document.querySelector('[data-af-player][data-af-message="m1"] [data-af-mp="stop"]').click());
    await page.waitForTimeout(450);
    check((await player()) === null && (await directs()) === 0, say + ": Stop on the player lets it go too");
    await press();
    await page.evaluate(() => window.__emit("GENERATION_STOPPED", { chatId: "chat1", generationId: "g1" }));
    await page.waitForTimeout(450);
    check((await player()) === null && (await directs()) === 0, say + ": a reply stopped before it is done is not played, and its player closes");
    await page.evaluate(() => window.__emit("GENERATION_STARTED", { chatId: "chat1", generationId: "g2", targetMessageId: "m1" }));
    await press();
    await page.evaluate(() => window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m1", generationId: "g2" }));
    await page.waitForTimeout(2200);
    check((await page.evaluate(() => window.__sent.some((m) => m.type === "direct" && m.messageId === "m1"))), say + ": once it is done, it plays, with autoplay off");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A message with nothing to read, such as one read before any of it was
  // written, keeps no player.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0], 1, () => { window.__settings.autoplay = false; window.__settings.messagePlayer = true; });
    await page.evaluate(mount);
    await page.evaluate(() => { window.__script = Object.assign({}, SCRIPT, { lines: [] }); });
    await page.waitForTimeout(300);
    await page.locator('#mount [data-af-slot="message"]').tap();
    await page.waitForTimeout(900);
    check((await page.evaluate(() => window.__sent.some((m) => m.type === "direct"))), "a message with nothing to read is still asked about");
    check((await page.evaluate(() => !document.querySelector('[data-af-player]:not([data-af-closing])'))), "a message with nothing to read keeps no player");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("undo kept")) {
  console.log("Undo is kept after the Studio closes and after a reload, a picture taken away is kept until the Studio closes, and a waiting save goes out when the page is hidden");
  // The test page is blank, so it has no storage of its own. A copy in
  // memory stands in for this browser's storage, and lasts through the
  // reload below, which sets Auto Foley up again on the same page.
  const seed = `(() => { const m = {}; Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } } }); })(); window.__settings.videoStickers = [{ id: "k1", x: 0.5, y: 0.5, w: 200, h: 200, rot: 0, layer: "top" }]; window.__videoIndex = [{ id: "vd9", at: Date.now() - 60000, file: "Marrow Lane.webm", keptKey: "" }]; window.__videos = { vd9: { file: "Marrow Lane.webm", keptKey: "", look: { videoFont: "type", videoStickers: [] } } };`;
  for (const size of SIZES) {
    const say = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, seed);
    const undoOn = () => page.evaluate(() => !document.querySelector('[data-af-ws="undo"]').disabled);
    const press = async (what) => {
      await page.evaluate((w) => document.querySelector('[data-af-ws="' + w + '"]').click(), what);
      await page.waitForTimeout(900);
    };
    const state = () => page.evaluate(() => ({ stickers: (window.__settings.videoStickers || []).map((k) => k.id).join(","), font: window.__settings.videoFont, held: ((window.__hold || {}).stickers || []).join(",") }));
    const look = () => page.evaluate(() => JSON.stringify(["videoFont", "videoInk", "videoTitleStyle", "videoBacks", "videoMarks"].map((k) => window.__settings[k])));
    const closeIt = async () => {
      await page.evaluate(() => document.querySelector('[data-af-ws="close"]').click());
      await page.waitForTimeout(1200);
    };
    await openWs(page);
    await wsSec(page, "Projects");
    await page.waitForSelector("[data-af-videoopen]", { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => { window.__asked = 0; });
    await page.click("[data-af-videoopen]");
    await page.waitForTimeout(1200);
    const a = await state();
    const asked = await page.evaluate(() => window.__asked || 0);
    check(asked === 0 && a.stickers === "" && a.font === "type" && a.held === "k1" && (await undoOn()), say + ": a video's look that leaves out a sticker opens at once, and the sticker's picture is held for Undo (" + JSON.stringify(a) + ")");
    await press("undo");
    const b = await state();
    check(b.stickers === "k1" && b.font !== "type", say + ": Undo brings the sticker back with its look (" + JSON.stringify(b) + ")");
    const pic = await page.evaluate(() => (window.__sent || []).filter((m) => m.type === "sticker_put").length);
    check(pic === 0, say + ": no picture is sent again, since it was kept (" + pic + ")");
    // A change with no picture, kept through closing the Studio.
    const look0 = await look();
    await wsSec(page, "Templates");
    await page.click('[data-af-tpl="paper"]');
    await page.waitForTimeout(400);
    await page.click("[data-af-tpluse]");
    await page.waitForTimeout(1200);
    const look1 = await look();
    await closeIt();
    const c = await state();
    check(c.held === "", say + ": closing the Studio saves with no picture held (" + JSON.stringify(c) + ")");
    await openWs(page);
    await page.waitForTimeout(600);
    check(await undoOn(), say + ": after closing and opening the Studio, Undo is still there");
    await press("undo");
    const d = await state();
    check(look1 !== look0 && (await look()) === look0 && d.stickers === "k1", say + ": and it takes back the template (" + JSON.stringify(d) + ")");
    await press("redo");
    // After a reload: the steps are read back from this browser.
    await closeIt();
    await page.evaluate(() => {
      window.__teardown();
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(1200);
    await openWs(page);
    await page.waitForTimeout(600);
    check(await undoOn(), say + ": after a reload, Undo is still there");
    await press("undo");
    check((await look()) === look0, say + ": and it takes back the template");
    // A look changed somewhere else: the steps no longer fit, so they go.
    await closeIt();
    await page.evaluate(() => {
      window.__teardown();
      window.__settings.videoFont = "clean";
      window.__settings.videoInk = "#123456";
      window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
    });
    await page.waitForTimeout(1200);
    await openWs(page);
    await page.waitForTimeout(600);
    check(!(await undoOn()), say + ": after a change made elsewhere, the old steps are not offered");
    // A save still waiting goes out when the page is hidden.
    await wsSec(page, "Templates");
    await page.click('[data-af-tpl="paper"]');
    await page.waitForTimeout(400);
    const n0 = await page.evaluate(() => window.__saves || 0);
    await page.click("[data-af-tpluse]");
    const n1 = await page.evaluate(() => {
      window.dispatchEvent(new Event("pagehide"));
      return window.__saves || 0;
    });
    check(n1 > n0, say + ": a save still waiting goes out at once when the page is left (" + n0 + " to " + n1 + ")");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("videos you made")) {
  console.log("Videos you made: each video made is listed under Projects, and Open in the Studio puts its look back as one Undo step");
  for (const size of SIZES) {
    const say = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => {
      window.__keptList = [{ key: "k", messageId: "m1", chatId: "chat1", author: "Corvin Ashdale", keptAt: Date.now() - 60000, lines: 3, first: "She set the cup down." }];
      window.__wav = [0.1, 0.6];
      window.__clipMs = 150;
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(1200);
    await openWs(page);
    await page.waitForTimeout(800);
    await wsSec(page, "Projects");
    check(/No videos yet/.test(await page.textContent('[data-af="videosaid"]')), say + ": with none, Videos you made says so");
    // As in the example in docs/studio.md: Storybook page, then a video.
    await wsSec(page, "Templates");
    await page.click('[data-af-tpl="paper"]');
    await page.waitForTimeout(400);
    await page.click("[data-af-tpluse]");
    await page.waitForTimeout(900);
    await wsSec(page, "Projects");
    // Make a video. Its record is kept on the account once it is saved.
    const font0 = await page.evaluate(() => window.__settings.videoFont || "book");
    const ink0 = await page.evaluate(() => window.__settings.videoInk);
    await page.locator('[data-af-ws-acts] [data-af-studio="video"]').click();
    await page.waitForFunction(() => Object.keys(window.__videos || {}).length > 0, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(500);
    const rec = await page.evaluate(() => { const v = (window.__videos || {}).vd1; return v ? { file: v.file, font: v.look.videoFont, ink: v.look.videoInk, key: v.keptKey, keys: Object.keys(v.look).length, cast: "cast" in v.look } : null; });
    check(!!rec && /\.(mp4|webm)$/.test(rec.file) && rec.font === font0 && rec.ink === ink0 && rec.ink === "#3b2a1a" && rec.key === "k" && rec.keys > 20 && !rec.cast, say + ": a video saved is kept with its file name, its saved performance and every Studio setting (" + JSON.stringify(rec) + ")");
    // The list redraws in place, with the new row.
    const row = await page.evaluate(() => { const r = document.querySelector("[data-af-video-row]"); return r ? { text: r.textContent, anim: getComputedStyle(r).animationName, open: !!r.querySelector("[data-af-videoopen]"), del: !!r.querySelector("[data-af-videodel]") } : null; });
    check(!!row && row.text.indexOf(rec ? rec.file : "?") >= 0 && /Made /.test(row.text) && row.open && row.del, say + ": the row shows its file name, when it was made, Open in the Studio and Delete (" + JSON.stringify(row) + ")");
    check(!!row && row.anim === "af-in", say + ": a new row fades and slides in (" + (row && row.anim) + ")");
    // Change the look with a template.
    await wsSec(page, "Templates");
    await page.click('[data-af-tpl="neon"]');
    await page.waitForTimeout(400);
    await page.click("[data-af-tpluse]");
    await page.waitForTimeout(900);
    const changed = await page.evaluate(() => window.__settings.videoFont);
    check(changed !== font0, say + ": the look changed (" + font0 + " to " + changed + ")");
    // Open in the Studio puts the video's look back.
    await wsSec(page, "Projects");
    await page.locator('[data-af-video-row][data-af-id="vd1"] [data-af-videoopen]').click();
    await page.waitForTimeout(1500);
    const back = await page.evaluate(() => {
      const v = window.__videos.vd1.look;
      const diff = Object.keys(v).filter((k) => JSON.stringify(v[k]) !== JSON.stringify(window.__settings[k] === undefined ? null : window.__settings[k]));
      return { diff, said: document.querySelector('[data-af="videosaid"]').textContent, undo: !document.querySelector('[data-af-ws="undo"]').disabled, sub: document.querySelector("[data-af-ws-sub]").textContent, anim: getComputedStyle(document.querySelector("[data-af-video-row]")).animationName };
    });
    check(!back.diff.length, say + ": Open in the Studio puts every setting of the video's look back (" + back.diff.slice(0, 4).join(", ") + ")");
    check(/is open\. Undo puts your look back\./.test(back.said) && back.undo, say + ": it says so, and Undo is ready (" + back.said + ")");
    check(back.sub === "The performance", say + ": its saved performance is open, and no project is (" + back.sub + ")");
    check(back.anim === "none", say + ": a row already shown does not slide in again (" + back.anim + ")");
    await page.click('[data-af-ws="undo"]');
    await page.waitForTimeout(900);
    const undone = await page.evaluate(() => window.__settings.videoFont);
    check(undone === changed, say + ": one Undo puts the look from before back (" + undone + ")");
    // The saved audio has gone: the look still opens, and it says so.
    await page.evaluate(() => { window.__keptList = []; });
    await wsSec(page, "Projects");
    await page.locator('[data-af-video-row][data-af-id="vd1"] [data-af-videoopen]').click();
    await page.waitForTimeout(1500);
    const gone = await page.evaluate(() => ({ said: document.querySelector('[data-af="videosaid"]').textContent, font: window.__settings.videoFont }));
    check(/The saved audio this video uses has been deleted\. Its look is open\./.test(gone.said) && gone.font === font0, say + ": with its saved audio gone, the look opens and it says so (" + JSON.stringify(gone) + ")");
    // A list that cannot be read: said once, and read again.
    await page.evaluate(() => { window.__videoListFail = true; window.__sent = []; });
    await wsSec(page, "Saved audio");
    await wsSec(page, "Projects");
    await page.waitForTimeout(500);
    const failed = await page.evaluate(() => ({ said: document.querySelector('[data-af="videosaid"]').textContent, told: (window.__sent || []).filter((m) => m.type === "notify" && /videos you made could not be read/.test(m.text)).length, puts: Object.keys(window.__videos).length }));
    check(/could not be read from your account\. Nothing was changed\. It is read again in 10 seconds\./.test(failed.said) && failed.told === 1, say + ": a list that cannot be read says so, with one warning (" + JSON.stringify(failed) + ")");
    // Still failing 10 seconds later: read again, with no second warning.
    await page.waitForTimeout(10600);
    const twice = await page.evaluate(() => ({ reads: window.__videoListReads || 0, told: (window.__sent || []).filter((m) => m.type === "notify" && /videos you made could not be read/.test(m.text)).length }));
    check(twice.reads >= 2 && twice.told === 1, say + ": it is read again after 10 seconds, and warns only once (" + JSON.stringify(twice) + ")");
    await page.evaluate(() => { window.__videoListFail = false; });
    await page.waitForTimeout(10600);
    const again = await page.evaluate(() => ({ said: document.querySelector('[data-af="videosaid"]').textContent, rows: document.querySelectorAll("[data-af-video-row]").length, told: (window.__sent || []).filter((m) => m.type === "notify" && /videos you made could not be read/.test(m.text)).length }));
    check(again.said === "1 video." && again.rows === 1 && again.told === 1, say + ": it is read again, and the list comes back (" + JSON.stringify(again) + ")");
    // Delete asks first.
    await page.evaluate(() => { window.__confirmNo = true; window.__asked = 0; });
    await page.locator('[data-af-video-row][data-af-id="vd1"] [data-af-videodel]').click();
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__asked)) === 1 && (await page.evaluate(() => window.__videoIndex.length)) === 1, say + ": Delete asks first, and No keeps it");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, say + ": Videos you made fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    await page.evaluate(() => { window.__confirmNo = false; });
    await page.locator('[data-af-video-row][data-af-id="vd1"] [data-af-videodel]').click();
    await page.waitForTimeout(700);
    check((await page.evaluate(() => window.__videoIndex.length)) === 0 && !(await page.$("[data-af-video-row]")), say + ": Yes takes it off the list");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("studio over the drawer")) {
  console.log("Open the Studio closes Lumiverse's drawer, so the Studio is in view, and the drawer's tab says it is open");
  for (const size of SIZES) {
    for (const how of ["app", "modal"]) {
      const say = size.name + ", " + (how === "app" ? "full screen" : "in a window");
      const { context, page, errors } = await open(THEMES[0], size, 1, how === "modal" ? "window.__noApp = true;" : null);
      // The drawer as Lumiverse draws it: fixed, over the app overlay.
      await page.evaluate(() => { window.__drawerLumi = true; const d = document.getElementById("drawer"); d.style.cssText += ";position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);overflow:auto;z-index:9992"; });
      await page.click('.af-tab[data-tab="studio"]');
      await page.waitForTimeout(200);
      await page.click("[data-af-studio-open]");
      await page.waitForTimeout(900);
      const top = await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!(e && e.closest("[data-af-ws]")); });
      check(top && (await page.evaluate(() => window.__drawerCloses)) >= 1, say + ": with the drawer open, Open the Studio leaves the Studio on top at the center of the screen");
      // The drawer opened again shows that the Studio is open.
      await page.evaluate(() => { document.getElementById("drawer").style.display = ""; });
      await page.waitForTimeout(200);
      const tabNow = await page.evaluate(() => ({ line: (document.querySelector("[data-af-studio-isopen]") || {}).textContent || "", go: !!document.querySelector("[data-af-studio-goto]"), open: !!document.querySelector("[data-af-studio-open]") }));
      check(tabNow.line === "The Studio is open." && tabNow.go && !tabNow.open, say + ": the drawer's Studio tab says the Studio is open, with Go to the Studio (" + JSON.stringify(tabNow) + ")");
      // In a window, Lumiverse draws the window over the drawer, so only the
      // full-screen Studio can be under it.
      if (how === "app") await page.click("[data-af-studio-goto]");
      else await page.evaluate(() => document.querySelector("[data-af-studio-goto]").click());
      await page.waitForTimeout(500);
      const top2 = await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!(e && e.closest("[data-af-ws]")); });
      check(top2, say + ": Go to the Studio closes the drawer and the Studio is in view");
      await page.evaluate(() => { document.getElementById("drawer").style.display = ""; });
      await page.evaluate(() => document.querySelector('[data-af-ws="close"]').click());
      await page.waitForTimeout(700);
      check(!!(await page.$("[data-af-studio-open]")) && !(await page.$("[data-af-studio-isopen]")), say + ": closing the Studio puts the tab back to Open the Studio");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("template switching")) {
  console.log("Templates: switching shows at once and cleanly, nothing is left from the template before, Undo puts the frame back, and play is smooth");
  const OUT = process.env.UI_TEMPLATES || "";
  const fs = await import("node:fs");
  // A frame at one moment, as samples of its pixels.
  const frameAt = (page, at) => page.evaluate(async (at) => {
    const r = document.querySelector("[data-af-scrub] input");
    r.step = "any";
    r.value = String(at);
    r.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const c = document.querySelector("[data-af-videopreview]");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const out = [];
    for (let i = 0; i < d.length; i += 4 * 53) out.push(d[i], d[i + 1], d[i + 2]);
    return out;
  }, at);
  const differ = (a, b) => { let n = 0; for (let i = 0; i < Math.max(a.length, b.length); i++) if (Math.abs((a[i] || 0) - (b[i] || 0)) > 2) n++; return n / Math.max(1, a.length); };
  // UI_TPL_IDS limits the templates pressed, for a run against an older
  // build with fewer templates.
  const ids = TEMPLATE_LOOKS.map((t) => t.id).filter((id) => !process.env.UI_TPL_IDS || process.env.UI_TPL_IDS.split(",").includes(id));
  for (const size of SIZES) {
    const say = size.name;
    // slow: a watermark picture that takes a while to read, so the
    // templates' own pictures are still being drawn when the presses come.
    const SLOW = `window.__markDelay = 1500; window.__markPics = { wslow: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==" }; window.__settings.videoMarks = [{ id: "wslow", text: "", pic: true, place: "tr", size: 60, strength: 100, when: "all", from: 0, secs: 4, backs: [] }];`;
    // The preview at the size it shows, as in Lumiverse.
    const fresh = async (tap, now, slow) => {
      const o = await open(THEMES[0], size, 1, "window.__previewScale = null;" + (slow ? SLOW : ""));
      await openWs(o.page);
      await wsSec(o.page, "Templates");
      if (!now) await o.page.waitForTimeout(800);
      if (tap) {
        await o.page.click('[data-af-tpl="' + tap + '"]');
        await o.page.waitForTimeout(1800);
      }
      return o;
    };
    // Every template pressed in a row, with no wait, then the frame
    // compared with a fresh page that pressed only the last.
    const last = ids[ids.length - 1];
    {
      const ref = await fresh(last, false, true);
      const R = await frameAt(ref.page, 9.6);
      await ref.context.close();
      // Pressed at once, while the templates' own pictures are still being
      // drawn.
      const { context, page, errors } = await fresh(null, true, true);
      await page.evaluate((ids) => { for (const id of ids) document.querySelector('[data-af-tpl="' + id + '"]').click(); }, ids);
      await page.waitForTimeout(1800);
      const F = await frameAt(page, 9.6);
      check(differ(R, F) < 0.002, say + ": after every template pressed in a row, the frame is exactly the last one's (" + (differ(R, F) * 100).toFixed(2) + "% differ)");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
    // Use this template, then Undo: the frame is the old look's again.
    {
      const { context, page, errors } = await fresh(null);
      const before = await frameAt(page, 9.6);
      await page.click('[data-af-tpl="neon"]');
      await page.waitForTimeout(150);
      const fading = await page.evaluate(() => { const f = document.querySelector("[data-af-fadeframe]"); return f ? f.getAnimations().length : -1; });
      check(fading >= 0, say + ": a template change fades from the frame before (" + fading + ")");
      await page.waitForTimeout(1200);
      check(!(await page.$("[data-af-fadeframe]")), say + ": and the fade is gone once it ends");
      const neon = await frameAt(page, 9.6);
      check(differ(before, neon) > 0.2, say + ": the template changes the frame");
      await page.click("[data-af-tpluse]");
      await page.waitForTimeout(800);
      await page.click('[data-af-ws="undo"]');
      await page.waitForTimeout(1500);
      const after = await frameAt(page, 9.6);
      check(differ(before, after) < 0.002, say + ": Use this template, then Undo, draws the old look exactly (" + (differ(before, after) * 100).toFixed(2) + "% differ, " + before.length + " and " + after.length + " samples)");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
    // Nothing is left from the template before: Plain text, which turns
    // music off and colors the line under the title, then Pink stationery,
    // gives the same settings as Pink stationery alone.
    {
      const useOne = async (page, id) => {
        await page.click('[data-af-tpl="' + id + '"]');
        await page.waitForTimeout(500);
        await page.click("[data-af-tpluse]");
        await page.waitForTimeout(700);
      };
      const a = await fresh(null);
      await useOne(a.page, "blush");
      const only = await a.page.evaluate(() => JSON.parse(JSON.stringify(window.__settings)));
      await a.context.close();
      const b = await fresh(null);
      await useOne(b.page, "plain");
      await useOne(b.page, "blush");
      const both = await b.page.evaluate(() => JSON.parse(JSON.stringify(window.__settings)));
      await b.context.close();
      const keys = Object.keys(TEMPLATE_LOOKS[0].look).concat(["videoBacks", "videoBackPick"]);
      const left = keys.filter((k) => JSON.stringify(only[k]) !== JSON.stringify(both[k]));
      check(!left.length, say + ": after Plain text then Pink stationery, every look setting is Pink stationery's. Left over: " + left.join(", "));
    }
    // Smooth play: each template's example plays with no frame over 50 ms
    // once it is under way. With UI_TEMPLATES, a strip of frames of each.
    {
      const { context, page, errors } = await fresh(null);
      const slow = [];
      const heavy = [];
      for (const id of ids) {
        await page.click('[data-af-tpl="' + id + '"]');
        await page.waitForTimeout(900);
        const times = await page.evaluate(async () => {
          const r = document.querySelector("[data-af-scrub] input");
          r.value = "8";
          r.dispatchEvent(new Event("input", { bubbles: true }));
          document.querySelector('[data-af-studio="play"]').click();
          const out = [];
          let last = performance.now();
          await new Promise((done) => {
            const step = (t) => { out.push(t - last); last = t; if (out.length < 150) requestAnimationFrame(step); else done(); };
            requestAnimationFrame(step);
          });
          document.querySelector('[data-af-studio="play"]').click();
          return out.slice(20);
        });
        // The median and the 95th percentile of the time between frames. A
        // headless browser draws with no graphics card, and one frame can
        // be held up by something else on the machine, so a single slow
        // frame is not counted as a stutter on its own.
        const sorted = times.slice().sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        const p95 = sorted[Math.floor(sorted.length * 0.95)];
        if (median > 20 || p95 > 51) slow.push(id + " median " + Math.round(median) + " ms, 95th percentile " + Math.round(p95) + " ms");
        // How long each frame takes to draw through a line change, with
        // the drawing finished before the time is read. An effect or a blur
        // that works on the whole frame for words that fill a small part of
        // it shows here on every run.
        if (!size.touch) {
          const draw = await page.evaluate(() => {
            const r = document.querySelector("[data-af-scrub] input");
            const c = document.querySelector("[data-af-videopreview]");
            r.step = "any";
            const out = [];
            for (let t = 7.9; t <= 8.6; t += 1 / 60) {
              r.value = String(t);
              const a = performance.now();
              r.dispatchEvent(new Event("input", { bubbles: true }));
              c.getContext("2d").getImageData(0, 0, 1, 1);
              out.push(performance.now() - a);
            }
            out.sort((a, b) => a - b);
            return out[Math.floor(out.length * 0.95)];
          });
          if (draw > 45) heavy.push(id + " " + Math.round(draw) + " ms");
        }
        if (OUT && !size.touch) {
          const strip = await page.evaluate(async () => {
            const r = document.querySelector("[data-af-scrub] input");
            const c = document.querySelector("[data-af-videopreview]");
            const w = 320, h = Math.round((320 * c.height) / c.width);
            const s = document.createElement("canvas");
            s.width = w * 8;
            s.height = h;
            const g = s.getContext("2d");
            for (let k = 0; k < 8; k++) {
              r.value = String(9.6 + k * 0.12);
              r.dispatchEvent(new Event("input", { bubbles: true }));
              await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
              g.drawImage(c, k * w, 0, w, h);
            }
            return s.toDataURL("image/png").split(",")[1];
          });
          fs.writeFileSync(OUT + "/strip-" + id + ".png", Buffer.from(strip, "base64"));
        }
      }
      check(!slow.length, say + ": every template plays smoothly: half its frames within 20 ms, and 95 in 100 within 50 ms. Slow: " + slow.join(", "));
      if (!size.touch) check(!heavy.length, say + ": through a line change, 95 in 100 frames of every template draw within 45 ms. Slow: " + heavy.join(", "));
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("no keyboard")) {
  console.log("On a phone, no button that adds or opens something focuses a text box, so the keyboard does not open by itself");
  const size = SIZES.find((x) => x.touch) || SIZES[0];
  const { context, page, errors } = await open(THEMES[0], size);
  const typing = () => page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return "";
    const t = a.tagName.toLowerCase();
    if (t === "textarea" || a.isContentEditable) return t;
    if (t === "input" && !/^(checkbox|radio|range|button|submit|file|color)$/i.test(a.type || "")) return t + ":" + a.type;
    return "";
  });
  const tapText = async (label) => {
    const b = page.locator(".af-btn", { hasText: label }).first();
    if (!(await b.count())) return false;
    await b.scrollIntoViewIfNeeded();
    const box = await b.boundingBox();
    if (!box) return false;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(500);
    return true;
  };
  const found = [];
  const focused = [];
  const tryOne = async (where, label) => {
    const ok = await tapText(label);
    found.push(label + (ok ? "" : " (not found)"));
    if (!ok) return;
    const f = await typing();
    if (f) focused.push(where + ": " + label + " focused " + f);
    await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  };
  // The Cast tab: a person, a group and a mood.
  await toTab(page, "cast");
  await page.waitForTimeout(300);
  await tryOne("Cast", "Add someone");
  await tryOne("Cast", "New group");
  await page.evaluate(() => { const f = [...document.querySelectorAll(".af-fold")].find((b) => /Moods for pictures/.test(b.textContent)); if (f && f.getAttribute("aria-expanded") !== "true") f.click(); });
  await page.waitForTimeout(400);
  await tryOne("Cast", "Add a mood");
  // The Studio's parts that add something with a text box.
  await openWs(page);
  for (const [sec, label] of [["Notes", "Add a note"], ["Notes", "Add a note here"], ["Watermarks", "Add a watermark"], ["Background", "Add a background"], ["Projects", "New project"], ["Projects", "New folder"], ["Saved audio", "New folder"]]) {
    await wsSec(page, sec);
    await tryOne(sec, label);
  }
  check(!focused.length, "no text box is focused after a tap on any of: " + found.join(", ") + ". Focused: " + focused.join("; "));
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("word box")) {
  console.log("A box behind the words is drawn behind the lines, in its color, to the words or across the frame");
  for (const size of SIZES) {
    const count = (page) => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      r.value = "9.0";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0, lo = c.width, hi = 0;
      for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) { const i = (y * c.width + x) * 4; if (d[i] > 200 && d[i + 1] < 40 && d[i + 2] < 40) { n++; lo = Math.min(lo, x); hi = Math.max(hi, x); } }
      return { n, span: n ? (hi - lo) / c.width : 0 };
    });
    const base = `Object.assign(window.__settings, { videoBoxColor: "#ff0000", videoBoxClear: 0, videoBoxRound: 8 });`;
    const off = await open(THEMES[0], size, 1, base);
    await openWs(off.page);
    await off.page.waitForTimeout(800);
    const a = await count(off.page);
    await off.context.close();
    const fit = await open(THEMES[0], size, 1, base + `window.__settings.videoBox = true;`);
    await openWs(fit.page);
    await fit.page.waitForTimeout(800);
    const b = await count(fit.page);
    await fit.context.close();
    const wide = await open(THEMES[0], size, 1, base + `window.__settings.videoBox = true; window.__settings.videoBoxWidth = "wide";`);
    await openWs(wide.page);
    await wide.page.waitForTimeout(800);
    const c = await count(wide.page);
    const m = await wide.page.evaluate(MEASURE, size.touch);
    check(a.n === 0 && b.n > 200 && c.span > b.span + 0.05, size.name + ": off draws no box, on draws one behind the line, and Across the frame is wider (" + [a.n, b.n, b.span.toFixed(2), c.span.toFixed(2)].join(", ") + ")");
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    await wide.context.close();
  }
}

if (section("template scenes")) {
  console.log("A template's background shows in every scene of the example, while tried and once used, even with an old second background in the list");
  // An old background with no Use it for, as a reader may have.
  const OLD = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#101010", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }, { id: "old2", name: "Old", kind: "color", color: "#00ff00", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main";`;
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, OLD);
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForTimeout(800);
    // The frame's edge and corners, away from the words, in each scene, well
    // inside each scene so no transition is under way. A box behind words
    // placed low sits higher for a line with no picture, so no point is
    // taken from the lower middle of the frame.
    const edges = (at) => page.evaluate(async (at) => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      r.value = String(at);
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const out = [];
      for (const [fx, fy] of [[0.03, 0.5], [0.97, 0.5], [0.5, 0.03], [0.25, 0.25], [0.97, 0.97]]) { const d = g.getImageData(Math.floor(c.width * fx), Math.floor(c.height * fy), 1, 1).data; out.push(d[0], d[1], d[2]); }
      return out;
    }, at);
    const greenIn = (px) => { for (let i = 0; i < px.length; i += 3) if (px[i + 1] > 200 && px[i] < 60 && px[i + 2] < 60) return true; return false; };
    const bad = [];
    for (const t of TEMPLATE_LOOKS.map((x) => x.id).filter((id) => !process.env.UI_TPL_IDS || process.env.UI_TPL_IDS.split(",").includes(id))) {
      await page.click('[data-af-tpl="' + t + '"]');
      await page.waitForTimeout(900);
      const a = await edges(9.0), b = await edges(20.2);
      const far = a.some((v, i) => Math.abs(v - b[i]) > 40);
      if (greenIn(b) || far) bad.push(t + (greenIn(b) ? " shows the old background" : " differs"));
    }
    check(!bad.length, size.name + ": every template tried shows its own background in both scenes. Not: " + bad.join(", "));
    await page.click('[data-af-tpl="blush"]');
    await page.waitForTimeout(600);
    await page.click("[data-af-tpluse]");
    await page.waitForTimeout(900);
    const used = await edges(20.2);
    check(!greenIn(used), size.name + ": after Use this template, the second scene uses the template's background, and the old one with no Use it for is not used");
    check(await page.evaluate(() => window.__settings.videoBacks.some((b) => b.id === "old2")), size.name + ": and the old background stays in the list");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("scroll areas")) {
  console.log("The Studio scrolls only where it has to, one area per region, and no scroll bar takes room");
  const MORE = [{ name: "sideways phone", width: 844, height: 390, touch: true }, { name: "tablet", width: 820, height: 1180, touch: true }];
  const scan = (page) => page.evaluate(() => {
    const out = [];
    const root = document.querySelector("[data-af-ws]");
    for (const e of [root, ...root.querySelectorAll("*")]) {
      const cs = getComputedStyle(e);
      if (!/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) continue;
      // Set very far down and read back: a box that fits stays at 0.
      const was = e.scrollTop;
      e.scrollTop = 1e6;
      const scrolls = e.scrollTop > 0;
      e.scrollTop = was;
      const bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
      const gutter = e.offsetWidth - bl - br - e.clientWidth;
      const name = e.hasAttribute("data-af-ws-panel") ? "panel" : e.hasAttribute("data-af-ws-rail") ? "rail" : e.hasAttribute("data-af-ws-stage") ? "stage" : (e.className || e.tagName).toString().slice(0, 40);
      // A bar of its own: none in the workspace, so none can take room. The
      // test browser lays bars over the page, so the width alone cannot show
      // it.
      const own = cs.scrollbarWidth !== "none";
      if (scrolls || gutter > 1 || (own && scrolls)) out.push({ name, scrolls, gutter, own });
    }
    return out;
  });
  for (const size of SIZES.concat(MORE)) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    const bad = new Set();
    const beside = await page.evaluate(() => { const st = document.querySelector("[data-af-ws-stage]").getBoundingClientRect(), pn = document.querySelector("[data-af-ws-panel]").getBoundingClientRect(); return pn.left >= st.right - 2; });
    const secs = await page.evaluate(() => [...document.querySelector("[data-af-ws] .af-ws-picker select").options].map((o) => o.textContent));
    for (const sec of secs) {
      await wsSec(page, sec);
      for (const z of [0.5, 0.75, 1, 1.25, 1.5]) {
        if (z !== 1 && sec !== secs[0] && sec !== "Shape and words") continue;
        await page.evaluate((z) => (document.documentElement.style.zoom = String(z)), z);
        await page.waitForTimeout(120);
        for (const r of await scan(page)) {
          if (r.gutter > 1) bad.add(sec + " at " + z + ": " + r.name + " keeps " + r.gutter + " px for a bar");
          if (r.own && r.scrolls) bad.add(sec + " at " + z + ": " + r.name + " draws a bar of its own");
          // The stage is a region of its own when the tools sit beside it.
          if (r.scrolls && !["panel", "rail"].concat(beside ? ["stage"] : []).includes(r.name)) bad.add(sec + " at " + z + ": " + r.name + " scrolls");
        }
      }
      await page.evaluate(() => (document.documentElement.style.zoom = "1"));
    }
    // While the panel scrolls, a thin bar laid over its edge shows.
    const shown = await page.evaluate(async () => { const p = document.querySelector("[data-af-ws-panel]"); if (p.scrollHeight <= p.clientHeight + 1) return "fits"; p.scrollTop = 40; p.dispatchEvent(new Event("scroll")); await new Promise((r) => setTimeout(r, 50)); return [...document.querySelectorAll("[data-af-ws-ob]")].some((b) => b.hasAttribute("data-on")) ? "shown" : "none"; });
    check(shown !== "none", size.name + ": a thin bar shows over the panel's edge while it scrolls (" + shown + ")");
    check(!bad.size, size.name + ": only the tools panel and the list of parts scroll, and no bar takes room. " + [...bad].slice(0, 6).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("video matches preview")) {
  console.log("Make a video uses the look the preview shows, frame for frame, and Quick shortcuts' Download audio is always one whole file with the cuts");
  const fs = await import("node:fs");
  const secsOf = (path) => { const b = fs.readFileSync(path); return b.readUInt32LE(40) / (b.readUInt16LE(22) * (b.readUInt16LE(34) / 8)) / b.readUInt32LE(24); };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `window.__settings.audioSplit = "parts"; window.__wav = [0.3, 0.9]; window.__clipMs = 400;`);
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    // Quick shortcuts' Download audio: one WAV, though Save as says a file
    // for each part.
    await toTab(page, "studio");
    await page.waitForTimeout(400);
    const line = await page.textContent("[data-af-quick]");
    check(/Make a video uses the look you set up in the Studio\./.test(line) && /Download audio saves the whole performance in one file, with any cuts you made in the Studio\./.test(line), size.name + ": Quick shortcuts says what each button uses");
    const grab = async (sel) => { const dl = page.waitForEvent("download", { timeout: 20000 }).catch(() => null); await page.click(sel); const f = await dl; return f ? { name: f.suggestedFilename(), path: await f.path() } : null; };
    const whole = await grab("[data-af-quickaudio]");
    check(!!whole && /\.wav$/.test(whole.name), size.name + ": Download audio in Quick shortcuts saves one WAV, whatever Save as says (" + (whole && whole.name) + ")");
    // A part cut out in the Studio is left out of it too.
    await openWs(page);
    await page.waitForTimeout(1000);
    const b = page.locator(".af-ws-part").nth(1);
    const box = await b.boundingBox();
    if (size.touch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(200);
    await page.click("[data-af-cut]");
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.querySelector('[data-af-ws="close"]').click());
    await page.waitForTimeout(700);
    await toTab(page, "studio");
    await page.waitForTimeout(400);
    const cut = await grab("[data-af-quickaudio]");
    check(!!cut && /\.wav$/.test(cut.name) && secsOf(cut.path) < secsOf(whole.path) - 0.2, size.name + ": and with a part cut out in the Studio, it is shorter (" + (whole ? secsOf(whole.path).toFixed(2) : "?") + " s to " + (cut ? secsOf(cut.path).toFixed(2) : "?") + " s)");
    // The video, frame for frame, for two templates.
    await openWs(page);
    for (const tpl of size.touch ? ["plain"] : ["plain", "film"]) {
      await wsSec(page, "Templates");
      await page.click('[data-af-tpl="' + tpl + '"]');
      await page.waitForTimeout(500);
      await page.click("[data-af-tpluse]");
      await page.waitForTimeout(900);
      const vid = page.waitForEvent("download", { timeout: 90000 }).catch(() => null);
      await page.click('[data-af-studio="video"]');
      const f = await vid;
      if (!f) { check(false, size.name + ", " + tpl + ": the video was saved"); continue; }
      const b64 = fs.readFileSync(await f.path()).toString("base64");
      const got = await page.evaluate(async (b64) => {
        const W = 160, H = 90;
        const small = (src) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(src, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
        const r = document.querySelector("[data-af-scrub] input");
        r.step = "any";
        const pv = document.querySelector("[data-af-videopreview]");
        const at = async (t) => { r.value = String(t); r.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x))); return small(pv); };
        const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return n / (a.length / 4) / 3; };
        // A moment in the preview where nothing moves.
        let T = 0, ref = null;
        for (let t = 2; t < 6; t += 0.25) { const a = await at(t), b2 = await at(t + 0.3); if (diff(a, b2) < 0.5) { T = t + 0.15; ref = await at(T); break; } }
        if (!ref) return { err: "no still moment" };
        // The video's frames near that moment, as it plays.
        const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "video/webm" });
        const v = document.createElement("video");
        v.muted = true;
        v.src = URL.createObjectURL(blob);
        await new Promise((x) => (v.onloadeddata = x));
        let best = 1e9;
        await new Promise((done) => {
          const step = (_, meta) => {
            const mt = meta.mediaTime;
            if (Math.abs(mt - T) < 0.6) best = Math.min(best, diff(small(v), ref));
            if (mt > T + 0.7 || v.ended) return done();
            v.requestVideoFrameCallback(step);
          };
          v.requestVideoFrameCallback(step);
          v.play().catch(() => done());
          setTimeout(done, 20000);
        });
        return { T, best };
      }, b64);
      check(!got.err && got.best < 8, size.name + ", " + tpl + ": a frame of the saved video matches the preview at the same time (" + JSON.stringify(got) + ")");
    }
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("permission notices")) {
  console.log("Each permission refused is said where it is needed, and the notice follows a grant or a refusal at once");
  const ALL = ["generation", "decisions", "cors_proxy", "ui_panels", "app_manipulation"];
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `window.__granted = ${JSON.stringify(ALL)}; window.__noApp = true; Object.assign(window.__settings, { directorOn: true, decisionsOn: true, soundsOn: true, makeSounds: true, widgetOn: true });`);
    await page.waitForTimeout(500);
    const text = () => page.evaluate(() => document.body.innerText);
    const NAMES = { generation: /Generation permission is refused/, decisions: /Decision models permission is refused/, cors_proxy: /CORS proxy permission is refused/, ui_panels: /UI panels permission \(ui_panels\) is refused/ };
    for (const p of Object.keys(NAMES)) {
      await page.evaluate((l) => window.__permChange(l), ALL.filter((x) => x !== p));
      await page.waitForTimeout(300);
      const shown = NAMES[p].test(await text());
      await page.evaluate((l) => window.__permChange(l), ALL);
      await page.waitForTimeout(300);
      const gone = !NAMES[p].test(await text());
      check(shown && gone, size.name + ": " + p + " refused is said in the panel, and the notice goes once it is granted, with no reload");
    }
    // App manipulation: on the Studio tab and in the windowed Studio.
    const APP = /The Studio opens in a window\. Grant App manipulation to Auto Foley in Lumiverse’s Extensions panel to open it full screen\./;
    await toTab(page, "studio");
    await page.waitForTimeout(300);
    await page.evaluate((l) => window.__permChange(l), ALL.filter((x) => x !== "app_manipulation"));
    await page.waitForTimeout(300);
    const onTab = APP.test(await page.textContent('[data-af-card="studio-summary"]'));
    await openWs(page);
    await page.waitForTimeout(400);
    const inWs = APP.test(await page.textContent("[data-af-ws]"));
    await page.evaluate((l) => window.__permChange(l), ALL);
    await page.waitForTimeout(400);
    const wsGone = !APP.test(await page.textContent("[data-af-ws]"));
    check(onTab && inWs && wsGone, size.name + ": App manipulation refused is said on the Studio tab and in the window, and goes when it is granted (" + [onTab, inWs, wsGone].join(", ") + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": it fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("video colors")) {
  console.log("Colors of their own in the video: a kind's and a person's video color draw in the video only");
  const scanColor = (page, rgb) => page.evaluate(async (rgb) => {
    const r = document.querySelector("[data-af-scrub] input");
    r.step = "any";
    let most = 0;
    for (let t = 0.5; t < Number(r.max); t += 0.25) {
      r.value = String(t);
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 16) if (Math.abs(d[i] - rgb[0]) < 40 && Math.abs(d[i + 1] - rgb[1]) < 40 && Math.abs(d[i + 2] - rgb[2]) < 40) n++;
      most = Math.max(most, n);
    }
    return most;
  }, rgb);
  for (const size of SIZES) {
    const run = async (pre) => {
      const o = await open(THEMES[0], size, 1, `Object.assign(window.__settings, { videoNameColor: "kind", colorCharacter: "#7f00ff" });` + pre);
      await o.page.evaluate(() => { window.__wav = [0.3, 0.9]; window.__clipMs = 400; });
      await pressMessage(o.page);
      await o.page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
      await o.page.waitForTimeout(1200);
      await openWs(o.page);
      await o.page.waitForTimeout(900);
      return o;
    };
    // Off: the general color, violet.
    const a = await run("");
    const offGreen = await scanColor(a.page, [0, 255, 0]);
    const offViolet = await scanColor(a.page, [127, 0, 255]);
    await a.context.close();
    // On: the character's video color is green; the Stage keeps violet.
    const b = await run(`Object.assign(window.__settings, { videoOwnColors: true, videoKindColors: { character: "#00ff00" } });`);
    const onGreen = await scanColor(b.page, [0, 255, 0]);
    const stageVar = await b.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--af-k-character").trim() || getComputedStyle(document.querySelector(".af")).getPropertyValue("--af-k-character").trim());
    await b.context.close();
    // A person's own color wins over the kind's, and stays after a rename.
    const c = await run(`Object.assign(window.__settings, { videoOwnColors: true, videoKindColors: { character: "#00ff00" }, videoPersonColors: { a: "#ff0000" } });`);
    const personRed = await scanColor(c.page, [255, 0, 0]);
    const personGreen = await scanColor(c.page, [0, 255, 0]);
    await c.page.evaluate(() => { window.__settings.cast[1].name = "Ysolde Marrow"; });
    const kept = await c.page.evaluate(() => window.__settings.videoPersonColors.a);
    await wsSec(c.page, "Speakers");
    const rows = await c.page.evaluate(() => ({ kinds: document.querySelectorAll('[data-af-row^="videoKindColor-"]').length, person: !!document.querySelector('[data-af-videoperson][data-af-id="a"]') }));
    const m = await c.page.evaluate(MEASURE, size.touch);
    await c.context.close();
    check(offGreen === 0 && offViolet > 0, size.name + ": off, the video uses the general color (" + offViolet + " violet, " + offGreen + " green)");
    check(onGreen > 0 && /7f00ff/i.test(stageVar || "#7f00ff"), size.name + ": on, the character's video color draws in the video, and the general color stays (" + onGreen + " green, " + stageVar + ")");
    check(personRed > 0 && personGreen === 0, size.name + ": a person's own video color wins over their kind's (" + personRed + " red, " + personGreen + " green)");
    check(kept === "#ff0000" && rows.kinds === 4 && rows.person, size.name + ": it is kept by their id, and Speakers lists the four kinds and the person");
    check(!m.overflow.length && !m.small.length, size.name + ": Speakers fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
  }
}

if (section("template groups")) {
  console.log("Templates are grouped, and a chip for each group filters the grid");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForTimeout(400);
    const chips = await page.evaluate(() => [...document.querySelectorAll("[data-af-tplcat]")].map((b) => ({ id: b.getAttribute("data-af-tplcat"), text: b.textContent, h: b.getBoundingClientRect().height, cut: b.scrollWidth > b.clientWidth + 1 })));
    check(chips.length === 13 && chips[0].id === "all" && chips.every((c) => c.h >= 32 && !c.cut), size.name + ": thirteen chips, All first, each 32 pixels tall or more and not cut (" + chips.map((c) => c.text + " " + Math.round(c.h)).join(", ") + ")");
    const shown = () => page.evaluate(() => [...document.querySelectorAll("[data-af-tpl]")].filter((b) => !b.hidden).map((b) => b.getAttribute("data-af-tpl")));
    const all = await shown();
    const tap = async (id) => { const b = page.locator('[data-af-tplcat="' + id + '"]'); await b.scrollIntoViewIfNeeded(); const box = await b.boundingBox(); if (size.touch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await b.click(); await page.waitForTimeout(250); };
    await tap("colors");
    const colors = await shown();
    await tap("moods");
    const moods = await shown();
    await tap("parties");
    const parties = await shown();
    check(parties.join() === "club,birthday,pool,wedding,karaoke,masquerade", size.name + ": Parties shows its six templates (" + parties.join() + ")");
    await tap("history");
    const history = await shown();
    await tap("future");
    const future = await shown();
    check(history.join() === "ancient,medieval,twenties,steampunk" && future.join() === "cyber,space,solar,holo", size.name + ": History and Future show their four templates each (" + history.join() + " / " + future.join() + ")");
    await tap("supernatural");
    const supernatural = await shown();
    check(supernatural.join() === "hellfire,monster,vampire,werewolf,samurai,action,sorcery", size.name + ": Supernatural shows its seven templates (" + supernatural.join() + ")");
    await tap("all");
    const back = await shown();
    check(colors.join() === "red,orange,yellow,green,blue,indigo,violet,pink" && moods.length >= 3 && moods.indexOf("red") < 0 && back.length === all.length, size.name + ": Colors shows the eight colors, Moods its own, and All every template (" + [all.length, colors.length, moods.length].join(", ") + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": Templates fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("templates notice")) {
  console.log("The notice that the templates changed has Got it, which keeps it away");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `window.__settings.templatesSeen = "oldmark";`);
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForTimeout(300);
    const before = !!(await page.$("[data-af-tplmoved]"));
    await page.locator("[data-af-tplmoved] .af-btn", { hasText: "Got it" }).click();
    await page.waitForTimeout(700);
    const gone = await page.evaluate(() => { const n = document.querySelector("[data-af-tplmoved]"); return !n || !n.offsetParent || n.closest("[hidden]") !== null; });
    const saved = await page.evaluate(() => window.__settings.templatesSeen);
    await wsSec(page, "Shape and words");
    await wsSec(page, "Templates");
    await page.waitForTimeout(300);
    const again = !!(await page.$("[data-af-tplmoved]"));
    check(before && gone && saved !== "oldmark" && !again, size.name + ": Got it hides the notice, saves the mark on the account, and it stays away when Templates opens again");
    await context.close();
    // After a reload, with the mark the account saved.
    const r = await open(THEMES[0], size, 1, `window.__settings.templatesSeen = ${JSON.stringify(saved)};`);
    await openWs(r.page);
    await wsSec(r.page, "Templates");
    await r.page.waitForTimeout(300);
    check(!(await r.page.$("[data-af-tplmoved]")), size.name + ": and after a reload");
    check(!errors.length && !r.errors.length, size.name + ": no page errors. " + errors.concat(r.errors).slice(0, 2).join(" | "));
    await r.context.close();
    // The mark 1.11.0 saved. Terminal and Emo have changed since, so the
    // notice shows. That a mark from before templates were only added shows
    // none is checked on templateMarksBefore, in the unit tests.
    const o = await open(THEMES[0], size, 1, `window.__settings.templatesSeen = "141sdi9";`);
    await openWs(o.page);
    await wsSec(o.page, "Templates");
    await o.page.waitForTimeout(300);
    check(!!(await o.page.$("[data-af-tplmoved]")), size.name + ": with the mark 1.11.0 saved, the notice shows, since templates there changed");
    await o.context.close();
  }
}

if (section("new shapes")) {
  console.log("Each new shape draws where its outline says, and a star's points change its outline");
  const IN_OUT = {
    heart: [[0, 0.1], [-0.47, -0.47]], star: [[0, 0], [0.45, 0.45]], poly: [[0, 0], [0.47, 0.47]], diamond: [[0, 0], [0.4, 0.4]],
    arrow: [[0, 0], [0.45, -0.45]], bubble: [[0, -0.1], [0.49, -0.49]], ring: [[0.41, 0], [0, 0]], moon: [[-0.8 / 2, 0.1], [0, 0]],
    cloud: [[0, 0], [0.48, -0.45]], sparkle: [[0, 0], [0.33, -0.33]],
    cat: [[0, 0.3], [0, -0.45]], dog: [[0, -0.2], [0.47, -0.47]], bunny: [[0, 0.35], [0, -0.3]], paw: [[0, 0.16], [0, -0.1]],
    bone: [[0, 0], [0, 0.35]], fish: [[-0.1, 0.2], [0.3, 0.4]], carrot: [[0, 0], [0.3, 0.3]], bat: [[0, 0.1], [0, 0.4]],
    rose: [[0.1, 0.1], [0.45, 0.45]], checker: [[-0.25, -0.25], [0.25, -0.25]], broken: [[-0.25, -0.1], [0.47, 0.47]],
    balloon: [[0, -0.1], [0.45, -0.45]], cake: [[0, 0.25], [0.47, -0.4]], gift: [[0.25, 0.2], [0.47, -0.45]], confetti: [[-0.38, -0.34], [0, 0]],
    note: [[-0.24, 0.3], [-0.4, -0.4]], disco: [[0, 0.1], [0.45, -0.45]], mic: [[0, 0.2], [0.45, -0.45]],
    // Outside a mask is the middle of an eye hole.
    mask: [[0.4, -0.08], [0.23, 0]], mushroom: [[0, -0.2], [0.45, 0.4]], butterfly: [[-0.25, -0.15], [0, 0.45]],
    bow: [[-0.3, -0.1], [0, -0.45]], book: [[-0.25, 0], [0, -0.45]], candle: [[0, 0.1], [0.45, -0.45]],
    palm: [[0.05, 0.4], [0.45, 0.45]], umbrella: [[0, -0.25], [0.3, 0.3]], shell: [[0, 0], [0.45, 0.45]], waves: [[0, 0.3], [0, -0.48]],
    column: [[0, 0], [0.45, 0]], laurel: [[-0.38, 0], [0, 0]], castle: [[0.3, 0.3], [0.2, -0.45]], fan: [[0, -0.1], [0.48, -0.45]],
    // Outside a planet is the gap between the ball and its ring, outside a
    // skyline is above its lowest building, and outside a gear is its hole.
    planet: [[0, -0.25], [0.325, -0.1]], skyline: [[0, 0.45], [-0.042, 0.1]], gear: [[0.43, 0], [0, 0]],
    flame: [[0, 0.2], [0.45, -0.45]], horns: [[-0.3, 0.2], [0, 0]], eyes: [[-0.18, 0], [0, 0]], claws: [[0.02, 0], [0.45, -0.45]],
    katana: [[0.175, -0.08], [0, 0.3]], torii: [[-0.285, 0.2], [0, 0.2]], wolf: [[0.2, 0.2], [-0.4, 0.3]],
  };
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  const frameOf = async (shape) => {
    const pre = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#000000", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [${JSON.stringify(shape)}], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false; window.__settings.videoPics = false; window.__settings.videoNames = false; window.__settings.videoCaptions = false;`;
    const o = await open(THEMES[0], size, 1, pre);
    await openWs(o.page);
    await o.page.waitForTimeout(600);
    const px = await o.page.evaluate(() => {
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      return { w: c.width, h: c.height, raw: Array.from(d.filter((_, i) => i % 4 === 0)), rawG: Array.from(d.filter((_, i) => i % 4 === 1)), green: d.filter((_, i) => i % 4 === 1).reduce((n, v, i) => n + (v > 150 && d[i * 4] < 80 ? 1 : 0), 0) };
    });
    await o.context.close();
    return px;
  };
  const red = (f, nx, ny, sz) => { const x = Math.round(f.w / 2 + nx * sz), y = Math.round(f.h / 2 + ny * sz); return f.raw[y * f.w + x] > 150; };
  const bad = [];
  for (const [kind, [inside, outside]] of Object.entries(IN_OUT)) {
    const f = await frameOf({ id: "s1", kind, x: 0.5, y: 0.5, w: 800, h: 800, rot: 0, fill: "#ff0000", grad: "none", stops: [], dir: "down", clear: 0, text: "" });
    const sz = (800 * Math.min(f.w, f.h)) / 1080;
    if (!red(f, inside[0], inside[1], sz) || red(f, outside[0], outside[1], sz)) bad.push(kind);
  }
  check(!bad.length, size.name + ": every new shape fills inside its outline and not outside it. Wrong: " + bad.join(", "));
  const count = (f) => f.raw.filter((v) => v > 150).length;
  const five = await frameOf({ id: "s1", kind: "star", points: 5, x: 0.5, y: 0.5, w: 800, h: 800, rot: 0, fill: "#ff0000", grad: "none", stops: [], dir: "down", clear: 0, text: "" });
  const eight = await frameOf({ id: "s1", kind: "star", points: 8, x: 0.5, y: 0.5, w: 800, h: 800, rot: 0, fill: "#ff0000", grad: "none", stops: [], dir: "down", clear: 0, text: "" });
  // The pixels inside one star and not the other.
  const xor = five.raw.reduce((n, v, i) => n + ((v > 150) !== (eight.raw[i] > 150) ? 1 : 0), 0);
  check(xor > count(five) * 0.1, size.name + ": a star with 8 points draws a different outline from one with 5 (" + xor + " pixels differ of " + count(five) + ")");
  const ring = await frameOf({ id: "s1", kind: "ellipse", lineW: 20, line: "#00ff00", x: 0.5, y: 0.5, w: 800, h: 800, rot: 0, fill: "#000000", grad: "none", stops: [], dir: "down", clear: 0, text: "" });
  check(ring.green > 1000, size.name + ": an outline draws in its own color (" + ring.green + " green pixels)");
  // A shape with details, such as a cat's face, has its outline on its own
  // edge: at the left of the head and at the bottom of it.
  const catLine = await frameOf({ id: "s1", kind: "cat", lineW: 20, line: "#00ff00", x: 0.5, y: 0.5, w: 800, h: 800, rot: 0, fill: "#000000", grad: "none", stops: [], dir: "down", clear: 0, text: "" });
  const greenAt = (f, nx, ny) => { const sz = (800 * Math.min(f.w, f.h)) / 1080; const x = Math.round(f.w / 2 + nx * sz), y = Math.round(f.h / 2 + ny * sz); return f.rawG[y * f.w + x] > 150; };
  check(greenAt(catLine, -0.42, 0.08) && greenAt(catLine, 0, 0.46), size.name + ": the outline of a cat face is on the edge of the head, not on its mouth");
  // Stripes are filled with no path, so their outline needs its own.
  const stripeLine = await frameOf({ id: "s1", kind: "stripes", lineW: 20, line: "#00ff00", x: 0.5, y: 0.5, w: 800, h: 800, rot: 0, fill: "#000000", grad: "none", stops: ["#202020"], dir: "down", clear: 0, text: "" });
  check(greenAt(stripeLine, -0.5, 0) && greenAt(stripeLine, 0.5, 0.2), size.name + ": the outline of stripes is on their edge");
  // The picker: a grid of pictures with names, fitting a phone.
  for (const sz2 of SIZES) {
    const { context, page, errors } = await open(THEMES[0], sz2, 1, `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#000000", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main";`);
    await openWs(page);
    await wsSec(page, "Background");
    await page.waitForTimeout(400);
    const kinds = await page.evaluate(() => [...document.querySelectorAll("[data-af-shapekind]")].map((b) => ({ id: b.getAttribute("data-af-shapekind"), h: b.getBoundingClientRect().height, cut: b.scrollWidth > b.clientWidth + 1 })));
    check(kinds.length === 72 && kinds.every((k) => k.h >= 32 && !k.cut), sz2.name + ": the shape picker shows all 72 shapes with their names, each 32 pixels tall or more");
    await page.click('[data-af-shapekind="star"]');
    await page.click("[data-af-shape-add]");
    await page.waitForTimeout(600);
    const st = await page.evaluate(() => ({ kind: window.__settings.videoBacks[0].shapes.slice(-1)[0].kind, rows: !!document.querySelector('[data-af-shape-num="points"]') && !!document.querySelector('[data-af-shape-num="lineW"]') && !!document.querySelector('[data-af-shape-act="flipX"]') }));
    check(st.kind === "star" && st.rows, sz2.name + ": Add the shape adds a star, with its points, outline and flips to set");
    const m = await page.evaluate(MEASURE, sz2.touch);
    check(!m.overflow.length && !m.small.length, sz2.name + ": the design editor fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, sz2.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("top bar")) {
  console.log("The Studio's top bar: every button draws an icon, the name has room on a phone, and More holds the rest");
  // How many pixels inside a button differ from its most common color.
  const inkOf = async (page, sel) => {
    const els = await page.$$(sel);
    const out = [];
    for (const h of els) {
      const vis = await h.evaluate((b) => { const r = b.getBoundingClientRect(); return getComputedStyle(b).display !== "none" && r.width > 0 && r.height > 0 ? { id: b.getAttribute("data-af-ws") || b.getAttribute("data-af-moreitem") || b.textContent.trim(), h: r.height } : null; });
      if (!vis) continue;
      const png = (await h.screenshot()).toString("base64");
      const ink = await page.evaluate(async (png) => {
        const im = new Image();
        im.src = "data:image/png;base64," + png;
        await im.decode();
        const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
        const g = c.getContext("2d"); g.drawImage(im, 0, 0);
        const x0 = Math.round(im.width * 0.2), y0 = Math.round(im.height * 0.2), w = Math.max(1, Math.round(im.width * 0.6)), h = Math.max(1, Math.round(im.height * 0.6));
        const d = g.getImageData(x0, y0, w, h).data;
        const tally = new Map();
        for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4); tally.set(k, (tally.get(k) || 0) + 1); }
        const top = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0].split(",").map((v) => Number(v) * 16 + 8);
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - top[0]) + Math.abs(d[i + 1] - top[1]) + Math.abs(d[i + 2] - top[2]) > 60) n++;
        return n;
      }, png);
      out.push(Object.assign(vis, { ink }));
    }
    return out;
  };
  for (const width of [360, 390, 414]) {
    const size = { name: "phone " + width, width, height: 800, touch: true };
    const { context, page, errors } = await open(THEMES[0], size, 1);
    await openWs(page);
    await page.waitForTimeout(500);
    const btns = await inkOf(page, "[data-af-ws-acts] > button");
    const blank = btns.filter((b) => b.ink < 10);
    check(btns.length && !blank.length, size.name + ": every top bar button draws an icon. Blank: " + blank.map((b) => b.id).join(", "));
    const ids = btns.map((b) => b.id);
    check(["undo", "more", "close"].every((x) => ids.includes(x)) && !["redo", "lockall", "focus", "keys"].some((x) => ids.includes(x)), size.name + ": the bar keeps Make a video, Download audio, Undo, More and Close (" + ids.join(", ") + ")");
    check(btns.every((b) => b.h >= 32), size.name + ": the top bar buttons are 32 pixels tall or more");
    const sub = await page.evaluate(() => { const s = document.querySelector("[data-af-ws-sub]"); const r = s.getBoundingClientRect(); return { text: s.textContent, cut: s.scrollWidth > s.clientWidth + 1, w: Math.round(r.width) }; });
    check(!sub.cut && sub.w > 60, size.name + ": the line under the name is not cut (" + JSON.stringify(sub) + ")");
    const m = await page.evaluate(MEASURE, true);
    check(!m.overflow.length, size.name + ": the Studio fits. " + m.overflow.slice(0, 2).join("; "));
    await page.tap('[data-af-ws="more"]');
    await page.waitForTimeout(400);
    const menu = await page.evaluate(() => ({ items: [...document.querySelectorAll("[data-af-moreitem]")].map((b) => b.getAttribute("data-af-moreitem")), expanded: (document.querySelector('[data-af-ws="more"]') || { getAttribute: () => "" }).getAttribute("aria-expanded") }));
    check(menu.items.join(",") === "redo,lockall,focus,tour" && menu.expanded === "true", size.name + ": More opens a menu with Redo, Lock all, Focus and Take the tour again (" + menu.items.join(", ") + ")");
    const items = await inkOf(page, "[data-af-moreitem]");
    check(items.length === 4 && items.every((b) => b.ink >= 10 && b.h >= 32), size.name + ": every item in More has an icon and is 32 pixels tall or more");
    if (menu.items.length) {
      await page.tap('[data-af-moreitem="lockall"]');
      await page.waitForTimeout(400);
      const locked = await page.evaluate(() => ({ on: window.__settings.studioLockAll, menu: !!document.querySelector("[data-af-moremenu]") }));
      check(locked.on === true && !locked.menu, size.name + ": Lock all in More turns it on and closes the menu");
      await page.tap('[data-af-ws="more"]');
      await page.waitForTimeout(300);
      await page.touchscreen.tap(20, 400);
      await page.waitForTimeout(400);
      check(!(await page.$("[data-af-moremenu]")), size.name + ": a press outside the menu closes it");
      await page.tap('[data-af-ws="more"]');
      await page.waitForTimeout(300);
      await page.tap('[data-af-moreitem="focus"]');
      await page.waitForTimeout(900);
      const foc = await page.evaluate(() => ({ on: !!document.querySelector("[data-af-focus]"), shown: (() => { const b = document.querySelector('[data-af-ws="focus"]'); return !!b && getComputedStyle(b).display !== "none"; })() }));
      check(foc.on && foc.shown, size.name + ": Focus from More turns focus on, and Exit focus shows in the bar");
    }
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  {
    const size = SIZES.find((x) => !x.touch) || SIZES[0];
    const { context, page, errors } = await open(THEMES[0], size, 1);
    await openWs(page);
    await page.waitForTimeout(500);
    const btns = await inkOf(page, "[data-af-ws-acts] > button");
    const ids = btns.map((b) => b.id);
    check(["undo", "redo", "lockall", "focus", "keys", "close"].every((x) => ids.includes(x)) && !ids.includes("more"), size.name + ": the full bar shows, with no More (" + ids.join(", ") + ")");
    check(btns.every((b) => b.ink >= 10), size.name + ": every top bar button draws an icon. Blank: " + btns.filter((b) => b.ink < 10).map((b) => b.id).join(", "));
    const titles = await page.evaluate(() => [...document.querySelectorAll("[data-af-ws-acts] > button")].filter((b) => getComputedStyle(b).display !== "none").map((b) => [b.getAttribute("data-af-ws"), b.title, b.getAttribute("aria-label") || b.textContent.trim()]));
    check(titles.every((t) => t[1] && t[2]), size.name + ": every top bar button has a hover title and a name (" + titles.filter((t) => !t[1] || !t[2]).map((t) => t[0]).join(", ") + ")");
    const focusTitle = (titles.find((t) => t[0] === "focus") || [])[1] || "";
    check(focusTitle.includes("(\\)"), size.name + ": Focus shows its key in its hover title (" + focusTitle + ")");
    const lockIcon = async () => page.evaluate(() => document.querySelector('[data-af-ws="lockall"] svg').innerHTML);
    const open1 = await lockIcon();
    await page.click('[data-af-ws="lockall"]');
    await page.waitForTimeout(300);
    check(open1 !== (await lockIcon()), size.name + ": the padlock shows closed once Lock all is on");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("scene moods")) {
  console.log("Scene moods: renamed, described, added, deleted and put back, with their names shown everywhere");
  const PRE = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#202020", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }, { id: "b2", name: "Lighthouse", kind: "color", color: "#203040", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: ["calm", "sad"], places: [] }]; window.__settings.videoBackPick = "main"; window.__sounds = window.__sounds.concat([{ id: "t1", name: "a slow harp", triggers: [], source: "upload", mime: "audio/mpeg", bytes: 3000, added: 4, uses: 0, mood: "sad" }]);`;
  const openFold = async (page) => {
    await page.click('.af-tab[data-tab="sounds"]');
    await page.waitForTimeout(350);
    await page.evaluate(() => [...document.querySelectorAll(".af-fold")].find((b) => b.textContent.includes("Scene moods")).click());
    await page.waitForTimeout(400);
  };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, PRE);
    await openFold(page);
    const n = await page.locator("[data-af-scenemood]").count();
    check(n === 10, size.name + ": the ten built-in scene moods are listed (" + n + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the scene moods fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    // Renamed, with what it is for changed.
    await page.fill('[data-af-scenemood="calm"] [data-af-scenemoodname]', "Hushed");
    await page.press('[data-af-scenemood="calm"] [data-af-scenemoodname]', "Tab");
    await page.fill('[data-af-scenemood="calm"] [data-af-scenemoodabout]', "Whispers in a quiet room.");
    await page.press('[data-af-scenemood="calm"] [data-af-scenemoodabout]', "Tab");
    await page.waitForTimeout(400);
    const renamed = await page.evaluate(() => Object.assign({ n: (window.__settings.sceneMoodList || []).length }, (window.__settings.sceneMoodList || []).find((x) => x.id === "calm")));
    check(renamed.name === "Hushed" && renamed.about === "Whispers in a quiet room." && renamed.n === 10, size.name + ": a renamed mood keeps its id, with its new name and what it is for (" + JSON.stringify(renamed) + ")");
    // A name another mood has is refused.
    await page.fill('[data-af-scenemood="cozy"] [data-af-scenemoodname]', "hushed");
    await page.press('[data-af-scenemood="cozy"] [data-af-scenemoodname]', "Tab");
    await page.waitForTimeout(300);
    const dupe = await page.evaluate(() => ({ name: window.__settings.sceneMoodList.find((x) => x.id === "cozy").name, said: document.querySelector("[data-af-scenemoodsaid]").textContent }));
    check(dupe.name === "Cozy" && /Another mood/.test(dupe.said), size.name + ": a name another mood has is refused, and the panel says why");
    // The library's Music for uses the new names.
    const opts = await page.evaluate(() => [...document.querySelectorAll('[data-af-soundmood="t1"] option')].map((o) => o.textContent));
    check(opts.includes("Hushed") && !opts.includes("Calm"), size.name + ": Music for in the library shows the new name (" + opts.slice(0, 4).join(", ") + ")");
    // Added.
    await page.click("[data-af-scenemood-add]");
    await page.waitForTimeout(300);
    const added = await page.evaluate(() => window.__settings.sceneMoodList.slice(-1)[0]);
    check(added && added.name === "Mood 11" && /^m[a-z0-9]+$/.test(added.id), size.name + ": Add a mood adds one at the end (" + JSON.stringify(added) + ")");
    // Moved.
    await page.click('[data-af-scenemood="sad"] [data-af-scenemood-act="up"]');
    await page.waitForTimeout(300);
    const order = await page.evaluate(() => window.__settings.sceneMoodList.map((x) => x.id));
    check(order.indexOf("sad") === order.indexOf("romantic") - 1, size.name + ": Move up moves a mood up");
    // Deleted: it asks, names what uses it, and leaves the background.
    await page.evaluate(() => (window.__asked = 0));
    await page.click('[data-af-scenemood="sad"] [data-af-scenemood-act="delete"]');
    await page.waitForTimeout(500);
    const del = await page.evaluate(() => ({ asked: window.__asked, text: window.__askedText, list: window.__settings.sceneMoodList.map((x) => x.id), back: window.__settings.videoBacks[1].moods }));
    check(del.asked === 1 && /Lighthouse/.test(del.text) && /One music track/.test(del.text), size.name + ": Delete asks first, and names the background and the track that use it (" + del.text + ")");
    check(!del.list.includes("sad") && JSON.stringify(del.back) === '["calm"]', size.name + ": the deleted mood leaves the list and the background (" + JSON.stringify(del.back) + ")");
    const deletedOpt = await page.evaluate(() => (document.querySelector('[data-af-soundmood="t1"] select') || {}).selectedOptions?.[0]?.textContent);
    check(deletedOpt === "A deleted mood", size.name + ": a track marked with a deleted mood says so (" + deletedOpt + ")");
    // The Studio's background shows the new names.
    await openWs(page);
    await wsSec(page, "Background");
    await page.waitForTimeout(300);
    await page.selectOption("[data-af-backpick]", "b2");
    await page.waitForTimeout(400);
    const chips = await page.evaluate(() => [...document.querySelectorAll("[data-af-backmood]")].map((b) => b.textContent));
    check(chips.includes("Hushed") && chips.includes("Mood 11") && !chips.includes("Sad"), size.name + ": the background's moods show the reader's list (" + chips.join(", ") + ")");
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(400);
    // Back to built-in.
    await openFold(page);
    await page.click("[data-af-scenemood-back]");
    await page.waitForTimeout(500);
    const back = await page.evaluate(() => ({ list: window.__settings.sceneMoodList, n: document.querySelectorAll("[data-af-scenemood]").length, asked: window.__asked }));
    check(back.list.length === 0 && back.n === 10 && back.asked === 2, size.name + ": Back to built-in asks first, and puts the ten built-in moods back");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("leaving rows")) {
  console.log("Anything deleted leaves smoothly: its height and strength fall over several frames and the row under it moves up with it. With Reduce motion it goes at once.");
  const SHAPE = (id, x) => ({ id, kind: "rect", x, y: 0.5, w: 200, h: 120, rot: 0, fill: "#ff0000", grad: "none", stops: [], dir: "down", clear: 0, text: "" });
  const KINDS = [
    { name: "a scene mood", tab: "sounds", fold: "Scene moods", item: '[data-af-scenemood="cozy"]', next: '[data-af-scenemood="happy"]', press: '[data-af-scenemood="cozy"] [data-af-scenemood-act="delete"]' },
    { name: "a mood for pictures", tab: "cast", fold: "Moods for pictures", item: '[data-af-mood="sad"]', next: '[data-af-mood="scared"]', press: '[data-af-mood="sad"] [data-af-mood-act="delete"]' },
    { name: "a sound", tab: "sounds", item: ".af-sounds > .af-sound", next: ".af-sounds > .af-sound:nth-child(2)", press: ".af-sounds > .af-sound .af-danger" },
    { name: "a person", tab: "cast", item: '[data-person="b"]', next: '[data-person="c"]', before: '[data-person="b"] .af-person-head', pressText: { within: '[data-person="b"]', text: "Remove" } },
    { name: "a note", ws: "Notes", pre: `window.__settings.videoNotes = [{ text: "First note", when: "all", from: 0, secs: 4, place: "bottom" }, { text: "Second note", when: "all", from: 0, secs: 4, place: "bottom" }];`, item: "[data-af-videonote]", next: "[data-af-videonote]:nth-of-type(2)", pressText: { within: "[data-af-videonote]", text: "Remove this note" } },
    { name: "a watermark", ws: "Watermarks", pre: `window.__settings.videoMarks = [{ id: "w1", text: "ONE", pic: false, place: "br", size: 64, strength: 50, when: "all", from: 0, secs: 4, backs: [] }, { id: "w2", text: "TWO", pic: false, place: "bl", size: 64, strength: 50, when: "all", from: 0, secs: 4, backs: [] }];`, item: { closestOf: '[data-af-markdel="w1"]', up: ".af-card, .af-col.af-mark, [data-af-mark]" }, next: { closestOf: '[data-af-markdel="w2"]', up: ".af-card, .af-col.af-mark, [data-af-mark]" }, press: '[data-af-markdel="w1"]' },
    { name: "a saved look", ws: "Saved looks", pre: `window.__settings.videoLooks = [{ id: "l1", name: "Harbor", look: {} }, { id: "l2", name: "Lantern", look: {} }];`, item: "[data-af-look]", next: "[data-af-look]:nth-of-type(2)", pressText: { within: "[data-af-look]", text: "Delete" } },
    { name: "a project", ws: "Projects", pre: `window.__projIndex = [{ id: "p1", name: "Quay", folder: "", at: 2, keptKey: "" }, { id: "p2", name: "Mill", folder: "", at: 1, keptKey: "" }]; window.__projects = { p1: { look: {} }, p2: { look: {} } };`, item: '[data-af-project-row][data-af-id="p1"]', next: '[data-af-project-row][data-af-id="p2"]', press: '[data-af-project-row][data-af-id="p1"] [data-af-projectdel]' },
    { name: "a saved performance", ws: "Saved audio", pre: `window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: 3, lines: 3, first: "The quay was empty." }, { key: "k2", messageId: "m2", chatId: "chat1", author: "Wyn", keptAt: 2, lines: 2, first: "The mill was loud." }];`, item: '[data-af-saved-row][data-af-key="k1"]', next: '[data-af-saved-row][data-af-key="k2"]', pressText: { within: '[data-af-saved-row][data-af-key="k1"]', text: "Delete" } },
    { name: "a shape", ws: "Background", pre: `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#000000", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [${JSON.stringify(SHAPE("s1", 0.3))}, ${JSON.stringify(SHAPE("s2", 0.7))}], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main";`, item: '[data-af-shape="s1"]', next: '[data-af-shape="s2"]', before: '[data-af-shape="s1"]', press: '[data-af-shape-act="delete"]' },
    { name: "a group", tab: "cast", pre: `window.__settings.groups = [{ id: "g1", name: "Lighthouse crew", open: false }, { id: "g2", name: "Mill hands", open: false }];`, item: '.af-group[data-group="g1"]', next: '.af-group[data-group="g2"]', pressText: { within: '.af-group[data-group="g1"] .af-group-head', text: "Delete" } },
    { name: "a folder", ws: "Projects", pre: `window.__settings.projectFolders = [{ id: "f1", name: "Old", open: true }, { id: "f2", name: "New", open: true }];`, item: '[data-af-savedfolder][data-af-folderid="f1"]', next: '[data-af-savedfolder][data-af-folderid="f2"]', pressText: { within: '[data-af-savedfolder][data-af-folderid="f1"]', text: "Delete the folder" } },
    { name: "a sticker", ws: "Stickers", pre: `window.__settings.videoStickers = [{ id: "k1", x: 0.3, y: 0.5, w: 200, h: 100, rot: 0, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }, { id: "k2", x: 0.7, y: 0.5, w: 200, h: 100, rot: 0, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }];`, item: '[data-af-sticker="k1"]', next: '[data-af-sticker="k2"]', before: '[data-af-sticker="k1"]', press: '[data-af-sticker-act="delete"]' },
  ];
  const record = (page, k) => page.evaluate(async (k) => {
    const find = (s) => (typeof s === "string" ? document.querySelector(s) : s && document.querySelector(s.closestOf) ? document.querySelector(s.closestOf).closest(s.up) : null);
    const item = find(k.item);
    const next = k.next ? find(k.next) : null;
    if (!item) return { missing: "item" };
    item.scrollIntoView({ block: "center" });
    await new Promise((r) => setTimeout(r, 200));
    const h0 = item.offsetHeight;
    const frames = [];
    let on = true;
    const tick = () => {
      const live = item.isConnected;
      frames.push({ live, h: live ? item.offsetHeight : 0, o: live ? parseFloat(getComputedStyle(item).opacity) : 0, top: next && next.isConnected && item.parentElement ? next.getBoundingClientRect().top - item.parentElement.getBoundingClientRect().top : null });
      if (on) requestAnimationFrame(tick);
    };
    const btn = k.press ? document.querySelector(k.press) : [...document.querySelector(k.pressText.within).querySelectorAll("button")].find((b) => b.textContent.trim() === k.pressText.text);
    if (!btn) return { missing: "button" };
    requestAnimationFrame(tick);
    btn.click();
    await new Promise((r) => setTimeout(r, 1000));
    on = false;
    return { h0, frames, sent: (window.__sent || []).slice(-3).map((m) => m.type), asked: window.__asked, btn: btn.outerHTML.slice(0, 80) };
  }, k);
  const judge = (r) => {
    if (r.missing) return { ok: false, why: "no " + r.missing };
    const f = r.frames;
    const mid = f.filter((x) => x.live && x.h > 0.5 && x.h < r.h0 - 0.5).length;
    const fading = f.filter((x) => x.live && x.o > 0.05 && x.o < 0.95).length;
    const lastLive = [...f].reverse().find((x) => x.live && x.h >= 0);
    const vanish = lastLive ? lastLive.h : r.h0;
    const tops = f.map((x) => x.top).filter((x) => x !== null);
    let step = 0;
    for (let i = 1; i < tops.length; i++) step = Math.max(step, Math.abs(tops[i] - tops[i - 1]));
    const travel = tops.length ? Math.abs(tops[tops.length - 1] - tops[0]) : 0;
    if (process.env.UI_DEBUG) console.log(JSON.stringify({ sent: r.sent, asked: r.asked, btn: r.btn }));
    return { ok: mid >= 4 && fading >= 3 && vanish <= 2 && (!tops.length || step <= Math.max(6, travel * 0.4)), why: JSON.stringify({ h0: r.h0, mid, fading, vanish, step: Math.round(step), travel: Math.round(travel) }) };
  };
  const goTo = async (page, k) => {
    if (k.ws) {
      await openWs(page);
      await page.waitForTimeout(500);
      await wsSec(page, k.ws);
    } else {
      await page.click('.af-tab[data-tab="' + k.tab + '"]');
      await page.waitForTimeout(350);
      if (k.fold) await page.evaluate((t) => [...document.querySelectorAll(".af-fold")].find((b) => b.textContent.includes(t)).click(), k.fold);
    }
    await page.waitForTimeout(500);
    if (k.before) {
      await page.evaluate((s) => document.querySelector(s).click(), k.before);
      await page.waitForTimeout(500);
    }
  };
  const only = process.env.UI_LEAVE || "";
  for (const k of KINDS.filter((x) => !only || x.name.includes(only))) {
    for (const size of SIZES) {
      for (const z of [1, 1.25, 0.85]) {
        const say = size.name + " at " + z + ", " + k.name;
        const { context, page, errors } = await open(THEMES[0], size, z, (k.pre || "") + (k.ws ? scale(z) + ";" : ""));
        await goTo(page, k);
        const j = judge(await record(page, k));
        check(j.ok, say + ": leaves over several frames, and the next row moves up smoothly " + j.why);
        check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
        await context.close();
      }
    }
    // Reduce motion: gone in one step.
    const size = SIZES.find((x) => !x.touch) || SIZES[0];
    const { context, page, errors } = await open(THEMES[0], size, 1, (k.pre || "") + "window.__settings.reduceMotion = true;");
    await goTo(page, k);
    const r = await record(page, k);
    const mid = r.frames ? r.frames.filter((x) => x.live && x.h > 0.5 && x.h < r.h0 - 0.5).length : -1;
    const gone = r.frames ? r.frames.findIndex((x) => !x.live || x.h === 0) : -1;
    check(mid === 0 && gone >= 0, size.name + " with Reduce motion, " + k.name + ": it is taken out in one step (" + JSON.stringify({ mid, gone }) + ")");
    check(!errors.length, size.name + " with Reduce motion, " + k.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("animations")) {
  console.log("Animations: the opening, the ending, the title, lines, words and watermarks move as the animation picked says, and the panel has one dropdown for each place");
  const PLAIN = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#808080", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoPics = false; window.__settings.videoNames = false; window.__settings.videoCaptions = false; window.__settings.videoBox = false; window.__settings.videoInk = "#ffffff"; window.__settings.videoWordFill = "solid"; window.__settings.videoWords = "all"; window.__settings.videoWordShadow = false;`;
  const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
  const at = (page, t) => page.evaluate(async (t) => {
    const r = document.querySelector("[data-af-scrub] input");
    r.step = "any";
    r.value = String(t === "end" ? Number(r.max) : t < 0 ? Number(r.max) + t : t);
    r.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((x) => setTimeout(x, 160));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const c = document.querySelector("[data-af-videopreview]");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0, sx = 0, top = c.height;
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const i = (y * c.width + x) * 4; if (d[i] > 165 && d[i + 1] > 165 && d[i + 2] > 165) { n++; sx += x; if (y < top) top = y; } }
    const px = (fx, fy) => { const i = (Math.round(fy * (c.height - 1)) * c.width + Math.round(fx * (c.width - 1))) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    return { w: c.width, h: c.height, n, cx: n ? sx / n / c.width : 0.5, top: top / c.height, corner: px(0.02, 0.02), mid: px(0.5, 0.08), max: Number(r.max) };
  }, t);
  const openWith = async (extra) => {
    const o = await open(THEMES[0], laptop, 1, PLAIN + extra);
    await openWs(o.page);
    await o.page.waitForTimeout(700);
    return o;
  };
  const anims = (m) => `window.__settings.videoAnims = ${JSON.stringify(m)};`;
  {
    // Opening with Iris over 2 seconds: half way, the corners are still
    // the color the video opens from and the middle shows. On this middle
    // gray, which is not dark, that is the gray at 90%. The default fade
    // is done by then.
    const d = await openWith(`window.__settings.videoTitleOn = false;`);
    const g = await at(d.page, 1);
    check(Math.abs(g.corner[0] - 128) < 30, "the default opening has faded in by then (" + JSON.stringify(g.corner) + ")");
    await d.context.close();
    const o = await openWith(`window.__settings.videoTitleOn = false;` + anims({ open: { id: "iris", secs: 2, delay: 0 } }));
    const f = await at(o.page, 1);
    check(Math.abs(f.corner[0] - g.corner[0] * 0.9) <= 4 && Math.abs(f.mid[0] - 128) < 30, "Opening with Iris: half way, the corners are the gray at 90% and the middle shows (" + JSON.stringify([f.corner, f.mid, g.corner]) + ")");
    await o.context.close();
    // On a dark background, the corners are a darker shade of it, not
    // black, so the shape of the opening shows.
    const k = await openWith(`window.__settings.videoTitleOn = false; window.__settings.videoBacks[0].color = "#202020";` + anims({ open: { id: "iris", secs: 2, delay: 0 } }));
    const fk = await at(k.page, 1);
    check(fk.corner[0] >= 8 && fk.corner[0] < fk.mid[0] - 6 && fk.mid[0] > 12 && fk.mid[0] < 50, "Opening with Iris on a dark background: half way, the corners are a darker shade, not black, and the middle shows (" + JSON.stringify([fk.corner, fk.mid]) + ")");
    await k.context.close();
  }
  {
    // Ending with Iris: half way through the fade time, the middle still
    // shows at full and the corners are a darker shade of the background.
    // The default is half way to that shade all over.
    const o = await openWith(`window.__settings.videoTitleOn = false; window.__settings.videoFadeOut = 2;` + anims({ end: { id: "iris", secs: 0.8, delay: 0 } }));
    const f = await at(o.page, -1.5);
    check(f.corner[0] > 60 && f.corner[0] < f.mid[0] - 10 && Math.abs(f.mid[0] - 128) < 30, "Ending with Iris: a quarter of the way, the corners are a darker shade, not black, and the middle shows (" + JSON.stringify([f.corner, f.mid]) + ")");
    await o.context.close();
    const d = await openWith(`window.__settings.videoTitleOn = false; window.__settings.videoFadeOut = 2;`);
    const g = await at(d.page, -1);
    check(g.mid[0] > 100 && g.mid[0] < 126, "the default ending is half way to the darker shade all over by then (" + JSON.stringify(g.mid) + ")");
    await d.context.close();
  }
  {
    // The title typed in over 2 seconds: half way, about half its ink.
    const o = await openWith(`window.__settings.videoTitleOn = true; window.__settings.videoTitleText = "Harbor Lights At Dusk";` + anims({ title: { id: "type", secs: 1.6, delay: 0 } }));
    const half = await at(o.page, 0.8);
    const full = await at(o.page, 1.9);
    const share = full.n ? half.n / full.n : 0;
    check(full.n > 50 && share > 0.25 && share < 0.75, "the title with Typewriter shows about half its letters half way (" + share.toFixed(2) + ")");
    await o.context.close();
  }
  {
    // The first line, with no title, comes in from the empty frame. With
    // Slide from the left it is left of the middle part of the way in.
    const first = async (extra) => {
      const o = await openWith(`window.__settings.videoTitleOn = false;` + extra);
      const f = await at(o.page, 1.6);
      await o.context.close();
      return f;
    };
    const l = await first(anims({ lines: { id: "slide-l", secs: 3, delay: 0 } }));
    const d = await first(`window.__settings.videoMove = "fade";`);
    check(l.n > 30 && l.cx < 0.485 && Math.abs(d.cx - 0.5) < 0.012, "lines with Slide from the left come in from the left; the default stays in the middle (" + [l.cx.toFixed(3), d.cx.toFixed(3)].join(" and ") + ")");
    const b = await first(anims({ between: { id: "slide-r", secs: 3, delay: 0 } }));
    check(b.n > 30 && b.cx > 0.515, "between lines with Slide from the right moves the whole part in from the right (" + b.cx.toFixed(3) + ")");
    // Words: each comes in on its own as it is said, so some frame differs
    // from the default.
    const scan = async (extra) => {
      const o = await openWith(`window.__settings.videoTitleOn = false;` + extra);
      const out = [];
      for (let t = 0.7; t < 6; t += 0.3) out.push((await at(o.page, t)).n);
      await o.context.close();
      return out;
    };
    const w = await scan(anims({ words: { id: "drop", secs: 1.5, delay: 0 } }));
    const w0 = await scan("");
    const most = Math.max(...w.map((n, i) => Math.abs(n - w0[i]) / Math.max(1, w0[i])));
    check(most > 0.15, "words with Drop come in on their own, unlike the default (" + most.toFixed(2) + ")");
  }
  {
    // A watermark that slides from the top sits higher while it comes in.
    const mark = `window.__settings.videoTitleOn = false; window.__settings.videoMarks = [{ id: "w1", text: "MARK", pic: false, place: "br", size: 120, strength: 100, when: "from", from: 2, secs: 4, backs: [], font: "", ink: "#ffffff", fill: "solid", stops: [], dir: "right", shadow: false }]; window.__settings.videoInk = "#000000";`;
    const o = await openWith(mark + anims({ marks: { id: "slide-t", secs: 1.5, delay: 0 } }));
    const mid = await at(o.page, 2.75);
    const rest = await at(o.page, 4);
    check(mid.n > 20 && rest.n > 20 && rest.top - mid.top > 0.02, "a watermark with Slide from the top is higher while it comes in (" + [mid.top.toFixed(3), rest.top.toFixed(3)].join(" then ") + ")");
    await o.context.close();
  }
  // The panel: a dropdown for each place, and its length and delay once one
  // is picked, on a phone and a laptop.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1);
    await openWs(page);
    await wsSec(page, "Animations");
    await page.waitForTimeout(400);
    const places = await page.evaluate(() => [...document.querySelectorAll("[data-af-animplace]")].map((s) => s.getAttribute("data-af-animplace")));
    check(places.length === 11, size.name + ": a dropdown for each of the 11 places (" + places.join(", ") + ")");
    await page.selectOption('[data-af-animplace="lines"]', "rise");
    await page.waitForTimeout(500);
    const saved = await page.evaluate(() => ({ a: window.__settings.videoAnims, boxes: !!document.querySelector('[data-af-animsecs="lines"]') && !!document.querySelector('[data-af-animdelay="lines"]') }));
    check(saved.a.lines && saved.a.lines.id === "rise" && saved.boxes, size.name + ": picking one saves it and shows its length and delay");
    const textOnly = await page.evaluate(() => [...document.querySelectorAll('[data-af-animplace="between"] option')].some((o) => o.value === "type"));
    check(!textOnly, size.name + ": Typewriter is not offered for the whole frame");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Animations part fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    await page.selectOption('[data-af-animplace="lines"]', "");
    await page.waitForTimeout(500);
    check(await page.evaluate(() => !window.__settings.videoAnims.lines), size.name + ": Default takes it off");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("calm glitches")) {
  console.log("The calm glitches change the frame, settle smoothly, and never flash");
  // Bars across the background, so a frame moved across shows it.
  const bars = Array.from({ length: 16 }, (_, i) => ({ id: "s" + i, kind: "rect", x: (i + 0.5) / 16, y: 0.5, w: 60, h: 2000, rot: 0, fill: i % 2 ? "#d0d8e0" : "#202830", grad: "none", stops: [], dir: "down", clear: 0, text: "" }));
  const PLAIN = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#506070", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: ${JSON.stringify(bars)}, use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false; window.__settings.videoInk = "#ffffff"; window.__settings.videoWords = "all";`;
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  const run = async (place, id) => {
    const o = await open(THEMES[0], size, 1, PLAIN + `window.__settings.videoAnims = ${JSON.stringify({ [place]: { id, secs: 1.2, delay: 0 } })};`);
    await openWs(o.page);
    await o.page.waitForTimeout(600);
    const out = await o.page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      const frames = [];
      for (let t = 0; t <= 2.4; t += 1 / 30) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const s = document.createElement("canvas"); s.width = 192; s.height = 108;
        const g = s.getContext("2d"); g.drawImage(c, 0, 0, 192, 108);
        const d = g.getImageData(0, 0, 192, 108).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        frames.push({ mean: sum / (d.length / 4), px: Array.from(d.filter((_, i) => i % 4 === 0)) });
      }
      return frames;
    });
    await o.context.close();
    return out;
  };
  const base = await run("open", "fade");
  const plain = await run("open", "");
  for (const id of ["split", "slice", "wobble", "shuffle", "lost"]) {
    const f = await run("open", id);
    let jump = 0;
    let flashes = 0;
    for (let i = 1; i < f.length; i++) {
      const dlt = f[i].mean - f[i - 1].mean;
      jump = Math.max(jump, Math.abs(dlt));
      // A flash is a fast rise and a fast fall, or a fall and a rise, close together.
      if (i + 3 < f.length && Math.abs(dlt) > 8 && Math.sign(f[i + 3].mean - f[i].mean) === -Math.sign(dlt) && Math.abs(f[i + 3].mean - f[i].mean) > 8) flashes++;
    }
    const away = (other) => Math.max(...f.map((fr, i) => fr.px.reduce((n, v, k) => n + (Math.abs(v - other[i].px[k]) > 25 ? 1 : 0), 0) / fr.px.length));
    const differ = Math.min(away(base), away(plain));
    check(jump < 12 && flashes === 0, id + ": the frame never jumps or flashes (largest step " + jump.toFixed(1) + ", " + flashes + " flashes)");
    check(differ > 0.05, id + ": it draws something other than a plain fade (" + differ.toFixed(2) + ")");
  }
  // They are in the dropdowns for everyone, with no switch.
  const { context, page, errors } = await open(THEMES[0], size, 1);
  await openWs(page);
  await wsSec(page, "Animations");
  await page.waitForTimeout(300);
  const names = await page.evaluate(() => [...document.querySelectorAll('[data-af-animplace="between"] option')].map((o) => o.textContent));
  check(["Color split", "Slice shift", "Scanline wobble", "Pixel shuffle", "Signal lost"].every((n) => names.includes(n)), "the calm glitches are offered for between lines");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("effects that flash")) {
  console.log("Effects that flash: off by default, asked about first with the warning, marked with a sign, noted on the video, and stopped on screen by Reduce motion");
  const PLAIN = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#506070", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false;`;
  const WARN = "These effects flash or flicker. They can be hard on the eyes, and they can trigger seizures in people with photosensitive epilepsy. Turn them on only if that is safe for you and for the people who will watch your video.";
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, PLAIN);
    await openWs(page);
    await wsSec(page, "Animations");
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => ({ on: document.querySelector("[data-af-flashswitch]").checked, strobe: [...document.querySelectorAll('[data-af-animplace="open"] option')].some((o) => /Strobe/.test(o.textContent)) }));
    check(!before.on && !before.strobe, size.name + ": the switch is off by default, and no effect that flashes is offered");
    await page.evaluate(() => { window.__confirmNo = true; window.__asked = 0; });
    await page.evaluate(() => document.querySelector("[data-af-flashswitch]").click());
    await page.waitForTimeout(400);
    const no = await page.evaluate(() => ({ asked: window.__asked, text: window.__askedText, labels: window.__askedLabels, variant: window.__askedVariant, on: document.querySelector("[data-af-flashswitch]").checked, saved: !!window.__settings.videoFlashOn }));
    check(no.asked === 1 && no.text === WARN && no.labels[0] === "Turn them on" && no.labels[1] === "Keep them off" && no.variant === "warning", size.name + ": turning it on asks first, as a warning, with its words and Turn them on and Keep them off (" + no.variant + ")");
    check(!no.on && !no.saved, size.name + ": Keep them off leaves the switch off");
    await page.evaluate(() => { window.__confirmNo = false; });
    await page.evaluate(() => document.querySelector("[data-af-flashswitch]").click());
    await page.waitForTimeout(500);
    const opts = await page.evaluate(() => [...document.querySelectorAll('[data-af-animplace="open"] option')].map((o) => o.textContent).filter((t) => /⚠/.test(t)));
    check(opts.length >= 8 && opts.every((t) => t.startsWith("⚠ ")), size.name + ": with it on, the effects that flash are offered, each with a warning sign (" + opts.length + ")");
    await page.selectOption('[data-af-animplace="open"]', "strobe");
    await page.waitForTimeout(500);
    const ui = await page.evaluate(() => ({ strength: !!document.querySelector('[data-af-animstrength="open"]'), speed: !!document.querySelector('[data-af-animspeed="open"]'), warn: !!document.querySelector("[data-af-flashwarn]:not([hidden])"), stage: !document.querySelector("[data-af-flashnote]").hidden }));
    check(ui.strength && ui.speed && ui.warn && ui.stage, size.name + ": Strobe has a strength and a speed, and the panel and the preview say the video uses an effect that flashes (" + JSON.stringify(ui) + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": it fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    // Turning it off moves like any switch: the switch is not drawn again,
    // and the warning fades and its space closes over several frames.
    const off = await page.evaluate(async () => {
      const sw = document.querySelector("[data-af-flashswitch]");
      const warn = document.querySelector("[data-af-flashwarn]");
      sw.click();
      const ops = [];
      const hs = [];
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        ops.push(Math.round(parseFloat(getComputedStyle(warn).opacity) * 100) / 100);
        hs.push(Math.round(warn.getBoundingClientRect().height));
      }
      await new Promise((r) => setTimeout(r, 300));
      return { same: document.querySelector("[data-af-flashswitch]") === sw, off: !sw.checked, mid: ops.filter((o) => o > 0.05 && o < 0.95).length, hMid: hs.filter((h, i) => h > 0 && h < hs[0]).length, gone: warn.hidden || !warn.isConnected };
    });
    check(off.same && off.off, size.name + ": turning it off keeps the switch in place, so it slides like the others (" + JSON.stringify(off) + ")");
    check(off.mid >= 3 && off.hMid >= 3 && off.gone, size.name + ": the warning fades and its space closes over several frames (" + JSON.stringify(off) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // Strobe really flashes, only behind the switch, and Reduce motion stops it on screen.
  const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
  const swings = async (extra) => {
    const o = await open(THEMES[0], laptop, 1, PLAIN + `window.__settings.videoAnims = { open: { id: "strobe", secs: 1.5, delay: 0, strength: 80, speed: 1 } };` + extra);
    await openWs(o.page);
    await o.page.waitForTimeout(500);
    const n = await o.page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      const means = [];
      for (let t = 0.2; t <= 1.3; t += 1 / 24) {
        r.value = String(t); r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const s = document.createElement("canvas"); s.width = 64; s.height = 36;
        const g = s.getContext("2d"); g.drawImage(c, 0, 0, 64, 36);
        const d = g.getImageData(0, 0, 64, 36).data;
        let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i];
        means.push(sum / (d.length / 4));
      }
      let big = 0;
      for (let i = 1; i < means.length; i++) if (Math.abs(means[i] - means[i - 1]) > 30) big++;
      return big;
    });
    await o.context.close();
    return n;
  };
  const on = await swings(`window.__settings.videoFlashOn = true;`);
  const off = await swings(`window.__settings.videoFlashOn = false;`);
  const calmOn = await swings(`window.__settings.videoFlashOn = true; window.__settings.reduceMotion = true;`);
  check(on >= 6 && off === 0 && calmOn === 0, "Strobe flashes only with the switch on, and Reduce motion stops it on screen (" + [on, off, calmOn].join(", ") + " big swings)");
}

if (section("shape mask motion")) {
  console.log("Through a heart and Through a star change what is seen from the first frame to the last, as the ease says: no jump when they start or end, and the change spread over the track");
  const PLAIN = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#d0d8e0", fill: "solid", stops: [], dir: "down", dim: 0, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false; window.__settings.videoInk = "#ffffff"; window.__settings.videoOpenFrom = "black"; window.__settings.videoEndTo = "black";`;
  // Black around them, so the whole frame comes in and goes, and its
  // brightness shows the motion.
  const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
  // The opening plays the in at the start of the video, and the end plays
  // the out at its end. Brightness is read at 60 frames a second.
  for (const id of ["thru-heart", "thru-star"]) for (const [place, from, to] of [["open", 0, 1.5], ["end", -1.6, 0]]) {
    const p = await open(THEMES[0], laptop, 1, PLAIN + `window.__settings.videoAnims = { ${place}: { id: "${id}", secs: 1.2, delay: 0 } };`);
    await openWs(p.page);
    await p.page.waitForTimeout(400);
    const r = await p.page.evaluate(async ([from, to]) => {
      const s = document.querySelector("[data-af-scrub] input");
      s.step = "any";
      const max = Number(s.max);
      const a = from < 0 ? max + from : from;
      const b = to <= 0 ? max + to : to;
      const ts = [];
      const means = [];
      for (let t = a; t <= b + 1e-6; t += 1 / 60) {
        s.value = String(t); s.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const k = document.createElement("canvas"); k.width = 160; k.height = 90;
        const g = k.getContext("2d"); g.drawImage(c, 0, 0, 160, 90);
        const d = g.getImageData(0, 0, 160, 90).data;
        let sum = 0; for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        ts.push(t); means.push(sum / (d.length / 4));
      }
      let step = 0;
      for (let i = 1; i < means.length; i++) step = Math.max(step, Math.abs(means[i] - means[i - 1]));
      const lo = Math.min(...means);
      const hi = Math.max(...means);
      // How long the change from a tenth of the way to nine tenths takes.
      const at = (f) => { const v = lo + (hi - lo) * f; const n = means.findIndex((m, i) => i > 0 && (means[i - 1] - v) * (m - v) <= 0); return n < 0 ? NaN : ts[n]; };
      return { step, range: hi - lo, spread: Math.abs(at(0.9) - at(0.1)) };
    }, [from, to]);
    check(r.range > 15 && r.step < r.range * 0.04, id + " as " + place + ": no jump between two frames (largest " + r.step.toFixed(1) + " of " + r.range.toFixed(0) + ")");
    check(r.spread > 0.6, id + " as " + place + ": the change is spread over the track (" + r.spread.toFixed(2) + " s of 1.2)");
    check(!p.errors.length, id + " as " + place + ": no page errors. " + p.errors.slice(0, 2).join(" | "));
    await p.context.close();
  }
}
if (section("the line under the preview")) {
  console.log("The line under the Studio's preview does not stay: Nothing to undo. goes after a few seconds, and any line goes at the next press or key");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await page.waitForTimeout(400);
    const said = () => page.evaluate(() => (document.querySelector('[data-af-studio="said"]').textContent || "").trim());
    // Ctrl+Z with nothing to undo, from inside the Studio.
    const undoKey = async () => {
      await page.evaluate(() => document.querySelector("[data-af-ws-sub]").setAttribute("tabindex", "-1"));
      await page.focus("[data-af-ws-sub]");
      await page.keyboard.press("Control+z");
      await page.waitForTimeout(400);
    };
    await undoKey();
    const first = await said();
    await page.waitForTimeout(4400);
    const later = await said();
    check(first === "Nothing to undo." && later === "", size.name + ": a short line shows, then goes by itself after a few seconds (" + JSON.stringify([first, later]) + ")");
    await undoKey();
    const again = await said();
    if (size.touch) await page.tap('[data-af-studio="next"]'); else await page.click('[data-af-studio="next"]');
    await page.waitForTimeout(300);
    const after = await said();
    check(again === "Nothing to undo." && after === "", size.name + ": a press on Next part takes the line away at once (" + JSON.stringify([again, after]) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("result lines go away")) {
  console.log("A line that says how a press went goes once it stops being true: a short word after a few seconds, any other line at the next press or edit in its part of the panel, and its space closes over several frames");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    const press = async (loc) => {
      await loc.scrollIntoViewIfNeeded();
      if (size.touch) await loc.tap();
      else await loc.click();
    };
    // The Director's prompt: Back to the built-in prompt with the built-in
    // prompt in use says so for a few seconds, then says what is in use.
    await toTab(page, "director");
    await page.waitForTimeout(400);
    const back = page.locator(".af-btn", { hasText: "Back to the built-in prompt" });
    const state = () => back.evaluate((b) => (b.parentElement.querySelector(".af-note") || {}).textContent || "");
    await press(back);
    await page.waitForTimeout(300);
    const already = await state();
    await page.waitForTimeout(4400);
    const later = await state();
    check(/already the built-in prompt/.test(already) && later === "You are using the built-in prompt.", where + ": the line beside Back to the built-in prompt goes back to what is in use after a few seconds (" + JSON.stringify([already, later]) + ")");
    // Debug info: Built. stays while nothing is done, and goes when the box
    // is edited. Its space closes over several frames.
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const build = page.locator('.af-btn:has-text("Build preview")');
    const status = () => build.evaluate((b) => {
      const n = b.closest(".af-card").querySelector(".af-status");
      return { text: (n.textContent || "").trim(), h: n.getBoundingClientRect().height };
    });
    await press(build);
    await page.waitForTimeout(300);
    const built = await status();
    await page.waitForTimeout(4400);
    const builtLater = await status();
    check(/^Built\./.test(built.text) && /^Built\./.test(builtLater.text), where + ": Built. under Debug info stays while nothing is done (" + JSON.stringify([built, builtLater]) + ")");
    const area = page.locator('textarea[aria-label="Debug info"]');
    const frames = build.evaluate(async (b) => {
      const n = b.closest(".af-card").querySelector(".af-status");
      const out = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 500) {
        out.push({ h: Math.round(n.getBoundingClientRect().height * 10) / 10, o: Math.round(Number(getComputedStyle(n).opacity) * 100) / 100, t: n.textContent ? 1 : 0 });
        await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    });
    await press(area);
    await page.keyboard.type(" ");
    const seen = await frames;
    const after = await status();
    const faded = seen.filter((f) => f.t && f.o > 0 && f.o < 1).length;
    check(after.text === "" && faded >= 3, where + ": and goes when the box is edited, fading over several frames (" + JSON.stringify({ after, faded }) + ")");
    check(Math.abs(after.h - built.h) < 1 || seen.filter((f, i) => i && f.h !== seen[i - 1].h).length >= 3, where + ": its space does not jump (" + JSON.stringify(seen.map((f) => f.h)) + ")");
    // Copy is a short word that goes by itself.
    await press(page.locator('.af-card:has(textarea.af-debugarea) .af-btn:has-text("Copy")'));
    await page.waitForTimeout(300);
    const copied = await status();
    await page.waitForTimeout(4400);
    const copiedLater = await status();
    check(/^(Copied|Could not copy)/.test(copied.text) && (/^Could not/.test(copied.text) || copiedLater.text === ""), where + ": Copied. goes by itself after a few seconds (" + JSON.stringify([copied, copiedLater]) + ")");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // With Reduce motion a line goes at once.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const build = page.locator('.af-btn:has-text("Build preview")');
    await build.scrollIntoViewIfNeeded();
    await build.tap();
    await page.waitForTimeout(300);
    await page.locator('textarea[aria-label="Debug info"]').tap();
    await page.keyboard.type(" ");
    await page.waitForTimeout(30);
    const left = await build.evaluate((b) => b.closest(".af-card").querySelector(".af-status").textContent);
    check(left === "", "phone, Reduce motion: the line goes at once (" + JSON.stringify(left) + ")");
    check(!errors.length, "phone, Reduce motion: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("behind the opening")) {
  console.log("Behind the opening and Behind the ending pick what shows around the video while it comes in and goes: a darker shade by default, the background, or black");
  const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
  const base = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#5a2a8a", fill: "solid", stops: [], dir: "down", dim: 0, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoAnims = { open: { id: "thru-star", secs: 1.2, delay: 0 }, end: { id: "thru-star", secs: 1.2, delay: 0 } };`;
  const seen = {};
  for (const around of ["default", "back", "shade", "black"]) {
    const p = await open(THEMES[0], laptop, 1, base + (around === "default" ? "" : `window.__settings.videoOpenFrom = "${around}"; window.__settings.videoEndTo = "${around}";`));
    await openWs(p.page);
    await p.page.waitForTimeout(400);
    seen[around] = await p.page.evaluate(async () => {
      const s = document.querySelector("[data-af-scrub] input");
      s.step = "any";
      const corner = async (t) => {
        s.value = String(t); s.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const d = c.getContext("2d").getImageData(4, 4, 1, 1).data;
        return [d[0], d[1], d[2]];
      };
      return { open: await corner(0.15), end: await corner(Number(s.max) - 0.1) };
    });
    check(!p.errors.length, around + ": no page errors. " + p.errors.slice(0, 2).join(" | "));
    await p.context.close();
  }
  const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 24;
  const purple = [0x5a, 0x2a, 0x8a];
  for (const when of ["open", "end"]) {
    check(near(seen.back[when], purple), when + ": The background shows the background around it (" + seen.back[when] + ")");
    const sh = seen.shade[when];
    check(!near(sh, purple) && sh[2] > 20 && sh[2] < purple[2], when + ": A darker shade is darker than the background and not black (" + sh + ")");
    check(near(seen.default[when], sh), when + ": by default it is the darker shade, so the shape shows, with no black (" + seen.default[when] + ")");
    check(near(seen.black[when], [0, 0, 0]), when + ": Black is black (" + seen.black[when] + ")");
  }
  // The rows, under Title and ending, on a phone and a laptop.
  for (const size of SIZES) {
    const p = await open(THEMES[0], size, 1, base);
    await openWs(p.page);
    await wsSec(p.page, "Title and ending");
    await p.page.waitForTimeout(300);
    const rows = await p.page.evaluate(() => ["videoOpenFrom", "videoEndTo"].map((k) => { const r = document.querySelector('[data-af-row="' + k + '"] select'); return r ? r.value : null; }));
    const m = await p.page.evaluate(MEASURE, size.touch);
    check(rows[0] === "shade" && rows[1] === "shade", size.name + ": Behind the opening and Behind the ending show A darker shade of the background (" + rows + ")");
    check(m && !m.overflow.length && !m.small.length, size.name + ": Title and ending fits. " + (m ? m.overflow.concat(m.small).slice(0, 2).join("; ") : ""));
    check(!p.errors.length, size.name + ": no page errors. " + p.errors.slice(0, 2).join(" | "));
    await p.context.close();
  }
}

if (section("built-in animations")) {
  console.log("Only built-in animations: each calm one passes the frame-by-frame check, each place can be chosen by look, nothing makes animations of your own, and one saved by an older build plays as the default");
  const PLAIN = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#506070", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false; window.__settings.videoInk = "#ffffff";`;
  const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
  const ids = (process.env.UI_ANIM_IDS || "fade,rise,drop,slide-l,focus,wipe-l,grow,iris,thru-circle,thru-heart,thru-star,box,diamond,clock,wipe-angle,blur-rise,slide-angle,words-rise,letters-fall,type,words").split(",");
  // Every calm built-in, as the opening and as lines, has no fast change
  // between light and dark.
  const cases = [];
  for (const id of ids) for (const place of ["open", "lines"]) if (!(place === "open" && ["words-rise", "letters-fall", "type", "words"].includes(id))) cases.push([id, place]);
  // The glitches between two lines too, where the old part and the new one
  // meet.
  for (const id of (process.env.UI_ANIM_BETWEEN || "split,slice,wobble,shuffle,lost").split(",").filter(Boolean)) cases.push([id, "between"]);
  for (const [id, place] of cases) {
    {
      const p = await open(THEMES[0], laptop, 1, PLAIN + `window.__settings.videoAnims = { ${place}: { id: "${id}", secs: 1, delay: 0 } };`);
      await openWs(p.page);
      await p.page.waitForTimeout(400);
      const r = await p.page.evaluate(async (until) => {
        const s = document.querySelector("[data-af-scrub] input");
        s.step = "any";
        const means = [];
        for (let t = 0; t <= until; t += 1 / 30) {
          s.value = String(t); s.dispatchEvent(new Event("input", { bubbles: true }));
          await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
          const c = document.querySelector("[data-af-videopreview]");
          const k = document.createElement("canvas"); k.width = 64; k.height = 36;
          const g = k.getContext("2d"); g.drawImage(c, 0, 0, 64, 36);
          const d = g.getImageData(0, 0, 64, 36).data;
          let sum = 0; for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
          means.push(sum / (d.length / 4));
        }
        let jump = 0, flashes = 0;
        for (let i = 1; i < means.length; i++) {
          const dl = means[i] - means[i - 1];
          jump = Math.max(jump, Math.abs(dl));
          if (i + 3 < means.length && Math.abs(dl) > 8 && Math.sign(means[i + 3] - means[i]) === -Math.sign(dl) && Math.abs(means[i + 3] - means[i]) > 8) flashes++;
        }
        return { jump, flashes };
      }, place === "between" ? 8 : 3);
      check(r.jump < 14 && r.flashes === 0, id + " as " + place + ": no fast change between light and dark (step " + r.jump.toFixed(1) + ", " + r.flashes + " flashes)");
      check(!p.errors.length, id + " as " + place + ": no page errors. " + p.errors.slice(0, 2).join(" | "));
      await p.context.close();
    }
  }
  // An animation made in an older testing build: the place plays its
  // default, with no error.
  {
    const p = await open(THEMES[0], laptop, 1, PLAIN + `window.__settings.videoAnimsOwn = [{ id: "u1", name: "Old", inT: { keys: [{ at: 0, x: -400 }] }, outT: { keys: [] } }]; window.__settings.videoReveals = [{ id: "r1", kind: "draw", pts: [] }]; window.__settings.videoAnims = { lines: { id: "u1", secs: 3, delay: 0 } };`);
    await openWs(p.page);
    await wsSec(p.page, "Animations");
    await p.page.waitForTimeout(400);
    const st = await p.page.evaluate(() => ({ value: document.querySelector('[data-af-animplace="lines"]').value, editor: !!document.querySelector("[data-af-animedit], [data-af-animmake], [data-af-ownanims], [data-af-animimport], [data-af-revealnew], [data-af-animtimeline]") }));
    check(st.value === "" && !st.editor, "an animation saved by an older build shows as Default, and nothing makes animations of your own (" + JSON.stringify(st) + ")");
    check(!p.errors.length, "an older saved animation loads with no error. " + p.errors.slice(0, 2).join(" | "));
    await p.context.close();
  }
  // Pick by look, on a phone and a laptop.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, PLAIN);
    await openWs(page);
    await wsSec(page, "Animations");
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-af-animlook="lines"]').click());
    await page.waitForTimeout(500);
    const cards = await page.evaluate(() => [...document.querySelectorAll("[data-af-animcard]")].map((c) => c.getAttribute("data-af-animcard")));
    check(cards.includes("thru-heart") && cards.includes("letters-fall") && cards.includes("default"), size.name + ": Pick by look shows a card for each choice (" + cards.length + ")");
    const moving = await page.evaluate(async () => {
      const c = document.querySelector('[data-af-animcard="rise"] canvas');
      const a = c.toDataURL();
      await new Promise((x) => setTimeout(x, 400));
      return a !== c.toDataURL();
    });
    check(moving, size.name + ": each card plays a small moving picture of its animation");
    await page.evaluate(() => { const c = document.querySelector('[data-af-animcard="thru-heart"]'); c.scrollIntoView({ block: "center" }); });
    await page.click('[data-af-animcard="thru-heart"]');
    await page.waitForTimeout(500);
    check(await page.evaluate(() => (window.__settings.videoAnims.lines || {}).id === "thru-heart"), size.name + ": a card sets the place");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": it fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("full backup")) {
  console.log("A full backup holds pictures, fonts and projects, says its size, and a file put back says what it restored and skipped");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `window.__settings.exportParts = ["settings", "files"]; window.__settings.importParts = ["files"];`);
    await page.click('.af-tab[data-tab="settings"]');
    await page.waitForTimeout(400);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }).catch(() => null), page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Export to file").click())]);
    await page.waitForTimeout(400);
    const name = dl ? dl.suggestedFilename() : "";
    let body = {};
    if (dl) { const fs = await import("node:fs"); body = JSON.parse(fs.readFileSync(await dl.path(), "utf8")); }
    const said = await page.evaluate(() => document.body.textContent);
    check(name === "auto-foley-backup.json" && body.files && body.files.stickers && body.files.stickers.k9 && /in a file of \d/.test(said), size.name + ": a full backup holds the pictures and says its size (" + name + ")");
    check(!JSON.stringify(body).includes("fs_key") && !("key" in body), size.name + ": no key is in the file");
    // Put back from the file.
    const text = JSON.stringify(body);
    await page.evaluate((text) => {
      const input = [...document.querySelectorAll('input[type="file"]')].find((i) => /json/.test(i.accept));
      const dt = new DataTransfer();
      dt.items.add(new File([text], "auto-foley-backup.json", { type: "application/json" }));
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, text);
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => document.body.textContent);
    check(/Put back 1 sticker/.test(after), size.name + ": putting a backup back says what was restored");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("studio tour shots")) {
  // Pictures for the Studio tour in the docs, made only when asked for.
  const dir = process.env.UI_TOUR_SHOTS;
  if (dir) {
    console.log("Pictures for the Studio tour");
    for (const size of SIZES) {
      const { context, page } = await open(THEMES[0], size, 1, `window.__settings.videoTitleOn = false;`);
      await openWs(page);
      await page.waitForTimeout(600);
      await wsSec(page, "Templates");
      await page.waitForTimeout(600);
      await page.screenshot({ path: dir + "/studio-tour-" + size.name + "-templates.png" });
      await wsSec(page, "Animations");
      await page.waitForTimeout(300);
      await page.evaluate(() => document.querySelector('[data-af-animlook="lines"]').click());
      await page.waitForTimeout(900);
      await page.evaluate(() => document.querySelector('[data-af-animlook="lines"]').scrollIntoView({ block: "start" }));
      await page.waitForTimeout(300);
      await page.screenshot({ path: dir + "/studio-tour-" + size.name + "-animations.png" });
      await context.close();
    }
    check(true, "the pictures are saved in " + dir);
  }
}

if (section("animation audit")) {
  // Contact sheets of every built-in animation and every template, wide and
  // tall, with the largest step in brightness between frames, made only
  // when UI_AUDIT names a folder.
  const dir = process.env.UI_AUDIT;
  if (dir) {
    console.log("The animation audit: contact sheets in " + dir);
    const fs = await import("node:fs");
    const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
    const report = [];
    const grab = (page, times) => page.evaluate(async (times) => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      const out = [];
      let prev = null, step = 0;
      for (const t of times) {
        r.value = String(t); r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const w = c.width >= c.height ? 160 : 90, h = c.width >= c.height ? 90 : 160;
        const k = document.createElement("canvas"); k.width = w; k.height = h;
        const g = k.getContext("2d"); g.drawImage(c, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h).data;
        let sum = 0; for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        const mean = sum / (d.length / 4);
        if (prev !== null) step = Math.max(step, Math.abs(mean - prev));
        prev = mean;
        out.push(k.toDataURL("image/png"));
      }
      return { frames: out, step };
    }, times);
    const sheet = async (page, rows, file) => {
      const png = await page.evaluate(async (rows) => {
        const first = new Image(); first.src = rows[0].frames[0]; await first.decode();
        const fw = first.width, fh = first.height, cols = rows[0].frames.length;
        const out = document.createElement("canvas");
        out.width = 150 + cols * (fw + 4); out.height = rows.length * (fh + 4) + 4;
        const g = out.getContext("2d");
        g.fillStyle = "#111"; g.fillRect(0, 0, out.width, out.height);
        for (let r = 0; r < rows.length; r++) {
          g.fillStyle = rows[r].step > 14 ? "#ff8080" : "#dddddd"; g.font = "12px system-ui";
          g.fillText(rows[r].name, 6, r * (fh + 4) + fh / 2);
          g.fillText("step " + rows[r].step.toFixed(1), 6, r * (fh + 4) + fh / 2 + 16);
          for (let c = 0; c < cols; c++) { const im = new Image(); im.src = rows[r].frames[c]; await im.decode(); g.drawImage(im, 150 + c * (fw + 4), 4 + r * (fh + 4)); }
        }
        return out.toDataURL("image/png").split(",")[1];
      }, rows);
      fs.writeFileSync(dir + "/" + file, Buffer.from(png, "base64"));
    };
    const ids = ["fade", "rise", "drop", "slide-l", "slide-r", "slide-t", "slide-b", "focus", "wipe-l", "wipe-r", "wipe-t", "wipe-b", "grow", "iris", "thru-circle", "thru-heart", "thru-star", "box", "diamond", "clock", "wipe-angle", "blur-rise", "slide-angle", "split", "slice", "wobble", "shuffle", "lost", "words-rise", "letters-fall", "type", "words", "none"];
    const times = Array.from({ length: 14 }, (_, i) => 0.15 + i * 0.3);
    for (const shape of ["wide", "tall"]) {
      for (const place of ["open", "between", "lines", "words", "title"]) {
        const rows = [];
        for (const id of ids) {
          if ((place === "open" || place === "between") && ["words-rise", "letters-fall", "type", "words"].includes(id)) continue;
          if (place !== "open" && place !== "between" && id === "lost") continue;
          const { context, page } = await open(THEMES[0], laptop, 1, `window.__settings.videoShape = "${shape}"; window.__settings.videoTitleOn = ${place === "title"}; window.__settings.videoAnims = { ${place}: { id: "${id}", secs: 1, delay: 0 } };`);
          await openWs(page);
          await page.waitForTimeout(300);
          const g = await grab(page, times);
          rows.push({ name: id, frames: g.frames, step: g.step });
          if (g.step > 14) report.push(shape + " " + place + " " + id + ": step " + g.step.toFixed(1));
          await context.close();
        }
        const { context, page } = await open(THEMES[0], laptop, 1);
        await sheet(page, rows, "anims-" + shape + "-" + place + ".png");
        await context.close();
      }
      // Every template, on its way through the example: the opening, the
      // first lines, a change of speaker and the end.
      const { context: tc, page: tp } = await open(THEMES[0], laptop, 1, `window.__settings.videoShape = "${shape}";`);
      await openWs(tp);
      await wsSec(tp, "Templates");
      await tp.waitForTimeout(500);
      const tids = await tp.evaluate(() => [...document.querySelectorAll("[data-af-tpl]")].map((x) => x.getAttribute("data-af-tpl")));
      const rows = [];
      for (const id of tids) {
        await tp.evaluate((id) => document.querySelector('[data-af-tpl="' + id + '"]').click(), id);
        await tp.waitForTimeout(450);
        const g = await grab(tp, [0.3, 1.2, 2.5, 4, 6, 9, 12, 16, 20, -1].map((t) => (t < 0 ? 21.6 : t)));
        rows.push({ name: id, frames: g.frames, step: g.step });
      }
      await sheet(tp, rows, "templates-" + shape + ".png");
      await tc.close();
    }
    fs.writeFileSync(dir + "/audit-report.txt", report.length ? report.join("\n") + "\n" : "No frame changed brightness by more than 14 of 255 from the one before.\n");
    check(true, "the audit is saved in " + dir + ". " + (report.length ? report.length + " to look at: " + report.slice(0, 4).join("; ") : "Nothing over the step limit."));
  }
}

if (section("sharing files")) {
  console.log("Sharing: a look and the Director's prompt go into a file with no private words, and come back from one; a name in use becomes a copy");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, `window.__settings.videoByline = "by Pell Orrin"; window.__settings.videoLooks = [{ id: "l1", name: "Harbor", look: { videoFont: "type", videoByline: "by Pell Orrin", videoMarks: [{ id: "w1", text: "PELL" }], videoStickers: [{ id: "k9" }] } }];`);
    await openWs(page);
    await wsSec(page, "Saved looks");
    await page.waitForTimeout(300);
    const fileOf = async (sel) => {
      const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }).catch(() => null), page.evaluate((sel) => document.querySelector(sel).click(), sel)]);
      if (!dl) return null;
      const fs = await import("node:fs");
      return fs.readFileSync(await dl.path(), "utf8");
    };
    const plain = await fileOf("[data-af-lookshare]");
    const pb = plain ? JSON.parse(plain) : {};
    check(pb.kind === "look" && pb.version && pb.look.videoFont === "type" && !/Pell/.test(plain) && !pb.files, size.name + ": a shared look holds the look and its version, and not the line under the title or watermarks");
    await page.evaluate(() => document.querySelector("[data-af-lookfiles]").click());
    await page.waitForTimeout(200);
    const withFiles = JSON.parse((await fileOf("[data-af-lookshare]")) || "{}");
    check(withFiles.files && withFiles.files.stickers && withFiles.files.stickers.k9, size.name + ": with Include my pictures and fonts, the look's sticker picture is in the file");
    await page.evaluate((j) => (window.__pickJson = j), plain);
    await page.evaluate(() => document.querySelector("[data-af-lookadd]").click());
    await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector("[data-af-lookadd]").click());
    await page.waitForTimeout(500);
    const names = await page.evaluate(() => window.__settings.videoLooks.map((l) => l.name));
    check(names.join("|") === "Harbor|Harbor (copy)|Harbor (copy 2)", size.name + ": Add a look from a file adds it, as a copy when the name is in use (" + names.join(", ") + ")");
    // A shared look with pictures, a font and other files in it: only what
    // the look uses is put back, each with a new id the look points at.
    const pic = "data:image/png;base64,AAAA";
    const shared = {
      app: "Auto Foley", kind: "look", version: "1", name: "Lantern",
      look: { videoFont: "own:f1", videoBack1: { id: "main", name: "Main", kind: "picture" }, videoStickers: [{ id: "k9", x: 0.5, y: 0.5, w: 100, h: 100 }] },
      files: { backgrounds: { main: pic, b2: pic }, stickers: { k9: pic, k5: pic }, fonts: [{ id: "f1", name: "Lantern.ttf", base64: "AAEAAA==" }, { id: "f2", name: "Other.ttf", base64: "AAEAAA==" }], marks: { w1: pic }, moods: { "c1:calm": pic }, projects: [{ entry: { id: "pj1", name: "Quay" }, body: {} }] },
    };
    await page.evaluate((j) => { window.__pickJson = j; window.__restored = []; }, JSON.stringify(shared));
    await page.evaluate(() => document.querySelector("[data-af-lookadd]").click());
    await page.waitForTimeout(600);
    const got = await page.evaluate(() => ({ sent: (window.__restored || [])[0] || null, look: (window.__settings.videoLooks.find((l) => l.name === "Lantern") || {}).look || null }));
    const sent = got.sent || {};
    const bgIds = Object.keys(sent.backgrounds || {});
    const kIds = Object.keys(sent.stickers || {});
    check(!!got.look && bgIds.length === 1 && bgIds[0] !== "main" && got.look.videoBack1.id === bgIds[0], size.name + ": a shared look's background picture gets a new id, and the look uses it (" + bgIds.join(",") + ")");
    check(!!got.look && kIds.length === 1 && kIds[0] !== "k9" && got.look.videoStickers[0].id === kIds[0], size.name + ": a shared look's sticker gets a new id, and the look uses it");
    check(!!got.look && (sent.fonts || []).length === 1 && sent.fonts[0].id !== "f1" && got.look.videoFont === "own:" + sent.fonts[0].id, size.name + ": a shared look's font gets a new id, and the look uses it");
    check(!sent.projects && !sent.moods && !sent.marks, size.name + ": projects, mood pictures and watermarks in a shared look file are left out (" + Object.keys(sent).join(",") + ")");
    await page.click('[data-af-ws="close"]').catch(() => {});
    await page.waitForTimeout(300);
    await page.click('.af-tab[data-tab="director"]');
    await page.waitForTimeout(400);
    const dir = JSON.parse((await fileOf("[data-af-promptshare]")) || "{}");
    check(dir.kind === "director" && "askNotes" in dir && "skipPatterns" in dir && !("cast" in dir), size.name + ": the shared prompt holds the prompt, notes and patterns, and not the cast");
    await page.evaluate(() => { window.__pickJson = JSON.stringify({ app: "Auto Foley", kind: "director", version: "1", prompt: "<the_director>Shared.</the_director>", askNotes: {}, engineNotes: {}, decisionQuestions: {}, skipPatterns: "" }); window.__asked = 0; });
    await page.evaluate(() => document.querySelector("[data-af-promptadd]").click());
    await page.waitForTimeout(600);
    const took = await page.evaluate(() => ({ asked: window.__asked, variant: window.__askedVariant, prompt: window.__settings.prompt }));
    check(took.asked === 1 && took.variant === "danger" && /Shared/.test(took.prompt), size.name + ": Add from a file asks first, then uses the shared prompt");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("background blur")) {
  console.log("A blurred background picture is as soft in a small preview as in the saved video");
  // Black and white stripes, which show how soft the blur is.
  const maker = await browser.newPage();
  const PIC = await maker.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 960; c.height = 540;
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, 960, 540);
    g.fillStyle = "#fff"; for (let x = 0; x < 960; x += 48) g.fillRect(x, 0, 24, 540);
    return c.toDataURL("image/png");
  });
  await maker.close();
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  // The top band of the frame, where no words are, at one small size.
  const band = async (scale) => {
    const { context, page } = await open(THEMES[0], size, 1, `window.__previewScale = ${scale}; Object.assign(window.__settings, { videoBacks: [{ id: "main", name: "Main", kind: "picture", color: "#000000", fill: "solid", stops: [], dir: "down", dim: 0, blur: 12, shapes: [], use: "match", moods: [], places: [] }], videoBackPick: "main", videoEdges: 0, videoTitleOn: false }); window.__videoBgs = { main: "${PIC}" };`);
    await openWs(page);
    await page.waitForTimeout(800);
    const out = await page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      r.value = "2";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => setTimeout(x, 200));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const s = document.createElement("canvas"); s.width = 320; s.height = 180;
      const g = s.getContext("2d"); g.drawImage(c, 0, 0, 320, 180);
      return { w: c.width, px: Array.from(g.getImageData(0, 10, 320, 30).data) };
    });
    await context.close();
    return out;
  };
  const video = await band(1);
  for (const scale of [0.5, 0.25]) {
    const small = await band(scale);
    let n = 0;
    for (let i = 0; i < video.px.length; i += 4) n += Math.abs(video.px[i] - small.px[i]);
    const avg = n / (video.px.length / 4);
    check(small.w < video.w && avg < 12, "a preview drawn at " + small.w + " pixels wide blurs the background as the " + video.w + "-pixel video does (difference " + avg.toFixed(1) + ")");
  }
}

if (section("leaving while trying")) {
  console.log("Leaving the Studio while a template is tried puts the look back, and nothing tried is kept; Escape in a box only leaves the box");
  const STORE = "lv-auto-foley:settings:v1";
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const frame = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      r.value = "9";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      return document.querySelector("[data-af-videopreview]").toDataURL("image/png");
    });
    // The test page has no storage of its own, so the browser's copy is
    // read only where there is one.
    const kept = () => page.evaluate((k) => { let local = null; try { local = localStorage.getItem(k); } catch (_) {} return { local, account: window.__settings ? JSON.stringify(window.__settings) : null }; }, STORE);
    const lookOf = (json) => {
      if (!json) return "";
      const o = JSON.parse(json);
      return JSON.stringify([o.videoFont, o.videoInk, o.videoBacks, o.videoBackPick, o.videoAnims, o.videoWords, o.videoMove]);
    };
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForTimeout(500);
    // A look of the reader's own, kept in this browser and on the account.
    await page.click('[data-af-tpl="neon"]');
    await page.waitForTimeout(300);
    await page.click("[data-af-tplback]");
    await page.waitForTimeout(900);
    const mine = await kept();
    const mineFrame = await frame();
    // A template tried is never kept, in this browser or on the account.
    await page.click('[data-af-tpl="neon"]');
    await page.waitForTimeout(900);
    const during = await kept();
    check(lookOf(during.local) === lookOf(mine.local) && lookOf(during.account) === lookOf(mine.account), size.name + ": a template being tried is not kept in this browser or on the account");
    check((await frame()) !== mineFrame, size.name + ": the preview shows the template tried");
    // Close leaves the Studio and puts the look back.
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(500);
    await openWs(page);
    await page.waitForTimeout(400);
    check((await frame()) === mineFrame, size.name + ": after Close while trying, the Studio opens with the reader's own look");
    // Escape in a text box only leaves the box, and Escape outside one
    // closes the Studio, with the look put back.
    await wsSec(page, "Templates");
    await page.waitForTimeout(400);
    await page.click('[data-af-tpl="neon"]');
    await page.waitForTimeout(500);
    const boxed = await page.evaluate(() => {
      const ws = document.querySelector("[data-af-ws]");
      const sel = ws.querySelector(".af-ws-picker select");
      for (const o of [...sel.options]) {
        sel.value = o.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        const box = [...ws.querySelectorAll('input[type="text"], input[type="number"], input:not([type]), textarea')].find((x) => x.offsetParent && !x.disabled);
        if (box) {
          box.setAttribute("data-test-escbox", "");
          return o.textContent;
        }
      }
      return "";
    });
    check(!!boxed, size.name + ": a text box is found in the Studio (" + boxed + ")");
    await page.focus("[data-test-escbox]");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({ open: !!document.querySelector("[data-af-ws] [data-af-videopreview]"), focused: document.activeElement && document.activeElement.hasAttribute("data-test-escbox") }));
    check(after.open, size.name + ": Escape in a text box does not close the Studio");
    if (!size.touch) check(!after.focused, size.name + ": with a mouse, Escape in a text box leaves the box");
    await page.evaluate(() => document.querySelector("[data-af-ws] [data-af-videopreview]").focus());
    await page.evaluate(() => { const ws = document.querySelector("[data-af-ws]"); ws.focus && ws.focus(); });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    check(!(await page.locator("[data-af-ws] [data-af-videopreview]").count()), size.name + ": Escape outside a box closes the Studio");
    await openWs(page);
    await page.waitForTimeout(400);
    check((await frame()) === mineFrame, size.name + ": after Escape while trying, the Studio opens with the reader's own look");
    const end = await kept();
    check(lookOf(end.local) === lookOf(mine.local) && lookOf(end.account) === lookOf(mine.account), size.name + ": the template tried was never kept");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("light opening")) {
  console.log("A light template opens from a darker tint of its own background, gently; a dark one still opens from black");
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  const steps = async (tpl) => {
    const { context, page } = await open(THEMES[0], size, 1);
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForTimeout(400);
    await page.click('[data-af-tpl="' + tpl + '"]');
    await page.waitForTimeout(1500);
    const r = await page.evaluate(async () => {
      const s = document.querySelector("[data-af-scrub] input");
      s.step = "any";
      const means = [];
      for (let t = 0; t <= 1.2; t += 1 / 30) {
        s.value = String(t); s.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const c = document.querySelector("[data-af-videopreview]");
        const k = document.createElement("canvas"); k.width = 64; k.height = 36;
        const g = k.getContext("2d"); g.drawImage(c, 0, 0, 64, 36);
        const d = g.getImageData(0, 0, 64, 36).data;
        let sum = 0; for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        means.push(sum / (d.length / 4));
      }
      let step = 0;
      for (let i = 1; i < means.length; i++) step = Math.max(step, Math.abs(means[i] - means[i - 1]));
      return { step, first: means[0], last: means[means.length - 1] };
    });
    await context.close();
    return r;
  };
  for (const tpl of ["blush", "paper", "cats"]) {
    const r = await steps(tpl);
    check(r.step < 6 && r.first > 100, tpl + ": the light template opens gently, from a darker tint, not black (largest step " + r.step.toFixed(1) + ", first frame " + Math.round(r.first) + ")");
  }
  const dark = await steps("plain");
  check(dark.first < 12, "plain: a dark template still opens from black (first frame " + Math.round(dark.first) + ")");
}

if (section("stickers")) {
  console.log("Stickers: drawn where they are put, flipped, mixed, filling the frame, behind the words, at their times, and edited on a phone and a laptop");
  // The pictures the checks use, drawn once in a page of their own.
  const maker = await browser.newPage();
  const PICS = await maker.evaluate(() => {
    const make = (w, h, paint) => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")); return c.toDataURL("image/png"); };
    return {
      // Red on the left, blue on the right.
      rb: make(200, 100, (g) => { g.fillStyle = "#ff0000"; g.fillRect(0, 0, 100, 100); g.fillStyle = "#0000ff"; g.fillRect(100, 0, 100, 100); }),
      // Black on the left, white on the right.
      bw: make(200, 100, (g) => { g.fillStyle = "#000000"; g.fillRect(0, 0, 100, 100); g.fillStyle = "#ffffff"; g.fillRect(100, 0, 100, 100); }),
      green: make(64, 64, (g) => { g.fillStyle = "#00ff00"; g.fillRect(0, 0, 64, 64); }),
      // A green dot with see-through corners.
      dot: make(100, 100, (g) => { g.fillStyle = "#00ff00"; g.beginPath(); g.arc(50, 50, 40, 0, Math.PI * 2); g.fill(); }),
    };
  });
  await maker.close();
  const sticker = (over) => Object.assign({ id: "k1", x: 0.5, y: 0.5, w: 400, h: 200, rot: 0, clear: 0, flipX: false, flipY: false, blend: "normal", cover: false, layer: "top", when: "all", from: 0, secs: 4, backs: [], lock: false }, over);
  const PLAIN = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "color", color: "#808080", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false; window.__settings.videoPics = false; window.__settings.videoNames = false; window.__settings.videoCaptions = false; window.__settings.videoBox = false;`;
  const laptop = SIZES.find((x) => !x.touch) || SIZES[0];
  // The preview at a time, as a function that reads a pixel by where it is,
  // from 0 to 1 each way.
  const frameAt = async (page, at) => page.evaluate(async (at) => {
    const r = document.querySelector("[data-af-scrub] input");
    if (r && at !== null) {
      r.step = "any";
      r.value = String(at);
      r.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await new Promise((x) => setTimeout(x, 200));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const c = document.querySelector("[data-af-videopreview]");
    return { w: c.width, h: c.height, d: Array.from(c.getContext("2d").getImageData(0, 0, c.width, c.height).data) };
  }, at);
  const px = (f, nx, ny) => { const x = Math.min(f.w - 1, Math.round(nx * f.w)), y = Math.min(f.h - 1, Math.round(ny * f.h)); const i = (y * f.w + x) * 4; return [f.d[i], f.d[i + 1], f.d[i + 2]]; };
  const near = (a, b, by = 40) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= by;
  const greenShare = (f) => { let n = 0; for (let i = 0; i < f.d.length; i += 4) if (f.d[i + 1] > 200 && f.d[i] < 60 && f.d[i + 2] < 60) n++; return n / (f.d.length / 4); };
  const shot = async (list, pics, extra = "", at = 2) => {
    const o = await open(THEMES[0], laptop, 1, PLAIN + extra + `window.__settings.videoStickers = ${JSON.stringify(list)}; window.__stickers = ${JSON.stringify(pics)};`);
    await openWs(o.page);
    await o.page.waitForTimeout(700);
    const f = await frameAt(o.page, at);
    const errs = o.errors.slice();
    await o.context.close();
    return { f, errs };
  };
  {
    // Placed at 30% across and down: its left half is red there.
    const { f, errs } = await shot([sticker({ x: 0.3, y: 0.3 })], { k1: PICS.rb });
    const u = Math.min(f.w, f.h) / 1080;
    const left = px(f, 0.3 - (100 * u) / f.w, 0.3);
    const right = px(f, 0.3 + (100 * u) / f.w, 0.3);
    check(near(left, [255, 0, 0]) && near(right, [0, 0, 255]) && near(px(f, 0.5, 0.5), [128, 128, 128]), "a sticker shows where it is put, red then blue (" + JSON.stringify([left, right]) + ")");
    check(!errs.length, "no page errors. " + errs.slice(0, 2).join(" | "));
  }
  {
    const { f } = await shot([sticker({ x: 0.3, y: 0.3, flipX: true })], { k1: PICS.rb });
    const u = Math.min(f.w, f.h) / 1080;
    const left = px(f, 0.3 - (100 * u) / f.w, 0.3);
    check(near(left, [0, 0, 255]), "Flip across mirrors it: blue is on the left (" + JSON.stringify(left) + ")");
    const { f: g } = await shot([sticker({ x: 0.3, y: 0.3, rot: 90, flipY: true, w: 200, h: 100 })], { k1: PICS.rb });
    check(!near(px(g, 0.3, 0.3 - (40 * u) / g.h), [128, 128, 128]), "a turned sticker draws on its turned box");
  }
  {
    const u0 = (f) => Math.min(f.w, f.h) / 1080;
    const { f: scr } = await shot([sticker({ blend: "screen" })], { k1: PICS.bw });
    const darkS = px(scr, 0.5 - (100 * u0(scr)) / scr.w, 0.5);
    const lightS = px(scr, 0.5 + (100 * u0(scr)) / scr.w, 0.5);
    check(near(darkS, [128, 128, 128]) && near(lightS, [255, 255, 255]), "Screen makes the black part vanish and keeps the white (" + JSON.stringify([darkS, lightS]) + ")");
    const { f: mul } = await shot([sticker({ blend: "multiply" })], { k1: PICS.bw });
    const darkM = px(mul, 0.5 - (100 * u0(mul)) / mul.w, 0.5);
    const lightM = px(mul, 0.5 + (100 * u0(mul)) / mul.w, 0.5);
    check(near(darkM, [0, 0, 0]) && near(lightM, [128, 128, 128]), "Multiply darkens: black stays and white vanishes (" + JSON.stringify([darkM, lightM]) + ")");
    const { f: see } = await shot([sticker({ clear: 50 })], { k1: PICS.bw });
    const halfS = px(see, 0.5 - (100 * u0(see)) / see.w, 0.5);
    check(halfS[0] > 40 && halfS[0] < 90, "See-through at 50% lets the background show through (" + JSON.stringify(halfS) + ")");
    const { f: dot } = await shot([sticker({ w: 400, h: 400 })], { k1: PICS.dot });
    check(near(px(dot, 0.5, 0.5), [0, 255, 0]) && near(px(dot, 0.5 + (190 * u0(dot)) / dot.w, 0.5 - (190 * u0(dot)) / dot.h), [128, 128, 128]), "the see-through corners of a picture stay see-through");
  }
  {
    const { f } = await shot([sticker({ cover: true, w: 40, h: 20 })], { k1: PICS.rb });
    check(near(px(f, 0.02, 0.02), [255, 0, 0]) && near(px(f, 0.98, 0.98), [0, 0, 255]) && near(px(f, 0.02, 0.98), [255, 0, 0]), "Fill the frame covers the whole frame");
  }
  {
    // Words on, with a green picture over the whole frame: over everything
    // it hides them, behind the words it does not.
    const words = `window.__settings.videoInk = "#ffffff"; window.__settings.videoWordFill = "solid";`;
    const non = (f) => 1 - greenShare(f);
    const { f: top } = await shot([sticker({ cover: true })], { k1: PICS.green }, words, 3);
    const { f: back } = await shot([sticker({ cover: true, layer: "back" })], { k1: PICS.green }, words, 3);
    check(non(top) < 0.002 && non(back) > 0.003, "behind the words, a sticker does not cover the words (" + [non(top).toFixed(4), non(back).toFixed(4)].join(" over, ") + " behind)");
  }
  {
    const o = await open(THEMES[0], laptop, 1, PLAIN + `window.__settings.videoStickers = ${JSON.stringify([sticker({ cover: true, when: "from", from: 2, secs: 2 })])}; window.__stickers = ${JSON.stringify({ k1: PICS.green })};`);
    await openWs(o.page);
    await o.page.waitForTimeout(700);
    const at = [];
    for (const t of [0.5, 3, 6]) at.push(greenShare(await frameAt(o.page, t)));
    check(at[0] < 0.01 && at[1] > 0.95 && at[2] < 0.01, "a sticker from 2 seconds for 2 seconds shows only then (" + at.map((x) => x.toFixed(2)).join(", ") + ")");
    await o.context.close();
  }
  // The editor, at each size.
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, PLAIN);
    await openWs(page);
    await wsSec(page, "Stickers");
    await page.evaluate((url) => (window.__pickPic = { url, name: "dot.png" }), PICS.rb);
    await page.click("[data-af-sticker-add]");
    await page.waitForTimeout(900);
    const added = await page.evaluate(() => ({ list: window.__settings.videoStickers, kept: Object.keys(window.__stickers || {}).length, said: (document.querySelector("[data-af-sticker-status]") || {}).textContent }));
    const k = (added.list || [])[0];
    check(k && Math.abs(k.w / k.h - 2) < 0.05 && added.kept === 1, size.name + ": Add a sticker keeps the picture and sizes it to its shape (" + JSON.stringify(k && [k.w, k.h]) + ")");
    const hint1 = await page.evaluate(() => document.querySelector("[data-af-sticker-blend]").closest(".af-col, [data-af-row]").parentElement.textContent);
    await page.selectOption("[data-af-sticker-blend]", "screen");
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => ({ blend: window.__settings.videoStickers[0].blend, text: document.querySelector("[data-af-sticker-edit]").textContent }));
    check(after.blend === "screen" && /black parts vanish/.test(after.text) && !/black parts vanish/.test(hint1), size.name + ": the overlay type is saved and its hint changes with it");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the sticker editor fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    await page.click('[data-af-sticker-act="dup"]');
    await page.waitForTimeout(700);
    const two = await page.evaluate(() => ({ n: window.__settings.videoStickers.length, ids: window.__settings.videoStickers.map((x) => x.id), kept: Object.values(window.__stickers || {}).filter(Boolean).length }));
    check(two.n === 2 && two.ids[0] !== two.ids[1] && two.kept === 2, size.name + ": Duplicate adds a copy with a picture of its own (" + JSON.stringify(two) + ")");
    await page.click('[data-af-sticker-act="lock"]');
    await page.waitForTimeout(300);
    await page.evaluate(() => (window.__asked = 0));
    await page.click('[data-af-sticker-act="delete"]');
    await page.waitForTimeout(500);
    const locked = await page.evaluate(() => ({ asked: window.__asked, n: window.__settings.videoStickers.length }));
    check(locked.asked === 0 && locked.n === 2, size.name + ": a locked sticker is not deleted");
    await page.click('[data-af-sticker-act="lock"]');
    await page.waitForTimeout(300);
    await page.click('[data-af-sticker-act="delete"]');
    await page.waitForTimeout(700);
    const gone = await page.evaluate(() => ({ asked: window.__asked, n: window.__settings.videoStickers.length }));
    check(gone.asked === 1 && gone.n === 1, size.name + ": Delete asks first, then takes the sticker out (" + JSON.stringify(gone) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // Dragged with UI Scale on, a sticker lands under the pointer.
  for (const zoom of [1, 1.25, 0.85]) {
    const { context, page, errors } = await open(THEMES[0], laptop, zoom, PLAIN + `window.__settings.videoStickers = ${JSON.stringify([sticker({})])}; window.__stickers = ${JSON.stringify({ k1: PICS.rb })};`);
    await openWs(page);
    await page.waitForTimeout(900);
    await wsSec(page, "Stickers");
    await page.waitForTimeout(400);
    const moved = await page.evaluate(async () => {
      const c = document.querySelector("[data-af-videopreview]");
      c.scrollIntoView({ block: "center" });
      await new Promise((x) => setTimeout(x, 200));
      const r = c.getBoundingClientRect();
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 3, pointerType: "mouse", isPrimary: true }));
      ev("pointerdown", r.left + r.width * 0.5, r.top + r.height * 0.5);
      ev("pointermove", r.left + r.width * 0.6, r.top + r.height * 0.6);
      ev("pointermove", r.left + r.width * 0.7, r.top + r.height * 0.7);
      ev("pointerup", r.left + r.width * 0.7, r.top + r.height * 0.7);
      await new Promise((x) => setTimeout(x, 700));
      const k = window.__settings.videoStickers[0];
      return { x: k.x, y: k.y };
    });
    check(Math.abs(moved.x - 0.7) < 0.03 && Math.abs(moved.y - 0.7) < 0.03, "zoom " + zoom + ": a sticker dragged on the preview lands under the pointer (" + JSON.stringify(moved) + ")");
    const f = await frameAt(page, null);
    const u = Math.min(f.w, f.h) / 1080;
    check(near(px(f, 0.7 - (100 * u) / f.w, 0.7), [255, 0, 0]), "zoom " + zoom + ": the dragged sticker is drawn where it was dropped");
    check(!errors.length, "zoom " + zoom + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("template use matches")) {
  console.log("With a long-used account, Use this template draws exactly what trying it drew, in every scene, for every template");
  // A long-time reader's settings.
  const PIC = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEJMDKgASYGBAAk1QH/a1UJMAAAAABJRU5ErkJggg==";
  const OLD = (shape) => `Object.assign(window.__settings, {
    colorCharacter: "#ff8800", colorNpc: "#00aaff", colorPersona: "#33ff99", colorNarrator: "#aaaaaa", videoOwnColors: false, videoShape: "${shape}",
    videoByline: "by Someone", videoMarks: [{ id: "w1", text: "MINE", pic: false, place: "br", size: 80, strength: 100, when: "all", from: 0, secs: 4, backs: [] }],
    videoBacks: [
      { id: "main", name: "Main", kind: "picture", color: "#203040", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] },
      { id: "b2", name: "Shop", kind: "design", color: "#402010", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [{ id: "s1", kind: "ellipse", x: 0.2, y: 0.2, w: 300, h: 300, rot: 0, fill: "#00ff00", grad: "none", stops: [], dir: "down", clear: 0, text: "" }], use: "match", moods: ["calm"], places: ["shop"] },
      { id: "b3", name: "Tense", kind: "color", color: "#600000", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: ["tense"], places: [] },
    ],
    videoBackPick: "main",
    videoLooks: [{ id: "lk1", name: "Mine", look: { videoFont: "type", videoInk: "#ff00ff" } }],
    videoWords: "light", videoFont: "type", videoInk: "#ff00ff",
  }); window.__videoBgs = { main: "${PIC}" };`;
  const frame = (page, at) => page.evaluate(async (at) => {
    const r = document.querySelector("[data-af-scrub] input");
    r.step = "any";
    r.value = String(at);
    r.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((x) => setTimeout(x, 120));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const c = document.querySelector("[data-af-videopreview]");
    const s = document.createElement("canvas"); s.width = 192; s.height = Math.round((192 * c.height) / c.width);
    const g = s.getContext("2d"); g.drawImage(c, 0, 0, s.width, s.height);
    return Array.from(g.getImageData(0, 0, s.width, s.height).data);
  }, at);
  const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n / (a.length / 4); };
  const OUT = process.env.UI_TEMPLATES || "";
  for (const [size, shape] of [[SIZES.find((x) => !x.touch) || SIZES[0], "wide"], [SIZES[0], "tall"]]) {
    const { context, page, errors } = await open(THEMES[0], size, 1, OLD(shape));
    await openWs(page);
    // A project open, as a reader working on one would have.
    await wsSec(page, "Projects");
    await page.click("[data-af-projectnew]");
    await page.waitForTimeout(700);
    await wsSec(page, "Templates");
    await page.waitForTimeout(1200);
    const bad = [];
    for (const t of TEMPLATE_LOOKS) {
      await page.click('[data-af-tpl="' + t.id + '"]');
      await page.waitForTimeout(900);
      const a1 = await frame(page, 9.0), a2 = await frame(page, 20.2);
      await page.click("[data-af-tpluse]");
      await page.waitForTimeout(1200);
      const b1 = await frame(page, 9.0), b2 = await frame(page, 20.2);
      const left = await page.evaluate((look) => Object.keys(look).filter((k) => JSON.stringify(window.__settings[k]) !== JSON.stringify(look[k])), t.look);
      const d1 = differ(a1, b1), d2 = differ(a2, b2);
      if (d1 > 0.002 || d2 > 0.002 || left.length) bad.push(t.id + " (" + (d1 * 100).toFixed(1) + "%, " + (d2 * 100).toFixed(1) + "%" + (left.length ? ", settings " + left.join(" ") : "") + ")");
    }
    check(!bad.length, size.name + ", " + shape + ": after Use this template, both scenes draw what trying it drew, and every setting is the template's. Not: " + bad.join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

// UI_SHEET_OUT=file.png draws every newer shape large and small, to look at
// by eye.
if (process.env.UI_SHEET_OUT && section("shapes sheet")) {
  const kinds = (process.env.UI_SHEET_KINDS || "cat,dog,bunny,paw,bone,fish,carrot,bat,rose,checker,broken,heart,star,sparkle,cloud,moon").split(",");
  const fills = ["#f4b183", "#9ec5e8", "#d8c2f0", "#e8a0a0", "#f2ead8", "#7fb3d5", "#f08a3c", "#3a2a4a", "#c0304a", "#111111", "#e0407a", "#ff8fb1", "#ffd75e", "#ffffff", "#e8eef7", "#f4ecd0"];
  const shapes = [];
  kinds.forEach((k, i) => {
    const big = { id: "a" + i, kind: k, x: 0.07 + (i % 8) * 0.122, y: i < 8 ? 0.22 : 0.62, w: k === "checker" ? 220 : 170, h: k === "checker" ? 60 : 170, rot: 0, fill: fills[i], grad: "none", stops: [], dir: "down", clear: 0, text: "" };
    shapes.push(big);
    shapes.push(Object.assign({}, big, { id: "b" + i, y: big.y + 0.2, w: big.w / 3, h: big.h / 3 }));
  });
  const pre = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#8a8a8a", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: ${JSON.stringify(shapes)}, use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoEdges = 0; window.__settings.videoTitleOn = false; window.__settings.videoPics = false; window.__settings.videoNames = false; window.__settings.videoInk = "#8a8a8a";`;
  const { context, page } = await open(THEMES[0], SIZES[1], 1, pre);
  await openWs(page);
  await page.waitForTimeout(800);
  const png = await page.evaluate(() => document.querySelector("[data-af-videopreview]").toDataURL("image/png").split(",")[1]);
  (await import("node:fs")).writeFileSync(process.env.UI_SHEET_OUT, Buffer.from(png, "base64"));
  await context.close();
}

if (section("quiet speaker")) {
  console.log("Two speakers on screen: the quiet one fades into a colored background, not toward black");
  const size = SIZES.find((x) => !x.touch) || SIZES[0];
  const run = async (quiet) => {
    const o = await open(THEMES[0], size, 1, `Object.assign(window.__settings, { videoQuiet: "${quiet}", videoQuietStrength: 60, videoWords: "all", videoBacks: [{ id: "main", name: "Main", kind: "color", color: "#d06a1a", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }], videoBackPick: "main", videoEdges: 0, videoPicRing: false });`);
    await openWs(o.page);
    await o.page.waitForTimeout(800);
    const got = await o.page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      r.value = "15.4";
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      // The darkest of the two pictures: the band where they sit, left and
      // right halves, measured by how far each is from the background.
      const bg = [0xd0, 0x6a, 0x1a];
      const half = (x0, x1) => { let n = 0, dist = 0, lum = 0; for (let y = Math.floor(c.height * 0.2); y < c.height * 0.5; y += 3) for (let x = Math.floor(x0); x < x1; x += 3) { const i = (y * c.width + x) * 4; const dd = Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]); if (dd > 40) { n++; dist += dd; lum += d[i] + d[i + 1] + d[i + 2]; } } return { n, dist: n ? dist / n : 0, lum: n ? lum / n : 0 }; };
      return { left: half(c.width * 0.3, c.width * 0.5), right: half(c.width * 0.5, c.width * 0.7) };
    });
    await o.context.close();
    return got;
  };
  const none = await run("none"), fade = await run("fade"), dark = await run("darken");
  // The quiet one is the half whose picture changed most from No change.
  const side = Math.abs(fade.left.dist - none.left.dist) > Math.abs(fade.right.dist - none.right.dist) ? "left" : "right";
  check(none[side].n > 0 && fade[side].dist < none[side].dist - 10 && fade[side].lum > dark[side].lum + 20, size.name + ": with Fade the quiet picture moves toward the background color, and with Darken it goes darker (" + JSON.stringify({ side, none: none[side], fade: fade[side], dark: dark[side] }) + ")");
}

if (section("lock and focus")) {
  console.log("A locked shape stays put but can be picked; Lock all stops every shape; the timeline locks; focus mode shows only the preview");
  const SHAPES = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#202020", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [{ id: "s1", kind: "rect", x: 0.3, y: 0.3, w: 300, h: 200, rot: 0, fill: "#ff0000", grad: "none", stops: [], dir: "down", clear: 0, text: "", lock: true }, { id: "s2", kind: "ellipse", x: 0.7, y: 0.7, w: 240, h: 240, rot: 0, fill: "#00ff00", grad: "none", stops: [], dir: "down", clear: 0, text: "" }], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main";`;
  for (const size of SIZES) {
    for (const z of size.touch ? [1] : [1, 1.25, 0.85]) {
      const say = size.name + (z !== 1 ? " at " + z : "");
      const { context, page, errors } = await open(THEMES[0], size, z, SHAPES);
      await openWs(page);
      await wsSec(page, "Background");
      await page.waitForTimeout(600);
      const pos = () => page.evaluate(() => window.__settings.videoBacks[0].shapes.map((x) => [x.id, x.x, x.y, x.w, x.rot]));
      const canvasAt = async (fx, fy) => { const r = await page.locator("[data-af-videopreview]").boundingBox(); return [r.x + r.width * fx, r.y + r.height * fy]; };
      const dragFrom = async (fx, fy, dx, dy) => {
        const [x, y] = await canvasAt(fx, fy);
        await page.mouse.move(x, y); await page.mouse.down();
        for (let k = 1; k <= 5; k++) await page.mouse.move(x + (dx * k) / 5, y + (dy * k) / 5);
        await page.mouse.up(); await page.waitForTimeout(500);
      };
      // On a phone, Lock all and Focus are in the More menu.
      const press = async (id) => {
        if (!size.touch) return page.click('[data-af-ws="' + id + '"]');
        await page.tap('[data-af-ws="more"]');
        await page.waitForTimeout(300);
        await page.tap('[data-af-moreitem="' + id + '"]');
      };
      const before = await pos();
      await dragFrom(0.3, 0.3, 80, 40);
      const afterLocked = await pos();
      const picked = await page.evaluate(() => !!document.querySelector('[data-af-shape-act="lock"][aria-pressed="true"]'));
      check(JSON.stringify(afterLocked[0]) === JSON.stringify(before[0]) && picked, say + ": a drag on a locked shape picks it but does not move it");
      await page.keyboard.press("Delete");
      await page.waitForTimeout(300);
      await page.locator("[data-af-videopreview]").focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(400);
      check((await pos()).length === 2 && JSON.stringify((await pos())[0]) === JSON.stringify(before[0]), say + ": Delete and the arrow keys leave it as it is");
      await dragFrom(0.7, 0.7, -60, -30);
      const moved = await pos();
      check(moved[1][1] !== before[1][1], say + ": an unlocked shape still moves");
      await press("lockall");
      await page.waitForTimeout(300);
      const was = await pos();
      await dragFrom(0.7 + (moved[1][1] - before[1][1]), 0.7 + (moved[1][2] - before[1][2]), 60, 30);
      check(JSON.stringify(await pos()) === JSON.stringify(was) && (await page.getAttribute('[data-af-ws="lockall"]', "aria-pressed")) === "true", say + ": Lock all stops every shape, and shows that it is on");
      await press("lockall");
      // Focus mode.
      const panelScroll = await page.evaluate(() => { const p = document.querySelector("[data-af-ws-panel]"); p.scrollTop = 120; return p.scrollTop; });
      const pvBefore = (await page.locator("[data-af-videopreview]").boundingBox()).width;
      await press("focus");
      await page.waitForTimeout(600);
      const inFocus = await page.evaluate(() => ({ rail: getComputedStyle(document.querySelector("[data-af-ws-rail]")).display, panel: getComputedStyle(document.querySelector("[data-af-ws-panel]")).display, line: (() => { const l = document.querySelector("[data-af-timeline]"); return !l || getComputedStyle(l).display === "none" || l.hidden; })(), play: !!document.querySelector('[data-af-studio="play"]').offsetParent }));
      const pvFocus = (await page.locator("[data-af-videopreview]").boundingBox()).width;
      check(inFocus.rail === "none" && inFocus.panel === "none" && inFocus.line && inFocus.play && pvFocus >= pvBefore, say + ": focus hides the rails and the timeline, keeps Play, and the preview takes the space (" + Math.round(pvBefore) + " to " + Math.round(pvFocus) + ")");
      if (size.touch) {
        const [x, y] = await canvasAt(0.95, 0.05);
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(300);
        const hidden = await page.evaluate(() => document.querySelector("[data-af-ws]").hasAttribute("data-af-focus-idle"));
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(300);
        const shown = await page.evaluate(() => !document.querySelector("[data-af-ws]").hasAttribute("data-af-focus-idle"));
        check(hidden && shown, say + ": a tap on the preview hides the controls, and another shows them");
      } else {
        await page.waitForTimeout(3300);
        const idle = await page.evaluate(() => document.querySelector("[data-af-ws]").hasAttribute("data-af-focus-idle"));
        await page.mouse.move(20, 20);
        await page.waitForTimeout(200);
        const back = await page.evaluate(() => !document.querySelector("[data-af-ws]").hasAttribute("data-af-focus-idle"));
        check(idle && back, say + ": the controls fade after a few seconds, and come back when the mouse moves");
      }
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
      const after = await page.evaluate(() => ({ focus: document.querySelector("[data-af-ws]").hasAttribute("data-af-focus"), open: !!document.querySelector("[data-af-ws]"), scroll: document.querySelector("[data-af-ws-panel]").scrollTop }));
      check(!after.focus && after.open && after.scroll === panelScroll, say + ": Escape leaves focus first, with the panel where it was (" + JSON.stringify(after) + ")");
      // The timeline lock, with a performance.
      if (z === 1) {
        await page.evaluate(() => { window.__wav = [0.2, 0.8]; window.__clipMs = 200; });
        await pressMessage(page);
        await page.waitForTimeout(2500);
        await wsSec(page, "The performance and scenes");
        await page.waitForTimeout(800);
        if (await page.$("[data-af-linelock]")) {
          await page.click("[data-af-linelock]");
          await page.waitForTimeout(800);
          const locked = await page.evaluate(() => ({ handles: document.querySelectorAll("[data-af-trimh]").length, cut: document.querySelector("[data-af-cut]").disabled }));
          check(locked.handles === 0 && locked.cut, say + ": Lock the timeline takes the trim handles away and turns Cut it out off");
        }
      }
      const m = await page.evaluate(MEASURE, size.touch);
      check(!m.overflow.length && !m.small.length, say + ": it fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("built-in look")) {
  console.log("Back to the built-in look puts back exactly the look a fresh account draws");
  const frame = (page) => page.evaluate(async () => {
    const r = document.querySelector("[data-af-scrub] input");
    r.step = "any"; r.value = "9.0"; r.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((x) => setTimeout(x, 150));
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const c = document.querySelector("[data-af-videopreview]");
    const s = document.createElement("canvas"); s.width = 192; s.height = 108;
    s.getContext("2d").drawImage(c, 0, 0, 192, 108);
    return Array.from(s.getContext("2d").getImageData(0, 0, 192, 108).data);
  });
  const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (a.length / 4); };
  for (const size of SIZES) {
    const fresh = await open(THEMES[0], size);
    await openWs(fresh.page);
    await fresh.page.waitForTimeout(900);
    const ref = await frame(fresh.page);
    await fresh.context.close();
    const { context, page, errors } = await open(THEMES[0], size);
    await openWs(page);
    await wsSec(page, "Templates");
    await page.waitForTimeout(500);
    await page.click('[data-af-tpl="neon"]');
    await page.waitForTimeout(500);
    await page.click("[data-af-tpluse]");
    await page.waitForTimeout(700);
    await wsSec(page, "Shape and words");
    await page.evaluate(() => { const r = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "appear")); r.value = "appear"; r.dispatchEvent(new Event("change", { bubbles: true })); });
    await page.waitForTimeout(400);
    await wsSec(page, "Templates");
    await page.waitForTimeout(400);
    await page.click("[data-af-tplhome]");
    await page.waitForTimeout(1200);
    const got = await frame(page);
    check(differ(ref, got) < 0.003, size.name + ": after a template and a change, Back to the built-in look draws the same frame as a fresh account (" + (differ(ref, got) * 100).toFixed(2) + "% differ)");
    await page.click('[data-af-ws="undo"]');
    await page.waitForTimeout(900);
    check(await page.evaluate(() => window.__settings.videoWords === "appear"), size.name + ": and one Undo takes it back");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("snapping")) {
  console.log("A shape snaps to the middle with a guide, moves freely with the switch off or Alt held, and turns onto 90 degrees");
  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + `;(() => {
      const one = { id: "s1", kind: "rect", x: 0.3, y: 0.3, w: 300, h: 200, rot: 0, fill: "#c03030", grad: "none", stops: ["#141218"], dir: "down", clear: 0, text: "" };
      window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#101018", fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [one], use: "match", moods: [], places: [] }];
      window.__settings.videoBackPick = "main";
    })()`);
    const say = size.name + " at " + zoom;
    await openWs(page);
    await wsSec(page, "Background");
    await page.locator('[data-af-shape="s1"]').click();
    await page.waitForTimeout(300);
    // Drags the shape's middle to a point given as a part of the frame,
    // read back from the shape as saved.
    const drag = (to, alt) => page.evaluate(async ([to, alt]) => {
      const c = document.querySelector("[data-af-videopreview]");
      const r = c.getBoundingClientRect();
      const s = window.__settings.videoBacks[0].shapes[0];
      const sx = r.left + s.x * r.width, sy = r.top + s.y * r.height;
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, bubbles: true, cancelable: true, altKey: alt, isPrimary: true, pointerType: "mouse", button: 0 }));
      ev("pointerdown", sx, sy);
      const tx = r.left + to[0] * r.width, ty = r.top + to[1] * r.height;
      for (let k = 1; k <= 6; k++) ev("pointermove", sx + ((tx - sx) * k) / 6, sy + ((ty - sy) * k) / 6);
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      // A guide is drawn on the preview while the drag goes on.
      const g = c.getContext("2d");
      const d = g.getImageData(Math.round(c.width / 2), Math.round(c.height * 0.08), 1, 1).data;
      const guide = d[0] > 200 && d[1] < 150 && d[2] > 140;
      ev("pointerup", tx, ty);
      await new Promise((x) => setTimeout(x, 600));
      const n = window.__settings.videoBacks[0].shapes[0];
      return { x: n.x, y: n.y, guide };
    }, [to, alt]);
    // A few screen pixels off the middle: it lands on the middle.
    const px = await page.evaluate(() => 3 / document.querySelector("[data-af-videopreview]").getBoundingClientRect().width);
    const a = await drag([0.5 + px, 0.62], false);
    check(Math.abs(a.x - 0.5) < 0.0005 && a.guide, say + ": dragged near the middle, it lands on it, with a guide (" + a.x + ")");
    const b = await drag([0.5 + px * 2, 0.62], true);
    check(Math.abs(b.x - 0.5) > px, say + ": with Alt held, it lands where it was dropped (" + b.x.toFixed(4) + ")");
    await page.locator('[data-af-row="studioSnap-switch"] .af-box').click();
    await page.waitForTimeout(300);
    const c2 = await drag([0.5 - px * 2, 0.62], false);
    check(Math.abs(c2.x - 0.5) > px, say + ": with Snap while moving off, it lands where it was dropped (" + c2.x.toFixed(4) + ")");
    await page.locator('[data-af-row="studioSnap-switch"] .af-box').click();
    await page.waitForTimeout(300);
    await page.click('[data-af-shape-act="centerx"]');
    await page.waitForTimeout(500);
    check(await page.evaluate(() => window.__settings.videoBacks[0].shapes[0].x === 0.5), say + ": Center across centers it exactly");
    // Turning near 90 lands on 90.
    const rot = await page.evaluate(async () => {
      const c = document.querySelector("[data-af-videopreview]");
      const r = c.getBoundingClientRect();
      const s = window.__settings.videoBacks[0].shapes[0];
      const k = r.width / c.width;
      const u = Math.min(c.width, c.height) / 1080;
      const cx = r.left + s.x * r.width, cy = r.top + s.y * r.height;
      // The turn dot sits above the shape by its half height and 34 screen
      // pixels.
      const dotY = cy - (s.h * u / 2) * k - 34;
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 8, bubbles: true, cancelable: true, isPrimary: true, pointerType: "mouse", button: 0 }));
      ev("pointerdown", cx, dotY);
      const ang = (88 * Math.PI) / 180;
      const R = 120;
      ev("pointermove", cx + Math.sin(ang) * R, cy - Math.cos(ang) * R);
      ev("pointerup", cx + Math.sin(ang) * R, cy - Math.cos(ang) * R);
      await new Promise((x) => setTimeout(x, 600));
      return window.__settings.videoBacks[0].shapes[0].rot;
    });
    check(rot === 90, say + ": turned near 90 degrees, it lands on 90 (" + rot + ")");
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("editing on the preview")) {
  console.log("Editing on the preview: turning, two fingers, smooth drags, sizing that keeps the shape, moving only in its own part, locks, letting go, copy and paste, front and back, and presses that open what was pressed");
  // A busy design: 40 shapes of many kinds, some with gradients, outlines
  // and words, over a gradient.
  const KINDS = ["rect", "round", "ellipse", "tri", "text", "heart", "star", "poly", "cloud", "bubble", "ring", "moon", "cat", "rose", "flower", "gear", "skyline", "castle", "wolf", "firework"];
  const busy = [];
  for (let n = 0; n < 40; n++) {
    const kind = KINDS[n % KINDS.length];
    busy.push({ id: "b" + n, kind, x: 0.1 + ((n * 37) % 80) / 100, y: 0.1 + ((n * 53) % 80) / 100, w: 160 + (n % 5) * 40, h: 120 + (n % 4) * 40, rot: (n * 17) % 90, fill: n % 2 ? "#6a4c93" : "#e0a458", grad: n % 3 ? "none" : "linear", stops: ["#1b998b", "#ff595e"], dir: "down", clear: n % 4 ? 0 : 30, text: kind === "text" ? "Pier " + n : "", lineW: n % 5 ? 0 : 6, line: "#ffffff" });
  }
  const BUSY = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#101018", fill: "linear", stops: ["#2a1f3d", "#0d3b4f"], dir: "down", dim: 40, blur: 0, shapes: ${JSON.stringify(busy)}, use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main";`;
  // Every animation frame's own work is timed, so a drag's cost is read
  // per frame. The checks' own frames go through the browser's.
  // The shapes filled and the large pictures drawn are counted too, which
  // does not depend on how fast the machine is: a moving picture is drawn
  // from a picture larger than the frame.
  const TIMED = `window.__raf = window.requestAnimationFrame.bind(window); window.__rafT = []; window.requestAnimationFrame = (cb) => window.__raf((t) => { const a = performance.now(); try { cb(t); } finally { window.__rafT.push(performance.now() - a); } });
    window.__ops = { fill: 0, big: 0 };
    { const P = CanvasRenderingContext2D.prototype, fill = P.fill, draw = P.drawImage;
      P.fill = function (...a) { window.__ops.fill++; return fill.apply(this, a); };
      P.drawImage = function (src, ...a) { if (src && src.width > this.canvas.width * 1.05) window.__ops.big++; return draw.call(this, src, ...a); }; }`;
  // A picture of its own for the picture background: soft bands of color.
  const maker = await browser.newPage();
  const WALL = await maker.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 900;
    const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 1600, 900);
    gr.addColorStop(0, "#28536b");
    gr.addColorStop(0.5, "#c2948a");
    gr.addColorStop(1, "#7ea8be");
    g.fillStyle = gr;
    g.fillRect(0, 0, 1600, 900);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = "hsl(" + (i * 23) % 360 + ",50%,60%)";
      g.beginPath();
      g.arc((i * 131) % 1600, (i * 71) % 900, 30 + (i % 7) * 10, 0, Math.PI * 2);
      g.fill();
    }
    return c.toDataURL("image/jpeg", 0.9);
  });
  const STICK = await maker.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 200;
    const g = c.getContext("2d");
    g.fillStyle = "#ff8800";
    g.fillRect(0, 0, 150, 200);
    g.fillStyle = "#0088ff";
    g.fillRect(150, 0, 150, 200);
    return c.toDataURL("image/png");
  });
  await maker.close();
  const stickers = [];
  const pics = {};
  for (let n = 0; n < 12; n++) {
    stickers.push({ id: "k" + n, x: 0.15 + (n % 4) * 0.22, y: 0.2 + Math.floor(n / 4) * 0.3, w: 220, h: 150, rot: n * 7, clear: 0, blend: n % 3 ? "normal" : "screen", layer: n % 2 ? "top" : "back", when: "all", from: 0, secs: 4, backs: [] });
    pics["k" + n] = STICK;
  }
  const PICTURE = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "picture", color: "#000000", fill: "solid", stops: [], dir: "down", dim: 30, blur: 6, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__videoBgs = { main: "${WALL}" }; window.__settings.videoStickers = ${JSON.stringify(stickers)}; window.__stickers = ${JSON.stringify(pics)};`;

  // ---- smooth drags: the work each frame does while a shape or a sticker
  // is dragged, timed. A phone runs four times slower, as a mid-range
  // phone does.
  const dragCost = (page, touch, list, id) => page.evaluate(async ([touch, list, id]) => {
    const frame = () => new Promise((x) => window.__raf(x));
    const c = document.querySelector("[data-af-videopreview]");
    c.scrollIntoView({ block: "center" });
    await new Promise((x) => setTimeout(x, 200));
    const r = c.getBoundingClientRect();
    const items = list === "stickers" ? window.__settings.videoStickers : window.__settings.videoBacks[0].shapes;
    const s = items.find((x) => x.id === id);
    const sx = r.left + s.x * r.width, sy = r.top + s.y * r.height, x0 = s.x;
    const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 11, pointerType: touch ? "touch" : "mouse", isPrimary: true, button: 0, altKey: true }));
    ev("pointerdown", sx, sy);
    await frame();
    await frame();
    const per = [];
    window.__ops.fill = window.__ops.big = 0;
    for (let i = 1; i <= 60; i++) {
      window.__rafT = [];
      const a = performance.now();
      ev("pointermove", sx + i * 2, sy + Math.sin(i / 6) * 20);
      const move = performance.now() - a;
      await frame();
      // Reading one pixel waits for the drawing to be done, so a canvas
      // drawn later on the graphics chip is timed too.
      const b = performance.now();
      c.getContext("2d").getImageData(0, 0, 1, 1);
      per.push(move + window.__rafT.reduce((p, q) => p + q, 0) + performance.now() - b);
    }
    // The frame drawn during the drag, and again after the drop, when
    // everything is drawn in full: the same but for the light grain, which
    // moves a pixel by a few steps.
    const grab = () => Array.from(c.getContext("2d").getImageData(0, 0, c.width, c.height).data);
    const during = grab();
    ev("pointerup", sx + 120, sy);
    await new Promise((x) => setTimeout(x, 600));
    const after = grab();
    let off = 0;
    for (let i = 0; i < after.length; i += 4) if (Math.abs(after[i] - during[i]) + Math.abs(after[i + 1] - during[i + 1]) + Math.abs(after[i + 2] - during[i + 2]) > 30) off++;
    per.sort((a, b) => a - b);
    const ops = { fill: window.__ops.fill / 60, big: window.__ops.big / 60 };
    return { median: per[30], p90: per[54], max: per[59], moved: Math.abs(s.x - x0) > 0.01, ops, off: off / (after.length / 4) };
  }, [touch, list, id]);
  const perf = [];
  for (const size of SIZES) {
    for (const [what, pre, sec, list, id] of [["a shape on a design of 40 shapes", BUSY, "Background", "shapes", "b39"], ["a sticker of 12 on a picture", PICTURE, "Stickers", "stickers", "k5"]]) {
      const { context, page, errors } = await open(THEMES[0], size, 1, "window.__previewScale = " + (size.touch ? 0.75 : "null") + ";" + TIMED + pre);
      if (size.touch) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await openWs(page);
      await page.waitForTimeout(1200);
      await wsSec(page, sec);
      await page.waitForTimeout(600);
      if (list === "shapes") await page.locator('[data-af-shape="' + id + '"]').click();
      else await page.locator('[data-af-sticker="' + id + '"]').click();
      await page.waitForTimeout(400);
      const t = await dragCost(page, size.touch, list, id);
      check(t.moved, size.name + ", " + what + ": the drag moved it");
      // Counted work, the same on any machine: the shapes are not all
      // filled again, and a moving picture is not drawn again, each frame.
      check(list === "shapes" ? t.ops.fill < 10 : t.ops.big < 0.1, size.name + ", " + what + ": a frame of the drag draws only what moves (" + t.ops.fill.toFixed(1) + " fills, " + t.ops.big.toFixed(1) + " large pictures)");
      // Half the frames under one frame at 60 a second, on a phone four
      // times slower under two.
      check(t.median < (size.touch ? 33 : 16.7), size.name + ", " + what + ": a frame of the drag takes " + t.median.toFixed(1) + " ms");
      check(t.off < 0.005, size.name + ", " + what + ": the frame during the drag is the frame drawn in full after it (" + (t.off * 100).toFixed(2) + "% differ)");
      perf.push(size.name + ", " + what + ": " + t.median.toFixed(1) + " ms a frame, 90% under " + t.p90.toFixed(1) + ", most " + t.max.toFixed(1) + " (" + t.ops.fill.toFixed(1) + " fills and " + t.ops.big.toFixed(1) + " large pictures a frame)");
      console.log("  " + perf[perf.length - 1]);
      check(!errors.length, size.name + ", " + what + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }

  // ---- turning: from the turn it has, with no jump at the press, and on
  // past 180 smoothly.
  const ONE = (extra) => `(() => {
    const sh = (id, x, y, rot, kind) => ({ id, kind: kind || "rect", x, y, w: 300, h: 200, rot, fill: "#c03030", grad: "none", stops: ["#141218"], dir: "down", clear: 0, text: "" });
    window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#101018", fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [sh("s1", 0.3, 0.4, 30), sh("s2", 0.7, 0.4, 0, "ellipse"), sh("s3", 0.5, 0.75, 0, "star")], use: "match", moods: [], places: [] },
      { id: "b2", name: "Shop", kind: "design", color: "#203010", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }];
    window.__settings.videoBackPick = "main";
    ${extra || ""}
  })()`;
  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const say = size.name + " at " + zoom;
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + ";" + ONE());
    await openWs(page);
    await wsSec(page, "Background");
    await page.locator('[data-af-shape="s1"]').click();
    await page.waitForTimeout(300);
    const turn = await page.evaluate(async (touch) => {
      const c = document.querySelector("[data-af-videopreview]");
      c.scrollIntoView({ block: "center" });
      await new Promise((x) => setTimeout(x, 200));
      const r = c.getBoundingClientRect();
      const s = window.__settings.videoBacks[0].shapes[0];
      const k = r.width / c.width;
      const u = Math.min(c.width, c.height) / 1080;
      const cx = r.left + s.x * r.width, cy = r.top + s.y * r.height;
      // The turn dot, above the turned shape: half its height and 34
      // screen pixels from the middle, along the shape's up.
      const D = (s.h * u / 2) * k + 34;
      const th = (s.rot * Math.PI) / 180;
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 9, bubbles: true, cancelable: true, isPrimary: true, pointerType: touch ? "touch" : "mouse", button: 0, altKey: true }));
      // Pressed 12 pixels to the side of the dot, inside its reach.
      const px = cx + Math.sin(th) * D + Math.cos(th) * 12, py = cy - Math.cos(th) * D + Math.sin(th) * 12;
      ev("pointerdown", px, py);
      ev("pointermove", px, py);
      const atPress = s.rot;
      // Round the middle from the press, 170 degrees in steps of 10, past
      // 180.
      const a0 = Math.atan2(py - cy, px - cx);
      const R = Math.hypot(px - cx, py - cy);
      const seen = [];
      for (let d = 10; d <= 170; d += 10) {
        const a = a0 + (d * Math.PI) / 180;
        ev("pointermove", cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        seen.push(s.rot);
      }
      ev("pointerup", cx, cy - R);
      await new Promise((x) => setTimeout(x, 500));
      const box = document.querySelector('[data-af-shape-num="rot"] input');
      return { atPress, seen, end: window.__settings.videoBacks[0].shapes[0].rot, box: box && box.value };
    }, size.touch);
    check(turn.atPress === 30, say + ": pressing the turn dot leaves the turn as it was (" + turn.atPress + ")");
    let prev = 30, smooth = true;
    for (const r of turn.seen) {
      let d = r - prev;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      if (Math.abs(d - 10) > 1.5) smooth = false;
      prev = r;
    }
    check(smooth && turn.seen.includes(180) && turn.end === -160 && turn.box === "-160", say + ": turning goes on 10 degrees a step, past 180 to -160, with no jump (" + [30].concat(turn.seen).join(" ") + ")");
    check(!errors.length, say + ": no page errors while turning. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // ---- two fingers on a phone: pinch to size and twist to turn, around
  // the middle.
  for (const zoom of [1, 1.25, 0.85]) {
    const size = SIZES.find((x) => x.touch) || SIZES[0];
    const say = "phone at " + zoom;
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + ";" + ONE());
    await openWs(page);
    await wsSec(page, "Background");
    await page.locator('[data-af-shape="s2"]').click();
    await page.waitForTimeout(300);
    const cdp = await context.newCDPSession(page);
    const where = await page.evaluate(async () => {
      const c = document.querySelector("[data-af-videopreview]");
      c.scrollIntoView({ block: "center" });
      await new Promise((x) => setTimeout(x, 200));
      const r = c.getBoundingClientRect();
      const s = window.__settings.videoBacks[0].shapes[1];
      return { cx: r.left + s.x * r.width, cy: r.top + s.y * r.height };
    });
    // Two fingers 40 pixels each side of the middle, then 60 pixels each
    // side and turned by twist degrees.
    const twist = async (deg) => {
      const pt = (id, d, a) => ({ x: where.cx + Math.cos(a) * d, y: where.cy + Math.sin(a) * d, id, radiusX: 2, radiusY: 2, force: 1 });
      const t = (deg * Math.PI) / 180;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(1, 40, Math.PI)] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(1, 40, Math.PI), pt(2, 40, 0)] });
      for (let k = 1; k <= 8; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [pt(1, 40 + (20 * k) / 8, Math.PI + (t * k) / 8), pt(2, 40 + (20 * k) / 8, (t * k) / 8)] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(500);
      return page.evaluate(() => window.__settings.videoBacks[0].shapes[1]);
    };
    const a = await twist(30);
    check(Math.abs(a.w - 450) <= 3 && Math.abs(a.h - 300) <= 3 && Math.abs(a.rot - 30) <= 1 && Math.abs(a.x - 0.7) < 0.002 && Math.abs(a.y - 0.4) < 0.002, say + ": a pinch out by half and a twist of 30 degrees size and turn the picked shape around its middle (" + [a.w, a.h, a.rot, a.x, a.y].join(", ") + ")");
    const b = await twist(58);
    check(b.rot === 90, say + ": a twist that ends near 90 degrees rests on 90 (" + b.rot + ")");
    check(await page.evaluate(() => getComputedStyle(document.querySelector("[data-af-videopreview]")).touchAction === "none"), say + ": the preview takes the fingers, so the page does not scroll or zoom");
    check(!errors.length, say + ": no page errors with two fingers. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // ---- sizing with the corner dot keeps the shape, Shift or the switch
  // stretches it, and Back to its own shape puts it back, as one Undo step.
  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const say = size.name + " at " + zoom;
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + ";" + ONE(`window.__settings.videoBacks[0].shapes[0].flipX = true; window.__settings.videoStickers = [{ id: "k1", x: 0.75, y: 0.7, w: 200, h: 100, rot: 15, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }]; window.__stickers = { k1: "${STICK}" };`));
    await openWs(page);
    await wsSec(page, "Background");
    await page.locator('[data-af-shape="s1"]').click();
    await page.waitForTimeout(300);
    const hit = (sel) => page.evaluate((sel) => { const b = document.querySelector(sel); if (b) b.click(); }, sel);
    // Drags the corner dot of the picked one 40 screen pixels further out
    // across, along its own width, with Alt held so nothing snaps.
    const corner = (list, i, shift) => page.evaluate(async ([list, i, shift, touch]) => {
      const c = document.querySelector("[data-af-videopreview]");
      c.scrollIntoView({ block: "center" });
      await new Promise((x) => setTimeout(x, 200));
      const r = c.getBoundingClientRect();
      const items = list === "stickers" ? window.__settings.videoStickers : window.__settings.videoBacks[0].shapes;
      const s = items[i];
      const k = r.width / c.width;
      const u = Math.min(c.width, c.height) / 1080;
      const th = (s.rot * Math.PI) / 180;
      const at = (lx, ly) => ({ x: r.left + s.x * r.width + lx * Math.cos(th) - ly * Math.sin(th), y: r.top + s.y * r.height + lx * Math.sin(th) + ly * Math.cos(th) });
      const cw = (s.w * u * k) / 2, ch = (s.h * u * k) / 2;
      const ev = (type, p) => c.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 13, bubbles: true, cancelable: true, isPrimary: true, pointerType: touch ? "touch" : "mouse", button: 0, altKey: true, shiftKey: shift }));
      ev("pointerdown", at(cw, ch));
      for (let n = 1; n <= 5; n++) ev("pointermove", at(cw + n * 8, ch));
      ev("pointerup", at(cw + 40, ch));
      await new Promise((x) => setTimeout(x, 500));
      const n = (list === "stickers" ? window.__settings.videoStickers : window.__settings.videoBacks[0].shapes)[i];
      return { w: n.w, h: n.h, x: n.x, y: n.y };
    }, [list, i, shift, size.touch]);
    const s0 = await page.evaluate(() => window.__settings.videoBacks[0].shapes[0]);
    const kept = await corner("shapes", 0, false);
    check(kept.w > s0.w + 10 && Math.abs(kept.w / kept.h - s0.w / s0.h) < 0.02 && kept.x === s0.x && kept.y === s0.y, say + ": the corner dot sizes the shape with its width and height together, around its middle (" + [s0.w, s0.h, "to", kept.w, kept.h].join(" ") + ")");
    let free;
    if (size.touch) {
      await page.locator('[data-af-row="studioKeepShape-switch"] .af-box').click();
      await page.waitForTimeout(300);
      check(await page.evaluate(() => window.__settings.studioKeepShape === false), say + ": Keep the shape while sizing turns off and is saved");
      free = await corner("shapes", 0, false);
    } else free = await corner("shapes", 0, true);
    check(free.w > kept.w + 10 && Math.abs(free.h - kept.h) <= 1, say + ": " + (size.touch ? "with Keep the shape while sizing off" : "with Shift held") + ", the corner dot stretches it (" + [kept.w, kept.h, "to", free.w, free.h].join(" ") + ")");
    // Measured at UI Scale 100%, since a smaller scale makes every
    // button smaller on purpose.
    if (zoom === 1) {
      const m = await page.evaluate(MEASURE, size.touch);
      check(!m.overflow.length && !m.small.length, say + ": the shape's rows fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    }
    // Back to its own shape: the rectangle's own size, no turn, the flip
    // kept, the middle where it was.
    await hit('[data-af-shape-act="reset"]');
    await page.waitForTimeout(500);
    const back = await page.evaluate(() => window.__settings.videoBacks[0].shapes[0]);
    check(back.w === 520 && back.h === 300 && back.rot === 0 && back.flipX === true && back.x === s0.x && back.y === s0.y, say + ": Back to its own shape gives the shape its own size and no turn, and keeps the flip (" + [back.w, back.h, back.rot, back.flipX].join(" ") + ")");
    await hit('[data-af-ws="undo"]');
    await page.waitForTimeout(500);
    const undone = await page.evaluate(() => window.__settings.videoBacks[0].shapes[0]);
    check(undone.w === free.w && undone.h === free.h && undone.rot === 30, say + ": one Undo puts back the size and the turn it had (" + [undone.w, undone.h, undone.rot].join(" ") + ")");
    // Locked, it stays as it is.
    await hit('[data-af-shape-act="lock"]');
    await page.waitForTimeout(300);
    await hit('[data-af-shape-act="reset"]');
    await page.waitForTimeout(400);
    const locked = await page.evaluate(() => window.__settings.videoBacks[0].shapes[0]);
    check(locked.w === free.w && locked.rot === 30 && (await page.locator('[data-af-shape-act="reset"]').isDisabled()), say + ": a locked shape does not change, and the button is off");
    // A sticker: its picture's own shape at its width.
    await wsSec(page, "Stickers");
    await page.locator('[data-af-sticker="k1"]').click();
    await page.waitForTimeout(300);
    await hit('[data-af-sticker-act="reset"]');
    await page.waitForTimeout(500);
    const k1 = await page.evaluate(() => window.__settings.videoStickers[0]);
    check(k1.w === 200 && k1.h === 133 && k1.rot === 0, say + ": Back to its own shape gives a sticker its picture's shape at its width, and no turn (" + [k1.w, k1.h, k1.rot].join(" ") + ")");
    check(!errors.length, say + ": no page errors while sizing. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // ---- an item moves only in its own part, and a lock always wins, with
  // the line under the preview saying so.
  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const say = size.name + " at " + zoom;
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + ";" + ONE(`window.__settings.videoStickers = [{ id: "k1", x: 0.75, y: 0.7, w: 300, h: 200, rot: 0, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }]; window.__stickers = { k1: "${STICK}" };`));
    await openWs(page);
    await page.waitForTimeout(800);
    const hit = (sel) => page.evaluate((sel) => { const b = document.querySelector(sel); if (b) b.click(); }, sel);
    // Drags from the middle of a shape or sticker by 60 screen pixels.
    const dragItem = (list, id) => page.evaluate(async ([list, id, touch]) => {
      const c = document.querySelector("[data-af-videopreview]");
      c.scrollIntoView({ block: "center" });
      await new Promise((x) => setTimeout(x, 200));
      const r = c.getBoundingClientRect();
      const items = list === "stickers" ? window.__settings.videoStickers : window.__settings.videoBacks[0].shapes;
      const s = items.find((x) => x.id === id);
      const was = s.x;
      const sx = r.left + s.x * r.width, sy = r.top + s.y * r.height;
      const ev = (type, x) => c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: sy, pointerId: 21, bubbles: true, cancelable: true, isPrimary: true, pointerType: touch ? "touch" : "mouse", button: 0, altKey: true }));
      ev("pointerdown", sx);
      for (let n = 1; n <= 6; n++) ev("pointermove", sx + n * 10);
      ev("pointerup", sx + 60);
      await new Promise((x) => setTimeout(x, 400));
      return { moved: Math.abs(s.x - was) > 0.005, said: (document.querySelector('[data-af-studio="said"]') || {}).textContent || "" };
    }, [list, id, size.touch]);
    // Outside its own part, a drag moves nothing.
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(300);
    const a = await dragItem("stickers", "k1");
    const b = await dragItem("shapes", "s2");
    check(!a.moved && !b.moved, say + ": with another part open, a drag on a sticker or a shape moves neither (" + [a.moved, b.moved].join(", ") + ")");
    await wsSec(page, "Stickers");
    await page.waitForTimeout(300);
    const c2 = await dragItem("shapes", "s2");
    const d = await dragItem("stickers", "k1");
    check(!c2.moved && d.moved, say + ": with Stickers open, a shape stays put and a sticker moves (" + [c2.moved, d.moved].join(", ") + ")");
    // Locked: picked, never moved, and the line says so once it is tried.
    const dot = () => page.evaluate(async () => {
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const r = c.getBoundingClientRect();
      const s = window.__settings.videoStickers[0];
      const k = c.width / r.width;
      const u = Math.min(c.width, c.height) / 1080;
      const g = c.getContext("2d");
      const px = (x, y) => { const d = g.getImageData(Math.round(x), Math.round(y), 1, 1).data; return d[0] > 235 && d[1] > 235 && d[2] > 235; };
      const cx = s.x * c.width, cy = s.y * c.height;
      return { turnDot: px(cx, cy - (s.h * u) / 2 - 34 * k), lockMark: px(cx + (s.w * u) / 2, cy - (s.h * u) / 2 + 9 * k) };
    });
    const before = await dot();
    await hit('[data-af-sticker-act="lock"]');
    await page.waitForTimeout(400);
    const after = await dot();
    check(before.turnDot && !before.lockMark && !after.turnDot && after.lockMark, say + ": a locked sticker shows a lock on its outline in place of the dots (" + JSON.stringify([before, after]) + ")");
    const e1 = await dragItem("stickers", "k1");
    check(!e1.moved && e1.said === "This sticker is locked. Unlock it to move it.", say + ": a drag on a locked sticker moves nothing and the line says why (" + e1.said + ")");
    if (!size.touch) {
      const x0 = await page.evaluate(() => {
        document.querySelector('[data-af-studio="said"]').textContent = "";
        return window.__settings.videoStickers[0].x;
      });
      await page.locator("[data-af-videopreview]").focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(300);
      const n = await page.evaluate(() => ({ x: window.__settings.videoStickers[0].x, said: document.querySelector('[data-af-studio="said"]').textContent }));
      check(n.x === x0 && n.said === "This sticker is locked. Unlock it to move it.", say + ": an arrow key on a locked sticker moves nothing and the line says why (" + n.said + ")");
    } else {
      // Two fingers on a locked sticker change nothing, and the line says why.
      await page.evaluate(() => (document.querySelector('[data-af-studio="said"]').textContent = ""));
      const cdp = await context.newCDPSession(page);
      const w0 = await page.evaluate(async () => {
        const c = document.querySelector("[data-af-videopreview]");
        const r = c.getBoundingClientRect();
        const s = window.__settings.videoStickers[0];
        return { cx: r.left + s.x * r.width, cy: r.top + s.y * r.height, w: s.w };
      });
      if (process.env.UI_DBG) await page.evaluate(() => { const c = document.querySelector("[data-af-videopreview]"); for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) c.addEventListener(t, (e) => console.log(t + " " + e.pointerId + " " + Math.round(e.clientX) + " " + document.querySelector('[data-af-studio="said"]').textContent), true); });
      const pt = (id, dx) => ({ x: w0.cx + dx, y: w0.cy, id, radiusX: 2, radiusY: 2, force: 1 });
      // Both fingers to the left of its middle, since it sits near the
      // right edge, and the left one moves further left.
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(1, -50)] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(1, -50), pt(2, 0)] });
      for (let n = 1; n <= 5; n++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [pt(1, -50 - n * 8), pt(2, 0)] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(400);
      const t = await page.evaluate(() => ({ w: window.__settings.videoStickers[0].w, said: document.querySelector('[data-af-studio="said"]').textContent }));
      check(t.w === w0.w && t.said === "This sticker is locked. Unlock it to change its size or turn it.", say + ": two fingers on a locked sticker change nothing, and the line says why (" + t.said + ")");
    }
    check(await page.locator('[data-af-sticker-act="reset"]').isDisabled(), say + ": Back to its own shape is off for a locked sticker");
    const offK = await page.evaluate(() => ["flipX", "flipY", "cover"].map((a) => !!document.querySelector('[data-af-sticker-act="' + a + '"]')?.disabled));
    check(offK.every(Boolean), say + ": Flip across, Flip up and down and Fill the frame are off for a locked sticker (" + offK.join(", ") + ")");
    // Lock all wins over an unlocked one too.
    await hit('[data-af-sticker-act="lock"]');
    await page.waitForTimeout(300);
    await hit('[data-af-ws="lockall"]');
    await page.waitForTimeout(400);
    const f = await dragItem("stickers", "k1");
    check(!f.moved && f.said === "Lock all is on. Turn it off to move shapes and stickers.", say + ": with Lock all on, a drag moves nothing and the line says so (" + f.said + ")");
    await wsSec(page, "Background");
    await page.locator('[data-af-shape="s2"]').click();
    await page.waitForTimeout(300);
    const g2 = await dragItem("shapes", "s2");
    check(!g2.moved && f.said === g2.said && (await page.locator('[data-af-shape-act="centerx"]').isDisabled()), say + ": with Lock all on, a shape is not moved either, and Center across is off");
    const offS = await page.evaluate(() => ["flipX", "flipY"].map((a) => !!document.querySelector('[data-af-shape-act="' + a + '"]')?.disabled));
    check(offS.every(Boolean), say + ": with Lock all on, a shape's Flip across and Flip up and down are off (" + offS.join(", ") + ")");
    check(!errors.length, say + ": no page errors with locks. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // ---- a press away from the picked shape or sticker lets go of it.
  for (const size of SIZES) {
    const say = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, ONE(`window.__settings.videoStickers = [{ id: "k1", x: 0.75, y: 0.7, w: 300, h: 200, rot: 0, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }]; window.__stickers = { k1: "${STICK}" };`));
    await openWs(page);
    await page.waitForTimeout(600);
    await wsSec(page, "Background");
    const pick = async () => {
      await page.locator('[data-af-shape="s1"]').scrollIntoViewIfNeeded();
      if (!(await page.locator('[data-af-shape="s1"][aria-pressed="true"]').count())) await page.locator('[data-af-shape="s1"]').click();
      await page.waitForTimeout(250);
    };
    const picked = () => page.evaluate(() => !!document.querySelector('[data-af-shape="s1"][aria-pressed="true"]'));
    const state = () => page.evaluate(() => JSON.stringify(window.__settings.videoBacks) + "|" + document.querySelector('[data-af-ws="undo"]').disabled);
    // A click or a tap where it is, as a person does.
    const press = async (sel) => {
      const b = await page.locator(sel).first().boundingBox();
      if (size.touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(250);
    };
    await pick();
    const s0 = await state();
    // On its own controls: it stays picked.
    for (const sel of ['[data-af-shape-num="w"] .af-lab', '[data-af-shape-act="copy"]']) {
      await page.locator(sel).first().scrollIntoViewIfNeeded();
      await press(sel);
      check(await picked(), say + ": a press on its own controls keeps it picked (" + sel + ")");
    }
    // Away from it: the top bar, the part's heading, and the line under
    // the preview each let go, and save nothing.
    for (const sel of ["[data-af-ws-name]", "[data-af-row=\"videoDesign\"] .af-note", "[data-af-scrub] .af-slider-head"]) {
      await pick();
      const s1 = await state();
      await page.locator(sel).first().scrollIntoViewIfNeeded();
      await press(sel);
      check(!(await picked()) && (await state()) === s1, say + ": a press on " + sel + " lets go of the picked shape, and saves nothing");
    }
    check((await state()).split("|")[0] === s0.split("|")[0], say + ": letting go changed no setting");
    // A press that moves more than 10 pixels, as a scroll does, keeps it.
    await pick();
    await page.evaluate(() => {
      const t = document.querySelector("[data-af-row=\"videoDesign\"] .af-note");
      const r = t.getBoundingClientRect();
      const ev = (type, y) => t.dispatchEvent(new PointerEvent(type, { clientX: r.left + 20, clientY: y, pointerId: 31, bubbles: true, cancelable: true, isPrimary: true, pointerType: "touch", button: 0 }));
      ev("pointerdown", r.top + 5);
      ev("pointermove", r.top + 25);
      ev("pointermove", r.top + 45);
      ev("pointerup", r.top + 45);
    });
    await page.waitForTimeout(250);
    check(await picked(), say + ": a press that scrolls keeps it picked");
    if (!size.touch) {
      await page.locator("[data-af-videopreview]").focus();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      check(!(await picked()) && (await page.locator("[data-af-ws-panel]").count()) === 1, say + ": Escape lets go of it, and the Studio stays open");
    }
    // A sticker is let go the same way.
    await wsSec(page, "Stickers");
    await page.locator('[data-af-sticker="k1"]').click();
    await page.waitForTimeout(250);
    await press("[data-af-ws-name]");
    check(!(await page.locator('[data-af-sticker][aria-pressed="true"]').count()), say + ": a press away lets go of the picked sticker");
    check(!errors.length, say + ": no page errors when letting go. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // ---- copy, cut and paste, and the front and the back, by button and by
  // key.
  for (const size of SIZES) {
    const say = size.name;
    const { context, page, errors } = await open(THEMES[0], size, 1, ONE(`window.__settings.videoStickers = [{ id: "k1", x: 0.3, y: 0.5, w: 200, h: 100, rot: 0, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }]; window.__stickers = { k1: "${STICK}" };`));
    await openWs(page);
    await wsSec(page, "Background");
    // A button pressed through the page, so one left off by a fault is
    // reported by the check after it.
    const hit = (sel) => page.evaluate((sel) => { const b = document.querySelector(sel); if (b) b.click(); }, sel);
    const shapes = (id = "main") => page.evaluate((id) => window.__settings.videoBacks.find((b) => b.id === id).shapes.map((x) => x.id + ":" + x.kind + ":" + x.x.toFixed(2)), id);
    check(await page.locator('[data-af-shape-act="paste"]').isDisabled(), say + ": Paste is off while nothing is copied");
    await page.locator('[data-af-shape="s1"]').click();
    await page.waitForTimeout(300);
    await hit('[data-af-shape-act="copy"]');
    await page.waitForTimeout(200);
    await hit('[data-af-shape-act="paste"]');
    await page.waitForTimeout(400);
    let list = await shapes();
    const pasted = list[3] || "";
    check(list.length === 4 && /^[a-z0-9]+:rect:0\.33$/.test(pasted) && !pasted.startsWith("s1:") && (await page.locator('[data-af-shape][aria-pressed="true"]').count()) === 1 && (await page.locator('[data-af-shape][aria-pressed="true"]').getAttribute("data-af-shape")) === pasted.split(":")[0], say + ": Copy then Paste adds the shape in front, a little lower and to the right, picked (" + list.join(" ") + ")");
    await hit('[data-af-shape-act="cut"]');
    await page.waitForTimeout(400);
    list = await shapes();
    check(list.length === 3 && !list.includes(pasted) && !(await page.locator('[data-af-shape][aria-pressed="true"]').count()), say + ": Cut takes the shape out, with no question (" + list.join(" ") + ")");
    // Front and back.
    await page.locator('[data-af-shape="s1"]').click();
    await page.waitForTimeout(300);
    await hit('[data-af-shape-act="front"]');
    await page.waitForTimeout(300);
    const toFront = (await shapes()).map((x) => x.split(":")[0]).join(" ");
    await hit('[data-af-shape-act="bottom"]');
    await page.waitForTimeout(300);
    const toBack = (await shapes()).map((x) => x.split(":")[0]).join(" ");
    check(toFront === "s2 s3 s1" && toBack === "s1 s2 s3", say + ": Bring to front and Send to back move the shape to the ends of the list (" + toFront + ", then " + toBack + ")");
    check(await page.locator('[data-af-shape-act="bottom"]').isDisabled(), say + ": Send to back is off for the shape at the back");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, say + ": the shape's buttons fit. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    // Paste into another background.
    await page.selectOption("[data-af-backpick]", "b2");
    await page.waitForTimeout(600);
    await hit('[data-af-shape-act="paste"]');
    await page.waitForTimeout(400);
    const other = await shapes("b2");
    check(other.length === 1 && /:rect:/.test(other[0]), say + ": a cut shape pastes into another design (" + other.join(" ") + ")");
    await page.selectOption("[data-af-backpick]", "main");
    await page.waitForTimeout(600);
    if (!size.touch) {
      // The keys, after a press on the shape's button in the list.
      await page.locator('[data-af-shape="s2"]').click();
      await page.waitForTimeout(300);
      await page.keyboard.press("Control+c");
      await page.keyboard.press("Control+v");
      await page.waitForTimeout(400);
      list = await shapes();
      const viaKey = list[3] || "";
      check(list.length === 4 && /:ellipse:0\.73$/.test(viaKey), say + ": Ctrl and C, then Ctrl and V, copy and paste the shape picked (" + list.join(" ") + ")");
      await page.keyboard.press("Control+x");
      await page.waitForTimeout(400);
      check((await shapes()).length === 3, say + ": Ctrl and X cuts the shape picked");
      await page.keyboard.press("Control+v");
      await page.keyboard.press("Control+v");
      await page.waitForTimeout(400);
      list = await shapes();
      check(list.length === 5 && list[3].endsWith(":0.76") && list[4].endsWith(":0.79"), say + ": each paste lands a little further along (" + list.join(" ") + ")");
      await page.locator('[data-af-shape="s1"]').click();
      await page.waitForTimeout(300);
      await page.keyboard.press("Control+Shift+BracketRight");
      await page.waitForTimeout(300);
      const kf = (await shapes()).map((x) => x.split(":")[0]);
      await page.keyboard.press("Control+Shift+BracketLeft");
      await page.waitForTimeout(300);
      const kb = (await shapes()).map((x) => x.split(":")[0]);
      check(kf[kf.length - 1] === "s1" && kb[0] === "s1", say + ": Ctrl, Shift and ] or [ bring the shape to the front or send it to the back (" + kf.join(" ") + ", then " + kb.join(" ") + ")");
      // Not while typing in a box.
      const n0 = (await shapes()).length;
      const wbox = page.locator('[data-af-shape-num="w"] input');
      await wbox.focus();
      await page.keyboard.press("Control+c");
      await page.keyboard.press("Control+v");
      await page.keyboard.press("Control+x");
      await page.waitForTimeout(400);
      check((await shapes()).length === n0, say + ": Ctrl and C, X and V do nothing to the shapes while typing in a box");
      const keys = await page.evaluate(() => document.querySelector('[data-af-shape-act="copy"]').title + " | " + document.querySelector('[data-af-shape-act="front"]').title);
      check(/Ctrl\+C/.test(keys) && /Ctrl\+Shift\+\]/.test(keys), say + ": the buttons' hover text names their keys (" + keys + ")");
    }
    // Stickers: a copy gets a picture of its own.
    await wsSec(page, "Stickers");
    await page.waitForTimeout(300);
    check(await page.locator('[data-af-sticker-act="paste"]').isDisabled(), say + ": a shape cannot be pasted as a sticker");
    await page.locator('[data-af-sticker="k1"]').click();
    await page.waitForTimeout(300);
    if (size.touch) await hit('[data-af-sticker-act="copy"]');
    else await page.keyboard.press("Control+c");
    await page.waitForTimeout(400);
    if (size.touch) await hit('[data-af-sticker-act="paste"]');
    else await page.keyboard.press("Control+v");
    await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({ ids: window.__settings.videoStickers.map((x) => x.id), kept: window.__stickers }));
    check(st.ids.length === 2 && st.ids[1] !== "k1" && st.kept[st.ids[1]] === st.kept.k1, say + ": a sticker copied and pasted gets a picture of its own (" + st.ids.join(" ") + ")");
    if (size.touch) await hit('[data-af-sticker-act="cut"]');
    else await page.keyboard.press("Control+x");
    await page.waitForTimeout(600);
    const cut = await page.evaluate(() => window.__settings.videoStickers.map((x) => x.id));
    check(cut.length === 1, say + ": a sticker is cut (" + cut.join(" ") + ")");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, say + ": the sticker's buttons fit. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    check(!errors.length, say + ": no page errors with copy and paste. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }

  // ---- a press on the preview: on a sticker or a shape it opens its part
  // with it picked, and on nothing it opens full screen.
  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const say = size.name + " at " + zoom;
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + ";" + ONE(`window.__settings.videoStickers = [{ id: "k1", x: 0.75, y: 0.75, w: 300, h: 200, rot: 0, clear: 0, blend: "normal", layer: "top", when: "all", from: 0, secs: 4, backs: [] }]; window.__stickers = { k1: "${STICK}" };`));
    await openWs(page);
    await page.waitForTimeout(800);
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(300);
    const pressAt = async (nx, ny) => {
      const p = await page.evaluate(async ([nx, ny]) => {
        const c = document.querySelector("[data-af-videopreview]");
        c.scrollIntoView({ block: "center" });
        await new Promise((x) => setTimeout(x, 250));
        const r = c.getBoundingClientRect();
        return { x: r.left + nx * r.width, y: r.top + ny * r.height };
      }, [nx, ny]);
      if (size.touch) await page.touchscreen.tap(p.x, p.y);
      else await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(600);
    };
    await pressAt(0.75, 0.75);
    const k = await page.evaluate(() => ({ sec: (document.querySelector("[data-af-section]") || {}).getAttribute?.("data-af-section"), picked: !!document.querySelector('[data-af-sticker="k1"][aria-pressed="true"]'), editing: document.querySelector("[data-af-videopreview]").hasAttribute("data-af-designing") }));
    check(k.sec === "stickers" && k.picked && k.editing, say + ": pressing a sticker on the preview opens Stickers with it picked (" + JSON.stringify(k) + ")");
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(300);
    await pressAt(0.3, 0.4);
    const sh = await page.evaluate(() => {
      const row = document.querySelector('[data-af-shape="s1"][aria-pressed="true"]');
      const panel = document.querySelector("[data-af-ws-panel]");
      const a = row && row.getBoundingClientRect(), b = panel.getBoundingClientRect();
      return { sec: document.querySelector("[data-af-section]").getAttribute("data-af-section"), picked: !!row, seen: !!a && a.bottom > b.top && a.top < b.bottom };
    });
    check(sh.sec === "background" && sh.picked && sh.seen, say + ": pressing a shape on the preview opens Background with it picked and its row in view (" + JSON.stringify(sh) + ")");
    // In Background, a press on nothing lets go of the picked shape, and
    // the next opens full screen.
    await pressAt(0.08, 0.08);
    const dropped = await page.evaluate(() => ({ picked: !!document.querySelector('[data-af-shape][aria-pressed="true"]'), full: !!document.querySelector("[data-af-theater]") }));
    check(!dropped.picked && !dropped.full, say + ": with a shape picked, a press on nothing lets go of it (" + JSON.stringify(dropped) + ")");
    await pressAt(0.08, 0.08);
    const full = !!(await page.locator("[data-af-theater]").count());
    check(full, say + ": a press on nothing opens the preview full screen");
    if (full) await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    // In Background, a press on the sticker over it opens Stickers.
    await pressAt(0.75, 0.75);
    check(await page.evaluate(() => document.querySelector("[data-af-section]").getAttribute("data-af-section") === "stickers" && !!document.querySelector('[data-af-sticker="k1"][aria-pressed="true"]')), say + ": with Background open, pressing a sticker opens Stickers with it picked");
    check(!errors.length, say + ": no page errors with presses on the preview. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("hint places")) {
  console.log("Each description opens right by its ?, in an open fold far down a scrolled drawer, at each UI Scale");
  // Where the description is against its ?: it sits just above the row the
  // ? is in, or just under that row, and never covers the ?.
  const measure = (q) => q.evaluate((q) => {
    const tip = document.querySelector(".af-hint[data-af-open]");
    if (!tip) return null;
    const b = q.getBoundingClientRect(), t = tip.getBoundingClientRect();
    let row = q.closest(".af-col") || q;
    const r = row.getBoundingClientRect();
    const covers = t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top;
    const above = t.bottom <= b.top + 1;
    const gap = above ? b.top - t.bottom : t.top - b.bottom;
    // Under the row: as far as the row's own controls under the ?.
    const allowed = above ? 16 : 16 + Math.min(120, Math.max(0, r.bottom - b.bottom));
    return { covers, above, gap: Math.round(gap), allowed: Math.round(allowed), name: q.getAttribute("aria-label") };
  });
  // Scrolls whatever holds the drawer, so the element sits that far down
  // the screen. Scroll positions are in CSS pixels and boxes in screen
  // pixels, so the distance is turned back by the page's zoom.
  const SCROLL_TO = ([sel, text, at]) => {
    const t = [...document.querySelectorAll(sel)].find((x) => !text || (x.textContent || "").includes(text));
    let box = t.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    box = box || document.scrollingElement;
    const zoom = Number(document.documentElement.style.zoom) || 1;
    box.scrollTop += (t.getBoundingClientRect().top - innerHeight * at) / zoom;
  };

  for (const size of SIZES) for (const zoom of [1, 1.25, 0.85]) {
    const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom));
    const say = size.name + " at " + zoom;
    await openWs(page);
    await page.waitForTimeout(1200);
    await wsSec(page, "Title and ending");
    const tapOrHover = async (q) => {
      if (size.touch) await q.tap(); else await q.hover();
      await page.waitForTimeout(220);
      const m = await measure(q);
      if (size.touch) await q.tap(); else await page.mouse.move(1, 1);
      await page.waitForTimeout(220);
      return m;
    };
    const far = (m) => !m || m.covers || m.gap < 0 || m.gap > m.allowed;
    const tell = (m) => (m ? m.name + " " + (m.above ? "above " : "under ") + m.gap + "px" + (m.covers ? ", covers it" : "") : "did not open");
    // Title at the start switched off and on again, and a ? under it read
    // while its rows are still opening.
    const flip = () => page.evaluate(() => document.querySelector('[data-af-row="videoTitleOn-switch"] .af-box').click());
    await flip();
    await page.waitForTimeout(500);
    await flip();
    await page.waitForTimeout(40);
    const qs = page.locator("[data-af-section] [data-af-hint]");
    // The first moment it can be pressed: while the rows are still
    // opening, the ones below the moving edge are not drawn yet.
    const at = await qs.nth(1).evaluate(async (q) => {
      for (let n = 0; n < 40; n++) {
        const b = q.getBoundingClientRect();
        const x = b.left + b.width / 2, y = b.top + b.height / 2;
        if (document.elementFromPoint(x, y) === q) return { x, y, n };
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { x: 0, y: 0, n: -1 };
    });
    check(at.n >= 0 && at.n < 25, say + ": the ? can be pressed while the rows are still opening (" + at.n + " frames)");
    if (size.touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(220);
    const early = await measure(qs.nth(1));
    if (size.touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.move(1, 1);
    await page.waitForTimeout(220);
    check(!far(early), say + ", as the rows open: the description opens right by its ? (" + tell(early) + ")");
    await page.waitForTimeout(600);
    // Then every ? in the part, each scrolled as far down as it goes.
    const n = await qs.count();
    const bad = [];
    let seen = 0;
    for (let k = 0; k < n; k++) {
      const q = qs.nth(k);
      if (!(await q.isVisible())) continue;
      await q.evaluate((q) => q.setAttribute("data-t-at", ""));
      await page.evaluate(SCROLL_TO, ["[data-t-at]", "", 0.7]);
      await q.evaluate((q) => q.removeAttribute("data-t-at"));
      await page.waitForTimeout(120);
      const m = await tapOrHover(q);
      seen++;
      if (far(m)) bad.push(m ? tell(m) : "did not open: " + (await q.getAttribute("aria-label")));
    }
    check(seen >= 8 && !bad.length, say + ": each ? in Title and ending opens its description right by it (" + seen + " read). " + bad.slice(0, 3).join(" | "));
    // Every ? in every part of the Studio has a row of its own.
    if (zoom === 1) {
      const names = await page.evaluate(() => [...document.querySelectorAll("[data-af-ws] .af-ws-picker option")].map((o) => o.textContent));
      const shared = [];
      for (const name of names) {
        await wsSec(page, name);
        await page.evaluate(() => {
          document.querySelectorAll('[data-af-section] .af-fold[aria-expanded="false"]').forEach((b) => b.click());
          document.querySelectorAll("[data-af-section] .af-sub[hidden]").forEach((x) => (x.hidden = false));
        });
        await page.waitForTimeout(300);
        shared.push(...(await page.evaluate((name) => [...document.querySelectorAll("[data-af-ws] [data-af-hint]")].map((q) => {
          const row = q.closest("[data-af-row]");
          const n = row ? row.querySelectorAll("[data-af-hint]").length : 0;
          return n === 1 ? "" : name + ": " + q.getAttribute("aria-label") + (row ? " shares " + row.getAttribute("data-af-row") + " with " + (n - 1) + " more" : " has no row");
        }).filter(Boolean), name)));
      }
      check(!shared.length, say + ": every ? in the Studio has a row of its own (" + shared.length + " share one). " + [...new Set(shared)].slice(0, 5).join(" | "));
    }
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(400);
    // Every ? finds its own row: with every fold open and every switch's
    // rows shown, the nearest row around each ? holds that one ? only.
    if (zoom === 1) {
      const shared = [];
      for (const tab of TABS) {
        await page.click(`.af-tab[data-tab="${tab}"]`);
        await page.waitForTimeout(500);
        for (let round = 0; round < 6; round++) {
          const more = await page.evaluate(() => {
            const closed = [...document.querySelectorAll('#drawer .af-fold[aria-expanded="false"], #drawer .af-person-head[aria-expanded="false"]')].filter((b) => !b.closest("[data-spindle-ext]"));
            closed.forEach((b) => b.click());
            document.querySelectorAll("#drawer .af-sub[hidden]").forEach((x) => (x.hidden = false));
            return closed.length;
          });
          await page.waitForTimeout(300);
          if (!more) break;
        }
        shared.push(...(await page.evaluate((tab) => [...document.querySelectorAll("#drawer [data-af-hint]")].map((q) => {
          const row = q.closest("[data-af-row]");
          const n = row ? row.querySelectorAll("[data-af-hint]").length : 0;
          return n === 1 ? "" : tab + ": " + q.getAttribute("aria-label") + (row ? " shares " + row.getAttribute("data-af-row") + " with " + (n - 1) + " more" : " has no row");
        }).filter(Boolean), tab)));
      }
      check(!shared.length, say + ": every ? has a row of its own (" + shared.length + " share one). " + [...new Set(shared)].slice(0, 6).join(" | "));
      await toTab(page, "stage");
      await page.waitForTimeout(300);
    }
    // Every other ? on every tab, at the top of the drawer, the same way.
    if (zoom === 1) {
      let bad = [], seen = 0;
      for (const tab of TABS) {
        await page.click(`.af-tab[data-tab="${tab}"]`);
        await page.waitForTimeout(500);
        const qs = page.locator("#drawer [data-af-hint]");
        const n = await qs.count();
        for (let i = 0; i < n && seen < 400; i++) {
          const q = qs.nth(i);
          if (!(await q.isVisible())) continue;
          await q.evaluate((q) => q.scrollIntoView({ block: "center" }));
          await page.waitForTimeout(60);
          if (size.touch) await q.tap(); else await q.hover();
          await page.waitForTimeout(200);
          const m = await measure(q);
          seen++;
          if (!m || m.covers || m.gap < 0 || m.gap > m.allowed) bad.push(tab + ": " + (m ? m.name + " " + (m.above ? "above " : "under ") + m.gap + "px" + (m.covers ? ", covers it" : "") : "did not open"));
          if (size.touch) await q.tap(); else await page.mouse.move(1, 1);
          await page.waitForTimeout(200);
        }
      }
      check(seen > 20 && !bad.length, say + ": every ? on every tab opens its description right by it (" + seen + " read, " + bad.length + " far). " + bad.slice(0, 4).join(" | "));
    }
    check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

// UI_SHEETS=folder saves a contact sheet of each change; UI_MOVES and
// UI_VARIANTS, lists split by commas, run only those transitions and
// variants.
if (section("transition sweep")) {
  console.log("Every transition, frame by frame at 60 frames a second, for every kind of change in the example");
  const SHEETS = process.env.UI_SHEETS || "";
  const MOVES = ["rise", "fade", "dissolve", "black", "slide", "wipe", "focus", "zoom", "cut"];
  const D = 0.5;
  // The example's changes, by when they start in the video.
  const CHANGES = [
    { name: "title to the first line", t: 2.4 },
    { name: "narration to a caption", t: 5.0, track: "in-caption" },
    { name: "caption to caption", t: 6.4 },
    { name: "caption to a line", t: 7.8, track: "caption-line" },
    { name: "the same person twice", t: 10.0 },
    { name: "one person to two", t: 12.0, people: [1, 2] },
    { name: "two to two, the other speaking", t: 14.4, people: [2, 2] },
    { name: "two to one, a third speaking", t: 16.6, people: [2, 1] },
    { name: "a new scene", t: 18.6 },
    { name: "narration to a line", t: 21.2 },
  ];
  const VARIANTS = [
    { name: "wide", size: SIZES.find((x) => !x.touch) || SIZES[0], set: {} },
    { name: "tall", size: SIZES.find((x) => !x.touch) || SIZES[0], set: { videoShape: "tall" } },
    { name: "two speakers off", size: SIZES[0], set: { videoTwo: false }, quick: true },
    { name: "pictures off", size: SIZES[0], set: { videoPics: false }, quick: true },
    { name: "two backgrounds", size: SIZES[0], set: { two: true }, quick: true },
    { name: "still pictures, no moods", size: SIZES[0], set: { videoPicMove: false, videoMoodPics: false }, quick: true },
  ];
  // Each template's own transition, its time, its pictures, its fonts and
  // where its words sit, with the colors kept that the sweep measures by.
  // The words show all at once here too, since a template's words that
  // come in as they are said are not part of the transition: the template
  // switching checks look at those. The names take the words' color, so
  // larger names are not counted as pictures.
  for (const t of TEMPLATE_LOOKS) {
    const l = t.look;
    VARIANTS.push({ name: "template " + t.id, size: SIZES[0], move: l.videoMove, set: { videoMoveSecs: l.videoMoveSecs, videoPlace: l.videoPlace, videoPicShape: l.videoPicShape, videoPicSize: l.videoPicSize, videoPicRing: l.videoPicRing, videoPicRingWidth: l.videoPicRingWidth, videoFont: l.videoFont, videoNameFont: l.videoNameFont, videoSize: l.videoSize, videoNameSize: l.videoNameSize, videoNameColor: "words" }, templ: true });
  }
  // The words all at once, so the only change in light is the transition.
  for (const variant of VARIANTS.filter((v) => (!process.env.UI_VARIANTS && !v.templ) || (process.env.UI_VARIANTS && process.env.UI_VARIANTS.split(",").some((x) => x === v.name || (x === "templates" && v.templ))))) {
    for (const move of MOVES.filter((m) => (!process.env.UI_MOVES || process.env.UI_MOVES.split(",").includes(m)) && (!variant.move || m === variant.move))) {
      if (variant.quick && !["rise", "black", "slide", "cut"].includes(move)) continue;
      const { context, page, errors } = await open(THEMES[0], variant.size, 1, `(() => {
        const set = ${JSON.stringify(variant.set)};
        Object.assign(window.__settings, { videoCaptionInk: "#ffd400", videoInk: "#30ff30", videoEdges: 0, videoMove: ${JSON.stringify(move)}, videoMoveSecs: ${D}, videoWords: "all", videoWordShadow: false, videoNameShadow: false });
        const one = (id, name, color) => ({ id, name, kind: "color", color, fill: "solid", stops: ["#2a1f3d"], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] });
        window.__settings.videoBacks = [one("main", "Main", "#000000")];
        window.__settings.videoBackPick = "main";
        // Used for the example's second scene, a calm morning.
        if (set.two) window.__settings.videoBacks.push(Object.assign(one("b2", "Morning", "#202838"), { moods: ["calm"] }));
        const rest = Object.assign({}, set); delete rest.two;
        Object.assign(window.__settings, rest);
      })()`);
      await openWs(page);
      // Fonts and the example's pictures settle first, so a late font is
      // not read as a jump in the first change.
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.waitForTimeout(2000);
      const say = variant.name + ", " + move;
      for (const ch of CHANGES) {
        if (variant.quick && !ch.people && ch.name !== "a new scene" && ch.name !== "caption to a line") continue;
        // From just before the change to just after it, every 1/60 s.
        const times = [];
        for (let t = ch.t - 2 / 60; t <= ch.t + (variant.set.videoMoveSecs || D) + 2 / 60 + 1e-6; t += 1 / 60) times.push(Math.round(t * 1000) / 1000);
        const f = await page.evaluate(async ([times, sheet]) => {
          const r = document.querySelector("[data-af-scrub] input");
          r.step = "any";
          const c = document.querySelector("[data-af-videopreview]");
          const w = Math.round(c.width / 4), h = Math.round(c.height / 4);
          const small = document.createElement("canvas");
          small.width = w;
          small.height = h;
          const sg = small.getContext("2d", { willReadFrequently: true });
          const out = [];
          const shots = [];
          for (const t of times) {
            r.value = String(t);
            r.dispatchEvent(new Event("input", { bubbles: true }));
            // Two frames, since the preview draws on the next frame after
            // the bar moves.
            await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
            sg.drawImage(c, 0, 0, w, h);
            if (sheet) {
              const big = document.createElement("canvas");
              big.width = 480;
              big.height = Math.round((480 * c.height) / c.width);
              big.getContext("2d").drawImage(c, 0, 0, big.width, big.height);
              shots.push(big.toDataURL("image/png"));
            }
            const d = sg.getImageData(0, 0, w, h).data;
            const blank = () => ({ sum: 0, n: 0, x: 0, y: 0, lo: w, hi: 0, strong: 0 });
            const yel = blank(), cy = blank();
            let total = 0;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4;
              const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
              total += R + G + B;
              const yv = R > B + 20 && G > B + 14 ? Math.min(R, G) - B : 0;
              const cv = G > R + 40 && G > B + 40 ? G - Math.max(R, B) : 0;
              for (const [o, v, strong] of [[yel, yv, R > 200 && G > 160 && B < 80], [cy, cv, G > 200 && R < 90 && B < 90]]) {
                if (v <= 0) continue;
                o.sum += v; o.n++; o.x += x * v; o.y += y * v;
                if (x < o.lo) o.lo = x;
                if (x > o.hi) o.hi = x;
                if (strong) o.strong++;
              }
            }
            const fin = (o) => ({ sum: o.sum, cx: o.sum ? o.x / o.sum / w : 0, cy: o.sum ? o.y / o.sum / h : 0, width: o.n ? (o.hi - o.lo) / w : 0, strong: o.n ? o.strong / o.n : 0 });
            // The pictures, by their darker tints: violet, pink and teal.
            const tint = (i) => {
              const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
              const m = Math.max(R, G, B);
              if (m < 25 || m > 185) return false;
              return (B > R + 8 && B > G + 14) || (R > G + 14 && R > B && B > G) || (G > R + 20 && B > R + 14 && Math.abs(G - B) < 30);
            };
            // Each picture is one connected patch of its tint: the tint runs
            // around the letter on it, so the letter does not split it. A
            // name under a picture is in the same tints but is a short line
            // of small letters, so a patch counts only when it is as tall and
            // as full as a picture. This reads the same in any font, and
            // whatever text passes over the pictures.
            const minH = Math.max(8, Math.round(w * 0.025));
            const mask = new Uint8Array(w * h);
            for (let i = 0; i < w * h; i++) mask[i] = tint(i * 4) ? 1 : 0;
            const seen = new Uint8Array(w * h);
            const stack = [];
            const boxes = [];
            let pics = 0;
            for (let i = 0; i < w * h; i++) {
              if (!mask[i] || seen[i]) continue;
              let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
              seen[i] = 1;
              stack.push(i);
              while (stack.length) {
                const k = stack.pop();
                const x = k % w, y = (k - x) / w;
                n++;
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
                for (const j of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1])
                  if (j >= 0 && mask[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
              }
              if (n >= 4) boxes.push({ x0, x1, y0, y1, n });
            }
            // A line of words across a picture cuts it into a top and a
            // bottom part. Parts that stand over each other, with no more
            // than a picture's height between them, are one picture. Two
            // pictures side by side never overlap across.
            for (let joined = true; joined; ) {
              joined = false;
              for (let a = 0; a < boxes.length && !joined; a++)
                for (let b = a + 1; b < boxes.length && !joined; b++) {
                  const A = boxes[a], B = boxes[b];
                  const across = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) + 1;
                  const narrow = Math.min(A.x1 - A.x0, B.x1 - B.x0) + 1;
                  const apart = Math.max(A.y0, B.y0) - Math.min(A.y1, B.y1);
                  if (across >= narrow * 0.5 && apart <= minH) {
                    boxes[a] = { x0: Math.min(A.x0, B.x0), x1: Math.max(A.x1, B.x1), y0: Math.min(A.y0, B.y0), y1: Math.max(A.y1, B.y1), n: A.n + B.n };
                    boxes.splice(b, 1);
                    joined = true;
                  }
                }
            }
            // A picture here covers several hundred points. Two names that
            // overlap while they move can make a patch as tall as the
            // smallest picture, but only a few dozen points in size.
            for (const B of boxes) if (B.y1 - B.y0 + 1 >= minH && B.x1 - B.x0 + 1 >= minH * 0.6 && B.n >= minH * minH * 1.5) pics++;
            out.push({ t, total, y: fin(yel), c: fin(cy), pics });
          }
          return { out, shots };
        }, [times, !!SHEETS && (variant.name === "wide" || process.env.UI_SHEETS_ALL)]);
        const fr = f.out;
        const first = fr[0], last = fr[fr.length - 1];
        const lo = Math.min(first.total, last.total);
        const mid = fr.slice(2, -2);
        const tag = say + ", " + ch.name;
        // No dark gap, except Through black, which goes near black once, in
        // the middle. Fade out, then in, has its dip by design, never empty.
        const least = Math.min(...mid.map((x) => x.total));
        const leastAt = mid.findIndex((x) => x.total === least) / Math.max(1, mid.length - 1);
        const bgOnly = Math.min(...fr.map((x) => x.total));
        if (move === "black") check(least < lo * 0.2 && leastAt > 0.3 && leastAt < 0.7, tag + ": goes to black once, in the middle (" + Math.round((least / lo) * 100) + "% at " + leastAt.toFixed(2) + ")");
        else if (move === "fade") check(least >= lo * 0.3, tag + ": dips between the two, and is never empty (" + Math.round((least / lo) * 100) + "%)");
        // A cut changes at once, so a new scene's background still fading
        // in after it is not a gap; only the cut's own change is checked.
        else if (move !== "cut") check(least >= lo * 0.85 || least === bgOnly && lo === bgOnly, tag + ": no dark gap (" + Math.round((least / lo) * 100) + "% of the darker end)");
        // No jump: a cut changes once; every other change in small steps.
        // A frame the same as the one before is held, as a video at 30
        // frames a second holds, so a change is spread over the frames
        // since the last one that differed.
        const steps = [];
        let lastAt = 0;
        for (let n = 1; n < fr.length; n++) {
          if (fr[n].total === fr[n - 1].total && n < fr.length - 1) continue;
          steps.push(Math.abs(fr[n].total - fr[lastAt].total) / (n - lastAt));
          lastAt = n;
        }
        // Against all the light that takes part in the change: the part
        // going and the part coming, on a black background. No frame moves
        // more than a fifth of it.
        const range = Math.max(1, first.total + last.total, ...fr.map((x) => Math.abs(x.total - first.total)));
        const big = steps.filter((x) => x > range * 0.2).length;
        if (move === "cut") check(big <= 1, tag + ": a cut changes in one frame (" + big + " big steps)");
        else check(big === 0, tag + ": changes in small steps, with no jump (" + Math.round((Math.max(...steps) / range) * 100) + "% at most, at frame " + steps.indexOf(Math.max(...steps)) + " of " + steps.length + ")");
        // No ghost: never more pictures than at either end.
        if (variant.set.videoPics !== false) {
          const most = Math.max(...fr.map((x) => x.pics));
          const ends = Math.max(first.pics, last.pics);
          check(most <= ends, tag + ": never more pictures than at either end (" + most + " at most, " + first.pics + " then " + last.pics + ")");
        }
        // The caption out and the line in, each one way, and the movement.
        if (ch.track === "caption-line" && variant.name !== "tall") {
          const ys = fr.map((x) => x.y.sum), cs = fr.map((x) => x.c.sum);
          const yFull = ys[0], cFull = cs[cs.length - 1];
          const ups = ys.slice(1).filter((v, n) => v > ys[n] + yFull * 0.08).length;
          const downs = cs.slice(1).filter((v, n) => v < cs[n] - cFull * 0.08).length;
          if (move !== "black") check(ups === 0 && downs === 0, tag + ": the caption only fades out and the line only comes in (" + ups + ", " + downs + ")");
          const at = (k) => fr[Math.min(fr.length - 1, 2 + Math.round(k * (fr.length - 5)))];
          if (move === "rise") check(at(0.4).y.cy < fr[0].y.cy - 0.002 && at(0.4).c.cy > at(1).c.cy + 0.001, tag + ": the caption rises as it goes, and the line rises into place (" + [fr[0].y.cy, at(0.4).y.cy, at(0.4).c.cy, at(1).c.cy].map((v) => v.toFixed(3)).join(" ") + ")");
          if (move === "slide") check(at(0.3).y.cx < fr[0].y.cx - 0.03 && at(0.6).c.cx > at(1).c.cx + 0.02, tag + ": the caption slides out to the left, and the line in from the right (" + [fr[0].y.cx, at(0.3).y.cx, at(0.6).c.cx, at(1).c.cx].map((v) => v.toFixed(3)).join(" ") + ")");
          if (move === "zoom") check(at(0.5).y.width > fr[0].y.width * 1.005 && at(0.3).c.width < at(1).c.width * 0.995, tag + ": the caption grows a little as it goes, and the line grows into place (" + [fr[0].y.width, at(0.5).y.width, at(0.3).c.width, at(1).c.width].map((v) => v.toFixed(3)).join(" ") + ")");
          if (move === "focus") check(at(0.5).y.strong < fr[0].y.strong * 0.7 && at(0.5).c.strong < at(1).c.strong * 0.7, tag + ": both are soft in the middle and sharp at the ends (" + [fr[0].y.strong, at(0.5).y.strong, at(0.5).c.strong, at(1).c.strong].map((v) => v.toFixed(2)).join(" ") + ")");
          if (move === "wipe") check(at(0.5).y.cx > at(0.5).c.cx + 0.05, tag + ": half way, the line has taken the left and the caption keeps the right (" + [at(0.5).c.cx, at(0.5).y.cx].map((v) => v.toFixed(3)).join(" ") + ")");
          if (move === "dissolve" || move === "rise") check(at(0.5).y.sum > yFull * 0.15 && at(0.5).c.sum > cFull * 0.15, tag + ": half way, both are there, fading into each other");
        }
        if (f.shots.length) {
          // A contact sheet: every third frame, left to right, in rows of
          // four, each with its time.
          const png = await page.evaluate(async (shots) => {
            const ims = await Promise.all(shots.filter((_, n) => n % 3 === 0).map((src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = src; })));
            const w = ims[0].width, h = ims[0].height, per = 4;
            const c = document.createElement("canvas");
            c.width = w * per + (per - 1) * 4;
            c.height = Math.ceil(ims.length / per) * (h + 4);
            const g = c.getContext("2d");
            g.fillStyle = "#808080";
            g.fillRect(0, 0, c.width, c.height);
            ims.forEach((im, n) => {
              const x = (n % per) * (w + 4), y = Math.floor(n / per) * (h + 4);
              g.drawImage(im, x, y);
              g.fillStyle = "#ffffff";
              g.font = "12px sans-serif";
              g.fillText(String(n * 3), x + 4, y + 14);
            });
            return c.toDataURL("image/png").split(",")[1];
          }, f.shots);
          const { writeFileSync, mkdirSync } = await import("node:fs");
          const kind = ch.track === "caption-line" ? "caption-to-line" : ch.people && ch.people[0] === 1 ? "one-to-two" : "";
          const dir = kind && variant.name === "wide" ? SHEETS : SHEETS + "/all/" + variant.name.replace(/[^a-z]+/g, "-");
          mkdirSync(dir, { recursive: true });
          writeFileSync(dir + "/" + move + "-" + (kind || ch.name.replace(/[^a-z]+/g, "-")) + ".png", Buffer.from(png, "base64"));
        }
      }
      // The last line into the fade at the end: darker every frame, to the
      // darker shade of the background.
      const end = await page.evaluate(async () => {
        const r = document.querySelector("[data-af-scrub] input");
          r.step = "any";
        const c = document.querySelector("[data-af-videopreview]");
        const g = c.getContext("2d");
        const out = [];
        for (let t = 23.15; t <= Number(r.max); t += 1 / 30) {
          r.value = String(t);
          r.dispatchEvent(new Event("input", { bubbles: true }));
          await new Promise((x) => requestAnimationFrame(x));
          const d = g.getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4 * 7) n += d[i] + d[i + 1] + d[i + 2];
          out.push(n);
        }
        return out;
      });
      const brighter = end.slice(1).filter((v, n) => v > end[n] * 1.02 + 50).length;
      check(brighter === 0 && end[end.length - 1] < end[0] * 0.8, say + ", the end: fades to the darker shade, darker every frame (" + brighter + " brighter frames)");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
}

if (section("mood list")) {
  console.log("Moods for pictures can be added, renamed, deleted and put back");
  const pre = () => {
    const dot = (color) => { const c = document.createElement("canvas"); c.width = 40; c.height = 40; const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 40, 40); return c.toDataURL("image/png"); };
    const one = (id, name, color) => ({ id, name, kind: "npc", addedBy: "you", aliases: [], voice: "", voiceName: "", model: "", stability: 0.5, similarity: 0.75, style: 0, speed: 1, note: "", gender: "unknown", muted: false, picture: dot(color) });
    window.__settings.cast = (window.__settings.cast || []).filter((m) => m.kind === "narrator").concat([one("pb", "Brisa", "#20c040"), one("pt", "Tollan", "#f08010")]);
    window.__settings.videoEdges = 0;
    window.__script = { key: "k", messageId: "m1", author: "Brisa", directed: true, added: [], sent: 1, back: 1, counted: true, log: [], lines: [
      { i: 0, kind: "speech", speaker: "Brisa", text: "The lock on the gate was never broken.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
      { i: 1, kind: "speech", speaker: "Tollan", text: "[wryly] Then I was right about the key.", plain: "", tags: ["wryly"], inSounds: [], big: false, before: "", after: "", note: "" },
    ] };
  };
  // How many red pixels of the crop of the test picture are on screen, and
  // how many of Tollan's orange, across the whole preview.
  const colors = (page) => page.evaluate(async () => {
    const r = document.querySelector("[data-af-scrub] input");
    const c = document.querySelector("[data-af-videopreview]");
    const g = c.getContext("2d");
    const near = (d, i, rr, gg, bb) => Math.abs(d[i] - rr) < 40 && Math.abs(d[i + 1] - gg) < 40 && Math.abs(d[i + 2] - bb) < 40;
    let red = 0, orange = 0;
    for (let t = 0.8; t <= Number(r.max); t += 0.2) {
      r.value = String(t);
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((x) => requestAnimationFrame(x));
      const d = g.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4 * 3) {
        if (near(d, i, 0xe0, 0x20, 0x20)) red++;
        if (near(d, i, 0xf0, 0x80, 0x10)) orange++;
      }
    }
    return { red, orange };
  });
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, pre);
    await showTab(page, "cast");
    await page.locator(".af-fold", { hasText: "Moods for pictures" }).first().click();
    await page.waitForTimeout(400);
    await page.click("[data-af-mood-add]");
    await page.waitForTimeout(500);
    const fresh = page.locator("[data-af-mood]").last();
    await fresh.locator("[data-af-moodname]").fill("Wry");
    await fresh.locator("[data-af-moodname]").dispatchEvent("change");
    await fresh.locator("[data-af-moodwords]").fill("wryly\ndeadpans");
    await fresh.locator("[data-af-moodwords]").dispatchEvent("change");
    await page.waitForTimeout(400);
    const added = await page.evaluate(() => (window.__settings.moodList || []).slice(-1)[0] || null);
    check(!!added && added.name === "Wry" && JSON.stringify(added.words) === '["wryly","deadpans"]', size.name + ": a mood is added with its name and words (" + JSON.stringify(added) + ")");
    const id = added ? added.id : "";
    // Tollan's Pictures for moods has the new mood at once.
    const tollan = page.locator(".af-person").filter({ hasText: "Tollan" }).first();
    await tollan.locator(".af-fold", { hasText: "Pictures for moods" }).click();
    await page.waitForTimeout(400);
    await tollan.locator('[data-af-moodchoose="' + id + '"]').click();
    await page.waitForTimeout(800);
    await tollan.locator(".af-btn", { hasText: "Use this" }).click();
    await page.waitForTimeout(800);
    const kept = await page.evaluate((id) => ({ list: (window.__settings.cast.find((m) => m.id === "pt") || {}).moodPics, file: !!(window.__moodPics || {})["pt:" + id] }), id);
    check(JSON.stringify(kept.list) === JSON.stringify([id]) && kept.file, size.name + ": a person can have a picture for the new mood at once (" + JSON.stringify(kept) + ")");
    const m1 = await page.evaluate(MEASURE, size.touch);
    check(!m1.overflow.length && !m1.small.length, size.name + ": the Cast tab fits with the moods open. " + m1.overflow.concat(m1.small).slice(0, 2).join("; "));
    // The video shows it for Tollan's wry line.
    await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 300; });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length >= 2, null, { timeout: 30000 });
    await page.waitForTimeout(5000);
    await openWs(page);
    await page.waitForTimeout(1500);
    const seen = await colors(page);
    check(seen.red > 300 && seen.orange === 0, size.name + ": a line whose tag matches the new mood shows that picture (" + JSON.stringify(seen) + ")");
    // Renamed, it keeps its picture.
    await showTab(page, "cast");
    await page.locator(".af-fold", { hasText: "Moods for pictures" }).first().click();
    await page.waitForTimeout(400);
    const row = page.locator('[data-af-mood="' + id + '"]');
    await row.locator("[data-af-moodname]").fill("Pleased with himself");
    await row.locator("[data-af-moodname]").dispatchEvent("change");
    await page.waitForTimeout(400);
    const renamed = await page.evaluate((id) => ({ name: (window.__settings.moodList.find((x) => x.id === id) || {}).name, list: (window.__settings.cast.find((m) => m.id === "pt") || {}).moodPics, file: !!(window.__moodPics || {})["pt:" + id] }), id);
    check(renamed.name === "Pleased with himself" && JSON.stringify(renamed.list) === JSON.stringify([id]) && renamed.file, size.name + ": a renamed mood keeps its pictures (" + JSON.stringify(renamed) + ")");
    // Deleted after asking, with its pictures.
    await page.evaluate(() => { window.__asked = 0; window.__askedTitle = ""; });
    await row.locator('[data-af-mood-act="delete"]').click();
    await page.waitForTimeout(600);
    const gone = await page.evaluate((id) => ({ asked: window.__asked, mood: (window.__settings.moodList || []).some((x) => x.id === id), list: (window.__settings.cast.find((m) => m.id === "pt") || {}).moodPics, file: (window.__moodPics || {})["pt:" + id] }), id);
    check(gone.asked === 1 && !gone.mood && JSON.stringify(gone.list) === "[]" && gone.file === "", size.name + ": deleting a mood asks first and takes its pictures out (" + JSON.stringify(gone) + ")");
    // Back to built-in, after asking.
    await page.evaluate(() => (window.__asked = 0));
    await page.click("[data-af-mood-back]");
    await page.waitForTimeout(600);
    const back = await page.evaluate(() => ({ asked: window.__asked, list: window.__settings.moodList, shown: document.querySelectorAll("[data-af-mood]").length }));
    check(back.asked === 1 && JSON.stringify(back.list) === "[]" && back.shown === 19, size.name + ": Back to built-in asks, then puts the 19 built-in moods back (" + JSON.stringify(back) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("mood pictures")) {
  console.log("A picture for each mood, on the Cast tab");
  // A mood picture chosen on the Cast tab is kept in a file of its own.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0]);
    await showTab(page, "cast");
    const person = page.locator(".af-person").filter({ hasText: "Ferryman" }).first();
    await person.locator(".af-fold", { hasText: "Pictures for moods" }).click();
    await page.waitForTimeout(400);
    await person.locator('[data-af-moodchoose="desire"]').click();
    await page.waitForTimeout(800);
    await person.locator(".af-btn", { hasText: "Use this" }).click();
    await page.waitForTimeout(800);
    const kept = await page.evaluate(() => ({ list: (window.__settings.cast.find((m) => m.name === "Ferryman") || {}).moodPics, file: Object.keys(window.__moodPics || {}).filter((k) => /:desire$/.test(k) && window.__moodPics[k]).length, thumb: !!document.querySelector('[data-af-moodpic="desire"] img') }));
    check(JSON.stringify(kept.list) === '["desire"]' && kept.file === 1 && kept.thumb, "a picture for a mood is cropped, kept in a file of its own, and shown (" + JSON.stringify(kept) + ")");
    const m = await page.evaluate(MEASURE, true);
    check(!m.overflow.length && !m.small.length, "phone: the Cast tab fits with the mood pictures open. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, "mood pictures: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // A picture or a voice for a mood that is no longer built in, with no
  // list of their own: the moods they had are kept as their own list. With
  // neither, the built-in list is used.
  for (const [what, extra, keep] of [["a picture", '{ moodPics: ["calm"] }', true], ["a voice", '{ moodVoices: { c1: { tense: { voice: "v9", voiceName: "Nine" } } } }', true], ["nothing", "{}", false]]) {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, `window.__settings.moodList = []; const fm = window.__settings.cast.find((m) => m.name === "Ferryman"); Object.assign(fm, ${extra});`);
    await page.waitForTimeout(400);
    const st = await page.evaluate(() => (window.__settings.moodList || []).map((x) => x.name));
    check(keep ? st.includes("Calm") && st.includes("Tense") && st.includes("Happy") : st.length === 0, "with " + what + " for a mood no longer built in, " + (keep ? "the old moods are kept as their own" : "the built-in moods are used") + " (" + st.join(", ") + ")");
    check(!errors.length, "old moods kept: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("story cues")) {
  console.log("A scene's time of day or weather picks a background, and Show rain and snow draws calm rain that Reduce motion holds still");
  // Red for every other scene, blue for night, green for tense. The first
  // scene is on a dock in the rain. The last is tense and at night, so the
  // night background wins on its score.
  const pre = (weather, still) => `window.__settings.videoBacks = [
      { id: "main", name: "Hall", kind: "color", color: "#c02020", dim: 0, blur: 0, shapes: [], use: "match", moods: [], places: [] },
      { id: "b2", name: "Night", kind: "color", color: "#2040c0", dim: 0, blur: 0, shapes: [], use: "match", moods: [], places: [], cues: ["night"] },
      { id: "b3", name: "Tense", kind: "color", color: "#20a040", dim: 0, blur: 0, shapes: [], use: "match", moods: ["tense"], places: [] },
    ];
    window.__settings.videoBackPick = "main";
    window.__settings.videoEdges = 0;
    window.__settings.videoWeather = ${weather};
    window.__settings.reduceMotion = ${still};
    window.__keptList = [{ key: "k", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: 1, lines: 3, first: "", how: "directed" }];`;
  const runs = {};
  for (const [name, weather, still] of [["on", true, false], ["off", false, false], ["still", true, true]]) {
    const { context, page, errors } = await open(THEMES[0], SIZES.find((x) => !x.touch) || SIZES[0], 1, pre(weather, still));
    await page.evaluate(() => {
      window.__wav = [0.1, 0.3];
      window.__clipMs = 400;
      window.__script = { key: "k", messageId: "m1", author: "Ysolde", directed: true, added: [], sent: 1, back: 1, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "The rain kept on over the water at the ferry dock.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "ferry dock in the rain", mood: "calm" },
        { i: 1, kind: "speech", speaker: "Wyn", text: "We should not wait here much longer, the lamps are failing.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 2, kind: "narration", speaker: "Narrator", text: "By night the long hall was empty but for the lamps.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "long hall, late at night", mood: "tense" },
      ] };
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length >= 3, null, { timeout: 20000 });
    await page.waitForTimeout(3000);
    await openWs(page);
    await page.waitForTimeout(1500);
    runs[name] = await page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      r.step = "any";
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const at = async (t) => {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        return Array.from(g.getImageData(0, 0, c.width, Math.round(c.height * 0.3)).data);
      };
      const max = Number(r.max);
      // The last scene, after its background faded in and before the end
      // fades out.
      const last = await at(max - 0.85);
      let blue = 0, green = 0;
      for (let i = 0; i < last.length; i += 4) { blue += last[i + 2]; green += last[i + 1]; }
      // The rainy first scene, after the opening.
      const a = await at(1.6);
      const b = await at(1.8);
      let moved = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 20) moved++;
      // Pixels lighter than the red background: rain drawn over it.
      let light = 0;
      for (let i = 0; i < a.length; i += 4) if (a[i + 1] > 60 && a[i + 2] > 60) light++;
      return { blue: blue > green * 2, moved, light };
    });
    check(runs[name].blue, name + ": a tense scene at night uses the night background, which scores higher than the mood (" + JSON.stringify(runs[name]) + ")");
    check(!errors.length, name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  check(runs.on.moved > 30 && runs.on.light > 30, "with Show rain and snow on, rain falls over the rainy scene (" + JSON.stringify(runs.on) + ")");
  check(runs.off.light === 0 && runs.off.moved < 5, "with it off, there is no rain (" + runs.off.light + " light pixels, " + runs.off.moved + " moved)");
  check(runs.still.light > 30 && runs.still.moved < 5, "with Reduce motion on, the rain is shown and held still (" + runs.still.moved + " pixels moved)");
  // The Background section with the time and weather chips, on a phone.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0], 1, pre(false, false));
    await openWs(page);
    await wsSec(page, "Background");
    await page.waitForTimeout(400);
    await page.evaluate(() => { const s = document.querySelector('[data-af-row="backUse"] select'); });
    const chips = await page.evaluate(() => Array.from(document.querySelectorAll("[data-af-backcue]")).map((b) => b.textContent));
    const m = await page.evaluate(MEASURE, true);
    check(m && !m.overflow.length && !m.small.length, "phone: the Background section fits with the time and weather chips. " + (m ? m.overflow.concat(m.small).slice(0, 2).join("; ") : ""));
    check(!errors.length, "Background with cues: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("scene backgrounds")) {
  console.log("Each scene can have its own background, with a crossfade between them");
  // Red for every other scene, and blue for calm scenes. The script opens
  // in a long hall and moves to a ferry dock on its last line.
  const pre = () => {
    window.__settings.videoBacks = [
      { id: "main", name: "Hall", kind: "color", color: "#c02020", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] },
      { id: "b2", name: "Dock", kind: "color", color: "#2040c0", dim: 40, blur: 0, shapes: [], use: "match", moods: ["calm"], places: [] },
    ];
    window.__settings.videoBackPick = "main";
    window.__settings.videoEdges = 0;
    window.__keptList = [{ key: "k", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: 1, lines: 3, first: "", how: "directed" }];
  };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size, 1, pre);
    await page.evaluate(() => {
      window.__wav = [0.1, 0.3];
      window.__clipMs = 400;
      // A script of its own, with two scenes marked.
      const base = { key: "k", messageId: "m1", author: "Ysolde", directed: true, added: [], sent: 1, back: 1, counted: true, log: [], lines: [
        { i: 0, kind: "narration", speaker: "Narrator", text: "The long hall was empty but for the lamps.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "long hall", mood: "tense" },
        { i: 1, kind: "speech", speaker: "Wyn", text: "We should not wait here much longer, the lamps are failing.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "" },
        { i: 2, kind: "narration", speaker: "Narrator", text: "By morning the ferry had reached the far dock and the water was still.", plain: "", tags: [], inSounds: [], big: false, before: "", after: "", note: "", scene: "ferry dock", mood: "calm" },
      ] };
      window.__script = base;
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length >= 3, null, { timeout: 20000 });
    await page.waitForTimeout(3000);
    await openWs(page);
    await page.waitForTimeout(1500);
    // How red and how blue the left side of the frame is, every tenth of a
    // second, over the whole preview.
    const colors = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const out = [];
      for (let t = 0; t <= Number(r.max); t += 0.1) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(Math.round(c.width * 0.06), Math.round(c.height * 0.45), 4, Math.round(c.height * 0.1)).data;
        let red = 0, blue = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { red += d[i]; blue += d[i + 2]; n++; }
        out.push({ t: Math.round(t * 10) / 10, red: Math.round(red / n), blue: Math.round(blue / n), max: Number(r.max) });
      }
      return out;
    });
    const fold = await page.locator(".af-fold", { hasText: "Scenes" }).count();
    check(fold === 1, size.name + ": with two backgrounds, the performance has a Scenes fold");
    await page.locator(".af-fold", { hasText: "Scenes" }).first().click();
    await page.waitForTimeout(400);
    const list = await page.evaluate(() => Array.from(document.querySelectorAll("[data-af-scene]")).map((x) => ({ head: x.querySelector(".af-scenebox-head").textContent, auto: x.querySelector("select option").textContent })));
    check(list.length === 2 && /ferry/.test(list[1].head) && /Dock/.test(list[1].auto) && /Hall/.test(list[0].auto), size.name + ": the two scenes are listed, the calm one on Dock (" + JSON.stringify(list) + ")");
    const run = await colors();
    const live = run.filter((x) => x.red + x.blue > 40);
    const reds = live.filter((x) => x.red > x.blue * 2);
    const blues = live.filter((x) => x.blue > x.red * 2);
    const redFirst = reds.length >= 5 && live.slice(0, 3).every((x) => x.red > x.blue * 2);
    const blueLast = blues.length >= 3 && reds.length > 0 && Math.max(...reds.map((x) => x.t)) < Math.min(...blues.map((x) => x.t));
    const mixed = run.filter((x) => x.red > 30 && x.blue > 30 && Math.abs(x.red - x.blue) < Math.max(x.red, x.blue) * 0.8).length;
    check(redFirst && blueLast, size.name + ": the first scene is drawn on Hall and the last on Dock (" + reds.length + " red frames, then " + blues.length + " blue)");
    check(mixed >= 3 && mixed <= 14, size.name + ": one background gives way to the next over about a second (" + mixed + " frames in between)");
    // Dock picked by hand for the first scene: every scene is blue, and
    // the change is kept with the saved script.
    await page.selectOption('[data-af-sceneback="0"]', "b2");
    await page.waitForTimeout(900);
    const allBlue = (await colors()).filter((x) => x.red + x.blue > 40);
    const edits = await page.evaluate(() => window.__sceneEdits || []);
    check(allBlue.slice(0, -8).every((x) => x.blue > x.red * 2) && JSON.stringify(edits[edits.length - 1]) === JSON.stringify({ cuts: {}, backs: { "0": "b2" } }), size.name + ": a background picked by hand for a scene is used, and kept with the saved script (" + JSON.stringify(edits.slice(-1)) + ")");
    await page.selectOption('[data-af-sceneback="0"]', "");
    await page.waitForTimeout(600);
    await page.click('[data-af-scenejoin="2"]');
    await page.waitForTimeout(900);
    const joined = await page.evaluate(() => document.querySelectorAll("[data-af-scene]").length);
    const allRed = (await colors()).filter((x) => x.red + x.blue > 40);
    check(joined === 1 && allRed.every((x) => x.red > x.blue * 2), size.name + ": a scene joined to the one before takes its background");
    await page.selectOption("[data-af-scenefrom]", "1");
    await page.click("[data-af-scenestart]");
    await page.waitForTimeout(900);
    const started = await page.evaluate(() => Array.from(document.querySelectorAll("[data-af-scene]")).map((x) => x.getAttribute("data-af-scene")));
    const lastEdit = await page.evaluate(() => (window.__sceneEdits || []).slice(-1)[0]);
    check(JSON.stringify(started) === JSON.stringify(["0", "1"]) && lastEdit && lastEdit.cuts["1"] === "start" && lastEdit.cuts["2"] === "join", size.name + ": a scene started by hand is listed and kept (" + JSON.stringify([started, lastEdit]) + ")");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits with the scenes open. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    // The list of backgrounds: added, renamed, and deleted after asking.
    await wsSec(page, "Background");
    await page.waitForTimeout(500);
    await page.click('[data-af-back-act="add"]');
    await page.waitForTimeout(600);
    await page.fill("[data-af-backname]", "Rooftop");
    await page.locator("[data-af-backname]").dispatchEvent("change");
    await page.waitForTimeout(400);
    const three = await page.evaluate(() => ({ names: window.__settings.videoBacks.map((b) => b.name), picked: document.querySelector("[data-af-backpick]").selectedOptions[0].textContent }));
    check(three.names.length === 3 && three.names[2] === "Rooftop" && /Rooftop/.test(three.picked), size.name + ": a background is added and renamed (" + JSON.stringify(three) + ")");
    await page.evaluate(() => (window.__asked = 0));
    await page.click('[data-af-back-act="delete"]');
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => ({ asked: window.__asked, n: window.__settings.videoBacks.length }));
    check(after.asked === 1 && after.n === 2, size.name + ": deleting a background asks first (" + JSON.stringify(after) + ")");
    const m2 = await page.evaluate(MEASURE, size.touch);
    check(!m2.overflow.length && !m2.small.length, size.name + ": the Studio fits with the list of backgrounds open. " + m2.overflow.concat(m2.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // With one background, there are no scenes to change.
  const { context, page } = await open(THEMES[0], SIZES[0]);
  await page.evaluate(() => { window.__wav = [0.1, 0.3]; window.__clipMs = 200; });
  await pressMessage(page);
  await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  await openWs(page);
  await page.waitForTimeout(1200);
  check((await page.locator(".af-fold", { hasText: "Scenes" }).count()) === 0, "with one background, there is no Scenes fold");
  await context.close();
}

if (section("studio design")) {
  console.log("Fonts of your own, names, rings and a design of your own in the Studio");
  // A font file from the machine, for the upload. DejaVu Sans Mono is on
  // most Linux machines, the checks' own included.
  const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf";
  const fontB64 = existsSync(FONT) ? readFileSync(FONT).toString("base64") : "";
  for (const size of SIZES) {
    // Everyone in the cast has a picture, so there is a ring to take off.
    const { context, page, errors } = await open(THEMES[0], size, 1, () => {
      const c = document.createElement("canvas");
      c.width = 40;
      c.height = 40;
      const g = c.getContext("2d");
      g.fillStyle = "#20a0a0";
      g.fillRect(0, 0, 40, 40);
      const pic = c.toDataURL("image/png");
      for (const m of window.__settings.cast || []) m.picture = pic;
    });
    await page.evaluate((b64) => {
      window.__wav = [0.1, 0.3];
      window.__clipMs = 200;
      window.__fontFile = b64 ? { name: "Plain_Mono.ttf", base64: b64 } : null;
    }, fontB64);
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(2500);
    await openWs(page);
    await page.waitForTimeout(1500);
    // A short summary of the preview: the sum of its pixels, sampled.
    const frame = () => page.evaluate(async () => {
      await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4 * 5) sum += d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7;
      return sum;
    });
    const settle = () => page.waitForTimeout(700);
    // The same summary over the whole preview, every quarter second, so a
    // change that shows only while someone speaks is seen.
    const whole = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const was = r.value;
      let sum = 0;
      for (let t = 0; t <= Number(r.max); t += 0.25) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4 * 11) sum += d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7;
      }
      r.value = was;
      r.dispatchEvent(new Event("input", { bubbles: true }));
      return sum;
    });

    // 1. A font of your own.
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(400);
    const plain = await frame();
    await page.click('[data-af-font-add="videoFont"]');
    await page.waitForFunction(() => /^own:/.test(String(window.__settings.videoFont || "")), null, { timeout: 8000 }).catch(() => {});
    await settle();
    const own = await page.evaluate(() => ({
      pick: window.__settings.videoFont,
      shown: (document.querySelector('[data-af-fontpick="videoFont"]') || {}).value,
      label: ((document.querySelector('[data-af-fontpick="videoFont"]') || {}).selectedOptions || [{}])[0].textContent,
      loaded: Array.from(document.fonts).some((f) => /^"?af-font-/.test(f.family) && f.status === "loaded"),
    }));
    const withFont = await frame();
    check(!!fontB64 && /^own:/.test(own.pick) && own.shown === own.pick && own.label === "Plain Mono", size.name + ": an uploaded font is picked, named from its file (" + JSON.stringify(own) + ")");
    check(own.loaded && withFont !== plain, size.name + ": the font is loaded and the preview is drawn in it");
    const help = await page.evaluate(() => {
      const row = document.querySelector('[data-af-row="videoFont"]');
      const sample = row.querySelector("[data-af-fontsample]");
      return { hint: row.textContent, sample: sample && !sample.hidden, family: sample ? sample.style.fontFamily : "", said: (row.querySelector(".af-status") || {}).textContent };
    });
    check(/TTF, OTF, WOFF or WOFF2/.test(help.hint) && /3 MB/.test(help.hint) && /license/.test(help.hint), size.name + ": the font row says which files work, the largest size, and the license");
    check(help.sample && /af-font-/.test(help.family) && /Added Plain Mono/.test(help.said), size.name + ": after a font is added, its name is said and a line is drawn in it (" + JSON.stringify(help) + ")");
    await page.click('[data-af-font-drop="videoFont"]');
    await settle();
    const dropped = await page.evaluate(() => ({ asked: window.__asked || 0, pick: window.__settings.videoFont, left: (window.__fonts || []).length }));
    check(dropped.asked >= 1 && dropped.pick === "book" && dropped.left === 0, size.name + ": taking the font out asks first, then goes back to Book (" + JSON.stringify(dropped) + ")");

    // 2 to 4. The names' font and size, and the ring, under Speakers.
    await wsSec(page, "Speakers");
    await page.waitForTimeout(400);
    const start = await page.evaluate(() => ({ font: (document.querySelector('[data-af-fontpick="videoNameFont"]') || {}).value, ring: window.__settings.videoPicRing }));
    check(start.font === "clean" && start.ring !== false, size.name + ": the names start in Clean, with a ring (" + JSON.stringify(start) + ")");
    const a0 = await whole();
    await page.selectOption('[data-af-fontpick="videoNameFont"]', "type");
    await settle();
    const a1 = await whole();
    check(a1 !== a0 && (await page.evaluate(() => window.__settings.videoNameFont)) === "type", size.name + ": another font for the names changes the names only, and is saved");
    const nameBox = page.locator('[data-af-row="videoNames"] input.af-numbox').first();
    await nameBox.fill("500");
    await nameBox.dispatchEvent("change");
    await settle();
    const a2 = await whole();
    check((await nameBox.inputValue()) === "160" && (await page.evaluate(() => window.__settings.videoNameSize)) === 160 && a2 !== a1, size.name + ": the names' size is held to 160 when the box is left, and draws bigger");
    const ring = page.locator('[data-af-row="videoPicRing"] input[type=checkbox]');
    await ring.click();
    await settle();
    const a3 = await whole();
    check((await page.evaluate(() => window.__settings.videoPicRing)) === false && a3 !== a2, size.name + ": the ring switch takes the ring off");

    // 5. A design of your own.
    await wsSec(page, "Background");
    await page.waitForTimeout(400);
    await page.selectOption('[data-af-row="videoBack"] select', "design");
    await page.waitForTimeout(500);
    await page.click('[data-af-shapekind="ellipse"]');
    await page.click("[data-af-shape-add]");
    await settle();
    const added = await page.evaluate(() => {
      const b = window.__settings.videoBacks.find((x) => x.id === window.__settings.videoBackPick);
      const c = document.querySelector("[data-af-videopreview]");
      return { kind: b.kind, shapes: b.shapes.length, picked: !!document.querySelector('[data-af-shape][aria-pressed="true"]'), designing: c.hasAttribute("data-af-designing"), touch: getComputedStyle(c).touchAction };
    });
    check(added.kind === "design" && added.shapes === 1 && added.picked && added.designing && added.touch === "none", size.name + ": a shape is added, picked, and saved in the picked background (" + JSON.stringify(added) + ")");
    // Dragged on the preview, from its middle to the right.
    const box = await page.locator("[data-af-videopreview]").boundingBox();
    const from = { x: box.x + box.width * 0.52, y: box.y + box.height * 0.52 };
    const to = { x: box.x + box.width * 0.75, y: box.y + box.height * 0.52 };
    await page.evaluate(([from, to, touch]) => {
      const c = document.querySelector("[data-af-videopreview]");
      const ev = (type, p) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, pointerId: 7, pointerType: touch ? "touch" : "mouse", isPrimary: true }));
      ev("pointerdown", from);
      for (let i = 1; i <= 6; i++) ev("pointermove", { x: from.x + ((to.x - from.x) * i) / 6, y: from.y });
      ev("pointerup", to);
    }, [from, to, size.touch]);
    await settle();
    const moved = await page.evaluate(() => {
      const b = window.__settings.videoBacks.find((x) => x.id === window.__settings.videoBackPick);
      const sh = b.shapes[0];
      const across = document.querySelector('[data-af-shape-num="x"] input');
      return { x: sh.x, box: across && across.value };
    });
    check(moved.x > 0.68 && moved.x < 0.82 && Math.abs(Number(moved.box) - Math.round(moved.x * 100)) <= 1, size.name + ": dragging the shape on the preview moves it, and its box follows (" + JSON.stringify(moved) + ")");
    // The turn box turns it, and the preview changes.
    const t0 = await frame();
    const turn = page.locator('[data-af-shape-num="w"] input');
    await turn.fill("900");
    await turn.dispatchEvent("change");
    await settle();
    check((await frame()) !== t0, size.name + ": a typed width redraws the shape");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits with the design open. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    await page.evaluate(() => (window.__asked = 0));
    await page.click('[data-af-shape-act="delete"]');
    await settle();
    const gone = await page.evaluate(() => ({ asked: window.__asked, left: window.__settings.videoBacks.find((x) => x.id === window.__settings.videoBackPick).shapes.length }));
    check(gone.asked === 1 && gone.left === 0, size.name + ": deleting a shape asks first (" + JSON.stringify(gone) + ")");
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // With UI Scale on, a drag still moves a shape to where the pointer goes.
  for (const zoom of [1.25, 0.85]) {
    const size = SIZES.find((x) => !x.touch) || SIZES[0];
    const { context, page, errors } = await open(THEMES[0], size, zoom);
    await openWs(page);
    await page.waitForTimeout(1200);
    await wsSec(page, "Background");
    await page.waitForTimeout(400);
    await page.selectOption('[data-af-row="videoBack"] select', "design");
    await page.waitForTimeout(400);
    await page.click("[data-af-shape-add]");
    await page.waitForTimeout(600);
    const moved = await page.evaluate(async () => {
      const c = document.querySelector("[data-af-videopreview]");
      c.scrollIntoView({ block: "center" });
      await new Promise((x) => setTimeout(x, 200));
      const r = c.getBoundingClientRect();
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 3, pointerType: "mouse", isPrimary: true }));
      ev("pointerdown", r.left + r.width * 0.5, r.top + r.height * 0.5);
      ev("pointermove", r.left + r.width * 0.6, r.top + r.height * 0.6);
      ev("pointermove", r.left + r.width * 0.7, r.top + r.height * 0.7);
      ev("pointerup", r.left + r.width * 0.7, r.top + r.height * 0.7);
      await new Promise((x) => setTimeout(x, 600));
      const b = window.__settings.videoBacks.find((x) => x.id === window.__settings.videoBackPick);
      return { x: b.shapes[0].x, y: b.shapes[0].y };
    });
    check(Math.abs(moved.x - 0.7) < 0.03 && Math.abs(moved.y - 0.7) < 0.03, "zoom " + zoom + ": a shape dragged on the preview lands under the pointer (" + JSON.stringify(moved) + ")");
    check(!errors.length, "zoom " + zoom + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("word effects")) {
  console.log("Words in a video can fade in or blur in as they are said");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(async () => {
      window.__wav = [0.1, 0.3];
      window.__clipMs = 200;
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(2500);
    await openWs(page);
    await page.waitForTimeout(1500);
    await wsSec(page, "Shape and words");
    await page.waitForTimeout(400);
    const words = page.locator('[data-af-row] select').filter({ has: page.locator('option[value="blur"]') }).first();
    // The ink in each frame of the preview, every twentieth of a second: the
    // sum of how much brighter than the frame's darkest pixel each pixel is.
    const inks = (mode) => page.evaluate(async (mode) => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      const out = [];
      for (let t = 0; t <= Number(r.max); t += 0.05) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let sum = 0;
        let soft = 0;
        for (let i = 0; i < d.length; i += 4 * 3) {
          const v = d[i] + d[i + 1] + d[i + 2];
          if (v > 300) sum += v;
          if (v > 120 && v <= 300) soft++;
        }
        out.push({ t, sum, soft });
      }
      return { mode, out };
    }, mode);
    const run = {};
    for (const mode of ["appear", "fade", "blur"]) {
      await words.selectOption(mode);
      await page.waitForTimeout(500);
      run[mode] = (await inks(mode)).out;
    }
    const n = Math.min(run.appear.length, run.fade.length, run.blur.length);
    let fadeLess = 0;
    let fadeMore = 0;
    let blurSofter = 0;
    for (let i = 0; i < n; i++) {
      const a = run.appear[i].sum;
      if (run.fade[i].sum < a * 0.97) fadeLess++;
      if (run.fade[i].sum > a * 1.03 + 1000) fadeMore++;
      if (run.blur[i].soft > run.fade[i].soft * 1.15 + 20) blurSofter++;
    }
    const last = n - 1;
    check(fadeLess >= 2 && fadeMore === 0, size.name + ": Fade in draws a word dimmer than Appear just after it is said, and never brighter (" + fadeLess + " dimmer frames, " + fadeMore + " brighter)");
    check(blurSofter >= 2, size.name + ": Blur in draws a word just said soft at its edges (" + blurSofter + " frames)");
    check(Math.abs(run.fade[last].sum - run.appear[last].sum) <= run.appear[last].sum * 0.02, size.name + ": once every word is said, Fade in looks the same as Appear");

    check(await page.evaluate(() => window.__settings.videoWords === "blur"), size.name + ": the choice is saved");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("caption color")) {
  console.log("Sound captions in a video can have a color of their own");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(async () => {
      const b = window.__makeWav(0, 0.6, 3000);
      window.__soundB64 = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.readAsDataURL(b); });
      window.__wav = [0.1, 0.3];
      window.__clipMs = 200;
    });
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(2500);
    await openWs(page);
    await page.waitForTimeout(1500);
    // The most yellow pixels in any frame of the preview, looked at every
    // fifth of a second.
    const mostYellow = () => page.evaluate(async () => {
      const r = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const g = c.getContext("2d");
      let most = 0;
      for (let t = 0; t <= Number(r.max); t += 0.2) {
        r.value = String(t);
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((x) => requestAnimationFrame(x));
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4 * 7) if (d[i] > 200 && d[i + 1] > 160 && d[i + 2] < 90) n++;
        most = Math.max(most, n);
      }
      return most;
    });
    const before = await mostYellow();
    await wsSec(page, "Sounds");
    await page.waitForTimeout(400);
    await page.locator('[data-af-colorswatch="videoCaptionInk"]').click();
    await page.waitForTimeout(300);
    await page.fill('[data-af-colorcode="videoCaptionInk"]', "#ffd400");
    await page.locator('[data-af-colorcode="videoCaptionInk"]').dispatchEvent("change");
    await page.waitForTimeout(600);
    const after = await mostYellow();
    check(before < 20 && after > 200, size.name + ": a yellow caption color draws the sound captions yellow (" + before + " yellow before, " + after + " after)");
    check(await page.evaluate(() => window.__settings.videoCaptionInk === "#ffd400"), size.name + ": and it is saved");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the Studio fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("player scroll")) {
  console.log("A tall floating player scrolls under a swipe instead of moving");
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await page.setViewportSize({ width: 390, height: 560 });
  await toTab(page, "settings");
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__widget.querySelector(".af-float").click());
  await page.waitForTimeout(600);
  await page.evaluate(() => { const f = window.__widget.querySelector('[data-p="fold"]'); if (f && f.getAttribute("aria-expanded") !== "true") f.click(); });
  await page.waitForTimeout(900);
  const got = await page.evaluate(() => {
    const card = window.__widget.querySelector(".af-pl");
    const press = (el) => { window.__dragStarts = 0; el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, pointerId: 1, pointerType: "touch", clientX: 10, clientY: 10 })); return window.__dragStarts; };
    const inList = card.querySelector('[data-p="cast"]') || card.querySelector(".af-pl-mix");
    const top = card.querySelector(".af-pl-top");
    return { scrolls: card.scrollHeight > card.clientHeight + 1, list: press(inList), top: press(top), touch: getComputedStyle(card).touchAction };
  });
  check(got.scrolls, "the player is taller than the screen, so it scrolls");
  check(got.list === 0 && got.top === 1, "a press in the player's list does not move it, and the top row still does (" + got.list + ", " + got.top + ")");
  check(/pan-y|auto/.test(got.touch), "the card lets a finger scroll it (" + got.touch + ")");
  // Prepare replies ahead: turned off while the Director is still at work,
  // the work is stopped, and the player says the switch is off.
  await page.evaluate(() => { window.__directHold = 8000; window.__stops = []; });
  await page.evaluate(() => window.__widget.querySelector('[data-p="prep"]').click());
  await page.waitForTimeout(300);
  // The checks' settings start with it on, so the first press turned it off.
  if (/Prepare replies ahead is off/.test(await page.evaluate(() => window.__widget.querySelector(".af-pl").innerText))) {
    await page.evaluate(() => window.__widget.querySelector('[data-p="prep"]').click());
    await page.waitForTimeout(500);
  }
  const busy = await page.evaluate(() => window.__widget.querySelector(".af-pl").innerText);
  await page.evaluate(() => window.__widget.querySelector('[data-p="prep"]').click());
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => ({ text: window.__widget.querySelector(".af-pl").innerText, stops: (window.__stops || []).length }));
  check(/Directing it ahead/.test(busy), "turned on, the latest reply is directed ahead");
  check(after.stops === 1 && /Prepare replies ahead is off\./.test(after.text) && !/Directing it ahead/.test(after.text), "turned off, the directing is stopped, and the player says Prepare replies ahead is off (" + after.stops + " stops)");
  await page.waitForTimeout(8500);
  check(!/Ready\. Press Play\.|Directing it ahead/.test(await page.evaluate(() => window.__widget.querySelector(".af-pl").innerText)), "and the answer that comes late changes nothing");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("person close")) {
  console.log("A person in the Cast tab opens and closes over several frames, with CSS transitions");
  const { context, page, errors } = await open(THEMES[0], SIZES[0]);
  await toTab(page, "cast");
  await page.waitForTimeout(300);
  const run = (open) =>
    page.evaluate(async (open) => {
      const head = document.querySelector(".af-person-head");
      const body = head.closest(".af-person").querySelector(".af-person-body");
      head.scrollIntoView({ block: "start" });
      await new Promise((r) => requestAnimationFrame(r));
      head.click();
      const hs = [];
      const anims = body.getAnimations().filter((a) => !(a instanceof CSSTransition)).length;
      for (let k = 0; k < 24; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        hs.push(Math.round(body.getBoundingClientRect().height));
      }
      await new Promise((r) => setTimeout(r, 300));
      return { hs, anims, hidden: body.hidden, left: ["height", "opacity", "transform", "overflow", "transition"].filter((k) => body.style[k]) };
    }, open);
  const opened = await run(true);
  const closed = await run(false);
  const mids = (hs) => { const top = Math.max(...hs); return hs.filter((h) => h > 2 && h < top - 2).length; };
  check(mids(opened.hs) >= 3 && !opened.hidden, "opening moves over several frames (" + opened.hs.slice(0, 10).join(",") + ")");
  check(mids(closed.hs) >= 3 && closed.hidden, "closing moves over several frames and ends hidden (" + closed.hs.slice(0, 10).join(",") + ")");
  check(opened.anims === 0 && closed.anims === 0, "it uses CSS transitions, not the Web Animations API");
  check(!opened.left.length && !closed.left.length, "no motion styles are left on it (" + opened.left.concat(closed.left).join(",") + ")");
  check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
  await context.close();
}

if (section("stage buttons")) {
  console.log("Back, next and the part marks in Now playing");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "stage");
    await page.waitForTimeout(200);
    await page.evaluate(() => (window.__clipMs = 1500));
    await pressMessage(page);
    await page.waitForTimeout(600);
    const at = () => page.evaluate(() => { const b = document.querySelector('[data-af="parts"] [aria-current="true"]'); return b ? Number(b.dataset.at) : -1; });
    await page.click('[data-af="skip"]');
    await page.waitForTimeout(300);
    const a1 = await at();
    await page.click('[data-af="back"]');
    await page.waitForTimeout(300);
    const a2 = await at();
    check(a1 === 1 && a2 === 0, size.name + ": Next goes forward one part and Back goes back one (" + a1 + ", " + a2 + ")");
    await page.click('[data-af="parts"] [data-at="2"]');
    await page.waitForTimeout(300);
    check((await at()) === 2, size.name + ": a tap on a mark goes to that part");
    check((await page.locator('[data-af="again"]').isEnabled()), size.name + ": Make this part again is ready while a part plays");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": Now playing fits and its buttons are big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("key notice")) {
  console.log("A key test says how it went in a Lumiverse notification");
  const { context, page } = await open(THEMES[0], SIZES[1]);
  await toTab(page, "sounds");
  await page.waitForTimeout(250);
  await page.locator('[data-af-key="eleven"] .af-btn', { hasText: "Test" }).first().click();
  await page.waitForTimeout(250);
  check(await page.evaluate(() => window.__sent.some((m) => m.type === "notify" && m.kind === "success" && /key works/.test(m.text))), "a key that works says so");
  await context.close();
}

if (section("log kinds")) {
  console.log("Switches for each kind of Log line");
  const { context, page } = await open(THEMES[0], SIZES[0]);
  await toTab(page, "stage");
  await page.waitForTimeout(200);
  await pressMessage(page);
  await page.waitForTimeout(1200);
  const count = () => page.evaluate(() => document.querySelectorAll(".af-log .af-log-line:not([data-af-leaving])").length);
  const before = await count();
  await page.locator(".af-fold", { hasText: "Show in the Log" }).click();
  await page.waitForTimeout(350);
  await page.locator('[data-af-logkind="director"] .af-box').click();
  await page.waitForTimeout(200);
  const after = await count();
  check(before > after && after > 0, "switching off a kind hides its lines and keeps the rest (" + before + " then " + after + ")");
  await page.waitForTimeout(600);
  check(await page.evaluate(() => window.__settings.logShow && window.__settings.logShow.director === false), "the choice is saved to the account");
  const m = await page.evaluate(MEASURE, true);
  check(!m.overflow.length && !m.small.length, "the switches fit on a phone. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
  await context.close();
}

if (section("log motion")) {
  console.log("Log lines open in and close out, as in Auto Refine");
  for (const size of SIZES) {
    for (const [still, zoom] of [[false, 1], [false, 1.25], [false, 0.85], [true, 1]]) {
      const tag = size.name + ", zoom " + zoom + (still ? ", Reduce motion" : "");
      const { context, page, errors } = await open(THEMES[0], size, zoom, still ? () => (window.__settings.reduceMotion = true) : null);
      await toTab(page, "stage");
      await page.waitForTimeout(200);
      await pressMessage(page);
      await page.waitForTimeout(1200);
      const got = await page.evaluate(async () => {
        const box = document.querySelector(".af-log");
        const old = box.querySelector(".af-log-line");
        const tall = (n) => (n && n.isConnected ? n.getBoundingClientRect().height : 0);
        const out = [];
        const inn = [];
        let added = null;
        const mo = new MutationObserver((recs) => {
          for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1 && !added) added = n;
        });
        mo.observe(box, { childList: true });
        [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Clear the log").click();
        const t0 = performance.now();
        while (performance.now() - t0 < 600) {
          await new Promise((r) => requestAnimationFrame(r));
          out.push(tall(old));
          inn.push(tall(added));
        }
        mo.disconnect();
        return { out, inn, oldGone: !old.isConnected, said: box.innerText.trim() };
      });
      const steps = (list) => {
        let biggest = 0;
        list.forEach((t, i) => { if (i) biggest = Math.max(biggest, Math.abs(t - list[i - 1])); });
        return { travel: Math.max(...list) - Math.min(...list), biggest };
      };
      const o = steps(got.out);
      const i = steps(got.inn);
      check(got.oldGone && got.said === "Nothing has happened yet.", tag + ": Clear the log takes every line away and says the Log is empty", JSON.stringify(got.said));
      if (still) {
        check(got.out[0] === 0, tag + ": a line goes at once", JSON.stringify(got.out.slice(0, 4)));
        check(i.travel === 0, tag + ": a new line shows at once", JSON.stringify(got.inn.slice(0, 4)));
      } else {
        check(o.travel > 8 && o.biggest < o.travel * 0.6, tag + ": a line closes out over several frames", JSON.stringify(got.out.map(Math.round)));
        check(i.travel > 8 && i.biggest < i.travel * 0.6, tag + ": a new line opens in over several frames", JSON.stringify(got.inn.map(Math.round)));
      }
      check(!errors.length, tag + ": no errors. " + errors.slice(0, 2).join("; "));
      await context.close();
    }
  }
}

if (section("anything added")) {
  console.log("Anything added fades in and slides 4 pixels while its space opens, and with Reduce motion is there at once");
  const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf";
  const fontB64 = existsSync(FONT) ? readFileSync(FONT).toString("base64") : "";
  const PRE = `window.__settings.videoBacks = [{ id: "main", name: "Main", kind: "design", color: "#000000", fill: "solid", stops: [], dir: "down", dim: 40, blur: 0, shapes: [], use: "match", moods: [], places: [] }]; window.__settings.videoBackPick = "main"; window.__settings.videoWordFill = "linear"; window.__settings.videoWordStops = ["#3060c0"];`;
  // A fold, opened only if it is closed.
  const openFold = (page, words) => page.evaluate((words) => {
    const b = [...document.querySelectorAll(".af-fold")].find((x) => x.textContent.includes(words));
    if (b && b.getAttribute("aria-expanded") !== "true") b.click();
  }, words).then(() => page.waitForTimeout(400));
  const cast = (page) => toTab(page, "cast").then(() => page.waitForTimeout(300));
  const ws = (title) => async (page) => {
    await openWs(page);
    await wsSec(page, title);
    await page.waitForTimeout(350);
  };
  // Each add: how to get to it, the button, and how the new item is found.
  // attr finds it by a key the list did not hold before. last finds the
  // last one, once there is one more. fresh finds a node drawn again in
  // place. shown finds one that was hidden and now shows. mode is open for
  // a space that opens, fade for a part that only fades and slides, and auto
  // for a tile, which opens its line when it is alone on it.
  const ADDED = [
    { name: "a person, by Add someone", go: cast, text: "Add someone", sel: ".af-person[data-person]", attr: "data-person", mode: "open" },
    { name: "a group's editor, by New group", go: cast, text: "New group", sel: "[data-af-group-edit]", attr: "data-af-group-edit", mode: "open" },
    { name: "a group, by Save", go: (page) => page.fill('[data-af-group-edit] input[type="text"]', "Pier crew"), btn: "[data-af-group-edit] .af-btn.af-primary", sel: ".af-group[data-group]", attr: "data-group", mode: "open" },
    { name: "a mood, by Add a mood", go: async (page) => { await cast(page); await openFold(page, "Moods for pictures"); }, btn: "[data-af-mood-add]", sel: "[data-af-mood]", attr: "data-af-mood", mode: "open" },
    { name: "a scene mood, by Add a mood", go: async (page) => { await toTab(page, "sounds"); await page.waitForTimeout(300); await openFold(page, "Scene moods"); }, btn: "[data-af-scenemood-add]", sel: "[data-af-scenemood]", attr: "data-af-scenemood", mode: "open" },
    { name: "a sound, by Add the link", go: (page) => page.locator("[data-af-link] input").first().fill("https://example.com/rain-on-tin.mp3"), text: "Add the link", sel: "[data-af-sound]", attr: "data-af-sound", mode: "open" },
    { name: "a folder of saved audio, by New folder", go: ws("Saved audio"), btn: "[data-af-ws] [data-af-newfolder]", sel: "[data-af-ws] [data-af-savedfolder]", attr: "data-af-folderid", mode: "open" },
    { name: "a folder of projects, by New folder", go: ws("Projects"), btn: "[data-af-projectfolder]", sel: "[data-af-projects] [data-af-savedfolder]", attr: "data-af-folderid", mode: "open" },
    { name: "a project, by New project", go: ws("Projects"), btn: "[data-af-projectnew]", sel: "[data-af-project-row]", attr: "data-af-id", mode: "auto" },
    { name: "a project, by Duplicate", go: ws("Projects"), btn: "[data-af-project-row] [data-af-projectdup]", sel: "[data-af-project-row]", attr: "data-af-id", mode: "auto" },
    { name: "a note, by Add a note", go: ws("Notes"), btn: '[data-af-studio="noteadd"]', sel: "[data-af-videonote]", pick: "last", mode: "open" },
    { name: "a watermark, by Add a watermark", go: ws("Watermarks"), btn: "[data-af-markadd]", sel: "[data-af-mark]", attr: "data-af-mark", mode: "open" },
    { name: "a look, by Save this look", go: async (page) => { await ws("Saved looks")(page); await page.fill("[data-af-lookname]", "Tidepool"); }, btn: "[data-af-looksave]", sel: "[data-af-look]", attr: "data-af-look", mode: "open" },
    { name: "a look, by Add a look from a file", go: async (page) => { await ws("Saved looks")(page); await page.evaluate(() => (window.__pickJson = JSON.stringify({ app: "Auto Foley", kind: "look", name: "Brine", look: {} }))); }, btn: "[data-af-lookadd]", sel: "[data-af-look]", attr: "data-af-look", mode: "open" },
    { name: "a color, by Add a color", go: ws("Shape and words"), btn: '[data-af-stop-add="videoWordFill"]', sel: '[data-af-row^="videoWordFillStop"]', attr: "data-af-row", mode: "open" },
    { name: "a font, by Add a font", go: async (page) => { await page.evaluate((b64) => { window.__fontFile = { name: "Plain.ttf", base64: b64 }; }, fontB64); await ws("Shape and words")(page); }, btn: '[data-af-font-add="videoFont"]', sel: '[data-af-row="videoFont"] [data-af-fontsample]', pick: "shown", mode: "open", skip: !fontB64 },
    { name: "a shape, by Add the shape", go: ws("Background"), btn: "[data-af-shape-add]", sel: "[data-af-shape]", attr: "data-af-shape", mode: "auto" },
    { name: "a shape, by Duplicate", go: ws("Background"), btn: '[data-af-shape-edit] [data-af-shape-act="dup"]', sel: "[data-af-shape]", attr: "data-af-shape", mode: "auto" },
    { name: "a background, by Add a background", go: ws("Background"), btn: '[data-af-back-act="add"]', sel: '[data-af-row="backName"]', pick: "fresh", mode: "fade" },
    { name: "a background, by Duplicate", go: ws("Background"), btn: '[data-af-back-act="dup"]', sel: '[data-af-row="backName"]', pick: "fresh", mode: "fade" },
    { name: "a sticker, by Add a sticker", go: ws("Stickers"), btn: "[data-af-sticker-add]", sel: "[data-af-sticker]", attr: "data-af-sticker", mode: "auto" },
    // The sticker just added is still picked, so its Duplicate shows.
    { name: "a sticker, by Duplicate", go: async () => {}, btn: '[data-af-sticker-act="dup"]', sel: "[data-af-sticker]", attr: "data-af-sticker", mode: "auto" },
  ];
  // Presses the button and reads the new item on every frame: its height,
  // how faded it is and how far it is moved, and the faintest of the items
  // that were there before.
  const WATCH = async (c) => {
    const all = () => [...document.querySelectorAll(c.sel)];
    const keyOf = (n) => (c.attr ? n.getAttribute(c.attr) || "" : "");
    const oldNodes = new Set(all());
    const oldKeys = new Set(all().map(keyOf));
    const oldCount = all().length;
    const shownBefore = all().some((n) => !n.hidden && n.getBoundingClientRect().height > 0);
    const find = () => {
      const now = all();
      if (c.pick === "shown") return now.find((n) => !n.hidden && n.getBoundingClientRect().height > 0) || null;
      if (c.pick === "last") return now.length > oldCount ? now[now.length - 1] : null;
      if (c.pick === "fresh") return now.find((n) => !oldNodes.has(n)) || null;
      return now.find((n) => keyOf(n) && !oldKeys.has(keyOf(n))) || null;
    };
    const others = (got) => all().filter((n) => n !== got && n.getBoundingClientRect().height > 0 && (c.attr ? oldKeys.has(keyOf(n)) : c.pick === "last"));
    const b = c.btn ? document.querySelector(c.btn) : [...document.querySelectorAll(".af-btn")].find((x) => x.textContent.trim() === c.text && x.getBoundingClientRect().height > 0);
    if (!b) return { error: "no button" };
    b.click();
    let got = null;
    const t0 = performance.now();
    while (!got && performance.now() - t0 < 5000) {
      await new Promise((r) => requestAnimationFrame(r));
      got = find();
    }
    if (!got) return { error: "nothing new appeared" };
    const frames = [];
    let faintest = 1;
    const t1 = performance.now();
    while (performance.now() - t1 < 450) {
      const s = getComputedStyle(got);
      const m = new DOMMatrixReadOnly(s.transform === "none" ? undefined : s.transform);
      frames.push({ h: got.getBoundingClientRect().height, o: Number(s.opacity), y: m.f });
      for (const n of others(got)) faintest = Math.min(faintest, Number(getComputedStyle(n).opacity));
      await new Promise((r) => requestAnimationFrame(r));
    }
    await new Promise((r) => setTimeout(r, 300));
    const end = got.isConnected ? got.getBoundingClientRect().height : -1;
    // Alone on its line, a tile opens the line's space.
    const p = got.parentElement;
    const pc = p ? getComputedStyle(p) : null;
    const row = !!pc && (/grid/.test(pc.display) || (/flex/.test(pc.display) && !/column/.test(pc.flexDirection)));
    const top = got.getBoundingClientRect().top;
    const beside = row && [...p.children].some((n) => n !== got && !n.hidden && n.getBoundingClientRect().height > 0 && Math.abs(n.getBoundingClientRect().top - top) < 1);
    const left = { transition: got.style.transition, height: got.style.height, overflow: got.style.overflow };
    return { frames, end, faintest, beside, left, shownBefore };
  };
  const runs = [];
  for (const size of SIZES) {
    for (const zoom of [1, 1.25, 0.85]) runs.push({ size, zoom, still: "" });
    runs.push({ size, zoom: 1, still: "setting" });
  }
  runs.push({ size: SIZES[1], zoom: 1, still: "device" });
  for (const run of runs) {
    const tag = run.size.name + ", zoom " + run.zoom + (run.still === "setting" ? ", Reduce motion" : run.still === "device" ? ", the device's reduce motion" : "");
    const { context, page, errors } = await open(THEMES[0], run.size, run.zoom, PRE + (run.still === "setting" ? "window.__settings.reduceMotion = true;" : ""));
    if (run.still === "device") await page.emulateMedia({ reducedMotion: "reduce" });
    if (run.zoom !== 1) await page.evaluate(scale(run.zoom));
    for (const c of ADDED) {
      if (c.skip) continue;
      const say = tag + ": " + c.name;
      try {
        await c.go(page);
      } catch (e) {
        check(false, say + ": could not get to it (" + String(e.message || e).split("\n")[0] + ")");
        continue;
      }
      const r = await page.evaluate(WATCH, { btn: c.btn, text: c.text, sel: c.sel, attr: c.attr, pick: c.pick });
      if (r.error) {
        check(false, say + ": " + r.error);
        continue;
      }
      const f = r.frames;
      const hs = f.map((x) => Math.round(x.h));
      const mode = c.mode === "auto" ? (r.beside ? "fade" : "open") : c.pick === "shown" && r.shownBefore ? "fade" : c.mode;
      const detail = " (heights " + hs.slice(0, 12).join(",") + " to " + Math.round(r.end) + "; opacity " + f.slice(0, 3).map((x) => x.o.toFixed(2)).join(",") + "; moved " + f[0].y.toFixed(1) + ")";
      if (run.still) {
        check(f[0].o > 0.99 && Math.abs(f[0].h - r.end) <= 1 && Math.abs(f[0].y) < 0.01, say + ": is there at once, at its full height" + detail);
      } else {
        check(f[0].o < 0.9, say + ": starts faded" + detail);
        if (mode === "open") {
          const steps = f.slice(1).map((x, i) => x.h - f[i].h);
          const travel = r.end - f[0].h;
          const middle = f.filter((x) => x.h > f[0].h + 1 && x.h < r.end - 1).length;
          check(f[0].h < r.end * 0.5 && middle >= 3 && Math.max(...steps) < travel * 0.6 && Math.min(...steps) > -1, say + ": its space opens over several frames, never in one step" + detail);
          check(Math.abs(f[f.length - 1].h - r.end) <= 1, say + ": and lands at its own height, with no jump at the end" + detail);
        } else {
          check(Math.max(...hs) - Math.min(...hs) <= 1 && f[0].y < -1, say + ": fades and slides in where it is, without growing" + detail);
        }
        check(f[f.length - 1].o > 0.99 && Math.abs(f[f.length - 1].y) < 0.01, say + ": and ends still and solid" + detail);
      }
      check(r.faintest > 0.99, say + ": nothing that was there before fades (" + r.faintest.toFixed(2) + ")");
      check(!r.left.transition && !r.left.height && !r.left.overflow, say + ": no style is left on it once it lands (" + JSON.stringify(r.left) + ")");
    }
    check(!errors.length, tag + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("log all none")) {
  console.log("All and None over the Log switches, as in Auto Refine");
  for (const size of SIZES) {
    for (const still of [false, true]) {
      const tag = size.name + (still ? ", Reduce motion" : "");
      const { context, page, errors } = await open(THEMES[0], size, 1, still ? () => (window.__settings.reduceMotion = true) : null);
      await toTab(page, "stage");
      await page.waitForTimeout(200);
      await page.locator(".af-fold", { hasText: "Show in the Log" }).click();
      await page.waitForTimeout(350);
      const read = () =>
        page.evaluate(() => {
          const bar = document.querySelector("[data-af-bulk]");
          const boxes = [...document.querySelectorAll("[data-af-logkind] .af-box")];
          return {
            bar: !!bar,
            said: bar ? bar.querySelector(".af-note").textContent : "",
            on: boxes.filter((b) => b.checked).length,
            total: boxes.length,
            nudged: boxes.filter((b) => b.classList.contains("af-nudge")).length,
            all: bar ? bar.querySelector('[data-af-pick="all"]').disabled : null,
            none: bar ? bar.querySelector('[data-af-pick="none"]').disabled : null,
          };
        });
      const first = await read();
      check(first.bar && first.total === 7 && first.on === 7 && first.said === "7 of 7 chosen" && first.all && !first.none, tag + ": the bar counts every switch on, with All grayed. " + JSON.stringify(first));
      await page.locator('[data-af-pick="none"]').click();
      const pressed = await read();
      if (still) check(pressed.on === 0 && pressed.nudged === 0, tag + ": None turns every switch off at once, with no press. " + JSON.stringify(pressed));
      else check(pressed.nudged === 7 && pressed.on === 7, tag + ": None first gives every switch the press a finger gives it. " + JSON.stringify(pressed));
      await page.waitForTimeout(700);
      const off = await read();
      check(off.on === 0 && off.nudged === 0 && off.said === "0 of 7 chosen" && off.none && !off.all, tag + ": then every switch is off, and None is grayed. " + JSON.stringify(off));
      const savedOff = await page.evaluate(() => window.__settings.logShow);
      check(Object.keys(savedOff || {}).length === 7 && Object.values(savedOff).every((v) => v === false), tag + ": every kind is saved as hidden. " + JSON.stringify(savedOff));
      check(await page.evaluate(() => { const l = document.querySelectorAll(".af-log .af-log-line"); return l.length === 1 && /^Nothing (to show|has happened)/.test(l[0].textContent); }), tag + ": the Log shows only the line that says nothing is shown");
      await page.locator('[data-af-pick="all"]').click();
      await page.waitForTimeout(700);
      const on = await read();
      check(on.on === 7 && on.said === "7 of 7 chosen" && on.all && !on.none, tag + ": All turns every switch back on. " + JSON.stringify(on));
      check(JSON.stringify(await page.evaluate(() => window.__settings.logShow)) === "{}", tag + ": and saves every kind as shown");
      await page.locator('[data-af-logkind="director"] .af-box').click();
      await page.waitForTimeout(200);
      const one = await read();
      check(one.on === 6 && one.said === "6 of 7 chosen" && !one.all && !one.none, tag + ": one switch by hand moves the count. " + JSON.stringify(one));
      const m = await page.evaluate(MEASURE, size.touch);
      check(!m.overflow.length && !m.small.length, tag + ": the bar fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
      check(!errors.length, tag + ": no errors. " + errors.slice(0, 2).join("; "));
      await context.close();
    }
  }
}

if (section("this chat")) {
  console.log("Auto Foley can be switched off in one chat, as in Auto Retry and Auto Refine");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const row = page.locator('[data-af-row="thisChat"]');
    check((await row.count()) === 1, size.name + ": Settings has a This chat row");
    const slots = () => page.evaluate(() => document.querySelectorAll("#mount [data-af-slot]").length);
    const before = await slots();
    check(before > 0 && (await page.locator('[data-af="pill"]').textContent()) === "On", size.name + ": on in this chat, its messages have buttons");
    check(((await row.locator("[data-af-chatswitch]").textContent()) || "").trim() === "Turn off here", size.name + ": the button says Turn off here");
    await row.locator("[data-af-chatswitch]").click();
    await page.waitForTimeout(700);
    check(((await row.locator("[data-af-chatswitch]").textContent()) || "").trim() === "Turn on here", size.name + ": pressed, it says Turn on here");
    check((await slots()) === 0, size.name + ": the messages in this chat lose their buttons");
    check((await page.locator('[data-af="pill"]').textContent()) === "Off here", size.name + ": the pill at the top says Off here");
    check(/switched off here/.test(await page.locator('[data-af="chatline"]').textContent()), size.name + ": the line under the title says so");
    check(await page.evaluate(() => JSON.stringify(window.__settings.chatsOff) === '["chat1"]'), size.name + ": the chat is saved on the account");
    check(/1 chat switched off/.test(await row.textContent()) && (await row.locator(".af-btn", { hasText: "Turn them all back on" }).isVisible()), size.name + ": the row counts the chats switched off");
    const sentBefore = await page.evaluate(() => window.__sent.filter((m) => m.type === "direct").length);
    await page.evaluate(() => window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m1" }));
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__sent.filter((m) => m.type === "direct").length)) === sentBefore, size.name + ": a new reply in this chat is not prepared");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the row fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    if (shots) await row.screenshot({ path: shots + "/this-chat-" + size.name + ".png" });
    await row.locator("[data-af-chatswitch]").click();
    await page.waitForTimeout(700);
    check((await slots()) === before && (await page.locator('[data-af="pill"]').textContent()) === "On", size.name + ": Turn on here puts the buttons back");
    check(await page.evaluate(() => JSON.stringify(window.__settings.chatsOff) === "[]"), size.name + ": and the account no longer holds the chat");
    check(!(await row.locator("[data-af-chatsoff]").isVisible()), size.name + ": with none switched off, the count is gone");
    check(!errors.length, size.name + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
  // Read from the account when the panel loads.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => (window.__settings.chatsOff = ["chat1"]));
    await page.waitForTimeout(300);
    check((await page.evaluate(() => document.querySelectorAll("#mount [data-af-slot]").length)) === 0, "a chat switched off on another device has no buttons when the page opens");
    check((await page.locator('[data-af="pill"]').textContent()) === "Off here", "and the pill says Off here");
    // A press of the floating button or Extras goes nowhere, and says why.
    await page.evaluate(() => window.__emit("GENERATION_ENDED", { chatId: "chat1", messageId: "m1" }));
    await page.waitForTimeout(300);
    check(!(await page.evaluate(() => window.__sent.some((m) => m.type === "direct"))), "nothing is directed in it");
    check(!errors.length, "no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("pictures")) {
  console.log("A picture for a person, or the first letter of the name");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "cast");
    await page.waitForTimeout(250);
    const head = page.locator(".af-person").nth(1);
    check(/^[A-Z]$/.test(((await head.locator(".af-person-head .af-avatar").textContent()) || "").trim()), size.name + ": with no picture, the first letter of the name is shown");
    await head.locator(".af-person-head").click();
    await page.waitForTimeout(350);
    await head.locator(".af-btn", { hasText: "Choose a picture" }).click();
    await page.waitForTimeout(400);
    check((await head.locator("[data-af-crop]").count()) === 1, size.name + ": a chosen picture opens a crop first");
    const m0 = await page.evaluate(MEASURE, size.touch);
    // The picture inside the frame is larger than the frame on purpose: the
    // frame clips it, so it is left out of this.
    const spill = m0.overflow.filter((x) => !/^IMG /.test(x));
    check(!spill.length, size.name + ": the crop fits. " + spill.slice(0, 2).join("; "));
    const frameFits = await page.evaluate(() => { const r = document.querySelector(".af-crop-frame").getBoundingClientRect(); return r.left >= -0.5 && r.right <= document.documentElement.clientWidth + 0.5; });
    check(frameFits, size.name + ": the crop frame stays on screen");
    // Dragged right as far as it goes, the left, red half fills the frame.
    const frame = head.locator(".af-crop-frame");
    // On screen first: a drag aimed below the window presses nothing.
    await frame.scrollIntoViewIfNeeded();
    const box = await frame.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 200, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await head.locator(".af-btn", { hasText: "Use this" }).click();
    await page.waitForTimeout(300);
    check((await head.locator("[data-af-crop]").count()) === 0, size.name + ": Use this closes the crop");
    check((await head.locator(".af-person-head .af-avatar img").count()) === 1, size.name + ": a chosen picture is shown");
    const color = await page.evaluate(async () => {
      const src = document.querySelector(".af-person-head .af-avatar img").src;
      const i = new Image();
      await new Promise((r) => { i.onload = r; i.src = src; });
      const c = document.createElement("canvas");
      c.width = i.naturalWidth; c.height = i.naturalHeight;
      const g = c.getContext("2d");
      g.drawImage(i, 0, 0);
      const d = g.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data;
      return { r: d[0], b: d[2], w: c.width };
    });
    check(color.r > 150 && color.b < 100 && color.w === 320, size.name + ": the saved picture is the part the crop showed (" + JSON.stringify(color) + ")");
    await page.waitForTimeout(600);
    const saved = await page.evaluate(() => (window.__settings.cast || []).some((m) => /^data:image\/(?:webp|png|jpeg);base64,/.test(m.picture || "")));
    check(saved, size.name + ": it is made small and saved with the cast");
    await head.locator(".af-btn", { hasText: "Take it out" }).click();
    await page.waitForTimeout(300);
    check((await head.locator(".af-person-head .af-avatar img").count()) === 0, size.name + ": Take it out goes back to the first letter");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the picture row fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("no flicker")) {
  console.log("Opening a person shows their voice from the first frame");
  const { context, page } = await open(THEMES[0], SIZES[0]);
  await toTab(page, "cast");
  await page.waitForTimeout(250);
  // Every frame for half a second, the words the voice and model boxes show.
  const seen = await page.evaluate(async () => {
    const card = Array.from(document.querySelectorAll(".af-person")).find((c) => /Ysolde/.test(c.textContent));
    card.querySelector(".af-person-head").click();
    const out = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 500) {
      const sels = card.querySelectorAll(".af-voicebox select");
      const show = (sel) => (sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : "");
      out.push(Array.from(sels).map(show).join(" | "));
      await new Promise((r) => requestAnimationFrame(r));
    }
    return Array.from(new Set(out.filter(Boolean)));
  });
  check(seen.length === 1, "what the boxes show never changes while the lists load (" + seen.join(" / ") + ")");
  await context.close();
}

if (section("sound link")) {
  console.log("Adding a sound by link");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    await toTab(page, "sounds");
    await page.waitForTimeout(250);
    await page.locator("[data-af-link] input").first().fill("ftp://nope");
    await page.locator(".af-btn", { hasText: "Add the link" }).click();
    await page.waitForTimeout(150);
    check(((await page.locator("[data-af-link] + .af-status").textContent()) || "").includes("http"), size.name + ": something that is not a link says so");
    await page.locator("[data-af-link] input").first().fill("https://sounds.example.org/door.mp3");
    await page.locator("[data-af-link] input").nth(1).fill("a heavy door closing");
    await page.locator(".af-btn", { hasText: "Add the link" }).click();
    await page.waitForTimeout(300);
    check((await page.locator(".af-sound-meta", { hasText: "A link" }).count()) === 1, size.name + ": the link is in the library, marked as a link");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, size.name + ": the link field fits. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("tab flicker")) {
  console.log("Switching tabs draws each tab once");
  for (const size of SIZES) {
    const { context, page } = await open(THEMES[0], size);
    await page.waitForTimeout(400);
    for (const id of ["settings", "director", "cast", "sounds", "stage", "settings", "director"]) {
      const changes = await page.evaluate(async (id) => {
        document.querySelector('.af-tab[data-tab="' + id + '"]').click();
        const pg = document.querySelector('[data-af="page"]');
        const seen = [];
        const t0 = performance.now();
        let last = "";
        while (performance.now() - t0 < 700) {
          const snap = pg.offsetHeight + ":" + pg.textContent.length;
          if (snap !== last) seen.push(Math.round(performance.now() - t0) + "ms " + snap);
          last = snap;
          await new Promise((r) => requestAnimationFrame(r));
        }
        return seen;
      }, id);
      check(changes.length === 1, size.name + ", " + id + ": the tab is drawn once, with no change after (" + changes.join(", ") + ")");
    }
    // The highlight moves at once: on every frame after a switch, one tab
    // carries it, never two.
    const lit = await page.evaluate(async () => {
      const counts = [];
      document.querySelector('.af-tab[data-tab="cast"]').click();
      for (let k = 0; k < 15; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        counts.push(Array.from(document.querySelectorAll(".af-tab")).filter((b) => {
          const m = getComputedStyle(b).backgroundColor.match(/[\d.]+/g) || [];
          return m.length === 4 ? parseFloat(m[3]) > 0.02 : m.length === 3;
        }).length);
      }
      return counts;
    });
    check(lit.every((n) => n === 1), size.name + ": one tab is highlighted on every frame after a switch (" + lit.join(",") + ")");
    await context.close();
  }
}

if (section("setup check")) {
  console.log("Check my setup changes the page once");
  const { context, page } = await open(THEMES[0], SIZES[0]);
  await toTab(page, "settings");
  await page.waitForTimeout(400);
  const changes = await page.evaluate(async () => {
    const btn = Array.from(document.querySelectorAll(".af-btn")).find((b) => b.textContent.trim() === "Check my setup");
    const list = btn.closest(".af-card").querySelector(".af-checks");
    btn.click();
    const seen = [];
    let last = "";
    const t0 = performance.now();
    while (performance.now() - t0 < 1500) {
      const snap = String(list.children.length);
      if (snap !== last) seen.push(snap);
      last = snap;
      await new Promise((r) => requestAnimationFrame(r));
    }
    return seen;
  });
  check(changes.length <= 2 && changes[changes.length - 1] !== "0", "the answers appear together, not one by one (" + changes.join(" > ") + ")");
  await context.close();
}

if (section("widget low")) {
  console.log("The player opens from the round button, wherever it sits");
  for (const size of SIZES) {
    for (const zoom of [0.85, 1, 1.25]) {
      for (const corner of ["low left", "low right", "high left"]) {
        const { context, page, errors } = await open(THEMES[0], size, zoom);
        const where = size.name + ", zoom " + zoom + ", " + corner;
        await toTab(page, "settings");
        await page.waitForTimeout(200);
        await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
        await page.waitForTimeout(300);
        // The button is dragged to the corner, as Lumiverse moves it.
        await page.evaluate(({ corner, zoom }) => {
          const vw = window.innerWidth / zoom, vh = window.innerHeight / zoom;
          const d = parseFloat(window.__widget.style.width);
          window.__floatApi.moveTo(/right/.test(corner) ? vw - d - 20 : 20, /low/.test(corner) ? vh - d - 30 : 90);
          window.dispatchEvent(new Event("spindle:float-drag-end"));
        }, { corner, zoom });
        await page.waitForTimeout(200);
        const pos = () => page.evaluate(() => ({ x: parseFloat(window.__widget.style.left), y: parseFloat(window.__widget.style.top), w: parseFloat(window.__widget.style.width), h: parseFloat(window.__widget.style.height) }));
        const home = await pos();
        await page.evaluate((h) => (window.__homeAt = h), home);
        // Moved on the next render, as Lumiverse does, the circle still
        // starts on the button.
        const start = await page.evaluate(async (zoom) => {
          window.__lateMove = true;
          const btn = window.__widget.querySelector(".af-float").getBoundingClientRect();
          window.__widget.querySelector(".af-float").click();
          const card = window.__widget.querySelector(".af-pl");
          // Read once the first frame is drawn, as it is seen. A frame runs
          // its resize pass after the frame's callbacks and before it draws.
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const a = card && card.getAnimations().find((x) => /circle/.test(String(x.effect.getKeyframes()[0].clipPath)));
          const m = a && String(a.effect.getKeyframes()[0].clipPath).match(/at ([\d.-]+)px ([\d.-]+)px/);
          await new Promise((r) => setTimeout(r, 120));
          const r = card.getBoundingClientRect();
          window.__lateMove = false;
          if (!m) return null;
          return { dx: r.left + parseFloat(m[1]) * zoom - (btn.left + btn.width / 2), dy: r.top + parseFloat(m[2]) * zoom - (btn.top + btn.height / 2) };
        }, zoom);
        check(!!start && Math.abs(start.dx) < 2 && Math.abs(start.dy) < 2, where + ": the opening circle starts on the button (" + JSON.stringify(start) + ")");
        await page.waitForTimeout(500);
        const opened = await pos();
        const low = /low/.test(corner), right = /right/.test(corner);
        // A player wider or taller than the room left is held 8 px from the
        // edge, which is the most it can do.
        const vert = low ? Math.abs(opened.y + opened.h - (home.y + home.h)) < 2 || opened.y <= 9 : Math.abs(opened.y - home.y) < 2;
        const horiz = right ? Math.abs(opened.x + opened.w - (home.x + home.w)) < 2 || opened.x <= 9 : Math.abs(opened.x - home.x) < 2 || opened.x <= 9;
        check(vert && horiz, where + ": the player grows away from the side the button is near (" + JSON.stringify({ home, opened }) + ")");
        // Moved on the next render, as Lumiverse does, the round button is
        // drawn only at its home, never for a frame at the card's corner.
        const off = await page.evaluate(async (zoom) => {
          window.__lateMove = true;
          window.__widget.querySelector('[data-p="close"]').click();
          const want = { x: parseFloat(window.__homeAt.x), y: parseFloat(window.__homeAt.y) };
          const seen = [];
          for (let k = 0; k < 50; k++) {
            await new Promise((r) => requestAnimationFrame(r));
            const b = window.__widget.querySelector(".af-float");
            if (b && b.getClientRects().length) {
              const r = b.getBoundingClientRect();
              seen.push(Math.round(Math.max(Math.abs(r.left / zoom - want.x), Math.abs(r.top / zoom - want.y))));
            }
          }
          window.__lateMove = false;
          return seen;
        }, zoom);
        check(off.length > 0 && Math.max(...off) <= 2, where + ": closing draws the round button only at its home (" + off.slice(0, 8).join(",") + ")");
        await page.waitForTimeout(300);
        const back = await pos();
        check(Math.abs(back.x - home.x) < 1 && Math.abs(back.y - home.y) < 1, where + ": closing puts the button back where it was (" + JSON.stringify({ home, back }) + ")");
        check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
        await context.close();
      }
    }
  }
}

if (section("under a pick")) {
  console.log("A setting under a pick opens and closes smoothly");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const watch = (tab, label, value) =>
      page.evaluate(async ({ label, value }) => {
        const row = Array.from(document.querySelectorAll(".af-page .af-col")).find((c) => {
          const l = c.querySelector(":scope > .af-between .af-lab, :scope > label, .af-lab");
          return l && l.textContent.trim() === label && c.querySelector("select");
        });
        const sel = row.querySelector("select");
        const under = row.nextElementSibling;
        // In sight, since a row with none of it in sight opens at once.
        row.scrollIntoView({ block: "start" });
        await new Promise((r) => requestAnimationFrame(r));
        const card = row.closest(".af-card");
        card.__mark = 1;
        sel.value = value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        const hs = [];
        for (let k = 0; k < 24; k++) {
          await new Promise((r) => requestAnimationFrame(r));
          hs.push(Math.round(under.getBoundingClientRect().height));
        }
        return { hs, kept: card.isConnected && card.__mark === 1, hidden: under.hidden };
      }, { label, value });
    const smooth = (hs, opening) => {
      const end = opening ? Math.max(...hs) : hs[0];
      const mids = hs.filter((h) => h > 2 && h < end - 2).length;
      return end > 20 && mids >= 3;
    };
    await toTab(page, "director");
    await page.waitForTimeout(300);
    const open1 = await watch("director", "Let it think first", "custom");
    check(open1.kept, size.name + ": picking Yes does not draw the tab again");
    check(smooth(open1.hs, true), size.name + ": How much thinking opens over several frames (" + open1.hs.join(",") + ")");
    const shut1 = await watch("director", "Let it think first", "off");
    check(smooth(shut1.hs, false) && shut1.hidden, size.name + ": and closes over several frames (" + shut1.hs.join(",") + ")");
    await toTab(page, "settings");
    await page.waitForTimeout(300);
    const open2 = await watch("settings", "Pattern behind the panel", "dots");
    check(open2.kept && smooth(open2.hs, true), size.name + ": How solid the boxes are opens over several frames (" + open2.hs.join(",") + ")");
    const same = await watch("settings", "Pattern behind the panel", "stars");
    check(same.hs.every((h) => h === same.hs[0]) && same.hs[0] > 20, size.name + ": picking another pattern leaves it open and still (" + same.hs.join(",") + ")");
    check(!errors.length, size.name + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("downloads")) {
  console.log("Download audio, a part, and a video");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await page.evaluate(() => { window.__wav = [0.1, 0.5]; window.__clipMs = 1500; });
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    // The Stage has one button for all of it, which goes to the drawer's
    // Studio tab. It does not open the Studio.
    check(await page.evaluate(() => !document.querySelector('[data-af="dlall"]') && !document.querySelector('[data-af="dlpart"]') && /Download or make a video/.test(document.querySelector('[data-af="studio"]').textContent)), where + ": the Stage has one Download or make a video button, and no download buttons of its own");
    await page.click('[data-af="studio"]');
    await page.waitForTimeout(500);
    const went = await page.evaluate(() => ({
      ws: !!document.querySelector("[data-af-ws]"),
      tab: (document.querySelector('.af-tab[aria-selected="true"], .af-tab.af-on, .af-tab.active') || {}).textContent || "",
      audio: !!document.querySelector("[data-af-quickaudio]"),
      video: !!document.querySelector("[data-af-quickvideo]"),
    }));
    check(!went.ws && went.audio && went.video && /Studio/.test(went.tab), where + ": it goes to the Studio tab, with Download audio and Make a video, and opens no Studio " + JSON.stringify(went));
    await page.click("[data-af-studio-open]");
    await page.waitForTimeout(500);
    check(await page.evaluate(() => !!document.querySelector("[data-af-ws] [data-af-videopreview]")), where + ": Open the Studio there opens it");
    await wsSec(page, "Audio");
    const state = () => page.evaluate(() => ["dlall", "dlpart"].map((k) => document.querySelector('[data-af-studio="' + k + '"]').disabled));
    check((await state()).join() === "true,true", where + ": with nothing played, both downloads are off (" + (await state()).join() + ")");
    await pressMessage(page);
    await page.waitForTimeout(900);
    const part = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
    await page.click('[data-af-studio="dlpart"]');
    const p1 = await part;
    check(!!p1 && /part 1\.wav$/.test(p1.suggestedFilename()), where + ": Download this part saves the part playing (" + (p1 && p1.suggestedFilename()) + ")");
    // Let the message play to the end.
    await page.waitForFunction(() => document.querySelector('[data-af-studio="dlpart"]'), null, { timeout: 20000 });
    await page.waitForTimeout(300);
    const all = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
    await page.click('[data-af-studio="dlall"]');
    const p2 = await all;
    let size2 = 0;
    if (p2) { const fs = await import("node:fs"); size2 = fs.statSync(await p2.path()).size; }
    check(!!p2 && /\.wav$/.test(p2.suggestedFilename()) && size2 > 44 + 8000, where + ": Download audio saves the whole performance as one WAV (" + (p2 && p2.suggestedFilename()) + ", " + size2 + " bytes)");
    const vid = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
    await page.click('[data-af-studio="video"]');
    await page.waitForTimeout(600);
    const making = await page.evaluate(() => ({ said: document.querySelector('[data-af-studio="said"]').textContent, label: document.querySelector('[data-af-studio="video"]').textContent }));
    check(/Making the video/.test(making.said) && /Stop the video/.test(making.label), where + ": while it is made, the count shows and the button stops it (" + making.said + ")");
    // Away from the tab, it pauses, and it goes on when the tab is back.
    const paused = await page.evaluate(async () => {
      let state = "hidden";
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      document.dispatchEvent(new Event("visibilitychange"));
      const a = document.querySelector('[data-af-studio="said"]').textContent;
      // The count is in whole seconds, so it is read well over a second apart.
      await new Promise((r) => setTimeout(r, 1600));
      const b = document.querySelector('[data-af-studio="said"]').textContent;
      state = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      return a === b;
    });
    check(paused, where + ": away from the tab, the video pauses");
    // A phone that starts sound again only after a press: back on the tab,
    // the video waits, and Go on with the video carries it on.
    const waits = await page.evaluate(async () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      const real = AC.prototype.resume;
      window.__realResume = real;
      // A press counts for a second here, which is stricter than Chrome.
      window.__pressAt = 0;
      document.addEventListener("pointerdown", () => (window.__pressAt = Date.now()), true);
      AC.prototype.resume = function () {
        return Date.now() - window.__pressAt < 1000 ? real.call(this) : new Promise(() => {});
      };
      let state = "hidden";
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((r) => setTimeout(r, 300));
      state = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((r) => setTimeout(r, 900));
      const a = document.querySelector('[data-af-studio="said"]').textContent;
      await new Promise((r) => setTimeout(r, 1400));
      const b = document.querySelector('[data-af-studio="said"]').textContent;
      const btn = document.querySelector('[data-af-studio="play"]');
      return { still: a === b, said: b, label: btn.textContent, off: btn.disabled };
    });
    check(waits.still && /Go on with the video/.test(waits.label) && !waits.off && /paused/.test(waits.said), where + ": back on the tab, if the sound cannot start by itself, the video waits with Go on with the video (" + waits.label + "; " + waits.said + ")");
    const mw = await page.evaluate(MEASURE, size.touch);
    check(!mw.overflow.length && !mw.small.length, where + ": with Go on with the video showing, the buttons fit. " + mw.overflow.concat(mw.small).slice(0, 3).join("; "));
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(1600);
    const goes = await page.evaluate(() => ({ said: document.querySelector('[data-af-studio="said"]').textContent, label: document.querySelector('[data-af-studio="play"]').textContent }));
    check(/Making the video/.test(goes.said) && /Play the preview/.test(goes.label), where + ": a press on Go on with the video carries the video on (" + goes.said + ")");
    await page.evaluate(() => { const AC = window.AudioContext || window.webkitAudioContext; AC.prototype.resume = window.__realResume; });
    const p3 = await vid;
    let size3 = 0;
    if (p3) { const fs = await import("node:fs"); size3 = fs.statSync(await p3.path()).size; if (process.env.UI_VIDEO) await p3.saveAs(process.env.UI_VIDEO + "-" + size.name + ".webm"); }
    check(!!p3 && /\.(webm|mp4)$/.test(p3.suggestedFilename()) && size3 > 1000, where + ": Make a video saves a video (" + (p3 && p3.suggestedFilename()) + ", " + size3 + " bytes)");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the buttons fit and are big enough. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("studio basics")) {
  console.log("The Studio tab keeps the audio and makes the video, with every choice");
  const fs = await import("node:fs");
  // A WAV file's rate, bits, channels and length in seconds, and its samples
  // as numbers from -1 to 1, the first channel only.
  const readWav = (path) => {
    const b = fs.readFileSync(path);
    const rate = b.readUInt32LE(24);
    const ch = b.readUInt16LE(22);
    const bits = b.readUInt16LE(34);
    const bytes = b.readUInt32LE(40);
    const n = bytes / (ch * (bits / 8));
    const samples = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const o = 44 + i * ch * (bits / 8);
      let v = bits === 24 ? b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) : b.readInt16LE(o);
      if (bits === 24 && v & 0x800000) v -= 0x1000000;
      samples[i] = v / (bits === 24 ? 0x800000 : 0x8000);
    }
    return { rate, ch, bits, secs: n / rate, samples };
  };
  const grab = async (page, sel) => {
    const dl = page.waitForEvent("download", { timeout: 20000 }).catch(() => null);
    await page.click(sel);
    const d = await dl;
    return d ? { name: d.suggestedFilename(), path: await d.path() } : null;
  };
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => { window.__wav = [0.1, 0.5]; window.__clipMs = 300; });
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    await openWs(page);
    await page.waitForTimeout(300);
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('[data-af-studio="dlall"]') && !document.querySelector('[data-af-studio="dlall"]').disabled, null, { timeout: 20000 });
    await page.waitForTimeout(900);
    const cards = await page.evaluate(() => {
      const names = [...document.querySelectorAll("[data-af-ws] .af-ws-picker option")].map((o) => o.textContent);
      return ["The performance and scenes", "Audio", "Hide and bleep words"].map((k) => names.includes(k)).concat([!!document.querySelector("[data-af-ws-stage] [data-af-videopreview]")]);
    });
    check(cards.every(Boolean), where + ": the Studio has the performance, audio and hide words, and the preview (" + JSON.stringify(cards) + ")");

    // The audio: 48 kHz, 24-bit, every part in.
    const one = await grab(page, '[data-af-studio="dlall"]');
    const w1 = one ? readWav(one.path) : null;
    check(!!w1 && w1.rate === 48000 && w1.bits === 24 && w1.secs > 1, where + ": Download audio is a 48 kHz, 24-bit WAV (" + (w1 && [w1.rate, w1.bits, w1.secs.toFixed(2)].join(", ")) + ")");
    await wsSec(page, "The performance and scenes");
    const parts = await page.evaluate(() => {
      const f = [...document.querySelectorAll(".af-fold")].find((b) => /Which parts go in/.test(b.textContent));
      f.click();
      return new Promise((r) => setTimeout(() => r(document.querySelectorAll("[data-af-studiopart]").length), 400));
    });
    check(parts >= 2, where + ": Which parts go in lists every part heard (" + parts + ")");
    // Even loudness brings the loudest moment to just under full.
    const peak = w1 ? w1.samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0) : 0;
    check(peak > 0.85 && peak < 0.9, where + ": the loudness is evened out to just under full (" + peak.toFixed(3) + ")");

    // A pause between parts makes the file longer by that much each time.
    await wsSec(page, "Sound effects and music");
    await page.evaluate(() => {
      const box = [...document.querySelectorAll('[data-af-section="sound"] input[type="number"]')][0];
      box.value = "0.5";
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.waitForTimeout(500);
    const gapped = await grab(page, '[data-af-studio="dlall"]');
    const w2 = gapped ? readWav(gapped.path) : null;
    // A part the browser cannot read, such as the stub's sound, is not
    // joined, so the gaps are counted from the length added.
    const added = w2 ? (w2.secs - w1.secs) / 0.5 : 0;
    check(!!w2 && added >= 1 && Math.abs(added - Math.round(added)) < 0.04, where + ": a pause of 0.5 s adds 0.5 s between each part (" + (w2 && (w2.secs - w1.secs).toFixed(2)) + " s more)");
    await page.evaluate(() => {
      const box = [...document.querySelectorAll('[data-af-section="sound"] input[type="number"]')][0];
      box.value = "0";
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // A part left out is not in the file.
    await wsSec(page, "The performance and scenes");
    await page.evaluate(() => { const f = [...document.querySelectorAll(".af-fold")].find((b) => /Which parts go in/.test(b.textContent)); if (f.getAttribute("aria-expanded") !== "true") f.click(); });
    await page.waitForTimeout(400);
    await page.locator('[data-af-studiopart="0"] .af-box').click();
    await page.waitForTimeout(400);
    const less = await grab(page, '[data-af-studio="dlall"]');
    const w3 = less ? readWav(less.path) : null;
    check(!!w3 && w3.secs < w1.secs - 0.3, where + ": a part switched off is left out (" + (w3 && w3.secs.toFixed(2)) + " s, was " + w1.secs.toFixed(2) + ")");
    check(await page.evaluate(() => /of \d+ chosen/.test(document.querySelector("[data-af-bulk] .af-note").textContent)), where + ": the parts have All and None, with a count");
    await page.locator('[data-af-pick="all"]').click();
    await page.waitForTimeout(500);

    // A file for each part, in a ZIP.
    await wsSec(page, "Audio");
    await page.locator('[data-af-card="studio-audio"] .af-segbtn[data-v="parts"]').click();
    await page.waitForTimeout(300);
    const zip = await grab(page, '[data-af-studio="dlall"]');
    const zb = zip ? fs.readFileSync(zip.path) : null;
    const entries = zb ? zb.readUInt16LE(zb.length - 22 + 10) : 0;
    check(!!zip && /\.zip$/.test(zip.name) && zb.readUInt32LE(0) === 0x04034b50 && entries >= 2 && entries <= parts, where + ": A file for each part saves a ZIP with one WAV for each part (" + (zip && zip.name) + ", " + entries + " files)");
    await page.locator('[data-af-card="studio-audio"] .af-segbtn[data-v="one"]').click();

    // Hiding a word: bleeped in the audio. "late" is said in the second line.
    await wsSec(page, "Hide and bleep words");
    await page.locator('[data-af-row="censorOn"] .af-box').first().click();
    await page.waitForTimeout(300);
    await page.fill("[data-af-censorwords]", "late");
    await page.locator("[data-af-censorwords]").dispatchEvent("change");
    await page.waitForTimeout(500);
    const bleeped = await grab(page, '[data-af-studio="dlall"]');
    const w4 = bleeped ? readWav(bleeped.path) : null;
    let differ = 0;
    if (w4 && w1) for (let i = 0; i < Math.min(w4.samples.length, w1.samples.length); i++) if (Math.abs(w4.samples[i] - w1.samples[i]) > 0.05) differ++;
    check(differ > 4800, where + ": a hidden word is bleeped in the downloaded audio (" + differ + " samples changed)");
    // A 1 kHz tone crosses zero 2000 times a second.
    let zc = 0;
    let at = -1;
    if (w4 && w1) {
      for (let i = 0; i < w4.samples.length; i++) if (Math.abs(w4.samples[i] - w1.samples[i]) > 0.05) { at = i; break; }
      for (let i = at + 480; i < at + 480 + 4800 && i + 1 < w4.samples.length; i++) if ((w4.samples[i] >= 0) !== (w4.samples[i + 1] >= 0)) zc++;
    }
    check(zc > 180 && zc < 220, where + ": the bleep is a 1 kHz tone, which crosses zero 200 times in 0.1 s (" + zc + ")");
    await wsSec(page, "Hide and bleep words");
    await page.locator('[data-af-row="censorOn"] .af-box').first().click();
    await page.waitForTimeout(300);

    // The preview: its bar and its play button.
    check(await page.locator("[data-af-scrub]").isVisible(), where + ": the preview has a bar to move through the video");
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(500);
    const playing = await page.evaluate(() => document.querySelector('[data-af-studio="play"]').textContent);
    const moved = await page.evaluate(() => Number(document.querySelector("[data-af-scrub] input").value));
    check(/Pause the preview/.test(playing) && moved > 0, where + ": Play the preview plays it, and the bar moves (" + moved + ")");
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(200);
    check(/Play the preview/.test(await page.evaluate(() => document.querySelector('[data-af-studio="play"]').textContent)), where + ": pressed again, it stops");
    // Leaving the tab stops the preview where it is, and Play the preview
    // goes on from there.
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(500);
    const left = await page.evaluate(async () => {
      let state = "hidden";
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((r) => setTimeout(r, 300));
      const at = Number(document.querySelector("[data-af-scrub] input").value);
      const label = document.querySelector('[data-af-studio="play"]').textContent;
      state = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      return { at, label };
    });
    check(/Play the preview/.test(left.label) && left.at > 0, where + ": leaving the tab stops the preview where it is (" + left.label + ", " + left.at + ")");
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(400);
    const again = await page.evaluate(() => Number(document.querySelector("[data-af-scrub] input").value));
    check(again > left.at, where + ": Play the preview goes on from there (" + left.at + " to " + again + ")");
    await page.click('[data-af-studio="play"]');
    await page.waitForTimeout(200);

    // Every part of the Studio, with every fold in it opened, fits.
    const names = await page.evaluate(() => [...document.querySelectorAll("[data-af-ws] .af-ws-picker option")].map((o) => o.textContent));
    const bad = [];
    for (const name of names) {
      await wsSec(page, name);
      await page.evaluate(() => document.querySelectorAll('[data-af-section] .af-fold[aria-expanded="false"]').forEach((b) => b.click()));
      await page.waitForTimeout(400);
      const m = await page.evaluate(MEASURE, size.touch);
      bad.push(...m.overflow.concat(m.small).map((x) => name + ": " + x));
    }
    check(names.length >= 12 && !bad.length, where + ": every part of the Studio fits (" + names.length + " parts). " + bad.slice(0, 3).join("; "));
    if (shots) await page.locator('[data-af-ws]').screenshot({ path: shots + "/studio-video-" + where + ".png" });

    // The shape changes the preview.
    await wsSec(page, "Shape and words");
    const shape = async (v) => {
      await page.selectOption('[data-af-section="shape"] select >> nth=0', v);
      await page.waitForTimeout(500);
      return page.evaluate(() => { const c = document.querySelector("[data-af-videopreview]"); return c.width + "x" + c.height; });
    };
    check((await shape("tall")) === "1080x1920" && (await shape("square")) === "1080x1080" && (await shape("wide")) === "1920x1080", where + ": Tall, Square and Wide give a frame of that shape");
    check(!errors.length, where + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("studio follows")) {
  console.log("With the Studio open, a message played is picked up");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.evaluate(() => { window.__wav = [0.1, 0.5]; window.__clipMs = 300; });
  await openWs(page);
  await page.waitForTimeout(500);
  check((await page.locator(".af-fold", { hasText: "Which parts go in" }).count()) === 0, "before anything is played, there are no parts to pick");
  await pressMessage(page);
  await page.waitForFunction(() => !!document.querySelector('[data-af-studio="dlall"]') && !document.querySelector('[data-af-studio="dlall"]').disabled, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  check((await page.locator(".af-fold", { hasText: "Which parts go in" }).count()) === 1, "after a message plays, its parts can be picked, without leaving the Studio");
  check(!errors.length, "no errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("trim and notes")) {
  console.log("A trim keeps part of a performance, and notes show over the video");
  const fs = await import("node:fs");
  const secsOf = (path) => { const b = fs.readFileSync(path); return b.readUInt32LE(40) / (b.readUInt16LE(22) * (b.readUInt16LE(34) / 8)) / b.readUInt32LE(24); };
  const grab = async (page) => {
    const dl = page.waitForEvent("download", { timeout: 20000 }).catch(() => null);
    await page.click('[data-af-studio="dlall"]');
    const d = await dl;
    return d ? secsOf(await d.path()) : 0;
  };
  for (const size of SIZES) {
    const where = size.name;
    const { context, page, errors } = await open(THEMES[0], size);
    await page.evaluate(() => { window.__wav = [0.1, 0.5]; window.__clipMs = 300; });
    await openWs(page);
    await page.waitForTimeout(300);
    await pressMessage(page);
    await page.waitForFunction(() => document.querySelector('[data-af-studio="dlall"]') && !document.querySelector('[data-af-studio="dlall"]').disabled, null, { timeout: 20000 });
    await page.waitForTimeout(900);
    const whole = await grab(page);
    check(whole > 1, where + ": the whole performance is " + whole.toFixed(2) + " s");
    // Trim by typing.
    await page.locator(".af-fold", { hasText: /^▶?\s*Trim$/ }).click();
    await page.waitForTimeout(300);
    const boxes = page.locator('[data-af-card="studio-show"] input[type="number"]');
    const type = async (n, v) => {
      await boxes.nth(n).fill(String(v));
      await boxes.nth(n).dispatchEvent("change");
      await page.waitForTimeout(500);
    };
    // The Trim fold's two boxes come first in the card, Start at then End at.
    await type(0, 0.3);
    await type(1, 1.1);
    const cut = await grab(page);
    check(Math.abs(cut - 0.8) < 0.02, where + ": Start at 0.3 and End at 1.1 keep 0.8 s (" + cut.toFixed(2) + " s)");
    check(/Kept: 0:00 to 0:01/.test(await page.locator("[data-af-trimsaid]").textContent()), where + ": the trim says what is kept");
    await page.click('[data-af-studio="trimclear"]');
    await page.waitForTimeout(700);
    const back = await grab(page);
    check(Math.abs(back - whole) < 0.02, where + ": Clear the trim keeps it all again");
    // Trim from where the preview is.
    const at = await page.evaluate(() => {
      const bar = document.querySelector("[data-af-scrub] input");
      bar.value = String(Number(bar.max) - 1.5 - 0.6);
      bar.dispatchEvent(new Event("input", { bubbles: true }));
      return Number(bar.value);
    });
    await page.click('[data-af-studio="trimend"]');
    await page.waitForTimeout(700);
    const ended = await grab(page);
    check(ended < whole - 0.4 && ended > 0.5, where + ": End here ends it where the preview was (" + ended.toFixed(2) + " s of " + whole.toFixed(2) + ", at " + at.toFixed(2) + ")");
    await page.click('[data-af-studio="trimclear"]');
    await page.waitForTimeout(600);

    // Notes.
    const print = () =>
      page.evaluate(() => {
        const c = document.querySelector("[data-af-videopreview]");
        const d = c.getContext("2d").getImageData(0, Math.round(c.height * 0.75), c.width, Math.round(c.height * 0.25)).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 16) sum = (sum + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) % 1000000007;
        return sum;
      });
    const before = await print();
    await wsSec(page, "Notes");
    await page.waitForTimeout(300);
    await page.click('[data-af-studio="noteadd"]');
    await page.waitForTimeout(300);
    const note = page.locator("[data-af-videonote] textarea").first();
    await note.fill("Thanks for watching, part two is next week.");
    await note.dispatchEvent("change");
    await page.waitForTimeout(600);
    const saved = await page.evaluate(() => window.__settings.videoNotes);
    check(Array.isArray(saved) && saved.length === 1 && /part two/.test(saved[0].text) && saved[0].when === "all" && saved[0].place === "bottom", where + ": a note is saved to the account (" + JSON.stringify(saved) + ")");
    check((await print()) !== before, where + ": the note shows at the bottom of the preview");
    if (shots) await page.locator("[data-af-videopreview]").screenshot({ path: shots + "/note-" + where + ".png" });
    await page.click('[data-af-studio="notehere"]');
    await page.waitForTimeout(300);
    const two = await page.evaluate(() => window.__settings.videoNotes);
    check(two.length === 2 && two[1].when === "from", where + ": Add a note here starts one at the preview's place");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": the trim and the notes fit. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    await page.locator("[data-af-videonote] .af-btn", { hasText: "Remove this note" }).first().click();
    await page.waitForTimeout(300);
    check((await page.evaluate(() => window.__settings.videoNotes.length)) === 1, where + ": Remove this note removes it");
    check(!errors.length, where + ": no errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("transitions")) {
  console.log("Every transition moves from one line to the next, and none is a cut but Cut");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  await page.evaluate(() => { window.__wav = [0.1, 0.5]; window.__clipMs = 300; });
  await toTab(page, "stage");
  await page.waitForTimeout(300);
  await openWs(page);
  await page.waitForTimeout(300);
  await pressMessage(page);
  await page.waitForFunction(() => document.querySelector('[data-af-studio="dlall"]') && !document.querySelector('[data-af-studio="dlall"]').disabled, null, { timeout: 20000 });
  await page.waitForTimeout(900);
  await wsSec(page, "Moving between lines");
  await page.waitForTimeout(300);
  // Fingerprints of every frame of the preview, 50 ms apart.
  const frames = () =>
    page.evaluate(async () => {
      const bar = document.querySelector("[data-af-scrub] input");
      const c = document.querySelector("[data-af-videopreview]");
      const out = [];
      for (let t = 0; t <= Number(bar.max); t += 0.05) {
        bar.value = String(t);
        bar.dispatchEvent(new Event("input", { bubbles: true }));
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 64) sum = (sum + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) % 1000000007;
        out.push(sum);
      }
      return out;
    });
  const pick = async (v) => {
    await page.selectOption('[data-af-row="videoMove"] select', v);
    await page.waitForTimeout(500);
  };
  await pick("cut");
  const cut = await frames();
  const ids = ["rise", "fade", "dissolve", "black", "slide", "wipe", "focus", "zoom"];
  for (const id of ids) {
    await pick(id);
    const f = await frames();
    const diff = f.filter((x, i) => x !== cut[i]).length;
    check(diff >= 2, id + ": the frames between two lines differ from a cut (" + diff + " frames)");
    if (shots && id === "wipe") await page.locator("[data-af-videopreview]").screenshot({ path: shots + "/transition-wipe.png" });
  }
  check(!errors.length, "no errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("hide words")) {
  console.log("Hidden words are covered in the video with a bar, blur or pixels");
  // All the words at once, so the hidden word is there to be covered at
  // any moment.
  const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, () => { window.__settings.videoWords = "all"; });
  await openWs(page);
  await page.waitForTimeout(800);
  const print = () =>
    page.evaluate(() => {
      const c = document.querySelector("[data-af-videopreview]");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 16) sum = (sum + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) % 1000000007;
      return sum;
    });
  const plain = await print();
  await wsSec(page, "Hide and bleep words");
  await page.locator('[data-af-row="censorOn"] .af-box').first().click();
  await page.waitForTimeout(300);
  await page.fill("[data-af-censorwords]", "bells");
  await page.locator("[data-af-censorwords]").dispatchEvent("change");
  await page.waitForTimeout(500);
  const seen = {};
  for (const v of ["bar", "blur", "pixels"]) {
    await page.locator('[data-af-card="studio-censor"] .af-segbtn[data-v="' + v + '"]').click();
    await page.waitForTimeout(400);
    seen[v] = await print();
    if (shots) await page.locator("[data-af-videopreview]").screenshot({ path: shots + "/hide-" + v + ".png" });
  }
  check(seen.bar !== plain && seen.blur !== plain && seen.pixels !== plain, "each cover changes the frame");
  check(seen.bar !== seen.blur && seen.blur !== seen.pixels, "and each cover looks different");
  await page.click("[data-af-censornames]");
  await page.waitForTimeout(300);
  const names = await page.inputValue("[data-af-censorwords]");
  check(/Ysolde/.test(names) && /Ferryman/.test(names) && !/Narrator/.test(names), "Add the cast's names adds each name, and not the narrator");
  check(await page.evaluate(() => /Ysolde/.test(window.__settings.censorWords)), "and the list is saved");
  check(!errors.length, "no errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("start here")) {
  console.log("Start here takes you to each step");
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    const card = page.locator('[data-af-card="Start here"]');
    check((await card.count()) === 1, where + ": Start here is on the Stage tab");
    const text = await card.textContent();
    check(/Press Play under Now playing/.test(text) && /off by default/.test(text), where + ": it says Play performs a message, and that the other buttons start off");
    const m = await page.evaluate(MEASURE, size.touch);
    check(!m.overflow.length && !m.small.length, where + ": its steps and buttons fit. " + m.overflow.concat(m.small).slice(0, 3).join("; "));
    await card.locator(".af-btn", { hasText: "Open the Cast tab" }).click();
    await page.waitForTimeout(300);
    check(await page.evaluate(() => document.querySelector('.af-tab[data-tab="cast"]').getAttribute("aria-selected") === "true"), where + ": Open the Cast tab goes there");
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    await card.locator(".af-btn", { hasText: "Check my setup" }).click();
    await page.waitForTimeout(600);
    const went = await page.evaluate(() => ({ tab: document.querySelector('.af-tab[data-tab="settings"]').getAttribute("aria-selected"), ran: /Checking|\u2713|ready|missing/i.test(document.querySelector('[data-af-card="Check my setup"]').textContent) }));
    check(went.tab === "true" && went.ran, where + ": Check my setup goes to Settings and runs the check (" + JSON.stringify(went) + ")");
    check(!errors.length, where + ": no console errors. " + errors.slice(0, 2).join("; "));
    await context.close();
  }
}

if (section("drawer bar")) {
  console.log("The drawer's scroll bar is hidden while it holds this tab");
  const { context, page, errors } = await open(THEMES[0], SIZES[1]);
  const got = await page.evaluate(async () => {
    window.__teardown();
    // As Lumiverse lays the drawer out: a box that scrolls, a holder, and
    // the tab's own root inside it.
    const content = document.createElement("div");
    content.style.cssText = "height:400px;overflow-y:auto;width:360px";
    const holder = document.createElement("div");
    const tabRoot = document.createElement("div");
    holder.appendChild(tabRoot);
    content.appendChild(holder);
    document.body.appendChild(content);
    const ctx = Object.assign({}, window.__ctx, {
      ui: Object.assign({}, window.__ctx.ui, {
        registerDrawerTab() {
          return { root: tabRoot, setBadge() {}, activate() {}, destroy() {}, onActivate() { return () => {}; } };
        },
      }),
    });
    window.__teardown = window.__setup(ctx, { fetch: window.__fetch, Audio: window.__Audio });
    await new Promise((r) => setTimeout(r, 400));
    // The test browser draws no scroll bars at all, so the style the bar
    // is given is read instead.
    const bar = () => (getComputedStyle(content).scrollbarWidth === "none" ? 0 : 1);
    const tall = content.scrollHeight > content.clientHeight;
    const ours = bar();
    // Another tab picked: Lumiverse puts that tab's root in the holder.
    const other = document.createElement("div");
    other.style.height = "2000px";
    holder.replaceChildren(other);
    await new Promise((r) => requestAnimationFrame(r));
    const theirs = bar();
    holder.replaceChildren(tabRoot);
    content.scrollTop = 300;
    return { tall, ours, theirs, scrolls: content.scrollTop > 0 };
  });
  check(got.tall && got.ours === 0, "with this tab in the drawer, the drawer shows no scroll bar (" + JSON.stringify(got) + ")");
  check(got.scrolls, "the drawer still scrolls");
  check(got.theirs > 0, "another tab in the drawer keeps its scroll bar");
  check(!errors.length, "no console errors. " + errors.slice(0, 2).join("; "));
  await context.close();
}

if (section("widget steady")) {
  console.log("The round button and the open player stay still");
  for (const zoom of [0.85, 1, 1.25]) {
    const { context, page } = await open(THEMES[0], SIZES[0], zoom);
    await toTab(page, "settings");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(300);
    const off = await page.evaluate(() => {
      const b = window.__widget.querySelector(".af-float").getBoundingClientRect();
      const g = window.__widget.querySelector(".af-float .af-glyph svg").getBoundingClientRect();
      return Math.max(Math.abs(b.left + b.width / 2 - (g.left + g.width / 2)), Math.abs(b.top + b.height / 2 - (g.top + g.height / 2)));
    });
    check(off < 0.75, "zoom " + zoom + ": the symbol is in the middle of the round button (" + off.toFixed(2) + " px off)");
    // While a message plays, the open player changes only what changed.
    await page.evaluate(() => (window.__clipMs = 3000));
    await page.evaluate(() => window.__widget.querySelector(".af-float").click());
    await page.waitForTimeout(450);
    await page.evaluate(() => window.__widget.querySelector('[data-p="play"]').click());
    await page.waitForTimeout(900);
    const redrawn = await page.evaluate(async () => {
      const card = window.__widget.querySelector(".af-pl");
      let n = 0;
      const mo = new MutationObserver((list) => {
        for (const m of list) if (m.type === "childList" && (m.removedNodes.length || m.addedNodes.length)) n++;
      });
      mo.observe(card, { childList: true, subtree: true });
      await new Promise((r) => setTimeout(r, 1500));
      mo.disconnect();
      return n;
    });
    check(redrawn <= 2, "zoom " + zoom + ": nothing in the player is drawn again while a part plays (" + redrawn + " times in 1.5 s)");
    await context.close();
  }
}

if (section("taps")) {
  console.log("A tap on a ?, and the tab bar when the tab changes");
  {
    const { context, page } = await open(THEMES[0], SIZES[0]);
    await page.tap('.af-tab[data-tab="settings"]');
    await page.waitForTimeout(250);
    const q = page.locator('[data-af-row="autoplay"] > .af-between .af-q');
    await q.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await q.tap();
    await page.waitForTimeout(350);
    check((await page.locator(".af-hint[data-af-open]").count()) === 1, "the first tap on a ? opens its description, and it stays open");
    await q.tap();
    await page.waitForTimeout(350);
    check((await page.locator(".af-hint").count()) === 0, "a second tap on the same ? closes it");
    await context.close();
  }
  for (const zoom of [0.85, 1, 1.25]) {
    for (const size of SIZES) {
      const { context, page } = await open(THEMES[0], size, zoom);
      // The drawer scrolls inside its own box, as Lumiverse's does.
      await page.evaluate(() => window.__teardown());
      await page.evaluate(() => {
        const d = document.getElementById("drawer");
        d.innerHTML = "";
        d.style.height = "520px";
        d.style.overflowY = "auto";
        window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
      });
      await page.waitForTimeout(200);
      await toTab(page, "settings");
      await page.waitForTimeout(200);
      await page.evaluate(() => (document.getElementById("drawer").scrollTop = 900));
      await page.waitForTimeout(200);
      const before = await page.evaluate(() => document.querySelector("[data-af-stick]").getBoundingClientRect().top);
      let held = await page.evaluate(() => document.getElementById("drawer").scrollTop);
      for (const id of ["cast", "stage", "director", "settings"]) {
        await page.click(`.af-tab[data-tab="${id}"]`);
        await page.waitForTimeout(60);
        const r = await page.evaluate(() => {
          const d = document.getElementById("drawer");
          const bar = document.querySelector("[data-af-stick]").getBoundingClientRect();
          return { top: bar.top, at: d.scrollTop, most: d.scrollHeight - d.clientHeight };
        });
        const where = "zoom " + zoom + ", " + size.name + ", " + id;
        check(Math.abs(r.top - before) < 1.5, where + ": the tab bar stays where it was (" + before.toFixed(1) + " then " + r.top.toFixed(1) + ")");
        // The drawer keeps its exact place, as in Auto Refine, unless the new
        // tab is too short to scroll that far.
        const want = Math.min(held, r.most);
        check(Math.abs(r.at - want) < 1.5, where + ": the drawer stays where it was scrolled (" + want.toFixed(1) + " then " + r.at.toFixed(1) + ")");
        held = r.at;
      }
      await context.close();
    }
  }
}

if (section("studio first tour")) {
  console.log("The Studio's first tour: shown once, each step opens its part and rings its control, and taken again");
  // Each step: the part of the Studio it opens, or null to leave it, and
  // the control it rings. With a performance, step 2 rings the choice of
  // Your performance or Example; with none, the preview, which shows the
  // example. The last step rings Tour on a laptop and More on a phone.
  const TOUR_PLAN = [
    ["Saved audio", "saved", "[data-af-saved]"],
    ["Your performance or the example", "show", "PICK"],
    ["Play and Where", "show", '[data-af-studio="play"]'],
    ["Templates", "templates", "[data-af-templates]"],
    ["Shape and words", "shape", '[data-af-section="shape"] > :not(.af-ws-h)'],
    ["Speakers", "speakers", '[data-af-section="speakers"] > :not(.af-ws-h)'],
    ["Background", "background", '[data-af-section="background"] > :not(.af-ws-h)'],
    ["Title and ending", "title", '[data-af-section="title"] > :not(.af-ws-h)'],
    ["Stickers", "stickers", '[data-af-section="stickers"] > :not(.af-ws-h)'],
    ["Make a video", "projects", '[data-af-studio="video"]'],
    ["Videos you made", "projects", '[data-af-card="Videos you made"]'],
    ["Download audio", "audio", '[data-af-studio="dlall"]'],
    ["Projects", "projects", "[data-af-projects]"],
    ["Undo", null, '[data-af-ws="undo"]'],
    ["This tour", null, "TOUR"],
  ];
  // What the tour shows now, measured on screen: the card, the control the
  // step is about, the part of it that can be seen, and the ring.
  const TOUR_INFO = ({ laptop, plan, played }) => {
    const pop = document.querySelector("[data-af-tour]");
    if (!pop || !pop.hasAttribute("data-af-open")) return null;
    const ws = document.querySelector('[data-af-ws=""]');
    const box = ws.getBoundingClientRect();
    const step = pop.querySelector("[data-af-tourstep]").textContent;
    const n = Number((step.match(/Step (\d+)/) || [])[1]) - 1;
    const p0 = plan[n] || ["", null, ""];
    let sel = p0[2];
    if (sel === "PICK") sel = played ? "[data-af-examplepick]" : "[data-af-videopreview]";
    if (sel === "TOUR") sel = laptop ? '[data-af-ws="tour"]' : '[data-af-ws="more"]';
    const part = ws.querySelector(sel);
    const rect = (el) => {
      const b = el.getBoundingClientRect();
      return { l: b.left, t: b.top, r: b.right, b: b.bottom };
    };
    // The part of the control inside every box that clips it.
    let seen = null;
    if (part) {
      seen = rect(part);
      for (let q = part.parentElement; q; q = q.parentElement) {
        const cs = getComputedStyle(q);
        if (q === ws || cs.overflowY !== "visible" || cs.overflowX !== "visible") {
          const c = rect(q);
          seen = { l: Math.max(seen.l, c.l), t: Math.max(seen.t, c.t), r: Math.min(seen.r, c.r), b: Math.min(seen.b, c.b) };
        }
        if (q === ws) break;
      }
    }
    const p = rect(pop);
    const t = part ? rect(part) : null;
    const ringEl = document.querySelector("[data-af-tourring]");
    const g = ringEl && !ringEl.hidden ? rect(ringEl) : null;
    // The ring is drawn 3 pixels outside the part it marks.
    const inner = g ? { l: g.l + 3, t: g.t + 3, r: g.r - 3, b: g.b - 3 } : null;
    const meet = (a, b) => !!a && !!b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
    const secEl = ws.querySelector("[data-af-section]");
    return {
      step, n, title: pop.querySelector("[data-af-tourtitle]").textContent, text: pop.querySelector("[data-af-tourtext]").textContent,
      next: pop.querySelector("[data-af-tournext]").textContent, back: pop.querySelector("[data-af-tourback]").disabled,
      section: secEl ? secEl.getAttribute("data-af-section") : "", picker: (ws.querySelector(".af-ws-picker select") || {}).value || "",
      onScreen: p.l >= box.left - 0.5 && p.t >= box.top - 0.5 && p.r <= box.right + 0.5 && p.b <= box.bottom + 0.5 && p.l >= -0.5 && p.t >= -0.5 && p.r <= innerWidth + 0.5 && p.b <= innerHeight + 0.5,
      found: !!seen && seen.b - seen.t >= 16 && seen.r > seen.l,
      // The control's top edge can be seen, so the reader sees where it starts.
      topShows: !!t && !!seen && t.t >= seen.t - 1 && t.t < p.t - 8 + (laptop ? 10000 : 0),
      dbg: JSON.stringify({ inner, t }),
      ringed: !!inner && Number(getComputedStyle(ringEl).opacity) > 0.9 && inner.b - inner.t >= 16 && inner.l >= t.l - 1.5 && inner.r <= t.r + 1.5 && inner.t >= t.t - 1.5 && inner.b <= t.b + 1.5,
      overRing: meet(p, g),
      overPart: meet(p, seen),
      atBottom: box.bottom - p.b < 24,
      ringAbove: !!g && g.b <= p.t + 0.5,
      slides: getComputedStyle(pop).transitionProperty.includes("opacity") && getComputedStyle(pop).transitionProperty.includes("transform"),
      fades: !!secEl && secEl.classList.contains("af-ws-in"),
    };
  };
  const tourInfo = (page, size, played) => page.evaluate(TOUR_INFO, { laptop: !size.touch, plan: TOUR_PLAN, played });
  // A press on a part that may be missing when a check above failed, so
  // the checks after it still run and say what is wrong.
  const press = async (page, sel) => {
    if (await page.locator(sel).count()) await page.click(sel);
  };
  // The preview's place and whether the example is shown, and the part
  // of the Studio that is open.
  const VIEW = () => ({
    example: !!document.querySelector("[data-af-example]") && !document.querySelector("[data-af-example]").hidden,
    at: Number(document.querySelector("[data-af-scrub] input[type=range]").value),
    section: (document.querySelector("[data-af-section]") || { getAttribute: () => "" }).getAttribute("data-af-section"),
  });
  // Walks every step with Next, checking each, and gives back the titles.
  const walk = async (page, size, played, say, shots) => {
    const seen = [];
    let s = null;
    for (let n = 0; n < TOUR_PLAN.length; n++) {
      s = await tourInfo(page, size, played);
      if (!s) {
        check(false, say + ": step " + (n + 1) + " shows");
        break;
      }
      seen.push(s.title);
      const where = say + ", step " + (n + 1) + " (" + s.title + ")";
      const want = TOUR_PLAN[n][1];
      check(s.n === n, where + ": it shows");
      if (want) check(s.section === want && (!size.touch || s.picker === want), where + ": it opens " + want + " (" + s.section + ", " + s.picker + ")");
      check(s.found && s.topShows, where + ": its control is on screen, with its top in view");
      check(s.ringed, where + ": a ring goes around its control" + (s.ringed ? "" : " " + s.dbg));
      check(s.onScreen, where + ": the card is fully on screen");
      check(!s.overRing && (size.touch || !s.overPart), where + ": the card does not cover the control");
      if (size.touch) check(s.atBottom && s.ringAbove, where + ": on a phone, the card is at the bottom and the control shows above it");
      check(s.text.length > 20 && !/'|’/.test(s.text) && s.text.split(/[.!?](\s|$)/).filter((x) => x && x.trim()).length <= 2, where + ": one or two sentences, with no contractions (" + s.text + ")");
      if (shots) await page.screenshot({ path: join(shots, `tour-${say.replace(/\W+/g, "-")}-${n + 1}.png`) });
      if (n < TOUR_PLAN.length - 1) {
        await press(page, "[data-af-tournext]");
        await page.waitForTimeout(700);
      }
    }
    return { seen, last: s };
  };
  for (const size of SIZES) {
    for (const zoom of [1, 1.25, 0.85]) {
      const say = size.name + " at zoom " + zoom;
      const { context, page, errors } = await open(THEMES[0], size, zoom, scale(zoom) + ";window.__settings.studioTourSeen = false;");
      // At zoom 1 a performance is played first, so the tour can be seen
      // to show the example and give the performance back after.
      const played = zoom === 1;
      if (played) {
        await page.evaluate(() => { window.__wav = [0.1, 1.4]; window.__clipMs = 300; });
        await pressMessage(page);
        await page.waitForFunction(() => document.querySelector('#mount [data-af-slot="message"]').getAttribute("aria-busy") === null && (window.__synth || []).length > 0, null, { timeout: 20000 });
        await page.waitForTimeout(3000);
      }
      await openWs(page);
      await page.waitForTimeout(700);
      let s = await tourInfo(page, size, played);
      check(!!s && s.step === "Step 1 of " + TOUR_PLAN.length && s.title === "Saved audio" && s.back, say + ": the first open of the Studio shows the tour, at step 1 (" + JSON.stringify(s && [s.step, s.title]) + ")");
      check(!!s && s.slides, say + ": the card fades and slides");
      if (played) check((await page.evaluate(VIEW)).example, say + ": the preview shows the example during the tour");
      const m = await page.evaluate(MEASURE, size.touch && zoom === 1);
      // Tap targets are measured at zoom 1: a smaller UI Scale makes every
      // button smaller on purpose.
      check(!m.overflow.length && !m.small.length && !m.contrast.length, say + ": the tour fits, its buttons are big enough to tap, and its text is readable. " + m.overflow.concat(m.small, m.contrast).slice(0, 3).join("; "));
      const w1 = await walk(page, size, played, say, shots && zoom === 1 ? shots : "");
      check(w1.seen.join("|") === TOUR_PLAN.map((x) => x[0]).join("|"), say + ": the steps go in order (" + w1.seen.join(", ") + ")");
      check(!!w1.last && w1.last.next === "Done", say + ": the last step's Next says Done");
      await press(page, "[data-af-tourback]");
      await page.waitForTimeout(700);
      s = await tourInfo(page, size, played);
      check(!!s && s.n === TOUR_PLAN.length - 2 && s.title === "Undo", say + ": Back goes back a step");
      await press(page, "[data-af-tourback]");
      await page.waitForTimeout(700);
      s = await tourInfo(page, size, played);
      check(!!s && s.section === "projects" && s.fades, say + ": Back opens that step's part again, with a fade");
      // Close, or Done, closes it, marks it read, and the part that was
      // open comes back.
      if (played) await press(page, "[data-af-tourclose]");
      else {
        for (let k = 0; k < 3; k++) {
          await press(page, "[data-af-tournext]");
          await page.waitForTimeout(700);
        }
      }
      await page.waitForTimeout(900);
      check(!(await page.locator("[data-af-tour]").count()) && !(await page.locator("[data-af-tourring]").count()), say + ": " + (played ? "Close" : "Done") + " closes the tour");
      check(await page.evaluate(() => window.__settings.studioTourSeen === true), say + ": closing it marks it read on the account");
      check(await page.locator('[data-af-ws=""]').count() === 1, say + ": the Studio stays open");
      let v = await page.evaluate(VIEW);
      check(v.section === "show", say + ": after it, the part that was open before comes back (" + v.section + ")");
      if (played) check(!v.example, say + ": after the tour, the performance is shown again");
      // The next open shows no tour.
      await page.click('[data-af-ws="close"]');
      await page.waitForTimeout(400);
      await openWs(page);
      await page.waitForTimeout(500);
      check(!(await page.locator("[data-af-tour]").count()), say + ": the next open shows no tour");
      // Take the tour again, from Notes, with the preview moved, in the top
      // bar on a laptop and in More on a phone. Walked to the end and left
      // with Escape, it writes nothing and puts everything back.
      await wsSec(page, "Notes");
      let before = null;
      if (played) {
        // Moved to 6 seconds, far from where it starts, to see it come back.
        await page.evaluate(() => {
          const r = document.querySelector("[data-af-scrub] input[type=range]");
          r.value = "6";
          r.dispatchEvent(new Event("input", { bubbles: true }));
        });
        await page.waitForTimeout(300);
      }
      before = await page.evaluate(VIEW);
      const saved0 = await page.evaluate(() => ({ n: window.__saves || 0, s: JSON.stringify(window.__settings) }));
      if (size.touch) {
        await page.click('[data-af-ws="more"]');
        await page.waitForTimeout(300);
        check((await page.locator('[data-af-moreitem="tour"]').count()) === 1, say + ": More holds Take the tour again");
        await press(page, '[data-af-moreitem="tour"]');
      } else await press(page, '[data-af-ws="tour"]');
      await page.waitForTimeout(700);
      s = await tourInfo(page, size, played);
      check(!!s && s.n === 0, say + ": Take the tour again " + (size.touch ? "in More" : "in the top bar") + " starts it at step 1");
      if (played) check((await page.evaluate(VIEW)).example, say + ": the preview shows the example again during the tour");
      const w2 = await walk(page, size, played, say + ", again", "");
      check(w2.seen.length === TOUR_PLAN.length, say + ": the second tour walks every step too");
      // Escape closes the tour, and not the Studio.
      await page.keyboard.press("Escape");
      await page.waitForTimeout(1500);
      check(!(await page.locator("[data-af-tour]").count()) && (await page.locator('[data-af-ws=""]').count()) === 1, say + ": Escape closes the tour, and the Studio stays open");
      v = await page.evaluate(VIEW);
      check(v.section === "notes", say + ": after it, Notes is open again, as before (" + v.section + ")");
      if (played) check(!v.example && Math.abs(v.at - before.at) < 0.06, say + ": after it, the performance is shown again where it was (" + JSON.stringify([before, v]) + ")");
      const saved1 = await page.evaluate(() => ({ n: window.__saves || 0, s: JSON.stringify(window.__settings) }));
      check(saved1.n === saved0.n && saved1.s === saved0.s, say + ": the tour saved nothing, with every part opened (" + saved0.n + " saves, then " + saved1.n + ")");
      check(await page.evaluate(() => document.querySelector('[data-af-ws="undo"]').disabled), say + ": and Undo has nothing to take back");
      // From the drawer's Studio tab. A part picked during the tour stays.
      await page.click('[data-af-ws="close"]');
      await page.waitForTimeout(400);
      await page.click('.af-tab[data-tab="studio"]');
      await page.waitForTimeout(300);
      const go = await page.evaluate(() => {
        const b = document.querySelector("[data-af-tourgo]");
        const link = document.querySelector("[data-af-tourlink]");
        return b ? { text: b.textContent, h: b.getBoundingClientRect().height, near: !!link && b.closest(".af-card") === link.closest(".af-card") } : null;
      });
      check(!!go && go.text === "Take the tour again" && go.near && (!size.touch || go.h >= 32 * zoom - 0.5), say + ": the drawer's Studio tab has Take the tour again, beside New to the Studio (" + JSON.stringify(go) + ")");
      await press(page, "[data-af-tourgo]");
      await page.waitForSelector("[data-af-ws] [data-af-videopreview]", { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(1000);
      s = await tourInfo(page, size, played);
      check(!!s && s.n === 0, say + ": Take the tour again in the drawer opens the Studio on step 1");
      await press(page, "[data-af-tournext]");
      await page.waitForTimeout(700);
      await wsSec(page, "Watermarks");
      await press(page, "[data-af-tourclose]");
      await page.waitForTimeout(500);
      v = await page.evaluate(VIEW);
      check(!(await page.locator("[data-af-tour]").count()) && v.section === "marks", say + ": Close closes it, and a part the reader picked during the tour stays open (" + v.section + ")");
      check(!errors.length, say + ": no page errors. " + errors.slice(0, 2).join(" | "));
      await context.close();
    }
  }
  // The top bar has room for Tour at every width with a mouse: nothing
  // runs off, and the name keeps some room.
  for (const width of [640, 720, 900, 1000, 1280]) {
    const { context, page, errors } = await open(THEMES[0], { name: "laptop", width, height: 800, touch: false });
    await openWs(page);
    const bar = await page.evaluate(() => {
      const box = document.querySelector('[data-af-ws=""]').getBoundingClientRect();
      const acts = document.querySelector("[data-af-ws-acts]").getBoundingClientRect();
      const tour = document.querySelector('[data-af-ws="tour"]').getBoundingClientRect();
      const name = document.querySelector(".af-ws-name").getBoundingClientRect();
      return { fits: acts.right <= box.right + 0.5 && tour.width > 0 && tour.right <= box.right + 0.5, name: Math.round(name.width) };
    });
    check(bar.fits && bar.name >= 60, "at " + width + " pixels wide, the top bar fits Tour, and the name keeps room (" + JSON.stringify(bar) + ")");
    check(!errors.length, width + " pixels: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // With Reduce motion, the preview's column on a phone keeps its size,
  // and each control still shows above the card.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[0], 1, "window.__settings.studioTourSeen = false; window.__settings.reduceMotion = true;");
    await openWs(page);
    await page.waitForTimeout(400);
    const still = await page.evaluate(() => ({ short: document.querySelector('[data-af-ws=""]').hasAttribute("data-af-tourshort"), tour: !!document.querySelector("[data-af-tour][data-af-open]") }));
    check(still.tour && !still.short, "with Reduce motion, the tour opens and the preview's column keeps its size");
    const w = await walk(page, SIZES[0], false, "phone with Reduce motion", "");
    check(w.seen.length === TOUR_PLAN.length, "with Reduce motion, every step shows");
    check(!errors.length, "with Reduce motion: no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
  // Before the account answers, the tour waits: the browser's copy may be
  // out of date.
  {
    const { context, page } = await open(THEMES[0], SIZES[1], 1, "window.__settings.studioTourSeen = false; window.__loadFails = 99;");
    await openWs(page);
    await page.waitForTimeout(500);
    check(!(await page.locator("[data-af-tour]").count()), "with the account not read, the tour does not open by itself");
    await context.close();
  }
  // Closing the first tour is not a change Undo takes back.
  {
    const { context, page, errors } = await open(THEMES[0], SIZES[1], 1, "window.__settings.studioTourSeen = false;");
    await openWs(page);
    await page.waitForTimeout(500);
    await press(page, "[data-af-tourclose]");
    await page.waitForTimeout(800);
    const undo = await page.evaluate(() => document.querySelector('[data-af-ws="undo"]').disabled);
    check(undo, "closing the tour is not a change Undo takes back");
    check(!errors.length, "no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

if (section("reduce")) {
  console.log("Reduce motion");
  const { context, page } = await open(THEMES[0], SIZES[1]);
  // After the teardown, which sends any save still waiting, so that save
  // cannot write over this one.
  await page.evaluate(() => window.__teardown());
  await page.evaluate(() => {
    window.__settings.reduceMotion = true;
  });
  await page.evaluate(() => {
    document.getElementById("drawer").innerHTML = "";
    window.__teardown = window.__setup(window.__ctx, { fetch: window.__fetch, Audio: window.__Audio });
  });
  await page.waitForTimeout(150);
  await toTab(page, "director");
  await page.waitForTimeout(50);
  await page.evaluate(() => document.querySelector('[data-af-row="soundsOn"] .af-box').click());
  await page.waitForTimeout(20);
  const hidden = await page.evaluate(() => {
    return document.querySelector('[data-af-row="soundsOn"] > .af-sub').hidden;
  });
  check(hidden, "with reduce motion on, a switch closes its rows at once");
  check(await page.evaluate(() => document.documentElement.hasAttribute("data-af-still")), "the page is marked still, so a description that opens outside the panel stays still too");
  await context.close();
}

if (section("the same controls on every player")) {
  console.log("Every player has Back one part, Play or Pause, Next part and Stop, with the right symbols, and each one works");
  // Which symbol each of the buttons draws, compared with the symbol it
  // should have. Both are parsed by the browser, so they read the same.
  const drawn = (page, sels) =>
    page.evaluate(([sels, ICONS]) => {
      const norm = (h) => { const d = document.createElement("div"); d.innerHTML = h; return d.firstElementChild ? d.firstElementChild.outerHTML : ""; };
      const out = {};
      for (const [k, sel] of Object.entries(sels)) {
        const b = document.querySelector(sel);
        const svg = b && b.querySelector("svg");
        const icon = svg ? Object.keys(ICONS).find((n) => norm(ICONS[n]) === svg.outerHTML) || "other" : "none";
        out[k] = { icon, label: b ? b.getAttribute("aria-label") || (b.textContent || "").trim() : "", title: b ? b.title : "", off: !!(b && b.disabled), h: b ? b.getBoundingClientRect().height : 0 };
      }
      return out;
    }, [sels, ICONS]);
  const press = (page, sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
  const symbolsRight = (where, got) => {
    check(got.back.icon === "back" && got.next.icon === "next" && got.stop.icon === "stop" && (got.play.icon === "play" || got.play.icon === "pause"), where + ": the five controls draw ⏮, ▶ or ⏸, ⏭ and ■ (" + JSON.stringify(Object.fromEntries(Object.entries(got).map(([k, v]) => [k, v.icon]))) + ")");
    check(got.back.label === "Back one part" && got.next.label === "Next part" && got.stop.label === "Stop" && ["back", "next", "stop"].every((k) => got[k].title.startsWith(got[k].label)), where + ": Back one part, Next part and Stop are named, with the same hover text (" + [got.back.label, got.next.label, got.stop.label].join(", ") + ")");
  };
  for (const size of SIZES) {
    const { context, page, errors } = await open(THEMES[0], size);
    const where = size.name;
    // A place under the message for its player, as Lumiverse leaves one.
    await page.evaluate(() => {
      const msg = document.querySelector('[data-message-id="m1"]');
      const p = msg.querySelector("p");
      const mount = document.createElement("span");
      mount.setAttribute("data-spindle-mount", "message_body_after");
      mount.setAttribute("data-spindle-scope", "message:m1:bubble:body-after");
      mount.style.display = "contents";
      p.after(mount);
      // Each spoken line is two seconds of sound, so the Studio's parts
      // are long enough to be more than a second and a half into one.
      window.__wav = [0.05, 1.95];
      window.__clipMs = 4000;
    });

    // The Studio's preview and full screen, on the example clip and on a
    // real performance.
    const studioChecks = async (what) => {
      for (const view of ["preview", "full screen"]) {
        const say = where + ", " + what + ", " + view;
        const full = view === "full screen";
        if (full) {
          await page.click('[data-af-studio="full"]');
          await page.waitForTimeout(450);
        }
        const sel = full
          ? { back: '[data-af-theater] [data-th="back"]', play: '[data-af-theater] [data-th="play"]', next: '[data-af-theater] [data-th="next"]', stop: '[data-af-theater] [data-th="stop"]' }
          : { back: '[data-af-studio="back"]', play: '[data-af-studio="play"]', next: '[data-af-studio="next"]', stop: '[data-af-studio="stop"]' };
        const scrub = full ? '[data-af-theater] [data-th="scrub"]' : "[data-af-scrub] input";
        const at = () => page.evaluate((s) => Number(document.querySelector(s).value), scrub);
        const seek = (t) => page.evaluate(([s, t]) => { const r = document.querySelector(s); r.value = String(t); r.dispatchEvent(new Event("input", { bubbles: true })); }, [scrub, t]);
        const playing = () => page.evaluate((s) => /Pause the preview/.test(document.querySelector(s).getAttribute("aria-label") || document.querySelector(s).textContent || ""), sel.play);
        await seek(0);
        await page.waitForTimeout(100);
        const idle = await drawn(page, sel);
        symbolsRight(say, idle);
        check(idle.play.icon === "play" && idle.stop.off && !idle.back.off && !idle.next.off, say + ": stopped at 0:00, Play shows ▶ and Stop has nothing to do (" + idle.play.icon + ", stop off " + idle.stop.off + ")");
        if (size.touch) check(Object.values(idle).every((x) => x.h >= 32), say + ": every control is at least 32 pixels high (" + Object.values(idle).map((x) => Math.round(x.h)).join(", ") + ")");
        // Play shows pause while it plays, and the bar moves.
        await press(page, sel.play);
        await page.waitForTimeout(500);
        const on = await drawn(page, sel);
        const a1 = await at();
        check(on.play.icon === "pause" && (await playing()) && a1 > 0 && !on.stop.off, say + ": Play plays, shows ⏸ while it plays, and the bar moves (" + on.play.icon + ", " + a1.toFixed(2) + ")");
        // Pause keeps the place.
        await press(page, sel.play);
        const p1 = await at();
        await page.waitForTimeout(400);
        const p2 = await at();
        const off = await drawn(page, sel);
        check(off.play.icon === "play" && !(await playing()) && Math.abs(p2 - p1) < 0.01 && p1 >= a1, say + ": Pause stops it where it is and shows ▶ (" + p1.toFixed(2) + ", " + p2.toFixed(2) + ")");
        // Back and Next move one part. From 0:00, Next goes to the first
        // part, then the next one.
        await seek(0);
        await page.waitForTimeout(80);
        await press(page, sel.next);
        const n1 = await at();
        await press(page, sel.next);
        const n2 = await at();
        check(n1 > 0 && n2 > n1, say + ": Next part goes to the start of the next part (" + n1.toFixed(2) + ", " + n2.toFixed(2) + ")");
        await press(page, sel.back);
        const b1 = await at();
        check(Math.abs(b1 - n1) < 0.02, say + ": Back one part at the start of a part goes to the part before (" + b1.toFixed(2) + ")");
        if (n2 - n1 > 1.7) {
          await seek(n2 - 0.1);
          await page.waitForTimeout(80);
          await press(page, sel.back);
          const b2 = await at();
          check(Math.abs(b2 - n1) < 0.02, say + ": more than a second and a half into a part, Back one part goes to its start (" + b2.toFixed(2) + ")");
        } else check(false, say + ": a part long enough to test Back one part within it (" + (n2 - n1).toFixed(2) + " s)");
        await press(page, sel.back);
        check((await at()) < 0.02, say + ": Back one part from the first part goes to 0:00 (" + (await at()).toFixed(2) + ")");
        // A preview playing goes on playing after Next part.
        await press(page, sel.play);
        await page.waitForTimeout(300);
        await press(page, sel.next);
        await page.waitForTimeout(300);
        check((await playing()) && (await at()) > n1, say + ": a preview playing goes on playing after Next part (" + (await at()).toFixed(2) + ")");
        // Stop goes back to 0:00 and stops.
        await press(page, sel.stop);
        await page.waitForTimeout(200);
        const st = await drawn(page, sel);
        check(!(await playing()) && (await at()) === 0 && st.play.icon === "play", say + ": Stop stops it and goes back to 0:00 (" + (await at()) + ")");
        if (full) {
          const fit = await page.evaluate(() => {
            const bar = document.querySelector("[data-af-theater] .af-th-bar").getBoundingClientRect();
            const btns = Array.from(document.querySelectorAll("[data-af-theater] .af-th-bar button, [data-af-theater] .af-th-bar input"));
            return { sideways: document.documentElement.scrollWidth > innerWidth + 1, out: btns.filter((b) => { const r = b.getBoundingClientRect(); return r.left < bar.left - 1 || r.right > bar.right + 1 || r.right > innerWidth + 1; }).length, small: btns.filter((b) => b.tagName === "BUTTON" && b.getBoundingClientRect().height < 32).length };
          });
          check(!fit.sideways && !fit.out && !fit.small, say + ": the bar fits on the screen, with nothing off the side and every button 32 pixels or more (" + JSON.stringify(fit) + ")");
          if (shots) await page.screenshot({ path: shots + "/controls-full-" + what.replace(/\W+/g, "-") + "-" + size.name + ".png" });
          await page.keyboard.press("Escape");
          await page.waitForTimeout(400);
        } else {
          const m = await page.evaluate(MEASURE, size.touch);
          check(!m.overflow.length && !m.small.length, say + ": the Studio fits, with every control big enough. " + m.overflow.concat(m.small).slice(0, 2).join("; "));
          const row = await page.evaluate(() => {
            const r = (k) => document.querySelector('[data-af-studio="' + k + '"]').getBoundingClientRect();
            const box = document.querySelector('[data-af-studio="play"]').parentElement.getBoundingClientRect();
            const mid = (k) => (r(k).top + r(k).bottom) / 2;
            return { one: ["back", "play", "next", "stop", "full"].every((k) => Math.abs(mid(k) - mid("back")) < 2), widths: ["back", "play", "next", "stop", "full"].map((k) => Math.round(r(k).width)), room: Math.round(box.width) };
          });
          check(row.one, say + ": Back one part, Play, Next part, Stop and Full screen fit on one row (" + JSON.stringify(row) + ")");
        }
      }
    };
    await openWs(page);
    await page.waitForTimeout(500);
    check(await page.evaluate(() => { const n = document.querySelector("[data-af-ws] .af-note:not([hidden])"); return !!document.querySelector('[data-af-studio="play"]') && /example/i.test(document.querySelector("[data-af-ws]").textContent || ""); }), where + ": with nothing played, the Studio shows the example clip");
    await studioChecks("the example clip");
    await page.click('[data-af-ws="close"]');
    await page.waitForTimeout(400);

    // The message: the player under it, the Stage tab and the floating
    // player all work on it.
    const part = () => page.evaluate(() => Number(((document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || "").match(/Part (\d+)/)?.[1] || 0));
    const players = [
      { name: "the player under the message", sel: { back: "[data-af-player] [data-af-mp=back]", play: "[data-af-player] [data-af-mp=play]", next: "[data-af-player] [data-af-mp=next]", stop: "[data-af-player] [data-af-mp=stop]" } },
      { name: "the Stage tab", sel: { back: '.af [data-af="back"]', play: '.af [data-af="play"]', next: '.af [data-af="skip"]', stop: '.af [data-af="stop"]' } },
      { name: "the floating player", sel: { back: '[data-p="back"]', play: '[data-p="play"]', next: '[data-p="next"]', stop: '[data-p="stop"]' } },
    ];
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    let first = true;
    for (const pl of players) {
      const say = where + ", " + pl.name;
      // The floating player, turned on and opened. On a phone it covers the
      // drawer, so it is turned off again after its checks.
      if (pl.name === "the floating player") {
        await toTab(page, "settings");
        await page.waitForTimeout(200);
        await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
        await page.waitForTimeout(250);
        await page.evaluate(() => window.__widget.querySelector(".af-float").click());
        await page.waitForTimeout(400);
      }
      if (first) {
        await pressMessage(page);
        await page.waitForFunction(() => /Part \d+ of/.test((document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || ""), null, { timeout: 10000 }).catch(() => {});
        first = false;
      } else {
        await press(page, pl.sel.play);
        await page.waitForFunction(() => /Part \d+ of/.test((document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || ""), null, { timeout: 10000 }).catch(() => {});
      }
      await page.waitForTimeout(300);
      const on = await drawn(page, pl.sel);
      symbolsRight(say, on);
      check(on.play.icon === "pause" && on.play.label === "Pause", say + ": while it plays, Play shows ⏸ and says Pause (" + on.play.icon + ", " + on.play.label + ")");
      if (size.touch) check(Object.values(on).every((x) => x.h >= 32), say + ": every control is at least 32 pixels high (" + Object.values(on).map((x) => Math.round(x.h)).join(", ") + ")");
      // Pause keeps the place, and Go on carries on from it.
      const k0 = await part();
      await press(page, pl.sel.play);
      await page.waitForTimeout(400);
      const paused = await drawn(page, pl.sel);
      const k1 = await part();
      check(paused.play.icon === "play" && paused.play.label === "Go on" && k1 === k0 && k0 > 0, say + ": Pause shows ▶, says Go on, and keeps the part (" + paused.play.label + ", part " + k0 + " to " + k1 + ")");
      await press(page, pl.sel.play);
      await page.waitForTimeout(300);
      check((await drawn(page, pl.sel)).play.icon === "pause" && (await part()) === k0, say + ": Go on plays from the same part");
      // Next and Back move one part.
      await press(page, pl.sel.next);
      await page.waitForTimeout(300);
      const k2 = await part();
      await press(page, pl.sel.back);
      await page.waitForTimeout(300);
      const k3 = await part();
      check(k2 === k0 + 1 && k3 === k0, say + ": Next part moves on one part and Back one part goes back (" + [k0, k2, k3].join(" ") + ")");
      // Stop ends it, and Play then starts from the first part.
      await press(page, pl.sel.stop);
      await page.waitForTimeout(400);
      const st = await drawn(page, pl.sel);
      const text = await page.evaluate(() => (document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || "");
      check(st.play.icon === "play" && text === "Auto Foley" && st.back.off && st.next.off && st.stop.off, say + ": Stop stops the message, and Back, Next and Stop have nothing more to do (" + text + ")");
    }
    await page.evaluate(() => document.querySelector('[data-af-row="widgetOn"] .af-box').click());
    await page.waitForTimeout(400);
    await toTab(page, "stage");
    await page.waitForTimeout(300);
    // Play then starts from the first part.
    await press(page, players[0].sel.play);
    await page.waitForFunction(() => /Part \d+ of/.test((document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || ""), null, { timeout: 10000 }).catch(() => {});
    check((await part()) === 1, where + ": after Stop, Play starts from the first part (" + (await part()) + ")");
    // Stop also lets go of a script still being written.
    await press(page, players[0].sel.stop);
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__directHold = 3000; window.__directingAt = 50; window.__fromKept = false; });
    await page.evaluate(() => document.querySelector('.af [data-af="redo"]') && document.querySelector('.af [data-af="redo"]').click());
    await page.waitForTimeout(400);
    const writing = await drawn(page, players[0].sel);
    const wText = await page.evaluate(() => (document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || "");
    if (/script/.test(wText)) {
      check(writing.play.icon === "play" && writing.play.off && !writing.stop.off, where + ": while the script is written, Play shows ▶ and waits, and Stop can be pressed (" + wText + ")");
      await press(page, players[0].sel.stop);
      await page.waitForTimeout(300);
      check((await page.evaluate(() => (document.querySelector("[data-af-player] [data-af-mp=text]") || {}).textContent || "")) === "Auto Foley", where + ": Stop under the message lets go of the script being written");
    } else check(false, where + ": Direct again starts writing a script (" + wText + ")");
    await page.evaluate(() => { window.__directHold = 0; });
    await page.waitForTimeout(3200);

    // Saved audio.
    await page.evaluate(() => {
      window.__keptList = [{ key: "k1", messageId: "m1", chatId: "chat1", author: "Ysolde", keptAt: Date.UTC(2026, 10, 20, 15), lines: 3, first: "The quay was empty but for the ferry." }];
      window.__clipMs = 30000;
    });
    await openWs(page);
    await wsSec(page, "Saved audio");
    await page.waitForTimeout(600);
    const sSel = { back: '[data-af-saved-row] [data-af-saved-tr="back"]', play: "[data-af-saved-row] [data-af-saved-play]", next: '[data-af-saved-row] [data-af-saved-tr="next"]', stop: '[data-af-saved-row] [data-af-saved-tr="stop"]' };
    const sIdle = await drawn(page, sSel);
    symbolsRight(where + ", Saved audio", sIdle);
    check(sIdle.play.icon === "play" && sIdle.back.off && sIdle.next.off && sIdle.stop.off, where + ", Saved audio: before it plays, Play shows ▶ and the others wait");
    await press(page, sSel.play);
    await page.waitForFunction(() => /Pause/.test(document.querySelector("[data-af-saved-row] [data-af-saved-play]").textContent || ""), null, { timeout: 10000 }).catch(() => {});
    const clip = () => page.evaluate(() => { const a = FakeAudio.all.filter((x) => !x.dataset.kind).pop(); return a ? { t: a.currentTime, paused: a.paused } : null; });
    const sOn = await drawn(page, sSel);
    check(sOn.play.icon === "pause" && sOn.play.label === "Pause" && !sOn.back.off && !sOn.next.off && !sOn.stop.off, where + ", Saved audio: while it plays, Play shows ⏸ and says Pause (" + sOn.play.label + ")");
    if (size.touch) check(Object.values(sOn).every((x) => x.h >= 32), where + ", Saved audio: every control is at least 32 pixels high (" + Object.values(sOn).map((x) => Math.round(x.h)).join(", ") + ")");
    await press(page, sSel.play);
    const c1 = await clip();
    await page.waitForTimeout(400);
    const c2 = await clip();
    const sPaused = await drawn(page, sSel);
    check(!!c1 && c1.paused && Math.abs(c2.t - c1.t) < 0.01 && sPaused.play.icon === "play" && sPaused.play.label === "Go on", where + ", Saved audio: Pause keeps the place, shows ▶ and says Go on (" + JSON.stringify([c1, c2, sPaused.play.label]) + ")");
    await press(page, sSel.play);
    await page.waitForTimeout(200);
    const c3 = await clip();
    check(!!c3 && !c3.paused && c3.t >= c1.t, where + ", Saved audio: Go on plays from the same place (" + JSON.stringify(c3) + ")");
    // Each joined line is two seconds long.
    await press(page, sSel.next);
    const j1 = await clip();
    await press(page, sSel.next);
    const j2 = await clip();
    check(Math.abs(j1.t - 2) < 0.1 && Math.abs(j2.t - 4) < 0.1, where + ", Saved audio: Next part goes to the start of the next line (" + j1.t.toFixed(2) + ", " + j2.t.toFixed(2) + ")");
    await page.evaluate(() => { const a = FakeAudio.all.filter((x) => !x.dataset.kind).pop(); a.currentTime = 3.8; });
    await press(page, sSel.back);
    const j3 = await clip();
    await press(page, sSel.back);
    const j4 = await clip();
    check(Math.abs(j3.t - 2) < 0.1 && j4.t < 0.1, where + ", Saved audio: Back one part goes to the start of the line, then to the line before (" + j3.t.toFixed(2) + ", " + j4.t.toFixed(2) + ")");
    await press(page, sSel.stop);
    await page.waitForTimeout(200);
    const sStop = await drawn(page, sSel);
    check(sStop.play.label === "Play" && sStop.play.icon === "play" && sStop.stop.off && (await page.evaluate(() => !FakeAudio.all.some((x) => !x.dataset.kind && !x.paused))), where + ", Saved audio: Stop stops it, and Play starts again from the start");
    const ms = await page.evaluate(MEASURE, size.touch);
    check(!ms.overflow.length && !ms.small.length, where + ", Saved audio: the tile fits. " + ms.overflow.concat(ms.small).slice(0, 2).join("; "));
    if (shots) await page.locator("[data-af-saved-row]").first().screenshot({ path: shots + "/controls-saved-" + size.name + ".png" });

    // The Studio on the real performance, opened from Saved audio.
    await page.locator("[data-af-saved-row] [data-af-saved-open]").click();
    await page.waitForFunction(() => !!document.querySelector("[data-af-ws] [data-af-videopreview]"), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1200);
    check((await page.locator(".af-fold", { hasText: "Which parts go in" }).count()) === 1, where + ": the Studio shows the real performance");
    await studioChecks("the performance");
    check(!errors.length, where + ": no page errors. " + errors.slice(0, 2).join(" | "));
    await context.close();
  }
}

await browser.close();
console.log(`\n${checks - failures} of ${checks} checks passed.`);
if (failures) process.exit(1);
