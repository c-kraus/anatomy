// THWS look for Anatomy figures: white paper, Inter, one accent (THWS orange #FF6A00),
// card frame as in the THWS video engine (3 px #e2e2e2, radius 14), German or English text.
//
// Two page kinds:
//   thwsPage(...)   an interactive figure for the web or Moodle (hover and keyboard as usual)
//   videoPage(...)  a 1920 x 1080 stage for the video-builder: no pointer, window.render(s, t)
//                   and window.SCENES come from kit/timeline.mjs
//
// The tokens only redefine the kit's own variables, so every helper in iso-kit.mjs draws
// in the THWS look without changes. Use data-theme="thws" on the wrapper (pages set it).

import { ISO_CSS } from "./iso-kit.mjs";

export const THWS = {
  orange: "#FF6A00",
  orangeSoft: "rgba(255,106,0,.12)",
  ink: "#111111",
  grey: "#6d6d6d",
  line: "#e2e2e2",
  ok: "#1f8a4c",
  bad: "#c0392b",
};

export const THWS_CSS = `
.iso[data-theme="thws"]{
  --anatomy-page:#ffffff;--anatomy-card:#ffffff;--anatomy-text:#111111;--anatomy-strong:#111111;--anatomy-muted:#6d6d6d;
  --anatomy-paper:#ffffff;--anatomy-face:#ffffff;--anatomy-top:#ffffff;
  --anatomy-shade-0:#d9d9d6;--anatomy-shade-1:#e3e3e0;--anatomy-shade-2:#ecebe8;--anatomy-shade-3:#f4f4f1;
  --anatomy-lit-top:#fff1e6;--anatomy-lit-shade:#ffd9bd;
  --anatomy-hi:#262626;--anatomy-mid:#8a8a8a;--anatomy-lo:#b8b8b8;--anatomy-faint:#dadada;--anatomy-lit:#FF6A00;
  --anatomy-halo:#8a8a80;--anatomy-halo-opacity:.28;--anatomy-dot:#3a3a3a;
  --anatomy-red:#c0392b;--anatomy-green:#1f8a4c;--anatomy-blue:#3e63dd;
  --anatomy-weight:.8px;
  --anatomy-mono:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  --thws-orange:#FF6A00;--thws-line:#e2e2e2;--thws-grey:#6d6d6d;
}
.iso[data-theme="thws"] .iso-solid[data-lit]>.iso-edge{stroke-width:calc(var(--anatomy-weight) * 1.6)}
.iso[data-theme="thws"] .iso-line[data-tone="lit"]{stroke-width:calc(var(--anatomy-weight) * 1.6)}
.iso[data-theme="thws"] .iso-face-text{font-weight:600;letter-spacing:.02em}
.iso[data-theme="thws"] .iso-plate{background:#fff;box-shadow:none;border:3px solid var(--thws-line);border-radius:14px}
.iso[data-theme="thws"] .iso-plate[data-accent]{border-color:var(--thws-orange)}
.iso[data-theme="thws"] .iso-plate-corner{font-family:Inter,ui-sans-serif,system-ui,sans-serif;font-size:12px;letter-spacing:.02em}
.iso[data-theme="thws"] .iso-plate-corner[data-corner="fig"]{color:var(--thws-grey);font-weight:600;text-transform:uppercase;letter-spacing:.06em}
.iso[data-theme="thws"] .iso-plate-corner[data-corner="title"]{color:var(--anatomy-text);font-weight:800;text-transform:none;letter-spacing:0;font-size:14px}
.iso[data-theme="thws"] .iso-plate-corner[data-corner="hint"]{color:var(--thws-grey);font-weight:400;text-transform:none;letter-spacing:0}
.iso[data-theme="thws"] .iso-plate-corner[data-corner="readout"]{color:var(--anatomy-text);font-weight:600;font-variant-numeric:tabular-nums}
.iso[data-theme="thws"] .iso-legend{color:var(--thws-grey);font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.iso[data-theme="thws"] .iso-swatch[data-mark="lit"] path{stroke:var(--thws-orange);stroke-width:2}
.iso[data-theme="thws"] .iso-stage:focus-visible{outline:2px solid var(--thws-orange);outline-offset:6px;border-radius:6px}
`;

const PAGE_CSS = `
*{box-sizing:border-box}
html{color-scheme:light}
body{margin:0;background:#fff;color:#111;font:15px/1.6 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.iso-page{width:min(__WIDTH__px,100% - 32px);margin:56px auto 88px}
.iso-page h1{font-size:28px;font-weight:800;margin:0 0 4px}
.iso-page .thws-sub{color:#6d6d6d;margin:0 0 8px}
.iso-page .thws-rule{width:56px;height:4px;background:#FF6A00;border-radius:2px;margin:10px 0 0}
`;

// 1920 x 1080 stage, same frame rules as the video-builder's engine.css:
// title 52 px at left 150 / top 96, subtitle 30 px grey, safe margin 150 px, nothing below 1060 px.
const VIDEO_CSS = `
*{box-sizing:border-box}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#fff;color:#111;font-family:Inter,sans-serif;font-size:32px;-webkit-font-smoothing:antialiased}
.iso-video .v-h1{position:absolute;left:150px;top:96px;margin:0;font-size:52px;font-weight:800;line-height:1.15;white-space:nowrap}
.iso-video .v-sub{position:absolute;left:150px;top:166px;margin:0;font-size:30px;color:#6d6d6d;white-space:nowrap}
.iso-video .iso-figure{position:absolute;left:150px;top:__TOP__px;width:1620px;margin:0}
.iso-video .iso-plate{padding:58px 48px 76px}
.iso-video .iso-plate-corners{inset:22px 30px}
.iso-video .iso-plate-corner[data-corner="fig"]{font-size:24px}
.iso-video .iso-plate-corner[data-corner="title"],.iso-video .iso-plate-corner[data-corner="hint"]{display:none}
.iso-video .iso-plate-corner[data-corner="readout"]{font-size:34px}
.iso-video .iso-readout-key{color:#FF6A00;font-weight:800}
.iso[data-theme="thws"].iso-video{--anatomy-weight:1.5px}
.iso-video .iso-halo{filter:blur(14px)}
`;

const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (script) => (script ? `<script type="module">${script.replace(/<\/(script)/gi, "<\\/$1")}</script>` : "");
const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">`;

// Interactive page. lang: "de" | "en" (html lang de-DE / en-GB, as the video-builder expects).
export function thwsPage({ title, sub = "", lang = "de", body, script = "", width = 760, fonts = true }) {
  const head = `<h1>${escape(title)}</h1>${sub ? `<p class="thws-sub">${escape(sub)}</p>` : ""}<div class="thws-rule"></div>`;
  return `<!doctype html><html lang="${lang === "en" ? "en-GB" : "de-DE"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>${fonts ? FONT : ""}<style>${ISO_CSS}${THWS_CSS}${PAGE_CSS.replace("__WIDTH__", String(width))}</style></head><body class="iso" data-theme="thws"><main class="iso-page">${head}${body}</main>${inline(script)}</body></html>`;
}

// Video page: 1920 x 1080, no pointer. The live script must call timeline(...) from kit/timeline.mjs,
// which sets window.render(s, t), window.SCENES and window.E.check for capture.py and scripts/film.mjs.
export function videoPage({ title, sub = "", lang = "de", body, script = "", top = 236, fonts = true }) {
  return `<!doctype html><html lang="${lang === "en" ? "en-GB" : "de-DE"}"><head><meta charset="utf-8"><title>${escape(title)}</title>${fonts ? FONT : ""}<style>${ISO_CSS}${THWS_CSS}${VIDEO_CSS.replace("__TOP__", String(top))}</style></head><body class="iso iso-video" data-theme="thws"><h1 class="v-h1" data-v-title>${escape(title)}</h1><p class="v-sub" data-v-sub>${escape(sub)}</p>${body}${inline(script)}</body></html>`;
}

// Number format as in the course scripts: de-DE 1,5 / en-GB 1.5, typographic minus.
export function fmtOf(lang) {
  const locale = lang === "en" ? "en-GB" : "de-DE";
  return (value, digits = 0) => {
    const text = Math.abs(value).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return (value < 0 ? "−" : "") + text;
  };
}

// Pick strings for a language: words({ de: {...}, en: {...} }, "en") falls back to German per key.
export function words(table, lang) {
  return { ...table.de, ...(lang === "en" ? table.en : {}) };
}
