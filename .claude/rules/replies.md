---
paths:
  - "src/**"
  - "test/**"
---

# Reading a reply: thinking, trackers and refusals

## Thinking formats

- All three extensions recognize the same thinking formats. A new one goes
  into all three, with a test for it closed and a test for it opened with no
  closer, and a row in the docs tables of Auto Retry (`docs/detection.md`) and
  Auto Refine (`docs/prompt.md`). Auto Foley takes thinking out of a message
  before it is read, with the same formats.
- A Prefix and Suffix saved on a connection in Lumiverse's Reasoning settings
  are read with `spindle.connections.list`, from
  `reasoning_bindings.settings`. The global Reasoning settings cannot be read
  by an extension.

## Trackers and tags

- Trackers with no dash or colon in the tag name are found by the code between
  the marks `tracker blocks` and `end of tracker blocks`: tags in double square
  brackets (`bracketTags`), JSON with no tag around it (`jsonSpans`) and a
  preset's own plain tags (`dataBlocks`). It is the same text in all three
  extensions, and a test checks it by its mark, so a change goes into all
  three with the new mark in each test. It never takes the whole reply, and a
  quotation in a tag is story.
  `replaceOthers` and `leaveOut` use it. JSON and plain tags follow **Leave out
  trackers and status blocks**; blocks in brackets are never read.
- A tag name with a colon is not always a tracker. A preset can set the color
  and tone of a line with one, `<copper:low>"..."</copper:low>`, closed by the
  whole name or by the color alone. `othersIn` tells the two apart, and its
  comment says how. It is the same code in Auto Refine and Auto Foley, so a
  fix goes into both.
- A block whose tag name has a dash or a colon in it, such as
  `<path-pick>...</path-pick>` or `<ledger:room>...</ledger:room>`, is never
  read, with what is inside it. HTML has no tag names with either, so such a
  block was written for an extension or a preset: buttons, stats or saved
  state. Auto Refine hides the same blocks from the rewrite. One left open,
  with no closer, runs to the end of the reply, since a reply can stop
  part-way through a tracker.
- A tracker a preset writes in one of the reader's **Extra thinking tag
  names** is never read. A closer in one of these names with no opener and no
  words after it, at the end of the reply, is a tracker whose opener the model
  left out: only the closer goes, and the story is read. Auto Retry and Auto
  Refine use the same rule.
- A tag the reply stopped inside, such as `<beacon kind="lo`, is not read
  (`withoutHalfTag`). It is the same rule as Auto Refine's `HALF_TAG`.
- A code block left open at the end of a reply counts as a finished one
  (`closeOpenFence`). It is the same rule as Auto Refine's `OPEN_FENCE`.
- A blank Braille character, U+2800, between words is a space: some presets
  have the model write one for every space. German and Czech close a quotation
  with the mark that opens one in English, and `evenMarks` turns such a pair
  into the English one, in place, before quote marks are counted.

## Refusals

- The refusal lists the three extensions share also hold the common ways a
  model refuses in Spanish, Portuguese, French, German, Italian, Russian,
  Chinese, Japanese and Korean. They are meta wording a character does not
  say, such as "as an AI" or "this request". A new phrase in any language gets
  a refusal it catches and a story line close to it that it must not. The
  lists are the same in all three, which a test checks by their mark.
