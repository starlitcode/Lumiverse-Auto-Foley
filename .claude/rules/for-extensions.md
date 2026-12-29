---
paths:
  - "src/**"
  - "docs/for-extensions.md"
---

# Reading for other extensions

- Another extension asks Auto Foley to read text with the page event
  `auto-foley:read`, and Auto Foley answers with `auto-foley:started`,
  `auto-foley:finished` and `auto-foley:failed`, each with the request's id.
  `auto-foley:ping` is answered with `auto-foley:status`. The names and fields
  are a promise to other extensions: change them only on purpose, and keep
  `docs/for-extensions.md` the same as the code.
- A request is directed and played like a reply, with no message: it is never
  saved to a message or kept as a script, and the name it gives joins no cast.
  **Read for other extensions** (`readForOthers`) turns it off.
