# The Stage tab

The Stage tab shows the message being performed. This page also covers the players and the lit words you see while a message plays. Their switches are on the [Settings tab](settings.md).

## What is on it

- **Start here**: the first steps, with a button for each one that happens on another tab. **Got it** hides it.
- **Now playing**: **Play** performs the latest reply. **Latest reply** and **My latest message** choose which one. It shows each part as it plays. When a message starts, the first line fades in where the hint was. After the last line, it fades out and the hint comes back. See [Playing a message again](#playing-a-message-again) and [Downloads and videos](#downloads-and-videos).
- **Mixer**: how loud the voices, the sounds and the music are, apart from each other, and how fast the voices play. **Music** shows while [Scene music](music.md) is on, and **Background** while [Background sound](background-sound.md) is on. See [Even out voice levels](#even-out-voice-levels) and [Voice speed](#voice-speed).
  - A part is muted by its **Mute** button or by a volume of 0. While it is muted, its volume slider is gray and locked, here and in the floating player.
  - **Unmute** brings it back. Muted with the button, it keeps its volume. Dragged to 0, it comes back at the volume it had before.
  - **Mute** is for this page only. A volume of 0 is saved like any other volume.
  - While **Add sounds** is off on the Director tab, no sounds are played, so the **Sounds** volume and its **Mute** are gray and locked.
- **Log**: what happened, newest last. See [The Log](#the-log).

## The buttons of every player

Every player in Auto Foley has the same buttons, in the same order:

- **Back one part** (⏮) goes to the start of the part playing. Within the first second and a half of a part, it goes to the part before.
- **Play** (▶) plays. While it plays, the same button shows **Pause** (⏸). Pause keeps the place, and Play goes on from there.
- **Next part** (⏭) goes to the next part.
- **Stop** (■) stops and goes back to the start. Play then starts from the first part.

A part is one line or one sound. The players are:

- **Now playing** on the Stage tab, and [the floating player](#the-floating-player).
- [The player under a message](#the-player-under-a-message).
- **Saved audio** in the Studio. A part there is one spoken line. See [Saved audio](studio.md#saved-audio).
- The preview in the Studio, and its full screen view. A part there is one line or sound caption of the video. See [Video](studio.md#video).

Back one part, Next part and Stop show their symbols only. Their names are in the hover text on a computer, and are read by screen readers.

## Playing a message again

Unless **Keep saved audio**, in the Settings tab, is set to **Do not keep it**:

- Each spoken line is kept in your account, with the message's script: the lines, who says each one, and the tags and sounds the Director added.
- Going back to a chat later, even after closing Lumiverse, and pressing the button plays the kept lines. Nothing is spent on them, and the Log says how many were kept.
- A message is directed once. After that, Play uses its kept script until the message's words change, even after you change a setting, update Auto Foley or restart Lumiverse.
- A setting that changes which words are read is the exception. Examples are a tag name added under **Extra thinking tag names**, or a pattern added to leave a tracker out. The next time the message plays, it is directed again, once, and the Log says why.
- To direct a message again with your new settings, press **Direct again** on the Stage tab.
- When the Director cannot direct a message, such as when its connection does not answer, the message is read as written, and that is saved too. **Now playing** and **Saved audio** say "read as written", so you can tell it from one the Director wrote. It plays from saved audio after that, and **Direct again** tries the Director.
- With the Director off, a message is read as written and saved the same way. Turn the Director on and press **Direct again** to direct it.
- **Now playing** says when it uses what was saved: "Saved script. The Director was not asked again." and how many lines played from saved audio. The floating player adds "saved" to the part number.
- A line is made again only when something about it changed, such as the voice, the model or the words.
- The last 300 scripts are kept, and every one you named or put in a folder. Past that, the oldest are deleted first.
- **Up to 100 MB** is the default. When the total passes it, the oldest lines are deleted first.
- **Clear saved audio**, under it, deletes them all with their entries in **Saved audio**. It asks first, and says how many entries go.
- **Saved samples**, under that, lists what **Hear a sample** kept and deletes one at a time. See [Deleting one sample](cast.md#deleting-one-sample).

## Downloads and videos

Everything to keep what you heard is in the Studio: downloading the audio, a part, or a video. **Open the Studio**, on the drawer's **Studio** tab, opens it. **Download or make a video**, under **Now playing**, takes you to that tab, where **Download audio** and **Make a video** work in one tap without opening the Studio. For an older message, press **Open in the Studio** on it under [Saved audio](studio.md#saved-audio) in the Studio. See [The Studio](studio.md).

For a file in one tap, **Quick shortcuts** on the **Studio** tab has **Download audio** and **Make a video**, with your current look. See [Quick shortcuts](studio.md#quick-shortcuts).

## Even out voice levels

Voices from different providers, or different voices on one provider, can be louder or quieter than each other. **Even out voice levels**, in the **Mixer** on the Stage tab, is on by default.

1. Each voice clip is measured while someone speaks. Silence is not counted.
2. Each voice keeps the average of its last six clips, for as long as the page is open.
3. A voice louder than the quietest voice in the message is turned down to match it, by 6 decibels at most. A decibel is a step of loudness.
4. The Log says which voice was turned down, and by how much.

A quiet voice is never turned up, since the browser cannot play a clip louder than it is. Sounds and the cheer are not changed. A clip is measured once it is made, which is usually before it plays. A clip that is not measured yet plays as it is.

## Voice speed

**Voice speed**, in the **Mixer** on the Stage tab, is how fast the voices play.

- Type a number from 0.5 to 2. 1 is the speed the voice service made. 1.5 is half again as fast.
- The pitch stays the same, so a faster voice does not sound higher.
- A new speed reaches the voice playing at once.
- It works with every engine, including those with no speed of their own, such as Gemini and ElevenLabs v3 and v4.
- Sound effects, the cheer and the music keep their own speed.
- Downloads and videos from the Studio are made at the speed the voice service made.

**Speed** on a person in the Cast tab is different: it asks the voice service to make that person's voice faster or slower, on engines that have one. The two work together.

## The Log

The Log on the Stage tab says what happened, newest last. Anything that went wrong says why.

- **Show in the Log**, under it, has a switch for each kind of line: playing, what the Director did, voices given and people added, sounds made, settings, and problems. Every kind is shown by default.
- **All** turns every one of those switches on, and **None** turns every one off. The line beside them says how many are on.
- **Copy** copies every line, shown or not. **Clear the log** empties it.
- A new line fades in and slides into place. A line that goes fades out while its space closes. Reduce motion turns this off.

## The player under a message

**A player under each message**, in the Settings tab, is on by default.

- A message Auto Foley has performed gets a small player under its text.
- It plays the saved script and saved audio, so playing it again spends nothing.
- While it plays, its line fills to show how far through the message it is, and its words say **Auto Foley**. **Pause** pauses it, and **Play** goes on from the same place.
- **Back one part** and **Next part** move one part back or on while the message plays.
- **Stop** stops the message. While the Director writes the script, Stop cancels it, and Play waits until there is something to play. See [The buttons of every player](#the-buttons-of-every-player).
- Tap the line to go to that point of the message. In the part playing, it goes to that point in the audio.
- Hold the line and move along it to choose a point. A round knob shows where you are, and the message goes there when you let go. On a computer, the knob also shows where the message is while the mouse is over the line.
- A reply Lumiverse is still writing has no words yet. If you press its button, its player says **Plays when done**, and the reply plays once it is finished.
  - Press the button again, or **Stop**, to cancel it. The player closes.
  - A reply stopped before it is done is not played.
- To download a message's saved audio, or make a video of it, use **Open in the Studio** in **Saved audio**.
- It sits where Lumiverse puts its own audio player. It takes the side padding of the message text, and it is centered or to the right when your theme puts the text there.
- It uses your theme's colors and the message's font, unless you pick colors of your own. See [Colors](settings.md#colors).
- It shows only on messages that have saved audio, so a new chat has none.
- Lumiverse's own player is only used with **Save the performance to the message** on. It is off by default, and Auto Foley's player does the same job.

## The floating player

Turn on **A floating player** in the Settings tab, under **Look**. A round button with the Auto Foley symbol sits over the chat.

- **Tap** it to open the player. It opens out of the button, and the arrow at the top closes it back into it.
- **Drag** it to move it.
- **Press and hold** it, or right click it, for the menu. A ring fills round the edge while you hold. When it closes, the menu opens.

The button takes your theme's accent color while a message plays. While the Director works on a message, a ring also grows out of its edge and fades, until it is done.

The menu is in groups, with a line between them:

1. **Open the player**, **Open the Auto Foley tab** and **Open the Studio**.
2. **Perform the latest reply** and **Perform my latest message**. While something plays: **Pause** or **Go on playing**, and **Stop**.
3. **Turn off in this chat**, or **Turn on in this chat** in a chat you switched off. It shows while a chat is open. See [Turning it off in one chat](settings.md#turning-it-off-in-one-chat).
4. **Hide the floating player**.

**More**, at the top of the player, opens the same menu.

In the player:

- **The top** shows the chat.
- **Now playing** shows who is speaking, with their picture or first letter, and which part is playing.
- **On air**, beside it, lights red while a message plays and amber while it is paused. It is dim the rest of the time. The **Now playing** card on the Stage tab has the same light.
- **The box under it** shows the line being spoken, or the sound playing, like a page of a script. The word being spoken is lit, as in the chat, while **Light up spoken words** is on. A long line scrolls inside the box to keep the lit word in sight. The first line fades in when a message starts, and the last one fades out when it ends. The line on its left side has the color of whoever is speaking: slate for the narrator, violet for characters, teal for you, pink for NPCs, and amber for sounds.
- **The buttons**: **Prepare replies ahead** on the left, a switch that lights up while it is on, then back one part, Play or Pause, the next part, and **Stop** on the right. Turning it on also prepares the latest reply at once.
- **The bar** under them moves through the part playing. Drag it to go back or forward in that part.
- **The strip** has a mark for each part of the message: lines, sounds and the cheer. Tap a mark to go to that part.
- **Latest reply** and **My latest message** choose what Play performs when nothing is playing.
  - A reply still being written has no words yet, so the latest one with words in it is played.
- A line divides these from the options under them.
- **Voices** and **Sounds** set the two volumes, and **Music** while Scene music is on. Each has its own **Mute**, the same one as in the Mixer.
- **Autoplay**, **Add sounds**, **Narrator** and **Applause** turn those settings on or off. **Add sounds** is the same switch as on the Director tab.
- **Who is voiced** lists the people in the chat on screen, like the people in a voice call:
  - The people in the message come first in the order they speak. The rest of the people found in this chat are listed under them. When there are more than three, they are behind **Everyone else in this chat**, with how many there are.
  - When the list will not fit below the player, the player first moves up to make room, then the list opens. It stays there when the list closes.
  - Only people found in the chat on screen are listed. The cast of another story is left out, so a large cast does not fill the player. A person is found in the chat when:
    - they are one of the chat's characters, or a member of a group chat, even before anyone wrote;
    - they wrote one of its last 200 messages;
    - its latest messages say they speak, such as "Hold the lamp," Tamsin said, or name someone in the cast;
    - they speak in a reply already read in this chat.
  - Someone found who is not in the cast yet is listed with **Not in the cast yet** under their name. They join the cast the first time a reply is read. Their microphone adds them to the cast now, with **Do not voice** on.
  - With no message yet, everyone found in this chat is listed.
  - When nobody was found, a line says so, and nobody is listed. The same happens with no chat open, or when the chat cannot be read. The Cast tab always has everyone.
  - A temporary chat has no character or persona. Its replies come from a stand-in called Assistant, so nobody from it is offered for the cast.
  - The person speaking has a green ring around their picture, and **Speaking** under their name. The ring fades in and stays for the whole line. It goes while the message is paused.
  - Someone not voiced has a dimmed picture with a red microphone on it, and **Not voiced** under their name.
  - Everyone else has nothing extra, and the kind of part they are under their name.
  - The microphone beside a name is the same as **Do not voice** in the Cast tab.
  - The green and red are your theme's own colors for good and bad.
- Where it sits, and whether it is open, are kept in this browser. With reduce motion on, it opens and closes at once, and no ring is drawn.

## Lit words

**Light up spoken words**, in the Settings tab, is on by default.

- The word being spoken is lit in the message itself, as it is said, and in the line in [the floating player](#the-floating-player).
- The timing comes from the audio itself. Each line's audio is read for its syllables. A vowel is a peak in how loud the voice is, and the sounds between two vowels are a dip.
- Each word takes about as many syllables as it has, in order. It also takes about its share of the time, by its number of letters, so a long word gets more time than a short one. A word said slowly or held keeps the next word dark until it ends. A breath or a soft sound in a pause is not a syllable.
- A voice pauses at a full stop, and often at a comma. A pause there moves the next word to where the voice starts again. A pause in the middle of a phrase or of a word counts against that fit.
- A laugh, a sigh or another sound the voice makes from a tag can go on for any number of syllables. Its syllables are not counted, and the pause before and after it counts as a comma's. So the word after a laugh starts when the voice starts again.
- When the syllables found do not fit the words at all, such as for a held note, the words are spread over the time the voice sounds instead. Each full stop or comma is then paired with a pause where the words around it fit, at a believable speed. A longer pause counts more, so a short sentence said fast, such as "She nodded.", still gets its own pause.
- Each line's audio is read before its first word is lit.
- Some devices update the audio's timer only a few times a second. Between those updates, Auto Foley counts the time itself, so the words still light one at a time. A lit word does not go dark again while its line plays.
- The browser's clock for the audio already allows for the delay of the phone or of Bluetooth headphones. Each word is lit when you hear it.
- Nothing in the message is changed.
- Some older browsers cannot light words in the message. The audio still plays, and the floating player still lights them.

### The last word of a line

The last word of a line stays lit for about half a second before the next line shows in **Now playing**. The next line's sound starts on time. Its box shows a moment later, with any word already said lit. A sound or the cheer of the audience that comes next shows at once.

### Light words later on this device

**Light words later on this device (milliseconds)** is on the Settings tab, just below **Light up spoken words**. It is 0 by default, and goes up to 1000.

- Raise it when every lit word runs a little ahead of the voice. Some phones play their sound later than the browser says.
- Try 250 first. Then go up or down by 50 until the lit word matches the voice.
- It is kept in this browser only, so a phone and a computer can each have their own.
- A line stays on the Stage tab for that time longer after its sound ends, so its last word lights too.
- It moves the lit words on the Stage tab, in the chat and in the floating player. The sound, the bar that fills as a line plays, and videos you make are not changed.

### Follow the spoken word

**Follow the spoken word** sits under **Light up spoken words**, and shows only while that is on. It is off by default.

1. Turn it on in the Settings tab.
2. Play a message. When the lit word is near the top or the bottom of the chat, or out of sight, the chat scrolls so the word is a third of the way down.
3. Scroll the chat by hand, with the mouse wheel, your finger, the chat's scroll bar or a key such as Page Down. The chat then stays where you put it until the next message plays.

- The chat scrolls smoothly. With **Reduce motion** on, from the panel or the device, it jumps instead.
- Only the box the chat scrolls in moves. Nothing inside another extension's part of the page is scrolled.

---

[Back to the README](../README.md)
