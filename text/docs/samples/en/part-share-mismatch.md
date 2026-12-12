<!-- chaff-sample
rule: part-share-mismatch
genre: business/report
file: survey-summary.md
-->

# A part's share of the whole that its two numbers do not give (`part-share-mismatch`)

**Where it helps:** survey results, annual reports, press releases, evaluation write-ups. Any sentence that gives a whole, a part of it and the part's percentage together.

## Original

```markdown chaff-before
# Member survey: results

## Satisfaction

We sent the survey to every member in March. Of the 240 members who replied, 180 (70%) said they were satisfied with the new booking system, and most of the rest asked for a phone option.

## Next steps

We will add phone booking for members who ask for it from June.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre business/report survey-summary.md

survey-summary.md   business/report · English   genre from --genre

─── line 5 ───────────────────────────────────────────────────

    s who replied, 180 (70%) said they were sa

  ⚠  A part's share of the whole that its two numbers do not give

     "70%" is written, but 180 of 240 is 75%
     When one sentence gives the whole, a part of it and the part's share ("Of the 200 respondents, 150 (60%) were satisfied"), readers trust the share without checking it. It goes wrong when one number is updated and the others are not, or when the share is copied from last year's survey. When a sentence has a whole ("of the 200 respondents", "out of 200"), a part after it with the share in brackets ("150 (60%)", "(60% of the total)"), or a part right before it with the share after the whole ("150 of the 200 respondents (60%)"), chaff divides the part by the whole and compares. A part over its whole written with a slash is read too ("150/200 (60%)", "60% (150/200)"). The share may be rounded down, to the nearest or up at its last written digit (2 of 3 is 66% or 67%).

     → Check which of the whole, the part and the share is right, and correct the others.

     Relax this rule:  npx chaffjs relax part-share-mismatch


────────────────────────────────────────────────────────────

  1 warning   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Member survey: results

## Satisfaction

We sent the survey to every member in March. Of the 240 members who replied, 180 (75%) said they were satisfied with the new booking system, and most of the rest asked for a phone option.

## Next steps

We will add phone booking for members who ask for it from June.
```

## How it was fixed

180 of 240 is 75%, not 70%.
The count was probably updated when the last replies came in and the percentage was left from the first draft.
A reader quotes the percentage, not the count, so the summary would understate the result in every slide that copies it.

The fix works out the share again and writes 75%.
If the share was right and the count was wrong, correct the count instead.

## Settings

A share that its part and whole do not give is a warning at the default level; `strict` makes it an error and `relaxed` a note:

```yaml chaff-settings
rules:
  part-share-mismatch: relaxed
```

To stop checking it, write `off` instead of `relaxed`.

A sentence is compared when it has a whole ("of the 240 members", "out of 240"), a part with its share in brackets, or a part over its whole written with a slash ("180/240 (75%)").
The share may be rounded down, to the nearest or up at its last written digit.
A rough share ("about 70%"), a bound ("over 70%"), a bracket holding more than the share, a part in another unit and a part of a subset ("of whom") are not read.

```text chaff-explain
$ npx chaffjs explain part-share-mismatch --genre business/report

  A part's share of the whole that its two numbers do not give   (part-share-mismatch)

  When one sentence gives the whole, a part of it and the part's share ("Of the 200 respondents, 150 (60%) were satisfied"), readers trust the share without checking it. It goes wrong when one number is updated and the others are not, or when the share is copied from last year's survey. When a sentence has a whole ("of the 200 respondents", "out of 200"), a part after it with the share in brackets ("150 (60%)", "(60% of the total)"), or a part right before it with the share after the whole ("150 of the 200 respondents (60%)"), chaff divides the part by the whole and compares. A part over its whole written with a slash is read too ("150/200 (60%)", "60% (150/200)"). The share may be rounded down, to the nearest or up at its last written digit (2 of 3 is 66% or 67%).

  How to fix: Check which of the whole, the part and the share is right, and correct the others.

  Levels (there is no limit to count to; a level sets how a finding is marked):
    strict   error
  → normal   warning
    relaxed  note
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax part-share-mismatch --why "reason"
```

[All samples](README.md)
