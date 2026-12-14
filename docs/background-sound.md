# Background sound

## In short

- **Background sound** plays a loop for the place a scene is in, such as rain on a roof or a busy market, under the voices.
- It is apart from **Scene music**. Each can be on without the other.
- It is off by default. Turn it on in the **Sounds** tab.
- The Director names the place on the line a scene starts, and up to three sounds for it, such as dryers and rain. Each is loud, medium or faint. The loops play together until the place changes.
- The loop comes from your sound library. With none that fits, one can be found on Freesound, with your Freesound key. It is free, and it is kept in your library.
- It fades in and out, goes down while someone speaks, and pauses with the performance.
- Its volume is **Background** in the Mixer, on the Stage tab.
- The Log says which loop plays, and why it was picked.

## Steps

1. Open the **Sounds** tab and switch on **Background sound**.
2. To have loops found for you, save a Freesound key on the same tab, and leave **Where background sound comes from** on **Your library, then Freesound**.
3. To use your own loop, upload it under **Your sound library**. Pick **Not music, a background sound** under **Music for**. Type the places it is for in its trigger words, such as `harbor, docks`.
4. Play a message. The Log says which loop plays for which place.
5. Set how loud it is with **Background** in the Mixer, on the Stage tab.

## Several sounds at once

- On the line a scene starts, the Director can name up to three sounds for the place, each with a level: loud, medium or faint.
- Each sound gets a loop of its own, picked the same way as below.
- A loud loop plays at the **Background** volume. A medium one plays at 60% of it, and a faint one at 30%.
- When the next scene keeps a sound, its loop goes on playing at the new level, and is not looked for again. The others fade out.
- When the Director names no sounds, the place itself is the one sound, as before.

## How a loop is picked

1. The Director names the place on the first line of each scene, such as "tin roof shed in the rain". It names a new place where the story moves somewhere else. Each sound it names for the place is looked for the same way.
2. A background sound in your library whose trigger words are all in the place is used. When more than one fits, the longest trigger words win. Your own uploads and links come before found ones.
3. Otherwise, a background sound whose name holds at least half of the place's words is used.
4. Otherwise, with **Where background sound comes from** set to **Your library, then Freesound**, Freesound is searched for the place's first words with "ambience" after them, such as "tin roof shed rain ambience". If nothing is found, fewer words are tried.
5. A loop found on Freesound is between 20 seconds and 4 minutes long. It is kept in your library, marked as a background sound, with the place as its trigger words. The same place then plays it again, with no search.

- Small words such as "the" and "in" are left out when places and names are compared.
- A background sound is never played as a sound effect or as music.
- A loop found on Freesound keeps its credit: its name, who made it, its license and its page. The Log names who made it when it plays. **Freesound licenses**, under **Get new sounds**, applies to it too.
- **Find another**, on a loop found on Freesound, looks for another recording of the same place.

## What it sends

- **To the Director**: `"scenes": true` in its rules, and the list of moods. It also sends `"background_sounds": true`. It sends back a `"scene"`, a few words naming the place, on the line a scene starts, and can send a `"background"` there: up to three sounds, each with a `"sound"` and a `"level"`. It is the same call as before, so it costs nothing extra. The rules it follows are in its prompt, which can be read and changed on the Director tab. See [The prompt](director.md#the-prompt).
- **To Freesound**, only when your library has no loop for a place and **Where background sound comes from** allows it: the place's words with "ambience", with your Freesound key. See [Privacy](privacy.md).

## An example

Odile and Brannoch are made-up characters. The reader has no background sounds yet, and a Freesound key saved.

1. The message starts in a shed while it rains. The Director names the place "tin roof shed in the rain" on the first line.
2. The library has no loop for it. Freesound is searched for "tin roof shed rain ambience", and a recording of rain on a roof is found and kept.
3. The loop fades in over about two seconds. While the narrator and Odile speak, it sits at 45% of the Background volume.
4. Later in the message, they walk to the forest. The Director names the place "quiet forest" there.
5. The rain fades out as a forest loop fades in.
6. The message ends, and the forest loop fades out.
7. A later scene in "the tin roof shed" plays the rain loop from the library. Its trigger words "tin roof shed rain" are not all in that place, but its name, "Rain on a tin roof, long loop", shares "tin roof", two of the place's three words. Small words such as "the" do not count.

## Settings

| Setting | Where | Default | What it does |
| --- | --- | --- | --- |
| **Background sound** | Sounds tab | Off | Plays up to three loops for the place of each scene. |
| **Where background sound comes from** | Under **Background sound** | **Your library, then Freesound** | **Your library only** never searches Freesound. |
| **Lower the background while someone speaks** | Under **Background sound** | On | The loop goes to 45% of its volume while a voice plays. The narrator counts as a voice. |
| **Background** | Mixer, on the Stage tab | 30% | How loud the loop is. **Mute** in the Mixer is for this page only. |

## Limits

- A message directed before **Background sound** was turned on has no places, unless backgrounds in the Studio asked for them. Press **Direct again** on it to get them.
- The Studio's downloads and videos do not include background sound.
- A loop that starts and ends at different points can be heard where it starts again. Recordings made as loops sound the best.

---

[Back to the README](../README.md)
