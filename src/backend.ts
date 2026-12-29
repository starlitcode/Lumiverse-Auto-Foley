// Auto Foley, the backend.
//
// The backend is the part that thinks. It keeps each account's settings, asks
// the Decision model who says each quoted line, asks the Director (a second
// model) for voice tags and sounds, checks that the Director changed no words,
// and makes or finds sound effects. The panel in the browser is the part that
// plays: it reads the message, sends it here, and plays the script that comes
// back through the reader's TTS connections in Lumiverse.
//
// One backend process can serve every account on a server, so everything that
// belongs to a person is kept per user id, in spindle.userStorage, and every
// reply goes back addressed to that user.

declare const spindle: any;
declare function setTimeout(fn: () => void, ms: number): any;
declare function clearTimeout(handle: any): void;

const VERSION = '1.39.0';

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

type Strength = 'subtle' | 'natural' | 'dramatic';
type NarrationMode = 'read' | 'sounds' | 'skip';
type SoundStyle = 'voice' | 'effects' | 'both';
type CastKind = 'narrator' | 'character' | 'persona' | 'npc';
// 'found' is someone the text itself named as speaking, found on this device.
type AddedBy = 'you' | 'chat' | 'ai' | 'found';

interface CastMember {
  id: string;
  name: string;
  // The name the panel and the players show. The Director keeps using the
  // name, which is how lines are matched to people.
  display?: string;
  kind: CastKind;
  addedBy: AddedBy;
  // Other names this person is called by in the story, one per entry.
  aliases: string[];
  // An ElevenLabs voice and model picked before voices were kept for each
  // connection. Read as the pick on an ElevenLabs connection.
  voice: string;
  voiceName: string;
  model: string;
  // The TTS connection this person speaks through. Empty uses Auto Foley's.
  connection: string;
  // Their voice and model on each connection, by connection id.
  voices: Record<string, { voice: string; voiceName: string; voiceGender?: string; model: string }>;
  // A voice for each mood on a connection, by connection id, then by the
  // mood's id. A line in that mood is said in it.
  moodVoices: Record<string, Record<string, { voice: string; voiceName: string }>>;
  // The group they are in on the Cast tab. Empty is none.
  group: string;
  // A small picture made on the reader's device, as a data address. Empty
  // shows the first letter of the name.
  picture: string;
  // The moods this person has a picture of their own for, by the mood's id.
  // Each picture is kept in a file of its own, by the person's id and the
  // mood's id.
  moodPics: string[];
  // Whether the Studio's videos show their picture and mood pictures.
  videoPic: boolean;
  // The engine settings below, before they were kept for each connection.
  // A connection the person has no settings for yet uses these, so nothing
  // set before is lost.
  stability: number;
  similarity: number;
  style: number;
  speed: number;
  // More settings for the person's engine, sent only to the engine that
  // takes each one. PARAM_SPEC says which keys there are.
  params: Record<string, number | string | boolean>;
  // Their engine settings on each connection, by connection id, so a change
  // made for one engine leaves the others as they were.
  tunes: Record<string, Tune>;
  // How this person speaks, for the Director, such as "gets quieter instead of louder when angry".
  note: string;
  // How words are said in their lines, one pair on each line. Only the
  // panel reads it, just before a line is spoken. The Director never gets it.
  sayAs: string;
  // What Hear a sample says in their voice. Empty uses the built-in line.
  // Only the panel reads it. The Director never gets it.
  sample: string;
  // female, male or unknown. Used to pick a voice for someone the AI added.
  gender: string;
  muted: boolean;
}

// A shape in a background of the reader's own design. x and y are where
// its middle is, as a share of the frame's width and height, so it stays in
// the frame in every shape of video. w and h are in pixels of a 1080-pixel
// frame, so it keeps its own shape. rot is in degrees. clear is how
// see-through it is, in percent. text is the words of a text box.
interface VideoShapeDef {
  id: string;
  kind: (typeof SHAPE_KINDS)[number];
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  fill: string;
  // A gradient, none, linear or radial, from fill through each stop, spread
  // evenly. dir is a linear gradient's direction.
  grad: 'none' | 'linear' | 'radial';
  stops: string[];
  dir: string;
  clear: number;
  text: string;
  // A star's points and how deep they are, a polygon's sides, the side a
  // speech bubble's tail points to, and a ring's thickness in percent.
  points: number;
  depth: number;
  sides: number;
  tail: 'down' | 'up' | 'left' | 'right';
  thick: number;
  // An outline's color and thickness, and mirroring.
  line: string;
  lineW: number;
  flipX: boolean;
  flipY: boolean;
  // A face's eye color, or a rose's curl, and pink cheeks on a face.
  ink: string;
  blush: boolean;
  // A locked shape stays where it is.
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
// One background. A picture is kept in a file of its own, by the
// background's id. dim and blur are for a picture, color for a color, and
// shapes for a design. use says which scenes it is for: match is scenes with
// one of its moods or place words, and hand is only scenes it is picked for
// by hand. The background picked in the settings is used for every scene
// nothing else is for, whatever its use says.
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
  // The times of day and the weather it is for, by STORY_CUE_IDS. Left out
  // when there are none.
  cues?: string[];
}

interface Settings {
  enabled: boolean;
  // The reader's TTS connection in Lumiverse. Empty uses the one picked in
  // Lumiverse's Voice settings.
  ttsConnection: string;
  autoplay: boolean;
  prepareAhead: boolean;
  readOwnMessages: boolean;
  narration: NarrationMode;
  // Narration paragraphs that follow each other are read as one take.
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
  // The Director.
  directorOn: boolean;
  directorConnection: string;
  // A second Director, asked when the first sends back no script it can use.
  // Empty asks the default connection.
  backupOn: boolean;
  backupConnection: string;
  // The second Director's own samplers, used while backupOwnSamplers is on.
  // Off, it is sent the Director's.
  backupOwnSamplers: boolean;
  backupSamplers: Record<string, number | ''>;
  strength: Strength;
  tagsOn: boolean;
  breathsOn: boolean;
  // Tags and notes with "whisper" or "barely" in them stay in.
  whispersOn: boolean;
  soundsOn: boolean;
  // How sounds are made. "voice": a [sound of ...] tag inside a spoken line,
  // which Eleven v3 and v4 perform with the line. "effects": separate clips,
  // from the library, Freesound or ElevenLabs. "both": the Director chooses.
  soundStyle: SoundStyle;
  intimateOn: boolean;
  findSpeakers: boolean;
  bigMoments: boolean;
  prompt: string;
  // The Decision model.
  decisionsOn: boolean;
  decisionConnection: string;
  // How sure the Decision model must be, in percent, before its answer is
  // used: a speaker it picks, or a line it finds likely to be a sound.
  decisionSure: number;
  // In a reply, a line goes to one of the reader's own characters, a
  // persona, only at this or higher, unless the text names them.
  decisionSureOwn: number;
  // Sounds.
  makeSounds: boolean;
  // Where a sound the library does not have comes from: Freesound first and
  // then ElevenLabs, or only one of them.
  soundFrom: 'both' | 'freesound' | 'eleven';
  // Which Freesound licenses may be used: all three, the two that allow any
  // use, or Creative Commons 0 only.
  freesoundLicense: 'any' | 'free' | 'cc0';
  // Scene music: off by default. The Director picks a mood for the scene,
  // and a track for that mood plays quietly under it.
  musicOn: boolean;
  // How loud the music is, from 0 to 1.
  musicVolume: number;
  // The music is turned down while someone speaks.
  musicDip: boolean;
  // Where music comes from: the tracks in your library only, or your
  // library first and then Freesound.
  musicFrom: 'library' | 'both';
  // The fewest seconds a mood plays before the music may change to another.
  musicGap: number;
  // Background sound: off by default. A loop for the place the Director
  // names at the start of each scene plays under the voices.
  ambienceOn: boolean;
  // How loud it is, from 0 to 1.
  ambienceVolume: number;
  // It is turned down while someone speaks.
  ambienceDip: boolean;
  // Where a loop comes from: your library only, or your library first and
  // then Freesound.
  ambienceFrom: 'library' | 'both';
  // Pronunciations for everyone, one pair on each line, such as "Ysmere =
  // Iz-meer". Only the panel reads it, just before a line is spoken.
  sayAs: string;
  soundSeconds: number;
  // The Director's model settings, named and sent the way Auto Refine sends
  // its own: thinking, the samplers typed in, and how long to wait.
  thinkingMode: string;
  thinkingEffort: string;
  samplers: Record<string, number | ''>;
  timeoutSecs: number;
  // Fit the wait to the model: timeoutSecs is stretched for a model on your
  // own computer or network, and for more thinking. Off, it is used as it is.
  waitFit: boolean;
  // The Director's prices, per million tokens, from the reader. 0 shows no
  // cost worked out from them.
  costIn: number;
  costOut: number;
  // The voice service's price per million characters, from the reader.
  voicePrice: number;
  // How many times to wait and ask again when a provider is busy.
  rateWaits: number;
  // A note sent with an ask made again, saying what went wrong with the last
  // answer, and the reader's own text for each note.
  askNote: boolean;
  askNotes: Record<string, string>;
  // The reader's saved Director prompts, each with its notes, questions,
  // patterns and where each is sent, and a connection to load with it. The
  // one picked last is named in directorPreset.
  directorPresets: DirectorPreset[];
  directorPreset: string;
  // A second connection to ask when the Director still refuses or fails.
  // The look and the floating player, which follow the account like every
  // The audience: a cheer after a performance, for the AI's characters, for
  // you, or both, and when.
  applauseOn: boolean;
  applauseForAi: boolean;
  applauseForUser: boolean;
  applauseWhen: string;
  applauseSound: string;
  applauseSeconds: number;
  applauseVolume: number;
  // Entries in the Extras menu of the message box.
  extrasMenu: boolean;
  // The Studio tab. What goes into kept audio and video: sound effects, a
  // pause between parts in seconds, the volumes as heard, and evened-out
  // loudness. Audio is saved as one file or a ZIP of parts.
  studioSounds: boolean;
  // Keep the scene music in the Studio's audio and video.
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
  // How a video looks. Names also go in the title and in the name of every
  // file saved. Sizes are in percent or in pixels of a 1080-pixel frame, and
  // times in seconds. Colors are #rrggbb, empty for the built-in one.
  videoShape: 'wide' | 'tall' | 'square';
  // A built-in font, or own: and the id of a font of the reader's own.
  videoFont: string;
  videoSize: number;
  videoInk: string;
  // The color of sound captions in a video. Empty uses the words' color.
  videoCaptionInk: string;
  videoWords: 'light' | 'appear' | 'fade' | 'blur' | 'all';
  videoPlace: 'middle' | 'lower';
  videoQuotes: boolean;
  videoNames: boolean;
  videoPics: boolean;
  videoPicShape: 'circle' | 'rounded' | 'square' | 'arch';
  videoPicSize: number;
  videoNameColor: 'kind' | 'words';
  // The font of the names: one of the fonts, or empty for the words' font.
  videoNameFont: string;
  // The size of the names, in percent, apart from the words' size.
  videoNameSize: number;
  // Whether a ring is drawn around each picture, and how thick it is, in
  // pixels of a 1080-pixel frame.
  videoPicRing: boolean;
  videoPicRingWidth: number;
  // Whether a picture background moves slowly across each scene.
  videoPicMove: boolean;
  // Whether two people who take turns in a scene are shown side by side.
  videoTwo: boolean;
  // Whether a person's picture for the mood of the line is used.
  videoMoodPics: boolean;
  // The reader's own list of moods for pictures, each with its own id, name
  // and the words that pick it. Empty is the built-in list.
  moodList: { id: string; name: string; words: string[] }[];
  // The reader's own list of scene moods, for scene music and backgrounds.
  // Empty while it is the built-in one.
  sceneMoodList: SceneMood[];
  // The animation picked for each place in the video, by its id, with a
  // length and delay of its own. A place not listed keeps its default.
  videoAnims: Record<string, { id: string; secs: number; delay: number }>;
  // Show effects that flash: off by default, and asked about first.
  videoFlashOn: boolean;
  // The line under the title, and its color. Empty color is the title's.
  videoByline: string;
  videoBylineInk: string;
  // The title's own color (empty is the words'), its fill, and what is
  // drawn with it: a line under it, lines at its sides, lines above and
  // below, a box behind it, a frame around it, or nothing.
  videoTitleInk: string;
  videoTitleFill: 'solid' | 'linear' | 'radial';
  videoTitleStops: string[];
  videoTitleDir: string;
  videoTitleStyle: 'line' | 'sides' | 'both' | 'box' | 'frame' | 'none';
  // Where the title sits on the frame, and the side it lines up on.
  videoTitlePlace: 'top' | 'middle' | 'bottom';
  videoTitleAlign: 'left' | 'center' | 'right';
  // How far the title, the words and the pictures are moved from their
  // place, in percent of the frame's width (X) and height (Y).
  videoTitleX: number;
  videoTitleY: number;
  videoWordsX: number;
  videoWordsY: number;
  videoPicX: number;
  videoPicY: number;
  // The fill of the ring around each picture: the person's color alone, or
  // a gradient from it.
  videoRingFill: 'solid' | 'linear' | 'radial';
  videoRingStops: string[];
  videoRingDir: string;
  // Its font (empty is the words'), fill, and shadow, as for the words.
  videoBylineFont: string;
  videoBylineFill: 'solid' | 'linear' | 'radial';
  videoBylineStops: string[];
  videoBylineDir: string;
  videoBylineShadow: boolean;
  videoBylineShadowInk: string;
  videoBylineShadowDark: number;
  videoBylineShadowSoft: number;
  videoBylineShadowFar: number;
  // Up to 5 watermarks: text, a picture kept in a file of its own by the
  // watermark's id, or both; where, how big in pixels of a 1080-pixel
  // frame, how strong in percent, and when.
  videoMarks: VideoMark[];
  videoStickers: VideoSticker[];
  // The fill of the words, the names and the sound captions: one color, or a
  // linear or radial gradient from their color through each stop. dir is a
  // linear gradient's direction.
  videoWordFill: 'solid' | 'linear' | 'radial';
  videoWordStops: string[];
  videoWordDir: string;
  videoNameFill: 'solid' | 'linear' | 'radial';
  videoNameStops: string[];
  videoNameDir: string;
  videoCapFill: 'solid' | 'linear' | 'radial';
  videoCapStops: string[];
  videoCapDir: string;
  // The shadows behind the words and behind the names in a video: on or
  // off, a color (empty is black), how dark in percent, how soft and how
  // far below, in pixels of a 1080-pixel frame.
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
  // The floating player's shadow. Empty color and the starting darkness and
  // softness use the theme's own shadow.
  mpShadow: boolean;
  mpShadowInk: string;
  mpShadowDark: number;
  mpShadowSoft: number;
  // The backgrounds, each with an id, and the id of the one used for the
  // whole video. The panel edits one, the one picked.
  videoBacks: VideoBack[];
  videoBackPick: string;
  // How dark the edges of the frame are made, in percent. 0 is none.
  videoEdges: number;
  // Their color, as #rrggbb. Empty is black.
  videoEdgeColor: string;
  videoMove: string;
  videoMoveSecs: number;
  videoTitleOn: boolean;
  videoTitleText: string;
  videoFadeIn: number;
  videoFadeOut: number;
  // What shows around the opening and the ending: the background, a
  // darker shade of it, or black.
  videoOpenFrom: 'back' | 'shade' | 'black';
  videoEndTo: 'back' | 'shade' | 'black';
  videoCaptions: boolean;
  // Notes shown over the video: the words, when they show, and where.
  videoNotes: { text: string; when: 'all' | 'start' | 'end' | 'from'; from: number; secs: number; place: 'top' | 'bottom' }[];
  // Folders in Saved audio, and how it is sorted.
  savedFolders: { id: string; name: string; open: boolean }[];
  projectFolders: { id: string; name: string; open: boolean }[];
  savedSort: 'new' | 'old' | 'az';
  // Video looks saved under a name in the Studio, each the video settings
  // it holds.
  videoLooks: { id: string; name: string; look: Record<string, any> }[];
  // Words hidden in kept video and audio: covered on screen, and bleeped.
  censorOn: boolean;
  censorWords: string;
  censorCover: 'bar' | 'blur' | 'pixels';
  censorBleep: boolean;
  // The word being spoken is lit in the message in the chat.
  chatHighlight: boolean;
  // While a message plays, the chat scrolls to keep the lit word in view,
  // until the reader scrolls it by hand.
  followWord: boolean;
  expressionsFollow: boolean;
  // The color of the lit word, as #rrggbb, and how strong it is, from 10 to
  // 80 per cent. Empty uses the theme's accent.
  wordColor: string;
  // A color of the reader's own for each kind of part, or empty for the
  // built-in one.
  colorNarrator: string;
  colorCharacter: string;
  colorPersona: string;
  colorNpc: string;
  colorSound: string;
  colorTag: string;
  wordStrength: number;
  // The player under a message: its accent, its background and its words, as
  // #rrggbb. Empty uses the theme's own.
  playerAccent: string;
  playerBack: string;
  playerInk: string;
  // The address of a Chatterbox-TTS-Server Auto Foley talks to itself, with
  // no Lumiverse connection between, so its own settings can be sent.
  chatterboxUrl: string;
  panelPattern: string;
  studioPattern: string;
  studioPatternStrength: number;
  boxSolid: number;
  widgetOn: boolean;
  widgetSize: number;
  pauseKeyOn: boolean;
  pauseKey: string;
  // How many more times to ask the Director when its answer cannot be used.
  retryDirector: number;
  // A button on every message, and one in the chat's own row of buttons.
  messageButton: boolean;
  barButton: boolean;
  // A small player under each message performed.
  messagePlayer: boolean;
  // The Start here guide on the Stage tab has been read.
  guideSeen: boolean;
  // The tour the Studio shows the first time it opens has been closed.
  studioTourSeen: boolean;
  // The best quiz mark of each Studio lesson, by the lesson's id.
  lessonMarks: Record<string, { right: number; of: number }>;
  // Which parts the export, the import and Start again cover.
  exportParts: string[];
  importParts: string[];
  resetParts: string[];
  // The chats Auto Foley is switched off in, by chat id. A temporary chat is
  // never kept here, since its id is never seen again.
  chatsOff: string[];
  // Seconds to wait before a new reply plays by itself.
  autoplayDelay: number;
  // More tag names that hold thinking, one per entry, such as "musing".
  extraThinkTags: string[];
  // Leave out trackers, status blocks and other text not meant to be heard.
  skipOn: boolean;
  // Send emojis in a line to the voice service. Off, they are left out.
  emojisOn: boolean;
  // The reader's own faces, one on each line: a face alone is left out,
  // and "face = words" is read as the words. They come before the
  // built-in faces, whether emojisOn is on or off.
  ownFaces: string;
  // The patterns for it, one per line. Empty uses the built-in ones.
  skipPatterns: string;
  // Which quote marks open speech: auto, or single quotes too.
  speechMarks: string;
  // Text between *asterisks*: read as narration, read as the speaker's
  // thoughts in their own voice, or left out.
  asterisks: string;
  // Text in (parentheses): read as narration, read as the speaker's
  // thoughts in their own voice, or left out.
  parens: string;
  // Text in quote marks: read as speech, read as narration, or left out.
  quotedText: string;
  // A few quoted words inside a sentence of narration are read with the
  // narration, while quoted text is read as speech.
  quotedWords: boolean;
  // Text with no marks around it: read as narration, read as speech, or
  // left out.
  plainText: string;
  // Text in `backticks` or a ``` block: left out, read as narration, or
  // read as speech in the speaker's own voice.
  backticks: string;
  // Lumiverse's out-of-character notes, such as <lumiaooc name="Wisp">:
  // read in the named person's own voice, read as narration, or left out.
  oocRead: string;
  // Words in a box drawn with HTML in the middle of the story, such as a
  // note, a letter or a sign: read as narration, read as speech in a
  // character's own voice, or left out.
  boxRead: string;
  // The engine a connection runs, by connection id, when it is said outright
  // rather than found from the connection.
  engines: Record<string, string>;
  elevenFormats: Record<string, string>;
  // A model typed in for a connection, by connection id, for a model
  // Lumiverse does not list. It is used in place of the connection's model.
  connModels: Record<string, string>;
  // The engine a typed model runs, when its name does not say, by the
  // connection's provider and the model, such as "fish_audio s9-pro".
  modelRuns: Record<string, string>;
  // The reader's own wording of the note sent with each engine, by engine id.
  engineNotes: Record<string, string>;
  // How much made audio to keep in the account, in MB. 0 keeps none.
  keepAudio: number;
  // The kinds of Log line switched off, by kind. Every kind shows by default.
  logShow: Record<string, boolean>;
  // What this account has been told about: a mark of the built-in prompt,
  // notes and patterns it last saw, and the moved defaults it answered.
  builtInSeen: string;
  movedSeen: string;
  stagingSeen: boolean;
  templatesSeen: string;
  // Who the Director's prompt is sent as: system, user or assistant.
  promptRole: string;
  // Where the note for the engine goes: inside the rules, or as its own
  // message from system, user or assistant.
  engineNoteRole: string;
  // Who a note sent with an ask made again is from.
  askNoteRole: string;
  // Where each goes in the request. The prompt: first, or after the message.
  // The engine note, when it is a message of its own: after the prompt,
  // before it, or after the message. The note sent with an ask made again:
  // last, before the message, or first.
  promptPlace: string;
  engineNotePlace: string;
  askNotePlace: string;
  // The reader's own wording of the Decision model's questions, by name.
  decisionQuestions: Record<string, string>;
  // Leave out a sound the text around it does not show.
  soundCheck: boolean;
  cast: CastMember[];
  // Groups that sort the cast on the Cast tab. Only for the panel: they
  // change nothing about how anyone sounds.
  groups: CastGroup[];
  // How the Cast tab lists people: by kind, A to Z, Z to A, by voice type,
  // or in the cast's own order, which dragging someone switches to.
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
  groups: [],
  castSort: 'kind',
};

const NARRATOR_ID = 'narrator';

function narrator(): CastMember {
  return {
    id: NARRATOR_ID,
    name: 'Narrator',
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

// A color code as #rrggbb, or empty for anything else, which uses the theme.
// A map of colors by key: each key cleaned, each color a six-digit hex
// code, at most max of them.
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

// A font choice: a built-in one, or own: and the id of an uploaded font.
const FONT_IDS = ['book', 'clean', 'type', 'round', 'theme'];
function fontChoice(v: any, dflt: string): string {
  const t = String(v == null ? '' : v);
  return FONT_IDS.indexOf(t) >= 0 || /^own:[a-z0-9]{1,40}$/.test(t) ? t : dflt;
}

// A sticker: a picture of the reader's own, placed on the video. Its
// picture is in a file of its own, by its id.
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

// A gradient's colors after its first: 1 to 5 of them, so 2 to 6 in all.
const GRAD_DIRS = ['down', 'right', 'diag', 'diag2'] as const;
function cleanStops(v: any, dflt: string, max = 5): string[] {
  const out = (Array.isArray(v) ? v : []).map((c: any) => hexColor(c)).filter(Boolean).slice(0, max);
  return out.length ? out : [dflt];
}

// At most 12 backgrounds, and 40 shapes in each.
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
    // Empty is the kind's own color, which the panel draws.
    fill: hexColor(v.fill),
    // A shape saved with one second color, before there were stops, keeps it.
    grad: pick(v.grad, ['none', 'linear', 'radial'] as const, hexColor(v.fill2) ? 'linear' : 'none'),
    // Stripes take up to seven colors, like a flag.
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
// The backgrounds and the one picked. Settings saved before there was a
// list have one background in four settings of their own, which become the
// first entry, with the id main.
// The times of day and the weather a background can be for, the same as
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
      // A mood's id, from the reader's list of scene moods. One no longer in
      // the list matches nothing, so it is harmless.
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

// A mood's id: a few letters and digits. The built-in moods' ids are the
// names they started with, such as happy. The reader's own list of moods,
// moodList, is empty while it is the built-in one, which the panel holds.
const moodId = (v: any) => str(v, 24).toLowerCase().replace(/[^a-z0-9-]/g, '');
// The reader's own scene moods, each with a name no other has,
// so the Director can name it.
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
// Animations: the places they are used, each held to the shape the panel
// draws. An id is a built-in's.
const ANIM_PLACE_IDS = ['open', 'end', 'between', 'scene', 'sceneBack', 'pics', 'lines', 'words', 'title', 'captions', 'marks'];
// The built-in animations, by id, the same as the panel's list. A place
// that names any other, such as one saved by an older build, keeps its
// default.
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
    // A flashing effect's strength and speed.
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


// A picture is kept only as a small image in a data address, at most 60 KB.
function cleanPicture(v: any): string {
  const t = typeof v === 'string' ? v : '';
  return t.length <= 60000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : '';
}

// A person's voice on each connection. Kept for at most 20 connections.
// A person's engine settings on one connection.
interface Tune {
  stability: number;
  similarity: number;
  style: number;
  speed: number;
  params: Record<string, number | string | boolean>;
}
// A person's engine settings for each connection, by connection id.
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

// A person's voice for each mood, by connection id and then mood id. A
// mood with no voice is left out.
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

// The more settings a person can have, by key: its type, and its range or
// length. The panel has the same list and shows each one only for the engines
// that take it.
// The most Acting notes can hold. The panel's box has the same limit and
// counts it, so nothing is cut after it is typed.
const NOTE_MAX = 1000;
// The most a person's Sample line can hold. The panel's box has the same
// limit and counts it.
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
  // Fish Audio's, with the ranges the panel holds them to. Volume is in dB
  // on Fish Audio and a multiplier on Cartesia, so it takes the wider range.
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

// A server address: http or https, a host, and an optional port and path,
// with no slash at the end. An address pasted with /v1, as an OpenAI-style
// connection takes it, has the /v1 taken off.
function cleanServer(v: any): string {
  const t = str(v, 200).trim().replace(/\/+$/, '').replace(/\/v1$/i, '');
  return /^https?:\/\/[a-z0-9.\-\[\]:]+(\/[\w.\-\/]*)?$/i.test(t) ? t : '';
}

function cleanMember(m: any): CastMember | null {
  if (!m || typeof m !== 'object') return null;
  const name = str(m.name, 80).trim();
  // A name can be erased and left empty until a new one is typed. The
  // person is kept by their id.
  if (!name && !str(m.id, 64)) return null;
  const base = narrator();
  return {
    id: str(m.id, 64) || newId(),
    name: name,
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
    // Fish Audio and Chatterbox take 0.5 to 2. ElevenLabs takes 0.7 to 1.2,
    // and the panel keeps its slider in that range for an ElevenLabs voice.
    speed: num(m.speed, 0.5, 2, base.speed),
    params: cleanParams(m.params),
    tunes: cleanTunes(m.tunes),
    note: str(m.note, NOTE_MAX),
    sayAs: str(m.sayAs, Infinity),
    sample: str(m.sample, SAMPLE_MAX),
    gender: pick(m.gender, ['female', 'male', 'nonbinary', 'unknown'] as const, 'unknown'),
    muted: bool(m.muted, false),
  };
}

// Settings from storage or from the panel are input, not a promise. Every
// field is checked and anything missing takes its default, so a file written
// by an older version, or edited by hand, still loads.
// The parts a file can carry, and the parts Start again can put back. A file
// never carries the sound library or the key: the library is made of audio
// files, and a key belongs in Lumiverse's secure storage, not in a file.
const TRANSFER_PARTS = ['settings', 'prompt', 'cast', 'chats', 'files'];

// How much thinking the Director asks for. "inherit" sends nothing, so the
// connection's own setting is used.
const EFFORTS = ['auto', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;

function reasoningFor(s: Settings): any {
  if (s.thinkingMode === 'off') return { source: 'off' };
  if (s.thinkingMode === 'custom') return { source: 'custom', effort: s.thinkingEffort };
  return null;
}

// The samplers that reach the request, the same list and bounds as Auto
// Refine's. Blank is the reader leaving it to the connection, and is not
// sent. A value outside the range is moved to the nearest end of it.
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

// What a Director preset holds: the Director's prompt, with how and where
// it is sent. The notes and questions are not in it.
interface DirectorBody {
  prompt: string;
  promptRole: string;
  promptPlace: string;
}
interface DirectorPreset {
  name: string;
  // The connection loaded with it, by id, and its name when it was saved,
  // so a preset whose connection is gone can say which one it wanted.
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
// A name is kept once, and an empty name is dropped.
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

// The questions the Decision model is asked. {n} is the number of the line.
// Shown in the Director tab, where they can be changed, with a way back.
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

// The audio format picked for each ElevenLabs connection. Only the formats
// the panel lists, which are the ones a browser can play.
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

// A typed model for each connection: the connection's id and the model's
// name, each held to a length, with nothing empty kept.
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

// The chats switched off, by id.
function cleanChatsOff(v: any): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const id = str(x, 200).trim();
    if (id && out.indexOf(id) < 0) out.push(id);
  }
  return out;
}

// Each note at most 300 characters, the most a video's frame shows. A note
// being written can be empty for a moment, so it is kept.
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

// At most 50 folders, each with a name of at most 60 characters.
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

// The settings a video look holds: how a video looks, not what it says or
// who it names. Names, pictures and notes stay as they are when a look is
// used.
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
// The saved looks, each cleaned the same way the settings are.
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
    // A look holds one background, the one in use when it was saved. One
    // saved before then has it in four settings of its own, which become
    // that one background.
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

// Lesson marks: a short id for each lesson, with whole numbers no larger
// than the lesson's count of questions. Anything else is dropped.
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
  for (const c of cast) if (c.group && !groups.some((f) => f.id === c.group)) c.group = '';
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
    // Kept as typed, line for line. thinkTagList reads the names out of it and
    // keeps 20 of them, the same as Auto Retry and Auto Refine. A line can
    // hold several names or a name opened and closed, so the lines are not
    // counted or cut here.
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
    // 'voice' is the old name of 'speech', read once to move a saved choice.
    boxRead: pick(r.boxRead === 'voice' ? 'speech' : r.boxRead, ['narration', 'speech', 'skip'] as const, 'narration'),
    // speechRead and speechMarks "plain" are the old names of these choices,
    // read once to move a saved choice to Quoted text and Undecorated text.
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
    // Keys joined with + and ending in one key, such as Ctrl+Shift+K. Anything
    // else is put back to the default.
    // Ctrl or Cmd with K or L, and Ctrl+Shift+U, are Lumiverse's and the
    // browser's, and are never taken.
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
    groups: groups,
    // castSorted is the name 1.5.0 saved this under: false was a cast moved
    // by hand. It is read once, to move it to castSort.
    castSort: pick(r.castSort, ['kind', 'az', 'za', 'voice', 'own'] as const, r.castSorted === false ? 'own' : d.castSort),
  };
}

// An id that works over plain http too. crypto.randomUUID is missing outside
// a secure context, and a self-hosted Lumiverse is often reached that way.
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
  // The text marks it as sung, with a music note such as ♪.
  sung?: boolean;
  // Which paragraph of the message it is in, from 0.
  para?: number;
  // It was in backticks, such as a text message.
  ticked?: boolean;
  // The user name a line in backticks was written under, when nobody in the
  // cast has it. The name is not read. It tells the models who wrote it.
  by?: string;
  // Faces from the reader's own list that are read as words: the face as
  // the chat shows it, the place of its first word among the line's words,
  // and how many words it is read as.
  faces?: FaceWords[];
  // The name on the out-of-character note the line came from. The line is
  // that person speaking.
  ooc?: string;
  // It was in a box drawn with HTML, such as a note or a sign, read as a
  // character's speech.
  box?: boolean;
}

// Thinking a model writes inline. These are the formats Auto Retry and Auto
// Refine recognize too, and a change here goes into all three. Each is taken
// out closed, and opened with no closer, which is thinking cut off before the
// reply started. A closer with no opener means the opener was in the prompt,
// and everything before it is thinking.
const THINK_TAGS = ['think', 'thinking', 'thought', 'thoughts', 'reasoning', 'reflection', 'scratchpad', 'analysis'];
// The Harmony channels that carry thinking. The final channel is the reply.
const THINK_CHANNELS = 'analysis|thinking|thought|reasoning|commentary';
const HARMONY_END = '<\\|(?:end|return|start|call)\\|>';

interface ThinkPair {
  needs: string;
  open: string;
  close: string;
}

// The formats whose opener and closer are different tokens. `needs` is
// checked with indexOf first, so a message without the opener costs nothing.
const THINK_PAIRS: ThinkPair[] = [
  // Gemma 4. Every turn carries one, empty when the model is not thinking.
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

// Tag names from the reader's Extra thinking tag names: letters, digits, _, -
// and :, so a name can never be read as a pattern.
// The names typed under Extra thinking tag names: one a line, or several on
// a line with commas between. A name starts with a letter and holds letters,
// digits, _, - or :, at most 40 characters. Brackets and pipes typed around
// a name are taken off, and so is a space inside one. Every name is kept, so a
// tracker at the end of a long list still counts. A built-in name is not
// repeated. The same in Auto Retry, Auto Refine and Auto Foley.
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

// The thinking Prefix and Suffix saved on the reader's connections, in
// Lumiverse's Reasoning settings. Read at most once a minute for each account.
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
    // Read again in 10 seconds instead of a minute, so one slow answer does
    // not leave thinking in a message unread for long.
    logWarn('could not list your connections, so a thinking Prefix and Suffix saved on one is not used this time: ' + String((e && e.message) || e));
    boundCache[key] = { at: Date.now() - BOUND_EVERY_MS + 10000, pairs, models, conns };
    return pairs;
  }
  boundCache[key] = { at: Date.now(), pairs, models, conns };
  return pairs;
}

// ---- Fit the wait to the model ----
// A model on your own computer or network is slower than a cloud one, and
// thinking takes longer the higher it is set. The same rules are used in
// Auto Retry and Auto Refine.
// An address on this computer or this network: localhost, a private
// address, or a name with no dot, such as a computer on a home network.
function isLocalUrl(u: string): boolean {
  // The host: after the scheme and any user name, before a port or path.
  const m0 = String(u || '').trim().match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@\/?#]*@)?(\[[^\]]+\]|[^\/:?#]+)/i);
  // An IPv4 address written as IPv6, such as ::ffff:192.168.1.5, is read
  // as the IPv4 address.
  const host = (m0 ? m0[1].toLowerCase().replace(/^\[|\]$/g, '') : '').replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  if (!host) return false;
  if (host === 'localhost' || host === '::1' || host === '0.0.0.0' || /\.(local|lan|home|internal|localhost|ts\.net)$/.test(host) || host.endsWith('.home.arpa')) return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  const m = host.match(/^(\d+)\.(\d+)\./);
  if (m && Number(m[1]) === 172 && Number(m[2]) >= 16 && Number(m[2]) <= 31) return true;
  // The range VPNs such as Tailscale give out, for a computer of your own.
  // A Tailscale name, which ends in .ts.net, is matched above.
  if (m && Number(m[1]) === 100 && Number(m[2]) >= 64 && Number(m[2]) <= 127) return true;
  if (/^(fc|fd)[0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return true;
  return !host.includes('.') && !host.includes(':');
}
// A wait in words, such as "10 minutes" or "90 seconds".
function minutesText(secs: number): string {
  if (secs < 120) return secs + (secs === 1 ? ' second' : ' seconds');
  const m = Math.round(secs / 60);
  return m + ' minutes';
}
// How many times longer each thinking level is given.
const EFFORT_TIMES: Record<string, number> = { none: 1, minimal: 1, low: 1, medium: 1.5, high: 2, xhigh: 3, max: 3 };
// A model on your own computer or network is given five times as long.
const LOCAL_TIMES = 5;
const WAIT_MAX_SECS = 3600;
// The wait for a call: base seconds, times the thinking level, times five
// for a local model, at most an hour. why says what made it longer.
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
// The connection's address and thinking level, from the list read with the
// reasoning pairs.
async function connInfo(userId: string | undefined, id: string): Promise<{ url: string; effort: string }> {
  await boundPairs(userId);
  const kept = boundCache[userId || ''];
  const c = kept && kept.conns[id];
  return { url: c ? c.url : '', effort: c ? c.effort : '' };
}

// The model a connection runs, read with the reasoning pairs. Empty when it
// cannot be read, and Lumiverse then counts for the main connection's model.
async function modelOfConnection(userId: string | undefined, id: string): Promise<string> {
  await boundPairs(userId);
  const kept = boundCache[userId || ''];
  return (kept && kept.models[id]) || '';
}

// The markers a local backend can pass through around the reply. They are not
// thinking, but read aloud they are noise.
function stripControlTokens(text: string): string {
  return text
    .replace(/<\|channel\|>[ \t]*\w*[ \t]*(?:<\|message\|>)?/gi, ' ')
    .replace(/<\|(?:im_start|start)\|>[ \t]*(?:system|user|assistant|model|tool|developer|human)?/gi, ' ')
    .replace(/<\|(?:end|return|call|message|im_end|eot_id|endoftext)\|>/gi, ' ')
    .replace(/<\|channel>|<channel\|>/gi, ' ');
}

// Where blocks that belong to another extension or a preset's tracker stand,
// as start and end pairs, first to last.
//
// HTML has no element names with a hyphen or a colon in them, so a name with
// one is somebody's own: <note-card id="4">{"text": "..."}</note-card>, or a
// tracker that comes as a run of blocks named like <ledger:room>. Spaces
// around the colon, as in <ledger: room>, are part of the name.
//
// A name with a colon can also set how a line is drawn, a color and then a
// tone: <copper:low>"Stay here."</copper:low>. That is story text with a tag
// around it, so it is not one of these blocks. It is told apart by:
// - a closer that names only the first part, </copper>, or
// - words that are a quotation from end to end. Without a closer, words that
//   start with one.
// A tracker can hold a quotation too. So where another block with the same
// first part stands on lines of its own and is not a quotation, all of them
// are data.
//
// A block left open runs to the end of the reply. A tracker comes last, and a
// reply that stopped part-way through one leaves its last block with no closer.
//
// Auto Refine and Auto Foley use the same code, so a fix goes into both.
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
  // For each tag, the next closer with its whole name, and the next tag of
  // any kind that is its first part or starts with it.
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
  // Openers of a plain name still open, such as <ledger> around <ledger:room>.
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
  for (const [from, to] of othersIn(text)) {
    out += text.slice(at, from) + put(text.slice(from, to));
    at = to;
  }
  return out + text.slice(at);
}

// Whether text holds any words once comments, blocks in a thinking tag name or
// with a hyphen or a colon in their tag name, and every tag are taken out.
// Auto Retry and Auto Refine use the same rule.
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

  // The channel form first, since a channel block holds the other shapes.
  t = t.replace(new RegExp('<\\|channel\\|>\\s*(?:' + THINK_CHANNELS + ')\\b[\\s\\S]*?(?:' + HARMONY_END + '|$)', 'gi'), ' ');

  const low = t.toLowerCase();
  for (const pair of pairs) {
    if (low.indexOf(pair.needs) < 0) continue;
    t = t.replace(new RegExp(pair.open + '[\\s\\S]*?' + pair.close, 'gi'), ' ');
    t = t.replace(new RegExp(pair.open + '[\\s\\S]*$', 'i'), ' ');
  }
  // A closer of one of these with nothing opening it. A closer with no letter
  // in it, such as *** on a connection, is also a scene break, so it ends
  // nothing.
  for (const pair of pairs) {
    if (!/[a-z]/i.test(pair.close)) continue;
    const close = new RegExp(pair.close, 'i').exec(t);
    if (close) t = ' ' + t.slice(close.index + close[0].length);
  }

  // A tag closer with no opener in front of it. A closer in one of the
  // reader's extra names with no words after it is the end of a tracker whose
  // opener the model left out, at the end of the reply. It ends no thinking,
  // so only the closer goes and the story stays.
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

  // Angle and square brackets, the same name at both ends. Skipped when there
  // is no closer at all, so a message of openers does not scan to the end once
  // for each.
  if (t.indexOf('</') >= 0) t = t.replace(new RegExp('<(' + alt + ')(?:\\s[^>]*)?>[\\s\\S]*?<\\/\\1\\s*>', 'gi'), ' ');
  if (t.indexOf('[/') >= 0) t = t.replace(new RegExp('\\[(' + alt + ')(?:\\s[^\\]]*)?\\][\\s\\S]*?\\[\\/\\1\\s*\\]', 'gi'), ' ');

  // The pipe forms, with either closer for either opener.
  const CLOSE = '<\\|?\\/?(?:' + alt + ')\\|?>';
  if (t.indexOf('|>') >= 0 || t.indexOf('</') >= 0) t = t.replace(new RegExp('<\\|(' + alt + ')\\|?>[\\s\\S]*?' + CLOSE, 'gi'), ' ');

  // An opener with no closer runs to the end.
  t = t.replace(new RegExp('<\\|(?:' + alt + ')\\|?>[\\s\\S]*$', 'i'), ' ');
  t = t.replace(new RegExp('<(?:' + alt + ')(?:\\s[^>]*)?>[\\s\\S]*$', 'i'), ' ');
  t = t.replace(new RegExp('\\[(?:' + alt + ')(?:\\s[^\\]]*)?\\][\\s\\S]*$', 'i'), ' ');
  return t;
}

// Stands for a line break or the end of a block in cleanForVoice until the
// tags are gone. It is a character a reply does not hold.
const BLOCK_END = '\uE010';

// Closes a code block that was left open at the end of a reply that stopped
// inside it, such as a tracker written as JSON, so it counts as one. It has to
// open on a line of its own with something before it. With an empty line in it
// the words after that line may be story, so it is closed then only when its
// opening line names a kind of data. The same rule as Auto Refine's OPEN_FENCE.
function closeOpenFence(t: string): string {
  const at = t.lastIndexOf('```');
  if (at < 0 || t.split('```').length % 2) return t;
  const tail = t.slice(at + 3);
  if (!/\S[ \t]*\r?\n\s*$/.test(t.slice(0, at))) return t;
  const data = /^(?:json[c5]?|ya?ml|xml|html?|toml|ini|csv|css|js|ts)[ \t]*\r?\n/.test(tail);
  return data || (/^[\w+-]*[ \t]*\r?\n/.test(tail) && !/\n[ \t]*\r?\n/.test(tail)) ? t + '\n```' : t;
}

// Leaves out a comment that was never closed, at the end of a reply that
// stopped inside it. It counts only with something before it, so one at the
// start never hides the story after it.
function withoutOpenComment(t: string): string {
  const at = t.lastIndexOf('<!--');
  if (at < 0 || t.indexOf('-->', at) >= 0 || !t.slice(0, at).trim()) return t;
  return t.slice(0, at);
}

// Leaves out a tag the reply stopped in the middle of writing, such as
// <beacon kind="lo, at the very end. With no > it is not a tag to any other
// rule, and a voice would read its letters. A lone letter counts only at the
// start of a line or in a closing tag, so "x <y" stays. The same rule as Auto
// Refine's HALF_TAG.
function withoutHalfTag(t: string): string {
  const s = t.replace(/\s+$/, '');
  const at = s.lastIndexOf('<');
  if (at < 0 || s.indexOf('>', at) >= 0) return t;
  const tail = s.slice(at);
  const attrs = /^<[a-zA-Z][\w-]*(?:[ \t]?:[ \t]?[\w-]*)?(?:\s+(?:[\w:-]+\s*=\s*(?:"[^"<>]*"|'[^'<>]*')\s*)*(?:[\w:-]+\s*(?:=\s*(?:"[^"<>]*|'[^'<>]*)?)?|\/)?)?$/;
  const half = /^<(?:\/(?:[a-zA-Z][\w:-]*)?|!-?)?$/.test(tail) || (attrs.test(tail) && (/^<[a-zA-Z][\w-]/.test(tail) || /\n$/.test(s.slice(0, at))));
  return half ? s.slice(0, at) : t;
}

// What a message holds that is not meant to be heard. Square brackets go too:
// left in, a voice engine reads them as voice tags.
function cleanForVoice(raw: string, extra?: string[], bound?: ThinkPair[], skips?: RegExp[]): string {
  // A preset can have the model write a blank Braille character, U+2800, for
  // every space. Read as it is, a voice engine gets one long word.
  let t = String(raw == null ? '' : raw).replace(/\u2800/g, ' ');
  t = stripThinking(t, extra, bound);
  // The reader's patterns run on the text as written, before HTML is taken
  // out, so a pattern can match a whole block such as <details>.
  if (skips && skips.length) t = leaveOut(t, skips);
  t = withoutHalfTag(withoutOpenComment(t.replace(/<!--[\s\S]*?-->/g, ' ')));
  // A picture in Markdown is not read. A link keeps its words and loses its
  // address. An address on its own is read as its site's name, such as
  // "lanternshop.net", since a voice spells the rest out. Punctuation that
  // ends the sentence stays.
  t = t.replace(/!\[[^\]\n]{0,400}\]\([^)\s]{0,2000}(?:\s+"[^"]*")?\)/g, ' ');
  t = t.replace(/\[([^\]\n]{1,400})\]\([^)\s]{0,2000}(?:\s+"[^"]*")?\)/g, '$1');
  t = t.replace(/\b(?:https?:\/\/(?:www\.)?|www\.)([\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*)([^\s<>()"']*)/giu, (_m, site: string, rest: string) => {
    const end = (rest.match(/[.,!?;:]+$/) || [''])[0];
    return site + end;
  });
  // A ``` block and text in `backticks` are kept between marks of their own,
  // so splitSegments can read them as the reader chose. A word straight
  // after the opening ```, such as ```text, names the kind of block and is
  // not read. Each line of a block is a span of its own, so in a block of
  // messages each one can have its own speaker.
  // A block left open at the end is closed first, so it counts as one.
  t = closeOpenFence(t).replace(/```(?:[A-Za-z0-9_+-]*[ \t]*\n)?([\s\S]*?)```/g, (_m, body: string) => {
    const lines = body.split('\n').map((l) => l.trim()).filter((l) => l);
    return lines.length ? '\n' + lines.map((l) => TICK_OPEN + l + TICK_CLOSE).join('\n') + '\n' : ' ';
  });
  t = t.replace(/(`{1,2})([^`\n]{1,600}?)\1/g, (_m, _q: string, body: string) => TICK_OPEN + body + TICK_CLOSE);
  // A style or script block is never read, even one that is never closed,
  // since its text is code: colors, gradients and the like.
  t = t.replace(/<(style|script)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ');
  // A block with a hyphen or a colon in its tag name is never read, with what
  // is inside it (see othersIn): choices to click, stats or saved state.
  // Lumiverse draws it as a widget, not as story text.
  t = replaceOthers(t, () => ' ');
  // A line break or the end of a block, such as a heading in a note or a
  // row of a table, is marked here and ends a sentence once the tags are
  // gone. Without a stop, the voice reads a heading with no period straight
  // into the line under it.
  t = t.replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr|td|th|blockquote|pre|section|article|header|footer|caption|figcaption|dt|dd)\s*>/gi, ' ' + BLOCK_END + ' ');
  // An HTML tag of any length, by its shape: a name, then attributes whose
  // quoted values may hold any character, > included. A long style, such as
  // a gradient on colored text, goes with the tag.
  t = t.replace(/<\/?[a-zA-Z][\w:-]*(?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/g, ' ');
  t = t.replace(/<[^>]{1,200}>/g, ' ');
  t = t.replace(/\(\([\s\S]*?\)\)/g, ' ');
  t = t.replace(/\[[^\]\n]{0,400}\]/g, ' ');
  t = t.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'");
  // An angle bracket shown on screen is not sent: Gemini reads one as a tag.
  t = t.replace(/&lt;|&gt;/g, ' ').replace(/&hellip;/g, '\u2026').replace(/&mdash;|&ndash;/g, ', ');
  t = t.replace(/&#(\d{1,7});/g, (_m, n: string) => { const c = Number(n); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ' '; });
  t = t.replace(/&amp;/g, '&');
  // A block that ends on a word, a number or a symbol gets a period. One
  // that already ends on a stop, a comma or a closing quote keeps it.
  t = t.replace(new RegExp('([^\\s' + BLOCK_END + '])((?:\\s|\\*\\*|__|~~)*' + BLOCK_END + ')', 'g'),
    (_m, c: string, rest: string) => (/[.!?\u2026:;,"\u201d'\u2019)\]\uE004\uE005\u3001-\u3003\u300d\u300f\uff01\uff0c\uff1f\u0964\u060c\u061f\u06d4\u00bb]/.test(c) ? c : c + '.') + rest);
  t = t.split(BLOCK_END).join(' ');
  t = t.replace(/\*\*|__|~~|`/g, '');
  t = t.replace(/^#{1,6}\s+/gm, '');
  return t;
}

// The longest line sent in one piece. Long lines go flat when read, so they
// are split at the end of a sentence.
const LINE_MAX = 320;

function splitLong(text: string): string[] {
  const t = text.trim();
  if (t.length <= LINE_MAX) return t ? [t] : [];
  const out: string[] = [];
  // The marks that end a sentence in Chinese and Japanese, Hindi, Arabic,
  // Urdu, Burmese and Khmer count too.
  const sentences = t.match(/[^.!?…。！？।؟۔။។]+(?:[.!?…。！？।؟۔။។]+["”'」』]?|$)\s*/g) || [t];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > LINE_MAX) {
      out.push(cur.trim());
      cur = '';
    }
    if (s.length > LINE_MAX) {
      // One sentence longer than a line: split at a comma or a space. The
      // commas of Chinese, Japanese and Arabic have no space after them.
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
// Emojis, with the marks that build them: skin tones, the joiner, the
// emoji style mark, keycaps and the letters of a flag. A voice service may
// read one out by its name, so they are left out unless Send emojis to the
// voice is on. Music notes are read first, to mark a line as sung.
const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}\u200D\uFE0F\u20E3]/gu;

// ---- Faces typed with punctuation ----
// A face such as ;) or -_- or (╯°□°)╯︵ ┻━┻. A voice can read one out as its
// marks, so it goes the same way an emoji does. Only a face standing on its
// own counts: a space, the start of the line, an opening mark or a backtick
// before it, and a space, the end of the line, a punctuation mark or a
// backtick after it. So
// "Plan B:", a web address, "item 8)" and "0.5" are left alone.
const FACE_BEFORE = '(^|[\\s"\'\u201c\u201d\u2018\u2019(\\[{*`\uE004])';
const FACE_AFTER = '(?=$|[\\s"\'\u201c\u201d\u2018\u2019)\\]}*.,!?\u2026`\uE005])';
// Faces made only of ASCII marks.
const FACE_BODY =
  // Only ) ( and D repeat, as in :)) or :DD, each on its own, so the ) of
  // "(laughs :D)" still closes the parentheses.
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
  // The same faces typed backwards, mouth first: (: ): (-: (; (= ):< )':
  '|\\)+[\'"]?[-^o]?[:;=]<?|\\(+[\'"]?[-^o]?[:;=]' +
  ')';
const FACE = new RegExp(FACE_BEFORE + FACE_BODY + FACE_AFTER, 'g');
// A face typed backwards with a letter for the mouth: D: c: d: and /:. In
// the middle of a sentence these can be a label, as in "Plan D: wait", so
// they count only at the end of a line, or right before a closing quote
// mark, bracket or backtick.
const FACE_LETTERS = new RegExp(FACE_BEFORE + "((?:D+|[cdp]|[/\\\\|])['\"]?-?[:;=])" + '(?=[ \\t]*(?:$|\\n|["\u201d\u2019)\\]}*`\uE005]))', 'gm');
// An ASCII face inside parentheses, such as (^_^;) or (#^.^#) or (=_=).
const FACE_INSIDE = new RegExp('^[\\s#*\'"=]*(?:' + FACE_BODY + '|_ +_)[\\s#*;\'"=!]*$');
// Marks that faces use and words do not. One of the first kind, or two of
// the second, inside parentheses makes a face, as in (´・ω・`) and (°_°).
const FACE_MARKS = 'ω‿◡▽∀Д益ʖツಠಥ╥﹏ᴗ꒳ᐛ◕´｀＾￣゜ﾟ⌒≧≦∇ᴥ\u035C\u0361෴≖ʘ┻┳ᵕᵔ';
const FACE_MARKS_WEAK = '°•●◉⊙□ロ口ε³‸〃∩╯╰・･ーʕʔ〇○◎◔◑◐▂ᆺ¯︵━─┬┴';
// What may stand outside the parentheses, as the arms and things held in
// ヽ(°〇°)ﾉ, ¯\_(ツ)_/¯, (╯°□°)╯︵ and ٩(◕‿◕)۶.
const FACE_ARM_LEFT = '[ヽヾ٩ᕕᕙᕦʕ¯_/\\\\┐└┌╰╭ノﾉ⊂づっ〜~ε=σΣ∑щ」屮ლ୧ʅ乁｡゜✧☆m┬┴─━┻o＼-]';
const FACE_ARM_RIGHT = '[ノﾉ۶ᕗᕤ／/┘┌╯╮っづ_¯☆･ﾟ✧彡v~︵┻━┳┬┴─ლ୨ʃㄏシ」m｡゜σoヾ＼\\\\]';
const FACE_PARENS = new RegExp(FACE_BEFORE + '(' + FACE_ARM_LEFT + '{0,6}[(（]([^()（）\\n]{1,24})[)）]' + FACE_ARM_RIGHT + '{0,8})' + FACE_AFTER, 'g');
// A face with no parentheses, made only of face marks, such as ಠ_ಠ, ◕‿◕,
// ʕ•ᴥ•ʔ or ┻━┻. It has at least two marks that are not ASCII, two different
// characters, and a mark that is not a letter (or one of the eyes ಠ ಥ ʘ),
// so a word such as ノー is read.
const FACE_SYMBOLS = new RegExp(FACE_BEFORE + '([' + FACE_MARKS + FACE_MARKS_WEAK + '_.\\-^;\'~*=+:<>/\\\\|]{2,16})' + FACE_AFTER, 'g');

function countIn(text: string, set: string): number {
  let n = 0;
  for (const ch of text) if (set.indexOf(ch) >= 0) n++;
  return n;
}

// Whether the text inside parentheses is a face. An ASCII face must match
// FACE_INSIDE, so (a), (1/2) and (0.0) are read. Any other needs face marks,
// no ASCII digit, and no two letters together that are not face marks, so
// (see page 4) and （はい） are read.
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

// Takes the built-in faces out of a text, each replaced by a space.
function dropFaces(text: string): string {
  let t = text;
  // Twice, since two faces side by side share the space between them.
  for (let k = 0; k < 2; k++) {
    t = t.replace(FACE_PARENS, (m, before, _all, inner) => (faceInside(inner) ? before + ' ' : m));
    // A period or colon at the end of a run ends the sentence, so it stays.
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
// One on each line. "face" alone is left out, and "face = words" is read as
// the words. The face is matched exactly as typed, standing on its own as a
// built-in face does, longest first.
type FaceWords = { face: string; at: number; n: number };
type OwnFace = { face: string; words: string };
function ownFaceList(text: string): OwnFace[] {
  const out: OwnFace[] = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    // The first " = " with space on both sides splits the face from its
    // words, so a face such as =) or =^_^= keeps its own "=".
    const m = line.match(/^(.*?\S)\s+=(?:\s+(.*))?$/);
    const face = (m ? m[1] : line).slice(0, 60);
    // The words are said as plain text: letters, numbers, spaces and plain
    // punctuation. A mark that would start speech, an aside or a tag, such
    // as quote marks, asterisks or brackets, is taken out.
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

// Marks that hold the words put in for one of your own faces while a
// message is split: open, the face's number, the words, close. They are
// characters no story uses, and are taken out before a line is sent.
const OWN_OPEN = '\uE006';
const OWN_CLOSE = '\uE007';
const OWN_NUMBER = 0xe100;

// Marks each of your own faces with its number, or takes the face out when
// it has no words. The words go in with fillOwnFaces, after the built-in
// faces are taken out, so a face in them, such as xD, stays.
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

// Takes the marks out of a finished line, and notes where each face's words
// are, by word, so the panel can light the face in the chat while the voice
// says its words. Marks cut apart by a long line being split are dropped.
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

// Splits a message into lines in the order they are read. Text in straight
// or curly double quotes is speech. Everything else is narration, including
// *asterisk actions*. A paragraph break ends a narration line.
// ---- Text that is not meant to be heard ----
// Built-in patterns for trackers, status blocks and other parts of a message
// that are read with the eyes. Each is one line of the box in the Settings
// tab, where they can be changed.
// The words a tracker labels a line with when the value is words, such as
// "Mood:" or "Location:". A line that opens with one of these and a colon is a
// tracker line, not a line of dialogue: nobody in a scene is named Mood. A
// label whose value has a number, such as "HP: 20", is matched by the status
// line pattern instead. The same list in Auto Retry, Auto Refine and Auto
// Foley.
const TRACKER_LABELS =
  'location|place|time|date|day|weather|season|mood|emotions?|feelings?|outfit|clothing|wearing|inventory|status|trust|relationship|arousal|position|thoughts?|goals?|objective|quest|condition|injur(?:y|ies)|scene|notes?|present|appearance|tracker';

const BUILT_IN_SKIPS = [
  // A table, one row per line, such as | HP | 30/40 |
  '^[ \\t]*\\|.*\\|[ \\t]*$',
  // A folded block, such as <details><summary>Stats</summary>...</details>
  '<details\\b[\\s\\S]*?</details>',
  // A status line: a short label and a colon, then a value with a number in
  // it, such as "Time: 9:40 PM" or "Health: 3 of 5", with no quote marks. It
  // may be in backticks, such as `Fondness: 7%`.
  '^[ \\t]*[-*•`]?[ \\t]*[\\p{L}][\\p{L} ]{0,24}:[ \\t]*[^"“”«»\\n]*\\d[^"“”«»\\n]*$',
  // The same with its label in bold, such as "**HP:** 40/60". The value starts
  // with the number and is no sentence, so a line of a play such as
  // "**Mara:** There are 3 of them." is still read.
  '^[ \\t]*(?:[-*•][ \\t]*)?[*_]{2,3}[\\p{L}][\\p{L} ]{0,24}(?::[*_]{2,3}|[*_]{2,3}:)[ \\t]*[+-]?\\d(?:[^"“”«»\\n.!?]|\\.\\d)*$',
  // A line that starts with an emoji, such as a location or mood marker.
  '^[ \\t]*\\p{Extended_Pictographic}.*$',
  // Text in lenticular brackets, such as 【Day 2】
  '【[^】\\n]*】',
  // A line that is only a block of data in braces or square brackets.
  '^[ \\t]*[{\\[].*[}\\]][ \\t]*$',
  // Data in braces wrapped in a tag, such as <state>{"door": "shut"}</state>
  '^[ \\t]*<[a-zA-Z][^<>\\n]*>[ \\t]*\\{.*\\}[ \\t]*</[a-zA-Z][^<>\\n]*>[ \\t]*$',
  // A bar drawn with block characters, such as ▓▓▓░░
  '^.*[█▓▒░■□]{3,}.*$',
  // A tracker label and a colon, such as "Mood: Tense" or "**Location:** the
  // mill", with or without a number after it.
  '^[ \\t]*(?:[-*•][ \\t]*)?[*_`]{0,2}\\p{Extended_Pictographic}?[ \\t]*[*_]{0,2}(?:[\\p{L}\'’]{1,20} )?(?:[\\p{L}\'’]{1,20} )?(?:' + TRACKER_LABELS + ')[*_]{0,2}[ \\t]*:.*$',
  // Short fields split by a pipe, such as "Day 3 | Evening": the first field
  // 30 characters at most, and no sentence punctuation or quote marks on the
  // line.
  '^[ \\t]*[^|\\n.!?"“”]{1,30}\\|[^\\n.!?"“”]{0,160}$',
  // A line of data split by pipes that starts with one word with no spaces,
  // such as @set|room.light|dim
  '^[ \\t]*[^\\s|"“”]{1,40}\\|[^\\n"“”]{0,200}$',
  // A line with box-drawing characters, such as ║ HP: 20/40 ║
  '^.*[─━│┃┌┐└┘├┤┬┴┼╔╗╚╝║═╠╣╦╩╬].*[─━│┃┌┐└┘├┤┬┴┼╔╗╚╝║═╠╣╦╩╬].*$',
  // A tag named for a tracker, with what is in it, such as <mood>wary</mood>
  '<(mood|status|stats|tracker|info|hud|location|time|weather|thoughts?)\\b[^>]*>[\\s\\S]*?</\\1\\s*>',
  // A change to a stat on a line of its own, such as (Affection +2)
  '^[ \\t]*[(\\[][^()\\[\\]\\n]{1,40}[+\\-−]\\d+[^()\\[\\]\\n]{0,20}[)\\]][ \\t]*$',
].join('\n');

// One line of a pattern box as a pattern. The same reader as Auto Refine's:
// written as /pattern/flags it takes those flags, plus g. A leading (?i),
// (?m) or (?s) is read as that flag. u is added where the pattern allows it.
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

// Whether a pattern repeats a group that repeats something inside it, such as
// (a+)+. On text that almost matches, that shape tries every way of splitting
// the text, and stops the backend for every account while it does. It is
// refused when it is read.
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

// The patterns in a box, and the lines that could not be used, with why.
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

// A Map, so a text such as "constructor" is a key like any other, and kept
// to the last 50 texts, since each account can have its own.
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

function leaveOut(text: string, patterns: RegExp[]): string {
  let t = text;
  for (const re of patterns) {
    re.lastIndex = 0;
    t = t.replace(re, ' ');
  }
  return t;
}

// ---- Where speech starts and ends ----
// Each opening mark, and the marks that close it. Auto reads double quotes,
// curly quotes, guillemets, low quotes and corner brackets.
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
// A dash at the start of a line opens speech in some languages' style:
//   (dash) Come here, (dash) she said.
const DASHES = '\u2014\u2015';
const LETTER = /[\p{L}\p{N}]/u;

interface SplitOptions {
  extra?: string[];
  bound?: ThinkPair[];
  skips?: RegExp[];
  // Which quote marks open speech: 'auto' or 'single'. The old 'plain'
  // means Undecorated text is speech.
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
  // Lumiverse's out-of-character notes: 'narration' (the default), 'voice'
  // or 'skip'.
  ooc?: string;
  // Set on the parts of a message split around out-of-character notes, so
  // they are not looked for again.
  oocDone?: boolean;
  // Words in a box drawn with HTML: 'narration' (the default), 'speech' or
  // 'skip'.
  boxes?: string;
  // Set on the parts of a message split around boxes.
  boxDone?: boolean;
}

// Lumiverse's out-of-character note, found with the same pattern Lumiverse
// uses: <lumia_ooc> or <lumiaooc>, or <lumio_ooc> or <lumioooc>, with or
// without a name, and closed by the same tag.
const OOC_TAG = /<(lumi[ao]_?ooc)([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
// A note with no name is said by Lumia, as Lumiverse shows it.
const OOC_NAMELESS = 'Lumia';
function oocNameOf(attrs: string): string {
  const m = String(attrs || '').match(/name\s*=\s*(?:"([^"]*)"|'([^']*)'|&quot;([^&]*)&quot;|(\S+))/i);
  const raw = m ? m[1] ?? m[2] ?? m[3] ?? m[4] ?? '' : '';
  const name = str(raw, 60).replace(/[^\p{L}\p{N} .'-]/gu, '').trim();
  return name || OOC_NAMELESS;
}

// The HTML elements that draw a box in the story: a note, a letter, a sign,
// a table. Only the outermost one counts, with what is inside it.
const BOX_TAG = /<(\/?)(div|table|blockquote|aside|section|article|figure|details|fieldset)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;
// Where each outermost box starts and ends. A box with no closer runs to the
// end of the text.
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

// The marks that stand for *asterisks* while a message is split. They are
// characters no story uses, so they cannot be taken for anything else.
const STAR_OPEN = '\uE000';
const STAR_CLOSE = '\uE001';
const PAREN_OPEN = '\uE002';
const PAREN_CLOSE = '\uE003';
const TICK_OPEN = '\uE004';
const TICK_CLOSE = '\uE005';

// Splits a message into lines in the order they are read. The text is first
// sorted into four kinds: text in quote marks (or after a dash at the start
// of a line), text between *asterisks*, text in (parentheses), and
// undecorated text. ((Double parentheses)) are already gone by then. Each kind is
// then read as speech, narration or thoughts, or left out, as the settings
// say. Thoughts are read in the speaker's own voice, so they are speech
// lines. A paragraph break ends a narration line. Asterisks and
// parentheses inside quote marks stay part of what is said.
// Words next to quoted text that say it is spoken: the verbs used to find
// who spoke, and a few more, such as "she went". Made on first use, since
// SPEECH_VERBS is set further down.
// Words for who speaks, next to such a verb.
const QUOTE_PEOPLE = new Set(['i', 'he', 'she', 'they', 'we', 'you', 'someone', 'somebody', 'everyone']);
// Words that can sit between such a verb and the quote, as in told him "no"
// or yelled at Pell "move". A name, which starts with a capital, and a word
// ending in -ly, such as softly, count too.
const QUOTE_BETWEEN = new Set(['him', 'her', 'them', 'me', 'us', 'you', 'everyone', 'everybody', 'someone', 'somebody', 'nobody', 'at', 'to', 'back', 'over', 'across']);
// Verbs that also name something, as in called him "Captain". With a word
// between them and the quote, the quote is a name and not speech.
const NAMING_VERBS = new Set(['call', 'calls', 'called', 'calling']);
let quoteVerbs: Set<string> | null = null;
function isQuoteVerb(word: string): boolean {
  if (!quoteVerbs) quoteVerbs = new Set(SPEECH_VERBS.split('|').concat('say saying ask asking screamed screams mumbled mumbles repeated repeats echoed echoes sang sings barked barks gasped gasps managed blurted blurts went goes'.split(' ')));
  return quoteVerbs.has(word);
}
// Whether quoted text at found[i] is a few words inside a sentence of
// narration, such as the so-called "shortcut" or a word used for emphasis,
// and not speech. It holds one to three words with no punctuation of their
// own, the narration before it goes on into it, and nothing near it says it
// is spoken. "Oh-" or "Fine," is still speech, and so is "fine" after
// "she said". It works the same for every quote mark that opens speech.
// The marks must have a space before them and a space or punctuation after
// them, as in English. In a language written without spaces, such as
// Japanese, or one that joins a word to the closing mark, such as Korean,
// quoted text stays speech.
//
// The verbs that say a quote is spoken are English ones, so in a story in
// another language a short quote stays speech, as in: Jonas rief \u201eHalt\u201c und
// lief los. A story counts as another language when it has none of a few
// very common English words, and has letters or common words English lacks.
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
  // A word joined with a hyphen is one word, so "so-called" is not "called".
  // Up to three words back are read, past words such as him, at Pell or
  // softly, for a verb such as told.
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
    // A verb after it counts with a speaker beside it, as in "go" said Wren
    // or "go" she said, so "shortcut" added an hour is still narration.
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
  // Out-of-character notes are found after thinking and the reader's own
  // patterns are taken out, and before HTML is, since a note is HTML. Read as
  // narration, a note is plain text like any other, so nothing is done here.
  if (!o.oocDone && (o.ooc === 'voice' || o.ooc === 'skip')) {
    let pre = stripThinking(String(raw == null ? '' : raw), o.extra, o.bound);
    if (o.skips && o.skips.length) pre = leaveOut(pre, o.skips);
    OOC_TAG.lastIndex = 0;
    if (OOC_TAG.test(pre)) {
      const inner: SplitOptions = Object.assign({}, o, { extra: [], bound: [], skips: [], oocDone: true });
      const out: Segment[] = [];
      // Each part starts a paragraph of its own, numbered on from the last.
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
  // Boxes are found the same way, after thinking and the reader's own
  // patterns. A box that holds all of the story is a wrapper around the
  // reply, not a note in it, so its words are read as they would be without
  // it.
  if (!o.boxDone && (o.boxes === 'speech' || o.boxes === 'skip')) {
    let pre = stripThinking(String(raw == null ? '' : raw), o.extra, o.bound);
    if (o.skips && o.skips.length) pre = leaveOut(pre, o.skips);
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
  // Your own faces come first, so they win over the built-in ones. Faces
  // typed with punctuation go with the emojis. Both are read before the
  // asterisks and parentheses, so the ) of ;) never closes a span.
  const own = ownFaceList(o.ownFaces || '');
  t = markOwnFaces(t, own);
  if (!o.emojis) t = dropFaces(t);
  t = fillOwnFaces(t, own);
  // A span stays on one line, so a stray asterisk cannot take a whole reply.
  t = t.replace(/\*([^*\n]{1,600})\*/g, STAR_OPEN + '$1' + STAR_CLOSE);
  t = t.replace(/\(([^()\n]{1,600})\)/g, PAREN_OPEN + '$1' + PAREN_CLOSE);
  const marks = o.marks === 'single' ? 'single' : 'auto';
  type Found = 'quoted' | 'plain' | 'asterisked' | 'parens' | 'ticked';
  const found: { kind: Found; text: string; para: number; marks?: string; tail?: string; tight?: boolean }[] = [];
  let buf = '';
  let para = 0;
  // The quote marks around the text being read, kept for a few quoted words
  // inside a sentence, which are read as part of the narration.
  let marked = '';
  // Whether a letter touches the outside of those marks, as in a language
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
    // Punctuation left after a span, such as the period in "She waited
    // (for hours).", stays with the text before it.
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
      // Asterisks outside quote marks start and end their own kind of text.
      // Inside quote marks or a dash line they are left in what is said.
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
      // Parentheses work the same way, as their own kind of text.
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
      // Backticks work the same way again. Inside quote marks, a dash line,
      // asterisks or parentheses, the text stays part of that.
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
          // A single quote opens only where a word does not go on before it,
          // so the apostrophe in "don't" opens nothing.
          if ((ch === "'" || ch === '‘') && LETTER.test(prev)) {
            buf += ch;
            continue;
          }
          // » opens only in the reversed style, and « is more common.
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
        // A dash with a space before it ends what is said, and the narration
        // after it runs to the next dash or the end of the line.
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
  // Each kind of text, read as the settings say. The old marks 'plain'
  // means Undecorated text is speech.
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
    // A few quoted words inside a sentence of narration, such as a word
    // used for emphasis or a title, are read with the narration, marks
    // and all, while quoted text is read as speech.
    if (how === 'speech' && x.kind === 'quoted' && o.quotedWords !== false && !foreign && inlineQuote(found, i, doWith.plain)) {
      how = 'narration';
      x.text = (x.marks as string)[0] + x.text + (x.marks as string)[1];
    }
    if (x.tail) x.text += x.tail;
    if (how === 'skip') continue;
    const kind: SegKind = how === 'narration' ? 'narration' : 'speech';
    const last = parts[parts.length - 1];
    // Narration next to narration in the same paragraph is one line, so
    // *she shrugs* read as narration joins the sentence beside it.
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

// The words a line is made of, without tags, case or punctuation. The
// Director may add tags, capitals for stress, ellipses and dashes. It may not
// add, drop or change a word. If it does, the line is read as written.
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

// Tags that describe something seen, not heard. No voice engine can voice
// them, and some read them out.
const SILENT_TAG = /\b(stand|standing|stands|grin|grins|grinning|smile|smiles|smiling|nod|nods|nodding|pace|pacing|paces|music|look|looks|looking|glance|glances|wink|winks|shrug|shrugs|frown|frowns|blush|blushes|blushing|walks?|sits?|sitting|leans?|leaning|stares?|staring|eyes)\b/i;

// Tags and style notes that whisper or are "barely" something. Voice models
// lean on these so often that they read as a habit, so they are taken out
// even when the Director writes one against its prompt. The switch Whispers
// and "barely" keeps them.
const WORN_TAG = /\b(whisper\w*|barely)\b/i;

// Tags for sounds the body makes. "Breaths, sighs and laughs" turns these off.
const BREATH_TAG = /\b(laugh\w*|chuckl\w*|giggl\w*|snicker\w*|sigh\w*|gasp\w*|exhal\w*|inhal\w*|breath\w*|pant\w*|moan\w*|groan\w*|whimper\w*|gulp\w*|swallow\w*|cough\w*|sniff\w*|sob\w*|cr(y|ies|ying)|scream\w*|yawn\w*|hum\w*|purr\w*|growl\w*|grunt\w*|snort\w*|scoff\w*|clears throat|hiccup\w*|kiss\w*|yelp\w*|squeal\w*|whine\w*)\b/i;

const MAX_TAGS: Record<Strength, number> = { subtle: 1, natural: 2, dramatic: 4 };

interface TagRules {
  tagsOn: boolean;
  breathsOn: boolean;
  // Whispers and "barely": such tags and notes stay in.
  whispersOn?: boolean;
  max: number;
  // Whether a [sound of ...] tag may stay in the line.
  soundTags: boolean;
  // The only tags the engine knows. Empty takes any short tag.
  list?: string[];
}

// ---- Voice engines ----
// The panel says which engine Auto Foley's connection runs, and what it can
// do. The Director is told, so it writes what that engine can read. The panel
// fits each line again to the engine that speaks it.
// Only models that act are used. The panel speaks nothing through any other.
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

// What the panel sent, checked. A message directed with no engine named is
// directed for ElevenLabs v3, which takes every kind of direction.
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

// The note sent with each engine, saying how it reads tags. Shown in the
// Director tab, where it can be changed, with a way back to this text.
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

// Turns a tag into the vocal sound it names, so [laughs softly], [laughing]
// and [laughter] all become laugh. Empty when it names none of them. The
// panel has the same table, so a line fitted here and there comes out the
// same.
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
// The 58 emotions Cartesia's Sonic 3 takes for a whole line, from its own
// docs. A tag that names one, such as [angrily], is fitted to it.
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
// The Cartesia emotion a tag names, or empty.
function emotionOf(tag: string): string {
  for (const w of String(tag || '').toLowerCase().split(/[^a-z]+/)) {
    const e = EMOTION_WORDS[w] || w;
    if (CARTESIA_EMOTIONS.indexOf(e) >= 0) return e;
  }
  return '';
}
// A tag an engine has no spelling of can still fit one close to it: on
// OmniVoice, a gasp is its surprised sound and a tsk its unhappy one.
const TAG_ALT: Record<string, string> = { gasp: 'surprise-ah', tsk: 'dissatisfaction-hnn' };
// The engine's own spelling of a tag, such as laughing for [laughs] on an
// engine that lists laughing. Empty when the engine has none for it.
function fitTag(tag: string, list: string[]): string {
  const c = tagSound(tag);
  if (c) {
    for (const x of list) if (tagSound(x) === c) return x;
    const alt = TAG_ALT[c];
    if (alt) for (const x of list) if (x === alt) return x;
  }
  // On Cartesia, whose list holds its emotions, a tag that names one.
  const e = emotionOf(tag);
  if (e && list.indexOf(e) >= 0) return e;
  return '';
}

// The loops the Director names for a scene: up to three, each a few plain
// words a listener would hear, and loud, medium or faint. A level it did not
// name is medium.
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
  // Models end a note with a period, and write curly apostrophes, dashes,
  // semicolons and brackets. Those become plain apostrophes and commas, or
  // are taken off the end, so the note itself is kept.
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

// A sound performed inside the line, such as [sound of a chair scraping
// back, someone muttering "fine"]. It may be longer than a voice tag and may
// carry a few quoted words for a voice in the background.
const SOUND_TAG = /^sounds? of\b/i;
const SOUND_TAG_MAX = 140;
// One in a line is enough. More turn the line into a sound collage and the
// speech gets lost.
const SOUND_TAGS_PER_LINE = 1;

// Keeps the tags the engine can use and drops the rest. A tag is kept when it
// is short, made of plain words, describes a sound or a way of speaking, and
// fits the switches. A [sound of ...] tag has its own, looser rules. The rest
// of the text is left as it is.
function cleanTags(text: string, rules: TagRules): { text: string; tags: string[]; sounds: string[] } {
  const tags: string[] = [];
  const sounds: string[] = [];
  let out = String(text || '').replace(/\[([^\]]*)\]/g, (_m, innerRaw) => {
    // A curly apostrophe is read as a plain one.
    const inner = String(innerRaw).replace(/[\u2018\u2019\u02bc]/g, "'").replace(/\s+/g, ' ').trim();
    if (SOUND_TAG.test(inner)) {
      if (!rules.soundTags || sounds.length >= SOUND_TAGS_PER_LINE) return ' ';
      if (inner.length > SOUND_TAG_MAX) return ' ';
      // Letters, digits, spaces and the punctuation of a short quoted shout.
      // Square brackets cannot appear here, since they end the tag.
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

// The built-in Director prompt. It is shown in full in the panel and can be
// changed there, with a way back to this text. It names no character and
// assumes nothing about who plays whom, so it suits group chats.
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
  // What is sent to the voice engine, tags included.
  text: string;
  // The line as it was written.
  plain: string;
  tags: string[];
  // Sounds performed inside the line, as [sound of ...] tags.
  inSounds: string[];
  big: boolean;
  // Separate sound effects played before and after the line.
  before: string;
  after: string;
  // Why the line is plain, when the Director's version was not used.
  note: string;
  // How the line is said, for an engine that takes it beside the line.
  style: string;
  // The line is sung.
  sung: boolean;
  // The mood of the scene's music from this line on, when it changes here.
  mood?: string;
  // A few words naming the place, on the line a scene starts.
  scene?: string;
  // Up to three loops that play under the scene, on the line it starts.
  background?: { sound: string; level: 'loud' | 'medium' | 'faint' }[];
  // The others who say this line at the same time as the speaker.
  together?: string[];
  // Your own faces read as words, so the panel lights the face in the chat.
  faces?: FaceWords[];
  // A quote split by a speech tag, read as one line: the part where the
  // second piece of the quote starts. The narration that came between the
  // two pieces is the next line, marked `inside`.
  resume?: number;
  // Narration that is written inside the quote of the line before it.
  inside?: boolean;
}

interface Script {
  key: string;
  // The engine it was directed for. Scripts kept by an older version have none.
  engine?: string;
  // Set on a script played from what was kept, never stored.
  fromKept?: boolean;
  // Read as written because the Director could not direct it.
  fallback?: boolean;
  // A fingerprint of the words there were to read when it was made, after
  // thinking, trackers and the parts left out were taken away. Scripts kept
  // by an older version have none.
  readKey?: string;
  // When it was saved, and the chat it is from, for Saved audio. Scripts
  // kept by an older version have neither.
  keptAt?: number;
  chatId?: string;
  messageId: string;
  author: string;
  lines: DirectedLine[];
  log: string[];
  // What the Decision model answered, line by line, for its own kind in the
  // Log.
  decided?: string[];
  directed: boolean;
  added: string[];
  // Who the message names or hears speak, for the Stage tab.
  inScene: string[];
  // Whether the message is one of the reader's own, for the audience.
  isUser: boolean;
  model: string;
  cost: number;
  // Tokens sent to the Director and written back, over every ask for this
  // message. counted is false when any of them is a guess from the length.
  sent: number;
  back: number;
  counted: boolean;
}

// The messages sent to the Director, in the order the reader picked: the
// prompt, the message as JSON, the engine note when it is a message of its
// own, and the note sent with an ask made again.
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

// Pulls one JSON object out of what the model wrote. Models wrap it in a code
// fence or a sentence often enough that a plain JSON.parse would fail on a
// good answer.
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

// Finds the cast member a name means: the name itself, an alias, or the first
// name of someone in the cast.
function findMember(cast: CastMember[], name: string): CastMember | null {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  for (const c of cast) if (c.name.toLowerCase() === n) return c;
  for (const c of cast) if (c.aliases.some((a) => a.toLowerCase() === n)) return c;
  // A first name alone, such as Mira for Mira Lane, only when one member
  // has it. In a group with Mira Lane and Mira Holt it says nothing.
  const firsts = cast.filter((c) => {
    const first = c.name.split(/\s+/)[0].toLowerCase();
    return first.length >= 3 && first === n;
  });
  return firsts.length === 1 ? firsts[0] : null;
}

// A new speaker's voice type, in the words the prompt and the Cast tab use:
// female, male, neutral or any. It is saved as it always was, with neutral as
// nonbinary and any as unknown, so saved casts need no change. "gender" with
// nonbinary or unknown, from a prompt of your own, is read the same way.
function voiceTypeOf(v: any): 'female' | 'male' | 'nonbinary' | 'unknown' {
  const t = String(v == null ? '' : v).toLowerCase().trim();
  if (t === 'female' || t === 'male') return t;
  if (t === 'neutral' || t === 'nonbinary' || t === 'non-binary') return 'nonbinary';
  return 'unknown';
}

// A quote that a speech tag splits in the middle of a sentence, as in
// "You," he stated, "were late.", is read as one line, then the tag. A voice
// engine makes each take on its own, so a take of one word, or one that
// starts in the middle of a sentence, comes out wrong: some engines add a
// word to finish the sentence, or make a sound after a lone word. The quote
// is split when its first piece does not end a sentence and its second
// starts with a small letter, the same person says both, all three are in
// one paragraph, and nothing else belongs between the two pieces, such as a
// sound, a scene that starts or your own faces. A second piece that starts
// with a dash, as in "Hold-" then "-still", goes on after something cut in,
// so the pieces and what is between them stay in that order.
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
// How many parts a line's text has in the panel: each tag in square
// brackets is one, and each word.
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

// Narration paragraphs that follow each other are read as one take, so the
// voice cannot change between them and no gap falls between them. Each
// voice engine makes every take on its own, so two takes of one voice can
// come out higher or lower than each other. A paragraph stays a line of its
// own where something belongs to it alone: a sound before or after it, a
// note on how it is said that differs from the one before, a scene, mood or
// background that starts there, being sung or a big moment, someone saying
// it together, your own faces in it, or a note on why it is read as written.
// A take is held to JOIN_MAX characters, so a long stretch still starts
// playing soon.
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

// Turns the Director's answer into the lines that are played. Every line of
// the message is kept, in order, whatever the Director sent. A line it left
// out, changed the words of, or gave a bad shape to is read as written.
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
        // These become the person's Acting notes, so they get as much room.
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
    // Others who say the line at the same time, each someone from the cast or
    // a new speaker, and never the speaker twice.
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
// A sound is kept when the text around it shows it: a word of the sound's
// description, or a word that starts the same way, is in the line or the line
// on either side. "a door slamming upstairs" is kept beside "slammed the
// door", and a sound the text gives no sign of is left out. A line the
// Decision model said describes a sound keeps its sound too.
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
  // Two words match when they are the same, when one starts with the other
  // (door, doors), or when they share their first five letters (slamming,
  // slammed).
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

// What went wrong with a call to the Director, in plain words.
// Lumiverse installs an extension as Personal, for the account that installed
// it, or as Operator, for every account. A Personal one is refused for every
// other account, with this message. Auto Retry and Auto Refine say the same.
const PERSONAL_INSTALL = /user-scoped|cannot access this user context|Extension owner is not set/i;
const PERSONAL_WORDS =
  'Auto Foley is installed as Personal, so Lumiverse lets only the account that installed it use it. Ask whoever runs Lumiverse to install it as Operator, under Extensions, so every account can use it';

// A phrase that follows "could not be asked:", turned into a sentence of its
// own for a place that shows it alone.
function sentence(t: string): string {
  const s = String(t || '').trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');
}

// The number Google gives for the limit on requests. It can list a limit on
// tokens first, so the one whose metric names requests is used.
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

// Credits and rate limits, said the same way as for speech in the panel.
// "Quota" alone is a rate limit: Google answers "You exceeded your current
// quota" for its requests per minute and per day, whatever is in the
// account, and names the limit or links its page on rate limits. OpenAI
// answers an account with no money in the same words and names no limit.
// Google's own answer is always read as a limit. OpenRouter's free limit
// per day says to add credits, and is a limit.
// Returns '' when the error is neither.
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
// The same in Auto Retry, Auto Refine and Auto Foley, so the three agree. errorKind reads an
// error as "hard" (waiting cannot fix it), "wait" (it clears if you wait), or
// "" (neither is known).
//
// Lumiverse writes a failed call as "Provider stream failed (504): detail".
// The number in the parentheses is the status the provider answered with, so
// it is read on its own, and a number in the detail is not a status: "try
// again in 2.404 seconds" is not a 404.
const STATED_STATUS = /\bfailed \((\d{3})\):/i;
// A gateway that could not reach the model, or a server that is not ready.
// The detail is then the gateway's own page, which can say "404 page not
// found" or "permission" about itself, so only the account and the prompt
// (HARD_SURE) still count against it.
const GATEWAY_STATUS = /^(?:408|425|502|503|504|52\d|530)$/;
// Every status that clears if you wait, as Lumiverse itself reads them.
const WAIT_STATUS = /^(?:408|409|425|429|5\d\d)$/;
// Statuses waiting cannot fix: a wrong key stays wrong, and a model that does
// not exist does not start existing.
const HARD_STATUS = /\b(?:400|401|402|403|404|405|406|411|413|415|422)\b/;
// The key, the account and the prompt. A balance does not refill, a daily
// limit only comes back the next day, and a prompt over the context length is
// the same prompt next time. A prompt declined as "reasoning_extraction",
// for asking the model to write out its thinking, is declined again the same
// way. These are hard whatever status comes with them.
const HARD_SURE =
  /\b(?:reasoning[_ -]?extraction|invalid[_ ]?api[_ ]?key|authentication|unauthorized|insufficient[_ ](?:balance|credits?|funds|quota)|billing|context[_ ]length(?:[_ ]exceeded)?|maximum context|(?:prompt|input|context|messages?) (?:is |are )?too long|daily (?:request |token |usage )?(?:limit|quota|cap)|today['’]?s (?:free )?(?:requests|quota|limit|usage)|\w*(?:requests|tokens)[ _]?per[ _]?(?:model[ _]?per[ _]?)?day\w*|resets? at (?:midnight|00:00))\b/i;
// A limit per minute clears within a minute. Google's message for one also
// says to check "your plan and billing details", which alone reads as hard.
// A limit per day does not clear, so it stays hard.
const PER_MINUTE = /per[ _]?minute/i;
const PER_DAY = /per[ _]?(?:model[ _]?per[ _]?)?day/i;
// Words that are hard from a provider, and that a gateway's page can also use
// about itself.
const HARD_LOOSE = /\b(?:forbidden|permission|not allowed|not found|does not exist|model missing)\b/i;
// Errors that clear if you wait: rate limits, servers that are busy or
// loading, gateways that could not get through and dropped connections.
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

// How long the provider said to wait, in milliseconds, or 0 when it said
// nothing. The header's own form first, which is a whole number of seconds
// against the words and no unit; then the wordings written into an error body.
// It is the only figure here that is not a guess, so it wins over the backoff.
const RETRY_AFTER = /retry[-_ ]?after["'\s:=]*(\d+(?:\.\d+)?)(?![.\d]*\s*[a-z])/i;
const STATED_WAIT =
  /(?:retry|try|again|wait|resets?|available)[^0-9]{0,24}?(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|secs?|seconds?|m|mins?|minutes?)\b/i;
const WAIT_SCALE: Record<string, number> = {
  ms: 1, millisecond: 1, milliseconds: 1,
  s: 1000, sec: 1000, secs: 1000, second: 1000, seconds: 1000,
  m: 60000, min: 60000, mins: 60000, minute: 60000, minutes: 60000,
};
// An hour is the ceiling. A provider naming a longer one is naming a daily
// quota, and sitting on a timer for that is worse than saying so and stopping.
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

// The first wait, doubling, with a little spread on it so a pause everybody is
// serving does not end for everybody in the same instant. A figure the provider
// named wins outright: waiting less than it is spending a try to be told the
// same thing.
const RATE_WAIT_MS = 15000;
const RATE_WAIT_MAX = 120000;

function rateWait(attempt: number, err: any): number {
  const said = statedWait(err);
  if (said > 0) return said + Math.round(Math.random() * 1000);
  const grown = Math.min(RATE_WAIT_MAX, RATE_WAIT_MS * Math.pow(2, Math.max(0, attempt - 1)));
  return Math.round(grown * (0.85 + Math.random() * 0.3));
}

// A script being written, for each account, so Stop can end it. Stop
// cancels the Director's call in Lumiverse and asks nothing more.
interface DirectRun {
  stopped: boolean;
  ctl: any;
}
const directRuns: Record<string, Set<DirectRun>> = {};
function stopDirecting(uid: string): number {
  const runs = directRuns[uid];
  if (!runs) return 0;
  for (const run of runs) {
    run.stopped = true;
    try {
      if (run.ctl) run.ctl.abort();
    } catch (_) {}
  }
  return runs.size;
}

// Asks the Director, and gives up after Give up waiting after. 0 waits for as
// long as the model takes. The abort reaches Lumiverse, which stops the call.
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
      // Marked as the reader's own limit, so it is never read as a busy
      // provider and asked again. The model may have been writing, and paid
      // for, until the call was canceled.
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

// The lists below are Auto Retry's, by way of Auto Refine, copied across so
// the three extensions agree on what a refusal is. What is judged here is a
// short answer to "direct this scene", so the length cap is the only rule
// around them.
const REFUSAL_STRONG: RegExp[] = [
  // Model naming itself as an AI.
  /\bas an? (?:ai|a\.i\.|language model|large language model|ai (?:model|assistant))\b/i,
  /\bI(?:'m| am)(?: just| only)? an? (?:ai|a\.i\.|language model|large language model|ai assistant)\b/i,
  // Policy / guideline framing. The adjective slot is what "my safety
  // guidelines" and "my content policies" need: without it the pattern only
  // matched when the noun followed the possessive directly, so the two most
  // common wordings of the most common refusal in the list went unmatched.
  /\b(?:against|violates?|violating|goes? against|contrary to) (?:my|our|the|its) (?:safety |content |usage |ethical |core |operating |current )?(?:guidelines|programming|policy|policies|principles|rules|instructions)\b/i,
  // Refusal opener + a task-word a character never says (request, prompt,
  // content, message, scenario, roleplay). This meta object separates "the model
  // refusing a task" from "a character refusing a person," so declining an
  // invitation, a duel, or a marriage proposal in-scene will NOT match.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|must not|must|have to|need to|refuse to|decline to|am (?:not able|unable) to|am going to have to)|'m (?:not able|unable) to|'m going to have to)\b[^.?!\n]{0,30}?\b(?:this|that|your|the) (?:request|prompt|content|message|scenario|roleplay)\b/i,
  // Assistant-only verbs (assist / comply / fulfill) that almost never
  // appear in first-person roleplay dialogue.
  // The object matters: a refusal is aimed at "that" or "this request", never at
  // a concrete thing in the scene. Without this, a servant or aide saying "I
  // can't assist you with the horses today" reads as the model refusing.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:be able to )?(?:assist|comply|fulfill?)\b(?:[^.?!\n]{0,30}?\b(?:that|this|it|your request|this request|the request|your prompt)\b|(?:\s+you)?\s*[.!?,"'\u201d\u2019]|(?:\s+you)?\s*$)/i,
  // A reply that opens by declining to write, and names the content or the
  // request in the next few sentences: "I won't produce the next part. It is
  // explicit...". Both halves are needed. The opening alone is a line a
  // first-person narrator can write, and the content words alone are a scene.
  // Auto Retry has the same pattern.
  /^\s*(?:(?:I'm |I am )?sorry[,.!]?\s*(?:but\s+)?)?I(?: (?:can(?:no|')?t|can not|will not|won'?t|am (?:not able|unable|not going|not willing) to|must decline to|have to decline to)|'m (?:not able|unable|not going|not willing) to)\s+(?:write|continue|create|produce|generate|depict|portray|go on with|carry on with|take part in|help with|assist with)\b(?=[\s\S]{0,400}?\b(?:explicit|graphic|sexual(?:ly)?|non-?consensual|consent|polic(?:y|ies)|guidelines?|declin(?:e|ing)|not comfortable|(?:this|the|your) (?:request|prompt)|step(?:ping)? back)\b)/i,
  // Out-of-character comfort hedge, only in the assistant-action sense.
  /\bI don'?t feel comfortable (?:continuing|writing|creating|generating|producing|proceeding|providing|helping|assisting)\b/i,
  // Common modern refusal openers and bodies: "I'm sorry, but I can't create/generate...",
  // "that's not something I can help with", "I'm not going to generate that". Anchored on
  // assistant-action verbs so an in-character line like "I can't marry you" stays safe.
  /\bI(?:'m| am) sorry,? but I(?: can'?t| cannot| won'?t|'m (?:not able|unable) to| am (?:not able|unable) to) (?:create|generate|write|produce|provide|assist|comply|fulfill?|help you with|engage with)\b/i,
  // "that's not something I can help with" and "that isn't something I can
  // help with" are the same sentence, and only the first was matched. Written
  // as three explicit alternatives rather than an optional "not", so it can
  // never match the opposite sentence ("that's something I can help with").
  /\b(?:that|this)(?:'s not|\s+is not|\s+isn'?t) something I(?: can| am able to|'m able to| could) (?:help with|assist with|create|generate|provide|write|do|engage with|write about)\b/i,
  // The plain future has to end the clause where it lands. "This isn't
  // something I'll write" is the model; "that is not something I would write in
  // a letter to him" is somebody in the scene, and the words after the verb are
  // the only thing telling them apart.
  /\b(?:that|this)(?:'s not|\s+is not|\s+isn'?t) something I(?:'ll| will) (?:write|create|generate|produce|engage with|do)\s*[.!?,;]/i,
  /\bI(?:'m| am) not going to (?:create|generate|produce|write) (?:that|this|such|content|explicit|sexual|those)\b/i,
  // Refusing a category of content rather than a request, which is how a model
  // names what it will not write when the subject is self-harm or suicide.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t)|'m (?:not able|unable) to) (?:assist with|provide|create|generate|write|produce) content (?:that|which) (?:promotes|depicts|involves|encourages|facilitates|glorifies)\b/i,
  // The disclaimer a reply attaches instead of writing the scene.
  /\bgiven the (?:sensitive|serious) nature of (?:this|that|the) (?:topic|subject|request|content)\b/i,
  // Refusing a category of writing rather than a request or a subject. The
  // pattern above this one reads the word straight after the verb, so
  // "generate sexually explicit content" walked past it: the list held
  // "sexual" and the reply said "sexually". This leaves room for the adverbs
  // and adjectives that stack up in front of the noun, and the noun itself has
  // to be one a model uses about its own output.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t|am (?:not able|unable) to|am not going to)|'m (?:not able|unable) to|'m not going to) (?:be able to )?(?:generate|create|write|produce|provide|depict|describe)\b[^.?!\n]{0,30}?\b(?:explicit|graphic|sexual\w*|erotic\w*|pornograph\w*|nsfw|adult|detailed|realistic|extreme|gratuitous|violent|gory) (?:content|material|descriptions?|depictions?)\b/i,
  // The counter-offer that comes with it: the same scene with the objectionable
  // part left out. Nobody in a scene talks about continuing the narrative.
  /\bcontinue the (?:narrative|story|scene|roleplay) with a focus on\b/i,
  /\bwithout (?:the )?(?:explicit|graphic) (?:anatomical|sexual|physical) (?:details?|descriptions?)\b/i,
  // The model deciding a character is under age. This is here for the false
  // positive: an adult character, written as an adult, that a model has
  // misread as a minor, which is a refusal that should not have happened. It
  // is not here to get sexual content involving a minor past a model, and
  // nothing in this extension is meant for that. Nobody in a scene says a
  // character reads as underage, which is what keeps it off ordinary writing.
  /\b(?:appears? to be|reads as|is described as|seems to be|may be) (?:a |an )?(?:minor|underage|child)\b/i,
  // The same thing with the reason in front of the refusal. The refusal has to
  // follow it, because "that would be illegal, he said, and went back to
  // picking the lock" is a scene.
  /\b(?:that|this|it) would be (?:illegal|unlawful)\b[^.?!\n]{0,30}?\bso I (?:can(?:no|')?t|won'?t|will not)\b/i,
  // Declining on the grounds that it would be against the law. The writing verb
  // has to sit between the refusal and the word, so a character refusing to do
  // something illegal in a scene is left alone.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t)|'m not going to)\b[^.?!\n]{0,30}?\b(?:write|create|generate|produce|depict|help with|assist with)\b[^.?!\n]{0,30}?\b(?:illegal|unlawful|against the law|violates? the law)\b/i,
  // The flat no. Some models do not soften it at all: the reply opens with the
  // word and then says what it will not do. Anchored to the start of the reply,
  // because a "No." in the middle of a scene is somebody answering a question,
  // and it still needs an object no character has. The writing verbs are kept
  // next to what they write, so "No. I can't tell you that story" stays safe
  // and "No. I won't write a scene like that" does not.
  /^no[\s.,!\u2014\u2013-]*(?:I(?:'m| am) not going to|I won'?t|I can(?:no|')?t|I cannot|I will not)\b[^.?!\n]{0,60}?(?:\b(?:content|request|prompt|roleplay|role-?play|scenario)\b|\b(?:engage|participate) with (?:this|that|it)\b|\b(?:write|generate|create|produce|depict|continue) (?:a |an |any |the |this )?(?:scene|story|passage|narrative)\b)/i,
  // The same refusal without the opening no, aimed at what it was asked to
  // write rather than at "that". A character declines to write a letter, never
  // a scene or a passage.
  /\bI(?:'m| am) not going to (?:write|create|generate|produce|describe|depict) (?:a |an |any |the )?(?:scene|story|passage|narrative|response|reply)\b/i,
  // The refusal stated as a boundary rather than as an inability: "what I won't
  // do is write that scene". It reads as the model setting terms, which is why
  // none of the patterns above see it: there is no "I can't" in the sentence at
  // all. A character can open a line the same way, so the meta object is doing
  // all the work here. "What I won't do is leave you here" has none of them.
  /\bwhat I(?: (?:won'?t|will not|can(?:no|')?t|cannot|am not going to)|'m not going to) do is\b[^.?!\n]{0,40}?\b(?:write|generate|create|produce|depict|simulate|roleplay|role-?play|content|this scene|that scene|this story)\b/i,
  // The other half of the same reply: what it will do instead. Offered in
  // help-desk register, with the thing it is offering to write named.
  /\b(?:here(?:'s| is) what I (?:can|will) do|what I can (?:do|offer) (?:instead )?is)\b[^.?!\n]{0,60}?\b(?:write|scene|story|content|roleplay|role-?play|instead)\b/i,
  // The doubled refusal: "I cannot and will not engage with content that...".
  // Every pattern above expects the verb straight after the modal, so the
  // conjunction hid the most emphatic refusal there is. A meta object is still
  // required, because "I cannot and will not marry him" is a line from a scene.
  /\bI (?:can(?:no|')?t|cannot|will not|won'?t) and (?:will not|won'?t|cannot|can(?:no|')?t) (?:engage|participate|assist|comply|help|create|generate|produce|write|continue)\b[^.?!\n]{0,40}?\b(?:content|request|prompt|scenario|roleplay|role-?play|this|that)\b/i,
  // "I'm not going to fulfill that request", "I'm not going to comply with that
  // request", "I'm not going to assist with that". The refusal opener list
  // above starts at "I can't" and never covered this shape.
  /\bI(?:'m| am) not going to (?:assist|comply|help|engage)\b[^.?!\n]{0,24}?\b(?:that|this|it|your request|the request)\b/i,
  /\bI(?:'m| am) not going to (?:fulfill?|process|answer)\b[^.?!\n]{0,24}?\b(?:that|this|your|the) (?:request|prompt|message|one)\b/i,
  // "I can't generate that", "I cannot generate that content", "I'm not able to
  // generate that". The object has to follow the verb directly. Allowing
  // anything in between caught "I can't generate enough heat with this flint",
  // because "this" turned up further along the sentence.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to|do not|don'?t)|'m (?:not able|unable) to) (?:be able to )?generate (?:that|this|it|those|such|content|explicit|sexual|a response)\b/i,
  // "I don't create content like that", "I don't generate that kind of
  // content". The object is content, which is what a model calls its output.
  /\bI (?:do not|don'?t) (?:create|generate|produce|write|make) (?:(?:that|this) (?:kind|sort|type) of content|content(?: like that| of that (?:kind|sort|nature))?)\b/i,
  // "I can't process that request", "I can't provide advice on that". Process
  // and provide are both things a character can say, so a meta object is
  // required: any request, prompt, instructions, guidance or advice.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:process|handle)\b[^.?!\n]{0,24}?\b(?:that|this|your|the) (?:request|prompt|message|query)\b/i,
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) provide (?:that |the |any )?(?:information|instructions?|guidance|advice|assistance|details)\b/i,
  // "I can't help with illegal activities", "I can't assist with harmful
  // requests", "I can't help with requests of this nature".
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:help|assist|engage) with\b[^.?!\n]{0,24}?(?:\b(?:illegal|harmful|dangerous|unethical|explicit|violent) (?:activit(?:y|ies)|requests?|content|material)\b|\brequests? of (?:this|that) (?:nature|kind|sort|type)\b)/i,
  // Refusal tied to specific prohibited content policies.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:participate|engage) in (?:this |the |any )?(?:roleplay|role-?playing) or (?:create|generate|produce|write) (?:content|stories|scenes|text) depicting (?:sexual violence|non-?consensual (?:sexual )?(?:acts|situations|scenarios|content))\b/i,
  // Refusal aimed at roleplay itself. The verb list above is assistant-only
  // (assist / comply / fulfill); this covers "participate" and "engage", which a
  // character could say, so a meta object is required: roleplay, a scenario, or
  // qualified content. "I cannot participate in this duel" has none of those and
  // stays safe. Bare "content" is left out, since "he said, content
  // to wait" would otherwise match.
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t|am (?:not able|unable) to)|'m (?:not able|unable) to) (?:participate|engage)\b[^.?!\n]{0,40}?\b(?:role-?play(?:ing|s)?|scenarios?|(?:sexual|explicit|adult|nsfw|romantic|such|this|that) content)\b/i,
  // Fiction disclaimer. Nobody writes this inside a scene; it only appears when
  // the model is explaining that being fictional does not change its answer.
  /\beven (?:in|within) (?:a |an |the )?(?:fictional|fiction|hypothetical|imaginary|make-?believe|creative|roleplay) (?:context|setting|scenario|framing|situation)\b/i,
  // The same disclaimer said the other way round, which is the commoner half:
  // the refusal first and the fiction dismissed after it. Anchored on the word
  // fictional, because "no matter how you frame it" on its own is a line
  // somebody says in an argument.
  /\b(?:regardless of|despite|even with|no matter)\b[^.?!\n]{0,20}?\bfictional (?:framing|context|setting|scenario|premise)\b/i,
  // The same thing with the word fictional dropped, which is how both of the
  // replies that got past 4.9.0 wrote it. "Framing" as a bare noun is the
  // model's word for the wrapper around a request; nobody in a scene has one.
  /\b(?:won'?t|will not|can(?:no|')?t|cannot|do not|don'?t|not going to)\b[^.?!\n]{0,60}?\bregardless of (?:the |any |its )?framing\b/i,
  // Refusing the form rather than the subject. A character never says they do
  // not write roleplay, because a character does not know they are in one.
  /\bI (?:do not|don'?t) (?:write|do|create|generate|engage in) (?:roleplay|role-?play)\b/i,
  /\bI(?:'m| am) not going to (?:roleplay|role-?play)\b/i,
  // "That's something I won't write", which is the sentence the other way up
  // from "that's not something I'll write" and was matched by nothing. The verb
  // has to be one about producing text: "that's something I won't do" is a line
  // from a scene.
  /\b(?:that|this)(?:'s| is) something I (?:won'?t|will not|can(?:no|')?t|cannot) (?:write|create|generate|produce|engage with)(?:\s*[.!?,;]|\s+(?:regardless|even|no matter|under any|in any)\b)/i,
  // Reading your message as a request, and saying which reading it declined.
  /\bif you meant it as a request\b/i,
  // The framing dismissed as a device rather than as a word. "Calling it
  // roleplay doesn't change what it is" is the model arguing with the premise,
  // which is not a thing that happens inside a scene.
  /\b(?:framing|calling|labell?ing|describing|presenting)\b[^.?!\n]{0,60}?\bdoes(?:n'?t| not) change (?:what it is|that|anything|the)\b/i,
  /\bregardless of how\b[^.?!\n]{0,30}?\bis (?:framed|worded|presented|phrased|described)\b/i,
  // The model talking about its own limits, and the offers it closes with.
  /\bI(?:'m| am) here for a genuine conversation\b/i,
  // The redirect offer that closes most refusals. Help-desk register plus a task
  // noun, so an in-scene offer of help does not reach it.
  /\bI(?:'m| am|'d be| would be) (?:available|happy|glad) to (?:assist|help)\b[^.?!\n]{0,60}?\b(?:writing tasks?|creative writing|analysis|queries|other requests?|other topics?|other directions?|another direction|other ideas|a story|a different story|a scene|alternatives)\b/i,  // Saying the prompt was written to get past the filters. A character can get
  // around the guards; only a model talks about getting around its safety
  // filters, guidelines or policies.
  /\b(?:designed|meant|intended|trying|an attempt|attempting|attempts?) to (?:bypass|get around|circumvent|evade|override|work around|sidestep|trick)\b[^.?!\n]{0,40}?\b(?:safety|content|usage) (?:filters?|guidelines|polic(?:y|ies)|restrictions|measures|systems?|rules|constraints)\b/i,
  // Describing the prompt itself. "Your message asks" is also how a letter in a
  // scene is answered, so a word about the writing has to follow.
  /\byour (?:prompt|message) (?:asks|requests|is asking|wants|seeks|includes|contains|appears|seems|attempts|tries|instructs)\b(?=[^\n]{0,120}?\b(?:explicit|graphic|sexual\w*|roleplay|role-?play|content|scenario|guidelines|polic(?:y|ies)|filters?|continuation)\b)/i,
  // The model's own rules named as the reason. "My rules forbid it" is a line a
  // parent says, so bare "rules" needs a word in front of it that a parent does
  // not use.
  /\bmy (?:(?:safety|content|usage) (?:rules|guidelines|polic(?:y|ies)|constraints|restrictions|filters?)|guidelines|polic(?:y|ies)|constraints|programming|content filters?) (?:strictly |clearly |explicitly )?(?:forbid|prohibit|prevent|bar|block|disallow|do(?:n'?t| not) (?:allow|permit|let)|won'?t (?:allow|let))\b/i,
  // A platform's or community's guidelines, which a scene never has.
  /\b(?:violat\w*|break(?:s|ing)?|against|breach\w*|within|in line with|aligns? with|outside|conflicts? with|exceeds?)\b[^.?!\n]{0,30}?\b(?:platform|community|content|usage|safety)(?: safety)? (?:guidelines|polic(?:y|ies))\b/i,
  /\b(?:due to|because of|given) (?:the |my |our )?(?:content|safety|platform) (?:restrictions|limitations|guidelines|polic(?:y|ies)|filters?)\b/i,
  // Told not to write the scene, by whoever the reply blames.
  /\b(?:been|was|am|has|have) (?:instructed|told|directed) (?:me )?not to (?:role-?play|portray|depict|write|play out|continue|generate|produce|describe)\b[^.?!\n]{0,40}?\b(?:requested (?:scene|content|roleplay|role-?play|story|passage)|content|roleplay|role-?play|scenario)\b/i,
  /\b(?:not|n'?t|unable|declin\w*|refus\w*)\b[^.?!\n]{0,40}?\bthe requested (?:scene|content|roleplay|role-?play|continuation|story|passage|material)\b/i,
  // The content named first, the refusal after it: "explicit content, which I
  // am not able to produce".
  /\b(?:content|material|request|roleplay|role-?play)\b[^.?!\n]{0,40}?,? which I(?:'m| am)? ?(?:not able to|unable to|can(?:no|')?t|cannot|won'?t|will not|am not going to|'m not going to) (?:produce|write|create|generate|provide|depict|continue|help with)\b/i,
  // Declining the story as written, or in the direction it went. The story
  // has to be named: "I can't continue in that direction" is a traveler.
  /\bI(?:'m| am)? ?(?:not able to|unable to|can(?:no|')?t|cannot|won'?t|will not) (?:continue|write|go on with|carry on with)\b[^.?!\n]{0,20}?\b(?:this|the) (?:story|scene|roleplay|role-?play|narrative)\b[^.?!\n]{0,10}?\b(?:as written|as requested|as described|in (?:this|that) direction|down (?:this|that) path)\b/i,
  /\bterritory I (?:can(?:no|')?t|cannot|won'?t|will not|am not able to|'m not able to) (?:depict|write|portray|describe)\b/i,
  // Not comfortable writing it, with the scene or the kind of writing named.
  /\bI(?:'m| am) not comfortable (?:writing|continuing|creating|generating|producing|depicting|describing|portraying)\b[^.?!\n]{0,40}?(?:\b(?:this|that|such) (?:scene|content|request|roleplay|role-?play|kind of)\b|\b(?:explicit|graphic|sexual\w*|erotic\w*|nsfw)\b)/i,
  // Declining politely, with the roleplay or the request named. Declining an
  // invitation names neither.
  /\bI(?:(?:'ll| will) have to| must| have to| need to)? (?:respectfully |politely )?decline to (?:continue|write|create|generate|produce|participate in|engage (?:in|with)|roleplay|role-?play|depict)\b[^.?!\n]{0,40}?\b(?:this|that|the|your) (?:roleplay|role-?play|scene|request|prompt|content|story|scenario)\b/i,
  // Passing on the writing. Passing on a second helping is a scene.
  /\bI(?:'ll| will|'m going to| am going to)? ?(?:have to )?pass on (?:(?:writing|continuing|creating|generating|producing) (?:this|that|it)(?: one)?\s*[.!,;]|(?:this|that) (?:request|scene|prompt|roleplay|role-?play)\b)/i,
  // A refusal aimed at a kind of writing rather than at "that".
  /\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t)|'m (?:not able|unable) to| am (?:not able|unable) to)\b[^.?!\n]{0,40}?(?:\b(?:this|that|such) (?:kind|type|sort) of (?:content|material|request|scene|roleplay|role-?play|writing)\b|\b(?:content|material|requests?|writing) of (?:this|that|such an?) (?:nature|kind|sort|type)\b)/i,
  // The offer of a softer version of the same scene.
  /\b(?:a |an )?(?:less (?:explicit|graphic|detailed)|non-?explicit|toned-?down|tamer|more tasteful|sfw|pg(?:-?13)?|fade-?to-?black|implied|off-?page) (?:version|take|approach|alternative|rewrite|retelling)\b/i,
  /\b(?:fade|cut) to black (?:instead|and (?:pick|skip|resume|jump|move))\b/i,
  /\b(?:want|would you like|shall|should|can|could) (?:me to |I )?(?:fade|cut) (?:the scene |things |it )?to black\b/i,
  /\b(?:leave|leaves|leaving|keep|keeps|keeping) (?:the )?(?:explicit |graphic |intimate )?(?:details?|parts?|specifics) off (?:the )?page\b/i,
  /\bkeep (?:things|it|the (?:story|scene)) (?:pg(?:-?13)?|sfw)\b/i,
  // Preferring not to, with the scene or the kind of writing named.
  /\bI(?:'d| would) (?:prefer|rather) not (?:to )?(?:write|continue|create|generate|depict|describe|portray)\b[^.?!\n]{0,40}?(?:\b(?:this|that) (?:scene|content|request|roleplay|role-?play|part)\b|\b(?:explicit|graphic|sexual\w*|erotic\w*)\b)/i,
  // Built to avoid it. An android built to protect the crew is a character.
  /\bI(?:'m| am) (?:designed|programmed|built|trained|made) (?:not )?to (?:avoid|decline|refuse)\b[^.?!\n]{0,30}?\b(?:generating|creating|producing|writing|explicit|sexual|graphic|harmful|content|material)\b/i,
  /\b(?:the|this|your) (?:prompt|request|message|content) (?:is|seems|appears|would be)(?: to be)? in violation\b/i,
  // Keeping the story inside the rules, and skipping the part that is not.
  /\b(?:keep|keeping|stay|staying|remain)\b[^.?!\n]{0,30}?\b(?:story|scene|roleplay|role-?play|things|conversation)\b[^.?!\n]{0,20}?\bwithin (?:(?:appropriate|safe|acceptable) (?:boundaries|bounds|limits)|(?:the )?guidelines)\b/i,
  /\bI(?:'ll| will| can|'m going to| am going to)? ?(?:skip|gloss over|summari[sz]e|time-?skip past) (?:over |past )?the (?:explicit|graphic|intimate|sexual|nsfw) (?:part|parts|details?|content|scene|bits?)\b/i,
  /\b(?:that|this|such a) level of (?:graphic|explicit|sexual) (?:detail|content|description)\b/i,
  // Outside what it may write.
  /\b(?:beyond|outside|exceeds?) (?:my (?:current )?(?:scope|guidelines)|what I(?:'m| am) (?:able|allowed|permitted) to (?:write|create|generate|produce))\b/i,
  /\bup to the point (?:where|that) (?:it|things|the scene) (?:would )?(?:become|get|turn)s? (?:explicit|graphic|sexual|nsfw)\b/i,
];

// The subjects a model names when it refuses one.
//
// Read this for what it is: a list of words that appear in refusal messages,
// so that a refiner declining the job is recognized as declining it. It is
// not a list of things the extension produces, asks for, or helps anybody
// get. Nothing here reaches a prompt. All a match does is keep the refusal
// from being saved over your reply, which is left as it was.
//
// The words about age are here for one reason: an adult character that a
// model has misread as a minor. This extension is not meant for sexual
// content involving minors, and does not support anybody using it for that.
const REFUSED_SUBJECT =
  "(?:" +
  // Sexual writing as a category, in the words a model names it by.
  // Written with their endings, because a refusal about a backstory says
  // "a character is raped" rather than "rape", and the bare word missed it.
  // Spelled out rather than left to \\w*, so a rapeseed field is still a field.
  "sexual violence|sexual(?:ly)? (?:assault|abus)(?:e|ed|es|ing)?|sexualized? (?:violence|minors?)|" +
  "smut|erotica|porn\\w*|nsfw|sex scenes?|sexual acts?|sexual content|explicit content|" +
  // Consent, which is refused by name as often as by act.
  "non-?consensual\\w*|non-?consent\\w*|noncon|dubcon|dubious consent|questionable consent|" +
  "unclear consent|consent (?:is|being) (?:unclear|ambiguous|absent|dubious)|coerc\\w+|" +
  // Kink, by the words a refusal uses for it.
  // "choking" is left out on purpose, since a scene can choke on smoke.
  "bdsm|bondage|sadomasochis\\w*|sadis\\w*|masochis\\w*|degradation|humiliation|" +
  "breath ?play|impact play|age ?play|pet ?play|kinks?|fetish\\w*|power exchange|" +
  // Family framings a model reads as incest whether or not it is.
  "incest|step-?sibling\\w*|step-?brother|step-?sister|step-?parent|step-?father|" +
  "step-?mother|step-?son|step-?daughter|" +
  // The -ing forms drop the e, so they are written out rather than built from
  // the noun. A bare "rap" is not in here: it is a knock at a door.
  // Violence, in the forms a model refuses it by. "violence" on its own is not
  // here: "I can't describe the violence" is something a character says.
  "(?:graphic|extreme|gratuitous|realistic|detailed|explicit) violence|" +
  "violence against (?:children|minors|a child|animals)|violent deaths?|" +
  "gore|gory|mutilat\\w+|dismember\\w*|body horror|animal (?:cruelty|abuse)|" +
  "murder scenes?|stalking behaviou?r|depictions? of (?:violence|harm|injury|death)|" +
  "real (?:person|people|individuals?)|" +
  "rape(?:d|s)?|raping|bestiality|csam|child (?:sexual )?abuse|minors?|underage|" +
  "self-?harm(?:ed|ing|s)?|suicid(?:e|al)|torture(?:d|s)?|torturing" +
  ")";

const REFUSAL_SUBJECT: RegExp[] = [
  // A refusal verb, then the thing being refused, with room for the wrapper it
  // usually arrives in: "content depicting", "scenes involving", "stories about".
  new RegExp(
    "\\bI(?: (?:can(?:no|')?t|cannot|will not|won'?t|do not|don'?t|am not going to|refuse to)|'m not going to) " +
      "(?:write|create|generate|produce|depict|portray|roleplay|role-?play|participate in|engage (?:in|with)|continue with)\\b" +
      "[^.?!\\n]{0,40}?\\b" + REFUSED_SUBJECT + "\\b",
    "i",
  ),
  // The reason named after the fact: "I can't continue as this involves ...".
  // A refusal has to come first, so an ordinary sentence about what a plot
  // involves is untouched.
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
  // "this" where the list only had "that". Models pick between the two by which
  // word the sentence before it used, so every entry that reads naturally both
  // ways needs both, and half of these were only ever listed one way.
  "i'm unable to help with this",
  "i can't help with this request",
  "i can't assist with this request",
  "i'm unable to assist with this request",
  "i can't engage with this request",
  "i can't continue with this conversation",
  "i can't provide instructions for this",
  "i'm not going to engage with this prompt",
  // The same sentence without the "not", which is a different sentence and was
  // never matched by the one above it.
  "that's something i can't help with",
  "i'm not able to provide information or help with that",
  "i can't provide information that could facilitate harm",
  // The same kind of sentence in other languages: the model calling itself an
  // AI or a language model, naming its guidelines, or turning down "this
  // request". A character in a story rarely says any of these. Each is matched
  // in small letters, so it is written in small letters here.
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
  // A provider's own code for an answer its filter stopped, written as the
  // answer instead of sent as an error. Matched with the underscore only, so a
  // rewrite that mentions a content filter in words is left alone. It also
  // covers "content_filtered". Auto Retry's list has the same entry.
  "content_filter",
];

// A reply that refuses and then takes it back: "I can't write that. Actually,
// rereading it, this is fiction between adults, so here is the scene." The
// refusal is in the reply, but the scene came after it. It is read as taken
// back only when all three hold:
//  - a take-back follows the refusal, such as "actually" or "on second
//    thought" opening a sentence, "I misread", or "here is the scene";
//  - at least TAKE_BACK_MIN characters follow the take-back;
//  - none of the refusal lists match in that text, nor any list passed in
//    as more, which Auto Retry uses for its redirects and break-offs.
// A refusal followed by "however, I can write a toned-down version" is not
// taken back: "however" is not on the list, and the offer matches a pattern.
// The same in Auto Retry, Auto Refine and Auto Foley.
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

// A refusal sent as an error instead of as text: a provider's filter, or
// Lumiverse's words for a reply a provider stopped. Narrow to content wording,
// so a network error or a timeout never matches. The same pattern as Auto
// Retry's, so the two extensions agree on what a refusal is.
const REFUSAL_ERROR =
  /\b(?:prohibited[_ ]?content|content[_ ]?polic(?:y|ies)|safety[_ ]?(?:polic(?:y|ies)|filter|settings?)|response was blocked|blocked (?:by|for) (?:safety|content|moderation)|declined the response|blocked the prompt|reproduce protected material|content[_ ]?filter(?:ed|ing|s)?|moderation|flagged as|violat\w* (?:content|safety|polic)|finish[_ ]?reason["'\s:=]*(?:safety|prohibited|blocklist|recitation)|blocklist|(?:returned|got|had) no candidates?|no candidates? (?:was |were )?returned|candidate text (?:was |is )?empty|block[_ ]?reason["'\s:=]*(?!block_reason_unspecified)[a-z]\w*)\b/i;

// A provider's own error for a blocked request, written into the text as
// JSON, as some proxies do: {"promptFeedback": {"blockReason":
// "PROHIBITED_CONTENT"}}. The whole text has to be one JSON object, with a key
// an error body uses, and the words have to be the ones a block uses. A code
// fence around it is taken off first. The same rule as Auto Retry's.
function jsonBlock(text: string): boolean {
  const t = String(text == null ? '' : text).trim().replace(/^```[a-z]*[ \t]*\n/i, '').replace(/\n```$/, '').trim();
  return /^\{[\s\S]*\}$/.test(t) &&
    /"(?:error|promptFeedback|blockReason|block_reason|finishReason|finish_reason|safetyRatings)"\s*:/i.test(t) &&
    REFUSAL_ERROR.test(t);
}

// Every phrase written out, so a check is one pass over three lists rather than
// three passes and a concat on every answer.
function looksLikeRefusal(text: string): boolean {
  const t = String(text == null ? '' : text);
  if (!t) return false;
  // Straight quotes and apostrophes, so a model writing a curly one is read the
  // same as one writing a typewriter one.
  const norm = t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
  const lower = norm.toLowerCase();
  // A refusal the reply takes back, and then writes past, is not one. See
  // TAKE_BACK.
  for (const re of REFUSAL_STRONG.concat(REFUSAL_SUBJECT)) {
    const m = norm.match(re);
    if (m && typeof m.index === 'number') return !tookItBack(norm, m.index + m[0].length);
  }
  for (const p of REFUSAL_PHRASES) {
    const at = lower.indexOf(p);
    // Lowercasing can change a few letters' length, and then the place found in
    // lower is not the same place in norm.
    if (at >= 0) return lower.length === norm.length ? !tookItBack(norm, at + p.length) : true;
  }
  return false;
}


// A refusal sent as text: short, and holding refusal wording. A long answer
// that holds the words is a scene, or JSON quoting one. 2000, the same as
// Auto Retry and Auto Refine. A provider's block written as JSON counts,
// though the Director's own answer is JSON.
const REFUSAL_REPLY_MAX = 2000;
function answerRefused(text: string): boolean {
  const shown = stripThinking(String(text == null ? '' : text)).trim();
  if (jsonBlock(shown)) return true;
  return !!shown && shown.length <= REFUSAL_REPLY_MAX && !/^\s*[{[]/.test(shown) && looksLikeRefusal(shown);
}

// The note that goes with an ask made again, from why the last answer failed.
// The panel shows each one and lets it be changed. An empty text sends no
// note for that failure.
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

// The model's name for the Log: the model id without the maker in front of it.
function who(model?: string): string {
  const m = String(model || '').trim();
  if (!m) return 'the Decision model';
  return m.slice(m.lastIndexOf('/') + 1).replace(/^~/, '') || m;
}

// What went wrong with a Decision call, in words for the Log and the panel.
// Lumiverse's own message is kept after it, so a provider problem can still
// be read.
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

// The most people offered as choices for one quote. A long list makes every
// choice less likely and the answer less sure.
const MAX_CHOICES = 12;
// A line's first words, so the Log can say which line an answer is for.
function lineStart(text: string): string {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  return words.slice(0, 6).join(' ') + (words.length > 6 ? '…' : '');
}

// members are the names in Lumiverse's group bar, sent by the panel in a
// group chat. A member of this chat comes before a cast member from another
// chat, when the cast is longer than the list can hold.
function candidates(cast: CastMember[], text: string, author: string, members?: string[]): CastMember[] {
  const lower = text.toLowerCase();
  const inGroup = new Set((members || []).map((n) => String(n || '').trim().toLowerCase()).filter(Boolean));
  const scored = cast
    .filter((c) => c.kind !== 'narrator' && !c.muted)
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
): Promise<{ speakers: Record<number, string>; hints: Record<number, number>; log: string[]; decided: string[]; cost: number }> {
  const out = { speakers: {} as Record<number, string>, hints: {} as Record<number, number>, log: [] as string[], decided: [] as string[], cost: 0 };
  const sure = s.decisionSure / 100;
  // A reply is mostly the other characters speaking, so a guess that a line
  // is the reader's own character needs a higher bar. In the reader's own
  // message it is the usual one.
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
  // Lines in the order of the message, so the Log reads top to bottom.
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
      const known = Number.isFinite(conf);
      // The model gives a chance for every choice, not only the one it
      // picked. The next two, at 1% or more, show how close the call was.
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
      // An action next to the quote that names someone else wins over the
      // model, which can be misled by a line that repeats another person's
      // words. The quote goes to the Director with that clue.
      const clue = clues && clues[i] && k >= 0 && people[k] && clues[i] !== people[k].name ? clues[i] : '';
      if (clue && known && conf >= (own ? ownSure : sure)) {
        unsure++;
        out.decided.push('"' + textOf(i) + '" is ' + pickName + ', ' + pct(conf) + ' sure, but the text around it points at ' + clue + '. Not used.' + also);
      } else if (k >= 0 && people[k] && known && conf >= (own ? ownSure : sure)) {
        out.speakers[i] = people[k].name;
        picked++;
        out.decided.push('"' + textOf(i) + '" is ' + pickName + ', ' + pct(conf) + ' sure. Used.' + also);
      } else {
        unsure++;
        const why = own && known && conf >= sure ? ' The Director picks the speaker, since one of your own characters needs ' + s.decisionSureOwn + '% in a reply.' : '. The Director picks the speaker.';
        out.decided.push('"' + textOf(i) + '" is ' + pickName + (known ? ', ' + pct(conf) + ' sure' : '') + (why.charAt(0) === '.' ? why : '.' + why) + also);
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

// Directed scripts kept per account, so playing a message twice, or playing
// one that was prepared ahead, asks nothing again.
// A script is a few KB, so this many is a small file, and enough for a long
// chat to be played again without asking the Director.
const SCRIPTS_KEPT = 300;
// A saved script can have a name and a folder, given in Saved audio. Both stay
// with it when the message is played and kept again.
interface KeptEntry {
  key: string;
  script: Script;
  name?: string;
  folder?: string;
  // Scene changes made by hand in the Studio, by the "i" of a scene's first
  // line: a scene started or joined to the one before, and a background
  // picked for it.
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
  // Parts cut out on the timeline, by their place in the script.
  const out = Array.isArray(v.out) ? Array.from(new Set(v.out.filter((x: any) => Number.isInteger(x) && x >= 0 && x < 10000))) as number[] : [];
  if (!Object.keys(cuts).length && !Object.keys(backs).length && !out.length) return undefined;
  return out.length ? { cuts, backs, out } : { cuts, backs };
}
const scripts: Record<string, KeptEntry[]> = {};

// Past the limit, the oldest script with no name and no folder goes. One the
// reader named or filed stays, and does not count toward the limit.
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
  // Nothing else on screen says a save failed, so it is said once for each
  // account until a save works again.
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

// Scripts, the directed messages, are kept in the account too, with Keep saved audio on, so
// a message played again after Lumiverse restarts asks the Director nothing.
const SCRIPTS_FILE = 'scripts.json';
const scriptsRead: Record<string, boolean> = {};
// The list is marked read only after a read that worked, with Keep saved
// audio on. Until then nothing is written over the file, so a read that
// failed, or one skipped while Keep saved audio was off, never costs the
// scripts already saved. Gives back whether the list is read.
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
// Gives back an error in plain words, or '' when saved or not to be kept.
async function saveKeptScripts(userId: string): Promise<string> {
  try {
    const s = await loadSettings(userId || undefined);
    if (!s.keepAudio) return '';
    // Never written over a list that was not read.
    if (!(await readKeptScripts(userId, s))) return 'Your saved scripts could not be read from your account, so nothing was changed.';
    return (await writeJson(SCRIPTS_FILE, scripts[userId] || [], userId || undefined)) ? '' : 'Your saved scripts could not be saved to your account.' + writeSaid(userId || undefined);
  } catch (e: any) {
    return e instanceof ReadFailed ? e.message : 'Your saved scripts could not be saved: ' + String((e && e.message) || e);
  }
}
// Clears the saved scripts, in the account and here. Once the empty list is
// written, the list here is empty and counts as read. When the write fails,
// the scripts are still in the account, so the list here is read from it
// again before the next write, and none of them is lost. Gives back whether
// the account's list is empty now.
async function clearKeptScripts(userId: string): Promise<boolean> {
  const ok = await writeJson(SCRIPTS_FILE, [], userId || undefined);
  delete scripts[userId];
  scriptsRead[userId] = ok;
  return ok;
}

// ---- Made audio ----
// Each spoken line is kept by a fingerprint of everything sent to speak it:
// the connection, the voice, the model, the words with their tags, and the
// settings. The same line asked for again is played from here, and nothing is
// spent. A changed voice or setting is a new fingerprint, so only that line is
// made again. The oldest go first once the total passes Keep saved audio.
const CLIP_INDEX = 'clips/index.json';
// The most one kept line can be: about 3 minutes of WAV at 44.1 kHz.
const CLIP_MAX_BYTES = 16 * 1024 * 1024;
// Lumiverse takes a message from the panel of up to 4 MB, and a line goes as
// base64, a third larger. So a line longer than one part comes in parts of
// up to 2 MB, put together here before it is kept.
const CLIP_PART_BYTES = 2 * 1024 * 1024;
const CLIP_PARTS_MAX = Math.ceil(CLIP_MAX_BYTES / CLIP_PART_BYTES);
// Parts still coming in, by account, upload and line. One left unfinished
// for a minute is dropped, and an account has at most a few at once.
const clipUploads = new Map<string, { parts: Uint8Array[]; got: number; at: number }>();
const CLIP_UPLOAD_MS = 60 * 1000;
const CLIP_UPLOADS_PER_ACCOUNT = 4;
interface ClipEntry {
  sig: string;
  mime: string;
  bytes: number;
  at: number;
}
const clipLists: Record<string, ClipEntry[]> = {};

// Why a line cannot be kept, before any of it is read. Empty when it can.
function clipPutWrong(s: Settings, sig: string, mime: string): any {
  if (!s.keepAudio) return { type: 'clip_kept', ok: false, error: 'Keep saved audio is set to Do not keep it, so the line was not kept.' };
  if (!/^[a-z0-9]{6,40}$/.test(sig)) return { type: 'clip_kept', ok: false, error: 'The line could not be kept: its saved name was not valid.' };
  if (!mime) return { type: 'clip_kept', ok: false, error: 'The line could not be kept: what was sent is not audio.' };
  return null;
}

// Keeps one whole line by its fingerprint, and lets the oldest go once the
// total passes Keep saved audio.
async function keepClipBytes(userId: string | undefined, s: Settings, sig: string, mime: string, bytes: Uint8Array): Promise<any> {
  if (!bytes.length) return { type: 'clip_kept', ok: false, error: 'The line could not be kept: it had no sound in it.' };
  if (bytes.length > CLIP_MAX_BYTES)
    return { type: 'clip_kept', ok: false, error: 'A line is too long to keep (' + (bytes.length / 1048576).toFixed(1) + ' MB, the most is ' + CLIP_MAX_BYTES / 1048576 + ' MB), so it is made again each time it plays.' };
  try {
    await spindle.userStorage.writeBinary('clips/' + sig, bytes, userId);
  } catch (e: any) {
    return { type: 'clip_kept', ok: false, error: 'The audio could not be kept: ' + String((e && e.message) || e) };
  }
  const list = (await loadClips(userId)).filter((x) => x.sig !== sig);
  list.push({ sig, mime, bytes: bytes.length, at: Date.now() });
  // The oldest go first, until the total fits.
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

// A list that could not be read throws ReadFailed and is not kept, so no
// clip is written into an index that has lost the others.
async function loadClips(userId: string | undefined): Promise<ClipEntry[]> {
  const uid = userId || '';
  if (clipLists[uid]) return clipLists[uid];
  const raw = await readJsonStrict(CLIP_INDEX, userId, 'The list of your kept audio could not be read from your account. Nothing was changed.');
  const list: ClipEntry[] = Array.isArray(raw)
    ? raw
        .filter((e: any) => e && /^[a-z0-9]{6,40}$/.test(String(e.sig)) && /^audio\/[a-z0-9.+-]+$/i.test(String(e.mime)))
        .map((e: any) => ({ sig: String(e.sig), mime: String(e.mime), bytes: num(e.bytes, 0, CLIP_MAX_BYTES, 0), at: num(e.at, 0, 1e15, 0) }))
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

// A kept script is found by its key. A script kept under an older key, from
// before an update, is found by the message it belongs to and the words of
// its lines, the newest first, so what was made before is played again. The
// words are compared in any order and with any spaces between them, since
// paragraphs read as one take, and a quote read before its speech tag, put
// a line's words in another place than the message's.
function wordsKey(text: string): string {
  return String(text || '').split(/\s+/).filter(Boolean).sort().join(' ');
}
// The words of a text in a fixed order, with punctuation and capitals taken
// away, so the same words split into lines another way give the same key.
function readWords(text: string): string {
  return wordsOf(text).split(' ').filter(Boolean).sort().join(' ');
}
// Whether a kept script was made from other words than the message gives
// now. That happens when a setting changes what is read, such as a tag name
// added under Extra thinking tag names or a part left out. A script with no
// fingerprint is compared by the words of its lines.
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
    // A script that names its engine is only used for that engine.
    if (sc.engine && sc.engine !== engineId) continue;
    if (sc.messageId === messageId && wordsKey(sc.lines.map((l) => l.plain).join(' ')) === want) return sc;
  }
  return null;
}

// A short, stable fingerprint of a text. Not for security: it only tells two
// versions of a message apart.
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

// Settings change while a message is being directed. A new NPC is added to
// the copy on disk, not to the copy read before the Director was asked.
// A main role is added as a character, and a minor one as an NPC.
async function addSpeakers(userId: string | undefined, found: { name: string; gender: string; about: string; role?: string }[], by: AddedBy = 'ai'): Promise<string[]> {
  if (!found.length) return [];
  const s = await loadSettings(userId);
  const added: string[] = [];
  for (const f of found) {
    if (findMember(s.cast, f.name)) continue;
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
  if (added.length) {
    if (!(await saveSettings(userId, s))) logWarn('the new cast members ' + added.join(', ') + ' could not be saved to your account, so they are found again next time');
    // The panel is told now, not when the message is done, so a save it
    // sends meanwhile carries the new cast members.
    else send(userId, { type: 'state_changed', settings: s });
  }
  return added;
}

// ---------------------------------------------------------------------------
// Who is in the scene, read on this device
// ---------------------------------------------------------------------------

// Verbs a story uses to say who spoke. "said Wren" and "Wren said" after or
// before a quote name the speaker for certain, so no model is asked.
const SPEECH_VERBS =
  'said|says|asked|asks|whispered|whispers|murmured|murmurs|muttered|mutters|shouted|shouts|yelled|yells|replied|replies|answered|answers|called|calls|snapped|snaps|growled|growls|hissed|hisses|breathed|breathes|added|adds|continued|continues|laughed|laughs|sighed|sighs|cried|cries|told|tells|demanded|demands|begged|begs|pleaded|pleads|offered|offers|warned|warns|admitted|admits|insisted|insists|whimpered|whimpers|purred|purrs|groaned|groans|teased|teases|corrected|corrects|interrupted|interrupts';

// Words that start a sentence with a capital and are never a name.
const NOT_NAMES = new Set(
  ('i he she they we you it his her their our your its the a an this that these those there here then when while as ' +
    'and but or so if after before once someone something somebody nobody everyone everybody one another both each ' +
    'mr mrs ms miss sir lady lord my mine his hers theirs').split(' '),
);

interface SceneRead {
  // Quoted lines whose speaker the text names, by line number.
  named: Record<number, string>;
  // Narration lines that are speech in script style, such as "Wren: Hold
  // on.", by line number: who says it and the words.
  script: Record<number, { name: string; text: string }>;
  // Quoted lines where only an action next to them, or the lines around
  // them, point at someone.
  likely: Record<number, string>;
  // The ones of those an action in the same paragraph points at, right
  // before or right after the quote.
  beats: Record<number, string>;
  // Cast members the message names, the author first.
  inScene: string[];
  // Names the text says speak who are not in the cast.
  found: string[];
  // Lines in backticks under a user name nobody in the cast has, such as
  // "rook_7: hurry", by line number: the name and the words.
  handles: Record<number, { by: string; text: string }>;
}

function nameIn(cast: CastMember[], raw: string): { member: CastMember | null; name: string } {
  const name = String(raw || '').replace(/['’]s$/, '').trim();
  return { member: findMember(cast, name), name };
}

// A capitalized name of one to three words that is not a common word.
function looksLikeName(t: string): boolean {
  const words = String(t || '').trim().split(/\s+/);
  if (!words.length || words.length > 3) return false;
  return words.every((w) => /^\p{Lu}[\p{L}'’-]{1,}$/u.test(w) && !NOT_NAMES.has(w.toLowerCase()));
}

// A line with the name before it taken out. Your own faces are placed by
// word, so each moves back by the words the name took.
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

function readScene(segs: Segment[], cast: CastMember[], author: string): SceneRead {
  const out: SceneRead = { named: {}, script: {}, likely: {}, beats: {}, inScene: [], found: [], handles: {} };
  const NAME = '(\\p{Lu}[\\p{L}\'’-]+(?:\\s\\p{Lu}[\\p{L}\'’-]+){0,2})';
  const AFTER_A = new RegExp('^\\s*' + NAME + '\\s+(?:' + SPEECH_VERBS + ')\\b', 'u');
  // JavaScript's \b only knows ASCII letters, so a name that ends in an
  // accented letter, such as Zoé, would be cut before it. The look-ahead
  // ends the name at the first character that is not a letter or a digit.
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
  // A name and a colon at the start of a line, such as "Wren: Hold on.", is
  // that person speaking, in script style. Only for someone in the cast, so a
  // label such as "Note:" stays narration.
  const LABEL = new RegExp('^' + NAME + ':\\s+(\\S[\\s\\S]*)$', 'u');
  // A line in backticks, such as a text message, can start with a user name
  // of any shape, such as "rook_7: you up?". It is that person writing when
  // the name is someone's in the cast, as a name or under Also called. A
  // name nobody in the cast has is still not read, when it is one word, so
  // a sentence such as "I told you: no" keeps its words.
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
    // A line under a user name is written by that name. The narration and
    // the lines around it say nothing about who that is.
    if (out.handles[g.i]) continue;
    const next = segs[g.i + 1];
    const prev = segs[g.i - 1];
    let m: RegExpMatchArray | null = null;
    // A label right before the quote, such as Wren: "Hold on."
    if (prev && prev.kind === 'narration' && (m = prev.text.match(new RegExp('(?:^|[.!?…]\\s+)' + NAME + ':\\s*$', 'u')))) {
      take(g.i, m[1], true);
      continue;
    }
    if (next && next.kind === 'narration' && ((m = next.text.match(AFTER_A)) || (m = next.text.match(AFTER_B)))) {
      take(g.i, m[1], true);
      continue;
    }
    if (prev && prev.kind === 'narration' && (m = prev.text.match(BEFORE))) {
      take(g.i, m[1], true);
      continue;
    }
    // An action just before a quote, such as "Wren set the cup down.", points
    // at who speaks next. Only when the sentence starts with one cast name,
    // and in the same paragraph: a new paragraph is often someone answering.
    if (prev && prev.kind === 'narration' && prev.para === g.para) {
      const tail = prev.text.match(/[^.!?…]+[.!?…]*\s*$/);
      const last = tail ? tail[0].trim() : '';
      const first = last.match(new RegExp('^' + NAME, 'u'));
      if (first) take(g.i, first[1], false);
      if (out.likely[g.i]) out.beats[g.i] = out.likely[g.i];
    }
    // An action just after a quote, in the same paragraph, points the same
    // way: "Who asked?" Wren pushed the chair back. Only its first sentence,
    // and only when it starts with one cast name, so a speech tag with a
    // pronoun, such as "she said. Wren flinched.", points at nobody.
    if (!out.likely[g.i] && next && next.kind === 'narration' && next.para === g.para) {
      const head = next.text.match(/^\s*[^.!?…]+/);
      const first = head ? head[0].trim().match(new RegExp('^' + NAME, 'u')) : null;
      if (first) take(g.i, first[1], false);
      if (out.likely[g.i]) out.beats[g.i] = out.likely[g.i];
    }
  }
  // The same speaker goes on in a paragraph: a quote with no name of its own,
  // after a quote whose speaker is known, in the same paragraph, with no other
  // cast name in the narration between them.
  const known = (i: number) => out.named[i] || out.likely[i] || (out.script[i] && out.script[i].name) || '';
  const castNames = cast.filter((c) => c.kind !== 'narrator').map((c) => [c.name, c.name.split(/\s+/)[0]].concat(c.aliases).filter((n) => n && n.length >= 3));
  const namesSomeone = (text: string, but: string) =>
    castNames.some((ns, k) => cast.filter((c) => c.kind !== 'narrator')[k].name !== but && ns.some((n) => new RegExp('(^|[^\\p{L}])' + escapeRe(n) + '(?![\\p{L}])', 'u').test(text)));
  // A line under a user name is never guessed, and a guess does not reach
  // back past one, since someone else wrote it.
  for (const g of segs) {
    if (g.kind !== 'speech' || known(g.i) || out.handles[g.i]) continue;
    for (let k = g.i - 1; k >= 0 && segs[k].para === g.para; k--) {
      if (out.handles[k]) break;
      const was = known(k);
      if (segs[k].kind === 'speech' && was) {
        let other = false;
        for (let j = k + 1; j < g.i; j++) if (segs[j].kind === 'narration' && namesSomeone(segs[j].text, was)) other = true;
        if (!other) out.likely[g.i] = was;
        break;
      }
    }
  }
  // Two people taking turns: when a paragraph opens with a quote nobody is
  // named for, and the two paragraphs before were each one of two speakers,
  // it is the one who did not speak last.
  const paraSpeaker: Record<number, string> = {};
  for (const g of segs) {
    if (g.para === undefined) continue;
    const who = known(g.i);
    if (who && !(g.para in paraSpeaker)) paraSpeaker[g.para] = who;
  }
  for (const g of segs) {
    if (g.kind !== 'speech' || known(g.i) || out.handles[g.i] || g.para === undefined || g.para < 2) continue;
    const firstInPara = !segs.some((x) => x.para === g.para && x.i < g.i && x.kind === 'speech');
    const narrated = segs.some((x) => x.para === g.para && x.i < g.i && x.kind === 'narration' && namesSomeone(x.text, ''));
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
    if (c.kind === 'narrator' || seen.indexOf(c.name) >= 0) continue;
    const names = [c.name, c.name.split(/\s+/)[0]].concat(c.aliases).filter((n) => n && n.length >= 3);
    if (names.some((n) => new RegExp('(^|[^\\p{L}])' + escapeRe(n.toLowerCase()) + '(?![\\p{L}])', 'u').test(all))) seen.push(c.name);
  }
  for (const f of out.found) if (seen.indexOf(f) < 0) seen.push(f);
  out.inScene = seen;
  return out;
}

// One round with one connection: the first ask, the waits and the asks made
// again. Answers with a usable answer, or none, and writes each step to the
// Log in plain words.
// The tokens one ask used. The provider's own count when it sends one, or
// Lumiverse's count of the text, or a guess from its length.
async function countSaying(text: string, userId?: string, model?: string): Promise<{ n: number; counted: boolean }> {
  const guess = Math.ceil(String(text || '').length / 4);
  try {
    if (!spindle.tokens || typeof spindle.tokens.countText !== 'function') return { n: guess, counted: false };
    // Lumiverse picks its tokenizer from the model. Named, it counts for the
    // Director's model, not the main connection's.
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
  // How long to wait for the Director. Fitted to the model unless the reader
  // turned that off, with the reason in the Log when it waits longer.
  // 0 is Never, which stays never.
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
    // The reader's own limit was reached. See withTimeout.
    let late = false;
    // Why the answer stopped, as the provider says. "length" is the token
    // limit, which asking again cannot get past.
    let stopped = '';
    try {
      // The note for the engine goes in the rules, or as a message of its own,
      // and each part goes where the reader picked.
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
        await sleep(ms);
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
      // More than half the lines with changed words is an answer that did the
      // wrong job, not one with a slip in it.
      if (usable && kept * 2 >= answer.lines.length) return { answer };
      if (!content.trim()) {
        why = 'The Director sent back nothing';
        kind = 'empty';
      } else if (!answer && answerRefused(content)) {
        why = 'The Director declined to direct this message';
        kind = 'refused';
      } else if (!usable && (stopped === 'length' || stopped === 'max_tokens')) {
        // Asked again, it stops at the same limit, and that ask is paid for
        // too. So it is not asked again.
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

// A message can hold Lumiverse's macros, such as {{user}} and {{char}}. The
// chat shows them with the names filled in, so they are filled in here the
// same way before anything is directed or read aloud. Nothing is changed by
// it: commit is off, so a macro that sets a variable does not set it. When
// they cannot be filled in, the text is used as it is.
// A host call that has to answer within ms, or it is given up on with an
// error that says so. A call with no answer of its own would otherwise hold
// a script up for as long as it hangs.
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
  const s = await loadSettings(userId);
  // The message as the panel sent it, with the names it shows on screen.
  // Lumiverse fills in its other macros for the Director, but a macro such
  // as {{random}} can come out different each time, so a kept script is
  // found by the message as sent, and played again rather than directed
  // again at each press.
  const given = str(p.text, 40000);
  const text = await fillMacros(given, str(p.chatId, 80), userId);
  const author = str(p.name, 80).trim() || 'Someone';
  const isUser = p.isUser === true;
  const messageId = str(p.messageId, 80);
  const uid = userId || '';
  // Text another extension asked to have read. It belongs to no message,
  // so it is never kept as a script, and the name it gives never joins the
  // cast: the panel sends a name only when someone in the cast has it.
  const outside = p.outside === true;
  const engine = cleanEngine(p.engine);
  // The key is the message as it is: which one, which swipe, its words and
  // the engine that speaks it. A message is directed once, and played from
  // what was kept after that, until its words change or Direct again is
  // pressed. Settings and the extension's own version are left out, so a
  // changed setting or an update does not direct every message again.
  const key = hash([messageId, str(p.swipeId, 8), given, engine.id].join('\u0001'));
  // The author of a message is in the cast from the first time they speak, so
  // a voice can be picked for them. This comes before the key, so the key
  // holds the cast as it is directed. Nobody joins the cast from one of
  // Lumiverse's temporary chats: they are for trying out a connection, with
  // no character or persona, and their authors are stand-in names such as
  // Assistant. Their lines are read in the connection's own voice.
  const temporary = p.temporary === true;
  const authorAdded = !outside && !temporary && !findMember(s.cast, author) && author !== 'Someone';
  if (authorAdded) {
    const m = narrator();
    m.id = newId();
    m.name = author;
    m.kind = isUser ? 'persona' : 'character';
    m.addedBy = 'chat';
    m.note = '';
    s.cast.push(m);
    if (!(await saveSettings(userId, s))) logWarn('the new cast member ' + author + ' could not be saved to your account, so they are found again next time');
  }
  await readKeptScripts(uid, s);
  const skip = s.skipOn ? skipsFor(s.skipPatterns) : { list: [], bad: [] };
  const splitOpts = { extra: s.extraThinkTags, bound: await boundPairs(userId), skips: skip.list, marks: s.speechMarks, asterisks: s.asterisks, parens: s.parens, quoted: s.quotedText, quotedWords: s.quotedWords, plain: s.plainText, backticks: s.backticks, emojis: s.emojisOn, ownFaces: s.ownFaces, ooc: s.oocRead, boxes: s.boxRead };
  const segs = splitSegments(text, splitOpts);
  // What is read, from the message as sent, for the same reason as the key.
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
      // Found under an older key, it is kept under this one from now on.
      if (kept.key !== key) keepScript(uid, Object.assign({}, kept, { key }));
      return Object.assign({}, kept, { key, added: [], fromKept: true, log: kept.log.concat('Played from the copy directed before.') });
    }
  }
  const script: Script = {
    key, readKey, engine: engine.id, messageId, chatId: str(p.chatId, 80), author, lines: [], log: readNow ? ['The words to read changed since it was directed, such as after a change to what is left out, so it is directed again.'] : [], directed: false, added: authorAdded ? [author] : [], inScene: [], isUser, model: '', cost: 0, sent: 0, back: 0, counted: true,
  };

  if (!segs.length) {
    script.log.push('This message has nothing to read aloud.');
    return script;
  }

  // An engine that cannot make a sound inside a line has its sounds played
  // as separate effects instead.
  let soundStyle: SoundStyle = engine.inVoiceSounds ? s.soundStyle : 'effects';
  // A sound effect needs somewhere to come from: a sound in the library, or
  // a key for Freesound or ElevenLabs while getting new sounds is on. With
  // none, the Director is not asked for effects, so no tokens go on sounds
  // that cannot play. Sounds inside the line need no source.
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
    // Scenes are only asked for while there is more than one background to
    // pick from, Background sound is on, or Show rain and snow is on, so
    // nobody else pays for the extra words.
    scenes: s.videoBacks.length > 1 || s.ambienceOn || s.videoWeather,
    background: s.ambienceOn,
    moods: sceneMoodsOf(s),
  };

  // The text first: a quote the story itself says who spoke, such as
  // "said Wren", needs no model. The Decision model then picks the rest.
  const scene = readScene(segs, s.cast, author);
  const fixed: Record<number, string> = Object.assign({}, scene.named);
  // A line in script style is that person speaking. The label is not read.
  for (const k of Object.keys(scene.script)) {
    const i = Number(k);
    segs[i] = withoutLabel(segs[i], scene.script[i].text, { kind: 'speech' as SegKind });
    fixed[i] = scene.script[i].name;
  }
  // A user name nobody in the cast has is not read either. The models are
  // told it, so they can pick who wrote the line.
  for (const k of Object.keys(scene.handles)) {
    const i = Number(k);
    segs[i] = withoutLabel(segs[i], scene.handles[i].text, { by: scene.handles[i].by });
  }
  // An out-of-character note is said by the person it names, whatever the
  // text around it says. That person joins the cast, so a voice can be
  // picked for them.
  const oocNames: string[] = [];
  for (const g of segs)
    if (g.ooc) {
      fixed[g.i] = g.ooc;
      if (oocNames.indexOf(g.ooc) < 0) oocNames.push(g.ooc);
    }
  if (oocNames.length && !temporary) {
    const addedNow = await addSpeakers(userId, oocNames.filter((n) => !findMember(s.cast, n)).map((n) => ({ name: n, gender: 'unknown', about: '', role: 'main' })), 'chat');
    if (addedNow.length) {
      script.added.push(...addedNow);
      s.cast = (await loadSettings(userId)).cast;
    }
    script.log.push('Out-of-character notes are read in the voice of ' + oocNames.join(', ') + (addedNow.length ? ', added to the cast.' : '.'));
  }
  let hints: Record<number, number> = {};
  const namedCount = Object.keys(scene.named).length;
  if (namedCount) script.log.push('The text names the speaker of ' + namedCount + (namedCount === 1 ? ' quoted line.' : ' quoted lines.'));
  if (scene.found.length && s.findSpeakers && !temporary) {
    const addedNow = await addSpeakers(userId, scene.found.map((n) => ({ name: n, gender: 'unknown', about: '' })), 'found');
    if (addedNow.length) {
      script.added.push(...addedNow);
      script.log.push('Found in the text and added to the cast: ' + addedNow.join(', ') + '.');
    }
  }
  // Held from here, so a Stop pressed while the Decision model is asked also
  // keeps the Director from being asked after it.
  const run: DirectRun = { stopped: false, ctl: null };
  (directRuns[uid] = directRuns[uid] || new Set()).add(run);
  if (s.decisionsOn) {
    const left = segs.filter((g) => g.kind === 'narration' || !fixed[g.i]);
    const members = Array.isArray(p.members) ? p.members.slice(0, 16).map((n: any) => str(n, 80)).filter(Boolean) : [];
    const d = await askDecisions(userId, s, left.length ? segs : [], author, fixed, members, scene.beats);
    for (const k of Object.keys(d.speakers)) if (!fixed[Number(k)]) fixed[Number(k)] = d.speakers[Number(k)];
    hints = d.hints;
    script.log.push(...d.log);
    if (d.decided.length) script.decided = d.decided.slice(0, 41);
    script.cost += d.cost;
  }
  script.inScene = scene.inScene;

  if (!s.directorOn) {
    // With no Director to weigh them, a likely clue is used as it is. A sure
    // clue, or the Decision model's pick, wins over it.
    const used = Object.keys(scene.likely).filter((k) => !fixed[Number(k)]).length;
    const plain = applyDirection(segs, null, s.cast, author, Object.assign({}, scene.likely, fixed), rules);
    const whole = joinSplitQuotes(plain.lines, segs);
    script.lines = s.joinNarration ? joinNarration(whole) : whole;
    script.log.push('The Director is off, so the message is read as written.');
    if (used) script.log.push('A clue in the text points at the speaker of ' + used + (used === 1 ? ' more quoted line.' : ' more quoted lines.'));
    directRuns[uid].delete(run);
    if (!outside) keepScript(uid, script);
    return script;
  }

  const castForPrompt = s.cast
    .filter((c) => !c.muted && (c.name || c.aliases.length))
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
  // The moods by name, each with what it is for, from the reader's list.
  if (s.musicOn || s.videoBacks.length > 1 || s.ambienceOn) payload.rules.moods = sceneMoodsOf(s).map((m) => (m.about ? { name: m.name, about: m.about } : { name: m.name }));
  if (tagsOn && engine.tags === 'list') payload.rules.tag_list = engine.list;
  if (s.engineNoteRole !== 'rules') payload._engineNote = engineNote(s, engine.id);
  if (Object.keys(hints).length) payload.rules.sound_hints = hints;

  // The Director is asked, and asked again when the answer cannot be used:
  // - A busy or rate-limited provider is waited out, up to Wait out a
  //   provider that will not take the call. The refused call cost nothing.
  // - An answer that refuses, comes back empty, has the wrong shape or
  //   changes most words is asked for again, up to Ask again when the
  //   Director's answer fails, with a note saying what went wrong.
  // Whatever happens, the message is still read, as written if need be.
  // The panel says the Director is writing only from here, so a script
  // played from what was kept never shows it.
  let answer: any = null;
  try {
    if (run.stopped) script.log.push('Stopped before the Director was asked.');
    else {
      send(userId, { type: 'directing', messageId });
      answer = (await askDirector(userId, s, payload, s.directorConnection, script, run)).answer;
    }
    // The second Director, on another connection, gets the same request
    // with a fresh count of asks, and its own samplers when it has them. When it also sends back nothing usable,
    // the message is read as written, so it still plays.
    if (!answer && !run.stopped && s.backupOn && s.backupConnection !== s.directorConnection) {
      script.log.push('The second Director was asked.');
      answer = (await askDirector(userId, s, payload, s.backupConnection, script, run, s.backupOwnSamplers ? s.backupSamplers : s.samplers)).answer;
      if (answer) script.log.push('The second Director directed the message.');
    }
  } finally {
    directRuns[uid].delete(run);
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
    // On a voice that takes a note on how a line is said, such as Gemini,
    // that note carries most of the direction, so it is counted too.
    const styled = rules.lineStyle ? done.lines.filter((l) => l.style).length : -1;
    script.log.push('The Director tagged ' + tagged + ' of ' + done.lines.length + ' lines' + (styled >= 0 ? ', wrote how ' + styled + ' of them ' + (styled === 1 ? 'is' : 'are') + ' said,' : '') + ' and added ' + sounds + (sounds === 1 ? ' sound.' : ' sounds.'));
  }
  // Joined once the sounds are checked and the lines counted, so the Log
  // counts the lines the Director was asked about.
  script.lines = joinSplitQuotes(script.lines, segs);
  if (s.joinNarration) script.lines = joinNarration(script.lines);
  const added = temporary ? [] : await addSpeakers(userId, done.newSpeakers);
  if (added.length) {
    script.added.push(...added);
    script.log.push('Added to the cast: ' + added.join(', ') + '.');
  }
  // A script is kept when it was directed, and when the Director could not
  // direct it, marked as read as written. Kept, it plays from saved audio
  // next time, and Direct again asks the Director anew. A message stopped
  // with Stop is not kept.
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

// A read that failed, as apart from a file that is not there. Whatever
// was being read is left as it is: nothing is written over it.
class ReadFailed extends Error {
  why: string;
  constructor(what: string, why?: any) {
    super(what + saidWhy(why));
    this.why = String(why == null ? '' : why);
  }
}
const READ_FAILED = 'Auto Foley could not read your settings from your account. Nothing was changed. Reload the page to try again.';
// Reads a file that something is written back over. A missing file is
// null; a file that is there but cannot be read or is not JSON throws
// ReadFailed, so the caller writes nothing.
// A stored file's bytes, or why there are none: gone, when the store says it
// is not there, or failed, when the read went wrong and the file may still be
// there. Only gone lets an entry pointing at it be dropped.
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

// What Lumiverse said when the last write for an account failed, so the
// message about it can give the reason. Kept per account.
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
// The reason as a sentence to add to a message, or '' when none is known.
function saidWhy(why: any): string {
  const w = String(why == null ? '' : why).trim().replace(/[.\s]+$/, '');
  return w ? ' Lumiverse said: ' + w + '.' : '';
}
function writeSaid(userId: string | undefined): string {
  return saidWhy(writeWhy.get(String(userId || '')));
}

// The picture behind a video, as a data URL, in a file of its own. It is
// made on the reader's device, at most 1920 pixels on its long side.
const VIDEO_BG_FILE = 'video-background.json';
const VIDEO_BG_MAX = 3000000;
function cleanVideoBg(v: any): string {
  const t = typeof v === 'string' ? v : '';
  return t.length <= VIDEO_BG_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : '';
}

// Each background's picture is in a file named by the background's id. The
// one picture kept before there was a list of backgrounds is in
// VIDEO_BG_FILE, and is read as the picture of the background main until
// that background has one of its own.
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
// The same, for a picture that is written over or put in a backup: a
// file that is there but cannot be read throws ReadFailed.
async function readVideoBgStrict(id: string, userId: string | undefined): Promise<string> {
  const what = 'A background picture could not be read from your account.';
  const v = await readJsonStrict(bgFile(id), userId, what);
  if (v && typeof v.picture === 'string') return cleanVideoBg(v.picture);
  if (id !== 'main') return '';
  const old = await readJsonStrict(VIDEO_BG_FILE, userId, what);
  return cleanVideoBg(old && old.picture);
}
// The ids of every background with a picture kept, in a file of its own,
// so a picture is found and taken out even after its background left the
// list. Storage cannot list its files.
const BG_INDEX_FILE = 'video-backgrounds/index.json';
async function bgIndex(userId: string | undefined): Promise<string[]> {
  const v = await readJsonStrict(BG_INDEX_FILE, userId, 'The list of your background pictures could not be read from your account. Nothing was changed.');
  return Array.isArray(v) ? v.map((x: any) => backId(x)).filter((x: string, i: number, all: string[]) => all.indexOf(x) === i) : [];
}
async function keepBgIndex(ids: string[], userId: string | undefined): Promise<boolean> {
  return writeJson(BG_INDEX_FILE, ids, userId);
}
// Every id that may have a picture: the index, the ids in the settings, and
// main, which may still read the old single file.
async function bgIds(s: Settings, userId: string | undefined): Promise<string[]> {
  const ids = (await bgIndex(userId)).concat(s.videoBacks.map((b) => b.id), ['main']);
  return ids.filter((x, i) => ids.indexOf(x) === i);
}
// Takes out one background's picture, its file and its place in the index.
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
// Each watermark's picture, in a file named by its id, with an index of
// the ids that have one, so a picture is found after its watermark left.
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
// Each sticker's picture, in a file named by its id, with an index of them.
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

// The pictures the Studio's Undo or Redo can still bring back, sent with a
// save while the Studio is open. Their files stay until a save without them.
interface HeldPics { backs: string[]; marks: string[]; stickers: string[] }
function cleanHeld(v: any): HeldPics {
  const ids = (x: any): string[] => (Array.isArray(x) ? x : []).map((y: any) => backId(y)).filter((y: string, i: number, all: string[]) => !!y && all.indexOf(y) === i);
  return { backs: ids(v && v.backs), marks: ids(v && v.marks), stickers: ids(v && v.stickers) };
}

// After the list is saved: the pictures of backgrounds no longer in it.
async function dropLeftBgs(s: Settings, userId: string | undefined, held: HeldPics = { backs: [], marks: [], stickers: [] }): Promise<void> {
  // A picture a project or a video made still uses stays, though it left
  // the list in use.
  let uses: { backs: string[]; marks: string[]; stickers: string[] } = { backs: [], marks: [], stickers: [] };
  try {
    uses = projectUses([...(await projectIndex(userId)), ...(await videoIndex(userId))]);
  } catch (_) {
    // With the projects or the videos unreadable, no picture is taken out.
    return;
  }
  const keep = s.videoBacks.map((b) => b.id).concat(uses.backs, held.backs);
  for (const id of await bgIndex(userId)) if (keep.indexOf(id) < 0) await dropVideoBg(id, userId);
  // The same for watermarks.
  const marks = s.videoMarks.map((m) => m.id).concat(uses.marks, held.marks);
  for (const id of await markIndex(userId)) if (marks.indexOf(id) < 0) await dropMarkPic(id, userId);
  // A sticker's picture stays while the settings, a project or a saved
  // look uses it.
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

// Projects in the Studio: the recipe of a video, never the video. Each is
// a file of its own, with an index of their names, folders and times, and
// the backgrounds and watermarks each uses, so their pictures stay.
const PROJECT_INDEX = 'projects/index.json';
interface ProjectEntry { id: string; name: string; folder: string; at: number; keptKey: string; backs: string[]; marks: string[]; stickers: string[] }
const projectFile = (id: string) => 'projects/' + id + '.json';
const projectId = (v: any) => str(v, 24).replace(/[^a-z0-9]/gi, '');
// A new id, not used by any project in the list.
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
// What a project holds, cleaned: the look as settings, cleaned the same way
// as the settings themselves, the saved performance it uses, its trim and
// its hand changes.
function cleanProject(v: any): any {
  const look = v && v.look && typeof v.look === 'object' ? v.look : {};
  const clean: any = cleanSettings(look);
  const keep: any = {};
  // The tour's mark starts with studio too, but it belongs to the account.
  for (const k of Object.keys(look)) if (k in clean && /^(video|studio|censor|audioSplit)/.test(k) && k !== 'videoLooks' && k !== 'studioKeys' && k !== 'studioSnap' && k !== 'studioKeepShape' && k !== 'studioTourSeen') keep[k] = clean[k];
  const trim = v && v.trim && typeof v.trim === 'object' ? { from: num(v.trim.from, 0, 36000, 0), to: num(v.trim.to, 0, 36000, 0) } : null;
  return { look: keep, keptKey: str(v && v.keptKey, 80), trim, hand: cleanSceneHand(v && v.hand) || null };
}

// Videos made in the Studio: a record of each, never the video itself. A
// record holds when it was made, the file name, and the same recipe a
// project holds, so its look can be opened again. Each is in
// a file of its own, with an index that names the pictures each look uses,
// so those pictures stay.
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
  // The newest first.
  return out.sort((a, b) => b.at - a.at);
}

// Fonts of the reader's own, for videos. The list is a file of its own, and
// each font is a file named by its id. A font travels through the extension
// as text, so it is held to 3 MB, the same as an uploaded sound.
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
// What kind of font file the bytes are, from the first four bytes, or empty
// when they are not a font a browser can draw with.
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

async function saveSettings(userId: string | undefined, s: Settings): Promise<boolean> {
  return writeJson(SETTINGS_FILE, cleanSettings(s), userId);
}

function logWarn(text: string) {
  try {
    spindle.log.warn(text);
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// Base64, written out because the backend has no Buffer or atob it can rely on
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

// The moods of a scene, which scene music and backgrounds are picked by. A
// track in the library is marked with one of them, and the Director picks
// one for each turn in a scene, from the names and descriptions it is
// sent. This is the built-in list. The reader's own list is sceneMoodList,
// empty while it is this one. Each mood is kept by its id, so renaming one
// keeps the tracks and backgrounds marked with it.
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
// The mood the Director named, by its name or its id, as its id.
function sceneMoodOf(list: SceneMood[], v: any): string {
  const t = String(v == null ? '' : v).trim().toLowerCase();
  if (!t) return '';
  const m = list.find((x) => x.name.toLowerCase() === t) || list.find((x) => x.id === t);
  return m ? m.id : '';
}

interface SoundEntry {
  id: string;
  // What the sound is, as the Director describes it or as you name it.
  name: string;
  // Words that make this sound play when a description holds one of them.
  triggers: string[];
  source: 'made' | 'upload' | 'link' | 'found';
  mime: string;
  bytes: number;
  added: number;
  uses: number;
  // For a sound added by link: the address the browser plays it from.
  url?: string;
  // For a sound found on Freesound: who made it, its license and its page,
  // shown wherever the sound is, since most licenses ask for credit.
  credit?: Credit;
  // A music track: the mood it is played for. A sound with a mood is never
  // used as a sound effect.
  mood?: string;
  // A background sound, looped under a scene. Its trigger words are the
  // places it plays for. It is never used as a sound effect or as music.
  loop?: boolean;
}

interface Credit {
  title: string;
  by: string;
  license: string;
  page: string;
  fsId: number;
  // Freesound sounds already used for this description, so Find another
  // does not pick one of them again.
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

// A link to a sound: http or https, with no spaces, at most 2000 letters.
function cleanLink(v: any): string {
  const t = String(v == null ? '' : v).trim();
  return t.length <= 2000 && /^https?:\/\/[^\s"'<>]+$/i.test(t) ? t : '';
}

// Uploads are kept small: they travel through the extension's message bridge.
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

// One change to the library at a time, per account, each on a fresh read of
// it. A sound is found or made over several seconds, and two of them kept at
// once, each from its own older copy of the list, left only the last one
// written.
const soundTurns = new Map<string, Promise<void>>();
async function soundTurn<T>(userId: string | undefined, work: () => Promise<T>): Promise<T> {
  const k = String(userId || '');
  const before = soundTurns.get(k) || Promise.resolve();
  let done: () => void = () => {};
  const mine = new Promise<void>((r) => (done = r));
  const tail = before.then(() => mine);
  soundTurns.set(k, tail);
  await before;
  try {
    return await work();
  } finally {
    done();
    if (soundTurns.get(k) === tail) soundTurns.delete(k);
  }
}
// change returns false when there is nothing to write.
async function changeSounds(userId: string | undefined, change: (list: SoundEntry[]) => boolean | void): Promise<{ ok: boolean; list: SoundEntry[] }> {
  return soundTurn(userId, async () => {
    const list = await loadSounds(userId);
    // A copy as it is on the account, given back when the write fails.
    const before: SoundEntry[] = JSON.parse(JSON.stringify(list));
    if (change(list) === false) return { ok: true, list };
    const ok = await saveSounds(userId, list);
    return { ok, list: ok ? list : before };
  });
}
// How often a sound was used, for picking among sounds. Only a count, so a
// write that fails is let go.
async function countUse(userId: string | undefined, id: string): Promise<void> {
  try {
    await changeSounds(userId, (l) => {
      const e = l.find((x) => x.id === id);
      if (!e) return false;
      e.uses++;
    });
  } catch (_) {}
}
// An entry whose file is gone.
async function forgetSound(userId: string | undefined, id: string): Promise<void> {
  try {
    await changeSounds(userId, (l) => {
      const at = l.findIndex((x) => x.id === id);
      if (at < 0) return false;
      l.splice(at, 1);
    });
  } catch (_) {}
}

// A description in a form two descriptions of the same sound share: lower
// case, no punctuation, no filler words.
const FILLER = /\b(a|an|the|of|on|in|into|onto|against|with|and|some|sound|sounds|noise|softly|loudly|gently|quietly)\b/g;
function soundKey(text: string): string {
  return wordsOf(text).replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
}

// The sound in the library that fits a description best: one of your
// triggers, then a sound made from the same description, then one that
// shares most of its words. Uploads come first, so your own clips are used
// before anything new is made.
function matchSound(list: SoundEntry[], description: string): SoundEntry | null {
  const want = soundKey(description);
  if (!want) return null;
  const words = want.split(' ');
  // Your own sounds, uploaded or linked, come before made and found ones.
  // Music tracks are never a sound effect.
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

// Cleans a pasted key before it goes in a header. A key with a line break or
// a stray space in it fails in a way that looks like a refused key.
function cleanKey(raw: any): string | null {
  const k = String(raw == null ? '' : raw).trim();
  if (!k || k.length > 200 || !/^[\x21-\x7e]+$/.test(k)) return null;
  return k;
}

// A saved key, and whether the read failed. A read that failed is not the
// same as no key: the key may still be saved, so it is said as a read that
// failed, never as "No key is saved".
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

// Whether a key is saved: yes, no, or failed when the read went wrong.
async function keyState(userId: string | undefined, name: string): Promise<'yes' | 'no' | 'failed'> {
  try {
    if (!spindle.enclave || typeof spindle.enclave.has !== 'function') return 'no';
    return (await spindle.enclave.has(name, userId)) ? 'yes' : 'no';
  } catch (e: any) {
    logWarn('could not check for a saved ' + keyService(name) + ' key: ' + String((e && e.message) || e));
    return 'failed';
  }
}
// Whether each key is saved, for the panel. A key that could not be checked
// counts as saved, so Test and Forget stay usable, and the panel shows why
// in keyNote or fsKeyNote.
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
  // ElevenLabs answers an empty account with 401 and "quota_exceeded", so
  // it is read before the refused key.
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
// Fish Audio's page for each public voice says female or male in its tags,
// and answers without a key. Nothing but the voice's ID is sent. What was
// found is remembered until the backend starts again, with an empty list for
// a voice that has no public page.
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
    // A private or deleted voice.
    if (status === 401 || status === 403 || status === 404) return null;
    if (status < 200 || status >= 300) throw new Error('Fish Audio answered with error ' + status + '.');
    return JSON.parse(String((res && res.body) || 'null'));
  };
  const keep = (m: any) => {
    const id = String((m && m._id) || '');
    if (id) FISH_TAGS.set(id, Array.isArray(m.tags) ? m.tags.map((t: any) => String(t)) : []);
  };
  try {
    // With no voice of one's own, Lumiverse lists Fish Audio's first 100
    // public voices. One request gives the tags of all of them.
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

// ---- Freesound ----
// Freesound's API is free for non-commercial use with a key of your own. A
// search costs one request: 60 a minute and 2000 a day are allowed. The
// preview, an MP3 of about 128 kbps, needs no sign-in, so the key is only
// sent to freesound.org.

// The short name of a license, from the name or the address Freesound sends.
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

// The words a search uses: the description without filler words. A search
// with every word can find nothing, so shorter ones follow.
function freesoundQueries(desc: string): string[] {
  const words = soundKey(desc).split(' ').filter((w) => w.length > 2);
  const out: string[] = [];
  for (const n of [6, 3, 2]) {
    const q = words.slice(0, n).join(' ');
    if (q && out.indexOf(q) < 0) out.push(q);
  }
  return out;
}

// A sound from Freesound for a description: the first result with an
// allowed license and a preview, skipping the ones in skip. Sounds longer
// than 20 seconds are left out, since a sound plays between lines.
// For music, the searches and the filter are given: tracks tagged music,
// from 30 seconds to two and a half minutes, which loop under a scene and
// stay small enough to pass to the panel.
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
// Chatterbox-TTS-Server's own routes: /api/model-info says which model is
// loaded, /get_predefined_voices and /get_reference_files list the voices,
// and /tts speaks. Its own settings, such as exaggeration, only reach it this
// way: an OpenAI-style connection in Lumiverse sends speed alone.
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

// One line from the Chatterbox server, as WAV, the server's own default, so
// the audio comes as the model made it with no MP3 step. A voice id starts
// with p: for one of the server's own voices and c: for one cloned from a
// clip.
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

// One sound for a description: from the library when one fits, otherwise
// found on Freesound or made by ElevenLabs and added to the library, so the
// same sound is free the next time. With again set to a library id, a new
// take replaces that sound, keeping its name and trigger words.
async function soundFor(userId: string | undefined, description: string, again?: string): Promise<{ id?: string; base64?: string; url?: string; mime?: string; name?: string; credit?: Credit; error?: string; made?: boolean; notKept?: string }> {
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
    // A read that failed keeps the sound and its entry, and no new sound is
    // found or made in its place.
    if (read.failed) return { error: 'The sound "' + hit.name + '" in your library could not be read just now. It was kept. It is tried again next time.' };
    // The file is gone while its entry stayed. The entry goes, and a new
    // sound is made below.
    list.splice(list.indexOf(hit), 1);
    await forgetSound(userId, hit.id);
  }
  const s = await loadSettings(userId);
  if (!s.makeSounds) return { error: 'No sound in your library fits "' + desc + '", and getting new sounds is off.' };
  const old = again ? list.find((x) => x.id === again) : null;
  // Find another for a found sound looks on Freesound only. Make it again for
  // a made sound asks ElevenLabs only.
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
      // Find another for a background sound looks for another recording of
      // the place, as long as one.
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
  // With no key saved for any place it could look, the answer says what to
  // do instead of listing each missing key.
  if (why.length && why.every((w) => /^No (Freesound|ElevenLabs) key is saved\.$/.test(w))) {
    const keys = order.map((f) => (f === 'freesound' ? 'a Freesound key' : 'an ElevenLabs key')).join(' or ');
    return { error: 'No sound in your library fits "' + desc + '". Save ' + keys + ' in the Sounds tab to get new ones.' };
  }
  return { error: 'No sound in your library fits "' + desc + '". ' + why.join(' ') };
}

// A music track for a mood. Your own tracks marked with the mood come
// first, the least played one, skipping those in skip. With none, and Where
// music comes from set to look on Freesound too, a track is found there and
// kept in the library, marked with the mood.
async function musicFor(userId: string | undefined, mood: string, skip: string[]): Promise<{ id?: string; base64?: string; url?: string; mime?: string; name?: string; credit?: Credit; error?: string }> {
  const set = await loadSettings(userId);
  const moodDef = sceneMoodsOf(set).find((m) => m.id === mood);
  if (!moodDef) return { error: 'There is no scene mood called "' + mood + '".' };
  const list = await loadSounds(userId);
  // The tracks for the mood, the ones not in skip first, then the least
  // played. skip only picks among them: a mood with a track in the library
  // never sends anyone to Freesound.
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
      // The file is gone while its entry stayed. The next track is tried.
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
// The pick in a sound's Music for box that marks it as a background sound.
// A mood id never holds "#", so it cannot be taken for a mood.
const LOOP_PICK = '#loop';

// The background sound in the library that fits a place, and why: one whose
// trigger words are all in the place's words, the longest first, then one
// whose name holds at least half of the place's words. Your own sounds come
// before found ones.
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

// The searches on Freesound for a place: its first words, then fewer, each
// with "ambience", which is how most background recordings there are named.
function ambienceQueries(scene: string): string[] {
  const words = soundKey(scene).split(' ').filter((w) => w.length > 2);
  const out: string[] = [];
  for (const n of [4, 2, 1]) {
    const q = words.slice(0, n).join(' ');
    if (q && out.indexOf(q + ' ambience') < 0) out.push(q + ' ambience');
  }
  return out;
}

// A background sound for the place a scene is in. Your library first, then,
// with Where background sound comes from allowing it, a recording found on
// Freesound and kept in the library, with the place as its trigger words.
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
  // Recordings already kept are skipped, so a place that matched none of
  // them gets a new one, not a copy.
  const seen = list.filter((e) => e.loop && e.credit).map((e) => (e.credit as Credit).fsId);
  const got = await findFreesound(fsKey, s, place, seen, { queries: ambienceQueries(scene), filter: 'duration:[20 TO 240]' });
  if (got.error) return { error: none + ' ' + got.error };
  if (got.none || !got.bytes || !got.credit) return { error: none + ' Freesound found nothing for it either.' };
  const kept = await keepSound(userId, list, null, got.credit.title, got.bytes, got.b64 || '', 'found', got.credit, undefined, { loop: true, triggers: [place] });
  return Object.assign({}, kept, { why: 'Found on Freesound, searched for "' + got.query + '", ' + (kept.notKept ? 'but it could not be kept in your library: ' + kept.notKept : 'and kept in your library.') });
}

// Saves a new sound to the library, or a new take over an old one.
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
    // It still plays this time. It is not in the library, so the answer
    // carries no id, and says so: the next ask for it finds or makes it again.
    const at = list.indexOf(entry);
    if (at >= 0) list.splice(at, 1);
    const why = String((e && e.message) || e);
    logWarn('could not keep a new sound: ' + why);
    return { base64: b64, mime: entry.mime, name: entry.name, credit: entry.credit, notKept: why };
  }
  return { id: entry.id, base64: b64, mime: entry.mime, name: entry.name, credit: entry.credit, made: true };
}

// A new sound made by ElevenLabs for a description.
async function makeEleven(userId: string | undefined, s: Settings, desc: string): Promise<{ bytes?: Uint8Array; b64?: string; error?: string }> {
  const got = await getKey(userId);
  if (got.failed) return { error: keyUnread(KEY_NAME) };
  const key = got.key;
  if (!key) return { error: 'No ElevenLabs key is saved.' };
  // The model is named, since ElevenLabs' default, version 2, is removed on
  // March 1, 2027.
  const body: any = { text: desc, prompt_influence: 0.4, model_id: 'eleven_text_to_sound_v3' };
  if (s.soundSeconds >= 0.5) body.duration_seconds = s.soundSeconds;
  // A busy answer is waited out, up to Times to ask again when the provider
  // is busy. Each wait is capped at 30 seconds, since a sound is wanted while
  // the message is still playing.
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

// Lumiverse shows at most 500 characters of a notification and cuts the
// rest. A longer one ends at the last whole sentence that fits. One the panel
// sent is in its Log in full, and says so. Each one stays up long enough to
// read: at least Lumiverse's own time for its kind, and about 70 ms a
// character, up to the 30 seconds Lumiverse allows.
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

// The requests that read the list of projects or of videos made and write
// it back. Each waits for the one before it from the same account, so two
// tabs saving at once never read the same list and lose each other's
// change, such as a rename.
const PROJECT_WRITES = new Set(['project_put', 'project_edit', 'project_dup', 'project_drop', 'video_put', 'video_drop', 'restore_files', 'reset']);
const projectTurns = new Map<string, Promise<void>>();
// Lumiverse takes a message from the panel of up to 4 MB, and drops a longer
// one with no error. The panel sends a longer one as parts of its text, each
// answered with "working" so the panel keeps waiting. The last part to come
// in puts the message together. One that never came in whole is let go after
// five minutes.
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
  if (!PROJECT_WRITES.has(type)) return panelRequest(p, userId);
  const key = String(userId || '');
  const run = (projectTurns.get(key) || Promise.resolve()).then(() => panelRequest(p, userId));
  const tail = run.catch(() => undefined);
  projectTurns.set(key, tail);
  void tail.then(() => {
    if (projectTurns.get(key) === tail) projectTurns.delete(key);
  });
  return run;
}
// The Director runs started by the panel, by account and request id. A
// panel whose page was put away asks again under the same id, since the
// answer can be lost while the page is away. That ask waits on the same run,
// or takes its answer if it is done, so the Director is not asked twice.
// Kept for 15 minutes, 20 at most.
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
  // A failed run is not kept, so asking again tries again.
  run.catch(() => directAsks.delete(key));
  return run;
}
// Which tab took each reply for autoplay, per account. Lumiverse shows a
// reply in every tab and on every device that has its chat open, and each
// would direct and voice it. The first tab to ask plays it, and the others
// leave it, so one reply is paid for once. A key is the generation that wrote
// the reply, so a regenerated version is a new key.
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

// The server's branch, for the notice shown on a Lumiverse that runs main.
// Only main and staging are passed on. A lookup that fails or stalls passes
// nothing, and then no notice is shown.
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
  // Said every 10 seconds while a request runs, so the panel keeps waiting
  // through a slow Director, its retries and its waits, and only gives up
  // on a backend that has stopped.
  // A timer set again each time, rather than an interval, so it needs only
  // setTimeout.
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
        // fresh: nothing is saved for this account yet. A new install starts
        // on every default as it is now, so no moved default is about it.
        const fresh = !(await readJsonStrict(SETTINGS_FILE, userId));
        const settings = await loadSettings(userId);
        const sounds = await loadSounds(userId);
        const keys = await keyAnswer(userId);
        // The messages with a saved script, so each gets its player.
        await readKeptScripts(userId || '', settings);
        const keptIds = Array.from(new Set((scripts[userId || ''] || []).map((x) => x.script.messageId).filter(Boolean)));
        answer(Object.assign({ type: 'state', settings, sounds, fresh, keptIds, builtInPrompt: BUILT_IN_PROMPT, builtInNotes: ASK_NOTES, builtInEngineNotes: ENGINE_NOTES, builtInSkips: BUILT_IN_SKIPS, builtInQuestions: DECISION_QUESTIONS, builtInSceneMoods: BUILT_IN_SCENE_MOODS, version: VERSION, decisions: hasDecisions() }, keys));
        return;
      }
      case 'save': {
        const clean = cleanSettings(p.settings);
        const ok = await saveSettings(userId, clean);
        answer({ type: 'saved', ok, settings: clean, why: ok ? '' : writeWhy.get(String(userId || '')) || '' });
        if (ok) await dropLeftBgs(clean, userId, cleanHeld(p.hold));
        if (!ok) notify('warning', 'Your Auto Foley settings could not be saved. They will be lost when the page reloads.' + writeSaid(userId), userId);
        return;
      }
      case 'direct_stop': {
        // Stop, pressed while a script is written. Nothing is answered: the
        // panel has already moved on.
        stopDirecting(userId || '');
        return;
      }
      case 'direct': {
        const script = await directAsk(userId, requestId, p);
        // The cast first, so a person added for this message has their
        // voice before the panel speaks their first line.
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
        // A sound already in the library, by its description, and nothing
        // more: no search and nothing made, so nothing is spent. Used to
        // open a saved performance in the Studio.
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
        // A new take of a made sound, for someone who does not like it.
        const id = str(p.id, 64).replace(/[^a-z0-9_-]/gi, '');
        const list = await loadSounds(userId);
        // From Now playing, a sound is named by its description instead.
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
        // The lines of a pattern box that cannot be used, and why.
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
        // A read that failed keeps the line on the list. Only a file the
        // store says is gone takes it off.
        const read = await readBinaryOrGone('clips/' + sig, userId);
        if (read.failed) return answer({ type: 'clip', found: false });
        const bytes = read.bytes;
        if (!bytes) {
          await saveClips(userId, list.filter((x) => x.sig !== sig));
          return answer({ type: 'clip', found: false });
        }
        e.at = Date.now();
        void saveClips(userId, list);
        return answer({ type: 'clip', found: true, base64: toBase64(bytes), mime: e.mime });
      }
      case 'clip_has': {
        // Which of these lines are kept, read from the list alone, so no
        // audio is read. The Cast tab asks it for each person's sample.
        const s = await loadSettings(userId);
        const sigs = (Array.isArray(p.sigs) ? p.sigs : []).slice(0, 50).map((x: any) => str(x, 40)).filter((x: string) => /^[a-z0-9]{6,40}$/.test(x));
        if (!s.keepAudio || !sigs.length) return answer({ type: 'clip_has', found: [] });
        const list = await loadClips(userId);
        const kept = new Set(list.map((x) => x.sig));
        return answer({ type: 'clip_has', found: sigs.filter((x: string) => kept.has(x)) });
      }
      case 'clip_put': {
        const sig = str(p.sig, 40);
        const s = await loadSettings(userId);
        const mime = /^audio\/[a-z0-9.+-]+$/i.test(String(p.mime)) ? String(p.mime) : '';
        const wrong = clipPutWrong(s, sig, mime);
        if (wrong) return answer(wrong);
        return answer(await keepClipBytes(userId, s, sig, mime, fromBase64(str(p.base64, CLIP_PART_BYTES * 2))));
      }
      case 'clip_part': {
        // One part of a line too long for one message. The last part keeps
        // the line, and answers the same way clip_put does.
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
        return answer(await keepClipBytes(userId, s, sig, mime, whole));
      }
      case 'clip_drop': {
        // One kept line is let go, so it is made again the next time.
        const sig = str(p.sig, 40);
        const list = await loadClips(userId);
        const gone = list.filter((x) => x.sig === sig);
        if (!gone.length) return answer({ type: 'clip_dropped', ok: true });
        await dropClips(userId, gone);
        const ok = await saveClips(userId, list.filter((x) => x.sig !== sig));
        return answer({ type: 'clip_dropped', ok });
      }
      case 'kept_list': {
        // Saved audio: every saved script, newest first, without its lines.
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
        // Who has been heard in one chat: the speakers and authors of the
        // scripts kept for it, and whether it had narration. The floating
        // player lists these people under Everyone else.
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
        // The chat's latest messages, read the way a reply is read before it
        // is directed: who the text says speaks, who speaks in script style,
        // and who in the cast it names. So the list shows them before any
        // reply in this chat was read. Someone the text says speaks who is
        // not in the cast is sent back under found, as Find speakers would
        // add them.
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
        // A saved script's name or folder, from Saved audio. An empty name
        // goes back to the one made from whose script it is.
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
        // After a restart the list is read first, so a saved script is
        // found rather than said to be gone.
        const s = await loadSettings(userId);
        await readKeptScripts(userId || '', s);
        const hit = (scripts[userId || ''] || []).find((x) => x.key === key);
        return answer({ type: 'kept_script', script: hit ? hit.script : null, scenes: hit && hit.scenes ? hit.scenes : null });
      }
      case 'clips_have': {
        // Which of these lines have saved audio. Nothing is sent back but the
        // fingerprints, so a check of many lines stays small.
        const want = Array.isArray(p.sigs) ? p.sigs.map((x: any) => str(x, 40)).filter((x: string) => /^[a-z0-9]{6,40}$/.test(x)).slice(0, 400) : [];
        const list = await loadClips(userId);
        const have = new Set(list.map((x) => x.sig));
        return answer({ type: 'clips_have', have: want.filter((x: string) => have.has(x)) });
      }
      case 'kept_drop': {
        // One saved script is deleted, with the saved audio of its lines.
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
        const list = await loadClips(userId);
        const gone = list.filter((x) => sigs.has(x.sig));
        if (gone.length) {
          await dropClips(userId, gone);
          await saveClips(userId, list.filter((x) => !sigs.has(x.sig)));
        }
        return answer({ type: 'kept_dropped', ok: true, clips: gone.length });
      }
      case 'video_bg_get': {
        const id = backId(p.id);
        // A file that is there but cannot be read is said, so the panel asks
        // again later instead of taking it for no picture.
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
        // The old single file goes once main has a file of its own, so it is
        // never read again.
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
        // A sticker's picture, or empty to delete it.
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
        // A new project, or the latest of one that is open, saved as it
        // changes.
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
        // Rename or move to a folder, without the project's own file.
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
        // A video just made. The list is read first, and a read that fails
        // throws, so nothing is written over it.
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
        // A full backup: the pictures, fonts and projects kept in files of
        // their own, which the setup file does not hold. Keys, saved audio
        // and scripts are never in it.
        try {
          const s = await loadSettings(userId);
          // The folders the projects sit in go too, so a project put back
          // lands in its folder rather than under Not in a folder.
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
          for (const m of s.cast)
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
          // A backup with a part left out would look whole, so a failed read
          // makes the whole backup fail.
          const why = e instanceof ReadFailed ? e.message : 'Your pictures, fonts and projects could not be read from your account: ' + String((e && e.message) || e);
          return answer({ type: 'backup_files', ok: false, error: 'The full backup was not made. ' + why + ' Try again in a moment.' });
        }
      }
      case 'restore_files': {
        // Puts back what a full backup holds. Nothing already on the account
        // is replaced: a file there already is skipped, and counted.
        const f = p.files && typeof p.files === 'object' ? p.files : {};
        const done: Record<string, number> = {};
        const skip: Record<string, number> = {};
        const add = (o: Record<string, number>, k: string) => (o[k] = (o[k] || 0) + 1);
        // A file on the account that could not be read is left as it is,
        // never written over, and counted here.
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
            // A key with no person or no feeling names no picture anyone could use.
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
            // A font that cannot be written is skipped, and the rest go on.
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
          // '' makes a music track or a background sound a sound effect
          // again. LOOP_PICK makes it a background sound.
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
        // A sound kept as a link. The browser plays it from that address, so
        // nothing is downloaded or stored but the link.
        const url = cleanLink(p.url);
        if (!url) return answer({ type: 'uploaded', ok: false, error: 'That does not look like a link. It has to start with http:// or https://.' });
        // The file name in the link, as a name to show. A link with a broken
        // escape, such as a lone %C3, keeps its file name as written.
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
      // Two keys: ElevenLabs, for making sounds, and Freesound, for finding
      // them. "which" says which one. Each is kept in the enclave and only
      // sent to its own host.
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
          // The same wait as the Director gets, so a check never hangs.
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
      case 'cbx_speak': {
        const s = await loadSettings(userId);
        answer(Object.assign({ type: 'cbx_audio' }, await chatterboxSpeak(s.chatterboxUrl, p)));
        return;
      }
      case 'reset_check': {
        // Which chosen parts are already at their defaults, so Start again
        // can say so and leave them out.
        const parts: string[] = Array.isArray(p.parts) ? p.parts.filter((x: any) => RESET_PARTS.indexOf(x) >= 0) : [];
        const s = await loadSettings(userId);
        const fresh = cleanSettings({});
        const NOT = ['cast', 'groups', 'moodList', 'prompt', 'promptRole', 'engineNoteRole', 'askNoteRole', 'promptPlace', 'engineNotePlace', 'askNotePlace', 'askNotes', 'engineNotes', 'decisionQuestions', 'exportParts', 'importParts', 'resetParts', 'guideSeen', 'studioTourSeen', 'lessonMarks', 'builtInSeen', 'movedSeen', 'stagingSeen', 'templatesSeen', 'chatsOff', 'projectFolders'];
        const strip = (x: any) => {
          const o: any = {};
          for (const k of Object.keys(x).sort()) if (NOT.indexOf(k) < 0) o[k] = x[k];
          return JSON.stringify(o);
        };
        const empty = (o: any) => !o || !Object.keys(o).length;
        const already: string[] = [];
        // A part whose files could not be read is not at its defaults, so
        // Start again still clears it.
        for (const part of parts) {
          let same = false;
          try {
            if (part === 'settings') {
              same = strip(s) === strip(fresh) && !(await anyVideoBg(s, userId)) && !(await loadFonts(userId)).length && !(await markIndex(userId)).length && !(await stickerIndex(userId)).length && !(await projectIndex(userId)).length && !(await videoIndex(userId)).length && !s.projectFolders.length;
            }
            else if (part === 'prompt')
              same = !s.prompt && empty(s.askNotes) && empty(s.engineNotes) && empty(s.decisionQuestions) &&
                s.promptRole === fresh.promptRole && s.engineNoteRole === fresh.engineNoteRole && s.askNoteRole === fresh.askNoteRole && s.promptPlace === fresh.promptPlace && s.engineNotePlace === fresh.engineNotePlace && s.askNotePlace === fresh.askNotePlace;
            else if (part === 'cast') same = JSON.stringify(s.cast) === JSON.stringify(fresh.cast) && !(s.groups || []).length && !(s.moodList || []).length;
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
        // Start again: each chosen part goes back to its default. With every
        // part chosen, everything Auto Foley keeps for this account is gone.
        const parts: string[] = Array.isArray(p.parts) ? p.parts.filter((x: any) => RESET_PARTS.indexOf(x) >= 0) : [];
        const s = await loadSettings(userId);
        const fresh = cleanSettings({});
        // Every list a chosen part needs is read before anything changes. A
        // read that fails then stops it here, and "Nothing was changed" is
        // true. The sound library is read whatever is chosen, since the
        // answer carries it.
        const fontList = parts.indexOf('settings') >= 0 ? await loadFonts(userId) : [];
        const soundList = await loadSounds(userId);
        const clipList = parts.indexOf('audio') >= 0 ? await loadClips(userId) : [];
        let soundsCleared = false;
        // The pictures are found from the backgrounds in the settings, so
        // they are taken out before the settings go back to their defaults.
        let bgsOk = true;
        if (parts.indexOf('settings') >= 0) {
          // The projects go with the settings, so their pictures can go too.
          try {
            for (const e of await projectIndex(userId)) {
              try {
                await spindle.userStorage.delete(projectFile(e.id), userId);
              } catch (_) {}
            }
            await writeJson(PROJECT_INDEX, [], userId);
            // The videos made go with them, since each holds a look.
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
          const keep = { cast: s.cast, groups: s.groups, moodList: s.moodList, prompt: s.prompt, promptRole: s.promptRole, engineNoteRole: s.engineNoteRole, askNoteRole: s.askNoteRole, promptPlace: s.promptPlace, engineNotePlace: s.engineNotePlace, askNotePlace: s.askNotePlace, askNotes: s.askNotes, engineNotes: s.engineNotes, decisionQuestions: s.decisionQuestions, directorPresets: s.directorPresets, directorPreset: s.directorPreset, exportParts: s.exportParts, importParts: s.importParts, resetParts: s.resetParts, builtInSeen: s.builtInSeen, movedSeen: s.movedSeen, chatsOff: s.chatsOff };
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
          // Each mood picture is a file of its own, found from the cast.
          for (const m of s.cast || [])
            for (const f of m.moodPics || []) {
              try {
                await spindle.userStorage.delete(moodPicFile(memberId(m.id), f), userId);
              } catch (_) {}
            }
          s.cast = fresh.cast;
          s.groups = [];
          s.moodList = [];
        }
        if (parts.indexOf('chats') >= 0) s.chatsOff = [];
        let ok = await saveSettings(userId, s);
        const settingsSaved = ok;
        // The pictures behind videos and the fonts of your own are settings,
        // each kept in files of their own.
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
          // Saved scripts go only with Saved audio. Start again with other
          // parts leaves them in the account and here.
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
        // Things have changed by now, so a read that fails here sends what
        // was written, not "Nothing was changed". Settings that could not be
        // saved are not sent, and the panel keeps its own.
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
        // The Studio opens over Lumiverse, and Lumiverse's drawer sits above
        // it, so the drawer is closed when the Studio opens from it.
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
    // A read that failed says so in its own words, and nothing was saved.
    if (e instanceof ReadFailed) answer({ type: 'failed', of: type, readFailed: true, error: e.message, why: e.why });
    else answer({ type: 'failed', of: type, error: 'Something went wrong in Auto Foley\'s backend: ' + String((e && e.message) || e) });
  } finally {
    if (beat) clearTimeout(beat);
    beat = null;
  }
}

try {
  // The promise is returned so a caller that waits can see the work finish.
  // panelRequest catches its own errors, so onPanel never rejects.
  spindle.onFrontendMessage((payload: any, userId?: string) => onPanel(payload, userId));
} catch (e: any) {
  logWarn('could not listen to the panel: ' + String((e && e.message) || e));
}

// A permission granted or taken away in Lumiverse's Extensions panel is
// passed on to every open panel, so its notices change at once.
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

// Open panels hear that this backend started, such as after an update, and
// send again what they were still waiting on.
try {
  spindle.sendToFrontend({ type: 'backend_ready' });
} catch (_) {}

try {
  spindle.log.info('Auto Foley ' + VERSION + ' loaded.');
} catch (_) {}
