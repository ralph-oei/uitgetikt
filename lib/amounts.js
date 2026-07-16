/** Herkent de twijfelvlag van het model, in elke schrijfwijze. */
export function isCheck(v) {
  return typeof v === 'string' && /\[\s*check\s*\]/i.test(v);
}

/**
 * Bedrag naar float. Geeft null als het geen enkelvoudig bedrag is.
 * Weigert bewust modelonzin zoals "0,69+1,62=31" — liever null dan een verzonnen getal.
 */
export function parseBedrag(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  let s = String(v).trim();
  if (!s || isCheck(s)) return null;

  // rekenkundige expressies zijn geen bedrag — het model heeft hier zitten redeneren
  if (/[+*/=]/.test(s)) return null;

  s = s.replace(/(?:€|EUR)\s*/gi, '').replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(s)) return null;

  const komma = s.lastIndexOf(','), punt = s.lastIndexOf('.');
  if (komma > punt) {
    s = s.replace(/\./g, '').replace(',', '.');   // 1.234,56 → 1234.56
  } else if (punt > komma) {
    s = s.replace(/,/g, '');                      // 1,234.56 → 1234.56
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Float naar Nederlands formaat: 1234.56 → "1.234,56" */
export function formatBedrag(n) {
  return n.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Alle geldbedragen in de factuurtekst, met hun regel als context.
 * Ontdubbeld op bedrag, hoogste eerst — het totaal staat meestal bovenaan die lijst.
 */
export function vindKandidaten(tekst) {
  const gezien = new Map();
  for (const regel of String(tekst).split('\n')) {
    const re = /(?:€|EUR)\s*(-?[\d.]{1,12},\d{2})(?!\d)/gi;
    let m;
    while ((m = re.exec(regel)) !== null) {
      const bedrag = parseBedrag(m[1]);
      if (bedrag !== null && !gezien.has(bedrag)) {
        gezien.set(bedrag, { bedrag, regel: regel.trim().replace(/\s{2,}/g, '  ') });
      }
    }
  }
  return [...gezien.values()].sort((a, b) => b.bedrag - a.bedrag);
}
