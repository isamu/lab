import { join } from "node:path";
import { parse } from "yaml";
import { parseGenres, presetLevelsOf, presetProfileOf, withRuleOffs, type GenreData, type PresetLevels } from "./genre-parse.ts";
import { IGNORE_MEASURED_OFFS_ENV, loadRuleOffs, offsInForce } from "./rule-offs.ts";
import { PACKAGE_DIR, readText } from "./package-files.ts";

const GENRES_FILE = join(PACKAGE_DIR, "genres.yaml");
const RULES_DIR = join(PACKAGE_DIR, "rules");

const loaded: { value: GenreData | undefined } = { value: undefined };

/** The bundled genres.yaml, with the offs the rule files set (off_for). Read once. */
export const loadGenres = (): GenreData => {
  if (loaded.value !== undefined) return loaded.value;
  try {
    const offs = offsInForce(loadRuleOffs(RULES_DIR), process.env[IGNORE_MEASURED_OFFS_ENV] === "1");
    loaded.value = withRuleOffs(parseGenres(parse(readText(GENRES_FILE))), offs);
  } catch (error) {
    throw new Error(`cannot read ${GENRES_FILE}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  return loaded.value;
};

/** The genre's levels for a document in `language`; undefined gives only the levels that hold in every language. */
export const presetLevels = (genre: string, language?: string): PresetLevels => presetLevelsOf(loadGenres(), genre, language);

export const presetProfile = (genre: string): string | undefined => presetProfileOf(loadGenres(), genre);
