<!-- chaff-sample
rule: bold-heading
genre: blog/tech
file: post.md
-->

# Headings set wholly in bold (`bold-heading`)

**Where it helps:** blog posts, team notices, how-to notes. A chat reply pasted into a document keeps its headings in the "## **...**" form.

## Original

```markdown chaff-before
# Moving room bookings from a sheet to the calendar

## **Why we moved**

Until now we booked the meeting rooms by writing a name in a shared sheet.
A few times a month, two people wrote into the same slot.

## **How to book now**

Book a room by inviting it from your own calendar.
A slot that is taken cannot be picked, so bookings no longer clash.

## **What is left**

Some people still hold a room for a long meeting they no longer need.
From next month we will ask everyone to drop unused bookings the day before.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre blog/tech post.md

post.md   blog/tech · English   genre from --genre

─── line 3 ───────────────────────────────────────────────────

    ## **Why we moved**

  ·  Headings set wholly in bold

     Heading "Why we moved" is set wholly in bold (3 headings like it, 2 needed)
     A heading whose whole text is wrapped in bold ("## **Important notice**"). A heading is already shown large and bold, so the bold adds nothing, and the asterisks can leak into a table of contents or a link to the heading. The shape a chat reply's formatting leaves when pasted into a document, common in generated text.

     → Take the asterisks off the headings. If one word in a heading needs to stand out, bold only that word.

     Relax this rule:  npx chaffjs relax bold-heading


─── line 8 ───────────────────────────────────────────────────

    ## **How to book now**

  ·  Headings set wholly in bold

     Heading "How to book now" is set wholly in bold (3 headings like it, 2 needed)
     A heading whose whole text is wrapped in bold ("## **Important notice**"). A heading is already shown large and bold, so the bold adds nothing, and the asterisks can leak into a table of contents or a link to the heading. The shape a chat reply's formatting leaves when pasted into a document, common in generated text.

     → Take the asterisks off the headings. If one word in a heading needs to stand out, bold only that word.

     Relax this rule:  npx chaffjs relax bold-heading


─── line 13 ──────────────────────────────────────────────────

    ## **What is left**

  ·  Headings set wholly in bold

     Heading "What is left" is set wholly in bold (3 headings like it, 2 needed)
     A heading whose whole text is wrapped in bold ("## **Important notice**"). A heading is already shown large and bold, so the bold adds nothing, and the asterisks can leak into a table of contents or a link to the heading. The shape a chat reply's formatting leaves when pasted into a document, common in generated text.

     → Take the asterisks off the headings. If one word in a heading needs to stand out, bold only that word.

     Relax this rule:  npx chaffjs relax bold-heading


────────────────────────────────────────────────────────────

  3 notes   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Moving room bookings from a sheet to the calendar

## Why we moved

Until now we booked the meeting rooms by writing a name in a shared sheet.
A few times a month, two people wrote into the same slot.

## How to book now

Book a room by inviting it from your own calendar.
A slot that is taken cannot be picked, so bookings no longer clash.

## What is left

Some people still hold a room for a long meeting they no longer need.
From next month we will ask everyone to drop unused bookings the day before.
```

## How it was fixed

The original wraps the words of all three headings in "**".
A heading is already shown large and bold, so the bold changes nothing on screen.
The asterisks can also leak into a table of contents or a link to the heading.

The corrected text only takes the asterisks off; the words stay as they were.

## Settings

Reported once 2 headings are set wholly in bold.

```yaml chaff-settings
rules:
  bold-heading: relaxed
```

`relaxed` reports from 3, `strict` from 1.
A heading with only some of its words in bold ("## Read **this** first") is not counted.

This rule also counts toward the AI-likeness reading. See the whole document with `npx chaffjs ai-score post.md`.

```text chaff-explain
$ npx chaffjs explain bold-heading --genre blog/tech

  Headings set wholly in bold   (bold-heading)

  A heading whose whole text is wrapped in bold ("## **Important notice**"). A heading is already shown large and bold, so the bold adds nothing, and the asterisks can leak into a table of contents or a link to the heading. The shape a chat reply's formatting leaves when pasted into a document, common in generated text.

  How to fix: Take the asterisks off the headings. If one word in a heading needs to stand out, bold only that word.

  Rewrite depth: light (words and sentences; the structure and the voice stay). With a shallower chaff fix-plan --depth, the plan names this rule without fixing it.

  Levels:
    strict   reported once 1 heading is set wholly in bold
  → normal   reported once 2 headings are set wholly in bold
    relaxed  reported once 3 headings are set wholly in bold
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax bold-heading --why "reason"
```

[All samples](README.md)
