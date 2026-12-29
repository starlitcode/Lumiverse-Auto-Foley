---
paths:
  - "src/frontend.ts"
  - "docs/studio.md"
  - "docs/studio-tour.md"
  - "test/ui.mjs"
  - "assets/**"
---

# The Studio

- The Studio is a workspace of its own. With App manipulation it covers the
  whole screen through `ctx.ui.mountApp`. Without it, it opens in Lumiverse's
  extension window, as large as Lumiverse allows. Its background is solid, so
  nothing behind it shows. **Pattern in the Studio** (`studioPattern`) draws a
  pattern over that solid background, never in its place. Opening it from the
  drawer closes the drawer.
- Shortcuts work only inside the workspace, never while typing in a box, and
  never for a key another extension or Lumiverse already used. They never take
  Ctrl or Cmd with K or L, or Ctrl+Shift+U. A switch turns them all off.
- Every template's title, words, captions and names stand out from what is
  right behind them, shapes included, in a wide and a tall video. The check
  "template words over shapes" guards this. Each template has its own name and
  its own colors. Templates added together use different transitions.
- A group of templates made to share one layout, such as **Colors** and
  **Pride**, keeps that one layout. Only their colors differ. A change to the
  look of templates leaves those groups matching each other.
- A template sets every look setting, so nothing is left from the look before.
  It never changes the user's own text, pictures, fonts or projects. It uses
  only built-in transitions and built-in fonts. Its name and description are
  plain.
- A font is bundled only when its license allows it. Its license file is kept
  in the repo, and it is credited in the README's Credits.
- Built-in transitions and effects never flash, except the ones behind the
  **Show effects that flash** switch. That switch is off by default and asks
  first, with a warning about eyes and seizures. Built-in templates never use
  a flashing effect. Every calm built-in passes the frame-by-frame transition
  check.
- The Studio is for fun and ease. It offers built-in choices with a few simple
  settings each, not tools to build animations from scratch.
- Each part drawn on the video can be placed where the reader wants it. The
  title, the words and the pictures each have a starting place and **Move
  across** and **Move up or down** boxes, in percent of the frame. Shapes and
  stickers are dragged on the preview. A new part drawn on the video gets the
  same freedom.
- Make a video uses the look the preview shows, and the two match frame for
  frame.
- Only a button that names the Studio opens it: **Open the Studio**, **Go to
  the Studio** and **Open in the Studio**. A button outside the Studio that
  downloads or makes a video, such as **Download or make a video** on the
  Stage tab, goes to the drawer's **Studio** tab, where **Quick shortcuts** do
  it in one tap.
- A template being tried is never saved until **Use this template**. Every way
  out of the Studio puts the look back.
- The Studio's lessons are taught by a strict teacher with no name: the woman
  with red hair on the README's banner, a sound artist, sure of herself and
  dry. Her lines follow the panel's writing rules, with no contractions. A
  lesson is a list of steps: one that explains, one with a task the reader
  does (with **Skip this task**), and a quiz question. Only the best mark of
  each lesson (`lessonMarks`) and `studioTourSeen` are saved, and a template
  tried in a lesson is put back. A new part of the Studio gets a step in a
  lesson. `docs/studio-tour.md` lists every lesson and its quiz, with the
  answers, and its **Questions people ask** section matches the last lesson.
