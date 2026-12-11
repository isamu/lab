<!-- chaff-sample
rule: emoji-bullet
genre: blog/tech
file: post.md
-->

# List items that open with an emoji (`emoji-bullet`)

**Where it helps:** blog posts, team notices, how-to notes. A chat reply pasted into a document keeps its list items in the "- ✅ ..." or "1️⃣ ..." form.

## Original

```markdown chaff-before
# We moved room booking to the calendar

Since April, each of us invites the room from our own calendar instead of writing in the shared sheet.
Here is what the move fixed.

- ✅ Two people no longer book the same slot
- 🚀 A free room shows up at a glance
- 💡 A cancelled meeting frees its room

Next month we will ask people to release rooms they do not use the day before.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre blog/tech post.md

post.md   blog/tech · English   genre from --genre

─── line 6 ───────────────────────────────────────────────────

    - ✅ Two people no longer book the same slot

  ·  List items that open with an emoji

     List items open with an emoji (3 items like it, 3 needed)
     An emoji at the head of each list item ("- ✅ Faster setup", "- 🚀 Shorter queues", "1️⃣ Apply"). The bullet already marks the item, so the emoji adds nothing to what it says, and a screen reader reads out the emoji's name item after item. A shape common in generated text.

     → Take the emoji off the items. Turn keycap numbers (1️⃣) into a numbered list (1. 2. 3.). If the emoji told good from bad, say so in words.

     Relax this rule:  npx chaffjs relax emoji-bullet


────────────────────────────────────────────────────────────

  1 note   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# We moved room booking to the calendar

Since April, each of us invites the room from our own calendar instead of writing in the shared sheet.
Here is what the move fixed.

- Two people no longer book the same slot
- A free room shows up at a glance
- A cancelled meeting frees its room

Next month we will ask people to release rooms they do not use the day before.
```

## How it was fixed

The original opens each of its three items with an emoji.
The bullet already marks each item, so the emoji add nothing to what it says, and a screen reader reads out each emoji's name.

The corrected text only takes the emoji off; the words stay as they were.

## Settings

Reported once 3 items open with an emoji.

```yaml chaff-settings
rules:
  emoji-bullet: relaxed
```

`relaxed` reports from 5 items, `strict` from 2.
A legend that explains each emoji ("- ✅ for approved") is not counted.

This rule also counts toward the AI-likeness reading. See the whole document with `npx chaffjs ai-score post.md`.

```text chaff-explain
$ npx chaffjs explain emoji-bullet --genre blog/tech

  List items that open with an emoji   (emoji-bullet)

  An emoji at the head of each list item ("- ✅ Faster setup", "- 🚀 Shorter queues", "1️⃣ Apply"). The bullet already marks the item, so the emoji adds nothing to what it says, and a screen reader reads out the emoji's name item after item. A shape common in generated text.

  How to fix: Take the emoji off the items. Turn keycap numbers (1️⃣) into a numbered list (1. 2. 3.). If the emoji told good from bad, say so in words.

  Rewrite depth: light (words and sentences; the structure and the voice stay). With a shallower chaff fix-plan --depth, the plan names this rule without fixing it.

  Levels:
    strict   reported once 2 items open with an emoji
  → normal   reported once 3 items open with an emoji
    relaxed  reported once 5 items open with an emoji
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax emoji-bullet --why "reason"
```
