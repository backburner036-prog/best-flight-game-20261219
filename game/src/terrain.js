// terrain.js — the Nusantara archipelago: islands, volcano, terraces, pinisi
// schooners, a stupa, harbours and the home runway. Pure data + height maths,
// no drawing here (render.js paints what this file describes).

export const WORLD = {
  seaLevel: 0,
  ceiling: 420,          // metres; the little plane will not climb past this
  runway: { x: 0, z: -900, heading: 0, length: 340, width: 64, name: 'Bandara Angin Timur' },
};

// Deterministic pseudo-random from a seed, so every pilot flies the same sea.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Islands: centre, radius, peak height, style. Styles drive the paint job:
// 'volcano' gets a smoking cone, 'terraces' gets sawah steps, 'stupa' a temple.
export const ISLANDS = [
  { x: -260, z: 260, r: 300, peak: 150, style: 'volcano', name: 'Gunung Api Laras' },
  { x: 420, z: 520, r: 260, peak: 86, style: 'terraces', name: 'Sawah Bertingkat' },
  { x: -520, z: 900, r: 320, peak: 110, style: 'jungle', name: 'Pulau Rimba' },
  { x: 300, z: 1250, r: 240, peak: 70, style: 'stupa', name: 'Candi Samudra' },
  { x: -140, z: 1650, r: 380, peak: 130, style: 'volcano', name: 'Gunung Bara' },
  { x: 760, z: 150, r: 220, peak: 60, style: 'terraces', name: 'Teras Padi' },
  { x: -820, z: -120, r: 280, peak: 95, style: 'jungle', name: 'Pulau Pinang' },
  { x: 620, z: -560, r: 300, peak: 105, style: 'terraces', name: 'Bukit Sawah' },
  { x: -420, z: -620, r: 240, peak: 64, style: 'stupa', name: 'Stupa Senja' },
  { x: 60, z: 2150, r: 420, peak: 160, style: 'volcano', name: 'Gunung Timur' },
  { x: -980, z: 1350, r: 300, peak: 90, style: 'jungle', name: 'Pulau Kala' },
  { x: 1050, z: 980, r: 340, peak: 120, style: 'terraces', name: 'Lembah Padi' },
];

// Harbours for the cargo mission; pinisi schooners ride at anchor off each.
export const PORTS = [
  { x: 470, z: 330, name: 'Pelabuhan Makassar' },
  { x: -430, z: 720, name: 'Pelabuhan Semarang' },
  { x: 210, z: 1080, name: 'Pelabuhan Surabaya' },
  { x: -90, z: 1480, name: 'Pelabuhan Belawan' },
];

export const PINISI = PORTS.map((port, i) => ({
  x: port.x + 70 + i * 18,
  z: port.z - 55,
  heading: 0.6 + i * 0.9,
  sail: i % 2 === 0 ? '#f4e3c1' : '#e8b04b',
}));

// Smooth island profile: a cosine dome, flattened near the shore.
export function islandHeightAt(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d >= island.r) return 0;
  const t = d / island.r;
  const dome = Math.cos(t * Math.PI * 0.5);
  return island.peak * dome * dome * (1 - 0.25 * t);
}

// Ground height anywhere: sea is 0, the runway apron is flat, islands rise.
export function groundHeightAt(x, z) {
  const rw = WORLD.runway;
  if (Math.abs(x - rw.x) < rw.width * 1.6 && Math.abs(z - rw.z) < rw.length * 0.75) return 2;
  let h = 0;
  for (const island of ISLANDS) {
    const ih = islandHeightAt(island, x, z);
    if (ih > h) h = ih;
  }
  return h;
}

export function isOverRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) <= rw.width / 2 && Math.abs(z - rw.z) <= rw.length / 2;
}

// Distance from a point to the runway centreline, for landing judgement.
export function runwayCentrelineOffset(x) {
  return Math.abs(x - WORLD.runway.x);
}
