# Questions people ask

Please read this page before you ask for help. Each answer is short, and links to the page with the detail.

## Setting it up

**Which version of Lumiverse do I need?**

The `staging` version. Lumiverse comes in two versions: `staging` gets fixes and new features first, and `main` gets them later. Auto Foley is built and tested on `staging`. You can still use it on `main`, at your own risk. Some parts may not work and some settings may be missing there, and I cannot help with a problem that comes from something `main` does not have yet. On `main`, a window shows once with the steps to switch, for a phone or a computer. See [Install](../README.md#install).

**What do I need before I start?**

A TTS connection in Lumiverse (TTS means text to speech: a service that turns text into a voice). Its model has to be one that acts, such as Eleven v4, Fish Audio S3 Pro or Gemini 3.8 Flash TTS. See [Getting started](getting-started.md#steps).

**Where is Auto Foley in Lumiverse?**

Open the drawer and pick the **Foley** tab with the headphones icon. See [Install](../README.md#install).

**How do I check that my setup is ready?**

Press **Check my setup** on the Settings tab. It says what is ready and what is missing. It speaks nothing, so it costs nothing. See [The Settings tab](settings.md#what-is-on-it).

**Why did nothing play when a new reply came in?**

**Autoplay new replies** is off by default. Press **Play** on the Stage tab, or turn on **Autoplay new replies** on the Settings tab. See [Playing on its own](settings.md#playing-on-its-own).

**Why does it say my model cannot be used?**

Auto Foley only works with voice models that act out tags. Older models, such as ElevenLabs models before v3 or Fish Audio S1, are not used. The message names a model to pick instead. See [What each engine can do](engines.md#what-each-engine-can-do).

**Do I put my voice key into Auto Foley?**

No. The key stays on your TTS connection in Lumiverse. Auto Foley only asks for a key of its own for new sound effects from Freesound or ElevenLabs. See [The keys](sounds.md#the-keys).

**Does it replace Lumiverse's own TTS?**

Yes. It reads messages with its own player and its own settings. See [It replaces Lumiverse's own TTS](../README.md#it-replaces-lumiverses-own-tts).

**Do Lumiverse's own Voice settings change anything?**

Mostly no. Auto Foley only takes the connection from them, until you pick another. Turn off Lumiverse's **Auto-play responses** while **Autoplay new replies** is on, or each reply is read twice. See [Lumiverse's own voice settings](settings.md#lumiverses-own-voice-settings).

**Why do lines fail on my Google Vertex connection?**

Check its **Region** in Lumiverse. An older connection can have `us-central1`, and Google does not run Gemini 3.8 TTS there. Set it to `global`. See [Gemini](engines.md#gemini).

**Can another extension use Auto Foley's voices?**

Yes, if its maker adds a few lines for it. The other extension sends Auto Foley its text, and Auto Foley reads it with your cast's voices and the Director. **Read for other extensions** on the Settings tab turns this off. See [For other extensions](for-extensions.md).

**What if my model is not in Lumiverse's list?**

Type its name under **Or type a model ID** on the Settings tab, as the voice service writes it. See [A model Lumiverse does not list](engines.md#a-model-lumiverse-does-not-list).

**How do I use Chatterbox or OpenVox on my own computer?**

Each has its own steps, on the page about voice engines. See [Chatterbox](engines.md#chatterbox) or [OmniVoice, through OpenVox](engines.md#omnivoice-through-openvox).

**How do I turn it off in one chat only?**

Open the chat, then the Settings tab, and press **Turn off here**. The floating player's menu has the same switch, as **Turn off in this chat**. See [Turning it off in one chat](settings.md#turning-it-off-in-one-chat).

**Why do some boxes have a character limit?**

The boxes about a person's voice have a limit to keep what you write short. A short note works better than a long one:

- **Acting notes** (1,000 characters) go to the Director with every reply. A few clear points are easier for it to follow than a page.
- **Gemini style** and **Fish Audio direction** (300 characters each) are sent with every line that person says. A voice service charges for each character it is sent, so a long one costs more on every line.
- **Sample line** (300 characters) is one line to try the voice with.

Each of these boxes shows a count under it, such as "120 of 1000 characters". It stops taking text at the limit, so what you see is what is saved.

The Director's prompt, its notes, **Patterns to leave out**, **Your own faces** and both **Pronunciations** lists have no limit, so you can write as much as you need there.

See [How much a box holds](cast.md#how-much-a-box-holds).

## Voices and engines

**How do I give a character a voice?**

Open the **Cast** tab, open their card, and pick a **Voice**. Press **Hear a sample** to hear it. See [A card](cast.md#a-card).

**Can I use a voice I made or cloned?**

Yes. Open the person's card on the Cast tab and look under **Voice**. Gemini voices you made are at the top of the list, under **Yours**. If yours is not in the list, type its name or ID under **Or type a voice name or ID**, and it is sent as you typed it. See [Custom Gemini voices](cast.md#custom-gemini-voices).

**Do I have to pick a voice for everyone in the cast?**

No. Leave **Voice** on **Picked when they first speak**. The first time that person speaks, Auto Foley picks one of your connection's voices that nobody else in the cast uses. It looks for one that matches their **Voice type**, and their **Acting notes** when the voice list has descriptions. A Gemini voice you made goes by itself only to the person it is named after. The voice is saved on their card, and you can change it. This works for people you add and people the AI adds. The narrator is different: with no voice picked, the narrator uses the connection's own voice. See [How people join](cast.md#how-people-join).

**Why is a voice I just made not in the list?**

Auto Foley keeps the list of voices until Lumiverse is opened again. Open the person's card and press **Refresh voices**. See [Custom Gemini voices](cast.md#custom-gemini-voices).

**What happens when I delete a voice someone in the cast uses?**

Their card on the Cast tab shows a warning that names the voice, and a line they speak fails with a message that says the same. Pick another voice on their card. A voice known to be gone is not among the choices. If one you deleted still is, press **Refresh voices**. See [When a voice is deleted](cast.md#when-a-voice-is-deleted).

**I removed someone from the cast. Can I get them back?**

Yes. Open **Removed people** at the bottom of the Cast tab and press **Restore**. They come back with their voice, settings, notes and pictures. They also come back by themselves when they speak again. **Delete for good** is the one that deletes them. See [Removing and restoring people](cast.md#removing-and-restoring-people).

**Does turning someone off in the floating player turn them off in every chat?**

Yes. The microphone in **Who is voiced** is the same switch as **Do not voice** on their card, and it is saved on the person, not the chat. Groups only sort the Cast tab, so putting someone in a group does not keep them quiet. You do not need to turn off the characters from another story: only the people who speak in a message are voiced. **Who is voiced** lists the people in the message first. The rest of the people found in this chat are listed under them, and folded under **Everyone else in this chat** when there are more than three. See [The floating player](stage.md#the-floating-player).

**Why does Who is voiced list someone as Not in the cast yet?**

They are in the chat on screen, but have not joined the cast. A person joins the cast the first time a reply is read. Until then, they are listed so you can turn them off before they speak: their microphone adds them to the cast with **Do not voice** on. See [The floating player](stage.md#the-floating-player).

**Why did someone new get a voice I did not pick?**

Nobody had picked a voice for them, so Auto Foley gave them one from your connection that nobody else in the cast uses. Pick another on their card. See [How people join](cast.md#how-people-join).

**Why did a woman get a man's voice, when her Voice type is Female?**

Auto Foley could not tell that the voice is a man's. This can happen with a voice on your own computer, or one with no gender in its tags, name or description. A voice it cannot tell can be picked for anyone. Pick the voice yourself on her card. See [Male and female voices](cast.md#male-and-female-voices).

**How does Auto Foley know whether a voice is male or female?**

From the voice list on ElevenLabs, Gemini, Cartesia and Fish Audio. When the list does not say it, from the voice's own name and description, such as "deep male voice". This is the voice's information, not your **Acting notes**. For a voice you made, use a word such as "woman", "man", "her" or "his" in its name or description, or pick the voice yourself. Auto Foley does not listen to the voice. See [Male and female voices](cast.md#male-and-female-voices).

**Why does Auto Foley show (male) or (female) on my Gemini voice when Lumiverse does not?**

Lumiverse shows only what Google sends, and Google can leave the gender out for a voice you made. Auto Foley then works it out from the voice's name and description. Nothing is wrong with the voice. See [Male and female voices](cast.md#male-and-female-voices).

**What is the difference between a voice's description and Gemini style?**

- **The description** is who is talking. You write it once in Google AI Studio when you make the voice, and it sets the age, the accent and how low the voice is. To change it, you make the voice again.
- **Gemini style** is how they talk. You write it on their card, under **More settings**. It is sent with every line, and you can change it at any time.

Keep the two from disagreeing. A quiet voice with a style that asks for shouting can sound odd. See [With a custom voice](writing.md#with-a-custom-voice).

**Does Auto Foley change or replace a voice's description?**

No. The description is part of the voice, and Google uses it on its own side. Auto Foley only reads it, to tell male from female and to match one of the service's own voices to someone new. The Director does not see it, so write how a person acts in their **Acting notes**. See [Writing for each voice engine](writing.md).

**Why does a voice sound different than with Lumiverse's own TTS?**

Auto Foley does not use the voice settings saved on the connection in Lumiverse. It sends each person's settings from the Cast tab, or the voice service's own defaults. See [Settings saved on the connection](engines.md#settings-saved-on-the-connection).

**Why does the voice read a tag out loud, such as "sigh"?**

The voice model does not know that tag, or Auto Foley thinks it is a different model. Check that the model acts, and that **What this connection runs** or **What this model runs** names the right engine. A Chatterbox server must run Chatterbox-Turbo. See [Chatterbox](engines.md#chatterbox) and [A model Lumiverse does not list](engines.md#a-model-lumiverse-does-not-list).

**Can two characters use two different voice services?**

Yes. Pick a **Connection** on a person's card. See [Mixing engines](engines.md#mixing-engines).

**Do I lose a person's settings when I switch voice services?**

No. Each person keeps their voice, model, **Stability**, **Similarity**, **Speed** and **More settings** for each connection. Switch to another connection and back, and their settings are as you left them. See [Mixing engines](engines.md#mixing-engines).

**Why does the narrator's voice get higher or lower from one paragraph to the next?**

A voice service makes each line on its own, so two lines in one voice can come out a little different. Keep **Read narration paragraphs as one take** on. It is under **Narration** on the Settings tab, and on by default. Paragraphs of narration next to each other are then read in one take. See [Narration paragraphs as one take](settings.md#narration-paragraphs-as-one-take).

**Why was a line read with no acting?**

The Director changed a word in it, so the line was read as written: spoken as it is in the message, with no voice tags or sounds. **Now playing** shows a note under it. See [The Director](director.md#steps).

**Why does the wrong person say a line?**

Add the other names the story uses for them under **Also called** on their card. A Decision model can also help pick speakers. See [How speakers are found](director.md#how-speakers-are-found).

**Does Auto Foley censor or block anything I write about?**

No. The code has no list of blocked subjects, and every word of your story is read as it is written. Two things are worth knowing:

- The Director's built-in prompt holds one paragraph about age in sex scenes. The docs quote it in full.
- Acting tags with "whisper" or "barely" in them are taken out, with any prompt, since voice models use them too often. Your words stay. Turn on **Whispers and "barely"** on the Director tab to keep them.

See [The one thing it does not direct](director.md#the-one-thing-it-does-not-direct).

**Can I keep more than one Director prompt?**

Yes. On the Director tab, **Saved prompts** keeps the Director's prompt under a name, and can pick a connection when one is loaded. Picking a preset loads it. The notes and questions are not in a preset, and can always be changed. See [Saved prompts](director.md#saved-prompts).

**Can the Decision model have its own samplers, such as temperature?**

No. Lumiverse sends a Decision model only the message and the questions, and takes no samplers for it. The Director's samplers are on the Director tab. See [The Decision model](director.md#the-decision-model).

**Do I need the Director to know who speaks?**

No. Auto Foley reads the text first, such as "said Wren" or a name before a line, and that costs nothing. A Decision model can pick speakers for the quotes that have no speaker yet. With **Use the Director** off, a quote with no clue goes to the character the message is posted under. See [How speakers are found](director.md#how-speakers-are-found).

**What should I write in Acting notes?**

What a listener would hear: how fast they talk, how loud, where they stop. Common voice words make every line sound the same. [Words to leave out](writing.md#words-to-leave-out) lists them. See [Writing for each voice engine](writing.md).

**Can I write on several lines in Acting notes, Gemini style or Fish Audio direction?**

Yes, in all three. **Acting notes** keeps the line breaks. **Gemini style** and **Fish Audio direction** are sent as one line, so end each of yours with a comma or a period. See [How much a box holds](cast.md#how-much-a-box-holds).

**Why did the voice skip a word?**

The voice service left it out. Auto Foley sends every word, and the Stage tab shows what was sent. A line that starts with a long silence, or has no voice in it, is made again once by itself. For any other missing word, press **Make this line again** on the Stage tab while that line plays. See [When a line comes back with too little voice](engines.md#when-a-line-comes-back-with-too-little-voice).

**Why is one voice much louder than the others?**

**Even out voice levels**, in the Mixer on the Stage tab, turns louder voices down. It is on by default. See [Even out voice levels](stage.md#even-out-voice-levels).

**Why do I not see every setting?**

Auto Foley shows only the settings that a person's voice service can use:

- **Each engine has its own settings.** Stability and Similarity are for ElevenLabs. **Gemini style** shows for Gemini 3.8, and **Fish Audio direction** for Fish Audio.
- **Through OpenRouter, fewer settings show.** Lumiverse sends OpenRouter only the text, the voice, the speed and Gemini's style. So Stability, Similarity, Language, the audio format and Fish Audio's own settings are hidden there.
- **Some Fish Audio models take fewer settings.** S3 Pro sets Temperature, Top P and a few others by itself, and the free models take no Speed or Volume.
- **Some settings are under More settings.** Open **More settings** on a person's card in the Cast tab.

See [What each engine can do](engines.md#what-each-engine-can-do) and [Through OpenRouter](engines.md#through-openrouter).

**How do I make the voices faster?**

Change **Voice speed** in the Mixer on the Stage tab. See [Voice speed](stage.md#voice-speed).

**How do I fix a name that is said wrong?**

Add a pair such as `Ysmere = Iz-meer` under **Pronunciations** on the Settings tab. See [Pronunciations](settings.md#pronunciations).

**Why are there two Pronunciations boxes?**

They cover different lines:

- **Pronunciations** on the Settings tab is used in every line.
- **Pronunciations for them** on a person's card on the Cast tab is used only in that person's lines.

Use the second one when one person says a word their own way. For example, everyone says `Ysmere = Iz-meer`, and one person from far away says `Ysmere = Ees-mair`. A word on both lists uses that person's own pair. See [Pronunciations](settings.md#pronunciations).

**Is the model's thinking read aloud?**

No. If your model uses a thinking tag that is not on the list, add its name under **Extra thinking tag names**. See [Thinking](settings.md#thinking).

**Why does it read a tracker or status block out loud?**

Some presets, cards and extensions have the model write a tracker into every reply, inside a tag of its own, such as `<story_state>`. Most of these are left out by themselves while **Leave out trackers and status blocks** is on, on the Settings tab. If yours is still read, add the name of the tag around the whole tracker under **Extra thinking tag names** on the Settings tab. One name covers everything inside it, so the tags inside do not need adding. To find the name, open the message's edit box in Lumiverse and look at the first tag of the tracker, such as `<story_state>`. Type the name without the brackets. The preset's own prompt names the tag too. A tracker written as blocks with a colon or a dash in their names, such as `<ledger:room>`, is skipped on its own, even when the model leaves out the tag around it. See [When something goes wrong](troubleshooting.md#it-plays-but-not-as-expected).

**Why does it still read a tracker after I added its tag name?**

The model can leave out the tag around the tracker and write its blocks on their own, such as `<ledger:room>` or `<ledger:mood>`. A block whose tag name has a colon or a dash is never read, so these are skipped even without the tag around them. If a tracker is still read, open the message's edit box in Lumiverse and check which tags it uses, and add those names. See [Everything else left out](settings.md#everything-else-left-out).

**Can a note, letter or sign in the story be read in a character's voice?**

Yes. A box drawn with HTML, such as a note, is read by the Narrator by default. Set **Text in boxes** on the Settings tab to **Read as speech (character voice)**. The Director then picks which character reads it out. You can also skip boxes there. See [Text in boxes](settings.md#text-in-boxes).

**Do I need to type the brackets or the closing tag under Extra thinking tag names?**

No, but they do no harm. `<story_state>`, `</story_state>` and `story_state` all count as one name. So a list pasted from a preset, with each tag opened and closed, works as it is. Every name is kept, however many there are. See [Thinking](settings.md#thinking).

**Does it work in languages other than English?**

Yes. The words are sent to the voice as they are written. ElevenLabs, Fish Audio, Gemini and Cartesia speak many languages. Chatterbox-Turbo and OpenVox speak English only. Speech is found in the quotation marks of many languages, such as « » and 「 」. On ElevenLabs, Gemini and Cartesia, **Language** under **More settings** in the Cast tab sets the language a person speaks. Left empty, the voice service finds the language of each line. See [A card](cast.md#a-card).

**Is the panel in other languages?**

No. The panel and these pages are in English, and Lumiverse does not translate extensions. The extension works with replies in other languages, but you may need a translator to read its settings.

## Costs

**Does Auto Foley cost money to install or use?**

No. Auto Foley is free to install and use, and it never charges you. The Director (a second AI model) and the voice can cost money from your own providers. Both can also be free: some online providers have free models or a free plan, and a voice and a model on your own computer cost nothing. See [What costs money](costs.md#in-short).

**Does playing a message again cost money?**

No. It plays the saved audio. See [Playing a message again](stage.md#playing-a-message-again).

**How do I spend less?**

Pick a free or cheaper model for the Director, keep Autoplay off, or turn the Director off. See [Spending less](costs.md#spending-less).

**Why was one reply paid for twice?**

The reply changed after it was directed, such as by your own edit or by Auto Refine. A changed reply is directed again. With Auto Refine, set **Wait before autoplay** longer than your refines take. See [Playing on its own](settings.md#playing-on-its-own).

**Can I see what I spent?**

Type your prices on the Director tab and the Settings tab. **Now playing** then shows the cost of each message. See [Seeing what you spent](costs.md#seeing-what-you-spent).

## When it does not play

**Why is there no sound until I tap the page?**

Your browser blocks sound until you tap the page once. Press **Play**, or the button on the message. See [Playing on its own](settings.md#playing-on-its-own).

**Why does it say a limit was reached, or error 429?**

Your voice service limits how many lines you can ask for in a minute or a day. For a limit per minute, Auto Foley waits and asks again. For a limit per day, it does not wait. Gemini's resets at midnight Pacific time. See [When a service says a limit was reached](engines.md#when-a-service-says-a-limit-was-reached).

**Why does it say the voice service did not answer within 3 minutes?**

Auto Foley waits up to 3 minutes for each line. A service that has not answered by then has stopped, often a server on your own computer, such as OpenVox or Chatterbox, that was closed or is still starting. Check that it is running, then press **Play** again. See [Nothing plays](troubleshooting.md#nothing-plays).

**Why was a message read with no acting after the Director took a while?**

The Director waits 2 minutes by default, then gives up, and the message is read as it is, with no voice tags or sounds. Change **Give up waiting after** on the Director tab. See [How long it waits](director.md#how-long-it-waits).

**What if the Director refused?**

It is asked again, then a **Second Director** if you set one. After that, the message is read as written. See [When the Director refuses](director.md#when-the-director-refuses).

**Why does the message sound the same after I changed a setting?**

A message is directed once, and then its saved script is used. Press **Direct again** on the Stage tab. A setting that changes which words are read, such as a tag name under **Extra thinking tag names**, does not need this: the message is directed again by itself the next time it plays. See [Playing a message again](stage.md#playing-a-message-again).

**Why did a reply not autoplay?**

The Log on the Stage tab says why. The usual reasons: you moved to another chat, another tab or device played it, Auto Retry was retrying it, or Auto Foley is off in that chat. See [Playing on its own](settings.md#playing-on-its-own).

**Why do the lit words not match the voice?**

Lumiverse sends back only the sound of each line with no word times. So Auto Foley works out when each word is said from the sound itself, by its syllables and its pauses. Held notes, long laughs and very fast lines can put a word a little early or late. When every word lights a little early on one phone or computer, raise **Light words later on this device (milliseconds)** on the Settings tab, such as to 250. To turn the lit words off, switch off **Light up spoken words** on the Settings tab. See [Lit words](stage.md#lit-words).

**Why does it say it could not read my settings from my account?**

Lumiverse did not answer when Auto Foley asked for your settings, or said the read failed. This can happen while Lumiverse restarts after an update, or while the page has no connection. Your changes are kept in this browser for now, and your account is asked again every 10 seconds. Once it answers, your account's settings are used. If the warning comes back every time you open Lumiverse, make a report with **Debug info**. See [Reporting a problem](getting-started.md#reporting-a-problem).

## Sounds and music

**Why are there no sound effects?**

A sound needs a clip in your library, or a Freesound or ElevenLabs key. On Eleven v3 and v4, **In the voice** needs no key. See [When a sound does not play](sounds.md#when-a-sound-does-not-play).

**How do I get a Freesound key?**

Make one at freesound.org, then paste it on the Sounds tab. See [The keys](sounds.md#the-keys).

**Can I use my own sound clips?**

Yes. Press **Upload a sound** on the Sounds tab, and give it trigger words, such as `glass`. See [Your library](sounds.md#your-library).

**What if the wrong sound played?**

On a sound from Freesound, press **Find another**. It costs nothing. See [Your library](sounds.md#your-library).

**Can I post a video that uses Freesound sounds?**

By default, only sounds whose license allows any use (CC0 and CC BY) are used, with their credit shown. See [The settings](sounds.md#the-settings).

**How do I get music under the scene?**

Turn on **Scene music** on the Sounds tab. It is off by default. See [Scene music](music.md#steps).

**Why does an old message have no music or background sound?**

It was directed before you turned them on. Press **Direct again** on it. This costs one Director call. See [Scene music limits](music.md#limits).

**Why is background sound not in my video?**

The Studio's downloads and videos do not include background sound. See [Background sound limits](background-sound.md#limits).

## Videos and the Studio

The Studio has its own list of questions and answers. See [Questions people ask, in the Studio guide](studio-tour.md#questions-people-ask).

## Privacy

**I deleted everything by accident. Can you get it back?**

No. Your data is kept by the Lumiverse you use, and none of it reaches me, so I have no copy to send you. If you exported a file before, press **Import from file** on the Settings tab. A file does not hold saved audio or your keys. Exporting one now and then is the only backup this extension makes. That is why deleting everything asks twice. See [Start again](studio.md#start-again).

**Something is missing and I did not delete it.** That is a bug, so please tell me. Say what is gone, what you pressed last and which version you have. See [Reporting a problem](getting-started.md#reporting-a-problem).

**What does Auto Foley send, and where?**

Your message goes to the Director's connection. Each line goes to your voice service. Earlier messages in the chat are not sent. See [What is sent, and where](privacy.md#what-is-sent-and-where).

## Still stuck?

1. Read the page linked under your question.
2. Make a report with **Debug info** on the Settings tab. See [Reporting a problem](getting-started.md#reporting-a-problem).
3. Ask in the [Auto Foley post](https://discord.com/channels/1484149939167821915/1573804219419590667) on the Lumiverse Discord server, or open a [GitHub issue](https://github.com/starlitcode/Lumiverse-Auto-Foley/issues). Say what you pressed and what you saw.

---

[Back to the README](../README.md)
