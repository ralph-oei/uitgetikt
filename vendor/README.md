# vendor/

Externe code die `build.js` inline in `uitgetikt.html` bakt, zodat de app één
zelfstandig bestand blijft (geen CDN, werkt op `file://` en offline).

- **pdf.min.mjs** / **pdf.worker.min.mjs** — [pdf.js](https://github.com/mozilla/pdf.js)
  4.10.38, © Mozilla, Apache-2.0. Haalt de tekstlaag uit een PDF. De licentietekst
  staat in de bestanden zelf (`@licstart` … `@licend`).

Bijwerken: vervang de twee bestanden door een nieuwe versie en draai `npm run build`.
