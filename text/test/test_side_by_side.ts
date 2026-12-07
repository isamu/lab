import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportOf, runSideBySide } from "../scripts/side-by-side.ts";

const node = (code: string): string => `"${process.execPath}" -e "${code}"`;

describe("runSideBySide", () => {
  it("runs every command and returns each one's output and exit code in the commands' order", async () => {
    const runs = await runSideBySide([node("setTimeout(() => console.log('slow'), 300)"), node("console.error('fast'); process.exit(3)")]);
    assert.deepEqual(
      runs.map((run) => [run.output.trim(), run.code]),
      [
        ["slow", 0],
        ["fast", 3],
      ],
    );
  });

  it("runs them at once: two sleeps take about one sleep, not two", async () => {
    const sleep = node("setTimeout(() => {}, 1500)");
    const started = Date.now();
    await runSideBySide([sleep, sleep]);
    assert.ok(Date.now() - started < 2800, `took ${Date.now() - started} ms`);
  });

  it("a command the shell cannot find fails, and nothing is given back for no commands", async () => {
    const [run] = await runSideBySide(["no-such-command-for-side-by-side"]);
    assert.notEqual(run?.code, 0);
    assert.deepEqual(await runSideBySide([]), []);
  });
});

describe("reportOf", () => {
  it("passes only when every run passed, and prints each run under its command and exit code", () => {
    const ok = { command: "a", output: "A\n", code: 0 };
    const bad = { command: "b", output: "B\n", code: 2 };
    assert.deepEqual(reportOf([ok]), { text: "=== a (exit 0)\nA\n", code: 0 });
    assert.deepEqual(reportOf([ok, bad]), { text: "=== a (exit 0)\nA\n\n=== b (exit 2)\nB\n", code: 1 });
    assert.equal(reportOf([]).code, 0);
  });
});
