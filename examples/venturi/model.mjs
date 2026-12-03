// Venturi tube: a pure, fixed-step model. The build, the live page and the video timeline all use it.
//
// Truth (incompressible, horizontal):
//   continuity   A1 v1 = A2 v2            -> v2 = v1 (d1/d2)^2 = 4 v1
//   Bernoulli    dp = rho/2 (v2^2 - v1^2)  -> water column dh = dp / (rho g)
// The three glass tubes show the pressure as a water column above the pipe axis:
//   inlet fixed at H0, throat H0 - dh, outlet H0 - loss * dh (the diffuser recovers most of it).

export const TUBE = {
  d1: 50, d2: 25,             // mm: pipe and throat diameter (drawn as radii R1, R2 in world units)
  R1: 20, R2: 10,
  // x of the section ends along the axis: inlet pipe | cone | throat | diffuser | outlet pipe
  x: [-236, -130, -92, -52, 70, 176],
  taps: [-180, -72, 126],     // x of the three glass tubes: inlet, throat, outlet
  z: 40,                      // z of the pipe axis
  K: 1.0,                     // world units per cm of water column
  H0: 100,                    // cm: column at the inlet
  top: 112,                   // cm: top of the glass tubes
  loss: 0.1,                  // share of dh that is lost for good
  rho: 1000, g: 9.81,
  anim: 50,                   // world units per s for 1 m/s, so the particles are watchable
  lag: 0.5,                   // s: the columns follow the flow with this time constant
  particles: 150,
};

const smooth = (t) => t * t * (3 - 2 * t);
export function radiusAt(T, x) {
  const [a, b, c, d, e] = T.x;
  if (x <= b) return T.R1;
  if (x <= c) return T.R1 + (T.R2 - T.R1) * smooth((x - b) / (c - b));
  if (x <= d) return T.R2;
  if (x <= e) return T.R2 + (T.R1 - T.R2) * smooth((x - d) / (e - d));
  return T.R1;
}

export const speedsOf = (T, v1) => ({ v1, v2: v1 * (T.d1 / T.d2) ** 2 });
export function dpOf(T, v1) {
  const { v2 } = speedsOf(T, v1);
  return (T.rho / 2) * (v2 * v2 - v1 * v1);
}
export const dhOf = (T, v1) => (dpOf(T, v1) / (T.rho * T.g)) * 100; // cm
export function headsOf(T, v1) {
  const dh = dhOf(T, v1);
  return [T.H0, T.H0 - dh, T.H0 - T.loss * dh];
}

// deterministic pseudo-random numbers, so every run (and every frame) is the same
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// particles evenly spread over the volume, so that moving them at v ~ 1/R^2 keeps them evenly spread
export function createFlow(T = TUBE) {
  const x0 = T.x[0], x1 = T.x[T.x.length - 1];
  const n = 600;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const xm = x0 + ((i - 0.5) / n) * (x1 - x0);
    cum.push(cum[i - 1] + radiusAt(T, xm) ** 2);
  }
  const total = cum[n];
  const random = rng(7);
  const parts = [];
  for (let i = 0; i < T.particles; i++) {
    const want = ((i + random()) / T.particles) * total;
    let j = 1;
    while (j < n && cum[j] < want) j++;
    const x = x0 + ((j - 1 + (want - cum[j - 1]) / (cum[j] - cum[j - 1])) / n) * (x1 - x0);
    parts.push({ x, rho: Math.sqrt(random()) * 0.82, angle: random() * Math.PI * 2 });
  }
  return { t: 0, parts, heads: headsOf(T, 0) };
}

// One fixed step at inlet speed v1 (m/s).
export function stepFlow(m, dt, v1, T = TUBE) {
  m.t += dt;
  const x0 = T.x[0], x1 = T.x[T.x.length - 1];
  const len = x1 - x0;
  for (const p of m.parts) {
    p.x += T.anim * v1 * (T.R1 / radiusAt(T, p.x)) ** 2 * dt;
    if (p.x >= x1) p.x -= len;
  }
  const want = headsOf(T, v1);
  const k = 1 - Math.exp(-dt / T.lag);
  m.heads = m.heads.map((h, i) => h + (want[i] - h) * k);
  return m;
}

// What the card says.
export function readoutOf(T, v1) {
  const { v2 } = speedsOf(T, v1);
  return { v1, v2, dp: dpOf(T, v1), dh: dhOf(T, v1) };
}
