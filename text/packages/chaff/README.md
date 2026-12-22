# chaff

*日本語: [README.ja.md](README.ja.md)*

**Catches mistakes in what AI wrote, the same way every time.**

chaff checks a document and never rewrites it. The writer, or the writer's AI, makes the fix.

## A mistake a read-through misses

A short quote, written for this README. Read it first: the total, the delivery day and the client's
name each look right.

```markdown
# Quote

This quote is for BlueRiver. Please send any questions about it to your BlueRiver contact.

| Item | Amount |
| --- | --- |
| Design | $3,000 |
| Development | $4,500 |
| Total | $7,800 |

We deliver on Wednesday, 10 March 2026, and send the invoice to Blueriver the week after.
```

```text
$ npx chaffjs --compact quote.md

quote.md   blog/tech · English   genre from the default

  9:12    error   The total $7,800 is not the sum of its items ($7,500)
                  total-mismatch
  11:26   error   10 March 2026 is a Tuesday, not a Wednesday
                  date-weekday-mismatch
  11:65   info    "Blueriver" is written "BlueRiver" elsewhere in the document (case, width or punctuation)
                  name-variant
```

Each finding is decided by arithmetic, the calendar or the document itself, so the answer is the
same on every run and on every machine. chaff reads English and Japanese documents: quotes,
contracts, reports, manuals, blog posts.

## Three ways to start

1. **In your browser.** Paste a draft into [the playground](https://isamu.github.io/lab/en/playground/)
   and see what comes back. Nothing to install, and the text stays in the page.
2. **In Claude Code: let the AI write, then let it check with chaff.** Add the plugin:

   ```text
   /plugin marketplace add isamu/lab
   /plugin install chaff@lab
   ```

   Then ask the AI to check a document with chaff. It picks the kind of document, runs chaff and
   goes through each finding with you: the AI fixes the text, chaff only checks it. Without the
   plugin, `npx chaffjs skill` writes the same skill into the project's `.claude/skills/chaff/`
   (`--global` for `~/.claude/`), and `npx skills add isamu/lab --skill chaff` installs it for other
   coding agents.
3. **On the command line and in CI.** See [First run](#first-run) and [In CI](#in-ci) below.

## First run

With Node.js 24 or later, nothing to install, no config file, no API key, no language to declare:

```bash
npx chaffjs article.md     # one file
npx chaffjs .              # every Markdown file here
npx chaffjs --help         # every command
```

Here is a real run against a draft written to sound like generated text:

```text
$ npx chaffjs --compact draft.md

draft.md   blog/tech · English   genre from the default

  14:1    info    "paradigm shift" is a cliché
                  cliche
  14:1    warning "it is important to note that" emphasises without saying anything
                  empty-intensifier
  27:1    warning Closes with "in conclusion"
                  closing-cliche
   6:38   info    Section "The Benefits of Parallel Execution" has no number, code or link
                  concrete-evidence-density
```

Without `--compact`, each finding carries why it matters, what to write instead, and the command
that relaxes the rule if you disagree:

```text
─── line 14 ──────────────────────────────────────────────────

    It is important to note that these benefits are not merely incremental…

  ⚠  Empty intensifier

     "it is important to note that" emphasises without saying anything
     "Extremely important" does not say what matters or why. It only feels emphatic.

     → Say what matters and why. If you cannot, the sentence can go.

     Relax this rule:  npx chaffjs relax empty-intensifier
```

The marks are the weight of a finding: `✖` an error, `⚠` a warning, `·` for information.

## A linter and a unit test, for prose

chaff brings two habits from programming to ordinary writing. A linter checks that code follows
rules; a unit test checks that a change did not break what must hold. chaff lints contracts, blog
posts and technical documents for readability, consistency and contradictions, and its `compare`,
`cite` and `test` commands check that a rewrite kept the facts, the quotations and the team's
requirements. Every command returns an exit code, so it runs in CI on every change.

## It does not rewrite, and that is the point

Two kinds of tool already exist for this. A classifier tells you a text looks generated, which
you cannot act on. A rewriter fixes the text for you, which removes the author from their own
document.

chaff does neither. It reports, and the person who wrote the text decides what to change, or
the AI they asked, working from a plan they can read. The report ends with a line saying so.

## Genres

A contract is not written like a blog post, so the rules are not the same:

```bash
npx chaffjs --genre legal/contract nda.md
npx chaffjs genres                        # what is available
```

| Group | Genres |
| --- | --- |
| Technical | `technical/spec` `technical/readme` |
| Blog | `blog/tech` (the default) `blog/essay` `blog/owned-media` |
| Business | `business/proposal` `business/report` `business/email` `business/press-release` `business/meeting-notes` |
| Legal | `legal/contract` `legal/statute` `legal/judgment` `legal/patent` |
| Docs | `docs/manual` `docs/faq` `docs/glossary` |
| Academic | `academic/paper` |
| Literature | `literature/fiction` `literature/essay` `literature/poetry` `literature/play` |
| Speech | `speech/address` `speech/transcript` |

With a genre set, the report opens with that genre's guide: what a good document of the kind
does, written as questions to check the draft against, and the rules that matter most.
`--no-guide` leaves it out for one run; `guide:` in `chaff.yaml` replaces, adds to or turns off
a team's guide.

## Rules

Most rules run with no settings, at the level the genre sets.

```bash
npx chaffjs rules                # which rule runs at what level now
npx chaffjs --experimental x.md  # the experimental rules too
npx chaffjs enable <rule>        # one of them, permanently
npx chaffjs relax <rule>         # or strict / off
```

Where two ways of writing are both right, a rule checks only that one document is consistent and points at the
minority: `enumeration-marker-mix`, for example, at a "3)" in a list numbered "1.", "2.", "4.".

Some rules read one language only: `ra-nuki` (見れる for 見られる) and `sa-ire` (読まさせて for 読ませて) are
Japanese only, and say so under "did not run" on an English document. So is `honorific-for-own-side`, an honorific
verb used for the writer's own side (私がご覧になりました, 弊社の担当者がお越しになります), `self-name-mismatch`, a
rule document that calls itself by another word than its title's (本規則 in a document titled 賃金規程), and
`particle-slip`, an object marked with を that no verb takes (英語を会話ができる) a heading's について without its に
(料金ついて), or a stray に before こと (重要であるにことに).

Some rules recompute a figure the text states: `part-share-mismatch` reports "Of the 200 respondents, 150 (60%)",
where 150 of 200 is 75%, and `derived-figure-mismatch` reports "from $50 to $70, an increase of $30" and "three
times last year's 100, at 400", where the two values give $20 and 4 times.

`elapsed-years-mismatch` counts from the founding year to the document's own date: in a document dated 2026, "Founded
in 2015 … this year we celebrate our 20th anniversary" is reported, as 2015 to 2026 is 11 years. A document with no
date of its own is not checked, and a difference of one year is left alone.

Some rules catch Markdown that does not render as meant: `heading-marker-no-space` reports a line such as
`##Steps` or `#見出し`, which shows as text with the marks in it because the space after the marks is missing.

A finding that is right in general but intended in one spot is silenced there with `<!-- stet: rule-id — reason -->`.
A range takes `<!-- stet-begin: rule-id — reason -->` … `<!-- stet-end -->`, and `rule-id["word"]` silences one matched
word only. A stet always names its rules. `npx chaffjs suppressions docs/` lists what is silenced and any stet that does not work.

Minutes or notes made from a transcript are checked as `business/meeting-notes`, where `filler-word` reports
fillers left in ("um", "you know"); `speech/transcript`, a verbatim record, keeps them.

Rules about a team's own words need their lists in `chaff.yaml`. The checks that read meaning
rather than form run with `chaff test`, which needs an API key and the SDK of the AI it asks (`@anthropic-ai/sdk`
or `openai`, added next to chaff: `npx -p chaffjs -p @anthropic-ai/sdk chaffjs test`); one of them, `generic-opening`, asks whether the opening starts
from a generic problem ("Many teams struggle with…") instead of who did what.

Markdown slips that drop a section from the table of contents and from a screen reader are checked too, such as a
bold line standing in for a heading in a document that otherwise uses headings ("**Next steps**", `pseudo-heading`).

Where a rule is measured to be mostly wrong for a kind of document, its genre preset turns it off there, and the
rule is listed under "did not run" with that reason. The measurement is the judged precision on real documents
(below), recorded per rule and genre.

## Real documents, and reporting a wrong finding

[isamu/chaff-corpus](https://github.com/isamu/chaff-corpus) holds real business documents in Japanese and English
(contracts, statutes, company rules, government guidance, minutes, reports) with every finding chaff gives on them
judged correct, a false positive, or a miss. Its CI runs each release over all of them and reports precision and
misses per rule and genre; the false positives found there are how chaff's rules get fixed.

If chaff is wrong on your document, `npx chaffjs feedback <file> --rule <rule> --line <n>` drafts a report
(nothing is sent). A document you may share can be added to chaff-corpus by pull request with its verdicts; one you
may not share can be recorded by URL and hash only. Its README explains both.

## Your own preset

A `chaff.yaml` at the top of the repository sets:

- `genre:` and `style:`
- which rules run, and at what level, for every file or per path (`by_path`)
- your preferred spellings, the terms written one fixed way (`terms: [GitHub, JavaScript]`), and groups of words that
  are each right but not to be mixed (`consistent: [[log in, sign in]]`)
- `options:` where a rule takes a side only when the team chooses one, such as the sentence-ending register a Japanese
  document requires (`no-mixed-desumasu: { body: desumasu, list: dearu }`; Japanese only, English has no counterpart)
- the genre's guide
- `exclude:` globs a folder walk leaves out (`vendor/**`); files the `.gitignore` ignores are left out too, and a
  file named on the command line is still checked
- `custom_rules:` your own rules, written as `words`, a `pattern`, `tokens` for a
  part-of-speech pattern, or a `module` for a Node function
- `allow:` text never to report (a product name, a quoted form), as `text:` or a regex `pattern:`, each with a
  required `reason:` and optionally `rules:` and `files:`; `npx chaffjs suppressions` lists what it silenced
- `scope:` on a team rule or a `prefer` entry: what it reads, from `heading`, `list`, `table`, `quote` and
  `paragraph`, with `~` to leave one out (`[heading]`, `[~quote]`)

```bash
npx chaffjs init --plugin <name>   # start a YAML-only rule pack, chaff-plugin-<name>/
npx chaffjs plugin-test            # check each of its rules on the rule's own example
```

## Fix plans

```bash
npx chaffjs fix-plan article.md
npx chaffjs fix-plan --depth light|structure|register article.md
```

A plan for whoever rewrites the file, a person or an AI: the findings by rule, how to rewrite
each one, and the checks to run afterwards. `--depth` sets how far the rewrite may go.
One of the checks is `npx chaffjs compare article.md after.md`: it fails when a fact was dropped or added, and lists
a name whose spelling the rewrite corrected (Borrowmoney → BorrowMoney) as respelled, not as a fact lost.

To remove every AI tell, loop on one command:

```bash
npx chaffjs fix-plan article.md --all-ai-signs --json                              # every AI-likeness rule, the ai-score, when to stop
npx chaffjs fix-plan after.md --all-ai-signs --before article.md --json            # the rewrite: what is left, and which rules it raised
npx chaffjs test after.md --checks ai-tells --dry-run                              # the tells only a reader can judge (invented specifics, …)
```

`--all-ai-signs` runs every AI-likeness rule, also those the genre turns off, and adds the `ai-score` level and the
stop conditions. `--before` lists every rule with more findings than in the original. `--checks ai-tells` asks the
questions chaff ships for the tells no rule can see.

## AI score

```bash
npx chaffjs ai-score article.md
```

A quick AI-likeness reading: low, medium or high. It counts the signs of generated text that
human documents of the same genre rarely show. It is not a verdict on whether AI wrote it, and
it is not meant to be one. Among the signs: `email-stock-courtesy`, two or more stock email courtesies
("I hope this email finds you well", "I apologize for any inconvenience") in one English email; `honesty-marker`, a sentence flagged
as candid ("Honestly,", "if I'm being honest", 「正直、」), reported alone in blog posts and business documents; `inline-triad`, three short phrases strung on commas with no "and",
again and again ("the table, the conversation, the feeling of being cared for", 「速く、安く、確実に」); `emoji-bullet`, list items that open with an emoji ("- ✅ Faster setup"); `bold-heading`, headings whose whole text is set in bold ("## **Important notice**"); `closing-exhortation`, a closing that cheers
the reader on two or more times, or once in the last paragraph of a blog post ("You've got this", "Give it a try", 「まずは〜から始めてみてください」); `cold-open`, an opening that piles a bare wish, a word of
the previous sentence repeated in quotes, and a teaser ("Sounds simple. It isn't.") before any situation or example, or a blog post whose first sentence
guesses what the reader has met ("If you have ever ..., you have probably ...", 「〜を使っていると、〜に迷うことがあります」); `section-reflection-ending`, nearly every section closing on a
personal reflection ("I think ...", 「〜と思います」); `paragraph-verdict-ending`, nearly every paragraph closing on a bare verdict
("... is essential", 「〜が重要です」); `touten-uniformity`, Japanese prose whose every sentence carries the same one or two
読点 (、), in blog posts; and
`unprompted-denial`, many sentences that deny a premise nobody stated ("This isn't about tooling.", 「〜の話ではありません」).

## Grading a model's output

```bash
npx chaffjs grade outputs.jsonl --out results.jsonl
```

Grades a JSONL file of a model's outputs, with `id` and `output` on each line, against the rules,
`compare` and `cite`, and fails when an output fails. Useful as a deterministic layer in an
eval suite, where the usual alternative is another model's opinion.
[Using chaff for AI evals](https://isamu.github.io/lab/en/guide/ai-evals/).

## In a browser

`chaffjs/browser` exports `setupBrowser({ files, kuromojiDictionaryUrl })` and
`check(text, options)`. It needs a bundler that reads package.json's `browser` field and
`import.meta.glob` (Vite); with `vite dev`, put `chaffjs` in `optimizeDeps.exclude`. The
Japanese dictionary is fetched on the first Japanese check.
[Checking in a browser](https://isamu.github.io/lab/en/guide/browser/).

## In CI

Every command returns an exit code, so a document is checked the way code is:

```yaml
- run: npx chaffjs .
```

Findings already in the repository can be shelved with a baseline, so a new one fails the build
and the old ones do not block it. [CI](https://isamu.github.io/lab/en/guide/ci/).

## Documentation

The site at [isamu.github.io/lab/en](https://isamu.github.io/lab/en/) has all of this, with a worked
example of every command on one page.

- [Getting started](https://isamu.github.io/lab/en/guide/getting-started/)
- [Commands](https://isamu.github.io/lab/en/guide/commands/)
- [Configuration](https://isamu.github.io/lab/en/guide/configuration/)
- [Making AI-sounding text sound human](https://isamu.github.io/lab/en/guide/ai-sounding/)
- [Using chaff for AI evals](https://isamu.github.io/lab/en/guide/ai-evals/)
- [CI](https://isamu.github.io/lab/en/guide/ci/)
- [Every rule](https://isamu.github.io/lab/en/rules/)
- [What stays the same between versions](https://github.com/isamu/lab/blob/main/text/docs/stability.md): the commands, exit status, chaff.yaml keys and output fields 1.0 promises
- [Samples of what chaff fixes](https://github.com/isamu/lab/tree/main/text/docs/samples/en): per rule, the original text, what chaff says, the corrected text and the settings

The source is in [isamu/lab, under text/](https://github.com/isamu/lab/tree/main/text).

MIT
