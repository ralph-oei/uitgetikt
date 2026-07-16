# Uitgetikt

**Je facturen, uitgelezen zonder overtikken. Lokaal, gratis, open source.**

Sleep een stapel factuur-PDF's in de pagina. Je krijgt factuurnummer, datum, bedrag
excl. btw, btw en totaal, als regels die je in je boekhouding plakt.

**Het model komt naar jou toe. Jouw factuur gaat nergens heen.**

## Hoe het werkt

Drie lagen die elkaar controleren:

1. **pdf.js** haalt de tekst uit de PDF. Deterministisch.
2. **Qwen2.5-1.5B** (lokaal, via WebGPU) stelt de velden voor. Dit is de laag die mag gokken.
3. **De rekensom** controleert dat voorstel: `excl + btw = totaal`. Klopt 't? Bevestigd.
   Klopt 't niet? Dan zegt 'ie dat, met de bedragen van de factuur ernaast.

Waarom zo? Omdat een taalmodel niet kan zien dát het ernaast zit. Gemeten op 5 echte
facturen: regels alleen halen 40% en liegen erover. Het model alleen haalt 84% en
liegt erover. Samen: nul verkeerde getallen, wat 'ie niet zeker weet, dat vlagt 'ie,
en dan kijk jij 5 seconden.

Een demo mag 84% halen. Iets dat je boekhouding in gaat, mag nooit met overtuiging liegen.

## Draaien

Open `uitgetikt.html` in Chrome of Edge (WebGPU). Eerste keer downloadt 'ie het model
(1,7 GB, eenmalig, dtype q4). Daarna werkt 't offline.

## Tests

```bash
npm install
npm test          # pure functies, snel
npm run test:model # het echte model tegen 5 factuurfixtures (traag)
```

De fixtures in `test/fixtures/` zijn geanonimiseerde versies van echte facturen,
structuur en bedragen intact, persoonsgegevens eruit.

## Wat er niet in zit

Geen accounts, geen server, geen API-key, geen abonnement, geen telemetrie.
Foto's en scans nog niet: de meeste facturen komen als PDF binnen.

MIT.
