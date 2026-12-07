# What stays the same between versions

From 1.0.0, everything under "Stable" below keeps working until 2.0.0.
A minor or patch release may add to it, but does not remove or rename any of it.
Everything under "Not promised" may change in a minor release, and the ChangeLog says when it does.
Japanese: [stability.ja.md](./stability.ja.md).

## Stable

### The command line

Every command and flag that `chaff --help` lists, with the values it lists for a flag
(`--format sexp|json`, `--depth light|structure|register`):

| For | Commands |
| --- | --- |
| Checking | `chaff <files>...`, `test`, `eval`, `baseline`, `suppressions` |
| Settings | `init`, `relax`, `strict`, `off`, `enable`, `explain`, `genres`, `rules`, `skill` |
| Documents | `tree`, `cite`, `compare`, `facts`, `outline`, `ai-score`, `fix-plan` |
| AI evals | `grade` |
| Others | `plugin-test`, `feedback`, `--version`, `--help` |
| Flags every check takes | `--compact` `--no-guide` `--experimental` `--genre` `--show-baseline` `--watch` `--dry-run` `--sarif` `--include` `--language` |

The four levels a rule is set to are `strict`, `normal`, `relaxed` and `off`.

### The exit status

| Status | When |
| --- | --- |
| 0 | The run passed: no finding at `error`, every quotation found, no fact dropped or added, every graded output passed |
| 1 | The run failed: a finding at `error`, nothing to check, a file or setting that cannot be read, an unknown genre or rule |
| 2 | `chaff grade` only: its arguments, its input, chaff.yaml, the rubric or the baseline cannot be used, so nothing was graded |

A finding at `warning` or `info` never fails a run.

### chaff.yaml

These keys keep their names and the forms of value the guide documents for them.

| What they set | Keys |
| --- | --- |
| The document | `genre` `language` `profile` `style` |
| The rules | `rules` (a level or a positive number) `options` `experimental` `custom_rules` `plugins` |
| The files | `by_path` (each entry: `files` `genre` `language` `profile` `rules` `options`) `include` `exclude` |
| The team's words | `jargon` `names` `terms` `consistent` `prefer` `required_sections` `allow` |
| Other commands | `guide` `grade` `fix_plan` |
| The judge of `chaff test` | `ai_backend` `ai_model` `confidence_threshold` |

### The stet comments

`<!-- stet: rule-id — reason -->`, `stet-section`, `stet-file`, and `stet-begin` … `<!-- stet-end -->`.
A comment may name several rules (`rule-a, rule-b`) and limit one to a matched text (`rule-a["text"]`).

### The ids of stable rules

A rule whose YAML says `status: stable` keeps its id (`chaff rules --json` shows each rule's status).
If a rule has to be renamed, its YAML lists the old id under `renamed_from`.
The old id keeps working wherever an id is read (chaff.yaml's `rules`, `options`, `by_path` and `allow`, the rules of a
`grade` rubric in chaff.yaml or a `--rubric` file, a style's `rules`, `options` and `limits`, stet comments, `explain`,
`relax`, `strict`, `off` and `enable`, and `--rule` in `eval` and `feedback`), with a warning that names the new id,
until the next major version.
`relax` and the others write the new id in place of the old one.
A team's `custom_rules` rule may have an old id as its own id. It keeps that id: everywhere the id is read it names the
team's rule, and chaff warns once that the renamed rule now goes by its new id.

### The genre ids

Every genre id that `chaff genres` lists and that chaff.yaml's `genre`, `--genre` and front matter accept
(`legal/contract`, `business/email`, …) stays accepted.
What a genre turns on or off is not promised (see "What a rule finds" below).

### Machine-readable output

The field names of these outputs.

| Commands | Output |
| --- | --- |
| `rules --json` | The rules and the settings |
| `tree --format json` | The tree of addresses |
| `cite --format json` | A result for each quotation |
| `compare --json` `facts --json` | The facts, and those dropped or added |
| `outline --json` `ai-score --json` `fix-plan --json` | The outline, the AI-likeness score, the fix plan |
| `grade --format json` and the lines `grade --out` writes | The grading summary, and a result for each output |
| The file `--sarif` writes | SARIF 2.1.0 |

A field may be added. A field is not removed or renamed, and the kind of its value (text, number, list) stays.

## Not promised

- **What is written for a person.** The screen, `--compact`, messages, `explain`, the wording of `--help`
  (its commands and flags are promised; its sentences are not), and the prose fields of the JSON (`why`, `how_to_fix`).
- **What a rule finds.** A rule is improved in minor releases: it may find more or fewer things in the same document,
  the numbers behind a level may be re-measured, and which rules run for a genre may change.
  A new finding at `error` can make a run fail that passed before.
- **Experimental rules** (`status: experimental`): they may change or go.
- **The adapter contract** (`chaffjs/plugin`) and **the profile YAML format** (`profiles/*.yaml`).
  Both are still moving and are unstable in 1.0. They will be promised in a later minor release.
  What a plugin listed under `plugins` may contain follows the adapter contract.
- **The JavaScript API** (`chaffjs`, `chaffjs/api`, `chaffjs/grade`, `chaffjs/browser`, `chaffjs/browser-files`).
- The bundled lexicons, styles and genre guides. A genre may be added; one is not taken away.
- The parts of `rules --json` marked `"status": "coming"` (`style_presets`, `rule_options`).

## How the promise is checked

Each promised item is in a committed list under `test/fixtures/stability/`, and a test fails if one disappears or is renamed:

| List | Test |
| --- | --- |
| `cli.json`: commands, their flags and values, the shared flags, the levels | `test/test_stability_cli.ts` |
| `exit-status.json`: a run for each status | `test/test_stability_exit.ts` |
| `config.json`: the chaff.yaml keys | `test/test_stability_config.ts` |
| `stet.json`: the stet comments | `test/test_stability_config.ts` |
| `rule-ids.json`: the ids of stable rules | `test/test_stability_rule_ids.ts` |
| `genre-ids.json`: the genre ids | `test/test_stability_genre_ids.ts` |
| `output.json`: the field paths of each output | `test/test_stability_output.ts` |

Adding to chaff never fails these tests. To promise a new item, add it to its list in the same pull request.
Taking an item off a list is a breaking change: it waits for the next major version.
