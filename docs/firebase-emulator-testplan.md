# Firebase Emulator-beveiligingstestset

Status: voorbereid op een aparte Codex-branch; nog niet uitgevoerd en nog geen pull request.

## Veiligheidsgrenzen

- Gebruik uitsluitend de Firebase Realtime Database Emulator en tijdelijke testgegevens.
- Gebruik het project-ID `padel-app-b8362` en de database-namespace `padel-app-b8362-default-rtdb`; test nooit tegen de echte Firebase-database.
- Start de Emulator zonder proxy, volgens de instructies in `CLAUDE.md`.
- Gebruik uitsluitend zelfgemaakte testbewijzen en testsleutels. Geen productiegeheimen, echte pushmeldingen of echte spelersgegevens.
- De bestaande afspraak blijft gelden: het uitvoerbare proefscript staat in de scratchpad en niet in de repository. Dit document is de controlelijst; het vervangt die proef niet.
- Stop als de emulatorhost of database-namespace niet aantoonbaar lokaal is.

## Testidentiteiten

Maak via de Auth Emulator afzonderlijke testbewijzen aan voor:
- anonieme bezoeker (geen ID-token);
- gewoon lid met `auth.token.lid === true`;
- Robert/eigenaar met `auth.token.lid === true` en `auth.token.robert === true`.

Gebruik unieke, tijdelijke sleutels per testrun en ruim alleen de emulatorgegevens op.

## Testmatrix

| Onderdeel | Toegestaan | Moet worden geweigerd |
|---|---|---|
| Algemene toegang | Robert leest de volledige `padelData`-boom; lid leest de expliciet toegestane onderdelen | Anoniem leest of schrijft; lid leest de volledige boom |
| Afgeschermde gegevens | Lid schrijft een token onder een toegestane spelersnaam met tokenlengte 20–400 en alleen `createdAtFormatted` (string, max. 40) | Lid leest tokens; onbekende naam, te korte/lange sleutel, ontbrekend/verkeerd tijdveld, extra veld of schrijven op hoger niveau |
| Foutlog | Lid voegt één nieuwe geldige foutmelding toe; Robert leest en beheert de foutlog | Lid leest, overschrijft of verwijdert een bestaande melding; ongeldige of extra velden |
| Berichten | Lid leest en voegt een nieuw bericht toe met verplichte velden; Robert beheert berichten | Lid wijzigt/verwijdert bestaand bericht; tekst langer dan 2000 tekens, ontbrekende velden of extra velden |
| Roosterwijzigingen | Lid leest en schrijft geldige week-, dag-, tijd- en spelersgegevens | Anoniem; ongeldige weekcode, dag, tijd, slotindex of onbekende velden |
| Wedstrijdresultaten | Lid leest en schrijft een geldige wedstrijd met spelers en scores 0–99 | Ongeldige wedstrijdsleutel, ontbrekende spelers, score buiten 0–99 of ongeldige/extra velden |
| Aanwezigheid en laatste activiteit | Lid schrijft een toegestane spelersnaam met numerieke tijdstempel | Onbekende naam, verkeerde waardesoort, ontbrekende verplichte velden of extra velden |
| Online sessies | Lid maakt sessie met `naam`, `sinds`, `laatst` aan en werkt alleen `laatst` bij | Lezen, verwijderen, naam of starttijd aanpassen, onbekende naam of extra velden |
| Afwezigheid | Lid schrijft een geldige speler/invaller en wedstrijdsleutel met boolean | Ongeldige wedstrijdsleutel, lege/te lange spelernaam of niet-boolean waarde |
| Baanboekingen | Lid schrijft geldige speler, baan en datum/tijd | Ongeldige baan, ontbrekende velden of extra velden |
| Invallers | Lid schrijft geldige status en toegestane optionele metadata | Ongeldige status, verkeerde veldtypen of extra velden |
| Instellingen | Lid leest; Robert schrijft een geldige BBQ-maand | Lid schrijft; ongeldige maand of onbekende velden |
| BBQ/Borrel | Lid schrijft geldige ja/nee-antwoorden en melding; Robert kiest datum | Onbekende naam, ongeldige datum/waarde, lid kiest datum of schrijft onbekende velden |
| Gezien-markeringen | Lid leest en schrijft geldige wedstrijd- en spelersmarkeringen | Ongeldige wedstrijdsleutel, onbekende naam, te lange waarde of anonieme toegang |

## Uitvoering en acceptatie

1. Controleer vóór de start dat database- en Auth Emulator op `127.0.0.1` luisteren en dat de namespace exact `padel-app-b8362-default-rtdb` is.
2. Laad de actuele `firebase-rules.json` in de Emulator.
3. Voer voor iedere matrixregel ten minste één positieve en één negatieve test uit; test waar relevant ook wijzigen en verwijderen.
4. Controleer dat geweigerde writes geen gedeeltelijke gegevens achterlaten.
5. Voer daarna `node --test regels.test.mjs structuur.test.mjs` uit.
6. Noteer aantallen geslaagd/mislukt en eventuele niet-uitvoerbare gevallen. Noem de echte Firebase, productiegegevens en echte pushmeldingen nadrukkelijk niet getest.
7. Bij een afwijking: eerst de regel en de precieze test reproduceren; pas geen productiegegevens of instellingen aan.

## Nog uit te voeren

- Het uitvoerbare Emulator-proefscript opnieuw opbouwen in de scratchpad volgens `CLAUDE.md`.
- De volledige positieve en negatieve matrix tegen de lokale Emulator uitvoeren.
- Resultaten vastleggen en eventuele bevindingen eerst aan de eigenaar tonen. Geen PR maken zonder afzonderlijk akkoord.
