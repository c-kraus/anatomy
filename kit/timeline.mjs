// Scripted timeline for Anatomy figures: every frame is a pure function of (scene, t),
// the same contract as the THWS video engine (video-builder/assets/anim/engine.js):
//
//   window.render(s, t)  draws scene s at t seconds; earlier scenes count at their end state
//   window.SCENES        [{ name, dur, last }]  (last = end of the last tween, for studio.py)
//   window.E.check()     layout warnings for the current frame (capture.py check prints them)
//   page.html?s=2&t=3.5  opens on that frame
//
// A figure keeps one state object S. Tweens only change S; draw(S) writes the SVG from it.
// S.time is the global clock (sum of earlier scene lengths + t), so a model that needs
// history (a queue that fills, a spring) steps a fixed-step simulation up to S.time and
// stays exact frame by frame. Nothing here reads the wall clock.
//
// Inline it like the kit: scripts/inline-kit.mjs timelineScript().

export const tlClamp = (x) => Math.max(0, Math.min(1, x));
export const tlEase = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
export const tlLerp = (a, b, p) => a + (b - a) * p;

// Tween helpers: [start, dur, fn(p, S)]
export const tw = (start, dur, fn) => [start, dur, fn];
export const to = (key, a, b) => (p, S) => { S[key] = tlLerp(a, b, tlEase(p)); };
export const set = (key, value) => (p, S) => { if (p > 0) S[key] = value; };
export const pulseOf = (key) => (p, S) => { S[key] = Math.sin(Math.PI * p); };

export function timeline({ scenes, state, draw, frame = null, sub = true }) {
  const initial = JSON.stringify(state);
  const starts = [];
  scenes.reduce((sum, scene, index) => ((starts[index] = sum), sum + scene.dur), 0);
  const total = scenes.reduce((sum, scene) => sum + scene.dur, 0);

  // state at scene s, local time t (tweens of earlier scenes at p = 1)
  function stateAt(s, t) {
    const S = JSON.parse(initial);
    const last = Math.min(Math.max(0, s), scenes.length - 1);
    const local = Math.min(Math.max(0, t), scenes[last].dur);
    for (let i = 0; i <= last; i++) {
      for (const [start, dur, fn] of scenes[i].tw ?? []) {
        if (i < last) fn(1, S);
        else if (local >= start) fn(dur > 0 ? tlClamp((local - start) / dur) : 1, S);
      }
    }
    S.scene = last;
    S.local = local;
    S.time = starts[last] + local;
    return S;
  }
  // state at a global time (for simulations that step through earlier params)
  function stateAtTime(time) {
    const T = Math.min(Math.max(0, time), total);
    let s = 0;
    while (s < scenes.length - 1 && T >= starts[s] + scenes[s].dur) s++;
    return stateAt(s, T - starts[s]);
  }

  const subEl = document.querySelector("[data-v-sub]");
  const subOf = (s) => scenes[s]?.sub ?? null;
  function render(s, t) {
    const S = stateAt(s, t);
    if (sub && subEl) {
      const text = subOf(S.scene);
      if (text !== null) {
        if (subEl.textContent !== text) subEl.textContent = text;
        const fresh = S.scene === 0 || subOf(S.scene - 1) !== text;
        subEl.style.opacity = fresh ? String(tlEase(tlClamp((S.local - 0.3) / 0.5))) : "1";
      }
    }
    draw(S, stateAtTime);
    return S;
  }

  // layout check, like engine.js E.check(): visible things outside 1920 x 1080 or the safe area
  function check() {
    const out = [];
    const W = innerWidth, H = innerHeight;
    const boxes = [frame ?? document.querySelector(".iso-plate"), document.querySelector("[data-v-title]"), subEl].filter(Boolean);
    for (const el of boxes) {
      const r = el.getBoundingClientRect();
      const name = (el.className || el.tagName) + ": " + (el.textContent || "").trim().slice(0, 40);
      if (r.width && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push("outside frame  " + name);
      if (r.width && r.bottom > 1061) out.push("below 1060 px  " + name);
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).whiteSpace === "nowrap") out.push("too long       " + name);
    }
    const readout = document.querySelector("[data-readout]");
    const plate = frame ?? document.querySelector(".iso-plate");
    if (readout && plate) {
      const a = readout.getBoundingClientRect(), b = plate.getBoundingClientRect();
      if (a.right > b.right + 1 || a.left < b.left - 1) out.push("readout outside its card  " + readout.textContent.trim().slice(0, 60));
    }
    return out;
  }

  const api = { render, stateAt, stateAtTime, check, total, starts };
  window.render = render;
  window.SCENES = scenes.map((scene) => ({ name: scene.name, dur: scene.dur, last: Math.max(0, ...(scene.tw ?? []).map(([start, dur]) => start + dur)) }));
  window.E = Object.assign(window.E ?? {}, { check, render, stateAt });
  const query = new URLSearchParams(location.search);
  render(Number(query.get("s") ?? scenes.length - 1), Number(query.get("t") ?? 999));
  return api;
}

// Fixed-step simulation cache: step(sim, dt, S) advances the model with the params of state S.
// sim.at(time) returns the model at that global time, stepping forward from the last call
// (or from zero when time went back), so random access stays exact and sequential capture is cheap.
export function fixedSim({ create, step, dt = 1 / 120 }) {
  let model = null;
  let steps = 0;
  return {
    at(time, paramsAt) {
      const want = Math.round(time / dt);
      if (!model || want < steps) {
        model = create();
        steps = 0;
      }
      while (steps < want) {
        step(model, dt, paramsAt(steps * dt));
        steps++;
      }
      return model;
    },
  };
}
