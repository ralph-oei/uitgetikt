// build.js — bakt alles wat de app nodig heeft inline in uitgetikt.html, zodat het
// één zelfstandig bestand is dat als los bestand (file://) én zonder internet werkt.
// Browsers blokkeren lokale ES-module-imports via file://, en een gefaalde import
// (lokaal OF van een CDN dat offline/geblokkeerd is) legt het hele script plat — dan
// is de dropzone dood. Daarom: nul externe imports.
//
// Twee inline-secties, elk tussen markers:
//   <inline-pdfjs>  ← vendor/pdf.min.mjs + vendor/pdf.worker.min.mjs (v4.10.38)
//   <inline-motor>  ← lib/amounts.js + lib/extract.js (de bron die de tests draaien)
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

/** Vervangt de inhoud tussen `// <naam>` en `// </naam>` (markers blijven staan). */
function vervangSectie(html, naam, inhoud) {
  const start = `// <${naam}>`;
  const eind = `// </${naam}>`;
  const s = html.indexOf(start);
  const e = html.indexOf(eind);
  if (s === -1 || e === -1 || e < s) {
    console.error(`Marker <${naam}> ... </${naam}> niet gevonden in uitgetikt.html`);
    process.exit(1);
  }
  return html.slice(0, s) + start + '\n' + inhoud + '\n' + eind + html.slice(e + eind.length);
}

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

// JSON.stringify geeft een veilig JS-stringliteral (escaped quotes, backslashes, newlines).
const pdfMain = JSON.stringify(readFileSync(join(hier, 'vendor', 'pdf.min.mjs'), 'utf8'));
const pdfWorker = JSON.stringify(readFileSync(join(hier, 'vendor', 'pdf.worker.min.mjs'), 'utf8'));
const pdfjs = `const PDFJS_SRC = ${pdfMain};\nconst PDFJS_WORKER_SRC = ${pdfWorker};`;

const html = readFileSync(htmlPad, 'utf8');
let nieuw = vervangSectie(html, 'inline-pdfjs', pdfjs);
nieuw = vervangSectie(nieuw, 'inline-motor', motor);

if (process.argv.includes('--check')) {
  if (nieuw !== html) {
    console.error('uitgetikt.html is NIET in sync met lib/*.js of vendor/*. Draai: node build.js');
    process.exit(1);
  }
  console.log('inline-pdfjs + inline-motor in sync met bronbestanden');
} else {
  writeFileSync(htmlPad, nieuw);
  console.log('inline-pdfjs + inline-motor bijgewerkt in uitgetikt.html');
}
