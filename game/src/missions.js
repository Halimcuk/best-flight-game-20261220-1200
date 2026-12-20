'use strict';
/* BANDA NUTMEG RUN 1936 — missions.js
   Campaign data: 14 sorties x 2 island stages = 28 stages of named cargo
   between the 7 named Maluku islands, the 5 rotating storm fronts, the
   pool of 21 named refits offered 3 at a time in the hangar, and the 24
   named feats. People, patients and radio calls are written in so every
   briefing carries concrete names, weights and times. */

/* [from, via, to, cargoStage1, cargoStage2, person, kg, deadlineNote] */
const SORTIE_ROWS = [
  ['neira','ai','run','40 kg sun-dried nutmeg in 2 sacks','the Ai mail bag, 6 letters','Postmaster J. Latuconsina',40,'Run jetty before the 09:40 tide'],
  ['run','ai','neira','3 crates of mace, wax-sealed','a sewing machine for Widow Souisa','Widow Maria Souisa',58,'godown closes 16:00 sharp'],
  ['neira','rozengain','ai','clove seedlings in wet sacking','Dr. Tan the dentist and his chair','Dr. Tan Boen Hok, dentist',96,'Ai school bell at 11:15'],
  ['ai','neira','rozengain','copra samples for the grader','2 tins of quinine, keep dry','Nurse Siti Rahawarin',22,'Rozengain racks dry by noon'],
  ['rozengain','neira','saparua','the harbourmaster’s brass telescope','vaccine ampoules in an ice box','Dr. E. Pattinama',31,'ice lasts 5 hours, no more'],
  ['saparua','haruku','ambon','Saparua oranges, 5 baskets','the mission school harmonium reeds','Teacher Y. Manuhutu',47,'Ambon mail boat sails 17:30'],
  ['ambon','haruku','saparua','radio valves in cotton wool','a midwife and her black bag','Midwife Anna Latumahina',74,'twins expected before dark'],
  ['saparua','neira','ai','Fort Duurstede’s flag, repaired','lamp oil, 4 drums, lashed low','Keeper B. de Fretes',88,'Ai lighthouse lit by 18:05'],
  ['ai','run','neira','Run nutmeg, first picking','the 1667 treaty copy for the archive','Archivist P. van Dijk',36,'archive shutters at 15:45'],
  ['neira','rozengain','saparua','cloves, 60 kg, grade A','a pump impeller for the well','Mechanic R. Siahaya',112,'well crew waits at the strip'],
  ['saparua','haruku','ambon','dried fish and sago cakes','the dentist again, plus 12 molars to pull','Dr. Tan Boen Hok, dentist',92,'Ambon clinic list starts 08:00'],
  ['ambon','saparua','neira','payroll chest, sealed, 2 guards’ signatures','charts of the Banda Sea, rolled','Paymaster H. Wairata',64,'tower wants you home by 16:20'],
  ['neira','ai','rozengain','wedding kain and 2 brass gongs','the bride’s mother, seasick but brave','Mama Debora Soukotta',81,'wedding drums at 13:00'],
  ['rozengain','neira','ambon','the last nutmeg of the season, 80 kg','Capt. van der Berg’s own logbook','Capt. Willem van der Berg',80,'beat the 4.8 m swell home'],
];

const SORTIES = SORTIE_ROWS.map((row, i) => ({
  n: i + 1,
  stormIndex: i % CFG.STORM_FRONTS,
  person: row[5], cargoKg: row[6], deadline: row[7],
  stages: [
    { from: row[0], to: row[1], cargo: row[3] },
    { from: row[1], to: row[2], cargo: row[4] },
  ],
}));
const stageOf = (sortieN, stageN) => SORTIES[sortieN - 1].stages[stageN - 1];

/* The 5 storm fronts, rotating one per sortie. Effects are real:
   crosswind pushes the hull, rain and fog cut visibility, lightning
   shakes the airframe, big swell makes the strip pitch. */
const STORM_FRONTS = [
  { id: 'crosswind', name: 'Crosswind Front', windFromDeg: 118, windKmh: 34, rain: 0, fog: 0.08,
    lightning: 0, swellAddM: 0.25, visM: 9000, warn: 'CROSSWIND 34 KM/H FROM 118° — CRAB INTO IT' },
  { id: 'squall', name: 'Squall Line', windFromDeg: 205, windKmh: 46, rain: 1, fog: 0.3,
    lightning: 0.25, swellAddM: 0.5, visM: 4200, warn: 'SQUALL LINE — RAIN, GUSTS 46 KM/H, HOLD HER STEADY' },
  { id: 'fog', name: 'Sea Fog Bank', windFromDeg: 80, windKmh: 14, rain: 0.15, fog: 0.85,
    lightning: 0, swellAddM: 0.15, visM: 1800, warn: 'SEA FOG — RINGS AND STRIP FLAGS ONLY, TRUST THE COMPASS' },
  { id: 'thunder', name: 'Thunder Cell', windFromDeg: 260, windKmh: 52, rain: 0.8, fog: 0.35,
    lightning: 1, swellAddM: 0.65, visM: 3600, warn: 'THUNDER CELL OVER THE STRIP — LIGHTNING, SEVERE GUSTS' },
  { id: 'swell', name: 'Great Swell', windFromDeg: 160, windKmh: 28, rain: 0.25, fog: 0.12,
    lightning: 0.1, swellAddM: 1.05, visM: 7000, warn: 'GREAT SWELL — THE STRIP IS PITCHING, LAND ON THE CREST' },
];
const stormForSortie = sortieN => STORM_FRONTS[SORTIES[sortieN - 1].stormIndex];

/* 21 refits. stat/delta are applied for real in flight.js/main.js:
   fuel tank %, hull %, engine %, lift %, drag %, storm %, cargo %,
   ring score %, swell delay m, repair %, gauge accuracy %. */
const REFITS = [
  ['extra-tank','Extra Tank, 90 Litres','A riveted tank behind the mail bags. +22% fuel capacity.','fuel',22],
  ['steel-pontoons','Steel Pontoons','Welded step and thicker skin. +18% hull, kinder water landings.','hull',18],
  ['carb-filter','Carburettor Filters','Felt filters against salt spray. +8% engine power.','engine',8],
  ['big-prop','Larger Propellers','Two-blade 2.6 m props, pitched fine. +7% climb and thrust.','engine',7],
  ['wing-slats','Leading-Edge Slats','Slats drop the stall. +14% lift at low speed.','lift',14],
  ['streamline','Streamlined Struts','Teardrop fairings on every strut. −10% drag.','drag',-10],
  ['storm-shutters','Storm Shutters','Canvas shutters for the cargo hatch. +20% storm resistance.','storm',20],
  ['cargo-nets','Cargo Nets and Padding','Nutmeg rides like eggs. +25% cargo protection.','cargo',25],
  ['ring-chart','Ring Chart, Hand-Drawn','Old Latuconsina’s chart of every ring. +30% ring score.','ring',30],
  ['swell-anchor','Swell Anchor Crew','Extra hands at Neira hold the swell back. −0.35 m swell.','swell',-0.35],
  ['patch-crew','Patch Crew Overnight','Doped linen and spruce splices. Repair 35% hull now.','repair',35],
  ['compass-card','New Compass Card','A card that does not stick at 118°. +15% gauge accuracy.','gauge',15],
  ['twin-mags','Twin Magnetos','Both engines start first swing. +6% engine, steadier RPM.','engine',6],
  ['light-hull','Lightened Hull','Godown benches out, wicker in. −8% drag, +6% lift.','drag',-8],
  ['ice-box','Insulated Ice Box','Vaccine and quinine stay cold. +20% cargo protection.','cargo',20],
  ['spare-float','Spare Float and Pump','A punctured pontoon is no longer the end. +14% hull.','hull',14],
  ['rain-hood','Rain Hood for the Cockpit','You can see the strip in a squall. +16% storm resistance.','storm',16],
  ['fuel-polish','Polished Fuel Lines','No more vapour lock at noon. +12% fuel capacity.','fuel',12],
  ['trim-tabs','Trim Tabs, Properly Rigged','Hands-off cruise at 168 km/h. +10% lift.','lift',10],
  ['gold-leaf','Gold Leaf on the Ring Sight','The tower swears it helps. +20% ring score.','ring',20],
  ['tide-table','Tide Table, 1936 Edition','Land on the crest, every time. −0.25 m swell.','swell',-0.25],
].map(r => ({ id: r[0], name: r[1], desc: r[2], stat: r[3], delta: r[4] }));

/* 24 feats. metric/threshold are checked against live counters. */
const FEATS = [
  ['first-ring','First Gold Ring','Thread your first golden ring.','rings',1],
  ['ring-ten','Ten Rings','Thread 10 golden rings.','rings',10],
  ['ring-forty','Ring Runner','Thread 40 golden rings.','rings',40],
  ['ring-all','Every Ring in the Banda Sea','Thread 100 golden rings.','rings',100],
  ['first-landing','First Water Landing','Put her down on a flagged strip.','landings',1],
  ['smooth-five','Feather Touch x5','5 smooth landings under 2 m/s sink.','smooth',5],
  ['smooth-fifteen','Greased It x15','15 smooth landings.','smooth',15],
  ['sortie-one','First Sortie Home','Finish sortie 1.','sorties',1],
  ['sortie-seven','Half the Season','Finish 7 sorties.','sorties',7],
  ['sortie-fourteen','The Whole Season','Finish all 14 sorties.','sorties',14],
  ['stage-ten','Ten Stages','Complete 10 island stages.','stages',10],
  ['stage-28','28 Stages','Complete all 28 island stages.','stages',28],
  ['storm-rider','Storm Rider','Land through 3 storm fronts.','stormLandings',3],
  ['thunder','Through the Thunder Cell','Land in a thunder cell.','thunderLandings',1],
  ['fog','Fog Navigator','Land out of the sea fog bank.','fogLandings',1],
  ['cargo-safe','Not a Nut Broken','Deliver 8 stages with cargo intact.','cargoIntact',8],
  ['dentist','The Dentist Delivered','Fly Dr. Tan to his patients twice.','dentistTrips',2],
  ['refit-one','First Refit','Choose your first hangar refit.','refits',1],
  ['refit-seven','Hangar Regular','Choose 7 refits.','refits',7],
  ['islands-seven','Seven Islands','Land on all 7 named islands.','islandsLanded',7],
  ['low-fuel','Running on Fumes','Land with under 12% fuel.','lowFuelLandings',1],
  ['score-10k','10,000 Points','Reach a score of 10,000.','score',10000],
  ['score-40k','40,000 Points','Reach a score of 40,000.','score',40000],
  ['swell-beater','Beat the 4.8','Win before the swell hits 4.8 m.','wins',1],
].map(f => ({ id: f[0], name: f[1], desc: f[2], metric: f[3], threshold: f[4] }));

const RADIO_LINES = [
  'Neira Tower: wind 118 at 18 knots, swell rising, the godown bell is rung for you.',
  'Neira Tower: Banda Api is smoking straight up this morning, no ash on the strip.',
  'Neira Tower: the perahu fleet is clear of your strip, flags are flying.',
  'Neira Tower: Dr. Tan sends word the Ai schoolchildren are already queuing.',
  'Neira Tower: swell gauge reads {SWELL} metres and climbing, do not dawdle.',
  'Neira Tower: Fort Belgica reports your rings are lit gold and true.',
  'Neira Tower: Widow Souisa has the sewing machine money counted twice.',
  'Neira Tower: rain on the south beach, your strip is still open, over.',
];
const radioLineFor = (sortieN, stageN, swellM) =>
  RADIO_LINES[(sortieN * 2 + stageN) % RADIO_LINES.length].replace('{SWELL}', fmt1(swellM));

/* Ring course for a stage: 4 gold rings on a gentle S between the two
   strips, altitudes 120–260 m, deterministic per sortie/stage. */
function ringCourseFor(sortieN, stageN) {
  const stage = stageOf(sortieN, stageN);
  const a = STRIPS[stage.from], b = STRIPS[stage.to];
  const rng = makeSeededRng(1936 + sortieN * 131 + stageN * 17);
  const rings = [];
  for (let i = 0; i < CFG.RINGS_PER_STAGE; i++) {
    const t = (i + 1) / (CFG.RINGS_PER_STAGE + 1);
    const sway = Math.sin(t * Math.PI * 1.6 + sortieN) * 520;
    const dx = b.cx - a.cx, dz = b.cz - a.cz;
    const len = Math.hypot(dx, dz) || 1;
    rings.push({
      x: lerpNum(a.cx, b.cx, t) + (-dz / len) * sway,
      z: lerpNum(a.cz, b.cz, t) + (dx / len) * sway,
      alt: 130 + rng() * 130, taken: false,
    });
  }
  return rings;
}
