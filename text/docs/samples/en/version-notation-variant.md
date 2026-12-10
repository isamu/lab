<!-- chaff-sample
rule: version-notation-variant
genre: technical/readme
file: CHANGELOG.md
-->

# One version written two ways (`version-notation-variant`)

**Where it helps:** changelogs, release notes, upgrade guides. Any document that names the same release in its headings and again in its text.

## Original

```markdown chaff-before
# Changelog

All notable changes to csvtrim are listed here, newest first.

## 2.4.0 - 2026-10-21

- Add the `--keep-empty` option.

## 2.3.0 - 2026-08-30

- Fix a crash on files that end without a newline.

## Upgrading

If you use 2.2.0 or earlier, update to v2.4.0. Your settings carry over unchanged.
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre technical/readme CHANGELOG.md

CHANGELOG.md   technical/readme · English   genre from --genre

─── line 15 ──────────────────────────────────────────────────

    v2.4.0. Your settings carry over unchanged.

  ·  One version written two ways

     "v2.4.0" is written "2.4.0" elsewhere in the document
     A changelog or release notes that write one version as "2.4.0" and "v2.4.0", or "3.0.0" and "3.0", leave the reader wondering whether they are two releases, and a search for one misses the other. It happens when a version is typed again in the text instead of copied from the heading. chaff counts, over the whole document, whether versions in three dotted parts (2.4.0) are written with a leading v or without, and reports a version written in the less used form when the same version is also written in the usual one nearby (within 50 lines). A number in two dotted parts (3.0) is reported as a shortened version only when the document writes its three-part form ending in zero (3.0.0) at least twice and has no other such two-part form.

     → Write the version the same way throughout.

     Relax this rule:  npx chaffjs relax version-notation-variant


────────────────────────────────────────────────────────────

  1 note   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
# Changelog

All notable changes to csvtrim are listed here, newest first.

## 2.4.0 - 2026-10-21

- Add the `--keep-empty` option.

## 2.3.0 - 2026-08-30

- Fix a crash on files that end without a newline.

## Upgrading

If you use 2.2.0 or earlier, update to 2.4.0. Your settings carry over unchanged.
```

## How it was fixed

The headings write every release without a v, and so does the text, except for one place: the upgrade note says v2.4.0.
A reader who searches the page for "2.4.0" still finds it, but one who searches for "v2.4.0", as a git tag is often written, finds only the note and may wonder whether v2.4.0 is a release apart from the 2.4.0 at the top.

The fix writes the version the way the rest of the document does.

## Settings

A version written two ways is a note at the default level; `strict` makes it a warning:

```yaml chaff-settings
rules:
  version-notation-variant: strict
```

To stop checking it, write `off` instead.

Versions in three dotted parts are counted over the whole document, headings and table cells included, and the form used less (with a v or without) is reported where the same version is also written in the usual form within 50 lines.
A number in two dotted parts (3.0) is read as a shortened version only when the document writes its three-part form ending in zero (3.0.0) at least twice and has no other such two-part form; names of a release line used throughout (Go 1.23) are left alone.
Versions in code, in a code block, in a URL or a path, in a quotation in curly double quotes (a cited title), and numbers joined to a word (dev2.4.0) are not checked.

```text chaff-explain
$ npx chaffjs explain version-notation-variant --genre technical/readme

  One version written two ways   (version-notation-variant)

  A changelog or release notes that write one version as "2.4.0" and "v2.4.0", or "3.0.0" and "3.0", leave the reader wondering whether they are two releases, and a search for one misses the other. It happens when a version is typed again in the text instead of copied from the heading. chaff counts, over the whole document, whether versions in three dotted parts (2.4.0) are written with a leading v or without, and reports a version written in the less used form when the same version is also written in the usual one nearby (within 50 lines). A number in two dotted parts (3.0) is reported as a shortened version only when the document writes its three-part form ending in zero (3.0.0) at least twice and has no other such two-part form.

  How to fix: Write the version the same way throughout.

  Levels (there is no limit to count to; a level sets how a finding is marked):
    strict   warning
  → normal   note
    relaxed  note
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax version-notation-variant --why "reason"
```

[All samples](README.md)
