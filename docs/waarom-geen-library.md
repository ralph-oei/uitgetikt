# Waarom geen bestaande library? (onderzoek 18-07-2026)

Voordat we doorbouwden: bestaan er libraries/componenten die "facturen uitsplitsen"
al oplossen? Onderzoek zegt: niet voor onze harde eis — **volledig in de browser,
geen server, geen API, nooit een fout getal.**

## Het landschap

| Categorie | Voorbeelden | Waarom niet |
|-----------|-------------|-------------|
| Cloud-API's | Mindee, Veryfi, Google Textract, OpenAI/Gemini vision, Eden AI | Sturen je factuur naar een server. Sluit de hele privacy-belofte uit. |
| Template-per-leverancier | invoice2data (Python) | Een YAML-template per leverancier → onderhoudsmoeras boven ~10 leveranciers. Server-side. Wij zijn juist leverancier-agnostisch (btw-wiskunde). |
| Client-side vision-model | **Faturlens** (LFM2-VL 1.6B via transformers.js/WebGPU + deterministische validatielaag) | De architectuur waar wij mee begonnen. Maar: model-download (~de frictie die we weghaalden) én een vision-model kan hallucineren. |
| Client-side OCR | Ticket-Check-Bro (Tesseract.js) | Voor scans/foto's. Relevant voor v2, niet de kern. |

## Twee conclusies

**1. Onze aanpak is de aanbevolen aanpak, niet een uitvinding.** De research (invoicedataextraction.com, npm-ecosysteem) stelt expliciet: er is *geen breed gebruikt npm-pakket dat een factuur-PDF naar gestructureerde velden omzet zonder externe service*, en het aanbevolen deterministische recept is *"pdf-tekst + regex + arithmetische btw-reconciliatie"*. Dat is exact wat `lib/extract.js` doet. Niemand pakte 't in omdat het app-specifiek is (NL-btw-tarieven 21%/9%, de vaste velden). Sound patroon, ongevulde niche.

**2. De enige echte client-side tegenhanger (Faturlens) koos de zwaardere weg.** Vision-model in de browser (download + hallucinatie-risico) waar wij de wiskunde-route namen (geen download, instant, kan niet hallucineren). Dat maakt "ik koos wiskunde boven een model" een verdedigbare keuze, geen naïviteit.

## Wat we wél hergebruiken

- **pdf.js** — de standaard tekstlaag-extractor. Herbouwen we niet.
- **Tesseract.js** — de kant-en-klare client-side OCR voor **scans/foto's** (v2). Als we scans erbij willen, is dat de reuse-plek (zoals Ticket-Check-Bro doet).

## Kijkwerk

- Faturlens: https://github.com/YASSERRMD/Faturlens (dichtstbijzijnde ziel; vision-model vs onze btw-wiskunde)
- invoice2data: https://github.com/invoice-x/invoice2data (template-per-leverancier, waarom dat niet schaalt)

**Bottom line:** we bouwen het wiel dat niet bestaat voor deze specifieke as (browser +
geen server + nooit fout getal + NL-btw), met de standaard-componenten (pdf.js) waar
die passen. Niet opnieuw uitgevonden — ingevuld.
