import type { ProseDocument } from "../plugin.ts";
import type { Uses } from "../word-use.ts";
import { patternsOf } from "./orthographic-variant-open.ts";

/** Lexicon: idioms written as noun, particle and verb (気をつける). The verb there is compared apart from the verb on its own. */
const IDIOM = "orthographic-variant-idiom";
/** Lexicon: verbs whose て-form opening a sentence before a comma is a conjunction (あわせて、). */
const CONJUNCTION = "orthographic-variant-conjunction";
/** Lexicon: verbs whose judging use (〜とみられる, 増加がみられる) is written in kana while the verb (資料を見る) keeps its kanji. */
const JUDGING = "orthographic-variant-judging";
/** Lexicon: katakana spellings of a word that name a sense of their own (モノ for goods, beside the formal noun もの). */
const SENSE = "orthographic-variant-katakana-sense";
/** Lexicon: verbs whose て-form after を or で, with no verb after it, is 以て (決意をもって). Compared apart from the verb. */
const MEANS = "orthographic-variant-means";
/** Lexicon: the humble する (いたす), a helper after と (議題といたします) as it is written onto a noun. */
const LIGHT_VERB = "orthographic-variant-light-verb";

/** The word lists that set a word's use apart (word-use.ts), for the document's genre. */
export const usesOf = (doc: ProseDocument, genre: string | undefined): Uses => ({
  idioms: new Set(patternsOf(doc, IDIOM, genre)),
  conjunctions: new Set(patternsOf(doc, CONJUNCTION, genre)),
  judging: new Set(patternsOf(doc, JUDGING, genre)),
  senses: new Set(patternsOf(doc, SENSE, genre)),
  means: new Set(patternsOf(doc, MEANS, genre)),
  // Words no hand holds (こと): a MEANS verb after を on one is 以て (採用することをもって).
  unheld: new Set(patternsOf(doc, "orthographic-variant-means-unheld", genre)),
  lightVerbs: new Set(patternsOf(doc, LIGHT_VERB, genre)),
  // 〜ことなく closes an adverbial phrase; it is not the adjective 無い (効果の無い).
  adverbials: new Set(patternsOf(doc, "orthographic-variant-adverbial", genre)),
});
