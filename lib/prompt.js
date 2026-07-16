// lib/prompt.js
export const VELDEN = ['factuurnummer', 'factuurdatum', 'bedrag_excl_btw', 'btw_bedrag', 'totaal'];

export function buildPrompt(factuurtekst) {
  return `Je krijgt de tekst van een Nederlandse factuur. Haal deze velden eruit:
- factuurnummer
- factuurdatum
- bedrag_excl_btw
- btw_bedrag
- totaal

Antwoord ALLEEN met JSON: {"factuurnummer":"...","factuurdatum":"...","bedrag_excl_btw":"...","btw_bedrag":"...","totaal":"..."}
Bedragen als getal met punt als decimaal, bijv "18.15". Weet je een veld niet zeker, zet dan "[check]".

FACTUURTEKST:
---
${factuurtekst.slice(0, 4000)}
---
JSON:`;
}
