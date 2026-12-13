import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MIN_DOCUMENTS, disagreements, keptBySkips, standingOf } from "../scripts/rule-policy.ts";
import { isMeasurement, ruleSkips, withoutBaseline, type DocumentRun, type RuleMeasure } from "../scripts/rules-measure-score.ts";
import { parseGenres } from "../packages/chaff/src/genre-parse.ts";
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";

// 要るものが文書に無くて rule が動かなかった文書は、測った数に入れない。測れる数に届かなければ、status は今のまま。

const STABLE: Pick<RuleDefinition, "id" | "layer" | "status"> = { id: "some-rule", layer: "L2", status: "stable" };
const NONE: ReadonlySet<string> = new Set();
const WHY = "the text is a draft (no From: or Date: header)";

const group = (fired: number, documents: number) => ({ documents, fired });

const measured = (groups: RuleMeasure["groups"], skipped?: Readonly<Record<string, number>>): RuleMeasure => ({
  groups,
  ...(skipped === undefined ? {} : { skipped: { groups: skipped, why: WHY } }),
});

describe("keptBySkips", () => {
  it("動いた文書が足りる group があれば、飛ばした文書があっても普段どおり置く", () => {
    assert.equal(keptBySkips(measured({ business: group(0, MIN_DOCUMENTS) }, { business: 70 })), undefined);
    assert.equal(keptBySkips(measured({ business: group(0, MIN_DOCUMENTS), legal: group(0, 1) }, { legal: 30 })), undefined);
  });

  it("動いた文書が足りないのが飛ばしたせいなら、その理由を返す", () => {
    assert.equal(keptBySkips(measured({ business: group(0, 1) }, { business: 79 })), WHY);
    assert.equal(keptBySkips(measured({}, { legal: MIN_DOCUMENTS })), WHY);
    assert.equal(keptBySkips(measured({ business: group(0, MIN_DOCUMENTS - 1) }, { business: 1 })), WHY);
  });

  it("飛ばした文書を足しても足りなければ、飛ばしたせいではない", () => {
    assert.equal(keptBySkips(measured({ business: group(0, 1) }, { business: MIN_DOCUMENTS - 2 })), undefined);
    assert.equal(keptBySkips(measured({ business: group(0, 5) }, { legal: 4 })), undefined);
  });

  it("一つの文書でも動かず、飛ばしてもいなければ（0 件）、理由は無い", () => {
    assert.equal(keptBySkips(measured({})), undefined);
    assert.equal(keptBySkips(measured({}, {})), undefined);
    assert.equal(keptBySkips(measured({ business: group(0, 0) })), undefined);
  });
});

describe("standingOf with skipped documents", () => {
  it("動いた文書が足りれば、うるさい rule は飛ばした文書があっても下がる", () => {
    assert.equal(standingOf(STABLE, measured({ business: group(3, MIN_DOCUMENTS) }, { business: 70 }), NONE).kind, "info");
    assert.deepEqual(standingOf(STABLE, measured({ business: group(0, MIN_DOCUMENTS) }, { business: 70 }), NONE), { kind: "normal", off: [] });
  });

  it("飛ばしたせいで測れなければ kept で、理由が付く", () => {
    assert.deepEqual(standingOf(STABLE, measured({ business: group(0, 1) }, { business: 79 }), NONE), { kind: "kept", why: WHY });
  });

  it("文書が一つも無ければ、これまでどおり experimental", () => {
    assert.deepEqual(standingOf(STABLE, measured({}), NONE), { kind: "experimental" });
    assert.deepEqual(standingOf(STABLE, undefined, NONE), { kind: "experimental" });
  });

  it("kept の rule は status も既定の段も off_for もそのままで食い違わない", () => {
    const data = parseGenres({ groups: [], genres: [] });
    const [rule] = loadRules("en").filter((candidate) => candidate.status === "stable");
    assert.ok(rule);
    assert.deepEqual(disagreements(rule, { kind: "kept", why: WHY }, data, [{ group: "legal", rule: rule.id }]), []);
    assert.deepEqual(disagreements({ ...rule, status: "experimental" }, { kind: "kept", why: WHY }, data, []), []);
  });
});

describe("ruleSkips", () => {
  const run = (group: string, skipped: Readonly<Record<string, string>>): DocumentRun => ({
    group,
    ran: new Set(),
    fired: new Set(),
    skipped: new Map(Object.entries(skipped)),
  });

  it("rule ごとに、group ごとの飛ばした文書の数と、いちばん多い理由をまとめる", () => {
    const runs = [run("business", { a: "draft" }), run("business", { a: "draft", b: "no headings" }), run("legal", { a: "one document" })];
    assert.deepEqual(ruleSkips(runs), {
      a: { groups: { business: 2, legal: 1 }, why: "draft" },
      b: { groups: { business: 1 }, why: "no headings" },
    });
  });

  it("飛ばした rule が無い、または skipped の無い run は何も足さない", () => {
    assert.deepEqual(ruleSkips([]), {});
    assert.deepEqual(ruleSkips([{ group: "business", ran: new Set(["a"]), fired: new Set() }, run("legal", {})]), {});
  });

  it("理由の数が並べば、名前の順で決まる（同じ入力から同じ結果）", () => {
    assert.equal(ruleSkips([run("business", { a: "zeta" }), run("business", { a: "alpha" })])["a"]?.why, "alpha");
  });

  it("skipped は測った結果として読めて、baseline を外しても残る", () => {
    const measurement = { rules: { a: { groups: {}, skipped: { groups: { business: 3 }, why: WHY }, baseline: { documents: 1, fired: 0 } } } };
    assert.equal(isMeasurement(measurement), true);
    assert.deepEqual(withoutBaseline(measurement).rules["a"], { groups: {}, skipped: { groups: { business: 3 }, why: WHY } });
    assert.equal(isMeasurement({ rules: { a: { groups: {}, skipped: { groups: { business: "3" }, why: WHY } } } }), false);
    assert.equal(isMeasurement({ rules: { a: { groups: {}, skipped: { groups: {} } } } }), false);
  });
});
