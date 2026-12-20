'use strict';
/* BANDA NUTMEG RUN 1936 — world.js
   The seven named Maluku islands, the smoking Banda Api volcano cone,
   nutmeg grove grids, Fort Belgica, colonial red-roof houses, sailing
   perahu, jetties and the flagged water strips. Pure data + terrain
   queries; render.js draws it, flight.js collides with it.
   Coordinates: metres, +x east, +z south, heading 0 = north (-z). */

const ISLANDS = [
  { id: 'neira', name: 'Banda Neira', x: 0, z: 0, r: 920, peak: 118, stripBearing: 150,
    note: 'Fort Belgica, the tower, the nutmeg godowns', fort: true, houses: 26, groves: 5, mapX: 0.46, mapY: 0.58 },
  { id: 'ai', name: 'Ai', x: -2700, z: -1500, r: 720, peak: 150, stripBearing: 115,
    note: 'old nutmeg groves behind the jetty', houses: 12, groves: 9, mapX: 0.34, mapY: 0.44 },
  { id: 'run', name: 'Run', x: -5100, z: -2800, r: 640, peak: 132, stripBearing: 95,
    note: 'the island traded for Manhattan in 1667', houses: 9, groves: 8, mapX: 0.20, mapY: 0.30 },
  { id: 'rozengain', name: 'Rozengain', x: 2500, z: -2000, r: 610, peak: 96, stripBearing: 190,
    note: 'clove drying racks on the south beach', houses: 8, groves: 7, mapX: 0.60, mapY: 0.36 },
  { id: 'saparua', name: 'Saparua', x: 5400, z: 2700, r: 1120, peak: 210, stripBearing: 320,
    note: 'Fort Duurstede above the harbour', houses: 18, groves: 6, mapX: 0.68, mapY: 0.68 },
  { id: 'haruku', name: 'Haruku', x: 7900, z: 1400, r: 960, peak: 185, stripBearing: 255,
    note: 'sago palms and the mission school', houses: 14, groves: 6, mapX: 0.80, mapY: 0.52 },
  { id: 'ambon', name: 'Ambon', x: 10600, z: 3600, r: 1520, peak: 320, stripBearing: 285,
    note: 'the big harbour, hospital and mail office', houses: 34, groves: 8, mapX: 0.90, mapY: 0.78 },
];
const islandById = id => ISLANDS.find(i => i.id === id) || ISLANDS[0];

const VOLCANO = { name: 'Banda Api', x: -1550, z: 1050, r: 840, peak: 430, smokeRate: 1 };

const headingVector = headingDeg => {
  const r = degToRad(headingDeg);
  return { x: Math.sin(r), z: -Math.cos(r) };
};
const rightVector = headingDeg => {
  const r = degToRad(headingDeg);
  return { x: Math.cos(r), z: Math.sin(r) };
};
const bearingBetween = (ax, az, bx, bz) =>
  wrapHeadingDeg(radToDeg(Math.atan2(bx - ax, -(bz - az))));
const distanceBetween = (ax, az, bx, bz) => Math.hypot(bx - ax, bz - az);

/* Flagged water strip just off an island's beach, aligned to its bearing. */
function waterStripFor(island) {
  const dir = headingVector(island.stripBearing);
  const cx = island.x + dir.x * (island.r + 620);
  const cz = island.z + dir.z * (island.r + 620);
  const along = headingVector(island.stripBearing + 90);
  return {
    islandId: island.id, cx, cz, heading: wrapHeadingDeg(island.stripBearing + 90),
    ax: cx - along.x * CFG.STRIP_LENGTH_M / 2, az: cz - along.z * CFG.STRIP_LENGTH_M / 2,
    bx: cx + along.x * CFG.STRIP_LENGTH_M / 2, bz: cz + along.z * CFG.STRIP_LENGTH_M / 2,
  };
}
const STRIPS = {};
for (const isl of ISLANDS) STRIPS[isl.id] = waterStripFor(isl);

function distanceToStrip(px, pz, strip) {
  const vx = strip.bx - strip.ax, vz = strip.bz - strip.az;
  const len2 = vx * vx + vz * vz;
  let t = ((px - strip.ax) * vx + (pz - strip.az) * vz) / len2;
  t = clampNum(t, 0, 1);
  const qx = strip.ax + vx * t, qz = strip.az + vz * t;
  return { dist: Math.hypot(px - qx, pz - qz), t };
}
const onWaterStrip = (px, pz, strip) => distanceToStrip(px, pz, strip).dist <= CFG.STRIP_WIDTH_M;

/* Terrain height (m above sea) under a point: island cones + volcano. */
function terrainHeightAt(px, pz) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = distanceBetween(px, pz, isl.x, isl.z);
    if (d < isl.r) h = Math.max(h, isl.peak * Math.pow(1 - d / isl.r, 1.35));
  }
  const dv = distanceBetween(px, pz, VOLCANO.x, VOLCANO.z);
  if (dv < VOLCANO.r) h = Math.max(h, VOLCANO.peak * Math.pow(1 - dv / VOLCANO.r, 1.15));
  return h;
}
const nearestIsland = (px, pz) => {
  let best = ISLANDS[0], bd = Infinity;
  for (const isl of ISLANDS) {
    const d = distanceBetween(px, pz, isl.x, isl.z) - isl.r;
    if (d < bd) { bd = d; best = isl; }
  }
  return { island: best, shoreDist: bd };
};

/* Deterministic scenery per island: grove grid patches, houses, jetty. */
function buildIslandScenery(island, index) {
  const rng = makeSeededRng(1936 + index * 7717);
  const groves = [], houses = [];
  for (let g = 0; g < island.groves; g++) {
    const a = rng() * Math.PI * 2, d = island.r * (0.25 + rng() * 0.5);
    groves.push({ x: island.x + Math.cos(a) * d, z: island.z + Math.sin(a) * d,
      w: 260 + rng() * 320, rot: rng() * Math.PI });
  }
  for (let h = 0; h < island.houses; h++) {
    const a = rng() * Math.PI * 2, d = island.r * (0.55 + rng() * 0.34);
    houses.push({ x: island.x + Math.cos(a) * d, z: island.z + Math.sin(a) * d,
      s: 26 + rng() * 30, rot: rng() * Math.PI });
  }
  const jettyDir = headingVector(island.stripBearing);
  return { groves, houses,
    jetty: { x: island.x + jettyDir.x * island.r * 0.92, z: island.z + jettyDir.z * island.r * 0.92,
             heading: island.stripBearing } };
}
const SCENERY = {};
ISLANDS.forEach((isl, i) => { SCENERY[isl.id] = buildIslandScenery(isl, i); });

/* Sailing perahu drifting between islands; position is a pure function
   of time so screenshot staging stays deterministic. */
const PERAHU_ROUTES = [
  { ax: -900, az: -700, bx: -2100, bz: -1200, phase: 0.1, sail: '#f6ecd4' },
  { ax: 1200, az: 900, bx: 3300, bz: 1900, phase: 0.55, sail: '#f2dfae' },
  { ax: 4300, az: 1500, bx: 6800, bz: 2100, phase: 0.3, sail: '#ffffff' },
  { ax: -3600, az: -1900, bx: -1600, bz: -600, phase: 0.8, sail: '#f6ecd4' },
  { ax: 8600, az: 2600, bx: 9800, bz: 3300, phase: 0.45, sail: '#f2dfae' },
  { ax: 600, az: -1600, bx: 1900, bz: -2400, phase: 0.65, sail: '#ffffff' },
];
function perahuAt(route, tSeconds) {
  const t = 0.5 + 0.5 * Math.sin(tSeconds * 0.011 + route.phase * Math.PI * 2);
  return { x: lerpNum(route.ax, route.bx, t), z: lerpNum(route.az, route.bz, t),
           heading: bearingBetween(route.ax, route.az, route.bx, route.bz) + (Math.cos(tSeconds * 0.011 + route.phase * 6.28) < 0 ? 180 : 0) };
}

/* Sea state: swell height the gauges show, wave phase for rendering. */
const swellHeightM = (sortie, elapsedSeconds) => Math.min(5.4,
  CFG.SWELL_START_M + (sortie - 1) * CFG.SWELL_PER_SORTIE_M + elapsedSeconds * CFG.SWELL_PER_SECOND_M);
const wavePhaseAt = (px, pz, tSeconds, swellM) =>
  Math.sin(px * 0.011 + tSeconds * 1.7) * 0.5 + Math.sin(pz * 0.017 - tSeconds * 1.25) * 0.5;
