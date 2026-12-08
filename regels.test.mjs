// Controle van de telregels en het schema (padel-regels.js). Draait met: node --test regels.test.mjs structuur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

await import('./padel-regels.js');
const R = globalThis.PadelRegels;

const resultaat = (spelers, s1, s2, s3 = [0, 0]) => ({
  players: spelers, t1s1: s1[0], t2s1: s1[1], t1s2: s2[0], t2s2: s2[1], t1s3: s3[0], t2s3: s3[1]
});

test('de zes vaste spelers', () => {
  assert.deepEqual([...R.BASE_PLAYERS].sort(), ['Dennis', 'Marcel', 'Mark', 'Robert', 'Ronald', 'Sander']);
});

test('het schema heeft 6 weken en elke wedstrijd vier verschillende vaste spelers', () => {
  assert.equal(R.DEFAULT_TEMPLATE.length, 6);
  for (const week of R.DEFAULT_TEMPLATE) {
    for (const slot of ['dinsdag', 'donderdag']) {
      assert.equal(week[slot].length, 4);
      assert.equal(new Set(week[slot]).size, 4);
      for (const n of week[slot]) assert.ok(R.BASE_PLAYERS.includes(n), `${n} is geen vaste speler`);
    }
  }
});

test('in 6 weken speelt iedereen even vaak', () => {
  const tel = Object.fromEntries(R.BASE_PLAYERS.map(p => [p, 0]));
  for (const week of R.DEFAULT_TEMPLATE) for (const slot of ['dinsdag', 'donderdag']) for (const n of week[slot]) tel[n]++;
  assert.equal(new Set(Object.values(tel)).size, 1, JSON.stringify(tel));
});

test('week en cyclus kloppen, ook over de jaarwisseling (2026 heeft een week 53)', () => {
  const info = (y, m, d) => R.weekInfoVanDatum(y, m, d);
  assert.deepEqual(info(2026, 9, 21), { key: '2026_w39', weekNum: 39, cyclus: 0, templateIndex: 0 });
  assert.deepEqual(info(2026, 11, 2), { key: '2026_w45', weekNum: 45, cyclus: 1, templateIndex: 0 });
  assert.deepEqual(info(2026, 11, 5), { key: '2026_w45', weekNum: 45, cyclus: 1, templateIndex: 0 }); // donderdag, zelfde week
  assert.deepEqual(info(2026, 12, 13), { key: '2026_w50', weekNum: 50, cyclus: 1, templateIndex: 5 }); // zondag: nog cyclus 2
  assert.deepEqual(info(2026, 12, 14), { key: '2026_w51', weekNum: 51, cyclus: 2, templateIndex: 0 });
  assert.deepEqual(info(2026, 12, 28), { key: '2026_w53', weekNum: 53, cyclus: 2, templateIndex: 2 });
  assert.deepEqual(info(2027, 1, 4), { key: '2027_w1', weekNum: 1, cyclus: 2, templateIndex: 3 });
  assert.deepEqual(info(2027, 1, 24), { key: '2027_w3', weekNum: 3, cyclus: 2, templateIndex: 5 });
  assert.deepEqual(info(2027, 1, 25), { key: '2027_w4', weekNum: 4, cyclus: 3, templateIndex: 0 });
});

test('een wedstrijd-id wordt goed gelezen (met en zonder voorloopnul)', () => {
  assert.deepEqual(R.leesMatchId('2026_w45_dinsdag'), { slot: 'dinsdag', diffWeeks: 6, cyclus: 1, templateIndex: 0 });
  assert.deepEqual(R.leesMatchId('2026_w53_dinsdag'), { slot: 'dinsdag', diffWeeks: 14, cyclus: 2, templateIndex: 2 });
  assert.deepEqual(R.leesMatchId('2027_w1_donderdag'), R.leesMatchId('2027_w01_donderdag'));
  assert.equal(R.leesMatchId('rommel'), null);
});

test('telling: wedstrijd en games tellen alleen op de eigen plek (een invaller telt niet mee)', () => {
  const uitslagen = {
    '2026_w45_dinsdag': resultaat(['Sander', 'Dennis', 'Mark', 'Robert'], [6, 1], [6, 2], [2, 3]),
    // donderdag: Mark valt in voor Marcel en Dennis voor Ronald (standaard: Marcel, Ronald, Sander, Robert)
    '2026_w45_donderdag': resultaat(['Mark', 'Dennis', 'Sander', 'Robert'], [6, 4], [3, 6], [6, 2])
  };
  const t = R.berekenTellingen(uitslagen, 1);
  assert.deepEqual(t.gameCounts, { Marcel: 0, Mark: 6, Ronald: 0, Sander: 26, Dennis: 14, Robert: 18 });
  assert.deepEqual(t.matchCounts, { Marcel: 0, Mark: 1, Ronald: 0, Sander: 2, Dennis: 1, Robert: 2 });
});

test('telling: een invaller die geen vaste speler is, telt nergens mee', () => {
  const uitslagen = { '2026_w45_dinsdag': resultaat(['Sander', 'Dennis', 'Gast', 'Robert'], [6, 1], [6, 2]) };
  const t = R.berekenTellingen(uitslagen, 1);
  assert.equal(t.gameCounts.Gast, undefined);
  assert.equal(t.matchCounts.Gast, undefined);
  assert.equal(t.matchCounts.Sander, 1);
});

test('telling: uitslagen van een andere cyclus tellen niet mee', () => {
  const uitslagen = { '2026_w45_dinsdag': resultaat(['Sander', 'Dennis', 'Mark', 'Robert'], [6, 1], [6, 2]) };
  const t = R.berekenTellingen(uitslagen, 2);
  assert.equal(Object.values(t.gameCounts).reduce((a, b) => a + b, 0), 0);
});

test('cyclus compleet: pas als alle niet-afgelaste wedstrijden een uitslag hebben', () => {
  // cyclus 2 (index 1) loopt van week 45 t/m week 50 (2026): 12 wedstrijden
  const sleutels = ['2026_w45', '2026_w46', '2026_w47', '2026_w48', '2026_w49', '2026_w50'];
  const alles = {};
  for (const k of sleutels) for (const s of ['dinsdag', 'donderdag']) alles[`${k}_${s}`] = resultaat(['Sander', 'Dennis', 'Mark', 'Robert'], [6, 1], [6, 1]);
  assert.equal(R.isCyclusVolledigIngevuld(1, alles, {}), true);
  const mist = { ...alles }; delete mist['2026_w50_donderdag'];
  assert.equal(R.isCyclusVolledigIngevuld(1, mist, {}), false);
  assert.equal(R.isCyclusVolledigIngevuld(1, mist, { '2026_w50': { donderdag: { cancelled: true, players: [] } } }), true, 'afgelaste wedstrijd telt niet mee');
  assert.equal(R.isCyclusVolledigIngevuld(1, mist, {}, '2026_w50_donderdag'), true, 'de uitslag die net wordt opgeslagen telt mee');
  assert.equal(R.isCyclusVolledigIngevuld(1, {}, {}), false);
});

test('podium: gelijke stand deelt de plaats en zonder games is er geen podium', () => {
  const games = { Marcel: 10, Mark: 20, Ronald: 20, Sander: 5, Dennis: 5, Robert: 0 };
  const wedstr = { Marcel: 2, Mark: 3, Ronald: 3, Sander: 1, Dennis: 1, Robert: 0 };
  const p = R.bouwPodium(games, wedstr);
  assert.deepEqual(p.first.sort(), ['Mark', 'Ronald']);
  assert.deepEqual(p.second, ['Marcel']);
  assert.deepEqual(p.third.sort(), ['Dennis', 'Sander']);
  assert.equal(p.maxGames, 20);
  assert.match(p.regels[0], /1e plaats/);
  assert.equal(R.bouwPodium({}, {}), null);
});

test('de wachttijd voor het podium (30 minuten) en het vangnet (3 dagen)', () => {
  assert.equal(R.WACHTTIJD_MS, 30 * 60 * 1000);
  assert.equal(R.VANGNET_MS, 3 * 24 * 60 * 60 * 1000);
});

// ---------- Sinds 9.22: elke cyclus vanaf cyclus 3 een eigen schema uit een vaste reeks van 10 ----------
const SLOTS = ['dinsdag', 'donderdag'];
const paar = (a, b) => [a, b].sort().join(' en ');

test('reeks: elke cyclus haalt alle harde regels (8 keer, elke week, 4/4 dinsdag-donderdag, ook over de cyclusgrens)', () => {
  assert.equal(R.CYCLUS_REEKS.length, 10);
  R.CYCLUS_REEKS.forEach((cyclus, i) => {
    // de week ervoor: bij de eerste de laatste week van het oude schema (cyclus 2), anders de vorige uit de reeks
    const vorige = i === 0 ? R.DEFAULT_TEMPLATE[5] : R.CYCLUS_REEKS[i - 1][5];
    assert.deepEqual(R.controleerCyclus(cyclus, vorige), [], `reeks ${i + 1}`);
    // zelf nageteld (los van controleerCyclus): 6 weken, 12 momenten van 4, iedereen 8 keer en 4 keer op dinsdag
    assert.equal(cyclus.length, 6);
    const tel = {}, di = {};
    R.BASE_PLAYERS.forEach(p => { tel[p] = 0; di[p] = 0; });
    cyclus.forEach(w => {
      SLOTS.forEach(s => { assert.equal(new Set(w[s]).size, 4); w[s].forEach(p => { tel[p]++; if (s === 'dinsdag') di[p]++; }); });
      R.BASE_PLAYERS.forEach(p => assert.ok(w.dinsdag.includes(p) || w.donderdag.includes(p), `reeks ${i + 1}: ${p} speelt een week niet`));
    });
    R.BASE_PLAYERS.forEach(p => { assert.equal(tel[p], 8, `reeks ${i + 1}: ${p}`); assert.equal(di[p], 4, `reeks ${i + 1}: ${p} dinsdag`); });
  });
  // na de 10e begint de reeks opnieuw: ook die overgang klopt
  assert.deepEqual(R.controleerCyclus(R.CYCLUS_REEKS[0], R.CYCLUS_REEKS[9][5]), []);
  // de controle zelf keurt een fout schema af
  const fout = R.CYCLUS_REEKS[0].map(w => ({ dinsdag: w.dinsdag.slice(), donderdag: w.donderdag.slice() }));
  fout[0].dinsdag[0] = fout[0].donderdag.find(p => !fout[0].dinsdag.includes(p));
  assert.ok(R.controleerCyclus(fout).length > 0, 'een fout schema wordt niet goedgekeurd');
  assert.ok(R.controleerCyclus(R.CYCLUS_REEKS[0].slice(0, 5)).length > 0, '5 weken wordt niet goedgekeurd');
});

test('reeks: over 10 cycli is elk tweetal precies 16 keer partner en 32 keer tegenstander, en geen cyclus is gelijk', () => {
  const partner = {}, tegen = {};
  R.BASE_PLAYERS.forEach((a, i) => R.BASE_PLAYERS.slice(i + 1).forEach(b => { partner[paar(a, b)] = 0; tegen[paar(a, b)] = 0; }));
  R.CYCLUS_REEKS.forEach(c => c.forEach(w => SLOTS.forEach(s => {
    const x = w[s];
    partner[paar(x[0], x[1])]++; partner[paar(x[2], x[3])]++;
    x.slice(0, 2).forEach(a => x.slice(2).forEach(b => tegen[paar(a, b)]++));
  })));
  assert.deepEqual([...new Set(Object.values(partner))], [16], JSON.stringify(partner));
  assert.deepEqual([...new Set(Object.values(tegen))], [32], JSON.stringify(tegen));
  const vormen = [R.DEFAULT_TEMPLATE, ...R.CYCLUS_REEKS].map(c => JSON.stringify(c));
  assert.equal(new Set(vormen).size, vormen.length, 'twee cycli zijn hetzelfde');
});

test('welk schema: cyclus 1 en 2 het oude, vanaf cyclus 3 de reeks; doorschuiven verandert geen week', () => {
  assert.deepEqual(R.standaardWeek(1, 5), R.DEFAULT_TEMPLATE[5]);
  assert.deepEqual(R.standaardWeek(0, 0), R.SCHEMA_WEEK1_CYCLUS1);
  assert.deepEqual(R.standaardWeek(2, 0), R.CYCLUS_REEKS[0][0]);
  assert.deepEqual(R.standaardWeek(11, 5), R.CYCLUS_REEKS[9][5]);
  assert.deepEqual(R.standaardWeek(12, 0), R.CYCLUS_REEKS[0][0], 'na 10 cycli begint de reeks opnieuw');
  assert.deepEqual(R.standaardSpelers('2026_w50_dinsdag'), R.DEFAULT_TEMPLATE[5].dinsdag);
  assert.deepEqual(R.standaardSpelers('2026_w51_donderdag'), R.CYCLUS_REEKS[0][0].donderdag);
  // jaarwisseling: 2026 heeft een week 53, cyclus 3 loopt van week 51 t/m 2027 week 3
  assert.deepEqual(R.cyclusVanWeek('2026_w50'), { cyclus: 2, week: 6, cyclusIndex: 1, templateIndex: 5 });
  assert.deepEqual(R.cyclusVanWeek('2026_w51'), { cyclus: 3, week: 1, cyclusIndex: 2, templateIndex: 0 });
  assert.deepEqual(R.cyclusVanWeek('2026_w53'), { cyclus: 3, week: 3, cyclusIndex: 2, templateIndex: 2 });
  assert.deepEqual(R.cyclusVanWeek('2027_w1'), { cyclus: 3, week: 4, cyclusIndex: 2, templateIndex: 3 });
  assert.deepEqual(R.cyclusVanWeek('2027_w3'), { cyclus: 3, week: 6, cyclusIndex: 2, templateIndex: 5 });
  assert.deepEqual(R.cyclusVanWeek('2027_w4'), { cyclus: 4, week: 1, cyclusIndex: 3, templateIndex: 0 });
  assert.deepEqual(R.standaardSpelers('2027_w1_dinsdag'), R.standaardSpelers('2027_w01_dinsdag'));
  // doorschuiven: van week tot week (60 weken lang) blijven de 5 weken die in beeld blijven precies gelijk,
  // en elke nieuwe week heeft zijn eigen, vaste opstelling
  const weekSleutel = (n) => { const ms = R.REF_MONDAY_UTC + n * R.WEEK_MS; const d = new Date(ms); return R.weekInfoVanDatum(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).key; };
  const venster = (start) => Array.from({ length: 6 }, (_, i) => SLOTS.map(s => R.standaardSpelers(`${weekSleutel(start + i)}_${s}`).join(',')).join('|'));
  for (let start = 10; start < 70; start++) assert.deepEqual(venster(start).slice(1), venster(start + 1).slice(0, 5));
});

test('telling in cyclus 3 volgt het schema van cyclus 3 (een invaller telt niet mee)', () => {
  const w = R.CYCLUS_REEKS[0][0];
  const vreemde = R.BASE_PLAYERS.find(p => !w.dinsdag.includes(p));
  const invallers = [vreemde, w.dinsdag[1], w.dinsdag[2], w.dinsdag[3]];
  const uitslagen = {
    '2026_w51_dinsdag': resultaat(w.dinsdag, [6, 1], [6, 2]),
    '2026_w51_donderdag': resultaat(w.donderdag, [6, 3], [2, 6], [6, 4])
  };
  const t = R.berekenTellingen(uitslagen, 2);
  w.dinsdag.slice(0, 2).forEach(p => assert.ok(t.matchCounts[p] >= 1, `${p} telt mee in cyclus 3`));
  // dezelfde dinsdag, maar nu valt een vaste speler in die volgens cyclus 3 niet op dinsdag staat: die telt niet mee
  const t2 = R.berekenTellingen({ '2026_w51_dinsdag': resultaat(invallers, [6, 1], [6, 2]) }, 2);
  assert.equal(t2.matchCounts[vreemde], 0);
  assert.equal(t2.gameCounts[vreemde], 0);
  assert.equal(t2.matchCounts[w.dinsdag[1]], 1);
});
