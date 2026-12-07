// node scripts/side-by-side.ts "<command>" "<command>" ...: runs the commands at once, each through the shell, then prints
// each one's output in the order given and fails when any of them failed. CI uses it for the single-process checks
// (yarn corpus, yarn bench and the like), which would otherwise leave the runner's other cores idle one after another.
import { spawn } from "node:child_process";

/** What one command printed (stdout and stderr in the order written) and how it ended. */
export type CommandRun = { readonly command: string; readonly output: string; readonly code: number };

const runOne = async (command: string): Promise<CommandRun> =>
  new Promise((resolve) => {
    const output: string[] = [];
    const child = spawn(command, { shell: true, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => output.push(chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => output.push(chunk));
    child.on("error", (error) => resolve({ command, output: `could not start: ${error.message}\n`, code: 1 }));
    child.on("close", (code) => resolve({ command, output: output.join(""), code: code ?? 1 }));
  });

/** Every command run at once; the runs come back in the commands' order. */
export const runSideBySide = async (commands: readonly string[]): Promise<CommandRun[]> => Promise.all(commands.map(runOne));

/** The report of the runs, each under a header with its exit code, and the code the whole run exits with. */
export const reportOf = (runs: readonly CommandRun[]): { text: string; code: number } => ({
  text: runs.map((run) => `=== ${run.command} (exit ${run.code})\n${run.output}`).join("\n"),
  code: runs.some((run) => run.code !== 0) ? 1 : 0,
});

if (import.meta.main) {
  const commands = process.argv.slice(2);
  if (commands.length === 0) throw new Error('usage: node scripts/side-by-side.ts "<command>" ...');
  const { text, code } = reportOf(await runSideBySide(commands));
  console.log(text);
  process.exitCode = code;
}
