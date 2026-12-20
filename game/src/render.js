'use strict';
/* BANDA NUTMEG RUN 1936 — render.js
   Chase view behind the twin-engine pontoon flying boat: gradient
   turquoise sea with moving waves, the smoking Banda Api cone, seven
   green islands with nutmeg-grove grids, Fort Belgica's pentagon,
   red-roof colonial houses, perahu sails, jetties, gold rings, the
   flagged water strip, parallax clouds and birds, and storm weather
   (slanted rain, fog, lightning). Canvas 2D only, no assets. */

function projectPoint(plane, wx, wz, altM) {
  const dx = wx - plane.x, dz = wz - plane.z;
  const hv = headingVector(plane.heading), rv = rightVector(plane.heading);
  const forward = dx * hv.x + dz * hv.z;
  const right = dx * rv.x + dz * rv.z;
  if (forward < 30) return null;
  const camAlt = plane.alt + 30;
  return {
    x: CFG.W / 2 + (right / forward) * CFG.FOCAL,
    y: CFG.HORIZON_Y + plane.pitchDeg * 3.2 + ((camAlt - altM) / forward) * CFG.FOCAL,
    forward, right, scale: CFG.FOCAL / forward,
  };
}
const fogAlphaFor = (forward, storm) =>
  storm ? clampNum(1 - forward / storm.visM, 0.12, 1) : clampNum(1 - forward / 14000, 0.25, 1);

function drawSkyAndSea(ctx, G, t) {
  const storm = G.storm;
  const dark = storm ? storm.rain * 0.35 + storm.fog * 0.2 : 0;
  const sky = ctx.createLinearGradient(0, 0, 0, CFG.HORIZON_Y + 60);
  sky.addColorStop(0, dark > 0.25 ? '#4d7d96' : PAL.skyTop);
  sky.addColorStop(0.65, dark > 0.25 ? '#8fb4bd' : PAL.skyMid);
  sky.addColorStop(1, PAL.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CFG.W, CFG.HORIZON_Y + 70);
  if (!storm || storm.rain < 0.5) { /* morning sun, east */
    const sunX = 640 + angleDeltaDeg(95, G.plane.heading) * 7;
    if (sunX > -80 && sunX < CFG.W + 80) {
      ctx.fillStyle = 'rgba(255,236,170,0.9)';
      ctx.beginPath(); ctx.arc(sunX, 96, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,200,0.35)';
      ctx.beginPath(); ctx.arc(sunX, 96, 58, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawCloudsAndBirds(ctx, G, t);
  const sea = ctx.createLinearGradient(0, CFG.HORIZON_Y, 0, CFG.H);
  sea.addColorStop(0, dark > 0.25 ? '#0d5a70' : PAL.seaMid);
  sea.addColorStop(0.45, PAL.seaLight);
  sea.addColorStop(1, PAL.seaDeep);
  ctx.fillStyle = sea; ctx.fillRect(0, CFG.HORIZON_Y + 40, CFG.W, CFG.H - CFG.HORIZON_Y);
  /* moving wave bands, spacing opens toward the viewer */
  ctx.strokeStyle = 'rgba(234,253,246,0.5)'; ctx.lineWidth = 2;
  const swellAmp = 2 + G.swell * 2.4;
  for (let row = 0; row < 15; row++) {
    const p = row / 15;
    const yBase = CFG.HORIZON_Y + 46 + Math.pow(p, 1.7) * 330;
    const phase = t * (1.1 + p) + row * 1.7 + G.plane.x * 0.002;
    ctx.beginPath();
    for (let x = -20; x <= CFG.W + 20; x += 42) {
      const y = yBase + Math.sin(x * 0.012 + phase) * swellAmp * (0.4 + p);
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.16 + p * 0.4; ctx.stroke(); ctx.globalAlpha = 1;
  }
  /* foam flecks on a world grid so the sea visibly streams past */
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const gx0 = Math.floor(G.plane.x / 240), gz0 = Math.floor(G.plane.z / 240);
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const wx = (gx0 + i) * 240 + hash2d(gx0 + i, gz0 + j, 7) * 170;
    const wz = (gz0 + j) * 240 + hash2d(gx0 + i, gz0 + j, 13) * 170;
    const pt = projectPoint(G.plane, wx, wz, 0);
    if (!pt || pt.y > 640) continue;
    const w = clampNum(26 * pt.scale, 1, 26);
    ctx.globalAlpha = clampNum(pt.scale * 1.4, 0.08, 0.8);
    ctx.fillRect(pt.x - w / 2, pt.y, w, Math.max(1, w * 0.12));
  }
  ctx.globalAlpha = 1;
}

function drawCloudsAndBirds(ctx, G, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 11; i++) {
    const drift = (hash2d(i, 3, 1936) * 1600 + t * (4 + i % 3 * 2) - G.plane.heading * 6) % 1600;
    const x = drift - 160, y = 42 + hash2d(i, 5, 1936) * 190, s = 0.6 + hash2d(i, 9, 1936);
    ctx.globalAlpha = 0.35 + hash2d(i, 11, 1936) * 0.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 74 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 42 * s, y + 5 * s, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 46 * s, y + 6 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(23,48,60,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = ((hash2d(i, 21, 1936) * 1400 + t * 26) % 1400) - 60;
    const by = 120 + hash2d(i, 23, 1936) * 150 + Math.sin(t * 2 + i) * 6;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap); ctx.stroke();
  }
}

function drawIsland(ctx, G, island) {
  const base = projectPoint(G.plane, island.x, island.z, 0);
  if (!base || base.forward > 15000) return;
  const alpha = fogAlphaFor(base.forward, G.storm);
  if (alpha <= 0.03) return;
  const rw = island.r * base.scale, peakH = island.peak * base.scale;
  if (rw < 6) return;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = PAL.sand;
  ctx.beginPath(); ctx.ellipse(base.x, base.y, rw * 1.06, rw * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  const hill = ctx.createLinearGradient(0, base.y - peakH, 0, base.y);
  hill.addColorStop(0, PAL.islandLight); hill.addColorStop(0.55, PAL.islandMid); hill.addColorStop(1, PAL.islandDark);
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(base.x - rw, base.y);
  ctx.quadraticCurveTo(base.x - rw * 0.55, base.y - peakH * 0.92, base.x - rw * 0.12, base.y - peakH);
  ctx.quadraticCurveTo(base.x + rw * 0.4, base.y - peakH * 0.86, base.x + rw, base.y);
  ctx.closePath(); ctx.fill();
  /* nutmeg grove grids: dark patches ruled with tree rows */
  const scenery = SCENERY[island.id];
  if (rw > 90) for (const grove of scenery.groves) {
    const gp = projectPoint(G.plane, grove.x, grove.z, island.peak * 0.42);
    if (!gp) continue;
    const gw = grove.w * gp.scale * 0.5, gh = gw * 0.34;
    if (gw < 8) continue;
    ctx.fillStyle = PAL.groveDark;
    ctx.beginPath(); ctx.ellipse(gp.x, gp.y, gw, gh, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PAL.groveLine; ctx.lineWidth = 1;
    for (let rLine = -2; rLine <= 2; rLine++) {
      ctx.beginPath();
      ctx.moveTo(gp.x - gw * 0.9, gp.y + rLine * gh * 0.36);
      ctx.lineTo(gp.x + gw * 0.9, gp.y + rLine * gh * 0.36 - gh * 0.18); ctx.stroke();
    }
  }
  if (rw > 130) for (const house of scenery.houses) { /* colonial red roofs */
    const hp = projectPoint(G.plane, house.x, house.z, island.peak * 0.16);
    if (!hp) continue;
    const s = clampNum(house.s * hp.scale, 2, 26);
    ctx.fillStyle = PAL.wallCream; ctx.fillRect(hp.x - s / 2, hp.y - s * 0.5, s, s * 0.5);
    ctx.fillStyle = PAL.roofRed;
    ctx.beginPath(); ctx.moveTo(hp.x - s * 0.62, hp.y - s * 0.5);
    ctx.lineTo(hp.x, hp.y - s * 0.95); ctx.lineTo(hp.x + s * 0.62, hp.y - s * 0.5);
    ctx.closePath(); ctx.fill();
  }
  if (island.fort && rw > 110) drawFortBelgica(ctx, base, rw, peakH);
  const jetty = projectPoint(G.plane, scenery.jetty.x, scenery.jetty.z, 4);
  if (jetty && rw > 80) {
    ctx.strokeStyle = '#6d5638'; ctx.lineWidth = clampNum(7 * jetty.scale, 1, 7);
    ctx.beginPath(); ctx.moveTo(jetty.x - 30 * jetty.scale, jetty.y + 8 * jetty.scale);
    ctx.lineTo(jetty.x + 34 * jetty.scale, jetty.y + 14 * jetty.scale); ctx.stroke();
  }
  if (rw > 70) {
    ctx.font = 'bold ' + clampNum(rw * 0.11, 13, 30) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,32,42,0.55)';
    ctx.fillText(island.name, base.x + 2, base.y - peakH - 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(island.name, base.x, base.y - peakH - 14);
  }
  ctx.restore();
}

function drawFortBelgica(ctx, base, rw, peakH) {
  const fx = base.x + rw * 0.34, fy = base.y - peakH * 0.52, s = rw * 0.17;
  ctx.fillStyle = PAL.fort; ctx.strokeStyle = PAL.fortDark; ctx.lineWidth = 2;
  ctx.beginPath(); /* the famous pentagon */
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
    const px = fx + Math.cos(a) * s, py = fy + Math.sin(a) * s * 0.42;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PAL.fortDark;
  ctx.fillRect(fx - s * 0.16, fy - s * 0.42, s * 0.32, s * 0.4); /* keep tower */
  ctx.fillStyle = PAL.roofRed;
  ctx.beginPath(); ctx.moveTo(fx - s * 0.22, fy - s * 0.42);
  ctx.lineTo(fx, fy - s * 0.66); ctx.lineTo(fx + s * 0.22, fy - s * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#22333c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(fx, fy - s * 0.66); ctx.lineTo(fx, fy - s * 0.95); ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath(); ctx.moveTo(fx, fy - s * 0.95); ctx.lineTo(fx + s * 0.3, fy - s * 0.88);
  ctx.lineTo(fx, fy - s * 0.8); ctx.closePath(); ctx.fill();
}

function drawVolcano(ctx, G, t) {
  const base = projectPoint(G.plane, VOLCANO.x, VOLCANO.z, 0);
  if (!base || base.forward > 15000) return;
  const alpha = fogAlphaFor(base.forward, G.storm);
  if (alpha <= 0.03) return;
  const rw = VOLCANO.r * base.scale, peakH = VOLCANO.peak * base.scale;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = PAL.sand;
  ctx.beginPath(); ctx.ellipse(base.x, base.y, rw * 1.05, rw * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  const cone = ctx.createLinearGradient(base.x - rw, 0, base.x + rw, 0);
  cone.addColorStop(0, PAL.volcano); cone.addColorStop(0.5, PAL.volcanoLit); cone.addColorStop(1, '#3c352c');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(base.x - rw, base.y);
  ctx.lineTo(base.x - rw * 0.14, base.y - peakH);
  ctx.lineTo(base.x + rw * 0.14, base.y - peakH);
  ctx.lineTo(base.x + rw, base.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(46,94,52,0.75)'; /* green skirts */
  ctx.beginPath(); ctx.moveTo(base.x - rw, base.y);
  ctx.lineTo(base.x - rw * 0.42, base.y - peakH * 0.42);
  ctx.lineTo(base.x + rw * 0.42, base.y - peakH * 0.42);
  ctx.lineTo(base.x + rw, base.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2620';
  ctx.beginPath(); ctx.ellipse(base.x, base.y - peakH, rw * 0.15, rw * 0.045, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 9; i++) { /* smoke column, deterministic in t */
    const life = ((t * 0.14 + i / 9) % 1);
    const sx = base.x + life * rw * 0.55 + Math.sin(life * 9 + i) * rw * 0.05;
    const sy = base.y - peakH - life * peakH * 0.85;
    const sr = rw * (0.07 + life * 0.20);
    ctx.globalAlpha = alpha * (0.85 - life * 0.65);
    ctx.fillStyle = PAL.smoke;
    ctx.beginPath(); ctx.ellipse(sx, sy, sr, sr * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = alpha;
  if (rw > 70) {
    ctx.font = 'bold ' + clampNum(rw * 0.1, 13, 28) + 'px Georgia, serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.fillText('Banda Api', base.x, base.y - peakH - peakH * 0.92);
  }
  ctx.restore();
}

function drawPerahu(ctx, G, t) {
  for (const route of PERAHU_ROUTES) {
    const boat = perahuAt(route, t);
    const pt = projectPoint(G.plane, boat.x, boat.z, 0);
    if (!pt || pt.forward > 6000) continue;
    const s = clampNum(90 * pt.scale, 2, 90);
    if (s < 5) continue;
    ctx.save(); ctx.globalAlpha = fogAlphaFor(pt.forward, G.storm);
    ctx.fillStyle = '#5a4028';
    ctx.beginPath(); ctx.moveTo(pt.x - s * 0.5, pt.y); ctx.lineTo(pt.x + s * 0.5, pt.y);
    ctx.lineTo(pt.x + s * 0.34, pt.y + s * 0.14); ctx.lineTo(pt.x - s * 0.34, pt.y + s * 0.14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3c2c1c'; ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x, pt.y - s * 0.95); ctx.stroke();
    ctx.fillStyle = route.sail;
    ctx.beginPath(); ctx.moveTo(pt.x, pt.y - s * 0.95);
    ctx.quadraticCurveTo(pt.x + s * 0.52, pt.y - s * 0.5, pt.x + s * 0.1, pt.y - s * 0.06);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawWaterStrip(ctx, G, strip, t) {
  const a = projectPoint(G.plane, strip.ax, strip.az, 0);
  const b = projectPoint(G.plane, strip.bx, strip.bz, 0);
  if (!a || !b) return;
  const rv = rightVector(strip.heading);
  const aL = projectPoint(G.plane, strip.ax - rv.x * CFG.STRIP_WIDTH_M / 2, strip.az - rv.z * CFG.STRIP_WIDTH_M / 2, 0);
  const aR = projectPoint(G.plane, strip.ax + rv.x * CFG.STRIP_WIDTH_M / 2, strip.az + rv.z * CFG.STRIP_WIDTH_M / 2, 0);
  const bL = projectPoint(G.plane, strip.bx - rv.x * CFG.STRIP_WIDTH_M / 2, strip.bz - rv.z * CFG.STRIP_WIDTH_M / 2, 0);
  const bR = projectPoint(G.plane, strip.bx + rv.x * CFG.STRIP_WIDTH_M / 2, strip.bz + rv.z * CFG.STRIP_WIDTH_M / 2, 0);
  if (!aL || !aR || !bL || !bR) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,201,60,0.20)';
  ctx.beginPath(); ctx.moveTo(aL.x, aL.y); ctx.lineTo(bL.x, bL.y);
  ctx.lineTo(bR.x, bR.y); ctx.lineTo(aR.x, aR.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i <= 8; i++) { /* flag buoys down both edges */
    const tt = i / 8;
    for (const side of [-1, 1]) {
      const wx = lerpNum(strip.ax, strip.bx, tt) + rv.x * side * CFG.STRIP_WIDTH_M / 2;
      const wz = lerpNum(strip.az, strip.bz, tt) + rv.z * side * CFG.STRIP_WIDTH_M / 2;
      const pt = projectPoint(G.plane, wx, wz, 0);
      if (!pt) continue;
      const s = clampNum(46 * pt.scale, 3, 46);
      const bob = Math.sin(t * 2.4 + i * 1.3 + side) * s * 0.08 * (1 + G.swell * 0.3);
      ctx.fillStyle = i % 2 ? '#ffffff' : PAL.wingRed;
      ctx.beginPath(); ctx.arc(pt.x, pt.y + bob, s * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#22333c'; ctx.lineWidth = Math.max(1, s * 0.04);
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y + bob); ctx.lineTo(pt.x, pt.y + bob - s * 0.62); ctx.stroke();
      ctx.fillStyle = i % 2 ? PAL.wingRed : PAL.gold;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y + bob - s * 0.62);
      ctx.lineTo(pt.x + s * 0.42, pt.y + bob - s * 0.5);
      ctx.lineTo(pt.x, pt.y + bob - s * 0.38); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawRings(ctx, G, t) {
  const ordered = G.rings.map((ring, i) => ({ ring, i })).reverse();
  for (const { ring, i } of ordered) {
    if (ring.taken) continue;
    const pt = projectPoint(G.plane, ring.x, ring.z, ring.alt);
    if (!pt) continue;
    const isNext = i === G.ringIndex;
    const r = clampNum(CFG.RING_RADIUS_M * pt.scale, 4, 340);
    ctx.save();
    ctx.globalAlpha = isNext ? 1 : 0.45;
    ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = clampNum(r * 0.11, 2, 16);
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r, r * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = clampNum(r * 0.07, 1.5, 11);
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r, r * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
    if (isNext) {
      const pulse = 1 + Math.sin(t * 4) * 0.05;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r * pulse * 1.12, r * pulse * 1.03, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.font = 'bold ' + clampNum(r * 0.3, 13, 34) + 'px Georgia, serif';
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
      ctx.fillText('RING ' + (i + 1), pt.x, pt.y - r - 12);
    }
    ctx.restore();
  }
}

/* The flying boat herself, seen from behind-above: boat hull, parasol
   wing, twin engines with blurred props, tail, pontoons, nav lights. */
function drawFlyingBoat(ctx, G, t) {
  const plane = G.plane;
  const cx = CFG.W / 2, cy = 468 - plane.pitchDeg * 2.2;
  if (plane.alt < 90) { /* shadow racing over the swell */
    const sh = projectPoint(plane, plane.x + 60, plane.z + 40, 0);
    if (sh) {
      ctx.fillStyle = 'rgba(4,40,54,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx + 26, Math.min(640, cy + 130 - plane.alt), 150 - plane.alt * 0.7, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(degToRad(plane.rollDeg) * 0.85);
  const bob = Math.sin(t * 2.1) * 2;
  ctx.translate(0, bob);
  /* tail first: fin and stabiliser nearest the camera */
  ctx.fillStyle = PAL.wingRed;
  ctx.beginPath(); ctx.moveTo(-118, 66); ctx.lineTo(118, 66); ctx.lineTo(88, 84); ctx.lineTo(-88, 84);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.hullCream;
  ctx.beginPath(); ctx.moveTo(-7, 84); ctx.lineTo(0, 8); ctx.lineTo(9, 84); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.wingRed;
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(9, 84); ctx.lineTo(2, 84); ctx.closePath(); ctx.fill();
  /* boat hull */
  const hullGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  hullGrad.addColorStop(0, '#cbb489');
  hullGrad.addColorStop(0.5, PAL.hullCream); hullGrad.addColorStop(1, '#b89a68');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-34, 78);
  ctx.quadraticCurveTo(-48, 6, -30, -66);
  ctx.quadraticCurveTo(-14, -102, 0, -104);
  ctx.quadraticCurveTo(14, -102, 30, -66);
  ctx.quadraticCurveTo(48, 6, 34, 78);
  ctx.quadraticCurveTo(0, 94, -34, 78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.hullTeal; /* waterline stripe + step */
  ctx.beginPath(); ctx.moveTo(-40, 34); ctx.quadraticCurveTo(0, 52, 40, 34);
  ctx.lineTo(36, 58); ctx.quadraticCurveTo(0, 74, -36, 58); ctx.closePath(); ctx.fill();
  /* cockpit glazing */
  ctx.fillStyle = '#1d4256';
  ctx.beginPath(); ctx.ellipse(0, -72, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,235,250,0.85)';
  ctx.beginPath(); ctx.ellipse(-6, -76, 8, 5, -0.4, 0, Math.PI * 2); ctx.fill();
  /* parasol wing */
  ctx.fillStyle = PAL.wingCream;
  ctx.beginPath();
  ctx.moveTo(-252, -58); ctx.quadraticCurveTo(0, -84, 252, -58);
  ctx.lineTo(238, -30); ctx.quadraticCurveTo(0, -52, -238, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.wingRed;
  ctx.beginPath(); ctx.moveTo(-252, -58); ctx.lineTo(-196, -64); ctx.lineTo(-192, -36); ctx.lineTo(-238, -30);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(252, -58); ctx.lineTo(196, -64); ctx.lineTo(192, -36); ctx.lineTo(238, -30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,40,0.55)'; ctx.lineWidth = 2; /* rib tapes */
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath(); ctx.moveTo(i * 44, -70 + Math.abs(i) * 2.4); ctx.lineTo(i * 42, -40 + Math.abs(i) * 2); ctx.stroke();
  }
  /* cabane + wing struts */
  ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 5;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx * 24, -40); ctx.lineTo(sx * 66, -66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 34, 26); ctx.lineTo(sx * 150, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 34, 40); ctx.lineTo(sx * 196, -40); ctx.stroke();
  }
  /* twin engines with blurred propellers */
  for (const sx of [-1, 1]) {
    const ex = sx * 112, ey = -62;
    ctx.fillStyle = '#33555f';
    ctx.beginPath(); ctx.ellipse(ex, ey, 30, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d333c';
    ctx.beginPath(); ctx.ellipse(ex, ey - 4, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(ex, ey - 16);
    ctx.fillStyle = 'rgba(30,40,46,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 0, 58, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(plane.propAngle * sx);
    ctx.fillStyle = 'rgba(44,32,20,0.72)';
    ctx.beginPath(); ctx.ellipse(0, 0, 50, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.arc(ex, ey - 16, 7, 0, Math.PI * 2); ctx.fill();
    if (plane.throttle > 0.25) { /* exhaust haze */
      ctx.fillStyle = 'rgba(240,244,246,0.35)';
      ctx.beginPath(); ctx.ellipse(ex + sx * 8, ey + 26 + Math.sin(t * 13 + sx) * 3, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* wing pontoons */
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx * 178, -38); ctx.lineTo(sx * 186, 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 206, -40); ctx.lineTo(sx * 196, 26); ctx.stroke();
    ctx.fillStyle = PAL.hullTeal;
    ctx.beginPath(); ctx.ellipse(sx * 191, 40, 15, 34, sx * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.wingRed;
    ctx.beginPath(); ctx.ellipse(sx * 191, 14, 13, 10, sx * 0.1, 0, Math.PI * 2); ctx.fill();
  }
  /* navigation lights: red port, green starboard, blinking */
  const blink = (t % 1.2) < 0.75;
  ctx.fillStyle = blink ? '#ff2e22' : '#7a1610';
  ctx.beginPath(); ctx.arc(-250, -50, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? '#22e06a' : '#0f5c2e';
  ctx.beginPath(); ctx.arc(250, -50, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 86, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (plane.alt < 14 && plane.speedKmh > 70) { /* spray off the step */
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 26; i++) {
      const px = cx + (hash2d(i, Math.floor(t * 9), 5) - 0.5) * 190;
      const py = cy + 92 + hash2d(i, Math.floor(t * 9), 9) * 42;
      ctx.beginPath(); ctx.arc(px, py, 2 + hash2d(i, 3, 3) * 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWeather(ctx, G, t) {
  const storm = G.storm;
  if (!storm) return;
  if (storm.fog > 0.05) {
    const fog = ctx.createLinearGradient(0, 120, 0, 640);
    fog.addColorStop(0, 'rgba(226,238,240,' + (storm.fog * 0.55) + ')');
    fog.addColorStop(0.55, 'rgba(226,238,240,' + (storm.fog * 0.34) + ')');
    fog.addColorStop(1, 'rgba(226,238,240,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, CFG.W, CFG.H);
  }
  if (storm.rain > 0.03) {
    ctx.strokeStyle = 'rgba(210,235,250,0.75)'; ctx.lineWidth = 2;
    const count = Math.floor(190 * storm.rain);
    const slant = 26 + storm.windKmh * 0.7;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const speed = 620 + hash2d(i, 31, 1936) * 420;
      const x = (hash2d(i, 37, 1936) * 1500 + t * slant * 3) % 1500 - 110;
      const y = (hash2d(i, 41, 1936) * 760 + t * speed) % 760 - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - slant * 0.42, y + 30);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(28,52,66,' + (storm.rain * 0.16) + ')';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }
  if (G.lightningFlash > 0) {
    ctx.fillStyle = 'rgba(240,248,255,' + (G.lightningFlash * 0.55) + ')';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    if (G.lightningBolt) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.beginPath();
      let bx = G.lightningBolt.x, by = 30;
      ctx.moveTo(bx, by);
      const rng = makeSeededRng(G.lightningBolt.seed);
      while (by < 400) { bx += (rng() - 0.5) * 90; by += 42 + rng() * 40; ctx.lineTo(bx, by); }
      ctx.stroke();
    }
  }
}

function drawWorld(ctx, G, t) {
  ctx.save();
  ctx.translate(CFG.W / 2, 360);
  ctx.rotate(degToRad(-G.plane.rollDeg) * 0.30);
  ctx.translate(-CFG.W / 2, -360);
  drawSkyAndSea(ctx, G, t);
  const sorted = ISLANDS.slice().sort((a, b) =>
    distanceBetween(G.plane.x, G.plane.z, b.x, b.z) - distanceBetween(G.plane.x, G.plane.z, a.x, a.z));
  for (const island of sorted) drawIsland(ctx, G, island);
  drawVolcano(ctx, G, t);
  drawPerahu(ctx, G, t);
  const destStrip = STRIPS[stageOf(G.sortie, G.stage).to];
  drawWaterStrip(ctx, G, destStrip, t);
  drawRings(ctx, G, t);
  ctx.restore();
  drawFlyingBoat(ctx, G, t);
  drawWeather(ctx, G, t);
}
