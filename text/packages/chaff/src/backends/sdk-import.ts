import type { BackendName } from "./types.ts";

/** The package each backend talks through. chaff does not install them: a user of that backend adds it. */
export const SDK_PACKAGES: Readonly<Record<BackendName, string>> = { anthropic: "@anthropic-ai/sdk", openai: "openai" };

export type SdkLoad<T> = { readonly loaded: T } | { readonly missing: string };

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null;

/** Node's own words for a package that is not there. A package inside it that is missing names that package instead. */
export const isMissingPackage = (error: unknown, packageName: string): boolean =>
  isRecord(error) && error["code"] === "ERR_MODULE_NOT_FOUND" && typeof error["message"] === "string" && error["message"].includes(`'${packageName}'`);

/** Only "not installed" becomes a value; a broken install or an error inside the package is thrown as it is. */
export const loadSdk = async <T>(packageName: string, importer: () => Promise<T>): Promise<SdkLoad<T>> => {
  try {
    return { loaded: await importer() };
  } catch (error) {
    if (isMissingPackage(error, packageName)) return { missing: packageName };
    throw error;
  }
};
