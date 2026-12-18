import type { Token } from "../plugin.ts";

/**
 * The words that open a detail set off by commas after a name: the word before a date ("dated"), the words that may stand
 * between it and the date ("as of"), the word before a role or an amendment ("as"), what an amendment is called ("amended"), and the month names a date is written with.
 */
export type DetailWords = {
  readonly dated: ReadonlySet<string>;
  readonly dateFillers: ReadonlySet<string>;
  readonly roleLeads: ReadonlySet<string>;
  readonly amendments: ReadonlySet<string>;
  readonly months: ReadonlySet<string>;
};

/** A role longer than this, in words, is a clause of its own ("as the parties agreed in writing last year"), not a role. */
const ROLE_MAX_WORDS = 4;

const DAY = /^\d{1,2}$/u;
const YEAR = /^\d{4}$/u;

const NOMINAL: ReadonlySet<string> = new Set(["NOUN", "PROPN"]);
/** The parts of speech a role is written with: a noun with its determiner and modifiers ("as the administrative agent"). */
const ROLE_POS: ReadonlySet<string> = new Set(["DET", "ADJ", "NOUN", "PROPN", "NUM"]);

/** A verb right after the role's closing comma carries the sentence on ("New Hampshire, as a government, be alone"): an aside, not a detail. */
const CLAUSE_GOES_ON: ReadonlySet<string> = new Set(["VERB", "AUX"]);

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

const isStop = (token: Token | undefined): boolean => token?.surface === ".";

/** The index past a month name and the period of its abbreviation (Sept.), or -1. */
const pastMonth = (tokens: readonly Token[], at: number, months: ReadonlySet<string>): number => {
  if (!months.has(tokens[at]?.surface ?? "")) return -1;
  return isStop(tokens[at + 1]) ? at + 2 : at + 1;
};

const isLatinComma = (token: Token | undefined): boolean => token?.surface === ",";

const surfaceAt = (tokens: readonly Token[], at: number): string => tokens[at]?.surface ?? "";

/** The index of the year of "August 4, 2017" starting at `at`, or -1. */
const monthFirstYear = (tokens: readonly Token[], at: number, months: ReadonlySet<string>): number => {
  const day = pastMonth(tokens, at, months);
  if (day === -1 || !DAY.test(surfaceAt(tokens, day))) return -1;
  const year = isLatinComma(tokens[day + 1]) ? day + 2 : day + 1;
  return YEAR.test(surfaceAt(tokens, year)) ? year : -1;
};

/** The index of the year of "4 August 2017" starting at `at`, or -1. */
const dayFirstYear = (tokens: readonly Token[], at: number, months: ReadonlySet<string>): number => {
  const year = DAY.test(surfaceAt(tokens, at)) ? pastMonth(tokens, at + 1, months) : -1;
  return year !== -1 && YEAR.test(surfaceAt(tokens, year)) ? year : -1;
};

/** The index of the year of a date that starts at `at`, written "August 4, 2017" or "4 August 2017", or -1. */
const yearOfDate = (tokens: readonly Token[], at: number, months: ReadonlySet<string>): number => {
  const monthFirst = monthFirstYear(tokens, at, months);
  return monthFirst === -1 ? dayFirstYear(tokens, at, months) : monthFirst;
};

const pastWords = (tokens: readonly Token[], at: number, words: ReadonlySet<string>): number =>
  words.has(lower(tokens[at])) ? pastWords(tokens, at + 1, words) : at;

/** The commas of a date detail opened by the comma at `at` (", dated as of August 4, 2017,"): before it, inside the date and after it. */
const dateDetail = (tokens: readonly Token[], at: number, words: DetailWords): number[] => {
  if (!words.dated.has(lower(tokens[at + 1]))) return [];
  const year = yearOfDate(tokens, pastWords(tokens, at + 2, words.dateFillers), words.months);
  if (year === -1) return [];
  const inside = tokens.flatMap((token, index) => (index > at && index < year && isLatinComma(token) ? [index] : []));
  return [at, ...inside, ...(isLatinComma(tokens[year + 1]) ? [year + 1] : [])];
};

/** The index past the words of a role starting at `at`: words of a noun phrase and the periods of abbreviations (U.S.). */
const pastRole = (tokens: readonly Token[], at: number): number => {
  const token = tokens[at];
  return token !== undefined && (ROLE_POS.has(token.pos) || isStop(token)) ? pastRole(tokens, at + 1) : at;
};

/**
 * Whether the token before the comma at `at` ends a party's name: a proper noun, or the period of an abbreviation (Bank of
 * America, N.A.). A common noun is not a party ("The sale, as last year, starts"), so its aside stays counted.
 */
const endsName = (tokens: readonly Token[], at: number): boolean => tokens[at - 1]?.pos === "PROPN" || isStop(tokens[at - 1]);

/** The commas around a role after a name, opened by the comma at `at` (", as administrative agent,"), when the role closes on a comma. */
const roleDetail = (tokens: readonly Token[], at: number, words: DetailWords): number[] => {
  if (!words.roleLeads.has(lower(tokens[at + 1])) || !endsName(tokens, at)) return [];
  const end = pastRole(tokens, at + 2);
  const role = tokens.slice(at + 2, end).filter((token) => !isStop(token));
  const last = tokens.slice(at + 2, end).findLast((token) => !isStop(token));
  const fits = role.length > 0 && role.length <= ROLE_MAX_WORDS && NOMINAL.has(last?.pos ?? "");
  return fits && isLatinComma(tokens[end]) && !CLAUSE_GOES_ON.has(tokens[end + 1]?.pos ?? "") ? [at, end] : [];
};

/** The commas of an amendment detail opened by the comma at `at` (", as amended," or ", as amended by Amendment No. 1"): the one before it, and the one right after it. */
const amendmentDetail = (tokens: readonly Token[], at: number, words: DetailWords): number[] => {
  if (!words.roleLeads.has(lower(tokens[at + 1])) || !words.amendments.has(lower(tokens[at + 2]))) return [];
  return [at, ...(isLatinComma(tokens[at + 3]) ? [at + 3] : [])];
};

/**
 * The indices of the commas that set off the details of a named instrument or party, as an agreement or a citation gives
 * them: its date (", dated as of August 4, 2017,"), its amendment (", as amended,") and a party's role (", as administrative agent,"). Each detail belongs to
 * the name before it, so its commas do not cut the sentence. A date must be a whole date, and a role a short noun phrase
 * closed by a comma, so a clause after "as" ("as it should be") stays counted.
 */
export const instrumentDetailCommas = (tokens: readonly Token[], isCounted: (token: Token) => boolean, words: DetailWords): ReadonlySet<number> =>
  new Set(
    tokens.flatMap((token, at) =>
      isCounted(token) ? [...dateDetail(tokens, at, words), ...amendmentDetail(tokens, at, words), ...roleDetail(tokens, at, words)] : [],
    ),
  );
