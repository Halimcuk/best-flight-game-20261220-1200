'use strict';
/* BANDA NUTMEG RUN 1936 — flight.js
   Flying-boat physics and controls: pitch/roll from WASD/arrows or mouse
   steer, throttle on Shift/Ctrl and +/−, stall with nose-drop at low
   speed, crosswind drift and storm turbulence, fuel burn, and the stat
   block the 21 refits modify. Pure simulation; main.js owns game state. */

const TRAVEL_FACTOR = 2.15; /* chart time compression so stages fly in ~40 s */

function newPlaneStats() {
  return { fuelCap: 100, hullCap: 100, engine: 1, lift: 1, drag: 1,
           stormResist: 0, cargoProtect: 0, ringBonus: 1, gauge: 1 };
}
function newPlane(x, z, headingDeg) {
  return { x, z, alt: CFG.START_ALT_M, heading: headingDeg,
    speedKmh: CFG.START_SPEED_KMH, pitchDeg: 2, rollDeg: 0, vyMs: 0,
    throttle: 0.62, rpmL: 1450, rpmR: 1470,
    fuelPct: CFG.FUEL_START_PCT, hullPct: CFG.HULL_START_PCT, cargoPct: 100,
    stall: false, onWater: false, propAngle: 0 };
}

/* Apply one of the 21 refits to the stat block; returns a log line.
   'swell' and 'repair' need campaign state, so main.js handles those. */
function applyRefitToStats(stats, refit) {
  const d = refit.delta;
  switch (refit.stat) {
    case 'fuel': stats.fuelCap += d; break;
    case 'hull': stats.hullCap += d; break;
    case 'engine': stats.engine *= 1 + d / 100; break;
    case 'lift': stats.lift *= 1 + d / 100; break;
    case 'drag': stats.drag *= 1 + d / 100; break;
    case 'storm': stats.stormResist = Math.min(0.75, stats.stormResist + d / 100); break;
    case 'cargo': stats.cargoProtect = Math.min(0.85, stats.cargoProtect + d / 100); break;
    case 'ring': stats.ringBonus *= 1 + d / 100; break;
    case 'gauge': stats.gauge *= 1 + d / 100; break;
    default: break;
  }
  return refit.name + ' fitted.';
}
const stallSpeedKmh = stats => CFG.STALL_SPEED_KMH / stats.lift;

/* One physics step. input: {pitchIn, rollIn, throttleIn, mouseDX, mouseDY,
   mouseActive, levelWings}. Returns {stall, turbulence, gustKmh}. */
function stepFlight(plane, stats, input, storm, tSeconds, dt) {
  plane.throttle = clampNum(plane.throttle + input.throttleIn * 0.55 * dt, 0, 1);
  const fuelFactor = plane.fuelPct > 0 ? 1 : 0.12;
  const maxSpeed = CFG.MAX_SPEED_KMH * stats.engine / stats.drag;

  let pitchTarget = input.pitchIn * 17;
  let rollTarget = input.rollIn * 40;
  if (input.mouseActive) {
    rollTarget = clampNum(input.mouseDX * 46, -44, 44);
    pitchTarget = clampNum(-input.mouseDY * 20, -18, 18);
  }
  if (input.levelWings) { rollTarget = 0; pitchTarget = Math.max(pitchTarget, 0); }

  const gust = storm ? Math.sin(tSeconds * 2.3) * 0.5 + Math.sin(tSeconds * 5.7 + 1.3) * 0.5 : 0;
  const turbulence = storm ? (storm.windKmh / 52) * (1 - stats.stormResist) : 0;
  rollTarget += gust * turbulence * 13;
  pitchTarget += Math.sin(tSeconds * 3.1 + 0.7) * turbulence * 5;

  plane.stall = plane.speedKmh < stallSpeedKmh(stats) && plane.alt > 6;
  if (plane.stall) pitchTarget = -13; /* nose drops, as it should */

  const blend = Math.min(1, dt * 2.6);
  plane.pitchDeg = lerpNum(plane.pitchDeg, pitchTarget, blend);
  plane.rollDeg = lerpNum(plane.rollDeg, rollTarget, Math.min(1, dt * 3.2));

  const thrustSpeed = CFG.MIN_SPEED_KMH + plane.throttle * (maxSpeed - CFG.MIN_SPEED_KMH) * fuelFactor;
  const pitchDrag = plane.pitchDeg * 2.1;
  plane.speedKmh += ((thrustSpeed - pitchDrag) - plane.speedKmh) * Math.min(1, dt * 0.5);
  plane.speedKmh = clampNum(plane.speedKmh, 30, maxSpeed + 30);

  const turnRate = plane.rollDeg * 0.52 * clampNum(plane.speedKmh / 150, 0.45, 1.25);
  plane.heading = wrapHeadingDeg(plane.heading + turnRate * dt);

  const speedMs = plane.speedKmh / 3.6;
  plane.vyMs = Math.sin(degToRad(plane.pitchDeg)) * speedMs * 0.62;
  if (plane.stall) plane.vyMs -= 6.5;
  if (plane.speedKmh > stallSpeedKmh(stats) * 1.35 && plane.pitchDeg > -2) plane.vyMs += 0.6;
  plane.alt = clampNum(plane.alt + plane.vyMs * dt, 0, CFG.CEILING_M);
  if (plane.alt >= CFG.CEILING_M) plane.vyMs = Math.min(plane.vyMs, 0);

  const hv = headingVector(plane.heading);
  plane.x += hv.x * speedMs * TRAVEL_FACTOR * dt;
  plane.z += hv.z * speedMs * TRAVEL_FACTOR * dt;
  if (storm && storm.windKmh > 0) {
    const blow = headingVector(wrapHeadingDeg(storm.windFromDeg + 180));
    const driftMs = storm.windKmh / 3.6 * (1 - stats.stormResist * 0.5);
    plane.x += blow.x * driftMs * TRAVEL_FACTOR * dt;
    plane.z += blow.z * driftMs * TRAVEL_FACTOR * dt;
  }

  plane.fuelPct = Math.max(0, plane.fuelPct -
    CFG.FUEL_BURN_PER_S * (0.35 + plane.throttle) * (100 / stats.fuelCap) * dt);
  const rpmBase = 620 + plane.throttle * 1420 * fuelFactor;
  plane.rpmL = rpmBase + Math.sin(tSeconds * 9.1) * 22;
  plane.rpmR = rpmBase * 1.012 + Math.cos(tSeconds * 8.3) * 22;
  plane.propAngle = (plane.propAngle + dt * (4 + plane.throttle * 46)) % (Math.PI * 2);
  return { stall: plane.stall, turbulence, gustKmh: gust * (storm ? storm.windKmh : 0) };
}

/* Judge a water contact: smooth strip landing, rough landing, or crash. */
function judgeWaterContact(plane, onStrip, swellM) {
  const sink = -plane.vyMs;
  const swellSink = Math.max(0, swellM - 2.2) * 0.55;
  const effectiveSink = sink + swellSink;
  if (!onStrip) return effectiveSink > 3.2 || plane.speedKmh > 150 ? 'crash-sea' : 'rough-sea';
  if (effectiveSink > CFG.CRASH_SINK_MS || plane.speedKmh > 235) return 'crash-strip';
  if (effectiveSink <= 2.0 && plane.speedKmh <= CFG.LAND_MAX_SPEED_KMH) return 'smooth';
  if (effectiveSink <= CFG.LAND_MAX_SINK_MS) return 'firm';
  return 'rough-strip';
}
const landingScore = (verdict, cargoPct) => ({
  smooth: 900, firm: 550, 'rough-strip': 260, 'rough-sea': 80,
}[verdict] || 0) + Math.round(cargoPct * 4);
