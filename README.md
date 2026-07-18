# Uitgetikt

**Je facturen, uitgelezen zonder overtikken. Lokaal, gratis, open source.**

Sleep een stapel factuur-PDF's in de pagina. Je krijgt factuurnummer, datum, bedrag
excl. btw, btw en totaal, als regels die je in je boekhouding plakt.

**Alles gebeurt op je eigen computer. Jouw factuur gaat nergens heen.**

## Hoe het werkt

Geen AI-model, geen download, geen zwarte doos. Een som die je zelf kunt nakijken:

1. **pdf.js** haalt de tekst uit de PDF.
2. **De btw-wiskunde** vindt de bedragen. Btw is in Nederland 21% of 9%. Het bedrag zonder
   btw plus de btw is het totaal, en de btw is een vast deel van dat bedrag. Van alle
   bedragen op een factuur past er precies één setje in die som. Dat setje is de waarheid.
3. **Factuurnummer en datum** komen uit de labels op de factuur.

Vindt 'ie een btw-consistent setje, dan klopt het gegarandeerd, geen gok. Vindt 'ie er
geen (verzekering met assurantiebelasting, gemengd tarief, ongewone opmaak), dan vlagt
'ie de factuur en kijk jij ernaar.

Waarom niet gewoon een taalmodel? Omdat dat niet kan zien dát het ernaast zit. Gemeten op
5 echte facturen: losse regels halen 40% en liegen erover. Een taalmodel haalt 84% en
liegt erover. De btw-wiskunde: nul verkeerde getallen, want wat niet klopt, dat vlagt 'ie.

Een demo mag 84% halen. Iets dat je boekhouding in gaat, mag nooit met overtuiging liegen.

## Draaien

Download `uitgetikt.html` en dubbelklik het. Meer is er niet: pdf.js en de fonts zitten
meegebakken in het bestand, er zijn geen externe scripts en geen server nodig. De pagina
doet nul verzoeken naar buiten. Werkt als los bestand (`file://`) en volledig zonder internet.

## Bouwen

`uitgetikt.html` is een gegenereerd, zelfstandig bestand. De bron staat in `lib/` (de
uitlees-motor, die de tests draaien) en `vendor/` (pdf.js 4.10.38 + de woff2-fonts).
`build.js` bakt alles inline tussen de markers in de HTML:

```bash
npm run build          # genereert uitgetikt.html uit lib/ + vendor/
node build.js --check  # faalt als de HTML niet in sync is (draait ook in npm test)
```

Bewerk de ingebakken code niet met de hand — pas `lib/*.js` aan en draai `npm run build`.

## Tests

```bash
npm test
```

Geen runtime-dependencies. De tests draaien op de ingebouwde test-runner van Node (18+) en
zijn snel, dus ze draaien ook in CI. `npm test` checkt eerst of de HTML in sync is met de
bron. De fixtures in `test/fixtures/` zijn geanonimiseerde versies van echte facturen,
structuur en bedragen intact, persoonsgegevens eruit.

## Wat er niet in zit

Geen accounts, geen server, geen API-key, geen abonnement, geen telemetrie, geen AI-model.
Foto's en scans nog niet: de meeste facturen komen als PDF binnen, daar zit de tekst al in.

MIT.
