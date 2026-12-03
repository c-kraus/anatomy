// Fliessfertigung mit Engpass: a pure, fixed-step model of a three-station line.
// The build, the live page and the video timeline all use this one module.
//
// Truth: the line can never deliver more than its slowest station (Theory of Constraints):
//   throughput = 60 s / max(cycle times)  pieces per minute.
// In front of the bottleneck a buffer fills at 1/c_before − 1/c_bottleneck pieces per second
// until it is full; then the upstream station is blocked. Behind it, stations starve.

export const LINE = {
  feed: 0.8,                 // s between two raw parts at the feeder (never the constraint)
  cycles: [1.0, 2.0, 1.5],   // s per part at S1, S2, S3 (S2 is the bottleneck at rest)
  speed: 60,                 // belt speed, world units per s
  pitch: 15,                 // distance between two parts waiting on the belt
  stations: [-150, -10, 130],// x of the three stations
  half: 20,                  // half width of a station along the belt
  spawn: -252,               // x where the feeder puts a part on the belt
  end: 262,                  // x of the belt's end drum; parts drop into the crate beyond
  floor: 10,                 // z below which a falling part has landed in the crate
  belt: 40.5,                // z of the belt top
};

export const stopOf = (L, segment) => L.stations[segment] - L.half - L.pitch / 2;
export const exitOf = (L, station) => L.stations[station] + L.half + L.pitch / 2;
export const capacityOf = (L, segment) => Math.floor((stopOf(L, segment) - exitOf(L, segment - 1)) / L.pitch) + 1;

export function bottleneckOf(cycles) {
  let best = 0;
  cycles.forEach((cycle, index) => { if (cycle > cycles[best] + 1e-9) best = index; });
  return best;
}
export const throughputOf = (cycles, feed = LINE.feed) => 60 / Math.max(feed, ...cycles);

export function createLine(L = LINE) {
  return {
    t: 0,
    id: 0,
    feedClock: L.feed,
    segments: [[], [], [], []],   // parts on the belt: before S1, S1→S2, S2→S3, after S3
    falling: [],                  // parts dropping into the crate
    stations: L.stations.map(() => ({ part: null, left: 0, cycle: 1, blocked: false })),
    done: 0,
  };
}

// One fixed step. cycles: current cycle times [c1, c2, c3] in s.
export function stepLine(m, dt, cycles, L = LINE) {
  m.t += dt;
  // 1. finished stations hand their part to the next belt segment, last station first
  for (let i = m.stations.length - 1; i >= 0; i--) {
    const st = m.stations[i];
    if (!st.part) continue;
    st.left -= dt;
    if (st.left > 0) continue;
    const next = m.segments[i + 1];
    const tail = next[next.length - 1];
    const exit = exitOf(L, i);
    if (!tail || tail.x >= exit + L.pitch - 1e-6) {
      st.part.x = exit;
      st.part.stage = i + 1;
      next.push(st.part);
      st.part = null;
      st.blocked = false;
    } else st.blocked = true;
  }
  // 2. empty stations take the part waiting at their stop
  m.stations.forEach((st, i) => {
    const queue = m.segments[i];
    if (st.part || !queue.length) return;
    if (queue[0].x >= stopOf(L, i) - 1e-6) {
      st.part = queue.shift();
      st.part.x = L.stations[i];
      st.cycle = cycles[i];
      st.left = cycles[i];
    }
  });
  // 3. parts on the belt move until they reach their stop or the part ahead
  m.segments.forEach((queue, s) => {
    const stop = s < m.stations.length ? stopOf(L, s) : L.end;
    let limit = stop;
    for (const part of queue) {
      part.x = Math.min(part.x + L.speed * dt, limit);
      limit = part.x - L.pitch;
    }
  });
  // 4. parts past the end drum fall into the crate
  const out = m.segments[m.segments.length - 1];
  while (out.length && out[0].x >= L.end - 1e-6) {
    const part = out.shift();
    part.vz = 0;
    part.z = 0;
    m.falling.push(part);
  }
  for (const part of m.falling) {
    part.x += L.speed * 0.45 * dt;
    part.vz += 900 * dt;
    part.z -= part.vz * dt;
  }
  while (m.falling.length && L.belt + m.falling[0].z < L.floor) {
    m.falling.shift();
    m.done++;
  }
  // 5. the feeder puts a raw part on the belt when there is room
  m.feedClock += dt;
  if (m.feedClock >= L.feed) {
    const first = m.segments[0];
    const tail = first[first.length - 1];
    if (!tail || tail.x >= L.spawn + L.pitch - 1e-6) {
      first.push({ id: m.id++, x: L.spawn, stage: 0 });
      m.feedClock -= L.feed;
    } else m.feedClock = L.feed;
  }
  return m;
}

// What the card says: bottleneck, its cycle, the throughput it allows and the buffer in front of it.
export function readoutOf(m, cycles) {
  const b = bottleneckOf(cycles);
  return { bottleneck: b, cycle: cycles[b], rate: throughputOf(cycles), buffer: m.segments[b].length, done: m.done };
}
