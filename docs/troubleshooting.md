# When something goes wrong

Use this page when Auto Foley does not play, or plays in a way you did not expect. It lists what to check in order. For short answers, see [Questions people ask](questions.md) first.

## Start here

Three things on the panel tell you the most:

1. **The Log** on the Stage tab. Anything that went wrong has a line that says why. See [The Log](stage.md#the-log).
2. **Check my setup** on the Settings tab. It says what is ready and what is missing: the chat, the TTS connection and its voices, the Director, the Decision model and the sound keys. It speaks nothing, so it costs nothing.
3. **The notice at the top of a tab.** A permission you refused is named there, with what it stops. See [The permissions it asks for](privacy.md#the-permissions-it-asks-for).

## Nothing plays

Check these in order. Stop at the first one that is wrong.

1. **Auto Foley is on.** It is the first switch on the Settings tab.
2. **It is on in this chat.** When a chat is switched off, the label at the top of the panel says **Off here**, and the **This chat** row has a **Turn on here** button. See [Turning it off in one chat](settings.md#turning-it-off-in-one-chat).
3. **A TTS connection is picked, and its model acts.** A model that cannot act out tags is not used. The panel says so where you pick the connection, and names a model to pick. See [What each engine can do](engines.md#what-each-engine-can-do).
4. **The connection works in Lumiverse.** The voice key is saved on the TTS connection in Lumiverse, not in Auto Foley. If **Check my setup** says no voices came back, check that connection in Lumiverse.
5. **Autoplay is on, if you want replies to play by themselves.** **Autoplay new replies** is off by default. Without it, press **Play** on the Stage tab, or the button on a message. See [Playing on its own](settings.md#playing-on-its-own).
6. **The page has been tapped once.** Your browser blocks sound until you tap the page. The Stage tab says when it is waiting for this. Press **Play** to start.
7. **Check whether the reply was skipped.** The Log says when a reply is not played, and why. The usual reasons:
   - You moved to another chat before it played.
   - Another tab or device played it. Press **Play** to hear it here. It uses the saved audio.
   - Auto Retry was retrying it. The reply it gets back plays instead.
8. **Check whether your voice service hit a limit.** For a limit per minute, Auto Foley waits and asks again. For a limit per day, it does not wait. Gemini's resets at midnight Pacific time. See [When a service says a limit was reached](engines.md#when-a-service-says-a-limit-was-reached).

## It plays, but not as expected

**Every reply is read twice.**

Lumiverse's own **Auto-play responses** is on as well. Turn it off on Lumiverse's Voice settings tab. **Check my setup** warns about this.

**One person's lines fail, and everyone else is heard.**

Their voice may have been deleted on the voice service's website. Look for a warning on their card on the Cast tab, or press **Check my setup** on the Settings tab. Then pick another voice for them. See [When a voice is deleted](cast.md#when-a-voice-is-deleted).

**A line is read with no acting.**

It is read as written when the Director could not be used. The Log says which of these it was:

- **Use the Director** is off, on the Director tab.
- The **Generation** permission is refused, which turns the Director off.
- The Director took longer than **Give up waiting after**. See [How long it waits](director.md#how-long-it-waits).
- The Director refused, and so did the **Second Director**, if you set one. See [When the Director refuses](director.md#when-the-director-refuses).
- The Director changed the words of one line, or left it out. Only that line is read as written, and the Stage tab says why under it while it plays.

**It reads things that are not the story.**

Presets, cards and extensions can have the model write more than the story into each reply, such as a tracker, stats or buttons. Check these in order:

1. **A block inside a tag of its own**, such as `<story_state>` … `</story_state>`. Most are left out while **Leave out trackers and status blocks** is on. See [Plain tags that hold a tracker](settings.md#plain-tags-that-hold-a-tracker). If yours is still read, add the tag's name under **Extra thinking tag names** on the Settings tab. Only the tag around the whole block is needed, not the tags inside it. To find the name, open the message's edit box in Lumiverse and look at the first tag of the tracker, such as `<story_state>`. Type the name without the brackets. The preset's own prompt names the tag too.
2. **A block whose tag name has a dash or a colon, or a block in double square brackets**, such as `<path-pick>` or `[[ledger:room]]`. These are never read, so nothing needs to be done.
3. **Tracker lines that are not in a tag**, such as `Mood: Tense` or `📍 The east dock`. **Leave out trackers and status blocks** on the Settings tab leaves out the common shapes. Add a pattern of your own in the box under it for the rest. See [Trackers and status blocks](settings.md#trackers-and-status-blocks).
4. **A box drawn with HTML in the middle of the story**, such as a note or a letter. Its words are read, since it is part of the scene. **Text in boxes** on the Settings tab can skip every box, or read it in a character's own voice. To leave out only one kind of box, add a pattern for it under **Leave out trackers and status blocks**. See [Text in boxes](settings.md#text-in-boxes).

**Something else sounds wrong.**

A tag read out loud, the wrong person speaking, a voice that changes between paragraphs, and other single problems each have a short answer. See [Questions people ask](questions.md#voices-and-engines). For sound effects, see [When a sound does not play](sounds.md#when-a-sound-does-not-play).

## Still stuck?

Make a report with **Debug info**, then ask in the Auto Foley post on Discord or open an issue. See [Still stuck?](questions.md#still-stuck).

---

[Back to the README](../README.md)
