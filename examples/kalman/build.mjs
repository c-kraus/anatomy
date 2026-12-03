// Kalman-Filter: a ground station tracks a passing spacecraft from noisy measurements, THWS look.
//
//   node examples/kalman/build.mjs                 interactive page, German  -> kalman.html
//   node examples/kalman/build.mjs --lang en       interactive page, English -> kalman-en.html
//   node examples/kalman/build.mjs --video         1920 x 1080 video scenes  -> kalman-video.html
//   node examples/kalman/build.mjs --video --lang en --story anim/story.js --out anim/kalman.html
//
// Timeline state for a story (const STORY = { state, scenes, overlays }):
//   run, marks, mperiod, period, auto, upd   drive the model (model.mjs, stepTrack)
//   est     0..1 opacity of the estimate (orange mark and band)
//   ray     0..1 opacity of the line from the dish to the estimate
//   mode    readout: "marks" | "predict" | "full"
//   lit     what glows: "" | "dish" | "craft"
//   show, dim, ov_<id>
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import * as G from "../../kit/lathe.mjs";
import { thwsPage, videoPage, words } from "../../kit/thws.mjs";
import { kitScript, timelineScript, moduleScript } from "../../scripts/inline-kit.mjs";
import { TRACK } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const lang = argv.includes("--lang") ? argv[argv.indexOf("--lang") + 1] : "de";
const video = argv.includes("--video");
const storyFile = argv.includes("--story") ? argv[argv.indexOf("--story") + 1] : null;
const outFile = argv.includes("--out") ? argv[argv.indexOf("--out") + 1] : null;

const TXT = words(
  {
    de: {
      title: "Kalman-Filter",
      sub: "Vorhersage und Messung, gewichtet nach ihrer Genauigkeit.",
      fig: "Abb. 1",
      card: "Bodenstation verfolgt ein Raumfahrzeug",
      hint: "Leertaste oder Klick: neue Messung · ← → Messrauschen",
      estimate: "Schätzung",
      prediction: "Vorhersage",
      measurement: "Messung",
      gain: "Gewicht",
      label:
        "Eine Bodenstation mit Parabolantenne verfolgt ein Raumfahrzeug, das über sie hinwegfliegt. Graue Marken sind einzelne Messungen der Position entlang der Bahn; sie streuen um einige Kilometer. Die orange Marke ist die Schätzung des Kalman-Filters, das orange Band ihre Unsicherheit. Die Antenne richtet sich nach der Schätzung aus.",
      keyLit: "Orange: die Schätzung des Filters und ihre Unsicherheit (± 1 σ)",
      keyRaised: "Grau: einzelne Messungen (± 1 σ = 4 km)",
      caption:
        "Vorhersage: Das Filter schiebt die Schätzung mit der bekannten Geschwindigkeit weiter, die Unsicherheit wächst dabei. Messung: Das Gewicht K = P ÷ (P + R) entscheidet, wie weit die Schätzung zur Messung rückt. Mit σ = 3 km für die Vorhersage und σ = 4 km für die Messung ist K = 9 ÷ (9 + 16) = 0,36, und die neue Unsicherheit ist 2,4 km, kleiner als beide Quellen.",
      aria: "Kalman-Filter: Leertaste löst eine Messung aus, Pfeiltasten ändern das Messrauschen",
      s1: "Messungen streuen",
      s2: "Vorhersage und Korrektur",
    },
    en: {
      title: "Kalman filter",
      sub: "Prediction and measurement, weighted by their precision.",
      fig: "Fig. 1",
      card: "Ground station tracking a spacecraft",
      hint: "Space or click: new measurement · ← → measurement noise",
      estimate: "estimate",
      prediction: "prediction",
      measurement: "measurement",
      gain: "gain",
      label:
        "A ground station with a dish antenna tracks a spacecraft that passes overhead. Grey marks are single measurements of its position along the path; they scatter by a few kilometres. The orange mark is the Kalman filter's estimate and the orange band its uncertainty. The dish points at the estimate.",
      keyLit: "Orange: the filter's estimate and its uncertainty (± 1 σ)",
      keyRaised: "Grey: single measurements (± 1 σ = 4 km)",
      caption:
        "Prediction: the filter moves the estimate on with the known speed, and its uncertainty grows. Measurement: the gain K = P ÷ (P + R) decides how far the estimate moves towards the measurement. With σ = 3 km for the prediction and σ = 4 km for the measurement, K = 9 ÷ (9 + 16) = 0.36, and the new uncertainty is 2.4 km, smaller than either source.",
      aria: "Kalman filter: space triggers a measurement, arrow keys change the measurement noise",
      s1: "Measurements scatter",
      s2: "Predict and correct",
    },
  },
  lang,
);

// ---------- world ----------
const WIDTH = 900;
const HEIGHT = 360;
const AZ = 78;
const T = TRACK;
const LINE_Z = T.H - 46;                 // the measurement line, just below the spacecraft
const ZP = 62;                           // pivot of the dish
const PAD = { x: -60, y: -60, w: 120, d: 120 };
const XS = [-210, 210];

const P = k.fitProjection([...k.boxCorners({ x: XS[0], y: -40, w: XS[1] - XS[0], d: 80 }, 0, T.H + 22)], WIDTH, HEIGHT, { pad: 26, azimuth: AZ });
const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const plan = (x0, y0, x1, y1, r = 0.8) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), d: Math.abs(y1 - y0), r });
const box = (x0, y0, x1, y1, z0, z1, style = {}, bevel = 0.4, r = 0.8) => S(k.slabOf(plan(x0, y0, x1, y1, r), z0, z1 - z0, P, 3, bevel), style);

// ---------- static parts ----------
function station() {
  const out = [];
  out.push(`<path class="iso-halo" d="${k.haloOf(plan(PAD.x, PAD.y, PAD.x + PAD.w, PAD.y + PAD.d, 8), 0, 1, P)}"/>`);
  out.push(S(k.slabOf(plan(PAD.x, PAD.y, PAD.x + PAD.w, PAD.y + PAD.d, 6), 0, 4, P, 4, 0.8), { tone: "mid", crease: "lo" }));
  out.push(D(k.corners(plan(PAD.x, PAD.y, PAD.x + PAD.w, PAD.y + PAD.d), 6).map(([x, y]) => at([x, y, 4])), { size: 0.5 }));
  // equipment hut behind the dish
  out.push(box(-52, -54, -16, -30, 4, 28, { tone: "mid", inner: L(k.sideSeam(plan(-52, -54, -16, -30, 0.6), 20, P, 3), { tone: "faint" }) }, 0.4, 0.8));
  // pedestal and yoke
  out.push(S(k.cylinder(0, 0, 17, 4, 7, P, 32), { tone: "mid" }));
  out.push(S(k.cylinder(0, 0, 10, 11, 30, P, 32), { tone: "hi" }));
  out.push(box(-5, -16, 5, -12, 40, ZP + 4, { tone: "mid" }, 0.3, 0.5));
  return out.join("");
}

function yokeFront() {
  return box(-5, 12, 5, 16, 40, ZP + 4, { tone: "mid" }, 0.3, 0.5) + D([at([0, 16, ZP])], { size: 0.8, tone: "hi" });
}

// one dish pose: bowl turned about the y axis to look along `angle` (deg from +x towards +z)
const POSES = Array.from({ length: 36 }, (_, i) => 18 + i * 4);
function dish(angle) {
  const a = (angle * Math.PI) / 180;
  const axis = [Math.cos(a), 0, Math.sin(a)];
  const F = G.frameAlong([0, 0, ZP], axis);
  const bowl = [[-8, 0], [-8, 7], [-3, 13, 1], [3, 24, 1], [7, 33, 1], [10, 40], [10, 0]];
  const out = [];
  out.push(S(G.lathe(bowl, F, P, { steps: 48 }), { tone: "hi", className: "kf-litable", inner: L(G.circleOf(F, 10, 30, P, 48), { tone: "faint" }) }));
  // feed on three struts at the focus
  const focus = G.pointOf(F, 38, 0, 0);
  const struts = [0, 1, 2].map((j) => k.segment(G.pointOf(F, 10, 39, (j * 2 * Math.PI) / 3 + 0.5), focus, P)).join("");
  out.push(L(struts, { tone: "mid" }));
  out.push(S(G.lathe([[34, 0], [34, 3.6], [42, 3.6], [42, 0]], F, P, { steps: 20 }), { tone: "mid" }));
  return out.join("");
}
const FEEDS = POSES.map((angle) => { const a = (angle * Math.PI) / 180; return [42 * Math.cos(a), 0, ZP + 42 * Math.sin(a)]; });

function trackLine() {
  return L(k.segment([XS[0], 0, LINE_Z], [XS[1], 0, LINE_Z], P), { tone: "faint", dashed: true, free: true }) +
    L(k.segment([XS[0], 0, T.H], [XS[1], 0, T.H], P), { tone: "faint", dotted: true, free: true });
}

// the spacecraft, built at x = 0 and placed with <use>
function craftDefs() {
  const z = T.H;
  const out = [];
  const panel = (x0, x1) => box(x0, -12, x1, 12, z + 2, z + 3.5, { tone: "mid", inner: L([1, 2, 3].map((i) => { const x = x0 + ((x1 - x0) * i) / 4; return k.lineOnTop([x, -12], [x, 12], z + 3.5, P); }).join(""), { tone: "lo" }) }, 0.3, 0.4);
  out.push(panel(-64, -22));
  out.push(box(-22, -1.5, -14, 1.5, z + 2, z + 4, { tone: "lo" }, 0.1, 0.3));
  out.push(S(k.cylinder(0, 0, 3.4, z - 18, 6, P, 16), { tone: "mid" }));
  out.push(box(-14, -12, 14, 12, z - 12, z + 12, { tone: "hi", className: "kf-litable", inner: L(k.sideSeam(plan(-14, -12, 14, 12, 1), z, P, 3), { tone: "faint" }) }, 0.8, 1.5));
  out.push(box(14, -1.5, 22, 1.5, z + 2, z + 4, { tone: "lo" }, 0.1, 0.3));
  out.push(panel(22, 64));
  return `<defs><g id="kf-craft">${out.join("")}</g></defs>`;
}

const STYLE = `<style>
.kf-marks circle{fill:var(--anatomy-mid)}
.kf-est{color:var(--anatomy-lit)}
</style>`;

// painter's order: viewer at +x, +y; the dish sits below the path, the spacecraft above it
const body = [
  craftDefs(),
  station(),
  ...POSES.map((angle, i) => `<g data-pose="${i}" style="display:none">${dish(angle)}</g>`),
  yokeFront(),
  trackLine(),
  `<g data-part="ray"></g>`,
  `<g data-part="marks" class="kf-marks"></g>`,
  `<use data-part="craft" href="#kf-craft"/>`,
  `<g data-part="est"></g>`,
];
const svg = k.figureSvg({ width: WIDTH, height: HEIGHT, label: TXT.label, body });

// ---------- live code ----------
const CONST = `
const P = ${JSON.stringify(P)};
const LANG = ${JSON.stringify(lang)};
const TXT = ${JSON.stringify(TXT)};
const T = TRACK, LINE_Z = ${LINE_Z}, ZP = ${ZP};
const POSES = ${JSON.stringify(POSES)}, FEEDS = ${JSON.stringify(FEEDS)};
const DT = 1 / 120;
const svg = document.querySelector(".iso-svg");
const poses = [...svg.querySelectorAll("[data-pose]")];
const craft = svg.querySelector('[data-part="craft"]');
const marksLayer = svg.querySelector('[data-part="marks"]');
const estLayer = svg.querySelector('[data-part="est"]');
const rayLayer = svg.querySelector('[data-part="ray"]');
const readout = document.querySelector("[data-readout]");
const num = (value, digits) => { const text = Math.abs(value).toLocaleString(LANG === "en" ? "en-GB" : "de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits }); return (value < 0 ? "−" : "") + text; };
let pose = -1;
function band(x, half, z, tone) {
  return lineSvg(segment([x - half, 0, z], [x + half, 0, z], P) + segment([x - half, 0, z - 3], [x - half, 0, z + 3], P) + segment([x + half, 0, z - 3], [x + half, 0, z + 3], P), { tone, free: true });
}
function paint(m, opts = {}) {
  const shown = shownOf(m);
  const est = opts.est ?? 1;
  craft.setAttribute("transform", translateAlong(P, [m.truth, 0, 0]));
  // the dish follows the estimate once there is one, else the latest measurement
  const aim = est > 0.5 ? shown.x : m.truth;
  const angle = Math.atan2(T.H - ZP, aim) * 180 / Math.PI;
  let best = 0;
  POSES.forEach((a, i) => { if (Math.abs(a - angle) < Math.abs(POSES[best] - angle)) best = i; });
  if (best !== pose) { if (pose >= 0) poses[pose].style.display = "none"; poses[best].style.display = ""; pose = best; }
  const lit = opts.lit ?? "";
  poses[pose].querySelector(".kf-litable").toggleAttribute("data-lit", lit === "dish");
  svg.querySelector("#kf-craft .kf-litable").toggleAttribute("data-lit", lit === "craft");
  // measurement marks fade with age; the one used in the last update gets its ± 1 σ band for a while
  const pts = m.marks.map((mk) => { const p = iso([mk.x, 0, LINE_Z], P); return [p[0], p[1], Math.max(0, 1 - mk.age / T.keep)]; });
  let html = dotsSvg(pts, { size: 3 }).replace(/<g [^>]*>|<\\/g>/g, "");
  const used = m.marks.filter((mk) => mk.used).pop();
  if (used && used.age < 2.4 && est > 0.5) html += '<g style="opacity:' + (1 - used.age / 2.4).toFixed(2) + '">' + band(used.x, Math.sqrt(T.R) * T.km, LINE_Z - 9, "mid") + "</g>";
  marksLayer.innerHTML = html;
  // the estimate: orange ring on the line and its ± 1 σ band
  const half = Math.sqrt(shown.P) * T.km;
  const c = iso([shown.x, 0, LINE_Z], P);
  estLayer.style.opacity = String(est);
  estLayer.innerHTML = est > 0.01 ? band(shown.x, half, LINE_Z + 8, "lit") + '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="3.4" style="fill:#fff;stroke:var(--anatomy-lit);stroke-width:1.6"/>' : "";
  const ray = opts.ray ?? 0;
  rayLayer.style.opacity = String(ray);
  rayLayer.innerHTML = ray > 0.01 ? lineSvg(segment(FEEDS[pose], [shown.x, 0, LINE_Z], P), { tone: "lit", dashed: true, free: true }) : "";
  // readout
  const r = readoutOf(m, T);
  let html2;
  if (opts.mode === "marks") html2 = TXT.measurement + " σ " + num(r.meas, 1) + " km";
  else if (opts.mode === "predict") html2 = '<span class="iso-readout-key">' + TXT.prediction + " σ " + num(r.sigma, 1) + " km</span> · " + TXT.measurement + " σ " + num(r.meas, 1) + " km";
  else html2 = '<span class="iso-readout-key">' + TXT.estimate + " σ " + num(r.sigma, 1) + " km</span> · " + TXT.prediction + " σ " + num(r.prior, 1) + " km · " + TXT.measurement + " σ " + num(r.meas, 1) + " km · " + TXT.gain + " " + num(r.K, 2);
  if (readout.innerHTML !== html2) readout.innerHTML = html2;
  return r;
}
`;

const LIVE_WEB = `
const stage = document.querySelector(".iso-stage");
const still = matchMedia("(prefers-reduced-motion: reduce)");
let model = createTrack(), carry = 0, last = 0, frame = 0, visible = false;
const S = { run: 1, marks: 0, mperiod: 1, period: 2.5, auto: 1, upd: 0 };
function describe() {
  const r = readoutOf(model, T);
  stage.setAttribute("aria-valuetext", TXT.estimate + " σ " + num(r.sigma, 1) + " km, " + TXT.measurement + " σ " + num(r.meas, 1) + " km, " + TXT.gain + " " + num(r.K, 2));
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  carry += dt;
  while (carry >= DT) {
    stepTrack(model, DT, S, T);
    if (model.truth > ${XS[1]} - 20) { const keepR = T.R; model = createTrack(T, (model.updates * 7 + 3) | 0); S.upd = 0; T.R = keepR; }
    carry -= DT;
  }
  paint(model, { est: 1, ray: 1, mode: "full" });
  describe();
  frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); else if (still.matches) paint(model, { est: 1, ray: 1, mode: "full" }); }, { rootMargin: "120px 0px" }).observe(stage);
const measure = () => { S.upd = model.updates + 1; stepTrack(model, 0, S, T); paint(model, { est: 1, ray: 1, mode: "full" }); describe(); run(); };
stage.addEventListener("click", measure);
stage.addEventListener("keydown", (event) => {
  if (event.key === " " || event.key === "Enter") { event.preventDefault(); measure(); return; }
  let next = null;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") next = Math.sqrt(T.R) + 1;
  if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = Math.sqrt(T.R) - 1;
  if (next === null) return;
  event.preventDefault();
  T.R = Math.min(8, Math.max(1, next)) ** 2;
  paint(model, { est: 1, ray: 1, mode: "full" });
  describe();
});
for (let i = 0; i < 120 * 12; i++) stepTrack(model, DT, S, T);
paint(model, { est: 1, ray: 1, mode: "full" });
describe();
`;

const DEFAULT_STORY = `
const STORY = {
  state: {},
  scenes: [
    { name: "kf01_messungen", dur: 8, sub: TXT.s1, tw: [tw(0.3, 0.7, to("show", 0, 1)), tw(0.3, 0.01, set("run", 1)), tw(0.3, 0.01, set("marks", 1)), tw(0.3, 0.01, set("mode", "marks"))] },
    { name: "kf02_filter", dur: 10, sub: TXT.s2, tw: [tw(0.3, 0.01, set("marks", 0)), tw(0.3, 0.6, to("est", 0, 1)), tw(0.3, 0.01, set("mode", "full")), tw(0.3, 0.01, set("auto", 1)), tw(3, 0.6, to("ray", 0, 1))] },
  ],
};
`;
const LIVE_VIDEO = `
const sim = fixedSim({ create: () => createTrack(), step: (m, dt, S) => stepTrack(m, dt, S, T), dt: DT });
const figure = document.querySelector(".iso-figure");
const overlays = {};
for (const o of STORY.overlays ?? []) {
  const el = document.createElement("div");
  el.className = "v-overlay " + (o.className ?? "");
  el.innerHTML = o.html;
  Object.assign(el.style, { position: "absolute", opacity: "0" }, o.css ?? {});
  document.body.appendChild(el);
  overlays[o.id] = el;
}
timeline({
  state: { run: 0, marks: 0, mperiod: 1.2, period: 2.5, auto: 0, upd: 0, est: 0, ray: 0, mode: "marks", lit: "", show: 0, dim: 1, ...Object.fromEntries((STORY.overlays ?? []).map((o) => ["ov_" + o.id, 0])), ...STORY.state },
  scenes: STORY.scenes,
  frame: document.querySelector(".iso-plate"),
  draw(S, stateAtTime) {
    const m = sim.at(S.time, (time) => stateAtTime(time));
    figure.style.opacity = String(S.show * S.dim);
    for (const id in overlays) overlays[id].style.opacity = String(S["ov_" + id]);
    paint(m, { est: S.est, ray: S.ray, mode: S.mode, lit: S.lit });
  },
});
`;

const MODEL = moduleScript(join(HERE, "model.mjs"));
const plateBody = (stageAttrs) => STYLE + k.plateHtml({
  fig: TXT.fig,
  title: TXT.card,
  hint: video ? "" : TXT.hint,
  readout: "",
  keys: video ? [] : [{ mark: "lit", label: TXT.keyLit }, { mark: "raised", label: TXT.keyRaised }],
  caption: video ? undefined : TXT.caption,
  body: `<div class="iso-stage"${stageAttrs}>${svg}</div>`,
});

const suffix = (video ? "-video" : "") + (lang === "en" ? "-en" : "");
const file = outFile ? resolve(outFile) : join(HERE, `kalman${suffix}.html`);
if (video) {
  writeFileSync(file, videoPage({ title: TXT.title, sub: TXT.s1, lang, body: plateBody(""), script: kitScript() + timelineScript() + MODEL + CONST + (storyFile ? readFileSync(storyFile, "utf8") : DEFAULT_STORY) + LIVE_VIDEO }));
} else {
  writeFileSync(file, thwsPage({ title: TXT.title, sub: TXT.sub, lang, body: plateBody(` tabindex="0" role="button" aria-label="${TXT.aria}"`), script: kitScript() + MODEL + CONST + LIVE_WEB, width: 980 }));
}
console.log("wrote", file.replace(HERE + "/", ""));
