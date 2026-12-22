// track.js — the Sunset Cove circuit: centreline spline, surfaces, shortcut, boost pads.
// One job: know where the road is. Everything else asks this file.

export const WORLD = { w: 2200, h: 1700 };
export const ROAD_HALF = 96;          // half the asphalt width, in world units
export const SAMPLE_COUNT = 900;      // centreline samples around one lap
export const TOTAL_LAPS = 3;

// Hand-laid control points: a fast bottom straight, a sweeping right-hander,
// a tight S-bend at the top (where the dirt shortcut cuts across), then home.
const CONTROL_POINTS = [
  [420, 1320], [900, 1370], [1400, 1300], [1740, 1070], [1860, 720],
  [1660, 430], [1280, 360], [990, 540], [720, 380], [440, 460],
  [300, 760], [320, 1080],
];

// The shortcut: a dirt chute slicing across the S-bend. Shorter, bumpier,
// and slower per metre — worth it only if you hold your nerve.
export const SHORTCUT = { ax: 1045, ay: 505, bx: 585, by: 425, half: 58 };

function catmullRomClosed(points, samplesPerSpan) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let s = 0; s < samplesPerSpan; s++) {
      const t = s / samplesPerSpan, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

// Centreline samples with heading + curvature (curvature drives AI braking).
export const centreline = (() => {
  const raw = catmullRomClosed(CONTROL_POINTS, SAMPLE_COUNT / CONTROL_POINTS.length);
  return raw.map(([x, y], i) => {
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const next = raw[(i + 1) % raw.length];
    const heading = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    const ahead = raw[(i + 26) % raw.length];
    const turn = Math.abs(wrapAngle(Math.atan2(ahead[1] - y, ahead[0] - x) - heading));
    return { x, y, heading, turn };
  });
})();

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function sampleAt(index) {
  const n = centreline.length;
  return centreline[((Math.round(index) % n) + n) % n];
}

// Nearest centreline sample. With a hint we search a window around it, which
// keeps progress honest where the road passes near itself.
export function nearestSample(x, y, hint = -1) {
  const n = centreline.length;
  let best = 0, bestD = Infinity;
  const consider = (i) => {
    const s = centreline[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  };
  if (hint >= 0) {
    for (let k = -70; k <= 70; k++) consider(((hint + k) % n + n) % n);
  } else {
    for (let i = 0; i < n; i++) consider(i);
  }
  return { index: best, dist: Math.sqrt(bestD), point: centreline[best] };
}

function distanceToSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

// What is under the wheels right now: asphalt, dirt shortcut, grass, or wall.
export function surfaceAt(x, y, hint = -1) {
  const near = nearestSample(x, y, hint);
  const dirtDist = distanceToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by);
  if (near.dist <= ROAD_HALF) return { kind: 'road', near };
  if (dirtDist <= SHORTCUT.half) return { kind: 'dirt', near };
  if (near.dist <= ROAD_HALF + 95 || dirtDist <= SHORTCUT.half + 95) return { kind: 'grass', near };
  return { kind: 'wall', near };
}

// Glowing boost pads on the racing line: risk the apex, take the flame.
export const BOOST_PADS = [0.16, 0.55, 0.83].map((f) => {
  const s = sampleAt(f * SAMPLE_COUNT);
  return { x: s.x, y: s.y, heading: s.heading, index: Math.round(f * SAMPLE_COUNT) };
});

// Item-box rows strung across the road at five points of the lap.
export const ITEM_ROWS = [0.07, 0.27, 0.47, 0.66, 0.9];
