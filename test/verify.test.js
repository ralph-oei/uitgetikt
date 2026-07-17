import { test } from 'node:test';
import assert from 'node:assert';
import { verifieer } from '../lib/verify.js';

const TEKST = 'Te betalen € 141,27\nTotaal excl. btw € 116,75\n21% btw € 24,52';

test('som klopt → bevestigd', () => {
  const r = verifieer({
    factuurnummer: '2026.79647', factuurdatum: '02-07-2026',
    bedrag_excl_btw: '17.50', btw_bedrag: '3.68', totaal: '21.18'
  }, TEKST);
  assert.equal(r.status, 'bevestigd');
  assert.equal(r.velden.totaal, 21.18);
  assert.equal(r.reden, null);
});

test('som klopt binnen 2 cent afrondingsmarge → bevestigd', () => {
  const r = verifieer({ bedrag_excl_btw: '100.00', btw_bedrag: '21.00', totaal: '121.01' }, TEKST);
  assert.equal(r.status, 'bevestigd');
});

test('KNA: btw is eigenlijk assurantiebelasting, som klopt niet → gevlagd', () => {
  const r = verifieer({
    factuurnummer: 'KNA2026130075', bedrag_excl_btw: '96,07', btw_bedrag: '16,68', totaal: '96,07'
  }, TEKST);
  assert.equal(r.status, 'gevlagd');
  assert.match(r.reden, /96,07 \+ 16,68 ≠ 96,07/);
});

test('ANWB: modelonzin wordt gevlagd, niet doorgelaten', () => {
  const r = verifieer({
    bedrag_excl_btw: '184,75', btw_bedrag: '0,69+1,62+28,97=31', totaal: '184,75'
  }, TEKST);
  assert.equal(r.status, 'gevlagd');
});

test('ontbrekend veld → gevlagd, nooit geraden', () => {
  const r = verifieer({ bedrag_excl_btw: '17.50', btw_bedrag: null, totaal: null }, TEKST);
  assert.equal(r.status, 'gevlagd');
  assert.match(r.reden, /ontbreek/i);
});

test('[check] van het model → gevlagd', () => {
  const r = verifieer({ bedrag_excl_btw: '[check]', btw_bedrag: '[check]', totaal: '[check]' }, TEKST);
  assert.equal(r.status, 'gevlagd');
});

test('gevlagd resultaat levert altijd kandidaten om uit te kiezen', () => {
  const r = verifieer({ bedrag_excl_btw: '[check]', btw_bedrag: '[check]', totaal: '[check]' }, TEKST);
  assert.ok(r.kandidaten.length >= 3);
  assert.ok(r.kandidaten.some(k => k.bedrag === 141.27));
});

test('bevestigd resultaat heeft geen kandidaten nodig', () => {
  const r = verifieer({ bedrag_excl_btw: '17.50', btw_bedrag: '3.68', totaal: '21.18' }, TEKST);
  assert.deepEqual(r.kandidaten, []);
});

test('factuurnummer en datum komen ook door bij een vlag op de bedragen', () => {
  const r = verifieer({
    factuurnummer: 'KNA2026130075', factuurdatum: '11-7-2026',
    bedrag_excl_btw: '[check]', btw_bedrag: '[check]', totaal: '96,07'
  }, TEKST);
  assert.equal(r.status, 'gevlagd');
  assert.equal(r.velden.factuurnummer, 'KNA2026130075');
  assert.equal(r.velden.factuurdatum, '11-7-2026');
});

test('guard A: nul/degenererende triple → gevlagd', () => {
  const r = verifieer({ bedrag_excl_btw: '0.00', btw_bedrag: '0.00', totaal: '0.00' }, TEKST);
  assert.equal(r.status, 'gevlagd');
});

test('guard B: btw groter dan excl (omgewisselde velden) → gevlagd', () => {
  const r = verifieer({ bedrag_excl_btw: '21.00', btw_bedrag: '100.00', totaal: '121.00' }, TEKST);
  assert.equal(r.status, 'gevlagd');
});

test('regressie: normale factuur met btw < excl blijft bevestigd', () => {
  const r = verifieer({ bedrag_excl_btw: '17.50', btw_bedrag: '3.68', totaal: '21.18' }, TEKST);
  assert.equal(r.status, 'bevestigd');
});

test('regressie: cbei-achtige factuur blijft bevestigd', () => {
  const r = verifieer({ bedrag_excl_btw: '116.75', btw_bedrag: '24.52', totaal: '141.27' }, TEKST);
  assert.equal(r.status, 'bevestigd');
});
