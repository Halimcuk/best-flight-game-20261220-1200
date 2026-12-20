'use strict';
/* BANDA NUTMEG RUN 1936 — hud.js
   Lit instrument panel along the bottom (altimeter, airspeed, rotating
   compass card, fuel gauge, twin RPM dials, swell gauge creeping toward
   the red 4.8 m line) plus the big readable HUD: ALT m, SPD km/h, HDG°,
   fuel %, cargo %, sortie/stage, score, target arrow, radio line and
   warnings. Drawn every frame over render.js's chase view. */

function panelBox(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
function gaugeDial(ctx, cx, cy, r, label, valueText, frac, redFrom) {
  ctx.fillStyle = '#0a1a22';
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.gaugeFace;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PAL.gaugeInk; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = degToRad(135 + i * 27);
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  if (redFrom !== undefined && redFrom !== null) {
    ctx.strokeStyle = PAL.warn; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, degToRad(135 + redFrom * 270), degToRad(135 + 270));
    ctx.stroke();
  }
  const na = degToRad(135 + clampNum(frac, 0, 1) * 270);
  ctx.strokeStyle = PAL.needle; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - Math.cos(na) * r * 0.18, cy - Math.sin(na) * r * 0.18);
  ctx.lineTo(cx + Math.cos(na) * r * 0.8, cy + Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.fillStyle = PAL.gaugeInk;
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r * 0.52);
  ctx.fillStyle = '#d9e6ea';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(valueText, cx, cy + r + 22);
}
function compassDial(ctx, cx, cy, r, headingDeg) {
  ctx.fillStyle = '#0a1a22';
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.gaugeFace;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const a = degToRad(i * 45 - headingDeg - 90);
    ctx.fillStyle = i === 0 ? PAL.warn : PAL.gaugeInk;
    ctx.font = 'bold ' + (i % 2 === 0 ? 19 : 13) + 'px Georgia, serif';
    ctx.fillText(points[i], cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAL.needle; /* lubber line */
  ctx.beginPath(); ctx.moveTo(cx - 7, cy - r - 2); ctx.lineTo(cx + 7, cy - r - 2);
  ctx.lineTo(cx, cy - r + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9e6ea';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(pad2(Math.round(wrapHeadingDeg(headingDeg))) + '°', cx, cy + r + 22);
}

function drawInstrumentPanel(ctx, G) {
  const p = G.plane;
  ctx.fillStyle = PAL.panel;
  ctx.fillRect(0, 588, CFG.W, 132);
  ctx.fillStyle = PAL.panelEdge; ctx.fillRect(0, 588, CFG.W, 4);
  ctx.fillStyle = 'rgba(255,214,120,0.14)'; ctx.fillRect(0, 592, CFG.W, 3);
  const cy = 646, r = 40;
  gaugeDial(ctx, 78, cy, r, 'ALT m', fmtInt(p.alt) + ' m', p.alt / CFG.CEILING_M, null);
  gaugeDial(ctx, 196, cy, r, 'SPD', fmtInt(p.speedKmh) + ' km/h', p.speedKmh / 280, 0.88);
  compassDial(ctx, 314, cy, r, p.heading);
  gaugeDial(ctx, 432, cy, r, 'FUEL', fmtInt(p.fuelPct) + ' %', p.fuelPct / 100, null);
  if (p.fuelPct < 18 && Math.floor(G.tNow * 2) % 2 === 0) {
    ctx.fillStyle = PAL.warn; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', 432, 612);
  }
  gaugeDial(ctx, 536, cy, 32, 'RPM L', fmtInt(p.rpmL), p.rpmL / 2400, 0.92);
  gaugeDial(ctx, 628, cy, 32, 'RPM R', fmtInt(p.rpmR), p.rpmR / 2400, 0.92);
  gaugeDial(ctx, 736, cy, r, 'SWELL', fmt1(G.swell) + ' / 4.8 m', G.swell / CFG.SWELL_LIMIT_M, 0.85);
  /* throttle + hull + cargo bars */
  const bar = (x, y, w, label, frac, color) => {
    ctx.fillStyle = '#d9e6ea'; ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 6);
    ctx.fillStyle = '#0a1a22'; ctx.fillRect(x, y, w, 14);
    ctx.fillStyle = color; ctx.fillRect(x + 2, y + 2, (w - 4) * clampNum(frac, 0, 1), 10);
  };
  bar(824, 618, 180, 'THROTTLE ' + fmtInt(p.throttle * 100) + '%', p.throttle, PAL.amber);
  bar(824, 652, 180, 'HULL ' + fmtInt(p.hullPct) + '%', p.hullPct / 100, p.hullPct < 35 ? PAL.warn : PAL.ok);
  bar(824, 686, 180, 'CARGO ' + fmtInt(p.cargoPct) + '%', p.cargoPct / 100, PAL.gold);
  ctx.fillStyle = '#d9e6ea'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'left';
  const stage = stageOf(G.sortie, G.stage);
  ctx.fillText('SORTIE ' + G.sortie + '/14 · STAGE ' + G.stage + '/2', 1030, 624);
  ctx.fillText(islandById(stage.from).name + ' → ' + islandById(stage.to).name, 1030, 648);
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('SCORE ' + fmtInt(G.score), 1030, 680);
  ctx.fillStyle = '#9fc3cf'; ctx.font = '14px Georgia, serif';
  ctx.fillText(G.storm ? G.storm.name : 'Calm', 1030, 704);
}

function currentTarget(G) {
  if (G.ringIndex < G.rings.length) {
    const ring = G.rings[G.ringIndex];
    return { x: ring.x, z: ring.z, alt: ring.alt, label: 'RING ' + (G.ringIndex + 1) + ' / ' + G.rings.length };
  }
  const stage = stageOf(G.sortie, G.stage);
  const strip = STRIPS[stage.to];
  return { x: strip.cx, z: strip.cz, alt: 0, label: 'LAND AT ' + islandById(stage.to).name.toUpperCase() };
}

function drawTopHud(ctx, G, t) {
  const p = G.plane;
  ctx.fillStyle = PAL.hudShadow;
  panelBox(ctx, 14, 12, 560, 58, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('ALT ' + fmtInt(p.alt) + ' m   SPD ' + fmtInt(p.speedKmh) + ' km/h   HDG ' +
    pad2(Math.round(wrapHeadingDeg(p.heading))) + '°', 30, 50);
  ctx.fillStyle = PAL.hudShadow;
  panelBox(ctx, 872, 12, 394, 58, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('FUEL ' + fmtInt(p.fuelPct) + '% · CARGO ' + fmtInt(p.cargoPct) + '%', 1250, 38);
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('SORTIE ' + G.sortie + '/14 · STAGE ' + G.stage + '/2 · ' + fmtInt(G.score), 1250, 64);
  /* target arrow + distance */
  const target = currentTarget(G);
  const dist = distanceBetween(p.x, p.z, target.x, target.z);
  const rel = angleDeltaDeg(bearingBetween(p.x, p.z, target.x, target.z), p.heading);
  const ax = 640, ay = 66;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(degToRad(rel));
  ctx.fillStyle = PAL.gold; ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(15, 12); ctx.lineTo(0, 3); ctx.lineTo(-15, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(4,32,42,0.6)';
  panelBox(ctx, 512, 102, 256, 34, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(target.label + ' · ' + fmt1(dist / 1000) + ' km', 640, 126);
  /* radio line */
  ctx.fillStyle = 'rgba(4,32,42,0.55)';
  panelBox(ctx, 14, 540, 760, 34, 8); ctx.fill();
  ctx.fillStyle = '#cfeef5'; ctx.font = 'italic 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('📻 ' + G.radio, 28, 563);
  /* warnings */
  let warn = null;
  if (p.stall) warn = '⚠ STALL — NOSE DOWN, THROTTLE UP';
  else if (p.fuelPct <= 0) warn = '⚠ TANKS DRY — GLIDE FOR THE STRIP';
  else if (G.swell > 4.1) warn = '⚠ SWELL ' + fmt1(G.swell) + ' m — 4.8 m ENDS THE SEASON';
  else if (G.storm && G.stageTime < 6) warn = '⚠ ' + G.storm.warn;
  else if (terrainHeightAt(p.x, p.z) > p.alt - 45 && p.alt > 10) warn = '⚠ TERRAIN — CLIMB';
  if (warn && Math.floor(t * 2.4) % 2 === 0 || (warn && p.stall)) {
    ctx.fillStyle = 'rgba(140,18,12,0.88)';
    panelBox(ctx, 170, 146, 940, 44, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(warn, 640, 176);
  }
  if (G.message && G.tNow < G.messageUntil) {
    ctx.fillStyle = 'rgba(4,32,42,0.72)';
    panelBox(ctx, 410, 492, 460, 36, 10); ctx.fill();
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(G.message, 640, 517);
  }
  if (G.featToast && G.tNow < G.featToastUntil) {
    ctx.fillStyle = 'rgba(58,42,8,0.9)';
    panelBox(ctx, 890, 470, 376, 62, 10); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; panelBox(ctx, 890, 470, 376, 62, 10); ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('★ FEAT EARNED', 908, 494);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(G.featToast, 908, 520);
  }
}

function drawHud(ctx, G, t) {
  drawTopHud(ctx, G, t);
  drawInstrumentPanel(ctx, G);
}
