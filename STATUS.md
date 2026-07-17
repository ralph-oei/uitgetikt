# STATUS — Uitgetikt

*Bijgewerkt: 2026-07-17*

**Staat:** Functioneel af en op Ralphs 5 facturen bewezen (3 auto / 2 gevlagd / 0 fout, instant). Deterministische btw-solver, geen AI-model, dependency-vrij, 25 tests groen, PII-schoon. Nog NIET gepubliceerd.
**Laatste wijziging:** 17-07 — hele architectuur omgezet van lokaal taalmodel (laadt niet in browser) naar deterministische btw-wiskunde. Beter (5/5 vs 4/5), instant, geen download. Thema volgt nu OS.
**Volgende acties:**
- [x] Klikbare/bewerkbare kandidaten toegevoegd (klik of typ → rij lost op naar groen)
- [ ] Task 11: publiceren naar GitHub (ralph-oei/uitgetikt) + ralphoei.ai — WACHT OP AKKOORD (naar buiten, onomkeerbaar)
- [x] LinkedIn-post geschreven: `projects/AI Consultancy/content/2026-07-17-uitgetikt-linkedin-post.md` (posten NA deploy)
**Wacht op:** Ralphs akkoord voor publicatie (morgen: deploy + repo + post).

**Kern:** repo `projects/Uitgetikt/`. Motor = `lib/extract.js` (btw-solver: van alle bedragen op een factuur past er precies één setje in excl+btw=totaal met btw op 21%/9%). Plan+spec: `docs/plans/2026-07-16-001-feat-uitgetikt-plan.md` (beschrijft nog de model-route — achterhaald door de deterministische pivot; code is leidend).
