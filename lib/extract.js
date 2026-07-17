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

/** Zoekt het btw-consistente drietal onder alle bedragen. Null als er geen is. */
export function vindBtwTriple(bedragen) {
  const uniek = [...new Set(bedragen)].filter((x) => x > 0);
  const triples = [];
  for (const excl of uniek) {
    for (const btw of uniek) {
      if (btw >= excl) continue;                       // btw is altijd een fractie van excl
      const totaal = Math.round((excl + btw) * 100) / 100;
      if (!uniek.some((v) => Math.abs(v - totaal) < SOM_TOL)) continue;
      const ratio = btw / excl;
      if (BTW_TARIEVEN.some((t) => Math.abs(ratio - t) < RATIO_TOL)) {
        triples.push({ excl, btw, totaal });
      }
    }
  }
  if (!triples.length) return null;
  // hoogste totaal = de factuurtotaal (niet een regel-subtotaal)
  return triples.sort((a, b) => b.totaal - a.totaal)[0];
}

const LABELWOORDEN = /^(factuur|factuurnummer|factuurdatum|datum|nummer|vervaldatum|debiteurnummer|invoice|date|number)/i;

/** Factuurnummer: label op de regel, of (kolom-layout) de eerste token op de regel eronder. */
export function vindFactuurnummer(tekst) {
  const regels = tekst.split('\n');
  for (let i = 0; i < regels.length; i++) {
    const regel = regels[i];
    // inline: "Factuurnummer : X" of "Nummer: X"
    const inline = regel.match(/(?:factuur\s*nummer|factuurnummer|invoice\s*(?:number|no\.?)|^\s*nummer)\s*[:.]?\s+(\S.*)$/i);
    if (inline) {
      const eerste = inline[1].trim().split(/\s{2,}|\s(?=[A-Z][a-z]+\s*:)/)[0].trim();
      if (eerste && !LABELWOORDEN.test(eerste)) return eerste.split(/\s+/)[0];
    }
    // kolom-layout: kop-regel met "Factuurnummer" als los woord + andere koppen → waarde op volgende regel
    if (/\bfactuurnummer\b/i.test(regel) && /\b(factuurdatum|vervaldatum|debiteurnummer)\b/i.test(regel)) {
      const volgende = (regels[i + 1] || '').trim();
      const token = volgende.split(/\s+/)[0];
      if (token && !LABELWOORDEN.test(token) && /[A-Z0-9]/.test(token)) return token;
    }
  }
  return null;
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
    // kolom-layout
    if (/\bfactuurdatum\b/i.test(regel) && /\b(factuurnummer|vervaldatum|debiteurnummer)\b/i.test(regel)) {
      const volgende = regels[i + 1] || '';
      // pak de 2e datum-achtige token (1e kolom = factuurnummer), of de eerste datum
      const data = volgende.match(new RegExp(datumPat, 'gi'));
      if (data && data.length) return data[0].trim();
    }
  }
  return null;
}

/**
 * Leest een factuur volledig uit. Geeft {status, velden, reden, kandidaten}.
 * status 'bevestigd' betekent: er is een btw-consistent drietal gevonden.
 * De bedragen kloppen dan rekenkundig én qua btw-tarief — geen gok.
 */
export function extraheer(factuurtekst) {
  const kandidaten = vindKandidaten(factuurtekst);
  const triple = vindBtwTriple(kandidaten.map((k) => k.bedrag));
  const velden = {
    factuurnummer: vindFactuurnummer(factuurtekst),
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
