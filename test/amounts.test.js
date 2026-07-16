import { test } from 'node:test';
import assert from 'node:assert';
import { parseBedrag, isCheck, formatBedrag } from '../lib/amounts.js';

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
