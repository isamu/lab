import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseMixedNumber } from "../packages/lang-ja/src/mixed-number.ts";

const MYRIADS = ["兆", "億", "万", ""];
const PLACES = ["千", "百", "十", ""];
const PLACE = 10;
const MYRIAD = 10_000;

/** 4 桁ずつに分け、0 でない桁だけを「9千2百」のように書く。 */
const written = (value: number): string =>
  MYRIADS.map((myriad, index) => {
    const group = Math.floor(value / MYRIAD ** (MYRIADS.length - 1 - index)) % MYRIAD;
    const digits = String(group).padStart(PLACES.length, "0");
    const spelled = PLACES.map((place, at) => (digits[at] === "0" ? "" : `${digits[at] ?? ""}${place}`)).join("");
    return group === 0 ? "" : `${spelled}${myriad}`;
  }).join("");

describe("parseMixedNumber", () => {
  it("reads every number it writes, up to 16 digits", () => {
    Array.from({ length: 5_000 }, (_, index) => (index * 7_919 + 10) * PLACE ** (index % 9)).forEach((value) => {
      const text = written(value);
      assert.equal(parseMixedNumber(text), /^\d$/u.test(text) ? undefined : value, text);
    });
  });

  it("reads digits grouped by 万 and full-width digits", () => {
    assert.deepEqual(
      ["3億1143万", "２万５千", "2万5,000", "29億0078万", "133億61百万"].map(parseMixedNumber),
      [311_430_000, 25_000, 25_000, 2_900_780_000, 13_361_000_000],
    );
  });

  it("reads nothing that is out of order, plain, or not a number", () => {
    ["", "25", "万5千", "5千2万3億", "2万5千円", "二万", "2百3千"].forEach((text) => assert.equal(parseMixedNumber(text), undefined, text));
  });
});
