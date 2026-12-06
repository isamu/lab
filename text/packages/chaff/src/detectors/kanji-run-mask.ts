import type { DocumentProfile } from "../plugin.ts";
import { maskAddresses } from "../address-chain.ts";
import { maskSpans } from "../mask.ts";
import { nameSpans } from "../team-names.ts";

/** 番地と、チームが並べた名前を空白で覆う。名前は読み手が 1 語と知っているので、前後は別の連なりになる。 */
export const maskedProse = (prose: string, profile: DocumentProfile | undefined, names: readonly string[]): string =>
  maskSpans(maskAddresses(prose, profile), nameSpans(prose, names));
