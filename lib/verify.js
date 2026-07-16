import { parseBedrag, isCheck, vindKandidaten, formatBedrag } from './amounts.js';

const MARGE = 0.02;

/** Tekstveld: leeg en [check] worden allebei null. */
function tekstveld(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return (!s || isCheck(s)) ? null : s;
}

/**
 * Controleert het voorstel van het model met een som die geen mening heeft.
 * Klopt excl + btw = totaal? Dan bevestigd. Anders gevlagd, met de reden erbij.
 * Verzint nooit een waarde — bij twijfel altijd gevlagd.
 */
export function verifieer(modelAntwoord = {}, factuurtekst = '') {
  const excl = parseBedrag(modelAntwoord.bedrag_excl_btw);
  const btw = parseBedrag(modelAntwoord.btw_bedrag);
  const totaal = parseBedrag(modelAntwoord.totaal);

  const velden = {
    factuurnummer: tekstveld(modelAntwoord.factuurnummer),
    factuurdatum: tekstveld(modelAntwoord.factuurdatum),
    excl, btw, totaal
  };

  const ontbreekt = [excl, btw, totaal].some(v => v === null);
  if (ontbreekt) {
    return {
      status: 'gevlagd', velden,
      reden: 'Een of meer bedragen ontbreekt of is onduidelijk.',
      kandidaten: vindKandidaten(factuurtekst)
    };
  }

  if (Math.abs(excl + btw - totaal) < MARGE) {
    return { status: 'bevestigd', velden, reden: null, kandidaten: [] };
  }

  return {
    status: 'gevlagd', velden,
    reden: `${formatBedrag(excl)} + ${formatBedrag(btw)} ≠ ${formatBedrag(totaal)}`,
    kandidaten: vindKandidaten(factuurtekst)
  };
}
