import type { Detector } from "../../plugin.ts";
import { honorificForOwnSide } from "../honorific-for-own-side.ts";

export const detector: Detector = honorificForOwnSide;
