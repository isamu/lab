import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COMMANDS } from "../packages/chaff/src/cli.ts";
import { CLI_TEXT } from "../packages/chaff/src/cli-text.ts";
import { commandUsage } from "../packages/chaff/src/command-help.ts";
import { isLevel } from "../packages/chaff/src/levels.ts";
import { isRecord, isStringList, isStringListRecord, missingFrom, promised } from "./stability-census.ts";

// docs/stability.md: the commands and flags `chaff --help` lists are promised until 2.0. Each promised one must still be
// in the usage, in Japanese and in English, and a promised command must still be one chaff runs. Adding one is not a failure.

type CliPromise = {
  readonly commands: Record<string, string[]>;
  readonly values: Record<string, string[]>;
  readonly flags: string[];
  readonly levels: string[];
};

const cliPromise = (): CliPromise => {
  const raw = promised("cli.json");
  if (
    !isRecord(raw) ||
    !isStringListRecord(raw["commands"]) ||
    !isStringListRecord(raw["values"]) ||
    !isStringList(raw["flags"]) ||
    !isStringList(raw["levels"])
  )
    throw new Error("test/fixtures/stability/cli.json: commands, values, flags and levels are lists of strings");
  return { commands: raw["commands"], values: raw["values"], flags: raw["flags"], levels: raw["levels"] };
};

const PROMISE = cliPromise();
const LANGUAGES = Object.entries(CLI_TEXT).map(([language, text]) => ({ language, usage: text.usage }));

/** The flags a usage names on a command's own lines. */
const flagsOf = (usage: string, command: string): string[] =>
  commandUsage(usage, command)
    .join("\n")
    .match(/--[a-z][a-z-]*/gu) ?? [];

/** The flags a usage gives a line of their own: the ones every command that checks files takes. */
const sharedFlagsOf = (usage: string): string[] => usage.split("\n").flatMap((line) => /^ {2}(--[a-z][a-z-]*)/u.exec(line)?.[1] ?? []);

/** The values a usage lists for one command's flag: `--format sexp|json` gives sexp and json. */
const valuesOf = (usage: string, command: string, flag: string): string[] => {
  const pattern = new RegExp(`${flag} <?([a-z|]+)`, "u");
  return commandUsage(usage, command).flatMap((line) => pattern.exec(line)?.[1]?.split("|") ?? []);
};

type Usage = { readonly language: string; readonly usage: string };

/** "<language>: <command> <flag>" for each promised flag missing from its command's lines. */
const missingFlags = ({ language, usage }: Usage): string[] =>
  Object.entries(PROMISE.commands).flatMap(([command, flags]) => missingFrom(flags, flagsOf(usage, command)).map((flag) => `${language}: ${command} ${flag}`));

/** "<language>: <command> <flag> <value>" for each promised value missing from its flag. */
const missingValues = ({ language, usage }: Usage): string[] =>
  Object.entries(PROMISE.values).flatMap(([where, values]) => {
    const [command = "", flag = ""] = where.split(" ");
    return missingFrom(values, valuesOf(usage, command, flag)).map((value) => `${language}: ${where} ${value}`);
  });

describe("the promised commands and flags (docs/stability.md)", () => {
  it("every promised command is one chaff runs", () => {
    assert.deepEqual(missingFrom(Object.keys(PROMISE.commands), COMMANDS), []);
  });

  it("every promised command has its lines in the usage, in each language", () => {
    const missing = LANGUAGES.flatMap(({ language, usage }) =>
      Object.keys(PROMISE.commands)
        .filter((command) => commandUsage(usage, command).length === 0)
        .map((command) => `${language}: ${command}`),
    );
    assert.deepEqual(missing, []);
  });

  it("every promised flag of a command is on that command's lines, in each language", () => {
    assert.deepEqual(LANGUAGES.flatMap(missingFlags), []);
  });

  it("every promised value of a flag is listed with it, in each language", () => {
    assert.deepEqual(LANGUAGES.flatMap(missingValues), []);
  });

  it("every promised shared flag has a line of its own, in each language", () => {
    const missing = LANGUAGES.flatMap(({ language, usage }) =>
      missingFrom(
        PROMISE.flags.filter((flag) => flag !== "--version"),
        sharedFlagsOf(usage),
      ).map((flag) => `${language}: ${flag}`),
    );
    assert.deepEqual(missing, []);
  });

  it("--version is in the usage, in each language", () => {
    assert.deepEqual(
      LANGUAGES.filter(({ usage }) => !usage.includes("chaff --version")).map(({ language }) => language),
      [],
    );
  });

  it("the four levels are still levels", () => {
    assert.deepEqual(
      PROMISE.levels.filter((level) => !isLevel(level)),
      [],
    );
  });

  it("the census names what went missing", () => {
    const usage = CLI_TEXT.en.usage.replaceAll("--allow-stamp-mismatch", "--allow-stamp-difference");
    assert.deepEqual(missingFrom(PROMISE.commands["grade"] ?? [], flagsOf(usage, "grade")), ["--allow-stamp-mismatch"]);
    assert.deepEqual(missingFrom(["tree", "no-such-command"], COMMANDS), ["no-such-command"]);
  });
});
