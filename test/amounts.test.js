import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { parseBedrag, isCheck, formatBedrag, vindKandidaten } from '../lib/amounts.js';

test('parseBedrag: Nederlands formaat', () => {
  assert.equal(parseBedrag('18,15'), 18.15);
  assert.equal(parseBedrag('1.234,56'), 1234.56);
  assert.equal(parseBedrag('€ 141,27'), 141.27);
  assert.equal(parseBedrag('EUR 184,75'), 184.75);
});

test('parseBedrag: punt-decimaal (wat het model teruggeeft)', () => {
  assert.equal(parseBedrag('18.15'), 18.15);
  assert.equal(parseBedrag('17.50'), 17.5);
  assert.equal(parseBedrag(96.07), 96.07);
});

test('parseBedrag: negatieve bedragen', () => {
  assert.equal(parseBedrag('-51,69'), -51.69);
});

test('parseBedrag: onparseerbaar wordt null, niet 0', () => {
  assert.equal(parseBedrag(null), null);
  assert.equal(parseBedrag(''), null);
  assert.equal(parseBedrag('[check]'), null);
  assert.equal(parseBedrag('n.v.t.'), null);
});

test('parseBedrag: modelonzin wordt null, niet een getal', () => {
  // exact wat qwen2.5:1.5b bij de ANWB-factuur produceerde
  assert.equal(parseBedrag('0,69+1,62+28,97=31'), null);
});

test('isCheck herkent de vlag', () => {
  assert.equal(isCheck('[check]'), true);
  assert.equal(isCheck('[CHECK]'), true);
  assert.equal(isCheck(' [check] '), true);
  assert.equal(isCheck('18,15'), false);
  assert.equal(isCheck(null), false);
});

test('formatBedrag: float naar NL', () => {
  assert.equal(formatBedrag(18.15), '18,15');
  assert.equal(formatBedrag(1234.56), '1.234,56');
  assert.equal(formatBedrag(17.5), '17,50');
});

test('vindKandidaten: vindt € en EUR', () => {
  const tekst = `Totaal excl. btw    € 116,75
21% btw over € 116,75    € 24,52
Te betalen               € 141,27`;
  const k = vindKandidaten(tekst).map(x => x.bedrag);
  assert.deepEqual(k, [141.27, 116.75, 24.52]);
});

test('vindKandidaten: EUR-notatie (ANWB)', () => {
  const tekst = `BTW NL 9% over 7,72     EUR    0,69
 Bedrag te voldoen:      EUR 184,75`;
  const k = vindKandidaten(tekst).map(x => x.bedrag);
  assert.ok(k.includes(184.75));
  assert.ok(k.includes(0.69));
});

test('vindKandidaten: geeft de regel mee zodat de gebruiker context ziet', () => {
  const tekst = `Te betalen               € 141,27`;
  assert.match(vindKandidaten(tekst)[0].regel, /Te betalen/);
});

test('vindKandidaten: ontdubbelt op bedrag', () => {
  const tekst = `Totaal van de factuur   € 141,27
Te betalen              € 141,27`;
  assert.equal(vindKandidaten(tekst).filter(x => x.bedrag === 141.27).length, 1);
});

test('vindKandidaten: echte CBEI-fixture bevat de afleiders én het juiste totaal', () => {
  const tekst = readFileSync(new URL('./fixtures/cbei.txt', import.meta.url), 'utf8');
  const bedragen = vindKandidaten(tekst).map(x => x.bedrag);
  assert.ok(bedragen.includes(141.27), 'het echte totaal');
  assert.ok(bedragen.includes(116.75), 'excl btw');
  assert.ok(bedragen.includes(24.52), 'btw');
  assert.ok(bedragen.includes(146.35), 'de afleider van pagina 2 hoort er ook in te zitten');
});

test('vindKandidaten: punt als decimaalteken', () => {
  const k = vindKandidaten('Totaal exclusief BTW  € 125.00\nBTW 21%  € 26.25\nTotaal  € 151.25').map(x => x.bedrag);
  assert.ok(k.includes(125.00) && k.includes(26.25) && k.includes(151.25));
});

test('vindKandidaten: bedrag gewrapt na euroteken naar volgende regel', () => {
  const k = vindKandidaten('Totaal, incl. btw    €\n42,45').map(x => x.bedrag);
  assert.ok(k.includes(42.45), 'moet 42,45 vinden ondanks de regelbreuk');
});

test('vindKandidaten: fallback voor bedragen zonder valutateken', () => {
  const tekst = 'Bedrag in €\nInschrijfvergoeding        85,15\nSubtotaal                  85,15\nBtw                         0,00';
  const k = vindKandidaten(tekst).map(x => x.bedrag);
  assert.ok(k.includes(85.15) && k.includes(0.00), 'moet losse bedragen vinden als er geen euroteken staat');
});
