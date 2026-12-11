<!-- chaff-sample
rule: inline-triad
genre: blog/essay
file: cooking.md
-->

# Threes strung on commas (`inline-triad`)

**Where it helps:** essays, blog posts, newsletters. Any prose drafted with an AI that keeps reaching for three.

## Original

```markdown chaff-before
# Learning to cook late

For years my idea of dinner was pasta with sauce from a jar.
At thirty I decided that had to change, and I bought a pan that was not already scratched.

I started with simple things: scrambled eggs, roasted vegetables, a basic tomato soup.
I burned the garlic more often than I can count, and the smoke alarm learned my schedule.
Most dishes, I noticed, begin the same way: an onion, some garlic, a little oil.
After a month I stopped reading the recipe line by line and began to taste as I went.

What changed most was the evening itself.
Instead of scrolling while I waited for a delivery, I was chopping, stirring, paying attention.
I forgot about work.
I thought about whether the onions were ready, and whether the soup needed more salt.

Later I started asking friends over for dinner, which I had always avoided.
The meals were not perfect.
But people do not really come for the food.
They come for the table, the conversation, the feeling of being cared for.
Cooking gave me a way to offer that, and it still does on most weeknights.

I am still not a great cook.
The list of failures is much longer, and I keep adding to it every month.
But I no longer feel that cooking is something I missed.
It is something I am learning slowly, one meal at a time, in a small kitchen.
If you think it is too late to learn something new, I would gently suggest that it is not.
Being a beginner as an adult is uncomfortable, but there is a quiet pleasure in it as well.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre blog/essay cooking.md

cooking.md   blog/essay · English   genre from --genre

─── line 6 ───────────────────────────────────────────────────

    I started with simple things: scrambled eggs, roasted vegetables, a basic tomato soup.

  ·  Threes strung on commas

     "scrambled eggs, roasted vegetables, a basic tomato soup" and other threes strung on commas: 14 per 1000 words (limit 3)
     Generated prose keeps stringing three short phrases on commas with no "and" between them: "the table, the conversation, the feeling of being cared for". Three feels complete, so two things become three and four become three. Once is a turn of phrase; again and again, the pattern shows more than the content.

     → Keep three only where there really are three. Drop the item added to make three, and join the rest with "and".

     Relax this rule:  npx chaffjs relax inline-triad


─── line 8 ───────────────────────────────────────────────────

    Most dishes, I noticed, begin the same way: an onion, some garlic, a little oil.

  ·  Threes strung on commas

     "an onion, some garlic, a little oil" and other threes strung on commas: 14 per 1000 words (limit 3)
     Generated prose keeps stringing three short phrases on commas with no "and" between them: "the table, the conversation, the feeling of being cared for". Three feels complete, so two things become three and four become three. Once is a turn of phrase; again and again, the pattern shows more than the content.

     → Keep three only where there really are three. Drop the item added to make three, and join the rest with "and".

     Relax this rule:  npx chaffjs relax inline-triad


─── line 12 ──────────────────────────────────────────────────

    Instead of scrolling while I waited for a delivery, I was chopping, stirring, paying attention.

  ·  Threes strung on commas

     "I was chopping, stirring, paying attention" and other threes strung on commas: 14 per 1000 words (limit 3)
     Generated prose keeps stringing three short phrases on commas with no "and" between them: "the table, the conversation, the feeling of being cared for". Three feels complete, so two things become three and four become three. Once is a turn of phrase; again and again, the pattern shows more than the content.

     → Keep three only where there really are three. Drop the item added to make three, and join the rest with "and".

     Relax this rule:  npx chaffjs relax inline-triad


─── line 19 ──────────────────────────────────────────────────

    They come for the table, the conversation, the feeling of being cared for.

  ·  Threes strung on commas

     "They come for the table, the conversation, the feeling of being cared for" and other threes strung on commas: 14 per 1000 words (limit 3)
     Generated prose keeps stringing three short phrases on commas with no "and" between them: "the table, the conversation, the feeling of being cared for". Three feels complete, so two things become three and four become three. Once is a turn of phrase; again and again, the pattern shows more than the content.

     → Keep three only where there really are three. Drop the item added to make three, and join the rest with "and".

     Relax this rule:  npx chaffjs relax inline-triad


────────────────────────────────────────────────────────────

  4 notes   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Learning to cook late

For years my idea of dinner was pasta with sauce from a jar.
At thirty I decided that had to change, and I bought a pan that was not already scratched.

I started with scrambled eggs and a basic tomato soup.
I burned the garlic more often than I can count, and the smoke alarm learned my schedule.
Most dishes, I noticed, begin the same way, with an onion and a little oil.
After a month I stopped reading the recipe line by line and began to taste as I went.

What changed most was the evening itself.
Instead of scrolling while I waited for a delivery, I was chopping and paying attention.
I forgot about work.
I thought about whether the onions were ready, and whether the soup needed more salt.

Later I started asking friends over for dinner, which I had always avoided.
The meals were not perfect.
But people do not really come for the food.
They come for the conversation and the feeling of being cared for.
Cooking gave me a way to offer that, and it still does on most weeknights.

I am still not a great cook.
The list of failures is much longer, and I keep adding to it every month.
But I no longer feel that cooking is something I missed.
It is something I am learning slowly, one meal at a time, in a small kitchen.
If you think it is too late to learn something new, I would gently suggest that it is not.
Being a beginner as an adult is uncomfortable, but there is a quiet pleasure in it as well.
```

## How it was fixed

The draft lists things in threes again and again, each time with commas and no "and": three first dishes, three things in the pan, three things done at the stove, three reasons friends come over.
One such run is a turn of phrase. Four in a short essay make the pattern louder than what the writer is saying.

The fix asks of each run whether there really are three things.
Where one item only filled the slot (the roasted vegetables, the garlic beside the onion, the stirring beside the chopping, the table beside the conversation), it goes, and the two that are left are joined with "and".

## Settings

The rule counts three short phrases strung on commas with no "and" or "or", per 1000 words.
A list joined with "and" is not counted, since human prose writes those as often.
Runs holding a figure, capitalised names and titles, one word said again (old, old, old), runs inside a list or quotation marks, and runs of four or more are left out.
A document shorter than 200 words, or with fewer than three runs, is not measured.

```yaml chaff-settings
rules:
  inline-triad: relaxed
```

In Japanese the rule counts only adjectives, adverbs and words made adverbial with に / で (速く、安く、確実に), never a run of nouns such as places, names or items, and measures per 1000 characters.

```text chaff-explain
$ npx chaffjs explain inline-triad --genre blog/essay

  Threes strung on commas   (inline-triad)

  Generated prose keeps stringing three short phrases on commas with no "and" between them: "the table, the conversation, the feeling of being cared for". Three feels complete, so two things become three and four become three. Once is a turn of phrase; again and again, the pattern shows more than the content.

  How to fix: Keep three only where there really are three. Drop the item added to make three, and join the rest with "and".

  Rewrite depth: light (words and sentences; the structure and the voice stay). With a shallower chaff fix-plan --depth, the plan names this rule without fixing it.

  Levels:
    strict   up to 2 runs of three per 1000 words
  → normal   up to 3 runs of three per 1000 words
    relaxed  up to 5 runs of three per 1000 words
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax inline-triad --why "reason"
```

[All samples](README.md)
