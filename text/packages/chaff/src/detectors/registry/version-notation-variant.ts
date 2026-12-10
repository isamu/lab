import type { Detector } from "../../plugin.ts";
import { versionNotationVariant } from "../version-notation-variant.ts";

export const detector: Detector = versionNotationVariant;
