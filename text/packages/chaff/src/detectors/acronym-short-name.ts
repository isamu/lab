// A name shortened by its letters: QP Village for Quay Port Village. The document writes the name in full somewhere, and the
// short form keeps the name's last word, so the letters stand for the capitalised words before it. Pure.

/** The letters, then a capitalised word: the short form of a name. */
const SHORT = /(?<![\p{L}\p{N}_&])(?<letters>[A-Z]{2,6})[ \t]+(?<word>\p{Lu}\p{Ll}+)(?![\p{L}\p{N}])/gu;

/** The name in full: one capitalised word for each letter, then the same last word. */
const fullName = (letters: string, word: string): RegExp => {
  const words = [...letters].map((letter) => String.raw`${letter}\p{Ll}+`).join(String.raw`\s+`);
  return new RegExp(String.raw`(?<![\p{L}\p{N}_])${words}\s+${word}(?![\p{L}\p{N}])`, "u");
};

/** The letters of every short form whose name the text writes in full. */
export const shortNameAcronyms = (body: string): Set<string> =>
  new Set(
    [...body.matchAll(SHORT)].flatMap((match) => {
      const letters = match.groups?.["letters"] ?? "";
      const word = match.groups?.["word"] ?? "";
      return fullName(letters, word).test(body) ? [letters] : [];
    }),
  );
