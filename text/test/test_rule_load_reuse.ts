import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadRules } from "../packages/chaff/src/rule-load.ts";

// loadRules は同じ rule の YAML を二度は解析しない。それでも、呼ぶたびに前と同じものを新しく返し、ファイルが変われば読み直す。

const RULES_DIR = join(import.meta.dirname, "..", "packages", "chaff", "rules");
const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe("loadRules を何度も呼ぶ", () => {
  ["ja", "en"].forEach((language) => {
    it(`${language}: 二度目も一度目と同じ rule を返す`, () => {
      assert.deepEqual(plain(loadRules(language)), plain(loadRules(language)));
    });

    it(`${language}: 返した rule を書き換えても、次に返す rule は変わらない`, () => {
      const first = plain(loadRules(language));
      loadRules(language).forEach((rule) => {
        Reflect.set(rule, "id", "changed");
        if (rule.what_to_check !== undefined) Reflect.set(rule.what_to_check, "en", "changed");
        if (rule.guide !== undefined) Reflect.set(rule.guide, "changed", true);
      });
      assert.deepEqual(plain(loadRules(language)), first);
    });
  });

  it("同じ場所のファイルが書き換わったら、書き換えたほうを読む", () => {
    const dir = mkdtempSync(join(tmpdir(), "chaff-rule-reuse-"));
    const source = readFileSync(join(RULES_DIR, "ai-tell.yaml"), "utf8");
    writeFileSync(join(dir, "ai-tell.yaml"), source);
    assert.equal(loadRules("en", dir)[0]?.guide?.rewriteDepth, "light");
    writeFileSync(join(dir, "ai-tell.yaml"), source.replace(/^ {2}depth: light$/mu, "  depth: structure"));
    assert.equal(loadRules("en", dir)[0]?.guide?.rewriteDepth, "structure");
  });

  it("読めないファイルは、何度呼んでも同じ理由で断る", () => {
    const dir = mkdtempSync(join(tmpdir(), "chaff-rule-reuse-"));
    writeFileSync(join(dir, "broken.yaml"), "id: [unclosed\n");
    assert.throws(() => loadRules("en", dir), /broken\.yaml を読めません/u);
    assert.throws(() => loadRules("en", dir), /broken\.yaml を読めません/u);
  });
});
