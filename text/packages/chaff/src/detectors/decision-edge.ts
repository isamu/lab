import type { Token } from "../plugin.ts";
import { trailingAddressee, type AddresseeSuffix } from "./addressee-edge.ts";

/**
 * 漢字の連なり run（文書全体の座標で end に終わる）の尻が、会議や組織が決めたことを言う語（人事管理運営協議会決定の「決定」）で、
 * その前が組織の語で閉じていれば、その語。決めた会議の名前の後ろに付いた語で、名前の一部ではない。
 */
export const trailingDecision = (
  tokens: readonly Token[],
  end: number,
  run: string,
  decisions: readonly string[],
  units: readonly string[],
): AddresseeSuffix | undefined => {
  const suffix = trailingAddressee(tokens, end, run, decisions);
  if (suffix === undefined) return undefined;
  const body = run.slice(0, run.length - suffix.surface.length);
  return units.some((unit) => body.length > unit.length && body.endsWith(unit)) ? suffix : undefined;
};
