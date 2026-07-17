// test/extract.test.js — de deterministische uitlezer. Snel, geen model, draait in CI.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { vindBtwTriple, vindGelabeldTriple, vindFactuurnummer, vindFactuurdatum, normaliseerDatum, nummerUitBestandsnaam, extraheer } from '../lib/extract.js';

const fixture = (naam) => readFileSync(new URL(`./fixtures/${naam}.txt`, import.meta.url), 'utf8');
const truth = JSON.parse(readFileSync(new URL('./fixtures/truth.json', import.meta.url)));
const k = (bedrag, regel = '') => ({ bedrag, regel });

test('vindBtwTriple: standaard 21%-factuur', () => {
  const t = vindBtwTriple([k(21.18, 'Totaal'), k(17.50, 'excl'), k(3.68, 'BTW 21% 3,68')]);
  assert.deepEqual(t, { excl: 17.50, btw: 3.68, totaal: 21.18 });
});

test('vindBtwTriple: 9%-tarief', () => {
  const t = vindBtwTriple([k(109.00, 'Totaal'), k(100.00, 'excl'), k(9.00, 'btw 9% 9,00')]);
  assert.deepEqual(t, { excl: 100.00, btw: 9.00, totaal: 109.00 });
});

test('vindBtwTriple: btw-bedrag zonder btw-label wordt niet vertrouwd (voorkomt toevalstreffer)', () => {
  // 5,36 + 0,49 = 5,85 en 0,49/5,36 ≈ 9%, maar 0,49 is een regeltotaal, geen btw
  const t = vindBtwTriple([k(5.85, 'Totaalbedrag'), k(5.36, 'Straatparkeren'), k(0.49, 'Transactiekosten 21%')]);
  assert.equal(t, null);
});

test('vindBtwTriple: verwerpt de cbei pagina-2 afleider (geen btw-verhouding)', () => {
  const t = vindBtwTriple([
    k(146.35, 'leveringskosten totaal'), k(86.24, 'Stroomverbruik'), k(60.11, 'Energiebelasting'),
    k(141.27, 'Te betalen'), k(116.75, 'Totaal excl btw'), k(24.52, '21% btw over 116,75'),
  ]);
  assert.deepEqual(t, { excl: 116.75, btw: 24.52, totaal: 141.27 });
});

test('vindBtwTriple: kiest het hoogste totaal (factuurtotaal, niet een regel-subtotaal)', () => {
  const t = vindBtwTriple([
    k(60.50, 'regel'), k(50.00, 'regel'), k(10.50, 'btw 10,50'),
    k(121.00, 'Totaal'), k(100.00, 'excl'), k(21.00, 'btw 21% 21,00'),
  ]);
  assert.equal(t.totaal, 121.00);
});

test('vindBtwTriple: leidt excl af uit totaal en btw als excl niet los geprint staat (9%)', () => {
  // FRI: totaal 42,45 incl, waarvan btw 3,51 → excl 38,94 (niet apart geprint)
  const t = vindBtwTriple([k(42.45, 'Totaal, incl. btw'), k(37.50, 'Subtotaal'), k(4.95, 'Verzending'), k(3.51, 'Waarvan Btw 3,51')]);
  assert.deepEqual(t, { excl: 38.94, btw: 3.51, totaal: 42.45 });
});

test('vindBtwTriple: assurantiebelasting is geen btw, dus geen triple (verzekering)', () => {
  // 16,68 / 79,39 ≈ 21%, maar 't is assurantiebelasting → mag niet bevestigd worden
  const t = vindBtwTriple([k(96.07, 'Totaal'), k(48.58, 'regel'), k(16.68, 'Waarvan assurantiebelasting 16,68')]);
  assert.equal(t, null);
});

test('vindFactuurnummer: inline met dubbele punt', () => {
  assert.equal(vindFactuurnummer('Factuurnummer : 2026.79647    Factuurdatum : 02-07-2026'), '2026.79647');
});

test('vindFactuurnummer: kolom-layout (waarde op de regel eronder)', () => {
  const t = 'Factuurnummer           Factuurdatum        Vervaldatum             Debiteurnummer\nCBEI02109984-4          10-07-2026          03-08-2026              00000001';
  assert.equal(vindFactuurnummer(t), 'CBEI02109984-4');
});

test('vindFactuurnummer: negeert een waarde zonder cijfer (bijv. een plaatsnaam)', () => {
  assert.equal(vindFactuurnummer('Factuurnummer:                 Voorburg'), null);
});

test('nummerUitBestandsnaam: cijfers-nummer, woorden en datum eruit', () => {
  assert.equal(nummerUitBestandsnaam('invoice-10000001.pdf'), '10000001');
  assert.equal(nummerUitBestandsnaam('20000002.pdf'), '20000002');
  assert.equal(nummerUitBestandsnaam('20260512_10000003_voorbeeld.pdf'), '10000003');
});

test('nummerUitBestandsnaam: letters-en-cijfers, langste wint, datum genegeerd', () => {
  assert.equal(nummerUitBestandsnaam('Factuur ABC202600001.pdf'), 'ABC202600001');
  assert.equal(nummerUitBestandsnaam('INL00F00000001_A00000002_06242026.pdf'), 'INL00F00000001');
});

test('normaliseerDatum: alle formats → DD-MM-JJJJ', () => {
  assert.equal(normaliseerDatum('04/07/2026'), '04-07-2026');
  assert.equal(normaliseerDatum('18-09-2024'), '18-09-2024');
  assert.equal(normaliseerDatum('2026-07-04'), '04-07-2026');   // ISO
  assert.equal(normaliseerDatum('26-05-26'), '26-05-2026');     // 2-cijfer jaar
  assert.equal(normaliseerDatum('1 april 2026'), '01-04-2026'); // tekstmaand
  assert.equal(normaliseerDatum('17 juni 2026'), '17-06-2026');
  assert.equal(normaliseerDatum('geen datum'), null);
});

test('vindFactuurdatum: valt terug op de eerste echte datum als er geen label is', () => {
  assert.equal(vindFactuurdatum('Voorbeeld BV\n18-09-2024\nOmschrijving'), '18-09-2024');
});

test('vindFactuurdatum: kiest de factuurdatum, niet de vervaldatum', () => {
  const t = 'Vervaldatum 09-07-2026\nFactuurdatum 02-07-2026';
  assert.equal(vindFactuurdatum(t), '02-07-2026');
});

test('vindFactuurdatum: negeert een losse vervaldatum als er geen factuurdatum is', () => {
  assert.equal(vindFactuurdatum('Vervaldatum: 09-07-2026\nBedrag € 100,00'), null);
});

test('vindFactuurdatum: kolom-layout pakt de datum, niet het factuurnummer', () => {
  const t = 'Factuurnummer           Factuurdatum        Vervaldatum             Debiteurnummer\nCBEI02109984-4          10-07-2026          03-08-2026              00000001';
  assert.equal(vindFactuurdatum(t), '10-07-2026');
});

test('vindFactuurdatum: tekstuele maand', () => {
  assert.equal(vindFactuurdatum('Factuurdatum                           17 juni 2026'), '17-06-2026');
});

test('extraheer: bevestigd resultaat heeft geen kandidaten, gevlagd wel', () => {
  const bev = extraheer(fixture('moneymonk'), 'moneymonk.pdf');
  assert.equal(bev.status, 'bevestigd');
  assert.deepEqual(bev.kandidaten, []);
  const vlag = extraheer(fixture('kna'), 'kna.pdf');
  assert.equal(vlag.status, 'gevlagd');
  assert.ok(vlag.kandidaten.length > 0, 'een vlag moet kandidaten tonen');
  assert.ok(vlag.reden, 'een vlag moet een reden hebben');
});

test('extraheer: btw-vrije factuur (vrijgesteld/geen btw) → excl = totaal, btw 0', () => {
  const judo = extraheer(fixture('judo-0btw'), 'invoice-10000001.pdf');
  assert.equal(judo.status, 'bevestigd');
  assert.deepEqual([judo.velden.excl, judo.velden.btw, judo.velden.totaal], [76.00, 0, 76.00]);
});

test('extraheer: factuurnummer valt terug op de bestandsnaam als de tekst niks bruikbaars geeft', () => {
  const inl = extraheer(fixture('inl-gemengd'), 'INL00F00000001_A00000002_06242026.pdf');
  assert.equal(inl.velden.factuurnummer, 'INL00F00000001');
  assert.equal(inl.status, 'gevlagd', 'gemengd tarief hoort gevlagd');
});

test('vindGelabeldTriple: gemengd tarief met gelabeld staatje (label wint van tarief)', () => {
  const t = vindGelabeldTriple([
    k(29.11, 'Totaal'), k(26.20, 'Totaal (excl. btw)'), k(2.91, 'Totaal btw'),
    k(21.60, 'Totaal producten'), k(4.60, 'Verzendkosten'),
  ]);
  assert.deepEqual(t, { excl: 26.20, btw: 2.91, totaal: 29.11 });
});

test('vindGelabeldTriple: 0% btw via Subtotaal + BTW Bedragen', () => {
  const t = vindGelabeldTriple([k(179.50, 'Voordeelkaart  |  Subtotaal  |  Totaal'), k(0, 'BTW Bedragen')]);
  assert.deepEqual(t, { excl: 179.50, btw: 0, totaal: 179.50 });
});

test('vindBtwTriple: creditnota met negatieve bedragen (21%)', () => {
  const t = vindBtwTriple([k(-9.95, 'Totaal incl. BTW'), k(-8.22, 'Totaal excl. BTW'), k(-1.73, 'BTW 21%')]);
  assert.deepEqual(t, { excl: -8.22, btw: -1.73, totaal: -9.95 });
});

test('nummerUitBestandsnaam: rand-tekens eraf (#)', () => {
  assert.equal(nummerUitBestandsnaam('#IN000001.pdf'), 'IN000001');
});

test('vindFactuurnummer: creditnota-nummer', () => {
  assert.equal(vindFactuurnummer('Creditnota INV00001\nOmschrijving'), 'INV00001');
});

test('DE BELOFTE: alle fixtures — 0 stille fouten, juiste velden bij bevestigd', () => {
  const stilleFouten = [];
  for (const [naam, echt] of Object.entries(truth)) {
    const r = extraheer(fixture(naam), echt.bestand || `${naam}.pdf`);
    if (r.status === 'bevestigd') {
      for (const [veld, verwacht] of [['excl', echt.excl], ['btw', echt.btw], ['totaal', echt.totaal]]) {
        if (verwacht !== null && Math.abs(r.velden[veld] - verwacht) >= 0.02) {
          stilleFouten.push(`${naam}.${veld}: ${r.velden[veld]} ≠ ${verwacht}`);
        }
      }
      assert.equal(r.status, echt.verwacht, `${naam}: bevestigd maar waarheid zegt ${echt.verwacht}`);
    } else {
      assert.equal(echt.verwacht, 'gevlagd', `${naam}: gevlagd maar waarheid zegt ${echt.verwacht}`);
    }
  }
  assert.deepEqual(stilleFouten, [], `STILLE FOUTEN — dit mag nooit:\n${stilleFouten.join('\n')}`);
});

test('extraheer: factuurnummer + datum uit de originele fixtures', () => {
  for (const naam of ['zo', 'moneymonk', 'cbei', 'anwb', 'kna']) {
    const echt = truth[naam];
    const r = extraheer(fixture(naam), `${naam}.pdf`);
    assert.equal(r.velden.factuurnummer, echt.nr, `${naam}: factuurnummer`);
    assert.equal(
      (r.velden.factuurdatum || '').replace(/\s+/g, ' '),
      echt.datum.replace(/\s+/g, ' '),
      `${naam}: factuurdatum`
    );
  }
});
