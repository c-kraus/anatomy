import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = join(dirname(fileURLToPath(import.meta.url)), "..", "kit");
const strip = (file) => readFileSync(join(KIT, file), "utf8").replace(/^export /gm, "");

export function kitScript() {
  return strip("iso-kit.mjs");
}

export function glScript() {
  return strip("gl.mjs");
}

export function turnScript() {
  return strip("turn.mjs");
}

export function fixedScript() {
  return strip("turn-fixed.mjs") + "\n" + strip("canvas-painter.mjs");
}

export function glSharedScript() {
  return strip("gl-shared.mjs");
}

// THWS fork: the scripted timeline (window.render(s, t), window.SCENES) for video scenes.
export function timelineScript() {
  return strip("timeline.mjs");
}

// Any ESM file (a figure's pure model, say) as inline source, with its exports stripped.
export function moduleScript(path) {
  return readFileSync(path, "utf8").replace(/^export /gm, "").replace(/^import .*$/gm, "");
}
