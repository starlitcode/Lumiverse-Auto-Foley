# The cast

## In short

- Everyone who speaks has a card on the Cast tab: the narrator, your personas, the characters and the NPCs.
- Each has their own voice, model and settings, and can speak through a connection of their own.
- People join the cast three ways: when they write a message, when the Director finds them, or when you add them.
- **Acting notes** tell the Director how to tag their lines. Only the Director reads them.

## How people join

| How | Marked as | When |
| --- | --- | --- |
| They wrote the message | Character, or Persona for your own messages | The first time one of their messages is performed |
| The Director found them | NPC, with an **Added by AI** badge | **Find new speakers** is on, and someone speaks who is not in the cast |
| You added them | Whatever you pick | You press **Add someone** |
| You removed them, and they speak again | As they were | See [Removing and restoring people](#removing-and-restoring-people) |
| They are in the chat on screen | Character, Persona or NPC | You press their microphone in **Who is voiced**, which adds them with **Do not voice** on |

Nobody joins the cast from one of Lumiverse's temporary chats. A temporary chat is for trying out a connection: it has no character or persona, and its replies come from a stand-in called Assistant. Their lines are read in the connection's own voice.

Anyone with no voice picked, whether the AI added them or you did, gets one the first time they speak. Auto Foley gives them one of your connection's voices that nobody else in the cast uses. It picks one that matches **Voice type**, and one whose description shares words with their **Acting notes**, when it can. How it tells a voice's gender is under [Male and female voices](#male-and-female-voices). The voice is saved on their card, the Log names it, and you can change it. The narrator is the one exception: with no voice picked, the narrator uses the connection's own voice.

### Male and female voices

Auto Foley reads a voice's gender from:

1. **The voice list.** ElevenLabs, Gemini and Cartesia say it for each voice.
2. **Fish Audio's tags.** Most of its voices are tagged female or male, and Lumiverse passes that on.
3. **The voice's own name and description**, such as "young woman" or "deep male voice". Common words for a man or a woman count in English and 13 other languages.

- The list of voices then shows it after the name, such as **Halden (male)**.
- When Fish Audio's tag says one and the voice's words say the other, Auto Foley believes neither.
- A voice with no gender found can still be picked for anyone, so pick those voices yourself.
- A voice of your own on Fish Audio with no tag can have a word such as "woman" or "man" in its name.
- Fish Audio's other tags, such as "calm" or "young", help match a voice to a person's **Acting notes**. Auto Foley reads them from Fish Audio's public page for the voice. It needs no key, and only the voice's ID is sent. A private voice has no public page. Reading them needs the **CORS proxy** permission. It is not done for a connection that goes through a proxy.

### Custom Gemini voices

A custom Gemini voice is one you designed or cloned with Google. They are at the top of the list of voices, under **Yours**. Gemini's own are under **Comes with it**.

- Someone new gets one of your custom voices only when its name matches theirs, and nobody else in the cast has it. The names under **Also called** count too.
- The whole of the shorter name has to match, from the first word. A voice named "Corin" fits Corin Ashdale. A voice named "Corin Vale" does not.
- Everyone else gets one of Gemini's own voices. You can still pick a custom voice for anyone yourself.
- On Google Vertex, the custom voices are listed only when the connection's **Region** is `global`.
- A custom voice you typed in by its ID shows its name once the list has it. You do not have to pick it again.
- **Refresh voices**, under **Voice**, brings in a voice you made after you opened Lumiverse. It is there for every connection whose list comes from the voice service.

### When a voice is deleted

A voice can be deleted on the voice service's website while someone in the cast still has it. Auto Foley does not pick a new voice for them by itself. It tells you, so you can choose:

- **On the Cast tab.** The person's card has a warning that names the voice, open or closed. It covers **Voice** and **Voices for moods**. Someone with **Do not voice** on has none.
- **When a line fails.** The Stage tab, the Log and the notification say which voice was not found and who uses it.
- **In Check my setup** on the Settings tab. It lists each person whose voice is gone.

What to do:

1. Open the person's card on the Cast tab.
2. Pick another voice under **Voice**, or under **Voices for moods** if the warning names a mood. The warning goes.
3. If you think the voice is still there, press **Refresh voices** to check again.

**Refresh voices** also takes deleted voices out of the list on every open card that uses the same connection. A deleted voice nobody has goes with no warning.

A voice known to be gone cannot be picked from **Voice** or **Voices for moods** on any card. Someone who still has it sees its name in the closed box, with the warning, and it is not among the choices when the box is opened. Once they have another voice, it is not shown at all. If the voice comes back, **Refresh voices** offers it again. Auto Foley does not give a voice known to be gone to someone who joins the cast.

For example, Orsolya uses a cloned voice named Copper Bell. You delete Copper Bell on the voice service's website and open Lumiverse again. Her card says that the voice “Copper Bell” is not in this connection’s list of voices, and that it may have been deleted. You pick Low Tide, and the warning goes.

What to know:

- The list of voices is read once each time you open Lumiverse, when the Cast tab opens. A voice you delete after that is found when a line fails, or when you press **Refresh voices** or **Check my setup**.
- The warning says "may have been deleted" because a voice can leave the list for another reason, such as a different key on the connection.
- When Google does not answer, Lumiverse lists only Gemini's own voices. The warning on a custom Gemini voice says so, and the voice can still be picked on the card of someone who has it.
- Lumiverse lists up to 100 Fish Audio voices. A Fish Audio voice that is not in the list is looked up on Fish Audio, and the warning shows only when its page is gone. This needs the **CORS proxy** permission. It is not done with 100 voices in the list, or for a connection that goes through a proxy. There, a deleted voice is found when a line fails.
- A voice you typed in by its ID has no warning on the card until a line fails, unless the list has shown its name before. A custom Gemini voice is the exception.

## A card

- **Picture.** Optional. **Choose a picture** picks one from your device, then a crop box opens. Drag the picture to move it, and use **Zoom**, or the mouse wheel, to zoom in. The circle shows what the round picture shows. **Use this** saves it with the cast, as a square 320 pixels on a side, so it is sharp in a video. A picture with see-through parts keeps them. **Cancel** keeps the picture you had. With none, the first letter of the name is shown. **Take it out** asks first.
- **Picture in videos**, under it. On by default. Off, the Studio's videos show no picture for this person, and no mood picture. Their name is still shown. The narrator has none, since narration has no picture.
- **Pictures for moods**, under it. Optional. A picture for each mood in **Moods for pictures**, for the Studio's videos. See [Pictures for moods](#pictures-for-moods).
  - **Use their Lumiverse picture** takes the picture of the character or persona in Lumiverse with the same name, display name or other name, cut to a square from the middle. If there is none, the card says so. If the person already has that picture, the card says so, and nothing changes.
  - **Use pictures from Lumiverse**, at the top of the Cast tab, does the same for everyone who has no picture yet. A picture already chosen is kept. It says how many it found.
  - Lumiverse's pictures are read the same way the panel reads your chat, so no permission is asked for.
- **Display name.** Optional. The name shown on the Cast tab and in the players, such as a nickname. The Director never sees it, and still finds a person's lines by **Name**. The narrator has one too, and the Director still calls them the Narrator.
- **Name** and **Also called.** Other names the story uses for this person, with commas, such as a first name or a title. The Director and the Decision model match a line to a person by any of these.
- **Who they are.** Character, Persona or NPC.
- **Group.** Shown when you have groups. See [Groups](#groups).
- **Voice type.** Used only to pick a voice for someone new.
  - **Any** picks from every voice, with no gender in mind.
  - **Female** and **Male** pick a voice the provider marks that way.
  - **Neutral** picks a voice the provider marks neutral. When there is none, it avoids voices marked female or male. Some providers, such as Gemini, mark every voice female or male, so there Neutral picks the same way as Any.
  - The Director sets **Neutral** for someone new only when the story says they are nonbinary, such as "they" for one person.
- **Connection.** Shown when you have more than one TTS connection. Empty uses Auto Foley's. See [Mixing engines](engines.md#mixing-engines).
- **Voice.** From that connection. Left on **Picked when they first speak**, they get a voice picked for them the first time they speak, as said under [How people join](#how-people-join). For the narrator, the empty choice is **The connection's voice**, and the narrator uses the connection's own voice. Press **Hear a sample** to compare voices. Each connection keeps its own voice for this person, and its own settings, such as **Speed** and **More settings**.
- **Or type a voice name or ID.** For a voice the list does not show, such as one you made or cloned, a Gemini voice name, or a voice file on a Chatterbox server. A name or ID that matches a voice in the list picks that voice. Anything else is sent as you typed it. It is saved when you leave the box.
- **Model.** Empty uses the connection's model. The line under it names the engine and what it can do. See [Voice engines](engines.md).
- **Or type a model ID**, under **Model**. For a model Lumiverse does not list yet. It replaces the model picked above, for this person. See [A model Lumiverse does not list](engines.md#a-model-lumiverse-does-not-list).
- **Stability.** ElevenLabs only. Lower is more expressive. On Eleven v3 it has three settings: Creative, Natural and Robust.
- **Similarity.** Eleven v4 only. ElevenLabs' guide says Eleven v3 does not use it.
- **Speed.** Fish Audio, Chatterbox, OmniVoice and Cartesia. Fish Audio's free models have none. ElevenLabs' guide says Eleven v3 and Eleven v4 do not use speed. Gemini has none either.
- **Voices for moods.** A fold under the voice. Optional. A voice for each mood in **Moods for pictures**, on this connection. See [Voices for moods](#voices-for-moods). The narrator has none.
- **More settings.** A fold under the voice, with only the settings their engine takes. **Back to defaults** clears them. A setting left as it is uses the voice service's own default, not the one saved on the connection in Lumiverse. See [Settings saved on the connection](engines.md#settings-saved-on-the-connection).
- **Language**, in **More settings**, on ElevenLabs, Gemini and Cartesia. Empty, the voice service tells the language of each line from its words. A code, such as `en-US` on Gemini or `en` on ElevenLabs, reads every line in that language.
  - Leave it empty for someone who speaks more than one language. For example, a person who flirts in French and talks in English then has the French lines read as French. With `en-US`, those lines may sound English.
- **Pronunciations for them.** Pairs such as `Ysmere = Iz-meer`, one on each line, used only in their lines. They come before **Pronunciations** on the Settings tab. See [Pronunciations](settings.md#pronunciations).
- **Acting notes.** A note for the Director, such as "restarts a sentence when interrupted, and goes silent for a moment before saying no". It holds up to 1000 characters. See [How much a box holds](#how-much-a-box-holds), and [Writing for each voice engine](writing.md) for what helps on each engine.
- **Do not voice.** Their lines are skipped.
- **Test their voice.** A block with **Sample line**, **Hear a sample**, **Make it again**, **Stop**, **Download** and **Use the built-in text**. **Hear a sample** speaks the sample line with these settings. It costs a few credits. See [Test their voice](#test-their-voice).
- **Duplicate** makes a copy of them. The narrator has none. See [Duplicating a person](#duplicating-a-person).
- **Remove** takes them out of the cast and keeps them under **Removed people**. See [Removing and restoring people](#removing-and-restoring-people). The narrator cannot be removed, since it reads everything outside quotes. If it were taken out, it would be added back at once. To skip narration, set **Narration** in the Settings tab to **Skip**.
- The narrator has no **Voice type**. A voice type is only used to pick a voice for someone new, and the narrator uses the connection's voice until you pick one.

### Fish Audio settings

On Fish Audio, **More settings** has every setting Lumiverse shows for Fish Audio. Each starts at Fish Audio's own default:

| Setting | Default | What it does |
| --- | --- | --- |
| Fish Audio direction | Empty | How they always sound, sent with every line of theirs. |
| Temperature | 0.70 | How much each take varies. Lower is steadier. Not on S3 Pro. |
| Top P | 0.70 | How wide the choice of sounds is. Not on S3 Pro. |
| Repetition penalty | 1.20 | Above 1 stops the voice repeating the same sound. Not on S3 Pro. |
| Volume (decibels) | 0 | Louder above 0, quieter below. Auto Foley holds it from -20 to 20. Not on a free model. |
| Steady loudness | On | Keeps lines at the same loudness. S2 models only. |
| Read numbers as words | On | Reads 42 as forty-two, and dates and units the same way. |
| Quality guard | Off | Asks Fish Audio to catch a bad take. Some models do not have it. |
| Keep the voice the same across parts | On | A long line is made in parts, and each part is sent with the part before it, so the voice stays the same. |
| Part length | 300 | How many characters Fish Audio makes at a time, from 100 to 300. Not on S3 Pro. |
| Shortest part | 50 | The fewest characters before a new part starts, from 0 to 100. Not on S3 Pro. |
| Most audio per part (tokens) | 1024 | A low number can cut a line short. Auto Foley holds it from 1 to 4096. |
| Early stop | 1 | Fish Audio's early stop setting for work done in batches, from 0 to 1. |
| Dictionary ID and version | Empty | A pronunciation dictionary you published on Fish Audio. Both are needed. |

A setting the person's model does not use is hidden. See [Fish Audio](engines.md#fish-audio) for why.

On Cartesia, **More settings** has **Volume**, from 0.5 to 2 and 1 by default, and **Language**.

## Pictures for moods

A person can have a picture for each mood, for the Studio's videos. A line is shown with the picture for its mood.

### The moods

**Moods for pictures**, at the top of the Cast tab, is one list of moods for the whole cast. It is on the Cast tab since the moods belong to the people and their pictures, not to one video.

Each mood has:

- **Name**, as shown beside each person's pictures.
- **Words that pick it**, one per line, such as `angrily`. They are matched whole, so `flat` does not match `flatter`.

And:

- **Add a mood** adds one at the end. Give it a name and words.
- **Move up** and **Move down** change the order. The order decides a tie.
- **Delete** asks first. Any pictures people have for that mood are taken out with it, from your account too. One mood is always left.
- **Back to built-in** puts the built-in moods and their words back. It asks first. Pictures for moods that are not built in are taken out.
- A renamed mood keeps its pictures, since each mood is kept by an id of its own.
- A list can have as many moods, with as many words, as you like.

### A person's pictures

- Open the person and open **Pictures for moods**, under **Picture**. Every mood in the list is there, so a new one can have a picture at once.
- Press **Choose** beside a mood. The same crop box opens as for the main picture.
- **Take it out** asks first. The main picture is used again for that mood.
- Each picture is kept on your account in a file of its own, so the cast stays small.
- **A picture for each mood**, in the Studio under **Show pictures**, turns them on or off for videos.

### How a line's mood is found

1. The words in the line's voice tags, its note on how it is said, and its tags in square brackets are matched against each mood's words.
2. The mood with the most matches is used. On a tie, the one higher in the list is used.
3. With no match, the scene's mood is matched against the words, such as scary or cozy. The first mood that has it is used.
4. With neither, or with no picture for that mood, the main picture is used.

### The built-in list

These are emotions that sets of character pictures use. A person's main picture is for every line no mood matches, so there is no neutral mood.

| Mood | Words |
| --- | --- |
| Joy | happy, happily, joy, joyful, joyfully, cheerful, cheerfully, delighted, excited, excitedly, elated, glad, gleeful, gleefully, beaming, brightly, warmly |
| Amusement | amused, laughs, laughing, laughter, chuckles, chuckling, giggles, giggling, snickers, grinning, playful, playfully, teasing, teasingly, teases, mischievous, mischievously, cheeky, smirking, smirks, sing-song, singsong, giddy |
| Love | love, loving, lovingly, romantic, tender, tenderly, affectionate, affectionately, adoring, adoringly, fond, fondly, sweetly, longing, devoted |
| Desire | desire, sultry, seductive, seductively, breathy, flirtatious, flirty, flirting, flirts, intimate, lustful, hungrily, aroused, needy, moans, moaning, panting, pants |
| Pride | proud, proudly, pride, smug, smugly, confident, confidently, triumphant, triumphantly, boastful, boastfully, haughty, haughtily, cocky, satisfied, pleased, preening |
| Relief | relieved, relief, reassured, thankful, thankfully, grateful, gratefully, unburdened |
| Embarrassment | embarrassed, flustered, blushing, blushes, sheepish, sheepishly, awkward, awkwardly, shy, shyly, bashful, mortified, stammers, stammering, stutters, stuttering |
| Surprise | surprised, surprise, shocked, startled, astonished, stunned, amazed, disbelief, gasps, gasping, wide-eyed |
| Curiosity | curious, curiously, intrigued, inquisitive, interested, wondering, mysterious, questioning, probing |
| Confusion | confused, confusedly, puzzled, baffled, bewildered, perplexed, uncertain, uncertainly, unsure, hesitant, hesitantly, lost |
| Suspicion | suspicious, suspiciously, suspicion, skeptical, skeptically, doubtful, doubtfully, dubious, dubiously, distrustful, distrustfully, mistrustful, wary, warily, guarded, guardedly, cagey, accusing, accusingly, narrowed |
| Serious | serious, seriously, solemn, solemnly, grave, gravely, stern, sternly, grim, grimly, firm, firmly, earnest, earnestly, somber, sober, soberly, focused, intent, intently, resolute, determined, steely, businesslike |
| Concern | concerned, concern, caring, comforting, comfortingly, reassuring, reassuringly, soothing, soothingly, sympathetic, sympathetically, kindly, protective, protectively, consoling, compassionate |
| Disappointment | disappointed, disappointment, deflated, crestfallen, discouraged, dismayed, regretful, regretfully, resigned, defeated, downcast |
| Annoyance | annoyed, irritated, irritably, exasperated, huffs, huffing, grumbles, grumbling, impatient, impatiently, sarcastic, sarcastically, dryly, flatly, curt, curtly, coldly |
| Disgust | disgusted, disgust, revolted, repulsed, nauseated, sickened, sneers, sneering, scornful, scornfully, contemptuous, contemptuously, disdainful, disdainfully, repelled, grimaces, grimacing |
| Anger | angry, angrily, furious, furiously, enraged, livid, shouts, shouting, yells, yelling, roars, snaps, snapping, snarls, growls, seething, bitter, bitterly, hostile |
| Sadness | sad, sadly, sorrowful, mournful, tearful, tearfully, crying, cries, sobs, sobbing, sniffles, heartbroken, grieving, choked, despairing, wistful, wistfully, dejected |
| Fear | scared, scary, afraid, frightened, terrified, fearful, fearfully, horrified, panicked, panicking, trembling, shaky, shakily, whimpers, whimpering |
| Nervousness | nervous, nervously, anxious, anxiously, tense, tensely, uneasy, worried, worriedly, jittery, fidgeting, fidgets, strained |

The words scary, tense and mysterious are there for the scene's mood. A calm, cozy or action scene uses the main picture. When an update changes the built-in list and you have your own, a notice says so, and your list is not changed.

If you have a picture or a voice for a mood that is no longer built in, such as Calm or Tense, the moods you had are kept as your own list, so nothing is lost. **Back to built-in** takes the new list.

## Voices for moods

A person can have a voice for each mood. A line in that mood is said in that voice. Their other lines use their usual voice.

### In short

- Open the person on the Cast tab, and open **Voices for moods**, under their voice.
- Each mood in **Moods for pictures** is one line, with the voice it uses, such as "Anger: Their usual voice". Tap it to change the voice.
- A mood can use a voice from the list, or a custom voice typed in by its name or ID.
- A line's mood is found the same way as for a mood picture. See [How a line's mood is found](#how-a-lines-mood-is-found).
- Each connection keeps its own voices for moods, as it keeps its own voice.

### Steps

1. Open the person on the **Cast** tab.
2. Open **Voices for moods**.
3. Tap a mood. It opens to **Voice** and **Or type a voice name or ID**.
4. Pick a voice from **Voice**. Or type a voice the list does not show, such as one you made or cloned, and leave the box.
5. Leave the moods you do not need on **Their usual voice**.
6. Play a message. Each of their lines is matched to a mood. A mood with a voice picked uses it.

### What to know

- **Voice** lists the voices of the connection the person speaks through. Type a voice the list does not show in the box.
- **Or type a voice name or ID** works the same as the box under their voice. A name or ID that matches a voice in the list picks that voice. Anything else is sent as you typed it. It is saved when you leave the box.
- Each mood keeps its own voice, so one person can have several custom voices.
- The narrator has no voices for moods. Narration has no mood.
- Saved audio is made again for a line whose voice changes.
- A mood that is deleted from **Moods for pictures** no longer picks a voice.

### An example

Tamsin Reyke is a made-up character with the voice Lark. Under **Voices for moods**, **Anger** has the voice Grit, picked from the list. **Fear** has `tamsin-shaken`, a cloned voice typed in the box.

The Director writes a scene that starts with the scene's mood `scary`:

| Line | Its mood | Voice |
| --- | --- | --- |
| `[angrily] Who left the gate open?` | Anger, from its tag | Grit |
| `Keep close to the wall.` | Fear, from the scene's mood | `tamsin-shaken` |
| `[laughs] It is only the wind.` | Amusement, which has no voice picked | Lark |

## Expressions in Lumiverse

A character in Lumiverse can have expressions: a picture for each emotion, which Lumiverse shows beside the chat. Auto Foley can change it with each line the character says.

### In short

- Turn on **Change the character’s expression as they speak**, on the Settings tab, under **Look**. It is off by default.
- Each line a character says is matched to a mood, the same way as for a mood picture. See [How a line's mood is found](#how-a-lines-mood-is-found).
- Lumiverse then shows that character's expression for the mood while the line plays.
- It asks no model, so it spends nothing.

### Steps

1. In Lumiverse, give the character expressions and turn them on. This is on the character, under **Expressions**.
2. On Auto Foley's **Settings** tab, turn on **Change the character’s expression as they speak**.
3. Play a message. As each of their lines starts, Lumiverse shows the expression for its mood.

### How a mood finds an expression

The labels of the character's expressions are checked against the mood, without case, in this order:

1. The mood's name, such as `Anger`.
2. The mood's id, such as `angry`.
3. The mood's words, from the top, such as `suspicious`.

The first label that matches is shown. The built-in moods are named after the emotions most expression sets use, so most labels match by name. To match a label that does not, add it to a mood's **Words that pick it**, under **Moods for pictures**.

### How a speaker finds a character

- Only the characters of the open chat are used, and only those with expressions turned on in Lumiverse.
- A person's name on the Cast tab, their display name or another name they go by is matched to the character's name, without case.
- A first name matches too, such as `Odile` for `Odile Varga`, when no other character in the chat has that first name.
- Narration, the narrator and your own persona have no expression.

### An example

Odile Varga is a made-up character. In Lumiverse she has these expressions: `neutral`, `anger`, `Suspicious` and `joy`. The Director writes these lines:

| Line | Its mood | Expression shown |
| --- | --- | --- |
| `[angrily] Who moved my charts?` | Anger | `anger`, by the mood's name |
| `Stay by the door.` | Fear, from the scene's mood `scary` | No change: she has no expression for Fear, so `anger` stays |
| `[suspiciously] You were here all night?` | Suspicion | `Suspicious`, from the word suspicious |
| `[cheerfully] Fine. Toast, then.` | Joy | `joy`, by the mood's name |

### What to know

- A line with no mood, or with a mood the character has no expression for, leaves the expression as it is.
- The expression stays after the message ends, until Lumiverse or the next line changes it.
- The characters' expressions are read once for each message played. A change made in Lumiverse counts from the next message.
- A card that holds several characters, each with expressions of their own in groups, is not changed. Lumiverse does not let an extension set those.
- Lumiverse's own expression detection still runs when a reply ends, if you have it on.
- When it cannot work, the Log says why once for each message: no character in the chat has expressions turned on, a character could not be read, or this version of Lumiverse cannot change an expression from an extension.

## Test their voice

**Test their voice** is a block near the end of each person's card. It plays a line in their voice, with their settings, and shows what was sent.

### In short

- **Sample line** is what **Hear a sample** says. Empty, it says the built-in line, shown in gray in the box.
- **Hear a sample** asks the voice service and plays the answer. The same line with the same settings plays from saved audio after that.
- **Make it again** asks the voice service for a new take of the same line. See [The same line said another way](#the-same-line-said-another-way).
- **Stop** calls off a sample still being made, or stops one playing.
- **Download** saves the sample last heard as a file, such as for a bug report. After a reload, it saves their sample from saved audio. It asks the voice service nothing.
- **Use the built-in text** asks first, then empties the box, so the gray line is used again.
- A line under the heading says what it sends on their engine.
- The line under the buttons says what was sent, word for word, and how many characters. It names each instruction sent with the line, and says it is not read aloud.

### Steps

1. Open the person on the **Cast** tab, and pick their voice.
2. Type a line they would say in **Sample line**, or leave it empty.
3. Press **Hear a sample**. The line under the buttons counts the seconds while it waits.
4. Listen. The line under the buttons now says what was sent.
5. Change the voice or a setting, and press **Hear a sample** again to compare.
6. To keep or share what you heard, press **Download**.

### The same line said another way

1. Press **Hear a sample** once. **Make it again** is gray until their sample has been heard or is in saved audio.
2. Press **Make it again**. The voice service is asked again, and the new take plays.
3. Press it again for another one.

- Each press costs about the same as the first sample. It does not ask first.
- The new take replaces the old one in saved audio, and **Download** saves the new one. To keep a take you like, press **Download** before you make another.
- When the new take fails or you press **Stop**, the old one stays in saved audio.
- The voice service decides how different a new take sounds. With the same line and settings, it can come out close to the last one.
- For a certain way of saying it, change what is sent: add a tag their engine can read to **Sample line**, such as `[whispers]`, or write a **Gemini style** or **Fish Audio direction** in **More settings**. Then press **Hear a sample**.
- On your own Chatterbox server, a **Seed** other than 0 in **More settings** gives the same take every time. Set it to 0 for new ones.

### Deleting one sample

1. Open the **Settings** tab and find **Keep saved audio**, in the **Playing** card.
2. Open **Saved samples** under it. Each sample is listed under its person, with its line, the voice it was made with and the day it was last played.
3. Press **Play** to hear one, with nothing spent.
4. Press **Delete** on the one you do not want. It asks first.

- Only that sample goes. Your other samples and the audio of your messages stay.
- If a message has the very same line, voice and settings, it shares that audio, so its line is made again the next time it plays.
- A sample kept by an older version is not listed at first. Open its person on the **Cast** tab, with the same line and settings as when it was made, and it is.
- With **Keep saved audio** set to **Do not keep it**, **Saved samples** is hidden.

### What it sends

- The sample line, with tags in square brackets fitted to their engine, the same as in a message. A tag the engine cannot read is taken out. On Gemini 3.8, a tag for how it is said, such as `[nervously]`, goes in the note beside the line instead. See [Voice engines](engines.md#gemini).
- Write tags in square brackets on every engine, Gemini 3.8 too. Auto Foley turns them into Gemini's angle brackets when it sends the line. Angle brackets you type yourself are taken out, and the word inside is read aloud: `<sigh>` is said as the word "sigh".
- **Pronunciations for them** and **Pronunciations** on the Settings tab are put in, the same as in a message.
- Their voice, model and **More settings**.
- On Gemini 3.8, their **Gemini style**, if they have one, as a note beside the line, then any tag moved out of the sample line. Gemini follows it and does not read it aloud. With neither, an empty style is sent, so no style saved on the connection is used.
- In a message, the Director also writes a note for each line, after the Gemini style. The sample has none, since the Director is not asked. See [What it sends](writing.md#what-it-sends) in Writing for each voice engine.
- On Fish Audio, their **Fish Audio direction**, if they have one, at the start of the line in square brackets. Fish Audio follows it and does not read it aloud. The line under the buttons shows it there, and says what it is.
- Their **Acting notes** are not sent. Only the Director reads them, when it writes the tags and notes for a message.

The Director never reads the sample line.

### An example

Odile speaks through Gemini 3.8. Her **Gemini style** is "says numbers slowly and everything else fast".

1. In **Sample line**, type `Third bell already? [short pause] Then the ferry left without us.`
2. Press **Hear a sample**.

Gemini is sent the text `Third bell already? <short pause> Then the ferry left without us.` Gemini writes its tags in angle brackets, so `[short pause]` becomes `<short pause>`.

It is sent her Gemini style as the note beside it: `says numbers slowly and everything else fast`

The line under the buttons says:

> Sent 65 characters. Text: “Third bell already? <short pause> Then the ferry left without us.” Note sent beside the text, not read aloud: “says numbers slowly and everything else fast”

### What to know

- The built-in line is written for each kind of engine, so the voice acts a tag it can read. When their connection or model changes, the gray line changes with it.
- **Hear a sample** is gray while a sample is being made, so one press cannot pay for the same sample twice. So is **Make it again**.
- Unless **Keep saved audio** on the Settings tab is set to **Do not keep it**, the same line with the same settings plays the saved audio again. The line under the buttons then says nothing was spent.
- With a price in **Voice price, per million characters** on the Settings tab, the line under the buttons also says about how much the sample cost.
- **Stop** on a sample still being made may still cost credits, if the voice service already started on it.
- **Download** saves the audio as the voice service sent it, so its type depends on the engine, such as MP3 or WAV. The file ending matches the audio. The file is named `auto-foley sample`, then their name and the day, such as `auto-foley sample Odile 2026-12-04.mp3`. With **Show names** off in the Studio, their name is left out.
- After a reload, **Download** gets their sample from saved audio, when the same line with the same settings is kept there. If it is not kept, **Download** is gray until you press **Hear a sample**. With **Keep saved audio** set to **Do not keep it**, only a sample heard on the open page can be downloaded.
- **Sample line** holds up to 300 characters.

## How much a box holds

These boxes on a card have a limit:

- **Acting notes**: 1000 characters.
- **Sample line**: 300 characters.
- **Fish Audio direction**, in **More settings**: 300 characters.
- **Gemini style**, in **More settings**: 300 characters.

How it works:

- A count under each box shows how many characters are used, such as "700 of 1000 characters".
- The count turns bold near the limit.
- The box stops taking text at the limit. What you see in the box is what is saved.
- **Acting notes** can have several lines, such as one line for each habit. The Director gets them with the line breaks.
- **Gemini style** and **Fish Audio direction** can be typed on several lines, but each line break is saved and sent as a space. End each line with a comma or a period, so two of them do not run together. The next time the card opens, the box shows them as one line.
- **Expand** has the same limit and count.

Why the limits are there:

- **Acting notes** is read only by the Director. It is never sent to the voice engine, so the limit is the same for every model.
- Each time the Director writes a script, it gets the note for every person in the cast. Long notes for a big cast make each script slower to write and cost more.
- **Fish Audio direction** and **Gemini style** are sent to the voice service with every line that person says, so Auto Foley keeps them short.

## Groups

Groups sort the cast on the Cast tab, such as one group for each story. They change nothing about how anyone sounds.

1. Press **New group**. The group editor opens.
2. Type the group's name.
3. Switch on each person who goes in it. A person is in one group at a time, so switching on someone from another group moves them.
4. Press **Save**. **Cancel** closes the editor and changes nothing.
5. Tap a group's name to open or close it.

- **Edit** opens the same editor to change the name or who is in it.
- Two groups cannot have the same name, and capitals do not make a name different. **Save** says so and keeps what you typed. Groups that shared a name before this keep it until you rename one.
- You can also open a person and pick their group under **Group**.
- Nothing in the editor is selected when it opens, so a phone keeps its keyboard down until you tap the name box.
- **Delete** asks first. The people in it stay in the cast, outside any group.
- Groups follow your account, and go with the cast in an export and in **Start again**.

## Duplicating a person

**Duplicate**, at the bottom of a person's card, makes a new person with the same voice and settings. Use it for someone who sounds similar, or to try another voice and keep the first one as it is.

1. Open the person's card and press **Duplicate**. The copy opens, named after them with a number, such as Mara 2.
2. Type its own **Name**. Until you do, no lines go to it, so the two are not mixed up.
3. Change anything else you want. The two cards are separate, so a change on one does not reach the other.

What is copied:

- **Copied:** the connection, voices, model, settings, **Voices for moods**, **Pronunciations for them**, **Acting notes**, sample line, group, picture, **Pictures for moods**, **Who they are**, **Voice type** and **Do not voice**.
- **Not copied:** **Also called** and **Display name**, since they belong to the first person. A color picked for one person in the Studio stays with the first person too.

What to know:

- Duplicating costs nothing. Nothing is sent to a voice service.
- Pictures for moods are saved one at a time, so they can show on the copy a moment later. If one cannot be saved, a notification says so.

For example, Mara and her sister Ilse sound alike. You press **Duplicate** on Mara's card, name the copy Ilse, and raise her **Speed** a little. Mara stays as she was.

## Removing and restoring people

In short:

- **Remove** does not delete anyone. They go to **Removed people**, at the bottom of the Cast tab, with everything you set for them.
- **Restore** brings them back. So does speaking again.
- **Delete for good** is the one that deletes them.

**Removed people** shows once someone is in it. Press it to open the list. Each person has their name, their picture, the day they were removed and two buttons:

- **Restore** puts them back in the cast, near their old place, and opens their card. Their voices, settings, notes, other names, group and pictures are as they were, **Pictures for moods** and a color picked for them in the Studio included. Nothing is sent anywhere and it costs nothing.
- **Delete for good** deletes all of that. It asks first, and there is no undo. With two or more people in the list, **Delete all for good** is below them.

**When a removed person speaks again.** They come back by themselves with all they had, and the Log says so. This works the same way as [joining](#how-people-join): when they write a message, or when the text or the Director names them as the speaker. If **Do not voice** was on for them, it still is. With **Find new speakers** off, they come back only when they write a message, or when an out-of-character note names them and is read in their voice. To start over with someone, press **Delete for good**, and they are added as new the next time they speak.

What to know:

- If someone in the cast has the same name now, **Restore** asks whether to swap the two. The one in the cast goes to **Removed people**, so neither is lost.
- If their group was deleted, they come back in no group.
- **Find someone** searches the removed people too.
- There is no limit on how many are kept. They go with the cast in an export, a full backup and **Start again**. A file you import adds its removed people to yours.
- People removed in a version before 1.44.0 were deleted, so they are not in the list.

For example, you remove Odile after her part of the story ends. Ten messages later the reply says, "Ring it," Odile said. Her card is back in the cast with the voice you picked, and the Log says, "Brought back from Removed people, with the settings they had: Odile."

If you only want someone to be silent for a while, turn on **Do not voice** on their card.

## Picking several people

**Select**, next to **New group**, lets you pick several people at once.

1. Press **Select**. A tick box shows beside each person, in place of the dots.
2. Tick the box for each person you want. **Select all** picks everyone, and **Select none** clears it.
3. Press **Put them in it** to put them all in the group picked above it. **No group** takes them out of their groups.
4. Or press **Remove** to move them all to **Removed people**. It asks first.
5. **Done** ends picking without changing anything.

The narrator has no tick box, since it cannot be removed.

## Sorting and moving people

**Sort the cast**, under **New group**, says how people are listed:

- **By kind**, the first choice: the narrator, your personas, the characters, then the NPCs.
- **A to Z** or **Z to A**, by name.
- **By voice type**: female, male, neutral, then any. Inside each, A to Z.
- **My own order**: the order you dragged them into.

Inside a group, people are sorted the same way. Groups stay in their own order.

To put people in your own order:

1. Hold the six dots on the left of a person or a group.
2. Drag up or down. The others move out of the way.
3. Let go. The new order is kept.

What to know:

- A person moves within their own list: their group, or the people outside any group. To put someone in another group, use **Edit** on the group, or **Group** on the person.
- On a keyboard, tap the dots, then press the up or down arrow key to move one place.
- Near the top or the bottom of the drawer, the drawer scrolls while you hold.
- Dragging someone switches **Sort the cast** to **My own order**. Your order is kept when you pick another way to sort, and comes back when you pick **My own order** again.
- The floating player lists the cast in the same order.
- The order follows your account.

## Finding someone

With a large cast, **Find someone**, at the top of the Cast tab, lists only the people you look for.

1. Type part of a name in the box.
2. Only the people whose name, display name or other names hold what you typed are listed, with how many match.
3. Clear the box to see everyone again in their groups.

- Capital letters do not matter.
- People cannot be moved while the list shows only some of them.
- What is typed is kept while the page is open, and not saved.

## Group chats

Auto Foley names no character in its prompt and assumes nothing about who plays whom. In a group chat, each message's author joins the cast, and the Director picks speakers from everyone in it.

---

[Back to the README](../README.md)
