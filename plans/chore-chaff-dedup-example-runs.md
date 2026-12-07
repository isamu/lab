# chore: run the rule examples and guide screens once per PR

## Problem

On every chaff PR, the rule reference's examples and the guide's screens are run twice on ubuntu:

- `chaff-site.yml` runs them to make the JSON the site build needs (`rule-examples.ts --part i/3`, `guide-screens.ts <out>`).
- `chaff-ci.yml`'s ubuntu test parts run `test_rule_reference_examples_<n>.ts` and `test_guide_screen_output_<n>.ts`, which
  run the same command lines and assert on the outcome.

## What each side asserts

| side | rule examples | guide screens |
|---|---|---|
| site | every example of every rule is run; the merge stops when an example has no outcome or two | every screen with a fill marker is run; a marker chaff printed nothing for stops the run |
| tests | for every rule but L4: before is reported by its rule, after is not | every screen not in `UNCHECKED` matches what chaff prints |

## Design

The site's example jobs also make the tests' assertions, and ubuntu's pull-request test run leaves those test files out.

- `scripts/rule-example-checks.ts`: `wrongOutcomes` (the assertion), used by the test pieces and by `rule-examples.ts --assert`.
- `scripts/guide-screens.ts <out.json> --assert`: one run per screen that is checked or has fills; writes the same fills
  JSON and fails on every checked screen that differs.
- `chaff-site.yml`: the example jobs pass `--assert`; the workflow runs on every PR that changes `text/` (and on changes to
  `chaff-ci.yml`), so it runs on every PR where the ubuntu tests ran these files.
- `scripts/test-skips.json`: a `linux` list with the rule-example and guide-screen piece files. `--run pr` on ubuntu leaves them out; local
  `yarn test` and the daily full runs keep them.

## Proof

- The JSON the site gets is byte-identical to a whole origin/main run of each script.
- The number of examples and screens asserted is the same before and after.
