# Writing for each voice engine

## In short

- A person's card has three boxes to write in. Each one is read by something different.
- **Acting notes** is read only by the Director. Write how they act. The Director decides how each line is said from it.
- **Gemini style** is sent to Gemini 3.8 with every line of theirs. Write how they always talk, such as their pace. Leave the accent to the voice.
- **Fish Audio direction** is sent to Fish Audio with every line of theirs. Write how they always sound.
- **Notes for each voice engine**, on the Director tab, tell the Director how an engine reads tags.
- The voice you pick does the most. Age, gender and accent come from the voice first.
- Write what a listener would hear, such as "talks fast" or "goes quiet when hurt". Stock words such as gravelly or husky push a voice toward a stock performance. See [Words to leave out](#words-to-leave-out).

## Which box is which

| Box | Where | Read by | What to write | Example |
| --- | --- | --- | --- | --- |
| **Acting notes** | Cast tab, on the person's card | The Director only. Never sent to the voice. | How they act, and how that changes | "Leaves a gap before answering a question. Gets quieter instead of louder when upset." |
| **Gemini style** | Cast tab, under **More settings**, on Gemini 3.8 | Gemini 3.8, with every line of theirs | How they always talk, without the accent | "Stretches the vowels in long words." On a voice you designed, often empty. |
| **Fish Audio direction** | Cast tab, under **More settings**, on Fish Audio | Fish Audio, with every line of theirs | How they always sound | "a young man who keeps the same volume whatever happens" On a voice you designed or cloned, often empty. |
| **Notes for each voice engine** | Director tab | The Director, for the engine in use | A rule for every line on that engine | "Use at most two tags in a line." |

- **Gemini style** and **Fish Audio direction** are optional. Left empty, each line still gets the Director's own note or tags.
- **Gemini style** shows on Gemini 3.8 direct and through OpenRouter.
- **Fish Audio direction** shows on a Fish Audio connection, and for a Fish Audio model through OpenRouter. OpenRouter does not pass it on, so there Auto Foley writes it at the start of each line, as a tag.

The Director's own prompt can be changed too, in the Director tab. See [The prompt](director.md#the-prompt).

## Steps

1. Pick the person's voice first, in the Cast tab. Press **Hear a sample** to compare voices. A designed or cloned voice can fit the person better, but test it. See [With a custom voice](#with-a-custom-voice).
2. Write **Acting notes** in plain words: how they act, and what changes when they feel something. For example: "answers in as few words as they can, sighs before bad news".
3. On Gemini 3.8 or Fish Audio, write how they always sound in **Gemini style** or **Fish Audio direction**, under **More settings**.
4. Play a message and listen.
5. If a feeling is missing, add it to **Acting notes** in the words the engine can use. [What helps on each engine](#what-helps-on-each-engine) says what each engine can use.
6. Only if the whole engine needs a rule, change its note under **Notes for each voice engine**.

## Words to leave out

Some words are used so often to describe voices that a voice engine, or the Director, reads them as a stock performance. The result is an overdone performance, and it comes back on every line.

- Words such as gravelly, husky, sultry, smoky, velvety, silky, honeyed, raspy, gruff, sharp, clipped, crisp, measured, deliberate, commanding, steely, icy, purring, warm and rich.
- Write what you would hear instead: how fast they talk, how loud, where they stop, and what changes when they feel something.
- For example, "answers in two words and does not wait for a reply" in place of "curt", and "repeats your last word back at you when angry" in place of "icy".

The Director's built-in prompt asks it to do the same. When a note holds one of these words, it works out what the word means for each line, instead of writing it back as a tag such as `[gruffly]`.

## What it sends

- **Acting notes** is put in the Director's request, with the name of each person in the cast. It is never sent to the voice service. It holds up to 1000 characters.
- The Director writes tags into the line, and a note on how it is said where the engine takes one.
- **Gemini style** and the line's own note go to Gemini together: the style first, then "This line:" and the note.
- **Fish Audio direction** goes to Fish Audio with every line. It is put at the start of the line, as one more tag before the line's own tags. See [Drama 3](engines.md#drama-3). Keep it to how they usually speak, so it does not pull against a line's tag, such as "calm" against `[shouting]`.
- Before a line is sent, it is fitted to the engine. A tag the engine cannot read is taken out, so it is never read aloud. See [What it sends](engines.md#what-it-sends).

## An example

Pell Arden is a ferry pilot in a made-up story. Their **Acting notes** say: "answers in as few words as they can, sighs before bad news".

The Director writes this for one of Pell's lines, with the note `the same pitch on every word`:

`[flatly] Tide turns at six. [sighs] Miss it, and we wait a whole day.`

Here is what each engine is sent:

| Engine | The line sent | The note sent |
| --- | --- | --- |
| Eleven v3 or v4 | `[flatly] Tide turns at six. [sighs] Miss it, and we wait a whole day.` | None |
| Fish Audio S2 | `[flatly] Tide turns at six. [flatly] [sighs] Miss it, and we wait a whole day.` | None |
| Gemini 3.8 | `Tide turns at six. <sigh> Miss it, and we wait a whole day.` | `the same pitch on every word, flatly` |
| Chatterbox-Turbo | `Tide turns at six. [sigh] Miss it, and we wait a whole day.` | None |
| OmniVoice | `Tide turns at six. [sigh] Miss it, and we wait a whole day.` | None |
| Cartesia | `Tide turns at six. Miss it, and we wait a whole day.` | None |

- On Fish Audio, `[flatly]` goes again at the start of the second sentence, so both are said the same way. `[sighs]` is a sound, so it is not repeated.
- On Gemini 3.8, how the line is said goes in the note, and only the sigh stays in the line. Gemini cannot take `[flatly]` in the text, so it is added to the end of the note. If Pell's **Gemini style** were "drops the pitch on the last word", the note sent would be `drops the pitch on the last word. This line: the same pitch on every word, flatly`.
- On Chatterbox-Turbo and OmniVoice, `[sighs]` becomes their own `[sigh]`, and `[flatly]` is taken out, since they cannot read it. The voice you picked has to carry the flat delivery.
- On Cartesia, neither tag is a feeling on its list, so both are taken out. Given Cartesia's list, the Director writes a feeling instead, such as `[tired]` at the start of the line, and it is sent beside the line.

## Splitting up a voice description

A description written for a voice service often holds several kinds of thing at once. Each part goes in a different place. Here is a made-up one:

> A woman in her forties with a low voice and an Irish accent. She is kind and patient, and she talks slowly. When someone is rude, she gets short and loud. Studio quality audio.

| Part | Where it goes |
| --- | --- |
| "A woman in her forties with a low voice" | The voice you pick. Pick a low, older voice and listen with **Hear a sample**. |
| "an Irish accent" | The voice. On Gemini 3.8, design a voice with the accent. Google says to leave accents out of the style sent with each line. On Fish Audio, it can go in **Fish Audio direction**. |
| "talks slowly" | **Gemini style** or **Fish Audio direction**, since it is how she always talks: "Talks slowly." |
| "kind and patient", "gets short and loud when someone is rude" | **Acting notes**, written as what you would hear: "Lets others finish before she speaks. Gets short and loud when someone is rude." |
| "Studio quality audio" | Nowhere. It is not about how she speaks. |

Writing the whole description in both **Acting notes** and **Gemini style** does no harm, but most of it is wasted. The Director cannot change the voice, and the voice service does not need the moments that change.

### With a custom voice

A voice you designed or cloned already carries its sound: the pitch, the texture, the age, and often the accent. So **Gemini style** and **Fish Audio direction** can stay short, or empty.

- Write only how they speak, such as "slows down on names and numbers, and speeds up when changing the subject". Leave out what the voice already does.
- If a designed Gemini voice loses its accent on some lines, remix it in Google AI Studio with a note such as "a stronger Irish accent". Do not add the accent to **Gemini style**. On Fish Audio, add it to **Fish Audio direction**.
- To check, play the same message with the box filled and with it empty, and listen.

Some voice services say a custom voice may act less on their newest models:

- ElevenLabs says a Voice Design voice may be less expressive on Eleven v4 than on earlier models.
- ElevenLabs says Professional Voice Clones are not fully tuned for Eleven v3.

Compare the custom voice with a stock one using **Hear a sample** before you choose.

### Recording a voice to clone

Each service gives its own advice for the clip you clone from:

| Service | Clip length | Other advice |
| --- | --- | --- |
| Fish Audio | At least 10 seconds. Best is 2 or 3 clips of 15 to 20 seconds each. | Keep one tone and feeling. Avoid big changes in volume or feeling. |
| Chatterbox-Turbo | Longer than 5 seconds. Only the first 10 seconds are used. | |
| OmniVoice | 3 to 10 seconds. | Without a clip, it may not make very short lines well. |
| OpenVox | 10 to 20 seconds. | |

### Designing a Gemini voice

Gemini 3.8 can make a voice from a few words you write. Google calls it Voice Design. It is made in Google AI Studio, not in Lumiverse.

**In short**

- The description says who the person is and how they always sound. It holds nothing that changes.
- Keep it to one or two sentences. Google says a long or contradictory paragraph gives less consistent results.
- Moods that come and go go in **Acting notes**. The Director adds them line by line.

**Steps**

1. Look at Gemini's own voices first, with **Hear a sample** in the Cast tab. Google also has a larger library of ready voices in AI Studio. One may already fit.
2. Open [Generate speech in Google AI Studio](https://aistudio.google.com/generate-speech) and choose Voice Design.
3. Write the description, in this order:
   - who they are, in a few words
   - their age, such as "in his late 20s"
   - how high or low the voice is, and how it sounds: bright or dark, breathy or clear, thin or full
   - the accent, if they have one
   - how they usually talk: fast or slow, and whether the pitch moves a lot or stays level
4. Fill in the other boxes if they are shown: gender, pitch (low, medium or high), accent, and language. The language is the one they speak, such as English (`en-US`), even with an accent.
5. Type a short line in their normal manner and listen. Leave stage directions out of it, since everything in it is spoken.
6. If the voice is close but not right, remix it with a short note of what to change, such as "a little older and slower". Remixing keeps the rest.
7. Copy the voice's ID. In the Cast tab, type it under **Or type a voice name or ID** on their card.
8. Type the line you tested in AI Studio in **Sample line** on their card, and press **Hear a sample**. It should sound the same as in AI Studio. See [Test their voice](cast.md#test-their-voice).
9. Leave **Gemini style** empty at first, since the voice already has their sound. Play a message and listen.

**What to leave out of the description**

- Moods, such as angry, scared or flirty.
- Stock words such as gravelly, husky or sultry. Say how high or low the voice is, and how it sounds, instead. See [Words to leave out](#words-to-leave-out).
- Animal or creature words for someone who talks like a person. "Wolf" or "dragon" can add growls to every line.
- Real people, and "sounds like" a famous voice.
- Names, `{{user}}` and `{{char}}`.

Google keeps up to 200 voices for each project, and keeps a voice for a year after it was last used.

**An example**

Hollis Brandt is a made-up night-shift radio host who reads out listeners' letters.

- **Voice Design description:** `A night-shift radio host in his late 40s, with a low, full voice that is clear rather than breathy, a light Minnesota accent, and an even pace that slows down on names and numbers.`
- **Other boxes:** Gender: male. Pitch: low. Accent: Minnesota. Language: `en-US`.
- **Line to listen with:** `That was the last caller before the news. Ruth in Duluth says the snow on her road is up to the mailbox again. Stay warm out there, Ruth.`
- **Gemini style:** empty, since the voice already has his pace and his accent.
- **Acting notes:** `Laughs once, short, at his own jokes, then goes straight on. Reads a sad letter slower, with longer gaps between sentences. Talks faster and over himself when a caller argues with him. Clears his throat before he reads anything on air.`
- A line where the Director writes `slower, with longer gaps` is sent with only that as its style.

## Examples for each engine

Every example below is for a made-up person. Copy the shape, and write your own words.

### ElevenLabs v3 and v4

Quill is a nervous young courier.

- **Acting notes:** `Talks fast when nervous. Laughs at her own jokes before she gets to the end of them. Goes quiet and fast when she thinks someone is listening. Sighs before bad news.`
- There is no box sent to ElevenLabs. Her accent and age come from the voice you pick, or a voice you design or clone on ElevenLabs.

### Fish Audio S2, S3 and Drama 3

Bram is a patient old blacksmith.

- **Acting notes:** `Takes a breath before every answer. Gets loud and short when someone is careless at the forge. Laughs easily with children.`
- **Fish Audio direction:** `an old man with a deep voice who ends every sentence on the same low note`

### Gemini 3.8

Tobiah is a young bookbinder, on a stock Gemini voice.

- **Acting notes:** `Keeps the same pace even when things are tense. Gets quieter instead of louder when upset, and restarts sentences halfway. Teases his friends without changing his tone.`
- **Gemini style:** `Talks fast, and the pitch drops at the end of every sentence.`
- A line where the Director writes `stops before the last word` is sent with: `Talks fast, and the pitch drops at the end of every sentence. This line: stops before the last word`
- His **Gemini style** holds his pace because a stock voice does not have it. It holds no accent: Google says to leave accents out of the style. For an accent, design a voice for him. See [Designing a Gemini voice](#designing-a-gemini-voice).

### Chatterbox-Turbo

Mags runs a noisy market stall.

- **Acting notes:** `Laughs loudly and often. Sighs when a customer haggles. Clears her throat before she names a price.`
- Chatterbox-Turbo only makes sounds such as a laugh or a sigh. Her voice and manner come from the voice file you pick.

### OmniVoice

Ilo is a curious apprentice.

- **Acting notes:** `Answers with a questioning hum when unsure. Laughs when nervous. Sighs when told to wait.`
- OmniVoice only makes small sounds such as these. The rest comes from the voice and the punctuation.

### Cartesia Sonic 3

Dace is a guard who hates his job.

- **Acting notes:** `Usually bored and flat. Sarcastic with his captain. Scared when he hears noises in the dark.`
- The Director picks one feeling from Cartesia's list for each line, such as `[sarcastic]` or `[scared]`, so name feelings like these.

## What helps on each engine

### ElevenLabs v3 and v4

- It reads any short tag in square brackets, for any feeling, way of speaking or sound: `[mouth full]`, `[excited]`, `[laughs]`.
- It can make a sound inside a line, such as a door creaking. No other engine can. On every other engine, sounds are played as sound effects.
- In **Acting notes**, name feelings and habits the Director can turn into tags: "laughs once, short, before bad news", "counts on their fingers when they argue".
- **Stability** in the Cast tab changes how far the voice swings. Lower is more expressive. See [The cast](cast.md#a-card).

### Fish Audio S2, S3 and Drama 3

- It reads free tags in square brackets, and a tag can be a few plain words, such as `[happy, talking fast]`.
- Fish Audio's guide says a tag for how the words are said works best at the start of the sentence it is for, with one main feeling for each sentence. Auto Foley repeats that tag for each sentence. See [Fish Audio](engines.md#fish-audio).
- **Fish Audio direction** is a few plain words sent with every line of theirs, such as "speeds up in a list, and slows down on its last item". Keep it to how they always sound. Leave single moments to the Director's tags.
- Sounds are played as sound effects, not in the voice.

### Gemini 3.8

- How a line is said goes in its note, such as `trying not to laugh`. Tags are only for vocal sounds and pauses, such as `<sigh>` and `<short pause>`. Write them in square brackets, such as `[sigh]`, the same as on every engine. Auto Foley sends them in Gemini's angle brackets.
- **Gemini style** is sent with every line of theirs, before the line's own note, such as "pauses after the first word of every answer". Write it like a note to an actor, in a few plain words.
- Leave age, gender and accent out of **Gemini style**. Google says the voice holds those, and that most lines need no style at all.
- In **Acting notes**, describe the delivery in words the Director can put in notes: "flat and quiet, speeds up when angry".

### Chatterbox-Turbo

- It knows nine sound tags, such as `[sigh]`, `[laugh]` and `[gasp]`, and reads English only.
- **Exaggeration** and **CFG weight**, in a person's **More settings**, show when Auto Foley talks to the server itself. They work only on the original Chatterbox model. Resemble AI's Turbo code ignores them. See [Chatterbox](engines.md#chatterbox).
- In **Acting notes**, mention the sounds they make: "laughs a lot, clears their throat before speaking".

### OmniVoice

- It knows a few small sounds, such as `[laughter]`, `[sigh]` and a questioning hum. See [OmniVoice, through OpenVox](engines.md#omnivoice-through-openvox).
- It takes no delivery tags, so how they speak comes from the voice and the punctuation.
- In **Acting notes**, mention when they laugh, sigh or answer with a questioning sound.

### Cartesia Sonic 3

- It takes one feeling for each line, from a list of 58, and `[laughter]` in the text. See [Cartesia](engines.md#cartesia).
- In **Acting notes**, describe their usual feeling in a word or two, such as "calm" or "anxious and quick". The Director picks a feeling from the list that fits each line.
- Six feelings work the best: neutral, calm, angry, content, sad and scared.

## Notes for each voice engine

Each engine has a short note the Director reads, on how that engine reads tags. Change it only when the Director keeps doing something the engine handles badly.

- Write a rule the Director can follow, such as "Use at most two tags in a line."
- Keep it short. It is sent with every script.
- **Back to built-in** puts the built-in note back.

See [Notes for each voice engine](director.md#notes-for-each-voice-engine).

---

[Back to the README](../README.md)
