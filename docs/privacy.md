# Privacy

## In short

- Your messages are sent to the Director's connection and, when it is on, to your Decision connection. Both are connections you set up in Lumiverse.
- Spoken lines go to your TTS engine through your TTS connection in Lumiverse. With **Chatterbox server (direct)**, they go to the server address you gave, through Lumiverse's CORS proxy. The CORS proxy is the Lumiverse feature that lets an extension reach a server outside Lumiverse.
- The key words of a sound description go to Freesound when a new sound is searched for. A description goes to ElevenLabs only when a new sound is made there.
- Your settings, cast and sound library are kept in Lumiverse, under your account. Unless **Keep saved audio** is set to **Do not keep it**, so are the lines it spoke and the scripts.

## What is sent, and where

| What | Where it goes | When |
| --- | --- | --- |
| The message, split into lines, and your cast with its notes | The Director's connection | Each message performed or prepared, while the Director is on |
| The same as the Director gets | Your **Second Director**'s connection | Only when the Director refuses or sends back nothing usable, while **Second Director** is on |
| The message lines, and up to 12 cast names with the start of their notes | Your Decision connection | Each message, while the Decision model is on |
| Each line, with the tags its engine reads, a note on how it is said for Gemini, and a feeling for Cartesia | Your TTS engine, through your Lumiverse TTS connection | Each line spoken |
| Text another extension asks Auto Foley to read, split into lines, with your cast | The same places as a message's lines: the Director, the Decision model and your TTS engine | Each request, with **Read for other extensions** on. See [For other extensions](for-extensions.md) |
| A person's **Sample line**, or the built-in one, with the tags its engine reads, and their Gemini style on Gemini | The same place as a spoken line of theirs | Each press of **Hear a sample** on the Cast tab |
| Each line, with its tags, voice and settings | Your Chatterbox server, at the address you gave, through Lumiverse's CORS proxy | Each line spoken, with **Chatterbox server (direct)** picked |
| A request for the server's model and voices | Your Chatterbox server | When you press **Save and test** for it |
| The IDs of voices in your Fish Audio list, with no key | `api.fish.audio`, through Lumiverse's CORS proxy | When the list of voices is read, for the voices' tags, such as female, calm or young |
| The ID of a Fish Audio voice in your cast that is not in your list, with no key | `api.fish.audio`, through Lumiverse's CORS proxy | When the list of voices is read, to see whether the voice was deleted |
| The key words of a sound description | `freesound.org`, with your Freesound key | Each new sound searched for |
| A request for the sound's preview, with no key | Freesound, at the preview's address | Each new sound found |
| The search words for a music mood, such as "sad piano music" | `freesound.org`, with your Freesound key | With **Scene music** on, each mood your library has no track for, while **Where music comes from** allows it |
| The words for the place of a scene, with "ambience", such as "tin roof shed rain ambience" | `freesound.org`, with your Freesound key | With **Background sound** on, each place your library has no loop for, while **Where background sound comes from** allows it |
| A short sound description | `api.elevenlabs.io`, with your ElevenLabs key | Each new sound made |
| A key test | `freesound.org` or `api.elevenlabs.io` | When you save or test that key |

A sound you added by link is played by your browser from that address, so that site sees the request, as with any link you open.

Earlier messages in the chat are not sent anywhere.

The panel asks your own Lumiverse which branch it runs, main or staging, and whether it is Lumiverse Desktop, to know whether to show the notice for main. That question stays on your server.

Auto Foley answers requests from other extensions with events on the page. They hold the version, whether it reads for others, the id the request gave and, when a request cannot be read, the reason. They hold no text from your messages.

With **Change the character’s expression as they speak** on, the expressions saved on the open chat's characters are read from Lumiverse to show the one that fits each line. They are not sent anywhere, and not kept.

## What is kept

All of this is kept by Lumiverse, under your account, in the storage Lumiverse gives each extension (`spindle.userStorage`):

- Your settings and your cast, with any pictures you picked for it, made small on your device first.
- People you removed from the cast, with the same things, until you press **Delete for good**.
- The ids of the chats you switched Auto Foley off in. A temporary chat is never kept.
- The background pictures for videos in the Studio, if you choose them, at most 1920 pixels on the long side, one file for each background.
- Fonts you add in the Studio, each up to 3 MB. A font is read only to draw your videos on your device.
- Pictures for moods on the Cast tab, if you choose them, each in a file of its own, 320 pixels on a side like the main picture.
- Watermark pictures in the Studio, if you choose them, each in a file of its own, at most 512 pixels on the long side.
- Sticker pictures in the Studio, if you add them, each in a file of its own, at most 1600 pixels on the long side. A picture is taken out once no sticker, saved look, project or video you made uses it.
- Projects in the Studio, if you make them, each in a file of its own with a list of their names. A project holds Studio settings and the id of the saved performance it uses, not audio or pictures.
- A record of each video you make in the Studio, each in a file of its own with a list of them. A record holds when the video was made, its file name, the Studio settings it used and the id of the saved performance it used. The file name can hold the chat's or the speaker's name, as the video file does. The video itself is never kept. See [Videos you made](studio.md#videos-you-made).
- A picture taken from a character or persona in Lumiverse, when you press **Use pictures from Lumiverse** or **Use their Lumiverse picture**, 320 pixels on a side like a picture you choose.
- Your sound library: sounds found on Freesound, with their credit, sounds made by ElevenLabs, your uploads, and your links. A music track is kept here too with the mood it is marked with.
- Unless **Keep saved audio** is set to **Do not keep it**, which it is not by default: each spoken line, up to the size you pick, and the last 300 scripts, with their text, and any you named or put in a folder. A sample from the Cast tab is kept with its line, its person's name and its voice's name, and **Saved samples** deletes one at a time. **Clear saved audio** deletes them, and **Do not keep it** stops it.

Your Freesound and ElevenLabs keys are kept in Lumiverse's secure storage, under your account.

**Debug info** builds its report on your device. Nothing in it is sent anywhere until you paste it.

Five things are kept in your browser:

- Which tab of the panel was open.
- Where the floating player sits on the screen, and whether it is open.
- A copy of your settings, so the panel draws at once. The copy in your account replaces it as soon as Lumiverse answers. The one case it does not: a change made here that never reached your account, while your account still holds the copy this browser last saw there. That change is sent up instead.
- A mark of the copy last seen on your account, so Auto Foley can tell whether a change made here reached it.
- The Studio's **Undo** and **Redo** steps, up to 60, so they last after the Studio closes. Each step holds the Studio settings it changed, before and after. See [Undo and Redo](studio.md#undo-and-redo).

Until your account answers, nothing is written to it, and Auto Foley asks again every 10 seconds. Lumiverse drops the question with no error while Auto Foley restarts for an update and while the page is in the background. So a warning shows only when your account says your settings could not be read, or after three questions in a row get no answer.

A script is also kept in memory on the server, up to 40 for each account, so playing one again asks nothing. With **Keep saved audio** off, it is gone when Lumiverse restarts.

Which tab plays each reply is kept in memory on the server too, for 30 minutes and up to 200 for each account. It holds the reply's id and a random name for the tab, nothing else, and it is gone when Lumiverse restarts.

When you download a file, such as a video, the audio or a backup, it is made in the page and saved by the browser's own download, as Lumiverse saves its own exports. It is not sent to your Lumiverse.

With **Save the performance to the message** on, the finished audio is saved to the message, the same way Lumiverse's own TTS saves it.
**Delete** on a saved script in Saved audio takes that audio off the message again. To find it, the last 1000 messages of that chat are read from Lumiverse. They are not sent anywhere, and not kept.

## The permissions it asks for

| Permission | What it is for |
| --- | --- |
| Generation | Asking the Director, listing your connections for **Which connection**, reading the thinking Prefix and Suffix saved on them, and reading each connection's address and thinking level for **Fit the wait to the model** |
| Decision models | Asking the Decision model, and listing your Decision connections |
| CORS proxy | Finding sounds and music on Freesound, making sounds with ElevenLabs, testing the keys, reading the tags of Fish Audio voices, such as female or calm, checking whether a Fish Audio voice was deleted, and reaching a Chatterbox server you added |
| UI panels | The floating player, when you turn it on in the Settings tab |
| App manipulation | Opening the Studio over the whole screen |
| Chats | Filling in the macros of a message, such as `{{random}}`, the way Lumiverse does, before it is directed. The chat is read for this and nothing is changed: a macro that would set a value does not set it. |
| Characters | The same, for the character's macros, such as `{{char}}` and their description |
| Personas | The same, for your persona's macros, such as `{{user}}` |

Refusing **UI panels** stops only the floating player. Refusing **App manipulation** opens the Studio in Lumiverse's extension window instead of over the whole screen. Refusing **CORS proxy** stops new sound effects, Fish Audio's tags, the check for a deleted Fish Audio voice, and a Chatterbox server reached directly. Refusing **Decision models** turns the Decision model off. Refusing **Generation** turns the Director off, and messages are read as written. Refusing **Chats**, **Characters** or **Personas** leaves other macros in a message as they are written. `{{user}}` and `{{char}}` are still filled in by the panel, the way the Lumiverse page shows them.

A refused permission is said where it is needed: at the top of each tab while something that needs it is on, and for **App manipulation**, on the **Studio** tab and in the Studio's window. The notice goes as soon as Lumiverse grants the permission, and comes back if it is taken away, with no reload. The Log says each change.

## What it never does

- It never changes the words of a message. Only the copy sent to the voice gets tags.
- It never sends your Freesound or ElevenLabs key anywhere but its own service: `freesound.org` and `api.elevenlabs.io`. Neither key is sent back to the panel or put in settings.
- Apart from Lumiverse itself, and a sound you added by link, it never contacts any address other than Freesound, ElevenLabs, Fish Audio and a Chatterbox server you add. Every speech key for your TTS connections stays in Lumiverse.
- It never sends earlier messages in the chat anywhere.
- It never runs text as code. The code has no `eval` and no `new Function`, two ways JavaScript can turn text into code, so nothing in any message, note or model's answer can run.

## Checking any of this yourself

Lumiverse loads two files, named in `spindle.json`: `dist/frontend.js` and `dist/backend.js`. They are readable code, not minified or bundled. Minified code is squeezed into a form people cannot easily read. What you read is what runs. If you are checking this extension, or pointing a scanner at it, those two files are all of it.

The rest of the repo is for working on the extension and never reaches your browser:

- `src/` is the TypeScript the two files are built from. A scanner that only reads JavaScript cannot read it. The `dist/` files are plain JavaScript.
- `test/` only runs when a developer runs `bun run check`.
- `setup.sh` prepares a developer's machine. Nothing runs it when you install.
- `docs/` is these pages.
- `.github/workflows/` runs the checks on pull requests.
- `scripts/` holds three tools for developers: one puts the built-in cheer into `src/frontend.ts`, one writes the test themes from a copy of Lumiverse, and one stops a commit that holds something personal.
- `assets/` holds the built-in cheer as an MP3. The cheer is already inside `dist/frontend.js`, so Lumiverse never loads this file.

The checks rebuild `dist/` on every push to `testing` or `stable`, and on every pull request, and fail if it differs from `src/`, so the files Lumiverse loads always match the source. `package.json` has no install scripts, so nothing runs when Lumiverse installs the extension.

---

[Back to the README](../README.md)
