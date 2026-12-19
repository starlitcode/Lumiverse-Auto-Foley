# For other extensions

Another Lumiverse extension can ask Auto Foley to read its text aloud. The text is read the way a reply is: with the Director, your cast's voices, sounds, music and Auto Foley's own player. This page is for people who make extensions, and for anyone who wants to know what this setting does.

## In short

- Another extension sends Auto Foley some text, with an event on the page.
- Auto Foley reads it with your voices, and says when it starts, when it ends and when it cannot read it.
- Nothing is read or pressed inside the other extension's part of the page. The text comes in the event.
- It is on by default. **Read for other extensions** in the **Playing** card on the Settings tab turns it off.
- The voice service and the Director are paid for the same way as for a reply. See [What costs money](costs.md).
- Keep Lumiverse's own TTS as the fallback. See [Keep Lumiverse's TTS as the fallback](#keep-lumiverses-tts-as-the-fallback).

## What to expect

- Auto Foley plays the text in its own player: the floating player and the **Stage** tab. Your extension does not get the audio. It gets events that say when the reading starts and ends.
- The reader's own setup is used: their TTS connection, their cast and voices, the Director, and the **Reading messages** settings. Your extension does not pick a voice.
- One reading at a time. A new request stops the one before it.
- The reader pays their voice service and their Director model for each reading, the same as for a reply. Auto Foley itself is free and charges nothing.
- The event names and fields on this page stay as they are. If one ever has to change, the change is written in Auto Foley's changelog first.

## The setting

**Read for other extensions** is on the **Settings** tab, in the **Playing** card.

- **On** (the default): another extension can ask Auto Foley to read. It plays here, in the player and the floating player.
- **Off**: Auto Foley says no to every request, and says why.

Each request is written in the Log, with the name the other extension gave itself, such as "Lantern Notes asked Auto Foley to read 30 characters."

## Steps, for an extension

1. Send `auto-foley:ping`. Auto Foley answers with `auto-foley:status`. If no answer comes, Auto Foley is not installed or not loaded yet, so use Lumiverse's own TTS.
2. Send `auto-foley:read` with an id and the text.
3. Listen for `auto-foley:started`, `auto-foley:finished` and `auto-foley:failed`. Each one carries the id you sent.
4. To stop a reading, send `auto-foley:stop` with its id.

Auto Foley also sends `auto-foley:status` when it loads, when **Auto Foley is on** or **Read for other extensions** is changed, and when it is unloaded.

## For the people who use your extension

Tell your users what they need for your extension to read with Auto Foley:

1. Install Auto Foley in Lumiverse.
2. In Auto Foley's **Settings** tab, pick a **TTS connection**.
3. Check that **Read for other extensions** is on, in the **Playing** card. It is on by default.
4. Check that the person who speaks is in Auto Foley's cast, on the **Cast** tab. Their **Name**, or a name in **Also called**, has to be the name your extension sends. Capital letters do not matter.
5. Give that person a voice on their cast card. Someone with no voice gets one of the connection's voices the first time they speak.

If any of these is missing, Auto Foley says why in `auto-foley:failed`, or reads the text with the narrator's voice. Showing the `why` to your users tells them what to fix.

## Keep Lumiverse's TTS as the fallback

Do not make Auto Foley the only way your extension can read aloud. Use Lumiverse's own TTS when Auto Foley cannot read:

- No `auto-foley:status` comes after a ping, within a second or two. Auto Foley is not installed, or not loaded yet.
- `auto-foley:status` says `on: false`. Auto Foley is off, or **Read for other extensions** is off.
- `auto-foley:failed` comes back for a request.

Auto Foley is made and kept up by one person. It may stop being updated one day, and a change to Lumiverse can stop it from working. With Lumiverse's TTS as the fallback, your extension keeps reading either way.

A setting in your extension, such as **Read aloud with: Auto Foley, or Lumiverse's TTS**, lets your users choose.

## What each event holds

All of them are `CustomEvent`s on `window`. What they hold is in `detail`.

**Sent to Auto Foley**

| Event | Fields |
|---|---|
| `auto-foley:read` | `id` (required, a string or a number), `text` (required), `from` (your extension's name, shown in the Log), `speaker` (optional, the name of who says it), `chatId` (optional, the chat it belongs to; the open chat if left out) |
| `auto-foley:stop` | `id` (optional; with no id, whatever request is reading stops) |
| `auto-foley:ping` | nothing |

**Sent by Auto Foley**

| Event | Fields |
|---|---|
| `auto-foley:status` | `version`, `on` (true when it would read a request now) |
| `auto-foley:started` | `id` |
| `auto-foley:finished` | `id`, `stopped` (true when it ended before the last part), `why` (when there is a reason, such as a voice service limit) |
| `auto-foley:failed` | `id`, `why` (in plain words, such as "Auto Foley is off.") |

## What happens to the text

- The text is read the same way a reply is. The settings on the **Reading messages** card decide what is read, such as narration, quoted text and text in boxes.
- With the Director on, the Director marks how each line is said and adds sounds. With it off, the text is read as written.
- `speaker` is used only when someone in your cast has that **Name**, or has it in **Also called**, in any case. The **Display name** is not used. A reader whose cast card says "Mira Vance" while the other extension sends "Mira" can add "Mira" to **Also called**.
  - The person who wrote a reply joins the cast the first time one of their messages is performed, so the chat's own characters are usually there already.
  - With a match, quoted speech with no other speaker is theirs, as quoted speech in a reply is said by whoever wrote the reply. A name that is not in the cast is left out, so a request never adds a person to the cast by that name. People the Director finds in the text are added, the same as from a reply.
- A new request stops what is playing, the same as pressing Play on another message. Play on a message stops a request in the same way, and the request is told it was stopped.
- A request is not saved to a message, and its script is not kept. The same text asked for twice is directed twice. Unless **Keep saved audio** is set to **Do not keep it**, lines whose audio is already kept play from that audio, so they are not paid for again.
- It is read only while Auto Foley is on, and not in a chat switched off with **Turn off here**.

## An example

An extension called Lantern Notes reads a note aloud. Its maker adds this to it:

```js
const id = "note-" + Date.now();
let foley = false;
window.addEventListener("auto-foley:status", (e) => (foley = !!e.detail.on));
window.addEventListener("auto-foley:finished", (e) => {
  if (e.detail.id === id) console.log(e.detail.stopped ? "Stopped." : "Done.");
});
window.addEventListener("auto-foley:failed", (e) => {
  if (e.detail.id === id) console.log("Auto Foley said no: " + e.detail.why);
});
window.dispatchEvent(new CustomEvent("auto-foley:ping"));

// Later, when the reader presses Read aloud in Lantern Notes:
if (foley) {
  window.dispatchEvent(
    new CustomEvent("auto-foley:read", {
      detail: { id, from: "Lantern Notes", speaker: "Pell", text: '"Meet me at the east gate," the note says.' },
    }),
  );
}
```

What happens:

1. Auto Foley answers the ping with `auto-foley:status`, `on: true`, so Lantern Notes knows it can ask.
2. The reader presses **Read aloud**. Lantern Notes sends the note.
3. Pell is in the reader's cast, so Auto Foley passes the name on. The Log says "Lantern Notes asked Auto Foley to read 42 characters."
4. Auto Foley reads "Meet me at the east gate," in Pell's voice and "the note says." in the narrator's voice. With the Director on, the Director first marks how each line is said. Lantern Notes hears `auto-foley:started` when the reading starts.
5. The reading ends, and Lantern Notes hears `auto-foley:finished` with `stopped: false`.

If the reader had turned **Read for other extensions** off, Lantern Notes would hear `auto-foley:failed` with "Reading for other extensions is turned off in Auto Foley." and could use Lumiverse's own TTS instead.

## Limits

- Any extension on the page can send a request, and the name in `from` is the one it gives itself. Auto Foley cannot check which extension sent it.
- Requests are not queued. Each new one replaces the one before.
- A request belongs to no message, so it has no player under a message. It plays in the floating player and on the **Stage** tab.
