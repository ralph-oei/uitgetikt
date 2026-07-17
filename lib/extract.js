// lib/extract.js — deterministische factuur-uitlezer, geen taalmodel.
//
// De kern: van alle geldbedragen op een factuur is er bij een normale
// Nederlandse factuur precies één drietal waar excl + btw = totaal ÉN
// btw ≈ 21% of 9% van excl. Dat drietal is de waarheid. Vinden we er geen
// (verzekering met assurantiebelasting, gemengde tarieven, reverse-charge,
// rommelige layout), dan vlaggen we — nooit een gok.
import { parseBedrag, vindKandidaten, formatBedrag } from './amounts.js';

const BTW_TARIEVEN = [0.21, 0.09];   // NL hoog en laag tarief
const RATIO_TOL = 0.006;             // 0,6 procentpunt speling voor afronding
const SOM_TOL = 0.02;                // 2 cent

/**
 * Zoekt het btw-consistente drietal onder de kandidaat-bedragen. Null als er geen is.
 * kandidaten = [{bedrag, regel}] — de regel is nodig om assurantiebelasting van btw
 * te onderscheiden (beide vaak 21%, maar assurantiebelasting is geen btw).
 */
export function vindBtwTriple(kandidaten) {
  const bedragen = kandidaten.map((k) => k.bedrag);
  const uniek = [...new Set(bedragen)].filter((x) => x > 0);
  const heeft = (v) => bedragen.some((u) => Math.abs(u - v) < SOM_TOL);
  const regelVan = (bedrag) => (kandidaten.find((k) => Math.abs(k.bedrag - bedrag) < SOM_TOL)?.regel || '').toLowerCase();
  const isBtw = (bedrag) => { const r = regelVan(bedrag); return /btw|vat/.test(r) && !/assurantie/.test(r); };

  const opties = [];
  for (const a of uniek) {
    for (const b of uniek) {
      if (b >= a) continue;
      // a = excl, b = btw, totaal = a + b (moet geprint zijn, en b moet écht btw zijn)
      const totaal = Math.round((a + b) * 100) / 100;
      if (heeft(totaal) && isBtw(b) && BTW_TARIEVEN.some((t) => Math.abs(b / a - t) < RATIO_TOL)) {
        opties.push({ excl: a, btw: b, totaal, score: 4 });
      }
      // a = totaal, b = btw, excl = a - b afgeleid — alleen als b écht btw is (geen assurantiebelasting)
      const excl = Math.round((a - b) * 100) / 100;
      if (excl > 0 && isBtw(b) && BTW_TARIEVEN.some((t) => Math.abs(b / excl - t) < RATIO_TOL)) {
        opties.push({ excl, btw: b, totaal: a, score: heeft(excl) ? 4 : 3 });
      }
    }
  }
  if (!opties.length) return null;
  // hoogste score, dan hoogste totaal (de factuurtotaal, niet een regel-subtotaal)
  opties.sort((x, y) => y.score - x.score || y.totaal - x.totaal);
  const w = opties[0];
  return { excl: w.excl, btw: w.btw, totaal: w.totaal };
}

/** Factuur zonder btw (vrijgesteld, geen btw, btw verlegd)? Dan is excl = totaal, btw = 0. */
function geenBtwFactuur(tekst) {
  return /geen\s*btw|vrijgesteld|btw\s*verlegd|0\s*%\s*btw|btw:\s*€?\s*0,00/i.test(tekst);
}

const LABELWOORDEN = /^(factuur|factuurnummer|factuurdatum|datum|nummer|vervaldatum|debiteurnummer|invoice|date|number)/i;
const HEEFT_CIJFER = /\d/;

/** Factuurnummer: label op de regel, of (kolom-layout) de eerste token op de regel eronder. Moet een cijfer bevatten. */
export function vindFactuurnummer(tekst) {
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
  const woorden = /^(factuur|invoice|bill|nota|rekening|ralphoei|ai|pdf|kopie|copy|def|final)$/i;
  const isDatum = (t) => {
    if (!/^\d{8}$/.test(t)) return false;
    const y1 = +t.slice(0, 4), m1 = +t.slice(4, 6), d1 = +t.slice(6, 8);   // YYYYMMDD
    if (y1 >= 2000 && y1 <= 2099 && m1 >= 1 && m1 <= 12 && d1 >= 1 && d1 <= 31) return true;
    const a = +t.slice(0, 2), b = +t.slice(2, 4), y2 = +t.slice(4, 8);     // MMDDYYYY / DDMMYYYY
    return y2 >= 2000 && y2 <= 2099 && a >= 1 && a <= 31 && b >= 1 && b <= 31;
  };
  const tokens = kaal.split(/[\s_\-.]+/).filter(Boolean)
    .filter((t) => !woorden.test(t) && !isDatum(t) && HEEFT_CIJFER.test(t));
  if (!tokens.length) return null;
  // voorkeur: token met letters én cijfers; anders het langste. Bij gelijke soort: het langste.
  const gemengd = tokens.filter((t) => /[a-z]/i.test(t));
  const pool = gemengd.length ? gemengd : tokens;
  return pool.sort((a, b) => b.length - a.length)[0];
}

const MAANDEN = 'januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december';

/** Factuurdatum: label op de regel, of (kolom-layout) de datum op de regel eronder. */
export function vindFactuurdatum(tekst) {
  const regels = tekst.split('\n');
  const datumPat = new RegExp(`\\d{1,2}[-/ ]\\d{1,2}[-/ ]\\d{2,4}|\\d{1,2}\\s+(?:${MAANDEN})\\s+\\d{4}`, 'i');
  for (let i = 0; i < regels.length; i++) {
    const regel = regels[i];
    const inline = regel.match(new RegExp(`(?:factuur\\s*datum|factuurdatum|invoice\\s*date|^\\s*datum)\\s*[:.]?\\s+(\\d{1,2}[-/ ]\\d{1,2}[-/ ]\\d{2,4}|\\d{1,2}\\s+(?:${MAANDEN})\\s+\\d{4})`, 'i'));
    if (inline) return inline[1].trim();
    if (/\bfactuurdatum\b/i.test(regel) && /\b(factuurnummer|vervaldatum|debiteurnummer)\b/i.test(regel)) {
      const data = (regels[i + 1] || '').match(new RegExp(datumPat, 'gi'));
      if (data && data.length) return data[0].trim();
    }
  }
  return null;
}

/**
 * Leest een factuur volledig uit. Geeft {status, velden, reden, kandidaten}.
 * status 'bevestigd' betekent: er is een btw-consistent drietal gevonden (of een
 * expliciet btw-vrije factuur). De bedragen kloppen dan rekenkundig én qua tarief.
 */
export function extraheer(factuurtekst, bestandsnaam = '') {
  const kandidaten = vindKandidaten(factuurtekst);
  let triple = vindBtwTriple(kandidaten);
  if (!triple && geenBtwFactuur(factuurtekst) && kandidaten.length) {
    const max = Math.max(...kandidaten.map((k) => k.bedrag));
    if (max > 0) triple = { excl: max, btw: 0, totaal: max };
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
