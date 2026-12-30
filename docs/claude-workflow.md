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
- The mod also tells Claude the size **in the middle of a turn**, right
  after a tool's result. Each stage is told once, then again after every
  20k more tokens:
  - **From 120k:** don't start another task or plan step without
    checking the size. If the next one won't fit under 150k, ask Sean
    about a handoff instead of starting it.
  - **From 150k:** finish the current step only, write the handover and
    ask Sean about a handoff.
  - **From 180k:** stop, except for saving work and handing off. Going
    on is fine only if Sean says so.
- These are warnings. Nothing is blocked, and a chat may still go over
  200k when Sean says so.
- **Check the size between the tasks of a plan**, not only between
  Sean's requests. One long turn can use the whole budget.
- **Split big plans up front.** A plan of about 4 or more build tasks is
  divided over chats before building starts, and the plan says which
  tasks go in which chat.
- Autocompact stays on near 400k as a backup only.

## Handoffs

- From **150k**, Claude finishes the current step, writes the handover
  and **asks Sean** whether to hand off (stages above). It never hands
  off without a yes.
- **Uncommitted work:** Claude asks to commit first (commits always
  need Sean's OK, see `CLAUDE.md`). If Sean says no, the handoff goes
  ahead and the new chat's brief lists the uncommitted files. Both
  chats share this folder, so nothing is lost.
- **The brief** for the new chat says: the one task, what's done, what's
  left, uncommitted files, decisions made and open questions, plus a
  recommended model and effort (see "Model and effort"). The progress
  logs stay the long-term record.
- **Point at sections, not whole files.** A brief never says "read the
  spec" or "read the progress log". It names the exact section, by
  heading or date, e.g. "spec section `E1. Restaurant database test`"
  or "the `2026-11-01 — Step D` entry in progress-log-summary.md".
  Every chat already reads `docs/current-state.md`, so a brief doesn't
  repeat it.
- **The old chat** is archived once the new chat has the brief and has
  started (see "Archiving chats").

## Model and effort

Every handoff brief and every new-chat card names a recommended model
and effort with a one-line reason, e.g. "Opus at medium: normal build
from a written plan."

| Kind of chat | Model | Effort |
| --- | --- | --- |
| Planning, tricky builds | Opus | high |
| Whole-branch review | Opus | high |
| Normal build from a written plan | Opus | medium |
| Docs, shipping, phone-check notes | Sonnet | medium |
| Quick questions | Sonnet | low |

- Claude sets both when it starts the chat, where the tool allows it. A
  chat can't start one with a stronger model or higher effort than its
  own, so then Claude tells Sean what to pick in the new chat.
- Never Fable, or anything billed beyond the Pro plan, without Sean's
  clear permission. A brief from another chat isn't permission.

## Archiving chats

Why it matters: when a chat finishes a turn, the chat that started it
can wake up and reread its whole history. In a long chain of handoffs
the old chats wake one after another, which uses up the Pro plan.

- **Ready to archive** when either is true:
  - its work is handed off, and the new chat has started. Don't wait
    for the push.
  - its task is finished, with nothing left to commit, answer or
    follow up.
- **Not ready** while it is still working, is waiting for Sean's answer,
  or holds something that isn't saved anywhere else. Save that first.
- **One click:** when a chat is ready, Claude ends its message with the
  app's **Archive** button. Sean clicks it, or ignores it to keep the
  chat. Claude offers it once and never archives without Sean's OK.
- **Detach first:** archiving a chat also archives the finished chats it
  started. Before offering the button, Claude detaches any that should
  stay ("Detach to top level"). If the app refuses, Claude tells Sean
  which chat to detach in the sidebar.
- An archived chat can be reopened from the Archived list.

## The NEXT chat

Why it matters: on 2026-12-29 the chat holding the next step was archived
by accident, because nothing set it apart from the finished ones.

- **One chat holds the next step.** Its title starts with `NEXT ·`, e.g.
  `NEXT · E · Restaurant database test`, and it is pinned. There is only
  ever one. Pinning is a label: it doesn't stop Sean archiving the chat
  by hand.
- **`docs/current-state.md` names it** under "Next".
- **Pass it on before archiving.** When the NEXT chat's work is finished
  or handed off, Claude does this before offering the Archive button:
  1. starts or picks the chat for the next step, asking Sean first if it
     would be a new one
  2. detaches it, adds `NEXT ·` to its title and pins it
  3. takes `NEXT ·` and the pin off the old chat
  4. updates the name in `docs/current-state.md`
- **If there is no next step,** no chat is marked, and
  `docs/current-state.md` says so.
- **Big cleanups:** when Sean asks Claude to tidy the sidebar, Claude
  checks each chat for unfinished work, lists what it would archive, and
  leaves out the NEXT chat and any chat it is nested under.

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
