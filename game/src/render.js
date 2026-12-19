// render.js — pseudo-3D chase view over a sunset archipelago, painted with
// canvas 2D: batik parang wings, a gunungan tail, volcanoes, sawah terraces,
// pinisi schooners, a stupa and golden monsoon gates.

import { ISLANDS, PINISI, PORTS, WORLD } from './terrain.js';
import { wrapText } from './hud.js';

export function createCamera(width, height) {
  return { width, height, focal: height * 1.02, horizon: height * 0.44 };
}

// Project a world point into chase-camera screen space; null when behind.
export function projectPoint(camera, plane, x, y, z) {
  const camX = plane.x - Math.sin(plane.heading) * 27;
  const camZ = plane.z - Math.cos(plane.heading) * 27;
  const camY = plane.y + 8.5;
  const relX = x - camX;
  const relZ = z - camZ;
  const fwdX = Math.sin(plane.heading);
  const fwdZ = Math.cos(plane.heading);
  const depth = relX * fwdX + relZ * fwdZ;
  if (depth < 6) return null;
  const right = relX * fwdZ - relZ * fwdX;
  const scale = camera.focal / depth;
  return {
    x: camera.width / 2 + right * scale,
    y: camera.horizon - (y - camY) * scale + plane.pitch * camera.height * 0.32,
    depth, scale,
  };
}

export function drawWorld(ctx, camera, state) {
  const { plane, time } = state;
  drawSky(ctx, camera, time);
  drawSea(ctx, camera, plane, time);
  const sorted = [...ISLANDS].sort((a, b) => distance2(plane, b) - distance2(plane, a));
  for (const island of sorted) drawIsland(ctx, camera, plane, island, time);
  drawRunway(ctx, camera, plane, time);
  for (const boat of PINISI) drawPinisi(ctx, camera, plane, boat, time);
  for (const port of PORTS) drawPortLabel(ctx, camera, plane, port, state.cargoTarget);
  if (state.crate) drawFallingCrate(ctx, camera, plane, state.crate);
  const gates = [...state.course].filter((g) => !g.passed)
    .sort((a, b) => distance2(plane, b) - distance2(plane, a));
  for (const gate of gates) drawGate(ctx, camera, plane, gate, state.nextGate, time);
  if (state.targetMarker) drawTargetMarker(ctx, camera, plane, state.targetMarker, time);
  drawParticles(ctx, camera, plane, state.particles);
  drawAircraft(ctx, camera, plane, time);
  drawVignette(ctx, camera);
}

function distance2(plane, thing) {
  const dx = thing.x - plane.x;
  const dz = thing.z - plane.z;
  return dx * dx + dz * dz;
}

function drawSky(ctx, camera, time) {
  const { width: w, height: h, horizon } = camera;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  sky.addColorStop(0, '#1d4e6b');
  sky.addColorStop(0.45, '#3d8fa8');
  sky.addColorStop(0.78, '#f2a65a');
  sky.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 60);
  // Low monsoon sun with a halo.
  const sunX = w * 0.72;
  const sunY = horizon - 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,236,170,0.95)');
  halo.addColorStop(0.25, 'rgba(255,190,90,0.55)');
  halo.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff0bc';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();
  // Drifting cloud bands.
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 293 + time * (6 + i)) % (w + 360)) - 180;
    const cy = 52 + (i % 4) * 54;
    const cw = 64 + (i % 3) * 34;
    ctx.fillStyle = 'rgba(255,244,220,0.62)';
    ellipse(ctx, cx, cy, cw, cw * 0.24);
    ellipse(ctx, cx - cw * 0.42, cy + 5, cw * 0.55, cw * 0.19);
    ellipse(ctx, cx + cw * 0.45, cy + 6, cw * 0.6, cw * 0.2);
    ctx.fillStyle = 'rgba(255,252,244,0.75)';
    ellipse(ctx, cx - cw * 0.12, cy - cw * 0.14, cw * 0.5, cw * 0.22);
  }
}

function drawSea(ctx, camera, plane, time) {
  const { width: w, height: h, horizon } = camera;
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, '#e8a35c');
  sea.addColorStop(0.12, '#2b7d96');
  sea.addColorStop(0.55, '#14586e');
  sea.addColorStop(1, '#0b3547');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h - horizon);
  // Sun glitter path and moving wave flecks, denser near the plane.
  ctx.strokeStyle = 'rgba(255,220,150,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = horizon + 8 + row * row * (h - horizon - 20);
    const spread = 30 + row * 340;
    const x = w * 0.72 + Math.sin(i * 12.9898 + time * 1.4) * spread;
    const len = 8 + row * 46;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.lineTo(x + len / 2, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,235,240,0.28)';
  for (let i = 0; i < 60; i++) {
    const seed = i * 78.233;
    const x = ((seed * 37 + plane.x * 2) % w + w) % w;
    const y = horizon + 24 + ((seed * 91 + plane.z * 3) % (h - horizon - 40) + (h - horizon)) % (h - horizon - 40);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 16, y);
    ctx.stroke();
  }
}

function drawIsland(ctx, camera, plane, island, time) {
  const base = projectPoint(camera, plane, island.x, 0, island.z);
  if (!base || base.depth > 2600) return;
  const halfW = island.r * base.scale;
  if (base.x + halfW < -80 || base.x - halfW > camera.width + 80) return;
  const peakY = base.y - island.peak * base.scale * 1.75; // vertical exaggeration: islands must read as land, not lily pads
  const squash = 0.30;
  // Sandy shore, then green apron.
  ctx.fillStyle = '#e9c883';
  ellipse(ctx, base.x, base.y, halfW, halfW * squash);
  ctx.fillStyle = island.style === 'volcano' ? '#4c6b4a' : '#3f7d4e';
  ellipse(ctx, base.x, base.y - halfW * 0.03, halfW * 0.92, halfW * squash * 0.9);
  // The cone itself, lit from the sun side.
  const grad = ctx.createLinearGradient(base.x - halfW, 0, base.x + halfW, 0);
  if (island.style === 'volcano') { grad.addColorStop(0, '#5d5148'); grad.addColorStop(0.6, '#7a6a58'); grad.addColorStop(1, '#a98a63'); }
  else { grad.addColorStop(0, '#2c5c3a'); grad.addColorStop(0.6, '#47855a'); grad.addColorStop(1, '#79a95e'); }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - halfW * 0.88, base.y);
  ctx.quadraticCurveTo(base.x - halfW * 0.28, peakY + (base.y - peakY) * 0.25, base.x, peakY);
  ctx.quadraticCurveTo(base.x + halfW * 0.3, peakY + (base.y - peakY) * 0.3, base.x + halfW * 0.88, base.y);
  ctx.closePath();
  ctx.fill();

  if (island.style === 'terraces') drawSawahTerraces(ctx, base, halfW, peakY, squash);
  if (island.style === 'volcano') drawVolcanoCrater(ctx, base, halfW, peakY, time);
  if (island.style === 'stupa') drawStupa(ctx, base.x, peakY, Math.max(10, halfW * 0.16));
  if (island.style === 'jungle') drawJungleCanopy(ctx, base, halfW, peakY);

  if (base.depth < 1500 && halfW > 70) {
    ctx.fillStyle = 'rgba(255,243,214,0.92)';
    ctx.font = `800 ${Math.min(21, Math.max(12, halfW * 0.09))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(island.name, base.x, base.y + halfW * squash + 24);
  }
}

// Sawah: flooded steps catching the sunset, drawn as shrinking arcs.
function drawSawahTerraces(ctx, base, halfW, peakY, squash) {
  const colours = ['#b7d96a', '#8fca5f', '#e3d97a', '#6fb84f', '#cfe08a'];
  for (let i = 0; i < 5; i++) {
    const t = 0.86 - i * 0.15;
    const y = base.y - (base.y - peakY) * (1 - t) * 0.92;
    ctx.strokeStyle = colours[i];
    ctx.lineWidth = Math.max(2, halfW * 0.045);
    ctx.beginPath();
    ctx.ellipse(base.x, y, halfW * t * 0.9, halfW * t * squash * 0.85, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

function drawVolcanoCrater(ctx, base, halfW, peakY, time) {
  ctx.fillStyle = '#ff7a3c';
  ellipse(ctx, base.x, peakY + 3, Math.max(5, halfW * 0.09), Math.max(2, halfW * 0.028));
  ctx.fillStyle = '#ffd166';
  ellipse(ctx, base.x, peakY + 2, Math.max(3, halfW * 0.045), Math.max(1.5, halfW * 0.016));
  // Smoke puffs rising and shearing with the monsoon.
  for (let i = 0; i < 5; i++) {
    const phase = (time * 0.14 + i / 5) % 1;
    const px = base.x - phase * halfW * 0.55;
    const py = peakY - phase * halfW * 0.5;
    ctx.fillStyle = `rgba(240,238,235,${0.5 * (1 - phase)})`;
    ellipse(ctx, px, py, halfW * (0.07 + phase * 0.13), halfW * (0.045 + phase * 0.08));
  }
}

// Borobudur-flavoured stupa: stacked bells on a stepped plinth.
function drawStupa(ctx, x, baseY, size) {
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(x - size * 1.5, baseY - size * 0.32, size * 3, size * 0.32);
  ctx.fillRect(x - size * 1.15, baseY - size * 0.62, size * 2.3, size * 0.32);
  for (let i = 0; i < 3; i++) {
    const w = size * (1.5 - i * 0.38);
    const y = baseY - size * (0.62 + i * 0.52);
    ctx.fillStyle = i % 2 ? '#a39a89' : '#948b7a';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x - w / 2, y - size * 0.62, x, y - size * 0.66);
    ctx.quadraticCurveTo(x + w / 2, y - size * 0.62, x + w / 2, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#6f675a';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.beginPath();
  ctx.moveTo(x, baseY - size * 2.2);
  ctx.lineTo(x, baseY - size * 2.75);
  ctx.stroke();
}

function drawJungleCanopy(ctx, base, halfW, peakY) {
  for (let i = 0; i < 26; i++) {
    const t = ((i * 37) % 100) / 100;
    const x = base.x + (t - 0.5) * halfW * 1.5;
    const y = base.y - (base.y - peakY) * (1 - Math.abs(t - 0.5) * 1.7) * 0.75 - 4;
    ctx.fillStyle = i % 3 ? '#2f6b3e' : '#57a047';
    ellipse(ctx, x, y, halfW * 0.07, halfW * 0.045);
  }
}

function drawRunway(ctx, camera, plane, time) {
  const rw = WORLD.runway;
  const corners = [
    [-rw.width / 2, rw.z - rw.length / 2], [rw.width / 2, rw.z - rw.length / 2],
    [rw.width / 2, rw.z + rw.length / 2], [-rw.width / 2, rw.z + rw.length / 2],
  ].map(([x, z]) => projectPoint(camera, plane, rw.x + x, 2, z));
  if (corners.some((c) => !c)) return;
  // Grass apron island the strip sits on.
  const apron = [[-98, rw.z - rw.length / 2 - 46], [98, rw.z - rw.length / 2 - 46],
    [98, rw.z + rw.length / 2 + 46], [-98, rw.z + rw.length / 2 + 46]]
    .map(([x, z]) => projectPoint(camera, plane, rw.x + x, 1, z));
  if (apron.every(Boolean)) {
    polygon(ctx, apron, '#4a7d4a');
  }
  polygon(ctx, corners, '#333a42');
  // Threshold stripes, centreline dashes and edge lights.
  for (let i = 0; i < 6; i++) {
    const x = -rw.width / 2 + 4 + i * ((rw.width - 8) / 5);
    stripe(ctx, camera, plane, rw.x + x, rw.z - rw.length / 2 + 6, rw.x + x, rw.z - rw.length / 2 + 34, '#f5f0dc');
  }
  for (let z = rw.z - rw.length / 2 + 50; z < rw.z + rw.length / 2 - 20; z += 42) {
    stripe(ctx, camera, plane, rw.x, z, rw.x, z + 22, '#ffd166');
  }
  const numbers = projectPoint(camera, plane, rw.x, 3, rw.z - rw.length / 2 + 62);
  if (numbers && numbers.depth < 1200) {
    ctx.fillStyle = '#f5f0dc';
    ctx.font = `900 ${Math.max(14, 44 * numbers.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', numbers.x, numbers.y);
  }
  for (let z = rw.z - rw.length / 2; z <= rw.z + rw.length / 2; z += 34) {
    for (const side of [-1, 1]) {
      const p = projectPoint(camera, plane, rw.x + side * (rw.width / 2 + 2), 3, z);
      if (!p) continue;
      ctx.fillStyle = Math.sin(time * 4 + z) > 0 ? '#ffe9a8' : '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, 90 * p.scale * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const label = projectPoint(camera, plane, rw.x, 26, rw.z + rw.length / 2);
  if (label && label.depth < 1400) {
    ctx.fillStyle = '#fff3d6';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✈ BANDARA ANGIN TIMUR · RWY 36', label.x, label.y);
  }
}

function stripe(ctx, camera, plane, x1, z1, x2, z2, colour) {
  const a = projectPoint(camera, plane, x1, 2.4, z1);
  const b = projectPoint(camera, plane, x2, 2.4, z2);
  if (!a || !b) return;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(1.5, 260 * a.scale * 0.012);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

// A pinisi schooner at anchor: curved hull, two tan sails, rigging lines.
function drawPinisi(ctx, camera, plane, boat, time) {
  const p = projectPoint(camera, plane, boat.x, 0, boat.z);
  if (!p || p.depth > 1800) return;
  const s = p.scale;
  const hullW = 46 * s;
  if (hullW < 6) return;
  const bob = Math.sin(time * 1.3 + boat.x) * 1.5 * s;
  const y = p.y + bob;
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath();
  ctx.moveTo(p.x - hullW / 2, y);
  ctx.quadraticCurveTo(p.x, y + 9 * s, p.x + hullW / 2, y - 3 * s);
  ctx.lineTo(p.x + hullW * 0.36, y - 8 * s);
  ctx.lineTo(p.x - hullW * 0.38, y - 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d2712';
  ctx.lineWidth = Math.max(1, 1.6 * s);
  for (const mastX of [-0.16, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(p.x + hullW * mastX, y - 6 * s);
    ctx.lineTo(p.x + hullW * mastX, y - 52 * s);
    ctx.stroke();
  }
  ctx.fillStyle = boat.sail;
  sail(ctx, p.x - hullW * 0.16, y - 52 * s, 30 * s, 42 * s);
  sail(ctx, p.x + hullW * 0.2, y - 50 * s, 26 * s, 38 * s);
}

function sail(ctx, mastX, topY, w, h) {
  ctx.beginPath();
  ctx.moveTo(mastX, topY);
  ctx.quadraticCurveTo(mastX + w * 0.9, topY + h * 0.45, mastX + w, topY + h);
  ctx.lineTo(mastX, topY + h);
  ctx.closePath();
  ctx.fill();
}

function drawPortLabel(ctx, camera, plane, port, cargoTarget) {
  const p = projectPoint(camera, plane, port.x, 30, port.z);
  if (!p || p.depth > 1600) return;
  const isTarget = cargoTarget && cargoTarget.name === port.name;
  ctx.textAlign = 'center';
  ctx.font = `900 ${isTarget ? 22 : 16}px system-ui, sans-serif`;
  ctx.fillStyle = isTarget ? '#ffd166' : 'rgba(255,243,214,0.88)';
  ctx.fillText(`${isTarget ? '🎯 ' : '⚓ '}${port.name}`, p.x, p.y);
}

// A golden monsoon gate; the next one pulses and carries its number.
function drawGate(ctx, camera, plane, gate, next, time) {
  const p = projectPoint(camera, plane, gate.x, gate.y, gate.z);
  if (!p || p.depth > 2200) return;
  const isNext = next && gate.index === next.index;
  const pulse = isNext ? 1 + Math.sin(time * 4) * 0.035 : 1;
  const rx = gate.radius * p.scale * pulse;
  const ry = rx * Math.max(0.22, Math.abs(Math.cos(plane.heading)));
  if (rx < 4) return;
  ctx.save();
  ctx.shadowColor = isNext ? 'rgba(255,190,60,0.95)' : 'rgba(255,170,60,0.45)';
  ctx.shadowBlur = isNext ? 26 : 10;
  ctx.strokeStyle = isNext ? '#ffd166' : 'rgba(240,180,80,0.75)';
  ctx.lineWidth = Math.max(2, rx * 0.055);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = isNext ? '#fff3d6' : 'rgba(255,243,214,0.5)';
  ctx.lineWidth = Math.max(1, rx * 0.02);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx * 0.88, ry * 0.88, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Pennant flags around the rim, red and white.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 0.4;
    const fx = p.x + Math.cos(a) * rx;
    const fy = p.y + Math.sin(a) * ry;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#d63a2f';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.max(6, rx * 0.12), fy + Math.max(3, rx * 0.05));
    ctx.lineTo(fx, fy + Math.max(6, rx * 0.1));
    ctx.closePath();
    ctx.fill();
  }
  if (isNext) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`GATE ${gate.index + 1} / 12${gate.tight ? ' · TIGHT' : ''}`, p.x, p.y - ry - 16);
  }
}

function drawTargetMarker(ctx, camera, plane, target, time) {
  const p = projectPoint(camera, plane, target.x, 4, target.z);
  if (!p) return;
  const r = Math.max(14, 60 * p.scale) * (1 + Math.sin(time * 3.4) * 0.08);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 0.55, r * 0.19, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFallingCrate(ctx, camera, plane, crate) {
  const p = projectPoint(camera, plane, crate.x, crate.y, crate.z);
  if (!p) return;
  const s = Math.max(5, 7 * p.scale);
  ctx.fillStyle = '#a9743a';
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#6e4a22';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  // Little parachute canopy.
  ctx.fillStyle = '#d63a2f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.5, s * 0.95, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
}

function drawParticles(ctx, camera, plane, particles) {
  for (const particle of particles) {
    const p = projectPoint(camera, plane, particle.x, particle.y, particle.z);
    if (!p) continue;
    ctx.fillStyle = particle.colour;
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life));
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.5, particle.size * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The hero: a big chase-view courier plane, batik parang wings, gunungan tail.
export function drawAircraft(ctx, camera, plane, time) {
  const cx = camera.width / 2;
  const cy = camera.height * 0.71 - plane.pitch * 46;
  const span = Math.min(560, camera.width * 0.46);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);

  // Wings with batik parang: diagonal flame bands clipped to the wing shape.
  for (const side of [-1, 1]) {
    ctx.save();
    wingPath(ctx, side, span);
    ctx.clip();
    ctx.fillStyle = '#7a2d1d';
    ctx.fillRect(side > 0 ? 0 : -span / 2, -46, span / 2, 110);
    const bands = ['#c8432b', '#e8a13c', '#f4e3c1', '#8c3b54', '#e8a13c', '#c8432b'];
    bands.forEach((colour, i) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      const bx = side * (26 + i * span * 0.075);
      ctx.moveTo(bx, 52);
      ctx.quadraticCurveTo(bx + side * 26, -6, bx + side * 6, -52);
      ctx.lineTo(bx + side * 30, -52);
      ctx.quadraticCurveTo(bx + side * 48, 0, bx + side * 34, 52);
      ctx.closePath();
      ctx.fill();
    });
    // Gold kawung dots along the trailing edge.
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(side * (60 + i * span * 0.062), 34 - i * 3.4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    wingPath(ctx, side, span);
    ctx.strokeStyle = '#3d1a10';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Wingtip light.
    ctx.fillStyle = side < 0 ? '#ff5d5d' : '#5dff8a';
    ctx.beginPath();
    ctx.arc(side * (span / 2 - 8), -16, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tailplane.
  ctx.fillStyle = '#8c3b2a';
  ctx.beginPath();
  ctx.moveTo(-96, 74);
  ctx.lineTo(96, 74);
  ctx.lineTo(66, 96);
  ctx.lineTo(-66, 96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d1a10';
  ctx.stroke();

  // Fuselage, seen from behind and above.
  const body = ctx.createLinearGradient(-44, 0, 44, 0);
  body.addColorStop(0, '#8c3b2a');
  body.addColorStop(0.5, '#e8d9b8');
  body.addColorStop(1, '#8c3b2a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(40, -70, 36, 6);
  ctx.quadraticCurveTo(30, 78, 12, 104);
  ctx.lineTo(-12, 104);
  ctx.quadraticCurveTo(-30, 78, -36, 6);
  ctx.quadraticCurveTo(-40, -70, 0, -118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d1a10';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Gunungan tail fin: the wayang mountain-of-life silhouette.
  ctx.fillStyle = '#c8432b';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(30, 26, 24, 78);
  ctx.quadraticCurveTo(12, 96, 0, 100);
  ctx.quadraticCurveTo(-12, 96, -24, 78);
  ctx.quadraticCurveTo(-30, 26, 0, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 44, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a2d1d';
  ctx.beginPath();
  ctx.arc(0, 44, 6, 0, Math.PI * 2);
  ctx.fill();
  // Flame licks up the fin.
  ctx.strokeStyle = '#f4a13c';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 6, 88);
    ctx.quadraticCurveTo(side * 20, 58, side * 9, 30);
    ctx.stroke();
  }

  // Canopy glass with sunset glint.
  const glass = ctx.createLinearGradient(0, -108, 0, -52);
  glass.addColorStop(0, '#bfe8f2');
  glass.addColorStop(0.55, '#2e6b86');
  glass.addColorStop(1, '#173d4f');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -78, 24, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.85)';
  ctx.beginPath();
  ctx.ellipse(-8, -94, 8, 15, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Propeller blur disc at the nose.
  ctx.fillStyle = 'rgba(40,30,24,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, -122, 74, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,44,32,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -122, 74, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  const propAngle = time * 40;
  ctx.strokeStyle = 'rgba(50,36,26,0.8)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(Math.cos(propAngle) * 70, -122 + Math.sin(propAngle) * 13);
  ctx.lineTo(-Math.cos(propAngle) * 70, -122 - Math.sin(propAngle) * 13);
  ctx.stroke();

  // Fixed gear with wheel spats.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#3d2c1e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 30, 34);
    ctx.lineTo(side * 52, 74);
    ctx.stroke();
    ctx.fillStyle = '#26221f';
    ctx.beginPath();
    ctx.ellipse(side * 54, 82, 11, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8432b';
    ctx.beginPath();
    ctx.ellipse(side * 54, 74, 12, 9, 0, Math.PI, 0);
    ctx.fill();
  }

  // Name painted across the left wing.
  ctx.save();
  ctx.rotate(-0.045);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANGIN TIMUR', -span * 0.27, 8);
  ctx.restore();

  ctx.restore();
}

function wingPath(ctx, side, span) {
  ctx.beginPath();
  ctx.moveTo(side * 18, -34);
  ctx.lineTo(side * (span / 2), -30);
  ctx.quadraticCurveTo(side * (span / 2 + 8), -8, side * (span / 2 - 16), 8);
  ctx.lineTo(side * 26, 46);
  ctx.quadraticCurveTo(side * 10, 8, side * 18, -34);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fill();
}

function polygon(ctx, points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fill();
}

function drawVignette(ctx, camera) {
  const { width: w, height: h } = camera;
  const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(10,18,28,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

// ---- Full-screen panels: title, pause, victory, crash ----

export function drawTitleScreen(ctx, camera, bestScore, time) {
  const { width: w, height: h } = camera;
  ctx.fillStyle = 'rgba(10,22,34,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('✈  THREAD THE MONSOON GATES  ✈', w / 2, 104);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 118px system-ui, sans-serif';
  ctx.fillText('ANGIN TIMUR', w / 2, 222);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('A batik-winged courier run across the Nusantara sea', w / 2, 272);

  const lines = [
    'MISSION 1 — Thread 12 golden monsoon gates',
    'MISSION 2 — Drop cargo to the harbour pinisi',
    'MISSION 3 — Land gently at Bandara Angin Timur',
    '',
    'ARROWS / WASD or hold mouse — bank & pitch    SHIFT / CTRL — throttle',
    'SPACE — drop cargo    P — pause    M — mute',
    'Mind the fuel, the hull, the stall and the gusting east wind.',
  ];
  ctx.font = '700 24px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = i < 3 ? '#fff3d6' : 'rgba(255,243,214,0.85)';
    ctx.fillText(line, w / 2, 336 + i * 36);
  });
  if (bestScore > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(`BEST SORTIE  ${bestScore}`, w / 2, h - 112);
  }
  const blink = Math.sin(time * 3.2) > -0.25;
  if (blink) {
    ctx.fillStyle = '#7ee08a';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText('PRESS ANY KEY TO FLY', w / 2, h - 58);
  }
}

export function drawPauseScreen(ctx, camera) {
  const { width: w, height: h } = camera;
  ctx.fillStyle = 'rgba(10,22,34,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('PAUSED', w / 2, h / 2 - 10);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('The monsoon waits for no one — press P to fly on', w / 2, h / 2 + 44);
}

export function drawVictoryScreen(ctx, camera, result) {
  const { width: w, height: h } = camera;
  ctx.fillStyle = 'rgba(10,22,34,0.45)';
  ctx.fillRect(0, 0, w, h);
  panelBox(ctx, w / 2 - 380, 56, 760, 566);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText('SORTIE COMPLETE', w / 2, 112);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.fillText(result.gradeTitle, w / 2, 184);
  ctx.fillStyle = '#ffb347';
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.fillText(result.grade, w / 2, 296);
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillStyle = '#fff3d6';
  const rows = [
    `Gates threaded  ${result.gates} / 12  ·  ${result.gateScore} pts`,
    `Cargo to ${result.portName}  ·  ${result.cargoScore} pts`,
    `Landing  ·  ${result.landingScore} pts`,
    `Fuel remaining bonus  ·  ${result.fuelBonus} pts`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, w / 2, 348 + i * 40));
  ctx.fillStyle = '#7ee08a';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(`TOTAL  ${result.total}`, w / 2, 348 + rows.length * 40 + 18);
  ctx.fillStyle = 'rgba(255,243,214,0.9)';
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText(result.touchdownReason, w / 2, 348 + rows.length * 40 + 62);
  ctx.fillText('Press any key to fly another sortie', w / 2, h - 40);
}

export function drawCrashScreen(ctx, camera, reason, score) {
  const { width: w, height: h } = camera;
  ctx.fillStyle = 'rgba(40,12,10,0.52)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a70';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('DOWN IN THE SEA', w / 2, h / 2 - 70);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 30px system-ui, sans-serif';
  wrapText(ctx, reason, w / 2 - 420, h / 2, 840, 40);
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`SCORE  ${score}`, w / 2, h / 2 + 96);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('The pinisi crews fish you out. Press any key to try again.', w / 2, h / 2 + 150);
}

function panelBox(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.fillStyle = 'rgba(14,26,38,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.7)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function drawToast(ctx, camera, text, alpha) {
  const { width: w } = camera;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 56;
  panelBox(ctx, (w - tw) / 2, 196, tw, 62);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(text, w / 2, 240);
  ctx.restore();
}
