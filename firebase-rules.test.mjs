import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { ref, get, set, update, remove } from 'firebase/database';

const projectId = 'padel-app-b8362';
const rules = fs.readFileSync(new URL('./firebase-rules.json', import.meta.url), 'utf8');
let env;
let lid;
let owner;
let anon;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    database: { rules }
  });
  lid = env.authenticatedContext('test-lid', { lid: true }).database();
  owner = env.authenticatedContext('test-eigenaar', { lid: true, robert: true }).database();
  anon = env.unauthenticatedContext().database();
});

after(async () => {
  await env?.cleanup();
});

const path = (db, value) => ref(db, value);
const geldigeChat = {
  author: 'Testlid',
  text: 'Emulator-testbericht',
  timestamp: Date.now(),
  tijd: '12:00'
};

test('anoniem: de volledige database is niet leesbaar of beschrijfbaar', async () => {
  await assertFails(get(path(anon, '/')));
  await assertFails(set(path(anon, 'padelData/messages/test'), geldigeChat));
});

test('toegang: lid leest toegestane onderdelen; alleen Robert leest de volledige padelData-boom', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await set(path(context.database(), 'padelData/messages/seed'), geldigeChat);
    await set(path(context.database(), 'padelData/tokens/Marcel/abcdefghijklmnopqrst'), { createdAtFormatted: '12-12-2026' });
  });
  await assertSucceeds(get(path(lid, 'padelData/messages')));
  await assertFails(get(path(lid, 'padelData')));
  await assertFails(get(path(lid, 'padelData/tokens')));
  await assertSucceeds(get(path(owner, 'padelData')));
});

test('push-tokens: lid maakt alleen een geldig eigen tokenrecord; lezen en ongeldige vormen zijn verboden', async () => {
  const token = 'abcdefghijklmnopqrstuvwxyz123456';
  await assertSucceeds(set(path(lid, `padelData/tokens/Marcel/${token}`), { createdAtFormatted: '12-12-2026 12:00' }));
  await assertFails(get(path(lid, 'padelData/tokens/Marcel')));
  await assertFails(set(path(lid, 'padelData/tokens/Onbekend/abcdefghijklmnopqrstuvwxyz123456'), { createdAtFormatted: 'nu' }));
  await assertFails(set(path(lid, 'padelData/tokens/Mark/short'), { createdAtFormatted: 'nu' }));
  await assertFails(set(path(lid, 'padelData/tokens/Mark/abcdefghijklmnopqrstuvwxyz123456'), { createdAtFormatted: 'nu', extra: true }));
  await assertFails(set(path(lid, 'padelData/tokens/Mark/zyxwvutsrqponmlkjihgfedcba987654'), { createdAtFormatted: 42 }));
});

test('berichten: lid voegt toe; bestaand bericht wijzigen of verwijderen kan alleen Robert', async () => {
  await assertSucceeds(set(path(lid, 'padelData/messages/nieuw'), geldigeChat));
  await assertFails(set(path(lid, 'padelData/messages/nieuw'), { ...geldigeChat, text: 'gewijzigd' }));
  await assertFails(remove(path(lid, 'padelData/messages/nieuw')));
  await assertFails(set(path(lid, 'padelData/messages/te-lang'), { ...geldigeChat, text: 'x'.repeat(2001) }));
  await assertFails(set(path(lid, 'padelData/messages/extra-veld'), { ...geldigeChat, extra: true }));
  await assertSucceeds(remove(path(owner, 'padelData/messages/nieuw')));
});

test('roosterwijzigingen: geldige week en tijden toegestaan; ongeldige sleutels en waarden geweigerd', async () => {
  await assertSucceeds(set(path(lid, 'padelData/scheduleOverrides/2026_w50/dinsdagTijd'), '19:30'));
  await assertSucceeds(set(path(lid, 'padelData/scheduleOverrides/2026_w50/customDinsdag'), 'dinsdag'));
  await assertFails(set(path(lid, 'padelData/scheduleOverrides/2026_w50/dinsdagTijd'), '25:70'));
  await assertFails(set(path(lid, 'padelData/scheduleOverrides/2026_w50/customDinsdag'), 'fundag'));
  await assertFails(set(path(lid, 'padelData/scheduleOverrides/foute-week/dinsdagTijd'), '19:30'));
  await assertFails(set(path(anon, 'padelData/scheduleOverrides/2026_w50/dinsdagTijd'), '19:30'));
});

test('wedstrijdresultaten: geldige wedstrijd en scores toegestaan; foutieve wedstrijd en score geweigerd', async () => {
  const geldig = { players: { 0: 'Marcel', 1: 'Mark', 2: 'Ronald', 3: 'Sander' }, t1s1: 6, t1s2: 4 };
  await assertSucceeds(set(path(lid, 'padelData/matchResults/2026_w50_dinsdag'), geldig));
  await assertFails(set(path(lid, 'padelData/matchResults/2026_w50_donderdag'), { ...geldig, t1s1: 100 }));
  await assertFails(set(path(lid, 'padelData/matchResults/foute-wedstrijd'), geldig));
  await assertFails(set(path(lid, 'padelData/matchResults/2026_w50_donderdag'), { t1s1: 4 }));
});

test('aanwezigheid en laatste activiteit: alleen bekende namen en numerieke tijdstempels', async () => {
  await assertSucceeds(set(path(lid, 'padelData/presence/test-sessie'), { name: 'Marcel', timestamp: Date.now() }));
  await assertFails(set(path(lid, 'padelData/presence/fout-sessie'), { name: 'Onbekend', timestamp: Date.now() }));
  await assertFails(set(path(lid, 'padelData/presence/extra-veld'), { name: 'Marcel', timestamp: Date.now(), extra: true }));
  await assertSucceeds(set(path(lid, 'padelData/lastSeen/Marcel'), Date.now()));
  await assertFails(set(path(lid, 'padelData/lastSeen/Onbekend'), Date.now()));
  await assertFails(set(path(lid, 'padelData/lastSeen/Mark'), 'zojuist'));
});

test('onlineSessies: lid start sessie en werkt alleen laatst bij; wijzigen of wissen is verboden', async () => {
  const sessie = path(lid, 'onlineSessies/test-sessie');
  const nu = Date.now();
  await assertSucceeds(set(sessie, { naam: 'Marcel', sinds: nu - 1000, laatst: nu }));
  await assertSucceeds(update(sessie, { laatst: Date.now() - 500 }));
  await assertFails(update(sessie, { naam: 'Mark' }));
  await assertFails(remove(sessie));
  await assertFails(get(sessie));
  await assertFails(set(path(lid, 'onlineSessies/ongeldige'), { naam: 'Onbekend', sinds: nu, laatst: nu }));
});

test('afwezigheid: geldige wedstrijd en boolean toegestaan; ongeldige invoer geweigerd', async () => {
  await assertSucceeds(set(path(lid, 'padelData/absence/Marcel/2026_w50_dinsdag'), true));
  await assertFails(set(path(lid, 'padelData/absence/Marcel/fout'), true));
  await assertFails(set(path(lid, 'padelData/absence/Marcel/2026_w50_dinsdag'), 'ja'));
});

test('baanboekingen: verplichte velden en geldige baan; extra velden geweigerd', async () => {
  const boeking = { player: 'Marcel', baan: 'Baan 2', dateTime: '2026-12-12 19:00' };
  await assertSucceeds(set(path(lid, 'padelData/baanBoekingenList/test'), boeking));
  await assertFails(set(path(lid, 'padelData/baanBoekingenList/ongeldig'), { ...boeking, baan: 'Baan X' }));
  await assertFails(set(path(lid, 'padelData/baanBoekingenList/extra'), { ...boeking, extra: true }));
  await assertFails(set(path(lid, 'padelData/baanBoekingenList/leeg'), { player: 'Marcel' }));
});

test('invallers: geldige status toegestaan; verkeerde status en extra velden geweigerd', async () => {
  await assertSucceeds(set(path(lid, 'padelData/invallers/2026_w50_dinsdag/Marcel'), { status: 'open', createdAt: Date.now(), createdBy: 'Marcel' }));
  await assertFails(set(path(lid, 'padelData/invallers/2026_w50_dinsdag/Mark'), { status: 'onbekend' }));
  await assertFails(set(path(lid, 'padelData/invallers/2026_w50_dinsdag/Ronald'), { status: 'open', extra: true }));
});

test('instellingen: lid mag lezen; alleen Robert mag een geldige BBQ-maand opslaan', async () => {
  await assertSucceeds(get(path(lid, 'padelData/settings')));
  await assertFails(set(path(lid, 'padelData/settings/bbqBorrelMaand'), '2026-12'));
  await assertSucceeds(set(path(owner, 'padelData/settings/bbqBorrelMaand'), '2026-12'));
  await assertFails(set(path(owner, 'padelData/settings/bbqBorrelMaand'), '2026-13'));
});

test('BBQ en Borrel: geldige antwoorden; datumkeuze alleen Robert', async () => {
  await assertSucceeds(set(path(lid, 'padelData/bbqBorrel/antwoorden/Marcel/2026-12-20'), 'ja'));
  await assertFails(set(path(lid, 'padelData/bbqBorrel/antwoorden/Onbekend/2026-12-20'), 'ja'));
  await assertFails(set(path(lid, 'padelData/bbqBorrel/antwoorden/Mark/2026-12-20'), 'misschien'));
  await assertFails(set(path(lid, 'padelData/bbqBorrel/gekozen'), '2026-12-20'));
  await assertSucceeds(set(path(owner, 'padelData/bbqBorrel/gekozen'), '2026-12-20'));
  await assertFails(set(path(owner, 'padelData/bbqBorrel/gekozen'), '2026-13-40'));
  await assertSucceeds(set(path(lid, 'padelData/bbqBorrel/gemeld'), 'MK:2026-12'));
});

test('foutlog: lid voegt geldige nieuwe melding toe; kan niet lezen of overschrijven', async () => {
  const item = { tijd: Date.now(), bericht: 'Testfout', bron: 'test', gebruiker: 'Marcel', versie: '9.25' };
  await assertSucceeds(set(path(lid, 'padelData/foutlog/test-item'), item));
  await assertFails(get(path(lid, 'padelData/foutlog')));
  await assertFails(set(path(lid, 'padelData/foutlog/test-item'), { ...item, bericht: 'gewijzigd' }));
  await assertFails(set(path(lid, 'padelData/foutlog/ongeldig'), { ...item, extra: true }));
  await assertSucceeds(get(path(owner, 'padelData/foutlog')));
});

test('foto’s: leden lezen; alleen Robert kan een geldige JPEG-data-URL opslaan', async () => {
  await assertSucceeds(get(path(lid, 'padelData/fotos')));
  await assertFails(set(path(lid, 'padelData/fotos/Marcel'), 'geen afbeelding'));
  await assertSucceeds(set(path(owner, 'padelData/fotos/Marcel'), 'data:image/jpeg;base64,SGVsbG8='));
  await assertFails(set(path(lid, 'padelData/fotos/Mark'), 'data:image/jpeg;base64,SGVsbG8='));
});

test('gezien-markeringen: lid schrijft alleen voor bekende naam en geldige wedstrijdsleutel', async () => {
  await assertSucceeds(set(path(lid, 'padelData/gezien/2026_w50_dinsdag/Marcel'), '12:00'));
  await assertFails(set(path(lid, 'padelData/gezien/fout/Marcel'), '12:00'));
  await assertFails(set(path(lid, 'padelData/gezien/2026_w50_dinsdag/Onbekend'), '12:00'));
  await assertFails(set(path(lid, 'padelData/gezien/2026_w50_dinsdag/Mark'), 'x'.repeat(17)));
});

test('cycluswinnaars: lid mag een winnaar eenmalig vastleggen, maar niet overschrijven', async () => {
  await assertSucceeds(set(path(lid, 'padelData/cyclusWinnaars/1'), { winner: 'Marcel' }));
  await assertFails(set(path(lid, 'padelData/cyclusWinnaars/1'), { winner: 'Mark' }));
  await assertSucceeds(set(path(owner, 'padelData/cyclusWinnaars/2'), { winner: 'Mark' }));
});
