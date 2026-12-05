import { join } from "node:path";
import { loadAdapter } from "../adapter-load.ts";
import { applyByPath } from "../config/by-path.ts";
import { buildDocument, teamRules } from "../document.ts";
import { guessLanguage } from "../detect.ts";
import { collectTargets, readDocumentFile } from "../files.ts";
import { loadRules } from "../rule-load.ts";
import { counted } from "../render/plural.ts";
import { existsSync } from "node:fs";
import { BUNDLED_CHECKS_DIR, checksPathOf, loadChecks, type UserCheck } from "../checks.ts";
import { PACKAGE_DIR } from "../package-files.ts";
import { CACHE_DIR, credentialHint, hasCredentials, loadBackend, type BackendChoice } from "../judge.ts";
import { ENV_FILE, loadEnvFile } from "../env.ts";
import { planSemantic, runSemantic, semanticNeeds } from "../run-semantic.ts";
import { machineBanner, renderPlan, renderSemantic } from "../render/semantic.ts";
import type { Config } from "../config/load.ts";
import type { Finding, ProseDocument, RuleDefinition } from "../plugin.ts";
import type { BackendName, Failure, LoadedBackend } from "../backends/types.ts";
import { profileFor } from "../profile/for-file.ts";
import { CLI_TEXT } from "../cli-text.ts";
import { sharedLanguage, type Texts, type UiLanguage } from "../ui.ts";

const TEXT: Texts<{
  readonly total: (total: number) => string;
  readonly sentTo: (backend: string, model: string, found: boolean) => string;
  readonly envRead: (path: string) => string;
  readonly envWhere: (found: string | undefined) => string;
  readonly notRun: (why: string, what: string, where: string) => readonly string[];
  readonly noCredentials: (backend: BackendName) => string;
  readonly noSdk: (backend: BackendName, packageName: string) => readonly string[];
  readonly refused: (backend: BackendName, status: string) => string;
  readonly checkKey: string;
  readonly quota: (backend: BackendName, status: string) => string;
  readonly returned: (backend: BackendName, status: string) => string;
  readonly noCause: string;
  readonly tally: (machine: number, ai: number) => string;
  readonly untouched: string;
  readonly noChecks: (given: string, path: string) => string;
}> = {
  ja: {
    total: (total) => `  合計 ${total} 箇所を送ります。--dry-run なので API は呼んでいません。`,
    sentTo: (backend, model, found) => `  送り先: ${backend} / ${model}（認証${found ? "あり" : "なし"}）`,
    envRead: (path) => `  ${path} を読みました。`,
    envWhere: (found) => (found === undefined ? `${ENV_FILE} に書いても読みます（いまは ${ENV_FILE} がありません）` : `${found} は読みました`),
    notRun: (why, what, where) => [`  意味を読む検査は動かしていません。${why}`, `  ${what}`, `  ${where}。`, "  機械による判定はすべて動いています。"],
    noCredentials: (backend) => `${backend} の認証情報がありません。`,
    noSdk: (backend, packageName) => [
      `  意味を読む検査は動かしていません。${backend} で判定するには ${packageName} が要りますが、入っていません。`,
      `  chaff と同じ所に入れてください: npm i ${packageName}。npx なら: npx -p chaffjs -p ${packageName} chaffjs test`,
      "  機械による判定はすべて動いています。",
    ],
    refused: (backend, status) => `${backend} が鍵を受け付けませんでした（${status}）。`,
    checkKey: "鍵が正しいか、その provider のものかを確かめてください。",
    quota: (backend, status) => `${backend} の残高か上限に達しました（${status}）。`,
    returned: (backend, status) => `${backend} が ${status} を返しました。`,
    noCause: "原因は返ってきませんでした",
    tally: (machine, ai) => `  機械 ${machine} 件 / AI ${ai} 件`,
    untouched: "  文章は書き換えていません。直すのは書いた人です。",
    noChecks: (given, path) => `chaff: --checks ${given} の検査が見つかりません（${path}）。同梱の組は ai-tells です。`,
  },
  en: {
    total: (total) => `  ${counted(total, "passage")} in all would be sent. With --dry-run the API was not called.`,
    sentTo: (backend, model, found) => `  Sent to: ${backend} / ${model} (${found ? "credentials found" : "no credentials"})`,
    envRead: (path) => `  Read ${path}.`,
    envWhere: (found) => (found === undefined ? `A key written in ${ENV_FILE} is read too (there is no ${ENV_FILE} now)` : `${found} was read`),
    notRun: (why, what, where) => [`  The checks that read meaning did not run. ${why}`, `  ${what}`, `  ${where}.`, "  Every machine check ran."],
    noCredentials: (backend) => `There are no credentials for ${backend}.`,
    noSdk: (backend, packageName) => [
      `  The checks that read meaning did not run. Judging with ${backend} needs the ${packageName} package, which is not installed.`,
      `  Add it next to chaff: npm i ${packageName}. With npx: npx -p chaffjs -p ${packageName} chaffjs test`,
      "  Every machine check ran.",
    ],
    refused: (backend, status) => `${backend} did not accept the key (${status}).`,
    checkKey: "Check that the key is right and that it is for that provider.",
    quota: (backend, status) => `${backend} has run out of balance or hit a limit (${status}).`,
    returned: (backend, status) => `${backend} returned ${status}.`,
    noCause: "No reason was given.",
    tally: (machine, ai) => `  ${machine} by machine / ${ai} by AI`,
    untouched: "  The text was not changed. Fixing it is the writer's job.",
    noChecks: (given, path) => `chaff: there are no checks for --checks ${given} (${path}). The set chaff ships is ai-tells.`,
  },
};

const DIVIDER = "─".repeat(60);

/** --checks's value; "--checks --dry-run" names no checks, since --dry-run is an option, not a set. */
const checksNamed = (next: string | undefined): string => (next === undefined || next.startsWith("--") ? "" : next);

export type TestContext = {
  readonly config: Config;
  readonly resolveGenre: (path: string, source: string, config: Config) => { genre: string; from: string };
  readonly inspect: (
    path: string,
    config: Config,
    argv: readonly string[],
  ) => Promise<{ text: string; language: string; outcome: { findings: readonly Finding[] } }>;
  /** The language of what is not about the documents: chaff.yaml's language, else the locale. */
  readonly ui: UiLanguage;
  /** The judges to call instead of the providers' own clients, and the SDK imports. Tests pass stand-ins; the command line never does. */
  readonly clients?: Omit<BackendChoice, "backend">;
};

type SemanticDocument = { readonly doc: ProseDocument; readonly rules: RuleDefinition[]; readonly language: string; readonly genre: string };

/** 意味を読む検査に渡す文書。絞り込みが品詞を使うなら、解析器を読み込んでから作る。dry-run も本番も同じ文書を見る。 */
const semanticDocument = async (path: string, config: Config, resolveGenre: TestContext["resolveGenre"]): Promise<SemanticDocument> => {
  const source = await readDocumentFile(path);
  const language = applyByPath(config.byPath, config.baseDir, path).language ?? config.language ?? guessLanguage(source).language;
  const adapter = await loadAdapter(language);
  const { genre } = resolveGenre(path, source, config);
  const rules = loadRules(language);
  await adapter.prepare?.(semanticNeeds(rules, config.rules, genre));
  const doc = buildDocument(path, source, adapter, teamRules(config, language), profileFor(config, path, source, language, genre));
  return { doc, rules, language, genre };
};

type Judged = { path: string; outcome: Awaited<ReturnType<typeof runSemantic>>; rules: RuleDefinition[]; language: string };

const judgeAll = async (
  paths: readonly string[],
  config: Config,
  checks: readonly UserCheck[],
  options: Parameters<typeof runSemantic>[5],
  resolveGenre: TestContext["resolveGenre"],
): Promise<Judged[]> =>
  Promise.all(
    paths.map(async (path) => {
      const { doc, rules, language, genre } = await semanticDocument(path, config, resolveGenre);
      return { path, outcome: await runSemantic(doc, rules, checks, config.rules, genre, options), rules, language };
    }),
  );

/** API を呼ばずに、何が送られるかだけを出す。鍵が無くても二段構えの 1 段目を確かめられる。 */
const dryRun = async (
  paths: readonly string[],
  config: Config,
  checks: readonly UserCheck[],
  resolveGenre: TestContext["resolveGenre"],
  closing: { readonly envFile: string | undefined; readonly language: UiLanguage },
): Promise<void> => {
  const plans = await Promise.all(
    paths.map(async (path) => {
      const { doc, rules, language, genre } = await semanticDocument(path, config, resolveGenre);
      return { path, jobs: planSemantic(doc, rules, checks, config.rules, genre), sentences: doc.sentences.length, language };
    }),
  );
  plans.forEach(({ path, jobs, sentences, language }) => console.log(renderPlan(path, jobs, sentences, language).join("\n")));
  const total = plans.reduce((sum, plan) => sum + plan.jobs.reduce((count, job) => count + job.candidates.length, 0), 0);
  const text = TEXT[closing.language];
  const from = closing.envFile === undefined ? [] : [text.envRead(closing.envFile)];
  console.log(["", DIVIDER, "", text.total(total), text.sentTo(config.aiBackend, config.aiModel, hasCredentials(config.aiBackend)), ...from, ""].join("\n"));
};

/**
 * API が返した失敗を人の言葉にする。生のスタックトレースを人に見せない。
 * 鍵はあるのに弾かれたときに「ありません」と言うと、設定済みの鍵をもう一度設定しに行かせる。
 * 残高切れも同じで、「鍵を確かめてください」と言われても鍵は正しい。
 */
const whyFailed = (failure: Failure, backend: BackendName, language: UiLanguage): { why: string; what: string } => {
  const text = TEXT[language];
  const status = String(failure.status ?? "?");
  if (failure.kind === "auth") return { why: text.refused(backend, status), what: text.checkKey };
  const what = failure.message ?? text.noCause;
  return failure.kind === "quota" ? { why: text.quota(backend, status), what } : { why: text.returned(backend, status), what };
};

/** Why the checks that read meaning did not run, and where a key would be read from. */
const notRunNotice = (why: string, what: string, envFile: string | undefined, language: UiLanguage): string =>
  ["", ...TEXT[language].notRun(why, what, TEXT[language].envWhere(envFile)), ""].join("\n");

/** The chosen backend with its SDK, or undefined once the reader is told which package to add. */
const backendOrNotice = async (choice: BackendChoice, language: UiLanguage): Promise<LoadedBackend | undefined> => {
  const backend = await loadBackend(choice);
  if ("loaded" in backend) return backend.loaded;
  console.log(["", ...TEXT[language].noSdk(choice.backend, backend.missing), ""].join("\n"));
  return undefined;
};

/**
 * 機械と AI を見出しで分けて出す。読む人が「これは揺れる判定か」を知らないと、
 * AI の誤検知に振り回される。workflow spec §7、samples/README の軸 2。
 * 見出しと指摘は文書の言語、締めは文書がそろっていればその言語、混ざっていれば ui の言語。
 */
export const runTest = async (targets: readonly string[], argv: readonly string[], context: TestContext): Promise<number> => {
  const paths = collectTargets(targets.length > 0 ? targets : ["."], context.config.include, context.config);
  if (paths.length === 0) {
    console.error(CLI_TEXT[context.ui].noMarkdown(targets.join(", "), context.config.include ?? []));
    return 1;
  }
  const { config, resolveGenre, inspect } = context;
  // 鍵の置き場所で「設定したのに効かない」を起こさせない。シェルの環境変数のほうが勝つ。
  const envFile = loadEnvFile(process.cwd());
  const at = argv.indexOf("--checks");
  const given = at === -1 ? undefined : checksNamed(argv[at + 1]);
  const checksPath = checksPathOf(given, process.cwd(), join(PACKAGE_DIR, BUNDLED_CHECKS_DIR));
  // checks.yaml is optional; a set named on the command line that is not there is a mistake to say.
  if (given !== undefined && !existsSync(checksPath)) {
    console.error(TEXT[context.ui].noChecks(given, checksPath));
    return 1;
  }
  const checks = loadChecks(checksPath);
  const results = await Promise.all(paths.map((path) => inspect(path, config, argv)));
  results.forEach((result) => {
    console.log(result.text.replace(/\n/u, `\n${machineBanner(result.language).join("\n")}`));
  });
  const closing = sharedLanguage(
    results.map((result) => result.language),
    context.ui,
  );
  const machineOnly = results.some((result) => result.outcome.findings.some((finding) => finding.severity === "error")) ? 1 : 0;
  if (argv.includes("--dry-run")) {
    await dryRun(paths, config, checks, resolveGenre, { envFile, language: closing });
    return machineOnly;
  }
  const backend = await backendOrNotice({ backend: config.aiBackend, ...context.clients }, closing);
  if (backend === undefined) return machineOnly;
  // 呼んでから落ちるのを待たない。認証が無いときの SDK の例外は型で判別できない。
  if (!hasCredentials(config.aiBackend)) {
    console.log(notRunNotice(TEXT[closing].noCredentials(config.aiBackend), credentialHint(config.aiBackend, closing), envFile, closing));
    return machineOnly;
  }
  const options = {
    model: config.aiModel,
    backend: config.aiBackend,
    cacheDir: join(process.cwd(), CACHE_DIR),
    confidenceThreshold: config.confidenceThreshold,
    ...context.clients,
  };
  const semantic = await judgeAll(paths, config, checks, options, resolveGenre).catch((error: unknown) => {
    // API が返した失敗だけを受け止める。ネットワーク断やコードの誤りは握りつぶさない。
    const failure = backend.describeFailure(error);
    if (failure === undefined) throw error;
    const { why, what } = whyFailed(failure, config.aiBackend, closing);
    console.log(notRunNotice(why, what, envFile, closing));
    return undefined;
  });
  if (semantic === undefined) return machineOnly;
  semantic.forEach((entry) => {
    if (entry.outcome.findings.length === 0 && entry.outcome.asked === 0) return;
    console.log([`${entry.path}`, ...renderSemantic(entry.outcome, entry.rules, checks, entry.language)].join("\n"));
  });
  const machine = results.flatMap((result) => result.outcome.findings);
  const ai = semantic.flatMap((entry) => entry.outcome.findings);
  console.log(["", DIVIDER, "", TEXT[closing].tally(machine.length, ai.length), TEXT[closing].untouched, ""].join("\n"));
  return [...machine, ...ai].some((finding) => finding.severity === "error") ? 1 : 0;
};
