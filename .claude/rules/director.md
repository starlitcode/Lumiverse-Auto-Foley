---
paths:
  - "src/**"
  - "docs/director.md"
  - "docs/writing.md"
---

# The Director

- The Director is a second model, asked with `spindle.generate.quiet`. It
  marks each line with voice tags and sounds, and picks speakers.
- It never changes a word. Every line is checked with `sameWords`, and a line
  that fails is read as written, with a note on the Stage tab.
- The built-in prompt has a voice of its own: a director running a recording
  session, who talks about the booth, the read and the mic. It shares Auto
  Refine's shape (XML-tagged sections, a human voice with contractions and
  some swearing, varied sentence shapes) but none of its lines or openers, and
  the owner notices a copied one. It uses none of the patterns it tells the
  model to cut, such as "not X, not Y", a list of three, or a list where every
  item starts with "a". This is the one place a metaphor or a contraction is
  used. Docs, comments and panel text stay plain.
- The built-in prompt, notes, Decision questions and patterns carry a mark
  worked out from their text (`builtInMark`). Changing that text tells every
  user with their own version that it has changed, so do it on purpose.
- Every built-in text sent to a model, the prompt, engine notes and questions
  alike, uses none of the words or phrases it tells the model to cut, such as
  "just", "actually", a stock phrase or a worn-out tag. A model copies the
  words it is given. A sentence that asks the model for nothing is cut.
  Built-in text works for a model that thinks and one that does not, and for a
  small local model as well as a large one.
- The prompt names no character and uses no `{{user}}` or `{{char}}`, so it
  suits group chats.
- No stock voice words, such as gravelly, husky, sultry, clipped, sharp or
  deliberate, in hints, placeholders, docs or examples. Say what a listener
  would hear: how fast, how loud, where they stop, what changes. The built-in
  prompt's **stock_voice_words** section tells the Director the same, and
  **worn_out_tags** names the TTS habits to avoid. The voice lists from each
  provider keep their own descriptions.
- No whispering and nothing "barely": no `[whispers]`, `[whispering]` or
  `[barely ...]` in the prompt, the engine notes, hints, docs or examples,
  except where **worn_out_tags** or the switch itself names them. `WORN_TAG`
  in the backend takes such a tag, or a style note with those words, out of
  what the Director writes before it is spoken. The switch **Whispers and
  "barely"** (`whispersOn`, off by default) keeps them, and the Director is
  told so with `whispers` in its rules.
- An example is never the first phrasing that comes to mind, such as "slow and
  quiet" or "just above a whisper". It is specific to one case, and says what
  a listener would hear.
- The paragraph about adults stays word for word unless the owner asks for a
  change. `test/repo.test.ts` checks that `docs/director.md` quotes it
  exactly.
- The text wins over a sure Decision pick in two cases: a named action beside
  the quote (`scene.beats`), and one person going on after a speech tag in the
  same paragraph (`goesOn`). The pick is dropped and the Director gets the clue.
  `goesOn` stays strict, since anyone else between the quotes can be the one
  answering.
- `readScene` names a speaker with no model asked, so a wrong name there is
  never corrected. A name from another paragraph counts only when the tag can
  belong to nothing but the quote (`tagsQuote`). Test a change to it with
  someone who is not in the cast too, since nothing matches their name.
- The optional Decision model, with `spindle.decisions.evaluate`, picks
  speakers and gives the chance a line describes a sound. Every reason it
  cannot be asked is said in plain words in the Log, and the Director then
  does the whole job.
