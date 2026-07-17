// lib/extract.js — deterministische factuur-uitlezer, geen taalmodel.
//
// Twee routes vinden de bedragen:
//  1. Label-route: staan er expliciet gelabelde "totaal excl. btw", "totaal btw"
//     en "totaal"? Klopt de som, dan vertrouwen we die (ook bij gemengde tarieven).
//  2. Tarief-route: anders zoeken we het drietal waar excl + btw = totaal ÉN
//     btw ≈ 21% of 9% van excl.
// Vindt geen van beide iets, dan vlaggen we — nooit een gok. Assurantiebelasting
// (verzekeringen) telt niet als btw, ook al is 't vaak 21%.
import { parseBedrag, vindKandidaten, formatBedrag } from './amounts.js';

const BTW_TARIEVEN = [0.21, 0.09];   // NL hoog en laag tarief
const RATIO_TOL = 0.006;             // 0,6 procentpunt speling voor afronding
const SOM_TOL = 0.02;                // 2 cent

const EXCL_LABEL = /subtotaal|sub-?\s*totaal|(?:totaal|bedrag)\s*\(?\s*(?:ex|excl)/i;
const BTW_LABEL = /\bbtw\b|\bvat\b/i;
const ASSURANTIE = /assurantie/i;

/** Label-route: gelabelde excl + btw waarvan de som een geprint totaal is. Null als er geen is. */
export function vindGelabeldTriple(kandidaten) {
  const bedragen = kandidaten.map((k) => k.bedrag);
  const heeft = (v) => bedragen.some((u) => Math.abs(u - v) < SOM_TOL);
  const exclC = kandidaten.filter((k) => EXCL_LABEL.test(k.regel)).map((k) => k.bedrag);
  const btwC = kandidaten.filter((k) => BTW_LABEL.test(k.regel) && !ASSURANTIE.test(k.regel)).map((k) => k.bedrag);

  const opties = [];
  for (const excl of exclC) {
    for (const btw of btwC) {
      if (Math.abs(btw) >= Math.abs(excl) && btw !== 0) continue;   // btw is nooit groter dan excl
      const totaal = Math.round((excl + btw) * 100) / 100;
      if (heeft(totaal)) opties.push({ excl, btw, totaal });
    }
  }
  if (!opties.length) return null;
  opties.sort((a, b) => Math.abs(b.totaal) - Math.abs(a.totaal));   // grootste totaal = de factuurtotaal
  const w = opties[0];
  return { excl: w.excl, btw: w.btw, totaal: w.totaal };
}

/**
 * Tarief-route: het btw-consistente drietal (btw ≈ 21%/9% van excl). Werkt ook met
 * negatieve bedragen (creditnota). De regel bij een bedrag onderscheidt btw van
 * assurantiebelasting (beide vaak 21%, maar assurantiebelasting is geen btw).
 */
export function vindBtwTriple(kandidaten) {
  const bedragen = kandidaten.map((k) => k.bedrag);
  const uniek = [...new Set(bedragen)].filter((x) => x !== 0);
  const heeft = (v) => bedragen.some((u) => Math.abs(u - v) < SOM_TOL);
  const regelVan = (bedrag) => (kandidaten.find((k) => Math.abs(k.bedrag - bedrag) < SOM_TOL)?.regel || '').toLowerCase();
  const isBtw = (bedrag) => { const r = regelVan(bedrag); return BTW_LABEL.test(r) && !ASSURANTIE.test(r); };
  const tariefOk = (btw, excl) => excl !== 0 && BTW_TARIEVEN.some((t) => Math.abs(Math.abs(btw / excl) - t) < RATIO_TOL);

  const opties = [];
  for (const a of uniek) {
    for (const b of uniek) {
      if (a === b || Math.sign(a) !== Math.sign(b) || Math.abs(b) >= Math.abs(a)) continue;
      // a = excl, b = btw, totaal = a + b (geprint, en b moet écht btw zijn)
      const totaal = Math.round((a + b) * 100) / 100;
      if (heeft(totaal) && isBtw(b) && tariefOk(b, a)) {
        opties.push({ excl: a, btw: b, totaal, score: 4 });
      }
      // a = totaal, b = btw, excl = a - b afgeleid (alleen als b écht btw is)
      const excl = Math.round((a - b) * 100) / 100;
      if (excl !== 0 && isBtw(b) && tariefOk(b, excl)) {
        opties.push({ excl, btw: b, totaal: a, score: heeft(excl) ? 4 : 3 });
      }
    }
  }
  if (!opties.length) return null;
  opties.sort((x, y) => y.score - x.score || Math.abs(y.totaal) - Math.abs(x.totaal));
  const w = opties[0];
  return { excl: w.excl, btw: w.btw, totaal: w.totaal };
}

/** Factuur zonder btw (vrijgesteld, geen btw, btw verlegd), zonder subtotaal-label? Dan excl = totaal, btw = 0. */
function geenBtwFactuur(tekst) {
  return /geen\s*btw|vrijgesteld|btw\s*verlegd|0\s*%\s*btw/i.test(tekst);
}

const LABELWOORDEN = /^(factuur|factuurnummer|factuurdatum|datum|nummer|vervaldatum|debiteurnummer|invoice|date|number)/i;
const HEEFT_CIJFER = /\d/;

/** Factuurnummer uit de tekst: label, kolom-layout, of creditnota-nummer. Moet een cijfer bevatten. */
export function vindFactuurnummer(tekst) {
  const credit = tekst.match(/credit\s*nota\s*([A-Z0-9][\w.\/-]{3,})/i);
  if (credit && HEEFT_CIJFER.test(credit[1])) return credit[1];
  const regels = tekst.split('\n');
  for (let i = 0; i < regels.length; i++) {
    const regel = regels[i];
    const inline = regel.match(/(?:factuur\s*nummer|factuurnummer|invoice\s*(?:number|no\.?)|^\s*nummer)\s*[:.]?\s+(\S.*)$/i);
    if (inline) {
      const eerste = inline[1].trim().split(/\s{2,}|\s(?=[A-Z][a-z]+\s*:)/)[0].trim().split(/\s+/)[0];
      if (eerste && !LABELWOORDEN.test(eerste) && HEEFT_CIJFER.test(eerste)) return eerste;
    }
    if (/\bfactuurnummer\b/i.test(regel) && /\b(factuurdatum|vervaldatum|debiteurnummer)\b/i.test(regel)) {
      const token = (regels[i + 1] || '').trim().split(/\s+/)[0];
      if (token && !LABELWOORDEN.test(token) && HEEFT_CIJFER.test(token)) return token;
    }
  }
  return null;
}

/** Factuurnummer uit de bestandsnaam. Werkt omdat 't nummer daar vrijwel altijd in zit. */
export function nummerUitBestandsnaam(naam) {
  if (!naam) return null;
  const kaal = String(naam).replace(/\.[a-z0-9]+$/i, '');
  const woorden = /^(factuur|invoice|bill|nota|rekening|creditnota|ralphoei|ai|pdf|kopie|copy|def|final)$/i;
  const isDatum = (t) => {
    if (!/^\d{8}$/.test(t)) return false;
    const y1 = +t.slice(0, 4), m1 = +t.slice(4, 6), d1 = +t.slice(6, 8);
    if (y1 >= 2000 && y1 <= 2099 && m1 >= 1 && m1 <= 12 && d1 >= 1 && d1 <= 31) return true;
    const a = +t.slice(0, 2), b = +t.slice(2, 4), y2 = +t.slice(4, 8);
    return y2 >= 2000 && y2 <= 2099 && a >= 1 && a <= 31 && b >= 1 && b <= 31;
  };
  const tokens = kaal.split(/[\s_\-.]+/)
    .map((t) => t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''))   // rand-tekens (#, _) eraf
    .filter(Boolean)
    .filter((t) => !woorden.test(t) && !isDatum(t) && HEEFT_CIJFER.test(t));
  if (!tokens.length) return null;
  const gemengd = tokens.filter((t) => /[a-z]/i.test(t));
  const pool = gemengd.length ? gemengd : tokens;
  return pool.sort((a, b) => b.length - a.length)[0];
}

const MAANDEN = { januari: 1, februari: 2, maart: 3, april: 4, mei: 5, juni: 6, juli: 7, augustus: 8, september: 9, oktober: 10, november: 11, december: 12, jan: 1, feb: 2, mrt: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, okt: 10, nov: 11, dec: 12 };
const DATUM_RE = new RegExp(`\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{2,4}|\\d{1,2}\\s+(?:${Object.keys(MAANDEN).join('|')})\\.?\\s+\\d{4}`, 'gi');
const NIET_FACTUURDATUM = /verval|betaal|lever|bestel|verzend|periode|order|geboorte|aanmaak/i;
const pad2 = (n) => String(n).padStart(2, '0');

/** Zet elke datum om naar DD-MM-JJJJ, of null als 't geen geldige datum is. */
export function normaliseerDatum(s) {
  if (!s) return null;
  const t = s.trim();
  let m;
  if ((m = t.match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/i))) {           // 17 juni 2026
    const mnd = MAANDEN[m[2].toLowerCase()];
    if (mnd) return `${pad2(m[1])}-${pad2(mnd)}-${m[3]}`;
  }
  if ((m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) {          // 2026-07-04 (ISO)
    return `${pad2(m[3])}-${pad2(m[2])}-${m[1]}`;
  }
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/))) {        // 04-07-2026 / 26-05-26
    const d = +m[1], mnd = +m[2];
    if (d > 31 || mnd > 12) return null;
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    return `${pad2(d)}-${pad2(mnd)}-${y}`;
  }
  return null;
}

/** Factuurdatum: gelabeld (factuurdatum/datum), kolom-layout, of anders de eerste echte datum. Altijd DD-MM-JJJJ. */
export function vindFactuurdatum(tekst) {
  const regels = tekst.split('\n');
  const datumIn = (regel) => { const m = regel.match(DATUM_RE); return m ? m[0] : null; };

  // 1: expliciet factuurdatum-label (zelfde regel of de regel eronder)
  for (let i = 0; i < regels.length; i++) {
    if (/factuur\s*datum|factuurdatum|invoice\s*date/i.test(regels[i])) {
      const d = datumIn(regels[i]) || datumIn(regels[i + 1] || '');
      const norm = normaliseerDatum(d);
      if (norm) return norm;
    }
  }
  // 2: een "datum"-regel die geen verval-/betaal-/leverdatum is
  for (const regel of regels) {
    if (/\bdatum\b/i.test(regel) && !NIET_FACTUURDATUM.test(regel)) {
      const norm = normaliseerDatum(datumIn(regel));
      if (norm) return norm;
    }
  }
  // 3: de eerste echte datum in 't document, niet op een verval-/periode-regel
  for (const regel of regels) {
    if (NIET_FACTUURDATUM.test(regel)) continue;
    const norm = normaliseerDatum(datumIn(regel));
    if (norm) return norm;
  }
  return null;
}

/**
 * Leest een factuur volledig uit. Geeft {status, velden, reden, kandidaten}.
 * status 'bevestigd' betekent: de bedragen kloppen rekenkundig (label-route of
 * tarief-route) — geen gok.
 */
export function extraheer(factuurtekst, bestandsnaam = '') {
  const kandidaten = vindKandidaten(factuurtekst);
  let triple = vindGelabeldTriple(kandidaten) || vindBtwTriple(kandidaten);
  if (!triple && geenBtwFactuur(factuurtekst) && kandidaten.length) {
    const max = kandidaten.map((k) => k.bedrag).sort((a, b) => Math.abs(b) - Math.abs(a))[0];
    if (max) triple = { excl: max, btw: 0, totaal: max };
  }

  const velden = {
    factuurnummer: vindFactuurnummer(factuurtekst) || nummerUitBestandsnaam(bestandsnaam),
    factuurdatum: vindFactuurdatum(factuurtekst),
    excl: triple ? triple.excl : null,
    btw: triple ? triple.btw : null,
    totaal: triple ? triple.totaal : null,
  };

  if (!triple) {
    return {
      status: 'gevlagd',
      velden,
      reden: 'Geen btw-consistent bedrag gevonden. Mogelijk assurantiebelasting, een gemengd tarief, of een ongewone opmaak.',
      kandidaten,
    };
  }
  return { status: 'bevestigd', velden, reden: null, kandidaten: [] };
}
