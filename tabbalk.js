// Balk onderin (sinds 9.14 op telefoon en tablet, sinds 9.17 ook op breed scherm, keuze van de eigenaar).
// Vijf knoppen: Afwezig, BBQ, Boeken, Stand en Chat. Een knop opent het bijbehorende blok als venster
// over de pagina (boven de balk; op breed scherm in het midden); sluiten met ✕, nog een keer op dezelfde knop,
// of op breed scherm naast het venster klikken.
// De blokken zelf (inhoud, id's, database) blijven ongewijzigd; dit bestand verandert alleen wat zichtbaar is.

// Telefoon of tablet: daar verdwijnt de balk bij het typen en volgt het venster het toetsenbord
const TB_SMAL = window.matchMedia('(max-width: 999px), (pointer: coarse)');
let tbOpenPaneel = null; // id van het open blok, of null

function tbIsSmal() {
    return TB_SMAL.matches;
}

function tbIsAan() {
    return !!document.getElementById('tabBalk');
}

function tbPanelen() {
    return Array.from(document.querySelectorAll('#tabBalk .tb-knop')).map(k => document.getElementById(k.dataset.paneel)).filter(Boolean);
}

// De kop die het blok normaal open- en dichtklapt (in het venster doet die niets)
function tbBovensteKop(paneel) {
    const details = paneel.querySelector(':scope > details');
    if (details) return details.querySelector(':scope > summary');
    return paneel.querySelector(':scope > .card-header');
}

function tbOpen(id) {
    if (!tbIsAan()) return;
    if (tbOpenPaneel === id) { tbSluit(); return; }
    tbSluit(true);
    const paneel = document.getElementById(id);
    if (!paneel) return;

    // Het blok staat in het venster altijd open
    const details = paneel.querySelector(':scope > details');
    if (details && !details.open) details.open = true;
    if (id === 'baanBoekenCard') {
        const body = document.getElementById('baanBoekingenBody');
        if (body && body.style.display !== 'flex' && typeof toggleBaanBoekingMenu === 'function') toggleBaanBoekingMenu();
    }

    paneel.classList.add('tb-open');
    document.body.classList.add('tb-paneel-open');
    tbOpenPaneel = id;
    document.querySelectorAll('#tabBalk .tb-knop').forEach(k => {
        const actief = k.dataset.paneel === id;
        k.classList.toggle('actief', actief);
        k.setAttribute('aria-pressed', actief ? 'true' : 'false');
    });

    if (id === 'chatCardSection') {
        tbChatGelezen();
        const venster = document.getElementById('chatWindow');
        requestAnimationFrame(() => { if (venster) venster.scrollTop = venster.scrollHeight; });
        paneel.scrollTop = 0;
    } else {
        paneel.scrollTop = 0;
    }
    tbVensterMaat();
}

function tbSluit(stil) {
    if (!tbOpenPaneel) return;
    const paneel = document.getElementById(tbOpenPaneel);
    if (paneel) paneel.classList.remove('tb-open');
    tbOpenPaneel = null;
    document.body.classList.remove('tb-paneel-open');
    document.querySelectorAll('#tabBalk .tb-knop').forEach(k => {
        k.classList.remove('actief');
        k.setAttribute('aria-pressed', 'false');
    });
    if (!stil && document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

// Chat gelezen: dezelfde markering als de oude knop "Team Chat bekijken"
function tbChatGelezen() {
    try {
        lastSeenMessageKey = messages.length ? messages[messages.length - 1].key : '';
        localStorage.setItem('padel_last_seen_key', lastSeenMessageKey);
    } catch (e) {}
    if (typeof updateAlertUI === 'function') updateAlertUI();
}

// Rood getal op de Chat-knop: volgt het getal van de oude chatknop
function tbWerkGetalBij() {
    const bron = document.getElementById('alertBadgeCount');
    const doel = document.getElementById('tbChatGetal');
    if (!bron || !doel) return;
    const n = parseInt(bron.innerText, 10) || 0;
    doel.textContent = n > 99 ? '99+' : String(n);
    doel.style.display = n > 0 ? 'block' : 'none';
}

// Stip op de BBQ-knop: dezelfde kleur als de stip naast de titel van BBQ en Borrel
function tbWerkStipBij() {
    const bron = document.getElementById('bbqStip');
    const doel = document.getElementById('tbBbqStip');
    if (!bron || !doel) return;
    doel.className = 'tb-stip ' + Array.from(bron.classList).filter(c => c !== 'bbq-stip').join(' ');
    doel.style.display = bron.style.display === 'none' ? 'none' : 'block';
}

// Met het toetsenbord in beeld: de balk weg en het venster precies zo groot als het zichtbare deel
function tbIsTypveld(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    return !/^(checkbox|radio|file|button|submit|date|datetime-local|time|month|week|color|range)$/i.test(el.type || '');
}

function tbVensterMaat() {
    const vv = window.visualViewport;
    const b = document.body.style;
    if (vv && document.body.classList.contains('tb-typen')) {
        b.setProperty('--tb-top', vv.offsetTop + 'px');
        b.setProperty('--tb-vh', vv.height + 'px');
    } else {
        b.removeProperty('--tb-top');
        b.removeProperty('--tb-vh');
    }
    const balk = document.getElementById('tabBalk');
    if (balk && balk.offsetHeight) document.body.style.setProperty('--tb-onder', balk.offsetHeight + 'px');
}

function tbBreedteVeranderd() {
    document.body.classList.add('tb-aan');
    if (!tbIsSmal()) document.body.classList.remove('tb-typen');
    tbVensterMaat();
}

function tbStart() {
    const balk = document.getElementById('tabBalk');
    if (!balk) return;

    balk.addEventListener('click', (e) => {
        const knop = e.target.closest('.tb-knop');
        if (knop) tbOpen(knop.dataset.paneel);
    });

    // In elk blok een ✕ in de kop; de kop zelf klapt in het venster niet dicht
    tbPanelen().forEach(paneel => {
        const kop = paneel.id === 'chatCardSection' ? paneel.querySelector(':scope > .card-header') : tbBovensteKop(paneel);
        if (!kop) return;
        const sluit = document.createElement('button');
        sluit.type = 'button';
        sluit.className = 'tb-sluit';
        sluit.setAttribute('aria-label', 'Sluiten');
        sluit.textContent = '✕';
        kop.appendChild(sluit);
        sluit.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); tbSluit(); });

        if (paneel.id === 'chatCardSection') return;
        paneel.addEventListener('click', (e) => {
            if (!paneel.classList.contains('tb-open')) return;
            if (e.target.closest('.tb-sluit')) return;
            const geklikt = e.target.closest('summary, .card-header');
            if (geklikt !== kop) return; // de blokken binnen Uitslagen en Stand klappen gewoon
            e.preventDefault();
            e.stopPropagation();
        }, true);
    });

    // Breed scherm: een donkere achtergrond achter het venster; klik ernaast = sluiten
    const achtergrond = document.createElement('div');
    achtergrond.id = 'tbAchtergrond';
    achtergrond.addEventListener('click', () => tbSluit());
    document.body.appendChild(achtergrond);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tbOpenPaneel && !document.querySelector('#bevestigModal[style*="flex"], #imageModal[style*="flex"]')) tbSluit();
    });

    // De oude chatknop bovenaan is verborgen; wie scrollToChat nog aanroept, krijgt het chatvenster
    window.scrollToChat = function () {
        if (tbOpenPaneel !== 'chatCardSection') tbOpen('chatCardSection');
    };

    // Is de chat open, dan telt een nieuw bericht meteen als gelezen (zoals op breed scherm)
    const origAlert = window.updateAlertUI;
    if (typeof origAlert === 'function') {
        window.updateAlertUI = function () {
            if (tbOpenPaneel === 'chatCardSection' && document.visibilityState === 'visible') {
                try {
                    if (messages.length) {
                        const laatste = messages[messages.length - 1].key;
                        if (laatste !== lastSeenMessageKey) {
                            lastSeenMessageKey = laatste;
                            localStorage.setItem('padel_last_seen_key', laatste);
                        }
                    }
                } catch (e) {}
            }
            origAlert();
            tbWerkGetalBij();
        };
    }

    const badge = document.getElementById('alertBadgeCount');
    if (badge) new MutationObserver(tbWerkGetalBij).observe(badge, { childList: true, characterData: true, subtree: true, attributes: true });
    const stip = document.getElementById('bbqStip');
    if (stip) new MutationObserver(tbWerkStipBij).observe(stip, { attributes: true });
    tbWerkGetalBij();
    tbWerkStipBij();

    document.addEventListener('focusin', (e) => {
        if (!tbIsSmal() || !tbIsTypveld(e.target)) return;
        document.body.classList.add('tb-typen');
        tbVensterMaat();
    });
    document.addEventListener('focusout', () => {
        setTimeout(() => {
            if (tbIsTypveld(document.activeElement)) return;
            document.body.classList.remove('tb-typen');
            tbVensterMaat();
        }, 50);
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', tbVensterMaat);
        window.visualViewport.addEventListener('scroll', tbVensterMaat);
    }

    if (TB_SMAL.addEventListener) TB_SMAL.addEventListener('change', tbBreedteVeranderd);
    else if (TB_SMAL.addListener) TB_SMAL.addListener(tbBreedteVeranderd);
    window.addEventListener('resize', tbVensterMaat);
    tbBreedteVeranderd();
}

// Sinds 9.20: tikken op een pushmelding opent de chat of de juiste wedstrijdkaart.
// De servicemedewerker geeft dat mee als ?open=... (app was dicht) of als bericht (app stond open).
let tbOpenVerzoek = null;

function tbVerwerkOpen(open, poging) {
    if (typeof open !== 'string') return;
    poging = poging || 0;
    const pin = document.getElementById('pinOverlay');
    const nogNietKlaar = pin && getComputedStyle(pin).display !== 'none';
    if (open === 'chat') {
        if (nogNietKlaar) return tbOpnieuw(open, poging);
        if (tbOpenPaneel !== 'chatCardSection') tbOpen('chatCardSection');
        return;
    }
    const m = /^wedstrijd:(\d{4}_w\d{1,2}_(dinsdag|donderdag))$/.exec(open);
    if (!m) return;
    const veld = document.getElementById('t1s1_' + m[1]);
    const kaart = veld && veld.closest('.match-row-wrapper');
    if (nogNietKlaar || !kaart) return tbOpnieuw(open, poging);
    if (tbOpenPaneel) tbSluit(true);
    kaart.scrollIntoView({ behavior: 'smooth', block: 'center' });
    kaart.classList.remove('tb-flits');
    void kaart.offsetWidth;
    kaart.classList.add('tb-flits');
    setTimeout(() => kaart.classList.remove('tb-flits'), 3000);
}

// Nog niet ingelogd of nog niet getekend: tot 30 seconden opnieuw proberen
function tbOpnieuw(open, poging) {
    if (poging >= 60) return;
    clearTimeout(tbOpenVerzoek);
    tbOpenVerzoek = setTimeout(() => tbVerwerkOpen(open, poging + 1), 500);
}

function tbStartOpenen() {
    try {
        const url = new URL(location.href);
        const open = url.searchParams.get('open');
        if (open) {
            url.searchParams.delete('open');
            history.replaceState(null, '', url.pathname + url.search + url.hash);
            tbVerwerkOpen(open);
        }
    } catch (e) {}
    if (navigator.serviceWorker) {
        navigator.serviceWorker.addEventListener('message', (e) => {
            if (e.data && typeof e.data.padelOpen === 'string') { tbVerwerkOpen(e.data.padelOpen); tbLeesBriefje(); }
        });
    }
    tbLeesBriefje();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tbLeesBriefje(); });
    window.addEventListener('pageshow', tbLeesBriefje);
}

// Sinds 9.21: het briefje dat de servicemedewerker bij het tikken in de cache 'padel-open' legt (zie firebase-messaging-sw.js).
// Hoogstens 2 minuten oud; na lezen weggegooid, zodat het maar één keer werkt.
async function tbLeesBriefje() {
    try {
        if (!window.caches) return;
        const cache = await caches.open('padel-open');
        const antwoord = await cache.match('/__padel-open');
        if (!antwoord) return;
        await cache.delete('/__padel-open');
        const b = await antwoord.json();
        if (b && typeof b.open === 'string' && Date.now() - Number(b.t) < 2 * 60 * 1000) tbVerwerkOpen(b.open);
    } catch (e) {}
}

tbStart();
tbStartOpenen();
