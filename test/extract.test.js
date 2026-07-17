// test/extract.test.js — de deterministische uitlezer. Snel, geen model, draait in CI.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { vindBtwTriple, vindFactuurnummer, vindFactuurdatum, extraheer } from '../lib/extract.js';

const fixture = (naam) => readFileSync(new URL(`./fixtures/${naam}.txt`, import.meta.url), 'utf8');
const truth = JSON.parse(readFileSync(new URL('./fixtures/truth.json', import.meta.url)));

test('vindBtwTriple: standaard 21%-factuur', () => {
  const t = vindBtwTriple([21.18, 17.50, 3.68]);
  assert.deepEqual(t, { excl: 17.50, btw: 3.68, totaal: 21.18 });
});

test('vindBtwTriple: 9%-tarief', () => {
  const t = vindBtwTriple([109.00, 100.00, 9.00]);
  assert.deepEqual(t, { excl: 100.00, btw: 9.00, totaal: 109.00 });
});

test('vindBtwTriple: verwerpt een som die geen btw-verhouding is (de cbei pagina-2 afleider)', () => {
  // 86,24 + 60,11 = 146,35 klopt als som, maar 60,11/86,24 = 70% is geen btw-tarief
  const t = vindBtwTriple([146.35, 86.24, 60.11, 141.27, 116.75, 24.52]);
  assert.deepEqual(t, { excl: 116.75, btw: 24.52, totaal: 141.27 }); // pakt de echte 21%-triple
});

test('vindBtwTriple: kiest het hoogste totaal (factuurtotaal, niet een regel-subtotaal)', () => {
  // twee geldige 21%-triples: regel 50+10.5=60.5 en totaal 100+21=121
  const t = vindBtwTriple([60.50, 50.00, 10.50, 121.00, 100.00, 21.00]);
  assert.equal(t.totaal, 121.00);
});

test('vindBtwTriple: geen btw-triple → null (verzekering, assurantiebelasting)', () => {
  // kna: totaal 96,07, assurantiebelasting 16,68 — 16,68/79,39 = 21% maar 79,39 staat niet los op de factuur
  assert.equal(vindBtwTriple([96.07, 9.08, 48.58, 38.41, 16.68]), null);
});

test('vindBtwTriple: reverse-charge (btw 0) → null, wordt gevlagd', () => {
  assert.equal(vindBtwTriple([100.00]), null);
});

test('vindFactuurnummer: inline met dubbele punt', () => {
  assert.equal(vindFactuurnummer('Factuurnummer : 2026.79647    Factuurdatum : 02-07-2026'), '2026.79647');
});

test('vindFactuurnummer: kolom-layout (waarde op de regel eronder)', () => {
  const t = 'Factuurnummer           Factuurdatum        Vervaldatum             Debiteurnummer\nCBEI02109984-4          10-07-2026          03-08-2026              00000001';
  assert.equal(vindFactuurnummer(t), 'CBEI02109984-4');
});

test('vindFactuurdatum: kolom-layout pakt de datum, niet het factuurnummer', () => {
  const t = 'Factuurnummer           Factuurdatum        Vervaldatum             Debiteurnummer\nCBEI02109984-4          10-07-2026          03-08-2026              00000001';
  assert.equal(vindFactuurdatum(t), '10-07-2026');
});

test('vindFactuurdatum: tekstuele maand', () => {
  assert.equal(vindFactuurdatum('Factuurdatum                           17 juni 2026'), '17 juni 2026');
});

test('extraheer: bevestigd resultaat heeft geen kandidaten, gevlagd wel', () => {
  const bev = extraheer(fixture('moneymonk'));
  assert.equal(bev.status, 'bevestigd');
  assert.deepEqual(bev.kandidaten, []);
  const vlag = extraheer(fixture('kna'));
  assert.equal(vlag.status, 'gevlagd');
  assert.ok(vlag.kandidaten.length > 0, 'een vlag moet kandidaten tonen');
  assert.ok(vlag.reden, 'een vlag moet een reden hebben');
});

test('DE BELOFTE: alle 5 fixtures — 0 stille fouten, juiste velden bij bevestigd', () => {
  const stilleFouten = [];
  const status = {};
  for (const [naam, echt] of Object.entries(truth)) {
    const r = extraheer(fixture(naam));
    status[naam] = r.status;
    if (r.status === 'bevestigd') {
      for (const [veld, verwacht] of [['excl', echt.excl], ['btw', echt.btw], ['totaal', echt.totaal]]) {
        if (verwacht !== null && Math.abs(r.velden[veld] - verwacht) >= 0.02) {
          stilleFouten.push(`${naam}.${veld}: ${r.velden[veld]} ≠ ${verwacht}`);
        }
      }
    }
  }
  assert.deepEqual(stilleFouten, [], `STILLE FOUTEN — dit mag nooit:\n${stilleFouten.join('\n')}`);
  // de schone facturen gaan vanzelf
  assert.equal(status.zo, 'bevestigd');
  assert.equal(status.moneymonk, 'bevestigd');
  assert.equal(status.cbei, 'bevestigd');
  // verzekeringen worden nooit auto-bevestigd
  assert.equal(status.anwb, 'gevlagd');
  assert.equal(status.kna, 'gevlagd');
});

test('extraheer: factuurnummer + datum uit alle 5 fixtures', () => {
  for (const [naam, echt] of Object.entries(truth)) {
    const r = extraheer(fixture(naam));
    assert.equal(r.velden.factuurnummer, echt.nr, `${naam}: factuurnummer`);
    assert.equal(
      (r.velden.factuurdatum || '').replace(/\s+/g, ' '),
      echt.datum.replace(/\s+/g, ' '),
      `${naam}: factuurdatum`
    );
  }
});
