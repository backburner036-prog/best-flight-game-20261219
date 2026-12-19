// rings.js — the twelve monsoon gates. Each gate is a golden ring hung over
// the archipelago; threading one dead-centre pays a bonus, clipping the rim
// still counts but rattles the hull.

export const GATE_COUNT = 12;

// A hand-flown course: harbour to volcano to terraces and home, altitudes
// rising and falling so throttle discipline matters.
export function buildGateCourse() {
  const waypoints = [
    [0, 150, -180], [150, 165, 90], [330, 150, 330], [470, 175, 560],
    [300, 205, 820], [60, 185, 1060], [-210, 215, 1240], [-420, 190, 1030],
    [-520, 160, 720], [-360, 180, 430], [-170, 155, 120], [-40, 140, -260],
  ];
  return waypoints.map(([x, y, z], i) => ({
    index: i, x, y, z,
    radius: i % 4 === 3 ? 26 : 34,   // every fourth gate is a tight one
    tight: i % 4 === 3,
    passed: false,
  }));
}

// Did the segment prev->now cross the gate plane inside the ring?
// Returns null, or {centred: 0..1} where 1 is dead centre.
export function checkGatePass(prev, now, gate) {
  const dzPrev = prev.z - gate.z;
  const dzNow = now.z - gate.z;
  const crossed = (dzPrev <= 0 && dzNow >= 0) || (dzPrev >= 0 && dzNow <= 0);
  if (!crossed || dzPrev === dzNow) return null;
  const t = dzPrev / (dzPrev - dzNow);
  const crossX = prev.x + (now.x - prev.x) * t;
  const crossY = prev.y + (now.y - prev.y) * t;
  const dx = crossX - gate.x;
  const dy = crossY - gate.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > gate.radius) return null;
  return { centred: 1 - dist / gate.radius, offset: dist };
}

export function gateScore(pass, gate) {
  const base = gate.tight ? 220 : 140;
  return Math.round(base + pass.centred * 160);
}

export function nextGate(course) {
  return course.find((gate) => !gate.passed) || null;
}

export function gatesRemaining(course) {
  return course.filter((gate) => !gate.passed).length;
}
