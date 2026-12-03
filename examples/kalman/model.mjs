// Kalman filter, one dimension: a spacecraft passes a ground station; the station measures its
// position along the path with noise and a filter keeps an estimate. Pure and fixed-step:
// the build, the live page and the video timeline all use this module.
//
// Truth (scalar Kalman filter, constant known speed):
//   predict   x̂ ← x̂ + v·dt,   P ← P + Q·dt/T        (uncertainty grows while it predicts)
//   update    K = P / (P + R),  x̂ ← x̂ + K (z − x̂),  P ← (1 − K) P
// With R = 16 km² (σ 4 km) and Q = 3.24 km² per cycle the filter sits in its steady state:
//   prior P = 9 km² (σ 3 km), gain 9/25 = 0.36, posterior 5.76 km² (σ 2.4 km).

export const TRACK = {
  x0: -176,          // x where the spacecraft starts
  speed: 3.8,          // world units per s along the path
  H: 150,            // z of the spacecraft
  km: 8,             // world units per km along the path (for the bands)
  R: 16,             // km²: measurement variance (σ 4 km)
  Q: 3.24,           // km²: added uncertainty per cycle of prediction
  P0: 5.76,          // km²: start in the steady state after an update
  err0: 1.2,         // km: start error of the estimate (behind the truth)
  keep: 7,           // s: how long a measurement mark stays visible
};

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function createTrack(T = TRACK, seed = 11) {
  const random = rng(seed);
  const gauss = () => {
    const u = Math.max(1e-9, random());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  };
  return {
    gauss, t: 0, truth: T.x0, est: T.x0 - T.err0 * T.km, from: T.x0 - T.err0 * T.km, jump: 1,
    P: T.P0, Pfrom: T.P0, prior: T.P0 + T.Q, K: (T.P0 + T.Q) / (T.P0 + T.Q + T.R),
    tau: 0, mclock: 0, updates: 0, marks: [], z: null,
  };
}

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// what is drawn: the estimate and its variance glide to the new values in 0.6 s after an update
export const shownOf = (m) => {
  const e = ease(m.jump / 0.6);
  return { x: m.from + (m.est - m.from) * e, P: m.Pfrom + (m.P - m.Pfrom) * e };
};

function update(m, T) {
  const z = m.truth + m.gauss() * Math.sqrt(T.R) * T.km;
  const shown = shownOf(m);
  const K = m.P / (m.P + T.R);
  m.prior = m.P;
  m.from = shown.x;
  m.Pfrom = m.P;
  m.est += K * (z - m.est);
  m.P = (1 - K) * m.P;
  m.K = K;
  m.z = z;
  m.jump = 0;
  m.tau = 0;
  m.updates++;
  m.marks.push({ x: z, age: 0, used: true });
}

// One fixed step. S: run (0/1), marks (emit plain measurements), mperiod (s), period (s per cycle),
// auto (update every period), upd (number of updates wanted so far, for scripted single updates).
export function stepTrack(m, dt, S, T = TRACK) {
  m.t += dt;
  m.jump += dt;
  if (S.run) {
    const dx = T.speed * dt;
    m.truth += dx;
    m.est += dx;
    m.from += dx;
    m.tau += dt;
    m.P += (T.Q / S.period) * dt;
    m.Pfrom += (T.Q / S.period) * dt;
    if (S.marks) {
      m.mclock += dt;
      if (m.mclock >= S.mperiod) {
        m.mclock -= S.mperiod;
        m.marks.push({ x: m.truth + m.gauss() * Math.sqrt(T.R) * T.km, age: 0, used: false });
      }
    }
    if (S.auto && m.tau >= S.period) update(m, T);
  }
  while (m.updates < S.upd) update(m, T);
  for (const mark of m.marks) mark.age += dt;
  while (m.marks.length && m.marks[0].age > T.keep) m.marks.shift();
  return m;
}

// What the card says (km).
export function readoutOf(m, T = TRACK) {
  const shown = shownOf(m);
  return { sigma: Math.sqrt(shown.P), prior: Math.sqrt(m.prior), meas: Math.sqrt(T.R), K: m.K, err: (shown.x - m.truth) / T.km };
}
