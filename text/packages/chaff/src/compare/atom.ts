/** The kinds of fact `chaff compare` reads, in the order it reports them. */
export const ATOM_KINDS = ["number", "date", "time", "url", "code", "name", "quote", "heading", "reference", "footnote"] as const;

export type AtomKind = (typeof ATOM_KINDS)[number];

export const isAtomKind = (value: string): value is AtomKind => ATOM_KINDS.some((kind) => kind === value);

/**
 * One fact as a document states it. Two atoms are the same fact when kind and key are equal, and `counted`
 * too for a number whose unit is not in its key; `text` is how it was
 * written (1,000円 and 1000円 share a key). Position is only for showing where it is: comparing ignores it.
 */
export type Atom = {
  readonly kind: AtomKind;
  readonly key: string;
  readonly text: string;
  readonly line: number;
  /** A number written with no unit the reader knows. It may stand for the same number written with a unit. */
  readonly unitless?: boolean;
  /** For a number whose value or unit comes from more than one place (2万5千人, 2bn dollars, the 2 of 2〜3分). */
  readonly isPutTogether?: boolean;
  /** For a number: the shorter word for its unit, or the unit itself where it is one (キロ for kg and km, 年 for 年間). */
  readonly shortWord?: string;
  /** For a number: the unit that the word behind it may be, although it may also say a limit (min). */
  readonly mayCount?: string;
  /** For a number: counted is a unit of time. */
  readonly isDuration?: boolean;
  /** For a number: the longer unit that the one read is the start of (人泊 for 人). */
  readonly longerUnit?: string;
  /** For a number: a line break tag parts it from its unit, as in a narrow cell (2万5千<br>円). */
  readonly isUnitOverBreak?: boolean;
  /** For a number whose unit was not read: the word that stands where a unit would, an abbreviation as the unit it is short for. */
  readonly nextWord?: string;
  /** For a number: the currency it counts, or the one named after it where its unit was not read (USD for "US dollars"). */
  readonly currency?: string;
  /** For a number: one name for what it counts, where a word list or a currency says it. Two that differ are two facts. */
  readonly counted?: string;
  /** For a number: the word read as its unit may be another word (5 second graders) or belong to the next number (5 year 6 students). */
  readonly isUnsureUnit?: boolean;
  /** For a number: counted is a currency or a unit of measure, whose words all say the same ($ and dollars, 分 and min). 名 and 人 may not. */
  readonly isMeasured?: boolean;
  /** For a number: its value alone, without the unit. */
  readonly value?: string;
  /** For a number: the value of what the first reader took, without the magnitude it left out: the 2 of $2 million. */
  readonly bareValue?: string;
  /** For a one-word name: it stands first in a sentence or after a label, where any word takes a capital. */
  readonly opens?: boolean;
};

/** A kind this document could not be fully read for, and why. Zero facts of it then does not mean none were there. */
export type Unread = { readonly kind: AtomKind; readonly reason: UnreadReason };

export type UnreadReason = "no-structure" | "no-dates" | "no-pos" | "plain-text";

export type Extraction = {
  readonly atoms: readonly Atom[];
  readonly unread: readonly Unread[];
  /** The prose spelled as name keys are, so the other document can ask whether a name is written here at all. */
  readonly nameText: string;
  /** The whole words written in small letters, so the other document can ask whether a capital only opened a sentence there. */
  readonly lowerCase: ReadonlySet<string>;
};
