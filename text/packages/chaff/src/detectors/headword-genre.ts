import type { DetectorOptions } from "../plugin.ts";
import { isIn } from "../lexicon-genres.ts";

/** 文書の genre が、rule の headword_genres（見出し語の行を数えない genre: 用語集）にあるか。 */
export const isHeadwordGenre = (options: DetectorOptions): boolean => {
  const genres = options.settings?.["headword_genres"];
  const genre = options.genre;
  return genre !== undefined && Array.isArray(genres) && genres.some((target: string) => isIn(genre, target));
};
