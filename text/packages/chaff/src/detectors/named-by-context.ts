/** 連なりの前後の字と、名前を示す句の語彙。 */
type Surroundings = { readonly text: string; readonly before: string; readonly next: string };
/** 名前を示す句: 区分に入れる句（として認定）、組織を設ける句（を設け）と組織の語、正式な名前を置く札（（項））、題を閉じる語（お知らせ）。 */
export type ContextWords = {
  readonly designations: readonly string[];
  readonly establishments: readonly string[];
  readonly organisation: { readonly units: readonly string[] };
  readonly nameLeads: readonly string[];
  readonly noticeEndings: readonly string[];
};

/** 連なりの後ろ（next）が、制度が区分に入れることを言う句で始まるか（認定希少種保全動植物園等として認定）。 */
const isDesignated = (run: Surroundings, words: ContextWords): boolean => words.designations.some((phrase) => run.next.startsWith(phrase));

/** 組織の語で閉じる連なりの後ろが、それを設けることを言う句で始まるか（〜関係者会議を設け）。文書が名を付けて設ける会議や組織。 */
const isEstablished = (run: Surroundings, words: ContextWords): boolean =>
  words.establishments.some((phrase) => run.next.startsWith(phrase)) && words.organisation.units.some((unit) => run.text.endsWith(unit));

/** 連なりのすぐ前が、後ろに正式な名前を置く札（国の予算の（項）、（目））か。 */
const followsLead = (run: Surroundings, words: ContextWords): boolean => words.nameLeads.some((lead) => run.before.endsWith(lead));

/** 文を閉じる印。題の行には無い。 */
const SENTENCE_END = /[。．！？!?]/u;

/**
 * 行がお知らせや議題の題で、連なりがその中にあるか（[e-Gov]〜設定解除完了のお知らせ、〜指定管理者の選定に関する方針について）。
 * 題は題を閉じる語で終わる一行で、続く行（議題の下の「資料配付のみ」）を含めて文を閉じる印が無い。
 */
const isNoticeTitle = (run: Surroundings, words: ContextWords): boolean => {
  if (SENTENCE_END.test(run.before + run.next)) return false;
  const lineRest = run.next.split("\n")[0]?.trim() ?? "";
  return words.noticeEndings.some((ending) => lineRest.endsWith(ending));
};

/** 前後の字が、漢字の連なりを名前と示しているか: 制度が決めた区分の名前か、文書が設ける組織の名前か、送り手が付けたお知らせの題の名前。 */
export const isNamedByContext = (run: Surroundings, words: ContextWords): boolean =>
  isDesignated(run, words) || isEstablished(run, words) || followsLead(run, words) || isNoticeTitle(run, words);
