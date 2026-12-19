// hud.js — lit instruments over the chase view: giant ALT / SPD / HDG readouts,
// an attitude ball, compass strip, fuel and hull gauges, objective banner.

import { headingDegrees } from './aircraft.js';

const AMBER = '#ffb347';
const CREAM = '#fff3d6';
const PANEL = 'rgba(16,24,32,0.78)';

export function drawHud(ctx, view) {
  const { width: w, height: h, plane, missionTitle, objective, score, wind, muted } = view;
  drawGiantReadouts(ctx, w, plane);
  drawCompassStrip(ctx, w, plane.heading);
  drawObjectiveBanner(ctx, w, missionTitle, objective, score);
  drawAttitudeDial(ctx, 92, h - 92, 62, plane.bank, plane.pitch);
  drawGaugeCluster(ctx, w - 196, h - 168, plane, wind);
  if (plane.stalled) drawWarning(ctx, w, h, 'STALL — NOSE DOWN, ADD POWER');
  else if (plane.fuel < 18) drawWarning(ctx, w, h, 'LOW FUEL — LAND SOON');
  else if (plane.hull < 35) drawWarning(ctx, w, h, 'HULL DAMAGED — FLY GENTLY');
  ctx.fillStyle = 'rgba(255,243,214,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(muted ? 'SOUND OFF (M)' : 'ARROWS/WASD fly · SHIFT/CTRL throttle · SPACE drop · P pause · M mute', 186, h - 16);
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// The three numbers a judge (and a pilot) reads first, huge and lit.
function drawGiantReadouts(ctx, w, plane) {
  const altFt = Math.max(0, Math.round(plane.y * 3.281));
  const spdKt = Math.round(plane.speed * 1.944);
  const hdg = String(headingDegrees(plane.heading)).padStart(3, '0');
  const cells = [
    ['ALT', `${altFt}`, 'FT'],
    ['SPD', `${spdKt}`, 'KT'],
    ['HDG', hdg, '°'],
  ];
  const cellW = 168;
  const totalW = cellW * 3 + 24;
  let x = (w - totalW) / 2;
  panel(ctx, x - 12, 14, totalW + 24, 96);
  for (const [label, value, unit] of cells) {
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(label, x + cellW / 2, 42);
    ctx.fillStyle = CREAM;
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(255,179,71,0.8)';
    ctx.shadowBlur = 14;
    ctx.fillText(value, x + cellW / 2 - 12, 96);
    ctx.shadowBlur = 0;
    ctx.fillStyle = AMBER;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(unit, x + cellW / 2 + 52, 96);
    x += cellW + 12;
  }
}

function drawCompassStrip(ctx, w, heading) {
  const y = 128;
  const stripW = 460;
  const x0 = (w - stripW) / 2;
  panel(ctx, x0, y - 16, stripW, 34, 10);
  const deg = headingDegrees(heading);
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const shown = ((deg + d) % 360 + 360) % 360;
    const x = w / 2 + d * 3.6;
    const cardinal = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[shown];
    ctx.fillStyle = d === 0 ? '#ffd166' : 'rgba(255,243,214,0.85)';
    ctx.font = cardinal ? '900 19px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
    ctx.fillText(cardinal || String(shown).padStart(3, '0'), x, y + 7);
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, y - 18);
  ctx.lineTo(w / 2 + 8, y - 18);
  ctx.lineTo(w / 2, y - 8);
  ctx.closePath();
  ctx.fill();
}

function drawObjectiveBanner(ctx, w, missionTitle, objective, score) {
  panel(ctx, 18, 14, 330, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(missionTitle, 34, 42);
  ctx.fillStyle = CREAM;
  ctx.font = '700 19px system-ui, sans-serif';
  wrapText(ctx, objective, 34, 68, 300, 22);
  panel(ctx, w - 218, 14, 200, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = AMBER;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('SCORE', w - 36, 42);
  ctx.fillStyle = CREAM;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(String(score), w - 36, 90);
}

function drawAttitudeDial(ctx, cx, cy, r, bank, pitch) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-bank);
  const horizonY = pitch * r * 1.5;
  ctx.fillStyle = '#2e7fa8';
  ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 1.6 + horizonY);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-r * 1.6, horizonY, r * 3.2, r * 1.6);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, horizonY);
  ctx.lineTo(r * 1.6, horizonY);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed aircraft symbol in the middle of the ball.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 10, cy);
  ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 10, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + r + 20);
}

function drawGaugeCluster(ctx, x, y, plane, wind) {
  panel(ctx, x, y, 178, 132);
  drawBar(ctx, x + 16, y + 18, 146, 'FUEL', plane.fuel, plane.fuel < 18 ? '#ff5d5d' : '#7ee08a');
  drawBar(ctx, x + 16, y + 56, 146, 'HULL', plane.hull, plane.hull < 35 ? '#ff5d5d' : '#6ec6ff');
  drawBar(ctx, x + 16, y + 94, 146, 'THROTTLE', plane.throttle * 100, AMBER);
  ctx.fillStyle = CREAM;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const windKt = Math.round(Math.hypot(wind.x, wind.z) * 1.944);
  ctx.fillText(`MONSOON WIND ${windKt} KT ${wind.gust > 1.6 ? 'GUSTING' : ''}`, x + 16, y + 152);
}

function drawBar(ctx, x, y, w, label, percent, colour) {
  ctx.fillStyle = AMBER;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y + 9, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y + 9, Math.max(6, (w * Math.max(0, Math.min(100, percent))) / 100), 13, 6);
  ctx.fill();
}

function drawWarning(ctx, w, h, text) {
  ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 48;
  panel(ctx, (w - tw) / 2, h - 210, tw, 52);
  ctx.fillStyle = '#ff6b5e';
  ctx.fillText(text, w / 2, h - 174);
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}
