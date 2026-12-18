import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { spokenTurns } from "../packages/chaff/src/spoken-turns.ts";
import { namedRuleRun } from "./rule-run.ts";

// sasete-itadaku in verbatim minutes: the words under a speaker's name are the speaker's. Every sentence is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("sasete-itadaku", source, ja).findings;

const SPEECH = "資料を説明させていただきます。";
const SPEAKERS = ["事務局", "田中委員", "事務局", "佐藤委員", "事務局", "田中委員", "事務局", "佐藤委員", "田中委員", "佐藤委員"];
const turnsOf = (speakers: readonly string[]): string => speakers.map((name) => `○${name}\n${SPEECH}`).join("\n\n");
const WRITTEN = Array.from({ length: 4 }, () => "次回の日程を連絡させていただきます。").join("\n\n");

describe("sasete-itadaku in minutes that record each speech", () => {
  it("does not count what the speakers said", () => {
    assert.deepEqual(findingsOf(`# 第3回会議\n\n## 議事\n\n${turnsOf(SPEAKERS)}\n`), []);
  });

  it("counts the writer's own lines around the speeches", () => {
    const found = findingsOf(`# 第3回会議\n\n${WRITTEN}\n\n## 議事\n\n${turnsOf(SPEAKERS)}\n\n## 連絡\n\n次の資料を送らせていただきます。\n`);
    assert.equal(found.length, 5);
    assert.ok(found.every((message) => message.includes("5 回")));
  });

  it("counts a notice, a summary with the names before a colon, and a few marked items", () => {
    assert.equal(findingsOf(`${WRITTEN}\n`).length, 4);
    const summary = SPEAKERS.map((name) => `${name}： ${SPEECH}`).join("\n\n");
    assert.equal(findingsOf(`${summary}\n`).length, SPEAKERS.length);
    assert.equal(findingsOf(`${turnsOf(["日程", "会場", "費用", "連絡"])}\n`).length, 4);
  });
});

describe("spokenTurns", () => {
  it("runs from each name to the next name or heading", () => {
    const source = `${turnsOf(SPEAKERS)}\n\n# 連絡\n\n終わり。\n`;
    const turns = spokenTurns(source);
    assert.equal(turns.length, SPEAKERS.length);
    assert.equal(turns.at(-1)?.end, source.indexOf("# 連絡"));
    assert.ok(turns.every((turn, index) => index === 0 || turns[index - 1]?.end === turn.start));
  });

  it("is empty for a document with no dialogue", () => {
    assert.deepEqual(spokenTurns(""), []);
    assert.deepEqual(spokenTurns(`${WRITTEN}\n`), []);
  });
});
