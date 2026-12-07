# 版が上がっても変わらないもの

1.0.0 からは、下の「変えないもの」に挙げたものを 2.0.0 まで変えません。
マイナー版やパッチ版で足すことはありますが、消したり名前を変えたりはしません。
「約束しないもの」はマイナー版で変わることがあり、変わったときは ChangeLog に書きます。
英語版: [stability.md](./stability.md)。

## 変えないもの

### コマンド

`chaff --help` に載っているコマンドと指定のすべてです。
指定に並べた値（`--format sexp|json`、`--depth light|structure|register`）も含みます。

| 用途 | コマンド |
| --- | --- |
| 検査する | `chaff <ファイル>...`、`test`、`eval`、`baseline`、`suppressions` |
| 設定する | `init`、`relax`、`strict`、`off`、`enable`、`explain`、`genres`、`rules`、`skill` |
| 文書を調べる | `tree`、`cite`、`compare`、`facts`、`outline`、`ai-score`、`fix-plan` |
| AI の評価 | `grade` |
| そのほか | `plugin-test`、`feedback`、`--version`、`--help` |
| 検査に共通の指定 | `--compact` `--no-guide` `--experimental` `--genre` `--show-baseline` `--watch` `--dry-run` `--sarif` `--include` `--language` |

ルールの強さは `strict`、`normal`、`relaxed`、`off` の 4 つです。

### 終了コード

| 終了コード | いつ |
| --- | --- |
| 0 | 通ったとき。`error` の指摘が無い、引用がすべて見つかった、事実の欠落も追加も無い、採点した出力がすべて合格 |
| 1 | 落ちたとき。`error` の指摘がある、検査するものが無い、ファイルや設定が読めない、知らないジャンルやルール |
| 2 | `chaff grade` だけ。引数・入力・chaff.yaml・採点基準・前の結果のどれかが使えず、何も採点していない |

`warning` と `info` の指摘では落ちません。

### chaff.yaml

次のキーは、名前も、手引きに書いた値の書き方も変えません。

| 何を決めるか | キー |
| --- | --- |
| 文書 | `genre` `language` `profile` `style` |
| ルール | `rules`（強さか正の数）`options` `experimental` `custom_rules` `plugins` |
| ファイル | `by_path`（各項目の `files` `genre` `language` `profile` `rules` `options`）`include` `exclude` |
| チームの言葉 | `jargon` `names` `terms` `consistent` `prefer` `required_sections` `allow` |
| ほかのコマンド | `guide` `grade` `fix_plan` |
| `chaff test` の判定役 | `ai_backend` `ai_model` `confidence_threshold` |

### stet のコメント

`<!-- stet: rule-id — 理由 -->`、`stet-section`、`stet-file`、`stet-begin` … `<!-- stet-end -->` です。
1 つのコメントに複数のルールを書けます（`rule-a, rule-b`）。
指摘した語でしぼることもできます（`rule-a["語"]`）。

### 安定したルールの id

YAML に `status: stable` と書いたルールは、id を変えません（`chaff rules --json` で各ルールの status が分かります）。
どうしても名前を変えるときは、ルールの YAML の `renamed_from` に古い id を書きます。
古い id は、id を読むどの場所でもそのまま効きます。
chaff.yaml の `rules` `options` `by_path` `allow`、chaff.yaml か `--rubric` のファイルに書いた `grade` の rules、スタイルの `rules` `options` `limits`、stet のコメント、`explain` `relax` `strict` `off` `enable` のコマンド、`eval` と `feedback` の `--rule` です。
そのときは新しい id を名指しする警告を出し、次のメジャー版まで古い id を受け付けます。
`relax` などは、古い id の場所に新しい id を書きます。
チームの `custom_rules` のルールが古い id を自分の id にしていても、そのまま受け付けます。
その id はどこで読んでもチームのルールを指し、名前が変わったルールは新しい id で指すよう、一度だけ警告します。

### ジャンルの id

`chaff genres` が並べ、chaff.yaml の `genre`、`--genre`、前付けで使えるジャンルの id（`legal/contract`、`business/email` など）は、
これからも使えます。
ジャンルでどのルールが動くかは約束しません（下の「ルールが何を見つけるか」）。

### 機械が読む出力

次に挙げる出力では、欄の名前を変えません。

| コマンド | 出力 |
| --- | --- |
| `rules --json` | ルールと設定 |
| `tree --format json` | 番地の付いた木 |
| `cite --format json` | 引用ごとの結果 |
| `compare --json` `facts --json` | 事実の一覧と、その欠落・追加 |
| `outline --json` `ai-score --json` `fix-plan --json` | 構成、AI らしさ、直す計画 |
| `grade --format json` と `grade --out` が書く行 | 採点のまとめと、出力ごとの結果 |
| `--sarif` が書くファイル | SARIF 2.1.0 |

欄を足すことはあります。欄を消したり名前を変えたりはせず、値の種類（文字列・数・並び）も変えません。

## 約束しないもの

- **人が読むための文言。** 画面、`--compact`、メッセージ、`explain`、`--help` の文です。
  `--help` のコマンドと指定は約束しますが、説明の文は約束しません。JSON の文章の欄（`why`、`how_to_fix`）も同じです。
- **ルールが何を見つけるか。** ルールはマイナー版で直します。
  同じ文書でも指摘が増えたり減ったりします。強さの裏の数を測り直すことも、ジャンルで動くルールが変わることもあります。
  新しく `error` の指摘が出て、前は通った実行が落ちることもあります。
- **試験中のルール**（`status: experimental`）。変わることも、無くなることもあります。
- **言語パッケージとの取り決め**（`chaffjs/plugin`）と**文書の種類の YAML の形**（`profiles/*.yaml`）。
  どちらもまだ動いているので、1.0 では約束しません。後のマイナー版で約束します。
  `plugins` に書いたプラグインの中身も、この取り決めに従います。
- **JavaScript の API**（`chaffjs`、`chaffjs/api`、`chaffjs/grade`、`chaffjs/browser`、`chaffjs/browser-files`）。
- 同梱の語彙表・表記スタイル・ジャンルの指針。ジャンルは増えることはあっても、減りません。
- `rules --json` で `"status": "coming"` と書いた部分（`style_presets`、`rule_options`）。

## 約束を確かめるしくみ

約束したものは `test/fixtures/stability/` の一覧に入れてあります。
どれかが消えるか名前が変わると、テストが落ちます。

| 一覧 | テスト |
| --- | --- |
| `cli.json`: コマンド、その指定と値、共通の指定、強さ | `test/test_stability_cli.ts` |
| `exit-status.json`: 終了コードごとの実行 | `test/test_stability_exit.ts` |
| `config.json`: chaff.yaml のキー | `test/test_stability_config.ts` |
| `stet.json`: stet のコメント | `test/test_stability_config.ts` |
| `rule-ids.json`: 安定したルールの id | `test/test_stability_rule_ids.ts` |
| `genre-ids.json`: ジャンルの id | `test/test_stability_genre_ids.ts` |
| `output.json`: 出力ごとの欄の道筋 | `test/test_stability_output.ts` |

足しただけではテストは落ちません。新しく約束するものは、同じ PR で一覧に足します。
一覧から外すのは約束を破る変更なので、次のメジャー版まで待ちます。
