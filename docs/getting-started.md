# Getting started

## In short

- Auto Foley speaks through a TTS connection in Lumiverse: ElevenLabs, Fish Audio, Gemini, Chatterbox, OmniVoice or Cartesia.
- It works only with a model that acts. [Voice engines](engines.md) lists them.
- Give each person in the Cast tab a voice.
- Press **Play** on the Stage tab to perform the latest reply.

## Steps

1. **Add a TTS connection in Lumiverse**, if you do not have one. Open **Connections**, go to the TTS section, and add one with your key. For Chatterbox on your own computer, see [Chatterbox](engines.md#chatterbox).
2. **Pick the model.** On the connection, choose one that acts: Eleven v3 or v4, Fish Audio S3 Pro, S2.1 Pro or Drama 3, Gemini 3.8 Flash TTS, Chatterbox-Turbo, OmniVoice, or Cartesia Sonic 3. You can also pick a model for each person later, in the Cast tab. Only models that act are offered there. Lumiverse does not list Fish Audio S3 Pro yet. To use it, type `s3-pro` under **Or type a model ID** on the Settings tab.
3. **Open the Foley tab** in the drawer. Go to **Settings** and check that **TTS connection** shows yours. The line under it says what its engine can do.
4. **Press Check my setup** on the Settings tab. It says what is ready and what is missing. It speaks nothing, so it spends no voice credits.
5. **Perform a message.** Press **Play** under **Now playing** on the Stage tab. It performs the latest reply. For any other message, turn on **A button on every message** in the Settings tab. The first time, the Director reads it, and the Stage tab shows each part as it plays.
6. **Give voices.** Open the **Cast** tab. Everyone who spoke is there now. Pick a voice for each, and press **Hear a sample**.

## What happens when you press the button

1. Auto Foley reads the message from Lumiverse.
2. It splits the message into lines. By default, text in quotes is speech, and the rest is narration. See [Quoted, asterisked and undecorated text](settings.md#quoted-asterisked-and-undecorated-text).
3. If the Decision model is on, it picks who says each quoted line.
4. The Director marks each line with voice tags and sounds.
5. Auto Foley checks that no words changed. A line with changed words is read as written.
6. Each line is fitted to the speaker's engine and spoken through their connection, with their voice.
7. Sounds play from your library, or are found on Freesound or made by ElevenLabs. See [Sounds](sounds.md#where-new-sounds-come-from).

The Stage tab shows each step, with a time that counts up while it waits. See [The Stage tab](stage.md).

## What it costs

- **Voice credits** for every line spoken, the same as Lumiverse's own TTS. A local engine, such as Chatterbox, costs nothing.
- **One call to the Director** for each message. A fast, low-cost model works well. A message played again uses the copy already directed, and asks nothing.
- **One call to the Decision model** for each message, when it is on.
- **Nothing for a sound found on Freesound.** ElevenLabs credits for each sound it makes. A new sound is saved, so the same sound is free the next time.

## Each tab

Each tab of the panel has a page of its own:

- [The Stage tab](stage.md): **Now playing**, the Mixer, the Log, and the players and lit words you see while a message plays.
- [The cast](cast.md): the **Cast** tab, with a voice for everyone who speaks.
- [The Director](director.md): the **Director** tab, with the model that marks each line.
- [Sounds](sounds.md): the **Sounds** tab, with sound effects, scene music and background sound.
- [The Studio](studio.md): the **Studio** tab, to keep a performance as audio or a video.
- [The Settings tab](settings.md): how messages are read, when they play, colors, and turning Auto Foley off in one chat.

## Reporting a problem

1. Open the **Settings** tab and find **Debug info**.
2. Tick what to include, and press **Build preview**.
3. Read the report, and take out anything you do not want to share.
4. Press **Copy**, and paste it into an issue at https://github.com/starlitcode/Lumiverse-Auto-Foley/issues.

About the report:

- People in your cast are named by their role, such as "persona 1", never by name. A Log line that names someone uses the role too.
- No message text is included.
- TTS connections are listed by their service and model, never by name.
- Nothing leaves your device until you paste it.

---

[Back to the README](../README.md)
