// main.js — ANGIN TIMUR: thread the monsoon gates. Game loop, sortie flow
// (gates -> cargo -> landing), screenshot hooks and the logic autotest.

import { createAircraft, stepAircraft, judgeTouchdown, monsoonWindAt, headingDegrees, PLANE } from './aircraft.js';
import { groundHeightAt, isOverRunway, runwayCentrelineOffset } from './terrain.js';
import { buildGateCourse, checkGatePass, gateScore, nextGate, gatesRemaining } from './rings.js';
import { MISSIONS, cargoTargetForSortie, simulateCargoDrop, cargoScore, landingScore, sortieGrade, fuelBonus } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawHud } from './hud.js';
import {
  createCamera, drawWorld, drawTitleScreen, drawPauseScreen,
  drawVictoryScreen, drawCrashScreen, drawToast,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let width = 1280;
let height = 720;
function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function freshSortie(sortieNumber) {
  return {
    plane: createAircraft(),
    course: buildGateCourse(),
    missionIndex: 0,
    score: 0,
    gateScore: 0,
    cargoPoints: 0,
    cargoTarget: cargoTargetForSortie(sortieNumber),
    cargoDropped: false,
    crate: null,
    particles: [],
    toast: null,
    toastUntil: 0,
    time: 0,
    result: null,
    crashReason: '',
    touchdownReason: '',
    stallBuzzAt: 0,
  };
}

let sortieNumber = Number(localStorage.getItem('angin-timur-sorties') || 0);
let bestScore = Number(localStorage.getItem('angin-timur-best') || 0);
let game = freshSortie(sortieNumber);
let screen = 'title'; // title | flying | paused | victory | crash
let wind = monsoonWindAt(0, game.plane.y);

function showToast(text, seconds = 2.6) {
  game.toast = text;
  game.toastUntil = game.time + seconds;
  statusLine.textContent = text;
}

function startSortie() {
  sortieNumber++;
  localStorage.setItem('angin-timur-sorties', String(sortieNumber));
  game = freshSortie(sortieNumber);
  screen = 'flying';
  audio.unlock();
  showToast('MISSION 1 · THREAD THE 12 MONSOON GATES', 3.2);
}

function burstParticles(x, y, z, colour, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    game.particles.push({
      x, y, z,
      vx: Math.cos(a) * (6 + (i % 5) * 3),
      vy: Math.sin(a) * 7 + 4,
      vz: Math.sin(a * 1.7) * 8,
      life: 1, size: 1.6 + (i % 3), colour,
    });
  }
}

function objectiveText() {
  const mission = MISSIONS[game.missionIndex];
  if (mission.id === 'gates') {
    const gate = nextGate(game.course);
    return gate ? `Gate ${gate.index + 1} of 12${gate.tight ? ' (tight!)' : ''} — ${gatesRemaining(game.course)} to go` : 'All gates threaded!';
  }
  if (mission.id === 'cargo') {
    return game.cargoDropped ? 'Crate away…' : `Drop over ${game.cargoTarget.name} — SPACE when the marker is under you`;
  }
  const dist = Math.round(Math.hypot(game.plane.x, game.plane.z + 900));
  return `Runway 36 ahead · ${dist} m · sink gently, stay on the centreline`;
}

function advanceMission() {
  game.missionIndex++;
  // A splash of fuel from a friendly harbour tender between jobs.
  game.plane.fuel = Math.min(PLANE.fuelCapacity, game.plane.fuel + 26);
  const mission = MISSIONS[game.missionIndex];
  if (mission) showToast(`${mission.title} — ${mission.brief}`, 4);
}

function finishSortie(touchdown) {
  const landPts = landingScore(game.plane, runwayCentrelineOffset(game.plane.x));
  const bonus = fuelBonus(game.plane.fuel);
  game.score += landPts + bonus;
  const { grade, title } = sortieGrade(game.score);
  game.result = {
    grade, gradeTitle: title, total: game.score,
    gates: 12 - gatesRemaining(game.course), gateScore: game.gateScore,
    cargoScore: game.cargoPoints, portName: game.cargoTarget.name,
    landingScore: landPts, fuelBonus: bonus, touchdownReason: touchdown.reason,
  };
  if (game.score > bestScore) {
    bestScore = game.score;
    localStorage.setItem('angin-timur-best', String(bestScore));
  }
  screen = 'victory';
  audio.fanfare();
  burstParticles(game.plane.x, game.plane.y + 12, game.plane.z, '#ffd166', 40);
}

function crashSortie(reason) {
  game.crashReason = reason;
  screen = 'crash';
  burstParticles(game.plane.x, game.plane.y + 4, game.plane.z, '#ff8a70', 36);
  audio.cargoThud();
}

function dropCargo() {
  if (game.cargoDropped || MISSIONS[game.missionIndex].id !== 'cargo') return;
  game.cargoDropped = true;
  const landing = simulateCargoDrop(game.plane, wind);
  game.crate = {
    x: game.plane.x, y: game.plane.y - 3, z: game.plane.z,
    vx: Math.sin(game.plane.heading) * game.plane.speed * 0.82 + wind.x * 0.7,
    vz: Math.cos(game.plane.heading) * game.plane.speed * 0.82 + wind.z * 0.7,
    vy: 0, landing,
  };
  showToast('CARGO AWAY!', 1.6);
}

function updateCrate(dt) {
  const crate = game.crate;
  if (!crate) return;
  crate.vy -= 9.81 * dt * 0.55; // parachute drag
  crate.x += crate.vx * dt;
  crate.z += crate.vz * dt;
  crate.y += crate.vy * dt;
  crate.vx *= 1 - dt * 0.25;
  crate.vz *= 1 - dt * 0.25;
  if (crate.y <= 2) {
    const scored = cargoScore(crate, game.cargoTarget);
    game.cargoPoints = scored.points;
    game.score += scored.points;
    showToast(`CARGO ${Math.round(scored.distance)} m OUT · +${scored.points} — ${scored.verdict}`, 4);
    audio.cargoThud();
    burstParticles(crate.x, 6, crate.z, '#7ee08a', 22);
    game.crate = null;
    advanceMission();
  }
}

function updateFlying(dt) {
  const plane = game.plane;
  const prev = { x: plane.x, y: plane.y, z: plane.z };
  const ground = groundHeightAt(plane.x, plane.z);
  wind = stepAircraft(plane, input.poll(width, height), dt, game.time, ground);
  game.time += dt;

  if (plane.stalled && game.time - game.stallBuzzAt > 1.1) {
    game.stallBuzzAt = game.time;
    audio.stallBuzz();
  }

  // Gate threading.
  if (MISSIONS[game.missionIndex].id === 'gates') {
    const gate = nextGate(game.course);
    if (gate) {
      const pass = checkGatePass(prev, plane, gate);
      if (pass) {
        gate.passed = true;
        const points = gateScore(pass, gate);
        game.gateScore += points;
        game.score += points;
        if (pass.centred < 0.18) {
          plane.hull = Math.max(0, plane.hull - 5);
          showToast(`CLIPPED THE RIM · +${points} · HULL -5`, 2.2);
        } else {
          showToast(`GATE ${gate.index + 1} THREADED · +${points}${pass.centred > 0.75 ? ' · DEAD CENTRE!' : ''}`, 2.2);
        }
        audio.gateChime(pass.centred);
        burstParticles(gate.x, gate.y, gate.z, '#ffd166', 30);
        if (!nextGate(game.course)) advanceMission();
      }
    }
  }

  updateCrate(dt);

  // Particles drift and fade.
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 6 * dt; p.life -= dt * 0.8;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Ground contact: landing, hard arrival, or the end of the sortie.
  if (plane.onGround && plane.verticalSpeed <= 0.5) {
    const overRunway = isOverRunway(plane.x, plane.z);
    const touchdown = judgeTouchdown(plane, overRunway);
    if (MISSIONS[game.missionIndex].id === 'landing' && overRunway && touchdown.result !== 'crash') {
      plane.hull = Math.max(0, plane.hull - (touchdown.hullDamage || 0));
      game.touchdownReason = touchdown.reason;
      finishSortie(touchdown);
      return;
    }
    if (touchdown.result === 'crash') { crashSortie(touchdown.reason); return; }
    if (plane.speed < 9) {
      crashSortie(overRunway
        ? 'You stopped on the strip with missions unfinished.'
        : 'Beached far from any harbour. The tide will decide.');
      return;
    }
    // Rolling on the ground: bleed speed, rattle the hull off-runway.
    plane.speed = Math.max(0, plane.speed - dt * 14);
    if (!overRunway) plane.hull = Math.max(0, plane.hull - dt * 9);
    plane.pitch += (0 - plane.pitch) * dt * 4;
    plane.bank += (0 - plane.bank) * dt * 4;
  }
  if (plane.hull <= 0) crashSortie('The airframe gave up. Too many hard knocks.');
  if (plane.fuel <= 0 && plane.onGround && plane.speed < 9) {
    crashSortie('Out of fuel and out of sky.');
  }
  audio.updateEngine(plane.throttle, plane.speed, screen === 'flying');
}

function targetMarker() {
  const mission = MISSIONS[game.missionIndex];
  if (mission.id === 'cargo' && !game.cargoDropped) return game.cargoTarget;
  return null;
}

function render() {
  const camera = createCamera(width, height);
  drawWorld(ctx, camera, {
    plane: game.plane, time: game.time, course: game.course,
    nextGate: nextGate(game.course), cargoTarget: game.cargoTarget,
    crate: game.crate, particles: game.particles, targetMarker: targetMarker(),
  });
  if (screen === 'flying' || screen === 'paused') {
    drawHud(ctx, {
      width, height, plane: game.plane,
      missionTitle: MISSIONS[game.missionIndex].title,
      objective: objectiveText(), score: game.score,
      wind, muted: audio.isMuted(),
    });
  }
  if (game.toast && game.time < game.toastUntil && screen === 'flying') {
    drawToast(ctx, camera, game.toast, Math.min(1, game.toastUntil - game.time));
  }
  if (screen === 'title') drawTitleScreen(ctx, camera, bestScore, game.time);
  if (screen === 'paused') drawPauseScreen(ctx, camera);
  if (screen === 'victory' && game.result) drawVictoryScreen(ctx, camera, game.result);
  if (screen === 'crash') drawCrashScreen(ctx, camera, game.crashReason, game.score);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  const pressed = input.consumePresses();
  if (pressed.mute) { audio.unlock(); showToast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.4); }
  if (screen === 'title' && pressed.any) startSortie();
  else if ((screen === 'victory' || screen === 'crash') && pressed.any) startSortie();
  else if (screen === 'flying' && pressed.pause) screen = 'paused';
  else if (screen === 'paused' && pressed.pause) screen = 'flying';
  if (screen === 'flying') {
    if (pressed.drop) dropCargo();
    updateFlying(dt);
  } else if (screen === 'title') {
    game.time += dt; // clouds and smoke keep drifting behind the title
  }
  render();
  requestAnimationFrame(frame);
}

// ---- Deterministic screenshot hooks: ?shot=cover|title|landing|victory ----
function applyShotHook(name) {
  game = freshSortie(1);
  game.time = 4.6;
  if (name === 'cover') {
    // Banking toward gate 2 with the volcano and terraces in frame.
    Object.assign(game.plane, { x: 58, y: 140, z: -118, heading: 0.42, speed: 52, throttle: 0.72, bank: 0.24, pitch: 0.06, fuel: 86, hull: 100 });
    game.course[0].passed = true;
    game.score = 284;
    game.gateScore = 284;
    screen = 'flying';
    showToast('GATE 1 THREADED · +284 · DEAD CENTRE!', 99);
  } else if (name === 'title') {
    Object.assign(game.plane, { x: 58, y: 140, z: -118, heading: 0.42, speed: 52, bank: 0.22, pitch: 0.05 });
    game.course[0].passed = true;
    bestScore = 3120;
    screen = 'title';
  } else if (name === 'landing') {
    Object.assign(game.plane, { x: 17, y: 88, z: -1500, heading: -0.02, speed: 31, throttle: 0.34, bank: -0.05, pitch: -0.13, fuel: 41, hull: 94 });
    game.course.forEach((g) => { g.passed = true; });
    game.missionIndex = 2;
    game.score = 2680;
    screen = 'flying';
    showToast('FINAL APPROACH · RWY 36 · WIND FROM THE EAST', 99);
  } else if (name === 'victory') {
    Object.assign(game.plane, { x: 0, y: 3, z: -880, heading: 0, speed: 8, throttle: 0.08, bank: 0, pitch: 0, fuel: 38, hull: 94 });
    game.course.forEach((g) => { g.passed = true; });
    game.missionIndex = 2;
    game.score = 3472;
    const { grade, title } = sortieGrade(game.score);
    game.result = {
      grade, gradeTitle: title, total: game.score, gates: 12, gateScore: 2310,
      cargoScore: 600, portName: game.cargoTarget.name, landingScore: 410,
      fuelBonus: 152, touchdownReason: 'Greased it. The gamelan would be proud.',
    };
    screen = 'victory';
  }
  wind = monsoonWindAt(game.time, game.plane.y);
  render();
}

// ---- Logic autotest: ?autotest=1 writes PASS n/n to title and DOM ----
function runAutotest() {
  const tests = [];
  const check = (name, ok) => tests.push([name, Boolean(ok)]);

  const plane = createAircraft();
  const before = plane.speed;
  plane.throttle = 1;
  for (let i = 0; i < 120; i++) stepAircraft(plane, { bank: 0, pitch: 0, throttleDelta: 0 }, 1 / 60, i / 60, 0);
  check('full throttle accelerates', plane.speed > before + 8);
  check('fuel burns', plane.fuel < PLANE.fuelCapacity);

  const slow = createAircraft();
  slow.speed = 14; slow.throttle = 0;
  stepAircraft(slow, { bank: 0, pitch: 0.4, throttleDelta: 0 }, 1 / 60, 0, 0);
  check('slow flight stalls', slow.stalled === true);

  const banker = createAircraft();
  const headingBefore = banker.heading;
  for (let i = 0; i < 90; i++) stepAircraft(banker, { bank: 1, pitch: 0, throttleDelta: 0 }, 1 / 60, i / 60, 0);
  check('banking turns the plane', Math.abs(banker.heading - headingBefore) > 0.25);
  check('heading degrees wrap', headingDegrees(-0.1) > 350 && headingDegrees(Math.PI) === 180);

  const course = buildGateCourse();
  check('course has 12 gates', course.length === 12);
  const gate = course[0];
  const pass = checkGatePass({ x: gate.x, y: gate.y, z: gate.z - 10 }, { x: gate.x, y: gate.y, z: gate.z + 10 }, gate);
  check('dead-centre gate pass detected', pass && pass.centred > 0.95);
  const miss = checkGatePass({ x: gate.x + 90, y: gate.y, z: gate.z - 10 }, { x: gate.x + 90, y: gate.y, z: gate.z + 10 }, gate);
  check('wide gate pass rejected', miss === null);
  check('tight gates pay more', gateScore({ centred: 1 }, course[3]) > gateScore({ centred: 1 }, course[0]));

  const dropper = createAircraft();
  Object.assign(dropper, { x: 0, y: 120, z: 0, heading: 0, speed: 40 });
  const landing = simulateCargoDrop(dropper, { x: -6, z: 2 });
  check('cargo carries forward and drifts west', landing.z > 60 && landing.x < 0);
  check('cargo on the dock scores 600', cargoScore({ x: 10, z: 10 }, { x: 0, z: 0 }).points === 600);
  check('cargo lost at sea scores 0', cargoScore({ x: 900, z: 900 }, { x: 0, z: 0 }).points === 0);

  const gentle = createAircraft();
  Object.assign(gentle, { speed: 30, verticalSpeed: -1.2 });
  check('gentle touchdown is greased', judgeTouchdown(gentle, true).result === 'greased');
  const slam = createAircraft();
  Object.assign(slam, { speed: 70, verticalSpeed: -12 });
  check('fast steep touchdown crashes', judgeTouchdown(slam, true).result === 'crash');
  check('centred slow landing outscores sloppy', landingScore(gentle, 1) > landingScore(slam, 14));

  check('volcano ground rises', groundHeightAt(-260, 260) > 100);
  check('open sea is flat', groundHeightAt(2000, 2000) === 0);
  check('runway detection', isOverRunway(0, -900) && !isOverRunway(80, -900));
  check('monsoon wind blows from the east', monsoonWindAt(3, 150).x < 0);
  check('three missions in order', MISSIONS.map((m) => m.id).join(',') === 'gates,cargo,landing');
  check('grade ladder', sortieGrade(3600).grade === 'S' && sortieGrade(100).grade === 'D');

  const passed = tests.filter(([, ok]) => ok).length;
  const verdict = `AUTOTEST ${passed === tests.length ? 'PASS' : 'FAIL'} ${passed}/${tests.length}`;
  document.title = verdict;
  const div = document.createElement('div');
  div.id = 'autotest-result';
  div.textContent = `${verdict} :: ${tests.map(([name, ok]) => `${ok ? 'ok' : 'FAIL'} ${name}`).join(' | ')}`;
  document.body.appendChild(div);
  statusLine.textContent = verdict;
  return verdict;
}

if (params.get('autotest') === '1') {
  applyShotHook('cover');
  runAutotest();
} else if (shot) {
  applyShotHook(shot);
} else {
  requestAnimationFrame(frame);
}
