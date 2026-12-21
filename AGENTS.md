# AGENTS.md: werkregels voor ChatGPT/Codex en andere agents

Dit is het Padelschema van Waalwijk: een webapp (PWA) voor zes vrienden die padelen.
Eigenaar en beheerder is Robert; hij werkt vaak vanaf zijn telefoon.

## Eerst lezen
- **Lees eerst `CLAUDE.md`.** Daar staan alle afspraken, de opbouw van de app en wat je niet mag stukmaken. Bij twijfel geldt `CLAUDE.md`.
- Antwoord in het Nederlands, in eenvoudige taal. Houd het eenvoudig en voorspelbaar: geen bedrijfsproject.

## Waar je werkt
- Werk alleen in deze repository (`padel-schema-waalwijk`). Rotate4U-Padel en Rotate4U-Tennis zijn aparte apps: verander daar niets vanuit dit werk.
- Werk op een eigen branch. Nooit rechtstreeks op `main`: elke wijziging op `main` zet Vercel meteen live.
- **Geen pull request zonder "ja" van de eigenaar.** De eigenaar voegt zelf samen; jij voegt nooit samen.
- Laat eerst zien wat er verandert (schermafbeeldingen op 390 en 1280 pixels bij een wijziging aan uiterlijk of werking; zie `CLAUDE.md`).

## Wat je niet doet
- Geen geheimen of persoonsgegevens committen (pincodes, `CRON_SECRET`, `FIREBASE_*`, `firebase-key.json`, pasfoto's, `fotos-import.json`). Ze staan alleen in Vercel. De Firebase-`apiKey` in `index.html` is openbaar.
- Geen Firebase-instellingen (project `padel-app-b8362`) en geen Vercel-instellingen aanpassen. Stappen buiten GitHub (regels plakken, cron-jobs, geheimen) doet de eigenaar zelf; leg ze stap voor stap uit.
- In een Vercel-Preview alleen kijken: die gebruikt de echte database.
- `index.html` niet verder opdelen zonder overleg. Een nieuwe functie krijgt een eigen bestand (zie `CLAUDE.md`).

## Regels bij een wijziging
- Verhoog `APP_VERSION` in `index.html` bij elke wijziging aan `index.html`, `stijl.css`, `foutlog.js`, `padel-regels.js` of een functiebestand, en houd de `?v=`-nummers gelijk.
- Telregels en schema alleen in `padel-regels.js` (met `regels.test.mjs`).
- Schrijft de app naar een nieuwe plek, pas dan ook `firebase-rules.json` aan.

## Testen
- `node --check` op de JavaScript-bestanden en op het script uit `index.html`.
- `node --test regels.test.mjs structuur.test.mjs`: alle 30 controles moeten slagen.
- Bij `api/`, `lib/`, `package.json` of `firebase-rules.json`: de workflow Firebase Emulator-beveiligingstests (`npm run test:firebase-rules`).
- Firebase is vanuit de cloud niet bereikbaar: zeg eerlijk wat niet met de echte Firebase getest is.

## Rapporteren
Noem na elke wijziging welke bestanden veranderd zijn en wat de testresultaten zijn (geslaagd of mislukt, met de uitvoer). Vraag daarna of er een pull request mag komen.
