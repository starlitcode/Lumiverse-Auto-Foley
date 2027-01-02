# Voice engines

## In short

- Auto Foley speaks through a TTS (text to speech) connection you made in Lumiverse. The key for it stays in Lumiverse.
- A voice engine is the kind of voice model a service runs, such as ElevenLabs v3 or Gemini 3.8.
- Auto Foley works only with models that act. Six engines have them: ElevenLabs, Fish Audio, Gemini, Chatterbox, OmniVoice and Cartesia.
- Each engine reads acting directions its own way. Auto Foley tells the Director which engine it writes for.
- Before a line is sent, it is fitted to the engine that speaks it. A tag the engine cannot read is taken out, so it is never read aloud. On Gemini 3.8, a tag for how the line is said goes in its note instead.
- A model that cannot act is not used. Auto Foley says which model to pick instead.

## What each engine can do

| Engine | Voice tags | Notes on how a line is said | Sounds inside a line | Singing |
| --- | --- | --- | --- | --- |
| ElevenLabs, Eleven v3 or v4 | Any short tag | No | Yes | Yes, with `[sings]` |
| Fish Audio S2, S2.1, S3 or Drama 3 | Any short tag | No | No | Yes, with `[singing]` |
| Gemini 3.8 Flash TTS or Flash-Lite TTS | Only its own sound tags | Yes | No | Yes, with a note |
| Chatterbox-Turbo | Only its nine sound tags | No | No | No |
| OmniVoice | Only its own sound tags | No | No | No |
| Cartesia Sonic 3 or later | Only `[laughter]`, and one feeling for the whole line | No | No | No |

These are not used: ElevenLabs models older than v3, Fish Audio S1, Gemini models older than 3.8, OpenRouter models other than those under [Through OpenRouter](#through-openrouter), OpenVox models other than OmniVoice and Chatterbox Turbo, Cartesia models older than Sonic 3, Chatterbox-Multilingual, Qwen3-TTS, and every other TTS provider. A line for someone on one of them is not spoken. The Stage tab, the Cast tab and **Check my setup** say which model to pick instead.

"No" under **Sounds inside a line** means the engine cannot make the sound of a door or rain itself. Its sounds are played as separate sound effects instead. See [Sounds](sounds.md).

A sung line on an engine that cannot sing is spoken.

## How it works

1. You pick the connection in the **Settings** tab, under **TTS connection**.
2. Auto Foley finds the engine from the connection's provider and model. The line under the box says what that engine can do.
3. When you press the Auto Foley button, the Director is told the engine and gets its rules: whether it may add tags, which tags the engine knows, and whether a line can carry a note on how it is said.
4. The Director also gets a short note on how that engine reads tags. You can read and change it in the **Director** tab, under **Notes for each voice engine**.
5. Each line is fitted to the engine of the person who says it, and sent to Lumiverse to be spoken.

## What it sends

Auto Foley replaces Lumiverse's own TTS. It speaks through your TTS connections with settings of its own. A voice can sound different than with Lumiverse's own TTS. See [Sound quality, and where it replaces Lumiverse's TTS](#sound-quality-and-where-it-replaces-lumiverses-tts).

Each line goes to Lumiverse's own TTS feature, which sends it on to the voice service, with:

- The line, with only the tags its engine can read.
- The person's voice and model on that connection.
- For ElevenLabs: stability from the Cast tab, and on Eleven v4 similarity too.
- For Gemini 3.8: the line's note, as the speech style.
- For Fish Audio, Chatterbox, OmniVoice and Cartesia: the speed, when it is not 1.
- For Fish Audio: latency `normal`, the setting Fish Audio says sounds best, as WAV. See [Fish Audio](#fish-audio).
- For Cartesia: WAV.
- For Gemini 3.8, on a line with no note: an empty style. See [Gemini](#gemini).

## Sound quality, and where it replaces Lumiverse's TTS

### In short

- Auto Foley replaces Lumiverse's TTS where the two overlap. It uses your TTS connections in Lumiverse with its own player and its own settings.
- It asks each voice service for its best quality, as the service's own docs describe it, and not a choice Lumiverse made on its own.
- Auto Foley does not use the voice settings saved on a TTS connection in Lumiverse. It sends each person's own settings from the Cast tab, or the voice service's own defaults.
- Most engines send WAV. WAV is a sound file that is not compressed (made smaller), so the audio is exactly as the voice made it. MP3 is smaller, and leaves out some detail. ElevenLabs' best formats need a paid plan, so it sends MP3 at ElevenLabs' own default, unless you pick another format. See [ElevenLabs audio format](#elevenlabs-audio-format).
- A few limits are in Lumiverse itself. Auto Foley cannot change them. They are listed below.
- A proxy, a service that passes your requests on to the voice service, may drop some settings. See [Proxies](#proxies).

### Settings saved on the connection

Lumiverse adds what is saved on the connection to each line, unless the line sends its own value. So Auto Foley sends every setting with each line:

- A setting the person has under **More settings**, in the Cast tab, is sent as they set it.
- Any other setting is sent as the voice service's own default. Where Lumiverse leaves an empty setting out, Auto Foley sends it empty, and the service uses its own default.

From the connection, Auto Foley takes only its address and key, which Lumiverse keeps, and its model and voice when a person has none picked.

What Auto Foley sends in place of the connection's settings:

| Engine | What Auto Foley sends |
| --- | --- |
| Gemini 3.8 | The line's style, or an empty one. Lumiverse would otherwise add its own "casual, relaxed conversation" style. |
| Gemini | The person's language and temperature, or empty ones, so each line's language is found. |
| Fish Audio | The person's own settings, or empty ones. Latency `normal`, as WAV at 44.1 kHz. |
| ElevenLabs | Stability from the Cast tab, and on Eleven v4 similarity too. Style 0, as ElevenLabs advises. The person's language, or an empty one. The rest at ElevenLabs' own defaults. |
| Cartesia | The line's feeling, or an empty one. The person's speed, volume and language, or the defaults. WAV. |
| Chatterbox server, OmniVoice | The person's speed, or 1. A Chatterbox server is asked for WAV. |
| Through OpenRouter | The voice and the text, with speed 1. |

### The format each engine sends

Auto Foley asks for audio as the voice made it, with no compression, wherever the service allows it on every plan.

Two numbers describe the sound:

- **kHz** is how many thousand times a second the sound is measured. A higher number keeps more of the high sounds. 44.1 kHz is CD quality.
- **kbps** is how much space each second of an MP3 gets. A higher number sounds better and makes a larger file.

| Engine | What you get |
| --- | --- |
| Gemini 3.8 | WAV, 24 kHz. Google makes only this. |
| Fish Audio | WAV, 44.1 kHz |
| Cartesia | WAV, at the 22.05 kHz Lumiverse asks for |
| Chatterbox, and OmniVoice through OpenVox | WAV, 24 kHz |
| OmniVoice on a server of your own | MP3, which Lumiverse asks an OpenAI TTS connection for |
| ElevenLabs | MP3, 44.1 kHz, 128 kbps, ElevenLabs' own default, or the format picked under **ElevenLabs audio format**. Its best formats need a paid plan. |
| Through OpenRouter | Gemini as WAV. ElevenLabs and Fish Audio as MP3. |

WAV files are larger. A line of up to 16 MB is kept, about 3 minutes of Fish Audio's WAV. The panel can send at most 4 MB at a time to Auto Foley's part on the Lumiverse server, so a longer line is sent in pieces and joined again there.

### ElevenLabs audio format

**ElevenLabs audio format**, in the Settings tab, shows under an ElevenLabs connection. Each connection keeps its own pick. The list is in three groups:

- **Free on every plan:** the default, MP3 at 128 kbps, and every format not named below.
- **Needs a paid plan:** MP3 at 192 kbps needs the Creator plan or above. WAV at 44.1 kHz needs the Pro plan or above.
- **ElevenLabs does not say which plan:** WAV at 48 kHz.

These plans come from ElevenLabs' own guide. A format your plan does not include fails with an error, and the Log says to pick another.

| Format | Plan | What it is for |
| --- | --- | --- |
| MP3, 44.1 kHz, 128 kbps | Free | The default |
| WAV, 32, 24, 22 or 16 kHz | Free | No compression, at a lower kHz |
| MP3 at 96, 64, 48 or 32 kbps | Free | Smaller files, for less space on your account |
| MP3, 44.1 kHz, 192 kbps | Paid: Creator and up | Better MP3 |
| WAV, 44.1 kHz | Paid: Pro and up | No compression |
| WAV, 48 kHz | Not said | No compression |

Some formats ElevenLabs makes are not in the list:

- PCM is the same sound as WAV, without the first part of the file that tells a player how to play it.
- Opus is a small format that does not play in every browser.
- μ-law and A-law are low quality formats made for phone lines.

WAV is larger than MP3, so saved audio takes more space. Lines already saved keep the format they were made in. Through OpenRouter, Lumiverse sends no format, so the setting does not show there.

### Audio you already kept

To find a line it kept before, Auto Foley compares what it would send. The latency, the format and the empty settings are not part of that comparison. So a line kept before Auto Foley sent them still plays from what was kept, and is not paid for again.

### What only Lumiverse can change

Lumiverse makes the call to each voice service, and some of what it sends cannot be changed by an extension:

- **Cartesia** audio is made at 22.05 kHz. Cartesia's own default is 44.1 kHz.
- **ElevenLabs** takes a seed, a number that makes the same take come out again, and a text normalization setting, which spells out numbers before they are read. Lumiverse has no setting for either, so they are never sent.
- **Through OpenRouter**, only the text, the voice, the speed and Gemini's style reach the model. Stability, Fish Audio's own settings and the like cannot be sent.
- **OpenVox** is always sent English as the language.

Each of these needs a change in Lumiverse. When Lumiverse makes it, Auto Foley gets the better sound with no update of its own.

## An example

Juno Pike writes this reply:

> Juno dropped her bag by the door. "Home at last."

The Director writes `[exhales] [softly] Home at last.` for the quoted line, with the note `slows down on the last two words`. It adds the sound of a heavy bag on a wooden floor after the first line.

Here is what each engine is sent for the quoted line:

| Engine | The line sent | The note sent |
| --- | --- | --- |
| Eleven v3 | `[exhales] [softly] Home at last.` | None |
| Fish Audio S2 | `[exhales] [softly] Home at last.` | None |
| Gemini 3.8 | `<exhales> Home at last.` | `slows down on the last two words` |
| Chatterbox-Turbo | `Home at last.` | None |
| OmniVoice | `Home at last.` | None |
| Cartesia | `Home at last.` | None |

On Gemini, Chatterbox, OmniVoice and Cartesia, the Director is given the engine's tag list, so it picks from it. The table shows what is left when it does not. `[softly]` is not a Gemini tag. `[exhales]` is not one of Chatterbox's nine, and neither is an OmniVoice sound or a Cartesia feeling.

On every engine but Eleven v3, the bag is played as a sound effect after the first line.

## Mixing engines

A person can speak through a connection of their own. Open them in the **Cast** tab and pick it under **Connection**. For example, the narrator can use a local Chatterbox server while the characters use ElevenLabs.

- Each connection keeps its own voice and model for that person.
- Each connection also keeps its own settings for that person: **Stability**, **Similarity**, **Speed** and everything under **More settings**. A change made on one connection leaves the others as they were, so you can move to another engine and back without setting anything again.
- A connection you have not changed settings on yet starts from the settings the person had before 1.26.0.
- The Director writes for Auto Foley's own connection. A line spoken by someone on another engine is fitted to that engine before it is sent.

## A model Lumiverse does not list

### In short

- A voice service can add a model before Lumiverse lists it. You can type its ID in Auto Foley.
- Type it on the Settings tab for everyone on a connection, or on a person's card for that person.
- Auto Foley sends the typed ID in place of the model saved in Lumiverse.
- When the name does not say which engine it is, you pick it under **What this model runs**. Until then, nothing is spoken through it.
- A model known not to act, such as Fish Audio S1, is never used, and **What this model runs** is not offered for it.

### Steps

1. Open the **Settings** tab and pick the **TTS connection**.
2. Under **Or type a model ID**, type the model's ID as the voice service writes it, such as `s3-pro` on Fish Audio. It is saved when you leave the box.
3. Check the line under the box. It names the engine Auto Foley found, and what it can do.
4. If **What this model runs** shows, pick the engine only if you know it. On a wrong pick, the voice reads the tags aloud.
5. For one person only, open them in the **Cast** tab and type the ID under **Or type a model ID**, below **Model**.

Empty the box to go back to the model saved in Lumiverse.

### What it sends

- The typed ID goes to Lumiverse as the model, with the line, the voice and the settings, as for any model.
- A person's typed model comes before the connection's.
- Lumiverse adds some settings only for the model names on its own list. Auto Foley works around the ones it can:
  - **Fish Audio direction** is written at the start of each line as a tag, since Lumiverse does not pass it on.
  - **Normalize loudness** on Fish Audio is not sent, since Lumiverse sends it only for the S2 models it lists.
  - **Gemini style** is sent only for the Gemini 3.8 names Lumiverse knows. A new Gemini name gets no style.

### An example

Corin Ashdale's connection is Fish Audio with S3 Pro saved in Lumiverse. Say Fish Audio brings out a newer model, `s4-pro`, and Lumiverse does not list it yet.

1. On the Settings tab, Corin types `s4-pro` under **Or type a model ID**.
2. The line under it reads **Engine: Fish Audio S2, S3 or Drama 3**.
3. A person in the cast, Wren Halloway, has the **Fish Audio direction** "even and unhurried".
4. Wren says: "The ferry leaves at six."
5. Auto Foley sends the model `s4-pro`, with the text `[even and unhurried] The ferry leaves at six.`

### What to know

- Auto Foley finds the engine from the typed name, the same way it does for a listed model. On Fish Audio, a name that starts with S2 or later, or with Drama, is read as Fish Audio.
- These are known not to act, so they are never used, and **What this model runs** is not offered for them:
  - Fish Audio S1, and the Speech 1 models before it, such as `speech-1.6`.
  - ElevenLabs models older than v3, such as `eleven_multilingual_v2` and `eleven_flash_v2_5`, and its speech-to-speech and voice design models.
  - Gemini models older than 3.8.
  - Cartesia models older than Sonic 3, such as `sonic-2`.
  - Models that take no tags on OpenVox or a server of your own, such as Kokoro, Qwen3 TTS and Chatterbox Multilingual.
- On OpenRouter, **What this model runs** offers only the engine of the model's maker: ElevenLabs for `elevenlabs/`, Fish Audio for `fish-audio/` and Gemini for `google/`. A model from any other maker is not used.
- A setting is sent the way the engine you picked takes it. If the voice service does not accept one for that model, the Log says what it answered.
- If the voice service does not know the model, such as for a mistake in the ID, the Log names the model and says to check its spelling or empty the box.
- Fish Audio gives no error for a name it does not know. It reads the line with S3 Pro instead, and charges for S3 Pro. So on Fish Audio, check the spelling against Fish Audio's own list.
- **What this model runs** is saved for each provider and model name. It lists only the engines that provider can run.
- **Debug info** says when a connection's model was typed in Auto Foley, and which model Lumiverse has.
- **Chatterbox server (direct)** has no box. The server picks which model runs.

## Each engine

### ElevenLabs

- Voice tags work with **Eleven v3** and **Eleven v4**. On other models the tags are taken out.
- Eleven v3 has three stability settings: Creative, Natural and Robust.
- A big moment loosens the voice so it can swing further.
- Style is sent as 0, as ElevenLabs advises, so a style saved on the connection does not make the voice more extreme on top of its tags.
- ElevenLabs' guide says Eleven v3 does not use similarity, speed or speaker boost, and Eleven v4 does not use style or speed. Lumiverse sends them all, so Auto Foley sends ElevenLabs' defaults for the ones a model does not use.

### Fish Audio

- Fish Audio recommends **S3 Pro**, its newest model. It can be picked on the connection, as **S2.1 Pro**, **S2 Pro** and **Drama 3** can.
- Fish reads free tags in square brackets, such as `[out of breath]`.
- Fish Audio's guide says a tag for how the words are said works best at the start of the sentence it is for, with one main feeling for each sentence.
- So on a line of several sentences, Auto Foley puts that tag again at the start of each sentence that has none of its own. `[half asleep] The lantern is out. Stay close.` is sent as `[half asleep] The lantern is out. [half asleep] Stay close.`
- A sentence with its own tag starts a new way of speaking for the sentences after it.
- Sounds and pauses, such as `[sighs]` or `[short pause]`, happen once and are never repeated.
- `s3-pro-free` is S3 Pro at no charge, for testing, with limits on how much you use it. It takes the place of the older `s2.1-pro-free`.
- Fish Audio's free models take no speed and no volume. A line sent with either is refused. So on those models, Auto Foley hides **Speed** and **Volume (decibels)** and does not send them.
- On S3 Pro, Fish Audio sets how the voice varies and how a long line is split. It takes a value for **Temperature**, **Top P** and **Repetition penalty**, but the audio does not change. So those three, **Part length** and **Shortest part** are hidden on S3 Pro.
- S1 does not act, so Auto Foley does not use it. Fish Audio retires it on December 31, 2026.
- Fish Audio's docs say latency `normal` gives the best quality, and `balanced` is used when none is sent. Lumiverse shows `normal` as the default, but sends a latency only when one is saved on the connection. So Auto Foley always asks for `normal`.
- Auto Foley also asks for WAV, which Fish's docs call its highest quality. WAV is not compressed, so the audio is exactly as Fish made it.
- A **Fish Audio direction** saved on the connection in Lumiverse is not used. Each person's own direction, in the Cast tab, is used instead.
- Every Fish Audio setting Lumiverse shows is under **More settings** on each person in the Cast tab. One left as it is uses Fish Audio's own default, the same number the box shows. See [The Cast tab](cast.md#fish-audio-settings).

#### Drama 3

- Fish Audio's docs name the model `drama-3`. A name Fish does not know, such as `drama-3-preview`, is read with S3 Pro, and Fish gives no error.
- Lumiverse lists Drama 3 as `drama-3-preview`. So when **Drama 3** is picked, Auto Foley asks Fish for `drama-3`.
- Lumiverse adds **Fish Audio direction** only for the model names on its own list. For Drama 3, Auto Foley puts the direction at the start of each line instead, as a tag, the same way Lumiverse does for the others.

### Gemini

On Google Vertex:

- Google runs Gemini 3.8 TTS on Vertex only in the regions `global`, `us` and `eu`. A region is where Google's computers are.
- A Vertex TTS connection made in Lumiverse before December 26, 2026 can have **Region** set to `us-central1`, so its lines can fail. Set **Region** to `global` on the connection. Of the three, it is the only one Lumiverse lists.
- Your own custom Gemini voices are listed only with `global`. See [Custom Gemini voices](cast.md#custom-gemini-voices).
- The Settings tab and **Check my setup** say so when a Vertex connection has another region.

Gemini 3.8:

- Voice tags and notes work with **Gemini 3.8 Flash TTS** and **Gemini 3.8 Flash-Lite TTS**.
- Gemini 3.8 knows only vocal sounds and pauses as tags, such as `<sigh>`, `<laugh>`, `<growl>` and `<short pause>`. Auto Foley writes them in Gemini's angle brackets. A tag in square brackets is not acted on, so it is never sent that way. In Auto Foley, you still write tags in square brackets, such as in **Sample line**. Angle brackets you type are taken out, and the word inside is read aloud.
- Gemini 3.8 reads its text word for word. A few words in `|pipes|` are said by a second voice in the background, and a word in `/slashes/` is read as a spelling of how it sounds. Auto Foley takes pipes, angle brackets and slash pairs out of the message first, so only its own tags are read that way.
- How a line is said goes in its note, such as `trying not to laugh`.
- A tag Gemini 3.8 does not know, such as `[nervously]`, is taken out of the text, so it is not read aloud. It is added to the line's note instead, after the note the Director wrote. Up to three such tags are added. A sound effect and a sung tag are not. Whispering is added only while **Whispers and "barely"** is on.
- With no note and no **Gemini style**, Auto Foley sends an empty style. Otherwise Lumiverse adds the style saved on the connection, or its own, "casual, relaxed conversation, natural pacing, understated expression", which would hold back a loud or tense line. Google's guide says most lines need no style at all.
- Now and then Gemini answers with no audio. Auto Foley asks again after a moment.

Gemini 2.5 and 3.1:

- Google is retiring these TTS models, so Auto Foley does not use them. Pick Gemini 3.8 Flash TTS instead.
- On Google AI Studio, Google lists January 30, 2027 as the earliest day they can end. It was December 18, 2026 before.
- On Google Cloud, which is Vertex, they end during 2027: Gemini 3.1 Flash TTS on February 28, and Gemini 2.5 Flash TTS and 2.5 Pro TTS on June 15.

### Through OpenRouter

An **OpenRouter TTS** connection in Lumiverse can run ElevenLabs, Fish Audio, Gemini and Chatterbox models. Auto Foley reads their tags the same as on a direct connection.

| Model on OpenRouter | Engine |
| --- | --- |
| `elevenlabs/eleven-v4`, `elevenlabs/eleven-v4-turbo`, `elevenlabs/eleven-v3`, `elevenlabs/eleven-v3-conversational` | ElevenLabs v3 or v4 |
| `fish-audio/s3-pro`, `fish-audio/s3-pro:free`, `fish-audio/s2.1-pro`, `fish-audio/s2.1-pro-free:free`, `fish-audio/s2-pro`, `fish-audio/drama-3` | Fish Audio |
| `google/gemini-3.8-flash-tts`, `google/gemini-3.8-flash-lite-tts` | Gemini 3.8 |
| `resembleai/chatterbox-turbo` | Chatterbox-Turbo |

- Auto Foley does not use OpenRouter's other voice models.
- Lumiverse sends OpenRouter only the text, the voice, the speed and, on Gemini 3.8, the style. So through OpenRouter, Stability, Similarity, Speed, Language and Fish Audio's own settings are not shown, since they cannot be sent. Big moments only let the audience cheer.
- A person's **More settings** has **Gemini style**, for Gemini 3.8, and **Fish Audio direction**, for Fish Audio. OpenRouter does not pass the direction on, so Auto Foley writes it at the start of each of their lines, as a tag.
- Each model has its own voices on OpenRouter. ElevenLabs has 21, such as `george`, `sarah` and `river`. Gemini has its 30. Chatterbox-Turbo has one, so everyone who speaks through it sounds the same. Auto Foley picks from the model's own list.
- Fish Audio on OpenRouter has no list of voices. Type a Fish Audio voice ID under **Or type a voice name or ID** in the Cast tab. With none, the voice saved on the connection in Lumiverse is used.

### Chatterbox

Chatterbox runs on your own computer, through a server such as Chatterbox-TTS-Server.

1. Start the server.
2. In Lumiverse, add a TTS connection with the **OpenAI TTS** provider.
3. Set its address to the server's address with `/v1` at the end, such as `http://localhost:8004/v1`.
4. Put "Chatterbox Turbo" in the connection's name, or pick **Chatterbox-Turbo** under **What this connection runs** in Auto Foley's Settings tab.
5. Run **Chatterbox-Turbo** on the server. The server picks which model runs, and Auto Foley cannot change it.

Or use the server without a Lumiverse connection:

1. Start the server.
2. In Auto Foley's **Settings** tab, open **A Chatterbox server, without a Lumiverse connection**.
3. Type the server's address under **Chatterbox server address**, such as `http://localhost:8004`, and press **Save and test**.
4. Pick **Chatterbox server (direct)** under **TTS connection**.

- Auto Foley asks the server which model it runs. Only Chatterbox-Turbo is used, whatever the connection is named.
- The server's own settings, such as temperature and seed, can be set for each person in the Cast tab.
- It needs the **CORS proxy** permission, which lets Auto Foley reach a server outside Lumiverse, through Lumiverse.

- Chatterbox-Turbo knows nine tags: `[clear throat]`, `[sigh]`, `[shush]`, `[cough]`, `[groan]`, `[sniff]`, `[gasp]`, `[chuckle]` and `[laugh]`. It reads English only.
- Chatterbox-Nano is a smaller model built the same way as Turbo. It takes the same kind of tags, so a connection or model with "nano" in its name is used as Turbo.
- Chatterbox-Multilingual takes no tags, so Auto Foley does not use it. A connection with "multilingual" in its name is taken to run it.
- A model named for one that takes no tags, such as `kokoro` or `xtts-v2`, is never read as Chatterbox-Turbo or OmniVoice, even when picked under **What this connection runs**. Neither is a connection to OpenAI's own service, `api.openai.com`.
- A server can be set to answer to OpenAI's model names, such as `tts-1`. On a server of your own, a pick under **What this connection runs** is trusted with such a name. Auto Foley cannot see which model the server runs, so check that it runs Chatterbox-Turbo or OmniVoice.
- The first Chatterbox model, from before Turbo, takes no tags either. It reads a tag aloud. A connection with "Chatterbox" in its name is taken to run Turbo, so when the name does not also say "Turbo", the Settings tab says so under **What this connection runs**. Check that the server runs Chatterbox-Turbo.
- OpenVox can run Chatterbox Turbo too. See [OmniVoice, through OpenVox](#omnivoice-through-openvox).
- The server makes WAV by default. Lumiverse asks an OpenAI TTS connection for MP3, which the server then makes from the WAV. So Auto Foley asks for WAV, on an OpenAI TTS connection and on **Chatterbox server (direct)**.

### OmniVoice, on a server of your own

OmniVoice can also run on a server of your own that answers like OpenAI's voice service.

1. Start the server.
2. In Lumiverse, add a TTS connection with the **OpenAI TTS** provider.
3. Set its address to the server's address, with `/v1` at the end if the server's own docs say so.
4. Put "OmniVoice" in the connection's name or its model, or pick **OmniVoice** under **What this connection runs** in Auto Foley's Settings tab.

- Lumiverse sends an OpenAI TTS connection the model, the text, the voice, the format and the speed. Nothing else can be sent.
- The format is MP3, Lumiverse's default for this kind of connection.
- OmniVoice reads the same sounds as through OpenVox, below.
- When the model names one engine and the connection's name another, the model wins. A connection named "OmniVoice" with the model `chatterbox-turbo` is taken to run Chatterbox-Turbo.

### OmniVoice, through OpenVox

OpenVox is an app for Mac and Windows that runs voice models on your own computer, with a local address such as `http://127.0.0.1:8000/v1`. In Lumiverse, add a TTS connection with the **OpenVox TTS** provider.

Of the models OpenVox runs, two act:

| Model in OpenVox | Engine |
| --- | --- |
| OmniVoice | OmniVoice |
| Chatterbox Turbo, such as `chatterbox-turbo-small` | Chatterbox-Turbo |

- Auto Foley finds the model by its name: "omnivoice" in it means OmniVoice, and "chatterbox-turbo" means Chatterbox-Turbo.
- OpenVox's other models, such as Kokoro, Supertonic, Pocket TTS, Qwen3 TTS and Chatterbox Multilingual, take no tags, so Auto Foley does not use them.
- OmniVoice knows these sounds, in square brackets: `[laughter]`, `[sigh]`, `[confirmation-en]` (an agreeing hum), `[question-en]`, `[question-ah]` and `[question-oh]` (questioning sounds), `[surprise-ah]` and `[surprise-oh]` (surprised sounds), and `[dissatisfaction-hnn]` (an unhappy grunt). Its four Chinese sounds are left out.
- A tag close to one of these is changed to it: `[laughs]` becomes `[laughter]`, `[hmm]` becomes `[question-en]`, `[gasps]` becomes `[surprise-ah]` and `[tsk]` becomes `[dissatisfaction-hnn]`.
- Lumiverse sends OpenVox the text, the voice, the speed and the language, English. Chatterbox's Exaggeration and CFG weight cannot be sent this way.
- OpenVox runs one model at a time, so a message can take longer when its model has to load first.

### Cartesia

Cartesia is a voice service with its own key. In Lumiverse, add a TTS connection with the **Cartesia** provider, and pick a Sonic 3 model, such as `sonic-3.6`, Cartesia's newest. `sonic-preview` works too. It is the version Cartesia is still testing, and it can change at any time.

- Cartesia reads one tag in the text, `[laughter]`.
- It takes one feeling for a whole line, from a list of 58, such as `calm`, `anxious` or `sarcastic`. The Director writes it as a tag at the start of a line. Auto Foley takes it out of the text and sends it beside the line.
- A tag that means one of the feelings is fitted to it: `[nervously]` becomes `anxious`, and `[terrified]` becomes `panicked`.
- Cartesia's docs say six feelings work the best: `neutral`, `calm`, `angry`, `content`, `sad` and `scared`. Feelings work best with the voices Cartesia marks **Emotive**, and in English. Cartesia says feelings are still in beta, which means they are still being tested.
- Cartesia's docs say a feeling works only when it fits the words. The Director is told to pick only a feeling the line already carries.
- Speed goes from 0.6 to 1.5.
- Volume and language are under **More settings** on each person in the Cast tab.
- A feeling saved on the connection in Lumiverse is not used. A line with no feeling of its own is sent with none.
- Models older than Sonic 3 take no tags, so Auto Foley does not use them.

An example: the Director writes `[wearily] [exhales] Home at last. [laughs]`. Cartesia is sent `Home at last. [laughter]`, with the feeling `tired`.

## What the voice costs

Lumiverse sends back only the audio with no price. Auto Foley counts what it sends instead.

- **Voice price, per million characters** is in the Settings tab, under **TTS connection**. Type your voice service's price.
- Now playing says how many characters were sent for new audio in the message, such as "Voice: 1,240 characters, about 0.037."
- Lines played from saved audio send nothing, so they add nothing.
- The count includes the tags in each line, since a voice service counts them too.
- At 0, which is the default, the characters are counted with no cost. Leave it at 0 for a free voice.
- ElevenLabs and Fish Audio charge by the text, so the cost is close. Gemini charges for the audio it sends back, so for Gemini it is only a rough guide.

## Proxies

A proxy is a service that sits between Lumiverse and the voice service, and passes each request on. Auto Foley does not call a TTS service itself. Lumiverse makes the call to the address saved on the connection. So a proxy set up in Lumiverse works with Auto Foley. The two exceptions are at the end of this section.

A proxy may drop or change some settings on the way, such as stability, the style or the latency. A voice can then sound different than on a direct connection. When a connection for ElevenLabs, Fish Audio, Gemini, OpenRouter or Cartesia has an address that is not the service's own, the Settings tab says so, under the engine. If a voice sounds wrong, play the same line through a direct connection to compare before reporting a problem.

- **TTS connections.** An ElevenLabs, Fish Audio, Gemini or OpenRouter connection can point at a proxy address in Lumiverse. Auto Foley finds the engine from the connection's provider and model. The address is only read to warn that it is not the service's own, and to find Chatterbox or OmniVoice, as below.
- **The Director and the Decision model.** They are asked through your Lumiverse connections, so a proxy on those works too.
- **OpenAI TTS connections.** Auto Foley takes one to be Chatterbox or OmniVoice only when "Chatterbox" or "OmniVoice" is in its model, name or address, or when you pick the engine under **What this connection runs**. A proxy address does not change that.

Two things do not go through a Lumiverse connection:

- **Chatterbox server (direct)** talks to the server address you type in Settings. That address can be a proxy in front of the server, as long as it passes each request on to the same place on the server.
- **Sound effects from Freesound or ElevenLabs** go only to `freesound.org` and `api.elevenlabs.io`, with your own key. These addresses are fixed, so a key is only ever sent to its own service. They cannot go through a proxy. See [Sounds](sounds.md).

## When something cannot be done

Auto Foley says so in the Settings tab, the Director tab, the Cast tab and **Check my setup**:

- When the model cannot act. Nothing is spoken through it, and the message says which model to pick.
- When your account has no TTS connection Auto Foley can use. The message says whether Lumiverse found no TTS connection at all, or names the ones it found and their service.

### When a service says a limit was reached

A voice service can limit how many lines your account asks for in a minute or in a day. Google calls this a quota, and answers with error 429. It is not about the money in your account.

- Google's answer names the limit, such as "per day, limit: 100". Auto Foley reads it.
- For a limit per day, Auto Foley does not wait. It says so at once, with the limit, and that Gemini's resets at midnight Pacific time. The performance stops there. See [When a limit stops a performance](#when-a-limit-stops-a-performance).
- For a limit per minute, or one that is not named, Auto Foley waits for the time the service names, up to about a minute, then asks again. Every other line on the same connection waits too, and the player says it is waiting.
- **Times to ask again when the provider is busy**, on the Settings tab, says how many times it waits. It is 2 by default.
- If a limit that is not named is still there after that, the Log says the limit may be for the day, and the performance stops there. For the next five minutes, a line on that connection that hits the limit again stops at once with no wait. As soon as one line comes back with audio, this ends.
- When a voice service, such as ElevenLabs or Cartesia, was asked for more lines at the same time than your plan allows, Auto Foley waits, then asks again. The wait ends as soon as a line is done, so the other lines do not wait for it.
- The Director and the Decision model say the same about credits and limits.
- On Google's lowest paid level, a Gemini voice model can allow as few as 10 lines a minute and 100 a day. Google AI Studio shows yours on its **Rate limit** page. Each line Auto Foley speaks is one request.
- An answer that names credits, a balance or a payment is read as an account that is out of credits. Auto Foley says so at once and does not wait.
- Some services, such as OpenAI, answer an account with no money in Google's words, "You exceeded your current quota", with no limit named. That is read as out of credits too. An answer from Google is always read as a limit.
- A limit that names a day or a minute is read as a limit, even when it also says to add credits, such as OpenRouter's free limit per day.

#### When a limit stops a performance

Waiting cannot fix a limit per day or an account out of credits. It also cannot fix a limit that is still there after the waits. When a line meets one of these, the performance stops at that line.

- The lines after it are not asked for, so the message does not play with gaps.
- The Log says why once. The status line says which line it stopped at.
- **Try the failed parts again** on the Stage tab has every part that did not play.
- A new reply that comes in after that is not played, and the Log says why. The Director is not asked either.
- This lasts until midnight Pacific time for a Gemini limit per day. It lasts one hour for another limit per day or an account out of credits, and five minutes for a limit that is not named.
- **Play** on a message still asks the voice service, so you can try again at any time.

### When a line comes back with too little voice

A voice service can now and then send back a line with little or no voice in it, so the line is skipped or cut short. Auto Foley checks each new line:

- A line of 6 words or more needs at least one second of voice for every 10 words. Nobody speaks faster than that, even at double speed.
- A shorter line needs some voice in it. A short line with a word missing at the end is not noticed.
- A line with less is made again once, and the Log says so.
- If it comes back short again, it plays as it came, and the Log says so. It is not kept, so the next play asks for it again.

A voice can also leave out the first words and send silence in their place. A new line that starts with a second or more of silence is made again once, and the Log says so. The take that starts sooner is played and kept. This does not apply when the line starts with a tag, dots or a dash, or when its note asks for a pause or a breath.

Each line made again is paid for again. When words are missing and the Log says nothing about it, press **Make this line again** on the Stage tab while that line plays.

### When your connection does not show

1. Open **Connections** in Lumiverse, then the **TTS** tab. A key added under the **LLM** tab is not a TTS connection.
2. Check that the connection's provider is ElevenLabs, Fish Audio, Google Gemini, Google Vertex, OpenRouter, Cartesia, OpenVox or OpenAI TTS.
3. Open Auto Foley's **Settings** tab again. It reads the list each time the tab opens.
4. If it still does not show, build **Debug info** with **Permissions, browser and screen** turned on. It lists the service and model of every TTS connection Lumiverse sent, and whether Auto Foley can use each one. It never lists their names. See [Reporting a problem](getting-started.md#reporting-a-problem).

---

[Back to the README](../README.md)
