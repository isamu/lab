<!-- chaff-sample
rule: derived-figure-mismatch
genre: business/report
file: quarter-update.md
-->

# A difference or a multiple that its two values do not give (`derived-figure-mismatch`)

**Where it helps:** quarterly updates, annual reports, press releases, board papers. Any sentence that gives two values and then the change or the multiple between them.

## Original

```markdown chaff-before
# Club update: second quarter

## Membership

This quarter, membership grew from 1,200 to 1,350, an increase of 250, and the waiting list is now closed.

## Next steps

We will open the waiting list again in October.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre business/report quarter-update.md

quarter-update.md   business/report · English   genre from --genre

─── line 5 ───────────────────────────────────────────────────

    350, an increase of 250, and the waiting li

  ⚠  A difference or a multiple that its two values do not give

     "250" is written, but 1,200 and 1,350 give 150
     When one sentence gives two values and the difference or the multiple between them ("from $50 to $70, an increase of $20", "three times last year's 100, at 300"), readers trust the difference or the multiple without checking it. It goes wrong when one value is updated and the other figures are not, or when the difference is copied from an earlier draft. When a sentence has an earlier value after "from", a later one in the same unit after "to", and then an amount with a word of direction ("an increase of $20", "up $20", "a drop of 150"), chaff subtracts the two values and compares. When it has a multiple, the value it is of and the value it gives ("three times last year's 100, at 300", "300, three times last year's 100", "twice the 100 we had"), chaff divides the two values and compares. Each value and amount may be rounded to its last written digit, and the zeros at the end of an amount count as rounding ("30" is anything from 25 to 35). A multiple may be up to 5% off the ratio of the two values (three times is 2.85 to 3.15).

     → Check which of the two values and the difference or multiple is right, and correct the others.

     Relax this rule:  npx chaffjs relax derived-figure-mismatch


────────────────────────────────────────────────────────────

  1 warning   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Club update: second quarter

## Membership

This quarter, membership grew from 1,200 to 1,350, an increase of 150, and the waiting list is now closed.

## Next steps

We will open the waiting list again in October.
```

## How it was fixed

1,350 less 1,200 is 150, not 250.
The increase was probably copied from a draft written before the last count came in.
A reader quotes the increase, not the two counts, so every slide that copies it would overstate the growth.

The fix works out the difference again and writes 150.
If the increase was right and a count was wrong, correct the count instead.

## Settings

A difference or a multiple that its two values do not give is a warning at the default level; `strict` makes it an error and `relaxed` a note:

```yaml chaff-settings
rules:
  derived-figure-mismatch: relaxed
```

To stop checking it, write `off` instead of `relaxed`.

A sentence is compared when it has an earlier value after "from", a later one after "to" and an amount with a word of direction ("an increase of 150", "up 150"), or a multiple with the value it is of and the value it gives ("three times last year's 100, at 300").
Each figure may be rounded to its last written digit, and a multiple may be up to 5% off.
A rough or bounded figure ("about 150", "over 150"), figures in different units, percentages and an amount measured from another value ("up 150 over last year") are not read.

```text chaff-explain
$ npx chaffjs explain derived-figure-mismatch --genre business/report

  A difference or a multiple that its two values do not give   (derived-figure-mismatch)

  When one sentence gives two values and the difference or the multiple between them ("from $50 to $70, an increase of $20", "three times last year's 100, at 300"), readers trust the difference or the multiple without checking it. It goes wrong when one value is updated and the other figures are not, or when the difference is copied from an earlier draft. When a sentence has an earlier value after "from", a later one in the same unit after "to", and then an amount with a word of direction ("an increase of $20", "up $20", "a drop of 150"), chaff subtracts the two values and compares. When it has a multiple, the value it is of and the value it gives ("three times last year's 100, at 300", "300, three times last year's 100", "twice the 100 we had"), chaff divides the two values and compares. Each value and amount may be rounded to its last written digit, and the zeros at the end of an amount count as rounding ("30" is anything from 25 to 35). A multiple may be up to 5% off the ratio of the two values (three times is 2.85 to 3.15).

  How to fix: Check which of the two values and the difference or multiple is right, and correct the others.

  Levels (there is no limit to count to; a level sets how a finding is marked):
    strict   error
  → normal   warning
    relaxed  note
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax derived-figure-mismatch --why "reason"
```

[All samples](README.md)
