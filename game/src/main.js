'use strict';
/* BANDA NUTMEG RUN 1936 — main.js
   Game loop and campaign state machine: title with the 7-island map,
   sortie briefings, flight through gold rings to flagged water strips,
   hangar refits (choose 1 of 3 from 21), 24 feats, the swell clock
   rising to 4.8 m, win after sortie 14, lose on swell or hull loss.
   Keyboard (WASD/arrows, Shift/Ctrl throttle) and mouse steer. */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function freshCounters() {
  return { rings: 0, landings: 0, smooth: 0, sorties: 0, stages: 0,
    stormLandings: 0, thunderLandings: 0, fogLandings: 0, cargoIntact: 0,
    dentistTrips: 0, refits: 0, lowFuelLandings: 0, wins: 0, crashes: 0 };
}
function newGame() {
  return {
    screen: 'title', paused: false, help: false,
    sortie: 1, stage: 1, score: 0, swell: CFG.SWELL_START_M, swellOffset: 0,
    storm: stormForSortie(1), plane: newPlane(-3450, 3450, 42), stats: newPlaneStats(),
    rings: ringCourseFor(1, 1), ringIndex: 0,
    stageTime: 0, campaignTime: 0, tNow: 0,
    radio: radioLineFor(1, 1, CFG.SWELL_START_M), radioTimer: 0,
    message: '', messageUntil: 0, featToast: '', featToastUntil: 0,
    counters: freshCounters(), islandsLanded: new Set(), featsUnlocked: new Set(),
    refitsTaken: [], refitChoices: [], resultLine: '', loseReason: '',
    lightningFlash: 0, lightningBolt: null, lightningTimer: 3,
    stallHornTimer: 0, buttons: [],
  };
}
let G = newGame();
const keysDown = new Set();
const mouse = { x: 640, y: 360, activeUntil: 0, inside: false };

function say(message, seconds) {
  G.message = message; G.messageUntil = G.tNow + (seconds || 2.6);
}
function metricValue(metric) {
  if (metric === 'score') return G.score;
  if (metric === 'islandsLanded') return G.islandsLanded.size;
  return G.counters[metric] || 0;
}
function checkFeats() {
  for (const feat of FEATS) {
    if (!G.featsUnlocked.has(feat.id) && metricValue(feat.metric) >= feat.threshold) {
      G.featsUnlocked.add(feat.id);
      G.score += 500;
      G.featToast = feat.name + '  (+500)';
      G.featToastUntil = G.tNow + 3.6;
      AudioEngine.radioBlip();
    }
  }
}
function updateSwell() {
  G.swell = swellHeightM(G.sortie, G.campaignTime) + G.swellOffset +
    (G.storm ? G.storm.swellAddM * 0.3 : 0);
  return G.swell;
}

function beginStage(sortieN, stageN, keepPlane) {
  G.sortie = sortieN; G.stage = stageN;
  G.storm = stormForSortie(sortieN);
  G.rings = ringCourseFor(sortieN, stageN);
  G.ringIndex = 0; G.stageTime = 0;
  const stage = stageOf(sortieN, stageN);
  const strip = STRIPS[stage.from];
  const first = G.rings[0];
  const heading = bearingBetween(strip.cx, strip.cz, first.x, first.z);
  const back = headingVector(wrapHeadingDeg(heading + 180));
  const fuel = keepPlane ? Math.max(G.plane.fuelPct, 30) : G.plane.fuelPct;
  const hull = G.plane.hullPct;
  G.plane = newPlane(strip.cx + back.x * 700, strip.cz + back.z * 700, heading);
  G.plane.fuelPct = fuel; G.plane.hullPct = hull; G.plane.cargoPct = 100;
  G.radio = radioLineFor(sortieN, stageN, updateSwell());
  G.radioTimer = 0;
  G.screen = 'fly'; G.paused = false;
  say('SORTIE ' + sortieN + ' · STAGE ' + stageN + ' — ' + islandById(stage.from).name +
      ' to ' + islandById(stage.to).name, 3.2);
  AudioEngine.radioBlip();
}
function showBriefing(resultLine) {
  G.resultLine = resultLine || '';
  G.storm = stormForSortie(G.sortie);
  G.screen = 'brief';
  updateSwell();
}
function offerRefits() {
  const choices = [];
  let idx = (G.sortie * 3) % REFITS.length;
  while (choices.length < 3) {
    const candidate = REFITS[idx % REFITS.length];
    if (!G.refitsTaken.includes(candidate.id) && !choices.includes(candidate)) choices.push(candidate);
    idx++;
    if (idx > REFITS.length * 3) break;
  }
  G.refitChoices = choices;
  G.screen = 'refit';
}
function chooseRefit(choiceIndex) {
  const refit = G.refitChoices[choiceIndex];
  if (!refit) return;
  G.refitsTaken.push(refit.id);
  G.counters.refits++;
  if (refit.stat === 'swell') G.swellOffset += refit.delta;
  else if (refit.stat === 'repair') G.plane.hullPct = Math.min(G.stats.hullCap, G.plane.hullPct + refit.delta);
  else applyRefitToStats(G.stats, refit);
  G.plane.fuelPct = Math.min(100, G.plane.fuelPct + 50); /* hangar refuel */
  G.plane.hullPct = Math.min(G.stats.hullCap, G.plane.hullPct + 12);
  G.sortie++;
  G.stage = 1;
  checkFeats();
  showBriefing(refit.name + ' fitted. Tanks topped up, hull patched. ' +
    'Swell now ' + fmt1(updateSwell()) + ' m of 4.8 m.');
}
function endCampaign(won, reason) {
  G.screen = won ? 'win' : 'lose';
  G.loseReason = reason || '';
  if (won) { G.counters.wins = 1; G.score += Math.round((CFG.SWELL_LIMIT_M - G.swell) * 4000); }
  checkFeats();
  if (won) AudioEngine.fanfare(); else AudioEngine.splash(true);
}
function crashStage(reason, hullDamage, cargoDamage) {
  G.counters.crashes++;
  G.plane.hullPct -= hullDamage;
  G.plane.cargoPct = Math.max(0, G.plane.cargoPct - cargoDamage * (1 - G.stats.cargoProtect));
  G.score = Math.max(0, G.score - 400);
  AudioEngine.splash(true);
  if (G.plane.hullPct <= 0) {
    endCampaign(false, 'The hull broke up on the swell. ' + reason);
    return;
  }
  const sortie = G.sortie, stage = G.stage;
  beginStage(sortie, stage, true);
  say('CRASH — ' + reason + ' Hull ' + fmtInt(G.plane.hullPct) + '%. Fly the stage again.', 4);
}
function completeStage(verdict) {
  const stage = stageOf(G.sortie, G.stage);
  const sortie = SORTIES[G.sortie - 1];
  const timeBonus = Math.max(0, Math.round(650 - G.stageTime * 6));
  const gained = landingScore(verdict, G.plane.cargoPct) + timeBonus;
  G.score += gained;
  G.counters.landings++; G.counters.stages++;
  if (verdict === 'smooth') G.counters.smooth++;
  if (G.storm && G.storm.windKmh >= 28) G.counters.stormLandings++;
  if (G.storm && G.storm.id === 'thunder') G.counters.thunderLandings++;
  if (G.storm && G.storm.id === 'fog') G.counters.fogLandings++;
  if (G.plane.cargoPct >= 95) G.counters.cargoIntact++;
  if (stage.cargo.toLowerCase().includes('dentist')) G.counters.dentistTrips++;
  if (G.plane.fuelPct < 12) G.counters.lowFuelLandings++;
  G.islandsLanded.add(stage.to);
  AudioEngine.splash(false);
  checkFeats();
  const line = (verdict === 'smooth' ? 'Feather landing' : verdict === 'firm' ? 'Firm landing' : 'Rough landing') +
    ' at ' + islandById(stage.to).name + '. +' + fmtInt(gained) + ' pts. ' +
    'Cargo ' + fmtInt(G.plane.cargoPct) + '% intact for ' + sortie.person + '.';
  if (G.stage === 1) {
    G.stage = 2;
    showBriefing(line);
  } else {
    G.counters.sorties = G.sortie;
    checkFeats();
    if (G.sortie >= CFG.SORTIES) {
      endCampaign(true, '');
      G.resultLine = line;
    } else {
      G.resultLine = line;
      offerRefits();
    }
  }
}

function readInput() {
  const has = (...codes) => codes.some(c => keysDown.has(c));
  return {
    pitchIn: (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0),
    rollIn: (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0),
    throttleIn: (has('ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd') ? 1 : 0) -
                (has('ControlLeft', 'ControlRight', 'Minus', 'NumpadSubtract') ? 1 : 0),
    mouseActive: mouse.inside && G.tNow < mouse.activeUntil,
    mouseDX: clampNum((mouse.x - 640) / 520, -1, 1),
    mouseDY: clampNum((mouse.y - 360) / 320, -1, 1),
    levelWings: has('Space'),
  };
}

function updateFlight(dt) {
  G.stageTime += dt; G.campaignTime += dt;
  const result = stepFlight(G.plane, G.stats, readInput(), G.storm, G.tNow, dt);
  updateSwell();
  if (G.swell >= CFG.SWELL_LIMIT_M) {
    endCampaign(false, 'The Banda Neira swell hit 4.8 m with sortie ' + G.sortie +
      ' still airborne. The godowns close, the season ends.');
    return;
  }
  if (result.turbulence > 0.55) {
    G.plane.cargoPct = Math.max(0, G.plane.cargoPct - dt * 1.5 * (1 - G.stats.cargoProtect));
  }
  if (G.plane.stall) {
    G.stallHornTimer -= dt;
    if (G.stallHornTimer <= 0) { AudioEngine.stallHorn(); G.stallHornTimer = 0.9; }
  }
  G.radioTimer += dt;
  if (G.radioTimer > 26) {
    G.radioTimer = 0;
    G.radio = RADIO_LINES[Math.floor(G.tNow / 26) % RADIO_LINES.length]
      .replace('{SWELL}', fmt1(G.swell));
    AudioEngine.radioBlip();
  }
  if (G.storm && G.storm.lightning > 0) {
    G.lightningTimer -= dt;
    if (G.lightningTimer <= 0) {
      G.lightningFlash = 0.9;
      G.lightningBolt = { x: 180 + Math.random() * 920, seed: Math.floor(Math.random() * 99999) };
      G.lightningTimer = 2.4 + Math.random() * 3.6 / G.storm.lightning;
      AudioEngine.thunder();
      if (Math.random() < 0.3) G.plane.hullPct -= 1.6 * (1 - G.stats.stormResist);
    }
  }
  G.lightningFlash = Math.max(0, G.lightningFlash - dt * 3.2);
  /* gold rings */
  if (G.ringIndex < G.rings.length) {
    const ring = G.rings[G.ringIndex];
    const d = distanceBetween(G.plane.x, G.plane.z, ring.x, ring.z);
    if (d < CFG.RING_RADIUS_M && Math.abs(G.plane.alt - ring.alt) < CFG.RING_RADIUS_M) {
      ring.taken = true; G.ringIndex++; G.counters.rings++;
      const pts = Math.round(CFG.RING_SCORE * G.stats.ringBonus);
      G.score += pts;
      say('GOLD RING ' + G.ringIndex + '/' + G.rings.length + '  +' + pts, 2.2);
      AudioEngine.ringChime();
      checkFeats();
    }
  }
  /* terrain */
  const ground = terrainHeightAt(G.plane.x, G.plane.z);
  if (ground > 4 && G.plane.alt <= ground + 3) {
    crashStage('You clipped the island at ' + fmtInt(G.plane.speedKmh) + ' km/h.', 30, 34);
    return;
  }
  /* water contact */
  if (G.plane.alt <= 2) {
    const stage = stageOf(G.sortie, G.stage);
    const strip = STRIPS[stage.to];
    const onStrip = onWaterStrip(G.plane.x, G.plane.z, strip);
    const verdict = judgeWaterContact(G.plane, onStrip, G.swell);
    if (verdict === 'crash-sea' || verdict === 'crash-strip') {
      crashStage(verdict === 'crash-sea' ? 'Hard arrival on open sea, off the strip.'
        : 'You drove her into the strip swell.', 30, 36);
    } else if (G.ringIndex < G.rings.length) {
      G.plane.alt = 46; G.plane.vyMs = 4; G.plane.pitchDeg = 8;
      G.plane.hullPct -= 4;
      say('TOO SOON — thread all ' + G.rings.length + ' gold rings first!', 3);
      AudioEngine.splash(false);
      if (G.plane.hullPct <= 0) endCampaign(false, 'The hull gave out bouncing off the sea.');
    } else if (!onStrip) {
      G.plane.alt = 46; G.plane.vyMs = 4; G.plane.pitchDeg = 8;
      G.plane.hullPct -= 6;
      say('That is open sea — land between the flags at ' + islandById(stage.to).name + '.', 3);
      AudioEngine.splash(false);
      if (G.plane.hullPct <= 0) endCampaign(false, 'The hull gave out bouncing off the sea.');
    } else {
      if (verdict === 'rough-strip') {
        G.plane.cargoPct = Math.max(0, G.plane.cargoPct - 12 * (1 - G.stats.cargoProtect));
        G.plane.hullPct -= 7;
      }
      completeStage(verdict);
    }
  }
}

/* ---------- screens ---------- */
function drawIslandMap(x, y, w, h, fromId, toId) {
  ctx.fillStyle = '#0d4d63'; panelBox(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = PAL.cardEdge; ctx.lineWidth = 2; panelBox(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(x + w * i / 6, y + 8); ctx.lineTo(x + w * i / 6, y + h - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8, y + h * i / 6); ctx.lineTo(x + w - 8, y + h * i / 6); ctx.stroke();
  }
  const px = isl => x + isl.mapX * w, py = isl => y + isl.mapY * h;
  if (fromId && toId) {
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(px(islandById(fromId)), py(islandById(fromId)));
    ctx.lineTo(px(islandById(toId)), py(islandById(toId))); ctx.stroke(); ctx.setLineDash([]);
  }
  /* Banda Api on the chart */
  const vx = x + 0.40 * w, vy = y + 0.72 * h;
  ctx.fillStyle = '#6d5f4c';
  ctx.beginPath(); ctx.moveTo(vx - 20, vy + 12); ctx.lineTo(vx, vy - 24); ctx.lineTo(vx + 20, vy + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(vx + 12, vy - 34, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'italic 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Banda Api', vx, vy + 30);
  for (const isl of ISLANDS) {
    const ix = px(isl), iy = py(isl), r = 13 + isl.r / 90;
    ctx.fillStyle = PAL.sand;
    ctx.beginPath(); ctx.ellipse(ix, iy, r * 1.25, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isl.id === toId ? PAL.gold : PAL.islandMid;
    ctx.beginPath(); ctx.ellipse(ix, iy - 3, r, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.islandDark;
    ctx.beginPath(); ctx.ellipse(ix - r * 0.3, iy - 6, r * 0.42, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,32,42,0.7)'; ctx.fillText(isl.name, ix + 1, iy + r + 17);
    ctx.fillStyle = '#ffffff'; ctx.fillText(isl.name, ix, iy + r + 16);
  }
  ctx.fillStyle = '#cfeef5'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('BANDA SEA · MALUKU · 1936', x + 16, y + 28);
  ctx.textAlign = 'right'; ctx.fillText('N ↑', x + w - 16, y + 28);
}
function button(x, y, w, h, label, action) {
  ctx.fillStyle = PAL.wingRed; panelBox(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#7e1f16'; ctx.lineWidth = 3; panelBox(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  G.buttons.push({ x, y, w, h, action });
}
function wrapText(text, x, y, maxWidth, lineHeight, align) {
  ctx.textAlign = align || 'left';
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy); line = word; cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

function drawTitle() {
  drawWorld(ctx, G, G.tNow);
  ctx.fillStyle = 'rgba(4,32,42,0.45)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.fillStyle = PAL.paper; panelBox(ctx, 36, 34, 600, 652, 18); ctx.fill();
  ctx.strokeStyle = PAL.cardEdge; ctx.lineWidth = 3; panelBox(ctx, 36, 34, 600, 652, 18); ctx.stroke();
  ctx.fillStyle = PAL.wingRed; ctx.textAlign = 'left';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('BANDA', 70, 108);
  ctx.fillText('NUTMEG RUN', 70, 164);
  ctx.fillStyle = PAL.ink; ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('1 9 3 6', 70, 208);
  ctx.font = 'italic 20px Georgia, serif';
  wrapText('Fly nutmeg, cloves and the dentist between 7 named Maluku islands ' +
    'before the Banda Neira swell hits 4.8 m.', 70, 246, 532, 27);
  const chips = [['14', 'SORTIES'], ['28', 'ISLAND STAGES'], ['5', 'STORM FRONTS'],
                 ['21', 'REFITS'], ['24', 'FEATS']];
  chips.forEach((chip, i) => {
    const cx = 70 + i * 108;
    ctx.fillStyle = '#0d4d63'; panelBox(ctx, cx, 322, 98, 76, 10); ctx.fill();
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 36px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(chip[0], cx + 49, 362);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(chip[1], cx + 49, 386);
  });
  ctx.fillStyle = PAL.ink; ctx.font = '18px Georgia, serif'; ctx.textAlign = 'left';
  wrapText(CFG.CAPTAIN + ' · twin-engine pontoon flying boat · thread 4 gold rings ' +
    'a stage, then land between the flags. WASD/arrows or mouse to steer, ' +
    'Shift/Ctrl throttle, H for help, M mute.', 70, 438, 532, 26);
  ctx.font = 'italic 17px Georgia, serif'; ctx.fillStyle = '#5a6a72';
  wrapText('Swell starts at 1.2 m and climbs every sortie. At 4.8 m the season ends — ' +
    'finish sortie 14 first.', 70, 528, 532, 24);
  button(70, 592, 300, 62, '▶  START THE SEASON', 'start');
  ctx.fillStyle = '#5a6a72'; ctx.font = '16px Georgia, serif';
  ctx.fillText('or press Enter', 404, 630);
  drawIslandMap(668, 34, 576, 652, null, null);
}
function drawBriefing() {
  drawWorld(ctx, G, G.tNow);
  ctx.fillStyle = 'rgba(4,32,42,0.5)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  const sortie = SORTIES[G.sortie - 1];
  const stage = stageOf(G.sortie, G.stage);
  ctx.fillStyle = PAL.paper; panelBox(ctx, 56, 44, 660, 632, 18); ctx.fill();
  ctx.strokeStyle = PAL.cardEdge; ctx.lineWidth = 3; panelBox(ctx, 56, 44, 660, 632, 18); ctx.stroke();
  ctx.fillStyle = PAL.wingRed; ctx.font = 'bold 40px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('SORTIE ' + G.sortie + ' / 14 · STAGE ' + G.stage + ' / 2', 92, 108);
  ctx.fillStyle = PAL.ink; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(islandById(stage.from).name + '  →  ' + islandById(stage.to).name, 92, 152);
  let y = 196;
  ctx.font = '20px Georgia, serif';
  if (G.resultLine) { ctx.fillStyle = '#2e6b3e'; y = wrapText('✓ ' + G.resultLine, 92, y, 588, 27) + 8; }
  ctx.fillStyle = PAL.ink;
  y = wrapText('Cargo: ' + stage.cargo + ' (' + sortie.cargoKg + ' kg all up).', 92, y, 588, 28);
  y = wrapText('For: ' + sortie.person + '. ' + islandById(stage.to).note + '.', 92, y + 4, 588, 28);
  y = wrapText('Deadline: ' + sortie.deadline + '.', 92, y + 4, 588, 28);
  ctx.fillStyle = '#8c2b1f'; ctx.font = 'bold 21px Georgia, serif';
  y = wrapText('Front: ' + G.storm.name + ' — ' + G.storm.warn, 92, y + 10, 588, 28);
  ctx.fillStyle = PAL.ink; ctx.font = '20px Georgia, serif';
  y = wrapText('Swell gauge: ' + fmt1(G.swell) + ' m of 4.8 m · Fuel ' + fmtInt(G.plane.fuelPct) +
    '% · Hull ' + fmtInt(G.plane.hullPct) + '% · Score ' + fmtInt(G.score), 92, y + 8, 588, 28);
  y = wrapText('Thread 4 gold rings, then land slow and flat between the flags. ' +
    'Stall is ' + fmtInt(stallSpeedKmh(G.stats)) + ' km/h — keep her above it.', 92, y + 4, 588, 28);
  button(92, 592, 320, 62, '✈  TAKE OFF (Enter)', 'takeoff');
  drawIslandMap(748, 44, 476, 632, stage.from, stage.to);
}
function drawRefit() {
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, '#274b5c'); grad.addColorStop(0.6, '#17333f'); grad.addColorStop(1, '#0d222c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.strokeStyle = 'rgba(255,214,120,0.35)'; ctx.lineWidth = 6; /* hangar arch */
  ctx.beginPath(); ctx.arc(640, 470, 560, Math.PI, 0); ctx.stroke();
  ctx.beginPath(); ctx.arc(640, 470, 470, Math.PI, 0); ctx.stroke();
  for (let i = 0; i < 7; i++) { /* hanging lamps */
    const lx = 180 + i * 154;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, 54); ctx.stroke();
    ctx.fillStyle = '#ffd678';
    ctx.beginPath(); ctx.arc(lx, 64, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,120,0.16)';
    ctx.beginPath(); ctx.arc(lx, 64, 34, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); /* the boat in the hangar, small behind the title */
  ctx.translate(640, 128); ctx.scale(0.5, 0.5); ctx.translate(-640, -468);
  const savedRoll = G.plane.rollDeg, savedPitch = G.plane.pitchDeg;
  G.plane.rollDeg = 0; G.plane.pitchDeg = 0;
  drawFlyingBoat(ctx, G, G.tNow);
  G.plane.rollDeg = savedRoll; G.plane.pitchDeg = savedPitch;
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 42px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('HANGAR REFIT — SORTIE ' + G.sortie + ' DONE', 640, 216);
  ctx.font = 'italic 19px Georgia, serif'; ctx.fillStyle = '#cfeef5';
  ctx.fillText(G.resultLine || 'Choose 1 of 3 refits from the pool of 21. Keys 1, 2, 3 or click.', 640, 248);
  G.refitChoices.forEach((refit, i) => {
    const x = 64 + i * 400, y = 272, w = 368, h = 196;
    ctx.fillStyle = PAL.paper; panelBox(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = PAL.cardEdge; ctx.lineWidth = 3; panelBox(ctx, x, y, w, h, 14); ctx.stroke();
    ctx.fillStyle = PAL.wingRed; ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText((i + 1) + '.', x + 22, y + 44);
    ctx.fillStyle = PAL.ink; ctx.font = 'bold 25px Georgia, serif';
    wrapText(refit.name, x + 62, y + 44, w - 84, 30);
    ctx.font = '19px Georgia, serif'; ctx.fillStyle = '#43545e';
    wrapText(refit.desc, x + 22, y + 122, w - 44, 26);
    ctx.fillStyle = '#2e6b3e'; ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('STAT: ' + refit.stat.toUpperCase() + ' ' +
      (refit.delta > 0 ? '+' : '') + refit.delta, x + 22, y + h - 20);
    G.buttons.push({ x, y, w, h, action: 'refit' + i });
  });
  /* stats + feats strip */
  ctx.fillStyle = 'rgba(4,32,42,0.72)'; panelBox(ctx, 64, 492, 1152, 196, 14); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; panelBox(ctx, 64, 492, 1152, 196, 14); ctx.stroke();
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('FLYING BOAT', 92, 528);
  ctx.fillStyle = '#ffffff'; ctx.font = '18px Georgia, serif';
  const statLines = [
    'Fuel tank ' + fmtInt(G.stats.fuelCap) + '% · now ' + fmtInt(G.plane.fuelPct) + '%',
    'Hull ' + fmtInt(G.plane.hullPct) + ' / ' + fmtInt(G.stats.hullCap) + '%',
    'Engine x' + G.stats.engine.toFixed(2) + ' · Lift x' + G.stats.lift.toFixed(2) +
      ' · Drag x' + G.stats.drag.toFixed(2),
    'Storm resist ' + fmtInt(G.stats.stormResist * 100) + '% · Cargo guard ' +
      fmtInt(G.stats.cargoProtect * 100) + '%',
    'Ring score x' + G.stats.ringBonus.toFixed(2) + ' · Swell ' + fmt1(G.swell) + ' / 4.8 m',
    'Refits fitted ' + G.refitsTaken.length + ' / 21 · Score ' + fmtInt(G.score),
  ];
  statLines.forEach((line, i) => ctx.fillText(line, 92, 558 + i * 24));
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('FEATS ' + G.featsUnlocked.size + ' / 24', 560, 528);
  ctx.font = '15px Georgia, serif';
  FEATS.forEach((feat, i) => {
    const col = Math.floor(i / 8), row = i % 8;
    const fx = 560 + col * 218, fy = 556 + row * 17;
    const done = G.featsUnlocked.has(feat.id);
    ctx.fillStyle = done ? PAL.gold : '#7d97a3';
    ctx.fillText((done ? '★ ' : '☆ ') + feat.name, fx, fy);
  });
}
function drawEndScreen(won) {
  drawWorld(ctx, G, G.tNow);
  ctx.fillStyle = 'rgba(4,32,42,0.55)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.fillStyle = PAL.paper; panelBox(ctx, 240, 90, 800, 540, 18); ctx.fill();
  ctx.strokeStyle = PAL.cardEdge; ctx.lineWidth = 3; panelBox(ctx, 240, 90, 800, 540, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#2e6b3e' : PAL.wingRed;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'SEASON COMPLETE!' : 'SEASON LOST', 640, 172);
  ctx.fillStyle = PAL.ink; ctx.font = '21px Georgia, serif';
  let y = 222;
  y = wrapText(won
    ? 'All 14 sorties flown, 28 island stages landed. The last nutmeg is in the ' +
      'Ambon godown and the swell is still only ' + fmt1(G.swell) + ' m. ' +
      'Dr. Tan has pulled his last molar of the season.'
    : G.loseReason, 640, y, 700, 30, 'center') + 14;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('FINAL SCORE  ' + fmtInt(G.score), 640, y + 10);
  ctx.font = '20px Georgia, serif';
  const lines = [
    'Sorties ' + G.counters.sorties + '/14 · Stages ' + G.counters.stages + '/28 · Rings ' + G.counters.rings,
    'Landings ' + G.counters.landings + ' (' + G.counters.smooth + ' feather) · Crashes ' + G.counters.crashes,
    'Refits fitted ' + G.refitsTaken.length + '/21 · Feats ' + G.featsUnlocked.size + '/24',
    'Islands landed: ' + Array.from(G.islandsLanded).map(id => islandById(id).name).join(', '),
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, y + 56 + i * 32));
  button(470, 540, 340, 60, '↻  FLY A NEW SEASON', 'restart');
}
function drawPauseHelp() {
  ctx.fillStyle = 'rgba(4,32,42,0.66)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.fillStyle = PAL.paper; panelBox(ctx, 340, 70, 600, 580, 18); ctx.fill();
  ctx.strokeStyle = PAL.cardEdge; ctx.lineWidth = 3; panelBox(ctx, 340, 70, 600, 580, 18); ctx.stroke();
  ctx.fillStyle = PAL.wingRed; ctx.font = 'bold 38px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(G.help ? 'CONTROLS' : 'PAUSED', 640, 132);
  ctx.font = '20px Georgia, serif'; ctx.textAlign = 'left';
  KEY_BINDINGS.forEach((bind, i) => {
    const y = 184 + i * 34;
    ctx.fillStyle = PAL.ink; ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(bind[0], 410, y);
    ctx.font = '20px Georgia, serif'; ctx.fillStyle = '#43545e';
    ctx.fillText(bind[1], 580, y);
  });
  ctx.fillStyle = '#5a6a72'; ctx.font = 'italic 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Thread the gold rings, land between the flags, beat the 4.8 m swell.', 640, 612);
  button(490, 626 - 44, 300, 52, 'RESUME', 'resume');
}

function draw() {
  G.buttons = [];
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'brief') drawBriefing();
  else if (G.screen === 'refit') drawRefit();
  else if (G.screen === 'win') drawEndScreen(true);
  else if (G.screen === 'lose') drawEndScreen(false);
  else { drawWorld(ctx, G, G.tNow); drawHud(ctx, G, G.tNow); }
  if ((G.paused || G.help) && G.screen === 'fly') drawPauseHelp();
}

/* ---------- input ---------- */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CFG.W, window.innerHeight / CFG.H);
  canvas.style.width = Math.floor(CFG.W * scale) + 'px';
  canvas.style.height = Math.floor(CFG.H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * CFG.W / rect.width,
           y: (event.clientY - rect.top) * CFG.H / rect.height };
}
canvas.addEventListener('mousemove', event => {
  const pt = canvasPoint(event);
  mouse.x = pt.x; mouse.y = pt.y; mouse.inside = true;
  mouse.activeUntil = G.tNow + 4;
});
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
canvas.addEventListener('mousedown', event => {
  AudioEngine.start();
  const pt = canvasPoint(event);
  for (const b of G.buttons) {
    if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
      handleAction(b.action);
      return;
    }
  }
});
function handleAction(action) {
  if (action === 'start') { G.sortie = 1; G.stage = 1; showBriefing(''); }
  else if (action === 'takeoff') beginStage(G.sortie, G.stage, false);
  else if (action.startsWith('refit')) chooseRefit(parseInt(action.slice(5), 10));
  else if (action === 'restart') { G = newGame(); }
  else if (action === 'resume') { G.paused = false; G.help = false; }
}
window.addEventListener('keydown', event => {
  AudioEngine.start();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keysDown.add(event.code);
  if (event.repeat) return;
  if (event.code === 'KeyM') { say(AudioEngine.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.6); return; }
  if (event.code === 'KeyH' && G.screen === 'fly') { G.help = !G.help; return; }
  if ((event.code === 'KeyP' || event.code === 'Escape') && G.screen === 'fly') {
    G.paused = !G.paused; G.help = false; return;
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    if (G.screen === 'title') handleAction('start');
    else if (G.screen === 'brief') handleAction('takeoff');
    else if (G.screen === 'win' || G.screen === 'lose') handleAction('restart');
  }
  if (G.screen === 'refit' && ['Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
    chooseRefit(parseInt(event.code.slice(5), 10) - 1);
  }
});
window.addEventListener('keyup', event => keysDown.delete(event.code));

/* ---------- loop ---------- */
stageScreenshot(G);
let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (!SHOT_MODE) {
    G.tNow += dt;
    if (G.screen === 'fly' && !G.paused && !G.help) updateFlight(dt);
    AudioEngine.updateFlightSound(G.plane.throttle, G.plane.speedKmh,
      G.screen === 'fly' && !G.paused);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
