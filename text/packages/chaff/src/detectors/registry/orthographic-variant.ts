import type { Detector } from "../../plugin.ts";
import { orthographicVariant } from "../orthographic-variant.ts";
import { hyphenFindings } from "../orthographic-variant-hyphen-findings.ts";

export const detector: Detector = (doc, options) => [...orthographicVariant(doc, options), ...hyphenFindings(doc)];
