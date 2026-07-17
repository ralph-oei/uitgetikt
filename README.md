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

Open `uitgetikt.html` in een moderne browser. Werkt meteen, niks te installeren, niks te
downloaden. Draai lokaal met `python3 -m http.server` en open de pagina, of host het als
statische bestanden.

## Tests

```bash
npm test
```

Geen dependencies. De tests draaien op de ingebouwde test-runner van Node (3.12+) en
zijn snel, dus ze draaien ook in CI. De fixtures in `test/fixtures/` zijn geanonimiseerde
versies van echte facturen, structuur en bedragen intact, persoonsgegevens eruit.

## Wat er niet in zit

Geen accounts, geen server, geen API-key, geen abonnement, geen telemetrie, geen AI-model.
Foto's en scans nog niet: de meeste facturen komen als PDF binnen, daar zit de tekst al in.

MIT.
