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
- **The old chat** is marked done and stays in its sidebar section.
  Archive it once its work is pushed.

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
