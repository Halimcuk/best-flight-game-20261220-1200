'use strict';
/* BANDA NUTMEG RUN 1936 — shots.js
   Deterministic screenshot staging: ?shot=cover|title|storm|refit&seed=1936
   freezes one composed scene (fixed time, fixed weather, no sound, no
   random animation) so the four entry screenshots render identically on
   every load. Normal play ignores this file beyond the SHOT_MODE flag. */

const SHOT_PARAMS = new URLSearchParams(window.location.search);
const SHOT_NAME = SHOT_PARAMS.get('shot');
const SHOT_SEED = parseInt(SHOT_PARAMS.get('seed') || '1936', 10) || 1936;
const SHOT_MODE = ['cover', 'title', 'storm', 'refit'].includes(SHOT_NAME);

function placePlaneForShot(G, x, z, headingDeg, altM, speedKmh, rollDeg) {
  const p = G.plane;
  p.x = x; p.z = z; p.heading = headingDeg; p.alt = altM;
  p.speedKmh = speedKmh; p.rollDeg = rollDeg; p.pitchDeg = 2; p.vyMs = 0;
  p.throttle = 0.68; p.rpmL = 1580; p.rpmR = 1600; p.propAngle = 0.7;
  p.fuelPct = 76; p.hullPct = 92; p.cargoPct = 100; p.stall = false;
}
function ringsAheadForShot(G, spacingM) {
  const hv = headingVector(G.plane.heading);
  const rv = rightVector(G.plane.heading);
  G.rings = [0, 1, 2, 3].map(i => ({
    x: G.plane.x + hv.x * spacingM * (i + 1) + rv.x * Math.sin(i * 1.4) * 260,
    z: G.plane.z + hv.z * spacingM * (i + 1) + rv.z * Math.sin(i * 1.4) * 260,
    alt: G.plane.alt + [0, 26, -18, 34][i], taken: false,
  }));
  G.ringIndex = 0;
}

function stageScreenshot(G) {
  if (!SHOT_MODE) return false;
  G.tNow = 12.5;
  G.lightningFlash = 0; G.lightningBolt = null;
  G.message = ''; G.featToast = '';
  if (SHOT_NAME === 'title') {
    G.screen = 'title'; G.sortie = 1; G.stage = 1; G.score = 0; G.swell = 1.2;
    G.storm = STORM_FRONTS[0];
    placePlaneForShot(G, -3400, 3400, 42, 215, 172, -6);
    ringsAheadForShot(G, 1250);
  } else if (SHOT_NAME === 'cover') {
    G.screen = 'fly'; G.sortie = 2; G.stage = 2; G.score = 12450;
    G.swell = 1.9; G.storm = STORM_FRONTS[0]; G.stageTime = 24;
    placePlaneForShot(G, -3450, 3450, 42, 215, 172, -6);
    ringsAheadForShot(G, 1250);
    G.radio = radioLineFor(2, 2, G.swell);
    G.message = 'BANDA NUTMEG RUN 1936';
    G.messageUntil = 999;
  } else if (SHOT_NAME === 'storm') {
    G.screen = 'fly'; G.sortie = 4; G.stage = 2; G.score = 28750;
    G.swell = 3.6; G.storm = STORM_FRONTS[3]; G.stageTime = 3;
    const strip = STRIPS.rozengain;
    placePlaneForShot(G, strip.cx - 2600, strip.cz + 2100, 51, 168, 186, 13);
    G.plane.fuelPct = 41; G.plane.hullPct = 74; G.plane.cargoPct = 88;
    ringsAheadForShot(G, 1050);
    G.lightningFlash = 0.75;
    G.lightningBolt = { x: 905, seed: 1936 };
    G.radio = 'Neira Tower: thunder cell over Rozengain, swell 3.6 metres, land on the crest.';
  } else if (SHOT_NAME === 'refit') {
    G.screen = 'refit'; G.sortie = 6; G.stage = 2; G.score = 41200;
    G.swell = 2.7; G.storm = STORM_FRONTS[1];
    placePlaneForShot(G, 0, 1800, 0, 190, 160, 0);
    ringsAheadForShot(G, 1200);
    G.refitChoices = [REFITS[0], REFITS[4], REFITS[9]];
    G.refitsTaken = ['carb-filter', 'cargo-nets', 'steel-pontoons', 'ring-chart', 'storm-shutters'];
    G.featsUnlocked = new Set(['first-ring', 'ring-ten', 'first-landing', 'smooth-five',
      'sortie-one', 'stage-ten', 'storm-rider', 'cargo-safe', 'dentist', 'refit-one', 'score-10k']);
    G.stats.fuelCap = 112; G.stats.hullCap = 118; G.stats.engine = 1.08;
    G.stats.lift = 1.1; G.stats.cargoProtect = 0.25; G.stats.ringBonus = 1.3;
    G.plane.fuelPct = 64; G.plane.hullPct = 81;
  }
  return true;
}
