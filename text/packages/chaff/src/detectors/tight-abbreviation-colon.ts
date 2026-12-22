// A colon right after an abbreviation's period with the next word set tight against it ("ex.:by"): the space after the
// colon was dropped. A colon between two words with no period (key:value, image:tag, Note:the) is left alone: a name or
// a setting is written that way on purpose.

/** One colon with no space after it, where it is, and the abbreviation and word it joins as written. */
export type TightColon = { readonly offset: number; readonly written: string };

/** Dotted letters (ex., e.g., i.e.), a colon, and a lower-case word of two letters or more, alone in a run of text. */
const ABBREVIATION_COLON = /^[("'“‘]*((?:[A-Za-z]{1,6}\.)+:[a-z]{2,})[)"'”’.,;!?]*$/u;
const RUN = /\S+/gu;
const COLON = ":";

export const tightAbbreviationColonsIn = (text: string): TightColon[] =>
  [...text.matchAll(RUN)].flatMap((run) => {
    const written = ABBREVIATION_COLON.exec(run[0])?.[1];
    if (written === undefined) return [];
    return [{ offset: run.index + run[0].indexOf(written) + written.indexOf(COLON), written }];
  });
