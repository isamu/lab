import { readFileSync } from "node:fs";
import { join } from "node:path";

// The census behind docs/stability.md: what chaff promises, as committed lists under test/fixtures/stability/, and how to
// read what chaff does today in the same terms. A promised item that is gone fails; an item chaff adds is not a failure.

const FIXTURES = join(import.meta.dirname, "fixtures", "stability");

/** A committed list, parsed. The test that reads it checks its shape. */
export const promised = (file: string): unknown => JSON.parse(readFileSync(join(FIXTURES, file), "utf8"));

/** How a JSON output is read into field paths. maps: objects whose keys are data (a genre, a rule id), read as `*`. opaque: values not looked into. */
export type PathShape = { readonly maps?: readonly string[]; readonly opaque?: readonly string[] };

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A tree's nodes nest to any depth: `children[].children[].kind` is `children[].kind`. */
const collapsed = (path: string): string => path.replaceAll(/(?:children\[\]\.)+/gu, "children[].");

const childPath = (at: string, key: string): string => (at === "" ? key : `${at}.${key}`);

const walk = (value: unknown, at: string, shape: PathShape, out: Set<string>): void => {
  if (shape.opaque?.includes(at) === true) return;
  if (Array.isArray(value)) {
    value.forEach((entry: unknown) => walk(entry, `${at}[]`, shape, out));
    return;
  }
  if (!isRecord(value)) return;
  const keyed = shape.maps?.includes(at) === true;
  Object.entries(value).forEach(([key, entry]) => {
    const path = collapsed(childPath(at, keyed ? "*" : key));
    out.add(path);
    walk(entry, path, shape, out);
  });
};

/** Every field path in a JSON value: `a.b`, `list[].c`, `map.*.d`. A top-level array's entries are `[].x`. */
export const fieldPaths = (value: unknown, shape: PathShape = {}): Set<string> => {
  const out = new Set<string>();
  walk(value, "", shape, out);
  return out;
};

/** The promised items that are not there: what the census reports. */
export const missingFrom = (promisedItems: readonly string[], present: ReadonlySet<string> | readonly string[]): string[] => {
  const have = new Set(present);
  return promisedItems.filter((item) => !have.has(item));
};

export const isStringList = (value: unknown): value is string[] => Array.isArray(value) && value.every((entry) => typeof entry === "string");

export const isStringListRecord = (value: unknown): value is Record<string, string[]> => isRecord(value) && Object.values(value).every(isStringList);
