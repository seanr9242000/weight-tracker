# How Claude chats are run in this repo

Sean's rules for context and chats (set 2026-12-20). They apply to
every Claude chat working on Weight & Save.

## Budget and the context bars

- Each chat has a **200k-token budget**, even though the model's real
  window is larger. The `context-bars` mod draws three bars above the
  prompt: this chat's tokens out of 200k, the 5-hour window and the
  week (Pro plan). Green, then yellow, then red.
  - Chat bar: yellow from 120k, red from 150k.
  - 5-hour and week: yellow from 70%, red from 90%.
- Autocompact stays on near 400k as a backup only.

## Handoffs

- Past **150k**, the mod tells Claude so. At the next stopping point,
  before starting new work, Claude **asks Sean** whether to hand off.
  It never hands off without a yes.
- **Uncommitted work:** Claude asks to commit first (commits always
  need Sean's OK, see `CLAUDE.md`). If Sean says no, the handoff goes
  ahead and the new chat's brief lists the uncommitted files. Both
  chats share this folder, so nothing is lost.
- **The brief** for the new chat says: the one task, what's done, what's
  left, uncommitted files, decisions made and open questions. The
  progress logs stay the long-term record.
- **Point at sections, not whole files.** A brief never says "read the
  spec" or "read the progress log". It names the exact section, by
  heading or date, e.g. "spec section `E1. Restaurant database test`"
  or "the `2026-11-01 — Step D` entry in progress-log-summary.md".
  Every chat already reads `docs/current-state.md`, so a brief doesn't
  repeat it.
- **The old chat** is marked done and stays in its sidebar section.
  Archive it once its work is pushed.

## Startup reading

- A new chat reads only `docs/current-state.md` (one page) at startup,
  plus whatever sections its brief names.
- `docs/progress-log-summary.md` is the archive and isn't read at
  startup. Open it, or the detailed log or a spec, only when the task
  needs it, and read only the section you need.
- Whoever finishes a chunk of work rewrites `current-state.md` to
  match (see `CLAUDE.md`), so it never goes stale or grows past a page.

## One task per chat

- Each chat has one task or goal, named in its title.
- When Sean asks for something unrelated, Claude offers a new chat with
  a "New chat?" card and Sean chooses. Quick questions (a few tool
  calls) stay in the current chat.

## Sidebar sections and names

- Sections start with the project name:
  - **Weight & Save · Batch 1**: one chat per step, titled
    `<step> · <task>`, e.g. `E · Restaurant database test`.
  - **Weight & Save · Setup & questions**: setup and one-off questions,
    titled `Setup · <task>` or `Q · <question>`.
- A new feedback batch gets its own section (`Weight & Save · Batch 2`).
- A new chat is filed into its section and renamed when it starts.
