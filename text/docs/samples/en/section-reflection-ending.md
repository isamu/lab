<!-- chaff-sample
rule: section-reflection-ending
genre: blog/essay
file: post.md
-->

# Every section closes on a personal reflection (`section-reflection-ending`)

**Where it helps:** personal blog posts, trip and event reports, newsletter columns. Especially a draft written to a prompt.

## Original

```markdown chaff-before
# Cycling to work

## Mornings

The ride to the station takes about ten minutes. I think the fresh air is the best part of the day.

## Evenings

The way home has more hills, and my legs ached the first week. I feel it has become good exercise.

## Rainy days

On rainy days I take the train. I believe not forcing it is what keeps a habit going.

## Money

I save about eighty dollars a month on the train pass. I think small savings add up.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre blog/essay post.md

post.md   blog/essay · English   genre from --genre

─── line 5 ───────────────────────────────────────────────────

    The ride to the station takes about ten minutes.

  ⚠  Monotonous sentence rhythm

     Sentence length varies by only 24% (want 30%)
     When every sentence is the same length, the reader loses the rhythm. It is also a common shape of generated text.

     → Mix in short sentences. Splitting one in two is enough.

     Relax this rule:  npx chaffjs relax sentence-rhythm


─── line 5 ───────────────────────────────────────────────────

    I think the fresh air is the best part of the day.

  ·  Every section closes on a personal reflection

     "I think" and other reflections close 4 of 4 sections (100%, 50% needed)
     Closing a section with "I think ..." or "I feel ..." is ordinary in essays and reports. When nearly every section closes that way, it reads as a template that adds a line of feeling after the content, a shape common in generated text.

     → Drop the reflection, or close the section on what it found (a number, what happened, what comes next). Keep a reflection only where it matters most.

     Relax this rule:  npx chaffjs relax section-reflection-ending


─── line 9 ───────────────────────────────────────────────────

    I feel it has become good exercise.

  ·  Every section closes on a personal reflection

     "I feel" and other reflections close 4 of 4 sections (100%, 50% needed)
     Closing a section with "I think ..." or "I feel ..." is ordinary in essays and reports. When nearly every section closes that way, it reads as a template that adds a line of feeling after the content, a shape common in generated text.

     → Drop the reflection, or close the section on what it found (a number, what happened, what comes next). Keep a reflection only where it matters most.

     Relax this rule:  npx chaffjs relax section-reflection-ending


─── line 13 ──────────────────────────────────────────────────

    I believe not forcing it is what keeps a habit going.

  ·  Every section closes on a personal reflection

     "I believe" and other reflections close 4 of 4 sections (100%, 50% needed)
     Closing a section with "I think ..." or "I feel ..." is ordinary in essays and reports. When nearly every section closes that way, it reads as a template that adds a line of feeling after the content, a shape common in generated text.

     → Drop the reflection, or close the section on what it found (a number, what happened, what comes next). Keep a reflection only where it matters most.

     Relax this rule:  npx chaffjs relax section-reflection-ending


─── line 17 ──────────────────────────────────────────────────

    I think small savings add up.

  ·  Every section closes on a personal reflection

     "I think" and other reflections close 4 of 4 sections (100%, 50% needed)
     Closing a section with "I think ..." or "I feel ..." is ordinary in essays and reports. When nearly every section closes that way, it reads as a template that adds a line of feeling after the content, a shape common in generated text.

     → Drop the reflection, or close the section on what it found (a number, what happened, what comes next). Keep a reflection only where it matters most.

     Relax this rule:  npx chaffjs relax section-reflection-ending


────────────────────────────────────────────────────────────

  1 warning, 4 notes   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Revised

```markdown chaff-after
# Cycling to work

## Mornings

The ride to the station takes about ten minutes. I leave home five minutes later.

## Evenings

The way home has more hills, and my legs ached the first week. Not now.

## Rainy days

On rainy days I take the train, which last month meant six days out of the twenty I worked.

## Money

I save about eighty dollars a month on the train pass. The bike pays for itself in a year and a half.
```

## How to fix

Each of the four sections closes on "I think ...", "I feel ..." or "I believe ...".
Closing one section on a reflection is ordinary; closing every one the same way reads as a template that adds a line of feeling after the content.

The revision replaces each reflection with what the section found: the time of leaving, when the aching stopped, the number of rainy days, how long the bike takes to pay for itself.
If a reflection matters, keep it in the one section where it matters most.

## Settings

It reports once half or more of the sections close on a reflection.

```yaml chaff-settings
rules:
  section-reflection-ending: strict
```

`strict` reports from 40%, `relaxed` from 67%.
A document with fewer than 4 sections that hold a paragraph is not measured.
It does not run in legal, help-page (`docs`), speech or literature genres.

```text chaff-explain
$ npx chaffjs explain section-reflection-ending --genre blog/essay

  Every section closes on a personal reflection   (section-reflection-ending)

  Closing a section with "I think ..." or "I feel ..." is ordinary in essays and reports. When nearly every section closes that way, it reads as a template that adds a line of feeling after the content, a shape common in generated text.

  How to fix: Drop the reflection, or close the section on what it found (a number, what happened, what comes next). Keep a reflection only where it matters most.

  Levels:
    strict   reported when 40% or more of the sections close on a reflection
  → normal   reported when 50% or more of the sections close on a reflection
    relaxed  reported when 67% or more of the sections close on a reflection
    off      not checked

  Options (set under options in chaff.yaml):
    min_sections: 4   (default)
      The fewest sections measured. With few sections, one or two reflective closings make a large share, and a person's writing is reported too

  Set one:  write options: { section-reflection-ending: { <name>: <value> } } in chaff.yaml

  Now: normal.

  Change it:  npx chaffjs relax section-reflection-ending --why "reason"
```

[All samples](README.md)
