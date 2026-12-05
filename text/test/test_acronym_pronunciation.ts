import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { pronunciationSpans } from "../packages/chaff/src/detectors/pronunciation.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// 発音を書き添える語のすぐ後ろの綴り直し（usually pronounced ACK-kis）の大文字は、強く読む音節の印で略語ではない。例文は自作。
// 気象の用語集で、見出し語の読み方の ACK が説明の無い略語として報告されていた。

const MARKERS = (en.lexicons["pronunciation-marker"] ?? []).map((entry) => entry.pattern);

const respellingsIn = (text: string, markers: readonly string[] = MARKERS): string[] =>
  pronunciationSpans(text, markers).map((span) => text.slice(span.start, span.end));

describe("pronunciationSpans", () => {
  [
    ["括弧の中の読み方", "ALTOS (usually pronounced ALL-toes) - a cloud", ["ALL-toes"]],
    ["音節が 3 つ", "pronounced kum-YOO-luss", ["kum-YOO-luss"]],
    ["引用符で囲む", "it is pronounced “JIF” by many", ["JIF"]],
    ["コロンの後ろ", "Pronunciation: SEER-us", ["SEER-us"]],
    ["大文字の語", "PRONOUNCED NOO-bee", ["NOO-bee"]],
    ["1 文に 2 つ", "pronounced ALL-toes, or pronounced AL-tohs", ["ALL-toes", "AL-tohs"]],
  ].forEach(([form, text, respellings]) => {
    it(`valid: ${String(form)}`, () => assert.deepEqual(respellingsIn(String(text)), respellings));
  });

  [
    ["発音を書き添える語が無い", "ALTOS (ALL-toes) is a cloud"],
    ["語の一部の pronounced", "mispronouncedACK and unpronounced ACK"],
    ["読み方の前に別の語", "pronounced as ALL-toes"],
    ["数字", "pronounced 42"],
  ].forEach(([form, text]) => {
    it(`invalid: ${String(form)}`, () => assert.deepEqual(respellingsIn(String(text)), []));
  });

  it("語彙表が空なら何も外さない", () => assert.deepEqual(respellingsIn("pronounced ALL-toes", []), []));

  it("異常な入力: 空文字、語だけ、長い空白", () => {
    assert.deepEqual(respellingsIn(""), []);
    assert.deepEqual(respellingsIn("pronounced"), []);
    assert.deepEqual(respellingsIn(`pronounced${" ".repeat(100_000)}`), []);
  });
});

describe("undefined-acronym と読み方", () => {
  it("en: 読み方の ALL は数えず、説明の無い NWS は数える", () => {
    assert.deepEqual(reportedAcronyms(en, "# Glossary\n\nALTOS\n\n(usually pronounced ALL-toes) - Altostratus; a mid-level cloud the NWS tracks.\n"), ["NWS"]);
  });

  it("en: 読み方を書き添える語の無い大文字は数える", () => {
    assert.deepEqual(reportedAcronyms(en, "# Glossary\n\nThe ALL-hazards plan is kept here.\n"), ["ALL"]);
  });

  it("ja: 英語の読み方の ALL は数えず、SRE は数える", () => {
    assert.deepEqual(reportedAcronyms(ja, "# 用語集\n\nALTOS (usually pronounced ALL-toes) は中層の雲です。SREも見ます。\n"), ["SRE"]);
  });
});
