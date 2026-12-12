import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { parse } from "yaml";
import { bodyOf, openCaseOf, planIssues, type CorpusCase, type ExistingIssue } from "../scripts/corpus-cases-plan.ts";
import { offRulesOf, withoutOffInGenre } from "../scripts/corpus-cases-off.ts";
import { parseGenres, presetLevelsOf, withRuleOffs } from "../packages/chaff/src/genre-parse.ts";
import { loadRuleOffs } from "../packages/chaff/src/rule-offs.ts";
import { PACKAGE_DIR, readText } from "../packages/chaff/src/package-files.ts";

// chaff-corpus は測った off を無視して走るので、off のジャンルの false-positive が残る。利用者には出ないので issue には載せない。

const DOCUMENT = "docs/ja/literature/essay/zuihitsu.md";

const finding = (rule: string, line: number, verdict: string): string =>
  verdict === "missed"
    ? [`  - rule: ${rule}`, `    line: ${String(line)}`, "    what: a finding a reader expects", "    verdict: missed"].join("\n")
    : [`  - rule: ${rule}`, `    line: ${String(line)}`, `    text: text at line ${String(line)}`, `    verdict: ${verdict}`].join("\n");

const openCase = (...findings: string[]): CorpusCase => {
  const result = openCaseOf(parse(["id: zuihitsu", "chaff: 1.0.0", "findings:", ...findings].join("\n")), "zuihitsu", DOCUMENT);
  if ("problem" in result) throw new Error(result.problem);
  return result;
};

const OFF = new Set(["clause-chain", "max-ten"]);

const issueFor = (corpusCase: CorpusCase): ExistingIssue => ({ number: 7, title: "t", body: bodyOf(corpusCase), state: "OPEN" });

describe("offRulesOf", () => {
  it("takes the rules a preset sets off, and no other level", () => {
    assert.deepEqual(
      [...offRulesOf({ "clause-chain": "off", "max-ten": "off", "no-doubled-joshi": "strict", hedging: "normal" })],
      ["clause-chain", "max-ten"],
    );
  });

  it("is empty for a genre chaff does not know (no preset)", () => {
    assert.equal(offRulesOf({}).size, 0);
  });
});

describe("withoutOffInGenre", () => {
  it("leaves out a false positive on a rule the genre turns off and counts it", () => {
    const result = withoutOffInGenre(openCase(finding("clause-chain", 3, "false-positive"), finding("cliche", 5, "false-positive")), "literature/essay", OFF);
    assert.deepEqual(
      result.entries.map((entry) => entry.rule),
      ["cliche"],
    );
    assert.deepEqual(result.offInGenre, { genre: "literature/essay", entries: 1 });
  });

  it("keeps a miss on a rule the genre turns off: finding it means turning the rule on, a decision for lab", () => {
    const result = withoutOffInGenre(openCase(finding("max-ten", 4, "missed")), "literature/essay", OFF);
    assert.equal(result.entries.length, 1);
    assert.equal(result.offInGenre, undefined);
  });

  it("changes nothing when no rule is off, the genre is unknown, or nothing is open", () => {
    const corpusCase = openCase(finding("clause-chain", 3, "false-positive"));
    assert.deepEqual(withoutOffInGenre(corpusCase, "literature/essay", new Set()), corpusCase);
    assert.deepEqual(withoutOffInGenre(corpusCase, undefined, OFF), corpusCase);
    const closed = openCase(finding("clause-chain", 3, "correct"), finding("max-ten", 4, "unjudged"));
    assert.deepEqual(withoutOffInGenre(closed, "literature/essay", OFF), closed);
  });
});

describe("planIssues with a genre's offs", () => {
  it("closes an issue whose every entry is on a rule the genre turns off, saying why", () => {
    const before = openCase(finding("clause-chain", 3, "false-positive"), finding("max-ten", 9, "false-positive"));
    const after = withoutOffInGenre(before, "literature/essay", OFF);
    const plan = planIssues([after], [issueFor(before)]);
    assert.equal(plan.actions.length, 1);
    const [action] = plan.actions;
    assert.equal(action?.kind, "close");
    assert.match(action?.kind === "close" ? action.comment : "", /literature\/essay.*turns off/u);
  });

  it("keeps the issue for what is left and says how many entries the genre's offs leave out", () => {
    const after = withoutOffInGenre(openCase(finding("clause-chain", 3, "false-positive"), finding("cliche", 5, "false-positive")), "literature/essay", OFF);
    const body = bodyOf(after);
    assert.match(body, /`cliche`/u);
    assert.doesNotMatch(body, /`clause-chain`, \[line 3\]/u);
    assert.match(body, /1 false positive is left out.*literature\/essay/u);
  });
});

describe("the bundled offs for literature", () => {
  const data = withRuleOffs(parseGenres(parse(readText(join(PACKAGE_DIR, "genres.yaml")))), loadRuleOffs(join(PACKAGE_DIR, "rules")));

  it("turn off the length and rhythm rules the essayist's style trips, in every literature genre", () => {
    const rhythm = ["clause-chain", "max-ten", "repeated-sentence-ending", "topic-predicate-distance"];
    ["literature/essay", "literature/fiction", "literature/play", "literature/poetry"].forEach((genre) => {
      const off = offRulesOf(presetLevelsOf(data, genre));
      assert.deepEqual(
        rhythm.filter((rule) => !off.has(rule)),
        [],
        genre,
      );
    });
  });

  it("turn none of them off for a business report", () => {
    assert.equal(offRulesOf(presetLevelsOf(data, "business/report")).has("clause-chain"), false);
  });
});
