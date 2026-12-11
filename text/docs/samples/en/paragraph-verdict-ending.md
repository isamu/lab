<!-- chaff-sample
rule: paragraph-verdict-ending
genre: blog/essay
file: post.md
-->

# Every paragraph closes on a bare verdict (`paragraph-verdict-ending`)

**Where it helps:** how-to posts, team guides, the body of a proposal. Especially a draft written to a prompt.

## Original

```markdown chaff-before
# Shorter meetings

Sending the agenda the day before cuts the explaining on the day. Preparation is essential.

Setting a start and an end time keeps the talk from running over. Keeping to time is crucial.

We write down what was decided before we leave the room. A record is vital.

Inviting fewer people leaves each of them more time to speak. A short list is key.

At the end we check who does what next. Clear owners are essential.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre blog/essay post.md

post.md   blog/essay · English   genre from --genre

─── line 3 ───────────────────────────────────────────────────

    Preparation is essential.

  ·  Every paragraph closes on a bare verdict

     "is essential" and other bare verdicts close 5 of 5 paragraphs (100%, 40% needed)
     "Is essential" and "is crucial" are ordinary words in human writing. When nearly every paragraph closes on such a bare verdict, it reads as a template that adds a judgement after the content, with no reason given, a shape common in generated text.

     → Drop the verdict, or close the paragraph on why it holds (a number, what happened, what goes wrong without it). Keep a verdict only where it matters most.

     Relax this rule:  npx chaffjs relax paragraph-verdict-ending


─── line 5 ───────────────────────────────────────────────────

    Keeping to time is crucial.

  ·  Every paragraph closes on a bare verdict

     "is crucial" and other bare verdicts close 5 of 5 paragraphs (100%, 40% needed)
     "Is essential" and "is crucial" are ordinary words in human writing. When nearly every paragraph closes on such a bare verdict, it reads as a template that adds a judgement after the content, with no reason given, a shape common in generated text.

     → Drop the verdict, or close the paragraph on why it holds (a number, what happened, what goes wrong without it). Keep a verdict only where it matters most.

     Relax this rule:  npx chaffjs relax paragraph-verdict-ending


─── line 7 ───────────────────────────────────────────────────

    A record is vital.

  ·  Every paragraph closes on a bare verdict

     "is vital" and other bare verdicts close 5 of 5 paragraphs (100%, 40% needed)
     "Is essential" and "is crucial" are ordinary words in human writing. When nearly every paragraph closes on such a bare verdict, it reads as a template that adds a judgement after the content, with no reason given, a shape common in generated text.

     → Drop the verdict, or close the paragraph on why it holds (a number, what happened, what goes wrong without it). Keep a verdict only where it matters most.

     Relax this rule:  npx chaffjs relax paragraph-verdict-ending


─── line 9 ───────────────────────────────────────────────────

    A short list is key.

  ·  Every paragraph closes on a bare verdict

     "is key" and other bare verdicts close 5 of 5 paragraphs (100%, 40% needed)
     "Is essential" and "is crucial" are ordinary words in human writing. When nearly every paragraph closes on such a bare verdict, it reads as a template that adds a judgement after the content, with no reason given, a shape common in generated text.

     → Drop the verdict, or close the paragraph on why it holds (a number, what happened, what goes wrong without it). Keep a verdict only where it matters most.

     Relax this rule:  npx chaffjs relax paragraph-verdict-ending


─── line 11 ──────────────────────────────────────────────────

    Clear owners are essential.

  ·  Every paragraph closes on a bare verdict

     "are essential" and other bare verdicts close 5 of 5 paragraphs (100%, 40% needed)
     "Is essential" and "is crucial" are ordinary words in human writing. When nearly every paragraph closes on such a bare verdict, it reads as a template that adds a judgement after the content, with no reason given, a shape common in generated text.

     → Drop the verdict, or close the paragraph on why it holds (a number, what happened, what goes wrong without it). Keep a verdict only where it matters most.

     Relax this rule:  npx chaffjs relax paragraph-verdict-ending


────────────────────────────────────────────────────────────

  5 notes   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Shorter meetings

Sending the agenda the day before cuts the explaining on the day. Last month each meeting ran ten minutes shorter.

Setting a start and an end time keeps the talk from running over. One ran late.

We write down what was decided before we leave the room, and read it back together on the screen while everyone is still there. Nobody has had to repeat a discussion since.

Inviting fewer people leaves each of them more time to speak. Six is the cap.

At the end we check who does what next. The owners and dates go at the bottom of the notes.
```

## How it was fixed

Every one of the five paragraphs closes on "is essential", "is crucial", "is vital" or "is key".
One paragraph closing on a verdict is ordinary. Every paragraph closing the same way reads as a template that adds a judgement after the content, with no reason given.

The fix replaces each verdict with what happened in that paragraph: the minutes saved, the meetings that ran late, the number invited, what goes into the notes.
Keep a verdict only in the paragraph where it matters most.

## Settings

The rule reports when more than a set share of the paragraphs close on a bare verdict.

```yaml chaff-settings
rules:
  paragraph-verdict-ending: strict
```

`strict` reports from a lower share, `relaxed` from a higher one; `npx chaffjs explain paragraph-verdict-ending` gives the figures.
A document with fewer than 5 paragraphs is not measured. A verdict in the middle of a paragraph, or inside a list, is not counted.

```text chaff-explain
$ npx chaffjs explain paragraph-verdict-ending --genre blog/essay

  Every paragraph closes on a bare verdict   (paragraph-verdict-ending)

  "Is essential" and "is crucial" are ordinary words in human writing. When nearly every paragraph closes on such a bare verdict, it reads as a template that adds a judgement after the content, with no reason given, a shape common in generated text.

  How to fix: Drop the verdict, or close the paragraph on why it holds (a number, what happened, what goes wrong without it). Keep a verdict only where it matters most.

  Levels:
    strict   reported when 30% or more of the paragraphs close on a bare verdict
  → normal   reported when 40% or more of the paragraphs close on a bare verdict
    relaxed  reported when 50% or more of the paragraphs close on a bare verdict
    off      not checked

  Options (set under options in chaff.yaml):
    min_paragraphs: 5   (default)
      The fewest paragraphs measured. With few paragraphs, one or two verdict closings make a large share, and a person's writing is reported too

  Set one:  write options: { paragraph-verdict-ending: { <name>: <value> } } in chaff.yaml

  Now: normal.

  Change it:  npx chaffjs relax paragraph-verdict-ending --why "reason"
```

[All samples](README.md)
