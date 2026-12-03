// Venturi-Rohr: a glass Venturi tube with three glass tubes (piezometers), THWS look.
//
//   node examples/venturi/build.mjs                 interactive page, German  -> venturi.html
//   node examples/venturi/build.mjs --lang en       interactive page, English -> venturi-en.html
//   node examples/venturi/build.mjs --video         1920 x 1080 video scenes  -> venturi-video.html
//   node examples/venturi/build.mjs --video --lang en --story anim/story.js --out anim/venturi.html
//
// The video page has no pointer: window.render(s, t) and window.SCENES (kit/timeline.mjs) drive it.
// A video project passes its own story with --story file.js: a script that sets
// const STORY = { state, scenes, overlays } (see references/thws.md). Timeline state:
//   v1     inlet speed in m/s (the flow); particles and columns follow it
//   focus  what glows orange: "" or a comma list of inlet, cone, throat, diffuser, outlet, col0, col1, col2
//   mode   readout: "geometry" | "speed" | "pressure"
//   meas   0..1 opacity of the Δh dimension between inlet and throat column
//   show, dim   figure opacity; ov_<id> opacity of an overlay card
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import * as G from "../../kit/lathe.mjs";
import { thwsPage, videoPage, words } from "../../kit/thws.mjs";
import { kitScript, timelineScript, moduleScript } from "../../scripts/inline-kit.mjs";
import { TUBE, radiusAt } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const lang = argv.includes("--lang") ? argv[argv.indexOf("--lang") + 1] : "de";
const video = argv.includes("--video");
const storyFile = argv.includes("--story") ? argv[argv.indexOf("--story") + 1] : null;
const outFile = argv.includes("--out") ? argv[argv.indexOf("--out") + 1] : null;

const TXT = words(
  {
    de: {
      title: "Venturi-Rohr",
      sub: "Wo es eng wird, fließt das Wasser schneller, und der Druck sinkt.",
      fig: "Abb. 1",
      card: "Venturi-Rohr mit drei Steigrohren",
      hint: "Maus links/rechts: Durchfluss · ← → ändern ihn",
      pipe: "Rohr",
      throat: "Engstelle",
      inlet: "Einlauf",
      label:
        "Ein waagerechtes Venturi-Rohr aus Glas: Einlaufrohr mit Flansch, kurzer Konus, zylindrische Engstelle mit halbem Durchmesser, langer Diffusor, Auslaufrohr. Drei Steigrohre vor einer Skalentafel zeigen den Druck als Wassersäule. In der Engstelle fließt das Wasser schneller, und seine Säule steht tiefer; sie leuchtet orange.",
      keyLit: "Orange: die Wassersäule an der Engstelle",
      caption:
        "Kontinuität: A₁ · v₁ = A₂ · v₂. Die Engstelle hat den halben Durchmesser, also ein Viertel des Querschnitts; das Wasser fließt dort viermal so schnell. Bernoulli: Δp = ½ ρ (v₂² − v₁²). Bei 0,5 m/s im Rohr sind das 1875 Pa, die Säule an der Engstelle steht 19 cm tiefer; bei 1,0 m/s sind es 7500 Pa oder 76 cm: doppelter Durchfluss, vierfacher Unterschied. Der Diffusor gewinnt den größten Teil des Drucks zurück; die Säule am Auslauf steht um 10 % von Δh unter der am Einlauf.",
      aria: "Venturi-Rohr: Pfeiltasten ändern den Durchfluss in Schritten von 0,1 m/s",
      s1: "Ein Rohr, eine Engstelle, drei Steigrohre",
      s2: "Doppelter Durchfluss, vierfacher Druckunterschied",
    },
    en: {
      title: "Venturi tube",
      sub: "Where it narrows, the water speeds up and the pressure drops.",
      fig: "Fig. 1",
      card: "Venturi tube with three glass tubes",
      hint: "Pointer left/right: flow · ← → change it",
      pipe: "pipe",
      throat: "throat",
      inlet: "inlet",
      label:
        "A horizontal glass Venturi tube: an inlet pipe with a flange, a short cone, a cylindrical throat half as wide, a long diffuser and an outlet pipe. Three glass tubes in front of a scale board show the pressure as a water column. In the throat the water flows faster and its column stands lower; it glows orange.",
      keyLit: "Orange: the water column at the throat",
      caption:
        "Continuity: A₁ · v₁ = A₂ · v₂. The throat has half the diameter, so a quarter of the cross-section, and the water flows four times as fast there. Bernoulli: Δp = ½ ρ (v₂² − v₁²). At 0.5 m/s in the pipe that is 1,875 Pa, and the column at the throat stands 19 cm lower; at 1.0 m/s it is 7,500 Pa or 76 cm: twice the flow, four times the difference. The diffuser recovers most of the pressure; the outlet column stands 10 % of Δh below the inlet column.",
      aria: "Venturi tube: arrow keys change the flow in steps of 0.1 m/s",
      s1: "One pipe, one throat, three glass tubes",
      s2: "Twice the flow, four times the pressure difference",
    },
  },
  lang,
);

// ---------- world ----------
const WIDTH = 900;
const HEIGHT = 360;
const AZ = 70;
const T = TUBE;
const Z0 = T.z;
const [XA, XB, XC, XD, XE, XF] = T.x;
const TOPZ = Z0 + T.top * T.K;
const BASE = { x: -252, y: -44, w: 452, d: 76 };
const BOARD = { x: -210, y0: -32, y1: -29, z0: Z0 + T.R1 + 6, z1: TOPZ + 10 };
const FLANGE = { r: 27, t: 6 };

const P = k.fitProjection(k.boxCorners({ ...BASE }, 0, BOARD.z1 + 2), WIDTH, HEIGHT, { pad: 26, azimuth: AZ });

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const plan = (x0, y0, x1, y1, r = 0.8) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), d: Math.abs(y1 - y0), r });
const box = (x0, y0, x1, y1, z0, z1, style = {}, bevel = 0.4, r = 0.8) => S(k.slabOf(plan(x0, y0, x1, y1, r), z0, z1 - z0, P, 3, bevel), style);
const AXIS = G.frameAlong([0, 0, Z0], [1, 0, 0]);

// ---------- static parts ----------
function base() {
  const out = [];
  out.push(`<path class="iso-halo" d="${k.haloOf(plan(BASE.x, BASE.y, BASE.x + BASE.w, BASE.y + BASE.d, 6), 0, 1, P)}"/>`);
  out.push(S(k.slabOf(plan(BASE.x, BASE.y, BASE.x + BASE.w, BASE.y + BASE.d, 4), 0, 4, P, 4, 0.8), { tone: "mid", crease: "lo" }));
  out.push(D(k.corners(plan(BASE.x, BASE.y, BASE.x + BASE.w, BASE.y + BASE.d), 5).map(([x, y]) => at([x, y, 4])), { size: 0.5 }));
  return out.join("");
}

function board() {
  // scale board behind the glass tubes, on two posts; a line every 10 cm of water column
  const { x, y0, y1, z0, z1 } = BOARD;
  const x1 = T.taps[2] + 26;
  const out = [];
  for (const px of [x + 8, x1 - 8]) out.push(box(px - 3, y0, px + 3, y1, 4, z0, { tone: "mid" }, 0.3, 0.5));
  out.push(box(x, y0, x1, y1, z0, z1, { tone: "lo", crease: "none" }, 0.4, 1));
  const minor = [];
  const major = [];
  for (let h = 30; h <= T.top; h += 10) {
    const z = Z0 + h * T.K;
    (h % 50 === 0 ? major : minor).push(k.segment([x, y1, z], [x1, y1, z], P));
  }
  out.push(L(minor.join(""), { tone: "faint" }), L(major.join(""), { tone: "lo" }));
  return out.join("");
}

function saddle(x) {
  const z1 = Z0 - radiusAt(T, x) + 2;
  return box(x - 7, -12, x + 7, 12, 4, z1, { tone: "mid" }, 0.4, 0.8) + D([at([x, 12, z1 - 4])], { size: 0.5 });
}

function flange(x0, x1, part) {
  const paths = G.disc(x0, x1, FLANGE.r, AXIS, P);
  const face = part === "inlet" ? x0 : x1;
  const bolts = D(G.dotsOf(AXIS, face, FLANGE.r - 4, 8, P, { all: true, phase: Math.PI / 8 }), { size: 0.55, tone: "hi" });
  return S(paths, { tone: "mid", className: `vt-glass vt-litable`, inner: bolts }).replace("<g ", `<g data-part="${part}" `);
}

// one glass section of the tube along x, radius from the model
function section(x0, x1, part, samples = 2) {
  const profile = Array.from({ length: samples + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / samples;
    return samples > 2 ? [x, radiusAt(T, x), 1] : [x, radiusAt(T, x)];
  });
  const paths = G.solidOf(profile, AXIS, P, { steps: 48 });
  return S(paths, { tone: "hi", crease: "faint", className: "vt-glass vt-litable" }).replace("<g ", `<g data-part="${part}" `);
}

function tap(i) {
  // metal boss on the pipe, then the glass tube up to the top, with a rim
  const x = T.taps[i];
  const r = radiusAt(T, x);
  const out = [];
  out.push(S(k.cylinder(x, 0, 4.4, Z0 + r - 2, 7, P, 24), { tone: "hi" }));
  out.push(S(k.cylinder(x, 0, 3.2, Z0 + r + 5, TOPZ - (Z0 + r + 5), P, 24), { tone: "lo", className: "vt-glass vt-tube" }));
  out.push(`<g data-col="${i}"></g>`);
  out.push(L(k.ring(x, 0, 3.2, TOPZ, P, 24), { tone: "mid" }));
  return out.join("");
}

const GLASS_CSS = `<style>
.vt-glass>.iso-fill{fill-opacity:.5}
.vt-glass>.iso-shade,.vt-glass>.iso-top{fill-opacity:.45}
.vt-water>.iso-fill,.vt-water>.iso-top,.vt-water>.iso-shade{fill:#bdbdb9;fill-opacity:1;stroke:none}
.vt-water[data-lit]>.iso-fill,.vt-water[data-lit]>.iso-top,.vt-water[data-lit]>.iso-shade{fill:#ffb27a}
.vt-flow circle{fill:var(--anatomy-hi);fill-opacity:.75}
</style>`;

// ---------- assemble in painter's order (the viewer looks from +x, +y) ----------
const body = [
  base(),
  board(),
  saddle(-204),
  saddle(150),
  flange(XA, XA + FLANGE.t, "inlet"),
  section(XA + FLANGE.t, XB, "inlet"),
  section(XB, XC, "cone", 12),
  section(XC, XD, "throat"),
  section(XD, XE, "diffuser", 24),
  section(XE, XF - FLANGE.t, "outlet"),
  flange(XF - FLANGE.t, XF, "outlet"),
  `<g class="vt-flow" data-part="flow"></g>`,
  tap(0),
  tap(1),
  tap(2),
  `<g data-part="meas" style="opacity:0"></g>`,
];
const svg = k.figureSvg({ width: WIDTH, height: HEIGHT, label: TXT.label, body });

// ---------- live code (both page kinds) ----------
const CONST = `
const P = ${JSON.stringify(P)};
const LANG = ${JSON.stringify(lang)};
const TXT = ${JSON.stringify(TXT)};
const T = TUBE, Z0 = T.z, TOPZ = ${TOPZ};
const DT = 1 / 120;
const svg = document.querySelector(".iso-svg");
const flowLayer = svg.querySelector('[data-part="flow"]');
const measLayer = svg.querySelector('[data-part="meas"]');
const cols = [...svg.querySelectorAll("[data-col]")];
const litable = [...svg.querySelectorAll("[data-part].vt-litable")];
const readout = document.querySelector("[data-readout]");
const num = (value, digits) => { const text = Math.abs(value).toLocaleString(LANG === "en" ? "en-GB" : "de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits }); return (value < 0 ? "−" : "") + text; };
function paint(m, v1, opts = {}) {
  const focus = (opts.focus ?? "").split(",").filter(Boolean);
  // particles: radius share and angle fixed, the radius follows the tube
  const pts = m.parts.map((p) => { const r = p.rho * radiusAt(T, p.x); return iso([p.x, r * Math.sin(p.angle), Z0 + r * Math.cos(p.angle)], P); });
  flowLayer.innerHTML = dotsSvg(pts, { size: 1.05 }).replace(/<g [^>]*>|<\\/g>/g, "");
  // water columns from the pipe top up to the head
  m.heads.forEach((h, i) => {
    const x = T.taps[i];
    const z0 = Z0 + radiusAt(T, x) + 5;
    const z1 = Math.max(z0 + 0.5, Z0 + h * T.K);
    cols[i].innerHTML = solidSvg(cylinder(x, 0, 2.3, z0, z1 - z0, P, 20), { tone: "mid", crease: "none", className: "vt-water", lit: focus.includes("col" + i) });
  });
  litable.forEach((el) => el.toggleAttribute("data-lit", focus.includes(el.dataset.part)));
  // the Δh dimension: dashed level of the inlet column, orange span down to the throat column
  const zi = Z0 + m.heads[0] * T.K, zt = Z0 + m.heads[1] * T.K, xi = T.taps[0], xt = T.taps[1] + 9;
  measLayer.style.opacity = String(opts.meas ?? 0);
  measLayer.innerHTML = (opts.meas ?? 0) > 0.01 ? lineSvg(segment([xi + 3.2, 0, zi], [xt, 0, zi], P), { tone: "mid", dashed: true }) +
    (zi - zt > 1.5 ? lineSvg(segment([xt, 0, zi], [xt, 0, zt], P) + segment([xt - 3, 0, zi], [xt + 3, 0, zi], P) + segment([xt - 3, 0, zt], [xt + 3, 0, zt], P) + segment([T.taps[1] + 3.5, 0, zt], [xt + 3, 0, zt], P), { tone: "lit" }) : "") : "";
  // readout
  const r = readoutOf(T, v1);
  const speeds = TXT.pipe + " " + num(r.v1, 1) + " m/s · " + TXT.throat + " " + num(r.v2, 1) + " m/s";
  let key = "", rest = "";
  if (opts.mode === "geometry") rest = TXT.inlet + " ⌀ " + T.d1 + " mm · " + TXT.throat + " ⌀ " + T.d2 + " mm";
  else if (opts.mode === "speed") { key = TXT.throat + " " + num(r.v2, 1) + " m/s"; rest = " · " + TXT.pipe + " " + num(r.v1, 1) + " m/s"; }
  else { key = "Δh " + num(r.dh, 0) + " cm"; rest = " · " + speeds; }
  const html = (key ? '<span class="iso-readout-key">' + key + "</span>" : "") + rest;
  if (readout.innerHTML !== html) readout.innerHTML = html;
  return r;
}
`;

const LIVE_WEB = `
const stage = document.querySelector(".iso-stage");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const MIN = 0, MAX = 1.1;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let v1 = 0.5, target = 0.5, model = createFlow(), carry = 0, last = 0, frame = 0, visible = false, touring = !still.matches, clock = 0, idle = 0;
const tour = (t) => (Math.floor(t / 8) % 2 === 0 ? 0.5 : 1.0);
function describe() {
  const r = readoutOf(T, target);
  stage.setAttribute("aria-valuenow", target.toFixed(1));
  stage.setAttribute("aria-valuetext", TXT.pipe + " " + num(r.v1, 1) + " m/s, " + TXT.throat + " " + num(r.v2, 1) + " m/s, Δh " + num(r.dh, 0) + " cm");
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) { clock += dt; target = tour(clock); }
  v1 = still.matches ? target : v1 + (target - v1) * (1 - Math.exp(-dt / 0.4));
  carry += dt;
  while (carry >= DT) { stepFlow(model, DT, still.matches ? 0 : v1); carry -= DT; }
  if (still.matches) model.heads = headsOf(T, v1);
  paint(model, v1, { focus: "col1", mode: "pressure", meas: 1 });
  frame = visible ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (value) => { touring = false; target = clamp(Math.round(value * 10) / 10, MIN, MAX); describe(); clearTimeout(idle); idle = setTimeout(() => { touring = !still.matches; clock = 0; target = 0.5; describe(); }, 6000); run(); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("pointermove", (event) => {
  const b = svg.getBoundingClientRect();
  steer(MIN + clamp(((event.clientX - b.left) / b.width - 0.15) / 0.7, 0, 1) * (MAX - MIN));
});
stage.addEventListener("keydown", (event) => {
  const big = event.shiftKey ? 0.5 : 0.1;
  let next = null;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") next = target + big;
  if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = target - big;
  if (event.key === "Home") next = MIN;
  if (event.key === "End") next = MAX;
  if (event.key === "Escape") next = 0.5;
  if (next === null) return;
  event.preventDefault();
  steer(next);
});
describe();
for (let i = 0; i < 120 * 6; i++) stepFlow(model, DT, v1);
paint(model, v1, { focus: "col1", mode: "pressure", meas: 1 });
`;

const DEFAULT_STORY = `
const STORY = {
  state: {},
  scenes: [
    { name: "vt01_rohr", dur: 8, sub: TXT.s1, tw: [tw(0.3, 0.7, to("show", 0, 1)), tw(1.5, 1.5, to("v1", 0, 0.5)), tw(4, 0.01, set("focus", "col1"))] },
    { name: "vt02_doppelt", dur: 8, sub: TXT.s2, tw: [tw(0.3, 0.6, to("meas", 0, 1)), tw(1.2, 2.0, to("v1", 0.5, 1.0))] },
  ],
};
`;
const LIVE_VIDEO = `
const sim = fixedSim({ create: createFlow, step: (m, dt, S) => stepFlow(m, dt, S.v1), dt: DT });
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
  state: { v1: 0, show: 0, dim: 1, meas: 0, focus: "", mode: "pressure", ...Object.fromEntries((STORY.overlays ?? []).map((o) => ["ov_" + o.id, 0])), ...STORY.state },
  scenes: STORY.scenes,
  frame: document.querySelector(".iso-plate"),
  draw(S, stateAtTime) {
    const m = sim.at(S.time, (time) => stateAtTime(time));
    figure.style.opacity = String(S.show * S.dim);
    for (const id in overlays) overlays[id].style.opacity = String(S["ov_" + id]);
    paint(m, S.v1, { focus: S.focus, mode: S.mode, meas: S.meas });
  },
});
`;

const MODEL = moduleScript(join(HERE, "model.mjs"));
const plateBody = (stageAttrs) => GLASS_CSS + k.plateHtml({
  fig: TXT.fig,
  title: TXT.card,
  hint: video ? "" : TXT.hint,
  readout: "",
  keys: video ? [] : [{ mark: "lit", label: TXT.keyLit }],
  caption: video ? undefined : TXT.caption,
  body: `<div class="iso-stage"${stageAttrs}>${svg}</div>`,
});

const suffix = (video ? "-video" : "") + (lang === "en" ? "-en" : "");
const file = outFile ? resolve(outFile) : join(HERE, `venturi${suffix}.html`);
if (video) {
  writeFileSync(file, videoPage({ title: TXT.title, sub: TXT.s1, lang, body: plateBody(""), script: kitScript() + timelineScript() + MODEL + CONST + (storyFile ? readFileSync(storyFile, "utf8") : DEFAULT_STORY) + LIVE_VIDEO }));
} else {
  writeFileSync(file, thwsPage({ title: TXT.title, sub: TXT.sub, lang, body: plateBody(` tabindex="0" role="slider" aria-label="${TXT.aria}" aria-valuemin="0" aria-valuemax="1.1" aria-valuenow="0.5" style="touch-action:pan-y"`), script: kitScript() + MODEL + CONST + LIVE_WEB, width: 980 }));
}
console.log("wrote", file.replace(HERE + "/", ""));
