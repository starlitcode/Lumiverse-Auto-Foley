# The Settings tab

Every setting on the Settings tab has a **?** beside it that says what it does. This page covers the settings that need more than that.

## What is on it

- **Auto Foley**: **Auto Foley is on**, the **This chat** row, **TTS connection**, **Or type a model ID**, **What this connection runs** and **ElevenLabs audio format**. See [Turning it off in one chat](#turning-it-off-in-one-chat), [Voice engines](engines.md), [A model Lumiverse does not list](engines.md#a-model-lumiverse-does-not-list) and [ElevenLabs audio format](engines.md#elevenlabs-audio-format).
- **Buttons**: **A player under each message**, **A button on every message**, **A button in the chat's row of controls**, and **In the Extras menu**. See [The player under a message](stage.md#the-player-under-a-message).
- **Playing**: **Autoplay new replies**, **Prepare replies ahead**, **Keys to pause and play**, **Keep saved audio**, **Saved samples**, **Read for other extensions**, **Reduce motion** and **Show help**. See [Show help](#show-help), [Playing on its own](#playing-on-its-own), [Keys to pause and play](#keys-to-pause-and-play), [Playing a message again](stage.md#playing-a-message-again), [Deleting one sample](cast.md#deleting-one-sample) and [For other extensions](for-extensions.md).
- **The audience**: **Applause**, a crowd that cheers after a performance.
- **Look**: **Colors for each kind of part**, **Pattern behind the panel**, **Pattern in the Studio**, **Light up spoken words**, **Light words later on this device (milliseconds)**, **Change the character’s expression as they speak** and **A floating player**. See [Colors](#colors), [Lit words](stage.md#lit-words), [Expressions in Lumiverse](cast.md#expressions-in-lumiverse) and [The floating player](stage.md#the-floating-player).
- **Reading messages**: which text is read, and how. See [What is not read aloud](#what-is-not-read-aloud), [Quoted, asterisked and undecorated text](#quoted-asterisked-and-undecorated-text), [Emojis and faces](#emojis-and-faces) and [Pronunciations](#pronunciations).
- **Check my setup**: says what is ready and what is missing. It speaks nothing, so it spends no voice credits.
- **Your whole setup**: **Export to file**, **Import from file** and **Start again**. See [A full backup](studio.md#a-full-backup).
- **Debug info**: a report to paste into an issue. See [Reporting a problem](getting-started.md#reporting-a-problem).

## Turning it off in one chat

Use this for a chat you want to read in silence while every other chat still plays as usual.

1. Open the chat.
2. Open the **Settings** tab.
3. Under **Auto Foley is on**, find the **This chat** row.
4. Press **Turn off here**.

In that chat:

- Nothing plays or is prepared on its own.
- Its messages have no button and no player.
- The label at the top of the panel says **Off here**, and the line under the title says Auto Foley is switched off here.
- A press of the floating player or an Extras entry does nothing. The Stage tab says why, or a notification does while the panel is closed.

The button changes to **Turn on here**. Press it to switch Auto Foley back on in that chat.

- The chats switched off are kept on your account, so they follow you to other devices.
- A temporary chat is switched off only while it is open, since the chat itself is not kept.
- **Turn them all back on** switches it on again in every chat. It shows while at least one chat is switched off.
- The same switch is in the floating player's menu, and in the **Extras** menu of the message box while **In the Extras menu** is on. There it says **Turn Auto Foley off in this chat** or **Turn Auto Foley on in this chat**. A notification says what changed.
- **Chats you switched off** is a part of your setup file and of **Start again**. A file adds its chats to the ones already switched off. It never switches one back on.

## Playing on its own

On the **Settings** tab:

- **Autoplay new replies** performs each reply when it finishes.
  - A reply that finishes while another plays waits, and plays next. In a group chat, @mentioning several characters finishes one reply while the one before it plays. The Log says when a reply waits.
  - **Stop** also cancels the replies that are waiting.
- **Wait before autoplay**, under it, waits a few seconds first. This gives another extension time to change the reply, such as Auto Refine.
- **Prepare replies ahead** directs each reply in the background, with Autoplay off. Play then starts at once.
- With **Wait before autoplay** at 0, the default, Autoplay and **Prepare replies ahead** wait until a new reply has not changed for 1.5 seconds, and at most 10 seconds, before the Director is asked. A Play you press starts at once.
- With Auto Refine on, its word swaps change a reply just after it ends. Auto Foley waits for those, so the Director is asked once for the words that stay. A full refine takes longer than that wait. When it changes a reply that was already directed, the reply is directed again, which is a second Director call. Set **Wait before autoplay** longer than your refines take to avoid it.
- With Auto Retry on, Autoplay and **Prepare replies ahead** follow what it does:
  - While Auto Retry checks whether a reply needs a retry, Auto Foley waits for its answer, for up to 3 seconds.
  - A reply Auto Retry is going to retry or continue is not played or directed. The new reply it gets is played. The Log says so.
  - If Auto Retry calls the retry off, such as when you press **Cancel**, the reply plays after all.
  - A reroll Auto Retry adds with **Several tries at once** is played like any new reply.
- **Read your own messages** performs your messages too, with Autoplay on.

While a message gets ready, the status says **Getting the script**. It changes to **The Director is writing the script** only when the Director is asked. A message played from its kept script never asks the Director, so it never says that.

**Stop**, pressed while the Director is writing the script, cancels the Director's request. Nothing more is asked or spent on that message, and nothing is kept.

A message edited after it was directed is directed again. If it was playing, it starts again with the new text, so what you hear matches what is on screen.

A reply written again while it plays or gets ready, such as by a regenerate, a swipe or Auto Retry, stops. Its new version plays when it is done, with Autoplay on.

A reply you continue with Lumiverse's **Continue** is directed again and played from the start, with its new ending. That is a second Director call.

With Autoplay on, a reply plays only in the chat it came from. If you move to another chat while it waits, it is not played, and the Log says so.

With the same chat open in two tabs, or on two devices, a reply plays in one of them. The first to finish its wait plays it, and a tab you are looking at goes before one in the background. The other tabs do not play it, and the Log says another tab or device is playing it. Press Play there to hear it, which uses the saved audio. **Prepare replies ahead** works the same way. A tab that only prepares replies does not stop another tab from playing them.

Your browser may block sound until you tap the page. Auto Foley then waits, and the Stage tab says so. Press Play, or the button on the message, to start.

## Notifications while you are away

Lumiverse takes a notification down after a few seconds, whether or not you saw it.

- A notification that comes while Lumiverse is in the background, while your phone screen is off, or while another window has the focus, waits.
- It shows when you come back to the page.
- At most five wait, since Lumiverse shows no more than five in ten seconds from one extension. The oldest go first.

## Keys to pause and play

On a computer with a keyboard, a message can be paused and played again with keys.

1. Turn on **Keys to pause and play** in the Settings tab, under **Playing**.
2. The keys are Alt+P by default. To pick others, tap the box under **Which keys**, then press the keys you want.
3. While a message plays, press the keys to pause it. Press them again to play it.

What to know:

- The keys need Ctrl, Alt or Cmd, so a key on its own still types as usual. On a Mac, Option is Alt.
- Ctrl or Cmd with K or L, and Ctrl+Shift+U, cannot be picked. Lumiverse and the browser use them. A saved setting with one of them goes back to Alt+P.
- They do nothing while you type in a box, such as the chat's message box.
- They do nothing inside another extension's part of the page.
- They only pause and play what is already playing. They never start a new message, so they never cost anything.
- Escape, while the box waits for keys, keeps the keys you had.

## Colors

The player under a message and the lit word use your theme's colors. You can pick your own in the Settings tab:

- Under **A player under each message**: **Player accent** (the ring around Play and the line that fills), **Player background**, and **Player text and icons**. A small player under them shows the colors as you pick.
- **A shadow behind it**, under the same switch, is on by default. It is your theme's own small shadow. Pick a **Color of the shadow**, and set **How dark** and **How soft**, to change it. Off shows the player with no shadow.
- Under **Light up spoken words**: **Color of the lit word**, and **How strong it is**, from 10% to 80%. It is 20% by default.
- Under **Colors for each kind of part**, in the **Look** card: a color for the narrator, characters, personas, NPCs, sounds and voice tags. Each kind shows on pictures, on the Stage tab and in the players. **Use the built-in color** goes back to the one Auto Foley starts with. Sounds start with your theme's warning color.

To pick a color:

1. Tap the swatch beside the name. The editor opens under it.
2. Type a color code such as `#ff0040`, or move the **Hue**, **Saturation** and **Lightness** sliders.
3. **Use the theme's color**, beside the color code, goes back to your theme. It shows only while a color of your own is set. Some colors name a different color to go back to, such as **Use the built-in color**.

The colors are saved with your settings, under your account.

## Patterns

- **Pattern behind the panel** draws a faint pattern in your theme's color behind the cards. It is **None** by default.
- **How solid the boxes are (%)** shows while a pattern is picked. Lower lets more of the pattern show through the cards and tabs.
- **Pattern in the Studio** draws a pattern behind the Studio. It is **None** by default.
  - **Same as the panel** uses the pattern behind the panel, and changes when that one changes.
  - Any other choice is the Studio's own, so the panel and the Studio can have different patterns, or a pattern in only one of them.
- **How strong the pattern is (%)** shows while the Studio has a pattern. It is 100 by default. Lower makes the Studio's pattern fainter, down to 10.
- The Studio stays solid under its pattern, so nothing behind it shows through.

## Buttons and tabs

- Buttons and the open tab have a raised edge along the bottom, like a key.
- A pressed button or tab goes down 2 pixels, and comes back up when let go.
- With **Reduce motion** on, in the **Playing** card or on your device, the edge stays and a pressed button does not move.

## Show help

**Show help** shows the **?** beside each setting and the lines that say what a part is for. It is on by default in the **Playing** card.

- Turn it off once you know what each part does, for a shorter panel.
- Off hides every **?**, the description it opens, and every line that only explains a part.
- Warnings, status lines and what a part holds, such as an empty cast, still show.
- The help closes and opens smoothly. With **Reduce motion** on, it goes and comes back at once.

## What is not read aloud

### Thinking

Thinking a model writes in the message is never read aloud. The same nine formats as Auto Retry and Auto Refine are recognized, closed or cut off with no closer.

| Form | Example |
| --- | --- |
| Angle brackets | `<think>` … `</think>` |
| Square brackets | `[thinking]` … `[/thinking]`, and Mistral's `[THINK]` … `[/THINK]` |
| Pipes | `<\|think\|>` … `<\|/think\|>`, and `<\|think>` … `<think\|>` |
| Harmony channels | `<\|channel\|>analysis<\|message\|>` … `<\|end\|>` |
| Gemma 4 channels | `<\|channel>thought` … `<channel\|>` |
| Cohere | `<\|START_THINKING\|>` … `<\|END_THINKING\|>` |
| Seed-OSS | `<seed:think>` … `</seed:think>` |
| Begin and end of thought | `<\|begin_of_thought\|>` … `<\|end_of_thought\|>` |
| Kimi | `◁think▷` … `◁/think▷` |

- The tag names in the first three forms are `think`, `thinking`, `thought`, `thoughts`, `reasoning`, `reflection`, `scratchpad` and `analysis`.
- **Extra thinking tag names**, on the Settings tab, is for a model that uses a tag not listed above. Write one name per line, or several with commas. A name starts with a letter, and holds letters, digits, `_`, `-` or `:`, up to 40 characters. Brackets or pipes typed around it are taken off. A closing tag, such as `</story_state>`, counts as the same name, so a list pasted with each tag opened and closed works as it is. Every name is kept, however many there are. It applies to the first three forms.
- A closing thinking tag with no opening tag means the model started thinking before the message. Everything before the tag is thinking.
- A **Prefix** and **Suffix** saved on a connection, in Lumiverse's **Reasoning** settings, are recognized too.

### Everything else left out

- **Anything in square brackets**, such as an out-of-character note. Left in, the voice would read it as a voice tag.
- **HTML and comments.** HTML is code that styles text, such as `<font color="red">`. Only the words inside HTML are read. Its code is not, such as the colors and gradients of colored text, however long. A `<style>` block is never read, even one that is not closed. A line break or the end of a block in HTML ends a sentence, so a heading in a note such as `<b>NOTICE</b><br>` is read with a stop after it.
- **Blocks with a dash or a colon in the tag name**, such as `<path-pick>Wait for dawn</path-pick>` or `<ledger:room>Cellar, lamp lit</ledger:room>`, with what is inside them. Real HTML never has a dash or a colon in its tag names, so such a block was made by an extension or a preset: buttons to click, stats or saved state, drawn in the chat as a widget. Some presets write their tracker as a run of these blocks with no tag around them, so the tracker is skipped even when its own tag is missing. A block left open, with no closing tag, is skipped to the end of the reply. This happens when a reply stops part-way through a tracker. One kind is read: a tag that sets the color and tone of a line of dialogue, as in `<copper:low>"Stay here."</copper:low>`, or the same line closed with `</copper>`.
- **Blocks in double square brackets**, on lines of their own, such as `[[ledger:room]]` … `[[/ledger:room]]`, with what is inside them. Around a quotation, as in `[[copper:low]]"Stay here."[[/copper:low]]`, the marks only set a color, so the words are read and the marks are not.
- **The explanation in a tag that explains a word.** `<gloss>tollhook | an iron hook</gloss>` is read as "tollhook".
- **Web addresses and pictures.** A link written as `[the ferry times](https://example.org)` is read as "the ferry times". A web address on its own is read as the name of its site, so `https://example.org/notes?id=4` is read as "example.org". A picture written as `![map](https://example.org/map.png)` is not read.
- **Text in backticks and blocks between three backticks**, unless **Text in backticks** says to read them. See [Text messages in backticks](#text-messages-in-backticks).
- **Text in double parentheses**, such as `((brb))`.

### Narration

**Narration**, under **Reading messages** in the Settings tab, says how text read as narration is played: **Read aloud**, the default, **Sounds only**, or **Skip**. Which text is narration is set under [Quoted, asterisked and undecorated text](#quoted-asterisked-and-undecorated-text).

#### Narration paragraphs as one take

**Read narration paragraphs as one take** sits under **Narration**, and shows while it is **Read aloud**. It is on by default. A take is one piece of audio the voice service makes.

In short:

- Paragraphs of narration that come one after another are sent to the voice as one line.
- A voice service makes each line on its own, so two lines in one voice can come out higher or lower than each other. One take keeps the voice the same, with no gap between the paragraphs.
- It changes nothing in the message.

The steps:

1. The Director marks each line as usual, with sounds and notes for each paragraph.
2. Narration lines next to each other are then joined into one line with a blank line between paragraphs.
3. The joined line is sent to the voice as one take, and shows as one line on the Stage.

A paragraph stays a line of its own when something belongs to it alone:

- a sound before it, or a sound after the paragraph before it;
- a note on how it is said that is not the same as the paragraph before it;
- a scene, a scene mood or background sound that starts there;
- being sung, or a big moment;
- someone saying it together with the narrator;
- one of [your own faces](#your-own-faces);
- a note on why it is read as written, where the Director's version was not used.

A take is kept under 1000 characters, so a long stretch of narration still starts playing soon.

An example. A message reads:

> The tide came in over the stones.
>
> Gulls circled the empty pier.
>
> "Who left the lantern lit?" Odo asked.
>
> Nobody answered.
>
> Rain began on the tin roof.

It is read as three takes:

1. The narrator: "The tide came in over the stones." and "Gulls circled the empty pier.", as one take.
2. Odo: "Who left the lantern lit?"
3. The narrator: "Odo asked.", "Nobody answered." and "Rain began on the tin roof.", as one take.

A message directed before the switch changed keeps its lines. **Direct again** reads it with the switch as it is now. Off, each paragraph is a line of its own.

### Trackers and status blocks

**Leave out trackers and status blocks**, in the Settings tab, is on by default. These are not read:

| What | Example |
| --- | --- |
| A table | `\| Mood \| tired \|` |
| A status line: a short label and a colon, then a number | `Time: 11:20 PM` |
| The same with a bold label or in a quoted line, when the value starts with the number | `**Health:** 30/40`, `> Health: 30/40` |
| A line that starts with an emoji | `📍 The east dock` |
| A folded block | `<details>` … `</details>` |
| Text in lenticular brackets | `【Day 4】` |
| A line that is only data in braces or square brackets | `{"hp": 30}` |
| Data in braces inside a tag, on a line of its own | `<state>{"hp": 30}</state>` |
| A bar of block characters | `Stamina ▓▓▓░░`, `Stamina ▰▰▰▱▱` |
| A tracker label and a colon, with or without a number | `Mood: Tense`, `**Location:** the mill`, `> Mood: Tense` |
| Short fields split by a pipe | `Day 3 \| Evening` |
| Data split by pipes, starting with one word with no spaces | `@set\|room.light\|dim` |
| A line drawn with box characters | `║ HP: 20/40 ║` |
| A tag named for a tracker, with what is in it | `<mood>wary</mood>` |
| A change to a stat on a line of its own | `(Affection +2)` |
| JSON over one or more lines, even one the reply stopped inside | `{"hp": 30, "bag": ["rope"]}` |
| A plain tag that holds a tracker | `<ledger_state>` … `</ledger_state>` |

The tracker labels are: location, place, time, date, day, weather, season, mood, emotion, feeling, outfit, clothing, wearing, inventory, status, trust, relationship, arousal, position, thought, goal, objective, quest, condition, injury, scene, note, present, appearance and tracker. Up to two words can come before the label, such as `Wren's Mood:`. A line of dialogue, such as `Bram: Run!`, is still read. Auto Retry and Auto Refine use the same list.

#### Plain tags that hold a tracker

**A plain tag counts as a tracker** when its opening tag starts a line, its closing tag ends one, and one of these is true:

- It is named for a tracker: mood, status, stats, tracker, info, hud, location, time, weather, thoughts, roster, monitor, tempo, wardrobe, inventory, choices, footnotes, payload, relationships, outfits or quests.
- It holds only more tags that are not HTML, such as `<ledger><room>Cellar</room></ledger>`.
- Its name has an underscore, and it is the first or last thing in the reply, such as `<ledger_state>`. A name with a word for something in the story, such as `<text_message>` or `<letter_home>`, does not count.
- It comes straight after or between other trackers at the start or end of the reply, and holds no quotation.

A tag around the whole reply is never taken as a tracker, since it holds the story.

If a tracker in a tag is still read, add the tag's name under **Extra thinking tag names**. See [Thinking](#thinking).

#### The patterns


- Each of these is a pattern in the box under the switch, except JSON over several lines and plain tags, which follow the switch alone. Change the patterns, or add your own, one on each line.
- A pattern can be written as `/pattern/flags`, a regular expression (a code for matching text). A pattern that could freeze Auto Foley, or that matches nothing, is not used, and the box says why.
- **Use defaults** puts the built-in patterns back. It asks first.

## Lumiverse's own voice settings

Auto Foley does its own reading, so most of the settings on Lumiverse's Voice settings tab do not change it:

- **Enable text-to-speech** can stay on. Auto Foley works either way.
- **Auto-play responses** needs to be off while **Autoplay new replies** is on, or each reply is read twice. Auto Foley warns when both are on.
- **Connection** is the one Auto Foley uses, until you pick another under **TTS connection**.
- **Speed**, **Volume** and the separate narrator voice are not used. Auto Foley has the Cast tab and the Mixer for those.
- **Speech detection** is not used. Auto Foley has the same choices under **Reading messages**.

Lumiverse's own play button on a message still reads it in Lumiverse's way. The headphones button is Auto Foley's.

## Quoted, asterisked and undecorated text

Auto Foley sorts the text of a message into five kinds. Each kind has a choice under **Reading messages** in the Settings tab. Three of them are the same choices as **Speech detection** in Lumiverse's own Voice settings, but Auto Foley keeps its own, so the two can differ. **Text in parentheses** and **Text in backticks** are Auto Foley's own. Lumiverse's out-of-character notes have a choice of their own too, and so do boxes drawn with HTML. See [Out-of-character notes](#out-of-character-notes) and [Text in boxes](#text-in-boxes).

| Setting | Which text | Choices |
| --- | --- | --- |
| **Asterisked text** | Text such as `*she shrugs*` | **Skip**, **Read as narration** (the default), or **Read as thoughts (character voice)** |
| **Text in parentheses** | Text such as `(not that she meant it)` | **Skip**, **Read as narration** (the default), or **Read as thoughts (character voice)** |
| **Text in backticks** | Text in single backticks, or a block between three backticks | **Skip** (the default), **Read as narration**, or **Read as speech (character voice)** |
| **Quoted text** | Text in quote marks, or after a dash at the start of a line | **Read as speech** (the default), **Read as narration**, or **Skip** |
| **Undecorated text** | Text with no marks around it | **Read as narration** (the default), **Read as speech**, or **Skip** |

- **Read as speech** and **Read as thoughts** use the speaker's own voice. The Director picks who the speaker is.
- **Read as narration** uses the Narrator's voice, and **Narration** says how it is played.
- **Skip** leaves the text out. The Director does not see it either.
- Asterisks and parentheses inside quote marks stay part of what is said, as in `"I *mean* it."`.
- A few quoted words inside a sentence, such as `the so-called "shortcut"`, are read with the narration. See [Quoted words inside a sentence](#quoted-words-inside-a-sentence).
- A quote that a speech tag splits in the middle of a sentence is read as one line, then the tag. See [A quote split by a speech tag](#a-quote-split-by-a-speech-tag).
- `((Double parentheses))` are always left out. See [What is not read aloud](#what-is-not-read-aloud).
- Text between asterisks read as narration joins the narration beside it, so `She waited. *checks the latch* Nothing moved.` is one line.
- For a story written as `*waves* Hello there.`, set **Undecorated text** to **Read as speech**.
- For a character who says one thing and thinks another, as in `"Sure, I would love to." (Absolutely not.)`, set **Text in parentheses** to **Read as thoughts**. Both lines are then in their voice.

### Quoted words inside a sentence

#### In short

- Quote marks are not always speech. A story can put quotes around a few words for emphasis, or around a title or a word being talked about.
- With **Read quoted words inside a sentence as narration** on, such words are read with the narration around them, quote marks and all.
- It is under **Quoted text**, and on by default. It shows while **Quoted text** is **Read as speech** and **Undecorated text** is **Read as narration**.
- It works the same for every quote mark that counts as speech: `"straight"`, `“curly”`, `«guillemets»`, `„low”` and `「corner」` quotes, and `'single'` and `‘curly single’` quotes when **Quote marks, single quotes too** is picked.

#### How it tells them apart

Quoted text is read with the narration when all of these are true:

1. It is one to three words.
2. It has no punctuation of its own, such as a comma, dash or question mark. A hyphen inside a word, as in `"Ice-Cream"`, does not count.
3. It is in the middle of a sentence, not at its start.
4. No speech verb, such as said, asked or told, comes before it. The verb can be up to three words back when the words between are like `him`, `at Pell` or `softly`, as in `told him "no"` or `shouted at Pell "duck"`.
5. The words after it are not a speaker and a speech verb, such as `she said` or `said Wren`.
6. The quote marks have a space before them, and a space or punctuation after them.

After **called**, a quote is read with the narration when a word comes between them, as in `called him "Skipper"`. A quote right after called, as in `called "over here"`, is speech.

Rule 6 is for languages written without spaces, such as Japanese, and languages that join a word to the closing mark, such as Korean. Quoted text in them stays speech.

The speech verbs in rules 4 and 5 are English. In a story in another language, a short quote is always speech.

Anything else in quote marks is speech.

#### An example

`The so-called "shortcut" added an hour, and Tobin muttered "never again" under his breath. A tired "Fine-" was all Ama said.`

- `"shortcut"` is read with the narration: `The so-called "shortcut" added an hour, and Tobin muttered`.
- `"never again"` is speech, since it comes after muttered.
- `"Fine-"` is speech, since it ends in a dash.

#### What to know

- A short line of speech in the middle of a sentence with no speech verb, such as `a quiet "thanks" came from the back`, is read by the narrator. The word is still read in the narrator's voice.
- A message played before keeps the script it was given. Press **Direct again** on the Stage tab to read it with the new setting.

### A quote split by a speech tag

#### In short

- A quote can be split by a speech tag in the middle of a sentence, as in `"This," she said, "was my grandmother's."`.
- Auto Foley reads the whole quote as one line, then the speech tag.
- A voice engine makes each line on its own. A line of one word, or a line that starts in the middle of a sentence, can come out wrong. Some engines add a word to finish the sentence, or make an odd sound after a lone word.

#### When a quote is read as one line

All of these have to be true:

1. The first piece of the quote does not end a sentence. It ends with a comma, a dash or three dots, not with `.`, `!` or `?`.
2. The second piece starts with a small letter, not with a dash. A dash there, as in `"Hold-"` then `"-still"`, means something cut in. Then the pieces and what is between them are read in order.
3. The same person says both pieces.
4. The two pieces and the speech tag are in one paragraph.
5. Nothing else belongs between the two pieces, such as a sound, a scene that starts there, someone else saying it too, or your own faces.

#### An example

> Marisol set down the cup. "This," she said, tapping the rim, "was my grandmother's."

It is read as three lines:

1. The narrator: "Marisol set down the cup."
2. Marisol: "This, was my grandmother's."
3. The narrator: "she said, tapping the rim,"

#### What to know

- In the chat, the words are lit where they are written. Line 2 lights "This," and then "was my grandmother's.", and line 3 lights the speech tag between them.
- A message directed before 1.22.1 keeps its lines. **Direct again** reads it this way.

### Text messages in backticks

Some stories put text messages or chat logs in backticks. **Text in backticks** is **Skip** by default, since backticks also hold code and status blocks. To hear the messages in the characters' voices, set it to **Read as speech (character voice)**.

- Each line of a block between three backticks is read as a line of its own. In a chat log, each line can then have its own speaker.
- A user name at the start of a line, such as `rook_7:`, says who is writing when it is someone's name in the cast, or one of their **Also called** names. That person reads the line, and the user name is not read aloud.
- To match a user name to a character, add it to their **Also called** on the Cast tab. See [A card](cast.md#a-card).
- A user name nobody in the cast has is not read aloud either, when it is one word. The Director is told the user name, and picks who reads the line. Lines under the same user name get the same speaker.
- A label of more than one word, as in `I told you: no`, is part of the sentence, and is read.
- A word straight after the opening three backticks, such as `text`, names the kind of block. It is not read.
- A block that opens with `~~~` and a word, such as `~~~json`, counts as well. A `~~~` with no word is taken for a scene break, so what is after it is read.
- Backticks inside quote marks stay part of what is said.

For example, with **Read as speech (character voice)**:

````
Tova scrolled up.

```
wrenfield: on my way
rook_7: hurry
```
````

Say the cast has Wren, with `wrenfield` under **Also called**, and nobody named `rook_7`. This is read as three lines:

1. `Tova scrolled up.`, by the Narrator.
2. `on my way`, by Wren. The user name is not read.
3. `hurry`, by whoever the Director picks. The user name is not read.

### Out-of-character notes

Lumiverse can have a character step out of the story to comment on it, in a note such as `<lumiaooc name="Fennick">`. Lumiverse shows the note in a box of its own. **Out-of-character notes** says how Auto Foley reads it.

**In short**

- **Read as narration** is the default. The note's words are read by the Narrator, like any plain text.
- **Read in the voice it names** reads the note as speech by the person named on the tag. That person joins the cast, so you can pick a voice for them.
- **Skip** leaves the note out. The Director does not see it either.
- A note is found the same way Lumiverse finds it: `<lumia_ooc>` or `<lumiaooc>`, closed by the same tag with a `/`. A tag with no closer is not a note, in Lumiverse or here.

**With Read in the voice it names**

1. The note is taken out of the message, and its words become lines of their own.
2. Every line of the note is speech by the name on the tag, whatever marks are inside it. A note with no name is said by **Lumia**.
3. The name is added to the cast if it is not there yet. The Log says so.
4. The Director gets the lines with the speaker already set, marked `out_of_character`. It can add voice tags. It cannot change who says them, and neither can the Decision model.

**An example**

````
Brisk lit the stove. "Kettle's on."

<lumiaooc name="Fennick"><font color="#8fb8de">that stove line got me</font></lumiaooc>

The pot rattled.
````

Say the cast has Brisk, and nobody named Fennick. With **Read in the voice it names**, this is read as four lines:

1. `Brisk lit the stove.`, by the Narrator.
2. `Kettle's on.`, by whoever the Director picks.
3. `that stove line got me`, by Fennick, who is added to the cast.
4. `The pot rattled.`, by the Narrator.

With **Read as narration**, line 3 is read by the Narrator. With **Skip**, it is not read.

- A note inside thinking is never read.
- The patterns under **Leave out trackers and status blocks** run first, so a pattern of your own there can hide every note too.

### Text in boxes

A reply can draw a box with HTML in the middle of the story, such as a note, a letter, a sign or a table. **Text in boxes** says how Auto Foley reads the words in it.

**In short**

- **Read as narration** is the default. The Narrator reads the box like any plain text.
- **Read as speech (character voice)** reads the box in a character's own voice, as if they read it out. The Director picks which character, from the story around it. Without the Director, the character the reply is posted under reads it.
- **Skip** leaves the boxes out. The Director does not see them either.
- A line break in a box ends a sentence, so a heading such as **NOTICE** has a stop after it.

**What counts as a box**

- A box is HTML such as `<div>`, `<table>`, `<blockquote>`, `<aside>`, `<section>`, `<article>`, `<figure>`, `<details>` or `<fieldset>`.
- Only the outside box counts. A table inside a note is part of the note.
- A box that holds the whole reply is not a box. Some presets wrap every reply in a `<div>`, and the story in it is read as usual.
- A box in thinking, or one that a pattern of yours leaves out, is not read.

**An example**

With **Read as speech (character voice)**:

````
Odile pinned the card up.

<div style="border:1px dashed #a96"><b>LOST CAT</b><br>Answers to Biscuit.</div>

"Poor thing," Odile said.
````

The lines read:

```
Narrator:  Odile pinned the card up.
Odile:     LOST CAT. Answers to Biscuit.
Odile:     Poor thing,
Narrator:  Odile said.
```

The Director gave the card to Odile, since she is the one reading it. Every line of a box is read by one character.

### Emojis and faces

**Send emojis to the voice** is off by default, so emojis in a line are left out. Some voice services read an emoji out by its name. Turn it on if yours acts them well. A music note, such as 🎵, still marks a line as sung either way.

Faces typed with punctuation are left out too. A voice can read one out as its marks. These are the built-in faces:

- Faces typed sideways, such as `;-)`, `:D`, `:'(`, `>:(`, `<3`, `xD` and `\o/`.
- Faces such as `^_^`, `T_T`, `-_-`, `o.O`, `>///<` and `0///0`.
- Faces typed backwards, mouth first, such as `(:`, `):`, `(;` and `(-:`. With a letter for the mouth, such as `D:` or `c:`, only at the end of a line or before a closing quote mark, since in the middle of a sentence it can be a label, as in `Plan D: wait`.
- Faces in parentheses, such as `(^_^)`, `` (´・ω・`) ``, `( ͡° ͜ʖ ͡°)` and `¯\_(ツ)_/¯`, with the arms and things around them, as in `(╯°□°)╯︵`.
- Faces made only of face marks, such as `ಠ_ಠ`, `ʕ•ᴥ•ʔ` and `┻━┻`.

How a face is found:

- Only a face standing on its own counts: a space, the start of a line or a backtick before it, and a space, the end of the line, a punctuation mark or a backtick after it. So a face at the end of a message in backticks is left out too.
- Text in parentheses is a face only when it holds face marks and no word of two or more letters. So `(see page 4)`, `(1/2)` and `(a)` are read as written, and **Text in parentheses** reads them as it always does.
- So `Plan B:`, a web address, `(item 8)`, `0.5`, `3:00`, `2-0`, `T.O.` and `=>` are read as written.
- With **Send emojis to the voice** on, the built-in faces are sent too.

#### Your own faces

**Your own faces** is a box under **Send emojis to the voice**. Type one face on each line.

- A face with no ` = ` and words after it, such as `uwu`, is left out of what is spoken.
- A face, then ` = `, then words, such as `\o/ = hooray`, is read as those words.

The order:

1. Your own faces are checked first before the built-in faces. So `xD = laughs` reads `xD` as "laughs", where the built-in faces would leave it out.
2. They are used with **Send emojis to the voice** on or off. With it on, a face with no words is still left out.
3. The longest face is matched first, so `:3c` is found before `:3`.

Details:

- A face is matched exactly as typed, capitals included, and only where it stands on its own, the same as a built-in face.
- Put a space on each side of the `=`. A face that holds an equals sign keeps it, as in `=) = cheerful`.
- The words are sent to the voice, and the Director sees them as part of the line.
- The chat keeps the face. While the voice says the words, the face is the lit word in the chat.
- The words keep letters, numbers and plain punctuation. Quote marks, asterisks, parentheses and brackets are taken out, so the words cannot start speech, an aside or a tag.
- A message already directed keeps its script. Press **Direct again** on the Stage tab to use a changed list on it.

An example. Your list has these two lines:

```
\o/ = hooray
uwu
```

The message `Brin passed the test \o/ uwu` is read as "Brin passed the test hooray".

### How speech is marked

**How speech is marked** says which marks count as quote marks.

| Choice | Quote marks |
| --- | --- |
| **Quote marks (Auto)**, the default | `"double"`, `“curly”`, `«guillemets»`, `„low quotes“`, `「corner brackets」`, and a line that starts with a dash |
| **Quote marks, single quotes too** | All of the above, and `'single quotes'`. An apostrophe, as in `don't`, does not count. |

A line that starts with a dash is quoted text up to the next dash. After that dash, it is undecorated text, up to the next dash or the end of the line.

## Pronunciations

### In short

- A voice can say a made-up name wrong. A pronunciation tells it how to say the name.
- Each one is a pair, such as `Ysmere = Iz-meer`. The voice is sent the words on the right.
- The chat, the lit words and the Director keep the written word.
- There is one list for everyone, and one on each person's card.

### Steps

1. Open the **Settings** tab. Under **Reading messages**, type one pair on each line in **Pronunciations**.
2. For one person only, open them on the **Cast** tab and type pairs in **Pronunciations for them**.
3. Play a message. Each word on a list is sent the way you wrote it.

### How it works

- A word is matched whole, so `Ysmere` does not change `Ysmerelda`. Capital letters do not matter, and a straight apostrophe is the same as a curly one.
- In writing without spaces, such as Japanese, Chinese or Thai, a word is matched wherever it comes up, also inside a longer word. Add a pair for the longer word to say that one differently.
- A pair can hold more than one word on each side, such as `Dunmallow Reach = Dun mallow reach`. The longest match is used first.
- A person's own list comes first. A word on both lists uses theirs.
- A word put in by a pair is not changed again by another pair.
- Tags in square brackets are never changed.
- Pairs go in after the Director has written the line, and after its words were checked. The Director never sees them.
- The lit words in the chat light up at the same time as the words the voice says, for a pair with one word on the left.
- Saved audio is made again for a line whose words change, since the voice is sent different words.

On Gemini 3.8, a right side between slashes, such as `Ysmere = /Iz-meer/`, is read as a phonetic spelling. Other voices read the slashes as written, so use plain letters there.

### An example

Ysmere and Corwen are made-up characters. The list for everyone has `Ysmere = Iz-meer`. The narrator's card has `tide = tyde`.

The reply is:

> Ysmere watched the tide come in. "Ysmere, the tide waits for no one," Corwen said.

The Director gives Corwen's line a `[sighs]` tag. What the voice is sent:

| Line | Sent |
| --- | --- |
| Narrator | `Iz-meer watched the tyde come in.` |
| Corwen | `[sighs] Iz-meer, the tide waits for no one,` |

Corwen's line keeps "tide", since `tide = tyde` is only on the narrator's card. The chat still shows "Ysmere" and "tide".

---

[Back to the README](../README.md)
