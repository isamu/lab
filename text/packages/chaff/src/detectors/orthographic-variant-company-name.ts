// A company's name the document writes beside its form (データマネージメント株式会社) is the company's wherever it stands,
// also without the form (データマネージメント社員持株会): its katakana are the company's spelling, not the writer's. Pure.

import { japaneseCompanyNameSpans } from "../company-name-run.ts";
import type { Sentence, Span } from "../plugin.ts";

const KATAKANA_RUN = /[ァ-ヺー]+/gu;
const KATAKANA = /[ァ-ヺー]/u;
/** One katakana word beside a form (マネージメント of 青葉マネージメント㈱) is an everyday word too; two words or more are a name of its own. */
const MIN_NAME_WORDS = 2;

/** Whether a form (株式会社, ㈱) is written right before or right after the stretch start..end of text. */
const touchesForm = (text: string, start: number, end: number, forms: readonly string[]): boolean =>
  forms.some((form) => text.startsWith(form, end) || text.slice(0, start).endsWith(form));

/** How many of the sentence's words lie within start..end of its text. */
const wordsWithin = (sentence: Sentence, start: number, end: number): number =>
  (sentence.tokens ?? []).filter((token) => {
    const local = token.span.start - sentence.span.start;
    return start <= local && local + token.surface.length <= end;
  }).length;

/** The katakana names of two words or more written right beside a company form in the sentence. */
const namesBesideForms = (sentence: Sentence, forms: readonly string[]): string[] =>
  japaneseCompanyNameSpans(sentence.text, forms).flatMap((span) =>
    [...sentence.text.slice(span.start, span.end).matchAll(KATAKANA_RUN)]
      .map((match) => ({ name: match[0], start: span.start + match.index, end: span.start + match.index + match[0].length }))
      .filter(({ start, end }) => touchesForm(sentence.text, start, end, forms) && wordsWithin(sentence, start, end) >= MIN_NAME_WORDS)
      .map(({ name }) => name),
  );

/** The katakana company names the document writes beside a company form, anywhere in it. */
export const companyKatakanaNames = (sentences: readonly Sentence[], forms: readonly string[]): ReadonlySet<string> =>
  new Set(sentences.flatMap((sentence) => namesBesideForms(sentence, forms)));

/** Where those names stand in text as whole katakana runs (not inside a longer katakana word), with or without a form. */
export const companyKatakanaNameSpans = (text: string, names: ReadonlySet<string>): Span[] =>
  [...names].flatMap((name) =>
    [...text.matchAll(new RegExp(name, "gu"))]
      .map((match) => ({ start: match.index, end: match.index + name.length }))
      .filter(({ start, end }) => !KATAKANA.test(text[start - 1] ?? "") && !KATAKANA.test(text[end] ?? "")),
  );
