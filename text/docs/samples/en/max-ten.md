<!-- chaff-sample
rule: max-ten
genre: business/meeting-notes
file: minutes.md
-->

# Too many commas in one sentence (`max-ten`)

**Where it helps:** meeting notes, daily reports, memos written down as they were said. Speech pauses turn into commas, and the commas pile up.

## Original

```markdown chaff-before
# Store managers' meeting, November

The meeting ran from 2 p.m. on 6 November in the second meeting room at head office.

## Decisions

The winter sale, as last year, starts in the second week of December, and the flyers, which differ by area, go out, store by store, once each manager, by next Friday, has set the number.

## Next meeting

4 December, from 2 p.m.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre business/meeting-notes minutes.md

minutes.md   business/meeting-notes · English   genre from --genre

─── line 7 ───────────────────────────────────────────────────

    The winter sale, as last year, starts in the second week of December, and the flyers, which differ by area, go out, stor…

  ·  Too many commas in one sentence

     8 commas in one sentence (limit 6)
     A sentence cut by many commas leaves the reader unable to tell which pieces belong together. Many commas usually mean the sentence carries too much. Commas that only separate listed items are not counted, in English the commas of a series ("A, B, and C") and those between two nouns, nor in Japanese those inside 「」 quotations. An enumerated list joined by semicolons ("; (ii) ...") is counted item by item, and the commas before the items of a list numbered inside the sentence ("(i) ..., (ii) ...") are not counted when they are most of its commas.

     → Split the sentence in two where the meaning breaks.

     Relax this rule:  npx chaffjs relax max-ten


────────────────────────────────────────────────────────────

  1 note   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Store managers' meeting, November

The meeting ran from 2 p.m. on 6 November in the second meeting room at head office.

## Decisions

The winter sale starts in the second week of December, as last year.
The flyers differ by area and go out store by store.
Each manager sets the number of flyers by next Friday.

## Next meeting

4 December, from 2 p.m.
```

## How it was fixed

The decision is one sentence cut by eight commas.
It holds the start date, how the flyers differ, how they go out, and a deadline for the managers, and the reader has to work out which piece belongs to which.

The fix gives each decision its own sentence: when the sale starts, how the flyers go out, and what each manager must do by when.
Commas between listed items ("apples, pears, and plums") are not counted, so a plain list never trips the rule.

## Settings

The rule counts the commas that cut one sentence. It reports a sentence with more than 6; `strict` reports more than 4 and `relaxed` more than 8.

If your team writes long, comma-rich sentences on purpose, relax the rule:

```yaml chaff-settings
rules:
  max-ten: relaxed
```

The rule does not run on literature, where the rhythm of the commas is the author's.

```text chaff-explain
$ npx chaffjs explain max-ten --genre business/meeting-notes

  Too many commas in one sentence   (max-ten)

  A sentence cut by many commas leaves the reader unable to tell which pieces belong together. Many commas usually mean the sentence carries too much. Commas that only separate listed items are not counted, in English the commas of a series ("A, B, and C") and those between two nouns, nor in Japanese those inside 「」 quotations. An enumerated list joined by semicolons ("; (ii) ...") is counted item by item, and the commas before the items of a list numbered inside the sentence ("(i) ..., (ii) ...") are not counted when they are most of its commas.

  How to fix: Split the sentence in two where the meaning breaks.

  Rewrite depth: light (words and sentences; the structure and the voice stay). With a shallower chaff fix-plan --depth, the plan names this rule without fixing it.

  Levels:
    strict   up to 4 commas in a sentence
  → normal   up to 6 commas in a sentence
    relaxed  up to 8 commas in a sentence
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax max-ten --why "reason"
```

[All samples](README.md)
