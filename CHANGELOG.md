# Changelog

Every released version of Auto Foley, newest first.

Versions follow [Semantic Versioning](https://semver.org). A new major version means a reinstall rather than an update. A minor version adds something. A patch version only fixes things.

---

## 1.44.1

_2027-01-02_

### Fixed

- **A line could be read by the person who reacts to it in the next paragraph.** When someone asked `"You lost it?"` and the next paragraph began with `Wren sighed`, Wren was taken for the speaker, and neither model was asked. Now a new paragraph names the speaker only when it can belong to the quote, such as `"Hold on,"` and then `Wren said`.
- **A line of someone not in the cast yet could be given to the person who spoke before them.** This was when the new person did something first, as in `"I did," Wren said. Maud snorted. "Sure you did."` Now the models pick the speaker.
- **A short line with no voice in it was played and kept as silence.** Only lines of 6 words or more were checked. Now a shorter one with no voice at all is made again once too.
- **A line could lose its first word.** A voice can leave it out and send silence in its place. Now a new line that starts with a second or more of silence is made again once, unless the line asks for a pause. A line kept from before is not checked, so press **Make this line again** on it. See [When a line comes back with too little voice](docs/engines.md#when-a-line-comes-back-with-too-little-voice).
- **The Stage moved up and down while a busy voice service was waited for.** The part and the seconds now have a line of their own above the status, and the wait fits on one line.

---

## 1.44.0

_2027-01-02_

### Added

- **Removed people, at the bottom of the Cast tab.** **Remove** now moves someone there with everything you set for them, in place of deleting it. **Restore** brings them back as they were, and **Delete for good** deletes them. People removed before this version are not in the list. See [Removing and restoring people](docs/cast.md#removing-and-restoring-people).
- **A second question before everything is deleted.** **Reset everything**, on the Settings tab, asks twice when every part is picked. It says that only a file you exported can bring your data back, since I cannot see it. **Keep my stuff** changes nothing. Resetting only some parts asks once, as before. See [Start again](docs/studio.md#start-again).

### Changed

- **A removed person who speaks again comes back with their voice, settings and pictures.** Before, they were added as someone new with no voice picked. The Log says who came back.
- **Find someone** on the Cast tab also finds removed people.
- **Use the built-in text**, under **Test their voice** on a person's card, asks first. Before, one press took out the sample line you wrote.
- **Two groups on the Cast tab can no longer have the same name.** **Save** says so and keeps what you typed. Groups that already share a name stay as they are.
- **Questions come in a pop-up of Auto Foley's own**, in place of Lumiverse's. It follows your theme, and a fast double tap does not answer it. **Cancel**, Escape and a tap outside change nothing.

### Fixed

- **A tab left open could undo changes made on another device.** When it saved, its older settings went over the newer ones, such as people you added or a full reset. Now it takes in the newer settings first, and a save keeps both changes. If the same setting was changed in both places, the one saved last stays.
- **A change made while a message was being prepared could be lost**, when its author was new to the cast. Now it is kept.
- **Stop, pressed right after Play, did not stop the Director**, so it was still asked and paid for. Now it is not asked.
- **Next part did nothing while a line was still being made.** Now the next part plays at once.
- **The same new sound could be made and paid for twice**, when two lines asked for it at the same time.
- **Two lines kept at the same moment, right after Lumiverse started, could leave one out of the saved audio list.**
- **A reply prepared in one chat could show as ready in the next chat you opened.**
- **A change to a Studio project could be lost when the page was closed right after it.**

---

## 1.43.0

_2027-01-01_

### Added

- **Duplicate, on each person's card on the Cast tab.** It copies their voices, settings, notes and pictures to a new card right after theirs, such as Mara 2 for Mara. The copy has no **Also called** names and no **Display name**, and no lines go to it until you rename it. The narrator has no Duplicate. See [Duplicating a person](docs/cast.md#duplicating-a-person).

### Changed

- **The help lines of Acting notes, Gemini style and Fish Audio direction say how several lines are used.** **Acting notes** keeps its line breaks. The other two are sent as one line, as before. See [How much a box holds](docs/cast.md#how-much-a-box-holds).

### Fixed

- **The crop box of a chosen picture stuttered as it opened and closed** on the Cast tab, for the main picture and for **Pictures for moods**. Zoom came before the picture, and a large photo or a busy page held the box still for a moment. Now the circle opens from a thin oval and closes back to one in one smooth move, and it keeps moving while the page is busy.
- **Some short messages in the panel went before they could be read.** Each one stayed 4 seconds, whatever its length. Now a longer one stays longer, such as 5.5 seconds for 50 characters.
- **A notification that came while you were away was gone before you came back.** Now it waits, and shows when you come back to the page. At most five wait. See [Notifications while you are away](docs/settings.md#notifications-while-you-are-away).
- **Choosing another picture while the box was open made it close and open again.** Now the new picture fades in where the first one was.

---

## 1.42.0

_2027-01-01_

### Added

- **Make it again, beside Hear a sample on a cast card.** It asks the voice service for a new take of the same sample line with the same settings. Before, the same line played from saved audio every time. Each new take costs credits and replaces the last one in saved audio. See [The same line said another way](docs/cast.md#the-same-line-said-another-way).
- **Saved samples, under Keep saved audio on the Settings tab.** It lists each sample kept from the Cast tab, with **Play**, **Stop** and **Delete**, so one can be deleted without clearing everything. See [Deleting one sample](docs/cast.md#deleting-one-sample).

### Fixed

- **A deleted voice could still be picked.** It stayed among the choices on the card of someone who had it, even after another was picked, and when a line failed it stayed on every card until **Refresh voices** was pressed. Now a voice known to be gone is not among the choices on any card and is not given to someone new. See [When a voice is deleted](docs/cast.md#when-a-voice-is-deleted).

---

## 1.41.0

_2026-12-31_

### Added

- **More trackers are left out by themselves** with **Leave out trackers and status blocks** on, with no name to add. These are JSON over several lines, and plain tags that hold a tracker, such as `<ledger_state>` or `<monitor>`, even when the reply stopped inside one. A tag around the whole reply, or one named for something in the story such as `<text_message>`, is still read. See [Plain tags that hold a tracker](docs/settings.md#plain-tags-that-hold-a-tracker).
  - A message with one of these trackers has different words to read now. It is sent to the Director once more the next time it plays.
- **Blocks in double square brackets are never read**, such as `[[ledger:room]]` … `[[/ledger:room]]`.
- **A tag that explains a word is read as the word alone.** `<gloss>tollhook | an iron hook</gloss>` is read as "tollhook".

### Fixed

- **Some dialogue was skipped as if it were a tracker.** This was a quotation on a line of its own with a tag in square brackets on both sides, such as `[whispers] "Stay by the lamp." [laughs]` or a line colored with `[color=#aabbcc]` or `[[copper:low]]`. Now it is read.
- **The Decision model could give a line to the wrong person when someone went on talking after a speech tag**, often to your own character. In `"Lantern Row," he muttered, turning the wheel. "Yeah, I know Lantern."`, the second quote is still his. A pick for someone else is not used there now, and the Director decides with him as its clue. See [How speakers are found](docs/director.md#how-speakers-are-found).

---

## 1.40.1

_2026-12-30_

### Fixed

- **Pronunciations did nothing in Japanese, Chinese, Thai and other writing without spaces.** A pair was only used where the word had a space or a mark on both sides. Now it is used wherever the word comes up. See [Pronunciations](docs/settings.md#pronunciations).
- **A pronunciation typed with a straight apostrophe missed the same word with a curly one**, and the other way around. `O'Dell = Oh-dell` now works for both. The same goes for **Words to hide** in the Studio.
- **Words to hide in the Studio missed a word in writing without spaces.** Now everything up to the next space is covered with it, and bleeped if that is on.
- **Debug info could show a name from your cast.** A Japanese, Chinese or Korean name with other letters beside it was left in, and so was one part of a longer name, such as a first name alone. Both are now shown as their role, such as "character 1".
- **The Director was not told that someone was in the scene** when their name was in Japanese or Chinese.
- **A change made on one device could undo one made on another.** With the panel open on both, the second one saved its older copy over the first. Now a save on one device reaches the others at once.
- **Pressing Stop and then Play again could play the stopped version**, read as written with no Director. Now the second press waits for its own script. Stop also ends the wait for a busy provider at once, and leaves a message being made on another device alone.
- **Back while the next line was still loading played the line before it twice.**
- **A reply waiting its turn was never played** when the one before it had nothing to say, such as one with only narration and narration switched off.
- **Your own message was sent to the Director once for each open tab or device** with **Read your own messages** and Autoplay on. Now one of them takes it, as with replies.
- **Putting a backup back could lose pictures** in the Studio if a setting was changed while it ran.
- **A saved line could be left out of the list of kept audio** when it was saved while another was being read, so it was paid for again.
- **Some trackers were read out loud** with **Leave out trackers and status blocks** on: lines in a quote, such as `> Mood: tense`, and bars such as `▰▰▰▱▱`. Now they are left out.
- **A code block that opens with `~~~` and a word, such as `~~~json`, was read as part of the story.** Now it follows **Text in backticks**, the same as a block between three backticks.
- **Start again said the Director's prompt was already at its defaults** when you had saved prompts of your own.

---

## 1.40.0

_2026-12-29_

### Added

- **A warning when a voice you picked has been deleted.** It is for any voice someone in the cast has, under **Voice** or **Voices for moods**, such as a custom voice you deleted on the voice service's website. It shows in three places:
  - **On the person's card on the Cast tab**, open or closed. It names the voice, and goes once you pick another. Someone with **Do not voice** on has none.
  - **When a line fails.** The Stage tab, the Log and the notification say which voice was not found and who uses it, and where to pick another one.
  - **In Check my setup** on the Settings tab, which lists every person whose voice is gone.

### Changed

- **Refresh voices updates every open card on the same connection**, not only the card you press it on. Deleted voices leave each list. A deleted voice that someone still has stays on their own card, with the warning, until you pick another. See [When a voice is deleted](docs/cast.md#when-a-voice-is-deleted).

### Fixed

- **Saved audio said "The audio for this is gone" about a message that was still playing.** It looked for the lines before the first one was saved, and did not look again. Now it waits while a message is being made or was made in the last five minutes, and the warning goes by itself once a line is saved.
- **Deleting a saved script could leave its lines behind**, so **Kept now** on the Settings tab still counted them. This happened with **Remove it**, and with lines made before you changed someone's voice. Now a script's lines go with it, except a line another saved script also plays. Deleting the last saved script deletes everything kept, samples from the Cast tab included. Lines left behind before this version go with **Clear saved audio**.

---

## 1.39.0

_2026-12-29_

### Added

- **Whispers and "barely", a switch on the Director tab.** Auto Foley takes acting tags such as `[whispers]` and `[barely audible]` out of every line, since voice models use them too often. Until now that could not be changed. Turn the switch on and they stay in, with the built-in prompt or your own. It is off by default, so nothing changes until you turn it on.

### Changed

- **The Director's built-in prompt says what the new switch does.** If you use a prompt of your own, the panel tells you once that the built-in one changed. Your prompt is not touched.

### Fixed

- **The button on every message sat under a message, not in its row of buttons, when Lumiverse was not in English.** This was in the display mode without bubbles. Now it is in the row in every language.
- **Some refusals in Traditional Chinese were not caught.** The built-in list had fewer phrases for it than for Simplified Chinese. Now it has the same ones.

## 1.38.2

_2026-12-27_

### Fixed

- **The Voice box left out the voice's gender until you opened the list.** Now it says (male) or (female) as soon as you open a person's card on the Cast tab. If you open a card before the voice list has arrived, close it and open it again to see it.
- **The Acting notes of someone the AI added could stop in the middle of a word.** What the Director wrote about a new person was cut at 120 characters. Now it is kept up to 1000 characters, the same as the **Acting notes** box holds. Notes that were already cut stay as they are, so finish those yourself on the person's card.
- **Only the first six new people in one message joined the cast.** Now everyone new who speaks joins.

---

## 1.38.1

_2026-12-27_

### Fixed

- **The voice picked for a person showed no gender in the open Voice list**, on their card on the Cast tab. Every other voice in the list had (male) or (female) after its name. Now the picked one does too.

---

## 1.38.0

_2026-12-27_

### Added

- **Custom Gemini voices go to the person they are named after.** Lumiverse now lists the voices you designed or cloned with Google. The first time someone speaks, Auto Foley gives them one of yours only when its name matches theirs. Everyone else gets one of Gemini's own voices, so a voice made for one person does not go to somebody else. See [Custom Gemini voices](docs/cast.md#custom-gemini-voices).
- **Your own Gemini voices are under a heading of their own.** On a person's card and under **Voices for moods**, they are under **Yours**, and Gemini's are under **Comes with it**.
- **Refresh voices**, under **Voice** on a person's card. It brings in a voice you made after you opened Lumiverse.

### Changed

- **A voice you typed in by its ID shows its name** once it is in the list, on the person's card, in the **Voice** list and under **Voices for moods**. There is nothing to pick again.
- **Fish Audio voices use the gender Lumiverse now gives.** It works for your private voices too, and through a proxy. Auto Foley still checks it against the voice's own name and description, and believes neither when they disagree.
- The docs match the newest Lumiverse: S3 Pro is in its list, and a new Vertex connection starts in a region that works.

### Fixed

- **A Gemini voice picked from the list was saved with its gender in its name**, such as "Orus (masculine)". The list now shows (male) or (female), as it does for every other service.
- **A tracker in a code block that the reply stopped inside was read out loud.** A tracker written as JSON between ` ``` ` marks, with the closing marks missing, was read as story. Now it follows **Text in backticks** in the Settings tab, the same as a finished one.
- **A status line with a bold label was read out loud**, such as `**HP:** 40/60`. The built-in patterns under **Leave out trackers and status blocks** now cover it. If you changed those patterns, yours stay as they are.
- **Half a tag at the end of a cut reply was read out loud**, such as `<beacon kind="lo`. Now it is left out.
- **A voice name typed for OpenRouter was not matched to its list.** Typing "George" now picks the voice `george`.
- **Escape did not close the window that says how to switch Lumiverse to staging.** Now it does, the same as **Got it**. A reply being written is not stopped by that press.

---

## 1.37.0

_2026-12-26_

### Added

- **Auto Foley knows which Fish Audio voices are female or male.** Lumiverse does not pass this on, so Auto Foley reads it from Fish Audio's public page for each voice. Someone new now gets a voice that matches their **Voice type** far more often, and the list of voices shows (female) or (male) after the name. No key is sent. See [Male and female voices](docs/cast.md#male-and-female-voices).
- **More languages for a voice's gender.** Words such as "woman" and "man" in a voice's name or description now count in Russian, Arabic, Turkish, Polish and Dutch too, and more of them in Spanish, Portuguese, French, German, Italian, Korean and Japanese.
- **Chatterbox-Turbo through OpenRouter.** An OpenRouter TTS connection can run `resembleai/chatterbox-turbo`. It has one voice.
- **Chatterbox-Nano and Cartesia's `sonic-preview` can be used.**
- **A warning for a Google Vertex connection in the wrong region.** Lumiverse starts a Vertex connection at `us-central1`, and Google does not run Gemini 3.8 TTS there. The Settings tab, the person's card and **Check my setup** now say to set **Region** to `global`.

### Changed

- **Settings a Fish Audio model does not use are hidden.** S3 Pro sets Temperature, Top P, Repetition penalty and how a line is split by itself. The free models take no Speed or Volume.
- **New sound effects are made with ElevenLabs' newest sound model.** ElevenLabs removes the one used before on March 1, 2027.
- **The warning about Gemini 2.5 and 3.1 gives the dates.** Google moved the date for Google AI Studio from December 18, 2026 to January 30, 2027 at the earliest. On Google Cloud they end during 2027.
- **How Auto Foley works with Lumiverse's own voice settings moved from the panel to the docs.** See [Lumiverse's own voice settings](docs/settings.md#lumiverses-own-voice-settings). The panel still warns when both play new replies by themselves.

### Fixed

- **Lines on a free Fish Audio model failed for a person with their own Speed or Volume.** Fish Audio refuses both on its free models, so they are not sent there.
- **A hidden comment was read aloud when a reply stopped inside it.** Some presets end a reply with notes in a comment, `<!-- like this -->`. When the reply was cut off before the end of one, Auto Foley read it out. It is now left out.

## 1.36.0

_2026-12-25_

### Added

- **The staging window shows Lumiverse's own question.** Lumiverse asks before it switches, in a window called **Switch Branch**. That is now a step of its own, in the list and in the drawing.
- **The step in a few words under the drawing.** A line such as "3 of 7: Open Operator" says what is happening, so on a phone you can follow it with the list out of sight.

### Changed

- **The staging window moves more smoothly.** It fades in and out. The drawn finger or mouse pointer dips as it presses, and what it presses goes down with it. The mark flows between **On a phone** and **On a computer**. The finger is smaller and see-through, and the pointer looks like a real one.

### Fixed

- **The Now playing box on the Stage tab lagged as a message started and ended.** Pressing Play held a phone still for a moment, and most of the fade was skipped. The box now fades in and out over every frame. The rows under it move with it in small steps, also when a sound comes up, where they jumped before.
- **Scrolling a long line in the floating player moved the whole player.** A finger or a mouse on a line that scrolls now only scrolls it. The rest of the player still moves it.
- **A long line in the floating player went back to the word being spoken while you scrolled it.** It now stays where you put it until the next line.
- **A scroll bar could show for a moment as the Log changed.** A new line slides in, and a short Log scrolled by a few pixels until it was in place. It no longer does.
- **The staging window can point beside the Operator tab.** On a page that was busy as the drawn tabs scrolled, the pointer stopped a little to the side of **Operator**. It now lands on it.
- **The staging window uses your font and text size.** It takes the page's own font, also one set with custom CSS, and follows Lumiverse's font size setting.

---

## 1.35.2

_2026-12-24_

### Fixed

- **The Director tab jumped when a preset was picked.** The dropdown moved up or down in one step when the text above it changed height. It now stays where it was. The same goes for any other control you press that draws its tab again.
- **The warning under Connection to load with it appeared all at once.** It now opens and closes smoothly.

---

## 1.35.1

_2026-12-24_

### Fixed

- **Toned dialogue was not read.** Some presets put a color and a tone around a line, such as `<copper:low>"Stay here."</copper:low>`. Auto Foley took it for a tracker and skipped it. When the line was closed by the color alone, as `</copper>`, the rest of the reply was skipped too. Now the line is read as speech.
- **A tracker with spaces in its tag names was read out loud**, such as `<ledger: room>`. It is now skipped like any other.
- **Blank Braille characters in place of spaces.** Some presets have the model write one for every space, and the voice got one long word. They are now read as spaces.
- **Short lines of dialogue in other languages could be read by the narrator.** A quote of a few words with no punctuation, such as `Jonas rief „Halt“`, was taken for a word quoted in the narration. The rule only knew English verbs, so it is now for stories in English.
- **Long paragraphs in Chinese, Japanese and Hindi were cut in the middle of a word** before they went to the voice. They are now split at the end of a sentence.
- **Words showed sharp through the tabs.** With Lumiverse's **Glass effects** or **Liquid glass** on, the rows that scroll under the tabs could be read through them. They are now blurred.
- **The name box of a saved prompt was empty after the page was loaded again**, though the prompt was still picked. It now holds its name.
- **More refusals by the Director are caught in other languages**: Spanish, Portuguese, French, German, Italian, Russian, Chinese, Japanese and Korean.

---

## 1.35.0

_2026-12-24_

### Added

- **The highlight flows to the tab you pick.** When you tap a tab in the panel, the highlight stretches across to it, then gathers on it. Before, it jumped there at once. **Reduce motion** turns the movement off.

---

## 1.34.3

_2026-12-23_

### Fixed

- **Warnings and errors were easy to miss.** Some were plain gray words, such as a saved project that could not be opened, and others had only a small **!** in front. Each one is now in a colored box: orange for a warning, red for something that did not work. This covers **Now playing**, the floating player and the line under the Studio's preview too. Words that say all is well stay plain.

---

## 1.34.2

_2026-12-22_

### Fixed

- **Who is voiced could say "No chat is open" in an open chat.** With the list open, it was not filled again when you went from the home screen back into the same chat, so you had to press **Who is voiced** to see anyone. It also kept showing a chat's people after you left for the home screen. It now follows the chat on screen.
- **Fixed again: the floating player moved up as Who is voiced opened.** 1.34.0 said it moves up only when the list will not fit below it. With Lumiverse's **UI Scale** below 100%, it still moved up when there was plenty of room, since Foley took the screen for smaller than it is. Above 100%, the player could run past the bottom of the screen. At any scale, it could also jump a few pixels near an edge. Now it stays where it is when the list fits.
- **The floating player could pause as it closed.** With the button low on the screen, or the player moved up to make room, the closed player waited for about a third of a second before it turned back into the round button. Now it turns back at once.

---

## 1.34.1

_2026-12-22_

### Fixed

- **Lists you fill no longer stop at a count.** You can now keep as many of these as you like:
  - people, groups, moods, words for a mood, and other names for a person;
  - sounds, words for a sound, pronunciations and leave-out patterns;
  - backgrounds, shapes, stickers, watermarks, fonts, saved looks and videos you made;
  - projects and folders. A project has no size limit either.
- **Things past a count were lost with no warning.** With 400 sounds in the library, a new one deleted the oldest found or made sound. A 31st video deleted the record of the first. Someone new past 80 people was not added to the cast. All of them are kept now.
- **Only the newest 200 sounds were listed.** Older ones showed only in a search. The library on the Sounds tab now lists every sound.
- **Named scripts left less room for new ones.** Saved audio keeps the 300 newest scripts, and the ones you named or put in a folder counted toward that. They no longer count.
- **Large saves and imports did not arrive.** Lumiverse takes at most 4 MB in one message. A cast with many pictures, a font or a sound close to 3 MB, or a full backup with many pictures could be larger, and never reached your account. They are now sent in parts.
- **Chats switched off could come back on.** With more than 500 switched off, the oldest was forgotten. Every one is now remembered.

---

## 1.34.0

_2026-12-21_

### Added

- **The floating player lights the word being spoken.** The line in the player lights each word as the voice says it, with the same timing and color as in the chat. A long line scrolls inside its box to keep the lit word in sight.

### Changed

- **Light up words in the chat is now called Light up spoken words.** It turns the lit words off in the chat and in the floating player.
- **People in Who is voiced come in smoothly.** Someone new in the list fades and slides in, and the list grows over several frames. Before, the list changed all at once and the rows under it jumped. The same goes for **Everyone else in this chat**.
- **A video can have as many notes as you like.** It was ten. Each note is still up to 300 characters, the most a video's frame shows.
- **What it is for has no length limit.** The Director reads the whole description of each scene mood. It was cut at 200 characters.

### Fixed

- **Long lists were cut short.** Only the first 200 Director saved prompts were kept. Only the first 40 connections were read for a Prefix and Suffix, and only 10 of those were used, so thinking from another connection could be read aloud. In a group chat, only the first 16 members were sent to the Decision model. Every entry is now used.
- **The floating player jumped up and down as Who is voiced opened and closed.** With the list open, the player was taller than the room below it, so it was moved up to fit in one step once the list had opened, and moved back down when the list closed. Now, when the list will not fit below, the player first moves up smoothly to make room, and then the list opens. It stays there when the list closes.

---

## 1.33.2

_2026-12-21_

### Fixed

- **A part played again came out twice in a download.** After Back, or a tap on the line that went back to a part already heard, that part was kept a second time. Download audio, the ZIP, a video and Save the performance to the message then held it twice. Each part is now kept once, in its place in the message.
- **The Log said "1 decibels".** A count of one is now said in the singular, as in "turned down by 1 decibel". The same goes for pixels on the shadow sliders, seconds and milliseconds.

---

## 1.33.1

_2026-12-21_

### Changed

- **Auto Foley asks for three more permissions: Chats, Characters and Personas.** Lumiverse needs them to fill in the macros in a message, such as `{{random}}`, before the Director reads it. Nothing in the chat is changed: a macro that would set a value does not set it. Refused, those macros are read as written, and the panel says so.
- **Units are written as whole words.** **Light words later on this device (ms)** is now **Light words later on this device (milliseconds)**, and **Volume (dB)** on a person's voice is **Volume (decibels)**. The shadow sliders in the Studio say pixels, and the Log and the Mixer's help say decibels.
- **Words too long for their line wrap to a second line.** Long names were cut off with "…": the chat's name on the floating player, names in Now playing, on the Cast tab and in Who is voiced, the Mixer's labels, buttons in a row of choices, and the Studio's names and section buttons. They now wrap, so all of each shows. A dropdown still shows one line, since a dropdown cannot wrap.
- **The floating player shows the Foley mark once.** It was in a small square beside Auto Foley at the top, and again in the round face under it. The small one is gone. The round face shows the person speaking while a reply plays, and the Foley mark when nothing plays.

### Fixed

- **`{{user}}` and `{{char}}` in a message were shown and read as written.** Lumiverse keeps them in the message and fills them in only on screen, so a greeting such as "{{user}} wakes" was read with the macro in it. They are now filled in the way Lumiverse shows them: your persona's name and the character's name. The older `<USER>`, `<BOT>` and `<CHAR>` are filled in too.
- **With Glass effects on, the tabs at the top could turn clear for a moment.** On a phone, a strip that had just been held at the top while you scrolled showed the rows under it sharp, with no blur, until the phone saw it was held. The blur is now under the tabs before they are held, so the rows never show sharp through them. Without a pattern behind the panel, the tabs at rest look the same as before.
- **The floating player flashed in another place as it opened.** It was measured while it was still the size of the round button, so it read too tall, and for a frame it was drawn higher up to make room. It now opens where the button was.
- **The floating player moved up while Who is voiced opened or closed.** Its box was made as tall as the screen while the list moved, and Lumiverse moved it up to keep it inside the screen. It now stays still while the list opens and closes.
- **Extra thinking tag names used only the first 20 names.** A name after the 20th was left out with no message, so a tracker named near the end of a long list was read aloud. Every name is used now, however many there are.

---

## 1.33.0

_2026-12-21_

### Added

- **Light words later on this device (ms)**, on the Settings tab. It moves the lit words later, for a phone or computer that plays its sound later than the browser says, so every word lights a little early. It is 0 by default and kept in this browser only. Debug info shows it.
- **A knob on the line of the player under a message.** Hold the line and move along it to choose a point, and the message goes there when you let go. On a computer, the knob also shows while the mouse is over the line.

### Changed

- **The Now playing box on the Stage tab fits each line.** It kept the height of the longest line in the message, so a short line sat in a box with a lot of empty space under it. It now grows and shrinks to each line, smoothly. The line box in the floating player changes its height smoothly between lines too, where it changed in one step.
- **The last word of a line stays lit for about half a second.** The next line took the Now playing box as soon as its sound started, so a line's last word was lit only while it was said. The next line's sound still starts on time, and its box shows a moment later. A sound or the cheer of the audience that comes next shows at once.
- **The player under a message says Auto Foley while it plays or is paused.** It said the part playing, such as "Paused · Part 4 of 18", which was cut short on a phone. Its buttons show whether it plays or is paused, and its line shows how far through it is. A screen reader still hears the part, from the line. Its Stop button is smaller, so the line has more room. Its other words are shorter too: **Writing** and the seconds while the Director writes the script, **Loading**, and **Plays when done**. The whole words show when you point at them on a computer.

### Fixed

- **A line could start over after a pause.** On a phone, a paused line could start again from its beginning when Play was pressed. It now goes on from where it was paused.
- **Clear saved audio left the player under a message that was playing or paused.** It stayed until you left the chat. That message now stops, and its player goes at once.
- **A line could be given to the wrong person when the action next to it said who spoke.** In `"Not tonight." Odile set the cup down.`, the action after the quote was not read as a clue, only an action before it. A line that repeats another person's words, such as their thought just before it, could then go to that person. Now an action right before or after a quote, in the same paragraph and starting with a name from the cast, points at that person. When the Decision model picks someone else, its pick is not used, and the Director decides with the action as its clue.
- **A quote cut off with a dash was read out of order.** In `"Hold-" *thud* "-still."`, both pieces were read as one line, then what cut in. A quote whose second piece starts with a dash is now read in order: the first piece, what cut in, then the rest.

---

## 1.32.1

_2026-12-20_

### Fixed

- **Part of a tracker was read aloud when the reply stopped in the middle of it.** A tracker block such as `<state:notes>` was left with no closing tag, and when the tag around the whole tracker was missing too, the text in that block was read. A block with a hyphen or a colon in its tag name that is left open is now skipped to the end of the reply. Reported by a Discord user.

---

## 1.32.0

_2026-12-20_

### Added

- **Who is voiced lists people in the chat who are not in the cast yet.** In the floating player, the chat's own characters, the members of a group chat, the authors of its messages and the people its latest messages say speak are listed, even before a reply is read. Someone not in the cast yet has **Not in the cast yet** under their name. Their microphone adds them to the cast with **Do not voice** on, so they stay quiet when they first speak.

### Changed

- **Who is voiced never lists your whole cast.** When nobody from the chat was found, it listed everyone in your cast, including people from your other stories. Now a line says that nobody from this chat is in the cast yet, and nobody is listed. A line also says when no chat is open or the chat cannot be read. The Cast tab still has everyone.
- **Everyone else in this chat folds only when it holds more than three people.** While a message plays, the people in it come first. Up to three more people from the chat are now listed under them, with no fold to open.
- **Nobody joins the cast from a temporary chat.** Lumiverse's temporary chats are for trying out a connection, with no character or persona, and their replies come from a stand-in called Assistant. Reading one added Assistant to your cast as a character, along with anyone the Director found in it. Now nobody is added, its lines are read in the connection's own voice, and Who is voiced offers nobody from it.

---

## 1.31.1

_2026-12-20_

### Fixed

- **The built-in Director prompt showed a colored ring when tapped.** The prompt of **A director** cannot be typed in, but a tap or the pointer still drew the accent edge around it, as if it were waiting for typing. It now keeps its plain edge, as the built-in prompts in Auto Refine do.
- **Who is voiced showed the whole cast for a moment, then shrank.** In the floating player, the list showed everyone in your cast until Foley had read who is in the chat, then dropped to only this chat's people. Foley now reads that as soon as a chat opens. While it is still reading, the list shows only the people in the message, or says that it is looking.

---

## 1.31.0

_2026-12-20_

### Added

- **The second Director can have its own samplers.** Under **Second Director’s connection**, **Its own samplers** is off by default, so it gets the Director’s samplers. On, it gets the samplers under the switch, and a blank one is left to its connection. A provider can refuse a sampler another one takes.
- **Who is voiced lists only the people heard in this chat.** In the floating player, the people in the message come first, as before. **Everyone else in this chat** now lists only the rest of the people heard in the chat on screen, so the cast of another story is left out. Someone counts as heard here once a message in this chat was written or performed with them in it. The whole cast is still on the Cast tab. Suggested by a Discord user.
- **Saved prompts for the Director.** Under the prompt on the Director tab, **Saved prompts** keeps the Director's prompt under a name, so you can switch between prompts, such as a short prompt for a small model on your own computer. A preset can also pick a connection when it is loaded. The buttons work as Auto Refine's presets do: **Put it back**, **Load it again**, **Update selected**, **Delete**, **Save as new** and **Rename selected**.

### Fixed

- **A reply that ended with only the closing tag of a tracker could be skipped.** When the model left out a tracker's opening tag and wrote only its closing tag, such as `</ledger_state>` at the end, the whole reply counted as thinking and was not read. When the tag is one of your **Extra thinking tag names** and nothing follows it, only the tag is left out, and the story is read. Auto Refine and Auto Retry have the same fix. Reported by a Discord user.
- **A tracker written as blocks with a colon in their names was read out loud.** Some presets have the model write a tracker as blocks such as `<ledger:room>`, and the model can leave out the tag meant to hold them, so adding that tag under **Extra thinking tag names** did not help. A block whose tag name has a colon is now never read, as a block with a hyphen is. Auto Refine and Auto Retry have the same fix. Reported by a Discord user.
- **A voice picked for someone new could ignore their Voice type.** Some voice lists, such as Fish Audio’s, give no gender, so **Female** or **Male** had nothing to match. The gender is now read from the voice’s own name and description, such as “young woman” or “deep male voice”. Reported by a Discord user.
- **The floating player's corner filled in at once as it opened.** The opening circle could end short of the bottom-right corner when the player grew while it opened, and the corner and the shadow then showed in one frame. The circle now follows the player's size and reaches past its shadow.
- **A message under a button closed and opened again at every tap.** A second tap on a button that says the same thing, such as **Back to defaults** in the Mixer, made its message close and open again, and the rows under it moved up and down. The message now stays where it is, and new words take its place without the rows jumping. Auto Refine and Auto Retry have the same fix.
- **A long notification was cut off.** Lumiverse shows at most 500 characters of a notification, so a longer warning lost its end, such as what Lumiverse said went wrong. A longer one now ends at a whole sentence and says that the Log has the whole message, and the Log has all of it. Each notification also stays up long enough to read it, up to 30 seconds. Auto Refine and Auto Retry have the same fix.

### Changed

- **Debug info says each person's Voice type, and whether their voice reads as female or male.** A voice that does not match the person shows in the report. The voice's name is left out. Reported by a Discord user.
- **Share the prompt and notes, Add from a file, and sharing a look are gone.** The Director tab and **Saved looks** in the Studio no longer save or add their own files. **Export to file** and **Import from file** on the Settings tab carry the Director's prompt, notes and saved prompts, and the Studio's saved looks, with their pictures and fonts in a full backup.
- **The built-in Director prompt is read-only, and is called A director.** As in Auto Refine, the built-in prompt can be read but not changed. To change it, save a copy under **Saved prompts**. If you had changed the prompt, it is saved as a preset called **My Director prompt** and picked, so nothing is lost. The notes and questions can be changed as before.
- **The light edge along the bottom of a button stays while it is pressed.** It went off and on in one frame at each press, which read as a flicker on a phone. A pressed button still goes down and springs back. This holds for every button, and for the buttons in the notice for a Lumiverse on main. Auto Refine and Auto Retry have the same change.
- **Sounds is now called Add sounds, and its volume is gray while it is off.** In the floating player, the switch for sound effects sat beside the **Sounds** volume, with the same name. The switch is now **Add sounds**, on the Director tab as well. While it is off, the **Sounds** volume and its **Mute** are gray and locked in the Mixer and the player, since no sounds are played.
- **The Director's built-in prompt and engine notes follow their own rules.** They used words such as "just" and "actually", a few stock phrases, and the "not in a tag and not in a style" pattern the prompt tells the Director to avoid. They are reworded, and a line that repeated the **max_tags** rule is taken out. If you use your own version of the prompt or the engine notes, you are told that the built-in text has changed.
- **Questions people ask says whether turning someone off holds in every chat.** It does: the microphone in **Who is voiced** is the same switch as **Do not voice** on their card, and groups only sort the Cast tab. Asked about by a Discord user.

---

## 1.30.1

_2026-12-19_

### Fixed

- **A light, quick tap did not show the button going down.** On a phone, a button or tab went down only when it was held a moment longer. It now goes down as soon as the finger touches it, and a touch that turns into a scroll lets it straight back up. Auto Refine and Auto Retry have the same fix.
- **The buttons in the notice for a Lumiverse on main did not go down when tapped.** **Back**, **Play**, **Next** and **Got it** now go down and spring back like the panel's buttons, and their light bottom edge goes away while they are down. Auto Refine and Auto Retry have the same fix.

---

## 1.30.0

_2026-12-19_

### Added

- **A notice on a Lumiverse that runs main.** Auto Foley is built for Lumiverse's staging version. On a server that runs main, a window shows once, with the steps the server owner follows to switch, for a phone or a computer. A small drawn screen acts out each step. Auto Foley still works on main. The window is shared with other extensions that show the same notice, so it opens once with all their names. **Got it** is remembered on your account. The idea and the shared window come from Mousepad's Lumiverse update guard.
- **Mute buttons in the floating player, and muted parts are locked.** The floating player has a **Mute** button beside each volume, shared with the Mixer. A part muted by its button or by a volume of 0 has its slider gray and locked, in both places, until **Unmute**. Muted with the button, it keeps its volume. Dragged to 0, it comes back at the volume it had before.
- **Other extensions can ask Auto Foley to read.** Another extension can send Auto Foley text with an event on the page. Auto Foley reads it the way it reads a reply, with the Director and your cast's voices, and tells the extension when it starts, when it ends and when it cannot read it. Each request is written in the Log with the name the extension gave. **Read for other extensions**, in the **Playing** card on the Settings tab, is on by default and turns this off. [For other extensions](docs/for-extensions.md) says what an extension sends.
- **A pattern in the Studio.** **Pattern in the Studio**, in the **Look** card on the Settings tab, draws a faint pattern behind the Studio. **Same as the panel** follows **Pattern behind the panel**. Any other choice is the Studio's own. It is **None** by default. **How strong the pattern is (%)** makes it fainter.
- **The switch for this chat in the menus.** The floating player's menu has **Turn off in this chat**, or **Turn on in this chat** in a chat you switched off. The **Extras** menu has the same switch while **In the Extras menu** is on. Each has its own mark: a speech bubble with the power sign and sound waves. Auto Refine and Auto Retry have the same switch.

### Fixed

- **Tab names were cut short on some phones.** On a phone that draws text a little wider, or in a narrow drawer, the tab names showed cut short with dots. When the names do not fit on one line, the tabs now go to two rows, with every name whole. Auto Refine and Auto Retry have the same fix. Reported by a Discord user.
- **A group on the Cast tab could jump as it opened.** On a phone, opening a group near the bottom of the drawer could move the rows up slowly and then jump them up in one step at the end, with the people in it appearing at once. The drawer no longer moves its scroll by itself while a part opens, and a part that opens while the drawer scrolls keeps moving smoothly to its whole height. This goes for every part that opens with an arrow or a switch. Auto Refine and Auto Retry have the same fix.
- **Fixed again: a tapped tab or button sometimes did not go down.** 1.28.0 said this was fixed, but it missed one case. Just after an update or a long idle, a phone can take longer to draw each of its first frames than the whole press lasts, so the key was drawn up again before it was seen going down. The key now moves one drawn frame at a time: it goes down, holds and springs back over several frames, however slowly they come. Just after an update, the panel is also drawn again as your settings and the chat come in, and a key pressed in that moment was replaced under your finger with no press. The press now carries on to the new key in the same place. The biggest cause was that inside Lumiverse the press was never drawn by the extension itself, only by the browser: Lumiverse marks the drawer with a code for the install, and the extension took its own drawer for another extension's part of the page. It now knows its own part, so every tap on a phone goes down.

### Changed

- **Only Build preview builds the Debug info report.** **Expand** opens the box as it is, even when it is empty. **Copy** on an empty box builds nothing and says to press **Build preview** first. Auto Refine and Auto Retry work the same way.
- **The big editor's dim comes in like Auto Refine's.** Its color fades in, and with Glass effects on, the blur of the page behind it grows at the same pace, in place of the whole dim fading as one layer. With Liquid glass on, the editor's own blur is drawn from the start, not only once the fade ends. Auto Retry's and Auto Refine's pop-ups do the same.
- **This chat moves smoothly.** The count of chats switched off, with **Turn them all back on**, opens and closes smoothly under the **This chat** row. The line above it fades to its new words when you switch the chat off or on. The same row in Auto Refine and Auto Retry works the same way.

---

## 1.29.2

_2026-12-18_

### Changed

- **Debug info is laid out as in Auto Refine and Auto Retry.** The buttons are **Build preview**, **Expand** and **Copy**, in that order.

### Fixed

- **Expand on an empty Debug info box.** It opened an empty editor. It now builds the report first.
- **An edit to Debug info is kept.** Going to another tab and back emptied the box. It now keeps what you wrote until the page reloads.

---

## 1.29.1

_2026-12-18_

### Fixed

- **Two more tracker shapes are not read aloud.** A line of data split by pipes that starts with one word with no spaces, such as `@set|room.light|dim`, and data in braces inside a tag, such as `<state>{"hp": 30}</state>`, are left out with the other trackers. Before, they were read. Both are in the box under **Leave out trackers and status blocks**, and **Use defaults** brings them in if you changed the box.

---

## 1.29.0

_2026-12-18_

### Added

- **Text in boxes.** A reply can draw a box with HTML in the middle of the story, such as a note, a letter, a sign or a table. The new **Text in boxes** setting under **Reading messages** reads it as narration (the default), as speech in a character's own voice, or skips it. As speech, the Director picks which character reads the box out. A box that holds the whole reply is not counted, so a preset that wraps every reply in a box is read as before.

### Fixed

- **A heading in a note or box is no longer read straight into the next line.** A reply can hold a box drawn with HTML, such as a note, a sign or a list. A line break or the end of a block in it now ends a sentence, so the voice stops after a heading such as "NOTICE" before it reads the line under it. The players show the same stop. A line that already ends on a period, comma or other stop is left as it is.
- **Closing the Studio while trying a template no longer clears Undo.** Undo and Redo were empty the next time the Studio opened. Now they are kept.
- **A template being tried is put back when another part of the Studio opens from the drawer.** After **Pick another from Saved audio**, the tried template stayed on, and a change made to the look after that was lost when the Studio closed.
- **A part picked on the timeline is not cut from a different performance.** A part picked, then the Studio closed and another performance opened, could be cut from the new one with Delete. A pick now belongs to the performance it was made on.
- **The message before cutting more than one part says how to put them back.** It said Undo brings them back, which it does not. It now says to press the marks on the timeline.

---

## 1.28.2

_2026-12-17_

### Changed

- **The Debug info box lights up.** The box under **Build preview** on the Settings tab now lights up when you tap into it or point at it, like every other box in the panel. You type in it to take out anything private. The big editor that **Expand** opens keeps its plain edge.
- **The two Pronunciations boxes are explained.** **Questions people ask** now says why there is a **Pronunciations** box on the Settings tab and a **Pronunciations for them** box on each person's card, and which one is used.

### Fixed

- **Closing a group with a person open in it no longer jumps.** When a group near the end of the Cast tab was closed with a person's card open in it, the groups under it rose into sight first. Then everything above it dropped all at once. Now the rows above and below move together. Opening the group again also no longer moves the rows above it.

---

## 1.28.1

_2026-12-17_

### Changed

- **The big editor no longer lights up.** A box opened with **Expand** keeps its plain edge when you tap into it or point at it. Boxes in the panel still light up.
- **A failed save or read says why.** When your settings, saved scripts, projects or videos cannot be read from or saved to your account, the message adds what Lumiverse said, such as "Lumiverse said: the disk is full."
- **New words for the Action mood.** The built-in Action mood under **Scene moods** now reads "Fights, chases and races against time." If you have your own scene moods, the panel says the built-in text has changed.

### Fixed

- **Extra thinking tag names keeps up to 20 names, as its help says.** It kept the first 20 lines, and cut each line at 40 characters. A list pasted from a preset, with each tag opened and closed on one line such as `<mood>,</mood>`, could lose the names on its last lines, so those blocks were read aloud. Now every line is read, and up to 20 names are kept, the same as in Auto Retry and Auto Refine. Asked about by a Discord user.
- **A full backup left out your project folders.** With **Pictures, fonts and projects, for a full backup** ticked, the file kept your Studio projects but not the folders they were sorted into. Now the folders are kept, and loading the file puts them back.
- **Debug info showed text you wrote.** The words in **Pronunciations**, **Hide and bleep words**, **Your own faces** and **Patterns to leave out**, and your own engine notes, notes for asking again and Decision questions, could show in Debug info. Now each shows only how many entries it has.

---

## 1.28.0

_2026-12-17_

### Added

- **Refusals in other languages.** A Director that refuses in Spanish, Portuguese, French, German, Italian, Russian, Chinese, Japanese and Korean is recognized as refusing, so it is asked again or the second Director is asked, as with a refusal in English. Asked about by a Discord user.
- **Matches Lumiverse's Glass effects.** With **Glass effects** on in Lumiverse's Theme settings, the row of tabs held at the top of the panel is see-through like the drawer, in place of a solid block. The rows that scroll under it are blurred, as Lumiverse blurs what is behind the drawer. The descriptions and the big editor stay solid and get the same larger shadow as Lumiverse's own pop-ups, and the dimmed page behind the editor is blurred. With **Liquid glass** on, the row of tabs takes the liquid tint, and the descriptions and the big editor turn to glass. The Studio stays as it is.
- **A time limit for each line.** A voice service that does not answer a line within 3 minutes is given up on, and the Log says so. Before, a service that stopped answering left the line waiting with no end.

### Changed

- **The README says it is free.** The top of the README and [Questions people ask](docs/questions.md) now say that Auto Foley is free to install and use, and never charges you. Questions people ask also says which voices speak other languages. Asked about by a Discord user.
- **An empty Voice says a voice will be picked.** On a card with no voice picked, **Voice** said **The connection's voice**. Anyone but the narrator gets a voice of their own the first time they speak, so it now says **Picked when they first speak**. The narrator still says **The connection's voice**. The Cast page also said only people the AI added got a voice picked, and now says it is anyone, including people you add. **Questions people ask** answers whether you have to pick a voice for everyone. Asked about by a Discord user.
- **Rows pass behind the held tabs.** When you scroll, the rows pass behind the row of tabs held at the top and show in the small gap above it, up to the top edge. Before, they stopped at a hard line under a solid band.

### Fixed

- **A saved script is made again when what is read changes.** A message plays from the script saved the first time. If you then add a tag name under **Extra thinking tag names**, or a pattern to leave something out, an old message kept reading the part you meant to skip until you pressed **Direct again**. Now the message is directed again by itself the next time it plays, once, and the Log says why. Reported by a Discord user.
- **Buttons and data in a reply were read aloud.** A block with a dash in its tag name, such as choice buttons an extension adds under a reply, was read as narration. Such a block is now never read, with what is inside it. Reported by a Discord user.
- **Tapping outside the big editor threw away what you typed.** Tapping outside the box, or pressing Escape, closed it without saving. Now both keep what you typed, as **Done** does. Only **Cancel** throws it away. Reported by a Discord user.
- **A tapped tab or button sometimes did not go down.** On a phone, a quick tap could open the tab or press the button without the key moving, most often just after an update or after the page sat idle. The key now goes down on every tap and springs back up.
- **Start again could delete all saved audio.** With **Keep saved audio** on, Start again with only another part picked, such as Chats or Cast, cleared the saved list in memory. The next message that played then wrote over every saved script. Saved audio is now only touched when its own part is picked.
- **Start again could say nothing was changed when it had.** If your fonts, sounds or clips could not be read part way through, it said "Nothing was changed" after some parts had already been reset. Everything is now read before anything changes.
- **A sound that could not be deleted or changed said nothing.** The row came back, or the new text stayed in the box, with no message. Now the Log and a warning say so, and the row and text go back to what is saved.
- **Clearing saved audio could say it worked when it did not.** A clear that could not be written now says so.
- **A saved key that could not be read was shown as no key.** The message now says Auto Foley could not read your saved key, and to try again in a moment.
- **A mood picture that could not be read failed with no sign.** The Log now says so, and the main picture is used.

---

## 1.27.0

_2026-12-16_

### Changed

- **The Director's built-in prompt has a voice of its own.** Its opening and a few lines read like Auto Refine's prompts. They are rewritten as a director running a recording session. It asks for the same things as before. If you changed the prompt and kept your own version, the panel tells you the built-in one changed.
- **No limit on Pronunciations or Your own faces.** **Pronunciations** on the Settings tab, **Pronunciations for them** on each card, and **Your own faces** no longer have a character limit. A long list is kept whole.

### Fixed

- **Fixed again: rows under a switch could open or close in one step.** 1.26.0 said this was fixed, but it missed one case. When the page was busy for a moment just after a tap, the rows under a switch, the folds with an arrow and the parts that come and go in the panel could still jump the rest of the way at once. A phone can be busy for a moment even when it feels fast. Each frame now moves them a little, so a busy moment only pauses them. They also start to open more slowly, so the first frame no longer looks like a jump.
- **Tall parts opened in a jump.** Rows taller than the screen also opened mostly out of sight, so the part you could see jumped open. Now only the part you can see moves, and it moves over the whole open and close.
- **Hints and messages that were hard to follow.** Many hints, notes, Log lines and lessons said something loosely, such as "press to let it go" or music that changes "when the scene turns". They now say what happens. Two settings have clearer names: **Wait out a provider that will not take the call** is now **Times to ask again when the provider is busy**, and the background **Every scene nothing else is for** is now **Default, for every other scene**.

---

## 1.26.0

_2026-12-15_

### Added

- **The opening, in seconds.** Under **Title and ending** in the Studio, this sets how long the video takes to fade in, as **The ending, in seconds** does for the end. It is 0.6 by default, the same fade as before. A higher number fades in more slowly, and 0 starts at once.
- **Settings kept for each connection.** A person's **Stability**, **Similarity**, **Speed** and **More settings** are now kept for each TTS connection, as their voice and model already were. A change made for one engine, such as Fish Audio, leaves their settings for another, such as Gemini, as they were. A connection with no changes yet starts from the settings the person had before. See [Mixing engines](docs/engines.md#mixing-engines).

### Changed

- **No limit on the Director's prompt.** A prompt of your own longer than 20,000 characters was cut short with no warning. The prompt, its notes, its questions and **Patterns to leave out** now keep what you write. [Questions people ask](docs/questions.md#setting-it-up) says which boxes have a limit, and why.
- **A gap above the held tabs.** Scrolled down, the row of tabs now stops 8 pixels below the top edge of the drawer, with the drawer's own color above it. Before, it sat flush against the edge.
- **Easier to read names in the Blue template.** The names, captions and the line under the title in the **Blue** template are a lighter blue, so they stand out more from the dark blue behind them. A video made with Blue before looks a little different if you use the template again.

### Fixed

- **Rows under a switch could close in one step.** On a busy phone, the rows under a switch, the folds with an arrow and the parts that come and go in the panel sometimes ran part of the way and then vanished. They now open and close smoothly to the end. Their words could also fade out first while the space stayed open, and then the space shut at once. The words now fade as the space closes.
- **More settings for Fish Audio and Cartesia were lost.** Fish Audio's **Repetition penalty**, **Volume (dB)**, **Read numbers as words**, **Quality guard**, **Keep the voice the same across parts**, the part length and dictionary settings, and Cartesia's **Volume**, went back to their defaults after the settings were saved or Lumiverse was reloaded. They are now kept.

---

## 1.25.0

_2026-12-14_

### Added

- **Studio lessons.** The Studio's tour is now 8 short lessons, taught by a strict teacher: **The basics**, **Your performance**, **The look**, **Things on top**, **Motion and sound**, **Making and saving**, **Keeping your work** and **Questions people ask**. Each step opens its part of the Studio and puts a ring around the control it talks about. Some steps give you a task to do, such as playing the preview or trying a template, and **Next** waits until you do it, or **Skip this task**. Each lesson ends with a quiz. Your best mark for each lesson is kept on your account, and **Report card** shows them all. **Quiz only** goes straight to a lesson's quiz. The lessons change no setting, and a template tried in a lesson is put back when it ends. The list opens by itself the first time the Studio opens. After that, open it with **Lessons** at the top on a laptop, **Studio lessons** in **More** on a phone, or **Studio lessons** on the drawer's **Studio** tab. See [The lessons](docs/studio-tour.md#the-lessons).
- **8 new templates.** **Cozy evening**, **On edge** and **First light** under **Moods**. **Forest at dusk**, **Snowy night** and **City at night** under **Scenes**. **Fish tank** under **Pets**, and **Old West** under **History**.
- **A Questions link.** The drawer's header has a **Questions** link. It opens [Questions people ask](docs/questions.md) on GitHub, a new page with short answers to the questions people ask most. It shows with **Show help** off too.
- **Title styles.** Under **Title and ending**, **Title style** picks what is drawn with the title: a line under it, a line on each side, lines above and under it, a box behind it, a frame around it, or nothing. **Color of the title** and **Fill of the title** give the title its own color or a gradient. The title used to take the words' color. **A line under the title** now takes the title's color by default. See [Title and ending](docs/studio.md#title-and-ending).
- **Place the title, the words and the pictures where you like.** **Where the title sits** (top, middle or bottom) and **Which side it lines up on** (left, center or right) place the title. The title, the words and the pictures each have **Move across, in percent** and **Move up or down, in percent**, to move them anywhere on the frame. See [Placing the parts](docs/studio.md#placing-the-parts).
- **More picture shapes, and a gradient border.** **Shape of the pictures** adds **Square** and **Arch**. **Fill of the border** gives the border around each picture a gradient.
- **Search templates.** A search box over the templates shows only the ones whose name or description has the words you type.
- **Three more transitions.** **Fade and drop**, **Scroll up** and **Soft circle**, under **Moving between lines**. None of them flashes.
- **Duplicate notes and watermarks.** **Duplicate** under a note or a watermark puts a copy right after it. A watermark's picture is copied with it.
- **Plainer docs.** Every page was gone through for words a non-programmer may not know. Each one is now said in plain words, or explained where it first appears. [The Studio: lessons and guide](docs/studio-tour.md) has a section of Studio questions.

### Changed

- **Take the tour again** is now **Studio lessons**, and the top bar's **Tour** is now **Lessons**, with a new mark.
- The link to the Studio guide on the drawer's **Studio** tab now shows with **Show help** off too.
- **The templates use the new title and border settings.** Each template has its own title style and place, and many have a gradient on the title or the borders. **Colors** and **Pride** keep one shared layout, with a line under the title, so only their colors set them apart. **Rain on the window** uses **Fade and drop**, **Karaoke night** uses **Scroll up**, and **Sorcery** uses **Soft circle**.
- **A ring around each picture** is now **A border around each picture**, and **How thick the ring is** is now **How thick the border is**. **Rounded square** is now **Rounded**.
- The line under **Auto Foley** in the drawer's header, "Voice acting and sound effects for your TTS", is gone, so the header takes less room.

### Fixed

- **Status lines in the Studio could not be seen.** The line under **Videos you made**, such as "No videos yet", and the lines that say what happened under **Saved audio** and **Projects**, were drawn see-through, so they never showed.
- **An empty box with Show help off.** In the Studio, with nothing played yet and **Show help** off, **The performance and scenes** showed an empty box. It now says to play a message first.
- **Captions were hard to read in some templates.** A caption such as "[thunder rolling]" was drawn in a color close to the background in **Pink stationery**, **Cats**, **Bunnies**, **Kawaii**, **Bisexual**, **Asexual**, **Nonbinary**, **Genderfluid**, **Easter**, **Pool party**, **Solarpunk**, **Horror, black and gray** and **St. Patrick’s Day**. Each caption keeps its color, made darker or lighter until it stands out.
- **Beach's title was hard to read.** The title was white on the pale sky. Beach now has dark blue words on a light box, and a dark blue caption.
- **Words over shapes in a tall video.** In a tall video, **Coquette**'s line ran over two hearts, and **Cyberpunk city**'s names sat on windows of nearly their own color. The hearts sit higher now, and the windows are a deeper pink and blue.
- **The docs named the wrong setting for the ElevenLabs audio format.** [The Studio](docs/studio.md) said to pick it on the connection in Lumiverse. It is **ElevenLabs audio format** on the Settings tab.

---

## 1.24.0

_2026-12-13_

### Added

- **Show help.** A switch in the **Playing** card, beside **Reduce motion**. It is on by default. Off hides every **?**, the description it opens, and every line that only explains a part, for people who already know what each part does. Warnings and status lines still show. The help closes and opens smoothly, and at once with **Reduce motion** on.

---

## 1.23.0

_2026-12-13_

### Added

- **Buttons and the open tab look like keys.** Each button has a raised edge along its bottom. Pressed, it goes down 2 pixels and the edge goes, and it comes back up with a small spring when let go. The open tab has a raised edge in the accent color, and a tab goes down the same way when pressed. **Reduce motion**, in the panel or on your device, keeps the edges and stops the movement. Entries in the Studio's menus stay flat.

---

## 1.22.2

_2026-12-13_

### Fixed

- **Rows showed above the tabs while they were held at the top.** Lumiverse leaves a small space at the top of the drawer, and the tabs stopped below it. Rows that scrolled up could be seen in that space. The tabs now sit at the very top of the drawer.

---

## 1.22.1

_2026-12-12_

### Fixed

- **A quote split by a speech tag is read as one line.** Each piece of a quote such as `"This," she said, "was my grandmother's."` was a line of its own. A voice engine could add a word to a piece that starts in the middle of a sentence, or make an odd sound after a lone word, and the lit words then ran ahead of the voice. Now the whole quote is read as one line, then the speech tag. The chat still lights each piece where it is written. See [A quote split by a speech tag](docs/settings.md#a-quote-split-by-a-speech-tag).

---

## 1.22.0

_2026-12-12_

### Added

- **Voice speed.** A box in the Mixer on the Stage tab sets how fast the voices play, from 0.5 to 2, with the pitch kept the same. It works with every engine, including Gemini and ElevenLabs v3 and v4, which have no speed of their own. Sound effects, the cheer and the music keep their own speed, and downloads and videos are made at the speed the voice service made. See [Voice speed](docs/stage.md#voice-speed).
- **Read narration paragraphs as one take.** A switch under Narration in the Settings tab, on by default. Paragraphs of narration that come one after another are sent to the voice as one line, so the voice stays the same and no gap falls between them. A paragraph stays apart when it has a sound or a different note, or a scene of its own. A message already directed changes on Direct again. See [Narration paragraphs as one take](docs/settings.md#narration-paragraphs-as-one-take).

### Fixed

- **The docs no longer say downloads on the Lumiverse app for Android can be named with a code ending in .bin.** Since 1.21.1, each file is saved under its own name. The Stage tab page still says how to rename a file downloaded with an older version.

---

## 1.21.2

_2026-12-12_

### Fixed

- **A group's editor closes smoothly.** On the Cast tab, Cancel or Save in a group's editor took the editor away at once. The editor now fades out, and the group fades back in where it was while the space eases to its height. Edit swaps them the same way. With Reduce motion it changes at once.

---

## 1.21.1

_2026-12-11_

### Fixed

- **Downloads keep their names in the Lumiverse app.** On a phone, the Lumiverse app saved every download from Auto Foley as a code ending in ".bin", such as a sample, performance, video or backup. The file inside was right, but it would not open until it was renamed. Each download is now saved by the page under its own name, with the type its name says, the same way Lumiverse saves its own exports. Files are no longer uploaded to your Lumiverse to be downloaded. See [Privacy](docs/privacy.md#what-is-kept).

---

## 1.21.0

_2026-12-11_

### Added

- **A reply plays in one tab.** With the same chat open in two tabs or on two devices, each one directed and voiced every new reply, so it was paid for twice. Now the first to finish its autoplay wait plays it, and a tab you are looking at goes before one in the background. The others leave it, and the Log says another tab or device is playing it. **Get replies ready ahead** works the same way.
- **Pick the ElevenLabs audio format.** **ElevenLabs audio format**, in the Settings tab, lists each MP3 and WAV format ElevenLabs makes, in groups: free on every plan, needs a paid plan, and not said by ElevenLabs. Each paid one names the plan. MP3 at 128 kbps, which is free, stays the default. A format your plan does not include fails with an error that says so.

---

## 1.20.0

_2026-12-11_

### Added

- **In a group chat, the Decision model is offered the group's members first.** Auto Foley reads the names in Lumiverse's group bar and sends them with each message it directs. With a cast longer than the list can hold, this chat's members are offered before cast members from other chats.

### Fixed

- **A regenerated reply plays its new version.** When a reply being played or directed was written again, by a regenerate, a swipe or Auto Retry, the old version kept playing and the new one was not played. The old one now stops, and the new one plays when it ends.
- **Stop works while the Decision model is asked.** A Stop pressed then did not keep the Director from being asked after it.
- **Autoplay plays the reply in the chat it came from.** After a wait, it read the chat on screen, which could be another chat, and warned that the reply was not in the last 200 messages. A message sent from another tab or device, in a chat not on screen here, is also no longer played.
- **Sounds found or made at the same time are all kept.** Each was saved over its own older copy of the library, so only the last one stayed. A full library now takes out its oldest found or made sounds with their files, and keeps your uploads and links.
- **A cast member the backend adds is not lost.** A save from the panel at the same moment could write over the new cast member.
- **No false error after an update.** A request waiting on the backend when it restarted, such as for a saved line or a sound, got no answer and failed, and a sound could be made and paid for again. Each one still waiting is now sent again once the backend is back.
- **A name ending in an accented letter is read in full.** A speaker such as Zoé was read as "Zo" and added to the cast under that name.
- **A first name shared by two cast members picks neither.** In a group with Mira Lane and Mira Holt, a line said by "Mira" went to whichever came first.
- **In a group chat, a reply Auto Retry let go still plays.** When the next character's reply started at the same moment Auto Retry called its retry off, the reply it held was dropped.
- **No 3-second wait before every reply.** After a stopped reply, Auto Foley waited for Auto Retry's word on it, which never came, so every reply after it waited 3 seconds first.
- **The floating button no longer starts on top of Auto Refine's.** Never moved, it now starts lower on the left.
- **Words light up beside another extension's copy of the chat.** Another extension can draw its own copy of the chat with the same message ids. If it came first on the page, no word lit up.
- **The time until Gemini's limits reset is right on the days the clocks change.** It was an hour off on those two days.
- **File names keep accent marks.** A mark written after its letter, as Hindi, Thai and some keyboards do, was taken out of a file name.
- **Debug info gives its time with the time zone.** So a report read later, or by someone else, says when it was taken.
- **Counts read correctly for one.** Such as "played once" and "1 voice is available", not "played 1 times" or "1 voices".
- **Each applause no longer leaves a timer behind.**
- **The docs on what costs money.** The costs and settings pages now say that a reply Auto Refine rewrites is directed and voiced again.

---

## 1.19.1

_2026-12-09_

### Fixed

- **A color swatch no longer turns white for a moment.** A color row with no color of your own, such as **Player text and icons**, shows your theme's color in its swatch. Coming back to the Auto Foley tab from another drawer tab, the swatch could show white until the tab was drawn again. It now shows the theme's color the whole time.
- **No false warning that your settings could not be read.** After an update, or after the page was in the background, Auto Foley could warn that it could not read your settings from your account, though it read them 10 seconds later. Lumiverse drops the question while Auto Foley restarts or the page is away, with no error. A question with no answer is now asked again without a warning, and the question is sent again when the page comes back. The warning shows when your account says the read failed, or after three questions in a row get no answer.
- **The word after a laugh is lit on time.** With **Light up words in the chat** on, the word after a sound the voice makes, such as a laugh or a sigh, could light during the end of that sound, about a quarter of a second early. The sound's syllables are no longer counted, and the pause after it is read as the end of a phrase, so the next word lights when it is said.

---

## 1.19.0

_2026-12-09_

### Fixed

- **Each Extras entry has a mark of its own.** Every Auto Foley entry in the Extras menu showed the same headphones, the same mark as the tab, so they were hard to tell apart from each other. **Perform the latest reply** now shows a play mark, **Perform my latest message** a speech bubble with a play mark, **Open the Studio** a camera, and **Stop Auto Foley** a stop mark.
- **Warnings open and close smoothly.** Some warnings appeared and went between two frames, so the rows under them jumped. They now open and close the way a row under a switch does, and a warning added beside another fades in. This covers:
  - the warnings on the Director tab, such as **Big moments do nothing here**;
  - the warnings under **TTS connection** on the Settings tab, and under a person's model on the Cast tab;
  - the warning that a pattern is not used, under **Patterns to leave out**;
  - the note on the Studio's preview that the video uses an effect that flashes.
- **A change you make is no longer undone by an update.** Lumiverse drops a message to Auto Foley's server side without saying so in three cases: while the page has lost its connection, while the server side restarts for an update, and in a tab that is not the active one. A save sent then got no answer. Auto Foley warned, but did not send it again, and at the next load the older copy on your account replaced the change. Now a save with no answer is sent again. At the next load, a change that never reached your account is sent up, unless another device has saved since.
- **The Big moments warning is under Big moments.** It was under **Sounds**, three rows above the switch it is about.
- **The steps in Start here are numbered again.** Lumiverse's own page style takes the numbers off every list, so the steps on the Stage tab showed an empty space where each number goes. The numbers are back. The list under **How Auto Foley works with Lumiverse’s own voice settings** has its bullet points back the same way.
- **The tab bar stays solid after coming back from another drawer tab.** Lumiverse keeps the drawer scrolled where it was when you pick another drawer tab, such as Extensions to update. Back on Auto Foley, the tab bar was held at the top, but it was only marked as held on the next scroll. Until then it had no background, so the rows under it showed through and only the buttons and borders could be seen. It is now marked as soon as it is shown.
- **A Director that does not answer in time is not asked again.** When the Director took longer than **Give up waiting after**, Auto Foley read it as a busy provider and asked again, up to the number of waits for a busy provider, 2 by default. Each ask waited the full time again, and the model may have been writing, and paid for, the whole time. The Log said the provider was busy. Now it stops at the first time limit, and the Log says the Director did not answer in time and how to give it longer.
- **A new sound that cannot be saved says so.** When a sound found on Freesound or made by ElevenLabs could not be saved to your library, the Log still said it was saved in the Sounds tab. The next time, it was found or made again, and an ElevenLabs sound was paid for again. The Log now says it could not be saved. Music and background sounds found on Freesound say so the same way.
- **A picture that cannot be read is asked for again.** When a background picture, sticker or watermark picture could not be read from your account, the Studio took it as no picture for the rest of the visit, and said nothing. The Log now says so, and it is read again 10 seconds later.
- **Music or a background sound that cannot be played is said.** A file the browser could not play was silent with no word in the Log. The Log now says which one could not be played.
- **A message that could not be saved to Saved audio is said.** With **Keep saved audio** set to keep audio, a failed save of the list of performed messages said nothing. A warning now says so, once, until a save works again.
- **With the Director off, the clues in the text pick the speaker.** Auto Foley reads a message for clues to who says each quote. A likely clue, such as an action just before the quote, is passed to the Director as a hint. With the Director off, those clues were not used, so the quote went to the character the message is posted under. Now each one is used as it is, and a sure clue or the Decision model's pick still wins over it. See [How speakers are found](docs/director.md#how-speakers-are-found).

### Changed

- **Use the theme's color is in the color editor.** A color row now shows only its swatch. Tap the swatch, and the button to go back, such as **Use the theme's color** or **Use the built-in color**, is beside the color code. The color code box is narrower, so the two fit on one line. The button still shows only while a color of your own is set.
- **A page on what costs money, on GitHub.** It says what is free, what is paid for and who bills it, how many times a call can be asked again, and how to spend less. The cost list in [Getting started](docs/getting-started.md#what-it-costs) now links to it. See [What costs money](docs/costs.md).

---

## 1.18.3

_2026-12-08_

### Fixed

- **A daily limit stops the performance.** When a voice service such as Gemini reached its limit for the day, each line after it still asked again, so the Log and the warnings said the same error over and over. Some lines still came back, so the message played with gaps. Now the performance stops at the first line that meets the limit, says why once, and the status line says which line it stopped at. The same goes for an account out of credits, and a limit still there after waiting. A new reply that comes in after it is not played until the limit should be gone, such as midnight Pacific time for Gemini. **Play** on a message still tries. See [When a limit stops a performance](docs/engines.md#when-a-limit-stops-a-performance).
- **Deleting saved audio takes Lumiverse's player off the message.** With **Save the performance to the message** on, Lumiverse keeps its own copy of the audio on the message and shows its own player. **Delete** in Saved audio deleted Auto Foley's copy, and Lumiverse's player stayed. That audio is now taken off the message too.
- **Gemini's notes on how a line is said are kept.** On Gemini, the Director puts most of its direction in a short note for each line. A note that ended with a period, or held a curly apostrophe, dash, semicolon, brackets or number, was thrown out whole, and the Log did not say so. The line was then read with no direction. Those notes are now kept, with the punctuation made plain. The Log now also says how many lines got a note, and how many notes were left out.

---

## 1.18.2

_2026-12-07_

### Fixed

- **The tabs no longer go missing.** On some phones the row of tabs at the top of the panel was not drawn, and an empty gap was left in its place. The row blurred what was behind it, and some phone browsers stop drawing a box that blurs while it stays at the top. It no longer blurs. While it is held at the top, it has the drawer's own solid color under it, so the rows still do not show through.
- **A shared setup file can no longer add to a picture's tag.** A cast picture in a file from **Import from file** was checked only at its start, and then put in the page as it was written. A picture with more after its data could add script to the page. Pictures are now checked whole and escaped, and the settings from an imported file are taken from the backend's checked copy once it has saved them.
- **An edit while the Director works is read with the new text.** When a reply was changed while the Director was still directing it, such as by Auto Refine, the script for the old text was played, and later edits to that message were not seen. The message is now directed again with its new text.
- **A saved sound or line that cannot be read just now is kept.** A read that failed for a moment took the sound off your library, with its credit and trigger words, and could spend credits on a new one. A kept line was taken off the list the same way. Only a file that your account says is gone is taken off now. A sound that cannot be read is said in the Log, and nothing new is found or made for it.
- **The pause key cannot take keys Lumiverse uses.** Ctrl or Cmd with K or L, and Ctrl+Shift+U, could be picked under **Which keys**, and then did not reach Lumiverse. They are now refused, and a saved setting with one of them goes back to Alt+P. See [Keys to pause and play](docs/settings.md#keys-to-pause-and-play).
- **Patterns to leave out that read "constructor" work.** **Patterns to leave out** holding only that text stopped the Director. It is now read like any other pattern.

### Changed

- **The built-in Director prompt says what to write in place of two kinds of tag.** It already told the Director to leave out tags for things a listener cannot hear, such as a smile. It now also says to tag how a smile or a turned head changes the voice. It already told the Director not to use the same tag twice in a few lines. It now says to leave the line plain when the delivery has not changed. If you use your own Director prompt, the panel tells you the built-in one has changed.

---

## 1.18.1

_2026-12-07_

### Fixed

- **Lit words keep pace with the voice.** The lit words could run ahead of the voice, then stop and wait for it. They were spread evenly over the time the voice sounded, so a word said slowly made the next words light early. Now each line's audio is read for its syllables, and each word is lit with its own, for about its share of the time by its letters. This covers the chat, the Stage and videos. On test lines read by nine voices, a word now lights within 0.1 seconds of being said 70% of the time, up from 54%. See [Lit words in the chat](docs/stage.md#lit-words).

---

## 1.18.0

_2026-12-05_

### Changed

- **Download in Test their voice works after a reload.** Before, it was gray after a reload until you pressed **Hear a sample** again. Now it gets their sample from saved audio when the same line with the same settings is kept there, and the voice service is not asked. A changed sample line or voice has no kept sample until it is heard. See [Test their voice](docs/cast.md#test-their-voice).

---

## 1.17.0

_2026-12-05_

### Added

- **Test their voice.** A block on each person's card on the Cast tab, with **Hear a sample** and these parts:
  - **Sample line**, the line **Hear a sample** says in their voice, so you can test a voice with words that suit the person. Empty, it says the built-in line, which the box shows in gray and which changes with their engine. Tags in square brackets are fitted to their engine, the same as in a message.
  - **Stop**, which calls off a sample still being made or stops one playing.
  - **Download**, which saves the sample last heard as a file, as the voice service sent it, such as for a bug report. With **Show names** off, the file name leaves their name out.
  - **Use the built-in text**, which empties the box.

  **Sample line** holds up to 300 characters. On Gemini 3.8, the sample sends their **Gemini style** beside the line, with any tag Gemini cannot take in the text. The Director is not asked, so no note of its own is sent. See [Test their voice](docs/cast.md#test-their-voice).
- **More built-in moods.** **Pride**, **Relief**, **Suspicion**, **Serious**, **Concern**, **Disappointment** and **Disgust** join the moods on the Cast tab, each with its own words, such as sternly for Serious and comfortingly for Concern. Wary and guarded now go to **Suspicion** instead of **Nervousness**. If you have your own list, it is not changed, and a notice says the built-in moods changed. There is still no neutral mood, since a person's main picture and usual voice are for every line no mood matches. See [The built-in list](docs/cast.md#the-built-in-list).
- **Change the character’s expression as they speak.** A switch on the Settings tab, under **Look**, off by default. While a character speaks, Lumiverse shows their expression that fits the mood of each line, such as `anger` for an angry line. It uses the expressions saved on the character in Lumiverse, matched to a mood by its name, its id or one of its words. It asks no model, so it spends nothing. See [Expressions in Lumiverse](docs/cast.md#expressions-in-lumiverse).
- **Or type a model ID.** A box on the Settings tab, under **TTS connection**, and on each person's card, under **Model**. It is for a model a voice service has and Lumiverse does not list yet, such as Fish Audio's `s3-pro`. Auto Foley sends the typed ID in place of the model saved in Lumiverse. When the name does not say which engine it is, **What this model runs** shows under the box, and nothing is spoken through it until you pick one. A model known not to act, such as an older ElevenLabs model or Fish Audio S1, is never used, and on OpenRouter only the engine of the model's maker can be picked. If the voice service does not know a typed model, the Log names it and says to check its spelling. See [A model Lumiverse does not list](docs/engines.md#a-model-lumiverse-does-not-list).
- **Read quoted words inside a sentence as narration.** A switch on the Settings tab, under **Quoted text**, on by default. A story can put quotes around a few words for emphasis, or around a title or a word being talked about, such as `the so-called "shortcut"`. With it on, those words are read with the narration around them, quote marks and all, and are not given to a speaker. A quote that ends in punctuation, or comes after a word such as said, stays speech, also with words between them, as in `told him "no"`. It works the same for every quote mark Auto Foley reads as speech, single quotes included when they count. It shows while **Quoted text** is read as speech and **Undecorated text** as narration. A message already directed keeps its lines until you press **Direct again**. See [Quoted words inside a sentence](docs/settings.md#quoted-words-inside-a-sentence).
- **The docs say why a download can be named with a long code and .bin.** On the Lumiverse app for Android, a download can be saved under a long code that ends in `.bin`. The file is whole, and renaming it with the right ending is enough.

### Changed

- **On Gemini 3.8, a tag for how a line is said goes in its note.** Gemini 3.8 acts on sounds and pauses as tags, but not on a tag such as `[nervously]`. Such a tag was taken out of the text and lost. It is now added to the line's note, which Gemini follows. Up to three are added. A line saved with such a tag is made again the next time it plays, since what is sent for it changed. See [Gemini](docs/engines.md#gemini).
- **A model that takes no tags is never read as Chatterbox-Turbo or OmniVoice.** On an **OpenAI TTS** connection, a model named for one that takes no tags, such as `kokoro` or `xtts-v2`, is not used, even when **What this connection runs** says Chatterbox-Turbo or OmniVoice. Neither is a connection to OpenAI's own service. Before, the voice read the tags aloud. See [Chatterbox](docs/engines.md#chatterbox).
- **Fish Audio S3 Pro is named as an engine that acts.** Fish Audio says S3 Pro reads the same square-bracket directions as S2, and Auto Foley already used it. The engine is now called **Fish Audio S2, S3 or Drama 3**, and the docs list `fish-audio/s3-pro` on OpenRouter. On S3 Pro, Fish Audio says Temperature, Top P and Repetition penalty do not change the audio.
- **The docs name more of the models OpenRouter serves.** The table under **Through OpenRouter** now names `fish-audio/s2-pro` and `fish-audio/drama-3`, and says the Gemini style reaches Gemini 3.8 through OpenRouter. See [Through OpenRouter](docs/engines.md#through-openrouter).
- **The Gemini style and Fish Audio direction hints say a custom voice may not need them.** The hint for **Fish Audio direction** on an OpenRouter connection already said so. Now the hints for **Gemini style** and for **Fish Audio direction** on a Fish Audio connection say it too.
- **Hear a sample says what was sent.** The line under the buttons says the text sent, word for word, and how many characters. It names each instruction sent with it, the Gemini style on Gemini 3.8 and the direction on Fish Audio, and says it is not read aloud. On Fish Audio, the direction shows at the start of the text, where Lumiverse puts it. A line under **Test their voice** says what it sends on their engine. With a voice price set, it also says about how much the sample cost. While it waits, it counts the seconds. The line stays while the sample is made and while it plays, and goes at your next press once it ends or is stopped.
- **Hear a sample is apart from Remove.** It is in the **Test their voice** block, and **Remove** has its own row under it.
- **Gemini style and Fish Audio direction are boxes of several lines,** like **Sample line**, with a count of characters. A line break is saved as a space, since each is sent as one line.
- **How sounds are made shows only on Eleven v3 and v4.** Only those engines make a sound inside a line. On every other engine, each sound is played as a sound effect, so the choice and its warning are no longer shown there.
- **The docs say to write tags in square brackets on Gemini 3.8 too.** Auto Foley turns them into Gemini's angle brackets when it sends a line. Angle brackets you type yourself are taken out, and the word inside is read aloud. See [Voice engines](docs/engines.md).
- **The line being spoken comes and goes smoothly.** Under **Now playing** on the Stage tab, and in the floating player, the first line of a message fades in where the hint was, and the box eases to its new height. After the last line, the line fades out and the hint comes back the same way. Before, both changed at once. Reduce motion turns this off.
- **Notes for other engines are in one fold.** On the Director tab, under **Notes for each voice engine**, the engines not in use are in **Other engines**, each with its own fold. Only the note for the engine in use is sent.

### Fixed

- **Clear saved audio stayed usable after it cleared everything.** It went gray only after you left the Settings tab and came back. Now it goes gray as soon as nothing is kept.
- **A second press of Hear a sample paid for the sample twice.** Pressing it again while a sample was being made asked the voice service a second time. Now the button is gray until the sample is ready.

---

## 1.16.0

_2026-12-04_

### Added

- **A time of day and the weather for backgrounds.** Under **Use it for**, a background can now be for **Morning**, **Day**, **Evening**, **Night**, **Rain**, **Storm**, **Snow** or **Fog**. A scene whose place names one, such as "the docks at night", uses that background. **Scenes with these moods or places** is now **Scenes that match the choices below**. The Director's prompt now asks it to put the time of day or the weather in the place when the text says it. If you use a prompt of your own, the Director tab says the built-in one changed. See [Time of day and weather](docs/studio.md#time-of-day-and-weather).
- **Show rain and snow.** Off by default, under **Background** in the Studio. On, faint rain or slow snow falls over a scene whose place names it, in the preview and in the video. Reduce motion holds it still on screen. See [Rain and snow](docs/studio.md#rain-and-snow).
- **Undo lasts after the Studio closes.** **Undo** and **Redo** keep their steps in this browser, so they still work after you close the Studio or reload the page. If the look was changed somewhere else in between, the old steps are dropped. See [Undo and Redo](docs/studio.md#undo-and-redo).
- **Videos you made.** Each video made in the Studio is now listed under **Projects**, with when it was made and its file name. **Open in the Studio** on a row puts back the look that video used, and its saved performance, and one **Undo** puts back the look from before. The newest 30 are kept on your account. The video files are not kept. See [Videos you made](docs/studio.md#videos-you-made).
- **Autoplay follows Auto Retry.** A reply Auto Retry is going to retry or continue is not played or directed, and the reply it gets back is. If the retry is called off, the reply plays after all. While Auto Retry judges a reply, Auto Foley waits up to 3 seconds for its answer. A reroll Auto Retry adds with **Several tries at once** is now played like any new reply. See [Settings](docs/settings.md).
- **A tour of the Studio.** The first time the Studio opens on your account, a tour goes through the main tasks in 15 steps: choosing the performance in **Saved audio**, **Your performance** or **Example**, playing the preview, **Templates**, **Shape and words**, **Speakers**, **Background**, **Title and ending**, **Stickers**, **Make a video**, **Videos you made**, **Download audio**, **Projects**, **Undo**, and where to take the tour again. Each step opens its part of the Studio and puts a ring around the control it talks about, with a small card beside it. The preview shows the example during the tour. When it ends, the part that was open and the performance come back, and no setting is changed. **Close**, **Done** or Escape closes it, and it is then marked read on your account, so it opens by itself once, also for an account that used the Studio before. **Take the tour again**, on the drawer's **Studio** tab and in **More** on a phone, starts it again. On a laptop, **Tour** in the Studio's top bar does the same. See [The tour in the Studio](docs/studio-tour.md#the-lessons).
- **Press what you see on the preview to change it.** A press on a shape or a sticker on the Studio's preview opens **Background** or **Stickers** with it picked, and scrolls to it. A press where there is no shape or sticker opens the preview full screen. With one picked, the first press there lets go of it. See [Editing on the preview](docs/studio.md#editing-on-the-preview).
- **Two fingers size and turn a shape or sticker.** On a phone, two fingers on the preview change the size and the turn of the one picked at the same time, around its middle. The turn snaps to 0, 45, 90, 135 and 180 degrees, as with the dot.
- **Copy, Cut and Paste for shapes and stickers.** **Copy** and **Cut** are beside **Duplicate**, and **Paste** is beside **Add the shape** and **Add a sticker**. A shape can be pasted into another design. Each paste lands a little further right and lower. On a computer, Ctrl and C, X and V do the same, or Cmd on a Mac.
- **Bring to front and Send to back.** They put a shape or sticker in front of or behind all the others. On a computer other than a Mac, Ctrl, Shift and ] or [ do the same.
- **Compare side by side in the Studio.** Under **Templates**, **Saved looks**, the list of backgrounds and **Font**, **Compare side by side** shows two to four choices at once, each drawn on the frame the preview shows. Each picture has a dropdown to pick what it shows. Pressing a picture uses that choice, and one **Undo** takes it back. Nothing is saved until a picture is pressed, and a template is only tried until **Use this template**. See [Compare side by side](docs/studio.md#compare-side-by-side).
- **The corner dot keeps the shape.** Dragging the dot at a shape's or sticker's corner changes its width and height together. Hold Shift to stretch it, or on a phone turn off **Keep the shape while sizing**, under **Snap while moving**. See [Editing on the preview](docs/studio.md#editing-on-the-preview).
- **Back to its own shape.** Beside **Center across**, it gives a shape the size it is added with, and a sticker its picture's own shape at its width, with no turn. Flips stay. One **Undo** takes it back.
- **A locked shape or sticker says so.** On the preview, a locked one shows a padlock in place of the dots. When you try to drag, size, turn or nudge it, the line under the preview says it is locked, or that **Lock all** is on. A shape or sticker is still moved only while its own part is open, and anywhere else a press opens that part.
- **A press away lets go.** While a shape or sticker is picked, a press anywhere but on it and its own boxes and buttons lets go of it, as in most editors. So does Escape. A press that scrolls does not.

### Changed

- **Undo brings back a deleted picture.** A sticker, picture background or watermark picture deleted in the Studio is kept until the Studio closes, so **Undo** brings it back whole. Before, deleting one ended Undo there. Deleting a background or a watermark in the Studio now says that Undo brings it back.
- **The right symbols on the play buttons.** While the preview plays, **Play the preview** shows the pause symbol and says **Pause the preview**, since the next press goes on from the same place. Full screen shows the same. **Play** and **Stop** in Saved audio show the play and stop symbols.
- **The same buttons on every player.** Every player now has **Back one part** (⏮), **Play** (▶, which shows **Pause** ⏸ while it plays), **Next part** (⏭) and **Stop** (■), in that order. The player under a message gets **Stop**, which also cancels a script still being written. In **Saved audio**, **Play** now pauses and goes on from the same place, and the tile gets **Back one part**, **Next part** and **Stop**. The Studio's preview and its full screen view get **Back one part**, **Next part** and **Stop**, which goes back to 0:00. **Shift** with **Left** and **Right** do the same as Back one part and Next part: within the first second and a half of a part, Shift with Left goes to the part before, and a preview playing goes on playing. **Space** pauses the preview, and the list of keys says so. See [The buttons of every player](docs/stage.md#the-buttons-of-every-player).
- **Anything you add opens smoothly.** A new person, group, mood, sound, folder, project, look, note, watermark, color stop, shape or sticker fades in, and the space for it opens over a few frames, the same as a delete closes. Pasted shapes and stickers too. Reduce motion shows them at once.
- **No black around the opening and the ending.** Before, an opening or ending animation, such as **Through a star**, showed black around it on a dark background, and the end always faded to black. Now a darker shade of the background shows around it, so the star's shape still shows. **Behind the opening** and **Behind the ending**, under **Title and ending**, can pick **The background**, which stays while only the words, pictures and stickers come in and go, or **Black**. Each template sets them too, so a template that opens through a shape shows that shape. **Fade to black at the end, in seconds** is now **The ending, in seconds**. See [Title and ending](docs/studio.md#title-and-ending).
- **Clearer examples in empty boxes.** **Extra thinking tag names** shows `plan, aside`, the same as in Auto Retry and Auto Refine. **Also called** shows an example of names with commas. The search boxes on the Cast tab and in Saved audio start with Search. The two boxes for a typed voice no longer repeat their label inside the box.
- **The Studio's top bar shows only icons below 1100 pixels wide.** It was below 900 pixels. Between the two, the buttons with their words left the name at the top little or no room.

- **Turning with the dot starts from the turn it has.** A shape or sticker turns by as far as the pointer goes round its middle. Before, the press set the turn from where the pointer was, so it could jump a few degrees.
- **Dragging on the preview is smoother.** While a shape or sticker is moved, sized or turned, the preview draws again only what moves. In the browser checks, a frame of a drag on a design of 40 shapes went from about 14 to about 5 milliseconds on a laptop, and a sticker on a moving picture from about 9 to about 4. The light grain over a design is drawn again when the shape is let go.

- **The built-in moods are the emotions most character picture sets use.** They are now **Joy**, **Amusement**, **Love**, **Desire**, **Embarrassment**, **Surprise**, **Curiosity**, **Confusion**, **Annoyance**, **Anger**, **Sadness**, **Fear** and **Nervousness**. Pictures and voices for Happy, Playful, Romantic, Angry, Sad and Scared stay with Joy, Amusement, Love, Anger, Sadness and Fear. If you had a picture or a voice for Calm or Tense, your old moods are kept as your own list, so nothing is lost, and **Back to built-in** takes the new ones. See [The built-in list](docs/cast.md#the-built-in-list).
- **The best match picks a scene's background.** A place word counts most, then a time of day or the weather, then a mood. Before, the first background in the list with any match was used.
- **A provider's block written into the Director's answer is a refusal.** Some proxies write the provider's error into the answer as JSON, such as `{"promptFeedback": {"blockReason": "PROHIBITED_CONTENT"}}`. The Director is now asked again, or the second Director is asked, as for any refusal. Before, it was read as an answer that could not be used. The rule is the same as in Auto Retry and Auto Refine. See [When the Director refuses](docs/director.md#when-the-director-refuses).
- **More refusals from the Director are caught.** Auto Foley now uses the same refusal lists as Auto Retry and Auto Refine, which know more ways a model refuses. An answer up to 2000 characters long can count as a refusal, where it was 1500. An answer that refuses, then takes it back and gives the answer, is not a refusal. See [When the Director refuses](docs/director.md#when-the-director-refuses).
- **Extra thinking tag names takes commas and brackets.** Several names can go on one line with commas, and brackets or pipes typed around a name are taken off. Auto Retry and Auto Refine read the box the same way.

- **Clearer names.** **Keep made audio** and **Clear kept audio** are now **Keep saved audio** and **Clear saved audio**, to match **Saved audio**. **What the Log shows** is now **Show in the Log**, the same as in Auto Retry and Auto Refine. On the Director tab, the two pairs of note rows are now **Send the ask-again notes as** and **Where the ask-again notes go**, and **Send the engine notes as** and **Where the engine notes go**. They work the same.
- **Plainer hints.** The samplers, **Longest answer (tokens)** and **Fit the wait to the model** say plainly what they do.

- **More tracker lines are left out.** **Leave out trackers and status blocks** now also skips a tracker label with words after it, such as `Mood: Tense` or `**Location:** the mill`, short fields split by a pipe, such as `Day 3 | Evening`, lines drawn with box characters, `(Affection +2)`, and `<mood>wary</mood>`. Lines of dialogue, such as `Bram: Run!`, are still read. If you have your own patterns, the Settings tab says the built-in ones changed. See [Trackers and status blocks](docs/settings.md#trackers-and-status-blocks).

### Fixed

- **The line under the Studio's preview goes away.** A line such as **Undone.** stayed until something else was said. Now a short one goes after a few seconds, and any line goes at your next press or key in the Studio. A video being made still counts its seconds there.
- **Lines that say how a press went go away in the drawer and the Studio.** A line such as **Saved**, **Added the look**, **Copied.** or **This is already the built-in prompt. Nothing changed.**, the answer to a key test, or an error stayed under its button until something else was said there. Now a short line that something was done goes after a few seconds, and any other line goes at your next press or edit in that part of the panel. A line that counts work still under way stays while it runs. Its space closes smoothly.
- **Redo does not bring back a sticker without its picture.** Undoing a new sticker deleted its picture, and Redo then brought the sticker back empty. Now the picture is kept until the Studio closes, so Redo brings the sticker back whole.
- **The last change is saved when you leave the page.** Changes are saved to your account a moment after you make them. A change made just before the page was closed or reloaded could be lost, since the account's copy is read again on the next load. Now a save still waiting goes out at once when the page is hidden or closed, or Auto Foley is turned off.
- **Center across and Center up and down moved a locked shape.** They are now off for a locked shape, as they already were for a locked sticker.
- **A message pressed while it was still being written kept its player.** Pressing a message's Auto Foley button while Lumiverse was still writing it read the message before it had any words, and left a player under it that no press could take away. Now the press waits: the player says **Plays when it is done**, and the reply plays once it is finished, with autoplay on or off. Press the button again, or **Stop** on the player, to let it go and close the player. A reply stopped before it is done is not played. A message with nothing to read aloud no longer keeps a player. See [The player under a message](docs/stage.md#the-player-under-a-message).
- **Flip across and Flip up and down changed a locked shape or sticker.** They are now off while it is locked or **Lock all** is on, and so is a sticker's **Fill the frame**. The line under **Lock** says a locked one cannot be flipped.
- **Show effects that flash moves when it is turned off.** The switch and the rows under it were drawn again at once, so the switch did not slide and the warning that the video uses one went in one step. Now the switch slides like the others, and the warning fades and its space closes.
- **The keys work after a press on a shape or sticker in the list.** The list is drawn again after the press, and the keyboard was lost with it, so Ctrl and D, Delete and the other keys did nothing until the preview was pressed.
- **A picture background moves in the preview after a change.** After some changes in the Studio, the slow move on a picture stopped until the Studio was opened again.
- **A saved video moves with Reduce motion on.** Reduce motion held the picture still in the saved video too. It now only holds things still on screen.
- **A Director answer cut off at its token limit is not asked again.** Asking again stops at the same limit and is paid for too. The Log now says the answer was cut off, and to raise **Longest answer (tokens)** on the Director tab, or the longest answer on the connection's preset.
- **Through a heart and Through a star move smoothly from start to end.** Going out, the star cut off the frame's corners in one step at the start, and both rushed through most of the change near the end. Coming in, the corners appeared in one step at the end. Both shapes now grow and shrink by how much of the frame they cover, so the change follows the ease from the first frame to the last. Templates that use them get the same fix.
- **A Gemini block with no reason is read as a refusal.** An error such as "returned no candidates" from Gemini is now asked again like a refusal, the same as in Auto Retry and Auto Refine.
- **A connection on a Tailscale name counts as local.** **Fit the wait to the model** gave a model at an address ending in `.ts.net`, or a local IPv4 address written as IPv6, the shorter waits for a cloud model.
- **The README said Auto Foley asks for four permissions.** It asks for five, and [Privacy](docs/privacy.md) covers each.

---

## 1.15.1

_2026-12-03_

### Fixed

- **No place choice is cut off on a phone.** On the Director tab, **Where the notes go** under **Send a note when it asks again** showed "Before the mes..." on a phone. That row, **Where it goes** for the prompt and **Where the notes go** for the engine notes are now dropdowns, the same as in Auto Retry and Auto Refine.

### Changed

- **The Director's prompt uses the Cast tab's words for a voice type.** It asked for a new speaker's "gender" as female, male, nonbinary or unknown, while the Cast tab's **Voice type** says Female, Male, Neutral or Any. The prompt now asks for "voice_type" with the same four words as the Cast tab. Saved casts are not changed, and a prompt of your own that asks for "gender" works as before. If you have your own version of the prompt, the Director tab says the built-in text has changed.

---

## 1.15.0

_2026-12-03_

### Added

- **Lines said together.** When the text says several people say a line at once, the Director lists the others who say it. The line is made in each of their voices and mixed into one clip, each voice a little to the left or right and a few hundredths of a second apart. It plays, is saved and goes into a video like any other line, and the Log says who said it. See [Lines said together](docs/director.md#lines-said-together).
- **Several background sounds at once.** With **Background sound** on, the Director can name up to three sounds for a place, such as dryers and rain in a laundromat, each loud, medium or faint. They loop together under the voices, each at its own share of the **Background** volume. A sound the next scene keeps carries on. See [Several sounds at once](docs/background-sound.md#several-sounds-at-once).
- **Pick where the prompt and each note go.** On the Director tab, **Where it goes** sends the prompt first or after the message. The note for each engine, when it is a message of its own, goes after the prompt, before it or after the message. The note sent when the Director is asked again goes last, before the message or first. See [The Director](docs/director.md#asking-again-with-a-note).
- **Out-of-character notes in their own voice.** Lumiverse's OOC notes, such as `<lumiaooc name="Fennick">`, have a choice under **Reading messages**: **Read as narration** (the default, as before), **Read in the voice it names**, or **Skip**. In the voice it names, the note is that person speaking, and the name joins the cast so you can pick a voice for them. See [Out-of-character notes](docs/settings.md#out-of-character-notes).

### Fixed

- **Leaving the tab while the Director writes no longer stops the message.** On a phone or in another tab, the page can be paused and lose its connection to Lumiverse. Coming back then showed "The backend stopped. Reload the page." Now the panel asks the backend again when you come back. It gets the script the Director wrote, or waits for the one still being written, and the Director is not asked twice.
- **Faces typed backwards are not read aloud.** A face typed mouth first, such as `(:`, `):` or `(-:`, was sent to the voice and read out as its marks. These are now left out with the other faces. One with a letter for the mouth, such as `D:` or `c:`, is left out at the end of a line or before a closing quote mark. See [Emojis and faces](docs/settings.md#emojis-and-faces).

### Changed

- **No whispering, and nothing "barely".** Voice models use tags such as `[whispering]` and `[barely holding it together]` so often that they sound like a habit. The Director's built-in prompt now tells it to use none, the note for Fish Audio and every example in the panel and the docs no longer use them, and a tag or style note with "whisper" or "barely" in it is taken out before it is spoken. If you have your own version of the prompt or the engine notes, the Director tab says the built-in text has changed. See [The Director](docs/director.md).
- **The Director's prompt says less that is vague or contradicts itself.** Its examples are specific now, in place of stock ones such as "talks slowly, long pauses". It says to keep a tag to six plain words, the same as Auto Foley keeps, and never to repeat a word for a stutter, since that changes the words. On Cartesia, whose tags are only feelings, the note for the engine wins over the rule against bare feelings. A line typed under a user name gets a speaker from the cast, and the user name is not added as a new person. The note sent when an answer changed the words now names CAPITALS, ellipses and dashes too, as the prompt allows them.
- **Plainer wording.** Lists that repeated "a" before every item now read plainly, in the Director's prompt, the note for OmniVoice, the **Happy** and **Tense** scene moods, a hint, four template descriptions and on GitHub. If you have your own version of the prompt, the notes or the scene moods, the panel says the built-in text has changed.

---

## 1.14.2

_2026-12-03_

### Fixed

- **The Auto Foley button and player stay when another extension draws in a message.** Auto Foley took its button and its player off a message that held a text box, to keep them off a message open for editing. A text box another extension put in the message, such as on a card under the reply, counted too. Now only Lumiverse's own editor counts.

---

## 1.14.1

_2026-12-02_

### Fixed

- **A sentence with a web address keeps its meaning.** A web address was left out whole, so `"Go to https://lanternshop.net/sale now"` was read as "Go to now". Now it is read as the site's name: "Go to lanternshop.net now". The `https://`, the `www.`, the page and anything after a `?` are still left out, and a comma or period after the address stays. See [Everything else left out](docs/settings.md#everything-else-left-out).

---

## 1.14.0

_2026-12-02_

### Added

- **Background sound.** A new switch on the Sounds tab, off by default. The Director names the place each scene is in, and a loop for it, such as rain or a crowd, plays under the voices, apart from the music. It comes from your sound library first, then from Freesound with your key, and a loop found there is kept with its credit. It fades in and out, carries on through the scene, changes with the place, goes down while someone speaks, and has its own **Background** volume in the Mixer. The Log says which loop plays and why. A sound in your library can be marked **Not music, a background sound** under **Music for**. See [Background sound](docs/background-sound.md).
- **Text in backticks.** A new choice under **Reading messages** on the Settings tab, for text in single backticks and blocks between three backticks, such as text messages or a chat log. It can be skipped, read as narration, or read as speech in the characters' voices. Each line of a block is its own line. A user name at the start of a line, such as `rook_7:`, picks the speaker when it is someone's name or **Also called** name in the cast. A one-word user name nobody in the cast has is passed to the Director as a clue. Either way, the user name is not read aloud. A word straight after the opening three backticks, such as `text`, is not read. See [Text messages in backticks](docs/settings.md#text-messages-in-backticks).
- **Shortest time between music changes.** A new box under **Scene music** on the Sounds tab. A mood plays at least this many seconds before the music changes to another, so the music does not switch too often in a fast scene or a group chat. The Log says when a mood is held. It is 0 by default, so the music can change on any line. See [Fewer changes](docs/music.md#fewer-changes).
- **Pronunciations.** A list under **Reading messages** on the Settings tab, and **Pronunciations for them** on each person's card. Each line is a pair, such as `Ysmere = Iz-meer`, and the voice is sent the words on the right. Words are matched whole, and capitals do not matter. A person's own list comes first. The chat, the lit words and the Director keep the written word. See [Pronunciations](docs/settings.md#pronunciations).
- **Your own faces.** A box under **Send emojis to the voice** on the Settings tab, one face on each line. A face on its own, such as `uwu`, is left out. A line such as `\o/ = hooray` reads the face as the words after the `=`. Your own faces come before the built-in faces, and are used with **Send emojis to the voice** on or off. The chat keeps the face, and lights it while the voice says the words. See [Your own faces](docs/settings.md#your-own-faces).
- **Voices for moods.** A fold on each person's card, under their voice. Pick a voice for any mood in **Moods for pictures**, from the list or typed in by its name or ID, and a line in that mood is said in it. Each mood can have its own custom voice. Their other lines use their usual voice. A line's mood is found the same way as for a mood picture. Each connection keeps its own. See [Voices for moods](docs/cast.md#voices-for-moods).
- **Follow the spoken word.** A switch under **Light up words in the chat** on the Settings tab, off by default. While a message plays, the chat scrolls to keep the lit word in view. It stops when you scroll by hand, until the next message. See [Follow the spoken word](docs/stage.md#follow-the-spoken-word).
- **OmniVoice on a server of your own.** An OpenAI TTS connection with "OmniVoice" in its model, name or address is read as OmniVoice, and **What this connection runs** on the Settings tab has an OmniVoice choice. A connection found as Chatterbox by a name that does not say Turbo has a line under that box, since only Chatterbox-Turbo reads tags. See [OmniVoice, on a server of your own](docs/engines.md#omnivoice-on-a-server-of-your-own).

### Fixed

- **Faces typed with punctuation are not read aloud.** A face such as `;-)`, `^_^`, `>///<` or `0\\\0` was sent to the voice, which could read out its marks. With **Send emojis to the voice** off, which is the default, faces are left out the same way emojis are. This covers faces in parentheses, such as `(^_^)`, `` (´・ω・`) `` and `¯\_(ツ)_/¯`, and faces made of other marks, such as `ಠ_ಠ` and `(╯°□°)╯︵ ┻━┻`. A face counts next to a backtick too, so one at the end of a message in backticks is left out. Text in parentheses with words in it, such as `(see page 4)`, is read as before. See [Emojis and faces](docs/settings.md#emojis-and-faces).
- **Links and web addresses are not read aloud.** A link written as `[the ferry times](https://example.org)` lost its words, and its web address was read as narration. Now the words are read and the address is not. A web address on its own and a picture in Markdown are left out too. Shown characters such as `&hellip;` are read as what they show.

### Changed

- **Text in single backticks is skipped by default.** Before, the backticks were taken out and the text was read with the text around it, while a block between three backticks was always left out. Both now follow **Text in backticks**, which is **Skip** by default. Set it to **Read as narration** to hear single backticks as before.
- **Clearer examples for voices and acting notes.** The examples in **Acting notes**, **Gemini style** and **Fish Audio direction**, and in the docs, now describe what a listener would hear, such as "slows down on names and numbers", in place of words such as "slow and quiet".
- **A page for the Stage tab and one for the Settings tab, on GitHub.** Each is named after its tab: [The Stage tab](docs/stage.md) and [The Settings tab](docs/settings.md). Their sections were on [Getting started](docs/getting-started.md), which is now only the start guide. **Saved audio** is described in [The Studio](docs/studio.md#saved-audio).

---

## 1.13.2

_2026-11-29_

### Fixed

- **Fixed again: lit words keep time with the voice.** 1.11.0 paired each full stop with a pause in the audio, and took the delay of the phone or headphones off the audio's clock. Two things still made the words fall behind:
  - A short sentence said faster than the rest could be paired with the wrong pause. The words after it then fell a whole sentence behind, by up to about two seconds, and caught up at the end of the line. A longer pause now counts more when pairing, so each sentence keeps its own pause.
  - The delay was taken off twice, since the browser's clock for the audio already allows for it. Every word lit up to 0.4 seconds late. It is now taken off once.

---

## 1.13.1

_2026-11-29_

### Fixed

- **A reply that ends while another plays is played next.** With **Autoplay new replies** on, a reply that finished while another was playing or being directed was dropped, with no word in the Log. In a group chat, @mentioning several characters does this to every reply but the first. It now waits, and plays once the one before it is done. The Log says when a reply waits, and **Stop** lets the waiting replies go.
- **The status line stays with the reply that is playing.** A new reply that finished while another played set the status line to "Waiting a moment", although the first one was still playing.
- **The latest reply is one with words in it.** While the next character's reply in a group chat was being written, the button for the latest reply and Play picked that empty reply, and said there was nothing to read aloud. The latest reply with words in it is played now.

---

## 1.13.0

_2026-11-29_

### Changed

- **Log lines come in and go out smoothly.** A new line in the Log fades in and slides into place. A line that goes, from **Clear the log**, a kind switched off or the oldest dropped, fades out while its space closes. This is the same as the Log in Auto Refine. Reduce motion turns it off.
- **Use their Lumiverse picture says when nothing changed.** Pressed for someone who already has their Lumiverse picture, the card says so, and nothing is saved.

### Fixed

- **Errors are shown in full.** An error from the voice service, the Director, the Decision model, ElevenLabs, Freesound, a Chatterbox server or a file was cut off after 120 to 300 characters, often in the middle of a word. The whole message is shown now, in the Log, on the card and in notifications. The line under **Now playing**, which showed two lines at most, now shows all of it.
- **An error page is shown as its words.** When a service answered with a web page instead of an error, the start of its code was shown. Now its words are shown.
- **A pattern that cannot be used is quoted in full.** The note under a box of patterns quoted only the first 40 characters of a pattern it could not use.

---

## 1.12.0

_2026-11-28_

### Added

- **28 new templates, each a scene of its own.** They differ in where the words sit, the box behind them, the shape of the pictures, the fonts and the colors of the words.
  - **Parties**, a new group: Nightclub, Birthday party, Pool party, Wedding, Karaoke night and Masquerade ball.
  - **History**, a new group: Ancient marble, Medieval, Roaring twenties and Steampunk.
  - **Future**, a new group: Cyberpunk city, Deep space, Solarpunk and Hologram.
  - **Supernatural**, a new group: Hellfire, Monster in the dark, Vampire, Werewolf, Samurai, Action and Sorcery.
  - **Aesthetics** has six more: Cottagecore, Coquette, Y2K, Fairycore, Dark academia and Witchy.
  - **Scenes** has Beach.

  See [Templates](docs/studio.md#templates).
- **31 new shapes for a design of your own**: balloon, birthday cake, gift, confetti, music notes, disco ball, microphone, masquerade mask, mushroom, butterfly, bow, book, candle, palm tree, beach umbrella, seashell, waves, column, laurel wreath, castle, art deco fan, planet, city skyline, gear, flame, horns, glowing eyes, claw marks, katana, torii gate and howling wolf.

### Fixed

- **An outline on a shape with a face or other details follows the shape.** On a shape such as a cat face or a holly sprig, **Outline, in pixels** traced the last detail drawn, such as the mouth or the berries, instead of the edge of the shape. Stripes traced the shape drawn before them.
- **An account with no money is said as out of credits.** Some voice services, such as OpenAI, answer an empty account in the words Google uses for a rate limit, "You exceeded your current quota", with no limit named. Auto Foley waited it out, held up the other lines, and said it was not about the money. It now says the account is out of credits at once. The Director and the Decision model say the same.
- **A free limit per day is said as a limit.** A free limit per day that says to add credits, such as OpenRouter's, was said as the account being out of credits. It now says the limit for the day was reached.
- **Too many lines at the same time no longer stops later lines.** When ElevenLabs or Cartesia said too many lines were asked for at the same time, every limit for the next five minutes was given up on at once. It is now waited out as a busy service, and holds up no other line.
- **A limit on one connection no longer holds up another.** A rate limit is now waited out only for the connection that reached it, and the player says it is waiting. A line that comes back clears the limit.
- **The limit given is the one on requests.** When Google lists a limit on tokens before the one on requests, the Log gave the number for tokens as the number of lines.

### Changed

- **Words and letters come in smoothly.** **Appear as they are said** and **Light up as they are said** now bring each word in over a short fade, where it popped in between two frames. Typewriter, Word by word and the other animations that show letters or words one at a time fade each one in.
- **Terminal and Emo move smoothly.** Terminal changes lines with a short dissolve, where it cut. Emo's lines rise in, where they shifted in slices. Templates tells someone who used a template before that the templates changed.
---

## 1.11.0

_2026-11-28_

### Added

- **Every Fish Audio setting on each person.** **More settings** in the Cast tab now has Repetition penalty, Volume, Read numbers as words, Quality guard, Keep the voice the same across parts, Part length, Shortest part, Most audio per part, Early stop, and a pronunciation dictionary. Each starts at Fish Audio's own default. See [Fish Audio settings](docs/cast.md#fish-audio-settings).
- **Volume and Language for Cartesia on each person**, in **More settings** in the Cast tab.
- **A line with too little voice is made again.** A voice service now and then sends back a line with little or no voice in it, so the line seems skipped. Auto Foley now checks each new line against its number of words, makes a line that is far too short again once, and says so in the Log. See [When a line comes back with too little voice](docs/engines.md#when-a-line-comes-back-with-too-little-voice).
- **How sure for your own characters**, under **Use a Decision model**, 80% by default. In a reply, the Decision model's guess that a line is one of your personas is used only at this or higher, unless the text names them. Below it, the Director decides. Before, a 50% guess could put another character's line in your character's voice.
- **Saved audio on the drawer's Studio tab.** The same Saved audio list as in the Studio is now under **Quick shortcuts**, so a saved script can be played, renamed, downloaded or deleted without opening the Studio.
- **Picture in videos, for each person.** A switch on each person in the Cast tab, on by default. Off, the Studio's videos show no picture for them, and no mood picture, while their name still shows.
- **Pictures with see-through parts.** Pictures of people, moods and backgrounds now keep their see-through parts. In a video, the background shows through them, with no black circle under a person's picture. A picture you added before was saved without them, so choose it again to get them back.

### Fixed

- **Downloads work in the Lumiverse app.** On a phone, the Lumiverse app did not take a download of a file made in the page. So a finished video, **Download audio** and the other downloads said they were saved, and nothing arrived. Each file is now uploaded to your Lumiverse and offered as a download of its own, which the app takes. A Lumiverse too old for this uses the browser download, as before. See [Privacy](docs/privacy.md#what-is-kept).
- **Play the preview is in sight on a phone.** In the Studio on a phone, **Play the preview**, **Full screen** and the line that says what is happening were below the timeline, out of sight. So there was no way to see the preview play, or that a video was being made. They are now straight under **Where**, and the line counts the video's time as it is made.
- **Lit words keep time with the voice.** A word was lit a moment before it was said, and the first word of a line could light before the voice started. A breath or a quiet stretch in a pause was counted as speech, so on a long line the words fell behind, then ran ahead. Each full stop, and each comma said with a pause, is now paired with a pause in the audio, a breath no longer counts as speech, and the delay of the phone or headphones is taken off. On a device whose audio clock moves in steps, the words light one at a time instead of a few at once, and a lit word no longer goes dark again for a moment. The same timing is used for the words in videos.
- **Deleting saved audio closes its player at once.** **Delete** on a saved script now closes the player under its message as soon as you confirm, rather than after every line was deleted. If that message was loaded in Now playing, it stops, so its player no longer stays on screen.
- **The player under a message opens at the press.** It opened only once something else on the page changed, so it could show up late. It now opens as soon as a message starts, while the script is written.
- **A rate limit is no longer called being out of credits.** When Gemini answered with error 429 and the word "quota", the Log said your account was out of credits, and each line failed at once. That error is Google's limit on lines in a minute or a day. Auto Foley now reads which limit it was. A limit per minute is waited out, and every other line waits too. A limit per day is said at once, with the number of lines and when it resets. When Google does not say which limit it was, and one line has waited and still meets it, the other lines stop at once and the Log says it may be the limit for the day. The Director and the Decision model now say the same about credits and limits, where they said the provider was busy. A limit per minute for the Director is waited out, where the word "billing" in Google's answer made it stop.
- **An ElevenLabs account with no credits is no longer called a refused key.** ElevenLabs answers a sound effect it has no credits for with a 401 error, the same number as a wrong key. The Sounds tab said the key was refused. It now says the account has no credits left. Too many sounds asked for at the same time is also said as that, rather than as ElevenLabs being busy. See [Voice engines](docs/engines.md#when-a-service-says-a-limit-was-reached).
- **The status line no longer flickers while the Director writes.** Under **Getting ready**, the line switched twice a second between two counts of seconds, such as "25 s" and "25 s (26 s)". It now shows one count, the seconds since the Director started.

### Changed

- **Voice settings saved on a connection in Lumiverse are no longer used.** Auto Foley replaces Lumiverse's TTS, so it now sends every voice setting with each line: the person's own from the Cast tab, or the voice service's own default. Before, a setting such as a Fish Audio repetition penalty or a Cartesia volume came from the connection when the person had none. To change one, set it on the person in the Cast tab. See [Settings saved on the connection](docs/engines.md#settings-saved-on-the-connection).
- **Choosing or taking out a picture moves smoothly.** On the Cast tab, the crop box for a person's picture or a mood picture opens and closes over several frames, so what is under it moves with it. A picture taken out, or a new one, fades out and in. With Reduce motion they change at once.
- **Sharper pictures of people.** A person's picture and a mood picture are now kept at 320 pixels on a side, up from 128, so they are sharp at every size a video draws them. Pictures are saved as WebP, which keeps more detail than the JPEG used before. Choose a picture again to get the sharper one.
- **Better sound in videos.** A video's sound is made at 320 kilobits a second, up from 256, the most AAC takes.
- **ElevenLabs is asked for its own default format.** Each line asks for MP3 at 44.1 kHz and 128 kbps, ElevenLabs' default, the best MP3 every plan can ask for. Before, a format saved on the connection was used.

---

## 1.10.2

_2026-11-28_

### Fixed

- **No colored edge around a picture.** A person with a picture showed a thin teal or pink edge around it, from the color behind it for people with no picture. It flickered while a group opened or closed. The circle now shows only the picture.

### Changed

- **Uncompressed audio.** Fish Audio and Cartesia now send WAV, which is not compressed, so the audio is exactly as the voice made it. They sent MP3 before. Gemini, Chatterbox and OmniVoice already sent WAV. See [The format each engine sends](docs/engines.md#the-format-each-engine-sends).
- **Fish Audio asks for its best quality.** Each line asks Fish for latency `normal`, which Fish's docs call its best quality. Fish used `balanced` before, since Lumiverse sends it only when it is saved on the connection. Audio you already kept still plays and is not made again. See [Fish Audio](docs/engines.md#fish-audio).
- **Longer lines are kept.** **Keep made audio** now keeps a line of up to 16 MB, about 3 minutes of WAV. The most was 2.5 MB, so a line of Gemini's WAV longer than about 54 seconds was made again, and paid for again, each time it played. A long line is now sent to the backend in parts.
- **Gemini 3.8 lines with no note get no added style.** Lumiverse adds "casual, relaxed conversation, natural pacing, understated expression" to a line that has no style. Auto Foley now sends an empty style for those lines, as Google's guide suggests. See [Gemini](docs/engines.md#gemini).
- **Settings saved on a connection no longer sit on top of Auto Foley's.** Auto Foley replaces Lumiverse's TTS. Settings saved on the connection in Lumiverse are no longer added to every line: the style and language for Gemini and ElevenLabs, the direction for Fish Audio, and the feeling for Cartesia. Auto Foley sends its own, or an empty one. See [Settings saved on the connection](docs/engines.md#settings-saved-on-the-connection).
- **Fish Audio direction through OpenRouter.** **More settings** in the Cast tab now shows **Fish Audio direction** for a Fish Audio model on OpenRouter. OpenRouter does not pass it on, so Auto Foley writes it at the start of each line, as a tag. See [Through OpenRouter](docs/engines.md#through-openrouter).
- **A Chatterbox server is asked for WAV.** The server makes WAV by default, but it was asked for MP3, which the server made from the WAV. This holds through an OpenAI TTS connection in Lumiverse and through **Chatterbox server (direct)**. See [Chatterbox](docs/engines.md#chatterbox).
- **The install address has a copy button on GitHub.** In the README's **Install** steps, the address to paste into Lumiverse is now on a line of its own, with a copy button, the same as in Auto Retry and Auto Refine.
- **The MP3 converter's address has a copy button on GitHub.** In [Getting an MP3](docs/studio.md#getting-an-mp3), the converter's full address is on a line of its own, with a copy button, to paste into your phone's browser when the link opens inside the Lumiverse app.
- **Clearer about sound quality, on GitHub.** [Sound quality, and where it replaces Lumiverse's TTS](docs/engines.md#sound-quality-and-where-it-replaces-lumiverses-tts) says the format each engine sends, which settings on a Lumiverse connection Auto Foley replaces and why, and what only Lumiverse can change.
- **Quick shortcuts link to Getting an MP3.** Under **Download audio** and **Make a video**, on the drawer's **Studio** tab, a line says the audio is a WAV and links to [Getting an MP3](docs/studio.md#getting-an-mp3), which names a free converter.
- **It says plainly that it replaces Lumiverse's TTS.** A short section in the README says that Auto Foley uses its own player and settings in place of Lumiverse's, and that a voice can sound different than with Lumiverse's own TTS.
- **A connection through a proxy says so.** When a connection for ElevenLabs, Fish Audio, Gemini, OpenRouter or Cartesia has an address on another host, the Settings tab says a proxy may drop some settings, and to compare on a direct connection. See [Proxies](docs/engines.md#proxies).
- **The Director leaves out stock voice words.** The built-in prompt now names words such as gravelly, husky, clipped and deliberate, which push a voice toward a stock performance. It asks the Director to write what a listener would hear instead, such as how fast someone talks or where they stop. When a person's **Acting notes** hold one of those words, the Director works out what it means for each line instead of writing it back as a tag. If you use your own prompt, a notice says the built-in one changed. See [Words to leave out](docs/writing.md#words-to-leave-out).
- **More worn-out tags in the Director's prompt.** It now also names `[seductively]` all through a sex scene, tags picked by gender, a villain's `[chuckles darkly]`, `[trembling]` on every scared line, several feelings stacked on one line, and too many ellipses or capitals. It asks for tags specific to the person and the moment, such as `[through a yawn]` or `[mouth full]`. It also asks for delivery that sounds like real people, in quiet scenes, fights and sex scenes alike, at the strength the text is written at.
- **Plainer examples for how someone sounds.** The hints under **Acting notes**, and the examples in **Acting notes**, **Fish Audio direction** and **Gemini style**, now say what you would hear, such as "talks quietly and slowly". The examples in [Writing for each voice engine](docs/writing.md) do the same.
- **The Debug info box has no highlight.** The box no longer lights up its border when you point at it with a mouse. The full-size editor that **Expand** opens it in no longer lights up its border when you point at it or type in it. This matches Auto Retry and Auto Refine.

---

## 1.10.1

_2026-11-27_

### Changed

- **Download or make a video goes to the Studio tab.** Under **Now playing** on the Stage tab, it opened the Studio. It now goes to the drawer's **Studio** tab, where **Download audio** and **Make a video** work in one tap, and **Open the Studio** is there too.
- **A clearer hint for Make a video.** Under **Quick shortcuts** on the drawer's **Studio** tab, the hint said **Make a video** "uses the look in the Studio's preview". It now says it "uses the look you set up in the Studio", which is the template and the settings you picked there. [The Studio](docs/studio.md) says the same.
- **A clearer hint for Include my pictures and fonts.** Under **Saved looks** in the Studio, the hint now says that with it on, the file also holds the look's background picture, stickers and fonts, so the person you share it with gets them too.

---

## 1.10.0

_2026-11-27_

### Added

- **Scene music** in the Sounds tab. Off by default. Music for the mood of the scene plays at a low volume under the voices and sounds. The Director picks the mood from ten, such as calm, tense or romantic, and changes it where the scene turns. The music fades from one track to the next, goes down while someone speaks, pauses with the performance, and fades out at the end. The Director's built-in prompt has a part on music, used only while Scene music is on, which picks a mood by its name from the moods listed. If you have your own prompt, a notice says the built-in one changed. See [Scene music](docs/music.md). Suggested by a Discord user.
- **Music for**, on each sound in your library, marks it as a music track for one mood. A track is never played as a sound effect. With no track for a mood, one can be found on Freesound with your key, and kept in your library with its credit. **Where music comes from** can keep it to your library. Suggested by a Discord user.
- **Music** volume, in the Mixer and the floating player, while Scene music is on. Suggested by a Discord user.
- **Music**, under **The performance** in the Studio. On by default. The audio and the video keep the scene music that played, with the same fades. Suggested by a Discord user.

- **Full screen**, beside **Play the preview** in the Studio. The preview fills the page in its own shape, with its own play button, bar and close button. It fades in and out, and Escape closes it.
- **Fit the wait to the model**, under **Give up waiting after** on the Director tab. On by default. A Director on your own computer or network gets five times as long, and high thinking two or three times, so a slow model is not stopped too early. The Log says when it waits longer. See [How long it waits](docs/director.md#how-long-it-waits).
- **Getting an MP3**, a link in the Studio's **Audio** card to the guide on GitHub, which says how to turn the WAV into an MP3 on a computer or a phone. It opens in a new tab.
- **Color of the captions**, under **Show sounds as captions** in the Studio. Sound captions can have a color of their own, such as yellow. It is the color of the words until one is picked, and it is part of a saved look.
- **Fade in as they are said** and **Blur in as they are said**, under **How the words show** in the Studio. Each word fades in as it is said, or fades in from a blur, over about a third of a second.
- **Your own fonts** in the Studio. **Add a font**, under **Font**, adds a TTF, OTF, WOFF or WOFF2 file of up to 3 MB, and says which files work and that the font's license must allow your videos. It is kept on your account and listed under **Your fonts**, with a line drawn in it. **Take this font out** asks first. See [Your own fonts](docs/studio.md#your-own-fonts).
- **Font of the names** and **Size of the names, in percent**, under **Show names** in the Studio. The names can have their own font and size, apart from the words and the pictures.
- **A ring around each picture**, under **Show pictures** in the Studio. On by default. Off shows each picture with no ring. **How thick the ring is**, under it, is 3 by default, from 1 to 20.
- **A design of your own**, a new **Background** in the Studio. Add rectangles, rounded rectangles, ellipses, triangles, lines, text boxes, hearts, stars, polygons, diamonds, arrows, speech bubbles, rings, crescent moons, clouds, sparkles, cat, dog and bunny faces, paw prints, bones, fish, carrots, bats, roses, checkerboard strips, broken hearts, stripes, snowflakes, ornaments, holly, pumpkins, ghosts, autumn leaves, fireworks, lanterns, diya lamps, menorahs, shamrocks, eggs and flowers, picked from a grid of small pictures, over a color, and drag, size and turn them on the preview, or type exact numbers. Each has its own color, an optional gradient, how see-through it is, an optional outline, and flips across and up and down. Stars set their points, polygons their sides, speech bubbles where the tail points, and rings their thickness. See [A design of your own](docs/studio.md#a-design-of-your-own).
- **A background for each scene** in the Studio. Add backgrounds under **Background**, and say which scenes each is for under **Use it for**: some moods, some place words, or only scenes you pick it for. With two or more backgrounds, the Director marks where each scene starts, in the call it already makes, with a part of its built-in prompt used only then. **Scenes**, under **The performance**, lists them, with a background for each, and ways to start or join a scene. Changes are kept with the performance in **Saved audio**. One background fades into the next over about a second. A saved look keeps the one background in use, and **Use** puts it into your list without changing the others. See [Scenes and their backgrounds](docs/studio.md#scenes-and-their-backgrounds).
- **A slow move on the picture**, under **A picture of your own** in the Studio. On by default. A picture background makes one slow move in each scene, at most 2% of the frame a second, so it looks still at a glance. Reduce motion holds it still on screen.
- **Two speakers on screen**, under **Show pictures** in the Studio. On by default. When two people take turns in a scene, both pictures show side by side, with the one speaking at full strength. **How the quiet one looks** fades the other into the background by default, or darkens it, makes it smaller, or leaves it as it is, with **How strong** in percent. A third person, or a new scene, goes back to one picture. A person on screen in both lines moves to their new place. See [Two speakers and mood pictures](docs/studio.md#two-speakers-and-mood-pictures).
- **Pictures for moods**, on the Cast tab, and **A picture for each mood** in the Studio. A person can have a picture for each mood, and a video shows the one that fits the line, from its voice tags, or else the mood of the scene. No model is asked. **Moods for pictures**, at the top of the Cast tab, is one list for the whole cast: eight built-in moods to start, each with the words that pick it. You can add your own, rename one, change its words, move it up or down, or delete it, and **Back to built-in** puts the list back. See [Pictures for moods](docs/cast.md#pictures-for-moods).
- **A shadow behind the words** and **A shadow behind the names** in the Studio, each with its own color, darkness, softness and distance. Both start as the shadow the words always had.
- **An example clip** in the Studio's preview. With no performance, the preview shows a short silent clip with two made-up people, a sound caption, two scenes and a title, so each part of the look can be seen and changed before playing anything. With a performance, **Show in the preview** picks it or the example. The example is never saved. See [The example clip](docs/studio.md#the-example-clip).
- **Gradients** in the Studio, for the words, the names, the sound captions, **A color of your own** and each shape in a design. **Fill** picks one color, a linear gradient in one of four directions, or a radial gradient from the middle out, through two to six colors. On text, a gradient runs across each whole line or name. See [Gradients](docs/studio.md#gradients).
- **A line under the title** and **Watermarks** in the Studio, to mark a video as yours. The line, such as "by" and your name, is drawn under the title. Up to five watermarks, each text, a picture or both, sit in a corner or the middle, clear of the words, for the whole video, the start, the end, from a time, or during scenes on some backgrounds, with a size and strength of their own. The line and each watermark's text have their own font, color, fill and shadow. See [Marking a video as yours](docs/studio.md#marking-a-video-as-yours).
- **A shadow behind the player under each message**, as **A shadow behind it** under **A player under each message**. On by default, your theme's own small shadow, with a color, darkness and softness of your own.

- **The Studio opens in a workspace of its own.** It opens over Lumiverse with the preview large: on a laptop, the parts of the Studio on the left, the preview in the middle, and the settings on the right; on a phone, the preview on top and the settings under it. With the new **App manipulation** permission it covers the whole screen, and without it, it opens in Lumiverse's extension window, and the **Studio** tab and the window say how to open it full screen. **Open the Studio** is on the drawer's **Studio** tab, in the **Extras** menu and in the floating player's menu. Opening it closes Lumiverse's drawer, and while it is open the **Studio** tab says so, with **Go to the Studio**. Its scroll areas keep no room for a scroll bar: a thin bar shows over the edge while one scrolls. Under it, **Quick shortcuts** has **Download audio**, which always saves the whole performance in one file with the cuts you made, and **Make a video**, which uses the look in the Studio's preview, both using the newest saved performance in the chat when nothing is loaded. Under the preview, the parts show as blocks to jump to. **Undo** and **Redo** take back a change. Every change is saved as it is made. See [The workspace](docs/studio.md#the-workspace).
- **Cutting and trimming on the timeline** in the Studio. Tap a part, or pick a range, and **Cut it out** takes it out of the video and the audio; a mark where it was puts it back. Handles at the start and the end of the sound trim the beginning and the end. Only the video and the downloads change, never the saved audio. See [The timeline](docs/studio.md#the-timeline).
- **Snapping** for shapes in a design. A shape snaps to the middle, the edges, the thirds and other shapes while it moves, to another shape's size while it is sized, and to 45-degree steps while it turns, with a thin guide line. **Snap while moving** turns it off, Alt or Option moves freely, and **Center across** and **Center up and down** center it exactly. See [Snapping](docs/studio.md#snapping).
- **Keyboard shortcuts** in the Studio, on a computer: Space plays the preview, the arrow keys move along it, F shows it full screen, Ctrl and Z undoes, and more, with Cmd on a Mac. **?** or **Keyboard shortcuts** lists them. They can be turned off, and Lumiverse's own keys always go through. See [Keyboard shortcuts](docs/studio.md#keyboard-shortcuts).

- **Templates** in the Studio: fifty-five built-in looks in eight groups, **Moods**, **Scenes**, **Styles**, **Colors**, **Pets**, **Aesthetics**, **Pride** and **Holidays**, with a chip for each group. They run from plain text on dark gray to a storybook page, film subtitles, an eighties sunset, pink stationery, a horror look, a comic panel, typing on lined paper, a fire at night, stars and moon, a terminal, a dialogue box, rain on a window, sepia film, a radio show, a slow, warm look for intimate scenes between adults, one simple look for each of eight colors, cats, dogs and bunnies, goth, emo and kawaii looks, one for each of thirteen pride flags in its own colors, and eleven holidays, from Christmas, Hanukkah, Lunar New Year and Diwali to Easter and the Fourth of July. Each sets every setting that changes the drawn frame, and **Music**, so nothing is left from the look before, and each uses a built-in transition that suits it. Each shows a frame of the example, tries on the preview with a press, and **Use this template** keeps it as one Undo step. The preview fades from one template to the next over 0.2 seconds, which Reduce motion turns off. Your own line under the title, watermarks, pictures and fonts stay. See [Templates](docs/studio.md#templates).
- **A box behind the words**, under **How the words show** in the Studio. Off by default. A box of one color behind the lines, with its color, how see-through it is, rounded corners, and a width to the words or across the frame. It is part of a saved look, and every template sets it.
- **Colors of their own in the video**, under **Speakers** in the Studio. Off by default. On, the rings and names in the video use a color for each kind, and **A color for one person** gives someone their own. The Stage tab, the chat and the players keep the general colors.
- **Lock**, **Lock all** and **Lock the timeline** in the Studio, so nothing is moved or cut by accident, and **Focus**, which shows only the preview with its play controls. **Lock all** shows a padlock, closed while it is on. On a phone, the top bar keeps **Make a video**, **Download audio**, **Undo** and **Close**, and **More** holds **Redo**, **Lock all** and **Focus**. See [Locks and focus](docs/studio.md#locks-and-focus).
- **Stickers** in the Studio. Up to 20 pictures of your own, PNG, JPEG, WebP or the first frame of a GIF, with their see-through parts kept. Each is dragged, sized and turned on the preview, and has an **Overlay type** such as **Multiply** or **Screen**, **See-through**, flips, **Fill the frame**, a layer behind the words or over everything, and the same **When** as a watermark. They are kept in looks and projects. See [Stickers](docs/studio.md#stickers).
- **Use backgrounds for scenes**, under **Background** in the Studio. On by default. Off, every scene uses the background for every other scene, and your other backgrounds keep their **Use it for**. A template turns it off and turns on its own video colors, so it looks the same after **Use this template** as while you try it, on any account.
- **Projects** in the Studio. A project saves how a video is made: the saved performance it uses, the trim, the cuts and scenes, and every Studio setting, with pictures and fonts kept by their ids. While a project is open, each change is saved to it on its own, and the top of the Studio shows its name and whether it is saved. Projects can be put in folders, opened, renamed, duplicated and deleted. A project whose saved audio is gone opens with a notice and **Use another saved performance**. See [Projects](docs/studio.md#projects).
- **Scene moods**, under **Scene music** on the Sounds tab. The moods scene music and backgrounds are picked by are a list of your own: rename one, say what it is for, change its Freesound search words, add moods up to 30, move them, delete one, or go back to the built-in ten. The Director is sent each mood's name and what it is for, in the same call. Every place the moods show uses your names. See [Changing the moods](docs/music.md#changing-the-moods). Suggested by a Discord user.
- **Animations** in the Studio. A dropdown for each of eleven places picks how that part of the video comes in and goes out: the opening, the ending, between lines, a scene change, the background on a scene change, pictures, lines, words, the title and byline, captions and watermarks. **Pick by look** shows the same choices as small moving pictures. Built-in choices only, each with a typed length and delay, all calm and checked frame by frame: from **Fade**, **Rise** and **Slide** to **Wipe**, **Iris**, **Through a heart**, **Box opening**, **Clock sweep**, **Typewriter**, **Letters falling in** and calm glitches such as **Color split** and **Signal lost**. **Default** keeps each place as it was. **Show effects that flash**, off by default, asks first with a warning about eyes and seizures, then offers eleven effects such as **Strobe**, **Lightning** and **Shake**, each marked with a warning sign and with a strength and a speed. A video that uses one says so, and Reduce motion stops them in the preview. See [Animations](docs/studio.md#animations).
- **A full backup.** **Pictures, fonts and projects, for a full backup** is a new part of the setup file. It holds the background, watermark and sticker pictures, pictures for moods, your fonts and your projects, and says how large the file is. Putting one back never replaces a file already on your account, and says what it put back and what it skipped. See [A full backup](docs/studio.md#a-full-backup).
- **A tour of the Studio** on GitHub, with pictures on a laptop and a phone, linked from the README and the **Studio** tab. See [A tour of the Studio](docs/studio-tour.md).
- **Sharing in a file.** **Share** beside a saved look saves it in a file, with its pictures and fonts when **Include my pictures and fonts** is on, and **Add a look from a file** adds one. **Share the prompt and notes** and **Add from a file** do the same for the Director's prompt, notes, questions and patterns. A shared file never holds your name, keys or chat text, and a name already used becomes a copy. See Sharing a look and Sharing the prompt.

### Changed

- **Anything deleted leaves smoothly.** A person, group, folder, saved performance, sound, note or saved look fades and slides up while its space closes, and what is under it moves up with it. Reduce motion takes it out at once.
- **Put the look back** under **Saved looks** is now **Back to the built-in look**, and is also at the top of **Templates**. It puts back the look exactly as the built-in look template sets it, as one Undo step, and offers to save your look first. Your shape of video now stays, as it does with any template. See [Back to the built-in look](docs/studio.md#back-to-the-built-in-look).
- **Permission notices follow Lumiverse at once.** A notice for a refused permission goes as soon as Lumiverse grants it, and comes back if it is taken away, with no reload. The Log says each change.
- **The Studio's preview is drawn at the size it shows**, at the screen's pixel ratio, so it stays sharp and plays smoothly on a phone. A saved video is still drawn at full size.
- **Autoplay and Prepare replies ahead wait for a new reply to settle.** With **Wait before autoplay** at 0, a new reply is directed once it has gone 1.5 seconds with no change, and at most 10 seconds after it ends. An extension that changes a reply just after it ends, such as Auto Refine's word swaps, then costs one Director call, not two. A Play you press starts at once.
- **Size, in percent** in the Studio is now **Size of the words, in percent**, since the names and the pictures have sizes of their own.
- **Send a note when it asks again is off by default**, the same as in Auto Refine. A note makes the Director's next ask longer, which costs more. If you were on the old default, a notice says so, and you can take the new one or keep yours.
- **Freesound licenses is CC0 and CC BY by default.** It was all three, which takes in CC BY-NC, a license for non-commercial use only. A video made in the Studio may be posted where money is made. If you were on the old default, a notice says so. Sounds already in your library stay.
- **No sound effects are asked for when they cannot play.** With no sound effects in your library, and no Freesound or ElevenLabs key saved or **Get new sounds** off, the Director is not asked for them, so no tokens go on them. The Log says why.

- **A calmer built-in look for the Studio's video.** The background is a soft dark blue gradient in place of Dark, the words fade in as they are said in place of lighting up, a transition takes 0.5 seconds in place of 0.4, the edges are darkened 35% in place of 50%, and the names are in Clean beside the words in Book. If you were on the old values, a notice says so, and you can take the new ones or keep yours.
- **A video on a light background opens from a darker shade of it.** The opening used to come in from black, which is a sudden change from dark to light. A dark background still opens from black.
- **Every wait shows a number that moves.** Getting a line from the voice service, the Director writing the script, directing ahead, waiting for a new reply to settle, reading saved audio, and getting the audio or pictures ready for the Studio now count the seconds, or the part, so a long wait never looks stuck.

### Fixed

- **Add a note opened the keyboard on a phone.** On a touch screen, **Add a note** and **Add a note here** in the Studio put the cursor in the new note, which opened the keyboard by itself. The new note's box now waits for a tap. With a mouse, the cursor still goes there.
- **A slider's colored part did not meet its knob.** Near either end, the colored part of a slider stopped a little before or after the knob. It now ends at the middle of the knob at every position and every UI Scale.
- **Fade and rise left a moment with nothing on screen.** The line faded out fully before the next began to fade in, so between two lines the words were gone for a moment. The two now fade at the same time.
- **Prepare replies ahead kept directing after it was turned off.** The reply being prepared was still directed, which costs a Director call, and the player kept saying Directing it ahead. Turning it off now stops it, and the player says Prepare replies ahead is off. Pressing the button now says whether it is on or off, since a phone shows no hover text.
- **Scrolling the floating player moved it instead.** With Who is voiced open on a small screen, a swipe in the player dragged the whole player. A swipe below its top row now scrolls it, and the top row still moves it.
- **A saved line could be paid for twice.** Reading a line from **Keep made audio** gave up after 5 seconds, then the line was made again. On a slow server, the read now gets 15 seconds, the same as other reads.
- **The message for no usable TTS connection left out services.** It now names Cartesia, OpenRouter and OpenVox too.
- **Check for the Director kept running on a connection that never answered.** The panel stopped waiting after 150 seconds, but the check itself went on in the background with no limit. It now stops after the same wait as the Director.
- **The shadow of the player under each message was cut off at the player's edge.** The player had your theme's small shadow, but its edge hid it. The shadow now shows in full.
- **Clear kept audio left the entries in Saved audio.** The entries stayed in the gallery, but their audio no longer played. Clear kept audio, Start again and Delete now take the entries whose audio went out of Saved audio at once, and Clear kept audio says how many go. An entry whose audio is gone anyway, such as after the oldest lines went to make room, says "The audio for this is gone.", with **Make it again** and **Remove it**.
- **A line whose audio could not be read counted as played.** It was saved with the message and Finished said nothing failed. It now counts as a part that did not play, says "the browser could not read the audio Lumiverse sent", and offers Try the failed parts again. Only audio is played or kept: something else sent with a good answer is said as what it is.
- **Making a video or playing the preview could stop with no word.** A problem while getting the video ready left "Getting the pictures ready" on screen, a phone that holds back the sound left "Making the video: 0:00" with a frozen picture, and a recorder that stopped kept an empty file. Each now says what happened, the video waits for Go on with the video when the phone needs a tap, and an empty video is not saved. A preview whose sound does not start ends and says so.
- **Saved audio said a script was gone when the account did not answer.** After Lumiverse restarted, Play and Open in the Studio could say "This script is no longer saved." It now reads the list first, and says "Your saved audio could not be read: the backend did not answer. Try again." when that is the reason. A script with no audio says the real reason: Keep made audio off, no voice connection, or audio that is gone.
- **A line too long to keep, or one that could not be kept, was not said.** It now says why once, such as "Line 3 is too long to keep (3.1 MB, the most is 2.5 MB), so it is made again each time it plays."
- **The Director was asked with no voice connection.** With no TTS connection to read the script, tokens were spent on it and every line then failed. Now it says to pick the TTS connection, and the Director is not asked.
- **A chat that could not be read was said as "no reply".** Perform the latest reply and the player now say why the chat could not be read.
- **A settings save that did not reach the account, a delete in Saved audio that did not finish, and a picture that could not be read were only in the Log.** Each is now said where you see it, once. A background picture that cannot be read is said in the Studio, and the video uses the plain color.
- **A failed read could replace your settings, saved scripts or kept audio.** If your account could not be read for a moment, Auto Foley took it as empty: the next save could put the defaults over your cast and voices, playing a message could save a list of scripts with only that one, and keeping a line could save a list of kept audio with only that one. Now nothing is saved over what could not be read. The panel says "Auto Foley could not read your settings from your account. Nothing was changed. Reload the page to try again." and asks again after 10 seconds.
- **Slide across and Fade out, then in went dark between lines.** Slide across faded the old line out before the next was half in, so the screen went dark in the middle. It now fades one out as the other comes in. Fade out, then in went fully empty for a moment; the two now overlap, so the screen is darker half way, never empty.
- **The first line showed at once after the title.** The title faded out first, the screen was empty for a moment, and the first line then appeared in one frame. The title now stays until the first line, and gives way to it with the transition picked.
- **The description of some settings opened far above its ?.** In the Studio, **Title** sat under **Title at the start**, and the description of its **?** opened above the whole switch and the rows under it, as far as a whole screen away. Each row now has its own place, and every description opens next to its **?**, on a phone and a laptop, at every UI Scale.
- **A note said Speech detection is only Lumiverse's.** Under **How Auto Foley works with Lumiverse’s own voice settings**, in the Settings tab, it said Auto Foley uses the Cast tab and the Mixer instead. It now says Auto Foley has the same choices under **Reading messages**.

---

## 1.9.0

_2026-11-26_

### Added

- **Asterisked text, Quoted text and Undecorated text**, under **Reading messages** in the Settings tab. They have the same choices as **Speech detection** in Lumiverse's own Voice settings, set for Auto Foley alone. See [Quoted, asterisked and undecorated text](docs/settings.md#quoted-asterisked-and-undecorated-text).
  - **Asterisked text** can be **Read as thoughts (character voice)**, in the speaker's own voice.
  - **Quoted text** can be **Read as narration**, in the Narrator's voice.
  - **Undecorated text** can be **Read as speech**, or skipped.
- **Text in parentheses**, under **Reading messages**: **Skip**, **Read as narration**, the default, or **Read as thoughts (character voice)**. Thoughts suit a character who says one thing and thinks another. `((Double parentheses))` are still always left out.
- **Send emojis to the voice**, under **Reading messages**. Off by default. On, emojis in a line are sent to the voice service, for one that acts them well.

### Changed

- **Speech and Text between asterisks are now Quoted text and Asterisked text.** **Plain text is speech, \*asterisks\* are actions**, under **How speech is marked**, is now **Undecorated text** set to **Read as speech**. Your choices carry over. **How speech is marked** now only says which quote marks count.
- **Quoted text set to Skip leaves it out before the Director reads the message.** Before, the Director still directed it, and it was only not played.
- **Delete on a saved script asks in a confirmation**, the same as the rest of the panel, instead of asking for a second tap.

### Fixed

- **Emojis in a line were sent to the voice.** Only a line that starts with an emoji was left out, so an emoji in the middle of a line went to the voice service, which could read it out by its name. Emojis are now left out, unless **Send emojis to the voice** is on.
- **A person put in a folded group seemed to close.** Picking a group for someone on the Cast tab moved their card into that group at once, and a folded group hid it. The group now opens, and the card fades out and back in at its new place, still open, with the panel scrolled to it.

---

## 1.8.2

_2026-11-26_

### Fixed

- **Make a video could not go on after you left the tab.** On some phones, the sound does not start again by itself, so the video stayed stuck when you came back. It now goes on by itself where it can. Where it cannot, **Play the preview** becomes **Go on with the video**, and one press carries it on.
- **The preview could get stuck after you left the tab.** It now stops where it is, and **Play the preview** goes on from there.
- **The Language hint did not say what to do for someone who speaks two languages.** Under **More settings** on ElevenLabs and Gemini, it now says to leave **Language** empty, so each line is read in its own language. A code reads every line in that one language.
- **A person's label did not follow Who they are.** In the Cast tab, changing **Who they are**, such as from NPC to Character, left the old label beside their name until the tab was drawn again. It now changes at once.

---

## 1.8.1

_2026-11-26_

### Fixed

- **The Director was pointed at the wrong Cartesia feelings.** Its note said the first six feelings on Cartesia's list work best, but that list starts with laughter, neutral, happy, excited, enthusiastic and elated. It now names the six Cartesia's docs say work best: neutral, calm, angry, content, sad and scared. It also picks only a feeling the words already carry, as Cartesia's docs advise.
- **The Director's note for Fish Audio said something Fish's docs do not.** It said a Fish tag keeps going until the next one. It now says how Auto Foley sends each sentence: with the last feeling tagged before it. It also says never to put two feelings that pull against each other in one sentence, as Fish's docs advise.
- **The Director's note for ElevenLabs named only v3.** The same note is used for Eleven v4, and now says so.
- **Exaggeration and CFG weight said they work on Chatterbox-Turbo.** Resemble AI's Turbo code ignores both. Their hints now say they work only on the original Chatterbox model.
- **The Voice hint said designed or cloned voices always act better.** ElevenLabs says a designed voice may be less expressive on Eleven v4. The hint now says to compare voices with **Hear a sample**.
- **Drama 3 on Fish Audio played S2.1 Pro instead.** Lumiverse asks Fish for `drama-3-preview`, a name Fish does not know, and Fish then uses S2.1 Pro without an error. Auto Foley now asks for `drama-3`, the name in Fish's docs, and puts **Fish Audio direction** at the start of each line, since Lumiverse does not add it for that name. Lines kept from before were made with S2.1 Pro, so they are made again once.
- **Cartesia's hint named an older model.** It now names `sonic-3.6`, Cartesia's current model.

### Changed

- **The writing guide on GitHub covers every engine more closely.** It explains how to write a Gemini Voice Design description, what ElevenLabs says about custom voices, and how long a clip to clone from should be on Fish Audio, Chatterbox-Turbo, OmniVoice and OpenVox. It also says where Lumiverse puts **Fish Audio direction**.
- **The docs on GitHub list the right settings for each engine.** ElevenLabs is sent stability, and similarity on Eleven v4. Speed works on Fish Audio, Chatterbox, OmniVoice and Cartesia.

---

## 1.8.0

_2026-11-25_

### Added

- **Auto Foley can be switched off in one chat**, the same as Auto Retry and Auto Refine. In the Settings tab, under **Auto Foley is on**, the **This chat** row has **Turn off here**. In that chat nothing plays or is prepared on its own, and its messages have no button and no player. Every other chat carries on. The pill at the top of the panel says **Off here**. The chats switched off are kept on your account, and **Turn them all back on** switches it on again everywhere. A temporary chat is switched off only while it is open.
- **Chats you switched off** is a new part of your setup file and of **Start again**. It is chosen for a new install. If you set up Auto Foley before 1.8.0, tick it under each list to include it.
- **Pictures from Lumiverse for the cast.** **Use pictures from Lumiverse**, at the top of the Cast tab, gives everyone with no picture the picture of their character or persona in Lumiverse, found by name. **Use their Lumiverse picture**, on a card, does it for one person. A picture already chosen is kept. No new permission is asked for.
- **Saved looks** in the Studio's **Video** card. **Save this look** keeps the look of a video under a name, and **Use** puts it back. Up to 20, saved to your account.
- **Find someone**, in the Cast tab, for a large cast. Typing part of a name lists only the people whose name, display name or other names hold it, with how many match.
- **All and None over the switches in What the Log shows**, the same as Auto Refine. All turns every kind of line on, and None turns every one off. A line beside them says how many are on.
- **The Studio**, a new tab for keeping a performance as audio or as a video. A preview shows the video with your choices, and can be moved through or played. See [The Studio](docs/studio.md).
  - **The performance**: pick which parts go in, with **All** and **None**, and trim where it starts and ends, typed in seconds or set from the preview with **Start here** and **End here**. Add a pause between parts, leave out the sound effects, keep the volumes as you heard them, and even out the loudness.
  - **Audio**: save one WAV file, or a ZIP with a WAV for each part.
  - **Video**: pick the shape (wide, tall for phones, or square), the font, size and color of the words, how the words show, where they sit, and quotation marks. Pick whether names and pictures show, the shape and size of the pictures, and the color of the names. Pick a dark background, your own color, or your own picture with dim and blur, and how dark the edges are and in what color, or no dark edges. Pick one of nine transitions between lines and how long it takes, the title at the start, the fade at the end, and captions for sounds. Add up to 10 notes for whoever watches, at the top or the bottom, for the whole video, at the start, at the end, or from a time. Notes are saved to your account. **Put the look back** asks first, then puts back the built-in look.
  - **Hide and bleep words**: words you list are covered with a black bar, blur or pixels in the video, and bleeped in the audio. **Add the cast's names** fills the list.
  - **Show names** off leaves names out of the video, its title, and the name of every file saved.
- **Open in the Studio**, on each entry in **Saved audio**, opens an older performance in the Studio from saved audio and your sound library. Nothing is spoken again, found or made, so nothing is spent.

### Changed

- **Saved audio moved to the top of the Studio tab, as a gallery.** It was on the Stage tab. Each saved script is a tile with its name and the name its files are saved under. **More** on a tile renames it, moves it to a folder, or deletes it. **New folder**, **Find a saved script** and **Sort** keep a long list in order. A script you named or put in a folder is kept past the 300 newest.
- **Downloads are all in the Studio tab.** Under **Now playing** on the Stage tab, **Download audio**, **Download this part** and **Make a video** are now one button, **Download or make a video**, which opens the Studio. In **Saved audio**, **Download** is now **Open in the Studio**, which opens the whole performance, with its sounds, in the Studio, where it can be downloaded.
- **Who is voiced, in the floating player, looks like a voice call.** The person speaking has a green ring around their picture and **Speaking** under their name, for as long as their line plays. Someone not voiced has a red microphone on their picture and **Not voiced** under their name. Everyone else shows the kind of part they are. The people in the message come first, in the order they speak, and the rest of the cast is behind **Everyone else**, so a large cast is not one long list.
- **Make a video looks like a story being read.** It opens with the chat's name and fades to black at the end. Each line is large in the middle of the screen, with the words lighting up as they are said. Speech is in quotation marks, with the speaker's picture and name above it, and a sound is a caption in square brackets. The On air light, the stripe and the strip of parts are gone.
- **Videos are 1920 by 1080 at a higher quality.** They were 1280 by 720. A browser that can make MP4, such as a recent Chrome or Safari, now saves MP4, which phones and sharing sites play. Other browsers save WebM.
- **Download audio is a 48 kHz, 24-bit WAV file.** It was 44.1 kHz and 16-bit. It now uses your volumes and evens out the loudness, which the Studio can switch off. Each part fades in and out over 3 thousandths of a second, so two parts never meet with a click.

### Fixed

- **Saved files were dated in UTC.** A file saved in the evening in the Americas was named with the next day. Files are now dated on your own clock.
- **A button tapped on a phone stayed lit.** A phone keeps the hover color on the last thing tapped, so a button such as **Prepare replies ahead** looked on after it was turned off. Hover colors are now only used with a mouse.
- **A player under each message turned itself back on.** Switching it off was not saved to your account, so it came back after a reload or on another device. It now stays off.
- **A saved script and a message could play over each other.** Playing one in **Saved audio** while a message played, or the other way round, played both at once. Now one thing plays at a time: a message, saved script or sample, or the Studio's preview. Starting one stops the others.
- **Play on a saved script could play it twice.** Play said nothing while it read the saved lines, so a second tap started it again, and both played over each other. Play now says **Getting ready** until it plays, and a tap while it gets ready stops it. The saved lines are read four at a time, so an older script with many lines is ready sooner.

---

## 1.7.1

_2026-11-25_

### Fixed

- **The gray name in Display name did not follow the name.** It showed the name as it was when the card opened, so typing a new name left the old one there. It now changes as you type the name.

---

## 1.7.0

_2026-11-25_

### Added

- **A display name for everyone in the cast** on each person's card in the Cast tab. It is the name shown on the Cast tab and in the players, such as a nickname. The Director never sees it, and still finds lines by **Name**. The narrator has one too, while the Director still calls them the Narrator. **A to Z** and **Z to A** sort by the name shown.
- **Pick several people at once** with **Select** on the Cast tab. Put them all in a group, or remove them all after one question. The narrator cannot be picked, since it cannot be removed. See [Picking several people](docs/cast.md#picking-several-people).
- **Colors for each kind of part** in the **Look** card on the Settings tab. Pick your own color for the narrator, characters, personas, NPCs, sounds and voice tags. Each shows on pictures, on the Stage tab and in the players. **Use the built-in color** puts the first one back.

### Changed

- **Gemini style and Fish Audio direction say they are optional.** The hint under each says so, and that a custom voice may not need it, since the voice already carries its sound.
- **The writing guide on GitHub has a part on custom voices.** It says what to leave out of **Gemini style** and **Fish Audio direction** when the voice already does it, and how to check.

### Fixed

- **Erasing a person's name could leave its first letter behind.** The name was saved with every letter typed or erased, so erasing it saved its first letter one step before the box was empty, and that letter came back. Now an erased name stays empty until you type a new one. The card says "No name yet", and the picture circle shows a ? when there is no picture. The Director is not sent a person with no name.

---

## 1.6.3

_2026-11-25_

### Changed

- **Gemini gets each person's style and the line's own note together.** A line the Director gave a note of its own used to replace the person's usual style, so something like an accent was left out of that line. Now the person's style comes first, then the note for the line.
- **Clearer names for the boxes on a person's card.** **How they speak** is now **Acting notes**, **Their usual way of speaking** is now **Gemini style**, and **Voice direction** is now **Fish Audio direction**. The hint under each says who reads it. What you wrote is kept.
- **A clearer writing guide on GitHub.** It says which box is read by what, how to split up a voice description, and gives an example to copy for each engine.

---

## 1.6.2

_2026-11-25_

### Fixed

- **Playing a message could stop with "The backend did not answer in time."** The panel gave up after 150 seconds, while a slow Director could still be working, such as when its first answer failed and it was asked again. The backend now says it is still working every 10 seconds, and the panel waits for as long as it does. If the backend stops answering, the panel says so after a minute. Reported by a Discord user.
- **A script could wait for as long as Lumiverse took to fill in names or list your connections.** Neither had a time limit. Each now has 15 seconds. After that, the names are read as written, and the script goes on. Reported by a Discord user.
- **The line under Nothing playing could be cut off.** It shows two short lines, and some messages were longer. With no chat open, it also said to press the Auto Foley button on a message, which is off by default. It now says to press Play, and every message fits. A longer reason is in the Log in full.
- **Getting started named the Auto Foley button on a message, and left out OmniVoice and Cartesia.** It now says to press Play on the Stage tab, and lists every engine.

---

## 1.6.1

_2026-11-25_

### Fixed

- **A preview did not follow a number until you left its box.** **How strong it is**, for the lit word, **How solid the boxes are**, **How big it is** for the floating player, and every other number box now take effect as you type. The preview changes at once. The number is still held to its range when you leave the box.

---

## 1.6.0

_2026-11-25_

### Added

- **Sort the cast A to Z, Z to A or by voice type.** **Sort the cast**, on the Cast tab under **New group**, lists people by kind, A to Z, Z to A, by voice type, or in your own order. Inside a group, people are sorted the same way. The floating player lists the cast in the same order. See [Sorting and moving people](docs/cast.md#sorting-and-moving-people).

### Changed

- **Sort the cast takes the place of the Sort by kind button.** By kind is its first choice. Dragging someone switches it to **My own order**, and the order you dragged them into is kept when you pick another way to sort.
- **A pressed dropdown keeps its plain edge**, the same as in Auto Retry and Auto Refine. Its border no longer lights up while the list is open.
- **The Mixer's Voices and Sounds volume are sliders again**, so a level can be moved by ear while something plays. The other number settings stay as boxes.
- **The narrator's card says why it cannot be removed.** It reads everything outside quotes, so it would be added back at once. The card says to change **Narration** in the Settings tab to skip it.

---

## 1.5.0

_2026-11-25_

### Added

- **Move people and groups on the Cast tab.** Hold the dots on the left of a person or a group and drag it up or down. On a keyboard, the up and down arrow keys move it one place. **Sort by kind** puts people back in order of kind. The floating player lists the cast in the same order. See [Sorting and moving people](docs/cast.md#sorting-and-moving-people).

### Changed

- **Numbers are typed in boxes**, the same as in Auto Retry and Auto Refine. The Mixer's volumes, the audience's cheer, how solid the boxes are, how strong the lit word is, How sure it must be, and each person's Stability, Similarity, Speed and engine settings were sliders. A number outside the range is changed to the nearest one when you leave the box. The color editor, Zoom when you crop a picture, and the floating player's volume and seek bar keep their sliders.

---

## 1.4.0

_2026-11-25_

### Added

- **Keys to pause and play** in the Settings tab under **Playing**. Off by default. On a keyboard, press the keys to pause a message, and press them again to play it. The keys are Alt+P by default, and you can pick others under **Which keys**. They do nothing while you type in a box. See [Keys to pause and play](docs/settings.md#keys-to-pause-and-play). Suggested by a Discord user.

---

## 1.3.0

_2026-11-25_

### Added

- **OmniVoice, through OpenVox.** An OpenVox TTS connection running OmniVoice can now be used. OmniVoice knows a few small sounds, such as `[laughter]`, `[sigh]` and a questioning hum, and the Director uses them. A tag close to one of them, such as `[gasps]`, is changed to it. See [OmniVoice, through OpenVox](docs/engines.md#omnivoice-through-openvox).
- **Chatterbox Turbo, through OpenVox.** An OpenVox connection running Chatterbox Turbo is used the same as Chatterbox-Turbo.
- **Cartesia Sonic 3.** A Cartesia connection running Sonic 3 or later can now be used. The Director gives a line one feeling from Cartesia's list of 58, such as anxious or sarcastic, which is sent beside the line, and `[laughter]` where someone laughs. Speed goes from 0.6 to 1.5. See [Cartesia](docs/engines.md#cartesia).

---

## 1.2.0

_2026-11-25_

### Added

- **ElevenLabs and Fish Audio through OpenRouter.** An OpenRouter TTS connection running ElevenLabs v3 or v4, such as `elevenlabs/eleven-v4`, or Fish Audio S2.1 or Drama 3, such as `fish-audio/s2.1-pro`, can now be used. Their tags are read the same as on a direct connection. Lumiverse sends OpenRouter only the text, the voice and the speed, so Stability, Similarity, Speed, Language and Fish Audio's own settings are not shown for them. See [Through OpenRouter](docs/engines.md#through-openrouter).

### Fixed

- **A new speaker on Gemini through OpenRouter could get a voice Gemini does not have.** Lumiverse lists the same few OpenAI and Gemini voices for every OpenRouter model, so a new speaker could be given an OpenAI voice. Auto Foley now picks from the model's own voices: Gemini's 30 and ElevenLabs' 21. Fish Audio has no list there, so a Fish Audio voice ID is typed in the Cast tab.

---

## 1.1.0

_2026-11-25_

### Added

- **Colors for the player and the lit word** in the Settings tab. Under **A player under each message**, pick the player's accent, background, and text and icons. Under **Light up words in the chat**, pick the color of the lit word and how strong it is. Each color has its own editor: type a code such as #ff0040, or move the hue, saturation and lightness sliders. **Use the theme's color** goes back to your theme.
- **More vocal sounds for Gemini 3.8**: moan, growl, grunt, hiss, scream, shout, shriek, cheer and phew, from Google's own list.
- **Saved audio** on the Stage tab. It lists every message with a saved script, newest first, with whose script it is, the day and its first line. **Play**, **Download** and **Delete** are on each row. Play and Download use only saved audio, so nothing is spent.
- **A player under each message**, on by default. A message Auto Foley has performed gets a small player under its text, where Lumiverse puts its own. It has Back, Play and Next, and a line you tap to go to any point. It says which part is playing, and plays the saved audio again with nothing spent. It follows your theme: its colors, the message font, and the side and alignment of the message text, centered too.
- **Voice price, per million characters** in the Settings tab. Now playing says how many characters were sent to the voice service for new audio, and with a price set, what it cost. Saved audio adds nothing.
- **Second Director** on the Director tab. When the Director refuses or sends back nothing usable, a second connection you pick is asked. If it fails too, the message is read as written.
- **Saved scripts and saved audio are named on screen.** Now playing says "Saved script" when the Director was not asked again, and how many lines played from saved audio. The floating player adds "saved" to the part number.
- **Input price and Output price, per million tokens**, in the Director tab, the same as in Auto Refine and Auto Retry. Now playing says how many input and output tokens the script used, and with a price set, what it cost. Paste your provider's whole price line if you like.
- **A guide to writing for each voice engine** on GitHub. It says what to write in **How they speak** and the notes for ElevenLabs, Fish Audio, Gemini and Chatterbox, with one example followed through every engine.
- **A Contributing page**, on GitHub, with what to put in a bug report and how to build the debug report.
- **Downloads and videos**, under **Now playing** on the Stage tab. **Download audio** saves the last performance as one WAV file, **Download this part** saves the part playing, and **Make a video** saves a video of the script page with the words lighting up as they are said. Nothing is spent on any of them.
- **Play from the drawer.** Play in Now playing, on the Stage tab, performs the latest reply or your latest message when nothing is playing. The same choice as in the floating player sits under it.
- **Light up words in the chat**, on the Settings tab, on by default. The word being spoken is lit in the message itself, as it is said. Nothing in the message is changed.
- **Type a voice name or ID**, in the Cast tab, for a voice the list does not show, such as one you made or cloned, a Gemini voice name, or a voice file on a Chatterbox server. A name or ID that matches a voice in the list picks that voice.
- **More settings for each engine**, in the Cast tab, under each person's voice. Only the settings their engine takes are shown: language for ElevenLabs, voice direction, temperature, top P and steady loudness for Fish Audio, temperature, language and a usual way of speaking for Gemini, and exaggeration, CFG weight, temperature and seed for Chatterbox. **Back to defaults** clears them.
- **A Chatterbox server, without a Lumiverse connection** in the Settings tab. Auto Foley talks to a Chatterbox-TTS-Server itself, listed as **Chatterbox server (direct)**, so its own settings reach it. **Save and test** says which model it runs and how many voices it has.
- **Speed in each engine's own range**: 0.5 to 2 for Fish Audio and Chatterbox.
- **How they speak says what helps on each engine.** The line under the box changes with the engine the person speaks through.
- **Neutral**, as a voice type in the Cast tab. A voice the provider marks neutral is picked when there is one. The Director sets it for someone new only when the story says they are nonbinary.
- **Main characters and minor ones.** The Director says which a new speaker is, and the Cast tab files a main one as a character and a minor one as an NPC.
- **Crop a cast picture.** After you choose a picture, drag it and zoom so the circle frames the face, then press **Use this**.
- **The Decision model's next two choices.** **What the Decision model answered**, in the Log, now also lists the next two people it considered for each quote, with their chances, so you can see how close the call was.
- **Back to defaults for the mixer.** It sets voices to 100% and sounds to 80%, unmutes both, and turns on **Even out voice levels**.
- **Even out voice levels**, in the Mixer on the Stage tab, on by default. A voice louder than the quietest voice in the message is turned down to match it, by 6 dB at most. The Log says which voice was turned down.
- **Gemini through OpenRouter.** An OpenRouter TTS connection running a Gemini TTS model, such as google/gemini-3.8-flash-tts, can be picked and is used the same as Gemini.
- **TTS connections in Debug info.** It lists the service and model of every TTS connection Lumiverse sent, and whether Auto Foley can use each one. It never lists their names. Reported by a Discord user.

### Changed

- **How big it is, for the floating player, is a number box**, from 28 to 96, the same as in Auto Retry and Auto Refine. A number outside that range is changed to the nearest one when you leave the box.
- **The sampler boxes on the Director tab keep a number in range**, the same as in Auto Refine. A number above or below what a sampler takes is changed to the nearest one it takes when you leave the box, and saved then. An empty box says **Leave to the connection**.
- **Extra thinking tag names** has no example in the box, and its hint reads the same as in Auto Retry and Auto Refine.
- **The README, security policy and privacy page are laid out the same as in Auto Retry and Auto Refine** on GitHub. The security policy says how to report a security problem, and the privacy page says what the extension never does and how to check it.
- **The Debug info box has no ring around it while you type in it**, the same as in Auto Retry.
- **Gemini 2.5 and 3.1 are no longer used.** Google shuts down these TTS models on December 18, 2026. A person who speaks through one is not spoken, and the panel says to pick Gemini 3.8 Flash TTS instead. Their notes, tags and settings are gone.
- **ElevenLabs shows only the settings Eleven v3 and v4 take.** ElevenLabs' docs say v3 takes Stability only, and v4 Stability and Similarity. **Style**, **Speed** and **Speaker boost** are gone for them, and Similarity shows on Eleven v4 only. They did nothing on these models.
- **A message the Director could not direct is saved, read as written.** Before, nothing was saved, so every play asked the Director again and it did not show in Saved audio. Now it plays from saved audio, and **Now playing** and **Saved audio** say "read as written" and why. **Direct again** tries the Director. A script saved with the Director off says so too.
- **A sound with nothing to play no longer pops up a warning.** Without a Freesound or ElevenLabs key, a sound missing from your library warned on every play. It is now said once in the Log, and the message plays on without it.
- **Start here says what to do first, with a button for each step.** **Check my setup** goes to the Settings tab and runs the check, **Open the Cast tab** goes to the cast, and it says to press Play under **Now playing**, since the buttons on messages now start off.
- **No scroll bar at the side of the drawer.** Lumiverse's scroll bar popped up at the side when an open card made the tab longer than the drawer. It is hidden while the Auto Foley tab is open, and the drawer still scrolls. Other tabs keep theirs.
- **Buttons are off by default.** **A button on every message**, **A button in the chat's row of controls** and **In the Extras menu** start off. If you were on the old setting, a notice on every tab says so, with **Take it** and **Keep mine**.
- **Notes for each voice engine** shows the engine in use first and open again. Every other engine has a fold of its own.
- **The floating player's quick switches** flip only when the switch itself is pressed, the same as every other switch.
- **The moving bars** next to the speaker in the floating player are gone.
- **A color for each kind of part.** The narrator is slate, characters violet, you teal, NPCs pink, sounds amber and voice tags blue, on the pictures, the marks for each part and the tags in Now playing. The colors are the same in every theme.
- **Warnings that fit the engine.** The Director tab says when Big moments do nothing on the engine in use, and when an engine cannot sing.
- **A new look for the players.** The floating player and **Now playing** on the Stage tab show the line like a page of a script, with a line on its left side in the color of whoever is speaking. An **On air** light shows red while a message plays and amber while it is paused. A thin striped band runs along the top of each player.
- **Groups have an editor.** **New group** and **Edit** open it, with the group's name and a switch for each person in the cast, so you can pick everyone in a group in one place. **Save** keeps it and **Cancel** changes nothing. **Edit** takes the place of **Rename**.
- **Scripts.** The panel calls what the Director makes from a message its script, such as **Kept audio and scripts** in **Start again**. While a message gets ready, the status says "Getting the script", and "The Director is writing the script" only once the Director is asked. A message played from its kept script never says the Director is writing. **Now playing** and the floating player name what plays as a script, such as "Tamsin’s script".
- **The Director's built-in prompt** says what each kind of person in the cast is, and to mark a big moment only while **Big moments** is on. If you use a prompt of your own, a notice says the built-in one has changed.
- **Clearer explanations on GitHub.** The engines page says how Auto Foley works with proxies, and the cast page says how much each box holds and why.
- **Fish Audio tags are repeated for each sentence.** Fish Audio reads a tag for how the words are said best at the start of the sentence it is for. On a line of several sentences, that tag now goes again at the start of each sentence that has none of its own, so the last sentence is said the same way as the first. Sounds and pauses are not repeated.

### Fixed

- **The Cast tab could blink on a phone.** Opening or closing a person could draw the whole tab blank for a moment. Rows now open and close the same way as in Auto Retry and Auto Refine.
- **The floating player could open from beside the round button.** When the player had to move to fit on the screen, the circle it grows from started where the card was first placed, not on the button. It now starts on the button.
- **A line Gemini sent back with no audio waited 15 seconds or more.** Gemini's preview models now and then answer with no audio, and the line was waited out as if the service were busy. It is asked for again after a moment, and the Log says so.
- **A new person's lines could be made again on the next play, in two voices.** Lines are made ahead, several at once. Two lines of someone new each picked a voice, so the lines had different voices, and a line spoken before the person joined the cast used the connection's voice. On the next play, those lines did not match and were made, and paid for, again. Now one voice is picked for each new person, and every line waits for it.
- **The Director's tokens were counted with the tokenizer of your main connection.** When the provider sends no count, Lumiverse counts them, and it now counts for the Director's own model. Auto Refine does the same.
- **Stop did not stop the Director.** Pressed while the script was being written, Stop only stopped the panel waiting. The Director's request went on, and could be asked again. Stop now cancels the request in Lumiverse, and nothing more is asked or kept for that message.
- **Reduce motion could stop another extension's motion.** It matched any part of the page whose name held af- inside a word, such as leaf-. It now matches only Auto Foley's own parts.
- **The notice that a built-in text changed could run off the side of a phone.** Its button now sits under the words, inside the notice.
- **"You have no TTS connection Auto Foley can use" did not say what it found.** It now says whether Lumiverse found no TTS connection on your account, or names the ones it found and their service. It also tells you that a key added under the LLM tab is not a TTS connection. Reported by a Discord user.
- **Other accounts saw no connections to pick, with no reason given.** Lumiverse refuses an extension installed as Personal for every account but the one that installed it. The panel now says so, and that it has to be installed as Operator, under Extensions, for every account to use it. Reported by a Discord user.
- **Sounds made with Both warned on every engine but ElevenLabs.** Both plays every sound as an effect on those engines, so only In the voice warns now.
- **A new speaker on Gemini got a voice of any gender.** Gemini lists its voices as masculine and feminine, which did not match. Every way a provider writes gender is understood now.
- **Only minor characters got a voice picked for them.** Anyone new but the narrator gets one now. The pick also matches words in how they sound, such as gravelly or young, to each voice's own description.
- **Now playing lost its place after you came back to the Lumiverse tab.** It now picks up from where the audio really is.
- **A message button could perform the wrong message.** After a delete, Lumiverse can show another message in the same row, and the button there still performed the message that was deleted, with its kept audio. A button now performs the message its row shows when it is pressed.
- **Play could bring back a deleted message.** A message deleted while it plays stops, and its script is not played again.
- **The floating player cut off the line being spoken.** The whole line shows now, up to eight lines, and a longer one scrolls inside its box.
- **The open floating player sometimes would not drag on a phone.** Its top bar now takes the drag instead of the page scrolling.
- **Switching tabs moved the drawer back up.** It now stays exactly where you scrolled it.
- **A new group raised a phone's keyboard by itself.** Its name box was selected as soon as it appeared. Nothing is selected now until you tap a box.
- **Copying Debug info could raise a phone's keyboard.** When the browser did not allow the usual way to copy, the box on screen was selected to copy it. A hidden box that cannot be typed in is used instead.
- **Opening the floating player from low on the screen moved it to the top.** The player now opens upward from the button when the button is low, and to the left when it is on the right. Closing it puts the button back where it was. If you drag the open player, the button stays where you dragged it.
- **The settings under Let it think first and Pattern behind the panel appeared in one step.** **How much thinking** and **How solid the boxes are** now open and close smoothly, the same as the settings under a switch.
- **Playing a message again could direct it again and make its audio again.** A script was kept under the settings and the cast as they were, so the script was not found once the cast or a setting changed, or after an update. A script is now found by the message itself: which one, which swipe, its words and the engine. A message is directed once, and Play uses its kept script until its words change. **Direct again** directs it with your settings as they are now. Scripts kept before this are found too. The last 300 scripts are kept, up from 40.
- **{{user}} and {{char}} were read aloud as written.** A message that holds Lumiverse's name macros is now filled in the same way the chat shows it, before the Director reads it, so the voice says the names.
- **Switching tabs flickered.** The highlight faded from one tab to the next, so for a moment two tabs looked picked. The tab you press is now marked at once.
- **The seconds count could put its "s" on a line of its own.**
- **How they speak cut off anything after 300 characters, with no warning.** It now holds up to 1000 characters, and a count under the box shows how many are used. The box stops taking text at the limit, so what you see is what is saved. **Voice direction** and **Their usual way of speaking** have a count too, up to 300 characters.

---

## 1.0.0

_2026-11-21_

First release.

---

[Back to the README](README.md)
