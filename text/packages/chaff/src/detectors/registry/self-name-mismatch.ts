import type { Detector } from "../../plugin.ts";
import { selfNameMismatch } from "../self-name-mismatch.ts";

export const detector: Detector = selfNameMismatch;
