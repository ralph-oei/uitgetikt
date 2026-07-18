// build.js — bakt alles wat de app nodig heeft inline in uitgetikt.html, zodat het
// één zelfstandig bestand is dat als los bestand (file://) én zonder internet werkt,
// en nul calls naar buiten doet (past bij de privacy-belofte).
//
// Drie inline-secties, elk tussen markers:
//   // <inline-pdfjs>     ← vendor/pdf.min.mjs + vendor/pdf.worker.min.mjs (v4.10.38)
//   // <inline-motor>     ← lib/amounts.js + lib/extract.js (de bron die de tests draaien)
//   /* <inline-fonts> */  ← vendor/fonts/*.woff2 als base64 @font-face (Fraunces + Instrument Sans)
// lib/*.js en vendor/* blijven de bron; de inline-kopie wordt hieruit gegenereerd,
// dus ze kunnen niet afwijken.
//
// Gebruik:  node build.js          → schrijft de inline-kopie in uitgetikt.html
//           node build.js --check  → faalt (exit 1) als de HTML niet in sync is
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const hier = dirname(fileURLToPath(import.meta.url));
const htmlPad = join(hier, 'uitgetikt.html');

/** Vervangt de inhoud tussen start- en eind-marker (de markers blijven staan). */
function vervangSectie(html, start, eind, inhoud) {
  const s = html.indexOf(start);
  const e = html.indexOf(eind);
  if (s === -1 || e === -1 || e < s) {
    console.error(`Marker ${start} ... ${eind} niet gevonden in uitgetikt.html`);
    process.exit(1);
  }
  return html.slice(0, s) + start + '\n' + inhoud + '\n' + eind + html.slice(e + eind.length);
}

// ── uitlees-motor (lib/*.js) ────────────────────────────────────────────────
/** Verwijdert export-keywords en de onderlinge module-import; laat de logica intact. */
function kaalMaken(bron) {
  return bron
    .replace(/^export\s+/gm, '')
    .replace(/^import\s+\{[^}]*\}\s+from\s+'\.\/amounts\.js';\s*$/gm, '')
    .trim();
}
const amounts = kaalMaken(readFileSync(join(hier, 'lib', 'amounts.js'), 'utf8'));
const extract = kaalMaken(readFileSync(join(hier, 'lib', 'extract.js'), 'utf8'));
const motor = `${amounts}\n\n${extract}`;

// ── pdf.js (vendor/*.mjs) ───────────────────────────────────────────────────
// JSON.stringify geeft een veilig JS-stringliteral (escaped quotes, backslashes, newlines).
const pdfMain = JSON.stringify(readFileSync(join(hier, 'vendor', 'pdf.min.mjs'), 'utf8'));
const pdfWorker = JSON.stringify(readFileSync(join(hier, 'vendor', 'pdf.worker.min.mjs'), 'utf8'));
const pdfjs = `const PDFJS_SRC = ${pdfMain};\nconst PDFJS_WORKER_SRC = ${pdfWorker};`;

// ── fonts (vendor/fonts/*.woff2 → base64 @font-face) ────────────────────────
// unicode-ranges exact overgenomen uit de Google-Fonts css2-output. Beide families
// zijn variable fonts: één bestand per subset dekt alle gebruikte gewichten, dus
// één @font-face per subset met een gewicht-range (geen duplicatie van de bytes).
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const LATIN_EXT = 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';
const FONTS = [
  { family: 'Fraunces', gewicht: '400 900', bestand: 'fraunces-latin.woff2', range: LATIN },
  { family: 'Fraunces', gewicht: '400 900', bestand: 'fraunces-latin-ext.woff2', range: LATIN_EXT },
  { family: 'Instrument Sans', gewicht: '400 600', bestand: 'instrument-sans-latin.woff2', range: LATIN },
  { family: 'Instrument Sans', gewicht: '400 600', bestand: 'instrument-sans-latin-ext.woff2', range: LATIN_EXT },
];
const fontFace = (f) => {
  const b64 = readFileSync(join(hier, 'vendor', 'fonts', f.bestand)).toString('base64');
  return `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.gewicht};`
    + `font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');`
    + `unicode-range:${f.range}}`;
};
const fontsCss = FONTS.map(fontFace).join('\n');

// ── inbakken ────────────────────────────────────────────────────────────────
const html = readFileSync(htmlPad, 'utf8');
let nieuw = vervangSectie(html, '// <inline-pdfjs>', '// </inline-pdfjs>', pdfjs);
nieuw = vervangSectie(nieuw, '// <inline-motor>', '// </inline-motor>', motor);
nieuw = vervangSectie(nieuw, '/* <inline-fonts> */', '/* </inline-fonts> */', fontsCss);

if (process.argv.includes('--check')) {
  if (nieuw !== html) {
    console.error('uitgetikt.html is NIET in sync met lib/*.js of vendor/*. Draai: node build.js');
    process.exit(1);
  }
  console.log('inline-pdfjs + inline-motor + inline-fonts in sync met bronbestanden');
} else {
  writeFileSync(htmlPad, nieuw);
  console.log('inline-pdfjs + inline-motor + inline-fonts bijgewerkt in uitgetikt.html');
}
