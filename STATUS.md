# STATUS — Uitgetikt

*Bijgewerkt: 2026-07-18*

**Staat:** Feature-compleet en robuust getest. Deterministische btw-uitlezer, geen AI-model, dependency-vrij, 43 tests groen, 13 fixtures / 0 stille fouten. UI: klikbare/bewerkbare velden (bedragen + nummer + datum), klikbare bestandsnaam, datums genormaliseerd naar DD-MM-JJJJ. Copy sluit aan op de launchpost (trust-hoek, ocr-is-oud ontweken). Nog NIET gepubliceerd.
**Laatste wijziging:** 18-07 — volledig self-contained: pdf.js 4.10.38, de motor én de fonts (base64) worden inline in `uitgetikt.html` gebakken door `build.js`. Nul externe calls, dus de app werkt als los bestand (file://) én offline, en doet niks naar buiten. Bestand: 1.9MB. Daarvoor: datum/nummer invulbaar zodra ze ontbreken; datumkolom-breedte gefixt.
**Volgende acties:**
- [ ] Ralph test in browser: open als LOS BESTAND (dubbelklik) → dropzone werkt + extractie; test offline (wifi uit); check dat de fonts kloppen. Blob-worker/file:// + base64-fonts kon ik alleen headless verifiëren (syntax, exports, woff2-round-trip); browsergedrag bevestigt Ralph.
- [ ] Ralph test nog ~2 dagen (weekend) met echte facturen
- [ ] MAANDAG 21-07 publiceren: GitHub-repo (ralph-oei/uitgetikt) + deploy ralphoei.ai/uitgetikt + launchpost — WACHT OP AKKOORD (naar buiten, onomkeerbaar)
- [ ] Post staat klaar: `projects/AI Consultancy/content/2026-07-17-uitgetikt-linkedin-post.md` (v2, eigenaarshoek). Link in eerste comment.
**Wacht op:** Ralphs test-feedback + go voor publicatie maandag. Reden weekend uitstel: zaterdag/zondag kijkt niemand op LinkedIn.

**Kern:** repo `projects/Uitgetikt/`. Motor = `lib/extract.js` (btw-solver + label-route + tekenbewust voor creditnota's). Onderbouwing "geen library" in `docs/waarom-geen-library.md`.
