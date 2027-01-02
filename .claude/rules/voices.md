---
paths:
  - "src/**"
  - "docs/engines.md"
  - "docs/cast.md"
  - "docs/sounds.md"
---

# Voice engines

- Auto Foley replaces Lumiverse's TTS, with more options. The README's **It
  replaces Lumiverse's own TTS** section says so, and that by using it people
  accept that it uses its own player and settings, and that a voice can sound
  different than with Lumiverse's own TTS. Where Lumiverse would add a tag or
  a setting of its own on top of Auto Foley's, such as a default style or a
  direction saved on the connection, Auto Foley sends its own value so
  Lumiverse's is not used.
- A voice picked for someone new matches their **Voice type** by the voice's
  gender. Lumiverse gives one for ElevenLabs, Gemini and Cartesia voices, and
  for Fish Audio. It does not pass on Fish Audio's other tags, such as "calm",
  which help match a voice to a person's Acting notes. The backend reads those
  from Fish Audio's public voice pages (`fishTags`), with no key. The words of
  a voice's name and description count too (`voiceGenderFromWords`), in 14
  languages. When the tag and the words disagree, the voice stays unknown
  (`voiceGenderOf`). A word is added only after checking it against the tags
  of many real voices.
- A voice someone has that was deleted is warned about and never replaced by
  itself. `checkVoices` compares the cast with each list of voices read, and
  `voiceTrouble` reads the service's own words when a line fails. A voice
  missing from a list is not proof: a Fish Audio voice is looked up by its page
  (`fishGone`), a custom Gemini voice can be missing because Google did not
  answer, and a voice typed by its ID is only warned about once a line fails.
  A line that speaks clears the warning.
- Each engine follows its provider's own docs and defaults, not a choice
  Lumiverse made on its own. Where Lumiverse picks something the provider does
  not, such as MP3 from a Chatterbox server whose own default is WAV, or
  Gemini's "understated" style, Auto Foley sends the provider's choice. Within
  that, it asks for the provider's best quality, such as Fish Audio's latency
  normal and its highest MP3 bitrate, unless that needs a paid plan some
  readers do not have. What only Lumiverse can change is said plainly in the
  docs, and Auto Foley overrides what it can reach. The owner makes pull
  requests to Lumiverse for faults that affect everyone, never for one
  extension or for a proxy. Auto Foley keeps working on a Lumiverse without
  them.
- Auto Foley is only for models that act out tags. It speaks through a TTS
  connection in Lumiverse, with Lumiverse's own `/api/v1/tts/synthesize`
  route. Lumiverse keeps every speech key.
- These engines act: ElevenLabs v3 and v4, Fish Audio S2, S3 and Drama 3,
  Gemini 3.8, Chatterbox-Turbo, OmniVoice and Cartesia Sonic 3. OpenVox runs
  OmniVoice and Chatterbox Turbo on the reader's own computer. Cartesia takes
  one feeling for a whole line, sent beside it as `emotion`, and only
  `[laughter]` in the text. Gemini 2.5 and 3.1 are not used, since Google is
  retiring them: on Google AI Studio from January 30, 2027, and on Google
  Cloud during 2027. `ENGINE_LIST` in `src/frontend.ts` says what each can do,
  and `docs/engines.md` has the same table.
- A model that cannot act is not used: nothing is spoken through it, and
  `noTagsWhy` says which model to pick. Other providers are not listed.
- The engine is found from the connection's provider and model by `engineOf`.
  Chatterbox runs behind an OpenAI-style connection, so it is found by name.
  **What this connection runs** in Settings overrides it.
- OpenRouter serves ElevenLabs v3 and v4, Fish Audio S2, S3 and Drama 3,
  Gemini 3.8 and Chatterbox-Turbo, which `engineOf` reads as those engines.
  Lumiverse sends OpenRouter only the text, the voice, the speed and, on
  Gemini 3.8, the style, so the other engine settings are hidden there. Voices
  come from the model's own list, `openRouterVoices`. Lumiverse lists the
  voices of each OpenRouter model too, but by name alone, and this list has
  the gender a voice is picked by. Compare it with OpenRouter's
  `/api/v1/audio/speech/models/<model>` when checking the providers.
- Gemini 3.8 TTS on Vertex runs only in `global`, `us` and `eu`. Lumiverse
  started a Vertex connection at `us-central1` until December 26, 2026, and
  connections saved before still have it, so `vertexRegionNote` warns.
- Since that date, a Gemini connection's voices start with the reader's own
  custom voices, with ids that begin with `voice_` (`ownGeminiVoice`). One is
  made for one person, so `pickVoiceFor` gives it by itself only to somebody
  whose name it has (`voiceNameFit`), and never scores it against the others.
  The check "own gemini voices" guards this.
- The gender Lumiverse gives a Fish Audio voice is Fish Audio's tag. It is
  kept as a tag, so `voiceGenderOf` checks it against the voice's own words.
- Fish Audio's free models (`-free`) refuse a speed or a volume, and S3 Pro
  takes sampling and chunk values with no effect. `fishFree` and
  `fishSetsItself` hide those rows, and a free model is sent neither speed nor
  volume.
- The ElevenLabs sound model is named in the request, since the default one is
  removed on March 1, 2027.
- Providers change often. When checking them, read each provider's own docs
  and Lumiverse's `src/tts/providers` on `staging`, and compare both with
  `docs/engines.md`.
- The Director writes every tag in square brackets. `textFor` fits each line
  to the engine of the person who says it, just before it is sent: free tags,
  a closed list (Gemini 3.8 in angle brackets, Chatterbox-Turbo, OmniVoice and
  Cartesia in square brackets), or none. The Gemini list follows Google's own
  pages. Tags Google says are read aloud are never sent. A tag an engine
  cannot read is taken out, or the voice reads it aloud.
- The backend's `fitTag` and `TAG_WORDS` match the frontend's. A test checks
  that both fit the same tags the same way. A change goes into both.
- A voice can leave words out. `tooShort` finds a take with too little voice,
  and `lateStart` one with silence in place of its first words. Each makes a
  line again once at most, since every take is paid for.
- Gemini 3.8 takes a note on how a line is said, sent as `speech_style`.
- Only ElevenLabs v3 and v4 make a sound inside a line. On every other engine
  sounds are played as separate effects, and the panel warns while **In the
  voice** is picked.
- A sung line is marked `[sings]` on Eleven v3, `[singing]` on Fish Audio, and
  with a note on Gemini 3.8. Chatterbox speaks it.
- A person's voice belongs to a connection: `voices` on a cast member is keyed
  by connection id. A person can speak through a connection of their own.
- The note sent with each engine is in `ENGINE_NOTES` in the backend, and can
  be changed on the Director tab.
- Sound effects have no Lumiverse route. A new one is found on Freesound or
  made by ElevenLabs, each with a key of the reader's own. The keys live in
  `spindle.enclave` under `freesound.org` and `api.elevenlabs.io`. Each is
  only sent to its own host, and neither goes back to the panel. A Freesound
  preview is downloaded with no key.
- A sound from Freesound keeps its credit: its name, who made it, its license
  and its page. The credit is shown wherever the sound is, since most licenses
  ask for it. The Freesound API is free for non-commercial use.
- Auto Foley is not built around ElevenLabs. Docs and panel text name every
  place a sound or a voice can come from.
