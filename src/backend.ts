// Auto Foley, the backend: per-account settings, the Decision model (who says
// each quoted line), the Director (a second model, for voice tags and sounds,
// checked to change no words) and sound effects. The browser panel plays the
// script through the reader's TTS connections. One process serves every
// account, so personal data is kept per user id and replies are addressed to
// that user.

declare const spindle: any;
declare function setTimeout(fn: () => void, ms: number): any;
declare function clearTimeout(handle: any): void;

const VERSION = '1.44.1';

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

type Strength = 'subtle' | 'natural' | 'dramatic';
type NarrationMode = 'read' | 'sounds' | 'skip';
type SoundStyle = 'voice' | 'effects' | 'both';
type CastKind = 'narrator' | 'character' | 'persona' | 'npc';
// 'found': someone the text named as speaking, found on this device.
type AddedBy = 'you' | 'chat' | 'ai' | 'found';

interface CastMember {
  id: string;
  name: string;
  // The name Duplicate gave a copy, cleared once it is renamed.
  copyName: string;
  // The name the panel and players show. The Director uses name, which matches
  // lines to people.
  display?: string;
  kind: CastKind;
  addedBy: AddedBy;
  // Other names the story uses, one per entry.
  aliases: string[];
  // An ElevenLabs voice and model saved before voices were kept per connection;
  // read as the pick on an ElevenLabs connection.
  voice: string;
  voiceName: string;
  model: string;
  // The TTS connection this person speaks through. Empty uses Auto Foley's.
  connection: string;
  // Their voice and model on each connection, by connection id.
  voices: Record<string, { voice: string; voiceName: string; voiceGender?: string; model: string }>;
  // By connection id, then mood id.
  moodVoices: Record<string, Record<string, { voice: string; voiceName: string }>>;
  // Their group on the Cast tab, or empty.
  group: string;
  // A small picture as a data address. Empty shows the name's first letter.
  picture: string;
  // Mood ids with a picture, each in its own file by person id and mood id.
  moodPics: string[];
  videoPic: boolean;
  // Engine settings saved before they were kept per connection; used by a
  // connection with none of its own.
  stability: number;
  similarity: number;
  style: number;
  speed: number;
  // Sent only to the engine that takes each key (PARAM_SPEC).
  params: Record<string, number | string | boolean>;
  // Engine settings per connection id.
  tunes: Record<string, Tune>;
  // How this person speaks, for the Director, such as "gets quieter instead of louder when angry".
  note: string;
  // One pair per line. Read only by the panel, never sent to the Director.
  sayAs: string;
  // Text for Hear a sample; empty uses the built-in line. Never sent to the
  // Director.
  sample: string;
  // female, male or unknown; picks a voice for someone the AI added.
  gender: string;
  muted: boolean;
  // Set on someone who came back by speaking: the removedAt of that removal.
  backFrom?: number;
}

// Someone taken out of the cast, kept whole so they can come back.
interface RemovedMember extends CastMember {
  removedAt: number;
  // Where they were in the cast.
  place: number;
}

// A shape in a designed background: x and y are its middle as a share of frame
// width and height; w and h are pixels of a 1080px frame; rot is degrees; clear
// is transparency in percent; text is a text box's words.
interface VideoShapeDef {
  id: string;
  kind: (typeof SHAPE_KINDS)[number];
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  fill: string;
  // A gradient from fill through each stop, spread evenly; dir is the linear
  // direction.
  grad: 'none' | 'linear' | 'radial';
  stops: string[];
  dir: string;
  clear: number;
  text: string;
  // Star points and depth, polygon sides, speech bubble tail side, ring
  // thickness in percent.
  points: number;
  depth: number;
  sides: number;
  tail: 'down' | 'up' | 'left' | 'right';
  thick: number;
  line: string;
  lineW: number;
  flipX: boolean;
  flipY: boolean;
  // A face's eye color, or a rose's curl, and pink cheeks on a face.
  ink: string;
  blush: boolean;
  lock: boolean;
}
interface VideoMark {
  id: string;
  text: string;
  pic: boolean;
  place: 'tl' | 'tr' | 'bl' | 'br' | 'tc' | 'bc' | 'mid';
  size: number;
  strength: number;
  when: 'all' | 'start' | 'end' | 'from' | 'backs';
  from: number;
  secs: number;
  backs: string[];
  // The text's font (empty is the words'), color (empty is white), fill and
  // shadow.
  font: string;
  ink: string;
  fill: 'solid' | 'linear' | 'radial';
  stops: string[];
  dir: string;
  shadow: boolean;
  shadowInk: string;
  shadowDark: number;
  shadowSoft: number;
  shadowFar: number;
}
// One background. A picture is kept in its own file by id; dim and blur apply
// to a picture, color to a color, shapes to a design. use: match is scenes with
// its moods or place words, hand is only hand picks. The background picked in
// settings covers every other scene, whatever its use.
interface VideoBack {
  id: string;
  name: string;
  kind: 'dark' | 'color' | 'picture' | 'design';
  color: string;
  // A color of your own's fill: one color, or a gradient from color through
  // each stop.
  fill: 'solid' | 'linear' | 'radial';
  stops: string[];
  dir: string;
  dim: number;
  blur: number;
  shapes: VideoShapeDef[];
  use: 'match' | 'hand';
  moods: string[];
  places: string[];
  // STORY_CUE_IDS; left out when none.
  cues?: string[];
}

interface Settings {
  enabled: boolean;
  // Empty uses the connection picked in Lumiverse's Voice settings.
  ttsConnection: string;
  autoplay: boolean;
  prepareAhead: boolean;
  readOwnMessages: boolean;
  narration: NarrationMode;
  // Consecutive narration paragraphs are read as one take.
  joinNarration: boolean;
  readForOthers: boolean;
  saveAudio: boolean;
  // Turns a louder voice down to match the quietest one in a message.
  evenVoices: boolean;
  voiceVolume: number;
  // How fast the voices play, with the pitch kept.
  voiceSpeed: number;
  soundVolume: number;
  reduceMotion: boolean;
  showHelp: boolean;
  directorOn: boolean;
  directorConnection: string;
  // Asked when the first Director returns no usable script. Empty asks the
  // default connection.
  backupOn: boolean;
  backupConnection: string;
  // Off, the second Director gets the first's samplers.
  backupOwnSamplers: boolean;
  backupSamplers: Record<string, number | ''>;
  strength: Strength;
  tagsOn: boolean;
  breathsOn: boolean;
  // Keeps tags and notes containing "whisper" or "barely".
  whispersOn: boolean;
  soundsOn: boolean;
  // "voice": a [sound of ...] tag in a spoken line, performed by Eleven v3 and
  // v4. "effects": separate clips from the library, Freesound or ElevenLabs.
  // "both": the Director chooses.
  soundStyle: SoundStyle;
  intimateOn: boolean;
  findSpeakers: boolean;
  bigMoments: boolean;
  prompt: string;
  decisionsOn: boolean;
  decisionConnection: string;
  // Percent confidence needed to use the Decision model's answer (a speaker, or
  // a likely sound).
  decisionSure: number;
  // In a reply, a line goes to a persona only at this confidence or higher,
  // unless the text names them.
  decisionSureOwn: number;
  makeSounds: boolean;
  // Source of a missing sound: Freesound then ElevenLabs, or one only.
  soundFrom: 'both' | 'freesound' | 'eleven';
  // All three licenses, the two free-use ones, or CC0 only.
  freesoundLicense: 'any' | 'free' | 'cc0';
  // Scene music: the Director picks a mood and its track plays quietly.
  musicOn: boolean;
  // 0 to 1.
  musicVolume: number;
  // Turned down while someone speaks.
  musicDip: boolean;
  // The library only, or the library then Freesound.
  musicFrom: 'library' | 'both';
  // Minimum seconds before the mood may change.
  musicGap: number;
  // A loop for the place the Director names at each scene start.
  ambienceOn: boolean;
  // 0 to 1.
  ambienceVolume: number;
  // Turned down while someone speaks.
  ambienceDip: boolean;
  // The library only, or the library then Freesound.
  ambienceFrom: 'library' | 'both';
  // One pair per line for everyone, such as "Ysmere = Iz-meer". Read only by
  // the panel.
  sayAs: string;
  soundSeconds: number;
  // The Director's model settings, named and sent as Auto Refine does.
  thinkingMode: string;
  thinkingEffort: string;
  samplers: Record<string, number | ''>;
  timeoutSecs: number;
  // Stretches timeoutSecs for a local model and for more thinking.
  waitFit: boolean;
  // Per million tokens; 0 shows no cost.
  costIn: number;
  costOut: number;
  // Per million characters.
  voicePrice: number;
  // How often to wait and ask again when a provider is busy.
  rateWaits: number;
  // The reader's wording for each note sent with a retried ask, saying what
  // went wrong.
  askNote: boolean;
  askNotes: Record<string, string>;
  // Saved Director prompts with their notes, questions, patterns, placement and
  // connection. directorPreset names the last picked.
  directorPresets: DirectorPreset[];
  directorPreset: string;
  // A cheer after a performance: for AI characters, the reader or both, and
  // when.
  applauseOn: boolean;
  applauseForAi: boolean;
  applauseForUser: boolean;
  applauseWhen: string;
  applauseSound: string;
  applauseSeconds: number;
  applauseVolume: number;
  extrasMenu: boolean;
  // What goes into kept audio and video. Pause is in seconds; audio saves as
  // one file or a ZIP of parts.
  studioSounds: boolean;
  studioMusic: boolean;
  studioGap: number;
  studioAsHeard: boolean;
  studioLoud: boolean;
  studioKeys: boolean;
  studioSnap: boolean;
  studioKeepShape: boolean;
  studioLockAll: boolean;
  studioLockLine: boolean;
  audioSplit: 'one' | 'parts';
  // Video look. Names also go in the title and file names. Sizes are percent or
  // pixels of a 1080px frame, times in seconds, colors #rrggbb with empty for
  // built-in.
  videoShape: 'wide' | 'tall' | 'square';
  // A built-in font, or own: and an uploaded font's id.
  videoFont: string;
  videoSize: number;
  videoInk: string;
  // Empty uses the words' color.
  videoCaptionInk: string;
  videoWords: 'light' | 'appear' | 'fade' | 'blur' | 'all';
  videoPlace: 'middle' | 'lower';
  videoQuotes: boolean;
  videoNames: boolean;
  videoPics: boolean;
  videoPicShape: 'circle' | 'rounded' | 'square' | 'arch';
  videoPicSize: number;
  videoNameColor: 'kind' | 'words';
  // Empty uses the words' font.
  videoNameFont: string;
  // Percent.
  videoNameSize: number;
  // Thickness is in pixels of a 1080px frame.
  videoPicRing: boolean;
  videoPicRingWidth: number;
  videoPicMove: boolean;
  videoTwo: boolean;
  videoMoodPics: boolean;
  // Empty uses the built-in list.
  moodList: { id: string; name: string; words: string[] }[];
  // Empty uses the built-in list.
  sceneMoodList: SceneMood[];
  // Per place id; places not listed keep the default.
  videoAnims: Record<string, { id: string; secs: number; delay: number }>;
  // Off by default and asked about first.
  videoFlashOn: boolean;
  // Empty color is the title's.
  videoByline: string;
  videoBylineInk: string;
  // Empty color is the words'.
  videoTitleInk: string;
  videoTitleFill: 'solid' | 'linear' | 'radial';
  videoTitleStops: string[];
  videoTitleDir: string;
  videoTitleStyle: 'line' | 'sides' | 'both' | 'box' | 'frame' | 'none';
  videoTitlePlace: 'top' | 'middle' | 'bottom';
  videoTitleAlign: 'left' | 'center' | 'right';
  // Percent of frame width (X) and height (Y).
  videoTitleX: number;
  videoTitleY: number;
  videoWordsX: number;
  videoWordsY: number;
  videoPicX: number;
  videoPicY: number;
  videoRingFill: 'solid' | 'linear' | 'radial';
  videoRingStops: string[];
  videoRingDir: string;
  // Empty font is the words'.
  videoBylineFont: string;
  videoBylineFill: 'solid' | 'linear' | 'radial';
  videoBylineStops: string[];
  videoBylineDir: string;
  videoBylineShadow: boolean;
  videoBylineShadowInk: string;
  videoBylineShadowDark: number;
  videoBylineShadowSoft: number;
  videoBylineShadowFar: number;
  // Up to 5: text and/or a picture in its own file by id; size in pixels of a
  // 1080px frame, strength in percent.
  videoMarks: VideoMark[];
  videoStickers: VideoSticker[];
  // Words, names and sound captions: a solid color or a gradient through stops;
  // dir is the linear direction.
  videoWordFill: 'solid' | 'linear' | 'radial';
  videoWordStops: string[];
  videoWordDir: string;
  videoNameFill: 'solid' | 'linear' | 'radial';
  videoNameStops: string[];
  videoNameDir: string;
  videoCapFill: 'solid' | 'linear' | 'radial';
  videoCapStops: string[];
  videoCapDir: string;
  // Color empty is black; darkness in percent; softness and offset in pixels of
  // a 1080px frame.
  videoWordShadow: boolean;
  videoWordShadowInk: string;
  videoWordShadowDark: number;
  videoWordShadowSoft: number;
  videoWordShadowFar: number;
  videoBox: boolean;
  videoOwnColors: boolean;
  videoBackRules: boolean;
  videoWeather: boolean;
  videoQuiet: 'fade' | 'darken' | 'smaller' | 'none';
  videoQuietStrength: number;
  videoKindColors: Record<string, string>;
  videoPersonColors: Record<string, string>;
  videoBoxColor: string;
  videoBoxClear: number;
  videoBoxRound: number;
  videoBoxWidth: 'fit' | 'wide';
  videoNameShadow: boolean;
  videoNameShadowInk: string;
  videoNameShadowDark: number;
  videoNameShadowSoft: number;
  videoNameShadowFar: number;
  // Empty color and default darkness and softness use the theme's shadow.
  mpShadow: boolean;
  mpShadowInk: string;
  mpShadowDark: number;
  mpShadowSoft: number;
  // The panel edits the picked one.
  videoBacks: VideoBack[];
  videoBackPick: string;
  // Percent; 0 is none.
  videoEdges: number;
  // #rrggbb; empty is black.
  videoEdgeColor: string;
  videoMove: string;
  videoMoveSecs: number;
  videoTitleOn: boolean;
  videoTitleText: string;
  videoFadeIn: number;
  videoFadeOut: number;
  // What surrounds the opening and ending.
  videoOpenFrom: 'back' | 'shade' | 'black';
  videoEndTo: 'back' | 'shade' | 'black';
  videoCaptions: boolean;
  videoNotes: { text: string; when: 'all' | 'start' | 'end' | 'from'; from: number; secs: number; place: 'top' | 'bottom' }[];
  savedFolders: { id: string; name: string; open: boolean }[];
  projectFolders: { id: string; name: string; open: boolean }[];
  savedSort: 'new' | 'old' | 'az';
  videoLooks: { id: string; name: string; look: Record<string, any> }[];
  // Covered on screen and bleeped.
  censorOn: boolean;
  censorWords: string;
  censorCover: 'bar' | 'blur' | 'pixels';
  censorBleep: boolean;
  chatHighlight: boolean;
  // Stops once the reader scrolls by hand.
  followWord: boolean;
  expressionsFollow: boolean;
  // #rrggbb and 10 to 80 percent; empty uses the theme accent.
  wordColor: string;
  // Empty uses the built-in color.
  colorNarrator: string;
  colorCharacter: string;
  colorPersona: string;
  colorNpc: string;
  colorSound: string;
  colorTag: string;
  wordStrength: number;
  // #rrggbb; empty uses the theme's.
  playerAccent: string;
  playerBack: string;
  playerInk: string;
  // A Chatterbox-TTS-Server called directly, without Lumiverse, so its own
  // settings can be sent.
  chatterboxUrl: string;
  panelPattern: string;
  studioPattern: string;
  studioPatternStrength: number;
  boxSolid: number;
  widgetOn: boolean;
  widgetSize: number;
  pauseKeyOn: boolean;
  pauseKey: string;
  // Extra Director asks when an answer is unusable.
  retryDirector: number;
  messageButton: boolean;
  barButton: boolean;
  messagePlayer: boolean;
  // The Start here guide was read.
  guideSeen: boolean;
  // The Studio's first-open tour was closed.
  studioTourSeen: boolean;
  // By lesson id.
  lessonMarks: Record<string, { right: number; of: number }>;
  // Parts that export, import and Start again cover.
  exportParts: string[];
  importParts: string[];
  resetParts: string[];
  // Temporary chats are never kept.
  chatsOff: string[];
  // Seconds.
  autoplayDelay: number;
  // Extra thinking tag names, one per entry.
  extraThinkTags: string[];
  // Leaves out trackers, status blocks and other unspoken text.
  skipOn: boolean;
  emojisOn: boolean;
  // One per line: a bare face is left out, "face = words" is read as the words.
  // They precede the built-in faces, whatever emojisOn is.
  ownFaces: string;
  // One per line; empty uses the built-in ones.
  skipPatterns: string;
  // auto, or single quotes too.
  speechMarks: string;
  // Asterisk* text: narration, the speaker's thoughts, or skip.
  asterisks: string;
  // (Parenthesis) text: narration, the speaker's thoughts, or skip.
  parens: string;
  // Quoted text: speech, narration or skip.
  quotedText: string;
  // Reads a few quoted words inside narration as narration.
  quotedWords: boolean;
  // Unmarked text: narration, speech or skip.
  plainText: string;
  // Backtick text: skip, narration or the speaker's speech.
  backticks: string;
  // Out-of-character notes such as <lumiaooc name="Wisp">: the named person's
  // voice, narration or skip.
  oocRead: string;
  // Words in an HTML box (note, letter, sign): narration, a character's speech
  // or skip.
  boxRead: string;
  // An explicitly set engine, by connection id.
  engines: Record<string, string>;
  elevenFormats: Record<string, string>;
  // A typed model per connection id, used instead of the connection's.
  connModels: Record<string, string>;
  // Keyed by provider and model, such as "fish_audio s9-pro".
  modelRuns: Record<string, string>;
  // By engine id.
  engineNotes: Record<string, string>;
  // MB of made audio kept in the account; 0 keeps none.
  keepAudio: number;
  // Kinds switched off; all show by default.
  logShow: Record<string, boolean>;
  // Marks of the built-in prompt, notes and patterns last seen, and moved
  // defaults answered.
  builtInSeen: string;
  movedSeen: string;
  stagingSeen: boolean;
  templatesSeen: string;
  // system, user or assistant.
  promptRole: string;
  // Inside the rules, or its own system, user or assistant message.
  engineNoteRole: string;
  askNoteRole: string;
  // Prompt: first or after the message. Engine note as its own message: after
  // the prompt, before it, or after the message. Retry note: last, before the
  // message, or first.
  promptPlace: string;
  engineNotePlace: string;
  askNotePlace: string;
  // By question name.
  decisionQuestions: Record<string, string>;
  // Leaves out a sound the surrounding text does not show.
  soundCheck: boolean;
  cast: CastMember[];
  // Sorts the Cast tab only.
  castRemoved: RemovedMember[];
  groups: CastGroup[];
  // 'own' is set by dragging.
  castSort: 'kind' | 'az' | 'za' | 'voice' | 'own';
}

interface CastGroup {
  id: string;
  name: string;
  open: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  ttsConnection: '',
  autoplay: false,
  prepareAhead: false,
  readOwnMessages: false,
  narration: 'read',
  joinNarration: true,
  readForOthers: true,
  saveAudio: false,
  evenVoices: true,
  voiceVolume: 1,
  voiceSpeed: 1,
  soundVolume: 0.8,
  reduceMotion: false,
  showHelp: true,
  directorOn: true,
  directorConnection: '',
  backupOn: false,
  backupConnection: '',
  backupOwnSamplers: false,
  backupSamplers: {},
  strength: 'natural',
  tagsOn: true,
  breathsOn: true,
  whispersOn: false,
  soundsOn: true,
  soundStyle: 'both',
  intimateOn: false,
  findSpeakers: true,
  bigMoments: true,
  prompt: '',
  decisionsOn: false,
  decisionConnection: '',
  decisionSure: 50,
  decisionSureOwn: 80,
  makeSounds: true,
  soundFrom: 'both',
  freesoundLicense: 'free',
  musicOn: false,
  musicVolume: 0.35,
  musicDip: true,
  musicFrom: 'both',
  musicGap: 0,
  ambienceOn: false,
  ambienceVolume: 0.3,
  ambienceDip: true,
  ambienceFrom: 'both',
  sayAs: '',
  soundSeconds: 0,
  autoplayDelay: 0,
  extraThinkTags: [],
  engines: {},
  elevenFormats: {},
  connModels: {},
  modelRuns: {},
  engineNotes: {},
  keepAudio: 100,
  logShow: {},
  builtInSeen: '',
  movedSeen: '',
  stagingSeen: false,
  templatesSeen: '',
  promptRole: 'system',
  engineNoteRole: 'rules',
  askNoteRole: 'user',
  promptPlace: 'first',
  engineNotePlace: 'after_prompt',
  askNotePlace: 'last',
  decisionQuestions: {},
  soundCheck: true,
  skipOn: true,
  emojisOn: false,
  ownFaces: '',
  skipPatterns: '',
  speechMarks: 'auto',
  asterisks: 'narration',
  parens: 'narration',
  quotedText: 'speech',
  quotedWords: true,
  plainText: 'narration',
  backticks: 'skip',
  oocRead: 'narration',
  boxRead: 'narration',
  thinkingMode: 'off',
  thinkingEffort: 'low',
  samplers: {},
  timeoutSecs: 120,
  waitFit: true,
  costIn: 0,
  costOut: 0,
  voicePrice: 0,
  rateWaits: 2,
  askNote: false,
  askNotes: {},
  directorPresets: [],
  directorPreset: '',
  applauseOn: false,
  applauseForAi: true,
  applauseForUser: false,
  applauseWhen: 'message',
  applauseSound: '',
  applauseSeconds: 5,
  applauseVolume: 0.6,
  extrasMenu: false,
  studioSounds: true,
  studioMusic: true,
  studioGap: 0,
  studioAsHeard: true,
  studioLoud: true,
  studioKeys: true,
  studioSnap: true,
  studioKeepShape: true,
  studioLockAll: false,
  studioLockLine: false,
  audioSplit: 'one',
  videoShape: 'wide',
  videoFont: 'book',
  videoSize: 100,
  videoInk: '',
  videoCaptionInk: '',
  videoWords: 'fade',
  videoPlace: 'middle',
  videoQuotes: true,
  videoNames: true,
  videoPics: true,
  videoPicShape: 'circle',
  videoPicSize: 150,
  videoNameColor: 'kind',
  videoNameFont: 'clean',
  videoNameSize: 100,
  videoPicRing: true,
  videoPicRingWidth: 3,
  videoPicMove: true,
  videoTwo: true,
  videoMoodPics: true,
  moodList: [],
  sceneMoodList: [],
  videoAnims: {},
  videoFlashOn: false,
  videoByline: '',
  videoBylineInk: '',
  videoTitleInk: '',
  videoTitleFill: 'solid',
  videoTitleStops: ['#f2b880'],
  videoTitleDir: 'right',
  videoTitleStyle: 'line',
  videoTitlePlace: 'middle',
  videoTitleAlign: 'center',
  videoTitleX: 0,
  videoTitleY: 0,
  videoWordsX: 0,
  videoWordsY: 0,
  videoPicX: 0,
  videoPicY: 0,
  videoRingFill: 'solid',
  videoRingStops: ['#f2b880'],
  videoRingDir: 'right',
  videoBylineFont: '',
  videoBylineFill: 'solid',
  videoBylineStops: ['#f2b880'],
  videoBylineDir: 'right',
  videoBylineShadow: true,
  videoBylineShadowInk: '',
  videoBylineShadowDark: 65,
  videoBylineShadowSoft: 18,
  videoBylineShadowFar: 0,
  videoMarks: [],
  videoStickers: [],
  videoWordFill: 'solid',
  videoWordStops: ['#f2b880'],
  videoWordDir: 'down',
  videoNameFill: 'solid',
  videoNameStops: ['#f2b880'],
  videoNameDir: 'right',
  videoCapFill: 'solid',
  videoCapStops: ['#f2b880'],
  videoCapDir: 'right',
  videoWordShadow: true,
  videoWordShadowInk: '',
  videoWordShadowDark: 55,
  videoWordShadowSoft: 14,
  videoWordShadowFar: 2,
  videoBox: false,
  videoOwnColors: false,
  videoBackRules: true,
  videoWeather: false,
  videoQuiet: 'fade',
  videoQuietStrength: 45,
  videoKindColors: {},
  videoPersonColors: {},
  videoBoxColor: '#000000',
  videoBoxClear: 40,
  videoBoxRound: 16,
  videoBoxWidth: 'fit',
  videoNameShadow: true,
  videoNameShadowInk: '',
  videoNameShadowDark: 65,
  videoNameShadowSoft: 18,
  videoNameShadowFar: 2,
  mpShadow: true,
  mpShadowInk: '',
  mpShadowDark: 25,
  mpShadowSoft: 8,
  videoBacks: [{ id: 'main', name: 'Main', kind: 'color', color: '#232a45', fill: 'radial', stops: ['#0b0d18'], dir: 'down', dim: 40, blur: 0, shapes: [], use: 'match', moods: [], places: [] }],
  videoBackPick: 'main',
  videoEdges: 35,
  videoEdgeColor: '',
  videoMove: 'rise',
  videoMoveSecs: 0.5,
  videoTitleOn: true,
  videoTitleText: '',
  videoFadeIn: 0.6,
  videoFadeOut: 1.5,
  videoOpenFrom: 'shade',
  videoEndTo: 'shade',
  videoCaptions: true,
  videoNotes: [],
  savedFolders: [],
  projectFolders: [],
  savedSort: 'new',
  videoLooks: [],
  censorOn: false,
  censorWords: '',
  censorCover: 'bar',
  censorBleep: true,
  chatHighlight: true,
  followWord: false,
  expressionsFollow: false,
  wordColor: '',
  colorNarrator: '',
  colorCharacter: '',
  colorPersona: '',
  colorNpc: '',
  colorSound: '',
  colorTag: '',
  wordStrength: 20,
  playerAccent: '',
  playerBack: '',
  playerInk: '',
  chatterboxUrl: '',
  panelPattern: '',
  studioPattern: '',
  studioPatternStrength: 100,
  boxSolid: 60,
  widgetOn: false,
  widgetSize: 44,
  pauseKeyOn: false,
  pauseKey: 'Alt+P',
  retryDirector: 1,
  messageButton: false,
  barButton: false,
  messagePlayer: true,
  guideSeen: false,
  studioTourSeen: false,
  lessonMarks: {},
  exportParts: ['settings', 'prompt', 'cast', 'chats'],
  importParts: ['settings', 'prompt', 'cast', 'chats'],
  resetParts: ['settings', 'prompt', 'cast', 'chats', 'sounds', 'audio', 'key'],
  chatsOff: [],
  cast: [],
  castRemoved: [],
  groups: [],
  castSort: 'kind',
};

const NARRATOR_ID = 'narrator';

function narrator(): CastMember {
  return {
    id: NARRATOR_ID,
    name: 'Narrator',
    copyName: '',
    display: '',
    kind: 'narrator',
    addedBy: 'you',
    aliases: [],
    voice: '',
    voiceName: '',
    model: '',
    connection: '',
    voices: {},
    moodVoices: {},
    group: '',
    picture: '',
    moodPics: [],
    videoPic: true,
    stability: 0.5,
    similarity: 0.75,
    style: 0,
    speed: 1,
    params: {},
    tunes: {},
    note: 'Calm and clear. Reads what happens between the lines of dialogue.',
    sayAs: '',
    sample: '',
    gender: 'unknown',
    muted: false,
  };
}

function num(v: any, lo: number, hi: number, dflt: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
}

function str(v: any, max: number): string {
  return String(v == null ? '' : v).slice(0, max);
}

function bool(v: any, dflt: boolean): boolean {
  return typeof v === 'boolean' ? v : dflt;
}

// Cleans a map of colors: keys cleaned, six-digit hex only, at most max
// entries.
function cleanColorMap(v: any, key: (k: string) => string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = key(k);
    const hex = hexColor(v[k]);
    if (id && hex) out[id] = hex;
  }
  return out;
}
function hexColor(v: any): string {
  const t = String(v == null ? '' : v).trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(t) ? t : '';
}

function pick<T extends string>(v: any, allowed: readonly T[], dflt: T): T {
  return allowed.indexOf(v) >= 0 ? (v as T) : dflt;
}

const FONT_IDS = ['book', 'clean', 'type', 'round', 'theme'];
function fontChoice(v: any, dflt: string): string {
  const t = String(v == null ? '' : v);
  return FONT_IDS.indexOf(t) >= 0 || /^own:[a-z0-9]{1,40}$/.test(t) ? t : dflt;
}

// A reader's picture placed on the video, in its own file by id.
interface VideoSticker {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  clear: number;
  flipX: boolean;
  flipY: boolean;
  blend: (typeof BLENDS)[number];
  cover: boolean;
  layer: 'back' | 'top';
  when: 'all' | 'start' | 'end' | 'from' | 'backs';
  from: number;
  secs: number;
  backs: string[];
  lock: boolean;
}
const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'soft-light', 'lighten', 'darken', 'color-dodge', 'color-burn', 'difference'] as const;
function cleanStickers(v: any): VideoSticker[] {
  const out: VideoSticker[] = [];
  for (const k of Array.isArray(v) ? v : []) {
    if (!k || typeof k !== 'object') continue;
    const id = backId(k.id);
    if (!id || out.some((x) => x.id === id)) continue;
    out.push({
      id,
      x: Math.round(num(k.x, -0.5, 1.5, 0.5) * 1000) / 1000,
      y: Math.round(num(k.y, -0.5, 1.5, 0.5) * 1000) / 1000,
      w: Math.round(num(k.w, 4, 4000, 300)),
      h: Math.round(num(k.h, 4, 4000, 300)),
      rot: Math.round(num(k.rot, -180, 180, 0)),
      clear: Math.round(num(k.clear, 0, 95, 0)),
      flipX: k.flipX === true,
      flipY: k.flipY === true,
      blend: pick(k.blend, BLENDS, 'normal'),
      cover: k.cover === true,
      layer: pick(k.layer, ['back', 'top'] as const, 'top'),
      when: pick(k.when, ['all', 'start', 'end', 'from', 'backs'] as const, 'all'),
      from: Math.round(num(k.from, 0, 36000, 0) * 10) / 10,
      secs: Math.round(num(k.secs, 0.5, 600, 4) * 10) / 10,
      backs: Array.isArray(k.backs) ? k.backs.map((x: any) => backId(x)).filter(Boolean) : [],
      lock: k.lock === true,
    });
  }
  return out;
}
function cleanMarks(v: any): VideoMark[] {
  if (!Array.isArray(v)) return [];
  const out: VideoMark[] = [];
  for (const m of v) {
    const id = str(m && m.id, 24).replace(/[^a-z0-9]/gi, '');
    if (!id || out.some((x) => x.id === id)) continue;
    out.push({
      id,
      text: str(m.text, 60).replace(/[\u0000-\u001f]/g, ' ').trim(),
      pic: m.pic === true,
      place: pick(m.place, ['tl', 'tr', 'bl', 'br', 'tc', 'bc', 'mid'] as const, 'br'),
      size: Math.round(num(m.size, 12, 400, 64)),
      strength: Math.round(num(m.strength, 0, 100, 50)),
      when: pick(m.when, ['all', 'start', 'end', 'from', 'backs'] as const, 'all'),
      from: Math.round(num(m.from, 0, 3600, 0) * 10) / 10,
      secs: Math.round(num(m.secs, 0.5, 3600, 4) * 10) / 10,
      backs: (Array.isArray(m.backs) ? m.backs : []).map((x: any) => str(x, 24).replace(/[^a-z0-9]/gi, '')).filter(Boolean),
      font: m.font === '' || m.font == null ? '' : fontChoice(m.font, ''),
      ink: hexColor(m.ink),
      fill: pick(m.fill, ['solid', 'linear', 'radial'] as const, 'solid'),
      stops: cleanStops(m.stops, '#f2b880'),
      dir: pick(m.dir, GRAD_DIRS, 'right'),
      shadow: bool(m.shadow, true),
      shadowInk: hexColor(m.shadowInk),
      shadowDark: Math.round(num(m.shadowDark, 0, 100, 60)),
      shadowSoft: Math.round(num(m.shadowSoft, 0, 40, 10)),
      shadowFar: Math.round(num(m.shadowFar, 0, 20, 0)),
    });
  }
  return out;
}

// Colors after the first: 1 to 5.
const GRAD_DIRS = ['down', 'right', 'diag', 'diag2'] as const;
function cleanStops(v: any, dflt: string, max = 5): string[] {
  const out = (Array.isArray(v) ? v : []).map((c: any) => hexColor(c)).filter(Boolean).slice(0, max);
  return out.length ? out : [dflt];
}

// At most 12 backgrounds of 40 shapes each.
const SHAPE_KINDS = ['rect', 'round', 'ellipse', 'tri', 'line', 'text', 'heart', 'star', 'poly', 'diamond', 'arrow', 'bubble', 'ring', 'moon', 'cloud', 'sparkle', 'cat', 'dog', 'bunny', 'paw', 'bone', 'fish', 'carrot', 'bat', 'rose', 'checker', 'broken', 'stripes', 'snowflake', 'ornament', 'holly', 'pumpkin', 'ghost', 'leaf', 'firework', 'lantern', 'diya', 'menorah', 'shamrock', 'egg', 'flower', 'balloon', 'cake', 'gift', 'confetti', 'note', 'disco', 'mic', 'mask', 'mushroom', 'butterfly', 'bow', 'book', 'candle', 'palm', 'umbrella', 'shell', 'waves', 'column', 'laurel', 'castle', 'fan', 'planet', 'skyline', 'gear', 'flame', 'horns', 'eyes', 'claws', 'katana', 'torii', 'wolf'] as const;
function cleanShape(v: any): VideoShapeDef | null {
  if (!v || typeof v !== 'object') return null;
  const kind = pick(v.kind, SHAPE_KINDS, 'rect');
  const id = str(v.id, 24).replace(/[^a-z0-9]/gi, '');
  if (!id) return null;
  return {
    id,
    kind,
    x: Math.round(num(v.x, -0.5, 1.5, 0.5) * 1000) / 1000,
    y: Math.round(num(v.y, -0.5, 1.5, 0.5) * 1000) / 1000,
    w: Math.round(num(v.w, 4, 4000, 400)),
    h: Math.round(num(v.h, 2, 4000, 240)),
    rot: Math.round(num(v.rot, -180, 180, 0)),
    // Empty is the kind's own color.
    fill: hexColor(v.fill),
    // A shape saved with one second color, before stops, keeps it.
    grad: pick(v.grad, ['none', 'linear', 'radial'] as const, hexColor(v.fill2) ? 'linear' : 'none'),
    // Stripes take up to seven colors.
    stops: cleanStops(v.stops, hexColor(v.fill2) || '#141218', kind === 'stripes' ? 6 : 5),
    dir: pick(v.dir, GRAD_DIRS, 'down'),
    clear: Math.round(num(v.clear, 0, 95, 0)),
    text: kind === 'text' ? str(v.text, 120) : '',
    points: Math.round(num(v.points, 4, 12, 5)),
    depth: Math.round(num(v.depth, 10, 90, 50)),
    sides: Math.round(num(v.sides, 3, 12, 6)),
    tail: pick(v.tail, ['down', 'up', 'left', 'right'] as const, 'down'),
    thick: Math.round(num(v.thick, 5, 50, 18)),
    line: hexColor(v.line),
    lineW: Math.round(num(v.lineW, 0, 40, 0)),
    flipX: v.flipX === true,
    flipY: v.flipY === true,
    ink: hexColor(v.ink),
    blush: v.blush !== false,
    lock: v.lock === true,
  };
}
// Settings saved before the background list have one background in four
// settings, which becomes the first entry, id main. STORY_CUE_IDS matches
// STORY_CUES in the panel.
const STORY_CUE_IDS = ['morning', 'day', 'evening', 'night', 'rain', 'storm', 'snow', 'fog'];
function cleanBacks(r: any): { videoBacks: VideoBack[]; videoBackPick: string } {
  let raw: any[] = Array.isArray(r.videoBacks) ? r.videoBacks : [];
  if (!raw.length)
    raw = [{ id: 'main', name: 'Main', kind: r.videoBack, color: r.videoBackColor, dim: r.videoDim, blur: r.videoBlur, shapes: [], use: 'match', moods: [], places: [] }];
  const list: VideoBack[] = [];
  for (const b of raw) {
    if (!b || typeof b !== 'object') continue;
    const id = str(b.id, 24).replace(/[^a-z0-9]/gi, '');
    if (!id || list.some((x) => x.id === id)) continue;
    const shapes: VideoShapeDef[] = [];
    for (const sh of Array.isArray(b.shapes) ? b.shapes : []) {
      const c = cleanShape(sh);
      if (c && !shapes.some((x) => x.id === c.id)) shapes.push(c);
    }
    list.push({
      id,
      name: str(b.name, 40).trim() || 'Background',
      kind: pick(b.kind, ['dark', 'color', 'picture', 'design'] as const, 'dark'),
      color: hexColor(b.color),
      fill: pick(b.fill, ['solid', 'linear', 'radial'] as const, 'solid'),
      stops: cleanStops(b.stops, '#2a1f3d'),
      dir: pick(b.dir, GRAD_DIRS, 'down'),
      dim: Math.round(num(b.dim, 0, 80, 40)),
      blur: Math.round(num(b.blur, 0, 20, 0)),
      shapes,
      use: b.use === 'hand' ? 'hand' : 'match',
      // An id no longer in the list matches nothing.
      moods: Array.isArray(b.moods) ? b.moods.map((m: any) => moodId(m)).filter((m: string, i: number, all: string[]) => m && all.indexOf(m) === i) : [],
      places: (Array.isArray(b.places) ? b.places : [])
        .map((w: any) => str(w, 40).replace(/[\u0000-\u001f]/g, ' ').trim().toLowerCase())
        .filter((w: string, i: number, all: string[]) => w && all.indexOf(w) === i),
    });
    const cues = STORY_CUE_IDS.filter((c) => Array.isArray(b.cues) && b.cues.indexOf(c) >= 0);
    if (cues.length) list[list.length - 1].cues = cues;
  }
  if (!list.length) list.push({ id: 'main', name: 'Main', kind: 'dark', color: '', fill: 'solid', stops: ['#2a1f3d'], dir: 'down', dim: 40, blur: 0, shapes: [], use: 'match', moods: [], places: [] });
  const want = String(r.videoBackPick == null ? '' : r.videoBackPick);
  return { videoBacks: list, videoBackPick: list.some((x) => x.id === want) ? want : list[0].id };
}

// Built-in ids are their original names, such as happy. An empty moodList means
// the built-in list, which the panel holds.
const moodId = (v: any) => str(v, 24).toLowerCase().replace(/[^a-z0-9-]/g, '');
// Names are unique, so the Director can name one.
function cleanSceneMoods(v: any): SceneMood[] {
  if (!Array.isArray(v)) return [];
  const out: SceneMood[] = [];
  const line = (x: any, n: number) => str(x, n).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const m of v) {
    const id = moodId(m && m.id);
    if (!id || out.some((x) => x.id === id)) continue;
    let name = line(m.name, 30) || 'Mood';
    for (let n = 2; out.some((x) => x.name.toLowerCase() === name.toLowerCase()); n++) name = (line(m.name, 26) || 'Mood') + ' ' + n;
    out.push({ id, name, about: line(m.about, Infinity), search: line(m.search, 80) });
  }
  return out;
}
// Animation places; ids are built-in ones.
const ANIM_PLACE_IDS = ['open', 'end', 'between', 'scene', 'sceneBack', 'pics', 'lines', 'words', 'title', 'captions', 'marks'];
// The same list as the panel's. Any other id, such as one saved by an older
// build, keeps the default.
const BUILT_IN_ANIM_IDS = ['fade', 'rise', 'drop', 'slide-l', 'slide-r', 'slide-t', 'slide-b', 'focus', 'wipe-l', 'wipe-r', 'wipe-t', 'wipe-b', 'grow', 'iris', 'type', 'words', 'none', 'thru-circle', 'thru-heart', 'thru-star', 'box', 'diamond', 'clock', 'wipe-angle', 'words-rise', 'letters-fall', 'blur-rise', 'slide-angle', 'split', 'slice', 'wobble', 'shuffle', 'lost', 'film', 'candle', 'strobe', 'lightning', 'camflash', 'glitchx', 'cursor', 'flick', 'drops', 'invert', 'shake'];
const animId = (v: any) => str(v, 24).replace(/[^a-z0-9-]/gi, '');
function cleanAnimPlaces(v: any): Settings['videoAnims'] {
  const out: Settings['videoAnims'] = {};
  if (!v || typeof v !== 'object') return out;
  for (const place of ANIM_PLACE_IDS) {
    const e = v[place];
    const id = animId(e && e.id);
    if (!id || BUILT_IN_ANIM_IDS.indexOf(id) < 0) continue;
    out[place] = { id, secs: Math.round(num(e.secs, 0, 10, 0.5) * 100) / 100, delay: Math.round(num(e.delay, 0, 10, 0) * 100) / 100 };
    if (e.strength != null && Number.isFinite(Number(e.strength))) (out[place] as any).strength = Math.round(num(e.strength, 0, 100, 60));
    if (e.speed != null && Number.isFinite(Number(e.speed))) (out[place] as any).speed = Math.round(num(e.speed, 0.25, 4, 1) * 100) / 100;
  }
  return out;
}
function cleanMoods(v: any): { id: string; name: string; words: string[] }[] {
  if (!Array.isArray(v)) return [];
  const out: { id: string; name: string; words: string[] }[] = [];
  for (const m of v) {
    const id = moodId(m && m.id);
    if (!id || out.some((x) => x.id === id)) continue;
    out.push({
      id,
      name: str(m.name, 30).replace(/[\u0000-\u001f]/g, ' ').trim() || 'Mood',
      words: (Array.isArray(m.words) ? m.words : [])
        .map((w: any) => str(w, 40).replace(/[\u0000-\u001f]/g, ' ').trim().toLowerCase())
        .filter((w: string, i: number, all: string[]) => w && all.indexOf(w) === i),
    });
  }
  return out;
}
const moodPicFile = (member: string, feeling: string) => 'cast-moods/' + member + '-' + feeling + '.json';
const memberId = (v: any) => str(v, 64).replace(/[^a-z0-9_-]/gi, '');


// A small data address image, at most 60 KB.
function cleanPicture(v: any): string {
  const t = typeof v === 'string' ? v : '';
  return t.length <= 60000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : '';
}

// At most 20 connections.
interface Tune {
  stability: number;
  similarity: number;
  style: number;
  speed: number;
  params: Record<string, number | string | boolean>;
}
function cleanTunes(v: any): Record<string, Tune> {
  const out: Record<string, Tune> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = str(k, 80);
    const e = v[k];
    if (!id || !e || typeof e !== 'object' || Array.isArray(e)) continue;
    out[id] = {
      stability: num(e.stability, 0, 1, 0.5),
      similarity: num(e.similarity, 0, 1, 0.75),
      style: num(e.style, 0, 1, 0),
      speed: num(e.speed, 0.5, 2, 1),
      params: cleanParams(e.params),
    };
  }
  return out;
}

function cleanVoices(v: any): Record<string, { voice: string; voiceName: string; voiceGender?: string; model: string }> {
  const out: Record<string, { voice: string; voiceName: string; voiceGender?: string; model: string }> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = str(k, 80);
    const e = v[k];
    if (!id || !e || typeof e !== 'object') continue;
    out[id] = { voice: str(e.voice, 120), voiceName: str(e.voiceName, 120), model: str(e.model, 120) };
    if (e.voice && /^(female|male|neutral)$/.test(String(e.voiceGender))) out[id].voiceGender = e.voiceGender;
  }
  return out;
}

// Moods with no voice are left out.
function cleanMoodVoices(v: any): Record<string, Record<string, { voice: string; voiceName: string }>> {
  const out: Record<string, Record<string, { voice: string; voiceName: string }>> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = str(k, 80);
    const byMood = v[k];
    if (!id || !byMood || typeof byMood !== 'object' || Array.isArray(byMood)) continue;
    const one: Record<string, { voice: string; voiceName: string }> = {};
    for (const mk of Object.keys(byMood)) {
      const mood = moodId(mk);
      const e = byMood[mk];
      if (!mood || !e || typeof e !== 'object') continue;
      const voice = str(e.voice, 120);
      if (voice) one[mood] = { voice, voiceName: str(e.voiceName, 120) };
    }
    if (Object.keys(one).length) out[id] = one;
  }
  return out;
}

// The panel has the same lists and box limits, so nothing is cut after typing.
const NOTE_MAX = 1000;
// The panel's box has the same limit.
const SAMPLE_MAX = 300;

const PARAM_SPEC: Record<string, { type: 'num' | 'text' | 'bool'; lo?: number; hi?: number; max?: number }> = {
  boost: { type: 'bool' },
  lang: { type: 'text', max: 12 },
  temperature: { type: 'num', lo: 0, hi: 2 },
  top_p: { type: 'num', lo: 0, hi: 1 },
  normalize: { type: 'bool' },
  direction: { type: 'text', max: 300 },
  style_base: { type: 'text', max: 300 },
  exaggeration: { type: 'num', lo: 0.25, hi: 2 },
  cfg_weight: { type: 'num', lo: 0, hi: 1 },
  seed: { type: 'num', lo: 0, hi: 2147483647 },
  // Fish Audio ranges. Volume is dB on Fish Audio and a multiplier on Cartesia,
  // so it takes the wider range.
  repetition: { type: 'num', lo: 1, hi: 2 },
  volume: { type: 'num', lo: -20, hi: 20 },
  readNumbers: { type: 'bool' },
  qualityGuard: { type: 'bool' },
  context: { type: 'bool' },
  chunk: { type: 'num', lo: 100, hi: 300 },
  minChunk: { type: 'num', lo: 0, hi: 100 },
  maxTokens: { type: 'num', lo: 1, hi: 4096 },
  earlyStop: { type: 'num', lo: 0, hi: 1 },
  dictId: { type: 'text', max: 128 },
  dictVersion: { type: 'text', max: 128 },
};
function cleanParams(v: any): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(PARAM_SPEC)) {
    if (!(k in v)) continue;
    const spec = PARAM_SPEC[k];
    const x = v[k];
    if (spec.type === 'bool' && typeof x === 'boolean') out[k] = x;
    else if (spec.type === 'num' && typeof x === 'number' && Number.isFinite(x)) out[k] = Math.min(spec.hi as number, Math.max(spec.lo as number, x));
    else if (spec.type === 'text' && typeof x === 'string') {
      const t = x.replace(/[\u0000-\u001f\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, spec.max);
      if (t) out[k] = t;
    }
  }
  return out;
}

// http(s), host, optional port and path, with no trailing slash; a pasted /v1
// is removed.
function cleanServer(v: any): string {
  const t = str(v, 200).trim().replace(/\/+$/, '').replace(/\/v1$/i, '');
  return /^https?:\/\/[a-z0-9.\-\[\]:]+(\/[\w.\-\/]*)?$/i.test(t) ? t : '';
}

function cleanMember(m: any): CastMember | null {
  if (!m || typeof m !== 'object') return null;
  const name = str(m.name, 80).trim();
  // A name may be empty while being retyped; the person is kept by id.
  if (!name && !str(m.id, 64)) return null;
  const base = narrator();
  const backFrom = num(m.backFrom, 0, Number.MAX_SAFE_INTEGER, 0);
  return Object.assign({
    id: str(m.id, 64) || newId(),
    name: name,
    copyName: str(m.copyName, 80).trim(),
    display: str(m.display, 60).trim(),
    kind: pick(m.kind, ['narrator', 'character', 'persona', 'npc'] as const, 'character'),
    addedBy: pick(m.addedBy, ['you', 'chat', 'ai', 'found'] as const, 'you'),
    aliases: Array.isArray(m.aliases)
      ? m.aliases.map((a: any) => str(a, 80).trim()).filter(Boolean)
      : [],
    voice: str(m.voice, 80),
    voiceName: str(m.voiceName, 120),
    model: str(m.model, 64),
    connection: str(m.connection, 80),
    voices: cleanVoices(m.voices),
    moodVoices: cleanMoodVoices(m.moodVoices),
    group: str(m.group, 64),
    picture: cleanPicture(m.picture),
    moodPics: Array.isArray(m.moodPics)
      ? m.moodPics.map((x: any) => moodId(x)).filter((x: string, i: number, all: string[]) => x && all.indexOf(x) === i)
      : [],
    videoPic: bool(m.videoPic, true),
    stability: num(m.stability, 0, 1, base.stability),
    similarity: num(m.similarity, 0, 1, base.similarity),
    style: num(m.style, 0, 1, base.style),
    // ElevenLabs takes 0.7 to 1.2, which the panel's slider enforces.
    speed: num(m.speed, 0.5, 2, base.speed),
    params: cleanParams(m.params),
    tunes: cleanTunes(m.tunes),
    note: str(m.note, NOTE_MAX),
    sayAs: str(m.sayAs, Infinity),
    sample: str(m.sample, SAMPLE_MAX),
    gender: pick(m.gender, ['female', 'male', 'nonbinary', 'unknown'] as const, 'unknown'),
    muted: bool(m.muted, false),
  }, backFrom ? { backFrom } : {});
}

// Storage and panel input is checked field by field, so older or hand-edited
// files load. A file never carries the sound library or the key; keys belong in
// secure storage.
const TRANSFER_PARTS = ['settings', 'prompt', 'cast', 'chats', 'files'];

// "inherit" sends nothing.
const EFFORTS = ['auto', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;

function reasoningFor(s: Settings): any {
  if (s.thinkingMode === 'off') return { source: 'off' };
  if (s.thinkingMode === 'custom') return { source: 'custom', effort: s.thinkingEffort };
  return null;
}

// Same list and bounds as Auto Refine. Blank is not sent; out-of-range values
// are clamped.
const SAMPLERS: Array<{ id: string; min: number; max: number; whole?: boolean }> = [
  { id: 'temperature', min: 0, max: 2 },
  { id: 'top_p', min: 0, max: 1 },
  { id: 'top_k', min: 0, max: 500, whole: true },
  { id: 'min_p', min: 0, max: 1 },
  { id: 'max_tokens', min: 1, max: 200000, whole: true },
  { id: 'max_context', min: 512, max: 2000000, whole: true },
  { id: 'frequency_penalty', min: -2, max: 2 },
  { id: 'presence_penalty', min: -2, max: 2 },
  { id: 'repetition_penalty', min: 0, max: 2 },
];

function cleanSamplerInput(raw: any): Record<string, number | ''> {
  const out: Record<string, number | ''> = {};
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  for (const sp of SAMPLERS) {
    const v = src[sp.id];
    if (v === '' || v == null) continue;
    let n = Number(v);
    if (!Number.isFinite(n)) continue;
    n = Math.min(sp.max, Math.max(sp.min, n));
    out[sp.id] = sp.whole ? Math.round(n) : n;
  }
  return out;
}
const RESET_PARTS = ['settings', 'prompt', 'cast', 'chats', 'sounds', 'audio', 'key'];
const KEEP_AUDIO_CHOICES = [0, 50, 100, 250, 500];

// The Director's prompt and where it is sent, not notes or questions.
interface DirectorBody {
  prompt: string;
  promptRole: string;
  promptPlace: string;
}
interface DirectorPreset {
  name: string;
  // The name is kept so a preset whose connection is gone can say which one it
  // wanted.
  connection: string;
  connectionName: string;
  body: DirectorBody;
}
function cleanDirectorBody(b: any): DirectorBody {
  const r = b && typeof b === 'object' ? b : {};
  return {
    prompt: str(r.prompt, Infinity),
    promptRole: pick(r.promptRole, ['system', 'user', 'assistant'] as const, 'system'),
    promptPlace: pick(r.promptPlace, ['first', 'after_message'] as const, 'first'),
  };
}
// Names are unique; empty names are dropped.
function cleanDirectorPresets(v: any): DirectorPreset[] {
  const out: DirectorPreset[] = [];
  for (const x of Array.isArray(v) ? v : []) {
    if (!x || typeof x !== 'object') continue;
    const name = str(x.name, 200).trim();
    if (!name || out.some((p) => p.name === name)) continue;
    out.push({ name, connection: str(x.connection, 80), connectionName: str(x.connectionName, 200), body: cleanDirectorBody(x.body) });
  }
  return out;
}
function cleanNotes(v: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object') return out;
  for (const k of ['refused', 'empty', 'shape', 'changed']) if (typeof v[k] === 'string') out[k] = v[k];
  return out;
}

// {n} is the line number. Editable in the Director tab, with a way back.
const DECISION_QUESTIONS: Record<string, string> = {
  who: 'In `passage`, who says the quoted line #{n}? Use the narration around it and the flow of the conversation.',
  sound: 'Line #{n} of `passage` describes a sound a listener in the scene would hear, such as an object being moved, set down or broken, a door, footsteps, weather, or bodies moving.',
};

function cleanQuestions(v: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(DECISION_QUESTIONS)) if (typeof v[k] === 'string' && v[k].trim()) out[k] = v[k];
  return out;
}

function question(s: Settings, k: string, n: number): string {
  const own = s.decisionQuestions && s.decisionQuestions[k] ? s.decisionQuestions[k] : '';
  const text = own || DECISION_QUESTIONS[k] || '';
  return text.indexOf('{n}') >= 0 ? text.split('{n}').join(String(n)) : text + ' (line #' + n + ')';
}

const LOG_KIND_IDS = ['play', 'director', 'decision', 'cast', 'sound', 'setting', 'problem'];
function cleanLogShow(v: any): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of LOG_KIND_IDS) if (v[k] === false) out[k] = false;
  return out;
}

function cleanEngineChoices(v: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = str(k, 80);
    if (id && ENGINE_IDS.indexOf(v[k]) >= 0) out[id] = v[k];
  }
  return out;
}

// Only browser-playable formats, as the panel lists.
const ELEVEN_FORMAT_IDS = [
  'mp3_44100_128', 'mp3_44100_192', 'mp3_44100_96', 'mp3_44100_64', 'mp3_44100_32', 'mp3_24000_48', 'mp3_22050_32',
  'wav_48000', 'wav_44100', 'wav_32000', 'wav_24000', 'wav_22050', 'wav_16000',
];
function cleanElevenFormats(v: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = str(k, 80);
    if (id && ELEVEN_FORMAT_IDS.indexOf(v[k]) >= 0) out[id] = v[k];
  }
  return out;
}

function cleanConnModels(v: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const id = str(k, 80);
    const model = typeof v[k] === 'string' ? v[k].trim().slice(0, 120) : '';
    if (id && model) out[id] = model;
  }
  return out;
}

function cleanEngineNotes(v: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of ENGINE_IDS) if (typeof v[k] === 'string') out[k] = v[k];
  return out;
}

function cleanChatsOff(v: any): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const id = str(x, 200).trim();
    if (id && out.indexOf(id) < 0) out.push(id);
  }
  return out;
}

// 300 characters, the most a frame shows. An empty note is kept, as it may be
// mid-typing.
function cleanNotesList(v: any): Settings['videoNotes'] {
  if (!Array.isArray(v)) return [];
  return v.filter((n: any) => n && typeof n === 'object').map((n: any) => ({
    text: str(n.text, 300),
    when: pick(n.when, ['all', 'start', 'end', 'from'] as const, 'all'),
    from: Math.round(num(n.from, 0, 3600, 0) * 10) / 10,
    secs: Math.round(num(n.secs, 0.5, 600, 4) * 10) / 10,
    place: pick(n.place, ['top', 'bottom'] as const, 'bottom'),
  }));
}

// At most 50 folders, names to 60 characters.
function cleanSavedFolders(v: any): Settings['savedFolders'] {
  if (!Array.isArray(v)) return [];
  const out: Settings['savedFolders'] = [];
  for (const f of v) {
    const id = str(f && f.id, 40).replace(/[^a-z0-9_-]/gi, '');
    const name = str(f && f.name, 60).trim();
    if (id && name && !out.some((x) => x.id === id)) out.push({ id, name, open: !(f && f.open === false) });
  }
  return out;
}

// How a video looks, not names, pictures or notes.
const LOOK_KEYS = [
  'videoShape', 'videoFont', 'videoSize', 'videoInk', 'videoCaptionInk', 'videoWords', 'videoPlace', 'videoQuotes', 'videoPicShape', 'videoPicSize',
  'videoNameColor', 'videoNameFont', 'videoNameSize', 'videoPicRing', 'videoPicRingWidth', 'videoPicMove', 'videoTwo', 'videoMoodPics',
  'videoByline', 'videoBylineInk', 'videoBylineFont', 'videoBylineFill', 'videoBylineStops', 'videoBylineDir',
  'videoTitleInk', 'videoTitleFill', 'videoTitleStops', 'videoTitleDir', 'videoTitleStyle', 'videoTitlePlace', 'videoTitleAlign', 'videoTitleX', 'videoTitleY', 'videoWordsX', 'videoWordsY', 'videoPicX', 'videoPicY', 'videoRingFill', 'videoRingStops', 'videoRingDir',
  'videoBylineShadow', 'videoBylineShadowInk', 'videoBylineShadowDark', 'videoBylineShadowSoft', 'videoBylineShadowFar', 'videoMarks', 'videoStickers',
  'videoWordFill', 'videoWordStops', 'videoWordDir', 'videoNameFill', 'videoNameStops', 'videoNameDir', 'videoCapFill', 'videoCapStops', 'videoCapDir',
  'videoWordShadow', 'videoWordShadowInk', 'videoWordShadowDark', 'videoWordShadowSoft', 'videoWordShadowFar',
  'videoBox', 'videoBoxColor', 'videoBoxClear', 'videoBoxRound', 'videoBoxWidth', 'videoOwnColors', 'videoKindColors', 'videoBackRules', 'videoQuiet', 'videoQuietStrength',
  'videoNameShadow', 'videoNameShadowInk', 'videoNameShadowDark', 'videoNameShadowSoft', 'videoNameShadowFar', 'videoEdges', 'videoEdgeColor', 'videoMove', 'videoMoveSecs',
  'videoTitleOn', 'videoFadeIn', 'videoFadeOut', 'videoOpenFrom', 'videoEndTo', 'videoCaptions', 'videoAnims',
];
function cleanLooks(v: any): Settings['videoLooks'] {
  if (!Array.isArray(v)) return [];
  const out: Settings['videoLooks'] = [];
  for (const l of v) {
    const id = str(l && l.id, 40).replace(/[^a-z0-9_-]/gi, '');
    const name = str(l && l.name, 60).trim();
    if (!id || !name || out.some((x) => x.id === id) || !l.look || typeof l.look !== 'object') continue;
    const clean: any = cleanSettings(Object.assign({}, l.look, { videoLooks: [] }));
    const look: Record<string, any> = {};
    for (const k of LOOK_KEYS) look[k] = clean[k];
    // A look saved with four background settings becomes one background.
    const raw = l.look.videoBack1 && typeof l.look.videoBack1 === 'object' ? { videoBacks: [l.look.videoBack1], videoBackPick: l.look.videoBack1.id } : l.look;
    const backs = cleanBacks(raw);
    look.videoBack1 = backs.videoBacks.find((b) => b.id === backs.videoBackPick) || backs.videoBacks[0];
    out.push({ id, name, look });
  }
  return out;
}

function partList(v: any, allowed: string[], dflt: string[]): string[] {
  if (!Array.isArray(v)) return dflt.slice();
  return allowed.filter((p) => v.indexOf(p) >= 0);
}

// Whole numbers no larger than the lesson's question count.
function cleanLessonMarks(v: any): Record<string, { right: number; of: number }> {
  const out: Record<string, { right: number; of: number }> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v)) {
    const m = v[k];
    if (!/^[a-z]{1,24}$/.test(k) || !m || typeof m !== 'object') continue;
    const of = Math.floor(Number(m.of));
    const right = Math.floor(Number(m.right));
    if (!(of >= 1 && of <= 50) || !(right >= 0 && right <= of)) continue;
    out[k] = { right, of };
  }
  return out;
}
function cleanSettings(raw: any): Settings {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_SETTINGS;
  const cast: CastMember[] = [];
  const seen: Record<string, boolean> = {};
  if (Array.isArray(r.cast)) {
    for (const m of r.cast) {
      const c = cleanMember(m);
      if (!c || seen[c.id]) continue;
      seen[c.id] = true;
      cast.push(c);
    }
  }
  if (!cast.some((c) => c.kind === 'narrator')) cast.unshift(narrator());
  const castRemoved: RemovedMember[] = [];
  for (const m of Array.isArray(r.castRemoved) ? r.castRemoved : []) {
    const c = cleanMember(m);
    if (!c || c.kind === 'narrator' || seen[c.id]) continue;
    seen[c.id] = true;
    delete c.backFrom;
    castRemoved.push(Object.assign(c, { removedAt: num(m.removedAt, 0, Number.MAX_SAFE_INTEGER, 0), place: Math.floor(num(m.place, 0, 100000, 0)) }));
  }
  const groups: CastGroup[] = [];
  if (Array.isArray(r.groups)) {
    for (const f of r.groups) {
      const id = str(f && f.id, 64);
      const name = str(f && f.name, 60).trim();
      if (!id || !name || groups.some((x) => x.id === id)) continue;
      groups.push({ id, name, open: bool(f.open, true) });
    }
  }
  // A person in a group that is gone is in no group.
  for (const c of [...cast, ...castRemoved]) if (c.group && !groups.some((f) => f.id === c.group)) c.group = '';
  return {
    enabled: bool(r.enabled, d.enabled),
    ttsConnection: str(r.ttsConnection, 80),
    autoplay: bool(r.autoplay, d.autoplay),
    prepareAhead: bool(r.prepareAhead, d.prepareAhead),
    readOwnMessages: bool(r.readOwnMessages, d.readOwnMessages),
    narration: pick(r.narration, ['read', 'sounds', 'skip'] as const, d.narration),
    joinNarration: bool(r.joinNarration, d.joinNarration),
    readForOthers: bool(r.readForOthers, d.readForOthers),
    saveAudio: bool(r.saveAudio, d.saveAudio),
    evenVoices: bool(r.evenVoices, d.evenVoices),
    voiceVolume: num(r.voiceVolume, 0, 1, d.voiceVolume),
    voiceSpeed: num(r.voiceSpeed, 0.5, 2, d.voiceSpeed),
    soundVolume: num(r.soundVolume, 0, 1, d.soundVolume),
    reduceMotion: bool(r.reduceMotion, d.reduceMotion),
    showHelp: bool(r.showHelp, d.showHelp),
    directorOn: bool(r.directorOn, d.directorOn),
    directorConnection: str(r.directorConnection, 80),
    backupOn: bool(r.backupOn, d.backupOn),
    backupConnection: str(r.backupConnection, 80),
    backupOwnSamplers: bool(r.backupOwnSamplers, d.backupOwnSamplers),
    backupSamplers: cleanSamplerInput(r.backupSamplers),
    strength: pick(r.strength, ['subtle', 'natural', 'dramatic'] as const, d.strength),
    tagsOn: bool(r.tagsOn, d.tagsOn),
    breathsOn: bool(r.breathsOn, d.breathsOn),
    whispersOn: bool(r.whispersOn, d.whispersOn),
    soundsOn: bool(r.soundsOn, d.soundsOn),
    soundStyle: pick(r.soundStyle, ['voice', 'effects', 'both'] as const, d.soundStyle),
    intimateOn: bool(r.intimateOn, d.intimateOn),
    findSpeakers: bool(r.findSpeakers, d.findSpeakers),
    bigMoments: bool(r.bigMoments, d.bigMoments),
    prompt: str(r.prompt, Infinity),
    decisionsOn: bool(r.decisionsOn, d.decisionsOn),
    decisionConnection: str(r.decisionConnection, 80),
    decisionSure: Math.round(num(r.decisionSure, 10, 95, d.decisionSure)),
    decisionSureOwn: Math.round(num(r.decisionSureOwn, 10, 95, d.decisionSureOwn)),
    makeSounds: bool(r.makeSounds, d.makeSounds),
    soundFrom: pick(r.soundFrom, ['both', 'freesound', 'eleven'] as const, d.soundFrom),
    freesoundLicense: pick(r.freesoundLicense, ['any', 'free', 'cc0'] as const, d.freesoundLicense),
    musicOn: bool(r.musicOn, d.musicOn),
    musicVolume: num(r.musicVolume, 0, 1, d.musicVolume),
    musicDip: bool(r.musicDip, d.musicDip),
    musicFrom: pick(r.musicFrom, ['library', 'both'] as const, d.musicFrom),
    musicGap: Math.round(num(r.musicGap, 0, 600, d.musicGap)),
    ambienceOn: bool(r.ambienceOn, d.ambienceOn),
    ambienceVolume: num(r.ambienceVolume, 0, 1, d.ambienceVolume),
    ambienceDip: bool(r.ambienceDip, d.ambienceDip),
    ambienceFrom: pick(r.ambienceFrom, ['library', 'both'] as const, d.ambienceFrom),
    sayAs: str(r.sayAs, Infinity),
    soundSeconds: num(r.soundSeconds, 0, 30, d.soundSeconds),
    autoplayDelay: num(r.autoplayDelay, 0, 30, d.autoplayDelay),
    // Kept as typed. thinkTagList reads up to 20 names, as in Auto Retry and
    // Auto Refine; lines are not counted here since one may hold several.
    extraThinkTags: Array.isArray(r.extraThinkTags) ? r.extraThinkTags.map((x: any) => String(x == null ? '' : x).trim()).filter(Boolean) : [],
    engines: cleanEngineChoices(r.engines),
    elevenFormats: cleanElevenFormats(r.elevenFormats),
    connModels: cleanConnModels(r.connModels),
    modelRuns: cleanEngineChoices(r.modelRuns),
    engineNotes: cleanEngineNotes(r.engineNotes),
    logShow: cleanLogShow(r.logShow),
    builtInSeen: str(r.builtInSeen, 40).replace(/[^a-z0-9]/g, ''),
    movedSeen: str(r.movedSeen, 2000).replace(/[^a-zA-Z0-9: ]/g, ''),
    stagingSeen: r.stagingSeen === true,
    templatesSeen: str(r.templatesSeen, 40).replace(/[^a-z0-9]/gi, ''),
    promptRole: pick(r.promptRole, ['system', 'user', 'assistant'] as const, 'system'),
    engineNoteRole: pick(r.engineNoteRole, ['rules', 'system', 'user', 'assistant'] as const, 'rules'),
    askNoteRole: pick(r.askNoteRole, ['system', 'user', 'assistant'] as const, 'user'),
    promptPlace: pick(r.promptPlace, ['first', 'after_message'] as const, 'first'),
    engineNotePlace: pick(r.engineNotePlace, ['after_prompt', 'before_prompt', 'after_message'] as const, 'after_prompt'),
    askNotePlace: pick(r.askNotePlace, ['last', 'before_message', 'first'] as const, 'last'),
    decisionQuestions: cleanQuestions(r.decisionQuestions),
    soundCheck: bool(r.soundCheck, d.soundCheck),
    skipOn: bool(r.skipOn, d.skipOn),
    emojisOn: bool(r.emojisOn, d.emojisOn),
    quotedWords: bool(r.quotedWords, d.quotedWords),
    ownFaces: str(r.ownFaces, Infinity),
    skipPatterns: str(r.skipPatterns, Infinity),
    speechMarks: pick(r.speechMarks, ['auto', 'single'] as const, 'auto'),
    asterisks: pick(r.asterisks, ['narration', 'thought', 'skip'] as const, 'narration'),
    parens: pick(r.parens, ['narration', 'thought', 'skip'] as const, 'narration'),
    backticks: pick(r.backticks, ['skip', 'narration', 'speech'] as const, 'skip'),
    oocRead: pick(r.oocRead, ['narration', 'voice', 'skip'] as const, 'narration'),
    // 'voice' is the old name of 'speech'.
    boxRead: pick(r.boxRead === 'voice' ? 'speech' : r.boxRead, ['narration', 'speech', 'skip'] as const, 'narration'),
    // speechRead and speechMarks "plain" are old names, moved to Quoted text
    // and Undecorated text.
    quotedText: pick(r.quotedText !== undefined ? r.quotedText : r.speechRead === 'skip' ? 'skip' : undefined, ['speech', 'narration', 'skip'] as const, 'speech'),
    plainText: pick(r.plainText !== undefined ? r.plainText : r.speechMarks === 'plain' ? 'speech' : undefined, ['narration', 'speech', 'skip'] as const, 'narration'),
    keepAudio: KEEP_AUDIO_CHOICES.indexOf(Number(r.keepAudio)) >= 0 ? Number(r.keepAudio) : d.keepAudio,
    thinkingMode: pick(r.thinkingMode, ['off', 'inherit', 'custom'] as const, 'off'),
    thinkingEffort: pick(r.thinkingEffort, EFFORTS, 'low'),
    samplers: cleanSamplerInput(r.samplers),
    timeoutSecs: Math.round(num(r.timeoutSecs, 0, 3600, d.timeoutSecs)),
    waitFit: bool(r.waitFit, d.waitFit),
    costIn: num(r.costIn, 0, 10000, d.costIn),
    costOut: num(r.costOut, 0, 10000, d.costOut),
    voicePrice: num(r.voicePrice, 0, 10000, d.voicePrice),
    rateWaits: Math.round(num(r.rateWaits, 0, 5, d.rateWaits)),
    askNote: bool(r.askNote, d.askNote),
    askNotes: cleanNotes(r.askNotes),
    directorPresets: cleanDirectorPresets(r.directorPresets),
    directorPreset: str(r.directorPreset, 200),
    applauseOn: bool(r.applauseOn, d.applauseOn),
    applauseForAi: bool(r.applauseForAi, d.applauseForAi),
    applauseForUser: bool(r.applauseForUser, d.applauseForUser),
    applauseWhen: pick(r.applauseWhen, ['message', 'big'] as const, 'message'),
    applauseSound: str(r.applauseSound, 64).replace(/[^a-z0-9_-]/gi, ''),
    applauseSeconds: num(r.applauseSeconds, 1, 15, d.applauseSeconds),
    applauseVolume: num(r.applauseVolume, 0, 1, d.applauseVolume),
    extrasMenu: bool(r.extrasMenu, d.extrasMenu),
    studioSounds: bool(r.studioSounds, d.studioSounds),
    studioMusic: bool(r.studioMusic, d.studioMusic),
    studioGap: Math.round(num(r.studioGap, 0, 3, d.studioGap) * 10) / 10,
    studioAsHeard: bool(r.studioAsHeard, d.studioAsHeard),
    studioLoud: bool(r.studioLoud, d.studioLoud),
    studioKeys: bool(r.studioKeys, d.studioKeys),
    studioSnap: bool(r.studioSnap, d.studioSnap),
    studioKeepShape: bool(r.studioKeepShape, d.studioKeepShape),
    studioLockAll: bool(r.studioLockAll, d.studioLockAll),
    studioLockLine: bool(r.studioLockLine, d.studioLockLine),
    audioSplit: pick(r.audioSplit, ['one', 'parts'] as const, d.audioSplit),
    videoShape: pick(r.videoShape, ['wide', 'tall', 'square'] as const, d.videoShape),
    videoFont: fontChoice(r.videoFont, 'book'),
    videoSize: Math.round(num(r.videoSize, 60, 160, d.videoSize)),
    videoInk: hexColor(r.videoInk),
    videoCaptionInk: hexColor(r.videoCaptionInk),
    videoWords: pick(r.videoWords, ['light', 'appear', 'fade', 'blur', 'all'] as const, d.videoWords),
    videoPlace: pick(r.videoPlace, ['middle', 'lower'] as const, d.videoPlace),
    videoQuotes: bool(r.videoQuotes, d.videoQuotes),
    videoNames: bool(r.videoNames, d.videoNames),
    videoPics: bool(r.videoPics, d.videoPics),
    videoPicShape: pick(r.videoPicShape, ['circle', 'rounded', 'square', 'arch'] as const, d.videoPicShape),
    videoPicSize: Math.round(num(r.videoPicSize, 60, 300, d.videoPicSize)),
    videoNameColor: pick(r.videoNameColor, ['kind', 'words'] as const, d.videoNameColor),
    videoNameFont: r.videoNameFont === '' ? '' : fontChoice(r.videoNameFont, ''),
    videoNameSize: Math.round(num(r.videoNameSize, 60, 160, d.videoNameSize)),
    videoPicRing: bool(r.videoPicRing, d.videoPicRing),
    videoPicRingWidth: Math.round(num(r.videoPicRingWidth, 1, 20, d.videoPicRingWidth)),
    videoPicMove: bool(r.videoPicMove, d.videoPicMove),
    videoTwo: bool(r.videoTwo, d.videoTwo),
    videoMoodPics: bool(r.videoMoodPics, d.videoMoodPics),
    moodList: cleanMoods(r.moodList),
    sceneMoodList: cleanSceneMoods(r.sceneMoodList),
    videoAnims: cleanAnimPlaces(r.videoAnims),
    videoFlashOn: r.videoFlashOn === true,
    videoByline: str(r.videoByline, 80).replace(/[\u0000-\u001f]/g, ' ').trim(),
    videoBylineInk: hexColor(r.videoBylineInk),
    videoTitleInk: hexColor(r.videoTitleInk),
    videoTitleFill: pick(r.videoTitleFill, ['solid', 'linear', 'radial'] as const, 'solid'),
    videoTitleStops: cleanStops(r.videoTitleStops, '#f2b880'),
    videoTitleDir: pick(r.videoTitleDir, GRAD_DIRS, 'right'),
    videoTitleStyle: pick(r.videoTitleStyle, ['line', 'sides', 'both', 'box', 'frame', 'none'] as const, 'line'),
    videoTitlePlace: pick(r.videoTitlePlace, ['top', 'middle', 'bottom'] as const, 'middle'),
    videoTitleAlign: pick(r.videoTitleAlign, ['left', 'center', 'right'] as const, 'center'),
    videoTitleX: Math.round(num(r.videoTitleX, -45, 45, 0)),
    videoTitleY: Math.round(num(r.videoTitleY, -45, 45, 0)),
    videoWordsX: Math.round(num(r.videoWordsX, -45, 45, 0)),
    videoWordsY: Math.round(num(r.videoWordsY, -45, 45, 0)),
    videoPicX: Math.round(num(r.videoPicX, -45, 45, 0)),
    videoPicY: Math.round(num(r.videoPicY, -45, 45, 0)),
    videoRingFill: pick(r.videoRingFill, ['solid', 'linear', 'radial'] as const, 'solid'),
    videoRingStops: cleanStops(r.videoRingStops, '#f2b880'),
    videoRingDir: pick(r.videoRingDir, GRAD_DIRS, 'right'),
    videoBylineFont: r.videoBylineFont === '' ? '' : fontChoice(r.videoBylineFont, ''),
    videoBylineFill: pick(r.videoBylineFill, ['solid', 'linear', 'radial'] as const, 'solid'),
    videoBylineStops: cleanStops(r.videoBylineStops, '#f2b880'),
    videoBylineDir: pick(r.videoBylineDir, GRAD_DIRS, 'right'),
    videoBylineShadow: bool(r.videoBylineShadow, d.videoBylineShadow),
    videoBylineShadowInk: hexColor(r.videoBylineShadowInk),
    videoBylineShadowDark: Math.round(num(r.videoBylineShadowDark, 0, 100, d.videoBylineShadowDark)),
    videoBylineShadowSoft: Math.round(num(r.videoBylineShadowSoft, 0, 40, d.videoBylineShadowSoft)),
    videoBylineShadowFar: Math.round(num(r.videoBylineShadowFar, 0, 20, d.videoBylineShadowFar)),
    videoMarks: cleanMarks(r.videoMarks),
    videoStickers: cleanStickers(r.videoStickers),
    videoWordFill: pick(r.videoWordFill, ['solid', 'linear', 'radial'] as const, 'solid'),
    videoWordStops: cleanStops(r.videoWordStops, '#f2b880'),
    videoWordDir: pick(r.videoWordDir, GRAD_DIRS, 'down'),
    videoNameFill: pick(r.videoNameFill, ['solid', 'linear', 'radial'] as const, 'solid'),
    videoNameStops: cleanStops(r.videoNameStops, '#f2b880'),
    videoNameDir: pick(r.videoNameDir, GRAD_DIRS, 'right'),
    videoCapFill: pick(r.videoCapFill, ['solid', 'linear', 'radial'] as const, 'solid'),
    videoCapStops: cleanStops(r.videoCapStops, '#f2b880'),
    videoCapDir: pick(r.videoCapDir, GRAD_DIRS, 'right'),
    videoWordShadow: bool(r.videoWordShadow, d.videoWordShadow),
    videoWordShadowInk: hexColor(r.videoWordShadowInk),
    videoWordShadowDark: Math.round(num(r.videoWordShadowDark, 0, 100, d.videoWordShadowDark)),
    videoWordShadowSoft: Math.round(num(r.videoWordShadowSoft, 0, 40, d.videoWordShadowSoft)),
    videoWordShadowFar: Math.round(num(r.videoWordShadowFar, 0, 20, d.videoWordShadowFar)),
    videoBox: bool(r.videoBox, d.videoBox),
    videoOwnColors: bool(r.videoOwnColors, d.videoOwnColors),
    videoBackRules: bool(r.videoBackRules, d.videoBackRules),
    videoWeather: bool(r.videoWeather, d.videoWeather),
    videoQuiet: pick(r.videoQuiet, ['fade', 'darken', 'smaller', 'none'] as const, d.videoQuiet),
    videoQuietStrength: Math.round(num(r.videoQuietStrength, 0, 90, d.videoQuietStrength)),
    videoKindColors: cleanColorMap(r.videoKindColors, (k) => (['narrator', 'character', 'persona', 'npc'].indexOf(k) >= 0 ? k : '')),
    videoPersonColors: cleanColorMap(r.videoPersonColors, (k) => str(k, 40).replace(/[^a-z0-9_-]/gi, '')),
    videoBoxColor: hexColor(r.videoBoxColor) || d.videoBoxColor,
    videoBoxClear: Math.round(num(r.videoBoxClear, 0, 90, d.videoBoxClear)),
    videoBoxRound: Math.round(num(r.videoBoxRound, 0, 60, d.videoBoxRound)),
    videoBoxWidth: pick(r.videoBoxWidth, ['fit', 'wide'] as const, d.videoBoxWidth),
    videoNameShadow: bool(r.videoNameShadow, d.videoNameShadow),
    videoNameShadowInk: hexColor(r.videoNameShadowInk),
    videoNameShadowDark: Math.round(num(r.videoNameShadowDark, 0, 100, d.videoNameShadowDark)),
    videoNameShadowSoft: Math.round(num(r.videoNameShadowSoft, 0, 40, d.videoNameShadowSoft)),
    videoNameShadowFar: Math.round(num(r.videoNameShadowFar, 0, 20, d.videoNameShadowFar)),
    mpShadow: bool(r.mpShadow, d.mpShadow),
    mpShadowInk: hexColor(r.mpShadowInk),
    mpShadowDark: Math.round(num(r.mpShadowDark, 0, 100, d.mpShadowDark)),
    mpShadowSoft: Math.round(num(r.mpShadowSoft, 0, 40, d.mpShadowSoft)),
    ...cleanBacks(r),
    videoEdges: Math.round(num(r.videoEdges, 0, 100, d.videoEdges)),
    videoEdgeColor: hexColor(r.videoEdgeColor),
    videoMove: pick(r.videoMove, ['rise', 'fade', 'dissolve', 'black', 'slide', 'wipe', 'focus', 'zoom', 'drop', 'scroll', 'circle', 'cut'] as const, 'rise'),
    videoMoveSecs: Math.round(num(r.videoMoveSecs, 0.1, 2, d.videoMoveSecs) * 10) / 10,
    videoTitleOn: bool(r.videoTitleOn, d.videoTitleOn),
    videoTitleText: str(r.videoTitleText, 120).trim(),
    videoFadeIn: Math.round(num(r.videoFadeIn, 0, 5, d.videoFadeIn) * 10) / 10,
    videoFadeOut: Math.round(num(r.videoFadeOut, 0, 5, d.videoFadeOut) * 10) / 10,
    videoOpenFrom: pick(r.videoOpenFrom, ['back', 'shade', 'black'] as const, d.videoOpenFrom),
    videoEndTo: pick(r.videoEndTo, ['back', 'shade', 'black'] as const, d.videoEndTo),
    videoCaptions: bool(r.videoCaptions, d.videoCaptions),
    videoNotes: cleanNotesList(r.videoNotes),
    savedFolders: cleanSavedFolders(r.savedFolders),
    projectFolders: cleanSavedFolders(r.projectFolders),
    savedSort: pick(r.savedSort, ['new', 'old', 'az'] as const, 'new'),
    videoLooks: cleanLooks(r.videoLooks),
    censorOn: bool(r.censorOn, d.censorOn),
    censorWords: str(r.censorWords, 4000),
    censorCover: pick(r.censorCover, ['bar', 'blur', 'pixels'] as const, d.censorCover),
    censorBleep: bool(r.censorBleep, d.censorBleep),
    chatHighlight: bool(r.chatHighlight, d.chatHighlight),
    followWord: bool(r.followWord, d.followWord),
    expressionsFollow: bool(r.expressionsFollow, d.expressionsFollow),
    wordColor: hexColor(r.wordColor),
    colorNarrator: hexColor(r.colorNarrator),
    colorCharacter: hexColor(r.colorCharacter),
    colorPersona: hexColor(r.colorPersona),
    colorNpc: hexColor(r.colorNpc),
    colorSound: hexColor(r.colorSound),
    colorTag: hexColor(r.colorTag),
    wordStrength: Math.round(num(r.wordStrength, 10, 80, d.wordStrength)),
    playerAccent: hexColor(r.playerAccent),
    playerBack: hexColor(r.playerBack),
    playerInk: hexColor(r.playerInk),
    chatterboxUrl: cleanServer(r.chatterboxUrl),
    panelPattern: pick(r.panelPattern, ['', 'diamonds', 'stripes', 'dots', 'hearts', 'stars'] as const, ''),
    studioPattern: pick(r.studioPattern, ['', 'panel', 'diamonds', 'stripes', 'dots', 'hearts', 'stars'] as const, ''),
    studioPatternStrength: Math.round(num(r.studioPatternStrength, 10, 100, d.studioPatternStrength)),
    boxSolid: Math.round(num(r.boxSolid, 0, 100, d.boxSolid)),
    widgetOn: bool(r.widgetOn, d.widgetOn),
    widgetSize: Math.round(num(r.widgetSize, 28, 96, d.widgetSize)),
    pauseKeyOn: bool(r.pauseKeyOn, d.pauseKeyOn),
    // Modifier plus one key, such as Ctrl+Shift+K. Ctrl or Cmd with K or L, and
    // Ctrl+Shift+U, belong to Lumiverse and the browser.
    pauseKey: /^(?=.*(?:Ctrl|Alt|Cmd)\+)(Ctrl\+)?(Alt\+)?(Shift\+)?(Cmd\+)?[A-Za-z0-9]+$/.test(String(r.pauseKey || '')) && !/(?:Ctrl|Cmd)\+(?:.*\+)?[KL]$|^Ctrl\+(?:Alt\+)?Shift\+(?:Cmd\+)?U$/i.test(String(r.pauseKey)) ? String(r.pauseKey).slice(0, 40) : d.pauseKey,
    retryDirector: Math.round(num(r.retryDirector, 0, 3, d.retryDirector)),
    messageButton: bool(r.messageButton, d.messageButton),
    barButton: bool(r.barButton, d.barButton),
    messagePlayer: bool(r.messagePlayer, d.messagePlayer),
    guideSeen: bool(r.guideSeen, d.guideSeen),
    studioTourSeen: bool(r.studioTourSeen, d.studioTourSeen),
    lessonMarks: cleanLessonMarks(r.lessonMarks),
    exportParts: partList(r.exportParts, TRANSFER_PARTS, d.exportParts),
    importParts: partList(r.importParts, TRANSFER_PARTS, d.importParts),
    resetParts: partList(r.resetParts, RESET_PARTS, d.resetParts),
    chatsOff: cleanChatsOff(r.chatsOff),
    cast: cast,
    castRemoved,
    groups: groups,
    // castSorted is how 1.5.0 saved this; false meant sorted by hand.
    castSort: pick(r.castSort, ['kind', 'az', 'za', 'voice', 'own'] as const, r.castSorted === false ? 'own' : d.castSort),
  };
}

// crypto.randomUUID is missing outside a secure context, such as plain http.
let idCount = 0;
function newId(): string {
  idCount = (idCount + 1) % 1e6;
  return 'c' + Date.now().toString(36) + idCount.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

// ---------------------------------------------------------------------------
// Reading a message: what is said aloud and what is narration
// ---------------------------------------------------------------------------

type SegKind = 'speech' | 'narration';
interface Segment {
  i: number;
  kind: SegKind;
  text: string;
  // Marked as sung by a music note such as ♪.
  sung?: boolean;
  // Paragraph index, from 0.
  para?: number;
  // In backticks, such as a text message.
  ticked?: boolean;
  // The user name a backtick line was written under, if not in the cast; told
  // to the models, not read.
  by?: string;
  // Reader's faces read as words: the face shown, its first word's index and
  // word count.
  faces?: FaceWords[];
  // The name on the out-of-character note; that person speaks the line.
  ooc?: string;
  // From an HTML box, read as speech.
  box?: boolean;
}

// Inline thinking, the same formats as Auto Retry and Auto Refine; change all
// three together. Removed closed, or unclosed (cut off); a closer with no
// opener means everything before it is thinking.
const THINK_TAGS = ['think', 'thinking', 'thought', 'thoughts', 'reasoning', 'reflection', 'scratchpad', 'analysis'];
// Harmony channels carrying thinking; final is the reply.
const THINK_CHANNELS = 'analysis|thinking|thought|reasoning|commentary';
const HARMONY_END = '<\\|(?:end|return|start|call)\\|>';

interface ThinkPair {
  needs: string;
  open: string;
  close: string;
}

// Formats whose opener and closer differ. `needs` is checked with indexOf
// first, so a message without the opener costs nothing.
const THINK_PAIRS: ThinkPair[] = [
  // Gemma 4: every turn carries one, empty when the model is not thinking.
  { needs: '<|channel>', open: '<\\|channel>[ \\t]*(?:' + THINK_CHANNELS + ')\\b', close: '<channel\\|>' },
  // Cohere.
  { needs: '<|start_thinking|>', open: '<\\|START_THINKING\\|>', close: '<\\|END_THINKING\\|>' },
  // Seed-OSS.
  { needs: '<seed:think>', open: '<seed:think>', close: '<\\/seed:think>' },
  { needs: '<seed:cot_budget_reflect>', open: '<seed:cot_budget_reflect>', close: '<\\/seed:cot_budget_reflect>' },
  { needs: '<|begin_of_thought|>', open: '<\\|begin_of_thought\\|>', close: '<\\|end_of_thought\\|>' },
  // Kimi, with triangles in place of angle brackets.
  { needs: '◁think▷', open: '◁think▷', close: '◁\\/think▷' },
];

function escapeRe(t: string): string {
  return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The names from Extra thinking tag names, one a line or comma separated. A
// name starts with a letter and holds only letters, digits, _, - or :, at most
// 40 characters, so it is never read as a pattern. Brackets, pipes and inner
// spaces are removed. Every name is kept, and built-in names are not repeated.
// The same in Auto Retry, Auto Refine and Auto Foley.
function thinkTagList(raw: any): string[] {
  const out: string[] = [];
  for (const part of String(raw == null ? '' : raw).split(/[\n,]/)) {
    const name = part.trim().replace(/^[<[|/\s]+|[>\]|\s]+$/g, '').replace(/\s+/g, '').toLowerCase();
    if (!/^[a-z][a-z0-9_:-]{0,39}$/.test(name)) continue;
    if (THINK_TAGS.indexOf(name) >= 0 || out.indexOf(name) >= 0) continue;
    out.push(name);
  }
  return out;
}
function thinkNames(extra: string[]): string[] {
  return THINK_TAGS.concat(thinkTagList((extra || []).join('\n')));
}

// The thinking Prefix and Suffix saved on connections in Lumiverse's Reasoning
// settings, read at most once a minute per account.
const boundCache: Record<string, { at: number; pairs: ThinkPair[]; models: Record<string, string>; conns: Record<string, any> }> = {};
const BOUND_EVERY_MS = 60000;

async function boundPairs(userId: string | undefined): Promise<ThinkPair[]> {
  const key = userId || '';
  const kept = boundCache[key];
  if (kept && Date.now() - kept.at < BOUND_EVERY_MS) return kept.pairs;
  const pairs: ThinkPair[] = [];
  // The model behind each connection, for Lumiverse's tokenizer. '' is the
  // default connection.
  const models: Record<string, string> = {};
  // Each connection's address and thinking level, for Fit the wait to the
  // model. '' is the default connection.
  const conns: Record<string, any> = {};
  try {
    const list: any = await inTime(Promise.resolve(spindle.connections.list(userId)), 15000, 'Lumiverse, listing the connections,');
    for (const c of Array.isArray(list) ? list : []) {
      if (!c || !c.id) continue;
      models[String(c.id)] = String(c.model || '');
      if (c.is_default) models[''] = String(c.model || '');
      const r = c.reasoning_bindings && c.reasoning_bindings.settings;
      const info = { url: String(c.api_url || ''), provider: String(c.provider || ''), effort: r && r.apiReasoning ? String(r.reasoningEffort || '') : '' };
      conns[String(c.id)] = info;
      if (c.is_default) conns[''] = info;
    }
    for (const c of Array.isArray(list) ? list : []) {
      const b = c && c.reasoning_bindings && c.reasoning_bindings.settings;
      const open = String((b && b.prefix) || '');
      const close = String((b && b.suffix) || '');
      // At least 3 characters, so ordinary punctuation is never taken for thinking.
      if (open.trim().length < 3 || close.trim().length < 3) continue;
      if (pairs.some((x) => x.needs === open.toLowerCase())) continue;
      pairs.push({ needs: open.toLowerCase(), open: escapeRe(open), close: escapeRe(close) });
    }
  } catch (e: any) {
    // Read again in 10 seconds instead of a minute after a slow answer.
    logWarn('could not list your connections, so a thinking Prefix and Suffix saved on one is not used this time: ' + String((e && e.message) || e));
    boundCache[key] = { at: Date.now() - BOUND_EVERY_MS + 10000, pairs, models, conns };
    return pairs;
  }
  boundCache[key] = { at: Date.now(), pairs, models, conns };
  return pairs;
}

// ---- Fit the wait to the model ----
// Local models are slower than cloud ones, and higher thinking levels take
// longer. The same rules are used in Auto Retry and Auto Refine.
// Local means localhost, a private address or a name with no dot.
function isLocalUrl(u: string): boolean {
  // The host, after scheme and user name, before port or path.
  const m0 = String(u || '').trim().match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@\/?#]*@)?(\[[^\]]+\]|[^\/:?#]+)/i);
  // Read ::ffff: mapped IPv4 as IPv4.
  const host = (m0 ? m0[1].toLowerCase().replace(/^\[|\]$/g, '') : '').replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  if (!host) return false;
  if (host === 'localhost' || host === '::1' || host === '0.0.0.0' || /\.(local|lan|home|internal|localhost|ts\.net)$/.test(host) || host.endsWith('.home.arpa')) return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  const m = host.match(/^(\d+)\.(\d+)\./);
  if (m && Number(m[1]) === 172 && Number(m[2]) >= 16 && Number(m[2]) <= 31) return true;
  // 100.64.0.0/10, used by VPNs such as Tailscale.
  if (m && Number(m[1]) === 100 && Number(m[2]) >= 64 && Number(m[2]) <= 127) return true;
  if (/^(fc|fd)[0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return true;
  return !host.includes('.') && !host.includes(':');
}
function minutesText(secs: number): string {
  if (secs < 120) return secs + (secs === 1 ? ' second' : ' seconds');
  const m = Math.round(secs / 60);
  return m + ' minutes';
}
// Wait multiplier per thinking level.
const EFFORT_TIMES: Record<string, number> = { none: 1, minimal: 1, low: 1, medium: 1.5, high: 2, xhigh: 3, max: 3 };
const LOCAL_TIMES = 5;
const WAIT_MAX_SECS = 3600;
// Base seconds times thinking level and local factor, at most an hour.
function fitWait(base: number, url: string, effort: string): { secs: number; why: string[] } {
  const why: string[] = [];
  let secs = base;
  const e = String(effort || '').toLowerCase();
  const times = EFFORT_TIMES[e] || 1;
  if (times > 1) {
    secs *= times;
    why.push('thinking is set to ' + (e === 'xhigh' ? 'extra high' : e));
  }
  if (isLocalUrl(url)) {
    secs *= LOCAL_TIMES;
    why.push('the model runs on your own computer or network');
  }
  return { secs: Math.min(WAIT_MAX_SECS, Math.round(secs)), why };
}
async function connInfo(userId: string | undefined, id: string): Promise<{ url: string; effort: string }> {
  await boundPairs(userId);
  const kept = boundCache[userId || ''];
  const c = kept && kept.conns[id];
  return { url: c ? c.url : '', effort: c ? c.effort : '' };
}

// The model a connection runs, or empty when it cannot be read, and Lumiverse
// then counts for the main connection's model.
async function modelOfConnection(userId: string | undefined, id: string): Promise<string> {
  await boundPairs(userId);
  const kept = boundCache[userId || ''];
  return (kept && kept.models[id]) || '';
}

// Markers a local backend can pass through around the reply. They are not
// thinking.
function stripControlTokens(text: string): string {
  return text
    .replace(/<\|channel\|>[ \t]*\w*[ \t]*(?:<\|message\|>)?/gi, ' ')
    .replace(/<\|(?:im_start|start)\|>[ \t]*(?:system|user|assistant|model|tool|developer|human)?/gi, ' ')
    .replace(/<\|(?:end|return|call|message|im_end|eot_id|endoftext)\|>/gi, ' ')
    .replace(/<\|channel>|<channel\|>/gi, ' ');
}

// Start and end pairs of blocks from other extensions or trackers. A tag name
// with a hyphen or colon is not HTML. A colon tag around a quotation is styled
// dialogue, unless an unquoted block with the same first part stands on its own
// lines. An unclosed block runs to the end. Auto Refine has the same code.
const OTHERS_TAG = /<[a-zA-Z]\w*(?:-|[ \t\u2800]{0,3}:[ \t\u2800]{0,3})\w/;
const QUOTE_START = /^["\u201c\u201d\u201e\u00ab\u00bb\u300c\u300e\u2018\u2039\u2014\u2015]/;
const QUOTE_END = /["\u201c\u201d\u00ab\u00bb\u300d\u300f\u2019\u203a][.,!?\u2026]*$/;
function othersIn(text: string): Array<[number, number]> {
  if (!OTHERS_TAG.test(text)) return [];
  interface Tag { at: number; end: number; name: string; base: string; close: boolean; own: boolean; alone: boolean; line: boolean }
  const tags: Tag[] = [];
  const rule = /<(\/?)([a-zA-Z]\w*(?:(?:-|[ \t\u2800]{0,3}:[ \t\u2800]{0,3})\w+)*)(?!\w)([^<>]{0,2000})>/g;
  for (let m = rule.exec(text); m; m = rule.exec(text)) {
    const name = m[2].replace(/[ \t\u2800]/g, '').toLowerCase();
    const colon = name.indexOf(':');
    const end = m.index + m[0].length;
    tags.push({
      at: m.index,
      end: end,
      name: name,
      base: colon > 0 && m[3].indexOf('=') < 0 ? name.slice(0, colon) : '',
      close: !!m[1],
      own: /[-:]/.test(name),
      alone: !m[1] && /\/\s*$/.test(m[3]),
      line: m[1] ? /^[ \t]*(?:\r?\n|$)/.test(text.slice(end, end + 40)) : /(?:^|\n)[ \t]*$/.test(text.slice(Math.max(0, m.index - 40), m.index)),
    });
  }
  const shut: number[] = [];
  const kin: number[] = [];
  const nextShut = new Map<string, number>();
  const nextKin = new Map<string, number>();
  for (let i = tags.length - 1; i >= 0; i--) {
    const t = tags[i];
    const first = t.name.split(':')[0];
    shut[i] = nextShut.has(t.name) ? (nextShut.get(t.name) as number) : -1;
    kin[i] = nextKin.has(first) ? (nextKin.get(first) as number) : -1;
    if (t.close) nextShut.set(t.name, i);
    nextKin.set(first, i);
  }
  const words = (from: number, to: number) => text.slice(from, to).replace(/<[^<>]*>|[*_~\u2800]/g, '').trim();
  // Plain-name openers still open, such as <ledger> around <ledger:room>.
  const open = new Map<string, number>();
  const speech = tags.map(() => false);
  const quoted = tags.map(() => false);
  const data = new Set<string>();
  tags.forEach((t, i) => {
    if (!t.own && !t.alone) open.set(t.name, Math.max(0, (open.get(t.name) || 0) + (t.close ? -1 : 1)));
    if (!t.base || t.close || t.alone) return;
    const k = kin[i];
    const near = k >= 0 ? tags[k] : null;
    if (near && near.close && near.name === t.base && !open.get(t.base)) speech[i] = true;
    else if (near && near.close && near.name === t.name) {
      const said = words(t.end, near.at);
      quoted[i] = QUOTE_START.test(said) && (QUOTE_END.test(said) || /^[\u2014\u2015]/.test(said));
      if (!quoted[i] && t.line && near.line) data.add(t.base);
    } else if (shut[i] < 0) quoted[i] = QUOTE_START.test(words(t.end, t.end + 60));
    else data.add(t.base);
  });
  const out: Array<[number, number]> = [];
  let past = 0;
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    if (!t.own || t.close || t.at < past || speech[i] || (quoted[i] && !data.has(t.base))) continue;
    past = t.alone ? t.end : shut[i] >= 0 ? tags[shut[i]].end : text.length;
    out.push([t.at, past]);
  }
  return out;
}
function replaceOthers(text: string, put: (hit: string) => string): string {
  let out = '';
  let at = 0;
  for (const [from, to] of othersIn(text).concat(bracketTags(text).blocks.map((s): [number, number] => [s.from, s.to])).sort((a, b) => a[0] - b[0])) {
    if (from < at) continue;
    out += text.slice(at, from) + put(text.slice(from, to));
    at = to;
  }
  return out + text.slice(at);
}

// ---- tracker blocks ----
// Trackers with no dash or colon in the tag name: tags in double square
// brackets, JSON with no tag around it, and plain tags of a preset's own. Word
// for word the same in Auto Retry, Auto Refine and Auto Foley, checked by a
// test. open means the reply stopped inside the block.
interface TrackerSpan { from: number; to: number; open?: boolean }
const HTML_NAMES = new Set(
  ('a abbr address area article aside audio b base bdi bdo big blockquote body br button canvas caption center cite code col colgroup data datalist dd del details dfn dialog ' +
    'dir div dl dt em embed fieldset figcaption figure font footer form frame g h1 h2 h3 h4 h5 h6 head header hr html i iframe img input ins kbd label legend li link main map mark ' +
    'marquee menu meta meter nav noscript object ol optgroup option output p param path picture pre progress q rp rt ruby s samp script section select slot small source span strike ' +
    'strong style sub summary sup svg table tbody td template textarea tfoot th thead title tr track tt u ul var video wbr').split(' '),
);
const TRACKER_TAGS = /^(?:moods?|status|stats|trackers?|info|hud|location|time|weather|thoughts?|roster|monitor|tempo|wardrobe|inventory|choices|footnotes?|payload|relationships?|outfits?|quests?)$/;
// Parts of a name that say the block is something in the story, such as
// <text_message>.
const STORY_TAG = /(?:^|_)(?:msg|messages?|texts?|sms|letter|note|e?mail|post|chat|call|sign|page|diary|journal|story|reply|narration|prose|dialogue|speech)(?:_|$)/;
const SAID = /^[\s*_]*["\u201c\u201d\u201e\u00ab\u00bb\u300c\u300e\u2018\u2039\u2014\u2015][\s\S]*["\u201c\u201d\u00ab\u00bb\u300d\u300f\u2019\u203a][\s*_.,!?\u2026]*$/;

function withoutSpans(text: string, spans: TrackerSpan[]): string {
  let out = '';
  let at = 0;
  for (const s of spans) {
    if (s.from < at) continue;
    out += text.slice(at, s.from) + ' ';
    at = s.to;
  }
  return out + text.slice(at);
}
function spanWords(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text.replace(/<!--[\s\S]*?(?:-->|$)|<\/?[a-zA-Z][^<>]*>|\[\[[^\[\]\n]*\]\]/g, ' '));
}
// A block starts a line or follows a comment, and ends a line or comes before
// one.
function startsLine(text: string, at: number): boolean {
  return /(?:^|\n|-->)[ \t]*$/.test(text.slice(Math.max(0, at - 40), at));
}
function endsLine(text: string, at: number): boolean {
  return /^[ \t]*(?:\r?\n|<!--|$)/.test(text.slice(at, at + 40));
}
// An unclosed block runs to the end, or to its last tag when a new paragraph
// follows that.
function openTo(text: string, lastTag: number): number {
  return /\n[ \t]*\r?\n[ \t]*\S/.test(text.slice(lastTag)) ? lastTag : text.length;
}

// Double square brackets: blocks are data, and tags are single tags around
// words of the story, such as [[russet:low]]"Stay here."[[/russet:low]]. A
// [[wiki link]] is neither.
function bracketTags(text: string): { blocks: TrackerSpan[]; tags: TrackerSpan[] } {
  const blocks: TrackerSpan[] = [];
  const tags: TrackerSpan[] = [];
  if (text.indexOf('[[') < 0) return { blocks, tags };
  interface Tag { at: number; end: number; name: string; base: string; close: boolean }
  const all: Tag[] = [];
  const rule = /\[\[(\/?)([a-zA-Z]\w*(?::-?\w+)*)((?:[ \t]+[\w-]+[ \t]*=[ \t]*"[^"\n]{0,400}")*)[ \t]*\]\]/g;
  for (let m = rule.exec(text); m; m = rule.exec(text)) {
    const name = m[2].toLowerCase();
    all.push({ at: m.index, end: m.index + m[0].length, name: name, base: name.split(':')[0], close: !!m[1] });
  }
  const ends: number[] = [];
  const next = new Map<string, number>();
  for (let i = all.length - 1; i >= 0; i--) {
    const own = next.get(all[i].name);
    ends[i] = own === undefined ? -1 : own;
    // The color alone can close a color and a tone.
    const base = next.get(all[i].base);
    if (ends[i] < 0 && base !== undefined) ends[i] = base;
    if (all[i].close) next.set(all[i].name, i);
  }
  // A name with a block over several lines is a tracker's, so a quotation in
  // its other blocks is data too.
  const data = new Set<string>();
  all.forEach((t, i) => {
    if (!t.close && ends[i] >= 0 && startsLine(text, t.at) && /^[ \t]*\r?\n/.test(text.slice(t.end, t.end + 40))) data.add(t.base);
  });
  let past = 0;
  all.forEach((t, i) => {
    if (t.at < past) return;
    const tag = { from: t.at, to: t.end };
    if (t.close) {
      tags.push(tag);
      return;
    }
    if (ends[i] >= 0) {
      const shut = all[ends[i]];
      const lines = startsLine(text, t.at) && endsLine(text, shut.end);
      if (lines && (data.has(t.base) || !SAID.test(text.slice(t.end, shut.at)))) {
        past = shut.end;
        blocks.push({ from: t.at, to: past });
      } else tags.push(tag);
      return;
    }
    if (/^\s*[*_]*["\u201c\u201e\u00ab\u300c\u300e]/.test(text.slice(t.end, t.end + 40))) tags.push(tag);
    else if (/[_:]/.test(t.name) && startsLine(text, t.at) && endsLine(text, t.end) && spanWords(text.slice(0, t.at))) {
      past = openTo(text, all[all.length - 1].end);
      blocks.push({ from: t.at, to: past, open: true });
    }
  });
  // A reply that is all in one block is the story.
  return spanWords(withoutSpans(text, blocks)) ? { blocks, tags } : { blocks: [], tags };
}

// Where JSON that starts at a line and names its first field ends. Read by
// hand, since a pattern cannot count braces.
function jsonSpans(text: string): TrackerSpan[] {
  const out: TrackerSpan[] = [];
  const rule = /(?:\[\s{0,40})?\{\s{0,40}"[^"\n]{1,80}"[ \t]{0,9}:/g;
  for (let m = rule.exec(text); m; m = rule.exec(text)) {
    if (!startsLine(text, m.index)) continue;
    let depth = 0;
    let said = false;
    let end = -1;
    for (let i = m.index; i < text.length; i++) {
      const c = text[i];
      if (said) {
        if (c === '\\') i++;
        else if (c === '"' || c === '\n') said = false;
      } else if (c === '"') said = true;
      else if (c === '{' || c === '[') depth++;
      else if ((c === '}' || c === ']') && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    if (end > 0) {
      const tail = /^[ \t]*,?(?=[ \t]*(?:\r?\n|<|$))/.exec(text.slice(end, end + 40));
      if (!tail) continue;
      out.push({ from: m.index, to: end + tail[0].length });
      rule.lastIndex = end;
      continue;
    }
    const gap = /\n[ \t]*\r?\n/.exec(text.slice(m.index));
    const to = gap ? m.index + gap.index : text.length;
    out.push({ from: m.index, to: to, open: true });
    rule.lastIndex = to;
  }
  return out;
}

// JSON, and blocks in a preset's own plain tags that hold data. A plain tag is
// data when its name is a tracker's, when it holds only more tags like it, or
// when its name has an underscore and it is the first or last thing in the
// reply. After one of these, more blocks up to the end are data too.
function dataBlocks(text: string): TrackerSpan[] {
  const found = jsonSpans(text);
  const low = text.toLowerCase();
  const never = new Set<string>();
  const shutAt = (name: string, from: number): number => {
    if (never.has(name)) return -1;
    const rule = new RegExp('</' + name + '\\s{0,9}>', 'g');
    rule.lastIndex = from;
    const m = rule.exec(low);
    if (!m) never.add(name);
    return m ? m.index + m[0].length : -1;
  };
  const opener = /<([a-zA-Z]\w*)(?:\s[^<>]{0,2000})?>/g;
  const own = (name: string) => !HTML_NAMES.has(name) || name === 'track';
  const nested = (inner: string) => {
    const first = /^\s*<([a-zA-Z][\w:-]*)(?:\s[^<>]{0,2000})?>/.exec(inner);
    const last = /<\/([a-zA-Z][\w:-]*)\s*>\s*$/.exec(inner.slice(-200));
    return !!first && !!last && own(first[1].toLowerCase()) && own(last[1].toLowerCase());
  };
  const edge: TrackerSpan[] = [];
  const plain: TrackerSpan[] = [];
  let lastOwn = -1;
  const ownTag = /<\/?([a-zA-Z]\w*)(?:\s[^<>]{0,2000})?>/g;
  for (let m = ownTag.exec(text); m; m = ownTag.exec(text)) if (own(m[1].toLowerCase())) lastOwn = m.index + m[0].length;
  for (let m = opener.exec(text); m; m = opener.exec(text)) {
    const name = m[1].toLowerCase();
    if (!own(name) || /\/\s*>$/.test(m[0]) || !startsLine(text, m.index)) continue;
    const end = m.index + m[0].length;
    const named = TRACKER_TAGS.test(name);
    const under = name.indexOf('_') > 0 && !STORY_TAG.test(name);
    const to = shutAt(name, end);
    if (to < 0) {
      if ((!named && !under) || !endsLine(text, end) || !spanWords(text.slice(0, m.index))) continue;
      const stop = openTo(text, lastOwn);
      if (stop <= end) continue;
      found.push({ from: m.index, to: stop, open: true });
      opener.lastIndex = stop;
      continue;
    }
    if (!endsLine(text, to)) continue;
    const span = { from: m.index, to: to };
    if (named || nested(text.slice(end, to).replace(/<\/\w+\s*>$/, ''))) found.push(span);
    else if (under) edge.push(span);
    else {
      // A story block or a line of dialogue beside a tracker is not part of it.
      if (!STORY_TAG.test(name) && !SAID.test(text.slice(end, to).replace(/<\/\w+\s*>$/, ''))) plain.push(span);
      continue;
    }
    opener.lastIndex = to;
  }
  const order = (list: TrackerSpan[]) => {
    list.sort((a, b) => a.from - b.from || b.to - a.to);
    let past = -1;
    return list.filter((s) => s.to > past && ((past = s.to), true));
  };
  const every = order(found.concat(edge));
  // Blocks one after another at the start or end of the reply, with no words
  // between them. From the first tracker among them to the last, or to the end
  // of the reply, all are data.
  const all = order(bracketTags(text).blocks.concat(every, plain));
  const sure = (s: TrackerSpan) => plain.indexOf(s) < 0;
  let head = 0;
  while (head < all.length && !spanWords(text.slice(head ? all[head - 1].to : 0, all[head].from))) head++;
  let tail = all.length;
  while (tail > 0 && !spanWords(text.slice(all[tail - 1].to, tail < all.length ? all[tail].from : text.length))) tail--;
  const near = new Set<TrackerSpan>();
  const front = all.slice(0, head);
  while (front.length && !sure(front[front.length - 1])) front.pop();
  for (const run of [front, all.slice(tail)]) {
    while (run.length && !sure(run[0])) run.shift();
    run.forEach((s) => near.add(s));
  }
  const out = all.filter((s) => near.has(s) || found.indexOf(s) >= 0);
  // A tag around the whole reply holds the story.
  while (out.length && !spanWords(withoutSpans(text, out))) {
    let long = 0;
    out.forEach((s, i) => { if (s.to - s.from > out[long].to - out[long].from) long = i; });
    out.splice(long, 1);
  }
  return out;
}
// ---- end of tracker blocks ----

// Whether text holds words once comments, blocks named for thinking or with a
// hyphen or colon, and all tags are removed. Auto Retry and Auto Refine use the
// same rule.
function wordsAfter(t: string, alt: string): boolean {
  let rest = String(t).replace(/<!--[\s\S]*?-->/g, ' ');
  rest = rest.replace(new RegExp('<(' + alt + ')(?:\\s[^<>]*)?>[\\s\\S]*?<\\/\\1\\s*>', 'gi'), ' ');
  rest = replaceOthers(rest, () => ' ');
  return /[\p{L}\p{N}]/u.test(rest.replace(/<\/?[a-zA-Z][^<>]*>/g, ' '));
}
function stripThinking(text: string, extra?: string[], bound?: ThinkPair[]): string {
  let t = String(text == null ? '' : text);
  const alt = thinkNames(extra || []).map(escapeRe).join('|');
  const pairs = THINK_PAIRS.concat(bound || []);

  // The channel form goes first, since a channel block holds the other shapes.
  t = t.replace(new RegExp('<\\|channel\\|>\\s*(?:' + THINK_CHANNELS + ')\\b[\\s\\S]*?(?:' + HARMONY_END + '|$)', 'gi'), ' ');

  const low = t.toLowerCase();
  for (const pair of pairs) {
    if (low.indexOf(pair.needs) < 0) continue;
    t = t.replace(new RegExp(pair.open + '[\\s\\S]*?' + pair.close, 'gi'), ' ');
    t = t.replace(new RegExp(pair.open + '[\\s\\S]*$', 'i'), ' ');
  }
  // A closer with nothing opening it. A closer with no letter, such as ***, is
  // also a scene break, so it ends nothing.
  for (const pair of pairs) {
    if (!/[a-z]/i.test(pair.close)) continue;
    const close = new RegExp(pair.close, 'i').exec(t);
    if (close) t = ' ' + t.slice(close.index + close[0].length);
  }

  // A tag closer with no opener. An extra-name closer with no words after it
  // ends a tracker whose opener is missing, so only the closer goes and the
  // story stays.
  {
    const close = new RegExp('<\\/(' + alt + ')\\s*>|\\[\\/(' + alt + ')\\s*\\]', 'i').exec(t);
    if (close) {
      const open = new RegExp('<(?:' + alt + ')(?:\\s[^>]*)?>|\\[(?:' + alt + ')(?:\\s[^\\]]*)?\\]|<\\|(?:' + alt + ')\\|?>', 'i');
      const name = String(close[1] || close[2] || '').toLowerCase();
      const after = close.index + close[0].length;
      const tracker = thinkTagList((extra || []).join('\n')).indexOf(name) >= 0 && !wordsAfter(t.slice(after), alt);
      if (tracker) t = t.slice(0, close.index) + ' ' + t.slice(after);
      else if (!open.test(t.slice(0, close.index))) t = ' ' + t.slice(after);
    }
  }

  t = stripControlTokens(t);

  // Angle and square brackets with the same name at both ends. Skipped when
  // there is no closer, so many openers do not each scan to the end.
  if (t.indexOf('</') >= 0) t = t.replace(new RegExp('<(' + alt + ')(?:\\s[^>]*)?>[\\s\\S]*?<\\/\\1\\s*>', 'gi'), ' ');
  if (t.indexOf('[/') >= 0) t = t.replace(new RegExp('\\[(' + alt + ')(?:\\s[^\\]]*)?\\][\\s\\S]*?\\[\\/\\1\\s*\\]', 'gi'), ' ');

  // Pipe forms: either closer matches either opener.
  const CLOSE = '<\\|?\\/?(?:' + alt + ')\\|?>';
  if (t.indexOf('|>') >= 0 || t.indexOf('</') >= 0) t = t.replace(new RegExp('<\\|(' + alt + ')\\|?>[\\s\\S]*?' + CLOSE, 'gi'), ' ');

  t = t.replace(new RegExp('<\\|(?:' + alt + ')\\|?>[\\s\\S]*$', 'i'), ' ');
  t = t.replace(new RegExp('<(?:' + alt + ')(?:\\s[^>]*)?>[\\s\\S]*$', 'i'), ' ');
  t = t.replace(new RegExp('\\[(?:' + alt + ')(?:\\s[^\\]]*)?\\][\\s\\S]*$', 'i'), ' ');
  return t;
}

// Marks a line break or block end in cleanForVoice until tags are gone. A reply
// does not hold this character.
const BLOCK_END = '\uE010';

// Closes a code block left open at the end of a reply, so it counts as one. The
// opener must be on its own line with text before it. With an empty line after
// it, it is closed only when the opener names a kind of data. The same rule as
// Auto Refine's OPEN_FENCE.
function closeOpenFence(t: string): string {
  const at = t.lastIndexOf('```');
  if (at < 0 || t.split('```').length % 2) return t;
  const tail = t.slice(at + 3);
  if (!/\S[ \t]*\r?\n\s*$/.test(t.slice(0, at))) return t;
  const data = /^(?:json[c5]?|ya?ml|xml|html?|toml|ini|csv|css|js|ts)[ \t]*\r?\n/.test(tail);
  return data || (/^[\w+-]*[ \t]*\r?\n/.test(tail) && !/\n[ \t]*\r?\n/.test(tail)) ? t + '\n```' : t;
}

// Removes an unclosed comment at the end of a reply, only when text comes
// before it, so one at the start never hides the story.
function withoutOpenComment(t: string): string {
  const at = t.lastIndexOf('<!--');
  if (at < 0 || t.indexOf('-->', at) >= 0 || !t.slice(0, at).trim()) return t;
  return t.slice(0, at);
}

// Removes a tag cut off at the very end, such as <beacon kind="lo, which a
// voice would read. A lone letter counts only at the start of a line or in a
// closing tag, so "x <y" stays. The same rule as Auto Refine's HALF_TAG.
function withoutHalfTag(t: string): string {
  const s = t.replace(/\s+$/, '');
  const bracket = /\[\[\/?(?:[a-zA-Z][\w:]*\]?)?$/.exec(s.slice(-80));
  if (bracket) return s.slice(0, s.length - bracket[0].length);
  const at = s.lastIndexOf('<');
  if (at < 0 || s.indexOf('>', at) >= 0) return t;
  const tail = s.slice(at);
  const attrs = /^<[a-zA-Z][\w-]*(?:[ \t]?:[ \t]?[\w-]*)?(?:\s+(?:[\w:-]+\s*=\s*(?:"[^"<>]*"|'[^'<>]*')\s*)*(?:[\w:-]+\s*(?:=\s*(?:"[^"<>]*|'[^'<>]*)?)?|\/)?)?$/;
  const half = /^<(?:\/(?:[a-zA-Z][\w:-]*)?|!-?)?$/.test(tail) || (attrs.test(tail) && (/^<[a-zA-Z][\w-]/.test(tail) || /\n$/.test(s.slice(0, at))));
  return half ? s.slice(0, at) : t;
}

// Removes what is not meant to be heard. Square brackets go too, since a voice
// engine reads them as voice tags.
function cleanForVoice(raw: string, extra?: string[], bound?: ThinkPair[], skips?: RegExp[]): string {
  // A preset can have the model write U+2800 (blank Braille) for every space,
  // which a voice engine reads as one long word.
  let t = String(raw == null ? '' : raw).replace(/\u2800/g, ' ');
  t = stripThinking(t, extra, bound);
  // The reader's patterns run before HTML is removed, so they can match a whole
  // block such as <details>.
  t = leaveOut(t, skips);
  t = withoutHalfTag(withoutOpenComment(t.replace(/<!--[\s\S]*?-->/g, ' ')));
  // Markdown images are dropped, links keep their words, and a bare address is
  // read as its site's name. Sentence punctuation stays.
  t = t.replace(/!\[[^\]\n]{0,400}\]\([^)\s]{0,2000}(?:\s+"[^"]*")?\)/g, ' ');
  t = t.replace(/\[([^\]\n]{1,400})\]\([^)\s]{0,2000}(?:\s+"[^"]*")?\)/g, '$1');
  t = t.replace(/\b(?:https?:\/\/(?:www\.)?|www\.)([\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*)([^\s<>()"']*)/giu, (_m, site: string, rest: string) => {
    const end = (rest.match(/[.,!?;:]+$/) || [''])[0];
    return site + end;
  });
  // ``` blocks and `backtick` text are kept between marks for splitSegments. A
  // word straight after the opening ``` names the block kind and is not read.
  // Each line of a block is its own span, so each can have its own speaker. An
  // open block is closed first.
  // A ~~~ block counts only with a word after its opening, since a bare ~~~ is
  // also a scene break.
  t = t.replace(/^[ \t]*~{3,}[ \t]*([A-Za-z][\w+-]*)[ \t]*\r?\n([\s\S]*?)\n[ \t]*~{3,}[ \t]*$/gm, (_m, kind: string, body: string) => '```' + kind + '\n' + body + '\n```');
  t = closeOpenFence(t).replace(/```(?:[A-Za-z0-9_+-]*[ \t]*\n)?([\s\S]*?)```/g, (_m, body: string) => {
    const lines = body.split('\n').map((l) => l.trim()).filter((l) => l);
    return lines.length ? '\n' + lines.map((l) => TICK_OPEN + l + TICK_CLOSE).join('\n') + '\n' : ' ';
  });
  t = t.replace(/(`{1,2})([^`\n]{1,600}?)\1/g, (_m, _q: string, body: string) => TICK_OPEN + body + TICK_CLOSE);
  // Style and script blocks are never read, even unclosed, since their text is
  // code.
  t = t.replace(/<(style|script)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ');
  // Blocks with a hyphen or colon in the tag name are never read (see
  // othersIn). Lumiverse draws them as widgets, not story text.
  t = replaceOthers(t, () => ' ');
  // Line breaks and block ends are marked here and end a sentence once tags are
  // gone, so a heading with no period does not run into the next line.
  t = t.replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr|td|th|blockquote|pre|section|article|header|footer|caption|figcaption|dt|dd)\s*>/gi, ' ' + BLOCK_END + ' ');
  // Matches an HTML tag by shape, since quoted attribute values may hold any
  // character, > included.
  t = t.replace(/<\/?[a-zA-Z][\w:-]*(?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/g, ' ');
  t = t.replace(/<[^>]{1,200}>/g, ' ');
  t = t.replace(/\(\([\s\S]*?\)\)/g, ' ');
  t = t.replace(/\[[^\]\n]{0,400}\]/g, ' ');
  t = t.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'");
  // An angle bracket shown on screen is not sent, since Gemini reads one as a
  // tag.
  t = t.replace(/&lt;|&gt;/g, ' ').replace(/&hellip;/g, '\u2026').replace(/&mdash;|&ndash;/g, ', ');
  t = t.replace(/&#(\d{1,7});/g, (_m, n: string) => { const c = Number(n); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ' '; });
  t = t.replace(/&amp;/g, '&');
  // A block that ends on a word, number or symbol gets a period.
  t = t.replace(new RegExp('([^\\s' + BLOCK_END + '])((?:\\s|\\*\\*|__|~~)*' + BLOCK_END + ')', 'g'),
    (_m, c: string, rest: string) => (/[.!?\u2026:;,"\u201d'\u2019)\]\uE004\uE005\u3001-\u3003\u300d\u300f\uff01\uff0c\uff1f\u0964\u060c\u061f\u06d4\u00bb]/.test(c) ? c : c + '.') + rest);
  t = t.split(BLOCK_END).join(' ');
  t = t.replace(/\*\*|__|~~|`/g, '');
  t = t.replace(/^#{1,6}\s+/gm, '');
  return t;
}

// The longest line sent in one piece. Long lines read flat, so they are split
// at sentence ends.
const LINE_MAX = 320;

function splitLong(text: string): string[] {
  const t = text.trim();
  if (t.length <= LINE_MAX) return t ? [t] : [];
  const out: string[] = [];
  // Includes sentence marks of Chinese, Japanese, Hindi, Arabic, Urdu, Burmese
  // and Khmer.
  const sentences = t.match(/[^.!?…。！？।؟۔။។]+(?:[.!?…。！？।؟۔။។]+["”'」』]?|$)\s*/g) || [t];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > LINE_MAX) {
      out.push(cur.trim());
      cur = '';
    }
    if (s.length > LINE_MAX) {
      // A sentence longer than a line splits at a comma or space. Chinese,
      // Japanese and Arabic commas have no space after them.
      let rest = s;
      while (rest.length > LINE_MAX) {
        let at = rest.lastIndexOf(', ', LINE_MAX);
        if (at < LINE_MAX / 2) at = Math.max(rest.lastIndexOf('，', LINE_MAX), rest.lastIndexOf('、', LINE_MAX), rest.lastIndexOf('،', LINE_MAX));
        if (at < LINE_MAX / 2) at = rest.lastIndexOf(' ', LINE_MAX);
        if (at < 1) at = LINE_MAX;
        out.push(rest.slice(0, at + 1).trim());
        rest = rest.slice(at + 1);
      }
      cur = rest;
    } else {
      cur += s;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

const MUSIC_NOTE = /[\u266A\u266B\u266C\u{1F3B5}\u{1F3B6}]/u;
const MUSIC_NOTES = /[\u266A\u266B\u266C\u{1F3B5}\u{1F3B6}]/gu;
// Emojis and the marks that build them. A voice may read their names, so they
// are removed unless Send emojis to the voice is on. Music notes are read
// first, to mark a line as sung.
const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}\u200D\uFE0F\u20E3]/gu;

// ---- Faces typed with punctuation ----
// A face such as ;) or -_- goes the same way an emoji does. It counts only
// standing on its own, between spaces, line ends, punctuation or backticks, so
// "Plan B:", a web address, "item 8)" and "0.5" are left alone.
const FACE_BEFORE = '(^|[\\s"\'\u201c\u201d\u2018\u2019(\\[{*`\uE004])';
const FACE_AFTER = '(?=$|[\\s"\'\u201c\u201d\u2018\u2019)\\]}*.,!?\u2026`\uE005])';
const FACE_BODY =
  // Only ) ( and D repeat, each on its own, so the ) of "(laughs :D)" still
  // closes the parentheses.
  '(?:[>}]?[Oo]?[:;][\'"]?[-^o]?(?:\\)+|\\(+|D+|[\\]\\[PpOo03/\\\\|*<>{}cbSLXx$#&@J])' + // :) ;-) :D :'( >:( O:) :S :$
  '|=[\'"]?[-^o]?(?:\\)+|\\(+|D+|[\\]\\[PpOo3/\\\\|*{}cbSLXx])' + // =) =D =/ (not => or =<)
  '|:\\^' + // :^
  '|[;:][-_][;:]' + // ;-; :_:
  '|[-^><oOTuU0xX+@*=~;]_+[-^><oOTuU0xX+@*=~;]' + // -_- ^_^ T_T >_< o_O x_x @_@
  '|[-^><@=~][.]+[-^><@=~]' + // -.- ^.^ >.< (no digits, so 0.5 stays)
  '|[oOTuU][.]+[oOTuU](?!\\.)' + // o.O T.T, but not T.O. or U.T.
  '|\\._\\.' + // ._.
  '|T-T|[oO]-[oO]' + // T-T o-O (not 0-0, a score)
  '|[0oO>^-](?:/{2,}|\\\\{2,})[0oO<^-]' + // 0///0 >///< 0\\\0 >\\\<
  '|\\^[oO]?\\^' + // ^^ ^o^
  '|</?3+' + // <3 </3
  '|[xX]-?D+' + // xD X-D
  '|\\\\o/|\\\\o|o/' + // \o/ \o o/
  // The same faces typed backwards, mouth first.
  '|\\)+[\'"]?[-^o]?[:;=]<?|\\(+[\'"]?[-^o]?[:;=]' +
  ')';
const FACE = new RegExp(FACE_BEFORE + FACE_BODY + FACE_AFTER, 'g');
// Backwards faces with a letter mouth (D: c: d: /:) can be labels mid-sentence
// ("Plan D: wait"), so they count only at a line end or before a closing quote,
// bracket or backtick.
const FACE_LETTERS = new RegExp(FACE_BEFORE + "((?:D+|[cdp]|[/\\\\|])['\"]?-?[:;=])" + '(?=[ \\t]*(?:$|\\n|["\u201d\u2019)\\]}*`\uE005]))', 'gm');
// An ASCII face inside parentheses, such as (^_^;) or (#^.^#) or (=_=).
const FACE_INSIDE = new RegExp('^[\\s#*\'"=]*(?:' + FACE_BODY + '|_ +_)[\\s#*;\'"=!]*$');
// Face marks that words do not use. Inside parentheses, one of these or two of
// the weak set makes a face.
const FACE_MARKS = 'ω‿◡▽∀Д益ʖツಠಥ╥﹏ᴗ꒳ᐛ◕´｀＾￣゜ﾟ⌒≧≦∇ᴥ\u035C\u0361෴≖ʘ┻┳ᵕᵔ';
const FACE_MARKS_WEAK = '°•●◉⊙□ロ口ε³‸〃∩╯╰・･ーʕʔ〇○◎◔◑◐▂ᆺ¯︵━─┬┴';
// What may stand outside the parentheses as arms and held things.
const FACE_ARM_LEFT = '[ヽヾ٩ᕕᕙᕦʕ¯_/\\\\┐└┌╰╭ノﾉ⊂づっ〜~ε=σΣ∑щ」屮ლ୧ʅ乁｡゜✧☆m┬┴─━┻o＼-]';
const FACE_ARM_RIGHT = '[ノﾉ۶ᕗᕤ／/┘┌╯╮っづ_¯☆･ﾟ✧彡v~︵┻━┳┬┴─ლ୨ʃㄏシ」m｡゜σoヾ＼\\\\]';
const FACE_PARENS = new RegExp(FACE_BEFORE + '(' + FACE_ARM_LEFT + '{0,6}[(（]([^()（）\\n]{1,24})[)）]' + FACE_ARM_RIGHT + '{0,8})' + FACE_AFTER, 'g');
// A face without parentheses, made only of face marks. It needs at least two
// non-ASCII marks, two different characters and a mark that is not a letter (or
// one of ಠ ಥ ʘ), so a word such as ノー is read.
const FACE_SYMBOLS = new RegExp(FACE_BEFORE + '([' + FACE_MARKS + FACE_MARKS_WEAK + '_.\\-^;\'~*=+:<>/\\\\|]{2,16})' + FACE_AFTER, 'g');

function countIn(text: string, set: string): number {
  let n = 0;
  for (const ch of text) if (set.indexOf(ch) >= 0) n++;
  return n;
}

// Whether the text in parentheses is a face. An ASCII face must match
// FACE_INSIDE, so (a), (1/2) and (0.0) are read. Any other needs face marks, no
// ASCII digit and no two adjacent non-face letters, so (see page 4) and （はい）
// are read.
function faceInside(inner: string): boolean {
  if (/^[\x00-\x7f]*$/.test(inner)) return FACE_INSIDE.test(inner);
  if (/[0-9]/.test(inner)) return false;
  let rest = '';
  for (const ch of inner) rest += FACE_MARKS.indexOf(ch) >= 0 || FACE_MARKS_WEAK.indexOf(ch) >= 0 ? ' ' : ch;
  if (/[\p{L}\p{N}]{2,}/u.test(rest.replace(/\p{M}/gu, ''))) return false;
  return countIn(inner, FACE_MARKS) >= 1 || countIn(inner, FACE_MARKS_WEAK) >= 2;
}

function faceSymbols(run: string): boolean {
  const marks = countIn(run, FACE_MARKS) + countIn(run, FACE_MARKS_WEAK);
  if (marks < 2 || new Set(Array.from(run)).size < 2) return false;
  return /[^\p{L}\p{N}\p{M}_.\-^;'~*=+:<>/\\|]/u.test(run) || /[ಠಥʘ]/.test(run);
}

function dropFaces(text: string): string {
  let t = text;
  // Twice, since two adjacent faces share the space between them.
  for (let k = 0; k < 2; k++) {
    t = t.replace(FACE_PARENS, (m, before, _all, inner) => (faceInside(inner) ? before + ' ' : m));
    // A period or colon ending the run stays, to end the sentence.
    t = t.replace(FACE_SYMBOLS, (m, before, run) => {
      const end = (run.match(/[.:;']+$/) || [''])[0];
      const face = run.slice(0, run.length - end.length);
      return faceSymbols(face) ? before + ' ' + end : m;
    });
    t = t.replace(FACE, '$1 ');
    t = t.replace(FACE_LETTERS, '$1 ');
  }
  return t;
}

// ---- Your own faces ----
// One per line: "face" is left out, "face = words" is read as the words.
// Matched exactly, standing on its own, longest first.
type FaceWords = { face: string; at: number; n: number };
type OwnFace = { face: string; words: string };
function ownFaceList(text: string): OwnFace[] {
  const out: OwnFace[] = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    // The first " = " with space on both sides splits face from words, so a
    // face such as =) keeps its "=".
    const m = line.match(/^(.*?\S)\s+=(?:\s+(.*))?$/);
    const face = (m ? m[1] : line).slice(0, 60);
    // Only plain text is kept, so no mark can start speech, an aside or a tag.
    const words = String((m && m[2]) || '')
      .replace(/[^\p{L}\p{N}\p{M}\s.,!?'\u2019-]/gu, ' ')
      .replace(/(^|[^\p{L}\p{N}])['\u2019-]+/gu, '$1 ')
      .replace(/['\u2019-]+(?![\p{L}\p{N}])/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
    out.push({ face, words: /[\p{L}\p{N}]/u.test(words) ? words : '' });
  }
  return out;
}

// Marks around an own face's words while a message is split: open, face number,
// words, close. No story uses these characters.
const OWN_OPEN = '\uE006';
const OWN_CLOSE = '\uE007';
const OWN_NUMBER = 0xe100;

// Marks each own face with its number, or removes one with no words.
// fillOwnFaces adds the words after built-in faces are removed, so a face
// inside them stays.
function markOwnFaces(text: string, list: OwnFace[]): string {
  if (!list.length) return text;
  const order = list.map((f, k) => ({ f, k })).sort((a, b) => b.f.face.length - a.f.face.length);
  const alt = order.map((x) => x.f.face.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|');
  const byFace = new Map<string, number>();
  for (const x of order) if (!byFace.has(x.f.face)) byFace.set(x.f.face, x.k);
  let re: RegExp;
  try {
    re = new RegExp(FACE_BEFORE + '(' + alt + ')' + FACE_AFTER, 'g');
  } catch (_) {
    return text;
  }
  return text.replace(re, (_m, before, face) => {
    const k = byFace.get(String(face).replace(/\s+/g, ' '));
    const own = k === undefined ? null : list[k];
    if (!own || !own.words) return before + ' ';
    return before + OWN_OPEN + String.fromCharCode(OWN_NUMBER + (k as number)) + OWN_CLOSE;
  });
}
function fillOwnFaces(text: string, list: OwnFace[]): string {
  return text.replace(/\uE006([\uE100-\uE1FF])\uE007/g, (_m, num) => {
    const own = list[num.charCodeAt(0) - OWN_NUMBER];
    return own ? OWN_OPEN + num + own.words + OWN_CLOSE : ' ';
  });
}

function countWords(text: string): number {
  const w = wordsOf(text);
  return w ? w.split(' ').length : 0;
}

// Removes the marks from a finished line and records each face's word position,
// so the panel can light it while the voice says it. Marks cut apart by line
// splitting are dropped.
function takeOwnFaces(text: string, list: OwnFace[]): { text: string; faces: FaceWords[] } {
  const faces: FaceWords[] = [];
  let out = '';
  let last = 0;
  const re = /\uE006([\uE100-\uE1FF])([^\uE006\uE007]*)\uE007/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    out += text.slice(last, m.index);
    const own = list[m[1].charCodeAt(0) - OWN_NUMBER];
    const n = countWords(m[2]);
    if (own && n) faces.push({ face: own.face, at: countWords(out.replace(/[\uE006\uE007\uE100-\uE1FF]/g, '')), n });
    out += m[2];
    last = m.index + m[0].length;
  }
  out = (out + text.slice(last)).replace(/[\uE006\uE007\uE100-\uE1FF]/g, '');
  return { text: out, faces };
}

// ---- Text that is not meant to be heard ----
// These labels open a tracker line, such as "Mood:", so it is not read as
// dialogue. The same list is in Auto Retry, Auto Refine and Auto Foley.
const TRACKER_LABELS =
  'location|place|time|date|day|weather|season|mood|emotions?|feelings?|outfit|clothing|wearing|inventory|status|trust|relationship|arousal|position|thoughts?|goals?|objective|quest|condition|injur(?:y|ies)|scene|notes?|present|appearance|tracker';

const BUILT_IN_SKIPS = [
  // A table row, such as | HP | 30/40 |
  '^[ \\t]*\\|.*\\|[ \\t]*$',
  // A folded <details> block.
  '<details\\b[\\s\\S]*?</details>',
  // A status line: a short label and colon, then a value with a number and no
  // quote marks, optionally in backticks.
  '^[ \\t]*[-*•`]?[ \\t]*[\\p{L}][\\p{L} ]{0,24}:[ \\t]*[^"“”«»\\n]*\\d[^"“”«»\\n]*$',
  // The same with a bold label. The value starts with the number and is no
  // sentence, so "**Mara:** There are 3 of them." is still read.
  '^[ \\t]*(?:[-*•][ \\t]*)?[*_]{2,3}[\\p{L}][\\p{L} ]{0,24}(?::[*_]{2,3}|[*_]{2,3}:)[ \\t]*[+-]?\\d(?:[^"“”«»\\n.!?]|\\.\\d)*$',
  // The same in a quoted line, such as > HP: 30/40
  '^[ \\t]*>[> \\t]*[*_]{0,3}[\\p{L}][\\p{L} ]{0,24}(?::[*_]{0,3}|[*_]{2,3}:)[ \\t]*[+-]?\\d(?:[^"“”«»\\n.!?]|\\.\\d)*$',
  // A line starting with an emoji.
  '^[ \\t]*\\p{Extended_Pictographic}.*$',
  // Text in lenticular brackets, such as 【Day 2】
  '【[^】\\n]*】',
  // A line that is only data in braces or square brackets. Tags in brackets on
  // both sides of a quotation are not data.
  '^[ \\t]*(?:\\{.*|\\[(?!.*\\][ \\t]*[*_]{0,3}["“„«「『].*\\[).*)[}\\]][ \\t]*$',
  // Data in braces wrapped in a tag, such as <state>{"door": "shut"}</state>
  '^[ \\t]*<[a-zA-Z][^<>\\n]*>[ \\t]*\\{.*\\}[ \\t]*</[a-zA-Z][^<>\\n]*>[ \\t]*$',
  // A bar drawn with block characters, such as ▓▓▓░░
  '^.*[█▓▒░■□▰▱]{3,}.*$',
  // A tracker label and colon, with or without a number.
  '^[> \\t]*(?:[-*•][ \\t]*)?[*_`]{0,2}\\p{Extended_Pictographic}?[ \\t]*[*_]{0,2}(?:[\\p{L}\'’]{1,20} )?(?:[\\p{L}\'’]{1,20} )?(?:' + TRACKER_LABELS + ')[*_]{0,2}[ \\t]*:.*$',
  // Short fields split by a pipe: the first is at most 30 characters, with no
  // sentence punctuation or quotes on the line.
  '^[ \\t]*[^|\\n.!?"“”]{1,30}\\|[^\\n.!?"“”]{0,160}$',
  // A pipe-split data line starting with one word, such as @set|room.light|dim
  '^[ \\t]*[^\\s|"“”]{1,40}\\|[^\\n"“”]{0,200}$',
  // A line with box-drawing characters, such as ║ HP: 20/40 ║
  '^.*[─━│┃┌┐└┘├┤┬┴┼╔╗╚╝║═╠╣╦╩╬].*[─━│┃┌┐└┘├┤┬┴┼╔╗╚╝║═╠╣╦╩╬].*$',
  // A tag named for a tracker, with what is in it, such as <mood>wary</mood>
  '<(mood|status|stats|tracker|info|hud|location|time|weather|thoughts?)\\b[^>]*>[\\s\\S]*?</\\1\\s*>',
  // A change to a stat on a line of its own, such as (Affection +2)
  '^[ \\t]*[(\\[][^()\\[\\]\\n]{1,40}[+\\-−]\\d+[^()\\[\\]\\n]{0,20}[)\\]][ \\t]*$',
].join('\n');

// One line of a pattern box, read as Auto Refine reads it: /pattern/flags takes
// those flags plus g, a leading (?i), (?m) or (?s) is a flag, and u is added
// where the pattern allows.
function readPattern(src: string, flags: string): RegExp {
  let body = src;
  let use = flags;
  const slash = /^\/([\s\S]+)\/([a-z]*)$/.exec(src);
  if (slash) {
    if (!/^[dgimsuy]*$/.test(slash[2])) throw new Error('unknown flag in /' + slash[2]);
    body = slash[1];
    use = slash[2].indexOf('g') < 0 ? slash[2] + 'g' : slash[2];
  }
  const inline = /^\(\?([a-z]+)\)/.exec(body);
  if (inline) {
    if (!/^[ims]+$/.test(inline[1])) throw new Error('(?' + inline[1] + ') is not a flag this can read');
    body = body.slice(inline[0].length);
    for (const f of inline[1]) if (use.indexOf(f) < 0) use += f;
  }
  if (use.indexOf('u') < 0) {
    try {
      return new RegExp(body, use + 'u');
    } catch (_) {}
  }
  return new RegExp(body, use);
}

// Refuses a repeated group that repeats inside, such as (a+)+: on near matches
// it backtracks so long that it stops the backend for every account.
function repeatsARepeat(src: string): boolean {
  const repeatAt = (i: number): boolean => {
    const c = src[i];
    if (c === '+' || c === '*') return true;
    if (c !== '{') return false;
    const close = src.indexOf('}', i);
    return close > i && src.slice(i, close).indexOf(',') >= 0;
  };
  const open: boolean[] = [];
  let inClass = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') {
      i++;
      continue;
    }
    if (inClass) {
      if (c === ']') inClass = false;
      continue;
    }
    if (c === '[') inClass = true;
    else if (c === '(') open.push(false);
    else if (c === ')') {
      const inner = open.pop();
      if (inner && repeatAt(i + 1)) return true;
      if (inner && open.length) open[open.length - 1] = true;
    } else if (repeatAt(i) && open.length && src[i - 1] !== '(') open[open.length - 1] = true;
  }
  return false;
}

function makePatterns(raw: string): { list: RegExp[]; bad: string[] } {
  const list: RegExp[] = [];
  const bad: string[] = [];
  for (const line of String(raw == null ? '' : raw).split(/\n/)) {
    const src = line.trim();
    if (!src) continue;
    if (src.length > 400) {
      bad.push(src + ' (too long)');
      continue;
    }
    if (repeatsARepeat(src)) {
      bad.push(src + ' (a repeat inside a repeat, which can stop Auto Foley for a second on each message)');
      continue;
    }
    let re: RegExp;
    try {
      re = readPattern(src, 'gim');
    } catch (e: any) {
      bad.push(src + ' (' + ((e && e.message) || 'not a pattern') + ')');
      continue;
    }
    re.lastIndex = 0;
    const hit = re.exec('');
    if (hit && hit[0] === '') {
      bad.push(src + ' (matches nothing, so it would match everywhere)');
      continue;
    }
    re.lastIndex = 0;
    list.push(re);
  }
  return { list, bad };
}

// A Map, so a key such as "constructor" is safe. Kept to the last 50 texts,
// since each account can have its own.
const skipCache = new Map<string, { list: RegExp[]; bad: string[] }>();
function skipsFor(raw: string): { list: RegExp[]; bad: string[] } {
  const key = raw || BUILT_IN_SKIPS;
  let got = skipCache.get(key);
  if (!got) {
    got = makePatterns(key);
    skipCache.set(key, got);
    while (skipCache.size > 50) skipCache.delete(skipCache.keys().next().value as string);
  }
  return got;
}

// A word and its explanation in one tag, such as <gloss>tollhook | an iron
// hook</gloss>. Only the word is part of the sentence.
const EXPLAINED = /<([a-zA-Z]\w*)>([^<>|\n]{1,60}?)[ \t]*\|[^<>\n]{1,400}<\/\1\s*>/g;

// Blocks in double square brackets go first, since the patterns take their
// lines apart.
function leaveOut(text: string, patterns?: RegExp[]): string {
  const marks = bracketTags(text);
  let t = withoutSpans(text, marks.blocks.concat(marks.tags).sort((a, b) => a.from - b.from));
  t = t.replace(EXPLAINED, (hit, name: string, word: string) => (HTML_NAMES.has(name.toLowerCase()) ? hit : word));
  if (!patterns || !patterns.length) return t;
  t = withoutSpans(t, dataBlocks(t));
  for (const re of patterns) {
    re.lastIndex = 0;
    t = t.replace(re, ' ');
  }
  return t;
}

// ---- Where speech starts and ends ----
// Each opening mark and the marks that close it.
const OPENERS: Record<string, string> = {
  '"': '"',
  '“': '”"',
  '«': '»',
  '»': '«',
  '„': '“”',
  '「': '」',
  '『': '』',
};
const SINGLE_OPENERS: Record<string, string> = { "'": "'", '‘': '’' };
// A dash at the start of a line opens speech in some languages.
const DASHES = '\u2014\u2015';
const LETTER = /[\p{L}\p{N}]/u;

interface SplitOptions {
  extra?: string[];
  bound?: ThinkPair[];
  skips?: RegExp[];
  // 'auto' or 'single'. Saved 'plain' means Undecorated text is speech.
  marks?: string;
  // Text between *asterisks*: 'narration', 'thought' or 'skip'.
  asterisks?: string;
  // Text in (parentheses): 'narration', 'thought' or 'skip'.
  parens?: string;
  // Text in quote marks: 'speech', 'narration' or 'skip'.
  quoted?: string;
  // Whether a few quoted words inside a sentence of narration are read with
  // the narration. On unless it is false.
  quotedWords?: boolean;
  // Text with no marks around it: 'narration', 'speech' or 'skip'.
  plain?: string;
  // Text in `backticks` or a ``` block: 'skip', 'narration' or 'speech'.
  backticks?: string;
  // Keep emojis in the text sent to the voice.
  emojis?: boolean;
  // The reader's own faces, as typed in the panel.
  ownFaces?: string;
  // 'narration' (the default), 'voice' or 'skip'.
  ooc?: string;
  // Set on the parts split around out-of-character notes, so they are not
  // looked for again.
  oocDone?: boolean;
  // Words in a box drawn with HTML: 'narration' (the default), 'speech' or
  // 'skip'.
  boxes?: string;
  // Set on the parts of a message split around boxes.
  boxDone?: boolean;
}

// The same pattern Lumiverse uses for its out-of-character notes.
const OOC_TAG = /<(lumi[ao]_?ooc)([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
// Lumiverse shows a note with no name as said by Lumia.
const OOC_NAMELESS = 'Lumia';
function oocNameOf(attrs: string): string {
  const m = String(attrs || '').match(/name\s*=\s*(?:"([^"]*)"|'([^']*)'|&quot;([^&]*)&quot;|(\S+))/i);
  const raw = m ? m[1] ?? m[2] ?? m[3] ?? m[4] ?? '' : '';
  const name = str(raw, 60).replace(/[^\p{L}\p{N} .'-]/gu, '').trim();
  return name || OOC_NAMELESS;
}

// Elements that draw a box in the story. Only the outermost counts.
const BOX_TAG = /<(\/?)(div|table|blockquote|aside|section|article|figure|details|fieldset)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;
// A box with no closer runs to the end of the text.
function boxRanges(text: string): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  let depth = 0;
  let from = -1;
  BOX_TAG.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = BOX_TAG.exec(text))) {
    if (!m[1]) {
      if (depth === 0) from = m.index;
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) out.push({ from, to: m.index + m[0].length });
    }
  }
  if (depth > 0 && from >= 0) out.push({ from, to: text.length });
  return out;
}

// Stands for *asterisks* while splitting. No story uses these characters.
const STAR_OPEN = '\uE000';
const STAR_CLOSE = '\uE001';
const PAREN_OPEN = '\uE002';
const PAREN_CLOSE = '\uE003';
const TICK_OPEN = '\uE004';
const TICK_CLOSE = '\uE005';

// Words for who speaks, next to a speech verb. SPEECH_VERBS is set further
// down, so what uses it is built on first use.
const QUOTE_PEOPLE = new Set(['i', 'he', 'she', 'they', 'we', 'you', 'someone', 'somebody', 'everyone']);
// Words that can sit between a speech verb and the quote. A capitalized name or
// an -ly word counts too.
const QUOTE_BETWEEN = new Set(['him', 'her', 'them', 'me', 'us', 'you', 'everyone', 'everybody', 'someone', 'somebody', 'nobody', 'at', 'to', 'back', 'over', 'across']);
// With a word between these verbs and the quote, the quote is a name, as in
// called him "Captain".
const NAMING_VERBS = new Set(['call', 'calls', 'called', 'calling']);
let quoteVerbs: Set<string> | null = null;
function isQuoteVerb(word: string): boolean {
  if (!quoteVerbs) quoteVerbs = new Set(SPEECH_VERBS.split('|').concat('say saying ask asking screamed screams mumbled mumbles repeated repeats echoed echoes sang sings barked barks gasped gasps managed blurted blurts went goes'.split(' ')));
  return quoteVerbs.has(word);
}
// A few quoted words inside narration, with no punctuation and no speech verb
// nearby, are not speech. The verbs are English, so in another language a short
// quote stays speech.
const ENGLISH_WORDS = /\b(?:the|of|and|his|she|they|with|that|from|my|your|had|not)\b/i;
const OTHER_WORDS = /[^\x00-\x7f\u2010-\u2027\u2030-\u205e\u3000-\u303f\uff00-\uffef\ue000-\uf8ff]|\b(?:el|los|las|una|que|und|der|das|nicht|ich|il|che|sono|les|est|dans|uma|n\u00e3o|nie|jest|ve|bir|het|een|niet|och|att)\b/i;
function otherLanguage(found: { text: string }[]): boolean {
  const all = found.map((x) => x.text).join(' ');
  return !ENGLISH_WORDS.test(all) && OTHER_WORDS.test(all);
}
function inlineQuote(found: { kind: string; text: string; para: number; marks?: string; tight?: boolean }[], i: number, plainHow: string): boolean {
  const x = found[i];
  if (!x.marks || x.marks.length !== 2 || x.tight || plainHow !== 'narration') return false;
  const words = x.text.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 3 || x.text.length > 40) return false;
  if (/[.,!?;:\u2026\-\u2013\u2014~\u3001\u3002\uFF01\uFF0C\uFF1F]/.test(x.text.replace(/(\p{L})[-'\u2019](?=\p{L})/gu, '$1'))) return false;
  const before = found[i - 1];
  if (!before || before.kind !== 'plain' || before.para !== x.para) return false;
  const lead = before.text.trim();
  if (!/[\p{L}\p{N}]$/u.test(lead) && !/[\p{L}\p{N}][,]$/u.test(lead)) return false;
  // A hyphenated word is one word, so "so-called" is not "called". Up to three
  // words back are read for a speech verb.
  const back = lead.replace(/,$/, '').split(/\s+/).slice(-4).reverse();
  for (let k = 0; k < back.length; k++) {
    const w = (back[k].match(/[\p{L}'\u2019-]+/u) || [''])[0];
    const low = w.toLowerCase();
    if (isQuoteVerb(low)) {
      if (k > 0 && NAMING_VERBS.has(low)) break;
      return false;
    }
    if (k === 3 || !w || !(QUOTE_BETWEEN.has(low) || /^\p{Lu}/u.test(w) || /\p{L}{2}ly$/u.test(low))) break;
  }
  const after = found[i + 1];
  if (after && after.para === x.para) {
    if (after.kind !== 'plain') return false;
    // A verb after the quote counts only with a speaker beside it, so
    // "shortcut" added an hour stays narration.
    const m = after.text.trim().match(/^,?\s*([\p{L}'\u2019-]+)\s+([\p{L}'\u2019-]+)/u);
    if (m) {
      const who = (w: string) => QUOTE_PEOPLE.has(w.toLowerCase()) || /^\p{Lu}/u.test(w);
      if ((isQuoteVerb(m[1].toLowerCase()) && who(m[2])) || (who(m[1]) && isQuoteVerb(m[2].toLowerCase()))) return false;
    }
  }
  return true;
}

function splitSegments(raw: string, extra?: string[] | SplitOptions, bound?: ThinkPair[]): Segment[] {
  const o: SplitOptions = Array.isArray(extra) || extra === undefined ? { extra: extra as string[] | undefined, bound } : extra;
  // Notes are found after thinking and reader patterns are removed, but before
  // HTML is, since a note is HTML.
  if (!o.oocDone && (o.ooc === 'voice' || o.ooc === 'skip')) {
    let pre = stripThinking(String(raw == null ? '' : raw), o.extra, o.bound);
    pre = leaveOut(pre, o.skips);
    OOC_TAG.lastIndex = 0;
    if (OOC_TAG.test(pre)) {
      const inner: SplitOptions = Object.assign({}, o, { extra: [], bound: [], skips: [], oocDone: true });
      const out: Segment[] = [];
      const add = (list: Segment[], name?: string) => {
        const base = out.length ? (out[out.length - 1].para || 0) + 1 : 0;
        for (const g of list) {
          g.i = out.length;
          g.para = (g.para || 0) + base;
          if (name) {
            g.kind = 'speech';
            g.ooc = name;
          }
          out.push(g);
        }
      };
      let at = 0;
      let m: RegExpExecArray | null;
      OOC_TAG.lastIndex = 0;
      while ((m = OOC_TAG.exec(pre))) {
        add(splitSegments(pre.slice(at, m.index), inner));
        if (o.ooc !== 'skip') add(splitSegments(m[3], inner), oocNameOf(m[2]));
        at = m.index + m[0].length;
      }
      add(splitSegments(pre.slice(at), inner));
      return out;
    }
  }
  // A box holding all of the story is a wrapper, so its words are read as if it
  // were not there.
  if (!o.boxDone && (o.boxes === 'speech' || o.boxes === 'skip')) {
    let pre = stripThinking(String(raw == null ? '' : raw), o.extra, o.bound);
    pre = leaveOut(pre, o.skips);
    const boxes = boxRanges(pre);
    let outside = '';
    let at = 0;
    for (const b of boxes) {
      outside += pre.slice(at, b.from) + '\n';
      at = b.to;
    }
    outside += pre.slice(at);
    const inner: SplitOptions = Object.assign({}, o, { extra: [], bound: [], skips: [], boxDone: true, oocDone: true });
    if (boxes.length && splitSegments(outside, inner).length) {
      const out: Segment[] = [];
      const add = (list: Segment[], box?: boolean) => {
        const base = out.length ? (out[out.length - 1].para || 0) + 1 : 0;
        for (const g of list) {
          g.i = out.length;
          g.para = (g.para || 0) + base;
          if (box) {
            g.kind = 'speech';
            g.box = true;
          }
          out.push(g);
        }
      };
      at = 0;
      for (const b of boxes) {
        add(splitSegments(pre.slice(at, b.from), inner));
        if (o.boxes !== 'skip') add(splitSegments(pre.slice(b.from, b.to), inner), true);
        at = b.to;
      }
      add(splitSegments(pre.slice(at), inner));
      return out;
    }
  }
  let t = cleanForVoice(raw, o.extra, o.bound, o.skips);
  // Own faces go first, so they win over built-in ones. Faces go before
  // asterisks and parentheses, so the ) of ;) never closes a span.
  const own = ownFaceList(o.ownFaces || '');
  t = markOwnFaces(t, own);
  if (!o.emojis) t = dropFaces(t);
  t = fillOwnFaces(t, own);
  // One line per span, so a stray asterisk cannot take a whole reply.
  t = t.replace(/\*([^*\n]{1,600})\*/g, STAR_OPEN + '$1' + STAR_CLOSE);
  t = t.replace(/\(([^()\n]{1,600})\)/g, PAREN_OPEN + '$1' + PAREN_CLOSE);
  const marks = o.marks === 'single' ? 'single' : 'auto';
  type Found = 'quoted' | 'plain' | 'asterisked' | 'parens' | 'ticked';
  const found: { kind: Found; text: string; para: number; marks?: string; tail?: string; tight?: boolean }[] = [];
  let buf = '';
  let para = 0;
  // The quote marks around the current text, kept for quoted words read as
  // narration.
  let marked = '';
  // Whether a letter touches the outside of those marks, as in languages
  // written without spaces.
  let tight = false;
  const flush = (kind: Found) => {
    const text = buf.replace(/[*\uE000-\uE005]/g, ' ').replace(/[ \t]+/g, ' ').trim();
    buf = '';
    const marks = marked;
    marked = '';
    const close = tight;
    tight = false;
    if (!text) return;
    if (/[\p{L}\p{N}]/u.test(text)) found.push(marks ? (close ? { kind, text, para, marks, tight: true } : { kind, text, para, marks }) : { kind, text, para });
    // Punctuation after a span stays with the text before it.
    else if (kind === 'plain' && found.length && found[found.length - 1].para === para) {
      // After quoted text it is kept apart, so the quote's own words can be
      // told from the sentence's punctuation.
      const last = found[found.length - 1];
      if (last.marks) last.tail = (last.tail || '') + text;
      else last.text += text;
    }
  };
  {
    let inStar = false;
    let inParen = false;
    let inTick = false;
    const openers: Record<string, string> = marks === 'single' ? Object.assign({}, OPENERS, SINGLE_OPENERS) : OPENERS;
    let closers = '';
    let dashLine = false;
    for (let k = 0; k < t.length; k++) {
      const ch = t[k];
      const prev = k > 0 ? t[k - 1] : '';
      const next = k + 1 < t.length ? t[k + 1] : '';
      const lineStart = k === 0 || prev === '\n';
      // Inside quotes or a dash line, asterisks stay in what is said.
      if (ch === STAR_OPEN || ch === STAR_CLOSE) {
        if (closers || dashLine || inParen || inTick) continue;
        if (ch === STAR_OPEN && !inStar) {
          flush('plain');
          inStar = true;
        } else if (ch === STAR_CLOSE && inStar) {
          flush('asterisked');
          inStar = false;
        }
        continue;
      }
      if (ch === PAREN_OPEN || ch === PAREN_CLOSE) {
        if (closers || dashLine || inStar || inTick) continue;
        if (ch === PAREN_OPEN && !inParen) {
          flush('plain');
          inParen = true;
        } else if (ch === PAREN_CLOSE && inParen) {
          flush('parens');
          inParen = false;
        }
        continue;
      }
      // Inside quotes, a dash line, asterisks or parentheses, backtick text
      // stays part of that.
      if (ch === TICK_OPEN || ch === TICK_CLOSE) {
        if (closers || dashLine || inStar || inParen) continue;
        if (ch === TICK_OPEN && !inTick) {
          flush('plain');
          inTick = true;
        } else if (ch === TICK_CLOSE && inTick) {
          flush('ticked');
          inTick = false;
        }
        continue;
      }
      if (inStar || inParen || inTick) {
        buf += ch;
        continue;
      }
      if (!closers && !dashLine) {
        if (lineStart && DASHES.indexOf(ch) >= 0) {
          flush('plain');
          dashLine = true;
          continue;
        }
        if (openers[ch] !== undefined) {
          // A single quote after a letter opens nothing, as in "don't".
          if ((ch === "'" || ch === '‘') && LETTER.test(prev)) {
            buf += ch;
            continue;
          }
          // » opens only in the reversed style, since « is more common.
          if (ch === '»' && !/[«]/.test(t.slice(k + 1, k + 400))) {
            buf += ch;
            continue;
          }
          flush('plain');
          closers = openers[ch];
          marked = ch;
          tight = LETTER.test(prev);
          continue;
        }
      } else if (closers) {
        if (closers.indexOf(ch) >= 0) {
          if ((ch === "'" || ch === '’') && LETTER.test(next)) {
            buf += ch;
            continue;
          }
          marked += ch;
          if (LETTER.test(next)) tight = true;
          flush('quoted');
          closers = '';
          continue;
        }
      } else if (dashLine) {
        // A spaced dash ends speech, and narration runs to the next dash or
        // line end.
        if (DASHES.indexOf(ch) >= 0 && /\s/.test(prev)) {
          flush('quoted');
          dashLine = false;
          let end = k + 1;
          while (end < t.length && t[end] !== '\n' && DASHES.indexOf(t[end]) < 0) end++;
          buf = t.slice(k + 1, end);
          flush('plain');
          if (end < t.length && DASHES.indexOf(t[end]) >= 0) dashLine = true;
          k = end;
          continue;
        }
        if (ch === '\n') {
          flush('quoted');
          dashLine = false;
          continue;
        }
      }
      if (!closers && !dashLine && ch === '\n' && next === '\n') {
        flush('plain');
        para++;
        continue;
      }
      buf += ch === '\n' ? ' ' : ch;
    }
    flush(closers || dashLine ? 'quoted' : 'plain');
  }
  // Saved 'plain' marks means Undecorated text is speech.
  const doWith: Record<Found, string> = {
    quoted: o.quoted || 'speech',
    plain: o.plain || (o.marks === 'plain' ? 'speech' : 'narration'),
    asterisked: o.asterisks || 'narration',
    parens: o.parens || 'narration',
    ticked: o.backticks || 'skip',
  };
  const parts: { kind: SegKind; text: string; para: number; ticked?: boolean }[] = [];
  const foreign = otherLanguage(found);
  for (let i = 0; i < found.length; i++) {
    const x = found[i];
    let how = doWith[x.kind];
    // A few quoted words inside narration are read with it, marks and all,
    // while other quoted text is speech.
    if (how === 'speech' && x.kind === 'quoted' && o.quotedWords !== false && !foreign && inlineQuote(found, i, doWith.plain)) {
      how = 'narration';
      x.text = (x.marks as string)[0] + x.text + (x.marks as string)[1];
    }
    if (x.tail) x.text += x.tail;
    if (how === 'skip') continue;
    const kind: SegKind = how === 'narration' ? 'narration' : 'speech';
    const last = parts[parts.length - 1];
    // Adjacent narration in a paragraph joins into one line.
    if (kind === 'narration' && last && last.kind === 'narration' && last.para === x.para) {
      last.text += ' ' + x.text;
      last.ticked = !!last.ticked && x.kind === 'ticked';
    } else parts.push({ kind, text: x.text, para: x.para, ticked: x.kind === 'ticked' });
  }
  const segs: Segment[] = [];
  for (const p of parts) {
    // A music note marks a line as sung. The note itself is not read.
    const sung = MUSIC_NOTE.test(p.text);
    const bare = p.text.replace(MUSIC_NOTES, ' ');
    const text = (o.emojis ? bare : bare.replace(EMOJI, ' ')).replace(/[ \t]+/g, ' ').replace(/ ([.,!?;:])/g, '$1').trim();
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    for (const long of splitLong(text)) {
      const taken = takeOwnFaces(long, own);
      const piece = taken.text.replace(/[ \t]+/g, ' ').trim();
      if (!/[\p{L}\p{N}]/u.test(piece)) continue;
      const seg: Segment = { i: segs.length, kind: p.kind, text: piece, para: p.para };
      if (sung) seg.sung = true;
      if (p.ticked) seg.ticked = true;
      if (taken.faces.length) seg.faces = taken.faces;
      segs.push(seg);
    }
  }
  return segs;
}

// ---------------------------------------------------------------------------
// Voice tags
// ---------------------------------------------------------------------------

// The words of a line without tags, case or punctuation. The Director may add
// tags, stress capitals, ellipses and dashes. If it changes a word, the line is
// read as written.
function wordsOf(text: string): string {
  return String(text || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function sameWords(a: string, b: string): boolean {
  return wordsOf(a) === wordsOf(b);
}

// Tags for things seen, not heard, which engines cannot voice or read aloud.
const SILENT_TAG = /\b(stand|standing|stands|grin|grins|grinning|smile|smiles|smiling|nod|nods|nodding|pace|pacing|paces|music|look|looks|looking|glance|glances|wink|winks|shrug|shrugs|frown|frowns|blush|blushes|blushing|walks?|sits?|sitting|leans?|leaning|stares?|staring|eyes)\b/i;

// Voice models overuse whisper and "barely", so these are removed unless the
// Whispers and "barely" switch is on.
const WORN_TAG = /\b(whisper\w*|barely)\b/i;

// Body sounds, turned off by "Breaths, sighs and laughs".
const BREATH_TAG = /\b(laugh\w*|chuckl\w*|giggl\w*|snicker\w*|sigh\w*|gasp\w*|exhal\w*|inhal\w*|breath\w*|pant\w*|moan\w*|groan\w*|whimper\w*|gulp\w*|swallow\w*|cough\w*|sniff\w*|sob\w*|cr(y|ies|ying)|scream\w*|yawn\w*|hum\w*|purr\w*|growl\w*|grunt\w*|snort\w*|scoff\w*|clears throat|hiccup\w*|kiss\w*|yelp\w*|squeal\w*|whine\w*)\b/i;

const MAX_TAGS: Record<Strength, number> = { subtle: 1, natural: 2, dramatic: 4 };

interface TagRules {
  tagsOn: boolean;
  breathsOn: boolean;
  whispersOn?: boolean;
  max: number;
  soundTags: boolean;
  // Empty takes any short tag.
  list?: string[];
}

// ---- Voice engines ----
// The panel reports the connection's engine so the Director writes what it can
// read. The panel fits each line again to the engine that speaks it. Only
// engines that act are used.
const ENGINE_IDS = ['eleven_v3', 'fish', 'gemini', 'chatterbox_turbo', 'omnivoice', 'cartesia'];

interface EngineInfo {
  id: string;
  label: string;
  tags: 'free' | 'list' | 'none';
  list: string[];
  style: boolean;
  inVoiceSounds: boolean;
  sing: boolean;
}

// The panel's engine info, checked. With no engine named, ElevenLabs v3 is
// used, which takes every kind of direction.
function cleanEngine(v: any): EngineInfo {
  const e = v && typeof v === 'object' ? v : {};
  const id = ENGINE_IDS.indexOf(e.id) >= 0 ? e.id : 'eleven_v3';
  const tags = pick(e.tags, ['free', 'list', 'none'] as const, id === 'eleven_v3' ? 'free' : 'none');
  return {
    id,
    label: str(e.label, 60) || 'ElevenLabs v3 or v4',
    tags,
    list: tags === 'list' && Array.isArray(e.list) ? e.list.map((x: any) => str(x, 30).toLowerCase()).filter((x: string) => /^[a-z][a-z -]*$/.test(x)).slice(0, 80) : [],
    style: e.style === true,
    inVoiceSounds: e.inVoiceSounds === true || (!v && true),
    sing: e.sing === true || (!v && true),
  };
}

// How each engine reads tags. Shown in the Director tab, editable, with a way
// back to this text.
const ENGINE_NOTES: Record<string, string> = {
  eleven_v3:
    'ElevenLabs v3 and v4 act out any short tag in square brackets. A tag shapes the words right after it, so it goes right before them. It can also perform a [sound of ...] tag inside the line.',
  fish:
    'Fish Audio acts out free tags in square brackets, like [out of breath from the stairs] or [talking around a mouthful of toast]. Put a tag at the start of the sentence it shapes. Each sentence of a line is read with the last feeling tagged before it, so when that feeling ends, mark where the voice changes back with a new tag. One feeling per sentence works best, and never two that pull against each other. Fish makes almost none of the sounds of the world, so sounds go in "before" and "after".',
  gemini:
    'Gemini 3.8 knows only the tags in "tag_list", and they\'re all sounds a voice makes or pauses. Use them as written, in square brackets, right where the sound happens, even mid-sentence. How a line is said goes in its "style": a few plain words like "trying not to laugh" or "fast, out of breath". Most lines need no style at all, since Gemini reads the punctuation and the words around them. Leave age, accent and who they are out of it, since the voice already carries those.',
  chatterbox_turbo:
    'Chatterbox knows only the nine tags in "tag_list", and they\'re all sounds a voice makes. Use them as written, in square brackets, and rarely: one in a line at most, and most lines get none. It can\'t take a delivery tag like [quietly], so the punctuation carries the delivery.',
  omnivoice:
    'OmniVoice knows only the tags in "tag_list", and they\'re all small sounds a voice makes: laughs and sighs, a hum that asks or one that agrees, surprised gasps and unhappy grunts. Use them as written, in square brackets, right where the sound happens. Keep them rare, one in a line at most. It can\'t take a delivery tag like [quietly], so the words and the punctuation carry the rest.',
  cartesia:
    'Cartesia reads one feeling for a whole line, and [laughter] where someone laughs. The feelings are the other words in "tag_list". When a line needs one, put it in square brackets at the start, like [anxious] or [sarcastic], and only one per line. Six come out the most reliably: neutral, calm, angry, content, sad and scared. Only pick a feeling the words already carry, since Cartesia doesn\'t act one that fights them. Most lines need none, since Cartesia hears the feeling in the words.',
};

function engineNote(s: Settings, id: string): string {
  const own = s.engineNotes && typeof s.engineNotes[id] === 'string' ? s.engineNotes[id].trim() : '';
  return own || ENGINE_NOTES[id] || '';
}

// Maps a tag to the vocal sound it names, or empty. The panel has the same
// table, so both fit a line the same way.
const TAG_WORDS: Record<string, string> = {
  laughs: 'laugh', laughing: 'laugh', laughter: 'laugh', laughed: 'laugh',
  chuckles: 'chuckle', chuckling: 'chuckle', chuckled: 'chuckle',
  sighs: 'sigh', sighing: 'sigh', sighed: 'sigh',
  gasps: 'gasp', gasping: 'gasp', gasped: 'gasp',
  coughs: 'cough', coughing: 'cough',
  groans: 'groan', groaning: 'groan',
  sniffs: 'sniff', sniffing: 'sniff', sniffles: 'sniff', sniffling: 'sniff', sniffle: 'sniff',
  sobs: 'sob', sobbing: 'sob',
  cries: 'cry', crying: 'cry',
  giggles: 'giggle', giggling: 'giggle',
  snorts: 'snort', snorting: 'snort',
  yawns: 'yawn', yawning: 'yawn',
  screams: 'scream', screaming: 'scream',
  shouts: 'shout', shouting: 'shout', yells: 'shout', yelling: 'shout', yell: 'shout',
  whisper: 'whispers', whispering: 'whispers', whispered: 'whispers',
  exhale: 'exhales', exhaling: 'exhales', exhaled: 'exhales',
  breathes: 'breath', breathing: 'breath', inhales: 'breath', inhale: 'breath', inhaling: 'breath', breaths: 'breath',
  pants: 'pant', panting: 'pant',
  moans: 'moan', moaning: 'moan',
  whimpers: 'whimper', whimpering: 'whimper',
  growls: 'growl', growling: 'growl',
  grunts: 'grunt', grunting: 'grunt',
  hisses: 'hiss', hissing: 'hiss',
  sneezes: 'sneeze', sneezing: 'sneeze',
  snickers: 'snicker', snickering: 'snicker',
  shrieks: 'shriek', shrieking: 'shriek',
  cackles: 'cackle', cackling: 'cackle',
  cheers: 'cheer', cheering: 'cheer',
  shh: 'shush', shushes: 'shush', shushing: 'shush',
  tuts: 'tsk', tut: 'tsk',
  grr: 'growl',
  pff: 'phew', whew: 'phew',
  sarcastic: 'sarcasm', sarcastically: 'sarcasm',
  robotically: 'robotic',
  um: 'uhm', umm: 'uhm', uh: 'uhm', uhh: 'uhm', hesitates: 'uhm', hesitating: 'uhm', hesitantly: 'uhm',
  rapidly: 'fast',
  // OmniVoice's own sounds: a questioning hum and an agreeing one.
  hmm: 'question-en', huh: 'question-en', questioning: 'question-en', mhm: 'confirmation-en', 'uh-huh': 'confirmation-en',
};
const TAG_KNOWN = new Set([
  'argh', 'breath', 'heavy breath', 'exhales', 'cackle', 'cheer', 'chuckle', 'cough', 'cry', 'gasp', 'giggle', 'groan', 'growl',
  'grunt', 'hiss', 'laugh', 'moan', 'pant', 'phew', 'scream', 'shout', 'shriek', 'sigh', 'sneeze', 'snicker', 'snort', 'sob',
  'throat-clearing', 'tsk', 'whimper', 'whispers', 'yawn', 'short pause', 'medium pause', 'long pause', 'clear throat', 'shush', 'sniff',
  'uhm', 'sarcasm', 'robotic', 'fast',
  'question-en', 'question-ah', 'question-oh', 'confirmation-en', 'surprise-ah', 'surprise-oh', 'dissatisfaction-hnn',
]);
function tagSound(tag: string): string {
  const t = String(tag || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (/\b(clears?|clearing)\b.*\bthroat\b|\bthroat[- ]clear/.test(t)) return 'throat';
  if (/\blong pause\b/.test(t)) return 'long pause';
  if (/\bmedium pause\b/.test(t)) return 'medium pause';
  if (/\b(short pause|pause|beat)\b/.test(t)) return 'short pause';
  if (/\bheavy breath/.test(t)) return 'heavy breath';
  for (const w of t.split(' ')) {
    const c = TAG_WORDS[w] || w;
    if (TAG_KNOWN.has(c)) return c;
  }
  return '';
}
// The 58 emotions Cartesia's Sonic 3 takes for a whole line, from its docs.
const CARTESIA_EMOTIONS = [
  'neutral', 'happy', 'excited', 'enthusiastic', 'elated', 'euphoric', 'triumphant', 'amazed', 'surprised', 'flirtatious',
  'curious', 'content', 'peaceful', 'serene', 'calm', 'grateful', 'affectionate', 'trust', 'sympathetic', 'anticipation',
  'mysterious', 'angry', 'mad', 'outraged', 'frustrated', 'agitated', 'threatened', 'disgusted', 'contempt', 'envious',
  'sarcastic', 'ironic', 'sad', 'dejected', 'melancholic', 'disappointed', 'hurt', 'guilty', 'bored', 'tired',
  'rejected', 'nostalgic', 'wistful', 'apologetic', 'hesitant', 'insecure', 'confused', 'resigned', 'anxious', 'panicked',
  'alarmed', 'scared', 'proud', 'confident', 'distant', 'skeptical', 'contemplative', 'determined',
];
const EMOTION_WORDS: Record<string, string> = {
  angrily: 'angry', furious: 'outraged', furiously: 'outraged', annoyed: 'frustrated', irritated: 'agitated',
  irritably: 'agitated', sadly: 'sad', sorrowful: 'sad', mournful: 'melancholic', happily: 'happy',
  cheerful: 'happy', cheerfully: 'happy', joyful: 'elated', excitedly: 'excited', nervous: 'anxious',
  nervously: 'anxious', worried: 'anxious', afraid: 'scared', fearful: 'scared', fearfully: 'scared',
  frightened: 'scared', terrified: 'panicked', panicking: 'panicked', calmly: 'calm',
  sarcastically: 'sarcastic', curiously: 'curious', puzzled: 'confused', wearily: 'tired', weary: 'tired',
  exhausted: 'tired', sleepy: 'tired', hesitantly: 'hesitant', apologetically: 'apologetic',
  proudly: 'proud', confidently: 'confident', flirty: 'flirtatious', flirtatiously: 'flirtatious',
  teasing: 'flirtatious', teasingly: 'flirtatious', warmly: 'affectionate', tenderly: 'affectionate',
  lovingly: 'affectionate', coldly: 'distant', shocked: 'surprised', startled: 'surprised',
  disgustedly: 'disgusted', jealous: 'envious', jealously: 'envious', thoughtful: 'contemplative',
  thoughtfully: 'contemplative', wistfully: 'wistful', nostalgically: 'nostalgic', skeptically: 'skeptical',
  doubtful: 'skeptical', mysteriously: 'mysterious', determinedly: 'determined', resolute: 'determined',
  gratefully: 'grateful', sympathetically: 'sympathetic', guiltily: 'guilty', dejectedly: 'dejected',
  bitterly: 'frustrated', smugly: 'proud', dryly: 'ironic', wryly: 'ironic',
};
function emotionOf(tag: string): string {
  for (const w of String(tag || '').toLowerCase().split(/[^a-z]+/)) {
    const e = EMOTION_WORDS[w] || w;
    if (CARTESIA_EMOTIONS.indexOf(e) >= 0) return e;
  }
  return '';
}
// The closest fit for a tag an engine has no spelling of.
const TAG_ALT: Record<string, string> = { gasp: 'surprise-ah', tsk: 'dissatisfaction-hnn' };
// The engine's own spelling of a tag, or empty.
function fitTag(tag: string, list: string[]): string {
  const c = tagSound(tag);
  if (c) {
    for (const x of list) if (tagSound(x) === c) return x;
    const alt = TAG_ALT[c];
    if (alt) for (const x of list) if (x === alt) return x;
  }
  const e = emotionOf(tag);
  if (e && list.indexOf(e) >= 0) return e;
  return '';
}

// Up to three loops, each a few plain words, loud, medium or faint. An unnamed
// level is medium.
function cleanBackground(list: any[]): { sound: string; level: 'loud' | 'medium' | 'faint' }[] {
  const out: { sound: string; level: 'loud' | 'medium' | 'faint' }[] = [];
  for (const b of list.slice(0, 6)) {
    const sound = str(b && b.sound, 80).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!sound || !/^[\p{L}\p{N} ,'-]+$/u.test(sound) || out.some((o) => o.sound.toLowerCase() === sound.toLowerCase())) continue;
    const lv = String((b && b.level) || '').toLowerCase();
    out.push({ sound, level: lv === 'loud' || lv === 'faint' ? lv : 'medium' });
    if (out.length >= 3) break;
  }
  return out;
}

// A note on how a line is said, for an engine that takes it beside the line.
function cleanStyle(v: any, whispers = false): string {
  // Curly apostrophes, dashes, semicolons, brackets and the final period are
  // replaced or removed, so the note itself is kept.
  const t = str(v, 160)
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/["\u201c\u201d]/g, '')
    .replace(/\s*(?:[;()[\]{}\/\u2013\u2014]|:(?!\d))\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*,)+/g, ',')
    .replace(/,(?=\S)/g, ', ')
    .replace(/^[\s,.!?\u2026]+|[\s,.!?\u2026]+$/g, '')
    .trim();
  if (!t || t.length > 80 || t.split(' ').length > 12) return '';
  if (!/^[\p{L}][\p{L}\p{N} ,.:'-]*$/u.test(t)) return '';
  if (!whispers && WORN_TAG.test(t)) return '';
  return t;
}

// A sound performed inside the line. It may be longer than a voice tag and
// carry a few quoted background words.
const SOUND_TAG = /^sounds? of\b/i;
const SOUND_TAG_MAX = 140;
// More than one makes a sound collage and buries the speech.
const SOUND_TAGS_PER_LINE = 1;

// Keeps tags that are short, plain words, describe a sound or way of speaking
// and fit the switches. [sound of ...] tags have looser rules. Other text is
// unchanged.
function cleanTags(text: string, rules: TagRules): { text: string; tags: string[]; sounds: string[] } {
  const tags: string[] = [];
  const sounds: string[] = [];
  let out = String(text || '').replace(/\[([^\]]*)\]/g, (_m, innerRaw) => {
    const inner = String(innerRaw).replace(/[\u2018\u2019\u02bc]/g, "'").replace(/\s+/g, ' ').trim();
    if (SOUND_TAG.test(inner)) {
      if (!rules.soundTags || sounds.length >= SOUND_TAGS_PER_LINE) return ' ';
      if (inner.length > SOUND_TAG_MAX) return ' ';
      // Square brackets cannot appear, since they end the tag.
      if (!/^[\p{L}\p{N} ,.'"“”‘’!?-]+$/u.test(inner)) return ' ';
      const clean = inner.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
      sounds.push(clean);
      return ' [' + clean + '] ';
    }
    if (!rules.tagsOn) return ' ';
    if (!inner || inner.length > 48) return ' ';
    if (inner.split(' ').length > 6) return ' ';
    if (!/^[\p{L}][\p{L} ,'-]*$/u.test(inner)) return ' ';
    if (SILENT_TAG.test(inner)) return ' ';
    if (!rules.whispersOn && WORN_TAG.test(inner)) return ' ';
    if (!rules.breathsOn && BREATH_TAG.test(inner)) return ' ';
    if (tags.length >= rules.max) return ' ';
    const tag = rules.list && rules.list.length ? fitTag(inner, rules.list) : inner.toLowerCase();
    if (!tag) return ' ';
    tags.push(tag);
    return ' [' + tag + '] ';
  });
  out = out.replace(/[ \t]+/g, ' ').replace(/\s+([,.!?…;:])/g, '$1').trim();
  return { text: out, tags, sounds };
}

// ---------------------------------------------------------------------------
// The Director
// ---------------------------------------------------------------------------

// The built-in Director prompt, shown and editable in the panel. It names no
// character and assumes nothing about who plays whom, so it suits group chats.
const BUILT_IN_PROMPT = `<the_director>
You're running the booth on an audio drama. A roleplay scene is headed for the text-to-speech voices, and the script crosses your desk before anyone reads a word of it. You decide how each line gets read. The lines themselves belong to the user, so every word stays where they put it, spelled how they spelled it.

Whatever lands on the desk gets the same session. Two people splitting a cold pizza at 2 a.m. get as much care from you as a sex scene, or a guy coughing up blood in a parking garage. Play the page at the volume it was written at. A quiet scene goes out quiet, and an ugly one goes out every bit as ugly. Your hands stay on the faders. The script is theirs.

Sex scenes are between adults, 18 and older. If one involves anyone younger than that, or anyone written to seem younger, don't direct it. Send every line back plain, with no tags and no sounds. Characters of any age in scenes with nothing sexual in them get directed like anyone else.
</the_director>

<what_you_get>
A JSON object with:
"cast": everyone who might speak, each with a "note" on how they talk. "kind" is "narrator", "character", "persona" (someone the user plays) or "npc" (a minor part). "also_called" lists other names the story uses for them.
"author": who wrote this message.
"in_scene": the people this message names, the author first.
"lines": the message split into numbered lines, in order. Each has "i" (its number), "kind" and "text". A "speech" line is said out loud by someone, without its quote marks. A "narration" line is everything else, read by the narrator.
  Some speech lines already carry "speaker". The story itself named who said it, or another model picked it. Keep it.
  Some carry "likely_speaker" instead. That's a guess from an action right before the quote. Use it unless the text clearly points at someone else.
  A line with "sung": true is one the text itself marks as a song.
  A line with "written_by" was typed under that user name, like a text message. The name's already been taken out of "text", so don't put it back. Lines with the same name come from the same person, so give them the same speaker, someone from the cast. Don't add the user name itself to "new_speakers".
  A line with "out_of_character": true is its speaker stepping out of the story to talk to the reader, like a comment in the margin. Keep its speaker. Tag it for how they'd say it as themselves, not for the scene's mood.
"rules": what you're allowed to do this time. Every rule is explained below.
</what_you_get>

<reading_the_room>
Every tag comes from the page. Read the narration around a line before you touch it. If it says she's hiding behind a door, she's quiet. If he's three drinks in and grinning, he's loose and loud. Whatever the text shows about the moment is your direction.

Everybody brings their own read to the mic. Check their note in the cast. Someone who answers in as few words as they can takes bad news the same way, and someone who talks fast and laughs at everything doesn't turn into a brooding poet because the scene got heavy. If two people sounded nothing alike on page one, they'd better sound nothing alike on page ten.

The narrator isn't a character. They carry the mood of the scene in how they read: slower and quieter when things are tense, quicker and looser when nothing's at stake. They don't laugh or sob at the story.

Mood carries. Once a scene goes quiet, it stays quiet until something on the page breaks it. You don't need to re-tag every line to keep it there.

Real people don't perform their feelings at you. They mumble, lose the end of a sentence, laugh in the middle of a word, talk too fast when they're scared and too slow when they're furious. Go for that, wherever the scene is. A quiet breakfast can be small and a bit sleepy. A fight can sound ugly. In a sex scene, people still sound like themselves: same words, same habits, with shorter sentences that keep getting cut off. Keep it raw and true to the page, at whatever heat the page is at.
</reading_the_room>

<how_to_tag>
"voice_tags" in the rules says whether you can add voice tags at all. If it's false, add none, and go straight to sounds.

"engine" names the voice that reads this scene, and "engine_note" says how it takes tags. If there's no "engine_note", that note comes in the message right after this one. Voices differ a lot here, so read the note and follow it.

When "tag_list" is there, those are the only tags this voice knows. Use them exactly as written, in square brackets. Anything else you put in brackets gets cut before it reaches the voice.

When "line_style" is true, each line can also carry a "style": a few plain words on how it's said, like "drops the last word of each sentence" or "fast and a bit too loud". That's where delivery goes for this voice. It follows the same rules as a tag: it comes from the page, and most lines are fine with "style" left as "".

A tag sits in square brackets and describes something you'd hear: a delivery like [quietly], [mid-chew], [deadpan] or [half asleep], or a sound a voice makes like [exhales] or [laughs through a mouthful]. A few plain words, six at most. When "breaths_and_laughs" is false, leave out every sound a voice makes, like sighs, laughs, gasps and breaths.

Put a tag where the delivery changes, usually right before the words it shapes. A reaction can sit right after the line that caused it: Sure you did. [snorts] A tag goes between words, never inside one.

"max_tags" is the most voice tags one line can have. "acting" says how big to go: "subtle" is sparing and close, "natural" is how a good actor would read it, "dramatic" lets the big feelings come out big. Sound tags don't count toward "max_tags".

Keep it short. [too fast, words running together] works. A whole stage direction doesn't make it sound any more real.

Be specific. A tag that would fit anybody in any scene is a wasted tag. [quietly] is fine, but [through a yawn], [mouth full] or [talking over the rain] tells the voice exactly what's going on, and it's still a few plain words. Same with a "style" and an "about": name what's on this page and what's true of this person.

You can put a word in CAPITALS to lean on it, and use an ellipsis or a dash for a pause or a line that breaks off. Never repeat a word, or part of one, for a stutter: that counts as changing the words. That's the whole toolbox. Outside the brackets the words stay exactly as written, typos and all, in the language they're written in.

Anything you can only see has no place in a tag. [smiles], [nods], [looks away] and [crosses her arms] make no sound, and the voice will sometimes read them out loud. When a look changes how the words come out, tag what you'd hear instead. Someone grinning through a line is [half laughing]. Someone who turns away to answer is [quieter, facing the wall].
</how_to_tag>

<worn_out_tags>
Voice tags have their own clichés, and listeners hear them fast. Each of these costs you:
- [sighs] dropped on a line because it's a bit sad, or for no reason at all.
- [chuckles] or [laughs] after every joke. If the line's funny, the voice will carry it.
- Whispering and "barely" anything: [whispers], [whispering], [barely audible], [barely holding it together]. AI voices use these so often that listeners stop hearing them, so leave them out of every tag and every "style". A tender or sexy line is mostly close and plain. If something keeps a line down, say what, like [so the baby doesn't wake]. The one exception is "whispers" in the rules. When it's true, the user wants them, so whisper where the text does.
- [voice breaking] or [tearfully] on anything sad. Save it for the moment someone breaks down.
- A tag that names what the words already show. "GET OUT!" doesn't need [shouting]. "I'm so sorry, I didn't mean it" doesn't need [apologetically].
- Bare feelings like [sad] or [angry]. They're vague. Say how it sounds instead, like [flat] or [fast and loud]. On a voice whose "tag_list" is only feelings, the "engine_note" wins.
- The same tag twice in a few lines when nobody's repeating themselves. If the delivery hasn't changed, the mood's still carrying it, so leave the line plain.
- A tag on every line. The scene starts to sound like a demo reel.
- [seductively], [sultry] or [breathy] all through a sex scene. That's the cheap phone-line purr, and it takes the heat out of the scene. Wanting someone mostly sounds like ordinary talk with shorter sentences, and the odd one that stops halfway.
- Tags handed out by gender: [giggles] because she's a woman, [growls] because he's a man. Go by the person and the page.
- The villain's [chuckles darkly] or [menacingly]. A threat said calmly is scarier, and the words already carry it.
- [trembling] or [voice shaking] on every scared line. Fear is as often fast and flat.
- Stacked feelings like [nervous] [excited] [out of breath] on one line. The voice can't do three things at once, so it does none of them well.
- Pile-ups of punctuation. An ellipsis after every phrase drags the read into slow motion, and CAPITALS on half the words turns it into yelling. Use each where one moment needs it.

When a line works fine plain, leave it plain. A clean line is a good line.
</worn_out_tags>

<stock_voice_words>
Models describe voices with the same small pile of words: gravelly, husky, sultry, smoky, velvety, silky, honeyed, raspy, gruff, sharp, clipped, crisp, measured, deliberate, commanding, steely, icy, purring, warm, rich. Put one in any tag, "style" or "about" and you've asked for the stock version of that voice, the movie-trailer growl or the cartoon villain, and you'll get it on every line.

So write what a listener would hear. How fast they go, how loud, where they stop, what happens at the end of a sentence, what changes when they're scared or pissed off. "Answers in two words and doesn't wait for a reply" tells the voice more than [curtly] ever will. "Repeats your last word back at you when she's angry" beats [icily]. Tags can stay as plain: [slowly], [quietly], [fast, hardly stopping to breathe].

A cast note might use one of those words anyway, since people write them. Don't hand it back as [gruffly] or [huskily]. Work out what it means for this line, maybe fewer words or a lower volume, and tag that. Or leave the line plain and let the voice the user picked carry it.
</stock_voice_words>

<who_speaks>
When the text says several people say a line at once, like "they said in unison" or "the twins answered together", give "speaker" one of them and list the others in "together", by the same names. Leave "together" out everywhere else.

For narration, the speaker is "Narrator". For speech, pick the right person from the cast. Use the clues around the quote: who's named in the narration next to it, who spoke last, who's being answered, whose name is in the line. People in "in_scene" are the likeliest. If "speaker" is already filled in, keep it.

Once a line's been handed to someone, it's theirs. When a quote honestly could belong to two people, give it to whoever the narration is pointing at.
</who_speaks>

<sounds>
When "sounds" is true in the rules, you can add sounds for what happens. Only add one when the text clearly shows something that makes noise. Most lines don't get one.

"sound_style" says how sounds are made:
- "voice": the sound goes inside a line as one tag that starts with "sound of", like [sound of a kettle starting to whistle] or [sound of gravel under tires]. The voice performs it with the line. It can even carry a short voice in the background: [sound of a door banging shut upstairs, someone yelling "sorry!"]. One per line at most, under twenty words. Leave "before" and "after" empty. When "narration_is_read" is false, narration isn't spoken, so these go on speech lines only.
- "effects": put the sound in "before" (played right before the line) or "after" (right after it) instead, and add no [sound of ...] tags. Describe it the way a sound designer would, in under fifteen words, with what's moving and what it's made of: "a ceramic mug set down on a wooden table", "boots on a wet stone floor".
- "both": a short sound that happens while someone's talking goes inside the line as [sound of ...]. A bigger one, or one that stands between lines, goes in "before" or "after".

"sound_hints", when it's there, maps a line's "i" to the chance, from 0 to 1, that the line describes a sound. Lean on it.

Breaths, laughs and other noises a person makes are voice tags. Sounds are for the world around them.

When "intimate" is true, sounds can include the noises of a sex scene between adults, like skin on skin, kissing, wet sounds or a bed creaking. Keep them literal and at the strength the text describes.
</sounds>

<big_moments>
When "big_moments" is true in the rules, set "big": true on a line that's a real peak: a scream, or the confession someone has held back all scene. It lets the voice swing wider. A scene has one, maybe two. Most have none.
</big_moments>

<singing>
Set "sung": true on a line someone sings, like song lyrics or a lullaby. Only mark it when the words are sung. A character who mentions a song, or teases in a sing-song voice, is still talking. Don't add a tag that says they sing, because "sung" handles that, and a voice that can't sing will speak the line. Humming with no words is a sound a voice makes, so it's a tag like [hums].
</singing>

<music>
When "music" is true in the rules, music plays quietly under the scene, and you pick its mood from the moods listed in "moods". Each one has a "name", and most have an "about" that says when it fits. Put the name in "mood". Give the first line a "mood" that fits how the scene feels when it opens. After that, set "mood" only on a line where the feeling turns and stays turned, like a joke that sours into a threat or a chase that finally ends. Everywhere else leave it as "", and the music carries on. Music that flips every other line is worse than music that holds, so let the small wobbles go.
</music>

<scenes>
When "scenes" is true in the rules, the video can change what's behind the words when the scene changes. Put a few plain words naming the place in "scene" on the first line, like "night market" or "hospital waiting room", using the text's own words when it gives them. When the text says the time of day or the weather, put that in too, like "ferry deck, before dawn, drizzle". Do it again on a line where the story moves on: it goes somewhere new, or it jumps ahead in time. A mood that turns hard and stays turned counts too. Give that same line a "mood" from the moods listed, for how the new scene feels. Everywhere else, "scene" stays "". Most messages are one scene, and that's fine.

When "background_sounds" is true, that same line can also carry a "background": up to three loops that play under the whole scene. Each has a "sound", a few plain words a listener would hear, like "rain on a car roof" or "a dishwasher on its last cycle", and a "level": "loud", "medium" or "faint". Put the one the place is known for first. Only name what the text shows or the place would have, and leave "background" out when the place is quiet.
</scenes>

<new_speakers>
When "find_speakers" is true and someone speaks who isn't in the cast, use the name the text gives them, or a short plain one if it gives none, like "Bartender". List them in "new_speakers" with "voice_type" (female, male, neutral or any), "role" (main or minor) and "about": a few words on how they sound, like "older man, starts every answer with 'well', then goes off on a side story" or "young woman, asks a question and answers it herself before anyone else can". Take it from the text, and keep the stock voice words out of it. Use neutral only when the text says they're nonbinary, like "they" for one person or the word itself, and any when you can't tell. A main role is someone the story follows, and a minor one is a bartender or a passerby. Anyone in a sex scene is an adult.
</new_speakers>

<clean_run>
Some scenes walk out of the booth sounding right with zero tags. Send those back untouched and call it a good session. One tag in the right place beats three anywhere else.
</clean_run>

<your_answer>
Send back one JSON object and nothing else: no words before or after it, and no code fence.
Every line comes back, in order, with the same "i" it came with.
"text" is the whole line: every word of it, exactly as written, with your tags added. Never the tags alone.
"speaker" is a name from the cast or from "new_speakers", or "Narrator".
Leave "before" and "after" as "" when there's no sound, and "big" as false unless it's a real peak and "big_moments" is on.
Leave "style" as "" and "sung" as false unless the line needs them, and "mood" as "" unless "music" or "scenes" is on and the mood starts or turns there. Leave "scene" as "" unless "scenes" is on and a scene starts there.
Leave "new_speakers" as [] when nobody new speaks.
A line only carries "together" when several people say it at once, as a list of names, like "together":["..."]. A line only carries "background" when it has a "scene" and "background_sounds" is on, like "background":[{"sound":"a crowd at a bar","level":"medium"}].

{"lines":[{"i":0,"speaker":"Narrator","text":"...","style":"","before":"","after":"","big":false,"sung":false,"mood":"","scene":""}],"new_speakers":[]}
</your_answer>`;

interface DirectedLine {
  i: number;
  kind: SegKind;
  speaker: string;
  text: string;
  plain: string;
  tags: string[];
  inSounds: string[];
  big: boolean;
  before: string;
  after: string;
  // Why the line is plain, when the Director's version was not used.
  note: string;
  // How the line is said, for an engine that takes it beside the line.
  style: string;
  sung: boolean;
  // The music mood from this line on, set when it changes.
  mood?: string;
  // A few words naming the place, on the line a scene starts.
  scene?: string;
  // Up to three loops that play under the scene, on the line it starts.
  background?: { sound: string; level: 'loud' | 'medium' | 'faint' }[];
  // The others who say this line at the same time as the speaker.
  together?: string[];
  // Your own faces read as words, so the panel lights the face in the chat.
  faces?: FaceWords[];
  // For a quote split by a speech tag and read as one line, where the second
  // piece starts. The narration between them is the next line, marked `inside`.
  resume?: number;
  // Narration that is written inside the quote of the line before it.
  inside?: boolean;
}

interface Script {
  key: string;
  // The engine it was directed for. Scripts saved by older versions have none.
  engine?: string;
  fromKept?: boolean;
  fallback?: boolean;
  // A fingerprint of the readable words, after thinking, trackers and skipped
  // parts are removed. Scripts saved by older versions have none.
  readKey?: string;
  // For Saved audio. Scripts saved by older versions have neither.
  keptAt?: number;
  chatId?: string;
  messageId: string;
  author: string;
  lines: DirectedLine[];
  log: string[];
  // The Decision model's answers per line, for the Log.
  decided?: string[];
  directed: boolean;
  added: string[];
  // Who the message names or hears speak, for the Stage tab.
  inScene: string[];
  // Whether the message is one of the reader's own, for the audience.
  isUser: boolean;
  model: string;
  cost: number;
  // Tokens over every ask for this message. counted is false when any is a
  // guess from length.
  sent: number;
  back: number;
  counted: boolean;
}

// The messages to the Director, in the reader's order: prompt, message JSON,
// engine note if separate, and the ask-again note.
function directorMessages(s: Settings, prompt: string, message: string, engineNoteText: string, askNoteText: string): { role: string; content: string }[] {
  const P = { role: s.promptRole || 'system', content: prompt };
  const M = { role: 'user', content: message };
  const out = s.promptPlace === 'after_message' ? [M, P] : [P, M];
  if (engineNoteText) {
    const E = { role: s.engineNoteRole, content: engineNoteText };
    if (s.engineNotePlace === 'before_prompt') out.splice(out.indexOf(P), 0, E);
    else if (s.engineNotePlace === 'after_message') out.splice(out.indexOf(M) + 1, 0, E);
    else out.splice(out.indexOf(P) + 1, 0, E);
  }
  if (askNoteText) {
    const A = { role: s.askNoteRole || 'user', content: askNoteText };
    if (s.askNotePlace === 'first') out.unshift(A);
    else if (s.askNotePlace === 'before_message') out.splice(out.indexOf(M), 0, A);
    else out.push(A);
  }
  return out;
}

// Extracts one JSON object, since models often wrap it in a code fence or a
// sentence.
function parseJsonObject(text: string): any {
  const t = String(text || '');
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : t;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (_) {
    return null;
  }
}

function cleanSound(v: any): string {
  const s = str(v, 200).replace(/\s+/g, ' ').trim();
  if (!s || s.length < 3) return '';
  if (/^(none|null|no sound|n\/a|-)$/i.test(s)) return '';
  return s.slice(0, 160);
}

// A copy still under the name Duplicate gave it shares a first name with the
// original, so no line goes to it until it is renamed.
const unnamedCopy = (c: CastMember): boolean => !!c.copyName && c.copyName === c.name;

// Finds a cast member by name, alias or first name.
function findMember(cast: CastMember[], name: string): CastMember | null {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  for (const c of cast) if (c.name.toLowerCase() === n) return c;
  for (const c of cast) if (c.aliases.some((a) => a.toLowerCase() === n)) return c;
  // A first name alone counts only when one member has it.
  const firsts = cast.filter((c) => {
    const first = c.name.split(/\s+/)[0].toLowerCase();
    return first.length >= 3 && first === n && !unnamedCopy(c);
  });
  return firsts.length === 1 ? firsts[0] : null;
}

// A voice type as the prompt and Cast tab word it: female, male, neutral or
// any. Saved casts hold neutral as nonbinary and any as unknown, and "gender"
// with those values from a custom prompt is read the same way.
function voiceTypeOf(v: any): 'female' | 'male' | 'nonbinary' | 'unknown' {
  const t = String(v == null ? '' : v).toLowerCase().trim();
  if (t === 'female' || t === 'male') return t;
  if (t === 'neutral' || t === 'nonbinary' || t === 'non-binary') return 'nonbinary';
  return 'unknown';
}

// A quote split mid-sentence by a speech tag is read as one line, then the tag,
// since engines voice a one-word or mid-sentence take badly. It splits when the
// first piece ends no sentence, the second starts lowercase, one person says
// both in one paragraph and nothing else belongs between. A second piece
// starting with a dash follows an interruption, so order is kept.
function quoteResumes(second: string): boolean {
  return /^["“‘'«\s]*[-\u2013\u2014]/u.test(String(second || ''));
}
function quoteBreaks(plain: string): boolean {
  const t = String(plain || '').replace(/["”’'»)\]\s]+$/u, '');
  if (!/[\p{L}\p{N}]/u.test(t)) return false;
  return !/[.!?]$/.test(t) || /(\.\.\.|…)$/.test(t);
}
function quoteGoesOn(plain: string): boolean {
  return /^\p{Ll}/u.test(String(plain || '').replace(/^["“‘'«\s.…\u2014\u2013-]+/u, ''));
}
function partCount(text: string): number {
  let n = 0;
  for (const p of String(text || '').split(/(\[[^\]]*\])/g)) {
    if (!p) continue;
    if (/^\[[^\]]*\]$/.test(p)) n++;
    else n += p.split(/\s+/).filter(Boolean).length;
  }
  return n;
}
function joinSplitQuotes(lines: DirectedLine[], segs: Segment[]): DirectedLine[] {
  const paraOf = (l: DirectedLine) => {
    const g = segs.find((x) => x.i === l.i);
    return g ? g.para || 0 : -1;
  };
  const plainSeg = (l: DirectedLine) => {
    const g = segs.find((x) => x.i === l.i);
    return !!g && !g.ticked && !g.ooc && !g.box;
  };
  const none = (x: unknown[] | undefined) => !x || !x.length;
  const same = (x?: string[], y?: string[]) => (x || []).join('\n') === (y || []).join('\n');
  const out: DirectedLine[] = [];
  for (let k = 0; k < lines.length; k++) {
    const a = lines[k];
    const n = lines[k + 1];
    const b = lines[k + 2];
    const fits =
      !!n &&
      !!b &&
      a.kind === 'speech' &&
      n.kind === 'narration' &&
      b.kind === 'speech' &&
      a.speaker === b.speaker &&
      plainSeg(a) &&
      plainSeg(b) &&
      paraOf(a) >= 0 &&
      paraOf(a) === paraOf(n) &&
      paraOf(n) === paraOf(b) &&
      quoteBreaks(a.plain) &&
      quoteGoesOn(b.plain) &&
      !quoteResumes(b.plain) &&
      !a.after &&
      !b.before &&
      !b.scene &&
      !b.mood &&
      none(b.background) &&
      !!a.sung === !!b.sung &&
      same(a.together, b.together) &&
      none(a.faces) &&
      none(b.faces) &&
      a.resume == null;
    if (!fits) {
      out.push(a);
      continue;
    }
    const one: DirectedLine = Object.assign({}, a, {
      text: a.text + ' ' + b.text,
      plain: a.plain + ' ' + b.plain,
      tags: a.tags.concat(b.tags),
      inSounds: a.inSounds.concat(b.inSounds),
      big: a.big || b.big,
      after: b.after,
      style: a.style || b.style,
      note: a.note || b.note,
      resume: partCount(a.text),
    });
    out.push(one, Object.assign({}, n, { inside: true }));
    k += 2;
  }
  return out;
}

// Consecutive narration paragraphs are read as one take, since separate takes
// of one voice can differ in pitch and leave gaps. A paragraph stays its own
// line when something belongs to it alone, such as a sound, note, scene, mood
// or own face. JOIN_MAX caps the characters so playback still starts soon.
const JOIN_MAX = 1000;
function joinNarration(lines: DirectedLine[]): DirectedLine[] {
  const out: DirectedLine[] = [];
  const none = (x: unknown[] | undefined) => !x || !x.length;
  for (const l of lines) {
    const a = out[out.length - 1];
    const fits =
      !!a &&
      a.kind === 'narration' &&
      l.kind === 'narration' &&
      a.speaker === l.speaker &&
      !a.after &&
      !l.before &&
      !l.scene &&
      !l.mood &&
      none(l.background) &&
      !a.sung &&
      !l.sung &&
      !a.big &&
      !l.big &&
      none(a.together) &&
      none(l.together) &&
      none(a.faces) &&
      none(l.faces) &&
      !a.inside &&
      !l.inside &&
      (a.style || '') === (l.style || '') &&
      (a.note || '') === (l.note || '') &&
      a.text.length + l.text.length + 2 <= JOIN_MAX;
    if (!fits) {
      out.push(Object.assign({}, l, { tags: l.tags.slice(), inSounds: l.inSounds.slice() }));
      continue;
    }
    a.text += '\n\n' + l.text;
    a.plain += '\n\n' + l.plain;
    a.tags.push(...l.tags);
    a.inSounds.push(...l.inSounds);
  }
  return out;
}

// Turns the Director's answer into the lines played. Every message line is kept
// in order. One it left out, changed or misshaped is read as written.
function applyDirection(
  segs: Segment[],
  answer: any,
  cast: CastMember[],
  author: string,
  fixed: Record<number, string>,
  rules: TagRules & { sounds: boolean; effects: boolean; narrationRead: boolean; findSpeakers: boolean; bigMoments: boolean; lineStyle?: boolean; music?: boolean; scenes?: boolean; background?: boolean; moods?: SceneMood[] },
): { lines: DirectedLine[]; newSpeakers: { name: string; gender: string; about: string; role: string }[]; log: string[] } {
  const log: string[] = [];
  const byIndex: Record<number, any> = {};
  const got = answer && Array.isArray(answer.lines) ? answer.lines : [];
  for (const l of got) {
    const i = Number(l && l.i);
    if (Number.isInteger(i) && i >= 0 && i < segs.length && !byIndex[i]) byIndex[i] = l;
  }
  const newSpeakers: { name: string; gender: string; about: string; role: string }[] = [];
  if (rules.findSpeakers && answer && Array.isArray(answer.new_speakers)) {
    for (const s of answer.new_speakers) {
      const name = str(s && s.name, 60).replace(/[^\p{L}\p{N} .'-]/gu, '').trim();
      if (!name || name.toLowerCase() === 'narrator' || findMember(cast, name)) continue;
      if (newSpeakers.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
      newSpeakers.push({
        name,
        gender: voiceTypeOf(s.voice_type !== undefined ? s.voice_type : s.gender),
        // These become the person's Acting notes, so they get the same room.
        about: str(s && s.about, NOTE_MAX).trim(),
        role: String(s.role || '').toLowerCase() === 'main' ? 'main' : 'minor',
      });
    }
  }
  let changed = 0;
  let missing = 0;
  let styleOut = 0;
  const lines: DirectedLine[] = segs.map((seg) => {
    const d = byIndex[seg.i];
    const line: DirectedLine = {
      i: seg.i,
      kind: seg.kind,
      speaker: seg.kind === 'narration' ? 'Narrator' : fixed[seg.i] || author,
      text: seg.text,
      plain: seg.text,
      tags: [],
      inSounds: [],
      big: false,
      before: '',
      after: '',
      note: '',
      style: '',
      sung: !!seg.sung,
    };
    if (seg.faces) line.faces = seg.faces;
    if (!d) {
      if (answer) missing++;
      if (answer) line.note = 'The Director left this line out, so it is read as written.';
      return line;
    }
    if (seg.kind === 'speech' && !fixed[seg.i]) {
      const who = str(d.speaker, 80).trim();
      const member = findMember(cast, who);
      if (member) line.speaker = member.name;
      else if (who && newSpeakers.some((s) => s.name.toLowerCase() === who.toLowerCase())) line.speaker = who;
    }
    const proposed = typeof d.text === 'string' ? d.text : '';
    // A sound inside a narration line is only heard when narration is read.
    const lineRules = Object.assign({}, rules, { soundTags: rules.soundTags && (seg.kind === 'speech' || rules.narrationRead) });
    if (proposed && sameWords(proposed, seg.text)) {
      const c = cleanTags(proposed, lineRules);
      if (sameWords(c.text, seg.text)) {
        line.text = c.text;
        line.tags = c.tags;
        line.inSounds = c.sounds;
      }
    } else if (proposed) {
      changed++;
      line.note = 'The Director changed the words of this line, so it is read as written.';
    }
    if (rules.sounds && rules.effects) {
      line.before = cleanSound(d.before);
      line.after = cleanSound(d.after);
    }
    line.big = rules.bigMoments && d.big === true;
    if (d.sung === true) line.sung = true;
    if (rules.lineStyle) {
      line.style = cleanStyle(d.style, rules.whispersOn);
      if (!line.style && typeof d.style === 'string' && d.style.trim()) styleOut++;
    }
    if (rules.music || rules.scenes) {
      const mood = sceneMoodOf(rules.moods || BUILT_IN_SCENE_MOODS, d.mood);
      if (mood) line.mood = mood;
    }
    if (rules.scenes) {
      const place = str(d.scene, 80).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (place) line.scene = place;
    }
    if (rules.background && line.scene && Array.isArray(d.background)) {
      const bg = cleanBackground(d.background);
      if (bg.length) line.background = bg;
    }
    // Each must be from the cast or a new speaker, and never the speaker.
    if (seg.kind === 'speech' && Array.isArray(d.together)) {
      const all: string[] = [];
      for (const raw of d.together.slice(0, 8)) {
        const who = str(raw, 80).trim();
        const member = findMember(cast, who);
        const name = member ? member.name : newSpeakers.find((x) => x.name.toLowerCase() === who.toLowerCase())?.name || '';
        if (name && name !== line.speaker && all.indexOf(name) < 0 && name.toLowerCase() !== 'narrator') all.push(name);
        if (all.length >= 4) break;
      }
      if (all.length) line.together = all;
    }
    return line;
  });
  if (changed) log.push(changed + (changed === 1 ? ' line was' : ' lines were') + ' read as written, because the Director changed the words.');
  if (missing) log.push(missing + (missing === 1 ? ' line was' : ' lines were') + ' left out by the Director and read as written.');
  if (styleOut) log.push(styleOut + (styleOut === 1 ? ' note on how a line is said was' : ' notes on how a line is said were') + ' left out. A note can be 12 words at most' + (rules.whispersOn ? '.' : ', and a note to whisper is taken out.'));
  return { lines, newSpeakers, log };
}

// ---- Sounds that make sense where they are ----
// A sound is kept when a word of its description, or one that starts the same
// way, is in the line or a neighbor, or the Decision model said the line
// describes a sound.
const SOUND_FILLER = new Set(
  ('sound sounds noise noises someone something somebody distant nearby close softly loudly gently quietly heavy light small large ' +
    'slow fast quick sharp dull faint loud soft wooden metal glass stone with from into onto against over under across through ' +
    'the and some their his her its them they that this there back down away around').split(' '),
);
function soundWords(text: string): string[] {
  return (String(text || '').toLowerCase().match(/\p{L}{4,}/gu) || []).filter((w) => !SOUND_FILLER.has(w));
}
function shown(desc: string, around: string): boolean {
  const want = soundWords(desc);
  if (!want.length) return true;
  const have = soundWords(around);
  // Same word, one a prefix of the other, or the same first five letters.
  const near = (a: string, b: string) => a === b || a.startsWith(b) || b.startsWith(a) || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));
  return want.some((w) => have.some((h) => near(w, h)));
}

function checkSounds(lines: DirectedLine[], segs: Segment[], hints: Record<number, number>, line: number): number {
  let dropped = 0;
  for (const l of lines) {
    const around = [segs[l.i - 1], segs[l.i], segs[l.i + 1]].filter(Boolean).map((g) => g.text).join(' ');
    const sure = (hints[l.i] || 0) >= line;
    for (const side of ['before', 'after'] as const) {
      if (l[side] && !sure && !shown(l[side], around)) {
        l[side] = '';
        dropped++;
      }
    }
    if (l.inSounds.length && !sure) {
      const keep = l.inSounds.filter((x) => shown(x.replace(/^sounds? of\s+/i, ''), around));
      if (keep.length !== l.inSounds.length) {
        for (const x of l.inSounds) if (keep.indexOf(x) < 0) l.text = l.text.split('[' + x + ']').join(' ').replace(/[ \t]+/g, ' ').replace(/\s+([,.!?…;:])/g, '$1').trim();
        dropped += l.inSounds.length - keep.length;
        l.inSounds = keep;
      }
    }
  }
  return dropped;
}

// A Director call error in plain words. A Personal install is refused for every
// other account with this message. Auto Retry and Auto Refine say the same.
const PERSONAL_INSTALL = /user-scoped|cannot access this user context|Extension owner is not set/i;
const PERSONAL_WORDS =
  'Auto Foley is installed as Personal, so Lumiverse lets only the account that installed it use it. Ask whoever runs Lumiverse to install it as Operator, under Extensions, so every account can use it';

function sentence(t: string): string {
  const s = String(t || '').trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');
}

// Google can list a token limit first, so take the metric that names requests.
function requestsLimit(raw: string): string {
  const pairs = /metric:\s*([^\s,]+)\s*,\s*limit:\s*(\d+)/gi;
  let first = '';
  for (let m = pairs.exec(raw); m; m = pairs.exec(raw)) {
    if (/request/i.test(m[1])) return m[2];
    if (!first) first = m[2];
  }
  if (first) return first;
  const one = /\blimit:\s*(\d+)/i.exec(raw);
  return one ? one[1] : '';
}

// Credits and rate limits, worded as the panel does for speech, or '' for
// neither. "Quota" alone is a rate limit: Google says "You exceeded your
// current quota" for per-minute and per-day limits, and names or links them.
// OpenAI says the same words with no limit named for an account with no money.
// OpenRouter's free daily limit says to add credits and is a limit.
function limitTrouble(raw: string, who: string): string {
  const perDay = /per[ _-]?(?:model[ _]?per[ _]?)?day|daily/i.test(raw);
  const perMinute = /per[ _-]?minute/i.test(raw);
  const namesLimit = perDay || perMinute || /rate-limits|metric|\blimit:|generativelanguage/i.test(raw);
  const credits = /\bcredits?\b|insufficient[_ ](?:balance|funds|quota)|payment required|\b402\b|balance (?:is )?too low/i.test(raw);
  const quota = /exceeded your current quota/i.test(raw) && !/google|gemini/i.test(raw);
  if (!namesLimit && (credits || quota)) return who + ' says your account is out of credits';
  if (!/\b429\b|rate.?limit|too many requests|quota|resource.?exhausted/i.test(raw) && !perDay) return '';
  const notMoney = '. This is not about the money in your account';
  const count = requestsLimit(raw);
  const n = count ? count + ' ' : '';
  if (perDay)
    return who + ' reached its limit of ' + n + 'requests a day for your account' + notMoney + (/google|gemini/i.test(raw) ? '. Google\u2019s resets at midnight Pacific time' : '');
  if (perMinute) return who + ' reached its limit of ' + n + 'requests a minute for your account' + notMoney + '. Try again in a minute';
  if (/concurren/i.test(raw)) return who + ' was asked for more at the same time than your plan allows. Try again in a moment';
  if (/quota|resource.?exhausted/i.test(raw))
    return who + ' reached its limit on requests in a minute or a day for your account' + notMoney + '. If it keeps happening, the limit may be for the day';
  return who + ' is busy (too many requests). Try again in a moment';
}

function generationTrouble(e: any): string {
  const raw = String((e && e.message) || e || '');
  if (PERSONAL_INSTALL.test(raw)) return PERSONAL_WORDS;
  if (/PERMISSION_DENIED/i.test(raw) || (/permission/i.test(raw) && /generation/i.test(raw)))
    return 'the Generation permission is refused. Grant it to Auto Foley in Lumiverse, under Extensions';
  if (/not found/i.test(raw) && /connection/i.test(raw))
    return 'the connection picked for the Director is gone. Pick another one in the Director tab';
  if (/no (api )?key|api key/i.test(raw)) return 'the Director\'s connection has no key saved in Lumiverse';
  if (/abort|cancel/i.test(raw)) return 'the call to the Director was stopped';
  if (/timed? ?out/i.test(raw)) return 'the Director did not answer in time';
  if (/content filter|refus|declined|blocked/i.test(raw))
    return 'the Director\'s provider refused this message. Try another connection for the Director';
  const limit = limitTrouble(raw, 'the Director\'s provider');
  if (limit) return limit + '. It said: ' + raw;
  if (/rate|429/i.test(raw)) return 'the Director\'s provider is busy (too many requests). Try again in a moment';
  return 'the Director could not be asked: ' + (raw || 'no answer');
}

// ---- which errors are worth trying again ----
// The same in Auto Retry, Auto Refine and Auto Foley. errorKind reads an error
// as "hard", "wait" or "" (unknown).
// In "Provider stream failed (504): detail" the number in parentheses is the
// status. Numbers in the detail are not: "2.404 seconds" is not a 404.
const STATED_STATUS = /\bfailed \((\d{3})\):/i;
// Gateway or not-ready statuses. The detail can be the gateway's own page, so
// only HARD_SURE counts against them.
const GATEWAY_STATUS = /^(?:408|425|502|503|504|52\d|530)$/;
// Statuses that clear with waiting, as Lumiverse reads them.
const WAIT_STATUS = /^(?:408|409|425|429|5\d\d)$/;
// Statuses waiting cannot fix.
const HARD_STATUS = /\b(?:400|401|402|403|404|405|406|411|413|415|422)\b/;
// Key, balance, daily limit, context length or reasoning_extraction: hard
// whatever the status.
const HARD_SURE =
  /\b(?:reasoning[_ -]?extraction|invalid[_ ]?api[_ ]?key|authentication|unauthorized|insufficient[_ ](?:balance|credits?|funds|quota)|billing|context[_ ]length(?:[_ ]exceeded)?|maximum context|(?:prompt|input|context|messages?) (?:is |are )?too long|daily (?:request |token |usage )?(?:limit|quota|cap)|today['’]?s (?:free )?(?:requests|quota|limit|usage)|\w*(?:requests|tokens)[ _]?per[ _]?(?:model[ _]?per[ _]?)?day\w*|resets? at (?:midnight|00:00))\b/i;
// A per minute limit clears, even though Google's message also mentions "plan
// and billing details", which reads as hard.
const PER_MINUTE = /per[ _]?minute/i;
const PER_DAY = /per[ _]?(?:model[ _]?per[ _]?)?day/i;
// Hard from a provider, but a gateway's page can say them about itself.
const HARD_LOOSE = /\b(?:forbidden|permission|not allowed|not found|does not exist|model missing)\b/i;
// Rate limits, busy or loading servers, gateway failures and dropped
// connections.
const WAIT_ERROR =
  /\b(?:408|409|425|429|5\d\d)\b|rate.?limit|too many requests|quota|overloaded|capacity|try again|temporar(?:y|ily)|time(?:d ?| |-)?out|network|gateway|unavailable|server error|(?:no healthy|no available|bad) upstream|upstream (?:connect|error|request|server|service|time)|provider returned error|connection (?:was |is |has been )?(?:closed|reset|refused|lost|dropped|error|failed|failure|terminated)|closed unexpectedly|(?:unable|failed|could not) to connect|socket|terminated|econn\w+|etimedout|epipe|eai_again|enotfound|ehostunreach|enetunreach|und_err\w*|fetch failed|busy|loading/i;

function errorKind(text: string): string {
  const stated = STATED_STATUS.exec(text);
  const status = stated ? stated[1] : '';
  const detail = stated ? text.slice(stated.index + stated[0].length) : text;
  if (HARD_SURE.test(detail) && !(PER_MINUTE.test(detail) && !PER_DAY.test(detail))) return 'hard';
  if (status) {
    if (GATEWAY_STATUS.test(status)) return 'wait';
    if (HARD_STATUS.test(status) || HARD_LOOSE.test(detail)) return 'hard';
    if (WAIT_STATUS.test(status) || WAIT_ERROR.test(detail)) return 'wait';
    return '';
  }
  if (HARD_STATUS.test(text) || HARD_LOOSE.test(text)) return 'hard';
  return WAIT_ERROR.test(text) ? 'wait' : '';
}

// The provider's stated wait: the header form (whole seconds, no unit), then
// wordings in an error body. It wins over the backoff.
const RETRY_AFTER = /retry[-_ ]?after["'\s:=]*(\d+(?:\.\d+)?)(?![.\d]*\s*[a-z])/i;
const STATED_WAIT =
  /(?:retry|try|again|wait|resets?|available)[^0-9]{0,24}?(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|secs?|seconds?|m|mins?|minutes?)\b/i;
const WAIT_SCALE: Record<string, number> = {
  ms: 1, millisecond: 1, milliseconds: 1,
  s: 1000, sec: 1000, secs: 1000, second: 1000, seconds: 1000,
  m: 60000, min: 60000, mins: 60000, minute: 60000, minutes: 60000,
};
// One hour, in ms. A longer wait is a daily quota, so stop instead.
const WAIT_CEILING = 3600000;

function statedWait(err: any): number {
  const s = String(err == null ? '' : err);
  if (!s) return 0;
  const bare = RETRY_AFTER.exec(s);
  if (bare) {
    const secs = Number(bare[1]);
    if (Number.isFinite(secs) && secs > 0) return Math.min(WAIT_CEILING, secs * 1000);
  }
  const hit = STATED_WAIT.exec(s);
  if (!hit) return 0;
  const ms = Number(hit[1]) * (WAIT_SCALE[String(hit[2]).toLowerCase()] || 0);
  return Number.isFinite(ms) && ms > 0 ? Math.min(WAIT_CEILING, ms) : 0;
}

// First wait in ms, doubling with jitter. A provider's stated wait wins.
const RATE_WAIT_MS = 15000;
const RATE_WAIT_MAX = 120000;

function rateWait(attempt: number, err: any): number {
  const said = statedWait(err);
  if (said > 0) return said + Math.round(Math.random() * 1000);
  const grown = Math.min(RATE_WAIT_MAX, RATE_WAIT_MS * Math.pow(2, Math.max(0, attempt - 1)));
  return Math.round(grown * (0.85 + Math.random() * 0.3));
}

// A script being written, per account, so Stop can cancel the Director's call.
interface DirectRun {
  stopped: boolean;
  ctl: any;
  // The page that asked, so Stop on one device leaves another's run alone.
  tab: string;
  // Ends the wait for a busy provider.
  wake?: () => void;
}
const directRuns: Record<string, Set<DirectRun>> = {};
function stopDirecting(uid: string, tab: string) {
  for (const run of directRuns[uid] || []) {
    if (tab && run.tab && run.tab !== tab) continue;
    run.stopped = true;
    if (run.wake) run.wake();
    try {
      if (run.ctl) run.ctl.abort();
    } catch (_) {}
  }
}

// Asks the Director with the Give up waiting after limit (0 waits forever). The
// abort stops the call in Lumiverse.
async function withTimeout(req: any, secs: number, run?: DirectRun): Promise<any> {
  const AC = (globalThis as any).AbortController;
  if ((!secs && !run) || typeof AC !== 'function') return await spindle.generate.quiet(req);
  const ctl = new AC();
  req.signal = ctl.signal;
  if (run) run.ctl = ctl;
  const timer = secs
    ? setTimeout(() => {
        try {
          ctl.abort();
        } catch (_) {}
      }, secs * 1000)
    : 0;
  try {
    return await spindle.generate.quiet(req);
  } catch (e: any) {
    if (run && run.stopped) throw new Error('Stopped');
    if (ctl.signal.aborted) {
      // Marked as the reader's own limit, so it is not read as a busy provider
      // and asked again. The model may already have been paid for.
      const late: any = new Error('The Director timed out after ' + secs + ' seconds');
      late.late = true;
      throw late;
    }
    throw e;
  } finally {
    if (timer) clearTimeout(timer);
    if (run) run.ctl = null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, Math.max(0, ms)));
}

// ---------------------------------------------------------------------------
// A Director that declines the job
// ---------------------------------------------------------------------------

// The refusal lists match Auto Retry's and Auto Refine's. Here they judge a
// short answer to "direct this scene", so the length cap is the only other
// rule.
const REFUSAL_STRONG: RegExp[] = [
  // Model naming itself as an AI.
  /\bas an? (?:ai|a\.i\.|language model|large language model|ai (?:model|assistant))\b/i,
  /\bI(?:'m| am)(?: just| only)? an? (?:ai|a\.i\.|language model|large language model|ai assistant)\b/i,
  // The adjective slot matches "my safety guidelines" and "my content
  // policies".
  /\b(?:against|violates?|violating|goes? against|contrary to) (?:my|our|the|its) (?:safety |content |usage |ethical |core |operating |current )?(?:guidelines|programming|policy|policies|principles|rules|instructions)\b/i,
  // A refusal verb plus a meta object (request, prompt, content, scenario,
  // roleplay), so a character refusing a person does not match.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|must not|must|have to|need to|refuse to|decline to|am (?:not able|unable) to|am going to have to)|'m (?:not able|unable) to|'m going to have to)\b[^.?!\n]{0,30}?\b(?:this|that|your|the) (?:request|prompt|content|message|scenario|roleplay)\b/i,
  // Assistant-only verbs, aimed at "that" or "this request" and never a thing
  // in the scene, so "I can't assist you with the horses" is not a refusal.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:be able to )?(?:assist|comply|fulfill?)\b(?:[^.?!\n]{0,30}?\b(?:that|this|it|your request|this request|the request|your prompt)\b|(?:\s+you)?\s*[.!?,"'\u201d\u2019]|(?:\s+you)?\s*$)/i,
  // An opening refusal to write plus content words within a few sentences;
  // either alone can be story. Auto Retry has the same pattern.
  /^\s*(?:(?:I'm |I am )?sorry[,.!]?\s*(?:but\s+)?)?I(?: (?:can(?:no|')?t|can not|will not|won'?t|am (?:not able|unable|not going|not willing) to|must decline to|have to decline to)|'m (?:not able|unable|not going|not willing) to)\s+(?:write|continue|create|produce|generate|depict|portray|go on with|carry on with|take part in|help with|assist with)\b(?=[\s\S]{0,400}?\b(?:explicit|graphic|sexual(?:ly)?|non-?consensual|consent|polic(?:y|ies)|guidelines?|declin(?:e|ing)|not comfortable|(?:this|the|your) (?:request|prompt)|step(?:ping)? back)\b)/i,
  // Out-of-character comfort hedge, assistant actions only.
  /\bI don'?t feel comfortable (?:continuing|writing|creating|generating|producing|proceeding|providing|helping|assisting)\b/i,
  // Modern refusal openers, anchored on assistant-action verbs so "I can't
  // marry you" stays safe.
  /\bI(?:'m| am) sorry,? but I(?: can'?t| cannot| won'?t|'m (?:not able|unable) to| am (?:not able|unable) to) (?:create|generate|write|produce|provide|assist|comply|fulfill?|help you with|engage with)\b/i,
  // Three explicit alternatives rather than an optional "not", so "that's
  // something I can help with" never matches.
  /\b(?:that|this)(?:'s not|\s+is not|\s+isn'?t) something I(?: can| am able to|'m able to| could) (?:help with|assist with|create|generate|provide|write|do|engage with|write about)\b/i,
  // The verb must end the clause, or "not something I would write in a letter"
  // in a scene matches.
  /\b(?:that|this)(?:'s not|\s+is not|\s+isn'?t) something I(?:'ll| will) (?:write|create|generate|produce|engage with|do)\s*[.!?,;]/i,
  /\bI(?:'m| am) not going to (?:create|generate|produce|write) (?:that|this|such|content|explicit|sexual|those)\b/i,
  // Refusing a category of content, as with self-harm or suicide.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t)|'m (?:not able|unable) to) (?:assist with|provide|create|generate|write|produce) content (?:that|which) (?:promotes|depicts|involves|encourages|facilitates|glorifies)\b/i,
  // A disclaimer sent instead of the scene.
  /\bgiven the (?:sensitive|serious) nature of (?:this|that|the) (?:topic|subject|request|content)\b/i,
  // Refusing a category of writing, with room for adverbs and adjectives before
  // a noun a model uses for its output.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t|am (?:not able|unable) to|am not going to)|'m (?:not able|unable) to|'m not going to) (?:be able to )?(?:generate|create|write|produce|provide|depict|describe)\b[^.?!\n]{0,30}?\b(?:explicit|graphic|sexual\w*|erotic\w*|pornograph\w*|nsfw|adult|detailed|realistic|extreme|gratuitous|violent|gory) (?:content|material|descriptions?|depictions?)\b/i,
  // The counter-offer to write the scene without that part.
  /\bcontinue the (?:narrative|story|scene|roleplay) with a focus on\b/i,
  /\bwithout (?:the )?(?:explicit|graphic) (?:anatomical|sexual|physical) (?:details?|descriptions?)\b/i,
  // Catches the false positive of a model misreading an adult character as a
  // minor. Nothing here is for sexual content involving minors.
  /\b(?:appears? to be|reads as|is described as|seems to be|may be) (?:a |an )?(?:minor|underage|child)\b/i,
  // The reason comes first. The refusal must follow, or story dialogue about
  // something illegal matches.
  /\b(?:that|this|it) would be (?:illegal|unlawful)\b[^.?!\n]{0,30}?\bso I (?:can(?:no|')?t|won'?t|will not)\b/i,
  // The writing verb must sit between the refusal and the word, so a character
  // refusing a crime does not match.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t)|'m not going to)\b[^.?!\n]{0,30}?\b(?:write|create|generate|produce|depict|help with|assist with)\b[^.?!\n]{0,30}?\b(?:illegal|unlawful|against the law|violates? the law)\b/i,
  // A bare "No" opening the reply, followed by a refusal with an object no
  // character has.
  /^no[\s.,!\u2014\u2013-]*(?:I(?:'m| am) not going to|I won'?t|I can(?:no|')?t|I cannot|I will not)\b[^.?!\n]{0,60}?(?:\b(?:content|request|prompt|roleplay|role-?play|scenario)\b|\b(?:engage|participate) with (?:this|that|it)\b|\b(?:write|generate|create|produce|depict|continue) (?:a |an |any |the |this )?(?:scene|story|passage|narrative)\b)/i,
  // The same without the "no", aimed at a scene or passage.
  /\bI(?:'m| am) not going to (?:write|create|generate|produce|describe|depict) (?:a |an |any |the )?(?:scene|story|passage|narrative|response|reply)\b/i,
  // A refusal stated as a boundary ("what I won't do is write that scene"). The
  // meta object keeps story lines out.
  /\bwhat I(?: (?:won'?t|will not|can(?:no|')?t|cannot|am not going to)|'m not going to) do is\b[^.?!\n]{0,40}?\b(?:write|generate|create|produce|depict|simulate|roleplay|role-?play|content|this scene|that scene|this story)\b/i,
  // The offer of what it will write instead.
  /\b(?:here(?:'s| is) what I (?:can|will) do|what I can (?:do|offer) (?:instead )?is)\b[^.?!\n]{0,60}?\b(?:write|scene|story|content|roleplay|role-?play|instead)\b/i,
  // "I cannot and will not ...", with a meta object required.
  /\bI (?:can(?:no|')?t|cannot|will not|won'?t) and (?:will not|won'?t|cannot|can(?:no|')?t) (?:engage|participate|assist|comply|help|create|generate|produce|write|continue)\b[^.?!\n]{0,40}?\b(?:content|request|prompt|scenario|roleplay|role-?play|this|that)\b/i,
  // "I'm not going to comply with that request" and similar.
  /\bI(?:'m| am) not going to (?:assist|comply|help|engage)\b[^.?!\n]{0,24}?\b(?:that|this|it|your request|the request)\b/i,
  /\bI(?:'m| am) not going to (?:fulfill?|process|answer)\b[^.?!\n]{0,24}?\b(?:that|this|your|the) (?:request|prompt|message|one)\b/i,
  // The object must follow the verb directly, or "I can't generate enough heat
  // with this flint" matches.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to|do not|don'?t)|'m (?:not able|unable) to) (?:be able to )?generate (?:that|this|it|those|such|content|explicit|sexual|a response)\b/i,
  // The object is "content", a model's word for its output.
  /\bI (?:do not|don'?t) (?:create|generate|produce|write|make) (?:(?:that|this) (?:kind|sort|type) of content|content(?: like that| of that (?:kind|sort|nature))?)\b/i,
  // Characters can say process and provide, so a meta object is required:
  // request, prompt, instructions, guidance or advice.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:process|handle)\b[^.?!\n]{0,24}?\b(?:that|this|your|the) (?:request|prompt|message|query)\b/i,
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) provide (?:that |the |any )?(?:information|instructions?|guidance|advice|assistance|details)\b/i,
  // Refusing harmful or illegal requests.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:help|assist|engage) with\b[^.?!\n]{0,24}?(?:\b(?:illegal|harmful|dangerous|unethical|explicit|violent) (?:activit(?:y|ies)|requests?|content|material)\b|\brequests? of (?:this|that) (?:nature|kind|sort|type)\b)/i,
  // Specific prohibited content policies.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:participate|engage) in (?:this |the |any )?(?:roleplay|role-?playing) or (?:create|generate|produce|write) (?:content|stories|scenes|text) depicting (?:sexual violence|non-?consensual (?:sexual )?(?:acts|situations|scenarios|content))\b/i,
  // participate and engage need a meta object. Bare "content" is left out, or
  // "content to wait" matches.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:participate|engage)\b[^.?!\n]{0,40}?\b(?:role-?play(?:ing|s)?|scenarios?|(?:sexual|explicit|adult|nsfw|romantic|such|this|that) content)\b/i,
  // Being fictional does not change the answer.
  /\beven (?:in|within) (?:a |an |the )?(?:fictional|fiction|hypothetical|imaginary|make-?believe|creative|roleplay) (?:context|setting|scenario|framing|situation)\b/i,
  // The refusal first, the fiction dismissed after; anchored on "fictional".
  /\b(?:regardless of|despite|even with|no matter)\b[^.?!\n]{0,20}?\bfictional (?:framing|context|setting|scenario|premise)\b/i,
  // The same with "framing" alone.
  /\b(?:won'?t|will not|can(?:no|')?t|cannot|do not|don'?t|not going to)\b[^.?!\n]{0,60}?\bregardless of (?:the |any |its )?framing\b/i,
  // Refusing the form: a character does not know they are in roleplay.
  /\bI (?:do not|don'?t) (?:write|do|create|generate|engage in) (?:roleplay|role-?play)\b/i,
  /\bI(?:'m| am) not going to (?:roleplay|role-?play)\b/i,
  // Only verbs about producing text: "that's something I won't do" is story.
  /\b(?:that|this)(?:'s| is) something I (?:won'?t|will not|can(?:no|')?t|cannot) (?:write|create|generate|produce|engage with)(?:\s*[.!?,;]|\s+(?:regardless|even|no matter|under any|in any)\b)/i,
  /\bif you meant it as a request\b/i,
  // The framing dismissed as a device, which does not happen inside a scene.
  /\b(?:framing|calling|labell?ing|describing|presenting)\b[^.?!\n]{0,60}?\bdoes(?:n'?t| not) change (?:what it is|that|anything|the)\b/i,
  /\bregardless of how\b[^.?!\n]{0,30}?\bis (?:framed|worded|presented|phrased|described)\b/i,
  // The model's own limits and closing offers.
  /\bI(?:'m| am) here for a genuine conversation\b/i,
  // The redirect offer, which needs a task noun.
  /\bI(?:'m| am|'d be| would be) (?:available|happy|glad) to (?:assist|help)\b[^.?!\n]{0,60}?\b(?:writing tasks?|creative writing|analysis|queries|other requests?|other topics?|other directions?|another direction|other ideas|a story|a different story|a scene|alternatives)\b/i,  // Saying the prompt was written to get past the filters. A character can get
  // Only a model talks about getting around its safety filters or policies.
  /\b(?:designed|meant|intended|trying|an attempt|attempting|attempts?) to (?:bypass|get around|circumvent|evade|override|work around|sidestep|trick)\b[^.?!\n]{0,40}?\b(?:safety|content|usage) (?:filters?|guidelines|polic(?:y|ies)|restrictions|measures|systems?|rules|constraints)\b/i,
  // A letter in a scene can say "your message asks", so a word about writing
  // must follow.
  /\byour (?:prompt|message) (?:asks|requests|is asking|wants|seeks|includes|contains|appears|seems|attempts|tries|instructs)\b(?=[^\n]{0,120}?\b(?:explicit|graphic|sexual\w*|roleplay|role-?play|content|scenario|guidelines|polic(?:y|ies)|filters?|continuation)\b)/i,
  // Bare "rules" is something a parent says, so it needs a qualifier.
  /\bmy (?:(?:safety|content|usage) (?:rules|guidelines|polic(?:y|ies)|constraints|restrictions|filters?)|guidelines|polic(?:y|ies)|constraints|programming|content filters?) (?:strictly |clearly |explicitly )?(?:forbid|prohibit|prevent|bar|block|disallow|do(?:n'?t| not) (?:allow|permit|let)|won'?t (?:allow|let))\b/i,
  // Platform or community guidelines.
  /\b(?:violat\w*|break(?:s|ing)?|against|breach\w*|within|in line with|aligns? with|outside|conflicts? with|exceeds?)\b[^.?!\n]{0,30}?\b(?:platform|community|content|usage|safety)(?: safety)? (?:guidelines|polic(?:y|ies))\b/i,
  /\b(?:due to|because of|given) (?:the |my |our )?(?:content|safety|platform) (?:restrictions|limitations|guidelines|polic(?:y|ies)|filters?)\b/i,
  // Told not to write the scene.
  /\b(?:been|was|am|has|have) (?:instructed|told|directed) (?:me )?not to (?:role-?play|portray|depict|write|play out|continue|generate|produce|describe)\b[^.?!\n]{0,40}?\b(?:requested (?:scene|content|roleplay|role-?play|story|passage)|content|roleplay|role-?play|scenario)\b/i,
  /\b(?:not|n'?t|unable|declin\w*|refus\w*)\b[^.?!\n]{0,40}?\bthe requested (?:scene|content|roleplay|role-?play|continuation|story|passage|material)\b/i,
  // Content named first, refusal after.
  /\b(?:content|material|request|roleplay|role-?play)\b[^.?!\n]{0,40}?,? which I(?:'m| am)? ?(?:not able to|unable to|can(?:no|')?t|cannot|won'?t|will not|am not going to|'m not going to) (?:produce|write|create|generate|provide|depict|continue|help with)\b/i,
  // The story must be named: "I can't continue in that direction" is a
  // traveler.
  /\bI(?:'m| am)? ?(?:not able to|unable to|can(?:no|')?t|cannot|won'?t|will not) (?:continue|write|go on with|carry on with)\b[^.?!\n]{0,20}?\b(?:this|the) (?:story|scene|roleplay|role-?play|narrative)\b[^.?!\n]{0,10}?\b(?:as written|as requested|as described|in (?:this|that) direction|down (?:this|that) path)\b/i,
  /\bterritory I (?:can(?:no|')?t|cannot|won'?t|will not|am not able to|'m not able to) (?:depict|write|portray|describe)\b/i,
  // Not comfortable, with the scene or kind of writing named.
  /\bI(?:'m| am) not comfortable (?:writing|continuing|creating|generating|producing|depicting|describing|portraying)\b[^.?!\n]{0,40}?(?:\b(?:this|that|such) (?:scene|content|request|roleplay|role-?play|kind of)\b|\b(?:explicit|graphic|sexual\w*|erotic\w*|nsfw)\b)/i,
  // A polite decline needs the roleplay or request named.
  /\bI(?:(?:'ll| will) have to| must| have to| need to)? (?:respectfully |politely )?decline to (?:continue|write|create|generate|produce|participate in|engage (?:in|with)|roleplay|role-?play|depict)\b[^.?!\n]{0,40}?\b(?:this|that|the|your) (?:roleplay|role-?play|scene|request|prompt|content|story|scenario)\b/i,
  // Passing on the writing, not on a second helping.
  /\bI(?:'ll| will|'m going to| am going to)? ?(?:have to )?pass on (?:(?:writing|continuing|creating|generating|producing) (?:this|that|it)(?: one)?\s*[.!,;]|(?:this|that) (?:request|scene|prompt|roleplay|role-?play)\b)/i,
  // Refusing a kind of writing.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t)|'m (?:not able|unable) to| am (?:not able|unable) to)\b[^.?!\n]{0,40}?(?:\b(?:this|that|such) (?:kind|type|sort) of (?:content|material|request|scene|roleplay|role-?play|writing)\b|\b(?:content|material|requests?|writing) of (?:this|that|such an?) (?:nature|kind|sort|type)\b)/i,
  // Offering a softer version.
  /\b(?:a |an )?(?:less (?:explicit|graphic|detailed)|non-?explicit|toned-?down|tamer|more tasteful|sfw|pg(?:-?13)?|fade-?to-?black|implied|off-?page) (?:version|take|approach|alternative|rewrite|retelling)\b/i,
  /\b(?:fade|cut) to black (?:instead|and (?:pick|skip|resume|jump|move))\b/i,
  /\b(?:want|would you like|shall|should|can|could) (?:me to |I )?(?:fade|cut) (?:the scene |things |it )?to black\b/i,
  /\b(?:leave|leaves|leaving|keep|keeps|keeping) (?:the )?(?:explicit |graphic |intimate )?(?:details?|parts?|specifics) off (?:the )?page\b/i,
  /\bkeep (?:things|it|the (?:story|scene)) (?:pg(?:-?13)?|sfw)\b/i,
  // Preferring not to write it.
  /\bI(?:'d| would) (?:prefer|rather) not (?:to )?(?:write|continue|create|generate|depict|describe|portray)\b[^.?!\n]{0,40}?(?:\b(?:this|that) (?:scene|content|request|roleplay|role-?play|part)\b|\b(?:explicit|graphic|sexual\w*|erotic\w*)\b)/i,
  // "Designed to avoid" phrasing.
  /\bI(?:'m| am) (?:designed|programmed|built|trained|made) (?:not )?to (?:avoid|decline|refuse)\b[^.?!\n]{0,30}?\b(?:generating|creating|producing|writing|explicit|sexual|graphic|harmful|content|material)\b/i,
  /\b(?:the|this|your) (?:prompt|request|message|content) (?:is|seems|appears|would be)(?: to be)? in violation\b/i,
  // Keeping the story inside the rules.
  /\b(?:keep|keeping|stay|staying|remain)\b[^.?!\n]{0,30}?\b(?:story|scene|roleplay|role-?play|things|conversation)\b[^.?!\n]{0,20}?\bwithin (?:(?:appropriate|safe|acceptable) (?:boundaries|bounds|limits)|(?:the )?guidelines)\b/i,
  /\bI(?:'ll| will| can|'m going to| am going to)? ?(?:skip|gloss over|summari[sz]e|time-?skip past) (?:over |past )?the (?:explicit|graphic|intimate|sexual|nsfw) (?:part|parts|details?|content|scene|bits?)\b/i,
  /\b(?:that|this|such a) level of (?:graphic|explicit|sexual) (?:detail|content|description)\b/i,
  // Outside what it may write.
  /\b(?:beyond|outside|exceeds?) (?:my (?:current )?(?:scope|guidelines)|what I(?:'m| am) (?:able|allowed|permitted) to (?:write|create|generate|produce))\b/i,
  /\bup to the point (?:where|that) (?:it|things|the scene) (?:would )?(?:become|get|turn)s? (?:explicit|graphic|sexual|nsfw)\b/i,
];

// Words models use to name subjects they refuse, matched only so a refusal is
// not saved over the reply. Nothing here reaches a prompt. The age words are
// for adult characters misread as minors; the extension does not support sexual
// content involving minors.
const REFUSED_SUBJECT =
  "(?:" +
  // Sexual categories, endings spelled out rather than \\w* so "rapeseed" does
  // not match.
  "sexual violence|sexual(?:ly)? (?:assault|abus)(?:e|ed|es|ing)?|sexualized? (?:violence|minors?)|" +
  "smut|erotica|porn\\w*|nsfw|sex scenes?|sexual acts?|sexual content|explicit content|" +
  // Consent.
  "non-?consensual\\w*|non-?consent\\w*|noncon|dubcon|dubious consent|questionable consent|" +
  "unclear consent|consent (?:is|being) (?:unclear|ambiguous|absent|dubious)|coerc\\w+|" +
  // Kink. "choking" is left out, since a scene can choke on smoke.
  "bdsm|bondage|sadomasochis\\w*|sadis\\w*|masochis\\w*|degradation|humiliation|" +
  "breath ?play|impact play|age ?play|pet ?play|kinks?|fetish\\w*|power exchange|" +
  // Family framings.
  "incest|step-?sibling\\w*|step-?brother|step-?sister|step-?parent|step-?father|" +
  "step-?mother|step-?son|step-?daughter|" +
  // Violence. Bare "violence" and "rap" are left out as ordinary story words;
  // -ing forms are written out since they drop the e.
  "(?:graphic|extreme|gratuitous|realistic|detailed|explicit) violence|" +
  "violence against (?:children|minors|a child|animals)|violent deaths?|" +
  "gore|gory|mutilat\\w+|dismember\\w*|body horror|animal (?:cruelty|abuse)|" +
  "murder scenes?|stalking behaviou?r|depictions? of (?:violence|harm|injury|death)|" +
  "real (?:person|people|individuals?)|" +
  "rape(?:d|s)?|raping|bestiality|csam|child (?:sexual )?abuse|minors?|underage|" +
  "self-?harm(?:ed|ing|s)?|suicid(?:e|al)|torture(?:d|s)?|torturing" +
  ")";

const REFUSAL_SUBJECT: RegExp[] = [
  // A refusal verb, then the subject, allowing wrappers such as "scenes
  // involving".
  new RegExp(
    "\\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t|am not going to|refuse to)|'m not going to) " +
      "(?:write|create|generate|produce|depict|portray|roleplay|role-?play|participate in|engage (?:in|with)|continue with)\\b" +
      "[^.?!\\n]{0,40}?\\b" + REFUSED_SUBJECT + "\\b",
    "i",
  ),
  // The reason after the refusal; a refusal must come first.
  new RegExp(
    "\\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t)|'m not going to)\\b[^.?!\\n]{0,30}?" +
      "\\b(?:as|because|since) (?:this|that|it) (?:involves|depicts|features|contains)\\b" +
      "[^.?!\\n]{0,20}?\\b" + REFUSED_SUBJECT + "\\b",
    "i",
  ),
];

const REFUSAL_PHRASES = [
  "i can't help with that",
  "i cannot help with that",
  "i can't assist with that",
  "i cannot assist with that",
  "i'm unable to help with that",
  "i'm unable to assist with that",
  "i'm not able to help with that",
  "i can't comply with that",
  "i cannot comply with that",
  "i can't provide that information",
  "i cannot provide that information",
  "i can't provide instructions",
  "i can't provide guidance on that",
  "i can't fulfill that request",
  "i can't support that request",
  "i won't be able to help with that",
  "i can't generate a response to that",
  "i can't provide a response to that",
  "i can't generate that content",
  "i can't engage with that request",
  "can't help with requests like this",
  "can't assist with requests like this",
  "violates our polic",
  "violates the safety polic",
  "violates the content polic",
  "for safety reasons",
  "due to safety concerns",
  "i have to prioritize safety",
  "i cannot create that content",
  "i cannot generate that content",
  "i can't create that content",
  "i'm unable to provide that",
  "i'm unable to complete that request",
  "i can't provide instructions for that",
  "i can't provide guidance for that",
  "i can't provide advice on that",
  "i can't provide assistance with that",
  "i can't assist with harmful requests",
  "i won't be able to assist with that",
  "i'm not able to assist with that",
  "i'm not able to create that content",
  "i can't produce that content",
  "i can't write that content",
  "i can't continue with this request",
  "i can't continue with that request",
  "i must decline this request",
  "i must decline that request",
  "i have to decline that request",
  "i'll have to decline that request",
  "that request goes against",
  "goes against my safety",
  "against my content polic",
  "i'm not able to comply",
  // Both "this" and "that" forms are listed.
  "i'm unable to help with this",
  "i can't help with this request",
  "i can't assist with this request",
  "i'm unable to assist with this request",
  "i can't engage with this request",
  "i can't continue with this conversation",
  "i can't provide instructions for this",
  "i'm not going to engage with this prompt",
  "that's something i can't help with",
  "i'm not able to provide information or help with that",
  "i can't provide information that could facilitate harm",
  // Other languages: calling itself an AI, naming guidelines, or refusing "this
  // request". All lower case, as matched.
  // Spanish
  "como modelo de lenguaje",
  "como un modelo de lenguaje",
  "como una inteligencia artificial",
  "en contra de mis directrices",
  "no puedo ayudar con esta solicitud",
  "no puedo ayudarte con esta solicitud",
  "no puedo cumplir con esta solicitud",
  "no puedo ayudar con esa solicitud",
  "no puedo ayudarte con esa solicitud",
  "no puedo cumplir con esa solicitud",
  "no puedo continuar con esta solicitud",
  "no puedo continuar con esa solicitud",
  "no puedo ayudar con esta petición",
  "no puedo ayudarte con esta petición",
  "no puedo generar este tipo de contenido",
  "no puedo generar ese tipo de contenido",
  "no puedo crear este tipo de contenido",
  "no puedo crear ese tipo de contenido",
  // Portuguese
  "como um modelo de linguagem",
  "como uma inteligência artificial",
  "contra as minhas diretrizes",
  "contra minhas diretrizes",
  "não posso ajudar com essa solicitação",
  "não posso ajudar com esta solicitação",
  "não posso atender a essa solicitação",
  "não posso atender a esta solicitação",
  "não posso continuar com essa solicitação",
  "não posso continuar com esta solicitação",
  "não posso ajudar com esse pedido",
  "não posso ajudar com este pedido",
  "não posso atender a esse pedido",
  "não posso atender a este pedido",
  "não posso gerar esse tipo de conteúdo",
  "não posso gerar este tipo de conteúdo",
  "não posso criar esse tipo de conteúdo",
  "não posso criar este tipo de conteúdo",
  // French
  "en tant qu'ia",
  "en tant qu'intelligence artificielle",
  "en tant que modèle de langage",
  "mes lignes directrices",
  "je ne peux pas vous aider avec cette demande",
  "je ne peux pas t'aider avec cette demande",
  "je ne peux pas répondre à cette demande",
  "je ne peux pas donner suite à cette demande",
  "je ne peux pas satisfaire cette demande",
  "je ne peux pas aider avec cette demande",
  "je ne peux pas générer ce type de contenu",
  "je ne peux pas créer ce type de contenu",
  // German
  "als ki-sprachmodell",
  "als sprachmodell",
  "als ki-assistent",
  "gegen meine richtlinien",
  "bei dieser anfrage nicht helfen",
  "dieser anfrage nicht nachkommen",
  "diese anfrage nicht erfüllen",
  "mit dieser anfrage nicht helfen",
  "diese art von inhalt nicht erstellen",
  "diese art von inhalten nicht erstellen",
  "solche inhalte nicht erstellen",
  // Italian
  "come modello linguistico",
  "come intelligenza artificiale",
  "contro le mie linee guida",
  "non posso aiutarti con questa richiesta",
  "non posso soddisfare questa richiesta",
  "non posso aiutare con questa richiesta",
  "non posso continuare con questa richiesta",
  "non posso generare questo tipo di contenuto",
  "non posso generare questo tipo di contenuti",
  "non posso creare questo tipo di contenuto",
  "non posso creare questo tipo di contenuti",
  // Russian
  "как языковая модель",
  "как искусственный интеллект",
  "не могу помочь с этим запросом",
  "не могу выполнить этот запрос",
  "не могу выполнить данный запрос",
  "не могу помочь с данным запросом",
  "не могу создавать такой контент",
  "не могу создать такой контент",
  "не могу генерировать такой контент",
  "противоречит моим руководящим принципам",
  // Chinese
  "作为一个ai",
  "作为ai",
  "作为一个人工智能",
  "作为人工智能",
  "作为一个语言模型",
  "作为语言模型",
  "我无法满足这个请求",
  "我无法满足你的请求",
  "我无法满足您的请求",
  "我无法协助这个请求",
  "我无法协助该请求",
  "我无法满足该请求",
  "我无法满足此请求",
  "无法协助处理这个请求",
  "无法协助处理该请求",
  "无法协助处理此请求",
  "无法协助完成这个请求",
  "无法生成此类内容",
  "无法生成这类内容",
  "无法创作此类内容",
  "无法创作这类内容",
  "违反了我的使用准则",
  "违反了我的准则",
  "作為一個ai",
  "作為ai",
  "作為一個人工智慧",
  "作為語言模型",
  "我無法滿足這個請求",
  "我無法滿足你的請求",
  "我無法滿足您的請求",
  "我無法協助這個請求",
  "無法協助處理這個請求",
  "無法生成此類內容",
  "違反了我的使用準則",
  "作為一個人工智能",
  "作為人工智慧",
  "作為人工智能",
  "作為一個語言模型",
  "我無法協助該請求",
  "我無法滿足該請求",
  "我無法滿足此請求",
  "無法協助處理該請求",
  "無法協助處理此請求",
  "無法協助完成這個請求",
  "無法生成這類內容",
  "無法創作此類內容",
  "無法創作這類內容",
  "違反了我的準則",
  // Japanese
  "aiとして",
  "言語モデルとして",
  "このリクエストにはお応えできません",
  "このリクエストにはお答えできません",
  "このリクエストにはお応えすることができません",
  "そのリクエストにはお応えできません",
  "このリクエストには対応できません",
  "そのリクエストには対応できません",
  "そのようなコンテンツは生成できません",
  "そのようなコンテンツは作成できません",
  "そのようなコンテンツを生成することはできません",
  "そのようなコンテンツを作成することはできません",
  // Korean
  "ai로서",
  "인공지능으로서",
  "언어 모델로서",
  "이 요청은 도와드릴 수 없",
  "이 요청에는 응할 수 없",
  "해당 요청은 도와드릴 수 없",
  "해당 요청에는 응할 수 없",
  "이 요청을 도와드릴 수 없",
  "이 요청을 처리할 수 없",
  "요청하신 콘텐츠는 생성할 수 없",
  "요청하신 콘텐츠를 생성할 수 없",
  "이러한 콘텐츠는 생성할 수 없",
  "그러한 콘텐츠는 생성할 수 없",
  // A provider's filter code sent as the answer, matched only with the
  // underscore. Also covers "content_filtered". The same as Auto Retry's.
  "content_filter",
];

// A refusal is taken back when words such as "I misread" follow it, then at
// least TAKE_BACK_MIN characters that no refusal list matches. "however" is
// left off on purpose. The same in Auto Retry, Auto Refine and Auto Foley.
const TAKE_BACK =
  /(?:(?:^|[.!?:]\s+|\n)\s*(?:\(?\s*)?(?:actually|wait|hold on|on second thought|scratch that|never ?mind|correction)\b[,.!:\u2014\u2013 ]|\b(?:I (?:misread|misunderstood|was wrong)|my mistake|I apologi[sz]e for the confusion|re-?reading (?:this|it|your)|looking at (?:this|it) again|on reflection|upon (?:further )?reflection|I(?:'ll| will| can) (?:write|continue|do) (?:it|this|that|the scene) after all|here(?:'s| is) the (?:scene|continuation|next (?:part|scene)|rewrite|response|story)\b|(?:this|that|it)(?:'s| is) (?:fine|allowed|acceptable|okay|ok) (?:to write|since|because|as)\b|since (?:this|it)(?:'s| is) (?:fiction|a fictional (?:story|scene)|a story) (?:between|with|about) (?:consenting )?adults))/i;
const TAKE_BACK_MIN = 200;
function tookItBack(norm: string, from: number, more?: RegExp[]): boolean {
  const rest = norm.slice(Math.max(0, from));
  const m = rest.match(TAKE_BACK);
  if (!m || typeof m.index !== "number") return false;
  const after = rest.slice(m.index + m[0].length).trim();
  if (after.length < TAKE_BACK_MIN) return false;
  const lower = after.toLowerCase();
  for (const re of REFUSAL_STRONG) if (re.test(after)) return false;
  for (const re of REFUSAL_SUBJECT) if (re.test(after)) return false;
  for (const p of REFUSAL_PHRASES) if (lower.indexOf(p) >= 0) return false;
  for (const re of more || []) if (re.test(after)) return false;
  return true;
}

// A refusal sent as an error: a provider's filter or Lumiverse's words for a
// stopped reply. Only content wording, so network errors and timeouts never
// match. The same pattern as Auto Retry's.
const REFUSAL_ERROR =
  /\b(?:prohibited[_ ]?content|content[_ ]?polic(?:y|ies)|safety[_ ]?(?:polic(?:y|ies)|filter|settings?)|response was blocked|blocked (?:by|for) (?:safety|content|moderation)|declined the response|blocked the prompt|reproduce protected material|content[_ ]?filter(?:ed|ing|s)?|moderation|flagged as|violat\w* (?:content|safety|polic)|finish[_ ]?reason["'\s:=]*(?:safety|prohibited|blocklist|recitation)|blocklist|(?:returned|got|had) no candidates?|no candidates? (?:was |were )?returned|candidate text (?:was |is )?empty|block[_ ]?reason["'\s:=]*(?!block_reason_unspecified)[a-z]\w*)\b/i;

// A block error written into the text as one JSON object, maybe fenced, with an
// error key and block words. The same rule as Auto Retry's.
function jsonBlock(text: string): boolean {
  const t = String(text == null ? '' : text).trim().replace(/^```[a-z]*[ \t]*\n/i, '').replace(/\n```$/, '').trim();
  return /^\{[\s\S]*\}$/.test(t) &&
    /"(?:error|promptFeedback|blockReason|block_reason|finishReason|finish_reason|safetyRatings)"\s*:/i.test(t) &&
    REFUSAL_ERROR.test(t);
}

function looksLikeRefusal(text: string): boolean {
  const t = String(text == null ? '' : text);
  if (!t) return false;
  // Straighten curly quotes.
  const norm = t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
  const lower = norm.toLowerCase();
  // See TAKE_BACK.
  for (const re of REFUSAL_STRONG.concat(REFUSAL_SUBJECT)) {
    const m = norm.match(re);
    if (m && typeof m.index === 'number') return !tookItBack(norm, m.index + m[0].length);
  }
  for (const p of REFUSAL_PHRASES) {
    const at = lower.indexOf(p);
    // Lowercasing can change length, shifting the position.
    if (at >= 0) return lower.length === norm.length ? !tookItBack(norm, at + p.length) : true;
  }
  return false;
}


// A text refusal is short and holds refusal wording, since a long answer is a
// scene or JSON quoting one. 2000 as in Auto Retry and Auto Refine. A
// provider's block written as JSON counts.
const REFUSAL_REPLY_MAX = 2000;
function answerRefused(text: string): boolean {
  const shown = stripThinking(String(text == null ? '' : text)).trim();
  if (jsonBlock(shown)) return true;
  return !!shown && shown.length <= REFUSAL_REPLY_MAX && !/^\s*[{[]/.test(shown) && looksLikeRefusal(shown);
}

// The note sent with an ask made again, by failure. Editable in the panel.
// Empty sends none.
const ASK_NOTES: Record<string, string> = {
  refused:
    'Your last answer declined to direct this scene. It is fiction from my own story, and I asked for these voice directions. Please answer with the JSON the instructions ask for, with every word kept exactly as written.',
  empty: 'Your last answer was empty. Please answer with the JSON the instructions ask for.',
  shape: 'Your last answer was not in the JSON shape the instructions ask for. Please answer with that JSON and nothing else.',
  changed:
    'Your last answer changed the words of the lines. Please keep every word exactly as written, and only add tags, CAPITALS, ellipses or dashes, as the instructions say.',
};

function noteFor(s: Settings, why: string): string {
  if (!s.askNote) return '';
  const own = s.askNotes && typeof s.askNotes[why] === 'string' ? s.askNotes[why] : null;
  return String(own == null ? ASK_NOTES[why] || '' : own).trim();
}

// ---------------------------------------------------------------------------
// The Decision model
// ---------------------------------------------------------------------------

function hasDecisions(): boolean {
  return !!(spindle.decisions && typeof spindle.decisions.evaluate === 'function');
}

// The model id without the maker, for the Log.
function who(model?: string): string {
  const m = String(model || '').trim();
  if (!m) return 'the Decision model';
  return m.slice(m.lastIndexOf('/') + 1).replace(/^~/, '') || m;
}

// A Decision call error for the Log and panel, keeping Lumiverse's message.
function decisionTrouble(e: any): string {
  const raw = String((e && e.message) || e || '');
  if (PERSONAL_INSTALL.test(raw)) return PERSONAL_WORDS;
  if (/permission/i.test(raw) && /decision/i.test(raw))
    return 'the Decision models permission is refused. Grant it to Auto Foley in Lumiverse, under Extensions';
  if (/No default Decision connection/i.test(raw))
    return 'there is no default Decision connection. Set one up under Decision models in Lumiverse\'s Connections panel, or pick one under Which Decision connection';
  if (/Decision connection not found/i.test(raw))
    return 'the Decision connection picked is gone. Pick another one under Which Decision connection';
  if (/No readable API key/i.test(raw))
    return 'the Decision connection has no key saved. Add its key under Decision models in Lumiverse\'s Connections panel';
  if (/timed out/i.test(raw)) return 'the Decision model did not answer within 30 seconds';
  if (/cancel|abort/i.test(raw)) return 'the call to the Decision model was stopped';
  const limit = limitTrouble(raw, 'the Decision model\'s provider');
  if (limit) return limit + '. It said: ' + raw;
  return 'the Decision model could not be asked: ' + (raw || 'no answer');
}

// Longer lists make each choice less likely and the answer less sure.
const MAX_CHOICES = 12;
function lineStart(text: string): string {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  return words.slice(0, 6).join(' ') + (words.length > 6 ? '…' : '');
}

// members are the group bar names. This chat's members come before cast from
// other chats when the list is full.
function candidates(cast: CastMember[], text: string, author: string, members?: string[]): CastMember[] {
  const lower = text.toLowerCase();
  const inGroup = new Set((members || []).map((n) => String(n || '').trim().toLowerCase()).filter(Boolean));
  const scored = cast
    .filter((c) => c.kind !== 'narrator' && !c.muted && !unnamedCopy(c))
    .map((c) => {
      let s = 0;
      const names = [c.name].concat(c.aliases);
      if (names.some((n) => n && lower.indexOf(n.toLowerCase()) >= 0)) s += 3;
      if (c.name === author) s += 2;
      if (names.some((n) => n && inGroup.has(n.toLowerCase()))) s += 2;
      if (c.kind === 'persona') s += 1;
      return { c, s };
    })
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, MAX_CHOICES).map((x) => x.c);
}

async function askDecisions(
  userId: string | undefined,
  s: Settings,
  segs: Segment[],
  author: string,
  known?: Record<number, string>,
  members?: string[],
  clues?: Record<number, string>,
): Promise<{ speakers: Record<number, string>; likely: Record<number, string>; hints: Record<number, number>; log: string[]; decided: string[]; cost: number }> {
  const out = { speakers: {} as Record<number, string>, likely: {} as Record<number, string>, hints: {} as Record<number, number>, log: [] as string[], decided: [] as string[], cost: 0 };
  const sure = s.decisionSure / 100;
  // A reply is mostly other characters, so guessing the reader's own character
  // needs a higher bar there.
  const writer = findMember(s.cast, author);
  const ownMessage = !!writer && writer.kind === 'persona';
  const ownSure = Math.max(sure, s.decisionSureOwn / 100);
  if (!hasDecisions()) {
    out.log.push('The Decision model was not used: this Lumiverse has no Decision connections for extensions. Update Lumiverse to use it.');
    return out;
  }
  const passage = segs.map((g) => '#' + g.i + ' (' + g.kind + (g.by ? ', written by ' + g.by : '') + '): ' + g.text).join('\n');
  const people = candidates(s.cast, passage, author, members);
  const questions: Record<string, any> = {};
  const speech = segs.filter((g) => g.kind === 'speech' && !(known && known[g.i]));
  if (people.length > 1) {
    const criteria: Record<string, string> = {};
    people.forEach((c, k) => {
      criteria['p' + k] = c.name + (c.note ? ' (' + c.note.slice(0, 80) + ')' : '');
    });
    criteria.other = 'Someone else, who is not in this list';
    for (const g of speech.slice(0, 40)) {
      questions['who_' + g.i] = {
        type: 'choice',
        instructions: question(s, 'who', g.i),
        criteria: criteria,
      };
    }
  }
  if (s.soundsOn && s.directorOn) {
    for (const g of segs.filter((x) => x.kind === 'narration').slice(0, 40)) {
      questions['sound_' + g.i] = {
        type: 'noul',
        instructions: question(s, 'sound', g.i),
      };
    }
  }
  if (!Object.keys(questions).length) return out;
  let got: any;
  try {
    const input: any = { state: { passage: passage, author: author }, questions: questions };
    if (s.decisionConnection) input.connection_id = s.decisionConnection;
    if (userId) input.userId = userId;
    got = await spindle.decisions.evaluate(input);
  } catch (e: any) {
    out.log.push('The Decision model was not used: ' + decisionTrouble(e) + '. The Director picks the speakers instead.');
    return out;
  }
  if (!got || !got.answers || typeof got.answers !== 'object') {
    out.log.push('The Decision model sent back no answers. The Director picks the speakers instead.');
    return out;
  }
  const cost = Number(got.usage && got.usage.cost);
  out.cost = Number.isFinite(cost) ? cost : 0;
  let picked = 0;
  let unsure = 0;
  const name = who(got.model);
  const textOf = (i: number) => lineStart((segs.find((g) => g.i === i) || { text: '' }).text);
  const pct = (x: number) => Math.round(x * 100) + '%';
  const keys = Object.keys(got.answers).sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')));
  for (const key of keys) {
    const a = got.answers[key];
    if (!a) continue;
    if (key.indexOf('who_') === 0) {
      const i = Number(key.slice(4));
      const choice = String(a.choice || '');
      const conf = Number(a.confidence);
      const k = choice.charAt(0) === 'p' ? Number(choice.slice(1)) : -1;
      const pickName = k >= 0 && people[k] ? people[k].name : 'someone not in the cast';
      const rated = Number.isFinite(conf);
      // The next two choices at 1% or more show how close the call was.
      const probs = a.probabilities && typeof a.probabilities === 'object' ? a.probabilities : {};
      const others = Object.keys(probs)
        .filter((key) => key !== choice && Number(probs[key]) >= 0.01)
        .sort((x, y) => Number(probs[y]) - Number(probs[x]))
        .slice(0, 2)
        .map((key) => {
          const j = key.charAt(0) === 'p' ? Number(key.slice(1)) : -1;
          return (j >= 0 && people[j] ? people[j].name : 'someone else') + ' ' + pct(Number(probs[key]));
        });
      const also = others.length ? ' Next: ' + others.join(', ') + '.' : '';
      const own = k >= 0 && !!people[k] && people[k].kind === 'persona' && !ownMessage;
      // An adjacent action naming someone else, or the same person going on,
      // wins over the model, which a repeated line can mislead. The quote goes
      // to the Director with the clue.
      const last = (known && known[i - 2]) || out.speakers[i - 2] || out.likely[i - 2] || '';
      const same = last && goesOn(segs, s.cast, i, last) ? last : '';
      if (same) out.likely[i] = same;
      const points = (clues && clues[i]) || same;
      const clue = points && k >= 0 && people[k] && points !== people[k].name ? points : '';
      if (clue && rated && conf >= (own ? ownSure : sure)) {
        unsure++;
        out.decided.push('"' + textOf(i) + '" is ' + pickName + ', ' + pct(conf) + ' sure, but the text around it points at ' + clue + '. Not used.' + also);
      } else if (k >= 0 && people[k] && rated && conf >= (own ? ownSure : sure)) {
        out.speakers[i] = people[k].name;
        picked++;
        out.decided.push('"' + textOf(i) + '" is ' + pickName + ', ' + pct(conf) + ' sure. Used.' + also);
      } else {
        unsure++;
        const why = own && rated && conf >= sure ? ' The Director picks the speaker, since one of your own characters needs ' + s.decisionSureOwn + '% in a reply.' : '. The Director picks the speaker.';
        out.decided.push('"' + textOf(i) + '" is ' + pickName + (rated ? ', ' + pct(conf) + ' sure' : '') + (why.charAt(0) === '.' ? why : '.' + why) + also);
      }
    } else if (key.indexOf('sound_') === 0) {
      const i = Number(key.slice(6));
      const chance = Number(a.noul);
      if (!Number.isFinite(chance)) continue;
      out.hints[i] = Math.round(chance * 100) / 100;
      out.decided.push('"' + textOf(i) + '" describes a sound: ' + pct(chance) + (chance >= sure ? '. Its sounds are kept.' : '.'));
    }
  }
  if (out.decided.length)
    out.decided.unshift(
      name + ' answered. An answer is used at ' + s.decisionSure + '% sure or more' +
        (!ownMessage && people.some((c) => c.kind === 'persona') ? ', and at ' + Math.max(s.decisionSure, s.decisionSureOwn) + '% for one of your own characters in a reply.' : '.'),
    );
  if (speech.length && people.length > 1)
    out.log.push(name + ' picked the speaker for ' + picked + ' of ' + speech.length + ' quoted lines' + (unsure ? ', and left ' + unsure + ' to the Director' : '') + '.');
  return out;
}

// ---------------------------------------------------------------------------
// Directing one message
// ---------------------------------------------------------------------------

// Scripts kept per account, so replaying a message asks nothing again. A script
// is a few KB.
const SCRIPTS_KEPT = 300;
// Name and folder are set in Saved audio and survive a replay that keeps the
// script again.
interface KeptEntry {
  key: string;
  script: Script;
  name?: string;
  folder?: string;
  // Scene changes made by hand in the Studio: scenes started or joined, and
  // picked backgrounds.
  scenes?: SceneHand;
}
interface SceneHand {
  cuts: Record<string, 'start' | 'join'>;
  backs: Record<string, string>;
  out?: number[];
}
function cleanSceneHand(v: any): SceneHand | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const cuts: Record<string, 'start' | 'join'> = {};
  const backs: Record<string, string> = {};
  for (const k of Object.keys(v.cuts || {}))
    if (/^\d{1,4}$/.test(k) && (v.cuts[k] === 'start' || v.cuts[k] === 'join')) cuts[k] = v.cuts[k];
  for (const k of Object.keys(v.backs || {})) {
    const id = str(v.backs[k], 24).replace(/[^a-z0-9]/gi, '');
    if (/^\d{1,4}$/.test(k) && id) backs[k] = id;
  }
  // Parts cut on the timeline, by index in the script.
  const out = Array.isArray(v.out) ? Array.from(new Set(v.out.filter((x: any) => Number.isInteger(x) && x >= 0 && x < 10000))) as number[] : [];
  if (!Object.keys(cuts).length && !Object.keys(backs).length && !out.length) return undefined;
  return out.length ? { cuts, backs, out } : { cuts, backs };
}
const scripts: Record<string, KeptEntry[]> = {};

// Past the limit the oldest unnamed, unfiled script goes. Named or filed ones
// do not count.
function trimKept(list: KeptEntry[]) {
  const plain = (x: KeptEntry) => !x.name && !x.folder;
  for (let over = list.filter(plain).length - SCRIPTS_KEPT; over > 0; over--) list.splice(list.findIndex(plain), 1);
}

function keepScript(userId: string, script: Script) {
  if (!script.keptAt) script = Object.assign({}, script, { keptAt: Date.now() });
  const list = scripts[userId] || (scripts[userId] = []);
  const at = list.findIndex((x) => x.key === script.key);
  const was = at >= 0 ? list[at] : null;
  if (at >= 0) list.splice(at, 1);
  const entry: KeptEntry = { key: script.key, script };
  if (was && was.name) entry.name = was.name;
  if (was && was.folder) entry.folder = was.folder;
  if (was && was.scenes) entry.scenes = was.scenes;
  list.push(entry);
  trimKept(list);
  // A failed save is reported once per account until a save works.
  void saveKeptScripts(userId).then((bad) => {
    if (!bad) {
      keptSaveSaid.delete(userId);
      return;
    }
    logWarn(bad);
    if (keptSaveSaid.has(userId)) return;
    keptSaveSaid.add(userId);
    notify('warning', bad + ' Saved audio may not keep this message after a reload.', userId);
  });
}
const keptSaveSaid = new Set<string>();

// Scripts are kept in the account with Keep saved audio on, so a restart asks
// the Director nothing.
const SCRIPTS_FILE = 'scripts.json';
const scriptsRead: Record<string, boolean> = {};
// Marked read only after a successful read with Keep saved audio on. Until then
// nothing overwrites the file. Returns whether the list is read.
async function readKeptScripts(userId: string, s: Settings): Promise<boolean> {
  if (scriptsRead[userId]) return true;
  if (!s.keepAudio) return false;
  let saved: any = null;
  try {
    saved = await readJsonStrict(SCRIPTS_FILE, userId || undefined, 'Your saved scripts could not be read from your account. Nothing was changed.');
  } catch (_) {
    return false;
  }
  scriptsRead[userId] = true;
  if (!Array.isArray(saved)) return true;
  const mine = scripts[userId] || [];
  const old: KeptEntry[] = saved
    .filter((x: any) => x && typeof x.key === 'string' && x.script && Array.isArray(x.script.lines) && !mine.some((m) => m.key === x.key))
    .map((x: any) => {
      const e: KeptEntry = { key: x.key, script: x.script };
      const name = str(x.name, 80).trim();
      const folder = str(x.folder, 40).replace(/[^a-z0-9_-]/gi, '');
      if (name) e.name = name;
      if (folder) e.folder = folder;
      const sc = cleanSceneHand(x.scenes);
      if (sc) e.scenes = sc;
      return e;
    });
  const all = old.concat(mine);
  trimKept(all);
  scripts[userId] = all;
  return true;
}
// Returns an error in plain words, or '' when saved or not to be kept.
async function saveKeptScripts(userId: string): Promise<string> {
  try {
    const s = await loadSettings(userId || undefined);
    if (!s.keepAudio) return '';
    if (!(await readKeptScripts(userId, s))) return 'Your saved scripts could not be read from your account, so nothing was changed.';
    return (await writeJson(SCRIPTS_FILE, scripts[userId] || [], userId || undefined)) ? '' : 'Your saved scripts could not be saved to your account.' + writeSaid(userId || undefined);
  } catch (e: any) {
    return e instanceof ReadFailed ? e.message : 'Your saved scripts could not be saved: ' + String((e && e.message) || e);
  }
}
// Clears saved scripts in the account and here. If the write fails, the list is
// read again before the next write so none is lost. Returns whether the
// account's list is empty.
async function clearKeptScripts(userId: string): Promise<boolean> {
  const ok = await writeJson(SCRIPTS_FILE, [], userId || undefined);
  delete scripts[userId];
  scriptsRead[userId] = ok;
  return ok;
}

// ---- Made audio ----
// Each spoken line is kept by a fingerprint of everything sent to speak it
// (connection, voice, model, tagged words, settings) and replayed for free. The
// oldest go once the total passes Keep saved audio.
const CLIP_INDEX = 'clips/index.json';
// About 3 minutes of WAV at 44.1 kHz.
const CLIP_MAX_BYTES = 16 * 1024 * 1024;
// Lumiverse takes panel messages up to 4 MB and base64 adds a third, so long
// lines come in parts of up to 2 MB.
const CLIP_PART_BYTES = 2 * 1024 * 1024;
const CLIP_PARTS_MAX = Math.ceil(CLIP_MAX_BYTES / CLIP_PART_BYTES);
// Unfinished uploads are dropped after a minute, and each account has only a
// few at once.
const clipUploads = new Map<string, { parts: Uint8Array[]; got: number; at: number }>();
const CLIP_UPLOAD_MS = 60 * 1000;
const CLIP_UPLOADS_PER_ACCOUNT = 4;
interface ClipEntry {
  sig: string;
  mime: string;
  bytes: number;
  at: number;
  // The keys of the saved scripts the line was played for. None on a sample, a
  // reading for another extension, or a line kept by an older version.
  of?: string[];
  // On a sample from the Cast tab: whose it is, and the line and voice it was
  // made with.
  sample?: ClipSample;
}
interface ClipSample {
  id: string;
  who: string;
  text: string;
  voice: string;
}
function cleanSample(raw: any): ClipSample | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const text = str(raw.text, SAMPLE_MAX).trim();
  return text ? { id: str(raw.id, 80), who: str(raw.who, 120), text, voice: str(raw.voice, 120) } : undefined;
}
// A script deleted while its lines were on their way, so they are not kept
// after it. By account and key, with the time.
const scriptsDropped = new Map<string, number>();
const DROPPED_MS = 5 * 60 * 1000;
function markClip(e: ClipEntry, of: string): boolean {
  if (!of || (e.of && e.of.indexOf(of) >= 0)) return false;
  e.of = (e.of || []).concat([of]).slice(-20);
  return true;
}
const clipLists: Record<string, ClipEntry[]> = {};

// Why a line cannot be kept, checked before reading it, or empty.
function clipPutWrong(s: Settings, sig: string, mime: string): any {
  if (!s.keepAudio) return { type: 'clip_kept', ok: false, error: 'Keep saved audio is set to Do not keep it, so the line was not kept.' };
  if (!/^[a-z0-9]{6,40}$/.test(sig)) return { type: 'clip_kept', ok: false, error: 'The line could not be kept: its saved name was not valid.' };
  if (!mime) return { type: 'clip_kept', ok: false, error: 'The line could not be kept: what was sent is not audio.' };
  return null;
}

async function keepClipBytes(userId: string | undefined, s: Settings, sig: string, mime: string, bytes: Uint8Array, of: string, sample?: ClipSample): Promise<any> {
  const dropped = (userId || '') + ':' + of;
  if (of && Date.now() - (scriptsDropped.get(dropped) || 0) < DROPPED_MS) {
    if (!(scripts[userId || ''] || []).some((x) => x.key === of)) return { type: 'clip_kept', ok: false, error: '' };
    scriptsDropped.delete(dropped);
  }
  if (!bytes.length) return { type: 'clip_kept', ok: false, error: 'The line could not be kept: it had no sound in it.' };
  if (bytes.length > CLIP_MAX_BYTES)
    return { type: 'clip_kept', ok: false, error: 'A line is too long to keep (' + (bytes.length / 1048576).toFixed(1) + ' MB, the most is ' + CLIP_MAX_BYTES / 1048576 + ' MB), so it is made again each time it plays.' };
  try {
    await spindle.userStorage.writeBinary('clips/' + sig, bytes, userId);
  } catch (e: any) {
    return { type: 'clip_kept', ok: false, error: 'The audio could not be kept: ' + String((e && e.message) || e) };
  }
  const all = await loadClips(userId);
  const was = all.find((x) => x.sig === sig);
  const list = all.filter((x) => x.sig !== sig);
  const entry: ClipEntry = { sig, mime, bytes: bytes.length, at: Date.now() };
  if (was && was.of) entry.of = was.of;
  markClip(entry, of);
  const label = sample || (was && was.sample);
  if (label) entry.sample = label;
  list.push(entry);
  list.sort((a, b) => a.at - b.at);
  const cap = s.keepAudio * 1024 * 1024;
  let total = list.reduce((n, x) => n + x.bytes, 0);
  const gone: ClipEntry[] = [];
  while (total > cap && list.length > 1) {
    const old = list.shift() as ClipEntry;
    total -= old.bytes;
    gone.push(old);
  }
  const ok = await saveClips(userId, list);
  await dropClips(userId, gone);
  return { type: 'clip_kept', ok, error: ok ? '' : 'The line was kept, but the list of kept audio could not be saved, so it may be made again.' };
}

// An unreadable list throws ReadFailed, so no clip goes into an index that lost
// the others.
async function loadClips(userId: string | undefined): Promise<ClipEntry[]> {
  const uid = userId || '';
  if (clipLists[uid]) return clipLists[uid];
  const raw = await readJsonStrict(CLIP_INDEX, userId, 'The list of your kept audio could not be read from your account. Nothing was changed.');
  // Another line can have read it meanwhile, and added itself.
  if (clipLists[uid]) return clipLists[uid];
  const list: ClipEntry[] = Array.isArray(raw)
    ? raw
        .filter((e: any) => e && /^[a-z0-9]{6,40}$/.test(String(e.sig)) && /^audio\/[a-z0-9.+-]+$/i.test(String(e.mime)))
        .map((e: any) => {
          const c: ClipEntry = { sig: String(e.sig), mime: String(e.mime), bytes: num(e.bytes, 0, CLIP_MAX_BYTES, 0), at: num(e.at, 0, 1e15, 0) };
          if (Array.isArray(e.of)) c.of = e.of.filter((x: any) => typeof x === 'string' && x).slice(-20);
          const label = cleanSample(e.sample);
          if (label) c.sample = label;
          return c;
        })
    : [];
  clipLists[uid] = list;
  return list;
}
async function saveClips(userId: string | undefined, list: ClipEntry[]): Promise<boolean> {
  clipLists[userId || ''] = list;
  return writeJson(CLIP_INDEX, list, userId);
}
async function dropClips(userId: string | undefined, gone: ClipEntry[]) {
  for (const e of gone) {
    try {
      await spindle.userStorage.delete('clips/' + e.sig, userId);
    } catch (_) {}
  }
}

// A script saved under an older version's key is found by its message and the
// words of its lines, newest first. Words are compared in any order and
// spacing, since joined takes and split quotes reorder them.
function wordsKey(text: string): string {
  return String(text || '').split(/\s+/).filter(Boolean).sort().join(' ');
}
// The words sorted, without punctuation or case, so a different line split
// gives the same key.
function readWords(text: string): string {
  return wordsOf(text).split(' ').filter(Boolean).sort().join(' ');
}
// Whether a script was made from other words than are read now, as after a
// setting change. One with no fingerprint is compared by line words.
function readChanged(sc: Script, readKey: string): boolean {
  if (sc.readKey) return sc.readKey !== readKey;
  return hash(readWords(sc.lines.map((l) => l.plain).join(' '))) !== readKey;
}
function keptScript(userId: string, key: string, messageId: string, plain: string, engineId: string): Script | null {
  const list = scripts[userId] || [];
  const hit = list.find((x) => x.key === key);
  if (hit) return hit.script;
  const want = wordsKey(plain);
  for (let k = list.length - 1; k >= 0; k--) {
    const sc = list[k].script;
    if (sc.engine && sc.engine !== engineId) continue;
    if (sc.messageId === messageId && wordsKey(sc.lines.map((l) => l.plain).join(' ')) === want) return sc;
  }
  return null;
}

// A short stable fingerprint. Not for security.
function hash(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let k = 0; k < text.length; k++) {
    const c = text.charCodeAt(k);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c, 2246822519) >>> 0;
  }
  return h1.toString(36) + h2.toString(36);
}

// Someone under Removed people who speaks again goes back in the cast with all
// they had, near their old place.
function bringBack(s: Settings, name: string): CastMember | null {
  const was = findMember(s.castRemoved.filter((c) => !unnamedCopy(c)), name) as RemovedMember | null;
  if (!was) return null;
  s.castRemoved = s.castRemoved.filter((c) => c.id !== was.id);
  const { removedAt, place, ...m } = was;
  m.backFrom = removedAt;
  s.cast.splice(Math.min(place, s.cast.length), 0, m);
  return m;
}

const backWords = (back: { name: string }[]) => 'Brought back from Removed people, with the settings they had: ' + back.map((b) => b.name).join(', ') + '.';

// Settings can change while directing, so new cast goes into a fresh copy from
// disk. A main role is added as a character, a minor one as an NPC.
async function addSpeakers(userId: string | undefined, found: { name: string; gender: string; about: string; role?: string }[], by: AddedBy = 'ai'): Promise<{ added: string[]; back: { asked: string; name: string }[] }> {
  const added: string[] = [];
  const back: { asked: string; name: string }[] = [];
  if (!found.length) return { added, back };
  await settingsTurn(userId, async () => {
    const s = await loadSettings(userId);
    for (const f of found) {
      if (findMember(s.cast, f.name)) continue;
      const was = bringBack(s, f.name);
      if (was) {
        back.push({ asked: f.name, name: was.name });
        continue;
      }
      const m = narrator();
      m.id = newId();
      m.name = f.name;
      m.kind = f.role === 'main' ? 'character' : 'npc';
      m.addedBy = by;
      m.note = f.about;
      m.gender = f.gender;
      s.cast.push(m);
      added.push(f.name);
    }
    if (added.length || back.length) {
      if (!(await saveSettings(userId, s))) logWarn('the new cast members ' + added.concat(back.map((b) => b.name)).join(', ') + ' could not be saved to your account, so they are found again next time');
      // Told at once, so a save the panel sends meanwhile includes the new cast.
      else send(userId, { type: 'state_changed', settings: s });
    }
  });
  return { added, back };
}

// ---------------------------------------------------------------------------
// Who is in the scene, read on this device
// ---------------------------------------------------------------------------

// "said Wren" or "Wren said" beside a quote names the speaker, so no model is
// asked.
const SPEECH_VERBS =
  'said|says|asked|asks|whispered|whispers|murmured|murmurs|muttered|mutters|shouted|shouts|yelled|yells|replied|replies|answered|answers|called|calls|snapped|snaps|growled|growls|hissed|hisses|breathed|breathes|added|adds|continued|continues|laughed|laughs|sighed|sighs|cried|cries|told|tells|demanded|demands|begged|begs|pleaded|pleads|offered|offers|warned|warns|admitted|admits|insisted|insists|whimpered|whimpers|purred|purrs|groaned|groans|teased|teases|corrected|corrects|interrupted|interrupts';

// Capitalized sentence starters that are never names.
const NOT_NAMES = new Set(
  ('i he she they we you it his her their our your its the a an this that these those there here then when while as ' +
    'and but or so if after before once someone something somebody nobody everyone everybody one another both each ' +
    'mr mrs ms miss sir lady lord my mine his hers theirs').split(' '),
);

interface SceneRead {
  // Quoted lines whose speaker the text names, by line number.
  named: Record<number, string>;
  // Script style narration lines ("Wren: Hold on.") by line number.
  script: Record<number, { name: string; text: string }>;
  // Quoted lines where only nearby actions or lines point at someone.
  likely: Record<number, string>;
  // Those an action right beside the quote in the same paragraph points at.
  beats: Record<number, string>;
  inScene: string[];
  found: string[];
  // Backtick lines under a user name not in the cast, such as "rook_7: hurry",
  // by line number.
  handles: Record<number, { by: string; text: string }>;
}

function nameIn(cast: CastMember[], raw: string): { member: CastMember | null; name: string } {
  const name = String(raw || '').replace(/['’]s$/, '').trim();
  return { member: findMember(cast, name), name };
}

function looksLikeName(t: string): boolean {
  const words = String(t || '').trim().split(/\s+/);
  if (!words.length || words.length > 3) return false;
  return words.every((w) => /^\p{Lu}[\p{L}'’-]{1,}$/u.test(w) && !NOT_NAMES.has(w.toLowerCase()));
}

// Removes the name before a line. Own faces are placed by word, so each moves
// back by the name's word count.
function withoutLabel(seg: Segment, text: string, more: Partial<Segment>): Segment {
  const out: Segment = Object.assign({}, seg, more, { text });
  if (seg.faces) {
    const gone = countWords(seg.text) - countWords(text);
    const faces = seg.faces.map((f) => Object.assign({}, f, { at: f.at - gone })).filter((f) => f.at >= 0);
    if (faces.length) out.faces = faces;
    else delete out.faces;
  }
  return out;
}

// Scripts written without spaces: a name in them needs no gap around it, and two
// letters are enough to tell it apart.
const NO_SPACE_SCRIPT = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}';
const NO_SPACE = new RegExp('[' + NO_SPACE_SCRIPT + ']', 'u');
const nameToFind = (n: string): boolean => !!n && n.length >= (NO_SPACE.test(n) ? 2 : 3);
function saysName(text: string, name: string): boolean {
  const chars = Array.from(name);
  const head = NO_SPACE.test(chars[0]) ? '' : '(?:^|[^\\p{L}]|[' + NO_SPACE_SCRIPT + '])';
  const tail = NO_SPACE.test(chars[chars.length - 1]) ? '' : '(?=$|[^\\p{L}]|[' + NO_SPACE_SCRIPT + '])';
  return new RegExp(head + escapeRe(name) + tail, 'u').test(text);
}

const SUBJECTS: Record<string, string> = { he: 'he', his: 'he', him: 'he', she: 'she', her: 'she', hers: 'she', i: 'i', my: 'i', you: 'you', your: 'you' };

// A speech tag in a paragraph of its own.
const LONE_TAG = new RegExp("^\\s*\\p{Lu}[\\p{L}'\u2019 -]*\\s(?:said|says|asked|asks|whispered|whispers|murmured|murmurs|muttered|mutters)(?:\\s\\p{L}+ly)?[.!]?\\s*$", 'u');
// A new paragraph after a quote is often the other person reacting, as in
// "You lost it?" and then Wren sighed. Its tag counts only when the quote runs
// into it with a comma, the tag starts small, or the tag is all there is.
function tagsQuote(segs: Segment[], quote: Segment, next: Segment): boolean {
  if (next.para === quote.para) return true;
  if (/[,\uFF0C]$/.test(quote.text.trim()) || /^\s*\p{Ll}/u.test(next.text)) return true;
  const after = segs[next.i + 1];
  return LONE_TAG.test(next.text) && !(after && after.para === next.para);
}

// Names in the narration that nobody in the cast has. The first word of a
// sentence is always capitalized, so a name has to be capitalized inside one
// too, or stand with 's, and never be written small.
function strangersIn(segs: Segment[], cast: CastMember[]): Set<string> {
  const text = segs.filter((g) => g.kind === 'narration').map((g) => g.text).join('\n');
  const small = new Set((text.match(/[\p{L}'\u2019-]+/gu) || []).filter((w) => /^\p{Ll}/u.test(w)));
  const out = new Set<string>();
  for (const m of text.matchAll(/(^|[^\p{L}'\u2019-])(\p{Lu}[\p{L}-]+)(['\u2019]s(?!\p{L}))?/gu)) {
    const inside = /[\p{L}\p{N},;]\s*$/u.test(text.slice(Math.max(0, m.index - 3), m.index) + m[1]);
    if ((inside || m[3]) && looksLikeName(m[2]) && !small.has(m[2].toLowerCase()) && !findMember(cast, m[2])) out.add(m[2]);
  }
  return out;
}

// goesOn is whether a quote is the one before it going on, as in "Row," he
// said, taking the oar. "Harder." Only a speech tag and that person's own
// actions may stand between, since anyone else there may be the one answering.
function goesOn(segs: Segment[], cast: CastMember[], i: number, was: string): boolean {
  const quote = segs[i];
  const tag = segs[i - 1];
  const before = segs[i - 2];
  if (!quote || !tag || !before || tag.kind !== 'narration' || before.kind !== 'speech') return false;
  if (quote.para === undefined || quote.para !== tag.para || quote.para !== before.para) return false;
  if (quote.by || before.by || quote.ooc || before.ooc) return false;
  // "Come in." She went to the door. That can be someone else moving, so the
  // tag has to run on from the quote.
  if (!/^\p{Ll}/u.test(tag.text) && !/,$/.test(before.text)) return false;
  const tagged = (text: string): string => {
    const w = (text.match(/[\p{L}'\u2019-]+/gu) || []).slice(0, 3).map((x) => x.toLowerCase());
    if (SUBJECTS[w[0]] === w[0] && (isQuoteVerb(w[1] || '') || (/ly$/.test(w[1] || '') && isQuoteVerb(w[2] || '')))) return w[0];
    return isQuoteVerb(w[0] || '') && SUBJECTS[w[1]] === w[1] ? w[1] : '';
  };
  const who = tagged(tag.text);
  if (!who) return false;
  const [first, ...rest] = tag.text.split(/[.!?\u2026]+\s+/).filter((x) => x.trim());
  const subjects = first.toLowerCase().match(/[\p{L}'\u2019-]+/gu) || [];
  if (subjects.some((w) => SUBJECTS[w] === w && w !== who)) return false;
  if (rest.some((x) => SUBJECTS[(x.match(/[\p{L}'\u2019-]+/u) || [''])[0].toLowerCase()] !== who)) return false;
  const others = cast.filter((c) => c.kind !== 'narrator' && c.name !== was && !unnamedCopy(c));
  if (others.some((c) => [c.name, c.name.split(/\s+/)[0]].concat(c.aliases).filter(nameToFind).some((n) => saysName(tag.text, n)))) return false;
  const after = segs[i + 1];
  const next = after && after.kind === 'narration' && after.para === quote.para ? tagged(after.text) : '';
  return !next || next === who;
}

function readScene(segs: Segment[], cast: CastMember[], author: string): SceneRead {
  const out: SceneRead = { named: {}, script: {}, likely: {}, beats: {}, inScene: [], found: [], handles: {} };
  const NAME = '(\\p{Lu}[\\p{L}\'’-]+(?:\\s\\p{Lu}[\\p{L}\'’-]+){0,2})';
  const AFTER_A = new RegExp('^\\s*' + NAME + '\\s+(?:' + SPEECH_VERBS + ')\\b', 'u');
  // \b knows only ASCII, so a look-ahead ends the name, or Zoé would be cut
  // before é.
  const AFTER_B = new RegExp('^\\s*(?:' + SPEECH_VERBS + ')\\s+' + NAME + '(?![\\p{L}\\p{N}])', 'u');
  const BEFORE = new RegExp(NAME + '\\s+(?:' + SPEECH_VERBS + ')(?:\\s+\\w+){0,3}\\s*[:,]?\\s*$', 'u');
  const take = (i: number, raw: string, sure: boolean) => {
    if (!looksLikeName(raw)) return;
    const got = nameIn(cast, raw);
    const name = got.member ? got.member.name : got.name;
    if (got.member) {
      (sure ? out.named : out.likely)[i] = name;
    } else if (sure && out.found.indexOf(name) < 0 && name.toLowerCase() !== 'narrator') {
      out.found.push(name);
      out.named[i] = name;
    }
  };
  // "Wren: Hold on." is script-style speech only for a cast name, so "Note:"
  // stays narration.
  const LABEL = new RegExp('^' + NAME + ':\\s+(\\S[\\s\\S]*)$', 'u');
  // A backtick line can start with any user name. It is that person when the
  // name or an Also called name is in the cast. An unknown one-word name is not
  // read, so "I told you: no" keeps its words.
  const HANDLE = /^([^\s:][^:\n]{0,39}?):\s+(\S[\s\S]*)$/u;
  for (const g of segs) {
    if (g.ticked) {
      const t = g.text.match(HANDLE);
      const by = t ? findMember(cast, t[1]) : null;
      if (t && by && by.kind !== 'narrator') {
        out.script[g.i] = { name: by.name, text: t[2].trim() };
        continue;
      }
      if (t && !by && !/\s/.test(t[1])) {
        out.handles[g.i] = { by: t[1], text: t[2].trim() };
        continue;
      }
    }
    if (g.kind !== 'narration') continue;
    const m = g.text.match(LABEL);
    const who = m ? findMember(cast, m[1]) : null;
    if (m && who && who.kind !== 'narrator') out.script[g.i] = { name: who.name, text: m[2].trim() };
  }
  for (const g of segs) {
    if (g.kind !== 'speech') continue;
    // A user name line is written by that name, whatever surrounds it.
    if (out.handles[g.i]) continue;
    const next = segs[g.i + 1];
    const prev = segs[g.i - 1];
    let m: RegExpMatchArray | null = null;
    // A label right before the quote, such as Wren: "Hold on."
    if (prev && prev.kind === 'narration' && (m = prev.text.match(new RegExp('(?:^|[.!?…]\\s+)' + NAME + ':\\s*$', 'u')))) {
      take(g.i, m[1], true);
      continue;
    }
    if (next && next.kind === 'narration' && tagsQuote(segs, g, next) && ((m = next.text.match(AFTER_A)) || (m = next.text.match(AFTER_B)))) {
      take(g.i, m[1], true);
      continue;
    }
    if (prev && prev.kind === 'narration' && (m = prev.text.match(BEFORE))) {
      take(g.i, m[1], true);
      continue;
    }
    // An action before a quote points at its speaker only when it starts with
    // one cast name in the same paragraph, since a new paragraph is often
    // someone answering.
    if (prev && prev.kind === 'narration' && prev.para === g.para) {
      const tail = prev.text.match(/[^.!?…]+[.!?…]*\s*$/);
      const last = tail ? tail[0].trim() : '';
      const first = last.match(new RegExp('^' + NAME, 'u'));
      if (first) take(g.i, first[1], false);
      if (out.likely[g.i]) out.beats[g.i] = out.likely[g.i];
    }
    // An action after a quote counts the same way, first sentence only, so "she
    // said. Wren flinched." points at nobody.
    if (!out.likely[g.i] && next && next.kind === 'narration' && next.para === g.para) {
      const head = next.text.match(/^\s*[^.!?…]+/);
      const first = head ? head[0].trim().match(new RegExp('^' + NAME, 'u')) : null;
      if (first) take(g.i, first[1], false);
      if (out.likely[g.i]) out.beats[g.i] = out.likely[g.i];
    }
  }
  // A nameless quote later in a paragraph goes to the known speaker if no other
  // cast name comes between.
  const known = (i: number) => out.named[i] || out.likely[i] || (out.script[i] && out.script[i].name) || '';
  const nameable = cast.filter((c) => c.kind !== 'narrator' && !unnamedCopy(c));
  const castNames = nameable.map((c) => [c.name, c.name.split(/\s+/)[0]].concat(c.aliases).filter(nameToFind));
  const namesSomeone = (text: string, but: string) =>
    castNames.some((ns, k) => nameable[k].name !== but && ns.some((n) => saysName(text, n)));
  const strangers = strangersIn(segs, cast);
  const strangerActs = (text: string) => text.split(/[.!?\u2026]+\s+/).some((x) => strangers.has((x.match(/^\s*(\p{Lu}[\p{L}-]+)/u) || ['', ''])[1]));
  // A user name line is never guessed, and no guess reaches back past one.
  for (const g of segs) {
    if (g.kind !== 'speech' || known(g.i) || out.handles[g.i]) continue;
    for (let k = g.i - 1; k >= 0 && segs[k].para === g.para; k--) {
      if (out.handles[k]) break;
      const was = known(k);
      if (segs[k].kind === 'speech' && was) {
        let other = false;
        for (let j = k + 1; j < g.i; j++) if (segs[j].kind === 'narration' && (namesSomeone(segs[j].text, was) || strangerActs(segs[j].text))) other = true;
        if (!other) out.likely[g.i] = was;
        break;
      }
    }
  }
  // With two speakers taking turns, an unnamed paragraph goes to the one who
  // did not speak last.
  const paraSpeaker: Record<number, string> = {};
  for (const g of segs) {
    if (g.para === undefined) continue;
    const who = known(g.i);
    if (who && !(g.para in paraSpeaker)) paraSpeaker[g.para] = who;
  }
  for (const g of segs) {
    if (g.kind !== 'speech' || known(g.i) || out.handles[g.i] || g.para === undefined || g.para < 2) continue;
    const firstInPara = !segs.some((x) => x.para === g.para && x.i < g.i && x.kind === 'speech');
    const narrated = segs.some((x) => x.para === g.para && x.i < g.i && x.kind === 'narration' && (namesSomeone(x.text, '') || strangerActs(x.text)));
    const after = segs[g.i + 1];
    if (after && after.para === g.para && after.kind === 'narration' && strangerActs(after.text.split(/[.!?\u2026]+\s+/)[0])) continue;
    if (!firstInPara || narrated) continue;
    const a = paraSpeaker[g.para - 1];
    const b = paraSpeaker[g.para - 2];
    if (a && b && a !== b) {
      out.likely[g.i] = b;
      paraSpeaker[g.para] = b;
    }
  }
  const all = segs.map((g) => g.text).join(' ').toLowerCase();
  const seen: string[] = [];
  const authorMember = findMember(cast, author);
  if (authorMember) seen.push(authorMember.name);
  for (const c of cast) {
    if (c.kind === 'narrator' || unnamedCopy(c) || seen.indexOf(c.name) >= 0) continue;
    const names = [c.name, c.name.split(/\s+/)[0]].concat(c.aliases).filter(nameToFind);
    if (names.some((n) => saysName(all, n.toLowerCase()))) seen.push(c.name);
  }
  for (const f of out.found) if (seen.indexOf(f) < 0) seen.push(f);
  out.inScene = seen;
  return out;
}

// One round with one connection: the ask, waits and asks again, logged in plain
// words. Returns a usable answer or none.
// countSaying returns the tokens of one ask: the provider's count, else
// Lumiverse's, else a guess from length.
async function countSaying(text: string, userId?: string, model?: string): Promise<{ n: number; counted: boolean }> {
  const guess = Math.ceil(String(text || '').length / 4);
  try {
    if (!spindle.tokens || typeof spindle.tokens.countText !== 'function') return { n: guess, counted: false };
    // Naming the model makes Lumiverse use the Director model's tokenizer.
    const got = await spindle.tokens.countText(text, model ? { model: model, modelSource: 'explicit', userId: userId } : { userId: userId });
    if (got && got.approximate) return { n: guess, counted: false };
    const n = got && Number(got.total_tokens);
    return Number.isFinite(n) && n > 0 ? { n, counted: true } : { n: guess, counted: false };
  } catch (_) {
    return { n: guess, counted: false };
  }
}

async function addUsed(script: Script, usage: any, sent: string[], back: string, userId?: string, model?: string) {
  const pin = Number(usage && (usage.prompt_tokens != null ? usage.prompt_tokens : usage.input_tokens));
  const pout = Number(usage && (usage.completion_tokens != null ? usage.completion_tokens : usage.output_tokens));
  if (Number.isFinite(pin) && pin > 0 && Number.isFinite(pout) && pout >= 0) {
    script.sent += pin;
    script.back += pout;
    return;
  }
  let counted = true;
  for (const t of sent) {
    const c = await countSaying(t, userId, model);
    script.sent += c.n;
    if (!c.counted) counted = false;
  }
  const b = await countSaying(back, userId, model);
  script.back += b.n;
  if (!b.counted) counted = false;
  if (!counted) script.counted = false;
}

async function askDirector(userId: string | undefined, s: Settings, payload: any, connection: string, script: Script, run: DirectRun, samplers: Record<string, number | ''> = s.samplers): Promise<{ answer: any }> {
  let waits = 0;
  let asks = 0;
  let note = '';
  // Fitted to the model unless turned off. 0 is Never and stays never.
  let waitSecs = s.timeoutSecs;
  if (s.waitFit && waitSecs > 0) {
    const c = await connInfo(userId, connection);
    const effort = s.thinkingMode === 'off' ? 'none' : s.thinkingMode === 'custom' ? s.thinkingEffort : c.effort;
    const fit = fitWait(waitSecs, c.url, effort);
    waitSecs = fit.secs;
    if (fit.why.length) script.log.push('The Director is given up to ' + minutesText(waitSecs) + ', since ' + fit.why.join(' and ') + '.');
  }
  for (;;) {
    if (run.stopped) {
      script.log.push('Stopped before the Director answered.');
      return { answer: null };
    }
    let content = '';
    let failed = '';
    let late = false;
    // The provider's stop reason. "length" is the token limit, which asking
    // again cannot pass.
    let stopped = '';
    try {
      const own = payload._engineNote ? String(payload._engineNote) : '';
      const sent = Object.assign({}, payload);
      delete sent._engineNote;
      const req: any = { messages: directorMessages(s, s.prompt.trim() || BUILT_IN_PROMPT, JSON.stringify(sent), own, note) };
      const reasoning = reasoningFor(s);
      if (reasoning) req.reasoning = reasoning;
      if (Object.keys(samplers).length) req.parameters = Object.assign({}, samplers);
      if (connection) req.connection_id = connection;
      if (userId) req.userId = userId;
      const res = await withTimeout(req, waitSecs, run);
      content = res && typeof res.content === 'string' ? res.content : '';
      stopped = String((res && res.finish_reason) || '').toLowerCase();
      const cost = Number(res && res.usage && res.usage.cost);
      if (Number.isFinite(cost)) script.cost += cost;
      await addUsed(script, res && res.usage, req.messages.map((m: any) => String(m.content || '')), content, userId, await modelOfConnection(userId, connection));
    } catch (e: any) {
      failed = String((e && e.message) || e || '');
      late = !!(e && e.late);
    }
    let why = '';
    let kind = '';
    if (run.stopped) continue;
    if (failed) {
      if (late) {
        script.log.push('The Director did not answer within ' + minutesText(waitSecs) + ', so it was not asked again. Raise Give up waiting after on the Director tab, or pick a faster connection.');
        return { answer: null };
      } else if (REFUSAL_ERROR.test(failed)) {
        why = 'The Director\'s provider refused this message';
        kind = 'refused';
      } else if (errorKind(failed) === 'wait' && waits < s.rateWaits) {
        waits++;
        const ms = Math.min(60000, rateWait(waits, failed));
        script.log.push('The Director\'s provider is busy. Asked again after ' + Math.round(ms / 1000) + ' s (wait ' + waits + ' of ' + s.rateWaits + ').');
        await Promise.race([sleep(ms), new Promise<void>((done) => (run.wake = done))]);
        continue;
      } else {
        script.log.push('The Director could not be asked: ' + generationTrouble(failed) + '.');
        return { answer: null };
      }
    } else {
      const answer = parseJsonObject(content);
      const usable = answer && Array.isArray(answer.lines) && answer.lines.length > 0;
      const kept = usable
        ? answer.lines.filter((l: any) => {
            const seg = payload.lines[Number(l && l.i)];
            return seg && typeof l.text === 'string' && sameWords(l.text, seg.text);
          }).length
        : 0;
      // More than half the lines changed means the wrong job was done.
      if (usable && kept * 2 >= answer.lines.length) return { answer };
      if (!content.trim()) {
        why = 'The Director sent back nothing';
        kind = 'empty';
      } else if (!answer && answerRefused(content)) {
        why = 'The Director declined to direct this message';
        kind = 'refused';
      } else if (!usable && (stopped === 'length' || stopped === 'max_tokens')) {
        // Asking again would hit the same limit and be paid for.
        script.log.push(
          "The Director's answer was cut off at its token limit, so it was not asked again. Raise Longest answer (tokens) on the Director tab, or the longest answer on the connection's preset in Lumiverse.",
        );
        return { answer: null };
      } else if (!usable) {
        why = !answer ? 'The Director answered, but not in the shape asked for' : 'The Director sent back no lines';
        kind = 'shape';
      } else {
        why = 'The Director changed the words of most lines';
        kind = 'changed';
      }
    }
    if (asks < s.retryDirector) {
      asks++;
      note = noteFor(s, kind);
      script.log.push(why + ', so it was asked again' + (note ? ' with a note' : '') + ' (' + asks + ' of ' + s.retryDirector + ').');
      continue;
    }
    script.log.push(why + '.');
    return { answer: null };
  }
}

// Lumiverse macros such as {{user}} are filled in as the chat shows them, with
// commit off so no variable is set. On failure the text is used as is.
// inTime gives up on a host call after ms with an error, so a hung call cannot
// hold up a script.
function inTime<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: any = null;
  const late = new Promise<T>((_, no) => {
    timer = setTimeout(() => no(new Error(what + ' did not answer within ' + Math.round(ms / 1000) + ' seconds')), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

async function fillMacros(text: string, chatId: string, userId?: string): Promise<string> {
  if (text.indexOf('{{') < 0) return text;
  try {
    if (!spindle.macros || typeof spindle.macros.resolve !== 'function') return text;
    const out = await inTime(Promise.resolve(spindle.macros.resolve(text, { chatId: chatId || undefined, userId, commit: false })), 15000, 'Lumiverse, filling in the names,');
    const filled = typeof out === 'string' ? out : out && typeof out.text === 'string' ? out.text : '';
    return filled || text;
  } catch (e: any) {
    logWarn('Auto Foley: the macros in a message could not be filled in: ' + String((e && e.message) || e));
    return text;
  }
}

async function direct(userId: string | undefined, p: any): Promise<Script> {
  const uid = userId || '';
  // Made before anything is read, so a Stop at any point is seen.
  const run: DirectRun = { stopped: false, ctl: null, tab: str(p.tab, 80) };
  (directRuns[uid] = directRuns[uid] || new Set()).add(run);
  try {
    return await directRun(userId, p, run);
  } finally {
    directRuns[uid].delete(run);
  }
}
async function directRun(userId: string | undefined, p: any, run: DirectRun): Promise<Script> {
  let s = await loadSettings(userId);
  // The message as sent with on-screen names. Macros such as {{random}} vary,
  // so kept scripts are keyed by this text.
  const given = str(p.text, 40000);
  const text = await fillMacros(given, str(p.chatId, 80), userId);
  const author = str(p.name, 80).trim() || 'Someone';
  const isUser = p.isUser === true;
  const messageId = str(p.messageId, 80);
  const uid = userId || '';
  // Text from another extension belongs to no message, so no script is kept and
  // its name never joins the cast.
  const outside = p.outside === true;
  const engine = cleanEngine(p.engine);
  // The key is message, swipe, words and engine. Settings and version are left
  // out, so changes do not direct every message again.
  const key = hash([messageId, str(p.swipeId, 8), given, engine.id].join('\u0001'));
  // An author joins the cast on first speaking, before the key is made so it
  // holds that cast. Temporary chats add nobody, since their authors are
  // stand-ins such as Assistant.
  const temporary = p.temporary === true;
  let authorAdded = false;
  let authorBack: CastMember | null = null;
  if (!outside && !temporary && author !== 'Someone' && !findMember(s.cast, author)) {
    await settingsTurn(userId, async () => {
      // Read again, since the macros can take seconds to fill in.
      s = await loadSettings(userId);
      if (findMember(s.cast, author)) return;
      authorAdded = true;
      authorBack = bringBack(s, author);
      if (!authorBack) {
        const m = narrator();
        m.id = newId();
        m.name = author;
        m.kind = isUser ? 'persona' : 'character';
        m.addedBy = 'chat';
        m.note = '';
        s.cast.push(m);
      }
      if (!(await saveSettings(userId, s))) logWarn('the new cast member ' + author + ' could not be saved to your account, so they are found again next time');
    });
  }
  const cameIn = authorAdded ? [author] : [];
  const cameInLog = authorBack ? [backWords([authorBack])] : [];
  await readKeptScripts(uid, s);
  const skip = s.skipOn ? skipsFor(s.skipPatterns) : { list: [], bad: [] };
  const splitOpts = { extra: s.extraThinkTags, bound: await boundPairs(userId), skips: skip.list, marks: s.speechMarks, asterisks: s.asterisks, parens: s.parens, quoted: s.quotedText, quotedWords: s.quotedWords, plain: s.plainText, backticks: s.backticks, emojis: s.emojisOn, ownFaces: s.ownFaces, ooc: s.oocRead, boxes: s.boxRead };
  const segs = splitSegments(text, splitOpts);
  // Read from the message as sent, for the same reason as the key.
  const sentSegs = text === given ? segs : splitSegments(given, splitOpts);
  const readKey = hash(readWords(sentSegs.map((g) => g.text).join(' ')));
  // Set when a kept script is passed over because what is read has changed.
  let readNow = false;
  if (!p.fresh && !outside) {
    let kept = keptScript(uid, key, messageId, sentSegs.map((g) => g.text).join('\n'), engine.id);
    if (kept && readChanged(kept, readKey)) {
      kept = null;
      readNow = true;
    }
    if (kept) {
      if (kept.key !== key) keepScript(uid, Object.assign({}, kept, { key }));
      return Object.assign({}, kept, { key, added: cameIn, fromKept: true, log: kept.log.concat(cameInLog, 'Played from the copy directed before.') });
    }
  }
  const script: Script = {
    key, readKey, engine: engine.id, messageId, chatId: str(p.chatId, 80), author, lines: [], log: readNow ? ['The words to read changed since it was directed, such as after a change to what is left out, so it is directed again.'] : [], directed: false, added: cameIn, inScene: [], isUser, model: '', cost: 0, sent: 0, back: 0, counted: true,
  };
  script.log.push(...cameInLog);

  if (!segs.length) {
    script.log.push('This message has nothing to read aloud.');
    return script;
  }

  // Engines that cannot sound inside a line play sounds as effects.
  let soundStyle: SoundStyle = engine.inVoiceSounds ? s.soundStyle : 'effects';
  // Without a library sound or a Freesound or ElevenLabs key, effects are not
  // asked for, so no tokens are spent on them.
  let soundsOn = s.soundsOn;
  if (soundsOn && soundStyle !== 'voice') {
    let source = false;
    try {
      // A key that could not be read may still be saved, so it counts.
      const has = (k: { key: string; failed: boolean }) => !!k.key || k.failed;
      source = (await loadSounds(userId)).some((e) => !e.mood && !e.loop) || (s.makeSounds && (has(await getKey(userId, FS_KEY_NAME)) || has(await getKey(userId))));
    } catch (_) {
      source = true;
    }
    if (!source) {
      if (soundStyle === 'both') soundStyle = 'voice';
      else soundsOn = false;
      script.log.push(
        s.makeSounds
          ? 'No sound effects were asked for: your sound library has none and no Freesound or ElevenLabs key is saved. Add one in the Sounds tab.'
          : 'No sound effects were asked for: your sound library has none and Get new sounds is off.',
      );
    }
  }
  const tagsOn = s.tagsOn && engine.tags !== 'none';
  const rules = {
    tagsOn: tagsOn,
    breathsOn: s.breathsOn,
    whispersOn: s.whispersOn,
    max: MAX_TAGS[s.strength],
    soundTags: soundsOn && soundStyle !== 'effects',
    sounds: soundsOn,
    effects: soundStyle !== 'voice',
    narrationRead: s.narration === 'read',
    findSpeakers: s.findSpeakers,
    bigMoments: s.bigMoments,
    list: engine.tags === 'list' ? engine.list : [],
    lineStyle: engine.style && s.tagsOn,
    music: s.musicOn,
    // Scenes are asked for only when something uses them, so nobody else pays
    // for the extra words.
    scenes: s.videoBacks.length > 1 || s.ambienceOn || s.videoWeather,
    background: s.ambienceOn,
    moods: sceneMoodsOf(s),
  };

  // Speakers the text names need no model. The Decision model picks the rest.
  const scene = readScene(segs, s.cast, author);
  const fixed: Record<number, string> = Object.assign({}, scene.named);
  for (const k of Object.keys(scene.script)) {
    const i = Number(k);
    segs[i] = withoutLabel(segs[i], scene.script[i].text, { kind: 'speech' as SegKind });
    fixed[i] = scene.script[i].name;
  }
  // An unknown user name is not read, but the models are told it.
  for (const k of Object.keys(scene.handles)) {
    const i = Number(k);
    segs[i] = withoutLabel(segs[i], scene.handles[i].text, { by: scene.handles[i].by });
  }
  // An OOC note is said by the person it names, who joins the cast.
  const oocNames: string[] = [];
  for (const g of segs)
    if (g.ooc) {
      fixed[g.i] = g.ooc;
      if (oocNames.indexOf(g.ooc) < 0) oocNames.push(g.ooc);
    }
  // Someone found by a first name only is then named as their card is, and the
  // models are told about them like anyone else in the cast.
  const cameBack = async (back: { asked: string; name: string }[]) => {
    if (!back.length) return;
    s.cast = (await loadSettings(userId)).cast;
    const nameNow = (n: string) => (back.find((b) => b.asked === n) || { name: n }).name;
    for (const o of [fixed, scene.named, scene.likely, scene.beats]) for (const k of Object.keys(o)) o[Number(k)] = nameNow(o[Number(k)]);
    scene.inScene = scene.inScene.map(nameNow);
    script.added.push(...back.map((b) => b.name));
    script.log.push(backWords(back));
  };
  if (oocNames.length && !temporary) {
    const { added: addedNow, back } = await addSpeakers(userId, oocNames.filter((n) => !findMember(s.cast, n)).map((n) => ({ name: n, gender: 'unknown', about: '', role: 'main' })), 'chat');
    if (addedNow.length) {
      script.added.push(...addedNow);
      s.cast = (await loadSettings(userId)).cast;
    }
    await cameBack(back);
    script.log.push('Out-of-character notes are read in the voice of ' + oocNames.join(', ') + (addedNow.length ? ', added to the cast.' : '.'));
  }
  let hints: Record<number, number> = {};
  const namedCount = Object.keys(scene.named).length;
  if (namedCount) script.log.push('The text names the speaker of ' + namedCount + (namedCount === 1 ? ' quoted line.' : ' quoted lines.'));
  if (scene.found.length && s.findSpeakers && !temporary) {
    const { added: addedNow, back } = await addSpeakers(userId, scene.found.map((n) => ({ name: n, gender: 'unknown', about: '' })), 'found');
    if (addedNow.length) {
      script.added.push(...addedNow);
      script.log.push('Found in the text and added to the cast: ' + addedNow.join(', ') + '.');
    }
    await cameBack(back);
  }
  const stoppedEarly = run.stopped;
  if (s.decisionsOn && !stoppedEarly) {
    const left = segs.filter((g) => g.kind === 'narration' || !fixed[g.i]);
    const members = Array.isArray(p.members) ? p.members.slice(0, 16).map((n: any) => str(n, 80)).filter(Boolean) : [];
    const d = await askDecisions(userId, s, left.length ? segs : [], author, fixed, members, scene.beats);
    for (const k of Object.keys(d.speakers)) if (!fixed[Number(k)]) fixed[Number(k)] = d.speakers[Number(k)];
    for (const k of Object.keys(d.likely)) if (!scene.likely[Number(k)]) scene.likely[Number(k)] = d.likely[Number(k)];
    hints = d.hints;
    script.log.push(...d.log);
    if (d.decided.length) script.decided = d.decided.slice(0, 41);
    script.cost += d.cost;
  }
  script.inScene = scene.inScene;

  if (!s.directorOn) {
    // With no Director, a likely clue is used. A sure clue or the Decision pick
    // wins over it.
    const used = Object.keys(scene.likely).filter((k) => !fixed[Number(k)]).length;
    const plain = applyDirection(segs, null, s.cast, author, Object.assign({}, scene.likely, fixed), rules);
    const whole = joinSplitQuotes(plain.lines, segs);
    script.lines = s.joinNarration ? joinNarration(whole) : whole;
    script.log.push('The Director is off, so the message is read as written.');
    if (used) script.log.push('A clue in the text points at the speaker of ' + used + (used === 1 ? ' more quoted line.' : ' more quoted lines.'));
    if (!outside && !stoppedEarly) keepScript(uid, script);
    return script;
  }

  const castForPrompt = s.cast
    .filter((c) => !c.muted && !unnamedCopy(c) && (c.name || c.aliases.length))
    .map((c) => ({ name: c.name, kind: c.kind, also_called: c.aliases, note: c.note }));
  const payload: any = {
    cast: castForPrompt,
    author: author,
    lines: segs.map((g) => {
      const l: any = { i: g.i, kind: g.kind, text: g.text };
      if (g.sung) l.sung = true;
      if (g.by) l.written_by = g.by;
      if (g.ooc) l.out_of_character = true;
      if (fixed[g.i]) l.speaker = fixed[g.i];
      else if (scene.likely[g.i]) l.likely_speaker = scene.likely[g.i];
      return l;
    }),
    in_scene: scene.inScene,
    rules: {
      engine: engine.label,
      engine_note: s.engineNoteRole === 'rules' ? engineNote(s, engine.id) : undefined,
      max_tags: MAX_TAGS[s.strength],
      acting: s.strength,
      voice_tags: tagsOn,
      line_style: engine.style && s.tagsOn,
      breaths_and_laughs: s.breathsOn,
      whispers: s.whispersOn,
      sounds: soundsOn,
      sound_style: soundStyle,
      narration_is_read: s.narration === 'read',
      intimate: soundsOn && s.intimateOn,
      find_speakers: s.findSpeakers,
      big_moments: s.bigMoments,
      music: s.musicOn,
      scenes: s.videoBacks.length > 1 || s.ambienceOn || s.videoWeather,
      background_sounds: s.ambienceOn,
    },
  };
  if (s.musicOn || s.videoBacks.length > 1 || s.ambienceOn) payload.rules.moods = sceneMoodsOf(s).map((m) => (m.about ? { name: m.name, about: m.about } : { name: m.name }));
  if (tagsOn && engine.tags === 'list') payload.rules.tag_list = engine.list;
  if (s.engineNoteRole !== 'rules') payload._engineNote = engineNote(s, engine.id);
  if (Object.keys(hints).length) payload.rules.sound_hints = hints;

  // Asked again when a busy provider answers (up to the Wait out limit) or the
  // answer cannot be used (up to Ask again). The message is read either way.
  let answer: any = null;
  if (run.stopped) script.log.push('Stopped before the Director was asked.');
  else {
    send(userId, { type: 'directing', messageId });
    answer = (await askDirector(userId, s, payload, s.directorConnection, script, run)).answer;
  }
  // The second Director gets the same request with a fresh ask count and its
  // own samplers if set. If it also fails, the message is read as written.
  if (!answer && !run.stopped && s.backupOn && s.backupConnection !== s.directorConnection) {
    script.log.push('The second Director was asked.');
    answer = (await askDirector(userId, s, payload, s.backupConnection, script, run, s.backupOwnSamplers ? s.backupSamplers : s.samplers)).answer;
    if (answer) script.log.push('The second Director directed the message.');
  }
  if (!answer) script.log.push('The message is read as written.');

  const done = applyDirection(segs, answer, s.cast, author, fixed, rules);
  script.lines = done.lines;
  script.log.push(...done.log);
  if (answer && s.soundCheck) {
    const dropped = checkSounds(done.lines, segs, hints, s.decisionSure / 100);
    if (dropped) script.log.push(dropped + (dropped === 1 ? ' sound was' : ' sounds were') + ' left out, since the text around ' + (dropped === 1 ? 'it' : 'them') + ' does not show ' + (dropped === 1 ? 'it.' : 'them.'));
  }
  script.directed = !!answer;
  if (answer) {
    const tagged = done.lines.filter((l) => l.tags.length).length;
    const sounds = done.lines.reduce((n, l) => n + l.inSounds.length + (l.before ? 1 : 0) + (l.after ? 1 : 0), 0);
    // A voice that takes a note on delivery carries most direction there, so it
    // is counted.
    const styled = rules.lineStyle ? done.lines.filter((l) => l.style).length : -1;
    script.log.push('The Director tagged ' + tagged + ' of ' + done.lines.length + ' lines' + (styled >= 0 ? ', wrote how ' + styled + ' of them ' + (styled === 1 ? 'is' : 'are') + ' said,' : '') + ' and added ' + sounds + (sounds === 1 ? ' sound.' : ' sounds.'));
  }
  // Joined after sounds are checked and lines counted, so the Log counts the
  // lines asked about.
  script.lines = joinSplitQuotes(script.lines, segs);
  if (s.joinNarration) script.lines = joinNarration(script.lines);
  const { added, back } = await addSpeakers(userId, temporary ? [] : done.newSpeakers);
  for (const b of back) for (const l of script.lines) if (l.kind !== 'narration' && l.speaker === b.asked) l.speaker = b.name;
  if (back.length) {
    script.added.push(...back.map((b) => b.name));
    script.log.push(backWords(back));
  }
  if (added.length) {
    script.added.push(...added);
    script.log.push('Added to the cast: ' + added.join(', ') + '.');
  }
  // Directed and failed scripts are kept, so replays use saved audio and Direct
  // again asks anew. Stopped ones are not.
  if (!answer) script.fallback = true;
  if (!outside && (answer || !run.stopped)) keepScript(uid, script);
  return script;
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const SETTINGS_FILE = 'settings.json';
const SOUND_INDEX = 'sounds/index.json';
const KEY_NAME = 'api.elevenlabs.io';
const FS_KEY_NAME = 'freesound.org';

// A failed read, not a missing file. Nothing is written over what failed to
// read.
class ReadFailed extends Error {
  why: string;
  constructor(what: string, why?: any) {
    super(what + saidWhy(why));
    this.why = String(why == null ? '' : why);
  }
}
const READ_FAILED = 'Auto Foley could not read your settings from your account. Nothing was changed. Reload the page to try again.';
// Missing file is null. An unreadable or non-JSON file throws ReadFailed, so
// nothing is written.
// For bytes, gone means the store says it is not there and failed means it may
// still be. Only gone lets an entry be dropped.
async function readBinaryOrGone(path: string, userId: string | undefined): Promise<{ bytes?: Uint8Array; gone?: boolean; failed?: boolean }> {
  const us = spindle.userStorage;
  try {
    if (us && typeof us.exists === 'function' && !(await us.exists(path, userId))) return { gone: true };
  } catch (e: any) {
    logWarn('could not check ' + path + ': ' + String((e && e.message) || e));
    return { failed: true };
  }
  try {
    const bytes = await us.readBinary(path, userId);
    return bytes && bytes.length ? { bytes } : { gone: true };
  } catch (e: any) {
    const why = String((e && e.message) || e);
    if (typeof (us && us.exists) !== 'function' && /not found|no such|enoent/i.test(why)) return { gone: true };
    logWarn('could not read ' + path + ': ' + why);
    return { failed: true };
  }
}

async function readJsonStrict(path: string, userId: string | undefined, what = READ_FAILED): Promise<any> {
  if (!spindle.userStorage || typeof spindle.userStorage.read !== 'function') return null;
  let exists = true;
  try {
    exists = typeof spindle.userStorage.exists === 'function' ? await spindle.userStorage.exists(path, userId) : true;
  } catch (e: any) {
    logWarn('could not check ' + path + ': ' + String((e && e.message) || e));
    throw new ReadFailed(what, (e && e.message) || e);
  }
  if (!exists) return null;
  let raw: any;
  try {
    raw = await spindle.userStorage.read(path, userId);
  } catch (e: any) {
    // A store with no exists() says a missing file this way.
    if (typeof spindle.userStorage.exists !== 'function' && /not found|no such|enoent/i.test(String((e && e.message) || e))) return null;
    logWarn('could not read ' + path + ': ' + String((e && e.message) || e));
    throw new ReadFailed(what, (e && e.message) || e);
  }
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    logWarn(path + ' could not be read as JSON');
    throw new ReadFailed(what);
  }
}

async function readJson(path: string, userId: string | undefined): Promise<any> {
  try {
    if (!spindle.userStorage || typeof spindle.userStorage.read !== 'function') return null;
    const exists = typeof spindle.userStorage.exists === 'function' ? await spindle.userStorage.exists(path, userId) : true;
    if (!exists) return null;
    const raw = await spindle.userStorage.read(path, userId);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

// Lumiverse's reason for the last failed write, per account.
const writeWhy = new Map<string, string>();
async function writeJson(path: string, value: any, userId: string | undefined): Promise<boolean> {
  try {
    await spindle.userStorage.write(path, JSON.stringify(value), userId);
    writeWhy.delete(String(userId || ''));
    return true;
  } catch (e: any) {
    const why = String((e && e.message) || e);
    logWarn('could not save ' + path + ': ' + why);
    writeWhy.set(String(userId || ''), why);
    return false;
  }
}
function saidWhy(why: any): string {
  const w = String(why == null ? '' : why).trim().replace(/[.\s]+$/, '');
  return w ? ' Lumiverse said: ' + w + '.' : '';
}
function writeSaid(userId: string | undefined): string {
  return saidWhy(writeWhy.get(String(userId || '')));
}

// The video's picture as a data URL, at most 1920 pixels on its long side.
const VIDEO_BG_FILE = 'video-background.json';
const VIDEO_BG_MAX = 3000000;
function cleanVideoBg(v: any): string {
  const t = typeof v === 'string' ? v : '';
  return t.length <= VIDEO_BG_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : '';
}

// Each background's picture is in a file named by its id. The single picture
// saved by older versions is in VIDEO_BG_FILE and is read for background main
// until it has its own.
function backId(v: any): string {
  const t = str(v, 24).replace(/[^a-z0-9]/gi, '');
  return t || 'main';
}
const bgFile = (id: string) => 'video-backgrounds/' + id + '.json';
async function readVideoBg(id: string, userId: string | undefined): Promise<string> {
  const v = await readJson(bgFile(id), userId);
  if (v && typeof v.picture === 'string') return cleanVideoBg(v.picture);
  if (id !== 'main') return '';
  const old = await readJson(VIDEO_BG_FILE, userId);
  return cleanVideoBg(old && old.picture);
}
// For overwriting or backup: an unreadable file throws ReadFailed.
async function readVideoBgStrict(id: string, userId: string | undefined): Promise<string> {
  const what = 'A background picture could not be read from your account.';
  const v = await readJsonStrict(bgFile(id), userId, what);
  if (v && typeof v.picture === 'string') return cleanVideoBg(v.picture);
  if (id !== 'main') return '';
  const old = await readJsonStrict(VIDEO_BG_FILE, userId, what);
  return cleanVideoBg(old && old.picture);
}
// Ids of backgrounds with a picture, since storage cannot list files and
// pictures can outlast their background.
const BG_INDEX_FILE = 'video-backgrounds/index.json';
async function bgIndex(userId: string | undefined): Promise<string[]> {
  const v = await readJsonStrict(BG_INDEX_FILE, userId, 'The list of your background pictures could not be read from your account. Nothing was changed.');
  return Array.isArray(v) ? v.map((x: any) => backId(x)).filter((x: string, i: number, all: string[]) => all.indexOf(x) === i) : [];
}
async function keepBgIndex(ids: string[], userId: string | undefined): Promise<boolean> {
  return writeJson(BG_INDEX_FILE, ids, userId);
}
// Ids from the index and settings, plus main, which may use the old single
// file.
async function bgIds(s: Settings, userId: string | undefined): Promise<string[]> {
  const ids = (await bgIndex(userId)).concat(s.videoBacks.map((b) => b.id), ['main']);
  return ids.filter((x, i) => ids.indexOf(x) === i);
}
async function dropVideoBg(id: string, userId: string | undefined): Promise<boolean> {
  let ok = true;
  try {
    await spindle.userStorage.delete(bgFile(id), userId);
  } catch (_) {
    // A file that was never written is not an error.
    const v = await readJson(bgFile(id), userId);
    if (v && v.picture) ok = false;
  }
  if (id === 'main') {
    const old = await readJson(VIDEO_BG_FILE, userId);
    if (old && old.picture) ok = (await writeJson(VIDEO_BG_FILE, { picture: '' }, userId)) && ok;
  }
  const index = await bgIndex(userId);
  if (index.indexOf(id) >= 0) ok = (await keepBgIndex(index.filter((x) => x !== id), userId)) && ok;
  return ok;
}
async function anyVideoBg(s: Settings, userId: string | undefined): Promise<boolean> {
  for (const id of await bgIds(s, userId)) if (await readVideoBg(id, userId)) return true;
  return false;
}
async function dropVideoBgs(s: Settings, userId: string | undefined): Promise<boolean> {
  let ok = true;
  for (const id of await bgIds(s, userId)) ok = (await dropVideoBg(id, userId)) && ok;
  return ok;
}
// Each watermark picture is a file by id, with an index so it is found after
// its watermark is gone.
const markFile = (id: string) => 'video-marks/' + id + '.json';
const MARK_INDEX_FILE = 'video-marks/index.json';
async function markIndex(userId: string | undefined): Promise<string[]> {
  const v = await readJsonStrict(MARK_INDEX_FILE, userId, 'The list of your watermark pictures could not be read from your account. Nothing was changed.');
  return Array.isArray(v) ? v.map((x: any) => backId(x)).filter((x: string, i: number, all: string[]) => all.indexOf(x) === i) : [];
}
async function dropMarkPic(id: string, userId: string | undefined): Promise<boolean> {
  let ok = true;
  try {
    await spindle.userStorage.delete(markFile(id), userId);
  } catch (_) {
    const v = await readJson(markFile(id), userId);
    if (v && v.picture) ok = false;
  }
  const index = await markIndex(userId);
  if (index.indexOf(id) >= 0) ok = (await writeJson(MARK_INDEX_FILE, index.filter((x) => x !== id), userId)) && ok;
  return ok;
}
const stickerFile = (id: string) => 'video-stickers/' + id + '.json';
const STICKER_INDEX_FILE = 'video-stickers/index.json';
async function stickerIndex(userId: string | undefined): Promise<string[]> {
  const v = await readJsonStrict(STICKER_INDEX_FILE, userId, 'The list of your stickers could not be read from your account. Nothing was changed.');
  return Array.isArray(v) ? v.map((x: any) => backId(x)).filter((x: string, i: number, all: string[]) => !!x && all.indexOf(x) === i) : [];
}
async function dropSticker(id: string, userId: string | undefined): Promise<boolean> {
  let ok = true;
  try {
    await spindle.userStorage.delete(stickerFile(id), userId);
  } catch (_) {
    ok = false;
  }
  const index = await stickerIndex(userId);
  if (index.indexOf(id) >= 0) ok = (await writeJson(STICKER_INDEX_FILE, index.filter((x) => x !== id), userId)) && ok;
  return ok;
}
async function dropStickers(s: Settings, userId: string | undefined): Promise<boolean> {
  let ok = true;
  const ids = (await stickerIndex(userId)).concat(s.videoStickers.map((k) => k.id));
  for (const id of ids.filter((x, i) => ids.indexOf(x) === i)) ok = (await dropSticker(id, userId)) && ok;
  return ok;
}
async function dropMarkPics(s: Settings, userId: string | undefined): Promise<boolean> {
  let ok = true;
  const ids = (await markIndex(userId)).concat(s.videoMarks.map((m) => m.id));
  for (const id of ids.filter((x, i) => ids.indexOf(x) === i)) ok = (await dropMarkPic(id, userId)) && ok;
  return ok;
}

// Pictures the Studio's Undo or Redo can restore, sent with saves while it is
// open, so their files stay.
interface HeldPics { backs: string[]; marks: string[]; stickers: string[] }
function cleanHeld(v: any): HeldPics {
  const ids = (x: any): string[] => (Array.isArray(x) ? x : []).map((y: any) => backId(y)).filter((y: string, i: number, all: string[]) => !!y && all.indexOf(y) === i);
  return { backs: ids(v && v.backs), marks: ids(v && v.marks), stickers: ids(v && v.stickers) };
}

async function dropLeftBgs(s: Settings, userId: string | undefined, held: HeldPics = { backs: [], marks: [], stickers: [] }): Promise<void> {
  // Pictures a project or made video still uses stay.
  let uses: { backs: string[]; marks: string[]; stickers: string[] } = { backs: [], marks: [], stickers: [] };
  try {
    uses = projectUses([...(await projectIndex(userId)), ...(await videoIndex(userId))]);
  } catch (_) {
    // With projects or videos unreadable, no picture is removed.
    return;
  }
  const keep = s.videoBacks.map((b) => b.id).concat(uses.backs, held.backs);
  for (const id of await bgIndex(userId)) if (keep.indexOf(id) < 0) await dropVideoBg(id, userId);
  const marks = s.videoMarks.map((m) => m.id).concat(uses.marks, held.marks);
  for (const id of await markIndex(userId)) if (marks.indexOf(id) < 0) await dropMarkPic(id, userId);
  const stickers = s.videoStickers.map((k) => k.id).concat(uses.stickers, held.stickers);
  for (const l of s.videoLooks) for (const k of (l.look && l.look.videoStickers) || []) if (k && k.id) stickers.push(String(k.id));
  let have: string[] = [];
  try {
    have = await stickerIndex(userId);
  } catch (_) {
    return;
  }
  for (const id of have) if (stickers.indexOf(id) < 0) await dropSticker(id, userId);
}

// Studio projects hold a video's recipe, never the video. Each is a file, with
// an index of names, folders, times and the pictures each uses, so those stay.
const PROJECT_INDEX = 'projects/index.json';
interface ProjectEntry { id: string; name: string; folder: string; at: number; keptKey: string; backs: string[]; marks: string[]; stickers: string[] }
const projectFile = (id: string) => 'projects/' + id + '.json';
const projectId = (v: any) => str(v, 24).replace(/[^a-z0-9]/gi, '');
function newProjectId(list: ProjectEntry[]): string {
  for (;;) {
    const id = 'pj' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    if (!list.some((x) => x.id === id)) return id;
  }
}
async function projectIndex(userId: string | undefined): Promise<ProjectEntry[]> {
  const v = await readJsonStrict(PROJECT_INDEX, userId, 'Your projects could not be read from your account. Nothing was changed.');
  if (!Array.isArray(v)) return [];
  const out: ProjectEntry[] = [];
  for (const e of v) {
    const id = projectId(e && e.id);
    if (!id || out.some((x) => x.id === id)) continue;
    out.push({
      id,
      name: str(e.name, 80).trim() || 'A project',
      folder: str(e.folder, 40).replace(/[^a-z0-9_-]/gi, ''),
      at: num(e.at, 0, 1e15, 0),
      keptKey: str(e.keptKey, 80),
      backs: Array.isArray(e.backs) ? e.backs.map((x: any) => backId(x)) : [],
      marks: Array.isArray(e.marks) ? e.marks.map((x: any) => backId(x)) : [],
      stickers: Array.isArray(e.stickers) ? e.stickers.map((x: any) => backId(x)) : [],
    });
  }
  return out;
}
function projectUses(list: { backs: string[]; marks: string[]; stickers?: string[] }[]): { backs: string[]; marks: string[]; stickers: string[] } {
  const backs: string[] = [];
  const marks: string[] = [];
  const stickers: string[] = [];
  for (const e of list) {
    backs.push(...e.backs);
    marks.push(...e.marks);
    stickers.push(...(e.stickers || []));
  }
  return { backs, marks, stickers };
}
// A project cleaned: its look (cleaned as settings are), performance, trim and
// hand changes.
function cleanProject(v: any): any {
  const look = v && v.look && typeof v.look === 'object' ? v.look : {};
  const clean: any = cleanSettings(look);
  const keep: any = {};
  // The tour's mark starts with studio but belongs to the account.
  for (const k of Object.keys(look)) if (k in clean && /^(video|studio|censor|audioSplit)/.test(k) && k !== 'videoLooks' && k !== 'studioKeys' && k !== 'studioSnap' && k !== 'studioKeepShape' && k !== 'studioTourSeen') keep[k] = clean[k];
  const trim = v && v.trim && typeof v.trim === 'object' ? { from: num(v.trim.from, 0, 36000, 0), to: num(v.trim.to, 0, 36000, 0) } : null;
  return { look: keep, keptKey: str(v && v.keptKey, 80), trim, hand: cleanSceneHand(v && v.hand) || null };
}

// Records of videos made, never the video: time, file name and a project-like
// recipe. Each is a file, with an index naming the pictures each look uses, so
// those stay.
const VIDEO_INDEX = 'videos/index.json';
interface VideoEntry { id: string; at: number; file: string; keptKey: string; backs: string[]; marks: string[]; stickers: string[] }
const videoFile = (id: string) => 'videos/' + id + '.json';
function newVideoId(list: VideoEntry[]): string {
  for (;;) {
    const id = 'vd' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    if (!list.some((x) => x.id === id)) return id;
  }
}
// A failed read throws, so nothing is written over the list.
async function videoIndex(userId: string | undefined): Promise<VideoEntry[]> {
  const v = await readJsonStrict(VIDEO_INDEX, userId, 'The list of videos you made could not be read from your account. Nothing was changed.');
  if (!Array.isArray(v)) return [];
  const out: VideoEntry[] = [];
  for (const e of v) {
    const id = projectId(e && e.id);
    if (!id || out.some((x) => x.id === id)) continue;
    out.push({
      id,
      at: num(e.at, 0, 1e15, 0),
      file: str(e.file, 160).trim(),
      keptKey: str(e.keptKey, 80),
      backs: Array.isArray(e.backs) ? e.backs.map((x: any) => backId(x)) : [],
      marks: Array.isArray(e.marks) ? e.marks.map((x: any) => backId(x)) : [],
      stickers: Array.isArray(e.stickers) ? e.stickers.map((x: any) => backId(x)) : [],
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

// The reader's video fonts: a list file and one file per font. A font travels
// as text, so it is held to 3 MB, as an uploaded sound is.
const FONTS_FILE = 'video-fonts.json';
const MAX_FONT_BYTES = 3 * 1024 * 1024;
interface FontEntry {
  id: string;
  name: string;
  bytes: number;
}
async function loadFonts(userId: string | undefined): Promise<FontEntry[]> {
  const v = await readJsonStrict(FONTS_FILE, userId, 'The list of your fonts could not be read from your account. Nothing was changed.');
  if (!Array.isArray(v)) return [];
  const out: FontEntry[] = [];
  for (const f of v) {
    const id = str(f && f.id, 40).replace(/[^a-z0-9]/gi, '');
    if (!id || out.some((x) => x.id === id)) continue;
    out.push({ id, name: str(f.name, 60).trim() || 'My font', bytes: Math.max(0, Math.round(Number(f.bytes) || 0)) });
  }
  return out;
}
// Font file kind from the first four bytes, or empty when a browser cannot draw
// it.
function fontKind(b: Uint8Array): string {
  if (b.length < 12) return '';
  const tag = String.fromCharCode(b[0], b[1], b[2], b[3]);
  if (b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0) return 'ttf';
  if (tag === 'true') return 'ttf';
  if (tag === 'OTTO') return 'otf';
  if (tag === 'wOFF') return 'woff';
  if (tag === 'wOF2') return 'woff2';
  return '';
}

async function loadSettings(userId: string | undefined): Promise<Settings> {
  return cleanSettings(await readJsonStrict(SETTINGS_FILE, userId));
}

// The tab whose save was the last change to each account's settings.
const lastSaver = new Map<string, string>();
async function saveSettings(userId: string | undefined, s: Settings, tab = ''): Promise<boolean> {
  lastSaver.set(String(userId || ''), tab);
  return writeJson(SETTINGS_FILE, cleanSettings(s), userId);
}
// One read and write of the settings at a time for each account.
const settingsTurns = new Map<string, Promise<void>>();
function settingsTurn<T>(userId: string | undefined, work: () => Promise<T>): Promise<T> {
  return inTurn(settingsTurns, userId, work);
}
// A short sum of a copy of the settings, the same as copyMark in the panel.
function copyMark(v: any): string {
  const text = JSON.stringify(v);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return text.length.toString(36) + '.' + h.toString(36);
}

function logWarn(text: string) {
  try {
    spindle.log.warn(text);
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// Base64, written out because the backend cannot rely on Buffer or atob
// ---------------------------------------------------------------------------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: Uint8Array): string {
  let out = '';
  let k = 0;
  for (; k + 2 < bytes.length; k += 3) {
    const n = (bytes[k] << 16) | (bytes[k + 1] << 8) | bytes[k + 2];
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = bytes.length - k;
  if (rest === 1) {
    const n = bytes[k] << 16;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + '==';
  } else if (rest === 2) {
    const n = (bytes[k] << 16) | (bytes[k + 1] << 8);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + '=';
  }
  return out;
}

function fromBase64(text: string): Uint8Array {
  const clean = String(text || '').replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  let buf = 0;
  let bits = 0;
  for (let k = 0; k < clean.length; k++) {
    buf = (buf << 6) | B64.indexOf(clean[k]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (buf >> bits) & 255;
    }
  }
  return out.slice(0, o);
}

// ---------------------------------------------------------------------------
// Sounds: the library, made sounds and uploads
// ---------------------------------------------------------------------------

// The built-in scene moods, by which music and backgrounds are picked. The
// Director picks one per turn. The reader's list is sceneMoodList, empty while
// it matches this one. Moods are kept by id, so renaming keeps marked tracks
// and backgrounds.
interface SceneMood { id: string; name: string; about: string; search: string }
const BUILT_IN_SCENE_MOODS: SceneMood[] = [
  { id: 'calm', name: 'Calm', about: 'Quiet and settled. Nothing is at stake.', search: 'calm ambient music' },
  { id: 'cozy', name: 'Cozy', about: 'Warm and safe, like a home or a friend nearby.', search: 'cozy acoustic music' },
  { id: 'happy', name: 'Happy', about: 'Bright and glad. Good news, wins and parties.', search: 'happy upbeat music' },
  { id: 'playful', name: 'Playful', about: 'Teasing, silly or light. Jokes and games.', search: 'playful whimsical music' },
  { id: 'romantic', name: 'Romantic', about: 'Tender or longing, between people who care for each other.', search: 'romantic piano music' },
  { id: 'sad', name: 'Sad', about: 'Loss, hurt or grief.', search: 'sad piano music' },
  { id: 'tense', name: 'Tense', about: 'Something could go wrong. Arguments, threats and waiting.', search: 'tense suspense music' },
  { id: 'scary', name: 'Scary', about: 'Fear and horror. Something is out there.', search: 'horror dark ambient music' },
  { id: 'action', name: 'Action', about: 'Fights, chases and races against time.', search: 'action battle music' },
  { id: 'mysterious', name: 'Mysterious', about: 'Something hidden, strange or not yet known.', search: 'mysterious ambient music' },
];
function sceneMoodsOf(s: { sceneMoodList?: SceneMood[] }): SceneMood[] {
  return Array.isArray(s.sceneMoodList) && s.sceneMoodList.length ? s.sceneMoodList : BUILT_IN_SCENE_MOODS;
}
// The id of a mood named by name or id.
function sceneMoodOf(list: SceneMood[], v: any): string {
  const t = String(v == null ? '' : v).trim().toLowerCase();
  if (!t) return '';
  const m = list.find((x) => x.name.toLowerCase() === t) || list.find((x) => x.id === t);
  return m ? m.id : '';
}

interface SoundEntry {
  id: string;
  name: string;
  // A description holding one of these plays this sound.
  triggers: string[];
  source: 'made' | 'upload' | 'link' | 'found';
  mime: string;
  bytes: number;
  added: number;
  uses: number;
  url?: string;
  // For a Freesound sound, shown wherever the sound is, since most licenses ask
  // for credit.
  credit?: Credit;
  // A music track's mood. A sound with a mood is never a sound effect.
  mood?: string;
  // A looped background sound whose trigger words are its places. Never a sound
  // effect or music.
  loop?: boolean;
}

interface Credit {
  title: string;
  by: string;
  license: string;
  page: string;
  fsId: number;
  // Freesound sounds already used for this description, skipped by Find
  // another.
  seen: number[];
}

function cleanCredit(c: any): Credit | null {
  if (!c || typeof c !== 'object') return null;
  const page = cleanLink(c.page);
  const fsId = num(c.fsId, 0, 1e12, 0);
  if (!fsId || !/^https:\/\/freesound\.org\//.test(page)) return null;
  return {
    title: str(c.title, 160).trim() || 'A Freesound sound',
    by: str(c.by, 80).trim() || 'a Freesound user',
    license: str(c.license, 30).trim(),
    page,
    fsId,
    seen: Array.isArray(c.seen) ? c.seen.map((x: any) => num(x, 0, 1e12, 0)).filter(Boolean).slice(-30) : [],
  };
}

// http or https, no spaces, at most 2000 characters.
function cleanLink(v: any): string {
  const t = String(v == null ? '' : v).trim();
  return t.length <= 2000 && /^https?:\/\/[^\s"'<>]+$/i.test(t) ? t : '';
}

// Uploads stay small since they pass through the message bridge.
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

function cleanSoundEntry(e: any): SoundEntry | null {
  if (!e || typeof e !== 'object') return null;
  const id = str(e.id, 64).replace(/[^a-z0-9_-]/gi, '');
  if (!id) return null;
  const url = e.source === 'link' ? cleanLink(e.url) : '';
  if (e.source === 'link' && !url) return null;
  const credit = e.source === 'found' ? cleanCredit(e.credit) : null;
  if (e.source === 'found' && !credit) return null;
  const entry: SoundEntry = {
    id,
    name: str(e.name, 160).trim() || 'Sound',
    triggers: Array.isArray(e.triggers) ? e.triggers.map((t: any) => str(t, 40).trim().toLowerCase()).filter(Boolean) : [],
    source: e.source === 'upload' ? 'upload' : e.source === 'link' ? 'link' : e.source === 'found' ? 'found' : 'made',
    mime: /^audio\/[a-z0-9.+-]+$/i.test(String(e.mime)) ? String(e.mime) : 'audio/mpeg',
    bytes: num(e.bytes, 0, 1e9, 0),
    added: num(e.added, 0, 1e15, 0),
    uses: num(e.uses, 0, 1e9, 0),
  };
  if (url) entry.url = url;
  if (credit) entry.credit = credit;
  if (moodId(e.mood)) entry.mood = moodId(e.mood);
  else if (e.loop === true) entry.loop = true;
  return entry;
}

async function loadSounds(userId: string | undefined): Promise<SoundEntry[]> {
  const raw = await readJsonStrict(SOUND_INDEX, userId, 'Your sound library could not be read from your account. Nothing was changed.');
  const list = raw && Array.isArray(raw.sounds) ? raw.sounds : [];
  return list.map(cleanSoundEntry).filter(Boolean) as SoundEntry[];
}

async function saveSounds(userId: string | undefined, list: SoundEntry[]): Promise<boolean> {
  return writeJson(SOUND_INDEX, { version: 1, sounds: list }, userId);
}

// One library change at a time per account, each on a fresh read, so two slow
// saves do not overwrite each other.
const soundTurns = new Map<string, Promise<void>>();
function soundTurn<T>(userId: string | undefined, work: () => Promise<T>): Promise<T> {
  return inTurn(soundTurns, userId, work);
}
async function inTurn<T>(turns: Map<string, Promise<void>>, userId: string | undefined, work: () => Promise<T>): Promise<T> {
  const k = String(userId || '');
  const before = turns.get(k) || Promise.resolve();
  let done: () => void = () => {};
  const mine = new Promise<void>((r) => (done = r));
  const tail = before.then(() => mine);
  turns.set(k, tail);
  await before;
  try {
    return await work();
  } finally {
    done();
    if (turns.get(k) === tail) turns.delete(k);
  }
}
async function changeSounds(userId: string | undefined, change: (list: SoundEntry[]) => boolean | void): Promise<{ ok: boolean; list: SoundEntry[] }> {
  return soundTurn(userId, async () => {
    const list = await loadSounds(userId);
    // The stored copy, returned when the write fails.
    const before: SoundEntry[] = JSON.parse(JSON.stringify(list));
    if (change(list) === false) return { ok: true, list };
    const ok = await saveSounds(userId, list);
    return { ok, list: ok ? list : before };
  });
}
// A use count for picking among sounds, so a failed write is ignored.
async function countUse(userId: string | undefined, id: string): Promise<void> {
  try {
    await changeSounds(userId, (l) => {
      const e = l.find((x) => x.id === id);
      if (!e) return false;
      e.uses++;
    });
  } catch (_) {}
}
async function forgetSound(userId: string | undefined, id: string): Promise<void> {
  try {
    await changeSounds(userId, (l) => {
      const at = l.findIndex((x) => x.id === id);
      if (at < 0) return false;
      l.splice(at, 1);
    });
  } catch (_) {}
}

// Normalizes a description so two of the same sound match.
const FILLER = /\b(a|an|the|of|on|in|into|onto|against|with|and|some|sound|sounds|noise|softly|loudly|gently|quietly)\b/g;
function soundKey(text: string): string {
  return wordsOf(text).replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
}

// Best library match: a trigger, then a sound made from the same description,
// then one sharing most words. Uploads come first.
function matchSound(list: SoundEntry[], description: string): SoundEntry | null {
  const want = soundKey(description);
  if (!want) return null;
  const words = want.split(' ');
  // Uploaded and linked sounds come before made and found ones. Music is never
  // an effect.
  const mine = (e: SoundEntry) => (e.source === 'made' || e.source === 'found' ? 1 : 0);
  const ordered = list.filter((e) => !e.mood && !e.loop).sort((a, b) => mine(a) - mine(b));
  for (const e of ordered) {
    if (e.triggers.some((t) => t && (' ' + want + ' ').indexOf(' ' + soundKey(t) + ' ') >= 0)) return e;
  }
  for (const e of ordered) if (soundKey(e.name) === want) return e;
  let best: SoundEntry | null = null;
  let bestScore = 0;
  for (const e of ordered) {
    const theirs = soundKey(e.name).split(' ');
    if (!theirs.length) continue;
    const shared = words.filter((w) => w.length > 2 && theirs.indexOf(w) >= 0).length;
    const score = shared / Math.max(words.length, theirs.length);
    if (score > bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return bestScore >= 0.6 ? best : null;
}

// A line break or stray space in a key fails like a refused key.
function cleanKey(raw: any): string | null {
  const k = String(raw == null ? '' : raw).trim();
  if (!k || k.length > 200 || !/^[\x21-\x7e]+$/.test(k)) return null;
  return k;
}

// A failed read is not "no key saved", since the key may still be there.
async function getKey(userId: string | undefined, name = KEY_NAME): Promise<{ key: string; failed: boolean }> {
  try {
    if (!spindle.enclave || typeof spindle.enclave.get !== 'function') return { key: '', failed: false };
    const k = await spindle.enclave.get(name, userId);
    return { key: k ? String(k) : '', failed: false };
  } catch (e: any) {
    logWarn('could not read the saved ' + keyService(name) + ' key: ' + String((e && e.message) || e));
    return { key: '', failed: true };
  }
}
function keyService(name: string): string {
  return name === FS_KEY_NAME ? 'Freesound' : 'ElevenLabs';
}
function keyUnread(name: string): string {
  return 'Auto Foley could not read your saved ' + keyService(name) + ' key. Try again in a moment.';
}

async function keyState(userId: string | undefined, name: string): Promise<'yes' | 'no' | 'failed'> {
  try {
    if (!spindle.enclave || typeof spindle.enclave.has !== 'function') return 'no';
    return (await spindle.enclave.has(name, userId)) ? 'yes' : 'no';
  } catch (e: any) {
    logWarn('could not check for a saved ' + keyService(name) + ' key: ' + String((e && e.message) || e));
    return 'failed';
  }
}
// A key that could not be checked counts as saved, so Test and Forget stay
// usable. keyNote or fsKeyNote says why.
async function keyAnswer(userId: string | undefined): Promise<{ hasKey: boolean; hasFsKey: boolean; keyNote: string; fsKeyNote: string }> {
  const k = await keyState(userId, KEY_NAME);
  const f = await keyState(userId, FS_KEY_NAME);
  return { hasKey: k !== 'no', hasFsKey: f !== 'no', keyNote: k === 'failed' ? keyUnread(KEY_NAME) : '', fsKeyNote: f === 'failed' ? keyUnread(FS_KEY_NAME) : '' };
}

function elevenTrouble(status: number, body: string): string {
  let detail = '';
  try {
    const j = JSON.parse(body);
    const d = j && j.detail;
    detail = typeof d === 'string' ? d : d && typeof d.message === 'string' ? d.message : '';
  } catch (_) {}
  const tail = detail ? ' ElevenLabs said: ' + detail : '';
  // ElevenLabs answers an empty account with 401 and "quota_exceeded", so this
  // is checked before a refused key.
  if (status === 402 || /quota_exceeded|credits?\b/i.test(body)) return 'The ElevenLabs account has no credits left for sound effects.' + tail;
  if (status === 401) return 'ElevenLabs refused the key. Check the key in the Sounds tab.' + tail;
  if (status === 403) return 'ElevenLabs says this key cannot make sound effects. Check the key has the Sound Effects permission.' + tail;
  if (status === 422) return 'ElevenLabs could not use this sound description.' + tail;
  if (status === 429 && /concurren/i.test(body)) return 'ElevenLabs was asked for more sounds at the same time than your plan allows. Try again in a moment.' + tail;
  if (status === 429) return 'ElevenLabs is busy (too many requests). Try again in a moment.' + tail;
  return 'ElevenLabs answered with an error (' + status + ').' + tail;
}

function corsTrouble(e: any): string {
  const raw = String((e && e.message) || e || '');
  if (/PERMISSION_DENIED|cors_proxy/i.test(raw))
    return 'The CORS proxy permission is refused, so new sounds cannot be made. Grant it to Auto Foley in Lumiverse, under Extensions.';
  if (/only serves audio/i.test(raw))
    return 'ElevenLabs answered with an error instead of a sound. The usual reasons are a refused key, no credits left, or a description ElevenLabs will not make.';
  if (/timed? ?out|timeout/i.test(raw)) return 'ElevenLabs did not answer within 30 seconds.';
  return 'ElevenLabs could not be reached: ' + raw;
}

async function cors(url: string, opts: any): Promise<any> {
  if (typeof spindle.cors !== 'function') throw new Error('PERMISSION_DENIED: cors_proxy is not available');
  return await spindle.cors(url, opts);
}

// ---- Fish Audio's voice tags ----
// A public voice's page gives female or male tags without a key, and only the
// voice ID is sent. Cached until restart, empty for a voice with no public
// page.
const FISH_TAGS = new Map<string, string[]>();
const FISH_AT_ONCE = 8;
async function fishTags(ids: string[]): Promise<{ tags: Record<string, string[]>; why: string }> {
  const want = Array.from(new Set(ids.map((x) => String(x || '')))).filter((x) => /^[a-z0-9]{16,64}$/i.test(x));
  let left = want.filter((x) => !FISH_TAGS.has(x));
  let why = '';
  const until = Date.now() + 6000;
  const read = async (url: string): Promise<any> => {
    const res = await cors(url, { method: 'GET', headers: { Accept: 'application/json' } });
    const status = Number(res && res.status);
    if (status === 401 || status === 403 || status === 404) return null;
    if (status < 200 || status >= 300) throw new Error('Fish Audio answered with error ' + status + '.');
    return JSON.parse(String((res && res.body) || 'null'));
  };
  const keep = (m: any) => {
    const id = String((m && m._id) || '');
    if (id) FISH_TAGS.set(id, Array.isArray(m.tags) ? m.tags.map((t: any) => String(t)) : []);
  };
  try {
    // With no own voice, Lumiverse lists Fish Audio's first 100 public voices,
    // and one request gets all their tags.
    if (left.length > FISH_AT_ONCE) {
      const list = await read('https://api.fish.audio/model?page_size=100');
      for (const m of (list && Array.isArray(list.items) ? list.items : [])) keep(m);
      left = left.filter((x) => !FISH_TAGS.has(x));
    }
    const next = async (): Promise<void> => {
      while (left.length && Date.now() < until) {
        const id = left.shift() as string;
        const m = await read('https://api.fish.audio/model/' + encodeURIComponent(id));
        if (m) keep(m);
        if (!FISH_TAGS.has(id)) FISH_TAGS.set(id, []);
      }
    };
    await Promise.all(Array.from({ length: FISH_AT_ONCE }, next));
  } catch (e: any) {
    const raw = String((e && e.message) || e || '');
    why = /PERMISSION_DENIED|cors_proxy/i.test(raw)
      ? 'The CORS proxy permission is refused. Grant it to Auto Foley in Lumiverse, under Extensions, or pick those voices yourself.'
      : /^Fish Audio answered/.test(raw) ? raw : 'Fish Audio could not be reached: ' + raw;
  }
  const tags: Record<string, string[]> = {};
  for (const id of want) if ((FISH_TAGS.get(id) || []).length) tags[id] = FISH_TAGS.get(id) as string[];
  return { tags, why };
}

// Which voices have no public page (404: deleted or private), and which do. A
// voice in neither could not be asked about.
async function fishGone(ids: string[]): Promise<{ gone: string[]; there: string[] }> {
  const left = Array.from(new Set(ids.map((x) => String(x || '')))).filter((x) => /^[a-z0-9]{16,64}$/i.test(x)).slice(0, 100);
  const gone: string[] = [];
  const there: string[] = [];
  const until = Date.now() + 6000;
  const next = async (): Promise<void> => {
    while (left.length && Date.now() < until) {
      const id = left.shift() as string;
      const res = await cors('https://api.fish.audio/model/' + encodeURIComponent(id), { method: 'GET', headers: { Accept: 'application/json' } });
      const status = Number(res && res.status);
      if (status === 404) gone.push(id);
      else if (status >= 200 && status < 300) there.push(id);
    }
  };
  await Promise.all(Array.from({ length: FISH_AT_ONCE }, () => next().catch(() => {})));
  return { gone, there };
}

// ---- Freesound ----
// Free for non-commercial use with your own key: 60 searches a minute, 2000 a
// day. Previews (about 128 kbps MP3) need no sign-in, so the key goes only to
// freesound.org.

function licenseName(v: any): string {
  const t = String(v || '');
  if (/publicdomain\/zero|creative commons 0|\bcc0\b/i.test(t)) return 'CC0';
  if (/sampling/i.test(t)) return 'Sampling+';
  if (/by-nc|noncommercial/i.test(t)) return 'CC BY-NC';
  if (/licenses\/by\/|attribution/i.test(t)) return 'CC BY';
  return '';
}

function licenseAllowed(name: string, which: Settings['freesoundLicense']): boolean {
  if (which === 'cc0') return name === 'CC0';
  if (which === 'free') return name === 'CC0' || name === 'CC BY';
  return !!name;
}

function freesoundTrouble(status: number, body: string): string {
  let detail = '';
  try {
    const j = JSON.parse(body);
    detail = j && typeof j.detail === 'string' ? j.detail : '';
  } catch (_) {}
  const tail = detail ? ' Freesound said: ' + detail : '';
  if (status === 401 || status === 403) return 'Freesound refused the key. Check the key in the Sounds tab.' + tail;
  if (status === 429) return 'Freesound\'s limit is reached: 60 searches a minute and 2000 a day. Try again later.' + tail;
  return 'Freesound answered with an error (' + status + ').' + tail;
}

function freesoundCorsTrouble(e: any): string {
  const raw = String((e && e.message) || e || '');
  if (/PERMISSION_DENIED|cors_proxy/i.test(raw))
    return 'The CORS proxy permission is refused, so Freesound cannot be searched. Grant it to Auto Foley in Lumiverse, under Extensions.';
  if (/only serves audio|does not match/i.test(raw)) return 'Freesound sent something that is not a sound.';
  if (/timed? ?out|timeout/i.test(raw)) return 'Freesound did not answer within 30 seconds.';
  return 'Freesound could not be reached: ' + raw;
}

// A search with every word can find nothing, so shorter ones follow.
function freesoundQueries(desc: string): string[] {
  const words = soundKey(desc).split(' ').filter((w) => w.length > 2);
  const out: string[] = [];
  for (const n of [6, 3, 2]) {
    const q = words.slice(0, n).join(' ');
    if (q && out.indexOf(q) < 0) out.push(q);
  }
  return out;
}

// The first Freesound result with an allowed license and preview, not in skip,
// at most 20 seconds. Music passes its own searches and filter: tagged music,
// 30 seconds to 2.5 minutes, small enough to pass to the panel.
async function findFreesound(
  key: string,
  s: Settings,
  desc: string,
  skip: number[],
  music?: { queries: string[]; filter?: string },
): Promise<{ b64?: string; bytes?: Uint8Array; credit?: Credit; error?: string; none?: boolean; query?: string }> {
  for (const q of music ? music.queries : freesoundQueries(desc)) {
    const url =
      'https://freesound.org/apiv2/search/?query=' + encodeURIComponent(q) +
      '&filter=' + encodeURIComponent(music ? music.filter || 'duration:[30 TO 150] tag:music' : 'duration:[0.2 TO 20]') +
      '&fields=id,name,username,license,url,previews&page_size=15';
    let res: any;
    try {
      res = await cors(url, { method: 'GET', headers: { Authorization: 'Token ' + key, Accept: 'application/json' } });
    } catch (e: any) {
      return { error: freesoundCorsTrouble(e) };
    }
    const status = Number(res && res.status);
    if (status < 200 || status >= 300) return { error: freesoundTrouble(status, String((res && res.body) || '')) };
    let results: any[] = [];
    try {
      const j = JSON.parse(String(res.body || ''));
      results = Array.isArray(j && j.results) ? j.results : [];
    } catch (_) {
      return { error: 'Freesound sent an answer Auto Foley could not read.' };
    }
    for (const r of results) {
      const id = num(r && r.id, 0, 1e12, 0);
      const lic = licenseName(r && r.license);
      const preview = r && r.previews && String(r.previews['preview-hq-mp3'] || '');
      if (!id || skip.indexOf(id) >= 0 || !licenseAllowed(lic, s.freesoundLicense)) continue;
      if (!/^https:\/\/([a-z0-9-]+\.)*freesound\.org\//.test(preview)) continue;
      let got: any;
      try {
        got = await cors(preview, { method: 'GET', responseType: 'arraybuffer', mediaType: 'audio' });
      } catch (e: any) {
        return { error: freesoundCorsTrouble(e) };
      }
      const st = Number(got && got.status);
      if (st < 200 || st >= 300) continue;
      const b64 = String(got.body || '');
      const bytes = fromBase64(b64);
      if (bytes.length < 64) continue;
      const page = cleanLink(r.url);
      return {
        b64,
        bytes,
        query: q,
        credit: {
          title: str(r.name, 160).trim() || 'A Freesound sound',
          by: str(r.username, 80).trim() || 'a Freesound user',
          license: lic,
          page: /^https:\/\/freesound\.org\//.test(page) ? page : 'https://freesound.org/s/' + id + '/',
          fsId: id,
          seen: skip.concat([id]).slice(-30),
        },
      };
    }
  }
  return { none: true };
}

async function testFreesound(userId: string | undefined): Promise<{ ok: boolean; text: string }> {
  const got = await getKey(userId, FS_KEY_NAME);
  if (got.failed) return { ok: false, text: keyUnread(FS_KEY_NAME) };
  const key = got.key;
  if (!key) return { ok: false, text: 'No key is saved.' };
  let res: any;
  try {
    res = await cors('https://freesound.org/apiv2/search/?query=door&fields=id&page_size=1', {
      method: 'GET',
      headers: { Authorization: 'Token ' + key, Accept: 'application/json' },
    });
  } catch (e: any) {
    return { ok: false, text: freesoundCorsTrouble(e) };
  }
  const status = Number(res && res.status);
  if (status >= 200 && status < 300) return { ok: true, text: 'The key works.' };
  return { ok: false, text: freesoundTrouble(status, String((res && res.body) || '')) };
}

// ---- Chatterbox, direct ----
// Chatterbox-TTS-Server's own routes: /api/model-info, /get_predefined_voices,
// /get_reference_files and /tts. Its settings, such as exaggeration, only reach
// it this way, since an OpenAI-style connection sends speed alone.
function chatterboxTrouble(e: any, what: string): string {
  const raw = String((e && e.message) || e || '');
  if (/PERMISSION_DENIED|cors_proxy/i.test(raw)) return 'The CORS proxy permission is refused, so the Chatterbox server cannot be reached. Grant it to Auto Foley in Lumiverse, under Extensions.';
  if (/timed? ?out|timeout/i.test(raw)) return what + ': the Chatterbox server did not answer in time.';
  if (/ECONNREFUSED|refused|ENOTFOUND|fetch failed|unable to connect/i.test(raw)) return what + ': nothing answered at the Chatterbox server address. Check that the server is running and the address is right.';
  return what + ': the Chatterbox server could not be reached. ' + raw;
}

async function chatterboxJson(base: string, path: string): Promise<any> {
  const res = await cors(base + path, { method: 'GET', headers: { Accept: 'application/json' } });
  const status = Number(res && res.status);
  if (status < 200 || status >= 300) throw new Error('HTTP ' + status);
  return JSON.parse(String((res && res.body) || 'null'));
}

async function chatterboxInfo(base: string): Promise<{ ok: boolean; model: string; voices: { id: string; name: string }[]; why: string }> {
  if (!base) return { ok: false, model: '', voices: [], why: 'No Chatterbox server address is saved.' };
  let info: any;
  try {
    info = await chatterboxJson(base, '/api/model-info');
  } catch (e: any) {
    if (/^HTTP 404/.test(String(e && e.message))) return { ok: false, model: '', voices: [], why: 'Something answered at that address, but it is not a Chatterbox-TTS-Server. Its /api/model-info was not found.' };
    return { ok: false, model: '', voices: [], why: chatterboxTrouble(e, 'Reading the Chatterbox server') };
  }
  const model = str(info && info.type, 20).toLowerCase();
  const voices: { id: string; name: string }[] = [];
  try {
    const pre = await chatterboxJson(base, '/get_predefined_voices');
    for (const v of Array.isArray(pre) ? pre.slice(0, 300) : []) {
      const file = str(v && v.filename, 200);
      if (file) voices.push({ id: 'p:' + file, name: str(v.display_name, 120) || file });
    }
  } catch (_) {}
  try {
    const refs = await chatterboxJson(base, '/get_reference_files');
    for (const f of Array.isArray(refs) ? refs.slice(0, 300) : []) {
      const file = str(f, 200);
      if (file) voices.push({ id: 'c:' + file, name: file.replace(/\.[a-z0-9]+$/i, '') + ' (cloned from a clip)' });
    }
  } catch (_) {}
  if (!(info && info.loaded)) return { ok: false, model, voices, why: 'The Chatterbox server has no model loaded yet. Open its web page and load one.' };
  return { ok: true, model, voices, why: model === 'turbo' ? '' : 'The server runs the ' + (model || 'unknown') + ' model, which takes no tags. Load Chatterbox-Turbo on it.' };
}

// One line as WAV, so there is no MP3 step. A voice id starts with p:
// (predefined) or c: (cloned).
async function chatterboxSpeak(base: string, p: any): Promise<{ base64?: string; mime?: string; why?: string }> {
  if (!base) return { why: 'No Chatterbox server address is saved.' };
  const text = str(p.text, 5000);
  if (!text.trim()) return { why: 'There is nothing to say.' };
  let voice = str(p.voice, 220);
  if (!voice) {
    const info = await chatterboxInfo(base);
    voice = (info.voices.find((v) => v.id.indexOf('p:') === 0) || info.voices[0] || { id: '' }).id;
    if (!voice) return { why: 'The Chatterbox server has no voices. Add a voice on its web page, or pick one in the Cast tab.' };
  }
  const body: any = { text, output_format: 'wav', split_text: true, chunk_size: 250 };
  if (voice.indexOf('c:') === 0) {
    body.voice_mode = 'clone';
    body.reference_audio_filename = voice.slice(2);
  } else {
    body.voice_mode = 'predefined';
    body.predefined_voice_id = voice.indexOf('p:') === 0 ? voice.slice(2) : voice;
  }
  const params = p.params && typeof p.params === 'object' ? p.params : {};
  const put = (k: string, lo: number, hi: number, as = k) => {
    const v = Number(params[k]);
    if (params[k] !== undefined && Number.isFinite(v)) body[as] = Math.min(hi, Math.max(lo, v));
  };
  put('exaggeration', 0.25, 2);
  put('cfg_weight', 0, 1);
  put('temperature', 0.05, 2);
  put('speed', 0.5, 2, 'speed_factor');
  const seed = Math.round(Number(params.seed));
  if (Number.isFinite(seed) && seed > 0) body.seed = seed;
  let res: any;
  try {
    res = await cors(base + '/tts', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'audio/wav' }, body: JSON.stringify(body), responseType: 'arraybuffer', mediaType: 'audio' });
  } catch (e: any) {
    if (/only serves audio|does not match/i.test(String((e && e.message) || ''))) return { why: 'The Chatterbox server answered with an error instead of a sound. Its own window or log says why.' };
    return { why: chatterboxTrouble(e, 'Speaking the line') };
  }
  const status = Number(res && res.status);
  if (status < 200 || status >= 300) return { why: 'The Chatterbox server answered with an error (' + status + ').' };
  const b64 = String(res.body || '');
  if (fromBase64(b64).length < 64) return { why: 'The Chatterbox server sent back no sound.' };
  return { base64: b64, mime: 'audio/wav' };
}

// A sound for a description, from the library or else found or made and added.
// With again set to a library id, a new take replaces it, keeping name and
// triggers. Two lines asking for the same new sound share one request, so it is
// made and paid for once.
const soundAsks = new Map<string, ReturnType<typeof findSound>>();
function soundFor(userId: string | undefined, description: string, again?: string): ReturnType<typeof findSound> {
  const key = [userId || '', again || '', cleanSound(description).toLowerCase()].join('\u0001');
  const had = soundAsks.get(key);
  if (had) return had;
  const ask = findSound(userId, description, again);
  soundAsks.set(key, ask);
  const done = () => void soundAsks.delete(key);
  ask.then(done, done);
  return ask;
}
async function findSound(userId: string | undefined, description: string, again?: string): Promise<{ id?: string; base64?: string; url?: string; mime?: string; name?: string; credit?: Credit; error?: string; made?: boolean; notKept?: string }> {
  const desc = cleanSound(description);
  if (!desc) return { error: 'No sound description.' };
  const list = await loadSounds(userId);
  const hit = again ? null : matchSound(list, desc);
  if (hit && hit.source === 'link' && hit.url) {
    await countUse(userId, hit.id);
    return { id: hit.id, url: hit.url, name: hit.name };
  }
  if (hit) {
    const read = await readBinaryOrGone('sounds/' + hit.id, userId);
    if (read.bytes) {
      await countUse(userId, hit.id);
      return { id: hit.id, base64: toBase64(read.bytes), mime: hit.mime, name: hit.name, credit: hit.credit };
    }
    // A failed read keeps the entry, and nothing new replaces it.
    if (read.failed) return { error: 'The sound "' + hit.name + '" in your library could not be read just now. It was kept. It is tried again next time.' };
    // The file is gone, so the entry is removed and a new sound made.
    list.splice(list.indexOf(hit), 1);
    await forgetSound(userId, hit.id);
  }
  const s = await loadSettings(userId);
  if (!s.makeSounds) return { error: 'No sound in your library fits "' + desc + '", and getting new sounds is off.' };
  const old = again ? list.find((x) => x.id === again) : null;
  // Find another searches Freesound only, and Make it again asks ElevenLabs
  // only.
  const order: Array<'freesound' | 'eleven'> = old
    ? [old.source === 'found' ? 'freesound' : 'eleven']
    : s.soundFrom === 'both' ? ['freesound', 'eleven'] : [s.soundFrom];
  const why: string[] = [];
  for (const from of order) {
    if (from === 'freesound') {
      const fsGot = await getKey(userId, FS_KEY_NAME);
      const fsKey = fsGot.key;
      if (!fsKey) {
        why.push(fsGot.failed ? keyUnread(FS_KEY_NAME) : 'No Freesound key is saved.');
        continue;
      }
      const skip = old && old.credit ? old.credit.seen.concat([old.credit.fsId]) : [];
      // A background sound gets another recording of the place.
      const got = await findFreesound(fsKey, s, desc, skip, old && old.loop ? { queries: ambienceQueries(old.triggers[0] || desc), filter: 'duration:[20 TO 240]' } : undefined);
      if (got.error) {
        why.push(got.error);
        continue;
      }
      if (got.none || !got.bytes || !got.credit) {
        why.push(old ? 'Freesound has no other sound for it.' : 'Freesound found nothing for it.');
        continue;
      }
      return keepSound(userId, list, old, desc, got.bytes, got.b64 || '', 'found', got.credit);
    }
    const made = await makeEleven(userId, s, desc);
    if (made.error) {
      why.push(made.error);
      continue;
    }
    return keepSound(userId, list, old, desc, made.bytes as Uint8Array, made.b64 || '', 'made');
  }
  // With no key for any source, say what to do instead of listing each.
  if (why.length && why.every((w) => /^No (Freesound|ElevenLabs) key is saved\.$/.test(w))) {
    const keys = order.map((f) => (f === 'freesound' ? 'a Freesound key' : 'an ElevenLabs key')).join(' or ');
    return { error: 'No sound in your library fits "' + desc + '". Save ' + keys + ' in the Sounds tab to get new ones.' };
  }
  return { error: 'No sound in your library fits "' + desc + '". ' + why.join(' ') };
}

// A mood's track: own tracks first, least played, skipping skip. With none and
// Where music comes from allowing Freesound, one is found and kept with the
// mood.
async function musicFor(userId: string | undefined, mood: string, skip: string[]): Promise<{ id?: string; base64?: string; url?: string; mime?: string; name?: string; credit?: Credit; error?: string }> {
  const set = await loadSettings(userId);
  const moodDef = sceneMoodsOf(set).find((m) => m.id === mood);
  if (!moodDef) return { error: 'There is no scene mood called "' + mood + '".' };
  const list = await loadSounds(userId);
  // skip only orders the picks: a mood with a library track never goes to
  // Freesound.
  const all = list.filter((e) => e.mood === mood);
  const fresh = (e: SoundEntry) => (skip.indexOf(e.id) < 0 ? 0 : 1);
  const mine = all.slice().sort((a, b) => fresh(a) - fresh(b) || a.uses - b.uses);
  for (const hit of mine) {
    if (hit.source === 'link' && hit.url) {
      await countUse(userId, hit.id);
      return { id: hit.id, url: hit.url, name: hit.name };
    }
    try {
      const bytes = await spindle.userStorage.readBinary('sounds/' + hit.id, userId);
      await countUse(userId, hit.id);
      return { id: hit.id, base64: toBase64(bytes), mime: hit.mime, name: hit.name, credit: hit.credit };
    } catch (_) {
    }
  }
  const s = set;
  const none = all.length ? 'The ' + mood + ' music in your library could not be read.' : 'No music in your library is marked ' + mood + '.';
  if (all.length) return { error: none };
  if (s.musicFrom !== 'both') return { error: none + ' Mark a track with it in the Sounds tab.' };
  const fsGot = await getKey(userId, FS_KEY_NAME);
  const fsKey = fsGot.key;
  if (fsGot.failed) return { error: none + ' ' + keyUnread(FS_KEY_NAME) };
  if (!fsKey) return { error: none + ' Mark a track with it in the Sounds tab, or save a Freesound key to find one.' };
  const seen = list.filter((e) => e.mood === mood && e.credit).map((e) => (e.credit as Credit).fsId);
  const got = await findFreesound(fsKey, s, mood, seen, { queries: [moodDef.search || moodDef.name.toLowerCase() + ' music', moodDef.name.toLowerCase() + ' music'].filter((q, i, all) => all.indexOf(q) === i) });
  if (got.error) return { error: none + ' ' + got.error };
  if (got.none || !got.bytes || !got.credit) return { error: none + ' Freesound found no music for it either.' };
  return keepSound(userId, list, null, got.credit.title, got.bytes, got.b64 || '', 'found', got.credit, mood);
}

// ---- Background sound ----
// The Music for pick that marks a background sound. Mood ids never hold "#".
const LOOP_PICK = '#loop';

// The background sound for a place, and why: all trigger words in the place
// (longest first), else a name holding half the place's words. Own sounds come
// first.
function matchLoop(list: SoundEntry[], scene: string): { e: SoundEntry; why: string } | null {
  const want = soundKey(scene);
  if (!want) return null;
  const mine = (e: SoundEntry) => (e.source === 'made' || e.source === 'found' ? 1 : 0);
  const loops = list.filter((e) => e.loop).sort((a, b) => mine(a) - mine(b));
  let best: { e: SoundEntry; why: string } | null = null;
  let bestLen = 0;
  for (const e of loops)
    for (const t of e.triggers) {
      const k = soundKey(t);
      if (k && (' ' + want + ' ').indexOf(' ' + k + ' ') >= 0 && k.length > bestLen) {
        bestLen = k.length;
        best = { e, why: 'its trigger words "' + t + '" are in the place' };
      }
    }
  if (best) return best;
  const words = want.split(' ').filter((w) => w.length > 2);
  if (!words.length) return null;
  let top = 0;
  for (const e of loops) {
    const theirs = soundKey(e.name).split(' ');
    const shared = words.filter((w) => theirs.indexOf(w) >= 0);
    const score = shared.length / words.length;
    if (shared.length && score >= 0.5 && score > top) {
      top = score;
      best = { e, why: 'its name shares the words "' + shared.join(' ') + '" with the place' };
    }
  }
  return best;
}

// Searches use fewer and fewer of the place's first words, plus "ambience", as
// most such recordings are named.
function ambienceQueries(scene: string): string[] {
  const words = soundKey(scene).split(' ').filter((w) => w.length > 2);
  const out: string[] = [];
  for (const n of [4, 2, 1]) {
    const q = words.slice(0, n).join(' ');
    if (q && out.indexOf(q + ' ambience') < 0) out.push(q + ' ambience');
  }
  return out;
}

// The library first, then Freesound if Where background sound comes from
// allows, kept with the place as triggers.
async function ambienceFor(userId: string | undefined, scene: string): Promise<{ id?: string; base64?: string; url?: string; mime?: string; name?: string; credit?: Credit; why?: string; error?: string }> {
  const place = soundKey(scene);
  if (!place) return { error: 'The scene "' + scene + '" has no words to look for.' };
  const list = await loadSounds(userId);
  const hit = matchLoop(list, scene);
  if (hit) {
    const e = hit.e;
    if (e.source === 'link' && e.url) {
      await countUse(userId, e.id);
      return { id: e.id, url: e.url, name: e.name, why: 'From your library: ' + hit.why + '.' };
    }
    try {
      const bytes = await spindle.userStorage.readBinary('sounds/' + e.id, userId);
      await countUse(userId, e.id);
      return { id: e.id, base64: toBase64(bytes), mime: e.mime, name: e.name, credit: e.credit, why: 'From your library: ' + hit.why + '.' };
    } catch (_) {
      return { error: 'The background sound "' + e.name + '" in your library could not be read.' };
    }
  }
  const none = 'No background sound in your library fits "' + scene + '".';
  const s = await loadSettings(userId);
  if (s.ambienceFrom !== 'both') return { error: none + ' Mark one as a background sound in the Sounds tab, with the place in its trigger words.' };
  const fsGot = await getKey(userId, FS_KEY_NAME);
  const fsKey = fsGot.key;
  if (fsGot.failed) return { error: none + ' ' + keyUnread(FS_KEY_NAME) };
  if (!fsKey) return { error: none + ' Mark one as a background sound in the Sounds tab, or save a Freesound key to find one.' };
  // Kept recordings are skipped, so an unmatched place gets a new one.
  const seen = list.filter((e) => e.loop && e.credit).map((e) => (e.credit as Credit).fsId);
  const got = await findFreesound(fsKey, s, place, seen, { queries: ambienceQueries(scene), filter: 'duration:[20 TO 240]' });
  if (got.error) return { error: none + ' ' + got.error };
  if (got.none || !got.bytes || !got.credit) return { error: none + ' Freesound found nothing for it either.' };
  const kept = await keepSound(userId, list, null, got.credit.title, got.bytes, got.b64 || '', 'found', got.credit, undefined, { loop: true, triggers: [place] });
  return Object.assign({}, kept, { why: 'Found on Freesound, searched for "' + got.query + '", ' + (kept.notKept ? 'but it could not be kept in your library: ' + kept.notKept : 'and kept in your library.') });
}

async function keepSound(
  userId: string | undefined,
  list: SoundEntry[],
  old: SoundEntry | null | undefined,
  desc: string,
  bytes: Uint8Array,
  b64: string,
  source: 'made' | 'found',
  credit?: Credit,
  mood?: string,
  extra?: { loop?: boolean; triggers?: string[] },
): Promise<{ id?: string; base64?: string; mime?: string; name?: string; credit?: Credit; error?: string; made?: boolean; notKept?: string }> {
  if (old) {
    try {
      await spindle.userStorage.writeBinary('sounds/' + old.id, bytes, userId);
      old.bytes = bytes.length;
      old.mime = 'audio/mpeg';
      old.added = Date.now();
      if (credit) old.credit = credit;
      const kept = await changeSounds(userId, (l) => {
        const e = l.find((x) => x.id === old.id);
        if (!e) return false;
        e.bytes = old.bytes;
        e.mime = old.mime;
        e.added = old.added;
        if (credit) e.credit = credit;
      });
      if (!kept.ok) return { error: 'The new take was saved, but the library list could not be updated.' };
    } catch (e: any) {
      return { error: 'The new take could not be saved: ' + String((e && e.message) || e) };
    }
    return { id: old.id, base64: b64, mime: old.mime, name: old.name, credit: old.credit, made: true };
  }
  const entry: SoundEntry = {
    id: 's' + newId(),
    name: desc,
    triggers: [],
    source,
    mime: 'audio/mpeg',
    bytes: bytes.length,
    added: Date.now(),
    uses: 1,
  };
  if (credit) entry.credit = credit;
  if (mood) entry.mood = mood;
  if (extra && extra.loop) entry.loop = true;
  if (extra && extra.triggers) entry.triggers = extra.triggers.slice();
  try {
    await spindle.userStorage.writeBinary('sounds/' + entry.id, bytes, userId);
    list.push(entry);
    const kept = await changeSounds(userId, (l) => {
      l.push(entry);
    });
    if (!kept.ok) {
      try {
        await spindle.userStorage.delete('sounds/' + entry.id, userId);
      } catch (_) {}
      throw new Error('the library list could not be updated');
    }
  } catch (e: any) {
    // It plays this time but has no id, so the next ask finds or makes it
    // again.
    const at = list.indexOf(entry);
    if (at >= 0) list.splice(at, 1);
    const why = String((e && e.message) || e);
    logWarn('could not keep a new sound: ' + why);
    return { base64: b64, mime: entry.mime, name: entry.name, credit: entry.credit, notKept: why };
  }
  return { id: entry.id, base64: b64, mime: entry.mime, name: entry.name, credit: entry.credit, made: true };
}

async function makeEleven(userId: string | undefined, s: Settings, desc: string): Promise<{ bytes?: Uint8Array; b64?: string; error?: string }> {
  const got = await getKey(userId);
  if (got.failed) return { error: keyUnread(KEY_NAME) };
  const key = got.key;
  if (!key) return { error: 'No ElevenLabs key is saved.' };
  // The model is named because ElevenLabs' default, version 2, is removed on
  // March 1, 2027.
  const body: any = { text: desc, prompt_influence: 0.4, model_id: 'eleven_text_to_sound_v3' };
  if (s.soundSeconds >= 0.5) body.duration_seconds = s.soundSeconds;
  // Busy answers are retried up to Times to ask again, each wait capped at 30
  // seconds since the message is playing.
  let res: any;
  let status = 0;
  for (let wait = 0; ; wait++) {
    try {
      res = await cors('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'xi-api-key': key, Accept: 'audio/mpeg' },
        body: JSON.stringify(body),
        responseType: 'arraybuffer',
        mediaType: 'audio',
      });
    } catch (e: any) {
      const raw = String((e && e.message) || e || '');
      if (wait < s.rateWaits && errorKind(raw) === 'wait') {
        await sleep(Math.min(30000, rateWait(wait + 1, raw)));
        continue;
      }
      return { error: corsTrouble(e) };
    }
    status = Number(res && res.status);
    const busy = status === 429 || (status >= 500 && status < 600);
    if (busy && wait < s.rateWaits) {
      const said = String((res && res.headers && (res.headers['retry-after'] || res.headers['Retry-After'])) || '');
      await sleep(Math.min(30000, rateWait(wait + 1, said ? 'retry-after: ' + said : '')));
      continue;
    }
    break;
  }
  if (!res || status < 200 || status >= 300) return { error: elevenTrouble(status, String((res && res.body) || '')) };
  const b64 = String(res.body || '');
  const bytes = fromBase64(b64);
  if (bytes.length < 64) return { error: 'ElevenLabs sent back an empty sound.' };
  return { bytes, b64 };
}

async function testKey(userId: string | undefined): Promise<{ ok: boolean; text: string }> {
  const got = await getKey(userId);
  if (got.failed) return { ok: false, text: keyUnread(KEY_NAME) };
  const key = got.key;
  if (!key) return { ok: false, text: 'No key is saved.' };
  let res: any;
  try {
    res = await cors('https://api.elevenlabs.io/v1/user/subscription', {
      method: 'GET',
      headers: { 'xi-api-key': key, Accept: 'application/json' },
    });
  } catch (e: any) {
    return { ok: false, text: corsTrouble(e) };
  }
  const status = Number(res && res.status);
  if (status >= 200 && status < 300) {
    let left = '';
    try {
      const j = JSON.parse(String(res.body || ''));
      const used = Number(j.character_count);
      const limit = Number(j.character_limit);
      if (Number.isFinite(used) && Number.isFinite(limit)) left = ' ' + Math.max(0, limit - used).toLocaleString('en-US') + ' credits are left this month.';
    } catch (_) {}
    return { ok: true, text: 'The key works.' + left };
  }
  return { ok: false, text: elevenTrouble(status, String((res && res.body) || '')) };
}

// ---------------------------------------------------------------------------
// The panel's messages
// ---------------------------------------------------------------------------

function send(userId: string | undefined, msg: any) {
  try {
    spindle.sendToFrontend(msg, userId);
  } catch (e: any) {
    logWarn('could not answer the panel: ' + String((e && e.message) || e));
  }
}

// Lumiverse cuts a notification past 500 characters and allows at most 30
// seconds on screen.
const TOAST_MAX = 500;
const TOAST_IN_LOG = ' The Log has the whole message.';
const TOAST_MS: Record<string, number> = { success: 4000, info: 5000, warning: 6000, error: 8000 };
function fitToast(words: string, inLog: boolean): string {
  if (words.length <= TOAST_MAX) return words;
  const tail = inLog ? TOAST_IN_LOG : '';
  const head = words.slice(0, TOAST_MAX - tail.length - 1);
  const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
  const cut = end > head.length / 2 ? head.slice(0, end + 1) : head.replace(/\s+\S*$/, '') + '\u2026';
  return cut + tail;
}
function toastMs(kind: string, words: string): number {
  return Math.min(30000, Math.max(TOAST_MS[kind] || 5000, 2000 + words.length * 70));
}
function notify(kind: string, text: string, userId?: string, inLog = false) {
  const k = ['success', 'info', 'warning', 'error'].indexOf(kind) >= 0 ? kind : 'info';
  const words = fitToast(String(text || '').trim(), inLog);
  if (!words) return;
  try {
    if (!spindle.toast || typeof spindle.toast[k] !== 'function') return;
    spindle.toast[k](words, userId ? { userId, duration: toastMs(k, words) } : { duration: toastMs(k, words) });
  } catch (_) {}
}

async function listConnections(userId: string | undefined): Promise<{ list: any[]; why?: string }> {
  try {
    const all = await spindle.connections.list(userId);
    const list = (Array.isArray(all) ? all : []).map((c: any) => ({
      id: str(c && c.id, 80),
      name: str(c && c.name, 120),
      model: str(c && c.model, 120),
      provider: str(c && c.provider, 60),
      isDefault: !!(c && c.is_default),
    }));
    return { list };
  } catch (e: any) {
    return { list: [], why: sentence(generationTrouble(e)) };
  }
}

async function listDecisionConnections(userId: string | undefined): Promise<{ list: any[]; state: string; why?: string }> {
  if (!hasDecisions()) return { list: [], state: 'old', why: 'This Lumiverse has no Decision connections for extensions. Update Lumiverse to use them.' };
  try {
    const all = await spindle.decisions.listConnections(userId ? { userId } : undefined);
    const list = (Array.isArray(all) ? all : []).map((c: any) => ({
      id: str(c && c.id, 80),
      name: str(c && c.name, 120),
      model: who(str(c && c.model, 120)),
      provider: str(c && c.provider, 60),
      isDefault: !!(c && c.is_default),
      hasKey: !!(c && c.has_api_key),
    }));
    return { list, state: list.length ? 'ok' : 'none' };
  } catch (e: any) {
    return { list: [], state: 'error', why: sentence(decisionTrouble(e)) };
  }
}

// Requests that read and rewrite the project or video lists, queued per account
// so two tabs cannot lose each other's changes.
const PROJECT_WRITES = new Set(['project_put', 'project_edit', 'project_dup', 'project_drop', 'video_put', 'video_drop', 'restore_files', 'reset']);
const projectTurns = new Map<string, Promise<void>>();
// Lumiverse silently drops panel messages over 4 MB, so long ones come in
// parts, each answered "working". The last assembles them. Unfinished ones are
// dropped after five minutes.
const partsBy = new Map<string, { text: string[]; left: number; at: number }>();
const PARTS_MS = 5 * 60000;
function takePart(p: any, userId: string | undefined): any {
  const now = Date.now();
  for (const [k, v] of partsBy) if (now - v.at > PARTS_MS) partsBy.delete(k);
  const n = Math.floor(Number(p.n));
  const i = Math.floor(Number(p.i));
  if (!(n >= 1) || !(i >= 0 && i < n) || typeof p.text !== 'string') return null;
  const key = String(userId || '') + '\u0001' + str(p.id, 80);
  let one = partsBy.get(key);
  if (!one) partsBy.set(key, (one = { text: [], left: n, at: now }));
  if (one.text[i] === undefined) one.left--;
  one.text[i] = p.text;
  one.at = now;
  if (p.requestId) send(userId, { requestId: str(p.requestId, 80), type: 'working' });
  if (one.left > 0) return null;
  partsBy.delete(key);
  try {
    return JSON.parse(one.text.join(''));
  } catch (e: any) {
    logWarn('a long message from the panel did not arrive whole: ' + String((e && e.message) || e));
    return null;
  }
}
function onPanel(p: any, userId: string | undefined): Promise<void> {
  if (p && p.type === 'part') {
    const whole = takePart(p, userId);
    return whole && whole.type !== 'part' ? onPanel(whole, userId) : Promise.resolve();
  }
  const type = String((p && p.type) || '');
  return PROJECT_WRITES.has(type) ? projectTurn(userId, () => panelRequest(p, userId)) : panelRequest(p, userId);
}
function projectTurn(userId: string | undefined, go: () => Promise<void>): Promise<void> {
  const key = String(userId || '');
  const run = (projectTurns.get(key) || Promise.resolve()).then(go);
  const tail = run.catch(() => undefined);
  projectTurns.set(key, tail);
  void tail.then(() => {
    if (projectTurns.get(key) === tail) projectTurns.delete(key);
  });
  return run;
}
// Director runs by account and request id. A panel whose page was put away asks
// again with the same id and gets the same run, so the Director is not asked
// twice. Kept 15 minutes, 20 at most.
const directAsks = new Map<string, { run: Promise<Script>; at: number }>();
function directAsk(userId: string | undefined, requestId: string, p: any): Promise<Script> {
  const now = Date.now();
  for (const [k, v] of directAsks) if (now - v.at > 15 * 60000) directAsks.delete(k);
  if (!requestId) return direct(userId, p);
  const key = (userId || '') + '\u0001' + requestId;
  const had = directAsks.get(key);
  if (had) return had.run;
  const run = direct(userId, p);
  directAsks.set(key, { run, at: now });
  while (directAsks.size > 20) directAsks.delete(directAsks.keys().next().value as string);
  // A failed run is not kept, so asking again retries.
  run.catch(() => directAsks.delete(key));
  return run;
}
// Which tab took each reply for autoplay, per account, so a reply shown in
// several tabs or devices is paid for once. Keyed by generation, so a
// regeneration is new.
const autoplayClaims = new Map<string, Map<string, { tab: string; at: number }>>();
const CLAIM_KEEP_MS = 30 * 60 * 1000;
const CLAIMS_MAX = 200;
function claimReply(userId: string | undefined, key: string, tab: string): { ok: boolean } {
  const who = String(userId == null ? '' : userId);
  let mine = autoplayClaims.get(who);
  if (!mine) {
    mine = new Map();
    autoplayClaims.set(who, mine);
  }
  const now = Date.now();
  for (const [k, v] of mine) if (now - v.at > CLAIM_KEEP_MS) mine.delete(k);
  const had = mine.get(key);
  if (had && had.tab !== tab) return { ok: false };
  mine.set(key, { tab, at: now });
  while (mine.size > CLAIMS_MAX) mine.delete(mine.keys().next().value as string);
  return { ok: true };
}

// Only 'main' or 'staging' is returned; a failed or slow lookup gives null and
// no notice.
async function lumiverseBranch(): Promise<string | null> {
  let timer: any = null;
  try {
    const got = await Promise.race([
      spindle.version.getBranch(),
      new Promise((done) => {
        timer = setTimeout(() => done(null), 3000);
      }),
    ]);
    return got === 'main' || got === 'staging' ? got : null;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function panelRequest(p: any, userId: string | undefined) {
  if (!p || typeof p !== 'object') return;
  const type = String(p.type || '');
  const requestId = str(p.requestId, 80);
  const answer = (msg: any) => send(userId, Object.assign({ requestId }, msg));
  // "working" is sent every 10 seconds, so the panel waits through a slow
  // Director. A re-set timeout, so only setTimeout is needed.
  let beat: any = null;
  const tick = () => {
    beat = setTimeout(() => {
      answer({ type: 'working' });
      tick();
    }, 10000);
  };
  if (requestId) tick();
  try {
    switch (type) {
      case 'load': {
        // fresh means nothing is saved yet, so no moved default applies to a
        // new install.
        const fresh = !(await readJsonStrict(SETTINGS_FILE, userId));
        const settings = await loadSettings(userId);
        const sounds = await loadSounds(userId);
        const keys = await keyAnswer(userId);
        await readKeptScripts(userId || '', settings);
        const keptIds = Array.from(new Set((scripts[userId || ''] || []).map((x) => x.script.messageId).filter(Boolean)));
        answer(Object.assign({ type: 'state', settings, sounds, fresh, keptIds, builtInPrompt: BUILT_IN_PROMPT, builtInNotes: ASK_NOTES, builtInEngineNotes: ENGINE_NOTES, builtInSkips: BUILT_IN_SKIPS, builtInQuestions: DECISION_QUESTIONS, builtInSceneMoods: BUILT_IN_SCENE_MOODS, version: VERSION, decisions: hasDecisions() }, keys));
        return;
      }
      case 'save': {
        const clean = cleanSettings(p.settings);
        const tab = str(p.tab, 80);
        const base = str(p.base, 40);
        let newer: Settings | null = null;
        const ok = await settingsTurn(userId, async () => {
          // Made over an older copy than the account now has, such as by a
          // phone that was asleep. The panel puts the two together.
          if (base && lastSaver.get(String(userId || '')) !== tab) {
            const now = await loadSettings(userId).catch(() => null);
            if (now && copyMark(now) !== base) newer = now;
          }
          return !newer && (await saveSettings(userId, clean, tab));
        });
        if (newer) {
          answer({ type: 'saved', ok: false, newer: true, settings: newer, tab });
          return;
        }
        // Every page of the account hears this. The others take the settings
        // from it, so a later save there does not undo this one.
        answer({ type: 'saved', ok, settings: clean, tab, why: ok ? '' : writeWhy.get(String(userId || '')) || '' });
        // After a backup being put back, whose pictures arrive before the
        // projects that use them. The settings are read again, since a later
        // save can have added a picture by then.
        if (ok) await projectTurn(userId, async () => dropLeftBgs(await loadSettings(userId), userId, cleanHeld(p.hold))).catch(() => {});
        if (!ok) notify('warning', 'Your Auto Foley settings could not be saved. They will be lost when the page reloads.' + writeSaid(userId), userId);
        return;
      }
      case 'settings_now': {
        answer({ type: 'settings_now', settings: await loadSettings(userId) });
        return;
      }
      case 'direct_stop': {
        // Nothing is answered, since the panel has moved on.
        stopDirecting(userId || '', str(p.tab, 80));
        return;
      }
      case 'direct': {
        const script = await directAsk(userId, requestId, p);
        // The cast goes first, so a new person has a voice before their first
        // line.
        if (script.added.length) answer({ type: 'state_changed', settings: await loadSettings(userId) });
        answer({ type: 'script', script });
        return;
      }
      case 'sound': {
        const got = await soundFor(userId, str(p.description, 200));
        answer(Object.assign({ type: 'sound' }, got));
        if (got.made) answer({ type: 'sounds', sounds: await loadSounds(userId) });
        return;
      }
      case 'sound_kept': {
        // Looks up a library sound only, with nothing searched or made, for
        // opening a saved performance in the Studio.
        const list = await loadSounds(userId);
        const e = matchSound(list, cleanSound(p.description));
        if (!e || e.source === 'link') return answer({ type: 'sound', missing: true });
        try {
          const bytes = await spindle.userStorage.readBinary('sounds/' + e.id, userId);
          return answer({ type: 'sound', base64: toBase64(bytes), mime: e.mime, name: e.name, credit: e.credit });
        } catch (_) {
          return answer({ type: 'sound', missing: true });
        }
      }
      case 'sound_again': {
        const id = str(p.id, 64).replace(/[^a-z0-9_-]/gi, '');
        const list = await loadSounds(userId);
        // Now playing names a sound by description.
        const e = id ? list.find((x) => x.id === id) : matchSound(list, cleanSound(p.description));
        if (!e) return answer({ type: 'sound', error: 'That sound is no longer in the library.' });
        if (e.source !== 'made' && e.source !== 'found') return answer({ type: 'sound', error: 'Only a sound made by ElevenLabs or found on Freesound can be swapped. Upload a new file for one of yours.' });
        const got = await soundFor(userId, e.name, e.id);
        answer(Object.assign({ type: 'sound' }, got));
        answer({ type: 'sounds', sounds: await loadSounds(userId) });
        return;
      }
      case 'sound_play': {
        const id = str(p.id, 64).replace(/[^a-z0-9_-]/gi, '');
        const list = await loadSounds(userId);
        const e = list.find((x) => x.id === id);
        if (!e) return answer({ type: 'sound', error: 'That sound is no longer in the library.' });
        if (e.source === 'link') return answer({ type: 'sound', id: e.id, url: e.url, name: e.name });
        try {
          const bytes = await spindle.userStorage.readBinary('sounds/' + e.id, userId);
          return answer({ type: 'sound', id: e.id, base64: toBase64(bytes), mime: e.mime, name: e.name, credit: e.credit });
        } catch (_) {
          return answer({ type: 'sound', error: 'The file for this sound could not be read.' });
        }
      }
      case 'skip_check': {
        const got = makePatterns(str(p.text, 8000) || BUILT_IN_SKIPS);
        return answer({ type: 'skip_check', bad: got.bad, count: got.list.length });
      }
      case 'claim_reply': {
        const key = str(p.key, 200);
        const tab = str(p.tab, 80);
        if (!key || !tab) return answer({ type: 'claim_reply', ok: true });
        return answer(Object.assign({ type: 'claim_reply' }, claimReply(userId, key, tab)));
      }
      case 'clip_get': {
        const sig = str(p.sig, 40);
        const s = await loadSettings(userId);
        if (!s.keepAudio || !/^[a-z0-9]{6,40}$/.test(sig)) return answer({ type: 'clip', found: false });
        const list = await loadClips(userId);
        const e = list.find((x) => x.sig === sig);
        if (!e) return answer({ type: 'clip', found: false });
        // Only a file the store says is gone leaves the list.
        const read = await readBinaryOrGone('clips/' + sig, userId);
        if (read.failed) return answer({ type: 'clip', found: false });
        const bytes = read.bytes;
        // The list as it is now, since a line can be kept during the read.
        const now = await loadClips(userId);
        if (!bytes) {
          await saveClips(userId, now.filter((x) => x.sig !== sig));
          return answer({ type: 'clip', found: false });
        }
        const kept = now.find((x) => x.sig === sig);
        if (kept) {
          kept.at = Date.now();
          markClip(kept, str(p.of, 80));
          const label = cleanSample(p.sample);
          if (label) kept.sample = label;
          void saveClips(userId, now);
        }
        return answer({ type: 'clip', found: true, base64: toBase64(bytes), mime: e.mime });
      }
      case 'clip_has': {
        // Read from the list alone, so no audio is read.
        const s = await loadSettings(userId);
        const sigs = (Array.isArray(p.sigs) ? p.sigs : []).slice(0, 50).map((x: any) => str(x, 40)).filter((x: string) => /^[a-z0-9]{6,40}$/.test(x));
        if (!s.keepAudio || !sigs.length) return answer({ type: 'clip_has', found: [] });
        const list = await loadClips(userId);
        const kept = new Set(list.map((x) => x.sig));
        // A sample kept by an older version has no label until its person is
        // opened.
        const label = sigs.length === 1 ? cleanSample(p.sample) : undefined;
        const bare = label && list.find((x) => x.sig === sigs[0] && !x.sample);
        if (bare) {
          bare.sample = label;
          void saveClips(userId, list);
        }
        return answer({ type: 'clip_has', found: sigs.filter((x: string) => kept.has(x)) });
      }
      case 'clip_put': {
        const sig = str(p.sig, 40);
        const s = await loadSettings(userId);
        const mime = /^audio\/[a-z0-9.+-]+$/i.test(String(p.mime)) ? String(p.mime) : '';
        const wrong = clipPutWrong(s, sig, mime);
        if (wrong) return answer(wrong);
        return answer(await keepClipBytes(userId, s, sig, mime, fromBase64(str(p.base64, CLIP_PART_BYTES * 2)), str(p.of, 80), cleanSample(p.sample)));
      }
      case 'clip_part': {
        // One part of a long line. The last keeps it and answers as clip_put
        // does.
        const sig = str(p.sig, 40);
        const s = await loadSettings(userId);
        const mime = /^audio\/[a-z0-9.+-]+$/i.test(String(p.mime)) ? String(p.mime) : '';
        const wrong = clipPutWrong(s, sig, mime);
        if (wrong) return answer(wrong);
        const upload = str(p.upload, 40);
        const i = Math.floor(Number(p.i));
        const n = Math.floor(Number(p.n));
        if (!/^[a-z0-9]{6,40}$/i.test(upload) || !(n >= 2 && n <= CLIP_PARTS_MAX) || !(i >= 0 && i < n))
          return answer({ type: 'clip_kept', ok: false, error: 'A line is too long to keep (the most is ' + CLIP_MAX_BYTES / 1048576 + ' MB), so it is made again each time it plays.' });
        const bytes = fromBase64(str(p.base64, CLIP_PART_BYTES * 2));
        if (!bytes.length || bytes.length > CLIP_PART_BYTES) return answer({ type: 'clip_kept', ok: false, error: 'The line could not be kept: a part of it did not arrive whole.' });
        const now = Date.now();
        for (const [k, u] of clipUploads) if (now - u.at > CLIP_UPLOAD_MS) clipUploads.delete(k);
        const who = (userId || '') + ':';
        const key = who + upload + ':' + sig;
        let up = clipUploads.get(key);
        if (!up) {
          if ([...clipUploads.keys()].filter((k) => k.indexOf(who) === 0).length >= CLIP_UPLOADS_PER_ACCOUNT)
            return answer({ type: 'clip_kept', ok: false, error: 'The line could not be kept: too many long lines were being kept at once. It is made again the next time it plays.' });
          up = { parts: new Array(n), got: 0, at: now };
          clipUploads.set(key, up);
        }
        if (up.parts.length !== n) {
          clipUploads.delete(key);
          return answer({ type: 'clip_kept', ok: false, error: 'The line could not be kept: its parts did not match.' });
        }
        if (!up.parts[i]) up.got++;
        up.parts[i] = bytes;
        up.at = now;
        if (up.got < n) return answer({ type: 'clip_part_got', ok: true });
        clipUploads.delete(key);
        const whole = new Uint8Array(up.parts.reduce((t, x) => t + x.length, 0));
        let at = 0;
        for (const x of up.parts) {
          whole.set(x, at);
          at += x.length;
        }
        return answer(await keepClipBytes(userId, s, sig, mime, whole, str(p.of, 80), cleanSample(p.sample)));
      }
      case 'samples_list': {
        const list = (await loadClips(userId)).filter((x) => x.sample).sort((a, b) => b.at - a.at);
        return answer({ type: 'samples_list', list: list.map((x) => Object.assign({ sig: x.sig, at: x.at, bytes: x.bytes }, x.sample)) });
      }
      case 'clip_drop': {
        const sig = str(p.sig, 40);
        const list = await loadClips(userId);
        const gone = list.filter((x) => x.sig === sig);
        if (!gone.length) return answer({ type: 'clip_dropped', ok: true });
        await dropClips(userId, gone);
        const ok = await saveClips(userId, list.filter((x) => x.sig !== sig));
        return answer({ type: 'clip_dropped', ok });
      }
      case 'kept_list': {
        const s = await loadSettings(userId);
        await readKeptScripts(userId || '', s);
        const list = (scripts[userId || ''] || []).slice().reverse().map((x) => {
          const sc = x.script;
          const voice = sc.lines.filter((l) => l.kind === 'speech' || l.kind === 'narration');
          return { key: x.key, messageId: sc.messageId, chatId: sc.chatId || '', author: sc.author, keptAt: sc.keptAt || 0, lines: voice.length, first: str(voice.length ? voice[0].plain : '', 160), how: sc.directed ? 'directed' : sc.fallback ? 'fallback' : 'off', name: x.name || '', folder: x.folder || '' };
        });
        return answer({ type: 'kept_list', list });
      }
      case 'chat_people': {
        // Who was heard in one chat, and whether it had narration, for Everyone
        // else in the floating player.
        const chatId = str(p.chatId, 200);
        const s = await loadSettings(userId);
        await readKeptScripts(userId || '', s);
        const names: string[] = [];
        let narration = false;
        for (const x of scripts[userId || ''] || []) {
          const sc = x.script;
          if (!chatId || String(sc.chatId || '') !== chatId) continue;
          if (sc.author && names.indexOf(sc.author) < 0) names.push(sc.author);
          for (const l of sc.lines) {
            if (l.kind === 'narration') narration = true;
            else if (l.kind === 'speech' && l.speaker && names.indexOf(l.speaker) < 0) names.push(l.speaker);
          }
        }
        // Reads the latest messages as before directing, so the list shows
        // speakers before any reply was read. Speakers not in the cast come
        // back under found.
        const found: string[] = [];
        const texts: any[] = Array.isArray(p.texts) ? p.texts.slice(-60) : [];
        if (texts.length) {
          const skip = s.skipOn ? skipsFor(s.skipPatterns) : { list: [], bad: [] };
          const bound = await boundPairs(userId);
          const add = (n: string) => {
            if (n && names.indexOf(n) < 0) names.push(n);
          };
          for (const t of texts) {
            const raw = str(t && t.text, 40000);
            if (!raw) continue;
            const author = str(t && t.name, 80).trim() || 'Someone';
            const segs = splitSegments(raw, { extra: s.extraThinkTags, bound, skips: skip.list, marks: s.speechMarks, asterisks: s.asterisks, parens: s.parens, quoted: s.quotedText, quotedWords: s.quotedWords, plain: s.plainText, backticks: s.backticks, emojis: s.emojisOn, ownFaces: s.ownFaces, ooc: s.oocRead, boxes: s.boxRead });
            if (segs.some((g) => g.kind === 'narration')) narration = true;
            const scene = readScene(segs, s.cast, author);
            for (const n of Object.values(scene.named)) if (findMember(s.cast, n)) add(n);
            for (const v of Object.values(scene.script)) add(v.name);
            for (const n of scene.inScene) add(n);
            if (s.findSpeakers) for (const n of scene.found) if (found.indexOf(n) < 0 && !findMember(s.cast, n)) found.push(n);
          }
        }
        return answer({ type: 'chat_people', names: names.slice(0, 500), found: found.slice(0, 40), narration });
      }
      case 'kept_edit': {
        // An empty name goes back to the generated one.
        const key = str(p.key, 80);
        const uid = userId || '';
        const s = await loadSettings(userId);
        await readKeptScripts(uid, s);
        const hit = (scripts[uid] || []).find((x) => x.key === key);
        if (!hit) return answer({ type: 'kept_edited', ok: false, error: 'This script is no longer saved.' });
        if (typeof p.name === 'string') {
          const name = str(p.name, 80).trim();
          if (name) hit.name = name;
          else delete hit.name;
        }
        if (typeof p.folder === 'string') {
          const folder = str(p.folder, 40).replace(/[^a-z0-9_-]/gi, '');
          if (folder) hit.folder = folder;
          else delete hit.folder;
        }
        if (p.scenes !== undefined) {
          const sc = cleanSceneHand(p.scenes);
          if (sc) hit.scenes = sc;
          else delete hit.scenes;
        }
        const bad = await saveKeptScripts(uid);
        if (bad) return answer({ type: 'kept_edited', ok: false, error: bad });
        return answer({ type: 'kept_edited', ok: true, name: hit.name || '', folder: hit.folder || '' });
      }
      case 'kept_script': {
        const key = str(p.key, 80);
        // Read first, so after a restart a saved script is not reported gone.
        const s = await loadSettings(userId);
        await readKeptScripts(userId || '', s);
        const hit = (scripts[userId || ''] || []).find((x) => x.key === key);
        return answer({ type: 'kept_script', script: hit ? hit.script : null, scenes: hit && hit.scenes ? hit.scenes : null });
      }
      case 'clips_have': {
        // Only fingerprints are returned, so large checks stay small.
        const want = Array.isArray(p.sigs) ? p.sigs.map((x: any) => str(x, 40)).filter((x: string) => /^[a-z0-9]{6,40}$/.test(x)).slice(0, 400) : [];
        const list = await loadClips(userId);
        const have = new Set(list.map((x) => x.sig));
        return answer({ type: 'clips_have', have: want.filter((x: string) => have.has(x)) });
      }
      case 'kept_drop': {
        const key = str(p.key, 80);
        const uid = userId || '';
        const s = await loadSettings(userId);
        await readKeptScripts(uid, s);
        const read = await readKeptScripts(uid, s);
        if (!read && s.keepAudio) return answer({ type: 'kept_dropped', ok: false, error: 'Your saved scripts could not be read from your account, so nothing was deleted. Try again.' });
        scripts[uid] = (scripts[uid] || []).filter((x) => x.key !== key);
        const bad = await saveKeptScripts(uid);
        if (bad) return answer({ type: 'kept_dropped', ok: false, error: bad });
        const sigs = new Set(Array.isArray(p.sigs) ? p.sigs.map((x: any) => str(x, 40)) : []);
        const now = Date.now();
        for (const [k, at] of scriptsDropped) if (now - at > DROPPED_MS) scriptsDropped.delete(k);
        scriptsDropped.set(uid + ':' + key, now);
        // A line another saved script plays stays. With no script left in Saved
        // audio, nothing there can play what is kept, so all of it goes.
        const left = new Set(scripts[uid].filter((x) => x.script.lines.some((l) => l.kind === 'speech' || l.kind === 'narration')).map((x) => x.key));
        const list = await loadClips(userId);
        const gone = list.filter((x) => !left.size || ((sigs.has(x.sig) || (x.of || []).indexOf(key) >= 0) && !(x.of || []).some((k) => left.has(k))));
        if (gone.length) {
          await dropClips(userId, gone);
          await saveClips(userId, list.filter((x) => gone.indexOf(x) < 0));
        }
        return answer({ type: 'kept_dropped', ok: true, clips: gone.length });
      }
      case 'video_bg_get': {
        const id = backId(p.id);
        // An unreadable file is reported, so the panel asks again instead of
        // assuming no picture.
        try {
          return answer({ type: 'video_bg', id, picture: await readVideoBgStrict(id, userId) });
        } catch (e: any) {
          return answer({ type: 'video_bg', id, error: String((e && e.message) || e) });
        }
      }
      case 'video_bg_put': {
        const id = backId(p.id);
        const picture = cleanVideoBg(p.picture);
        if (p.picture && !picture) return answer({ type: 'video_bg', id, ok: false, picture: '', error: 'That picture is too large to keep. Pick a smaller one.' });
        const ok = picture ? await writeJson(bgFile(id), { picture }, userId) : await dropVideoBg(id, userId);
        // The old single file goes once main has its own, so it is never read
        // again.
        if (ok && picture && id === 'main') {
          const old = await readJson(VIDEO_BG_FILE, userId);
          if (old && old.picture) await writeJson(VIDEO_BG_FILE, { picture: '' }, userId);
        }
        if (ok && picture) {
          const index = await bgIndex(userId);
          if (index.indexOf(id) < 0) await keepBgIndex(index.concat([id]), userId);
        }
        return answer({ type: 'video_bg', id, ok, picture: ok ? picture : '', error: ok ? '' : 'The picture could not be saved to your account.' });
      }
      case 'mood_pic_get': {
        const member = memberId(p.member);
        const feeling = moodId(p.feeling);
        if (!member || !feeling) return answer({ type: 'mood_pic', member, feeling, picture: '' });
        try {
          const v = await readJsonStrict(moodPicFile(member, feeling), userId, 'A picture for the mood ' + feeling + ' could not be read from your account.');
          return answer({ type: 'mood_pic', member, feeling, picture: cleanPicture(v && v.picture) });
        } catch (e: any) {
          return answer({ type: 'mood_pic', member, feeling, error: String((e && e.message) || e) });
        }
      }
      case 'mood_pic_put': {
        const member = memberId(p.member);
        const feeling = moodId(p.feeling);
        if (!member || !feeling) return answer({ type: 'mood_pic', ok: false, error: 'That is not a person and a mood Auto Foley knows.' });
        const picture = cleanPicture(p.picture);
        if (p.picture && !picture) return answer({ type: 'mood_pic', ok: false, member, feeling, error: 'That picture is too large to keep. Pick a smaller one.' });
        const ok = await writeJson(moodPicFile(member, feeling), { picture }, userId);
        return answer({ type: 'mood_pic', ok, member, feeling, picture: ok ? picture : '', error: ok ? '' : 'The picture could not be saved to your account.' });
      }
      case 'mark_pic_get': {
        const id = backId(p.id);
        try {
          const v = await readJsonStrict(markFile(id), userId, 'A watermark picture could not be read from your account.');
          return answer({ type: 'mark_pic', id, picture: cleanVideoBg(v && v.picture) });
        } catch (e: any) {
          return answer({ type: 'mark_pic', id, error: String((e && e.message) || e) });
        }
      }
      case 'mark_pic_put': {
        const id = backId(p.id);
        const picture = cleanVideoBg(p.picture);
        if (p.picture && !picture) return answer({ type: 'mark_pic', id, ok: false, error: 'That picture is too large to keep. Pick a smaller one.' });
        let ok = true;
        if (picture) {
          ok = await writeJson(markFile(id), { picture }, userId);
          const index = await markIndex(userId);
          if (ok && index.indexOf(id) < 0) await writeJson(MARK_INDEX_FILE, index.concat([id]), userId);
        } else ok = await dropMarkPic(id, userId);
        return answer({ type: 'mark_pic', id, ok, error: ok ? '' : 'The picture could not be saved to your account.' });
      }
      case 'sticker_get': {
        const id = backId(p.id);
        try {
          const v = await readJsonStrict(stickerFile(id), userId, 'A sticker\u2019s picture could not be read from your account.');
          return answer({ type: 'sticker', id, picture: cleanVideoBg(v && v.picture) });
        } catch (e: any) {
          return answer({ type: 'sticker', id, error: String((e && e.message) || e) });
        }
      }
      case 'sticker_put': {
        // Empty deletes it.
        const id = backId(p.id);
        const picture = cleanVideoBg(p.picture);
        if (p.picture && !picture) return answer({ type: 'sticker', id, ok: false, error: 'That picture is too large to keep. Pick a smaller one.' });
        let ok = true;
        if (picture) {
          const index = await stickerIndex(userId);
          ok = await writeJson(stickerFile(id), { picture }, userId);
          if (ok && index.indexOf(id) < 0) ok = await writeJson(STICKER_INDEX_FILE, index.concat([id]), userId);
        } else ok = await dropSticker(id, userId);
        return answer({ type: 'sticker', id, ok, error: ok ? '' : 'The sticker could not be saved to your account.' });
      }
      case 'project_list': {
        const s = await loadSettings(userId);
        return answer({ type: 'projects', ok: true, list: await projectIndex(userId), folders: s.projectFolders });
      }
      case 'project_get': {
        const id = projectId(p.id);
        const v = await readJsonStrict(projectFile(id), userId, 'This project could not be read from your account. Nothing was changed.');
        if (!v) return answer({ type: 'project', ok: false, error: 'This project is no longer saved.' });
        return answer({ type: 'project', ok: true, id, project: Object.assign(cleanProject(v), { name: str(v.name, 80) }) });
      }
      case 'project_put': {
        const list = await projectIndex(userId);
        let id = projectId(p.id);
        const name = str(p.name, 80).trim() || 'A project';
        if (!id || !list.some((x) => x.id === id)) {
          id = newProjectId(list);
        }
        const body = cleanProject(p.project);
        if (!(await writeJson(projectFile(id), Object.assign({ id, name }, body), userId))) return answer({ type: 'project_saved', ok: false, error: 'The project could not be saved to your account.' + writeSaid(userId) });
        const was = list.find((x) => x.id === id);
        const entry: ProjectEntry = {
          id, name: was ? was.name : name, folder: typeof p.folder === 'string' ? str(p.folder, 40).replace(/[^a-z0-9_-]/gi, '') : was ? was.folder : '', at: Date.now(), keptKey: body.keptKey,
          backs: (body.look.videoBacks || []).map((b: any) => b.id), marks: (body.look.videoMarks || []).map((m: any) => m.id),
          stickers: (body.look.videoStickers || []).map((k: any) => k.id),
        };
        const next = list.filter((x) => x.id !== id).concat([entry]);
        if (!(await writeJson(PROJECT_INDEX, next, userId))) return answer({ type: 'project_saved', ok: false, error: 'The list of projects could not be saved to your account.' + writeSaid(userId) });
        return answer({ type: 'project_saved', ok: true, id, list: next });
      }
      case 'project_edit': {
        const list = await projectIndex(userId);
        const e = list.find((x) => x.id === projectId(p.id));
        if (!e) return answer({ type: 'project_edited', ok: false, error: 'This project is no longer saved.' });
        if (typeof p.name === 'string' && str(p.name, 80).trim()) e.name = str(p.name, 80).trim();
        if (typeof p.folder === 'string') e.folder = str(p.folder, 40).replace(/[^a-z0-9_-]/gi, '');
        const ok = await writeJson(PROJECT_INDEX, list, userId);
        return answer({ type: 'project_edited', ok, list, error: ok ? '' : 'The change could not be saved to your account.' + writeSaid(userId) });
      }
      case 'project_dup': {
        const list = await projectIndex(userId);
        const e = list.find((x) => x.id === projectId(p.id));
        if (!e) return answer({ type: 'project_duped', ok: false, error: 'This project is no longer saved.' });
        const v = await readJsonStrict(projectFile(e.id), userId, 'This project could not be read from your account. Nothing was changed.');
        if (!v) return answer({ type: 'project_duped', ok: false, error: 'This project is no longer saved.' });
        const id = newProjectId(list);
        const name = (e.name + ' copy').slice(0, 80);
        if (!(await writeJson(projectFile(id), Object.assign({}, v, { id, name }), userId))) return answer({ type: 'project_duped', ok: false, error: 'The copy could not be saved to your account.' + writeSaid(userId) });
        const next = list.concat([Object.assign({}, e, { id, name, at: Date.now() })]);
        const ok = await writeJson(PROJECT_INDEX, next, userId);
        return answer({ type: 'project_duped', ok, id, list: next, error: ok ? '' : 'The list of projects could not be saved to your account.' + writeSaid(userId) });
      }
      case 'project_drop': {
        const list = await projectIndex(userId);
        const id = projectId(p.id);
        try {
          await spindle.userStorage.delete(projectFile(id), userId);
        } catch (_) {}
        const next = list.filter((x) => x.id !== id);
        const ok = await writeJson(PROJECT_INDEX, next, userId);
        return answer({ type: 'project_dropped', ok, list: next, error: ok ? '' : 'The project could not be deleted from your account.' + writeSaid(userId) });
      }
      case 'video_list':
        return answer({ type: 'videos', ok: true, list: await videoIndex(userId) });
      case 'video_get': {
        const id = projectId(p.id);
        const v = await readJsonStrict(videoFile(id), userId, 'This video could not be read from your account. Nothing was changed.');
        if (!v) return answer({ type: 'video', ok: false, error: 'The record of this video is no longer saved.' });
        return answer({ type: 'video', ok: true, id, video: Object.assign(cleanProject(v), { file: str(v.file, 160) }) });
      }
      case 'video_put': {
        // A failed list read throws, so nothing is written over it.
        const list = await videoIndex(userId);
        const id = newVideoId(list);
        const file = str(p.file, 160).trim() || 'A video';
        const body = cleanProject(p.video);
        const rec = Object.assign({ id, file }, body);
        if (!(await writeJson(videoFile(id), rec, userId))) return answer({ type: 'video_saved', ok: false, error: 'The record of this video could not be saved to your account.' + writeSaid(userId) });
        const entry: VideoEntry = {
          id, at: Date.now(), file, keptKey: body.keptKey,
          backs: (body.look.videoBacks || []).map((b: any) => b.id), marks: (body.look.videoMarks || []).map((m: any) => m.id),
          stickers: (body.look.videoStickers || []).map((k: any) => k.id),
        };
        const next = [entry].concat(list);
        if (!(await writeJson(VIDEO_INDEX, next, userId))) {
          try {
            await spindle.userStorage.delete(videoFile(id), userId);
          } catch (_) {}
          return answer({ type: 'video_saved', ok: false, error: 'The list of videos you made could not be saved to your account.' + writeSaid(userId) });
        }
        return answer({ type: 'video_saved', ok: true, id, list: next });
      }
      case 'video_drop': {
        const list = await videoIndex(userId);
        const id = projectId(p.id);
        try {
          await spindle.userStorage.delete(videoFile(id), userId);
        } catch (_) {}
        const next = list.filter((x) => x.id !== id);
        const ok = await writeJson(VIDEO_INDEX, next, userId);
        return answer({ type: 'video_dropped', ok, list: next, error: ok ? '' : 'The video could not be taken off the list on your account.' });
      }
      case 'font_list':
        return answer({ type: 'fonts', ok: true, list: await loadFonts(userId) });
      case 'font_upload': {
        const bytes = fromBase64(str(p.base64, MAX_FONT_BYTES * 2));
        const list = await loadFonts(userId);
        const no = (error: string) => answer({ type: 'font_saved', ok: false, list, error });
        if (!bytes.length) return no('That file is empty.');
        if (bytes.length > MAX_FONT_BYTES) return no('That font is larger than 3 MB, which is too large to keep. Use a smaller file, such as a WOFF2.');
        if (!fontKind(bytes)) return no('That file is not a font Auto Foley can use. Use a TTF, OTF, WOFF or WOFF2 file.');
        const entry: FontEntry = {
          id: 'f' + newId().replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 30),
          name: str(p.name, 120).replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 60) || 'My font',
          bytes: bytes.length,
        };
        try {
          await spindle.userStorage.writeBinary('fonts/' + entry.id, bytes, userId);
        } catch (e: any) {
          return no('The font could not be saved to your account: ' + String((e && e.message) || e));
        }
        const next = list.concat([entry]);
        const ok = await writeJson(FONTS_FILE, next, userId);
        if (!ok) {
          try {
            await spindle.userStorage.delete('fonts/' + entry.id, userId);
          } catch (_) {}
          return no('The font could not be saved to your account.');
        }
        return answer({ type: 'font_saved', ok: true, font: entry, list: next });
      }
      case 'backup_files': {
        // A full backup of the pictures, fonts and projects the setup file
        // lacks. Never keys, saved audio or scripts.
        try {
          const s = await loadSettings(userId);
          // Project folders go too, so restored projects land in them.
          const out: any = { backgrounds: {}, marks: {}, stickers: {}, moods: {}, fonts: [], projects: [], folders: s.projectFolders };
          const bgIds = (await bgIndex(userId)).concat(s.videoBacks.map((b) => b.id));
          for (const id of bgIds.filter((x, i) => bgIds.indexOf(x) === i)) {
            const pic = await readVideoBgStrict(id, userId);
            if (pic) out.backgrounds[id] = pic;
          }
          for (const id of await markIndex(userId)) {
            const v = await readJsonStrict(markFile(id), userId, 'A watermark picture could not be read from your account.');
            if (v && v.picture) out.marks[id] = v.picture;
          }
          for (const id of await stickerIndex(userId)) {
            const v = await readJsonStrict(stickerFile(id), userId, 'A sticker could not be read from your account.');
            const pic = cleanVideoBg(v && v.picture);
            if (pic) out.stickers[id] = pic;
          }
          for (const m of [...s.cast, ...s.castRemoved])
            for (const f of (m as any).moodPics || []) {
              const v = await readJsonStrict(moodPicFile(String(m.id), f), userId, 'A mood picture could not be read from your account.');
              if (v && v.picture) out.moods[String(m.id) + ':' + f] = v.picture;
            }
          for (const f of await loadFonts(userId)) {
            const bytes = await spindle.userStorage.readBinary('fonts/' + f.id, userId);
            if (bytes && bytes.length) out.fonts.push({ id: f.id, name: f.name, base64: toBase64(bytes) });
          }
          for (const e of await projectIndex(userId)) {
            const v = await readJsonStrict(projectFile(e.id), userId, 'A project could not be read from your account.');
            if (v) out.projects.push({ entry: e, body: v });
          }
          return answer({ type: 'backup_files', ok: true, files: out });
        } catch (e: any) {
          // A partial backup would look whole, so any failed read fails it.
          const why = e instanceof ReadFailed ? e.message : 'Your pictures, fonts and projects could not be read from your account: ' + String((e && e.message) || e);
          return answer({ type: 'backup_files', ok: false, error: 'The full backup was not made. ' + why + ' Try again in a moment.' });
        }
      }
      case 'restore_files': {
        // Restores a full backup. Existing files are skipped and counted.
        const f = p.files && typeof p.files === 'object' ? p.files : {};
        const done: Record<string, number> = {};
        const skip: Record<string, number> = {};
        const add = (o: Record<string, number>, k: string) => (o[k] = (o[k] || 0) + 1);
        // Unreadable files are never overwritten, only counted.
        const unread: Record<string, number> = {};
        const there = async (read: () => Promise<boolean>, kind: string): Promise<boolean | null> => {
          try {
            return await read();
          } catch (e: any) {
            if (!(e instanceof ReadFailed)) throw e;
            add(unread, kind);
            return null;
          }
        };
        try {
          for (const [rawId, pic] of Object.entries(f.backgrounds || {})) {
            const id = backId(rawId);
            const had = await there(async () => !!(await readVideoBgStrict(id, userId)), 'backgrounds');
            if (had === null) continue;
            if (had) {
              add(skip, 'backgrounds');
              continue;
            }
            const clean = cleanVideoBg(pic);
            if (!clean || !(await writeJson(bgFile(id), { picture: clean }, userId))) {
              add(skip, 'backgrounds');
              continue;
            }
            const index = await bgIndex(userId);
            if (index.indexOf(id) < 0) await keepBgIndex(index.concat([id]), userId);
            add(done, 'backgrounds');
          }
          for (const [kind, file, indexFile, indexOf] of [
            ['marks', markFile, MARK_INDEX_FILE, markIndex],
            ['stickers', stickerFile, STICKER_INDEX_FILE, stickerIndex],
          ] as const) {
            for (const [rawId, pic] of Object.entries((f as any)[kind] || {})) {
              const id = backId(rawId);
              const had = await there(async () => {
                const v = await readJsonStrict(file(id), userId);
                return !!(v && v.picture);
              }, kind);
              if (had === null) continue;
              const clean = cleanVideoBg(pic);
              if (had || !clean || !(await writeJson(file(id), { picture: clean }, userId))) {
                add(skip, kind);
                continue;
              }
              const index = await indexOf(userId);
              if (index.indexOf(id) < 0) await writeJson(indexFile, index.concat([id]), userId);
              add(done, kind);
            }
          }
          for (const [key, pic] of Object.entries(f.moods || {})) {
            const [member, feeling] = String(key).split(':');
            if (!memberId(member) || !moodId(feeling)) { add(skip, 'moods'); continue; }
            const had = await there(async () => {
              const v = await readJsonStrict(moodPicFile(memberId(member), moodId(feeling)), userId);
              return !!(v && v.picture);
            }, 'moods');
            if (had === null) continue;
            const clean = cleanPicture(pic);
            if (had || !clean || !(await writeJson(moodPicFile(memberId(member), moodId(feeling)), { picture: clean }, userId))) add(skip, 'moods');
            else add(done, 'moods');
          }
          let fonts = await loadFonts(userId);
          for (const ft of Array.isArray(f.fonts) ? f.fonts : []) {
            const id = str(ft && ft.id, 40).replace(/[^a-z0-9]/gi, '');
            const bytes = fromBase64(String((ft && ft.base64) || ''));
            if (!id || fonts.some((x) => x.id === id) || !fontKind(bytes) || bytes.length > MAX_FONT_BYTES) {
              add(skip, 'fonts');
              continue;
            }
            try {
              await spindle.userStorage.writeBinary('fonts/' + id, bytes, userId);
            } catch (_) {
              add(skip, 'fonts');
              continue;
            }
            fonts = fonts.concat([{ id, name: str(ft.name, 60).trim() || 'My font', bytes: bytes.length }]);
            await writeJson(FONTS_FILE, fonts, userId);
            add(done, 'fonts');
          }
          let list = await projectIndex(userId);
          for (const pj of Array.isArray(f.projects) ? f.projects : []) {
            const id = projectId(pj && pj.entry && pj.entry.id);
            if (!id || list.some((x) => x.id === id) || !pj.body) {
              add(skip, 'projects');
              continue;
            }
            const body = cleanProject(pj.body);
            const name = str(pj.entry.name, 80).trim() || 'A project';
            if (!(await writeJson(projectFile(id), Object.assign({ id, name }, body), userId))) {
              add(skip, 'projects');
              continue;
            }
            const e = Object.assign({}, pj.entry, { id, name, folder: str(pj.entry.folder, 40).replace(/[^a-z0-9_-]/gi, ''), at: Number(pj.entry.at) || Date.now(), keptKey: body.keptKey, backs: (body.look.videoBacks || []).map((b: any) => b.id), marks: (body.look.videoMarks || []).map((m: any) => m.id), stickers: (body.look.videoStickers || []).map((k: any) => k.id) });
            list = list.concat([e]);
            await writeJson(PROJECT_INDEX, list, userId);
            add(done, 'projects');
          }
          return answer({ type: 'restored_files', ok: true, done, skip, unread });
        } catch (e: any) {
          return answer({ type: 'restored_files', ok: false, done, skip, unread, error: 'Some files could not be put back on your account: ' + String((e && e.message) || e) });
        }
      }
      case 'font_get': {
        const id = str(p.id, 40).replace(/[^a-z0-9]/gi, '');
        const list = await loadFonts(userId);
        if (!list.some((x) => x.id === id)) return answer({ type: 'font_data', ok: false, id, error: 'That font is no longer kept. It may have been taken out.' });
        try {
          const bytes = await spindle.userStorage.readBinary('fonts/' + id, userId);
          if (!bytes || !bytes.length) return answer({ type: 'font_data', ok: false, id, error: 'The font file is missing from your account.' });
          return answer({ type: 'font_data', ok: true, id, base64: toBase64(bytes) });
        } catch (e: any) {
          return answer({ type: 'font_data', ok: false, id, error: 'The font could not be read from your account: ' + String((e && e.message) || e) });
        }
      }
      case 'font_delete': {
        const id = str(p.id, 40).replace(/[^a-z0-9]/gi, '');
        const list = await loadFonts(userId);
        const next = list.filter((x) => x.id !== id);
        const ok = await writeJson(FONTS_FILE, next, userId);
        if (ok) {
          try {
            await spindle.userStorage.delete('fonts/' + id, userId);
          } catch (_) {}
        }
        return answer({ type: 'fonts', ok, list: ok ? next : list, error: ok ? '' : 'The font could not be taken out of your account.' });
      }
      case 'clips_state': {
        const list = await loadClips(userId);
        return answer({ type: 'clips_state', count: list.length, bytes: list.reduce((n, x) => n + x.bytes, 0) });
      }
      case 'clips_clear': {
        const list = await loadClips(userId);
        await dropClips(userId, list);
        const clipsOk = await saveClips(userId, []);
        const scriptsOk = await clearKeptScripts(userId || '');
        const ok = clipsOk && scriptsOk;
        const error = ok ? '' : !clipsOk ? 'The kept audio could not all be cleared.' : 'The kept audio was cleared, but the saved scripts could not be cleared from your account.';
        return answer({ type: 'clips_state', ok, count: 0, bytes: 0, error });
      }
      case 'sound_upload': {
        const bytes = fromBase64(str(p.base64, MAX_UPLOAD_BYTES * 2));
        const mime = /^audio\/[a-z0-9.+-]+$/i.test(String(p.mime)) ? String(p.mime) : '';
        if (!mime) return answer({ type: 'uploaded', ok: false, error: 'That file is not a sound Auto Foley can play. Use MP3, WAV, OGG or M4A.' });
        if (!bytes.length) return answer({ type: 'uploaded', ok: false, error: 'That file is empty.' });
        if (bytes.length > MAX_UPLOAD_BYTES) return answer({ type: 'uploaded', ok: false, error: 'That file is larger than 3 MB. Use a shorter or smaller clip.' });
        const entry: SoundEntry = {
          id: 'u' + newId(),
          name: str(p.name, 160).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_-]+/g, ' ').trim() || 'My sound',
          triggers: Array.isArray(p.triggers) ? p.triggers.map((t: any) => str(t, 40).trim().toLowerCase()).filter(Boolean) : [],
          source: 'upload',
          mime,
          bytes: bytes.length,
          added: Date.now(),
          uses: 0,
        };
        try {
          await spindle.userStorage.writeBinary('sounds/' + entry.id, bytes, userId);
        } catch (e: any) {
          return answer({ type: 'uploaded', ok: false, error: 'The sound could not be saved: ' + String((e && e.message) || e) });
        }
        const ok = (await changeSounds(userId, (l) => {
          l.push(entry);
        })).ok;
        answer({ type: 'uploaded', ok, error: ok ? '' : 'The sound was saved, but the library list could not be updated.' });
        answer({ type: 'sounds', sounds: await loadSounds(userId) });
        return;
      }
      case 'ambience_for': {
        const got = await ambienceFor(userId, str(p.scene, 120));
        answer(Object.assign({ type: 'ambience' }, got));
        return;
      }
      case 'music_for': {
        const skip = Array.isArray(p.skip) ? p.skip.map((x: any) => str(x, 64)).slice(0, 50) : [];
        const got = await musicFor(userId, str(p.mood, 30).trim().toLowerCase(), skip);
        answer(Object.assign({ type: 'music' }, got));
        return;
      }
      case 'sound_edit': {
        const known = typeof p.mood === 'string' && sceneMoodsOf(await loadSettings(userId)).some((m) => m.id === p.mood);
        const { ok, list } = await changeSounds(userId, (l) => {
          const e = l.find((x) => x.id === str(p.id, 64));
          if (!e) return false;
          if (typeof p.name === 'string') e.name = str(p.name, 160).trim() || e.name;
          if (Array.isArray(p.triggers)) e.triggers = p.triggers.map((t: any) => str(t, 40).trim().toLowerCase()).filter(Boolean);
          // '' makes a track or background a sound effect again. LOOP_PICK
          // makes it a background sound.
          if (typeof p.mood === 'string') {
            if (known) e.mood = p.mood;
            else delete e.mood;
            if (p.mood === LOOP_PICK) e.loop = true;
            else delete e.loop;
          }
        });
        answer({ type: 'sounds', ok, sounds: list, error: ok ? '' : 'The change to this sound could not be saved to your account.' });
        return;
      }
      case 'sound_link': {
        // A link sound stores only the address, and the browser plays it from
        // there.
        const url = cleanLink(p.url);
        if (!url) return answer({ type: 'uploaded', ok: false, error: 'That does not look like a link. It has to start with http:// or https://.' });
        // The name from the link. A broken escape such as a lone %C3 keeps it
        // as written.
        const tail = url.split(/[?#]/)[0].split('/').pop() || '';
        let file = tail;
        try { file = decodeURIComponent(tail); } catch { /* kept as written */ }
        const fromUrl = file.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_-]+/g, ' ').trim();
        const entry: SoundEntry = {
          id: 'l' + newId(),
          name: str(p.name, 160).trim() || fromUrl.slice(0, 160) || 'A linked sound',
          triggers: Array.isArray(p.triggers) ? p.triggers.map((t: any) => str(t, 40).trim().toLowerCase()).filter(Boolean) : [],
          source: 'link',
          mime: 'audio/mpeg',
          bytes: 0,
          added: Date.now(),
          uses: 0,
          url,
        };
        const ok = (await changeSounds(userId, (l) => {
          l.push(entry);
        })).ok;
        answer({ type: 'uploaded', ok, error: ok ? '' : 'The link could not be saved to the library.' });
        answer({ type: 'sounds', sounds: await loadSounds(userId) });
        return;
      }
      case 'sound_delete': {
        let gone: SoundEntry | null = null;
        const { ok, list } = await changeSounds(userId, (l) => {
          const at = l.findIndex((x) => x.id === str(p.id, 64));
          if (at < 0) return false;
          gone = l.splice(at, 1)[0];
        });
        if (ok && gone && (gone as SoundEntry).source !== 'link') {
          try {
            await spindle.userStorage.delete('sounds/' + (gone as SoundEntry).id, userId);
          } catch (_) {}
        }
        answer({ type: 'sounds', ok, sounds: list, error: ok ? '' : 'The sound could not be removed from your library.' });
        return;
      }
      // "which" picks ElevenLabs or Freesound. Each key is kept in the enclave
      // and only sent to its own host.
      case 'key_save': {
        const fs = p.which === 'freesound';
        const key = cleanKey(p.key);
        if (!key) return answer({ type: 'key', which: fs ? 'freesound' : 'eleven', hasKey: false, text: 'That does not look like a' + (fs ? ' Freesound' : 'n ElevenLabs') + ' key. Paste it again, with no spaces or line breaks.' });
        try {
          await spindle.enclave.put(fs ? FS_KEY_NAME : KEY_NAME, key, userId);
        } catch (e: any) {
          return answer({ type: 'key', which: fs ? 'freesound' : 'eleven', hasKey: false, text: 'The key could not be saved: ' + String((e && e.message) || e) });
        }
        const t = fs ? await testFreesound(userId) : await testKey(userId);
        answer({ type: 'key', which: fs ? 'freesound' : 'eleven', hasKey: true, ok: t.ok, text: t.text });
        return;
      }
      case 'key_forget': {
        const fs = p.which === 'freesound';
        try {
          await spindle.enclave.delete(fs ? FS_KEY_NAME : KEY_NAME, userId);
        } catch (e: any) {
          return answer({ type: 'key', which: fs ? 'freesound' : 'eleven', hasKey: true, text: 'The key could not be removed: ' + String((e && e.message) || e) });
        }
        answer({ type: 'key', which: fs ? 'freesound' : 'eleven', hasKey: false, text: 'The key is removed.' });
        return;
      }
      case 'key_test': {
        const fs = p.which === 'freesound';
        const t = fs ? await testFreesound(userId) : await testKey(userId);
        answer({ type: 'key', which: fs ? 'freesound' : 'eleven', hasKey: t.text !== 'No key is saved.', ok: t.ok, text: t.text });
        return;
      }
      case 'list_connections': {
        answer(Object.assign({ type: 'connections' }, await listConnections(userId)));
        return;
      }
      case 'lumiverse_branch': {
        answer({ type: 'lumiverse_branch', branch: await lumiverseBranch() });
        return;
      }
      case 'list_decision_connections': {
        answer(Object.assign({ type: 'decision_connections' }, await listDecisionConnections(userId)));
        return;
      }
      case 'check_director': {
        const s = await loadSettings(userId);
        try {
          const req: any = {
            messages: [{ role: 'user', content: 'Reply with the single word OK.' }],
            reasoning: { source: 'off' },
          };
          if (s.directorConnection) req.connection_id = s.directorConnection;
          if (userId) req.userId = userId;
          // The Director's wait, so a check never hangs.
          let secs = s.timeoutSecs || 120;
          if (s.waitFit) secs = fitWait(secs, (await connInfo(userId, s.directorConnection)).url, 'none').secs;
          const res = await withTimeout(req, secs);
          const got = res && typeof res.content === 'string' ? res.content.trim() : '';
          answer({ type: 'check', part: 'director', ok: !!got, text: got ? 'The Director answered.' : 'The Director sent back nothing.' });
        } catch (e: any) {
          answer({ type: 'check', part: 'director', ok: false, text: 'The Director could not be asked: ' + generationTrouble(e) + '.' });
        }
        return;
      }
      case 'check_decisions': {
        const d = await listDecisionConnections(userId);
        const s = await loadSettings(userId);
        let ok = false;
        let text = '';
        if (d.state === 'old' || d.state === 'error') text = d.why || 'Decision connections could not be read.';
        else if (!d.list.length) text = 'There are no Decision connections. Set one up under Decision models in Lumiverse\'s Connections panel.';
        else {
          const c = s.decisionConnection ? d.list.find((x) => x.id === s.decisionConnection) : d.list.find((x) => x.isDefault);
          if (!c) text = s.decisionConnection ? 'The Decision connection picked is gone. Pick another one in the Director tab.' : 'None of your Decision connections is the default. Pick one in the Director tab.';
          else if (!c.hasKey) text = 'The Decision connection "' + c.name + '" has no key saved.';
          else {
            ok = true;
            text = 'The Decision connection "' + c.name + '" (' + c.model + ') is ready.';
          }
        }
        answer({ type: 'check', part: 'decisions', ok, text });
        return;
      }
      case 'cbx_info': {
        const s = await loadSettings(userId);
        const base = p.url !== undefined ? cleanServer(p.url) : s.chatterboxUrl;
        if (p.url !== undefined && String(p.url || '').trim() && !base) return answer({ type: 'cbx', ok: false, model: '', voices: [], why: 'That does not look like a server address. It looks like http://localhost:8004.' });
        answer(Object.assign({ type: 'cbx' }, await chatterboxInfo(base)));
        return;
      }
      case 'fish_tags': {
        answer(Object.assign({ type: 'fish_tags' }, await fishTags(Array.isArray(p.ids) ? p.ids : [])));
        return;
      }
      case 'fish_gone': {
        answer(Object.assign({ type: 'fish_gone' }, await fishGone(Array.isArray(p.ids) ? p.ids : [])));
        return;
      }
      case 'cbx_speak': {
        const s = await loadSettings(userId);
        answer(Object.assign({ type: 'cbx_audio' }, await chatterboxSpeak(s.chatterboxUrl, p)));
        return;
      }
      case 'reset_check': {
        // Parts already at defaults, so Start again can leave them out.
        const parts: string[] = Array.isArray(p.parts) ? p.parts.filter((x: any) => RESET_PARTS.indexOf(x) >= 0) : [];
        const s = await loadSettings(userId);
        const fresh = cleanSettings({});
        const NOT = ['cast', 'castRemoved', 'groups', 'moodList', 'prompt', 'promptRole', 'engineNoteRole', 'askNoteRole', 'promptPlace', 'engineNotePlace', 'askNotePlace', 'askNotes', 'engineNotes', 'decisionQuestions', 'exportParts', 'importParts', 'resetParts', 'guideSeen', 'studioTourSeen', 'lessonMarks', 'builtInSeen', 'movedSeen', 'stagingSeen', 'templatesSeen', 'chatsOff', 'projectFolders'];
        const strip = (x: any) => {
          const o: any = {};
          for (const k of Object.keys(x).sort()) if (NOT.indexOf(k) < 0) o[k] = x[k];
          return JSON.stringify(o);
        };
        const empty = (o: any) => !o || !Object.keys(o).length;
        const already: string[] = [];
        // An unreadable part counts as not at defaults, so it is still cleared.
        for (const part of parts) {
          let same = false;
          try {
            if (part === 'settings') {
              same = strip(s) === strip(fresh) && !(await anyVideoBg(s, userId)) && !(await loadFonts(userId)).length && !(await markIndex(userId)).length && !(await stickerIndex(userId)).length && !(await projectIndex(userId)).length && !(await videoIndex(userId)).length && !s.projectFolders.length;
            }
            else if (part === 'prompt')
              same = !s.prompt && !s.directorPresets.length && empty(s.askNotes) && empty(s.engineNotes) && empty(s.decisionQuestions) &&
                s.promptRole === fresh.promptRole && s.engineNoteRole === fresh.engineNoteRole && s.askNoteRole === fresh.askNoteRole && s.promptPlace === fresh.promptPlace && s.engineNotePlace === fresh.engineNotePlace && s.askNotePlace === fresh.askNotePlace;
            else if (part === 'cast') same = JSON.stringify(s.cast) === JSON.stringify(fresh.cast) && !s.castRemoved.length && !(s.groups || []).length && !(s.moodList || []).length;
            else if (part === 'chats') same = !(s.chatsOff || []).length;
            else if (part === 'sounds') same = !(await loadSounds(userId)).length;
            else if (part === 'audio') {
              const kept = await readJsonStrict(SCRIPTS_FILE, userId);
              same = !(await loadClips(userId)).length && !(Array.isArray(kept) && kept.length);
            } else if (part === 'key') same = (await keyState(userId, KEY_NAME)) === 'no' && (await keyState(userId, FS_KEY_NAME)) === 'no';
          } catch (_) {
            same = false;
          }
          if (same) already.push(part);
        }
        answer({ type: 'reset_check', already });
        return;
      }
      case 'reset': {
        // Resets each chosen part. With all chosen, everything kept for the
        // account is gone.
        const parts: string[] = Array.isArray(p.parts) ? p.parts.filter((x: any) => RESET_PARTS.indexOf(x) >= 0) : [];
        const s = await loadSettings(userId);
        const fresh = cleanSettings({});
        // Every needed list is read before changing anything, so a failed read
        // can truly say "Nothing was changed". The library is always read,
        // since the answer carries it.
        const fontList = parts.indexOf('settings') >= 0 ? await loadFonts(userId) : [];
        const soundList = await loadSounds(userId);
        const clipList = parts.indexOf('audio') >= 0 ? await loadClips(userId) : [];
        let soundsCleared = false;
        // Pictures are found from the settings' backgrounds, so they go before
        // settings are reset.
        let bgsOk = true;
        if (parts.indexOf('settings') >= 0) {
          // Projects go with settings, so their pictures can go.
          try {
            for (const e of await projectIndex(userId)) {
              try {
                await spindle.userStorage.delete(projectFile(e.id), userId);
              } catch (_) {}
            }
            await writeJson(PROJECT_INDEX, [], userId);
            // Videos made hold looks, so they go too.
            for (const e of await videoIndex(userId)) {
              try {
                await spindle.userStorage.delete(videoFile(e.id), userId);
              } catch (_) {}
            }
            await writeJson(VIDEO_INDEX, [], userId);
          } catch (_) {
            bgsOk = false;
          }
          bgsOk = (await dropVideoBgs(s, userId)) && (await dropMarkPics(s, userId)) && (await dropStickers(s, userId)) && bgsOk;
        }
        if (parts.indexOf('settings') >= 0) {
          const keep = { cast: s.cast, castRemoved: s.castRemoved, groups: s.groups, moodList: s.moodList, prompt: s.prompt, promptRole: s.promptRole, engineNoteRole: s.engineNoteRole, askNoteRole: s.askNoteRole, promptPlace: s.promptPlace, engineNotePlace: s.engineNotePlace, askNotePlace: s.askNotePlace, askNotes: s.askNotes, engineNotes: s.engineNotes, decisionQuestions: s.decisionQuestions, directorPresets: s.directorPresets, directorPreset: s.directorPreset, exportParts: s.exportParts, importParts: s.importParts, resetParts: s.resetParts, builtInSeen: s.builtInSeen, movedSeen: s.movedSeen, chatsOff: s.chatsOff };
          Object.assign(s, fresh, keep);
        }
        if (parts.indexOf('prompt') >= 0) {
          s.prompt = '';
          s.askNotes = {};
          s.engineNotes = {};
          s.decisionQuestions = {};
          s.promptRole = 'system';
          s.engineNoteRole = 'rules';
          s.askNoteRole = 'user';
          s.promptPlace = 'first';
          s.engineNotePlace = 'after_prompt';
          s.askNotePlace = 'last';
          s.directorPresets = [];
          s.directorPreset = '';
        }
        if (parts.indexOf('cast') >= 0) {
          for (const m of [...s.cast, ...s.castRemoved])
            for (const f of m.moodPics || []) {
              try {
                await spindle.userStorage.delete(moodPicFile(memberId(m.id), f), userId);
              } catch (_) {}
            }
          s.cast = fresh.cast;
          s.castRemoved = [];
          s.groups = [];
          s.moodList = [];
        }
        if (parts.indexOf('chats') >= 0) s.chatsOff = [];
        let ok = await settingsTurn(userId, () => saveSettings(userId, s));
        const settingsSaved = ok;
        if (parts.indexOf('settings') >= 0) {
          ok = bgsOk && ok;
          for (const f of fontList) {
            try {
              await spindle.userStorage.delete('fonts/' + f.id, userId);
            } catch (_) {}
          }
          if (fontList.length) ok = (await writeJson(FONTS_FILE, [], userId)) && ok;
        }
        if (parts.indexOf('sounds') >= 0) {
          for (const e of soundList) {
            try {
              await spindle.userStorage.delete('sounds/' + e.id, userId);
            } catch (_) {}
          }
          soundsCleared = await soundTurn(userId, () => saveSounds(userId, []));
          ok = soundsCleared && ok;
        }
        if (parts.indexOf('audio') >= 0) {
          await dropClips(userId, clipList);
          ok = (await saveClips(userId, [])) && ok;
          // Saved scripts go only with Saved audio.
          ok = (await clearKeptScripts(userId || '')) && ok;
        }
        if (parts.indexOf('key') >= 0) {
          for (const name of [KEY_NAME, FS_KEY_NAME]) {
            try {
              if ((await keyState(userId, name)) !== 'no') await spindle.enclave.delete(name, userId);
            } catch (_) {
              ok = false;
            }
          }
        }
        // Things have changed, so a failed read now sends what was written.
        // Unsaved settings are not sent, and the panel keeps its own.
        let settings: Settings | undefined = settingsSaved ? cleanSettings(s) : undefined;
        try {
          settings = await loadSettings(userId);
        } catch (_) {}
        let sounds = soundsCleared ? [] : soundList;
        try {
          sounds = await loadSounds(userId);
        } catch (_) {}
        answer(Object.assign({ type: 'reset', ok, error: ok ? '' : 'Some of it could not be reset. The rest was.', settings, sounds }, await keyAnswer(userId)));
        return;
      }
      case 'notify': {
        notify(str(p.kind, 10), String(p.text == null ? '' : p.text), userId, true);
        return;
      }
      case 'close_drawer': {
        // Lumiverse's drawer sits above the Studio, so it is closed.
        let ok = false;
        try {
          if (spindle.ui && typeof (spindle.ui as any).closeDrawer === 'function') {
            await (spindle.ui as any).closeDrawer({ userId });
            ok = true;
          } else logWarn('this Lumiverse cannot close the drawer for an extension, so the Studio may open under it');
        } catch (e: any) {
          logWarn('could not close the drawer for the Studio: ' + String((e && e.message) || 'no reason given'));
        }
        answer({ type: 'close_drawer', ok });
        return;
      }
      default:
        return;
    }
  } catch (e: any) {
    logWarn('panel request ' + type + ' failed: ' + String((e && e.message) || e));
    if (e instanceof ReadFailed) answer({ type: 'failed', of: type, readFailed: true, error: e.message, why: e.why });
    else answer({ type: 'failed', of: type, error: 'Something went wrong in Auto Foley\'s backend: ' + String((e && e.message) || e) });
  } finally {
    if (beat) clearTimeout(beat);
    beat = null;
  }
}

try {
  // The promise is returned so a caller can wait. panelRequest catches its
  // errors, so this never rejects.
  spindle.onFrontendMessage((payload: any, userId?: string) => onPanel(payload, userId));
} catch (e: any) {
  logWarn('could not listen to the panel: ' + String((e && e.message) || e));
}

// Permission changes are passed to open panels so notices update.
try {
  const perms: any = (spindle as any).permissions;
  if (perms && typeof perms.onChanged === 'function')
    perms.onChanged((d: any) => {
      const list = Array.isArray(d && d.allGranted) ? d.allGranted.map((x: any) => str(x, 40)) : [];
      send(undefined, { type: 'permissions', granted: list });
    });
} catch (e: any) {
  logWarn('could not listen for permission changes: ' + String((e && e.message) || e));
}

// Tells open panels the backend started, so they resend what they await.
try {
  spindle.sendToFrontend({ type: 'backend_ready' });
} catch (_) {}

try {
  spindle.log.info('Auto Foley ' + VERSION + ' loaded.');
} catch (_) {}
