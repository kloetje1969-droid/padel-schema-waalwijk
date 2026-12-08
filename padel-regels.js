/*
 * padel-regels.js — DE ENIGE PLEK voor het speelschema, de telregels en het podium.
 * Wordt gebruikt door de app (index.html) én door de server (lib/padel.js en api/kingkong-winnaar.js).
 * Past u hier iets aan, dan geldt het automatisch overal. Verhoog daarna APP_VERSION in index.html.
 * Dit bestand mag geen DOM, Firebase of andere afhankelijkheden gebruiken (alleen gewone JavaScript).
 */
(function (root) {
  'use strict';

  const BASE_PLAYERS = ['Marcel', 'Mark', 'Ronald', 'Sander', 'Dennis', 'Robert'];

  // Standaardschema: 6 weken per cyclus, elke cyclus begint opnieuw bij week 1
  const DEFAULT_TEMPLATE = [
    { dinsdag: ['Sander', 'Dennis', 'Mark', 'Robert'], donderdag: ['Marcel', 'Ronald', 'Sander', 'Robert'] },
    { dinsdag: ['Marcel', 'Mark', 'Ronald', 'Robert'], donderdag: ['Mark', 'Sander', 'Ronald', 'Dennis'] },
    { dinsdag: ['Marcel', 'Robert', 'Mark', 'Dennis'], donderdag: ['Marcel', 'Ronald', 'Sander', 'Robert'] },
    { dinsdag: ['Marcel', 'Sander', 'Mark', 'Dennis'], donderdag: ['Mark', 'Ronald', 'Dennis', 'Robert'] },
    { dinsdag: ['Marcel', 'Dennis', 'Ronald', 'Sander'], donderdag: ['Marcel', 'Sander', 'Mark', 'Robert'] },
    { dinsdag: ['Dennis', 'Robert', 'Sander', 'Ronald'], donderdag: ['Marcel', 'Dennis', 'Mark', 'Ronald'] }
  ];

  // Het schema van week 1 zoals dat in cyclus 1 is gespeeld (daarna is het standaardschema gewijzigd)
  const SCHEMA_WEEK1_CYCLUS1 = {
    dinsdag: ['Mark', 'Robert', 'Ronald', 'Sander'],
    donderdag: ['Sander', 'Robert', 'Marcel', 'Dennis']
  };

  // Sinds 9.22 (keuze van de eigenaar): vanaf cyclus 3 (index 2, maandag 14 december 2026) krijgt elke cyclus
  // een eigen schema uit deze vaste reeks van 10; na de 10e begint de reeks opnieuw. Cyclus 1 en 2 blijven het
  // oude standaardschema hierboven (zodat klassement en historie niet veranderen).
  // Harde regels per cyclus (controleerCyclus, bewaakt in regels.test.mjs): 6 weken, 12 speelmomenten met 4 verschillende
  // vaste spelers, iedereen precies 8 keer, elke week minstens 1 keer, 4 keer dinsdag en 4 keer donderdag, nooit 2 weken
  // achter elkaar dubbel (ook over de grens van een cyclus), nooit 2 keer dezelfde partner in een week, elk tweetal
  // 1 of 2 keer partner en 3 of 4 keer tegenstander, geen wedstrijd (zelfde teams) 2 keer in een cyclus.
  // Eerlijk over de hele reeks: elk tweetal precies 16 keer partner en precies 32 keer tegenstander.
  // Plek 1 en 2 = team 1, plek 3 en 4 = team 2. Pas deze reeks niet met de hand aan: dan kloppen de regels niet meer.
  const REEKS_START_CYCLUS = 2;
  const CYCLUS_REEKS = [
    [ // reeks 1
      { dinsdag: ['Dennis', 'Mark', 'Sander', 'Robert'], donderdag: ['Marcel', 'Robert', 'Ronald', 'Mark'] },
      { dinsdag: ['Ronald', 'Dennis', 'Marcel', 'Mark'], donderdag: ['Marcel', 'Dennis', 'Sander', 'Robert'] },
      { dinsdag: ['Dennis', 'Robert', 'Sander', 'Ronald'], donderdag: ['Robert', 'Mark', 'Ronald', 'Marcel'] },
      { dinsdag: ['Sander', 'Ronald', 'Mark', 'Marcel'], donderdag: ['Sander', 'Mark', 'Dennis', 'Robert'] },
      { dinsdag: ['Robert', 'Marcel', 'Mark', 'Dennis'], donderdag: ['Sander', 'Dennis', 'Ronald', 'Marcel'] },
      { dinsdag: ['Robert', 'Ronald', 'Marcel', 'Sander'], donderdag: ['Sander', 'Dennis', 'Mark', 'Ronald'] }
    ],
    [ // reeks 2
      { dinsdag: ['Marcel', 'Dennis', 'Ronald', 'Robert'], donderdag: ['Sander', 'Mark', 'Robert', 'Dennis'] },
      { dinsdag: ['Marcel', 'Sander', 'Mark', 'Robert'], donderdag: ['Ronald', 'Sander', 'Mark', 'Dennis'] },
      { dinsdag: ['Ronald', 'Dennis', 'Robert', 'Mark'], donderdag: ['Marcel', 'Sander', 'Robert', 'Ronald'] },
      { dinsdag: ['Sander', 'Mark', 'Dennis', 'Marcel'], donderdag: ['Dennis', 'Ronald', 'Robert', 'Marcel'] },
      { dinsdag: ['Sander', 'Robert', 'Ronald', 'Mark'], donderdag: ['Marcel', 'Ronald', 'Mark', 'Dennis'] },
      { dinsdag: ['Ronald', 'Marcel', 'Dennis', 'Sander'], donderdag: ['Mark', 'Marcel', 'Robert', 'Sander'] }
    ],
    [ // reeks 3
      { dinsdag: ['Marcel', 'Dennis', 'Mark', 'Robert'], donderdag: ['Dennis', 'Sander', 'Robert', 'Ronald'] },
      { dinsdag: ['Dennis', 'Robert', 'Sander', 'Ronald'], donderdag: ['Mark', 'Sander', 'Marcel', 'Ronald'] },
      { dinsdag: ['Mark', 'Sander', 'Marcel', 'Robert'], donderdag: ['Robert', 'Dennis', 'Ronald', 'Marcel'] },
      { dinsdag: ['Mark', 'Marcel', 'Ronald', 'Dennis'], donderdag: ['Dennis', 'Sander', 'Robert', 'Mark'] },
      { dinsdag: ['Dennis', 'Marcel', 'Sander', 'Ronald'], donderdag: ['Marcel', 'Mark', 'Ronald', 'Robert'] },
      { dinsdag: ['Sander', 'Robert', 'Ronald', 'Mark'], donderdag: ['Dennis', 'Mark', 'Marcel', 'Sander'] }
    ],
    [ // reeks 4
      { dinsdag: ['Sander', 'Dennis', 'Ronald', 'Mark'], donderdag: ['Ronald', 'Dennis', 'Marcel', 'Robert'] },
      { dinsdag: ['Robert', 'Sander', 'Mark', 'Marcel'], donderdag: ['Ronald', 'Robert', 'Dennis', 'Mark'] },
      { dinsdag: ['Marcel', 'Ronald', 'Dennis', 'Mark'], donderdag: ['Dennis', 'Marcel', 'Sander', 'Robert'] },
      { dinsdag: ['Marcel', 'Sander', 'Robert', 'Dennis'], donderdag: ['Ronald', 'Robert', 'Sander', 'Mark'] },
      { dinsdag: ['Ronald', 'Dennis', 'Mark', 'Robert'], donderdag: ['Marcel', 'Sander', 'Mark', 'Ronald'] },
      { dinsdag: ['Robert', 'Marcel', 'Ronald', 'Sander'], donderdag: ['Dennis', 'Marcel', 'Mark', 'Sander'] }
    ],
    [ // reeks 5
      { dinsdag: ['Robert', 'Dennis', 'Mark', 'Ronald'], donderdag: ['Sander', 'Ronald', 'Marcel', 'Robert'] },
      { dinsdag: ['Sander', 'Dennis', 'Mark', 'Marcel'], donderdag: ['Ronald', 'Dennis', 'Robert', 'Sander'] },
      { dinsdag: ['Ronald', 'Sander', 'Mark', 'Robert'], donderdag: ['Marcel', 'Dennis', 'Mark', 'Ronald'] },
      { dinsdag: ['Marcel', 'Ronald', 'Sander', 'Dennis'], donderdag: ['Marcel', 'Dennis', 'Mark', 'Robert'] },
      { dinsdag: ['Marcel', 'Mark', 'Robert', 'Ronald'], donderdag: ['Robert', 'Sander', 'Dennis', 'Mark'] },
      { dinsdag: ['Robert', 'Dennis', 'Marcel', 'Sander'], donderdag: ['Mark', 'Sander', 'Ronald', 'Marcel'] }
    ],
    [ // reeks 6
      { dinsdag: ['Marcel', 'Dennis', 'Mark', 'Robert'], donderdag: ['Mark', 'Sander', 'Robert', 'Ronald'] },
      { dinsdag: ['Mark', 'Ronald', 'Dennis', 'Robert'], donderdag: ['Dennis', 'Marcel', 'Sander', 'Ronald'] },
      { dinsdag: ['Sander', 'Ronald', 'Mark', 'Marcel'], donderdag: ['Mark', 'Dennis', 'Marcel', 'Robert'] },
      { dinsdag: ['Sander', 'Dennis', 'Ronald', 'Robert'], donderdag: ['Robert', 'Mark', 'Marcel', 'Sander'] },
      { dinsdag: ['Dennis', 'Mark', 'Marcel', 'Sander'], donderdag: ['Dennis', 'Ronald', 'Robert', 'Marcel'] },
      { dinsdag: ['Robert', 'Sander', 'Marcel', 'Ronald'], donderdag: ['Sander', 'Mark', 'Dennis', 'Ronald'] }
    ],
    [ // reeks 7
      { dinsdag: ['Dennis', 'Robert', 'Mark', 'Ronald'], donderdag: ['Robert', 'Sander', 'Marcel', 'Mark'] },
      { dinsdag: ['Dennis', 'Sander', 'Mark', 'Marcel'], donderdag: ['Robert', 'Ronald', 'Marcel', 'Dennis'] },
      { dinsdag: ['Marcel', 'Robert', 'Mark', 'Ronald'], donderdag: ['Ronald', 'Dennis', 'Robert', 'Sander'] },
      { dinsdag: ['Marcel', 'Sander', 'Dennis', 'Robert'], donderdag: ['Mark', 'Sander', 'Marcel', 'Ronald'] },
      { dinsdag: ['Robert', 'Mark', 'Ronald', 'Sander'], donderdag: ['Marcel', 'Ronald', 'Dennis', 'Mark'] },
      { dinsdag: ['Ronald', 'Dennis', 'Sander', 'Marcel'], donderdag: ['Mark', 'Robert', 'Dennis', 'Sander'] }
    ],
    [ // reeks 8
      { dinsdag: ['Mark', 'Ronald', 'Sander', 'Marcel'], donderdag: ['Dennis', 'Mark', 'Robert', 'Ronald'] },
      { dinsdag: ['Robert', 'Ronald', 'Marcel', 'Dennis'], donderdag: ['Mark', 'Sander', 'Marcel', 'Robert'] },
      { dinsdag: ['Dennis', 'Robert', 'Marcel', 'Mark'], donderdag: ['Mark', 'Sander', 'Dennis', 'Ronald'] },
      { dinsdag: ['Mark', 'Dennis', 'Sander', 'Marcel'], donderdag: ['Marcel', 'Ronald', 'Sander', 'Robert'] },
      { dinsdag: ['Dennis', 'Robert', 'Sander', 'Ronald'], donderdag: ['Mark', 'Marcel', 'Ronald', 'Dennis'] },
      { dinsdag: ['Sander', 'Ronald', 'Robert', 'Mark'], donderdag: ['Marcel', 'Robert', 'Dennis', 'Sander'] }
    ],
    [ // reeks 9
      { dinsdag: ['Dennis', 'Marcel', 'Sander', 'Ronald'], donderdag: ['Ronald', 'Robert', 'Mark', 'Marcel'] },
      { dinsdag: ['Ronald', 'Mark', 'Sander', 'Robert'], donderdag: ['Sander', 'Dennis', 'Robert', 'Marcel'] },
      { dinsdag: ['Dennis', 'Sander', 'Robert', 'Mark'], donderdag: ['Marcel', 'Dennis', 'Ronald', 'Mark'] },
      { dinsdag: ['Ronald', 'Marcel', 'Mark', 'Robert'], donderdag: ['Ronald', 'Dennis', 'Sander', 'Robert'] },
      { dinsdag: ['Sander', 'Marcel', 'Dennis', 'Ronald'], donderdag: ['Marcel', 'Robert', 'Mark', 'Sander'] },
      { dinsdag: ['Dennis', 'Robert', 'Marcel', 'Mark'], donderdag: ['Mark', 'Dennis', 'Ronald', 'Sander'] }
    ],
    [ // reeks 10
      { dinsdag: ['Marcel', 'Ronald', 'Robert', 'Sander'], donderdag: ['Dennis', 'Mark', 'Sander', 'Ronald'] },
      { dinsdag: ['Sander', 'Marcel', 'Mark', 'Ronald'], donderdag: ['Mark', 'Robert', 'Marcel', 'Dennis'] },
      { dinsdag: ['Robert', 'Ronald', 'Dennis', 'Mark'], donderdag: ['Sander', 'Dennis', 'Marcel', 'Robert'] },
      { dinsdag: ['Dennis', 'Sander', 'Mark', 'Marcel'], donderdag: ['Mark', 'Ronald', 'Robert', 'Marcel'] },
      { dinsdag: ['Dennis', 'Robert', 'Sander', 'Mark'], donderdag: ['Sander', 'Marcel', 'Ronald', 'Robert'] },
      { dinsdag: ['Dennis', 'Robert', 'Ronald', 'Marcel'], donderdag: ['Sander', 'Mark', 'Ronald', 'Dennis'] }
    ]
  ];

  // Start van cyclus 1: maandag 21 september 2026 (de enige plek waar deze datum staat)
  const REF_START = { jaar: 2026, maand: 9, dag: 21 };
  const REF_MONDAY_UTC = Date.UTC(REF_START.jaar, REF_START.maand - 1, REF_START.dag);
  const DAG_MS = 86400000;
  const WEEK_MS = 7 * DAG_MS;
  const WEKEN_PER_CYCLUS = 6;
  const WACHTTIJD_MS = 30 * 60 * 1000; // podium komt 30 minuten na de laatste uitslag
  const VANGNET_MS = 3 * DAG_MS;       // vangnet: 3 dagen na afloop van de cyclus

  // Maandag (UTC, middernacht) van ISO-week `week` in `year`
  function isoWeekMondayUtc(year, week) {
    const jan4 = Date.UTC(year, 0, 4);
    const dag = (new Date(jan4).getUTCDay() + 6) % 7;
    return jan4 - dag * DAG_MS + (week - 1) * WEEK_MS;
  }

  // Weeksleutel ('2026_w45'), weeknummer, cyclus en template-index voor een kalenderdatum (jaar, maand 1-12, dag)
  function weekInfoVanDatum(y, m, d) {
    const dagMs = Date.UTC(y, m - 1, d);
    const dagNr = new Date(dagMs).getUTCDay() || 7; // zondag = 7
    const maandag = dagMs - (dagNr - 1) * DAG_MS;
    const isoYear = new Date(maandag + 3 * DAG_MS).getUTCFullYear();
    const week1Maandag = isoWeekMondayUtc(isoYear, 1);
    const weekNum = Math.round((maandag - week1Maandag) / WEEK_MS) + 1;
    const diffWeeks = Math.round((maandag - REF_MONDAY_UTC) / WEEK_MS);
    return {
      key: `${isoYear}_w${weekNum}`,
      weekNum,
      cyclus: Math.floor(diffWeeks / WEKEN_PER_CYCLUS),
      templateIndex: ((diffWeeks % WEKEN_PER_CYCLUS) + WEKEN_PER_CYCLUS) % WEKEN_PER_CYCLUS
    };
  }

  // '2026_w45_dinsdag' -> in welke cyclus en welke week van de cyclus die wedstrijd valt
  function leesMatchId(matchId) {
    const parts = String(matchId).split('_');
    if (parts.length < 3) return null;
    const year = parseInt(parts[0], 10);
    const week = parseInt(parts[1].replace('w', ''), 10);
    const slot = parts[2];
    if (!Number.isFinite(year) || !Number.isFinite(week)) return null;

    const maandag = isoWeekMondayUtc(year, week);
    const diffWeeks = Math.round((maandag - REF_MONDAY_UTC) / WEEK_MS);
    return {
      slot,
      diffWeeks,
      cyclus: Math.floor(diffWeeks / WEKEN_PER_CYCLUS),
      templateIndex: ((diffWeeks % WEKEN_PER_CYCLUS) + WEKEN_PER_CYCLUS) % WEKEN_PER_CYCLUS
    };
  }

  // Einde van een cyclus (middernacht na de laatste dag) in ms
  function cyclusEindeMs(cyclusIndex) {
    return REF_MONDAY_UTC + (cyclusIndex + 1) * WEKEN_PER_CYCLUS * WEEK_MS;
  }

  // Welk schema (6 weken) hoort bij een cyclus (index: 0 = cyclus 1)?
  function cyclusSchema(cyclusIndex) {
    if (!Number.isFinite(cyclusIndex) || cyclusIndex < REEKS_START_CYCLUS) return DEFAULT_TEMPLATE;
    return CYCLUS_REEKS[(cyclusIndex - REEKS_START_CYCLUS) % CYCLUS_REEKS.length];
  }

  // De standaardopstelling van één week: { dinsdag: [4 namen], donderdag: [4 namen] } (kopieën)
  function standaardWeek(cyclusIndex, templateIndex) {
    let w = cyclusSchema(cyclusIndex)[templateIndex] || { dinsdag: [], donderdag: [] };
    if (cyclusIndex === 0 && templateIndex === 0) w = SCHEMA_WEEK1_CYCLUS1;
    return { dinsdag: w.dinsdag.slice(), donderdag: w.donderdag.slice() };
  }

  // De standaardopstelling van een wedstrijd ('2026_w51_dinsdag'), of [] als de sleutel niet klopt
  function standaardSpelers(matchId) {
    const m = leesMatchId(matchId);
    if (!m || (m.slot !== 'dinsdag' && m.slot !== 'donderdag')) return [];
    return standaardWeek(m.cyclus, m.templateIndex)[m.slot];
  }

  // Cyclusnummer (vanaf 1) en week binnen de cyclus (1 t/m 6) voor een weeksleutel als '2026_w51'
  function cyclusVanWeek(weekKey) {
    const m = leesMatchId(`${weekKey}_dinsdag`);
    if (!m) return null;
    return { cyclus: m.cyclus + 1, week: m.templateIndex + 1, cyclusIndex: m.cyclus, templateIndex: m.templateIndex };
  }

  // Controleert de harde regels van één cyclus (6 weken). Geeft een lijst met fouten; leeg = goed.
  // vorigeWeek: de laatste week van de cyclus ervoor (voor "niet 2 weken achter elkaar dubbel"), mag leeg zijn.
  function controleerCyclus(weken, vorigeWeek) {
    const fouten = [];
    if (!Array.isArray(weken) || weken.length !== WEKEN_PER_CYCLUS) return ['een cyclus moet 6 weken hebben'];
    const sleutel = (a, b) => [a, b].sort().join(' en ');
    const aantal = {}, dinsdag = {}, partner = {}, tegen = {}, wedstrijden = {};
    BASE_PLAYERS.forEach(p => { aantal[p] = 0; dinsdag[p] = 0; });
    BASE_PLAYERS.forEach((a, i) => BASE_PLAYERS.slice(i + 1).forEach(b => { partner[sleutel(a, b)] = 0; tegen[sleutel(a, b)] = 0; }));
    const dubbel = w => w.dinsdag.filter(p => w.donderdag.includes(p));
    let vorigeDubbel = vorigeWeek ? dubbel(vorigeWeek) : [];
    weken.forEach((w, wi) => {
      const weekPartners = [];
      ['dinsdag', 'donderdag'].forEach(slot => {
        const s = w && w[slot];
        if (!Array.isArray(s) || s.length !== 4 || new Set(s).size !== 4 || s.some(p => !BASE_PLAYERS.includes(p))) {
          fouten.push(`week ${wi + 1} ${slot}: geen 4 verschillende vaste spelers`);
          return;
        }
        s.forEach(p => { aantal[p]++; if (slot === 'dinsdag') dinsdag[p]++; });
        const t1 = sleutel(s[0], s[1]), t2 = sleutel(s[2], s[3]);
        partner[t1]++; partner[t2]++; weekPartners.push(t1, t2);
        s.slice(0, 2).forEach(x => s.slice(2).forEach(y => tegen[sleutel(x, y)]++));
        const wedstrijd = [t1, t2].sort().join(' tegen ');
        wedstrijden[wedstrijd] = (wedstrijden[wedstrijd] || 0) + 1;
      });
      if (fouten.length) return;
      BASE_PLAYERS.forEach(p => { if (!w.dinsdag.includes(p) && !w.donderdag.includes(p)) fouten.push(`week ${wi + 1}: ${p} speelt niet`); });
      if (new Set(weekPartners).size < weekPartners.length) fouten.push(`week ${wi + 1}: twee keer dezelfde partner`);
      const nu = dubbel(w);
      nu.filter(p => vorigeDubbel.includes(p)).forEach(p => fouten.push(`week ${wi + 1}: ${p} speelt 2 weken achter elkaar dubbel`));
      vorigeDubbel = nu;
    });
    if (fouten.length) return fouten;
    BASE_PLAYERS.forEach(p => {
      if (aantal[p] !== 8) fouten.push(`${p} speelt ${aantal[p]} keer in plaats van 8`);
      if (dinsdag[p] !== 4) fouten.push(`${p} speelt ${dinsdag[p]} keer op dinsdag in plaats van 4`);
    });
    Object.keys(partner).forEach(k => {
      if (partner[k] < 1 || partner[k] > 2) fouten.push(`${k} zijn ${partner[k]} keer partner (moet 1 of 2)`);
      if (tegen[k] < 3 || tegen[k] > 4) fouten.push(`${k} zijn ${tegen[k]} keer tegenstander (moet 3 of 4)`);
    });
    Object.keys(wedstrijden).forEach(k => { if (wedstrijden[k] > 1) fouten.push(`wedstrijd ${k} komt ${wedstrijden[k]} keer voor`); });
    return fouten;
  }

  // Games en wedstrijden per vaste speler in een cyclus (KingKong-klassement):
  //  - Invallers (niet in BASE_PLAYERS) tellen nergens mee.
  //  - Wedstrijd en games tellen alleen mee als de vaste speler op zijn eigen originele plek stond.
  //  - Een invaller (iemand die niet in de standaardopstelling van die wedstrijd staat) telt helemaal niet mee.
  function berekenTellingen(matchResults, cyclusIndex) {
    const gameCounts = {};
    const matchCounts = {};
    BASE_PLAYERS.forEach(p => { gameCounts[p] = 0; matchCounts[p] = 0; });

    for (const matchId in (matchResults || {})) {
      const m = leesMatchId(matchId);
      if (!m || m.cyclus !== cyclusIndex) continue;

      const res = matchResults[matchId];
      if (!res || !Array.isArray(res.players) || res.players.length !== 4) continue;

      const defaultSlotPlayers = standaardWeek(cyclusIndex, m.templateIndex)[m.slot] || [];

      const t1Games = (Number(res.t1s1) || 0) + (Number(res.t1s2) || 0) + (Number(res.t1s3) || 0);
      const t2Games = (Number(res.t2s1) || 0) + (Number(res.t2s2) || 0) + (Number(res.t2s3) || 0);

      const scores = [
        { player: res.players[0], games: t1Games },
        { player: res.players[1], games: t1Games },
        { player: res.players[2], games: t2Games },
        { player: res.players[3], games: t2Games }
      ];

      scores.forEach(item => {
        const p = item.player;
        if (!p || !BASE_PLAYERS.includes(p)) return;
        if (!defaultSlotPlayers.includes(p)) return; // invaller: de wedstrijd telt helemaal niet mee
        matchCounts[p] = (matchCounts[p] || 0) + 1;
        gameCounts[p] = (gameCounts[p] || 0) + item.games;
      });
    }
    return { gameCounts, matchCounts };
  }

  // Zijn alle (niet afgelaste) wedstrijden van de cyclus ingevuld?
  // extraMatchId: een wedstrijd die net wordt opgeslagen en als ingevuld telt
  function isCyclusVolledigIngevuld(cyclusIndex, matchResults, overrides, extraMatchId) {
    let totaal = 0;
    let ingevuld = 0;
    for (let w = 0; w < WEKEN_PER_CYCLUS; w++) {
      const maandag = new Date(REF_MONDAY_UTC + (cyclusIndex * WEKEN_PER_CYCLUS + w) * WEEK_MS);
      const key = weekInfoVanDatum(maandag.getUTCFullYear(), maandag.getUTCMonth() + 1, maandag.getUTCDate()).key;
      const weekOverride = (overrides && overrides[key]) || {};
      ['dinsdag', 'donderdag'].forEach(slot => {
        const raw = weekOverride[slot];
        const afgelast = raw === null || (raw !== undefined && typeof raw === 'object' && raw.cancelled === true);
        if (afgelast) return;
        totaal++;
        const id = `${key}_${slot}`;
        if ((matchResults && matchResults[id]) || id === extraMatchId) ingevuld++;
      });
    }
    return totaal > 0 && ingevuld >= totaal;
  }

  function bouwPodiumRijen(eerste, tweede, derde, gamesVan, wedstrijdenVan) {
    const rij = (medaille, plaats, naam) => ({
      links: `${medaille} ${plaats}e plaats: ${naam}`,
      rechts: `(${gamesVan(naam)} games, ${wedstrijdenVan(naam)} Wedstr)`
    });
    return [
      ...eerste.map(n => rij('🥇', 1, n)),
      ...tweede.map(n => rij('🥈', 2, n)),
      ...derde.map(n => rij('🥉', 3, n))
    ];
  }

  function bouwPodiumRegels(eerste, tweede, derde, gamesVan, wedstrijdenVan) {
    return bouwPodiumRijen(eerste, tweede, derde, gamesVan, wedstrijdenVan).map(r => `${r.links} ${r.rechts}`);
  }

  // Podium (goud/zilver/brons, bij gelijke stand delen spelers de plaats). null = nog geen games gespeeld.
  function bouwPodium(gameCounts, matchCounts) {
    const uniqueScoresDesc = [...new Set(BASE_PLAYERS.map(p => gameCounts[p] || 0))].sort((a, b) => b - a);
    const maxGames = uniqueScoresDesc[0] || 0;
    if (maxGames === 0) return null;

    const spelersMet = score => (score !== undefined ? BASE_PLAYERS.filter(p => (gameCounts[p] || 0) === score) : []);
    const first = spelersMet(uniqueScoresDesc[0]);
    const second = spelersMet(uniqueScoresDesc[1]);
    const third = spelersMet(uniqueScoresDesc[2]);

    const gamesVan = naam => gameCounts[naam] || 0;
    const wedstrijdenVan = naam => (matchCounts && matchCounts[naam]) || 0;
    return {
      maxGames, first, second, third,
      winnerText: first.join(', '),
      rijen: bouwPodiumRijen(first, second, third, gamesVan, wedstrijdenVan),
      regels: bouwPodiumRegels(first, second, third, gamesVan, wedstrijdenVan)
    };
  }

  root.PadelRegels = Object.freeze({
    BASE_PLAYERS, DEFAULT_TEMPLATE, SCHEMA_WEEK1_CYCLUS1, CYCLUS_REEKS, REEKS_START_CYCLUS,
    REF_START, REF_MONDAY_UTC, WEEK_MS, WEKEN_PER_CYCLUS, WACHTTIJD_MS, VANGNET_MS,
    isoWeekMondayUtc, weekInfoVanDatum, leesMatchId, cyclusEindeMs,
    cyclusSchema, standaardWeek, standaardSpelers, cyclusVanWeek, controleerCyclus,
    berekenTellingen, isCyclusVolledigIngevuld,
    bouwPodiumRijen, bouwPodiumRegels, bouwPodium
  });
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
