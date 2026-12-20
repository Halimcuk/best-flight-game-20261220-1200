'use strict';
/* BANDA NUTMEG RUN 1936 — config.js
   Global constants: canvas geometry, palette, flight envelope, campaign
   numbers (14 sorties / 28 stages / 5 storm fronts / 21 refits / 24 feats /
   7 islands), the 4.8 m swell deadline and every tuning knob the other
   modules read. Nothing here mutates at runtime. */

const CFG = {
  W: 1280, H: 720,
  TITLE: 'BANDA NUTMEG RUN 1936',
  SUBTITLE: 'Fly nutmeg, cloves and the dentist before the Banda Neira swell hits 4.8 m',
  SORTIES: 14, STAGES_PER_SORTIE: 2, STAGES: 28,
  STORM_FRONTS: 5, REFITS: 21, FEATS: 24, ISLANDS: 7,
  SWELL_LIMIT_M: 4.8, SWELL_START_M: 1.15, SWELL_PER_SORTIE_M: 0.21,
  SWELL_PER_SECOND_M: 0.00035,
  RINGS_PER_STAGE: 4, RING_RADIUS_M: 95, RING_SCORE: 250,
  STALL_SPEED_KMH: 78, CRUISE_KMH: 168, MAX_SPEED_KMH: 268, MIN_SPEED_KMH: 42,
  CEILING_M: 640, START_ALT_M: 190, START_SPEED_KMH: 158,
  FUEL_START_PCT: 100, FUEL_BURN_PER_S: 0.34,
  HULL_START_PCT: 100,
  LAND_MAX_SINK_MS: 4.2, LAND_MAX_SPEED_KMH: 185, CRASH_SINK_MS: 8.5,
  STRIP_LENGTH_M: 620, STRIP_WIDTH_M: 90,
  WORLD_SCALE: 1, FOCAL: 760, HORIZON_Y: 318,
  CAPTAIN: 'Capt. Willem van der Berg',
  TOWER: 'Banda Neira Tower',
  YEAR: 1936,
};

const PAL = {
  skyTop: '#5fb8dd', skyMid: '#9fdcf0', skyLow: '#e8f6ec',
  seaDeep: '#0b6e8c', seaMid: '#12a3b4', seaLight: '#39c8c0', foam: '#eafdf6',
  islandDark: '#1d5c33', islandMid: '#2e8b4a', islandLight: '#57b25e',
  groveDark: '#14452a', groveLine: '#0e3a22', sand: '#f2dfae',
  volcano: '#4a4238', volcanoLit: '#6d5f4c', smoke: 'rgba(240,244,246,0.85)',
  fort: '#8a6f4d', fortDark: '#6d5638', roofRed: '#b23a2e', wallCream: '#f6ecd4',
  hullCream: '#f3e5c3', hullTeal: '#14666e', wingRed: '#c23b2e', wingCream: '#f7ecd2',
  gold: '#ffc93c', goldDark: '#d98e00', panel: '#10242e', panelEdge: '#2c4a58',
  gaugeFace: '#f7f1dc', gaugeInk: '#17303c', needle: '#d43a2a',
  hudInk: '#ffffff', hudShadow: 'rgba(4,32,42,0.55)',
  warn: '#ff5147', amber: '#ffb02e', ok: '#43e08a',
  paper: '#f8efdb', ink: '#22333c', cardEdge: '#b08b4f',
};

const clampNum = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
const lerpNum = (a, b, t) => a + (b - a) * t;
const degToRad = d => d * Math.PI / 180;
const radToDeg = r => r * 180 / Math.PI;
const wrapHeadingDeg = d => ((d % 360) + 360) % 360;
const angleDeltaDeg = (a, b) => { let d = wrapHeadingDeg(a - b); return d > 180 ? d - 360 : d; };
const fmtInt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);
const pad2 = n => (n < 10 ? '0' : '') + n;

/* Deterministic seeded RNG (mulberry32) so ?shot= scenes and grove/house
   placement are identical on every load for a given seed. */
function makeSeededRng(seed) {
  let s = (seed >>> 0) || 1936;
  return function nextRandom() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2d = (x, y, seed) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 974634211);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const KEY_BINDINGS = [
  ['W / ↑', 'pitch down (nose down)'], ['S / ↓', 'pitch up (climb)'],
  ['A D / ← →', 'bank and turn'], ['Shift / +', 'throttle up'],
  ['Ctrl / −', 'throttle down'], ['Mouse', 'steer toward pointer'],
  ['Space', 'level wings'], ['P / Esc', 'pause'], ['H', 'help'],
  ['M', 'mute'], ['1 2 3', 'choose refit card'], ['Enter', 'confirm / take off'],
];
