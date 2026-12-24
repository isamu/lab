# chaff — Prose Validation Harness Spec

言語に依存しない文章検証ハーネスである。ビジネス文書とブログ記事を第一の対象とする。

前提仕様: [natural-language-validation-harness-spec.md](./natural-language-validation-harness-spec.md)
利用者側の仕様: [chaff-workflow-spec.md](./chaff-workflow-spec.md)（導入・執筆・検証・規範の更新の流れ）

本 spec は [business-blog-harness-spec.md](./business-blog-harness-spec.md) を置き換える。前版は日本語専用として設計していたが、rule を層に分けた結果、日本語に本質的に依存するのは全体の 1/5 程度であることが分かったため、言語を直交軸として切り出した。

作成日: 2026-09-08

---

## はじめに読む人へ

ここから下は作る人向けの設計書で、専門用語が多い。**先にこの節だけ読めば、何を作ろうとしているかは分かる。**

### ひとことで言うと

文章の読みにくいところを、コンピューターが自動で見つけてくれる道具です。

### 何を見つけるのか

誤字脱字ではない。文章の「組み立て」を見る。

```
一文が長すぎて、読んでいるうちに主語を見失う
太字が多すぎて、どこも目立たなくなっている
見出しと同じことを、その直後の文が繰り返している
「近年、〜が注目されています」など、どの記事にも当てはまる書き出し
提案書なのに、リスクや懸念が一言も書かれていない
「30%削減できます」と書いてあるが、何と比べたのか分からない
「〜が実施されます」と書いてあり、誰がやるのか分からない
```

### やること、やらないこと

| | |
| --- | --- |
| **やる** | 読みにくい場所を指摘する |
| **やる** | どう直すとよいかを文章で提案する |
| **やらない** | **文章を勝手に書き換える。一文字も触らない** |
| **やらない** | 文章に点数をつける |
| **やらない** | 人によるレビューの代わりになる |

最後の 2 つは意図的に外している。点数は「点数を上げる作業」を生むだけで、文章はよくならない。人が見るべきなのは「主張が正しいか」「この読者に必要か」であって、そこはこの道具の担当ではない。

### 2 種類の判定がある

見分けがつかないと、道具を信用しすぎたり、逆に無視したりすることになる。

| | 何を見るか | 実行に必要なもの | 同じ文章なら同じ結果になるか |
| --- | --- | --- | --- |
| **機械が見る** | 長さ、回数、構造、決まった言い回し | なし。手元ですぐ動く | **なる**。何度やっても同じ |
| **AI が見る** | 意味、話の筋、根拠があるか | AI の利用登録（API key） | **ならない**。結果が揺れる |

機械で分かることを AI に聞かない、という原則で作る。速く、安く、結果が毎回同じになるため。

AI の指摘には「確からしさ」の数字が付く。納得できなければ無視してよいし、そのルール自体を止めることもできる。

### 使う人が書くものは 2 つだけ

```
文章そのもの        検証される対象
chaff.yaml          「うちではこう見てほしい」という設定
```

設定は「きびしく / ふつう / ゆるく / 見ない」の 4 つから選ぶだけで、数字を書く必要はない。設定ファイルを開かずに、コマンドでも変えられる。

指摘を受けたときに取れる道は 3 つある。

```
文章を直す              指摘がもっともなとき
この箇所だけ黙らせる    指摘は正しいが、ここは意図的なとき
ルールのほうを変える    その指摘が自分たちの方針に合わないとき
```

3 つ目を用意することが、この道具の設計でいちばん大事な点。これがないと「うるさいから使わない」で終わる。

### 続けて読むなら

| 読む人 | 次に読むもの |
| --- | --- |
| 使う人 | [chaff-workflow-spec.md](./chaff-workflow-spec.md) 導入から日々の使い方まで |
| 設定を書く人 | [samples/README.md](./samples/README.md) 設定ファイルの実物 |
| 作る人 | この先（§0 以降） |

---

## 0. 名前について

`chaff` は籾殻を指す。脱穀したあとに残る、栄養のない外皮のこと。

この名前は **`lint` とまったく同じ命名論理**による。lint は布から出る繊維くずであり、ESLint はそれを名前にしている。linter は「取り除くべきカス」の名を負う道具である、という慣習がすでにある。自然言語版がその慣習を継ぐなら chaff になる。

```bash
npx chaffjs article.md
```

選定の根拠:

| 基準 | 評価 |
| --- | --- |
| 短さ | 5 文字 1 音節。npx で打ちやすく、口に出して言える |
| 比喩 | 「麦と籾殻をより分ける」。ツールの仕事が一語で伝わる |
| 言語中立性 | 聖書由来で多くの言語に等価な慣用句がある（籾殻 / Spreu / paja / balle / ivraie）。特定言語の文化に依存しない |
| 意味の適合 | 「取り除くべきもの」を名指しており、「ツールが直す」を含意しない。検出と修正の分離（§25）と矛盾しない |
| 既知のリスク | 軍事用語（レーダー欺瞞用の金属片）と同綴り。検索性でやや不利になる |

パッケージ名前空間:

```text
chaff                  harness core（npx の入口）
@chaffjs/lang-ja         公式の言語アダプタ
@chaffjs/lang-en
chaff-lang-ko          第三者のアダプタは非 scope で名乗る
```

`@chaff` scope は 2019 年から別人が所有しているため使えない。

**公式は scope、第三者は非 scope** に分ける。`@typescript-eslint/*` と
`eslint-plugin-*`、`@nuxt/*` と `nuxt-*` と同じ形。

| | 名前 | 誰が出すか |
| --- | --- | --- |
| 公式アダプタ | `@chaffjs/lang-<言語>` | この repo |
| 第三者アダプタ | `chaff-lang-<言語>` | 誰でも |

scope 側は名前を押さえられ、非 scope 側は誰でも参入できる。どちらか一方だけを
選ぶと、名前を取られるか、第三者が名乗れなくなるかのどちらかになる。

genre pack（`business` / `blog`）は言語ではないので `@chaffjs` には入らない。
実装するときに `chaff-business` を取るか、別の scope を作るかを決める。

### 0.1 検討して外した候補

記録として残す。同じ検討を繰り返さないため。

| 候補 | 外した理由 |
| --- | --- |
| `stet` | 製品名にしない。校正記号 stet は「この指摘は無視してよい」の意であり、finding 抑制ディレクティブ（§20.3）に予約する |
| `corrigenda` | 意味は全候補中もっとも正確（ラテン語「訂正されるべき事項」＝ finding list の定義）だが、10 文字で口に出しにくい。キャッチーではなく上品 |
| `prosebench` `textbench` `plainprose` `bluepencil` | 明快だがキャッチーではない。定着した開発ツール名はほぼ 4〜6 文字 1〜2 音節の具体名詞であり、説明的な複合語はこの型から外れる |
| `corrigo` | Corrigo Inc.（JLL 傘下の SaaS）と商標衝突 |
| `emendo` `migaku` `akapen` | 「ツールが直してくれる」印象。§25 の検出と修正の分離と矛盾 |
| `strunk` `zinsser` | 英文作法の代名詞であり、言語非依存のハーネス名としてミスリード。実在の人名でもある |
| `crucible` | Atlassian Crucible（コードレビュー製品）と衝突 |
| `nutgraph` | 米ジャーナリズムの内輪語。global 方針と噛み合わない |
| 日本語ローマ字全般 | `suikou` `toishi` `migaku` ほか。global 方針により対象外 |

4 文字の英単語は npm でほぼ枯れている。`taut` `pare` `cull` `crux` `pith` `gist` `nib` `kern` `widow` `orphan` `sift` `winnow` はいずれも取得済みである。この帯で空いていて実用に耐えたのは `chaff` `quoin` `ibid` のみだった。

---

## 1. 概要

自然言語の文章に対して、lint / unit test / review に相当する検証を行う。既存 spec が定めた rule model、finding format、severity、検証レイヤーをそのまま継承し、次の 2 点を追加する。

1. **言語を直交軸として切り出す。** 言語知識は `LanguageAdapter` に閉じ込め、rule 本体と genre profile は言語を知らない。
2. **ジャンル別 rule pack を別パッケージにする。** business と blog を第一の対象とする。

最終形:

```bash
npx chaffjs lint article.md
```

インストールも API key も言語の指定も要らない（言語は自動検出する）。これを設計の最優先制約とする（§17）。

---

## 2. 既存 spec との関係

既存 spec（`nlh`）は概念仕様であり、対象を技術文書に置いていた。本 spec はその rule model を実装可能な形に落とし、対象をビジネス文書とブログに広げ、言語軸を追加する。

継承するもの:

```text
Rule を source of truth にする         既存 §5.2
Linter と Judge を分離する             既存 §5.3
検出と修正を分離する                   既存 §5.4
deterministic first                    既存 §22
finding format                         既存 §10
severity (error / warning / info)      既存 §14
rule status (experimental / stable)    既存 §18
corpus calibration                     既存 §16
textlint は harness ではなく executor  既存 §22
```

変更するもの:

```text
既存 §15 Profile
  ジャンルだけを切り替える単一軸だった
  → 言語 / ジャンル / 検証レイヤーの三軸に分解する（§3）

既存 §7.2 SudachiPy
  日本語形態素解析を前提に置いていた
  → LanguageAdapter の capability の一つに一般化する（§7, §16）

既存 §21 Non-goals
  「日本語のみ」を含んでいた
  → 削除する（§25）
```

---

## 3. 三つの直交軸

rule の振る舞いは三つの軸の積で決まる。

```text
        Language                Genre                  Layer
        言語                    ジャンル                検証レイヤー

        ja                      business/proposal      structural
        en                      business/email         lexical
        ...                     blog/tech              syntactic
                                blog/essay             statistical
                                                       semantic

        LanguageAdapter         GenrePack              Executor
        が提供                   が提供                  が実行
```

一つの rule は次のように分解される。

```text
rule "excessive-hedging"

  Layer     lexical           共通の phrase-density detector を使う
  Language  ja / en           語彙表を adapter から取る
  Genre     business = warning / blog/essay = info
```

この分解により、次が成立する。

- 新しい言語を足すとき、adapter を 1 つ書けば既存 rule の大半がそのまま動く。
- 新しいジャンルを足すとき、profile を 1 つ書けば既存 rule がそのまま動く。
- rule を足すとき、どの層に属するかを決めれば、言語とジャンルへの展開は自動。

---

## 4. Rule の四層モデル

言語依存の度合いで rule を四層に分ける。これが本 spec の中核である。

```text
L1  Universal Detector          言語知識ゼロ
      文書構造と統計のみを見る。adapter の sentenceSplit だけに依存する。
      例: 太字の密度、セクション長の均一さ、文長の変動係数

L2  Lexicon-parameterized       detector 共通、語彙表が言語別
      共通の照合エンジンに、adapter が提供する語彙表を渡す。
      例: 空虚な強調、水増し導入、AI 臭、ヘッジ表現

L3  Language-specific           その言語の形態論・正書法に依存
      adapter が detector ごと提供する。capability が足りなければ skip。
      例: ですます / である混在、二重敬語、中黒の並列、英語の受動態

L4  Semantic                    LLM judge
      rubric を言語別に翻訳して持つ。判定自体は言語非依存。
      例: 結論が根拠に支えられているか、依頼に期限と担当があるか
```

本 spec が定義する rule の内訳:

| 層 | 本数 | 新言語追加時のコスト |
| --- | --- | --- |
| L1 Universal | 16 | ゼロ |
| L2 Lexicon | 11 | 語彙表を書く |
| L3 Language-specific | 言語ごとに 8 前後 | detector を実装する |
| L4 Semantic | 9 | rubric を訳す |

新しい言語のサポートは、L2 の語彙表と L4 の rubric 翻訳だけで 36 本中 27 本が動く状態から始められる。

重要な点として、**L3 の rule でも概念は普遍であることが多い**。`agentless-passive`（主語のない受動態）と `nominalization`（動詞の名詞化）は、日本語では形態素解析、英語では品詞タグという別々の detector を要するが、指摘している悪癖は同一である。したがって rule id は共有し、実装だけを adapter 別に持つ（§6）。

---

## 5. パッケージ構成

```text
chaff                  harness core
  rule model / executor dispatch / finding format
  L1 universal detector
  L2 照合エンジン
  L4 judge runner と candidate filter 基盤
  言語検出
  CLI (lint / test / eval / explain / init / setup)

@chaffjs/lang-ja         日本語アダプタ
  文分割 / 分節 / 形態素解析ブリッジ
  ja lexicon (L2)
  ja 固有 detector (L3)
  textlint ja rule への dispatch

@chaffjs/lang-en         英語アダプタ
  文分割 / トークナイズ / 品詞タグ
  en lexicon (L2)
  en 固有 detector (L3)

chaff-business        ビジネス文書 genre pack
  profile (proposal / report / email / press-release / meeting-notes)
  business 固有の L1 rule と L4 rubric
  required-sections の見出し定義（言語別）

chaff-blog            ブログ genre pack
  profile (tech / essay / owned-media)
  blog 固有の L1 rule と L4 rubric
```

genre pack を core から分ける理由は前版と同じである。

まずリリースサイクルが違う。core の rule model は安定させたいが、threshold は calibration のたびに動く。
依存も違い、genre pack は adapter に依存しない。分けておけば、ジャンルを並列に増やせる。

`chaff-business` と `chaff-blog` は **adapter に依存しない**。これが四層モデルの帰結であり、「ビジネス文書の書き方」が言語を越えて共通であるという主張でもある。

---

## 6. Plugin API

core が公開する contract。genre pack と language adapter はこの型だけに依存する。

```ts
// chaff/plugin

export interface GenrePack {
  readonly kind: "genre";
  readonly id: string;
  readonly apiVersion: 1;
  readonly profiles: Record<string, ProfileDefinition>;
  readonly rules: Record<string, RuleDefinition>;
  readonly detectors: Record<string, Detector>;   // L1 のみ
}

export interface LanguageAdapter {
  readonly kind: "language";
  readonly id: string;                 // BCP 47 の primary subtag: "ja", "en"
  readonly apiVersion: 1;
  readonly capabilities: AdapterCapabilities;
  detect(source: string): number;      // この言語である確度 0..1
  segment(text: string): Segmentation;
  lexicons: Record<string, Lexicon>;   // L2
  rules: Record<string, RuleDefinition>;  // L3
  detectors: Record<string, Detector>;    // L3
}

export interface AdapterCapabilities {
  readonly sentenceSplit: true;   // 必須
  readonly wordSplit: boolean;
  readonly pos: boolean;          // 品詞
  readonly lemma: boolean;
  readonly lengthUnit: "char" | "word";
}
```

rule 定義は必要な capability を宣言する。

```yaml
agentless-passive:
  layer: L3
  name:
    ja: 主語のない受動態
    en: Agentless passive
  why:
    ja: 「〜が実施されます」は、誰がやるのかが消えます。
  how_to_fix:
    ja: 動作の主体を主語にしてください。
  requires:
    pos: true
  implementedBy:
    ja: ja/agentless-passive
    en: en/agentless-passive
  levels:
    strict: 1
    normal: 3
    relaxed: 6
  use_for: [business]
```

`implementedBy` に文書の言語のエントリがなければ、その rule は `unsupported` として報告される。`requires` を満たさなければ `skipped` として報告される。いずれも silent pass にはしない（§17.4）。

detector に渡す文書モデル:

```ts
export interface ProseDocument {
  readonly path: string;
  readonly source: string;
  readonly ast: MarkdownAst;         // textlint 互換 AST
  readonly language: string;         // 検出結果
  readonly adapter: LanguageAdapter;
  readonly sections: Section[];
  readonly paragraphs: Paragraph[];
  readonly sentences: Sentence[];
  readonly lists: ListBlock[];
}

export type Detector = (
  doc: ProseDocument,
  options: Readonly<Record<string, unknown>>,
) => Finding[];
```

core に求める性質:

- detector は純関数とする。fs / network / clock に触れない。core が I/O を済ませてから呼ぶ。
- `apiVersion` が一致しない plugin は起動時に明示的なエラーで拒否する。
- profile は `extends` による継承を持つ。
- L1 detector は `doc.adapter` の `segment` 以外を使ってはならない。これを lint で強制する（§23）。

---

## 7. LanguageAdapter の contract

adapter が最低限提供するもの:

```ts
export interface Segmentation {
  readonly sentences: Span[];
  readonly words?: Span[];     // wordSplit が true のとき
  readonly tokens?: Token[];   // pos が true のとき
}

export interface Token {
  readonly span: Span;
  readonly surface: string;
  readonly pos: string;        // Universal POS tag
  readonly lemma?: string;
}
```

品詞タグは Universal Dependencies の UPOS に統一する。adapter ごとに独自の品詞体系を露出させない。日本語の形態素解析器も英語の POS tagger も UPOS に写像してから返す。これがないと L3 detector が adapter の実装詳細に結合する。

`lengthUnit` の存在理由:

```text
max-sentence-length は L1 rule だが、
  日本語 100 文字  ≒  英語 25 語
であり、閾値の単位が言語で違う。

adapter が lengthUnit を宣言し、
profile は言語別の閾値を持つ（§9）。
```

### 7.1 MVP で実装する adapter

| adapter | sentenceSplit | wordSplit | pos | 解析器 | lengthUnit |
| --- | --- | --- | --- | --- | --- |
| `lang-ja` | 規則ベース（句点・改行・括弧） | 形態素解析 | true | `@sglkc/kuromoji` | char |
| `lang-en` | 規則ベース（略語辞書つき） | 空白 + 句読点 | true | `wink-pos-tagger` | word |

`pos: true` は「払えばできる」の宣言であって「もう払った」ではない。実際の読み込みは `prepare`（§16.1）。
初期化にかかる時間は ja が 2.2 秒、en が 0.13 秒である。動く rule が品詞を要求しなければ、どちらも読まない。

### 7.2 文分割は adapter の責務である（実測）

`sentence-splitter@5.0.1` を日英で実行して確かめた結果を記録する。`sentence-rhythm` と `max-sentence-length` は文長に直接依存するため、分割の誤りはそのまま指標を動かす。

英語は既定で正しく分割できた。`Dr.` `e.g.` `U.S.` `$3.50` をいずれも文末と誤認しない。

ただし数字だけの語 + ピリオドは、行のどこにあっても箇条書きの番号と読み、文末にしない（`in 2026. We shipped` が 1 文になる）。
英語の adapter は、行の途中にあって次の語が大文字で始まる番号だけ、数字を同じ長さの英字に替えてから分割器に渡す。
行頭の番号と、次が小文字の番号はそのまま渡す。

日本語は誤分割する。

```text
入力  「本当に？」と聞かれたが、Dr. 田中は，答えなかった。
既定  「本当に？」と聞かれたが、Dr.   ← ここで切れる
      田中は，答えなかった。
```

`AbbrMarker` の `language` を差し替えても直らない。原因は略語の保護ではなく、`.` を文末と見なすこと自体にある。

日本語の文末は `。！？` と、仮名・漢字・「ー」・閉じ括弧の後の `．`（「，．」で書く論文など）に限られるため、adapter 側の後処理で解決する。数字の後の `．` は番号か小数点なので文末ではない（`１．はじめに`、`３．５％`）。

```text
規則  直前の断片が「。！？」か語の後の「．」（および閉じ括弧）で終わっていなければ、次と結合する
```

この後処理を入れて、略語・小数・URL・英文混在・鍵括弧内の句点の 4 ケースがいずれも期待どおりになることを確認した。

ここから 2 つが従う。

1. **文分割を共通ユーティリティにしてはならない。** adapter が持つ（§6 の `segment`）。言語ごとに終端の定義が違う。
2. 断片を結合するとき、`raw` の連結ではなく元文字列のオフセットを使う。空白ノードが落ちて文長が 1 文字ずれる。

---

## 8. 言語検出

`--lang` 省略時の決定順:

```text
1. 設定ファイルの language
2. front matter の lang / language
3. ファイル名の言語サフィックス   README.ja.md, guide.en.md
4. パス規約                       docs/ja/, content/en/
5. 内容による検出
     各 adapter の detect() を呼び、最大スコアを取る
     ja: ひらがな・カタカナ・漢字の出現率
     en: Latin script 比率と空白密度と機能語の出現
6. 決まらなければエラー。推測で走らせない
```

補足:

- コードブロック、インラインコード、URL、front matter は検出から除外する。技術文書は英語のコードを大量に含むため、除外しないと日本語文書が英語と判定される。
- 混在文書はセクション単位で判定し、セクションごとに adapter を切り替える。多言語 README のように言語別セクションを持つ文書は実在する。
- 検出結果と判定根拠を出力の 1 行目に必ず表示する。どの言語規範で検証されたか分からない結果は使えない。

---

## 9. Genre Profile

```text
prose                     共通の下敷き
  business
    business/proposal
    business/report
    business/email
    business/press-release
    business/meeting-notes
  blog
    blog/tech
    blog/essay
    blog/owned-media
```

profile は言語を知らないが、閾値だけは言語別に持つ必要がある（§7 `lengthUnit`）。

### 9.1 閾値は rule 側に置く

初版はジャンル別の閾値を profile 側のファイル（`chaff-blog/profiles/blog.tech.yaml`）に置く形にしていたが、
**実装では rule のファイルに `by_genre` として置いた**。

```yaml
# rules/max-sentence-length.yaml
levels:
  ja: { strict: 70, normal: 100, relaxed: 140 }
  en: { strict: 18, normal: 25,  relaxed: 35 }

by_genre:
  business/email:
    ja: { strict: 50, normal: 70, relaxed: 100 }
  blog/essay:
    ja: { strict: 100, normal: 140, relaxed: 180 }
```

理由は 2 つ。

- **rule の理由と数字が離れると、数字だけが動く。** なぜ 70 なのかは `why` の隣にあるべきで、
  別ファイルに置くと「この数字は何だったか」を辿るのに 2 ファイル要る
- **profile パッケージの仕組みがまだ無い。** ジャンルはいま文字列でしかなく、
  パッケージとして配る話（§15）と閾値の話を同時に持ち込む必要はない

ジャンルは `/` で階層になっており、**細かいほうが勝つ**。`business/email` の文書に対して
`business/email` → `business` → 既定の `levels` の順に探す。

`by_genre` に段が欠けていれば、そのジャンルの `normal` に落ちる（§18.1 と同じ規則）。

利用者の `chaff.yaml` は、解決した数字に 4 語で上書きをかける。

初期閾値（calibration 前の暫定値。§21 で更新する）:

| profile | 文長 ja / en | 段落あたり文数 | 太字/節 | 文長 CV 下限 |
| --- | --- | --- | --- | --- |
| business/proposal | 90 char / 22 word | 5 | 2 | 0.25 |
| business/report | 100 char / 25 word | 6 | 2 | 0.25 |
| business/email | 70 char / 18 word | 4 | 1 | - |
| business/press-release | 90 char / 22 word | 4 | 1 | - |
| business/meeting-notes | 80 char / 20 word | 3 | 0 | - |
| blog/tech | 100 char / 25 word | 6 | 2 | 0.30 |
| blog/essay | 140 char / 35 word | 8 | 1 | 0.35 |
| blog/owned-media | 90 char / 22 word | 5 | 3 | 0.30 |

### 9.2 ジャンルは preset（`genres.yaml`）

ジャンルの一覧、名前と説明（ja / en）、ジャンルの既定の段は `packages/chaff/genres.yaml` に置く。
ジャンルを選べば、その種類の文書の書き方に合わせて見る。設定を書かずに使えるようにするためのもの。

```yaml
groups:
  - id: legal                # legal/* のどのジャンルにも効く段
    rules: { ngram-repetition: off }
genres:
  - id: legal/contract
    rules: { numbering-gap: normal }   # 群の段に重ねる
  - id: legal/statute
    profile: statute                   # chaff.yaml が profile を書かなければ、これで読む
```

- 段の強さは chaff.yaml の `rules` > ジャンルの `rules`（ジャンル > 群）> status の既定。
  `--experimental` はジャンルが止めた rule を動かさない。
- ジャンルが止めた rule は「動いていない」一覧に、ジャンルを理由に出す。黙って外さない。
  rule をそもそも当てないのは use_for で、こちらは一覧に出ない。新しい群は use_for に入れたうえで、ジャンルの段で止める。
- ジャンルが入れた試験中の rule は、設定で入れたもの（§18.4）とは別に知らせる。
- 数字は §9.1 のとおり rule の `by_genre` に置く。ジャンルの段は 4 語だけを書く。
- profile の強さは by_path > chaff.yaml の `profile` > ジャンルの `profile` > 内容。
- 前からあるジャンルは profile を持たず、段は試験中の rule を止めることだけに使う。既定で出る指摘は変わらない（変わるのは「動いていない」一覧の理由だけ）。止めるのは corpus の実文書が理由を示したときだけ（議事録の agentless-passive、プレスリリースの proper-noun-density）。

### 9.3 ジャンルを決めていない文書には、見当を出す

ジャンルが既定（`blog/tech`）に落ちた文書だけに、「契約書・規約のようです。--genre legal/contract を試せます」と
見出しの下と「動いていない」一覧の後に出す。**出すだけで、検査のジャンルは変えない。** 黙って切り替えると、
いま使っている人の結果が変わる。

- 手がかりは `genres.yaml` の `suggest:`（データ）。パスの形、言語ごとの行の形と、その行が要る数。
  profile を持つジャンルは、内容がその profile の形なら当たる。
- 強さはパスが最も強く、行はその数を要る数で割ったもの。最も強いものを挙げ、同じならファイルの先のもの。
  契約を論じる会議録は、「本契約」の行より発言者の行が多いので会議録になる。
- `chaff init` は端末でだけ一覧を出して尋ねる。スクリプトと CI は尋ねず、既定を書く。

### 9.4 ジャンルの指針（`guide:`）

ジャンルごとに、その種類の良い文書が満たすことを、原稿を確かめる問いの形で持つ（ja / en）。
ルールが拾う誤りの多くは形で、指針は形では確かめられない残りを読み手と AI に渡す。
**決めたジャンルにだけ、結果の最初に一度出す。** 既定や見当のジャンルには出さない。
違う種類の指針は、無いよりも読み手を迷わせる。

- 置き場所は `genres.yaml` の `guide:`。ジャンルに無ければ群のものを使う。
- 変えるのは `guide:`。キーはジャンルか群で、値は `replace:`（書いた言語の行を置き換える）、`add:`（後に足す）、`off`。
  行は `ja:` / `en:` の下の並びか、言語を分けない 1 行・並び。`guide: off` はどの指針も止める。
- 強さは chaff.yaml > `style:` のスタイル > ルールの束（manifest の `guide:`、コードのプラグインの `guide`）> `genres.yaml`。
  弱いほうから重ね、1 つの場所の中では `guide: off`、群、ジャンルの順。強い場所は、弱い場所が止めた指針に行を足し戻せる。
- 読めない書き方と知らないジャンル・群は標準エラーに出し、残りは効かせる。止めない。
- 「決めた」ジャンルは `--genre`、`by_path`、chaff.yaml の `genre`、front matter の `genre` / `type`。既定（`blog/tech`）、パス、内容から決めたものは含めない。
- 指針の下に、そのジャンルで特に効くルールを 1 行で挙げる。ジャンルの段が入れるルールと、動くジャンルが全体の 4 分の 1 以下のルール。
  chaff.yaml の `rules` で `off` にしたものは挙げない。
- 出す場所:
  - 文章の結果: ファイルの結果より前に一度。ジャンルと言語ごとに 1 つ。変えたときは書いた場所（`genres.yaml → chaff.yaml`）も出す。
  - `fix-plan`: Markdown の最初の節。`--json` では一番上の `guide`。
  - `rules --json`: 一番上の `guide`（`--genre` か chaff.yaml の `genre` があるとき）。
  - SARIF: `runs[0].properties.guides`。それぞれ `language` を持つ。
  - JSON の形は `{ genre, name, lines, rules, from }`。出さないときは `null`。
- 出さないのは `--compact`（文章の結果だけ）、`--no-guide`（どこにも）、`guide: off`。
- `chaff init` は、選んだジャンルを書いた `guide:` の例をコメントで置く。skill は、指摘より先に指針を読むよう AI に言う。

---

## 10. Rule Catalog — L1 Universal

言語知識を使わない。adapter の `sentences` と Markdown AST だけを見る。新しい言語で無条件に動く。

| id | 見るもの | genre | 既定 severity |
| --- | --- | --- | --- |
| `bold-density` | 1 セクションあたりの強調数 | 両方 | warning |
| `heading-echo` | 見出しの character trigram が直後の文に現れた割合 | 両方 | warning |
| `section-length-uniformity` ✅ | セクション長の変動係数 | blog | info |
| `sentence-rhythm` | 文長の変動係数の下限 | blog | warning |
| `paragraph-length-variance` ✅ | 段落長の変動係数 | blog | info |
| `repeated-sentence-head` | 同じ先頭 N 文字で始まる文の連続 | 両方 | warning |
| `ngram-repetition` ✅ | character n-gram の反復 | 両方 | warning |
| `rule-of-three` ✅ | 3 項目の箇条書きが占める割合 | blog | info |
| `concrete-evidence-density` ✅ | 数値・コード・リンク・引用の密度 | blog | warning |
| `max-sentence-length` | 文長 | 両方 | warning |
| `max-paragraph-length` ✅ | 段落あたり文数 | 両方 | warning |
| `required-sections` ✅ | 必須見出しの有無 | business | error |
| `preamble-length` ✅ | 本題前の段落数 | business | warning |
| `paragraph-restatement` ✅ | 言い直しを告げる語（語彙表）で始まる段落の内容語のうち、すぐ前の段落にある語の割合 | 両方 | info |
| `no-lead` ✅ | 題の直後の段落が題の trigram の半分以上を繰り返し、題に無い内容語をわずかしか足さない | 両方 | info |
| `title-length` ✅ | 題と見出しの長さ（ja は文字、英字の語は二文字。en は語）。ジャンルで上限を変える | 両方 | info |
| `undefined-acronym` ✅ | 略語の初出時の展開 | business | warning |
| `emoji-density` ✅ | 絵文字・装飾記号の密度 | blog | info |
| `heading-level-skip` ✅ | 見出しの深さの飛び（`##` の次の `####`） | 両方 | warning |
| `heading-marker-no-space` ✅ | 「#」の後ろに空白が無く見出しにならない行（MD018・MD020）。「#」一つの行はタグと区別できるときだけ | 両方 | warning |
| `heading-numbering-mix` | 兄弟の見出しで番号の有無・書き方（1. / 1） / 第1章）が混ざる。少ないほうを指す。語彙表 heading-number-label と unnumbered-heading | 両方 | warning |
| `enumeration-marker-mix` ✅ | 一つのリストの同じ深さか、続けて番号を振った段落の並びで、項目の番号の書き方（1. / 1) / (1) / ① / 一、 / a.）が混ざる。少ないほうの書き方で、ほかの番号の続きを数えている項目だけを指す。1 から数え直す書き方は一段下の並び | 両方 | info |
| `image-alt-text` ✅ | 代替テキストの無い画像 | 両方 | warning |
| `vague-link-text` | 言葉全体が「こちら」「click here」のリンク（WCAG 2.4.4）。語彙表 vague-link-text、インラインのリンクだけ | 両方 | warning |
| `broken-link` ✅ | 行き先の無いリンク（空・無い見出し・定義の無い参照） | 両方 | warning |
| `cross-doc-broken-link` ✅ | 一緒に見たほかのファイルへの相対リンクで、行き先のファイルか見出しが無いもの（ファイルが二つ以上のときだけ） | 両方 | warning |
| `url-run-on` ✅ | URL の直後に空白なしで続く ASCII でない字 | 両方 | warning |
| `duplicate-heading` ✅ | 同じ親の下の同じ言葉の見出し（MD024 siblings_only） | 両方 | warning |
| `pseudo-heading` ✅ | 見出しで節を分けた文書の中で、見出しの代わりに置いた太字の一行（MD036。句読点・コロンで終わるもの、題の下で最初の見出しより前のもの、後ろに本文の無いものは除く） | 両方 | info |
| `empty-section` ✅ | 中身の無い節（すぐ後ろに同じ深さか浅い見出し） | 両方 | warning |
| `unbalanced-bracket` ✅ | 節の中で組にならない括弧・引用符、全角と半角の組み違い | 両方 | warning |
| `doubled-punctuation` ✅ | 二つ並んだ句読点（三つ以上は伸ばした書き方として数えない） | 両方 | warning |
| `invisible-character` ✅ | 見えない字（ゼロ幅の字・途中の BOM・ソフトハイフン・向きの指定・制御文字・隠れたタグ文字・印の後ろのノーブレークスペース）。コードの中も見る | 両方 | warning |
| `double-negative` ✅ | 二重否定（ないわけではない / not uncommon）。語彙表の言い回し | 両方 | info |
| ~~`list-length-variance`~~ | 箇条書き項目の長さのばらつき | 落とした（下記） | info |

設計上の注意:

記法の rule（`heading-level-skip` など）は `requires: [markdown]` を持ち、`.txt` では理由を言って止まる。記法は `doc.markup`（見出し・画像・リンクの行き先・書き手が付けた名前・字のまま見える範囲）だけから読む。`.txt` の `doc.markup` は記法を持たず、文書全体が字のまま見える範囲になる。

`heading-echo` と `ngram-repetition` は **character n-gram** を使う。word n-gram にすると `wordSplit` capability を要求することになり L2 に落ちる。character trigram なら日本語でも英語でも同じ実装で動き、精度も実用に足りる。`ngram-repetition` の英語（語単位の言語）の窓は、空白で区切った語の切れ目にそろえる。空白を見るだけなので `wordSplit` は要らない。

`heading-echo` の重なりは **Jaccard ではなく包含率**（見出しの trigram のうち、直後の文に現れたものの割合）で測る。実装して測るまで Jaccard と書いていたが、いちばん典型的な反復を取り逃すことが分かった。

```text
見出し    ## キャッシュの仕組み
直後の文  キャッシュの仕組みについて説明します。

Jaccard  44%   見出しを丸ごと含んでいるのに、文が長いぶん下がる
包含率   100%  見出しの trigram が全部現れている
```

この rule が測りたいのは「見出しのどれだけが繰り返されたか」であって、両者がどれだけ似ているかではない。見出しを丸ごと含んだうえで説明を続ける文は、文が長いというだけで Jaccard が下がる。

短い見出しは偶然の一致で 100% になるため、trigram が 4 つ未満（おおむね 6 文字未満）の見出しは見ない。

`required-sections` の見出し定義は、**chaff も genre pack も持たない。利用者が `chaff.yaml` に書く。**

```yaml
required_sections:
  - リスク
  - 費用
```

初版は genre pack が言語別に持つ設計で、下のような既定の一覧を想定していた。
実装では採らなかった。**何の節が必須かは組織ごとに違い、chaff が決めると合わない組織で
rule ごと切られる。** 書いていなければ何も言わない。

照合は部分一致で、見出しの文言までは縛らない（`リスク` は「リスクと対策」に当たる）。

以下は初版の案である。残してあるのは、既定を持たせたくなったときの出発点として。

```yaml
required-sections:
  layer: L1
  levels:
    strict: error
    normal: error
    relaxed: warning
  sections:
    business/proposal:
      ja:
        - 背景 | 現状 | 課題
        - 提案 | 施策 | 打ち手
        - 効果 | 期待効果
        - コスト | 費用 | 見積
        - リスク | 懸念
        - next action | 次のアクション | 依頼事項
      en:
        - background | context | problem
        - proposal | recommendation
        - impact | expected outcome
        - cost | budget | estimate
        - risk | tradeoff
        - next steps | ask
```

detector は言語を知らず、profile から渡された正規表現の配列を照合するだけ。

`concrete-evidence-density` は「具体例がない」という semantic な指摘を deterministic に近似する proxy であり、本 spec の中心的な仕掛けの一つになっている。数える対象は次のとおり。

**`technical` では動かさない。** 実装時に `blog` から `business` と `technical` へ広げたが、
自分の仕様書にかけたら 17 件出て、中身は「error」「warning」「Phase 1」のような**定義の節**だった。
仕様書の定義に数値もコードも要らないので、rule の理屈（読み終えても持ち帰るものがない）が当てはまらない。
`business` は残す（理念を語る節に具体物が無いのは、業務文書でこそ問題になる）。

```text
具体物 =
    数値表現
  + コードブロック / インラインコード
  + 外部リンク
  + 引用ブロック
```

セクション内の具体物が 0 のとき、そのセクションだけを L4 judge の候補に渡す（§14）。全文を LLM に渡さずに済む。前版では「未知語（固有名詞の近似）」も数えていたが、これは辞書を要するため L2 に移した。

### 10.1 チームが決める rule

4 つの rule は、**chaff が中身を持たない**。チームが `chaff.yaml` に書いたものだけを見る。

```yaml
jargon:            # 社内でしか通じない語
  - 横展開
  - 握る
  - 巻き取

required_sections: # この種類の文書に無いと困る見出し
  - リスク
  - 費用

prefer:            # チームの表記。使わない書き方: 使う書き方
  サーバー: サーバ
  ユーザ: ユーザー
```

`preferred-term` は「使う書き方」の一部として現れた「使わない書き方」を数えない（「ユーザー」の中の「ユーザ」）。
両側が同じ組、空の側がある組は読まない。大文字小文字は区別しない（文頭の「E-mail」も「e-mail」として見つける）。
ただし二つが大文字小文字だけ違う組（`Javascript: JavaScript`）は、それ自体が大文字小文字の決まりなので区別する。

何が社内用語かも、何の節が必須かも、組織ごとに違う。**chaff が決めると、決めた内容が合わない組織で
rule ごと切られる。** 書いていなければ何も言わない（「用語を登録してください」とも言わない）。

`internal-jargon` は**表層でも原形でも当てる**。利用者は辞書形で書く（「握る」）が、本文は活用している
（「握った」）。品詞解析があれば原形で当たり、無くても表層で当たるので、capability は要求しない。

複合動詞は形態素に割れるため原形が現れない（「巻き取ります」→ 巻き[巻く] + 取り[取る]）。
語幹で書けば表層で当たる。how_to_fix にそう書いてある。

`proper-noun-density` は spec の初版で「未知語率」としていたが、**品詞解析があれば PROPN を
数えるだけで足りる**。辞書を別に持つ必要はない。

### 10.2 n-gram は「名前」を数えない

`ngram-repetition` を実文書にかけると、上位は言い回しではなく**固有名詞と識別子**だった。

```
"AGENTS.m"       8 回
"シンギュラリティ"  11 回
"ではありません。"  8 回   ← これだけが言い回し
```

名前は繰り返して当たり前で、指摘しても直せない。**言い回しは、その言語の「つなぎ」を含む**。
日本語ならひらがな、英語なら語の切れ目がそれにあたる。どちらを見るかは adapter が宣言する `lengthUnit` で決める。

ひらがなを持たない `char` 単位の言語が来たら、この見分けは効かなくなる。
そのときは判定を adapter 側へ移す（`Voice=Pass` と同じ形）。

**n-gram は文をまたいで数えない。** またぐと「す。シンギュラリ」のように、
前の文の終わりと名前が繋がって言い回しに見える。

### 10.3 密度の床は単位で分ける

密度を見る rule は短い文書を測らない。1 個で「1000 あたり 100」になるため。
**床の値は言語で分ける。** 英語の 200 語と日本語の 200 文字では長さが桁で違う。

```ts
const FLOOR = { word: 200, char: 500 };
```

### 10.4 `list-length-variance` を落とした理由

実文書の箇条書き 27 個（3 項目以上）で変動係数を測った。

```
CV%  11 13 15 15 15 18 18 19 19 19 19 20 21 21 23 24 24 25 26 28 33 34 34 37 40 45 56
中央値 21
```

**箇条書きは揃うのが普通だった。** 並列の項目を同じ重さで並べるのが箇条書きなので、
長さが近いことは「埋めるために足した」証拠にならない。

閾値を 10% 未満まで下げれば黙るが、それは**黙らせるために閾値を動かす**ことであって、
rule が何かを見分けられるようになるわけではない。段落と節の変動係数は残す
（人が書いた文書で 30〜98% とばらけており、揃っている文書を見分けられる）。

---

## 11. Rule Catalog — L2 Lexicon-parameterized

detector は core が持ち、語彙表を adapter から取る。新しい言語では語彙表を書くだけで動く。

| id | detector | genre | 既定 severity |
| --- | --- | --- | --- |
| `empty-intensifier` | phrase-match | 両方 | warning |
| `excessive-hedging` ✅ | phrase-density + 近接共起 | business | warning |
| `cushion-phrase-density` ✅ | phrase-density | business | info |
| `unqualified-superlative` ✅ | phrase-match + 限定句の不在 | business | warning |
| `unsourced-number` | pattern-cooccurrence | business | warning |
| `internal-jargon` ✅ | phrase-match（ユーザー辞書） | business | warning |
| `preferred-term` | チームの表記（`prefer`） | 両方 | warning |
| `cross-doc-term-variant` ✅ | ファイルによって違う書き方の語（語末の「ー」、英米の綴り、ハイフンの有無）。使うファイルの少ないほうを指摘（ファイルが二つ以上のときだけ） | 両方 | warning |
| `repeated-conjunction` ✅ | 段落先頭の語彙照合 | 両方 | warning |
| `ai-tell` ✅ | weighted phrase-match | blog | info |
| `contrast-framing` ✅ | 対比の枠（frame の語、または打ち消しとそれを返す語）で書いた文の割合 | blog | info |
| `stock-transition` ✅ | 文頭の決まった接ぎの密度 | blog | info |
| `assistant-residue` ✅ | weighted phrase-match（会話の返事の名残。重み 1 は 1 つで、0.5 は 2 つで届く） | 両方 | warning |
| `unfilled-placeholder` ✅ | 括弧の中が雛形の語（[Your Name]、【会社名】）の空欄 | 両方 | warning |
| `chat-citation-residue` ✅ | 本文とリンク先に残ったチャットの印（utm_source=chatgpt.com、oaicite）。語彙表の文字列を書いたとおりに探す | 両方 | warning |
| `announcing-opener` ✅ | 文頭の予告（重要なのは、Here's the thing）の数。密度ではなく数で見る | blog | info |
| `colon-lead-in` ✅ | コロンで終わり、すぐ後ろに箇条書きが来る地の文の密度（ja のみ） | blog | info |
| `emoji-heading` ✅ | 絵文字（既定で絵文字として描かれる字か、U+FE0F の付いた字）を含む見出しの数 | blog | info |
| `bold-label-list` ✅ | 太字の札とコロンで始まる箇条書きの項目の数。札がコードだけなら数えない（ja のみ） | blog | info |
| `padded-intro` | phrase-match（冒頭限定） | blog | warning |
| `closing-cliche` | phrase-match（末尾限定） | blog | warning |
| `proper-noun-density` ✅ | 固有名詞の密度 | blog | info |

共通 detector は 4 種類しかない。

```text
phrase-match           語彙表との照合。位置制約（冒頭 / 末尾 / 見出し直後）を取る
phrase-density         単位長あたりの出現率が閾値を超える
pattern-cooccurrence   複数条件の同一文内共起、および除外条件
weighted phrase-match  各エントリの weight を合算し、文書スコアを出す
```

lexicon の形式:

```yaml
# @chaffjs/lang-en/lexicons/ai-tell.yaml
id: ai-tell
language: en
entries:
  - pattern: "delve into"
    weight: 0.8
  - pattern: "it's not just \\w+, it's"
    type: regex
    weight: 0.9
  - pattern: "tapestry"
    weight: 0.6
  - pattern: "in today's fast-paced world"
    weight: 0.9
```

```yaml
# @chaffjs/lang-ja/lexicons/ai-tell.yaml
id: ai-tell
language: ja
entries:
  - pattern: "重要なのは"
    weight: 0.4
  - pattern: "見ていきましょう"
    weight: 0.7
  - pattern: "ではないでしょうか"
    weight: 0.5
```

`weight` は corpus calibration で決める（§21）。人間も高頻度で使う表現は weight を下げるか、語彙表から外す。`natural-japanese` が「最後に」を人間 48 回 / AI 2 回の実測により検出対象から外したのと同じ手続きを、言語ごとに繰り返す。

`unsourced-number` の共起パターン:

```yaml
unsourced-number:
  layer: L2
  how_to_find: pattern-cooccurrence
  where: sentence
  require:
    - word_list: numeric-expression   # 言語別。数値の書式が違う
    - word_list: effect-verb          # 向上/改善/削減 | improve/reduce/increase
  exclude:
    - word_list: evidence-marker      # 出典/調査/n= | source/survey/n=
  then: candidate_for_semantic        # L4 judge に渡す（§14）
```

---

## 12. Rule Catalog — L3 Language-specific

adapter が detector ごと提供する。rule id は言語間で共有し、実装だけを差し替える。

### 12.1 言語横断で概念が共通のもの

| id | ja の detector | en の detector | genre |
| --- | --- | --- | --- |
| `agentless-passive` ✅ | 助動詞「れる/られる」の受動用法かつ動作主なし | AUX + VERB(past participle) かつ by 句なし | business |
| `nominalization` | サ変名詞 + 「を行う/を実施する」 | 動詞由来名詞 + 軽動詞（make / conduct / perform） | business |
| `sentence-fragment` | 述語のない文 | 定動詞のない文 | 両方 |
| `list-parallelism` | 項目末尾の品詞の混在 | 項目先頭の品詞の混在 | business |

`agentless-passive` と `nominalization` は Orwell の "Politics and the English Language" が挙げる悪癖と、日本語ビジネス文書で責任の所在が曖昧になる現象が、同一のものであることを示している。rule として一本化する価値がある。

✅ は実装済みを表す。`agentless-passive` は **rule 定義・message・why・how_to_fix を 1 つしか持たない**。
言語で違うのは、アダプタが付ける `Voice=Pass` と、語彙表の動作主の語（によって / by）だけ。
これが四層モデルの主張そのもので、ここが 2 本に割れたら L3 の設計は間違っている。

rule は `requires: [pos]` を宣言する。満たせない言語では理由付きで skip される（§16.1）。

### 12.2 日本語固有

| id | 内容 | requires |
| --- | --- | --- |
| `no-mixed-desumasu` ✅ | ですます調とである調の混在 | pos |
| `taigen-dome-in-prose` ✅ | 箇条書き外の体言止め | pos |
| `no-doubled-joshi` ✅ | 名詞を繋ぐ助詞の入れ子 | pos |
| `stray-space` ✅ | 語句の途中の空白。空けた所が文書の中で少ないときだけ | pos |
| `double-keigo` ✅ | 二重敬語 | - |
| `sasete-itadaku` ✅ | 「させていただく」の回数。上限の回数までは通す | - |
| `no-nakaguro-parallel` ✅ | 中黒の並列 | - |
| `hiragana-fukushi` ✅ | 副詞のひらがな化 | - |
| `max-kanji-continuous` ✅ | 漢字の連続 | - |
| `kutoten-consistency` ✅ | 読点（、，）と句点（。．）の書き方の混在。少ないほうを指摘 | - |
| `table-header-variant` ✅ | 表の見出し（と二列の表の項目名）の書き分け。幅・大小・空白・ハイフンをそろえ、語彙表の字（者・欄 / s・es）を外して同じなら同じ欄と見て、少ないほうを指摘 | - |
| `number-style-consistency` ✅ | 数の書き方の混在。数え方の語の前の漢数字と算用数字、位取りのコンマ、百分率の単位、英語の数（語か数字か）ごとに少ないほうを指摘 | - |
| `list-item-form-mix` ✅ | 一つの箇条書きの項目の形（名詞止めと文、en は動詞始まりと名詞始まり）。品詞で判定し、少ないほうを指摘 | - |
| `fullwidth-alnum-consistency` ✅ | 英数字の全角と半角の混在。英字一字・語・数字一字・並びごとに少ないほうを指摘 | - |
| `ra-nuki` ✅ | ら抜き言葉。lang-ja が一段・カ変動詞の未然形＋「れる」に `PotentialRa=Dropped` を付ける | pos |
| `sa-ire` ✅ | さ入れ言葉。lang-ja が五段動詞の未然形＋「させる」に `CausativeSa=Inserted` を付ける | pos |
| `katakana-long-vowel` ✅ | カタカナ語の語末の「ー」。既定は同じ語の混在だけ。options で省く・付けるを決める | pos |
| `hankaku-kana` ✅ | 半角の片仮名と半角の句読点。コード・リンク・引いた名前の中は除く | - |
| `translationese-density` | 翻訳調（を可能にする、重要な役割を果たす、されることができる、あなたは）の密度。語彙表 translationese を共通の phrase-density で数える。上限は人の書いた Qiita の記事で決めた | pos |
| `misconversion` | 仮名漢字変換の取り違え（以外と簡単、始めて会う、確立が高い、不可決）。前後の語まで語彙表 misconversion に書いた形だけ。detector は known-correction | pos |

`katakana-long-vowel` は語を形態素解析で取る。複合語の中の「ユーザー」（ユーザーインターフェース）も一語として見る。
音は語末の「ー」を除いて「コ・ン・ピュ・ー・タ」と数える（カーは 1 音、カバーは 2 音。JIS Z 8301:2011 表 G.3 の数え方）。小さい「ャュョァィゥェォ」は前の字と
合わせて 1 音、「ッ」「ン」「ー」は 1 音ずつ。

- **既定は立場を取らない。** 同じ語が両方で書かれた所（サーバーとサーバ）だけを、少ないほうで指摘する。
  違う語どうし（サーバーとブラウザ）は比べない。自作の bench の文書で比べたら、ふつうの文書が両方を混ぜていた。
- **`ending: drop`** は `min_morae` 音以上で「ー」付きの語を指摘する（電子情報通信学会、JIS Z 8301:2011 まで）。省くのは英語の -er、-or、-ar に
  当たる「ー」だけ（JIS Z 8301:2011 G.6.2.2）なので、lang-ja の語彙表 `long-vowel-drop-after` に並べたア段の字の後ろの「ー」だけを見る。
  ュー・エー・イーで終わる語（メニュー、グレー、コピー）は見ない。
- 「ー」を付けると別の語になる語（タブ／タブー、ベタ／ベター）は、語彙表 `long-vowel-distinct` に並べて、比べも足させもしない。
- **`ending: keep`** は「ー」の無い語を指摘する。ただし、辞書がその語を「ー」付きでも知っている（メモリ → メモリー）か、
  文書がほかで「ー」付きで書いているときだけ。辞書が知っているかは lang-ja が `LongVowelEnding=Dropped` で渡す。
  辞書に無い語（データ）は、もとから「ー」が無いかもしれない。
- 辞書が固有名詞と知っている語（PROPN）、`names:` に並べた名前、`except` に並べた語は見ない。

`double-keigo` と `hiragana-fukushi` は spec の初版で `pos` を要求するとしていたが、
**語彙表で足りる**。品詞から二重敬語を組み立てるより、割れない形だけを列挙するほうが精度が高い。
「ご説明させていただきます」のように二重敬語かで議論の分かれる形は入れない。
割れる形を入れると rule ごと無視される（§12.3 の方針）。

実装した 3 本は、いずれも**最初の版が実文書で 0〜30% の精度しか出なかった**。
共通する原因が 2 つあり、どちらも rule ではなく「何を文と見るか」の問題だった。

- **段落として解析されるものに、文でないものが混ざる。** 見出しの下の名前だけの行、引用の出典行、
  表題行。文書全体を分母にする rule はここで狂う。終止符で終わることを条件にすると、ほとんどが落ちる
- **助詞をまとめて数えると、読める形まで当たる。** 「A も B も C も」の並列と
  「コピーして持っていって」の連用は何重に続いても読める。入れ子を作る助詞だけを語彙表で絞る

「これは文か」の判定は `sentence-shape.ts` に 1 つ置く。rule ごとに書くと、rule の数だけ
「文でないもの」の定義が増える。

### 12.3 英語固有

| id | 内容 | requires |
| --- | --- | --- |
| `adverb-overuse` ✅ | -ly 副詞の密度 | pos |
| `expletive-construction` ✅ | there is / there are / it is ... that | pos |
| `oxford-comma-consistency` ✅ | 文書内での一貫性（有無自体は問わない） | pos |
| `sentence-initial-conjunction-run` ✅ | And / But / So で始まる文の連続 | - |
| `title-case-consistency` ✅ | 見出しの大文字化規則の一貫性 | - |
| `contraction-consistency` ✅ | 短縮形の使用が文書内で一貫しているか | - |
| `name-variant` | 同じ名前（固有名詞の続き）を少しだけ違う形で書く。書き方だけの違い（大小・幅・空白・記号）、読みが同じで一語だけ違う、英字の一字違い（多いほうが二度以上・少ないほうが一度）。日本語でも動く | pos |
| `unknown-word` | 辞書に無く、一字違いの辞書の語がある英語の語（attched → attached）。辞書は lang-en の lexicons/dictionary.txt（wink-lexicon と WordNet から scripts/en-dictionary.ts で作る）、語尾・接頭辞・足す語は語彙表 word-suffix・word-prefix・extra-word。大文字を含む語、二度以上使う語、言い直しの無い語は言わない | - |
| `date-format-consistency` | 一つの文書で日付を二通りに書く（2026-10-02 / 2026年10月2日 / Oct 2, 2026 / 10/2/2026）。年月日のそろった日付だけ、少ないほうを指す。月の名前は語彙表 month-name、元号は calendar-era。日本語でも動く | - |
| `known-misspelling` | よくある書き誤り（シュミレーション、ですす、seperate）。語彙表の組（誤った形→正しい形）を語の切れ目で照らし、正しい形を添える。日本語でも動く | pos |
| `redundant-expression` | 重言（頭痛が痛い、一番最初、end result、each and every）。語彙表 redundant-expression の語ごとに重ねを外した形を持つ。日本語でも動く | pos |
| `spelling-consistency` ✅ | イギリスとアメリカの綴りの一貫性。語彙表 spelling-variant と spelling-ize の組ごとに少ないほうを指摘 | - |
| `space-before-punctuation` ✅ | 句読点の前の空白（"word ."）。コロン・空白で区切った点・数の後ろは除く | - |

英語固有 rule は「どちらが正しいか」を決めず、**文書内の一貫性**だけを見るものを優先する。Oxford comma の是非のようにスタイルガイドで割れる論点に立場を取ると、rule が使われなくなる。

`contraction-consistency` は**対**を要する。「do not」が「don't」の展開なのか、
その文だけ硬く書いたのかは、片方だけ数えても分からない。

`LexiconEntry` に `instead_of` を足した。

```yaml
- pattern: "don't"
  instead_of: do not
```

照合は**語の境界**で行う。部分一致だと「it isn't」が「it is」を含み、
短縮形を使っている文が「使っていない」側に数えられる。

日本語の表記ゆれ（「下さい / ください」）は同じ形に見えるが、短縮形とは別の話なので
この rule には入れない。`languages: [en]`。

### 12.4 記号

`no-em-dash` ✅ は記号なので L1 に置けるが、許容度が言語で大きく違うため **rule が言語別 severity を持つ**。
genre profile ではなく rule 側に置いたのは、`levels` が既に言語別に書ける仕組みを持っており、
severity にも同じ畳みかたを通すだけで済んだため。

```yaml
no-em-dash:
  layer: L1
  levels:
    ja: { normal: warning }   # 日本語組版でダッシュは扱いが難しい
    en: { normal: info }      # 英語では正当な用法が多い。ただし現在は AI tell としても強い
```

英語における em dash の多用は、2026 年時点で最も知られた AI 生成のシグナルの一つである。ただし人間の熟練した書き手も多用するため、単独では info とし、複合シグナル（§20.2）で扱う。

---

## 13. Rule Catalog — L4 Semantic

LLM judge が判定する。rubric を言語別に持つ以外は言語に依存しない。

| id | genre | severity | rubric の要点 |
| --- | --- | --- | --- |
| `conclusion-first` | business | warning | 結論・依頼・推奨が冒頭に置かれているか |
| `actionable-ask` | business | warning | 依頼に対して担当と期限が特定できるか |
| `decision-owner` | business | warning | 決裁者と決裁事項が特定できるか |
| `risk-disclosure` | business | warning | リスク・デメリット・不採用時の影響が述べられているか |
| `unsourced-number` | business | warning | 効果を主張する数値に根拠があるか |
| `causal-mechanism` | 両方 | warning | 因果の主張に機構の説明があるか |
| `paragraph-single-topic` | 両方 | warning | 一段落に独立した複数の論点がないか |
| `empty-conclusion` | blog | warning | 結びに本文の要約以上のものがあるか |
| `title-body-alignment` | blog | warning | タイトルが約束した内容を本文が扱っているか |

rubric は adapter ではなく genre pack が持つ。ビジネス文書の規範はジャンルの性質であって言語の性質ではないため。

```yaml
risk-disclosure:
  layer: L4
  levels:
    strict: error
    normal: warning
    relaxed: info
  what_to_check:
    ja: |
      提案を行っている文書について、次のいずれかが本文に存在すること。
      施策のリスク、想定される副作用、不採用時の影響。
      「課題」の記述はリスクの記述として扱わない。
    en: |
      For a document making a proposal, at least one of the following
      must be present: risks of the proposed action, expected side
      effects, or the consequence of not acting.
      A description of the current problem does not count as a risk.
```

judge の出力言語は文書の言語に合わせる。日本語の文書に英語の指摘が返ると使われない。

---

## 14. Semantic の two-stage 設計

既存 spec §5.1「最も安い deterministic check を優先する」を、semantic rule の内部にも適用する。文書全体を LLM に投げる実装は禁止する。

```text
Stage 1  Candidate Filter   deterministic (L1 / L2)
             |              全文から判定対象範囲を絞る
             |              出力: 段落 / 文 / セクションの部分集合
             v
Stage 2  Judge              LLM
             |              絞られた範囲だけを rubric で判定
             v
         Finding
```

**candidate filter を持たない L4 rule は受け付けない。** これを plugin の読み込み時に検証する。

| L4 rule | candidate filter | filter の層 |
| --- | --- | --- |
| `unsourced-number` | 数値 + 効果動詞 + 根拠マーカー欠如を含む文 | L2 |
| `causal-mechanism` | 因果表現を含む文 | L2 |
| `actionable-ask` | 依頼表現を含み、期限表現も担当表現も近傍にない文 | L2 |
| `decision-owner` | 依頼表現を含む文があり、かつ人物・役職の言及がない | L2 |
| `risk-disclosure` | 文書全体。ただし `required-sections` がリスク節を検出したら skip | L1 |
| `empty-conclusion` | 最終セクションのみ。かつ `concrete-evidence-density` が 0 | L1 |
| `paragraph-single-topic` | 段落長が上位 20% かつ接続詞が 2 個以上の段落 | L1 + L2 |
| `title-body-alignment` | タイトルと見出しリストのみを渡す。本文は渡さない | L1 |
| `conclusion-first` | 冒頭 N 段落のみ | L1 |

設計目標は、5000 字相当の文書で LLM に渡すトークンを全文の 1/10 以下にすること。

judge 呼び出しの契約:

- 入力は candidate と rubric と最小限の周辺文脈のみ。
- 出力は `{ violated: boolean, confidence: number, reason: string }` の構造化出力に固定する。
- `(rule, candidate, rubric, model)` のハッシュでキャッシュする。キャッシュは `.chaff-cache/` に置き、CI でも再利用できるようにする。
- `confidence` が profile の閾値未満の finding は info に降格する。

---

## 15. 既存資産の再利用

deterministic rule を全て自作しない。言語 adapter は、その言語で既に存在する linter を executor として dispatch する（既存 spec §22「textlint は harness ではなく executor」）。

### 15.1 lang-ja

2026-09-08 時点で npm 上に存在とバージョンを確認したもの:

| package | version | 用途 |
| --- | --- | --- |
| `textlint` | 15.8.0 | executor 本体 |
| `textlint-rule-preset-ja-technical-writing` | 12.0.2 | 文長・助詞・接続詞 |
| `textlint-rule-preset-jtf-style` | 3.0.3 | 表記統一。パッケージ名は小文字 `jtf-style` |
| `textlint-rule-preset-ja-spacing` | 3.0.3 | 和欧間スペース |
| `textlint-rule-no-mix-dearu-desumasu` | 6.0.4 | 文体混在 |
| `textlint-rule-ja-no-redundant-expression` | 4.0.1 | 冗長表現 |
| `textlint-rule-ja-no-weak-phrase` | 2.0.0 | 弱い表現 |
| `textlint-rule-ja-no-abusage` | 3.0.0 | 誤用 |
| `textlint-rule-no-doubled-joshi` | 5.1.1 | 助詞の連続 |
| `textlint-rule-no-doubled-conjunction` | 3.0.1 | 接続詞の連続 |
| `textlint-rule-no-doubled-conjunctive-particle-ga` | 3.0.0 | 「が」の連続 |
| `textlint-rule-sentence-length` | 5.2.1 | 文長 |
| `textlint-rule-ja-hiragana-fukushi` | 1.3.0 | 副詞のひらがな化 |
| `textlint-rule-max-kanji-continuous-len` | 1.1.1 | 漢字連続 |
| `textlint-rule-ja-unnatural-alphabet` | 2.0.1 | 不自然な英字 |

方針:

- preset をそのまま有効化せず、rule 単位で選び、genre profile ごとに severity を割り当てる。preset の既定 severity は本 spec の severity 体系と一致しない。
- `textlint-rule-preset-jtf-style` は翻訳文向けの表記ルールが多くブログには過剰。`business/press-release` と `business/report` でのみ有効にする。
- 本 spec 独自の L3 detector は、既存 textlint rule で表現できないものに限る。

### 15.2 lang-en

英語には成熟した既存資産があるが、いずれも本 spec の rule model には直接載らない。

```text
Vale          rule 定義が YAML で、思想が近い。ただし Go 実装で npx 経由の同梱に向かない
proselint     Python 実装。同じ理由
write-good    Node 実装で軽量。L3 の一部を dispatch できる
retext        Node 実装の自然言語処理基盤。unified エコシステム
```

MVP では `write-good` と `retext` 系の rule を評価し、載るものだけ dispatch する。Vale の rule 定義形式は L2 lexicon の設計上の参考にするが、実行時依存にはしない。

---

## 16. 品詞解析

L3 rule の多くは `pos` capability を要求する。日本語の品詞解析には辞書が要り、それが 18MB ある。

npm 上の実測値（2026-09-12 時点、Node 24 ESM で実際に動かした）:

| package | npm の unpacked | 依存込み（実測） | license | ESM で動くか | 初期化 | 解析 |
| --- | ---: | ---: | --- | --- | ---: | ---: |
| `@sglkc/kuromoji` 1.1.0 | 18.3 MB | 27 MB | Apache-2.0（辞書は mecab-ipadic） | `createRequire` で可 | 2.2 s | 1 ms |
| `kuromoji` 0.1.2 | 41.3 MB | — | Apache-2.0 | 未検証 | — | — |
| `lindera-js` 0.1.4 | 9.1 MB | — | MIT | **不可** | — | — |
| `wink-pos-tagger` 2.2.2 | 0.14 MB | 13 MB | MIT | `createRequire` で可 | 0.13 s | 3 ms |

**「依存込み」の列を分けてあるのは、`wink-pos-tagger` 単体の 0.14 MB が実態を表さないため。**
本体は小さいが `wink-lexicon` を引き、そこで 13 MB になる。package 単体の数字だけで選ぶと外す。

`lindera-js` は wasm-pack の bundler target で、`import * as wasm from "./lindera_js_bg.wasm"` を含む。
`main`/`exports` が無く `module` しか持たないため Node が解決できない。サイズは魅力だが npx 単体では成立しない。

**採用: ja は `@sglkc/kuromoji`、en は `wink-pos-tagger`。どちらも依存として同梱する。**

### 16.1 宣言と支払いを分ける

以前の版はここに Tier を置き、`pos` を既定で `false` にして `chaff setup <lang>` による
opt-in にしていた。辞書を同梱すると npx の初回取得が数十 MB になる、というサイズの制約が根拠だった。
その制約は外した（§17.1）ので、Tier の機構は作る理由が無い。

代わりに残るのは**時間**の制約である。辞書の初期化は 2 秒かかり、これは lint 全体より長い。

そこで capability を 2 つに割る。

```text
capabilities.pos = true     「払えばできる」の宣言。rule の requires はこれと突き合わせる
adapter.prepare()           実際に払う。動く rule が 1 本も要求しなければ呼ばれない
```

`Sentence.tokens` は `prepare` を済ませたときだけ入る。入っていないことと
「品詞の無い文」を混ぜない。要求を満たせない rule は理由付きで skip し、黙って通さない。

```
no-doubled-joshi   この言語では品詞解析が使えないため
```

### 16.2 detector に言語を見せない

`Token.pos` は UPOS に統一する。IPADIC も Penn Treebank も、アダプタが自分の中で UPOS へ寄せる。
品詞だけでは足りないものは UD の FEATS（`Voice=Pass` など）に畳んでから渡す。

受動がその例である。日本語の「れる/られる」と英語の be + 過去分詞は形が全く違うが、
**どちらも「動作主が書かれていない」という同じ問題を作る**。アダプタが `Voice=Pass` を付け、
detector はそれだけを見る。動作主の語（によって / by）は L2 と同じ語彙表から引く。

言語ごとに違うものがもう一つある。日本語は修飾が名詞の前に来るので「後ろに名詞が無ければ述語」
と言えるが、英語は語順が逆でこれが成立しない。**語順に依存する判断はアダプタから出さない。**
（実文書で測ったところ、名詞を修飾する受動を数えていたぶんが指摘の 7 割を占めていた。§21）

### 16.3 より高精度な解析

`lang-ja` の SudachiPy、`lang-en` の spaCy は、いずれも Python 依存で npx 単体では成立しない。
eval と calibration の専用経路としてなら価値があるが、lint の常用パスには入れない。

### 16.4 判定役は差し替えられる

L4 の判定役は provider ごとに違うが、**違うのは要求の包みかただけ**である。

```
共通   決まり（rubric）/ 候補 / JSON schema / 確からしさの丸め / キャッシュ
別     どの API に、どういう形で渡すか
```

`{violated, confidence, reason}` を返させる JSON schema は provider をまたいで同じものを使う。
**返させる形が provider で変わると、provider を替えたときに判定の意味まで変わる。**

| backend | 構造化出力 | 認証 | 既定モデル |
| --- | --- | --- | --- |
| `anthropic`（既定） | `output_config.format` | `ANTHROPIC_API_KEY` / `ant auth login` | `claude-opus-5` |
| `openai` | `response_format.json_schema` | `OPENAI_API_KEY` | `gpt-6.2-sol` |

```yaml
ai_backend: openai
ai_model: gpt-6.2-sol
```

**Claude のサブスクリプション（Claude Code の Pro / Max）は使えない。** SDK が解決するのは
API key / auth token / Console の OAuth プロファイル（`~/.config/anthropic`）/ OIDC federation の
4 つで、Claude Code の認証情報（`~/.claude`）はそのいずれでもない。API は別勘定である。

`claude` CLI を判定役にすれば購読で動くが、**1 判定に 46,906 トークンかかる**（実測）。
Claude Code は自前の system prompt とツール定義を毎回積むため、本文 2 トークンの判定に
その全部が乗る。API 経由の 1 件およそ 500 トークンに対して 100 倍近い。採らない。

---

## 17. npx で動かすための設計

最終目標は `npx chaffjs lint article.md` の一発で動くことである。

### 17.1 予算

| 項目 | 目標 |
| --- | --- |
| 5000 字 Markdown 1 本の lint（品詞を要求する rule なし） | 500 ms 以内 |
| 同（品詞を要求する rule あり） | 3 秒以内 |
| `lint` の外部通信 | なし |
| `lint` の API key | 不要 |

**サイズの目標は置かない。** 以前の版は「core + adapter 1 つで 15 MB 以内」を掲げ、
そこから品詞解析器を外に出す設計（§16 の Tier）と `@anthropic-ai/sdk` の遅延読み込みを導いていた。
どちらも、数 MB のために機構を足して経路を増やす取引になっていた。予算のほうを降ろす。

**時間の目標は残す。** サイズは 1 度だけ払うが、時間は実行のたびに払うため。
これが §16.1 で「宣言」と「支払い」を分けている理由で、
動く rule が品詞を要求しないときは辞書を読まない。

### 17.2 既定の依存構成

```text
npx chaffjs          core のみ
  adapter と genre pack は optionalDependencies ではなく、
  実行時に必要になったものだけを npx が解決する
```

問題は、`npx chaffjs article.md` の時点ではまだ言語もジャンルも分からないこと。そこで core は次の順で動く。

```text
1. core だけを起動する
2. 軽量な言語検出（文字種ヒストグラム）で言語を推定する
   これは adapter を必要としない。core が持つ
3. 必要な adapter と genre pack を解決する
   ローカルに無ければ、確認のうえ取得する
4. lint を実行する
```

3 の取得を暗黙に行わない。次を表示して同意を取る。

```text
chaff needs @chaffjs/lang-ja and chaff-blog (2.9 MB).
Install? [Y/n]
```

`--yes` と CI 環境（`CI=true`）では確認を省略する。

### 17.3 実装上の制約

- Node.js 22 以上。ESM のみ。
- `postinstall` スクリプトを持たない。npx 実行時に任意コードを走らせない。
- ネイティブアドオン依存を持たない。プラットフォーム差でインストールが失敗する原因になる。
- 解析器の実行時ダウンロードは `setup` サブコマンドの中だけで行い、暗黙にはしない。
- rule / lexicon YAML を起動時に全部読まない。有効な profile が参照するものだけを遅延読み込みする。
- CLI の終了コードは error が 1 件でもあれば非 0。

### 17.4 skip と unsupported を黙認しない

capability 不足や adapter 不在で rule が走らなかった場合、成功として扱わない。

```text
3 rules skipped (require POS tagging)
  agentless-passive, double-keigo, taigen-dome-in-prose
  run `npx chaffjs setup ja` to enable

1 rule unsupported for language "ko"
  oxford-comma-consistency
```

黙って通すと「lint が通った」という誤った安心を与える。`--strict` で skip を error に昇格できるようにする。

---

## 18. 設定ファイル

キーは平易な英語に統一する。値は書き手の言語で書く。設定ファイルの形が言語ごとに変わってはならない（§3 の言語直交性）。

```yaml
# chaff.yaml
$schema: https://chaff.dev/schema/v1.json

genre: blog/tech
# language: ja        # 省略時は自動検出（§8）

by_path:
  - files: ["proposals/**/*.md"]
    genre: business/proposal
  - files: ["docs/en/**/*.md"]
    language: en

# 既定から変えたものだけを書く。書かなければ既定で動く。
rules:
  bold-density: relaxed
  ai-tell: off

checks: ./checks.yaml          # 利用者が自然文で足す検査（§18.3）

word_lists:
  - ./lexicons/team.yaml

ai_checks: true                # L4。API key が無ければ自動で skip
ai_backend: anthropic    # anthropic（既定）か openai
ai_model: claude-sonnet-5

stet_needs_reason: true
strict: false                  # skip を error に昇格するか
experimental: false            # experimental rule を既定で有効にするか（§22）
```

`chaff init` でこのファイルと `lexicons/` の雛形を生成し、`.gitignore` に `.chaff-cache/` を追記する。

### 18.1 rule の値は 4 語

設定に数値を書かせない。次の 4 つから選ぶ。

```text
strict    きびしく見る
normal    ふつう（既定）
relaxed   ゆるく見る
off       見ない
```

数値との対応は rule 定義の `levels` が持つ（§18.2）。4 語で足りないときは、上限を正の数で直接書ける。上限ちょうどは通り、超えたときだけ指摘する（下限を言う rule は、下限ちょうどは通り、下回ったときだけ指摘する）。message が「N まで」「limit N」と言う数は、この上限そのもの。段階は `normal` として扱い、上限だけがその数になる。単位は rule ごとに違うので、`chaff rules --json` の `levels` の数で見当をつける。

```yaml
rules:
  max-sentence-length: 260   # relaxed（140 字）でも手本の文が引っかかるとき
```

**効いていない設定は黙って捨てない。** 知らない rule 名（打ち間違いがいちばん多い）と、読めない値（`strcit`、0 以下の数、リスト）は、lint と `chaff rules --json` の実行のたびに標準エラーで言う。捨てたまま動くと、書いた人は設定したつもりで何も変わっていない。severity を直接書くことはできない。

**段階が 4 つない rule がある。** `padded-intro` のように、意味のある設定が 2 つしかないものは `levels` に 2 つだけ書く。未定義の段階は `normal` に落ちる。

```yaml
levels:
  normal: 1
  relaxed: 3
# strict は未定義 -> normal と同じ
```

このとき `chaff strict padded-intro` は、設定を書き換える前に無効化であることを告げる。

```text
padded-intro に strict はありません。normal と同じ設定です。
設定は変更しませんでした。
```

**数えるもののない rule がある。** 番号の抜け、参照先の無い参照、日付と曜日の食い違い、合わない合計、語の二重定義は、あるか無いかだけで、数える上限を持たない。こうした rule は `levels` に数ではなく重さを書き、段は指摘の重さを変える。L4 の rule（§13）と同じ書き方。

```yaml
numbering-gap:
  severity: error
  levels: { normal: error, relaxed: warning }        # error の上は無いので strict は書かない
duplicate-definition:
  severity: warning
  levels: { strict: error, normal: warning, relaxed: info }
```

`relaxed` は指摘を消さずに一段軽くする。`chaff relax` が何も変えないように見えると、利用者は chaff が壊れたと思う。止めたいなら `off`。
`severity` は `normal` の段の重さと同じでなければならず、食い違う rule と、重さと数を混ぜて書いた rule は読み込み時に拒否する。重さを段に持つ rule は `by_genre` も持てない（ジャンルによって既定の重さが `severity` と変わってしまうため）。
`chaff relax` / `chaff strict` は重さがどう変わるかを告げ（「指摘は消えず、エラー ではなく 注意 として出ます」）、`chaff explain` は段ごとの重さを、`chaff rules --json` は `level_sets: severity` と重さを出す。
chaff.yaml に数を書くと `normal` として動くだけなので、設定を読んだときにそう言う。`chaff eval` は掃引しない（どの閾値でも同じ件数になる）。

### 18.2 rule 定義に必須のフィールド

利用者向けの表示（§19）を成立させるため、すべての rule は次を持つ。欠けている rule は読み込み時に拒否する。

| フィールド | 用途 |
| --- | --- |
| `name` | 指摘の見出し。言語別 |
| `why` | なぜ問題か。言語別 |
| `how_to_fix` | どうすればいいか。言語別 |
| `message` | 検出内容。`{count}` などを埋める。英語は `{count\|word\|words}` で数に合う形を選ぶ（ちょうど 1 なら前、それ以外は後） |
| `levels` | 4 語と数値の対応。数えるもののない rule は数値の代わりに重さ（§18.1）。2 つ以上 |
| `use_for` | 対象ジャンル |
| `status` | `experimental` / `stable` / `deprecated` |

`message` だけでは、非エンジニアは何が悪いのか分からない。`why` と `how_to_fix` を必須にするのはそのため。

`name` / `why` / `how_to_fix` にも `{preferred}` などを書ける。指摘があれば `message` と同じく指摘の値で埋める。
指摘の無い表示（`chaff explain`、`chaff rules --json`、SARIF の rule、規則の一覧）では、`placeholders:` に言語別に
書いた言葉で読ませる（`preferred: { ja: prefer に並べた使う書き方, en: the spelling listed under prefer }`）。

### 18.3 利用者が自然文で足す検査

`checks.yaml` に書いたものは L4 rule として扱う。キーは英語で書き、中身は書き手の言語で書く。

```yaml
checks:
  - name: 数字には根拠がある
    use_for: business
    check: |
      効果を主張する数値について、算出根拠・対象期間・比較対象の
      いずれかが本文にあること。
    look_at: 数値と「向上」「削減」などの語が同じ文にあるところ
    level: normal
    how_to_fix: 「(2026年4-6月、対前年同期、n=120)」のように括弧で添えてください。
```

`look_at` は §14 の candidate filter にあたる。**括弧の中の語を取り出して文単位の絞り込みにする。**

```
look_at: 「お願いします」「ご確認ください」を含む文
  → 「お願いします」または「ご確認ください」を含む文だけを渡す

look_at: 数値と「向上」「削減」などの語が同じ文にあるところ
  → 数字があり、かつ「向上」または「削減」を含む文だけを渡す
```

変換に LLM も対話も使わない。書き手は「どこを見るか」を説明するとき、
**見るべき語を自然に括弧でくくる**ので、その括弧をそのまま条件として読む。
推測を足さないので、**書いたものと動くものが一致する**。

「数値」「数字」という語があれば、数字を含む文に限る。これも書いてあることをそのまま読んでいる。

括弧が 1 つも無ければ絞り込めない。そのときは文書全体を渡すが、**黙って渡さない**。

```
    依頼には期限と担当がある: 「お願いします」「ご確認ください」を含む 2 文だけを読みました（全 6 文）
    議事録に決定事項がある: 見るところを絞れず、全文を読みました
      look_at に「」で語を書くと、その語を含む文だけになります
```

絞り込めていないことに気づけないと、遅さの原因が分からないまま使い続けることになる。

### 18.4 experimental と明示設定の優先順位

**明示設定は status の既定に勝つ。**

```text
rule が experimental で、chaff.yaml に記載がない    -> 動かない
rule が experimental で、chaff.yaml に normal と記載 -> 動く
```

利用者が名指しで有効にしたものを、status を理由に黙って無効にしない。ただし、そうした rule がある場合は実行のたびに一度報告する。

```text
experimental な rule を 2 件、設定により有効にしています: padded-intro, rule-of-three
```

### 18.5 rule のオプション

段階の 4 語で言えない決まり（語末の「ー」を省くか付けるか、何音から見るか）は、rule が **オプション** として持つ。
オプションは rule の YAML に宣言する。種類（`choice` / `count` / `words`）、既定、何を決めるか（`about`）、選択肢ごとの意味。
宣言が読めない rule ファイルは読み込み時に止まる（chaff の不具合なので）。

```yaml
# chaff.yaml
options:
  katakana-long-vowel:
    ending: drop      # consistent / drop / keep
    min_morae: 3
    except: [カー]
```

- 効かない書き方（知らない rule、オプションの無い rule、知らないオプション、合わない値）は、
  `rules:` と同じく実行のたびに標準エラーで言い、合わない値は既定のまま動く。
- `chaff explain <rule>` はオプションごとに、いまの値、どこから来たか（`chaff.yaml` か `既定`）、選択肢の意味を出す。
  `chaff rules --json` は `options.<名前>` に `kind`・`about`・`choices`・`default`・`now`・`from` を出す。
- detector はオプションの出所を知らない。解決した値だけを `DetectorOptions.settings` で受け取る。

### 18.6 スタイル（`style:`）

よく知られた書き方の決まり（学会の執筆要項、規格、告示）を `packages/chaff/styles/*.yaml` に置き、`style: ieice` で選ぶ。
スタイルは rule の段階（`rules:`）とオプション（`options:`）を決め、出典（`source.title` と `source.url`）を持つ。
**書くのは出典が言っていることだけ。** 出典が決めていても、それを見る rule が chaff に無いもの（IEICE の句読点「．」「，」）は
YAML のコメントに残し、段階もオプションも書かない。

```text
chaff.yaml の rules / options  >  style  >  ジャンルの段（genres.yaml）  >  既定
```

- スタイルの段階は chaff.yaml の `rules:` に下から足す（chaff.yaml が書いたものはそのまま）。だから `--experimental` と
  「設定により有効にしています」の一覧は、スタイルが入れた rule も設定で入れたものとして扱う。
- スタイルのオプションは chaff.yaml の `options:` の下の層。合わない値は次の層（既定）に落ちる。
- `rules --json` は `style`（id・名前・要約・出典）を出し、スタイルが決めた段階の `your_setting.from` とオプションの
  `from` を `style: ieice` とする。`explain` も同じ。
- スタイルは `limits:` で、rule の上限を言語ごとの数で決められる（`max-sentence-length: { ja: 60 }`）。その言語の文書だけに効き、
  chaff.yaml がその rule の段階か数を書けば、chaff.yaml が勝つ。数を決める rule は、スタイルの `rules:` にも動く段階で書く。
- 知らないスタイル名は、知らないジャンルと同じく実行を止め、使える名前を並べる。
- 同梱のスタイルは test がすべての rule 名とオプションを確かめる。読めないスタイルファイルは chaff の不具合として止まる。

| id | 決めること | 出典 |
| --- | --- | --- |
| `ieice` | `katakana-long-vowel`: `drop`、3 音 | 和文論文誌 投稿のしおり 2.4 (b)（用語は学術用語集 電気工学編）。(d) の句読点は rule が無いので書かない |
| `jis-z8301-2011` | `katakana-long-vowel`: `drop`、3 音 | JIS Z 8301:2011 附属書 G 表 G.3。2019 年版は外来語の表記によるとした |
| `bunkacho` | `katakana-long-vowel`: `keep` | 外来語の表記 留意事項その 2 Ⅲ 3 注 3 |
| `jis-z8301-2019` | `requirement-modal`: `standard: jis-z8301-2019` | JIS Z 8301:2019 7.3〜7.5（JSA「JIS 原案作成のための手引」資料 7）。外来語の長音は業界に任せている（同 Q&A 6-14）ので決めない |
| `koyobun` | `max-sentence-length`: 和文 60 字（`limits`）、`no-mixed-desumasu`、`katakana-long-vowel`: `keep` | 公用文作成の考え方（2022）Ⅲ－3 ア（50～60 字ほどで見直す）、Ⅲ－1 イ、Ⅰ－3 エ。英文の数は言っていないので変えない |

### 18.7 チームのルール（`custom_rules:`）

チームは chaff.yaml に決定的なルールを足せる。初めの 3 つはコードが要らない。どれも組み込みの rule と同じ `RuleDefinition` になり、
指摘・`explain`・`rules --json`・`stet`・`relax`・baseline・SARIF がそのまま扱う。

| `type` | 見るもの | detector |
| --- | --- | --- |
| `words` | 語の並び、または「使わない書き方: 使う書き方」。使う書き方の中の一部は数えない（preferred-term と同じ） | `custom-words` |
| `pattern` | 正規表現。文ごとに当てる。`ignore_case: true` で `i` | `custom-pattern` |
| `tokens` | 語の条件の並び。条件は `pos`（UPOS か 名詞・動詞・noun・verb などの名前）、`base`（原形）、`surface`（表記） | `custom-tokens`（`requires: [pos]`） |
| `module` | チームが書いた Node の関数が返す所（§18.8） | `module`（ルールの id で引く） |

- 必須は `id`（英小文字・数字・ハイフン。chaff の rule と同じ id は不可）、`type`、`name`、`why`、`how_to_fix`、
  `example.before`、`example.after`。文言は 1 つの文字列か `{ ja, en }`。`message` を書かなければ種類ごとの既定の文。
- `level` は重さ（`error` / `warning` / `info`）。段階は重さの段（§18.1 の `level_sets: severity`）で、`relax` は一段軽く、
  `strict` は一段重くする。status は `stable`（チームが名指しで書いたものなので、既定で動く）。use_for は全ジャンル。
- 同梱のルール（`rules/*.yaml`）と同じ欄も書ける。どれも省けて、省けば上の既定になる。
  `levels`（`strict`・`normal`・`relaxed` ごとの重さ。`normal` は必須。`level` と両方は書けない。チームのルールは箇所を出すので数は書けない）、
  `use_for`（ジャンルかその頭の並び）、`group`（規則の一覧の分類。既定は `team`）、`summary`（一行の説明。既定は `name`）、
  `example` を言語ごとに（`{ ja: { before, after }, en: { before, after } }`）、`rewrite`（§28.8）。
- 同梱・チーム・プラグインのルールの共通の欄（`group`、`summary`、`use_for`、言語ごとの `example`、`rewrite.depth`）は、
  一か所（`rule-fields.ts`）で同じに確かめ、同じ文で断る。同梱のルールなら読み込みで止まり、チームとプラグインのルールなら実行を止める。
- **読めないものは実行を止める。** チームのルールが黙って動かないと、きれいな文書に見える。
- **正規表現は動かす前に確かめる。** 長さ 500 字まで。後方参照（`\1`、`\k<name>`）と、空文字列に当たるもの、
  上限の無い繰り返しの中に上限の無い繰り返しか選択肢を持つ群に、上限の無い繰り返しを付けた形（`(a+)+`、`(a|aa)*`、
  `((a+)b)+`）は断る。V8 の正規表現は後戻りするので、この形は長い行で指数時間になる。ただし、先頭の字が互いに違う
  ただの語の選択肢（`(cat|dog)+`）は取り合わないので通す。回数の決まらない繰り返し（`*`、`+`、`{1,9}`）は 3 つまで。
  並んだ繰り返し（`a*a*a*a*b`）は入れ子でなくても、文の長さの「繰り返しの数」乗の時間がかかる。
- **それでも止まらないものは時間で止める。** 形を読むだけでは、すべての危ない形を見分けられない。正規表現は `node:vm` の
  中で 1 文書 1 ルールあたり 1000 ms までで動かし、超えたらそのルールを「動いていない」一覧に理由付きで出す。
- `type: module` は、チームが書いた Node の関数（§18.8）。`module:` に `chaff.yaml` から見た相対パスを書く。
  そのフォルダの外へ出る相対パスは断り、外のファイルは絶対パスで書いたときだけ読む（読み込むとコードが動くため）。
  `requires: [pos]` で文に語が付き、`word_list:` で語彙表が関数に渡る。
- `rewrite:` を書けば、同梱のルールと同じ形（`depth` と、言語ごとの `direction`・`pairs`・`keep`・`avoid`）で `chaff fix-plan` に直す方向を渡す（§28.8）。

### 18.8 コードで書くルールとプラグイン（`chaffjs/api`、`plugins:`）

語・正規表現・品詞の並びで書けないもの（数える・比べる）は、Node の関数で書ける。関数は `(doc, options) => 指摘の並び`。
型と補助は `chaffjs/api` が出す。`chaffjs/plugin` は言語アダプタの面で、内部の形を含むので、ルールを書く人には出さない。

| 出すもの | 中身 |
| --- | --- |
| `API_VERSION` | プラグイン API の版。いまは 1。形を壊す変更で上げる |
| `defineRule({ detect })` / `definePlugin({ name, rules, lexicons, styles })` | 渡したものに `apiVersion` を付けて返すだけ。使わなくても書ける |
| `RuleDocument` | `path` `source` `language` `lengthUnit` `sentences`（`tokens` 付き）`paragraphs` `sections` `lists` `listItems` `links` `lexicons` `markup` |
| `Finding` | `{ start, end?, values? }`。位置は `source` の中。行・桁・引用・重さは chaff が付ける |
| `DetectorOptions` | `{ lexicon }`。ルールの `word_list` の、文書の言語の語彙表 |

- **関数が読むのは写しで、凍らせてある。** 内部の形（木、文書の種類、覆った本文）は渡さない。内部を変えてもプラグインが壊れず、
  一つのルールが次のルールの見るものを変えられない。
- **返したものは丸ごと確かめる。** 並びでない、`start` が文書の外、`end` が `start` より前、`values` に文字列と数でないもの。
  一つでもあれば全部を捨て、そのルールを「動いていない」一覧に、何が悪かったかと出所（ファイルかパッケージ）を付けて出す。
  関数がエラーを投げたときも同じ。どちらも実行は止めず、ほかのルールは動く。
- **読み込めないものは実行を止める。** ファイルが無い、読み込めない、`export default` が関数でも `{ detect }` でもない、版が違う。
  §18.7 の読めないルールと同じ理由で、黙って動かないルールはきれいな文書に見える。
- **時間で止められない。** 正規表現と違い、関数は同じスレッドで動くので途中で止められない。決定的であること、終わることは書く人が守る。

`plugins:` はパッケージ（`chaff-plugin-<名前>`、`@scope/chaff-plugin-<名前>`）か、手元のファイル（`./` で始まるパス）を並べる。
パッケージは `chaff.yaml` のあるフォルダから Node の `require.resolve` と同じに探す。

- プラグインは `definePlugin` を `export default` する。`name` はパッケージの名前から決まり（`chaff-plugin-foo` は `foo`）、違えば断る。
- **YAML だけのプラグイン（ルールの束）も書ける。** フォルダに目印（`chaff-plugin.yaml`、または package.json の `chaff` 欄）を置き、`rules/*.yaml`（1 ファイルに 1 つのルールか、ルールの並び）、`lexicons/<言語>/<名前>.yaml`（語の並び。`{ pattern, rewrite }` で使う書き方も書ける）、`styles/*.yaml` を並べる。コードは要らず、何も実行しない。目印に `name` と `apiVersion` を書ける（書かなければ、名前はパッケージの名前から、版はいまの版）。
- 束は、コードのプラグインの default export と同じ形に読んでから同じ確かめ（名前、版、前に付ける名前、ルール・語彙表・スタイル）を通す。読めない YAML はファイル名と一緒に言って止まる。`type: words` は `words` の代わりに `word_list` を書けば、文書の言語の語彙表から語を取る。その言語の語彙表が無ければ、そのルールは「プラグイン foo に en の語彙表 x が無いため」と動かなかった理由を出す。空の語彙表は読めないものとして止める（何も見つけないルールが動くと、きれいな文書に見える）。目印がキーと値の組（map）でなければ、コードに戻らずに止める。束の中のリンクが束の外を指すファイルは読まない。
- ルールは `custom_rules` の項目と同じに読み（同じ欄、同じ確かめ。§18.7 の同梱のルールと同じ欄も書ける）、コードのルールは `type: module` の代わりに `detect` を持つ。
- 出すもの全部に名前を前に付ける。ルール `foo/no-tbd`、語彙表 `foo/weasel`、スタイル `foo/house`。chaff のルールとも、ほかのプラグインとも重ならない。
- プラグインのルールは指摘、`explain`、`rules --json`（`defined_in: plugin foo`）、`relax`、`stet`、baseline、SARIF で chaff のルールと同じに扱う。
- 語彙表は言語ごとに持つ。文書の言語の語彙表が無ければ、そのルールは理由付きで動かない（§16）。
- スタイルは §18.6 と同じ形で、`style: foo/house` で選ぶ。プリセットはスタイルだけ。ジャンルと文書の種類（profile）はプラグインから足さない。ジャンルは `--genre` の値、ルールの `use_for`、規則の一覧のジャンルの表、手引きが共有する一つの一覧で、入れたプラグインで変わると、同じ `--genre` が環境ごとに違う意味になり、規則の一覧が実際と食い違うため。
- 見つからない、読み込めない、版が違う、名前が合わない、同じ名前が二つ、ルール・語彙表・スタイルが読めない。どれも実行を止め、`chaff.yaml` に書いたとおりの名前で言う。

- `chaff init --plugin <名前>` は、ルール 1 つ・その日本語と英語の語彙表・確かめのコマンド（package.json の `test` に `chaffjs plugin-test .`）を持つ束のひな形を作る。同じ名前のフォルダがあれば何も書かずに止まる。
- `chaff plugin-test [フォルダ]` は、プラグインを `chaff.yaml` と同じに読み込み、各ルールを、その `example` の言語ごとに before と after にかける。before に指摘が無い、after に指摘がある、その言語で動かない（理由を添える）のどれかなら失敗で、終了コード 1。読み込めないプラグインも 1。

例は `examples/chaff-plugin-clear-requests`（YAML だけの束）と `examples/chaff-plugin-example`（コード。どちらも公開しない）。手引きは「プラグインを作る」。

---

## 19. CLI と出力例

```bash
npx chaffjs article.md                   # 引数がファイルだけなら lint と同じ
npx chaffjs lint article.md              # deterministic のみ（L1 / L2 / L3）
npx chaffjs test article.md              # L4 を含む
npx chaffjs eval corpus/ja/blog/         # rule の評価と閾値 sweep
npx chaffjs explain sentence-rhythm      # rule の意図と根拠
npx chaffjs compare before.md after.md   # 書き換えで事実が落ちても足されてもいないか（§28）
npx chaffjs facts before.md              # compare が照合する事実の一覧（§28.5）
npx chaffjs outline before.md after.md   # 見出しの構成と形を前と後で測る（§28.6）
npx chaffjs fix-plan before.md          # 指摘をルールごとの「直す計画」にする（§28.8）
npx chaffjs init
npx chaffjs init --plugin house          # YAML だけのルールの束 chaff-plugin-house/ のひな形（§18.8）
npx chaffjs plugin-test ./chaff-plugin-house   # プラグインの各ルールを、その例にかける
npx chaffjs setup ja                     # 品詞解析器の取得

# 設定を変える（chaff.yaml を開かずに済む）
npx chaffjs relax bold-density --why "図の説明で太字を多用するため"
npx chaffjs strict excessive-hedging --why "..."
npx chaffjs off ai-tell --why "..."
npx chaffjs words add "巻き取る" --instead "引き継ぐ"
npx chaffjs checks add                   # 対話で L4 の検査を 1 つ足す

# 状態を見る
npx chaffjs rules --json                 # AI に渡す。現在値・使える値・変更方法（§19.3）
npx chaffjs schema                       # chaff.yaml の JSON Schema
npx chaffjs suppressions                 # stet の集計と設定変更の提案
npx chaffjs baseline docs/               # 既存の指摘を棚上げする
```

### 19.1 既定の出力は非エンジニア向け

1 件につき 4 つを出す。どれが欠けても、書いた人は動けない。

```text
該当箇所の引用       どこの話か
何が起きているか     name + message
なぜ問題か           why
どうすればいいか     how_to_fix
```

```text
$ npx chaffjs article.md

article.md   ブログ記事（技術） · 日本語
             ルールは既定のまま（設定ファイルはありません）


─── 41 行目 ─────────────────────────────────────────────

    ここで **重要** なのは **キャッシュの寿命** です。**TTL** を
    **短く** すると **整合性** は保てますが **負荷** が上がります。

  ⚠  太字の使いすぎ

     このセクションに太字が 6 箇所あります（2 箇所まで）。
     太字は読者の目を止める道具です。多用すると、どこも目立たなく
     なります。

     → 本当に強調したい 1〜2 箇所だけ残して、ほかは普通の文に
       してください

     このルールをゆるめる:  npx chaffjs relax bold-density


─────────────────────────────────────────────────────────

  注意 3 件

  意味を見る検査は動かしていません。動かすには:
      npx chaffjs test article.md          （API key が要ります）

  ほかに 7 つのルールが、まだ試験中のため止まっています:
      npx chaffjs lint article.md --experimental
```

rule の id は「ゆるめる」コマンドの中にだけ出す。非エンジニアが最初に読むのは `name` であり、`bold-density` ではない。

### 19.2 `--compact` がエンジニア向け

```text
$ npx chaffjs lint article.md --compact

article.md  [ja · blog/tech]

   3:1   warning  「近年、AIの活用が注目されています」は水増しの導入です
                  padded-intro
  41:12  warning  太字がこのセクションに 6 箇所あります (上限 2)
                  bold-density

2 warnings
7 rules disabled (experimental), 9 rules skipped (semantic, no API key)
```

`--format json` と `--format lsp` も持つ（§11 の LSP 要件）。

### 19.3 `chaff rules --json` は AI のための入口

AI に設定を書かせるとき、これを渡せば推測せずに書ける。現在値、使える値、数値との対応、なぜ今 off なのか、変更コマンドまでが 1 つに入る。
`custom_rule_types` は書ける `custom_rules` の種類（`status: available`、`types: [words, pattern, tokens, module]`）。
チームとプラグインのルールは `defined_in`（`chaff.yaml custom_rules` か `plugin <名前>`）と `custom` を持つ。
ジャンルを `--genre` か chaff.yaml で決めたときは、一番上の `guide` にそのジャンルの指針が入る（§9.4）。決めていなければ `null`。
`level_sets` は段が何を変えるかを言う。`limit` は数える上限、`severity` は指摘の重さ（§18.1 の数えるもののない rule）。後者の `levels` と `now` には数ではなく重さが入る。

```json
{
  "values_you_can_use": ["strict", "normal", "relaxed", "off"],
  "rules": [
    {
      "id": "bold-density",
      "name": { "ja": "太字の使いすぎ" },
      "why": { "ja": "太字は読者の目を止める道具です。..." },
      "your_setting": { "level": "relaxed", "from": "chaff.yaml:24", "why": "図の説明で..." },
      "level_sets": "limit",
      "now": { "level": "relaxed", "limit": 4 },
      "levels": { "strict": 1, "normal": 2, "relaxed": 4 }
    },
    {
      "id": "numbering-gap",
      "level_sets": "severity",
      "now": { "level": "normal", "severity": "error" },
      "levels": { "normal": "error", "relaxed": "warning" }
    }
  ],
  "how_to_change": {
    "by_command": ["npx chaffjs relax <rule-id> --why \"<理由>\""],
    "by_file": "chaff.yaml の rules に <rule-id>: <level> を足す"
  }
}
```

### 19.4 設定の書き戻しはコメントを壊さない

`chaff relax` などは `chaff.yaml` を機械的に書き換えるが、既存のコメントを保持する。設定ファイルがチームの規範そのものである以上（workflow spec §9）、コメントが失われることは規範が失われることに等しい。

書き戻しの規約:

| 規約 | 理由 |
| --- | --- |
| 既存のコメントをすべて保持する | 規範の履歴が消える |
| 新しい rule には `name` と `why` をコメントとして自動で添える | 設定ファイルを開いた人が rule を調べずに済む |
| 理由は `# YYYY-MM-DD 理由 / @who` の形で値の後ろに置く | 誰がいつなぜ変えたかを残す |
| **すでに理由があるものを変えるときは `--why` を必須にする** | 古い理由が新しい値に付いたまま残ると、履歴が嘘になる |

最後の規約がないと、次が起きる。

```yaml
# 変更前
bold-density: relaxed      # 2026-09-11 図の説明で太字を多用するため / @isamu

# chaff strict bold-density を --why なしで実行した場合（禁止する）
bold-density: strict       # 2026-09-11 図の説明で太字を多用するため / @isamu
                           #            ^ きびしくした理由になっていない
```

---

## 20. Finding Format

既存 spec §10 の形式に 3 フィールドを追加する。

```json
{
  "rule": "concrete-evidence-density",
  "severity": "warning",
  "file": "article.md",
  "line": 92,
  "message": "セクション「まとめ」に数値・コード・リンク・引用がありません",
  "executor": "custom",
  "confidence": 1.0,
  "language": "ja",
  "genre": "blog/tech",
  "layer": "L1",
  "signals": ["rule-of-three", "section-length-uniformity"]
}
```

- `language` / `genre`: どの規範で判定されたか。三軸モデルでは必須。
- `layer`: どの層の rule か。コストと再現性の見積もりに使う。
- `signals`: 同一範囲で同時発火した弱いシグナルの一覧。

### 20.2 複合シグナル

✅ 実装済み。`ai-tell` / `rule-of-three` / `section-length-uniformity` / `sentence-rhythm` / `no-em-dash` / `contrast-framing` / `stock-transition` / `announcing-opener` / `colon-lead-in` はいずれも単独では info だが、同一文書で 3 つ以上そろった場合に 1 件の warning を足す。

**元の指摘は消さない。** spec の初版は「集約する」としていたが、`from` に並ぶ rule のうち
`padded-intro` と `closing-cliche` は stable な warning で、単独でも正しい指摘である。
まとめるために消すと、本物の指摘が見えなくなる。

複合シグナルは他の rule の**結果**を読むので、detector の形には収まらない。run の二段目として扱う。

```yaml
ai-generated-composite:
  layer: L1
  levels:
    normal: warning
  requires:
    min_signals: 3
    from:
      - ai-tell
      - rule-of-three
      - section-length-uniformity
      - sentence-rhythm
      - padded-intro
      - closing-cliche
      - no-em-dash
      - contrast-framing
      - stock-transition
      - assistant-residue
      - announcing-opener
      - colon-lead-in
```

集約 rule 自体も rule として定義する。言語別に有効なシグナルが違う（英語では `no-em-dash` が強く、日本語では弱い）ため、`from` は genre profile で言語別に上書きできる。

### 20.3 抑制ディレクティブ

校正記号 stet（ラテン語で「そのままにせよ」）を採用する。

```markdown
<!-- stet: ai-tell -->
この段落では「重要なのは」を意図的に使っています。

<!-- stet-file: bold-density, emoji-density -->
```

`stet` はすぐ下の塊（段落・見出し・箇条書き・表）に、`stet-section` は次の見出しまで、`stet-file` は文書全体に効く。

理由なしの抑制を減らすため、`--require-stet-reason` で理由の記述を必須にできる。

```markdown
<!-- stet: no-em-dash — 引用元の原文を改変しないため -->
```

---

## 21. Calibration と Corpus

閾値と語彙表の weight は **言語 × ジャンル** ごとに測り直す。日本語のブログで測った `sentence-rhythm` の下限は、英語のビジネス文書には使えない。

```text
corpus/
  ja/
    business/{human-good, human-ordinary, ai}
    blog/{human-good, human-ordinary, ai}
  en/
    business/{human-good, human-ordinary, ai}
    blog/{human-good, human-ordinary, ai}
```

corpus 本体はリポジトリに含めない。`corpus/manifest.yaml` に取得元 URL、ライセンス、取得日、内容ハッシュを記録し、`chaff eval --fetch` で取得する。著作物を再配布しないためと、hash によって「いつの corpus で calibration したか」を再現可能にするため。

収集候補:

| 種別 | 候補 |
| --- | --- |
| ja / business / human-good | 官公庁の公開資料、上場企業の IR 資料とプレスリリース |
| en / business / human-good | SEC filings、政府機関の plain-language ガイドに準拠した文書 |
| ja / blog / human-good | 企業技術ブログ、著者が明示された個人記事 |
| en / blog / human-good | 著名な技術ブログ、Creative Commons の記事 |
| human-ordinary | 利用者が自分のリポジトリから供給。同梱しない |
| ai | 同一プロンプトで複数モデルに生成させる。プロンプトも corpus に含めて再現可能にする |

測定する指標:

```text
Human good FP rate
AI detection rate
Precision / Recall
```

目標:

| 対象 | Human good FP |
| --- | --- |
| business（全言語） | 5% 未満 |
| blog | 5% 未満 |
| blog/essay | 3% 未満（表現の自由度が高いため厳しく） |

`eval` は rule ごとに threshold を sweep し、現在値との差分を出す。threshold の更新は自動適用せず、差分を PR として提示する。

---

### 21.1 既定で動かす条件（測って決める）

rule を既定で動かすかどうかは、**人の書いた文書で測った数で、機械的に決める**。rule ごとに人が読んで昇格させる
やり方はやめた。読んで決めると、rule が増えるほど判断が追いつかず、ほとんどの rule が `experimental` のまま
既定で動かない状態になっていた。いまは大半の rule が `--experimental` 無しで動く。

**測るもの（`yarn rules:measure`）。** rule ごと、ジャンルの group（技術文書、ブログ、ビジネス文書、法務……）ごとに:

1. **人の文書で出る割合。** corpus（`corpus/docs`、`corpus/laws`、取得した `corpus/.cache`）のうち
   `corpus/rules-measure-documents.json` に固定した文書を、
   その文書のジャンルの段で読む。ジャンルが止めている rule も normal で動かして測る（止めた rule も測り続けるため）。
   分母は、その rule が実際に動いた文書（記法や見出しが無くて動けなかった文書は入れない）。
2. **bench で指摘が正しかった割合。** 植えた誤りを見つけた数と、きれいな見本での誤報の数（`yarn bench`）、
   AI の形の見本での当たりと、人の見本・書き直した見本での誤報（`yarn bench:ai`）。コミット済みの期待値から読む。
3. **手元の基準の文書で出る割合（任意）。** `--baseline <dir>` に置いた文書（たとえば LLM 以前の Qiita 記事）。
   再配布できない文書なので、コミットするものには入れない。参考の列で、判断には使わない。

結果は表で出る。`--json` で JSON、`--write` で corpus の分だけを `corpus/rules-measure.json` に書く。

**決め方。** 数は `scripts/rule-policy.ts` の定数が持つ。

| 区分 | 条件 | どうなるか |
| --- | --- | --- |
| 既定で動く | 動くどの group でも、出る文書が 10% 以下。bench の指摘がすべて正しく、見逃しも無い | `status: stable`、自分の段で |
| 既定で info として動く | 上のどちらかを満たさない | `status: stable`、normal の重さが info |
| ジャンルで止める | その group の文書の過半（50% を超える）に出る | rule のファイルの `off_for` に `<group>: measured by yarn rules:measure` |
| 一つの言語でだけジャンルで止める | 両方の言語で動く rule が、group 全体では過半に届かず、ある言語の文書（20 件以上）の 55% 以上に出る | `off_for` に `<group> (<言語>): measured by yarn rules:measure`。もう一方の言語では動く。rule のファイルの `keep_on` に理由つきで書いた group（言語つきも可）には止めを書かない |
| experimental のまま | 文書が 10 件以上ある group で一度も動いていない（新しい rule） | `--experimental` か chaff.yaml で動く |

- **10% の理由。** 判断に使う group は文書が 10 件以上ある。10 件の group では、1 件に出るだけで 10% になる。
  閾値をそれより下に置くと、たまたま 1 件に出た rule と、どの文書にも出る rule を区別できない。また、
  測った分布でも、10% のすぐ上に rule の並ばない切れ目がある（`yarn rules:measure` の表）。以前の目標（5% 未満）は、10 件の group では 0 と見分けられない。
- **info は「読み飛ばしてよい情報」。** 実行を失敗にしない（終了コードを決めるのは error だけ）。新しい区分は作らず、
  rule が持つ重さで表す。数える rule は `severity: info`、重さを段に持つ rule は段を一つずつ下げて normal を info にする。
  黙らせたいときは `chaff off <rule>`（または chaff.yaml の `rules:` に `off`）。
- **過半で止める理由。** 人の文書の大半に出る指摘は、そのジャンルの書き方を言っているのであって、誤りを言っていない。
  止めた rule は「動かなかった rule」に、ジャンルを理由として並ぶ（0 件を「確かめて問題なし」に見せない）。
- rule のファイルの `off_for` に手で書いた止め（理由を書いたもの）は、測った結果より強い。測って止めた行だけが
  理由に `measured by yarn rules:measure` を持ち、測った結果が変われば外れる。
- 意味を読む L4 の rule は `chaff test` のもので、ここでは決めない。
- `# measured` の行は、次に測るときの理由にしない。手で止めた group だけを除いて決める。そうしないと、前の
  `--apply` が書いた行が次の `--apply` の結果を決め、一度で落ち着かない。

**止める前に、上限を直す。** 過半に出るのは、多くの場合、その group の書き方に上限が合っていないから。
数で測る rule（文の長さ、漢字の連なり、略語の数……）は、止める前に `by_genre` に group の上限を置く
（§9.1。`technical:` のように group の id を書けば、その group のジャンルすべてに効く）。上限は、group の文書の
過半を十分下回り、植えた誤りを bench がすべて見つける値にする。どの値でも過半を下回らない、または bench の
誤りを見落とす rule だけを止める。単位を変えてしまう上限（一文に受け身一つを二つにする、など）は直さない。

**当てはめ方。** `yarn rules:measure --apply` 一つで、測り直して `corpus/rules-measure.json` を書き、rule の
`status` と重さ、`genres.yaml` の `# measured` の行を書き換える（`--write` は書くだけ、`--from <json>` は測らずに
その結果を使う）。`test/test_rule_policy.ts` は、どの rule も `corpus/rules-measure.json` の言うとおりになっているかを
確かめ、食い違えば落ちる。まだ測っていない rule（測った後に入った rule）も落ちる。新しい rule は、入れる PR か
入れた後に `yarn rules:measure --apply` と `yarn corpus --update` を走らせれば、人が rule ごとに書き換えなくても区分が決まる。

`chaff eval` は別の道具で、rule の閾値を掃引して、手元の文書に合う値を提案する。

### 21.2 測る文書の固定（`corpus/rules-measure-documents.json`）

`yarn rules:measure` が測る文書は、`corpus/rules-measure.json` の隣にコミットした一覧で決まる。手元の
`corpus/.cache` にたまたま何があるかで、測った結果（したがって rule の区分）が変わらないようにするため。

```json
{
  "statutes": ["kaisha.txt", "minpo.txt", "uk-cra2015.txt"],
  "documents": ["rfc9457", "k8s-overview-ja", "commonpaper-mutual-nda"]
}
```

- `statutes` は `corpus/laws` の法令のファイル名で、`legal/statute` として読む。`documents` は `corpus/manifest.json`
  の文書の id で、manifest に書いたジャンルで読む。どちらも空でない文字列の配列でなければ、測らずに止まる。
- 一覧にある文書が一つでも手元に無ければ、測らずに止まり、無いものを挙げて `yarn corpus:fetch` を促す。
  一部の文書で測った結果は、コミットした結果と区分が変わってしまうため。
- 手元にあっても一覧に無い文書（ほかの目的で取得したもの）は測らない。
- 文書は組にして動かす。corpus の文書は同じ出し手（取得元 URL の host）の文書と、法令はほかの法令と、一緒に動かす
  （`scripts/rules-measure-sets.ts`）。複数の文書を比べるルールも、チームのフォルダで動くのと同じ形で測るため。
  言語の違う文書は同じ組にしない。URL の無い文書は、フォルダ（`docs`、`laws`）ごとの組に入る。
- 一覧を変えたら、`yarn rules:measure --apply` で測り直す（§21.1 の当てはめ方）。

### 21.3 植えた誤りの組（`yarn planted`）

自作の文書に誤りを植え、それを拾うはずのルールが拾うかを、種類ごとに数える。組は `test/fixtures/planted/<組>/`
にあり、いまは `contracts`・`email`・`reports`・`technical`。文書はどれも自作。

```text
test/fixtures/planted/<組>/
  manifest.json          文書と、植えた誤りの一覧
  expected.json          コミットした点
  ja/<名前>.clean.md     誤りの無い版
  ja/<名前>.planted.md   誤りを植えた版（植えた行だけが違う）
  en/…
```

- `manifest.json` は文書ごとに id、言語、ジャンル、clean 版と planted 版のファイル、植えた誤りを持つ。誤りは
  種類（`kind`）、行、その行に clean 版が持つ文字列と planted 版が持つ文字列、拾うはずのルールを書く。まだ無い
  ルールも、拾うべきルールとして名前を書いてよい。
- 点を数える前に、どの誤りの行にも、clean 版と planted 版がそれぞれの文字列を持つかを確かめ、ずれていれば止まる。
  文書を直して行がずれると、別の行の指摘で点を数えてしまうため。
- どの文書も `chaff --genre <ジャンル>` と同じ条件で動かす（ジャンルの段階で、ほかの試験中のルールは動かさない）。
- 出すもの: 言語と種類ごとに、拾うはずのルールが植えた行で報告した数と全体の数（見逃した誤りは文書の id と行で
  挙げる）。それと、manifest が挙げるルールが clean 版で出した指摘。
- その結果を組の `expected.json` と比べ、違えば終了コード 1 で終わる。拾った数が減っても増えても、clean 版の
  指摘が増えても減っても落ちる。`--update` は、走らせた組の `expected.json` を書き直す。
- `yarn planted <組>...` で組を選ぶ。無い組の名前は、組の一覧を出して止まる。名前を省けば全組。
  `yarn contracts` は `yarn planted contracts`。CI は全組を走らせる。

## 22. Rule Status と CI

```text
experimental   まだ測っていない（corpus で動いていない）。既定で無効。--experimental で有効化
stable         測って既定で動く（重さは info のこともある。§21.1）
deprecated     置き換え済み
```

status は **言語ごとに独立**して持つ。`sentence-rhythm` が日本語で stable でも、英語の corpus で評価するまでは英語では experimental のままとする。

```yaml
sentence-rhythm:
  status:
    ja: stable
    en: experimental
```

初期状態で stable を目指すもの（deterministic で反証しやすいもの）:

```text
L1  bold-density, heading-echo, required-sections, undefined-acronym,
    max-sentence-length, max-paragraph-length, preamble-length
L2  empty-intensifier, repeated-conjunction
L3  no-mixed-desumasu, no-nakaguro-parallel (ja) / oxford-comma-consistency (en)

experimental 開始（corpus 評価が必要）
    ai-tell, rule-of-three, section-length-uniformity, sentence-rhythm,
    concrete-evidence-density, padded-intro, cushion-phrase-density,
    proper-noun-density,
    contrast-framing, stock-transition, assistant-residue, unfilled-placeholder,
    announcing-opener, colon-lead-in
```

CI:

```yaml
- name: prose lint
  run: npx chaffjs lint docs/ --changed-only --yes

- name: prose semantic test
  run: npx chaffjs test docs/ --changed-only --yes
  env:
    ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
```

`lint` は fork PR でも動く（API key 不要）。`test` は key がある環境でのみ実行し、key がなければ finding を出さずに skip 件数を報告して成功する。

---

## 23. Rule の Unit Test

rule ごとに fixture を持つ。言語別に用意する。

```text
tests/
  heading-echo/
    ja/valid.md
    ja/invalid.md
    en/valid.md
    en/invalid.md
    expected.json
```

規約:

- `valid.md` には「その rule が誤検知しやすい正常な文章」を必ず 1 つ以上入れる。禁止語 rule では、その語を正当に使っている実例を valid 側に置く。これがないと fixture が実装を追認するだけになる。
- L1 rule は **全 adapter で同一の期待結果**になることをテストする。言語を変えて結果が変わる L1 rule は、L1 ではない。
- L1 detector が `doc.adapter` の `segment` 以外を参照していないことを、静的解析で検査する（§6）。

### 23.1 試験の走らせ方（`yarn test`、`CHAFF_TEST_JOBS`）

`yarn test` は `test/test_*.ts` と `examples/chaff-plugin-example/test/test_*.mjs` を `node --test` で走らせる。

- 同時に走らせる試験のプロセスの数は、`CHAFF_TEST_JOBS` が正の整数ならその数、そうでなければコアの数
  （`availableParallelism()`）。一台で何本ものチェックアウトが試験を走らせるとき、それぞれがコアを全部取らない
  ように絞る（`CHAFF_TEST_JOBS=4 yarn test`）。
- `yarn test --part <i>/<n>` は、n 個に分けたうちの i 番目だけを走らせる（`scripts/test-parts.ts`）。ファイルは測った時間で
  部分の時間が揃うように配る。全部の rule の例と手引きの画面を回す重いファイルは組に分けてあり（`HEAVY_FILE`）、
  部分の数が足りれば組は別々の部分に入る。CI はこの部分を並べて走らせる。
- ほかの引数は、ファイルより前に `node` へ渡る。

---

## 24. MVP と Roadmap

### Phase 1 — npx で動く lang-ja

目標: `npx chaffjs lint article.md` が品詞解析も API key もなしで動く。

```text
core の plugin API 確定（§6）
言語検出（§8）
L1 universal detector 16 本
L2 照合エンジン 4 種
@chaffjs/lang-ja  規則ベース文分割 + ja lexicon
chaff-business  profile と required-sections
chaff-blog      profile
textlint dispatch（§15.1）
JSON / text / SARIF output
GitHub Actions
```

### Phase 2 — lang-en

目標: 言語軸が本当に直交していることを、2 つ目の adapter で証明する。

```text
@chaffjs/lang-en  規則ベース文分割 + en lexicon
en lexicon（L2 を 11 本）
en 固有 L3 detector
L1 rule が両言語で同一結果になることの検証（§23）
genre pack を一切変更せずに en が動くことの確認
```

Phase 2 が genre pack の変更を必要としたら、四層モデルの切り分けが間違っている。これは設計の検証点として意図的に置く。

### Phase 3 — 品詞解析

```text
解析器を依存として同梱（ja kuromoji / en wink）
UPOS と FEATS への写像
requires と prepare（§16.1）
L3 rule（ja 8 本 / en 6 本）
skip と unsupported の表示（§17.4）
```

### Phase 4 — Semantic

```text
candidate filter の実装（§14）
LLM judge と構造化出力
キャッシュ
L4 rule 9 本と言語別 rubric
複合シグナル（§20.2）
抑制ディレクティブ（§20.3）
```

### Phase 5 — Calibration

```text
corpus manifest と取得スクリプト
eval と threshold sweep
言語別の experimental -> stable 昇格（条件は §21.1）
FP dashboard
```

---

## 25. Non-goals

- 文章の面白さ、読者の反応、SEO 順位の予測。
- ブランドボイスへの適合判定。組織ごとの lexicon で近似するにとどめる。
- 単一スコアによる品質評価。既存 spec §21 と同じ理由。AI の評価の採点（§29）は、チームが重みを書いた指摘の数え上げで、品質の尺度ではない。
- 自動書き換え。検出と修正の分離（既存 spec §5.4）を維持する。
- AI 生成文章の断定的な判別。§20.2 の複合シグナルは「疑い」を示すものであり、判定器ではない。§28.9 の AI らしさも、人の文書と比べた目印の数で、書いたのが誰かは言わない。
- 機械翻訳の品質評価。訳文の検証は原文との対応を要し、本 spec の文書単体モデルに載らない。
  ただし、回答の引用（番地と引用文）が原文に書いてあるかは、原文の木だけで決まるので扱う（§27.5）。意味が合っているかは扱わない。
- **全言語のサポート。** MVP で adapter を実装するのは `ja` と `en` のみ。他言語は adapter を書けば動く設計にするが、同梱しない。

---

## 26. 要決定事項

1. ~~**npm の名前取得。**~~ 解決した。`chaff` は npm に既存名（chai / chalk / charm）と似すぎるとして拒否され、`@chaff` scope は 2019 年から他者が保持していた。**`chaffjs` と `@chaffjs` で取得済み**。CLI は `chaffjs` と `chaff` の両方で起動する。
2. **`nlh` との関係。** 既存 spec を本 spec で置き換えるのか、`nlh` を概念仕様として残すのか。未決のまま。
   実装は本 spec だけを見ており、`natural-language-validation-harness-spec.md` は参照されていない。
3. ~~**`lang-en` を MVP に含めるか。**~~ 解決した。含めた。**genre pack を一切変えずに英語が動いた**ので、Phase 2 が置いていた検証点は満たしている。ただし en の corpus は 11 本で、閾値の根拠は日本語より薄い。
4. **`section-length-uniformity` と `sentence-rhythm` の仮説検証。** 「AI 生成記事は節の長さと文の長さが揃う」は未検証のまま。

   **半分だけ確かめた。** 人が書いて公開した 20 文書では、段落の変動係数が 30〜82%、節が 46〜98% で、
   どちらの rule も発火しない。**「人の文章では揃わない」は言える。**

   残る半分（「AI の文章では揃う」）には AI が書いた corpus が要る。それを作ること自体が
   §25 の non-goal（生成の検出を主目的にしない）に近づくので、優先度は上げていない。
5. **「〜に委ねられる」を動作主ありと見なせるか。** 助詞「に」は動作主も対象も示すため、語彙表に入れると誤検知が増える。区別には係り受け解析が要る。実文書での `agentless-passive` の誤検知 1/5 はこれ。
6. **れる・られるの多義。** 受動・可能・尊敬・自発を形だけでは区別できない。アダプタは「受動の形」として印を付け、断定しない。corpus で誤検知率を測ってから status を stable にする。
7. ~~**`checks.yaml` の `look_at` を絞り込み条件にどう変換するか。**~~ 解決した（§18.3）。
   挙げていた 2 案（AI との対話で条件を作る / 全文を対象にしてコストを警告する）は、
   どちらも取らなかった。**括弧の中の語をそのまま条件として読む**。
   書き手は見るべき語を自然に括弧でくくるので、推測を足さずに絞り込める。
   括弧が無いときだけ全文に落ち、そのことを出力に出す。

---

## 27. 文書の構造

契約書・仕様書・マニュアル・本のような構造のある文章を、番地の付いた木として扱う。
木があれば、機械で確かめられることが増える。存在しない条への参照や番号の抜けは、文章のコンパイルエラーとして出せる。

意味を読むのは chaff の仕事ではない。木を読んで書き換える・答えるのは呼び出す側（Claude Code など）で、chaff は機械で決まることだけを判定する。

### 27.1 木を出す

```bash
npx chaffjs tree contract.txt              # S 式
npx chaffjs tree manual.md --format json   # JSON
```

```lisp
(doc :language "ja" :path "contract.txt" :line 1
  (article "3" :heading "支払" :label "第3条" :line 6
    (quantity :unit "日" :value 30 :line 7)
    (obligation :marker "なければならない" :type "must" :line 7)
    (item "3.2" :label "２" :line 8
      (reference :label "第12条第1項" :target "12.1" :line 8))))
```

- 入れ子になる節点は 4 種類。
  - `section`: 見出し
  - `chapter`: 編・章・節、PART・CHAPTER。番地は `pt2.ch1`、節は章に続けて `ch2.1`。法令は章の番号を編ごとに、節の番号を章ごとに振り直すので、親の番地に続ける。条は通し番号のまま
  - `article`: 条、Article、4.2 のような通し番号
  - `item`: 項、号、(a)
- 葉は `definition`（定義）、`reference`（参照）、`obligation`（義務）、`quantity`（数量）、`date`（日付）の 5 種類。
- 日付の `value` は `2024-04-01`、`2024-04`、`04-01`（年の無い日付）、`2024`（年だけ）のどれか。日付にした年・月・日は数量として二重に数えない。
- 番地は番号を正規化した並び。第3条第2項第1号は `3.2.1`、Section 4.2(a)(ii) は `4.2.a.ii`。参照の `target` も同じ形なので、参照先を木で引ける。
- 番号の無い見出しは並び順で `h2.1` のように振る。飛ばした深さは 0 と数える（`# A` の直後の `### C` は `h1.0.1`）。見出しに書いた番号（`## 第3条`）は、見出しの深さで入れ子にする。
- すべての節点が元の文書の位置（UTF-16）と行を持つ。
- `.txt` も読む。見出しの無い契約書は、行頭の番号だけで木にする。

### 27.2 言語との分担

番号の書き方は言語ごとに違う。「第3条」「２」「一」は日本語の、「Article III」「(a)」「(ii)」は英語の書き方である。
これを読むのは adapter の `structure`（§7）で、core は入れ子と番地だけを決める。
`4.2` のような数字と点だけの通し番号は言語を問わないので core が読む。ただし「1.5 倍」「2.5 days」の 1.5 は番号ではなく数量で、
それを見分けられるのは言語だけなので、adapter の `countedAfter(番号, 後ろ)` に聞き、後ろが単位なら番号にしない。

日本語の数量と日付は形態素で読む。数の直後が助数詞（`名詞,接尾,助数詞`）なら数量で、表に無い「8割」「5件」も読める。
`chaff tree` は adapter の `prepare({ pos: true })` を呼んでから木を作る。解析器が無いときは単位の表で読むので、木は作れる。
IPADIC の癖を二つ、ここで吸収する。数の後ろの「月」を普通の名詞と読むので、数の直後にあるときだけ暦の月として数える。
全角の「４月」を一語と読むので、全角数字は半角にしてから読む（1 文字ずつの置き換えなので位置は変わらない）。

adapter が `structure` を持たない言語では、`chaff tree` はそう言って失敗する。0 件の木を返して黙らない（§17.4）。

同梱していない言語は、公式の `@chaffjs/lang-<言語>` を先に、無ければ第三者の `chaff-lang-<言語>` を探す（`adapter-load.ts` の順）。利用者が adapter を書いて `chaff-lang-<言語>` として入れれば、core を変えずにその言語で動く。

### 27.3 誤読しない

- 行頭の「第3条に定めるとおり」は本文。条の見出しは、番号の直後が空白・括弧・行末のときだけ。英語も同じで、「Article 3 shall apply」は本文。
- 番号だけの項（「２」）と号（「一」）は、条の中で、全角空白で本文と区切ったときだけ読む。本文の「3 人で」「一 人で」を項や号にしない。
- 「(i)」は「(a)」の下ではローマ数字、「(h)」の次では英字。
- コードの中の番号は読まない。コードブロックも、文中の `第99条` のようなインラインコードも同じ。
- 見出しの括弧が無い条（法令の「第三条 事業者は、…。」）の後ろは本文で、見出しにしない。後ろに「。」があれば文とみなす。
- 「第3条」の 3 は番号で、数量にしない。
- 英語の「May」は、文の途中で大文字なら月で、義務の may にしない。月名だけでは日付にせず、年を伴うときだけ日付にする。
- 見本の文書（`test/fixtures/structure/{ja,en}/`）を木にして、人が読んで確かめた S 式と丸ごと比べる。契約書・利用規約・就業規則・法令・仕様書・マニュアル・論文と、誤読してはいけない普通の文章を日英で持つ。見本を足したら `CHAFF_UPDATE_GOLDEN=1 yarn test` で書き出し、中身を読んでから commit する。

### 27.4 構造の規則

木だけで決まる誤りを lint の指摘として出す。どれも `status: experimental` で、層は L3（概念は言語に依らないが、木を作る型は言語パッケージが持つ）。
adapter が `structure` を持たない言語では、指摘 0 件ではなく「構造を読めないため」と理由付きで止まる。

| rule | 見るもの | 誤検出しないための決まり |
| --- | --- | --- |
| `modal-conflict` | 同じ行為を、ある文で義務か許可、別の文で禁止にしている（木の義務の節点 must / must-not / may と、文の品詞を使う） | 中身の語（名詞・固有名詞・動詞・形容詞の原形）の集まりがまったく同じ二文だけを比べる。様相の語そのものは数えない。様相の語を二つ以上持つ文、中身の語が二つに満たない文は見ない。must と may は食い違いとしない |
| `dangling-reference` | 参照の番地が木に無い | 番号付きのまとまりを持たない文書は見ない（他の文書を指しているだけかもしれない）。他の文書の名前が付いた参照（民法第709条、Section 9 of the Master Agreement、RFC 1122, Section 3.3）は、言語パッケージが `document` を付けるので引かない。大文字だけの角括弧の引用タグ（[HTTP]、[RFC8126]）は他の文書の名とみなす。ハイフンを含むタグ（[HTTP-CACHING]）と 1〜3 桁の番号（[19]）は差し込み欄（[BUYER-1]）と書き方が同じなので、文書がそのタグを一覧に載せているときだけ他の文書とみなす。「本契約」「of this Agreement」はこの文書。参照に `fallback` があればそちらでも引く（日本語の「第4条第1項」は番号の無い第 1 項を持つ第4条を指しうる。英語の Section 4.1 には付けない） |
| `numbering-gap` | 番号の抜けと重なり | 比べるのは同じ親の子どうしで、同じ種類のものだけ。最初の番号は見ない（日本語の項は 2 から振る）。英米の法令の Section 101、201 は章が別なので比べない。枝番号（第3条の2）は並びの外。1 に戻った番号は新しい並び（一つの条に箇条書きが二組、附則の第1条）なので、「(a) の直後の (a)」の重なりは見逃す |
| `duplicate-definition` | 同じ語の二度目以降の定義 | 中身が食い違うかは判定しない。二度目の場所と、最初の行を示す |
| `cross-doc-duplicate-definition` | 一緒に見たファイルどうしで、同じ語を違う言葉で定義している（ファイルが二つ以上のときだけ） | 語の後ろの言葉を、全角半角・空白・両端の句読点を揃えて比べる。定義の言い回し（語彙表 definition-statement）を含まない文は定義と読まない。範囲を限った定義と、意味を語の前に書く定義は見ない。多くのファイルと違う言葉のファイルを指す |
| `cross-doc-fact-conflict` | 一緒に見たファイルどうしで、同じ項目に違う値（ファイルが二つ以上のときだけ。木は値を読むのに使う） | 「項目：値」と表の升だけを比べ、文の中の値は比べない。メールアドレスと三つ以上に区切った版も値として読む。ファイルの中で値が二つ以上ある項目、ファイルどうしで三通り以上に分かれる項目は見ない。値を書いたファイルの少ないほうを指す |
| `unused-definition` | 定義した語が、定義の外の文に一度も出ない | 複数形・所有の形は使用に数える。強調の印は語に含めない。問いや区切りを含む引用、7 語以上の引用は定義と読まない |
| `use-before-definition` | 文の途中の括弧で定義した語（(the "X")、以下「X」という）を、定義の文より前で使う | 定義の条（"X" means、「X」とは）は見ない。大文字を含む英語の語と日本語の語だけ。一字の漢字は見ない。語だけの札の文（**12.2.** Taxes.）は使用に数えない |
| `acronym-expansion-conflict` | 同じ略語の二通りの展開（木は使わない） | 英語の名前は頭文字が略語と揃うときだけ展開と読む。大文字小文字・ハイフン・& と and・語の終わりの s の違いは同じ名前。違う書き方ごとに最初の一か所 |

木は、構造の rule がどれか動くときだけ作る（lint の文書モデルが初めて触れたときに作る）。

並びの中の位置（`NumberedLine.ordinal`）は言語パッケージが付ける。第三条は 3、(ii) は 2、(b) は 2。core はローマ数字も漢数字も知らない。

### 27.5 引用を確かめる（`chaff cite`）

AI が「第3条第2項にこう書いてある」と答えたとき、その番地が原文にあり、引用した文がその範囲に書かれているかを確かめる。

```bash
npx chaffjs cite contract.txt claims.json              # 一件ずつ ✓ / ✗ と理由
npx chaffjs cite contract.txt claims.json --format json
```

`claims.json` は `[{ "address": "4.2", "quote": "前項の委託料を支払わなければならない" }]` の配列。番地は `chaff tree` と同じ形。
`address` は省ける。省くか空（空白だけ）なら「原文のどこか」で、引用文が原文のどこかにあれば `ok`。そのとき `foundAt` と `line` に見つかった場所を添える（番地の無い原文なら `line` だけ）。
`address` も `quote` も空の項目は、確かめることが無いので読み込みの誤りにする。

原文は引数で一つ渡すか、項目ごとに `source`（原文のファイル。相対パスは引用.json のある場所から）で書く。
`chaff cite claims.json` と引用.json だけを渡したときは、どの項目にも `source` が要る。原文を引数でも渡したときに `source` を書いた項目があれば誤り（どちらで確かめたかが混ざらないため）。
原文ごとに一度だけ木を作り、結果は引用.json の順に出す。

原文は Web のページでもよい（`chaff cite --url <URL> claims.json`、または `source` に `http(s)://` のアドレス）。
取得は `html/fetch-page.ts` だけが行う（AbortController で 30 秒、20 MB を超える本文は読む途中で断る。誤りはアドレスを持つ。HTTP の誤りは `cause` に状態）。
Content-Type が HTML（型が無く本文が HTML で始まるものも）なら Markdown に直してから読む（コーパスと同じ変換。見出しが番地になる）。Markdown とテキストはそのまま。それ以外（PDF、画像）は読めないと言って 1 で終わる。
取得した後の判定はネットワークに頼らない。同じページからは同じ結果が出る。文字の出力は各行の先頭に `source` を、JSON は `citation.source` を持つ。

`chaff cite --scaffold <文書>` は、`quote-without-source` が見つける引用（人の言葉として引き、出典の無いもの）を `[{ "source": "", "address": "", "quote": "…" }]` の形で出す。
ジャンルとルールの段階には従わない（ひな形を求めること自体が、そうした引用をすべて求めること）。書き手が `source` を埋めれば、そのまま `chaff cite claims.json` に渡せる。

| 結果 | 意味 |
| --- | --- |
| `ok` | 番地があり、引用文がその範囲（子を含む）に書いてある。番地を書かなければ、原文のどこかに書いてある |
| `missing-address` | 番地が木に無い |
| `quote-elsewhere` | 引用文は原文にあるが、その番地の外。`foundAt` に、書いてある場所のいちばん内側の番地 |
| `quote-not-found` | 引用文が原文のどこにも無い（数字の書き換え、言い換え） |

- 比べるときは空白と改行を除き、書記素（見た目の一文字）ごとに NFKC で揃える。書き写すときの改行位置、「３０」と「30」、「ｶﾞ」と「ガ」で外れないため。言い換えは一致としない。
- 引用文が空なら、番地だけを確かめる。
- 同じ番地が二つある（附則が第1条から振り直す）ときは、どちらかに書いてあれば一致。
- 二つの項にまたがる引用は、両方を含む条を指していれば一致。`quote-elsewhere` の `foundAt` も、引用の全体を含むいちばん内側の番地。原文に二か所あれば最初の場所。
- コードブロックとインラインコードの中の文も、それを含む節の中身として引用できる。木がコードを覆うのは、コードの中の番号を番号や参照と読まないためで、節の範囲から外すためではない。
- 一つでも外れていれば終了コード 1。AI の回答を単体試験のように検査できる。書き換えはしない。

## 28. 書き換えで事実が落ちていないか（`chaff compare`）

AI っぽい文章を人の文章に大きく書き換えるのは AI の仕事で、chaff の仕事はその後ろにある。
書き換えが大胆なほど、数字が一つ消えた、日付が一日ずれた、URL が抜けた、元に無い数字が増えた、を人が読んで見つけるのは難しい。
`chaff compare` は書き換える前と後の文書から「事実の粒」を同じ読み方で取り出して比べ、落ちたものと足されたものを示す。
判定に model は使わない。同じ二つの文書からは、いつも同じ結果が出る。chaff は比べるだけで、書き換えない。

```bash
npx chaffjs compare before.md after.md                        # 人が読む
npx chaffjs compare before.md after.md --compact              # 1 件 1 行
npx chaffjs compare before.md after.md --json                 # AI が読んで直す
npx chaffjs compare before.md after.md --allow-dropped url    # わざと削った種類は通す
```

### 28.1 事実の粒

新しい読み手は作らず、lint と `chaff tree` が使う読み手で取り出す。

| 種類 | 何を読むか | 読み手 |
| --- | --- | --- |
| `number` | 単位や通貨の付いた数（1,200円、$12.50、25%、３万人）と、単位の付かない数 | 構造の木の `quantity`。木が読まなかった数字は、単位の無い数として読む |
| `date` | 日付 | 構造の木の `date`（2026年4月1日、April 1, 2026）と、年を先に書いた数字だけの日付（2026/4/1、2026-04-01） |
| `time` | 時刻 | 10:30、15:30:05、3 p.m.、午後3時30分、10時半。24 時間の `HH:MM` にそろえる |
| `url` | リンク先と、そのまま書いた URL | `doc.markup` のリンク（使われた参照の定義と autolink も）と `bare-url.ts`。文末の句読点は URL に入れない |
| `code` | インラインコードとコードブロック | Markdown の木。中身を書いたまま比べる |
| `name` | 固有名詞と `chaff.yaml` の `names:` | 品詞の解析器が `PROPN` とした語の並び。`names:` は書いたとおりに探す |
| `quote` | 「」『』 “” "" で引いた言葉 | `quoted-span.ts`。中身を比べ、括弧の種類は書き方とみなす |
| `heading` | Markdown の見出しと、条・章 | 見出しは深さを比べ、言葉は書き方とみなす。条と章は番地を比べる |
| `reference` | 条項への参照（第5条第2項、Section 4.2） | 構造の木の `reference`。番地と、Section / Article の別を比べる |
| `footnote` | 脚注の印 `[^1]` と脚注 `[^1]:` | 印を書いたまま比べる |

一つの数字は一つの事実として数える。日付・時刻・参照・脚注の中の数字と、番号付きの箇条書きの `1.` は、数として読み直さない。
コードと URL の中の数字も数として読まない。

### 28.2 比べ方

- **多重集合として比べる。** 位置は見ない。段落を入れ替えても、事実が動いただけなら何も報告しない。同じ事実を二度書いた文書が一度にすれば、一つ落ちている。
- **落ちた（dropped）**: 前にあって後に無い。失敗。
- **足された（added）**: 後にだけある。失敗。大胆な書き換えでも、事実を作ってはいけない。
- **書き方だけ変わった（reformed）**: 同じ事実の別の書き方。1,000 と 1000、５ と 5、2026年4月1日 と 2026/4/1、午後3時30分 と 15:30、言い換えた見出し。情報として出し、失敗にしない。
- 単位の違う同じ数（5件 と 5人）は別の事実。片方の単位を読み手が読めなかっただけ（30GB と ３０ＧＢ）なら、同じ数の別の書き方とみなす。
- 品詞の解析器は語を文脈で読むので、書き換えで同じ名前が固有名詞と読まれたり読まれなかったりする。名前は、相手の文書がその綴りを同じ回数書いていれば落ちていない。文頭で大文字になっただけの語（同じ文書が小文字でも書く語）は名前にしない。見出しの中の語は名前として読まない（見出しは見出しとして比べる）。
- 一件ごとに、前と後のファイルの行を示す。

### 28.3 出力と終了コード

- 既定は人が読む画面、`--compact` は 1 件 1 行（`dropped` / `added` / `reformed` と種類の名は英語のまま。grep が読む）、`--json` は AI が読む。
- 最後に、種類ごとの数を前と後で並べる（`数 3→2、日付 1→1、…`）。0 件の種類も並べる。「落ちたものは無い」が「何も見ていない」と読まれないため。
- 読めなかった種類は理由を付けて言う（§17.4）。言語パッケージが構造を読まない（単位・日付・参照）、日付を読まない、品詞の解析器が無い（`names:` だけを比べる）、Markdown でない（コードの記法が無い）。
- 落ちた事実か足された事実が一つでもあれば終了コード 1、無ければ 0。
- `--allow-dropped <種類>` と `--allow-added <種類>` は、わざと削った・足した種類を失敗から外す（繰り返すか、`url,quote` のようにカンマで並べる）。外したものも一覧には残る。
- `--distinct` は事実を集合として比べる。相手の文書に一度でも書いてある事実は残ったとみなし、繰り返しを消しても足しても落ちた・足されたにしない。既定は書いた回数まで比べる。
- 画面の言語は前の文書の言語に従う。

### 28.4 速さ

文書の長さに比例して読む。何万もの引用・範囲・同じ数がある文書でも、一つごとに全体を読み直さない（`test/test_compare_linear.ts`）。

### 28.5 書き直す前の控え（`chaff facts`）

全面的に書き直すときは、元の文章を手元に置いたまま文を直すのではなく、事実の一覧から書き起こす。
`chaff facts <file>` はその一覧を出す。取り出すのは `compare` と同じ `extractFacts` で、新しい読み手は作らない。
だから一覧の数は、`compare` が同じ文書を前として読んだときの数と一致する（`test/test_facts.ts`）。

```bash
npx chaffjs facts before.md            # 種類ごとのチェックリスト（行番号つき）
npx chaffjs facts before.md --compact  # 1 件 1 行。種類の名は英語のまま
npx chaffjs facts before.md --json     # path・language・counts・unread・facts（kind / key / text / line）
```

- 並びは `compare` の種類の順、その中は行の順。同じ事実を二度書いていれば二度並ぶ（`compare` は多重集合で比べる）。
- 最初の行に種類ごとの数を 0 件も含めて並べる。読めなかった種類は理由を付けて言う（§28.3 と同じ）。
- 画面の言語は文書の言語に従う。ファイルは一つ。無い、二つ以上、読めないときは終了コード 1。

### 28.6 構成を測る（`chaff outline`）

文を直しても骨組みが元のままなら、生成文の形は残る。構成を変えたかどうかを、印象でなく数で示すために測る。
読み手は lint と同じ `buildDocument` の節（`doc.sections`）・文・箇条書きの範囲で、新しい読み手は作らない。

```bash
npx chaffjs outline before.md                  # 見出しの構成と形
npx chaffjs outline before.md after.md         # 2 つを並べ、形の値が前と後でどう動いたか
npx chaffjs outline before.md --compact        # 1 節 1 行
npx chaffjs outline before.md after.md --json  # before / after それぞれの path・language・unit・shape・outline
```

| 値 | 測り方 |
| --- | --- |
| 見出しの数 | 深さ 1 以上の節の数 |
| 節の平均 | 節ごとの本文の長さ（日本語は字数、英語は語数。`lengthOf` と同じ）の平均。本文の無い節（題だけの h1 など）は数えない |
| 箇条書き | 本文の長さのうち、箇条書きの項目の中にある文の割合（%） |
| 太字 | Markdown の強調（`**…**`）の数 |

- 構成の一覧は、見出しを深さで字下げし、行と、その節だけの本文の長さを付ける。最初の見出しより前の本文は、本文があるときだけ一行に出す（front matter や画像だけなら出さない）。
- 判定はしない。値が良いか悪いかは言わず、ファイルが読めれば終了コード 0。ファイルが無い、三つ以上、読めないときは 1。
- 画面の言語は最初の文書の言語に従う。

### 28.7 全面書き直しの中での使い方

生成文の形を構成から直す「全面書き直し」（skill と手引き「AIっぽさを直す」）は、chaff のこの 3 つで囲む。
書き直すのは AI か人で、chaff は控えと測りと照合だけをする。

1. 書く前に `facts` で事実の控えを取り、`outline` で元の構成を出す。
2. 書いた後に `outline <前> <後>` で構成の変化を、`--experimental` で AI っぽさの特徴を、前と後で並べる。
3. `compare <前> <後> --allow-dropped heading --allow-added heading` で、見出し以外の事実が落ちても足されてもいないことを確かめる。見出しは、わざと作り直した構成なので、落ちたものも足されたものも外す。

### 28.8 直す計画（`chaff fix-plan`）

指摘を見つけても、どう直すかが書き手ごと・AI ごとに違えば、直した結果を確かめにくい。直す方向をルールのデータとして持ち、指摘ごとに渡す。
chaff は書き直さない。計画を読む人か AI が書き直し、chaff は計画と確かめだけをする。

```bash
npx chaffjs fix-plan before.md --experimental          # 直す計画（Markdown）
npx chaffjs fix-plan before.md --experimental --json   # 同じものを JSON で
npx chaffjs fix-plan before.md --depth light           # 構成は残し、語と文だけを直す計画
```

- 直す方向はルールのファイルの `rewrite:` に言語ごとに書く。`direction`（直し方を一、二文で）、`pairs`（自分で書いた直す前と後の組を 2〜3 個）、`keep`（変えてはいけないもの）、`avoid`（書き直す人がやりがちな間違い）。AI っぽさのルールとよく出る読みやすさのルールには必須で、試験が確かめる。`rewrite:` の無いルールは `how_to_fix` を直す方向に使う。
- `rewrite.depth` は、その直す方向がどこまで深く書き直すかを書く。`light`（語と文を直す。構成と文体は残す）、`structure`（節・見出し・段落を組み替える）、`register`（文体を変える。です・ます → である、比べる言い方を外す、など）。深いほうは浅いほうを含む。書かなければ `light`（同梱、チーム（§18.7）、プラグイン（§18.8）のどのルールも同じ）。同梱のルールで構成を組み替えるものは `structure` と書く。知らない値は、同梱のルールなら読み込みで止まり、チームとプラグインのルールなら実行を止める。どちらも、書いた値と使える 3 つの値と意味を言う。
- 深さは `--depth <深さ>` か chaff.yaml の `fix_plan: { depth: <深さ> }` で決める（`--depth` が勝つ）。決めると、指摘の出たルールのうち深さがそれより深いものは直す方向を出さず、「決めた深さより深いルール」に名前と箇所の数だけを並べる。黙らせると、直したように見えるため。決めなければ、指摘の出たルールをすべて出し、勧める直し方の深さを書く。
- 直し方と深さの対応: 部分直し（Light）と節ごとの書き直し（Bold）は `light`、全面書き直し（Full）は `structure`、文体を変える（Register）は `register`。`--depth structure` は全面書き直し、`--depth register` は文体まで変える書き直しを選ぶ。`--depth light` では、chaff が全面書き直しを勧める文書でも構成を残し（理由 `depth-limit`）、文書全体の目印の数で Light か Bold を選ぶ。`register` は chaff からは勧めない（文体を変えたいかは書き手が決める）。
- `chaff rules --json` は各ルールの `rewrite_depth` と、深さの一覧 `rewrite_depths`（意味を ja と en で）を出す。`chaff explain` は `rewrite:` を持つルールの深さを言う。
- 語彙表の項目は、その言い回しだけの手がかりを `rewrite:` に持てる（`ai-tell` の「時間を溶かす」→「時間がかかった（何に、どれだけ）」）。計画には、`ai-tell` の指摘に名前の出た言い回しのものだけを出す。
- 計画の中身は次のとおり。
  - 守ること（事実、数、条件、名前を変えない。無い事実を足さない。分からない具体は作らずに書き手に聞く。書き直しは 2 回まで）
  - 勧める直し方とその理由
  - 文書全体の目印（`ai-generated-composite` とその入力、`bold-density` の指摘、`outline` と同じ構成の数）
  - 指摘のあったルールごとの、直す方向、変えないもの、やりがちな間違い、例の 1 組、見つけた箇所
  - 動かなかったルールと、直したあとの確かめのコマンド
- 勧める直し方: 指摘が無ければ「直すところなし」。`ai-generated-composite` が出ていれば全面書き直し。ジャンルが `blog/*` か `literature/essay` なら全面書き直し。文書全体の目印のルールが 2 つ以上出ていれば節ごとの書き直し。それ以外は部分直し。頼まれた内容が「全面的に」なら全面書き直しになることは、chaff には読めないので計画に言葉で書く。
- 確かめのコマンドは、書き直したものを `<名前>.rewritten.<拡張子>` に置いたものとして出す。深さが `structure` 以上の書き直しでは `compare` に `--distinct --allow-dropped heading --allow-added heading` を付ける。
- 決定的で、同じ文書なら同じ計画になる。どこにも送らない。ファイルは一つ。無い、二つ以上のときは終了コード 1。
- 画面の言語は文書の言語に従う。

### 28.9 AI らしさの簡易判定（`chaff ai-score`）

生成文に多い目印のうち、同じジャンルの人の文書にはめったに出ないものがいくつ出ているかを数え、低・中・高で言う。
**書いたのが AI かどうかは判定しない**（§25）。どの画面も、その旨を同じ場所に書く。

```bash
npx chaffjs ai-score draft.md                  # 段階と内訳
npx chaffjs ai-score draft.md --format json    # 同じものを JSON で（--json も同じ）
npx chaffjs ai-score docs/*.md --compact       # 1 ファイル 1 行
```

- **目印の候補**はルールのデータから選ぶ。グループ `ai-tells` のルール、`ai-generated-composite` の `from`、それに `yarn bench:ai` が見る記号の形（`bold-density` など）。`ai-generated-composite` と `ai-structure` は、ほかの目印を足し合わせるだけなので外す（同じ目印を二度数えないため）。文書の言語で動かないルールは挙げない。
- **人の文書と同じ条件で動かす。** 目印のルールは、`yarn rules:measure` が人の文書で測ったときと同じ段階（ジャンルの段階、ジャンルが止めるものは normal）で動かす。chaff.yaml の段階には従わない。
- **目印**は、出たルールのうち、同じジャンルのグループ（`blog/tech` なら `blog`）の人の文書で出た割合が 1 割以下のもの（`corpus/rules-measure.json`）と、`chaff outline` の構成の項目のうち人の記事の 9 割を超えたもの。1 割の線は構成の項目の線（p90）と同じで、どちらも「人の文書の 9 割には出ない」で数える。グループの人の文書が 10 本より少ないルールは比べない（1 本で 1 割を超えるため）。
- 構成の項目は、`ai-structure` が動くジャンルだけで比べる（基準はブログの記事）。ほかのジャンルでは、比べなかったことと理由を言う。
- 構成の項目と、同じ形を見るルール（節の長さの揃い方、太字の札、絵文字の見出し、3 項目の箇条書き）がどちらも出たときは、1 つに数える。
- **段階**: 目印が 3 つから中、5 つから高。`ai-generated-composite` の normal と relaxed の段階と同じで、試験がそろっていることを確かめる。人の文書と生成文の見本での分かれ方は `yarn ai-score:corpus` で数え直せる。
- **測らないとき**は段階を出さず、理由を言う。文書が短い（密度のルールと同じ床。日本語 500 字、英語 200 語）か、比べられる目印が 5 つ（高の境）より少ない（そのジャンルの人の文書が足りない）とき。
- 内訳には、出た目印ごとに件数と、人の文書の何本のうち何本に出たかを、構成の項目ごとに値と人の記事の何割を超えたかを出す。人の文書でもよく出る目印は、出ても数えないと書いて並べる。動かなかった目印は理由と一緒に挙げる（§17.4）。
- 人の文書での割合は、`corpus/rules-measure.json` から作ったモジュール（`src/ai-score/human-shares.ts`）で持つ。`yarn rules:measure --write` が測り直しと一緒に書き直し、試験が両者の一致を確かめる。実行中にファイルは読まない。
- lint の画面は、ファイルごとの報告の最後に 1 行で段階を出す（`--compact` では出さない）。`chaff grade` は出力ごとの結果に `aiScore` を入れ、要約に段階ごとの出力の数を、variant の表に行を足す（§29.3、§29.5）。合否には入れない。
- 測るだけなので、ファイルが読めれば終了コードは 0。ファイルが無い、読めない、`--format` が text でも json でもないときは 1。画面の言語は文書の言語に従う。

## 29. AI の評価に使う（eval の採点役）

状態: 使える。`chaff grade`（§29.3）、採点の基準（§29.4）、A/B と回帰（§29.5）、ライブラリの API と評価基盤への組み込み（§29.6）、再現の印（§29.7）。自作の比べる例は予定（#488）。

LLM の評価（eval）では、出力を model に採点させることが多い。model の採点は意味を読めるが、同じ出力に毎回同じ点を付けるとは限らず、なぜその点かも検算できない。
chaff の判定は同じ文書なら同じ結果になり、指摘ごとに行とルールと理由が付き、ルールの版も分かる。
だから model の採点を置き換えるのではなく、その横に置く採点役として使える。この節は、そのための入出力と決めごとを定める。
chaff 自身の原則（判定に model を使わない、書き換えない、動かなかったルールを黙らない）はそのまま守る。

### 29.1 機械の採点を model の採点の横に置く理由

| 性質 | model の採点 | chaff |
| --- | --- | --- |
| 再現 | 同じ出力でも点が揺れる。A/B の差が出力の差か採点の揺れか分からない | 同じ出力・同じルール・同じ設定なら同じ結果。差が出れば出力が変わった |
| 説明 | 点の理由は文章で返り、検算できない | 減点の一つ一つが指摘（行・ルール・理由）を指す |
| 版 | 採点用の model やプロンプトが変わると、過去の点と比べられない | ルールと設定のハッシュを結果に残す（§29.7）。比べられるかは機械で決まる |
| 費用 | 出力の数だけ API を呼ぶ | 手元で動く。API key も通信も要らない |
| 範囲 | 意味・正しさ・役に立つか | 数・日付・引用・構造・言い回しの形・読みやすさ。意味は読まない |

chaff が見ないもの（主張が正しいか、質問に答えているか）は、これまでどおり model か人が採点する。chaff はその手前で、機械で決まる失敗を先に落とす。

§25 は「単一スコアによる品質評価」を non-goal にしている。§29 の点はこれに当たらない。
点は文章の良さの尺度ではなく、チームが `grade:` に書いた重みで指摘を数えた和で、一点ごとに指摘を指す（§29.4）。
`grade:` を書かなければ点は出さず、合否と率だけを出す。chaff が既定の重みを持つと、それが「chaff の考える品質」として読まれるためである。

### 29.2 いま使えるもの

次の 5 つは 1 回の呼び出しで 1 つの出力を見る。多数の出力をまとめて採点するのは `chaff grade`（§29.3）で、中ではこれらと同じ処理を通る。
手引き「AI の評価（AI evals）に使う」に、どちらも実際の出力付きで置く。

| 見たいこと | コマンド | 機械が読む出力 | 終了コード |
| --- | --- | --- | --- |
| 形と読みやすさの指摘 | `chaff <file> --experimental --sarif <path>` | SARIF 2.1.0。`results[]` の `ruleId`（`chaff/<rule>`）・`level`・行と列 | `error` の指摘があれば 1 |
| 要約・書き換えで事実が落ちた・足された | `chaff compare <元> <出力> --json` | `ok`・`dropped[]`・`added[]`・`reformed[]`（§28.3） | 落ちた・足されたが一つでもあれば 1 |
| RAG の回答の引用が原文にあるか | `chaff cite <原文> <引用.json> --format json` | 引用ごとの `status`（一致は `ok`）と `line`（§27.5） | 一つでも外れれば 1 |
| 直す指示を再生成の段に渡す | `chaff fix-plan <file> --experimental --json` | ルールごとの直す方向・変えないもの・箇所（§28.8） | 0 |
| 構成の形 | `chaff outline <file> --json` | 見出しの数・節の平均・箇条書きの割合・太字（§28.6） | 0 |

lint そのものには `--json` が無い。指摘を機械で読むときは SARIF を使う。
SARIF には動かなかったルールが入らないので、それが要るときは画面の最後の行（`N rules not run`）を読む。
試験中のルールは `--experimental` を付けないと動かず、動かなかったルールに数えられる。

### 29.3 `chaff grade`

```bash
npx chaffjs grade items.jsonl                          # 合否と率の要約を画面に
npx chaffjs grade items.jsonl --out results.jsonl      # 出力ごとの結果を JSONL に
npx chaffjs grade items.jsonl --json                   # 要約を JSON で
npx chaffjs grade items.jsonl --compact                # 1 出力 1 行（id・合否・理由）と合計
npx chaffjs grade items.jsonl --format markdown        # 要約を Markdown で（PR のコメント用）
npx chaffjs grade items.jsonl --variant-key model      # model の欄で出力を分け、並べて比べる（§29.5）
```

`--experimental` と `--genre` は lint と同じに効き、`stamp` の `settings` に入る。
`--format` は `text`（既定）・`json`・`markdown` のどれか。`--json` は `--format json` と同じ。知らない値は終了コード 2。

**入力。** 1 行に 1 つの出力を書いた JSONL。

| 欄 | 必須 | 意味 |
| --- | --- | --- |
| `id` | 必須 | 出力の名前。ファイルの中で（`variant` があれば variant ごとに）一意。A/B ではこれで組を作る |
| `output` | 必須 | 採点する出力の本文。Markdown として読む |
| `reference` | 任意 | 事実の元になった文書（要約や書き換えの元）。あれば `compare` で照合する |
| `sources` | 任意 | 原文の名前と本文の組 `{ "<名前>": "<本文>" }`。引用の照合に使う |
| `citations` | 任意 | 出力が引いた箇所 `[{ "source", "address", "quote" }]`。`source` は `sources` の名前で、原文が一つなら省ける |
| `language` | 任意 | `ja` / `en`。無ければ本文から推定する（§8） |
| `genre` | 任意 | ジャンル。無ければ `chaff.yaml`、それも無ければ既定 |
| `contexts` | 任意 | 回答が拠るはずだった、検索で取った一節の配列 `["…", "…"]`。回答の事実をこの中に探す（下の「contexts との照合」）。空の配列は「一節が取れなかった」で、欄が無いのとは違う |
| `variant` | 任意 | どの prompt・model・設定の出力か（空でない文字列）。`--variant-key <欄>` で別の欄（`model`、`prompt` など）を使える。一行にでもあれば、どの行にも要る（§29.5） |

#488 の案は `sources` だけを挙げていたが、`citations` を別の欄にした。
どの文が引用かを本文から読み取るのは意味の判定になるので、chaff は出力から引用を推測しない。構造化した出力で引用を返させるのは、呼び出す側の仕事とする。
`citations` が無ければ、引用の照合は「動かなかった（引用が渡されていない）」と書いて合否に数えない（§17.4）。
`citations` があって `sources` が無い行は、照らす原文が無いので読めない入力（終了コード 2）とする。
原文は名前が `.txt` で終われば番号で読むテキストの文書、それ以外は Markdown として読む（`chaff tree` がファイルの拡張子で決めるのと同じ）。

**出力ごとの結果。** `--out` の 1 行。形は次のとおり（値は説明のためのもの。実際の出力は手引きにある）。

```json
{
  "id": "q3",
  "language": "en",
  "genre": "blog/tech",
  "size": { "unit": "word", "value": 33 },
  "findings": [{ "rule": "closing-cliche", "level": "warning", "line": 4, "message": "Closes with \"in conclusion\"" }],
  "rates": { "closing-cliche": 30.3 },
  "notRun": [{ "rule": "empty-conclusion", "reason": "it reads meaning; npx chaff test runs it" }],
  "facts": { "dropped": [{ "kind": "date", "text": "July 14, 2026", "line": 5 }], "added": [], "reformed": 1 },
  "citations": { "checked": 2, "failed": [{ "address": "2.2", "quote": "…", "status": "quote-not-found" }] },
  "score": { "penalty": 3, "items": [{ "points": 3, "rule": "closing-cliche", "line": 4 }] },
  "pass": false,
  "failedBecause": ["facts.dropped 1 > 0", "citations.failed 1 > 0"],
  "stamp": { "chaff": "…", "rules": "sha256:…", "settings": "sha256:…" }
}
```

- 率（`rates`）は 1,000 単位あたりの指摘の数。単位は日本語が字、英語が語で、lint の長さ（`lengthOf`）と同じ数え方をする。短い出力と長い出力を同じ物差しで並べるため。
- `notRun` はその出力で動かなかったルールと理由。`reference` が無いときの事実の照合（`compare`）、`citations` が無いときの引用の照合（`cite`）もここに入る。
- `facts` は `compare` の結果をそのまま入れる。`reference` が無ければ `null`。
- `contexts` は、入力に `contexts` があるときだけ入る（無い出力の結果の形は変えない）。中身は下の「contexts との照合」。
- `score` は `grade:` があるときだけ入る（§29.4）。
- `aiScore` は AI らしさの簡易判定（§28.9）。`level`（`low` / `medium` / `high`、測らなければ `null`）、`notScored`（`too-short` か `no-baseline`、測れば `null`）、`signs`、`compared`、`shown`（数えた目印。構成の項目は `structure:<項目>`）。合否には入らない。この欄の無い前の版の結果も `--baseline` で読める。
- `failedBecause` は、どの条件に何件引っかかって落ちたかを並べる。

**要約。** 画面か `--json` に出す。出力の数、通った数、落ちた `id` の一覧を出す。
ルールごとの率（全出力の指摘の和を全出力の長さの和で割る）と、その指摘があった出力の数も出す。
率は単位ごとに分ける。日本語の出力（字）と英語の出力（語）が混ざったファイルでも、字と語を足さない。
落ちた・足された事実の種類ごとの数、外れた引用の数、動かなかったルールの和集合、`stamp` を添える。
`contexts` のある出力があれば、その数、照らした事実の数、どの一節にも無かった事実の種類ごとの数（`contexts`）も添える。
AI らしさ（§28.9）の段階ごとの出力の数と、測らなかった出力の数（`aiScore`）も添える。合否には入れない。

**合否。** `grade:` が無いときは、次のどれか一つでも当たれば落ちる。今の版で手引きのスクリプトが使う条件と同じにする。

- `error` の指摘がある（`total-mismatch` などの矛盾、`required-sections` など）
- `reference` に対して事実が落ちた・足された
- `citations` の引用が一つでも外れた
- `contexts` のどの一節にも無い事実がある

`warning` と `info` の指摘は合否に入れず、率として出す。言い回しの形は一つの出力の良し悪しを決めるものではなく、prompt や model を比べる量として使う。

**contexts との照合（RAG の回答が、渡した一節に拠っているか）。** Ragas の faithfulness のうち、機械で決まる部分だけを受け持つ。

- 回答から、`compare` と `facts` と同じ読み方で事実を取り出す。照らす種類は数・日付・時刻・URL・コード・固有名詞・引用。見出し・条項の参照・脚注は回答の形であって述べた事柄ではないので照らさない。
- 引用以外の事実は、一節ごとに `compare --distinct` と同じに照らし、どれか一つの一節が述べていれば支えられた（`supported`）とする。支えた最初の一節の番号（0 から）を付ける。1,200 円と１,２００円のように書き方だけ違う事実は同じ事実とする。
- 引用（「」や "" の中）は、どれかの一節に一字一句あるときだけ支えられたとする。幅の違いと空白の数は問わない（引用の鍵と同じ）。
- どの一節にも無い事実を `unsupported` に並べる（形は `facts` の `dropped`・`added` と同じ）。`contexts` が空の配列なら、照らした事実はすべて `unsupported` になる。
- 意味は読まない。事実を一つも含まない文が一節に支えられているかは分からないので、その数を `uncheckedSentences` に入れ、`notRun` に `contexts` として理由付きで出す。回答か一節で読み切れなかった種類（品詞が無くて名前を読めない、など）も同じに出す。`contexts` が無い出力では、`contexts` を「動かなかった」に入れる。
- 結果の形: `{ "passages": 2, "checked": 6, "supported": [{ "kind", "text", "line", "passage" }], "unsupported": [{ "kind", "key", "text", "line", "allowed" }], "uncheckedSentences": 1 }`。
- 「数があっている」は「正しい」ではない。一節にある数を別の物の数として書いた回答は、ここでは支えられたことになる。意味の照合は model か人が受け持つ。

**終了コード。**

| コード | 意味 |
| --- | --- |
| 0 | すべての出力が通った |
| 1 | 落ちた出力がある |
| 2 | 入力が読めない（ファイルが無い、JSON でない行、`id` の欠け・重複、`output` が文字列でない、知らない `language`・`genre`・`source`、出力が 1 行も無い、`chaff.yaml` の書き誤り） |

他のコマンドは使い方の誤りも 1 で返すが、`grade` は 1 と 2 を分ける。CI の門で「出力が悪い」と「採点が動いていない」を取り違えないためである。
読めない行は一つ目で止めず、すべての行を行番号付きで標準エラーに並べる。

### 29.4 採点の基準（`chaff.yaml` の `grade:`）

```yaml
grade:
  rules:
    total-mismatch: { max: 0 }             # 1 件でもあれば落とす
    closing-cliche: { max: 0, weight: 3 }  # 落とし、1 件 3 点
    ai-tell: { max_rate: 5, weight: 2 }    # 1,000 字（語）あたり 5 件を超えたら落とす
    max-sentence-length: { weight: 1 }     # 落とさず、1 件 1 点
  required_sections: [結論, 根拠]          # 無ければ落とす
  facts:
    dropped: 0                             # 落ちてよい事実の数
    added: 0
    allow_dropped: [heading]               # 数えない種類（--allow-dropped と同じ）
  citations:
    failed: 0
    required: true                         # sources があって citations が無い出力を落とす
  contexts:
    unsupported: 0                         # どの一節にも無くてよい事実の数
    allow_unsupported: [name]              # 数えない種類
    required: true                         # contexts が無い出力を落とす
  penalty: 10                              # 点の和がこれを超えたら落とす
```

- **点は減点の和だけ。** 100 点から引く形にしない。満点を置くと「何点なら良い文章か」という尺度に読まれ、§29.1 の線を越える。0 は「数えた指摘が無い」という意味になる。
- **一点ごとに指摘を指す。** `score.items` は `points`・`rule`・`line` を持ち、和が `penalty` に一致する。指摘に結び付かない点は作らない。
- `max` は 1 出力あたりの件数の上限、`max_rate` は 1,000 単位あたりの上限、`weight` は 1 件あたりの点。どれも省ける。`grade.rules` に無いルールは率として出すだけで、合否にも点にも入れない。
- `grade:` を書くと、§29.3 の既定の合否（`error` の指摘で落とす）は使わない。書いたものだけで決める。基準が二重になると、なぜ落ちたかを `grade:` から読み取れなくなる。
  中身の無い `grade:` も書いたものとして扱い、既定の合否を止める（空の基準で、`required_sections` だけが効く）。
- `max_rate` は丸める前の率と比べる。表示の率は小数 1 桁に丸めるが、上限をわずかに超えた出力を丸めで通さないため。
- `required_sections` の照合は、最上位の `required_sections` と同じ部分一致（§10）。`grade:` に無ければ最上位のものを使う。
- 無いルールの名前や、その言語で動かないルールを書いたときは、他の設定と同じく標準エラーに言う。そのルールは `notRun` に理由付きで出る。
- `facts` と `citations` も、書いた上限だけで決める。`facts:` に `dropped` を書かなければ、落ちた事実は合否に入らない。`allow_dropped`・`allow_added` は `compare` の `--allow-dropped`・`--allow-added` と同じく、その種類の事実に `allowed: true` を付けて数えない。
- `citations.required` が真のとき、`sources` があって `citations` が無い出力は `citations.required` で落ちる。
- `contexts` も書いた上限だけで決める。`unsupported` を書かなければ、一節に無い事実は合否に入らない。`allow_unsupported` の種類は `allowed: true` を付けて数えない。`required` が真なら、`contexts` の無い出力は `contexts.required` で落ちる。
- 読めない値（数でない上限、知らない事実の種類、知らないキー）が一つでもあれば、どの出力も採点せずに終了コード 2 で終わり、場所（`grade.rules.ai-tell.max_rte` のような道筋）を標準エラーに並べる。書き誤った上限が黙って効かないと、落とすはずの出力が通るため。
- `failedBecause` は条件の名前と数で書く: `rules.<id> N > max`、`rules.<id>.rate R > max_rate`、`required_sections.missing N > 0: <見出し>`、`facts.dropped N > 上限`、`facts.added N > 上限`、`citations.failed N > 上限`、`citations.required: …`、`contexts.unsupported N > 上限`、`contexts.required: no contexts given`、`score.penalty P > penalty`。
- 要約には全出力の点の和（`penalty`）が入る。画面では `--compact` の 1 行ごとにも点を出す。
- 基準の中身（重みと上限）は `stamp` の `settings` に入る。基準を変えた前後の点は比べない（§29.5）。
- **問題の種類ごとの基準（`tasks`）。** `tasks: { <名前>: <基準> }` の各値は最上位と同じ形（`tasks` は入れ子にできない）。項目が `"task": "<名前>"` を持つと、その task の基準で採点し、結果に `task` を残す。task が書いたキーは最上位の同じキーを丸ごと置き換え、書かないキーは最上位を継ぐ。`rules` だけは規則 id ごとに置き換え、task が書かない id は最上位のまま効く。基準に無い task や文字列でない `task` は入力の誤りで、終了コード 2。`task` の無い項目は最上位の基準で採点する。

### 29.5 A/B と回帰

```bash
npx chaffjs grade prompt-a.jsonl --out a.results.jsonl
npx chaffjs grade prompt-b.jsonl --baseline a.results.jsonl   # B を A と比べる
```

- `--baseline` に渡すのは前の回の結果（`--out` の JSONL）で、入力ではない。前の回を採点し直さず、その回の `stamp` のまま比べるため。
- 組は `id` で作る。片方にしか無い `id` は「比べられない」として並べ、回帰には数えない。
- 画面には、ルールごとの率の前と後と差、指摘が増えた出力の `id`、通っていたのに落ちた出力を並べる。新しく落ちた・足された事実と、新しく外れた引用も並べる。
- **回帰とは** 次のどれか。前に通った出力が落ちた。`grade.rules` に書いたルールの指摘が、どれかの出力で増えた。点の和が増えた。`grade.rules` に無いルールの増減は表に出すが、回帰にしない。
- `stamp` の `rules` か `settings` が前の回と違えば、比べずに終了コード 2 で終わる。ルールや基準が変わった差を、prompt や model の差として読ませないため。`--allow-stamp-mismatch` を付ければ比べるが、そのことを画面の先頭（標準エラー）に出す。
- 前の回の結果が読めない（`--out` の形でない行がある、同じ `id` が二度ある、1 行も無い）とき、結果ごとの `stamp`（chaffjs の版も含む）が混ざっているときも、採点を始める前に終了コード 2 で終わる。1 回分の結果でないものは `--allow-stamp-mismatch` でも比べない。
- 組にした `id` でも、`language` か `genre` が前の回と違えば、同じ課題を同じ読み方で採点したことにならないので比べない（「言語かジャンルが違う」として並べる）。
- 率は、組になった出力だけで単位ごとに求める（§29.3 の要約と同じ数え方）。
- 新しく落ちた・足された事実は、種類と中身が同じ事実を前の回より多く落とした分だけを並べる。`allowed` の事実は並べない。
- 回帰の理由は `<id>: passed, now fails`、`rules.<id>: more findings in <id>…`、`score.penalty 前 → 後` の形で並べる。
- `--json` では要約に `baseline` の欄を足し、組の数・比べられなかった `id`・ルールごとの動き・新しく落ちた／通った `id`・出力ごとの新しい事実と引用・点の和の前後・回帰の理由を入れる。`--compact` では回帰を 1 行ずつ出す。
- 終了コード: 回帰が無ければ 0、あれば 1、比べられなければ 2。prompt や model の変更を CI で止める門に使う。

```yaml
# .github/workflows/eval.yml の一段（予定の使い方）
- run: npx chaffjs grade outputs.jsonl --baseline eval/baseline.results.jsonl
```

**variant を並べる（同じ入力での横並び）。** `--baseline` は同じ課題を時間をおいて 2 回採点したものを比べる。
同じ回の中で、複数の prompt や model の出力を同じ課題で並べるのが variant である（promptfoo の matrix と同じ使い方）。

```bash
npx chaffjs grade outputs.jsonl                        # 各行の variant の欄で分ける
npx chaffjs grade outputs.jsonl --variant-key model    # model の欄で分ける
```

- 一行にでも `variant`（`--variant-key` を渡せばその欄）があれば、すべての行に要る。無い行は、どの列にも入らない出力になるので読めない入力（終了コード 2）とする。`--variant-key` を渡したときは、どの行にも要る。
- `--variant-key` に入力の他の欄（`id`・`output`・`reference`・`sources`・`citations`・`language`・`genre`）は使えない（終了コード 2）。
- `id` は variant ごとに一意であればよい。同じ `id` が同じ variant に二度あれば読めない入力（終了コード 2）。
- 出力ごとの結果（`--out`）には `variant` が入る。`--baseline` は `id` と `variant` の組で前の回と組にする。
- 比べるのは、すべての variant にある `id` だけにする。どれかの variant に無い `id` は「比べなかった」として、無かった variant と並べる。全員にあっても `language` か `genre` が違えば比べない。列ごとに違う課題を数えると、率や通った割合が課題の差を含んでしまうため。
- variant ごとに、比べた出力の数・通った数と割合（百分率、小数 1 桁）・落ちた事実と足された事実の数（`allowed` を除く）・照らした引用と外れた引用の数・`contexts` のある出力があれば照らした事実とどの一節にも無かった事実の数・`grade:` があれば点の和・AI らしさ（§28.9）の段階ごとの出力の数を出す。どれも §29.3 の要約と同じ数え方で、比べた出力だけから求める。
- ルールごとの率は単位ごとに variant を並べる。どの variant にも指摘の無いルールは出さない。
- 合否が分かれた `id`（ある variant で通り、別の variant で落ちた）を、通った variant と、落ちた variant ごとの `failedBecause` とともに並べる。
- 通った割合は点ではない。0〜1 の点や順位は出さない（§29.4、§29.8）。
- 画面では要約の後に表を出す。`--compact` では合否が分かれた `id` を `disagree<TAB>id<TAB>pass …<TAB>fail …` の形で 1 行ずつ出す。`--format json` では要約に `variants` の欄（`variants`・`compared`・`missing`・`readOtherwise`・`columns`・`rules`・`disagreements`）を足す。`--format markdown` では同じ表を Markdown の表にする。
- 終了コードは variant が無いときと同じ（すべて通れば 0）。`--baseline` があれば回帰で決まる。

### 29.6 ライブラリの API（`chaffjs/grade`）

```ts
import { grade } from "chaffjs/grade";

const result = await grade(output, { reference, sources, citations, language: "en", config: "chaff.yaml" });
if (!result.pass) console.log(result.failedBecause);
```

- 返すものは §29.3 の 1 行と同じ形。CLI とライブラリで結果がずれないように、`chaff grade` と `grade()` は同じ関数（1 出力を採点する `gradeItem`）を同じ設定と `stamp` で呼ぶ。同じ出力なら `--out` の 1 行と `grade()` の戻り値は一致する。
- 引数は本文と、`id`（省けば `output`）・`reference`・`sources`・`citations`・`contexts`・`language`・`genre`・`variant`（結果にそのまま残す）・`experimental`・`config`（`chaff.yaml` のパスか、読んだ後の設定）。
  ファイルを読むのは `config` にパスを渡したときだけで、作業場所の `chaff.yaml` を探しには行かない。ファイルに書くことはない。
  パスを渡したときは、コマンドと同じくハウススタイルを当て、プラグインを読み込む。読んだ後の設定を渡したときも、設定の誤りはコマンドと同じに確かめる。
- `experimental` を省くと `chaff.yaml` の `experimental` に従う。`genre` は出力ごとのジャンルで、`chaff grade --genre` のように実行全体のジャンルではない。
- `chaff grade` が終了コード 2 で断る入力（読めない引用、知らない言語・ジャンル、書き誤った `grade:` や `chaff.yaml`、読み込めない言語パッケージ）では、`GradeInputError` を投げる。`problems` に理由を並べ、行番号は付けない。
- 非同期にする。言語パッケージと品詞の解析器を、初めて使うときに読み込むため（§17）。同じ設定での 2 回目からは、言語パッケージの読み込みとルールのハッシュを使い回す。
  使い回すのは同じ設定のオブジェクト、パスなら同じファイルの同じ更新時刻のときだけにする。中身が同じでも置き場所が違えば、読み込むプラグインのコードが違いうるため。
- `chaff.yaml` の `language` と `by_path` の言語は、採点の前に読み込む。入っていない言語パッケージは、`chaff grade` では終了コード 2、`grade()` では `GradeInputError` になる。
- 置き場所は `chaffjs/grade` とし、`chaffjs/api` には入れない。`chaffjs/api` はプラグイン API（§6）の型と `defineRule` を出し、`API_VERSION` がその互換を守っている。
  そこに採点の関数を足すと、プラグインの互換と採点の結果の互換が同じ番号で縛られる。採点の結果の形は chaffjs の版（semver）で守る。

**variant を並べる関数（`compareVariants`）。** `chaff grade` が variant のあるファイルに出す比べ方（§29.5）を、結果の並びから作って返す。返す形は `--format json` の `variants` の欄と同じ。

```ts
import { grade, compareVariants } from "chaffjs/grade";

const results = [await grade(a, { id: "q3", variant: "prompt-a", reference }), await grade(b, { id: "q3", variant: "prompt-b", reference })];
const table = compareVariants(results); // または compareVariants({ "prompt-a": resultsA, "prompt-b": resultsB })
```

- 渡すものは、`variant` の付いた結果の配列（`grade()` に `variant` を渡したもの、または `--out` の行）か、variant の名前ごとの結果の配列。後の形では名前が各結果の `variant` に優先する。
- `id` の無い結果、`variant` の無い結果、同じ variant に同じ `id` が二度ある結果、結果が一つも無いときは、`GradeInputError` を投げる。コマンドが終了コード 2 で断る入力と同じ扱い。
- ファイルを読まず、書かず、採点もしない。結果を並べるだけなので同期の関数にする。

**採点役の形（`toScorer`）。** 評価基盤の多くは、採点役に「点・合否・理由・付帯情報」の形を求める。`chaffjs/grade` の `toScorer(result)` は、結果の 1 行をその形に写す。写しであって、元の結果の形は変えない。

| 欄 | 中身 |
| --- | --- |
| `name` | `chaff` |
| `score` | 通れば 1、落ちれば 0。`grade:` があっても点の和を 0〜1 に写さない（下の理由） |
| `pass` | 結果の `pass` |
| `reason` | `passed` か `failed: <failedBecause を ; でつなぐ>`、ルールごとの指摘の数、`grade:` があれば点の和を ` — ` でつなぐ |
| `metadata` | `pass` を除いた結果の 1 行すべて（指摘、率、動かなかったもの、事実、引用、点の内訳、`stamp`） |

CLI から使う基盤（Python の DeepEval・Inspect AI など）は、`--out` の 1 行から同じ写しを作る。手引きの例はその作り方を一つの関数にしてある。

**評価基盤への組み込み。** 例は `examples/evals/` に置き、手引きから指す。どれも `grade()` か `chaff grade` を呼ぶだけで、chaff の側に基盤ごとの処理は持たない。基盤のパッケージはこのリポジトリに入れない。

| 基盤 | 形 |
| --- | --- |
| promptfoo | `type: javascript` の assertion（`promptfoo/chaff-assertion.cjs`）から `grade()` を呼び、`toScorer` の `pass`・`score`・`reason` を返す |
| autoevals・Braintrust | `({ output, expected }) => { name, score, metadata }` の採点役（`autoevals/chaff-scorer.mjs`）。`expected` を `reference` にする |
| evalite | `createScorer` の採点役（`evalite/chaff.eval.ts`） |
| Langfuse | trace に `langfuse.score.create()` で `score` と `reason` を付ける（`langfuse/push-score.mjs`、コードのみ） |
| DeepEval | `chaff grade` を呼ぶ `BaseMetric`（`deepeval/chaff_metric.py`） |
| Ragas | `Faithfulness` の横に `compare` の照合を置く（`ragas/chaff_with_faithfulness.py`、コードのみ） |
| Inspect AI | `chaff grade` を呼ぶ `@scorer`。結果の 1 行を `Score` の `value`・`explanation`・`metadata` にする（`inspect/chaff_scorer.py`） |
| OpenAI Evals | `samples.jsonl`（`input`・`ideal`）と生成した出力を §29.3 の JSONL に変え、`ideal` を `reference` にする（`openai-evals/`） |
| GitHub Action | `chaff grade --baseline` を走らせ、終了コードで止める（`examples/evals/README.md`） |

lm-evaluation-harness と Arize Phoenix には専用の例を置かない。出力を `grade()` か `chaff grade` で採点し、ほかの指標と同じに載せるだけで足りる。
promptfoo の assertion、autoevals の採点役、OpenAI Evals の変換は、通信も API key も使わずに試験する。

promptfoo の `score` に点の和を 0〜1 に写したものを使わないのは、写し方を chaff が決めると、それが満点のある尺度になるためである（§29.4）。

### 29.7 再現の印（`stamp`）

結果の 1 行と要約の両方に、次を入れる。

| 欄 | 中身 |
| --- | --- |
| `chaff` | chaffjs の版と、使った言語パッケージの版（`chaff --version` と同じ） |
| `rules` | 使ったルールの定義の SHA-256。同梱の言語（ja・en）と入力が名指した言語ごとの、ルールの定義（`rules/*.yaml`、`custom_rules`、プラグインのルール）と語彙表、`genres.yaml`、文書の種類（`profiles/*.yaml`）から作る |
| `settings` | 実際に効いた設定の SHA-256。ルールごとの強さと数値の上限、ルールのオプション、`--experimental`、ジャンル、言語、文書の種類、ハウススタイル（名前と、それが決めた段階・数値・オプション）、チームの語（`jargon`・`prefer`・`required_sections`・`names`）、`by_path`、`grade:` から作る。キーを並べ替えてから作り、順番やコメントの違いでは変わらない。判定役の model や設定ファイルの場所は入れない |

比べるのは、`rules` と `settings` が同じ結果どうしだけにする。chaffjs の版が違っても、`rules` と `settings` が同じなら比べてよい。
出力ごとの `language` と `genre` は入力の一部で、`settings` には入らず結果の行に残る。A/B はこの二つが違う組を比べない（§29.5）。
検出のコード（TypeScript の detector やプラグインのコード）は `rules` に入らない。コードだけを直した版上げでは `rules` が変わらないので、版の違う結果を比べるときは `chaff` の欄も見る。
画面の文言の直しのような、判定に関係しない版上げで過去の結果を捨てさせないためである。

### 29.8 やらないこと

- **採点の中で model を使わない。** `grade` は `chaff test` を呼ばず、呼ぶためのオプションも作らない。
  意味を読む採点が要るなら、呼び出す側の評価基盤が model の採点を走らせ、chaff の結果と並べる。同じ出力に同じ結果を返すという前提を、一つのオプションで崩さないため。
- 出力を書き換えない。直す指示は `fix-plan` が出し、書き直すのは呼び出す側。
- 「AI が書いた」と判定しない。`ai-generated-composite` は疑いの目印で、率として出すだけ（§25）。
- 既定の重みや満点を持たない（§29.1）。
- 評価基盤の仕事を持たない。結果を見る画面、回ごとの結果をためる置き場、model の採点や 0〜1 の点、trace や span との連携、ベンチマークの課題の定義は、評価基盤の側に置く。chaff は `--out` の行と要約（JSON・Markdown）を渡すところまでにする。
- 公開ベンチマークの点や順位を出さない。#488 の自作の例（二つの prompt や model の出力を同じ題で並べたもの）は使い方を示すためのもので、model の順位ではない。

### 29.9 いまの状態

| 項目 | 状態 |
| --- | --- |
| 出力ごとの指摘（SARIF）、`compare --json`、`cite --format json`、`fix-plan --json`、`outline --json` | 使える（§29.2） |
| 矛盾を見るルール（`total-mismatch`、`percent-sum-mismatch`、`date-weekday-mismatch`、`announced-count-mismatch`） | 使える。試験中なので `--experimental` で動く。増やす作業は #484 |
| 多数の出力を回して集める | `chaff grade` に置き換えた |
| `chaff grade`、入力の JSONL、出力ごとの結果、要約、終了コード | 使える |
| `grade:` の基準 | 使える |
| `--baseline` と回帰の終了コード | 使える |
| `contexts` との照合（`unsupported`、`grade.contexts`） | 使える |
| variant を並べる（`--variant-key`、`--format markdown`、`compareVariants()`） | 使える |
| `grade()` | 使える（`chaffjs/grade`） |
| `stamp` | 使える |
| 評価基盤の例（promptfoo・autoevals・evalite・Langfuse・DeepEval・Ragas・Inspect AI・OpenAI Evals・GitHub Action）と `toScorer` | 使える（`examples/evals/`） |
| 自作の比べる例 | 予定（#488 の 5） |

## 30. ブラウザで動かす（`chaffjs/browser` と playground）

`chaffjs/browser` は、ファイルシステムもサーバーも無いウェブページの中で、一つの文章を `chaff <file>` と同じに
検査する入口。検査する文章はどこにも送らない。

```ts
import { check, setupBrowser } from "chaffjs/browser";

setupBrowser({
  files: async (packageName) => (await fetch(`/files/${packageName}.json`)).json(),
  kuromojiDictionaryUrl: "https://example.com/kuromoji/",
});
const result = await check(text, { genre: "business/report" });
```

### 30.1 ファイルの渡し方

- chaff と言語パッケージが動きながら読むファイル（ルール、ジャンル、文書の種類、スタイル、語彙表）は、
  `setupBrowser` の `files` が、パッケージ名ごとに「パッケージの中のパス → 本文」の形で返す。`files` は要るときに
  呼ばれ、返したものは持っておく。chaffjs の分は最初の検査で、言語パッケージの分はその言語の文章を最初に検査する
  ときに要る。
- `node scripts/browser-files.ts <出力先>` が、`<出力先>/files/<パッケージ名>.json`（chaffjs、`@chaffjs/lang-ja`、
  `@chaffjs/lang-en`）と、kuromoji の辞書（`<出力先>/kuromoji/`）を書く。
- `kuromojiDictionaryUrl` は日本語の品詞解析に使う kuromoji の辞書の置き場所。`/` で終わる絶対 URL でなければ
  `setupBrowser` が止まる。`setupBrowser` の前に `check` を呼んでもエラーになる。

### 30.2 検査（`check(text, options)`）

| 指定 | 意味 |
| --- | --- |
| `language` | `ja` か `en`。省けば、コマンドと同じく文章から推定する |
| `genre` | `--genre` と同じ |
| `config` | chaff.yaml の中身を読んだもの。省けば、chaff.yaml が無いときと同じ |
| `path` | 文書の名前。Markdown 向けのルールは `.md` の名前でだけ動く。省けば `document.md` |
| `experimental` | `--experimental` と同じ |

返すもの:

- 決めた言語とジャンル。
- 指摘。`chaff grade` の指摘の形（ルール、段階、行、桁、メッセージ）に、ルールの名前・理由・直し方と、指摘の箇所の文字列を足したもの。
- AI らしさの簡易判定。`chaff grade` の形に、lint の画面と同じ見出し、目印の数の行、書いた人を判定しないという注記を足したもの（§28.9）。
- 動かなかったルールと、その理由（「0 件」を「確かめて問題なし」に見せないため）。

ブラウザでは当てはめないもの:

- chaff.yaml のうちファイルを読む設定（`plugins`、`include`、`by_path`）。当てはめず、動かなかったものとして
  理由と一緒に返す。
- チームの正規表現（`custom_rules`）の時間の上限。ブラウザには止める仕組み（`node:vm`）が無いため。暴走すると
  知られている形を使う前に断るのは、コマンドと同じ。

### 30.3 バンドラ

package.json の `browser` 欄で、ファイルを読むモジュール、言語パッケージを名前で読み込むモジュール、検出器の一覧、
正規表現の時間の上限、作業フォルダ、`node:path` を、ブラウザ向けのものに差し替える。検出器のフォルダは実行中に
数えられないので、ビルドのときに `import.meta.glob` で並べる。`browser` 欄と `import.meta.glob` を読むバンドラ
（Vite）向け。読み込める言語パッケージは `@chaffjs/lang-ja` と `@chaffjs/lang-en`。

### 30.4 playground

サイトの `/<言語>/playground/` は、`chaffjs/browser` でページの中の文章を検査する。

- 文章を書くか見本を選び、言語（文章から推定・日本語・英語）とジャンル（選ばなければ chaff に任せる）を選んで
  検査する。見本はこのページのために書いた文章で、chaff が見つける誤りを含む。`test/test_playground_samples.ts`
  が、どの見本にもまだ指摘が出ることを確かめる。
- 出すもの: AI らしさの簡易判定、行ごとの指摘（段階、ルールの名前、行:桁とルールの id、メッセージ、理由、直し方）、
  動かなかったルールとその理由。
- chaff のファイルと kuromoji の辞書は、サイトのビルドのたびに `scripts/browser-files.ts` が `public/playground/`
  に書き、ページはそこから取る。ほかに通信はしない。
- `node scripts/browser-size.ts site/dist`（サイトのビルドの後）は、ページがダウンロードさせる量（すぐ読む
  スクリプト、最初の検査で読むスクリプト、chaff のファイル、辞書）を、そのままの大きさと gzip した大きさで測る。
