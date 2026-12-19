// missions.js — one sortie, three different jobs: thread the monsoon gates,
// drop cargo to a harbour, then land precisely on the home runway. Fuel and
// hull carry across all three, so every decision spends something.

import { PORTS } from './terrain.js';

export const MISSIONS = [
  {
    id: 'gates',
    title: 'MISSION 1 · THREAD THE MONSOON GATES',
    brief: 'Fly through all 12 golden gates. Tight gates and dead-centre passes pay more.',
  },
  {
    id: 'cargo',
    title: 'MISSION 2 · CARGO FOR THE HARBOUR',
    brief: 'Drop the crate (SPACE) over the marked harbour. Low and slow lands it closer.',
  },
  {
    id: 'landing',
    title: 'MISSION 3 · LAND AT ANGIN TIMUR',
    brief: 'Bring her home: gentle sink, centreline, under 120 knots over the stripes.',
  },
];

export function cargoTargetForSortie(sortieNumber) {
  return PORTS[sortieNumber % PORTS.length];
}

// Where a dropped crate lands: it keeps the plane's velocity, falls under
// gravity, and drifts with the monsoon wind.
export function simulateCargoDrop(plane, wind) {
  const fallTime = Math.sqrt((2 * Math.max(1, plane.y)) / 9.81);
  return {
    x: plane.x + Math.sin(plane.heading) * plane.speed * fallTime * 0.82 + wind.x * fallTime * 0.7,
    z: plane.z + Math.cos(plane.heading) * plane.speed * fallTime * 0.82 + wind.z * fallTime * 0.7,
    fallTime,
  };
}

export function cargoScore(landing, target) {
  const dx = landing.x - target.x;
  const dz = landing.z - target.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance < 30) return { points: 600, distance, verdict: 'On the dock! The harbour master bows.' };
  if (distance < 80) return { points: 420, distance, verdict: 'Beside the pinisi — close enough to cheer.' };
  if (distance < 160) return { points: 240, distance, verdict: 'In the harbour shallows. Recoverable.' };
  if (distance < 300) return { points: 90, distance, verdict: 'A long swim for somebody.' };
  return { points: 0, distance, verdict: 'Lost to the monsoon sea.' };
}

// Final landing marks: sink rate, centreline and speed each earn their share.
export function landingScore(plane, centrelineOffset) {
  const sink = Math.max(0, -plane.verticalSpeed);
  const sinkMarks = Math.max(0, 300 - sink * 55);
  const lineMarks = Math.max(0, 200 - centrelineOffset * 11);
  const speedMarks = plane.speed < 34 ? 200 : Math.max(0, 200 - (plane.speed - 34) * 9);
  return Math.round(sinkMarks + lineMarks + speedMarks);
}

export function sortieGrade(totalScore) {
  if (totalScore >= 3400) return { grade: 'S', title: 'MONSOON MASTER' };
  if (totalScore >= 2800) return { grade: 'A', title: 'EAST-WIND ACE' };
  if (totalScore >= 2100) return { grade: 'B', title: 'HARBOUR COURIER' };
  if (totalScore >= 1400) return { grade: 'C', title: 'SEASONED PILOT' };
  return { grade: 'D', title: 'STILL LEARNING THE WIND' };
}

export function fuelBonus(fuelLeft) {
  return Math.round(fuelLeft * 4);
}
