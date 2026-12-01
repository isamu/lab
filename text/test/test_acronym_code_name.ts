import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { codePrefixSpans } from "../packages/chaff/src/detectors/code-prefix.ts";

// undefined-acronym and capitals a phrase names as a thing typed in code (the environment variable PGDATA, the VACUUM
// command, LOGIN権限). They are the name as typed, not an acronym. Examples are self-written.

const LEXICON = "code-name-phrase";
const CODE_NAME_LETTERS = 6;
const EN_PHRASES = (en.lexicons[LEXICON] ?? []).map((entry) => entry.pattern);
const JA_PHRASES = (ja.lexicons[LEXICON] ?? []).map((entry) => entry.pattern);

const names = (text: string, phrases: readonly string[]): string[] =>
  codePrefixSpans(text, phrases, CODE_NAME_LETTERS).map((span) => text.slice(span.start, span.end));

describe("code-name-phrase with codePrefixSpans", () => {
  it("valid: the capitals after or before a code noun, with or without a space in Japanese", () => {
    assert.deepEqual(names("The environment variable PGDATA points to the data.", EN_PHRASES), ["PGDATA"]);
    assert.deepEqual(names("Start it with the VACUUM command.", EN_PHRASES), ["VACUUM"]);
    assert.deepEqual(names("環境変数PGDATAで指す。VACUUMコマンドで始める。LOGIN権限を持つ。", JA_PHRASES), ["PGDATA", "VACUUM", "LOGIN"]);
  });

  it("invalid: a longer word after the noun, capitals too long, lower case, no noun, empty input", () => {
    assert.deepEqual(names("The NASA commanders met.", EN_PHRASES), []);
    assert.deepEqual(names("Run the CHECKPOINT command.", EN_PHRASES), []);
    assert.deepEqual(names("Run the vacuum command.", EN_PHRASES), []);
    assert.deepEqual(names("PGDATA is set.", EN_PHRASES), []);
    assert.deepEqual(names("", EN_PHRASES), []);
    assert.deepEqual(names("Run the VACUUM command.", []), []);
  });
});

describe("undefined-acronym: a name typed in code", () => {
  it("valid: not counted where a code noun names it", () => {
    assert.deepEqual(reportedAcronyms(en, "# Terms\n\nThe environment variable PGDATA names the directory. Run the VACUUM command. The SRE joins.\n"), ["SRE"]);
    assert.deepEqual(reportedAcronyms(ja, "# 用語\n\n環境変数PGDATAで指す。VACUUMコマンドで始める。LOGIN権限を持つロール。SREも見ます。\n"), ["SRE"]);
  });

  it("invalid: the same capitals without a code noun, and a prose acronym before a longer word", () => {
    assert.deepEqual(reportedAcronyms(en, "# Terms\n\nSet PGDATA first. The NASA commanders met. The SRE joins.\n"), ["PGDATA", "NASA", "SRE"]);
    assert.deepEqual(reportedAcronyms(ja, "# 用語\n\nPGDATAを設定する。SREも見ます。\n"), ["PGDATA", "SRE"]);
  });
});
