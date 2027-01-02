# The Director

## In short

- The Director is a second model. It reads each message before it is spoken.
- It adds voice tags, such as `[mouth full]` or `[flatly]`, where the delivery changes. It writes for the engine you use. See [Voice engines](engines.md).
- It adds sounds for what happens in the scene.
- It picks who says each quoted line, unless the Decision model already did.
- It is told never to change a word. If it changes one, that line is read as written, with no tags.
- Its whole prompt is on the Director tab, where you can read it and change it.

## Steps

1. The message is split into numbered lines. Each line is speech or narration, as set under **Reading messages** on the Settings tab.
2. The Director gets the lines, the cast, and the rules from your switches.
3. It answers with each line, marked up, and who says it.
4. Auto Foley checks each line:
   - The words outside the brackets must be the same words. Capitals, ellipses and dashes may change.
   - Tags that describe something seen, such as `[smiles]`, are taken out. No voice can say them.
   - Tags with "whisper" or "barely" in them, such as `[whispering]` or `[barely audible]`, are taken out, and so is a style note that uses those words. Turn on **Whispers and "barely"** on the Director tab to keep them.
   - A line keeps no more tags than **How much acting** allows: 1, 2 or 4.
   - On a voice that takes a note on how a line is said, such as Gemini, the note can be 12 words at most. A period at its end is taken off, and a dash, a semicolon or brackets become commas.
5. A line that fails the word check is read as written. While it plays, **Now playing** on the Stage tab shows a note under it.

## What it sends

Two messages, to the connection picked under **Which connection**. A model reads each message with a role: the system message holds its instructions, and the user message holds what to work on.

- **The prompt**, as the system message.
- **The message as JSON**, as the user message. JSON is a way of writing data so a program can read it. It holds:
  - `cast`: each person's name, other names, and the **Acting notes**
  - `author`: who wrote the message
  - `lines`: the numbered lines, with a speaker filled in where the Decision model was sure
    - `written_by` on a line in backticks typed under a user name nobody in the cast has. The user name is not in the line's text.
    - `out_of_character` on a line from an out-of-character note read in the voice it names. Its speaker is set. See [Out-of-character notes](settings.md#out-of-character-notes).
  - `rules`: your switches, such as the tag limit, the sound style, and whether intimate sounds are allowed. It also names the engine, with its note, and its tag list when it has one. See [Voice engines](engines.md).

Nothing else from your chat is sent. The Director does not see earlier messages.

Now playing says how many input and output tokens the Director used for the message, over every ask. A token is a piece of a word, and providers charge by the token. Input is what was sent, and output is the answer. The count comes from the provider when it sends one. If not, Lumiverse counts it, the way the Director's model would. When neither can count, it is a guess from the length, and it says "about".

### What it costs

- **Input price, per million tokens** and **Output price, per million tokens** are in the Director tab, under **Give up waiting after**. Type your provider's prices, or paste the whole line, such as "$0.30 / 1M input tokens".
- With a price set, Now playing adds the cost of the script, such as "Cost: about 0.0021".
- When the provider sends its own cost, that figure is shown instead.
- At 0, which is the default, no cost is worked out.
- No currency symbol is shown, since Auto Foley does not know your currency.

## An example

A message from a character named Pell, with your persona Odessa in the cast:

> Pell slid the key across the counter. "Room six. The lock sticks." \*Somewhere upstairs, a door slammed.\* "Is it always this loud?" Odessa asked.

It is split into five lines:

| # | Kind | Text |
| --- | --- | --- |
| 0 | narration | Pell slid the key across the counter. |
| 1 | speech | Room six. The lock sticks. |
| 2 | narration | Somewhere upstairs, a door slammed. |
| 3 | speech | Is it always this loud? |
| 4 | narration | Odessa asked. |

With **How sounds are made** set to **In the voice**, the Director answers, and Auto Foley plays:

| # | Speaker | What Eleven v3 is sent |
| --- | --- | --- |
| 0 | Narrator | Pell slid the key across the counter. |
| 1 | Pell | Room six. [flatly] The lock sticks. |
| 2 | Narrator | [sound of a heavy door slamming upstairs] Somewhere upstairs, a door slammed. |
| 3 | Odessa | Is it ALWAYS this loud? |
| 4 | Narrator | Odessa asked. |

If the Director had sent line 3 as "Is it always this noisy?", the word check fails. Line 3 is then read as written, "Is it always this loud?", and **Now playing** says why under the line while it plays.

## When the Director refuses

- An answer counts as a refusal when nothing in it is in the shape asked for, and its words match the refusal lists Auto Foley shares with Auto Retry and Auto Refine. See [What the built-in list looks for](https://github.com/starlitcode/Lumiverse-Auto-Retry/blob/testing/docs/detection.md#what-the-built-in-list-looks-for).
- A provider's error for a blocked request, written into the answer as JSON by a proxy, such as `{"promptFeedback": {"blockReason": "PROHIBITED_CONTENT"}}`, is a refusal too. The Director's own answer is JSON as well, and is not read this way. The rule is the one Auto Retry uses. See [Refusals that arrive as errors](https://github.com/starlitcode/Lumiverse-Auto-Retry/blob/testing/docs/detection.md#refusals-that-arrive-as-errors).
- An answer that refuses, then takes it back and gives the answer, is not a refusal. The rule is the one Auto Retry uses. See [A refusal taken back](https://github.com/starlitcode/Lumiverse-Auto-Retry/blob/testing/docs/detection.md#a-refusal-taken-back).
- A refusal is asked again as **Ask again when the Director's answer fails** says, then a [second Director](#a-second-director) is asked if one is set. After that, the message is read as written.

## A second Director

**Second Director**, on the Director tab under **Which connection**, is off by default.

- When the Director refuses, or sends back nothing it can use after every ask, a second connection is asked.
- It gets the same request, and the same number of asks.
- **Its own samplers**, under its connection, is off by default, so it gets the Director's samplers. On, it gets the samplers under the switch instead, and a blank one is left to its connection. A provider can refuse a sampler another one takes, so a second Director on another provider may need its own.
- Pick a different connection from the first, such as another provider. The same connection is not asked twice.
- If the second Director also fails, the message is read as written, so it still plays. The Log says what each one did. It is saved, marked "read as written", and **Direct again** tries the Directors again.
- Stop cancels whichever Director is being asked.

## The switches

All on the Director tab:

- **Use the Director.** Off: messages are read as written.
- **Which connection.** The first choice is your default connection in Lumiverse. It is named in the box.
- **How much acting.** Subtle, Natural or Dramatic. At most 1, 2 or 4 tags in a line.
- **Voice tags.** Delivery and emotion.
- **Breaths, sighs and laughs.** Sounds a voice makes. Off takes them out of every line.
- **Whispers and "barely".** Off by default. Voice models use tags such as `[whispers]` and `[barely audible]` so often that they sound like a habit. Off takes them out of every line. On keeps them, and tells the Director it may whisper where the story does.
- **Add sounds**, and under it **How sounds are made** (on Eleven v3 and v4 only), **Intimate sounds** and **Only sounds the text shows**. See [Sounds](sounds.md).
- **Find new speakers.** Someone new who speaks is added to the cast. See [The cast](cast.md).
- **Big moments.** The Director can mark an emotional peak. On ElevenLabs, that line gets a looser voice: one step toward Creative on Eleven v3, or 0.25 lower stability on Eleven v4. The audience can cheer on it.

## How long it waits

**Give up waiting after** is 2 minutes by default. A Director that has not answered by then is stopped, and the message is read as written.

**Fit the wait to the model**, under it, is on by default. It stretches that wait for a slow model:

| What | How much longer |
| --- | --- |
| A model on your own computer or network | 5 times |
| Thinking set to medium | 1.5 times |
| Thinking set to high | 2 times |
| Thinking set to extra high or max | 3 times |

- A model counts as on your own computer or network when its connection's address is `localhost`, a private address such as `192.168.1.40` or `10.0.0.7`, an address a VPN such as Tailscale gives out (`100.64` to `100.127`), a name with no dot, or a name ending in `.local`, `.lan`, `.home`, `.internal` or `.home.arpa`.
- The connection's thinking level counts only while **API Reasoning** is on for that connection in Lumiverse.
- The thinking level is the Director's own, under **Thinking**, or the connection's when the Director uses the connection's thinking.
- Both can apply. A local model with high thinking gets 2 × 5 = 10 times as long: 20 minutes. The wait is never more than an hour.
- The Log says when the Director is given longer, and why.
- **Never** stays never. With the switch off, the wait is used as it is.

The same rules are used in Auto Retry and Auto Refine.

## Asking again with a note

**Send a note when it asks again**, on the Director tab, is off by default. When it is on and the Director is asked again, the new ask ends with a note on what went wrong. The Director may have refused, sent back nothing, sent an answer in the wrong shape or changed words. Each note can be changed there.

- **Send the ask-again notes as**: **System**, **User** (the default) or **Assistant**.
- **Where the ask-again notes go**: **Last**, after the message (the default), **Before the message**, or **First**. An **Assistant** note at the end looks to the model like the start of its own answer. Some models refuse that.

## Singing

- A line someone sings is marked as sung. The Director marks it, and so does a music note in the text, such as ♪. The note is not read.
- Each engine that can sing is told the line is sung: `[sings]` on Eleven v3, `[singing]` on Fish Audio, and a note on Gemini 3.8.
- On an engine that cannot sing, the line is spoken.

## Lines said together

### In short

- When the text says several people say a line at once, the Director lists the others who say it in `"together"`.
- The line is made in each of their voices, and the voices are mixed into one clip.
- Each voice starts a few hundredths of a second after the one before, and stands a little to the left or right, as a group of people would.
- The mix is no louder than one voice.

### Steps

1. The Director picks a speaker for the line as usual, and puts the others in `"together"`. Each must be someone in the cast, or someone it adds. The narrator never joins in.
2. Auto Foley makes the line in the speaker's voice, then in each other voice, up to four more. Each is kept and reused on its own, like any line.
3. The voices are mixed into one clip, which plays, is saved and goes into a video like any other line.
4. The Log says who said it together. A voice that cannot be made is left out, and the Log says why.

### What it sends

- Nothing new to the Director: the prompt says when to use `"together"`, and it is in the same answer.
- The line is sent to the voice service once for each voice, so it costs as many lines.

### An example

Tamsin and Pell are made-up twins. The message says: `"Not tonight," the twins answered together.`

1. The Director gives the line to Tamsin, with `"together": ["Pell"]`.
2. "Not tonight." is made in Tamsin's voice and in Pell's voice.
3. The two are mixed, Tamsin a little to the left and Pell a little to the right, Pell 40 milliseconds later.
4. The Log says "Line 1 is said together by Tamsin and Pell."

## Scene music

With **Scene music** on, the Director also picks the mood of the scene, and marks the line where it changes. It picks from the moods listed in the rules, as `moods`. Each has a `name`, and most have an `about` that says when it fits. It answers with the name. The list is **Scene moods**, on the Sounds tab, ten by default, and yours to change. See [Changing the moods](music.md#changing-the-moods).

## Scenes

With two or more backgrounds in the Studio, or **Background sound** on, the Director also marks where a scene starts. It puts a few words naming the place in `"scene"`, and a mood, on that line. The rules for it are in the `<scenes>` part of the prompt. With one background and **Background sound** off, it is not asked. See [Scenes and their backgrounds](studio.md#scenes-and-their-backgrounds). With **Background sound** on, it can also name up to three sounds for the place. See [Several sounds at once](background-sound.md#several-sounds-at-once).

## Notes for each voice engine

The Director tab has a note for each engine. It says how that engine reads tags, and it is sent with the rules.

- **Send the engine notes as** says where the note goes in the request:
  - **In the rules**, the default: inside the rules sent with each message, as `engine_note`, beside the other rules the Director follows, such as whether sounds are on.
  - **System**, **User** or **Assistant**: as a message of its own, with that role. Most people can leave it on In the rules.
- **Where the engine notes go** shows only for a note sent as a message of its own: **After the prompt** (the default), **Before the prompt**, or **After the message**.
- The engine your connection runs is shown first, open, under **In use now**. Its note is the only one sent.
- The other engines are in one fold, **Other engines**. Each has its own fold in it, in the same order as the table in [Voice engines](engines.md).
- **Back to built-in** puts the built-in note back. It asks first.

## How speakers are found

Before the Director is asked, Auto Foley reads the message for clues. A sure clue sets the speaker. A likely clue is passed to the Director as a hint. The Director can pick someone else when the text shows another speaker.

**Sure:**

- A speech verb next to the quote, such as `"Not tonight," Odile said.` or `said Odile`.
- A name and a colon before the quote, such as `Odile: "Not tonight."`
- A line in script style, such as `Odile: Not tonight.`, for someone in the cast. The name is not read aloud.
- A user name before a line in backticks, such as `` `odile_k: not tonight` ``, when it is someone's name or **Also called** name in the cast. The user name is not read aloud. See [Text messages in backticks](settings.md#text-messages-in-backticks).

**Likely:**

- An action just before the quote, in the same paragraph, such as `Odile set the cup down. "Not tonight."`
- An action just after the quote, in the same paragraph, such as `"Not tonight." Odile set the cup down.` Only the first sentence after the quote counts, and it has to start with the name.
- The same speaker going on in a paragraph, when nobody else is named in between. Someone who is not in the cast yet counts too.
- Two people taking turns: a paragraph that opens with a quote nobody is named for goes to whoever did not speak in the paragraph before.

A speech tag names the speaker only from the same paragraph. In the next one, it is often the other person reacting, such as `"You lost it?"` and then a paragraph that starts with `Wren sighed`. Three kinds still count from there: a quote that ends with a comma, such as `"Hold on,"` and then `Wren said`, a tag that starts with a small letter, such as `said Wren`, and a paragraph that is only the tag, such as `Wren said quietly.`

**A clue only:**

- A user name before a line in backticks that nobody in the cast has, such as `` `moth.lamp: did the bus leave` ``. The user name is not read aloud. The Decision model and the Director are told it as `written_by`, so lines under the same user name get the same speaker.

Then the Decision model, when it is on, picks speakers for the quotes that have no speaker yet. The Director picks the rest.

An action right before or right after a quote wins over the Decision model. When the model picks someone else, its pick is not used, and the Director decides with the action as its clue. A line that repeats another person's words, such as their thought just before it, can make the model pick that person.

The same goes for a person who goes on talking after a speech tag in the same paragraph, such as `"Lantern Row," he muttered, turning the wheel. "Yeah, I know Lantern."` Both quotes are his. If the model picks someone else for the second one, its pick is not used, and the Director decides with him as its clue. This does not apply when someone else is named, moves or speaks between the two quotes, or when the second one starts a new paragraph.

With the Director off, each likely clue is used as it is. A sure clue, or the Decision model's pick, comes first. A quote with no clue at all goes to the character the message is posted under. None of this costs anything except the Decision model, when it is on.

## The Decision model

A Decision model answers questions with a choice or a chance. It writes no text. Lumiverse keeps its address and key, under **Decision models** in the **Connections** panel.

With **Use a Decision model** on:

- It picks who says each quoted line from up to 12 people in the cast. People named in the message come first, then whoever posted it, then, in a group chat, the members shown in Lumiverse's group bar. When it is less sure than **How sure it must be**, the Director picks the speaker instead.
- With sounds on, it gives the chance that each narration line describes a sound. The Director is told these chances. With **Only sounds the text shows** on, a line at or over **How sure it must be** keeps its sounds.
- **How sure it must be** is 50% by default, from 10% to 95%. It sits under **Use a Decision model**.
- **How sure for your own characters** is 80% by default, under it. A reply is mostly the other characters speaking. So in a reply, a line goes to one of your personas only at this or higher, unless the text names them. Below it, the Director picks the speaker. In your own message, **How sure it must be** applies.
- The Log lists every answer under **What the Decision model answered**: who it picked for each quote and how sure it was, the next two it considered, and the chance for each line. Each says whether it was used.
- A Decision model gives numbers, not written thinking. The chances in the Log are everything it sends back.
- If it cannot be asked, the Log says why, and the Director does the whole job. The reasons it gives: no Decision connection, none set as the default, the one picked is gone, no key saved, the permission refused, or a Lumiverse too old to have Decision connections.

For example, with **How sure it must be** at 70%, the Log can read:

```
fast-judge answered. An answer is used at 70% sure or more.
"Leave the lamp," is Corin Vale, 84% sure. Used. Next: Ottoline 12%.
"Then who will carry it?" is Ottoline, 62% sure. The Director picks the speaker. Next: Corin Vale 35%.
"Rain fell hard on the shutters." describes a sound: 91%. Its sounds are kept.
```

### Its questions

The two questions the Decision model is asked are in the Director tab, under **Use a Decision model**. You can change them. `{n}` is the number of the line asked about. **Back to built-in** puts a question back, and asks first.

## The prompt

The Director tab shows the whole prompt. The built-in one, **A director**, can be read but not changed. To change it, save a copy under [Saved prompts](#saved-prompts), and change the copy. The notes and questions can be changed either way.

- **Send it as** sends the prompt as the system message, the default, or as a user or assistant message. Some models follow a prompt better as a user message. The message itself is always sent as user.
- **Where it goes** sends the prompt **First** (the default), before the message, or **After the message**, so it is the last thing read before the answer.
- **Back to the built-in prompt**, on a copy of your own, puts the built-in text back in it. It asks first, since there is no undo. When the prompt is already the built-in one, it says so and changes nothing.
- When an update changes the built-in prompt, notes, questions or patterns, and you have your own version of one, a notice on every tab says so. Your version is not changed. **Got it** hides the notice. On the built-in text, you get the new wording with no notice.
- When an update changes a default setting you were on, a notice says what changed and why. **Take it** moves you to the new default. **Keep mine** leaves your value.
- The message and the cast are always sent with it as JSON. Your prompt should say what to do with them, and ask for the same JSON answer.
- The answer has to be JSON in this shape, or the message is read as written:

```json
{"lines":[{"i":0,"speaker":"Narrator","text":"...","style":"","before":"","after":"","big":false,"sung":false,"mood":"","scene":""}],"new_speakers":[{"name":"","voice_type":"any","about":""}]}
```

The built-in prompt's main points:

- **Play the page as written.** A scene is read at the volume it was written at. The Director adds no drama and takes none away.
- **Reading the room.** Tags come from the page: the mood the narration sets, and each person's note in the cast. People sound like people in quiet scenes, fights and sex scenes, at the strength the page is written at.
- **Worn-out tags.** It names the habits that make tagged speech sound fake, such as `[sighs]` on every line, `[chuckles]` after every joke, `[seductively]` all through a sex scene, or tags picked by gender, so the Director avoids them.
- **Be specific.** A tag names what is happening to this person on this page, such as `[through a yawn]` or `[mouth full]`, rather than something that would fit any scene.
- **Stock voice words.** It names words such as gravelly, husky, clipped and deliberate, which push a voice toward a stock performance. The Director writes what a listener would hear instead, such as how fast someone talks or where they stop. See [Words to leave out](writing.md#words-to-leave-out).
- **A clean run.** A line that sounds right with no tags goes back with none.


### Saved prompts

**Saved prompts**, under the prompt on the Director tab, keeps more than one version of the prompt under a name, so you can switch between them. For example, a short prompt for a small model on your own computer, and the full one for a model online.

- A preset holds the Director's prompt, with **Send it as** and **Where it goes**. The notes for asking again and for each voice engine, the Decision questions and the patterns to leave out are not in it. They can always be changed, whichever preset is picked.
- **A director** is the built-in prompt. It is always in the list. Its prompt can be read but not changed, and it cannot be renamed or deleted. To change it, type a name and press **Save as new**. The copy is yours and can be changed.
- **Picking a preset loads it.** The prompt on the tab changes at once.
- **Connection to load with it** is optional. Loading the preset also picks that connection under **Which connection**. **None** leaves it as it is. If the connection was deleted, the preset still loads, and the card says which connection it wanted.
- When you change the prompt after loading a preset, a note under the picker says how to keep the change.
- If you changed the Director's prompt before presets were added, it is saved as a preset called **My Director prompt**, and it is picked. Nothing you wrote is lost.
- Presets follow your account, and go in an export with **The Director’s prompt and notes**. **Start again** on that part deletes them.

The buttons:

- **Put it back** shows after a load. It puts back what you had before the load, with the connection.
- **Load it again** loads the picked preset again, and drops changes you did not save.
- **Update selected** saves what is on the tab over the picked preset, with the connection picked under it.
- **Delete** deletes the picked preset after asking, and loads **A director** in its place.
- **Save as new** saves what is on the tab under the name in the box.
- **Rename selected** gives the picked preset the name in the box. Only the name changes.

## The one thing it does not direct

The built-in prompt tells the Director that the tone of the story is yours. Then it says who a sex scene is between. This is the paragraph, word for word:

> Sex scenes are between adults, 18 and older. If one involves anyone younger than that, or anyone written to seem younger, don't direct it. Send every line back plain, with no tags and no sounds. Characters of any age in scenes with nothing sexual in them get directed like anyone else.

What it does and does not do:

- It is text in the prompt. The extension's code does not read your story for this, and blocks nothing on its own.
- When the Director follows it, the message is read as written, with no tags and no sounds.
- A prompt of your own carries only what you put in it.
- **Intimate sounds** are for sex scenes between adults, and the prompt says so.

Each person who uses Auto Foley is responsible for what they write and make with it.

---

[Back to the README](../README.md)
