// Fliessfertigung mit Engpass: a conveyor line with three stations, THWS look.
//
//   node examples/foerderband/build.mjs                 interactive page, German  -> foerderband.html
//   node examples/foerderband/build.mjs --lang en       interactive page, English -> foerderband-en.html
//   node examples/foerderband/build.mjs --video         1920 x 1080 video scenes  -> foerderband-video.html
//   node examples/foerderband/build.mjs --video --lang en                          -> foerderband-video-en.html
//
// The video page has no pointer: window.render(s, t) and window.SCENES (kit/timeline.mjs) drive it,
// so the video-builder's capture.py and scripts/film.mjs record it frame by frame.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import { thwsPage, videoPage, words } from "../../kit/thws.mjs";
import { kitScript, timelineScript, moduleScript } from "../../scripts/inline-kit.mjs";
import { LINE, stopOf, exitOf, capacityOf } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const lang = argv.includes("--lang") ? argv[argv.indexOf("--lang") + 1] : "de";
const video = argv.includes("--video");
const storyFile = argv.includes("--story") ? argv[argv.indexOf("--story") + 1] : null;
const outFile = argv.includes("--out") ? argv[argv.indexOf("--out") + 1] : null;

const TXT = words(
  {
    de: {
      title: "Fließfertigung mit Engpass",
      sub: "Die langsamste Station bestimmt den Durchsatz der ganzen Linie.",
      fig: "Abb. 1",
      card: "Förderband mit drei Stationen",
      hint: "Maus links/rechts: Taktzeit · Tasten 1–3 wählen die Station, ← → ändern sie",
      bottleneck: "Engpass",
      cycle: "Takt",
      rate: "Stk./min",
      buffer: "Puffer",
      label:
        "Ein Förderband mit drei Bearbeitungsstationen. Ein Zuführgehäuse legt Rohteile auf das Band, jede Station presst ihr Teil für ihre Taktzeit, fertige Teile fallen am Ende in eine Kiste. Vor der langsamsten Station staut sich ein Puffer; ihre Signallampe leuchtet orange.",
      keyLit: "Orange: die Station mit der längsten Taktzeit, der Engpass",
      keyRaised: "Kartons: Rohteil, nach S1 mit Klebeband, nach S2 mit Etikett, nach S3 umreift",
      caption:
        "Durchsatz = 60 s ÷ längste Taktzeit. Mit Taktzeiten von 1,0 s, 2,0 s und 1,5 s schafft die Linie 30 Stück pro Minute, egal wie schnell S1 und S3 sind. Vor S2 füllt sich der Puffer (6 Plätze) mit 0,5 Teilen pro Sekunde, danach blockiert S1. Wird S2 auf 1,2 s verbessert, steigt der Durchsatz nur auf 40 Stück pro Minute: Der Engpass wandert zu S3.",
      aria: "Förderband: Tasten 1 bis 3 wählen eine Station, Pfeiltasten ändern ihre Taktzeit in Schritten von 0,1 Sekunden",
      selected: "gewählt",
      s1: "Ein Band, drei Stationen, ein Takt",
      s2: "Vor dem Engpass wächst der Puffer",
      s3: "Station 2 wird schneller: Der Engpass wandert zu Station 3",
    },
    en: {
      title: "Flow line with a bottleneck",
      sub: "The slowest station sets the output of the whole line.",
      fig: "Fig. 1",
      card: "Conveyor with three stations",
      hint: "Pointer left/right: cycle time · keys 1–3 pick a station, ← → change it",
      bottleneck: "Bottleneck",
      cycle: "cycle",
      rate: "per min",
      buffer: "buffer",
      label:
        "A conveyor with three work stations. A feeder puts raw parts on the belt, each station presses its part for its cycle time, and finished parts drop into a crate at the end. A buffer builds up in front of the slowest station, whose signal lamp glows orange.",
      keyLit: "Orange: the station with the longest cycle time, the bottleneck",
      keyRaised: "Cartons: empty, taped after S1, labelled after S2, strapped after S3",
      caption:
        "Throughput = 60 s ÷ longest cycle time. With cycle times of 1.0 s, 2.0 s and 1.5 s the line makes 30 pieces per minute, however fast S1 and S3 are. The buffer in front of S2 (6 places) fills at 0.5 parts per second, then S1 is blocked. Improve S2 to 1.2 s and throughput only rises to 40 pieces per minute: the bottleneck moves to S3.",
      aria: "Conveyor: keys 1 to 3 pick a station, arrow keys change its cycle time in steps of 0.1 seconds",
      selected: "selected",
      s1: "One belt, three stations, one pace",
      s2: "The buffer grows in front of the bottleneck",
      s3: "Station 2 gets faster: the bottleneck moves to station 3",
    },
  },
  lang,
);

// ---------- world ----------
const WIDTH = 900;
const HEIGHT = 380;
const AZ = 64;
const BZ = LINE.belt;          // belt top
const X0 = -268;               // belt start drum
const X1 = 262;                // belt end drum
const RAIL_Y = [14, 18];       // rail inner and outer y (mirrored for the back rail)
const RAIL_Z = [32, 42];
const LEGS = [-240, -80, 66, 222];
const POST_Y = [24, 32];
const POST_TOP = 84;
const BEAM_TOP = 92;
const HEAD = { z0: 64, z1: 84, half: 12 };
const RAM = { half: 4, z0: 55, z1: 67, stroke: 4 };
const ITEM = { half: 6, h: 9 };
const FEEDER = { x: X0 - 6, y: -20, w: 34, d: 40, r: 1.5 };
const FEEDER_Z = [RAIL_Z[1], 70];
const CRATE = { x: 268, y: -24, w: 48, d: 48 };
const CRATE_H = 30;
const WALL = 2;

const P = k.fitProjection(
  [
    ...k.boxCorners({ x: FEEDER.x, y: -34, w: CRATE.x + CRATE.w - FEEDER.x, d: 68 }, 0, BEAM_TOP + 8),
  ],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: AZ },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);
const plan = (x0, y0, x1, y1, r = 0.8) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), d: Math.abs(y1 - y0), r });
const box = (x0, y0, x1, y1, z0, z1, style = {}, bevel = 0.4, r = 0.8) => S(k.slabOf(plan(x0, y0, x1, y1, r), z0, z1 - z0, P, 3, bevel), style);

// ---------- static parts ----------
function halo() {
  return `<path class="iso-halo" d="${k.haloOf(plan(X0 - 10, -36, CRATE.x + CRATE.w + 4, 36, 10), 0, 1, P)}"/>`;
}

function leg(x, y) {
  const out = [];
  out.push(S(k.cylinder(x, y, 4.2, 0, 1.6, P, 24), { tone: "lo" }));
  out.push(box(x - 2.5, y - 2.5, x + 2.5, y + 2.5, 1.6, RAIL_Z[0], { tone: "mid" }, 0.3, 0.6));
  out.push(D([at([x, y + 2.5, RAIL_Z[0] - 4])], { size: 0.45 }));
  return out.join("");
}

function legsAndBraces(side) {
  // side -1: back row (drawn first), +1: front row
  const out = [];
  const y = 16 * side;
  for (const x of LEGS) {
    if (side < 0) out.push(leg(x, y));
    else {
      out.push(box(x - 1.5, -15, x + 1.5, 15, 9, 12, { tone: "lo" }, 0.2, 0.4)); // cross brace between the legs
      out.push(leg(x, y));
    }
  }
  return out.join("");
}

function rail(side) {
  const [inner, outer] = RAIL_Y;
  const y0 = side * inner;
  const y1 = side * outer;
  const out = [];
  out.push(box(X0 - 4, y0, X1 + 4, y1, RAIL_Z[0], RAIL_Z[1], { tone: "mid" }, 0.4, 1));
  if (side > 0) {
    // roller axle ends along the front face of the front rail, and the two drum bearings
    const axles = [];
    for (let x = X0 + 10; x <= X1 - 10; x += 20) axles.push(at([x, outer, 36]));
    out.push(D(axles, { size: 0.5, tone: "mid" }));
    for (const x of [X0 + 4, X1 - 4]) {
      out.push(L(k.sideRing([x, outer, 37], 3.2, "y", P, 20), { tone: "lo" }));
      out.push(D([at([x, outer, 37])], { size: 0.7, tone: "hi" }));
    }
  }
  return out.join("");
}

function belt() {
  const out = [];
  out.push(box(X0, -RAIL_Y[0], X1, RAIL_Y[0], BZ - 3, BZ, { tone: "mid", crease: "lo" }, 0.2, 2.5));
  // the belt joint, edge to edge across the belt top
  out.push(L(k.lineOnTop([X0 + 60, -RAIL_Y[0]], [X0 + 60, RAIL_Y[0]], BZ, P), { tone: "faint" }));
  return out.join("");
}

// highlight of a buffer zone on the belt top (opacity driven by the timeline / bottleneck)
function bufferGlow(segment) {
  const from = exitOf(LINE, segment - 1) - LINE.pitch / 2;
  const to = stopOf(LINE, segment) + LINE.pitch / 2;
  const d = k.onTop([[from, -RAIL_Y[0] + 1], [to, -RAIL_Y[0] + 1], [to, RAIL_Y[0] - 1], [from, RAIL_Y[0] - 1]], BZ + 0.05, P, true);
  return `<path data-glow="${segment}" d="${d}" style="fill:var(--anatomy-lit);fill-opacity:.14;stroke:var(--anatomy-lit);stroke-opacity:.5;stroke-width:var(--anatomy-weight);opacity:0"/>`;
}

// slot ruler on the front rail top: one major tick per buffer place
function bufferRuler(segment) {
  const out = [];
  const stop = stopOf(LINE, segment);
  const cap = capacityOf(LINE, segment);
  const from = stop - (cap - 0.5) * LINE.pitch;
  const to = stop + LINE.pitch / 2;
  const strip = plan(from, RAIL_Y[0] + 0.6, to, RAIL_Y[1] - 0.6, 0.6);
  out.push(S(k.slabOf(strip, RAIL_Z[1], 0.5, P, 3), { tone: "lo", crease: "none" }));
  const major = [];
  const minor = [];
  for (let i = 0; i < cap; i++) {
    const x = stop - i * LINE.pitch;
    major.push(k.lineOnTop([x, strip.y], [x, strip.y + 2.2], RAIL_Z[1] + 0.5, P));
    minor.push(k.lineOnTop([x - LINE.pitch / 2, strip.y], [x - LINE.pitch / 2, strip.y + 1.1], RAIL_Z[1] + 0.5, P));
  }
  out.push(L(minor.join(""), { tone: "lo" }), L(major.join(""), { tone: "mid" }));
  out.push(D([at([from + 1.2, strip.y + strip.d / 2, RAIL_Z[1] + 0.5]), at([to - 1.2, strip.y + strip.d / 2, RAIL_Z[1] + 0.5])], { size: 0.4 }));
  return out.join("");
}

function post(sx, side) {
  const [a, b] = POST_Y;
  const y0 = side * a;
  const y1 = side * b;
  const out = [];
  out.push(box(sx - 7, Math.min(y0, y1) - 3, sx + 7, Math.max(y0, y1) + 3, 0, 2, { tone: "lo" }, 0.4, 1.2));
  out.push(D(k.corners(plan(sx - 7, Math.min(y0, y1) - 3, sx + 7, Math.max(y0, y1) + 3), 2).map(([x, y]) => at([x, y, 2])), { size: 0.45 }));
  out.push(box(sx - 4, y0, sx + 4, y1, 2, POST_TOP, { tone: "mid" }, 0.4, 0.8));
  return out.join("");
}

function controlBox(sx, index) {
  const out = [];
  const x0 = sx + 4;
  const x1 = sx + 12;
  out.push(box(x0, 25, x1, 31, 50, 64, { tone: "mid" }, 0.4, 0.6));
  out.push(D([at([x0 + 2.5, 28, 64]), at([x0 + 5.5, 28, 64])], { size: 0.8, tone: index === 1 ? "mid" : "lo" }));
  out.push(L(k.sideSeam(plan(x0, 25, x1, 31, 0.6), 60, P, 3), { tone: "faint" }));
  return out.join("");
}

function beam(sx, index) {
  const out = [];
  out.push(box(sx - 6, -POST_Y[1] - 2, sx + 6, POST_Y[1] + 2, POST_TOP, BEAM_TOP, { tone: "mid" }, 0.5, 1));
  out.push(D([-28, 28].map((y) => at([sx, y, BEAM_TOP])), { size: 0.5 }));
  // signal lamp: socket, glass, cap; lit (orange) on the bottleneck
  out.push(`<g data-lamp="${index}">`);
  out.push(S(k.cylinder(sx, 0, 3.6, BEAM_TOP, 1.6, P, 24), { tone: "mid" }));
  out.push(S(k.cylinder(sx, 0, 2.8, BEAM_TOP + 1.6, 5.4, P, 24), { tone: "hi", className: "fb-litable" }));
  out.push(S(k.cylinder(sx, 0, 3.2, BEAM_TOP + 7, 1.2, P, 24), { tone: "mid" }));
  out.push(`</g>`);
  return out.join("");
}

function head(sx, index) {
  const out = [];
  const h = HEAD.half;
  out.push(S(k.slabOf(plan(sx - h, -h, sx + h, h, 1.2), HEAD.z0, HEAD.z1 - HEAD.z0, P, 4, 0.8), { tone: "hi", crease: "lo", className: "fb-litable", inner: L(k.sideSeam(plan(sx - h, -h, sx + h, h, 1.2), HEAD.z0 + 4, P, 4), { tone: "faint" }) }));
  // vents on the top: closed slots
  for (const dx of [-6, -2, 2, 6]) out.push(L(k.planOutline(plan(sx + dx - 0.8, -7, sx + dx + 0.8, 7, 0.7), HEAD.z1, P, 3), { tone: "lo" }));
  out.push(k.faceTextSvg(k.sideMatrix([sx + 7.5, h], HEAD.z0 + 9.5, P, "left"), `S${index + 1}`, { size: 6.5, tone: "hi", anchor: "middle" }));
  out.push(D(k.corners(plan(sx - h, -h, sx + h, h), 2.4).map(([x, y]) => at([x, y, HEAD.z1])), { size: 0.45 }));
  return out.join("");
}

function ram(sx) {
  const out = [];
  out.push(box(sx - RAM.half, -RAM.half, sx + RAM.half, RAM.half, RAM.z0, RAM.z1, { tone: "mid", crease: "none" }, 0.3, 0.8));
  out.push(S(k.cylinder(sx, 0, 4.6, RAM.z0 - 1.5, 1.5, P, 24), { tone: "hi" }));
  return out.join("");
}

function feeder(part) {
  // housing over the belt start; parts appear inside it. part: "back" | "front"
  const out = [];
  const { x, y, w, d } = FEEDER;
  if (part === "back") return box(x, y, x + w, y + 2, FEEDER_Z[0], FEEDER_Z[1], { tone: "mid" }, 0.3, 0.4);
  out.push(S(k.slabOf(FEEDER, FEEDER_Z[0], FEEDER_Z[1] - FEEDER_Z[0], P, 3, 0.8), { tone: "mid", inner: L(k.sideSeam(FEEDER, FEEDER_Z[0] + 8, P, 3), { tone: "faint" }) }));
  // the outlet in the +x face, a closed slot
  const fx = x + w;
  const slot = [[fx, -8, FEEDER_Z[0] + 0.2], [fx, 8, FEEDER_Z[0] + 0.2], [fx, 8, FEEDER_Z[0] + 11], [fx, -8, FEEDER_Z[0] + 11]];
  out.push(`<path d="${k.pathOf(k.pointsAt(slot, P), true)}" style="fill:var(--anatomy-shade-0);stroke:var(--anatomy-lo);stroke-width:var(--anatomy-weight)"/>`);
  // a stack of raw cartons waiting on the lid
  const lid = FEEDER_Z[1];
  out.push(box(x + 4, y + 6, x + w - 4, y + d - 6, lid, lid + 1.4, { tone: "lo" }, 0.3, 1));
  for (const [cx, cy, z] of [[x + 10, -6, lid + 1.4], [x + 10, 7, lid + 1.4], [x + 23, 0, lid + 1.4], [x + 10, 0, lid + 10.4]]) {
    out.push(box(cx - ITEM.half, cy - ITEM.half, cx + ITEM.half, cy + ITEM.half, z, z + ITEM.h, { tone: "mid" }, 0.4, 0.6));
  }
  out.push(D(k.corners(FEEDER, 3).map(([px, py]) => at([px, py, lid])), { size: 0.45 }));
  return out.join("");
}

function crate(part) {
  const { x, y, w, d } = CRATE;
  const out = [];
  if (part === "back") {
    out.push(`<path class="iso-halo" d="${k.haloOf(plan(x, y, x + w, y + d, 2), 0, 1, P)}"/>`);
    out.push(box(x, y, x + w, y + d, 0, 3, { tone: "lo" }, 0.3, 1));
    out.push(box(x, y, x + w, y + WALL, 3, CRATE_H, { tone: "mid" }, 0.3, 0.4));
    out.push(box(x, y + WALL, x + WALL, y + d - WALL, 3, CRATE_H, { tone: "mid" }, 0.3, 0.4));
    return out.join("");
  }
  out.push(box(x + w - WALL, y + WALL, x + w, y + d - WALL, 3, CRATE_H, { tone: "mid" }, 0.3, 0.4));
  out.push(box(x, y + d - WALL, x + w, y + d, 3, CRATE_H, { tone: "mid", inner: L(k.sideSeam(plan(x, y + d - WALL, x + w, y + d, 0.4), 12, P, 3), { tone: "faint" }) }, 0.3, 0.4));
  out.push(D([at([x + 4, y + d, 26]), at([x + w - 4, y + d, 26])], { size: 0.5 }));
  return out.join("");
}

// four looks of a carton, built at x = y = 0 on the belt top and placed with <use>
function itemDefs() {
  const h = ITEM.half;
  const z0 = BZ;
  const z1 = BZ + ITEM.h;
  const body = (tone) => S(k.slabOf(plan(-h, -h, h, h, 0.6), z0, ITEM.h, P, 3, 0.5), { tone, crease: "lo" });
  const tape = L(k.lineOnTop([-h, 0], [h, 0], z1, P), { tone: "mid" });
  const label = S(k.slabOf(plan(-4.2, 1.4, 1.6, 4.6, 0.3), z1, 0.25, P, 2), { tone: "mid", crease: "none" });
  const strap = L(k.lineOnTop([-1.5, -h], [-1.5, h], z1, P) + k.segment([-1.5, h, z1], [-1.5, h, z0], P), { tone: "hi" });
  const looks = [body("mid"), body("mid") + tape, body("hi") + tape + label, body("hi") + tape + label + strap];
  return `<defs>${looks.map((svg, i) => `<g id="fb-item-${i}">${svg}</g>`).join("")}</defs>`;
}

// ---------- assemble in painter's order ----------
const stations = LINE.stations;
const body = [
  itemDefs(),
  halo(),
  legsAndBraces(-1),
  rail(-1),
  ...stations.map((sx) => post(sx, -1)),
  feeder("back"),
  crate("back"),
  belt(),
  bufferGlow(1),
  bufferGlow(2),
  `<g data-part="items"></g>`,
  feeder("front"),
  crate("front"),
  rail(1),
  bufferRuler(1),
  bufferRuler(2),
  legsAndBraces(1),
  ...stations.map((sx, i) => `<g data-ram="${i}">${ram(sx)}</g>${head(sx, i)}`),
  ...stations.map((sx, i) => post(sx, 1) + controlBox(sx, i) + beam(sx, i)),
];
const svg = k.figureSvg({ width: WIDTH, height: HEIGHT, label: TXT.label, body });

// ---------- live code (both page kinds) ----------
const CONST = `
const P = ${JSON.stringify(P)};
const LANG = ${JSON.stringify(lang)};
const TXT = ${JSON.stringify(TXT)};
const BZ = ${BZ}, RAM_STROKE = ${RAM.stroke};
const DT = 1 / 120;
const svg = document.querySelector(".iso-svg");
const itemsLayer = svg.querySelector('[data-part="items"]');
const rams = [...svg.querySelectorAll("[data-ram]")];
const heads = [...svg.querySelectorAll(":scope > .iso-solid.fb-litable")];
const glows = { 1: svg.querySelector('[data-glow="1"]'), 2: svg.querySelector('[data-glow="2"]') };
const readout = document.querySelector("[data-readout]");
const plate = document.querySelector(".iso-plate");
const num = (value, digits) => { const text = Math.abs(value).toLocaleString(LANG === "en" ? "en-GB" : "de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits }); return (value < 0 ? "−" : "") + text; };
function paint(m, cycles, opts = {}) {
  // parts on the belt and in the stations, far to near
  const parts = [];
  m.segments.forEach((queue) => queue.forEach((part) => parts.push([part.x, 0, part.stage])));
  m.stations.forEach((st) => { if (st.part) parts.push([st.part.x, 0, st.part.stage]); });
  m.falling.forEach((part) => parts.push([part.x, part.z, part.stage]));
  parts.sort((a, b) => a[0] - b[0]);
  itemsLayer.innerHTML = parts.map(([x, z, stage]) => '<use href="#fb-item-' + stage + '" transform="' + translateAlong(P, [x, 0, z]) + '"/>').join("");
  // presses: down and up once per cycle while a part is under them
  m.stations.forEach((st, i) => {
    const prog = st.part && st.left > 0 ? 1 - st.left / st.cycle : 0;
    const press = RAM_STROKE * Math.sin(Math.PI * Math.min(1, prog / 0.6)) * (prog < 0.6 ? 1 : 0);
    rams[i].setAttribute("transform", translateAlong(P, [0, 0, -press]));
  });
  // the bottleneck is the one lit part
  // opts.focus: a station index lights that one instead (-2: none), for scenes that name the stations
  const r = readoutOf(m, cycles);
  const lit = opts.focus === undefined || opts.focus === -1 ? r.bottleneck : opts.focus;
  heads.forEach((el, i) => el.toggleAttribute("data-lit", i === lit));
  svg.querySelectorAll("[data-lamp]").forEach((g, i) => g.querySelectorAll(".fb-litable").forEach((el) => el.toggleAttribute("data-lit", i === lit)));
  for (const s of [1, 2]) glows[s].style.opacity = String(opts.glow?.[s] ?? (r.bottleneck === s && m.segments[s].length > 1 ? 1 : 0));
  const cap = capacityOf(LINE, Math.max(1, r.bottleneck));
  if (opts.mode === "cycles" || opts.mode === "buffer") {
    // "cycles": the three cycle times; "buffer": the queue in front of the bottleneck
    const text = opts.mode === "cycles" ? cycles.map((c, i) => "S" + (i + 1) + " " + num(c, 1) + " s").join(" · ") : TXT.buffer + " " + r.buffer + "/" + cap;
    if (readout.textContent !== text) readout.textContent = text;
    return r;
  }
  const key = TXT.bottleneck + " S" + (r.bottleneck + 1);
  const rest = " · " + TXT.cycle + " " + num(r.cycle, 1) + " s · " + num(r.rate, 0) + " " + TXT.rate + (r.bottleneck > 0 ? " · " + TXT.buffer + " " + r.buffer + "/" + cap : "") + (opts.extra ?? "");
  if (opts.html) { const html = '<span class="iso-readout-key">' + key + "</span>" + rest; if (readout.innerHTML !== html) readout.innerHTML = html; }
  else if (readout.textContent !== key + rest) readout.textContent = key + rest;
  return r;
}
`;

const LIVE_WEB = `
const stage = document.querySelector(".iso-stage");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const MIN = 0.6, MAX = 2.4;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let cycles = [...LINE.cycles], target = [...LINE.cycles], pick = 1;
let model = createLine(), carry = 0, last = 0, frame = 0, visible = false, touring = !still.matches, clock = 0, idle = 0;
const tour = (t) => (Math.floor(t / 12) % 2 === 0 ? 2.0 : 1.2);
function describe() {
  const r = readoutOf(model, target);
  stage.setAttribute("aria-valuenow", target[pick].toFixed(1));
  stage.setAttribute("aria-valuetext", "S" + (pick + 1) + " " + TXT.selected + ", " + TXT.cycle + " " + num(target[pick], 1) + " s, " + TXT.bottleneck + " S" + (r.bottleneck + 1) + ", " + num(r.rate, 0) + " " + TXT.rate);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) { clock += dt; target[1] = tour(clock); }
  for (let i = 0; i < 3; i++) cycles[i] = still.matches ? target[i] : cycles[i] + (target[i] - cycles[i]) * (1 - Math.exp(-dt / 0.3));
  carry += dt;
  while (carry >= DT) { stepLine(model, DT, cycles); carry -= DT; }
  paint(model, cycles, { extra: pick !== 1 || !touring ? " · S" + (pick + 1) + " " + TXT.selected : "" });
  frame = visible ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (value) => { touring = false; target[pick] = clamp(Math.round(value * 10) / 10, MIN, MAX); describe(); clearTimeout(idle); idle = setTimeout(() => { touring = !still.matches; clock = 0; pick = 1; target = [...LINE.cycles]; describe(); }, 6000); run(); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("pointermove", (event) => {
  const b = svg.getBoundingClientRect();
  steer(MIN + clamp(((event.clientX - b.left) / b.width - 0.15) / 0.7, 0, 1) * (MAX - MIN));
});
stage.addEventListener("keydown", (event) => {
  if (["1", "2", "3"].includes(event.key)) { pick = Number(event.key) - 1; steer(target[pick]); event.preventDefault(); return; }
  const big = event.shiftKey ? 0.5 : 0.1;
  let next = null;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") next = target[pick] + big;
  if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = target[pick] - big;
  if (event.key === "Home") next = MIN;
  if (event.key === "End") next = MAX;
  if (event.key === "Escape") { pick = 1; target = [...LINE.cycles]; next = target[1]; }
  if (next === null) return;
  event.preventDefault();
  steer(next);
});
describe();
// warm start: a still page shows the line already running
for (let i = 0; i < 120 * 14; i++) stepLine(model, DT, cycles);
paint(model, cycles);
`;

// Video: three scenes, about 26 s. S holds what the tweens change; the line is simulated
// with a fixed step up to S.time, with the cycle times the timeline had at every earlier step.
// Video: the default story has three scenes (about 26 s). A video project can pass its own
// story with --story file.js: a script that sets STORY = { state, scenes, overlays } (see
// references/thws.md). S holds what the tweens change; the line is simulated with a fixed step
// up to S.time, with the cycle times the timeline had at every earlier step, and only while S.on.
const DEFAULT_STORY = `
const STORY = {
  state: {},
  scenes: [
    { name: "fb01_linie", dur: 9, sub: TXT.s1, tw: [tw(0.3, 0.7, to("show", 0, 1))] },
    { name: "fb02_engpass", dur: 8, sub: TXT.s2, tw: [tw(0.4, 0.6, to("glow1", 0, 1))] },
    { name: "fb03_verbessern", dur: 9, sub: TXT.s3, tw: [tw(0.6, 2.0, to("c2", 2.0, 1.2)), tw(1.2, 0.6, to("glow1", 1, 0)), tw(2.8, 0.6, to("glow2", 0, 1))] },
  ],
};
`;
const LIVE_VIDEO = `
const sim = fixedSim({ create: createLine, step: (m, dt, S) => { if (S.on) stepLine(m, dt, [S.c1, S.c2, S.c3]); }, dt: DT });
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
  state: { c1: LINE.cycles[0], c2: LINE.cycles[1], c3: LINE.cycles[2], show: 0, dim: 1, glow1: 0, glow2: 0, on: 1, focus: -1, mode: "full", ...Object.fromEntries((STORY.overlays ?? []).map((o) => ["ov_" + o.id, 0])), ...STORY.state },
  scenes: STORY.scenes,
  frame: document.querySelector(".iso-plate"),
  draw(S, stateAtTime) {
    const m = sim.at(S.time, (time) => stateAtTime(time));
    figure.style.opacity = String(S.show * S.dim);
    for (const id in overlays) overlays[id].style.opacity = String(S["ov_" + id]);
    const glow = { 1: S.glow1, 2: S.glow2 };
    paint(m, [S.c1, S.c2, S.c3], { html: true, glow, focus: S.focus, mode: S.mode });
  },
});
`;

const MODEL = moduleScript(join(HERE, "model.mjs"));
const plateBody = (stageAttrs) => k.plateHtml({
  fig: TXT.fig,
  title: TXT.card,
  hint: video ? "" : TXT.hint,
  readout: "",
  keys: video ? [] : [{ mark: "lit", label: TXT.keyLit }, { mark: "raised", label: TXT.keyRaised }],
  caption: video ? undefined : TXT.caption,
  body: `<div class="iso-stage"${stageAttrs}>${svg}</div>`,
});

const suffix = (video ? "-video" : "") + (lang === "en" ? "-en" : "");
const file = outFile ? resolve(outFile) : join(HERE, `foerderband${suffix}.html`);
if (video) {
  writeFileSync(file, videoPage({ title: TXT.title, sub: TXT.s1, lang, body: plateBody(""), script: kitScript() + timelineScript() + MODEL + CONST + (storyFile ? readFileSync(storyFile, "utf8") : DEFAULT_STORY) + LIVE_VIDEO }));
} else {
  writeFileSync(file, thwsPage({ title: TXT.title, sub: TXT.sub, lang, body: plateBody(` tabindex="0" role="slider" aria-label="${TXT.aria}" aria-valuemin="0.6" aria-valuemax="2.4" aria-valuenow="2.0" style="touch-action:pan-y"`), script: kitScript() + MODEL + CONST + LIVE_WEB, width: 980 }));
}
console.log("wrote", file.replace(HERE + "/", ""));
