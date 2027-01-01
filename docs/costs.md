# What costs money

## In short

- Auto Foley itself is free. It charges nothing, and it has no account or server of its own.
- Two things can cost money for each message: the Director, which asks an AI model, and the voice, which your voice service bills by length.
- Sounds from Freesound are free. Sounds made by ElevenLabs cost credits.
- Playing something again that was already made is free.
- Both can be free. Some online providers have free models or a free plan, and a model and a voice engine on your own computer cost nothing per message. See [Free models](#free-models).
- **Autoplay** is off by default, so nothing is spent until you press Play.

## What is free

- Reading the message, splitting it into lines, and finding speakers from the clues in the text. See [How speakers are found](director.md#how-speakers-are-found).
- **Use the Director** switched off. The message is read as written, and no model is asked. The voice still costs.
- Playing a message again. It uses the script and the audio already made.
- The same chat open in two tabs or on two devices. Autoplay plays each reply in one of them, so it is paid for once. See [Playing on its own](settings.md#playing-on-its-own).
- Sounds, music and background loops from your library, and new ones found on Freesound. **Find another** on a Freesound sound is free too.
- Pronunciations, the Mixer, the Log and the keys to pause and play.
- Everything in the Studio. Videos, audio and ZIP files are made on your device. See [The Studio](studio.md).

## What costs money

| What | When | Who bills you |
| --- | --- | --- |
| The Director | Once for each new message, with **Use the Director** on, as it starts | The provider of the Director's connection |
| The voice | Each line spoken that has no saved audio. A line said together is sent once for each voice. See [Lines said together](director.md#lines-said-together). | Your voice service |
| The Decision model | Once for each new message with **Use a Decision model** on. Off by default. | The provider of the Decision connection |
| A sound made by ElevenLabs | With **Where they come from** on its default, only when Freesound has nothing or no Freesound key is saved | ElevenLabs |
| A message changed after it was directed | It changed, such as by Auto Refine's rewrite or your own edit, and plays again. It is directed again, and its changed lines are voiced again. See [Playing on its own](settings.md#playing-on-its-own). | The Director's provider and your voice service |
| **Direct again** | You press it | The Director's provider |
| **Hear a sample** | You press it, on a cast member, and that sample has no saved audio | Your voice service |
| **Make it again** | You press it, under a cast member's sample line | Your voice service |
| Text another extension asks Auto Foley to read | Each time it asks, with **Read for other extensions** on. It is directed each time, like a new message. See [For other extensions](for-extensions.md). | The Director's provider and your voice service |
| **Make it again** | You press it, on a sound made by ElevenLabs | ElevenLabs |

**Which connection** on the Director tab starts on your default connection in Lumiverse. That is often the model you chat with. A fast, low-cost model works well for the Director.

## Free models

A model does not have to run on your own computer to be free.

- **For the Director**, some providers have free models or a free plan. Any connection in Lumiverse works.
- **For the voice**, Fish Audio has `s3-pro-free`, OpenRouter has `fish-audio/s3-pro:free`, and Google AI Studio has a free plan for Gemini 3.8 TTS.
- **On your own computer**, Chatterbox and OpenVox cost nothing per line.

A free model often has a limit on how much you can use it in a minute or a day. Auto Foley waits for a limit per minute. See [When a service says a limit was reached](engines.md#when-a-service-says-a-limit-was-reached). Some providers also use what you send to a free model to improve their own models. Your provider's terms say if yours does.

## How big one Director call is

Models count text in tokens. A token is a piece of a word, about four letters of English. Providers charge by the token.

Each call sends:

- the built-in prompt, about 4,300 tokens;
- the note for your voice engine;
- the cast, with each person's **Acting notes**;
- the message, split into lines.

The Director does not see earlier messages. It sends back the message again, with tags and sounds added, so its answer is a little longer than the message.

## When it asks again

A call a provider turns away, such as when you asked too many times in a short time, usually costs nothing. An answer that comes back costs a call, even when it cannot be used.

- **Ask again when the Director's answer fails**, 1 by default. The Director is asked again this many times when its answer is empty, a refusal, changed the words, or is not laid out the way Auto Foley asked for. Each ask is another call.
- **Second Director**, off by default. When the first one fails every ask, a second connection is asked the same number of times. See [A second Director](director.md#a-second-director).
- **Times to ask again when the provider is busy**, 2 by default. A busy voice service or Director's provider is asked again after a wait.
- A voice service that sends back no audio is asked again in the same way. Whether a line with no audio is charged depends on the service.
- A Director that does not answer within **Give up waiting after** is not asked again.

So with the settings it starts with, the Director costs at most 2 calls for one message.

## Seeing what you spent

- **Input price, per million tokens** and **Output price, per million tokens**, on the Director tab, show the cost of each script on Now playing. See [What it costs](director.md#what-it-costs).
- **Voice price, per million characters**, on the Settings tab, shows the cost of the voice on Now playing. See [What the voice costs](engines.md#what-the-voice-costs).
- At 0, which is the default, no cost is worked out.

## Spending less

- Pick a free or cheaper connection for the Director under **Which connection**. See [Free models](#free-models).
- Keep **Autoplay** off, and press Play only on the messages you want to hear.
- With Auto Refine on, set **Wait before autoplay** longer than your refines take, so each reply is directed once.
- Keep **Use a Decision model** and **Second Director** off, as they start.
- Set **Ask again when the Director's answer fails** to **Do not ask again**. A failed answer is then read as written.
- Turn off **Use the Director** to pay for the voice only.
- Short **Acting notes** make each call smaller.
- Pick **Freesound only** under **Where they come from** on the Sounds tab. See [Where new sounds come from](sounds.md#where-new-sounds-come-from).

---

[Back to the README](../README.md)
