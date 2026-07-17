// test/extract.test.js — de deterministische uitlezer. Snel, geen model, draait in CI.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { vindBtwTriple, vindFactuurnummer, vindFactuurdatum, nummerUitBestandsnaam, extraheer } from '../lib/extract.js';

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
  assert.equal(nummerUitBestandsnaam('invoice-72536965.pdf'), '72536965');
  assert.equal(nummerUitBestandsnaam('260247754.pdf'), '260247754');
  assert.equal(nummerUitBestandsnaam('20260512_25710071_ralphoei_ai.pdf'), '25710071');
});

test('nummerUitBestandsnaam: letters-en-cijfers, langste wint, datum genegeerd', () => {
  assert.equal(nummerUitBestandsnaam('Factuur FRI202600483.pdf'), 'FRI202600483');
  assert.equal(nummerUitBestandsnaam('INL26F02996548_A00013354_06242026.pdf'), 'INL26F02996548');
});

test('vindFactuurdatum: kolom-layout pakt de datum, niet het factuurnummer', () => {
  const t = 'Factuurnummer           Factuurdatum        Vervaldatum             Debiteurnummer\nCBEI02109984-4          10-07-2026          03-08-2026              00000001';
  assert.equal(vindFactuurdatum(t), '10-07-2026');
});

test('vindFactuurdatum: tekstuele maand', () => {
  assert.equal(vindFactuurdatum('Factuurdatum                           17 juni 2026'), '17 juni 2026');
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
  const judo = extraheer(fixture('judo-0btw'), 'invoice-72536965.pdf');
  assert.equal(judo.status, 'bevestigd');
  assert.deepEqual([judo.velden.excl, judo.velden.btw, judo.velden.totaal], [76.00, 0, 76.00]);
});

test('extraheer: factuurnummer valt terug op de bestandsnaam als de tekst niks bruikbaars geeft', () => {
  const inl = extraheer(fixture('inl-gemengd'), 'INL26F02996548_A00013354_06242026.pdf');
  assert.equal(inl.velden.factuurnummer, 'INL26F02996548');
  assert.equal(inl.status, 'gevlagd', 'gemengd tarief hoort gevlagd');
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
