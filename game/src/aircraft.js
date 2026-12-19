// aircraft.js — flight model for the little batik-winged courier plane.
// Throttle, bank, pitch, stall, fuel burn, hull damage and the monsoon wind
// all live here; render.js only draws the result.

export const PLANE = {
  maxSpeed: 78,        // m/s at full throttle, level
  stallSpeed: 21,      // m/s; below this the wing lets go
  cruiseThrottle: 0.62,
  maxBank: 1.05,       // radians
  maxPitch: 0.5,
  fuelCapacity: 100,
};

export function createAircraft() {
  return {
    x: 0, y: 150, z: -520,
    heading: 0,          // radians, 0 = north (+z), clockwise seen from above
    speed: 46,           // m/s
    throttle: PLANE.cruiseThrottle,
    bank: 0, pitch: 0,
    verticalSpeed: 0,
    fuel: PLANE.fuelCapacity,
    hull: 100,
    stalled: false,
    gearDown: true,
    onGround: false,
  };
}

// Monsoon wind: a steady easterly plus gusts that breathe with time.
export function monsoonWindAt(timeSeconds, altitude) {
  const gust = Math.sin(timeSeconds * 0.7) * 2.6 + Math.sin(timeSeconds * 1.9 + 1.3) * 1.4;
  const shear = Math.min(6, altitude / 60);
  return { x: -(5 + shear + gust), z: 1.8 + Math.cos(timeSeconds * 0.5) * 1.2, gust };
}

export function wrapHeading(heading) {
  const twoPi = Math.PI * 2;
  return ((heading % twoPi) + twoPi) % twoPi;
}

export function headingDegrees(heading) {
  return Math.round((wrapHeading(heading) * 180) / Math.PI) % 360;
}

// One physics step. input: {bank, pitch, throttleDelta} each roughly -1..1.
export function stepAircraft(plane, input, dt, timeSeconds, groundHeight) {
  // Throttle lever moves, then the engine chases it.
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const fuelBurn = plane.fuel > 0 ? plane.throttle : 0;
  plane.fuel = Math.max(0, plane.fuel - dt * (0.35 + plane.throttle * 1.15));

  // Controls answer at every speed, but a slow wing answers softly.
  const authority = clamp(plane.speed / 40, 0.35, 1.15);
  plane.bank += (input.bank * PLANE.maxBank * authority - plane.bank) * Math.min(1, dt * 3.2);
  plane.pitch += (input.pitch * PLANE.maxPitch * authority - plane.pitch) * Math.min(1, dt * 2.6);

  // Speed: thrust minus drag minus the cost of climbing.
  const thrust = fuelBurn * 26;
  const drag = 0.0042 * plane.speed * plane.speed + Math.abs(plane.bank) * 3.2;
  const gravityAlongPath = Math.sin(plane.pitch) * 17;
  plane.speed = clamp(plane.speed + (thrust - drag - gravityAlongPath) * dt, 0, PLANE.maxSpeed + 18);

  // Stall: nose drops, lift fades, the plane mushes downward until speed returns.
  plane.stalled = plane.speed < PLANE.stallSpeed && !plane.onGround;
  if (plane.stalled) plane.pitch += (-0.34 - plane.pitch) * Math.min(1, dt * 2.2);

  // Turning is bank made visible: steeper bank, faster heading change.
  const turnRate = Math.tan(plane.bank) * 9.81 / Math.max(18, plane.speed);
  plane.heading = wrapHeading(plane.heading + turnRate * dt);

  const wind = monsoonWindAt(timeSeconds, plane.y);
  const forwardX = Math.sin(plane.heading);
  const forwardZ = Math.cos(plane.heading);
  plane.x += (forwardX * plane.speed + wind.x * 0.55) * dt;
  plane.z += (forwardZ * plane.speed + wind.z * 0.55) * dt;

  const lift = plane.stalled ? -9 : Math.sin(plane.pitch) * plane.speed * 0.92;
  plane.verticalSpeed = lift - Math.max(0, (PLANE.stallSpeed - plane.speed)) * 0.35;
  plane.y += plane.verticalSpeed * dt;

  if (plane.y > 420) { plane.y = 420; plane.verticalSpeed = Math.min(0, plane.verticalSpeed); }
  if (plane.y <= groundHeight) {
    plane.y = groundHeight;
    plane.onGround = true;
  } else if (plane.y > groundHeight + 1.5) {
    plane.onGround = false;
  }
  return wind;
}

// Touchdown judgement: gentle and slow is a landing, anything else is damage.
export function judgeTouchdown(plane, overRunway) {
  const sink = -plane.verticalSpeed;
  if (!overRunway && sink > 4) return { result: 'crash', reason: 'You met the island, not the runway.' };
  if (sink > 9 || plane.speed > 62) return { result: 'crash', reason: 'Too fast, too steep — the gear folded.' };
  if (sink > 5.5) return { result: 'hard', hullDamage: 22, reason: 'A hard arrival; the airframe groans.' };
  if (sink > 3) return { result: 'firm', hullDamage: 6, reason: 'Firm, but the pinisi crews applaud.' };
  return { result: 'greased', hullDamage: 0, reason: 'Greased it. The gamelan would be proud.' };
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
