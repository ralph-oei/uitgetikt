// test/model.test.js
import { test, before } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';
import { buildPrompt } from '../lib/prompt.js';

const truth = JSON.parse(readFileSync(new URL('./fixtures/truth.json', import.meta.url)));
let generator;

before(async () => {
  generator = await pipeline('text-generation', 'onnx-community/Qwen2.5-1.5B-Instruct', { dtype: 'q4f16' });
}, { timeout: 600000 });

async function extract(naam) {
  const tekst = readFileSync(new URL(`./fixtures/${naam}.txt`, import.meta.url), 'utf8');
  const out = await generator(buildPrompt(tekst), { max_new_tokens: 200, do_sample: false });
  const raw = out[0].generated_text.slice(buildPrompt(tekst).length);
  const m = raw.match(/\{[\s\S]*?\}/);
  return m ? JSON.parse(m[0]) : {};
}

test('q4f16 haalt het factuurnummer uit alle 5 fixtures', async () => {
  for (const naam of Object.keys(truth)) {
    const got = await extract(naam);
    assert.equal(String(got.factuurnummer), truth[naam].nr, `${naam}: factuurnummer`);
  }
}, { timeout: 300000 });

test('q4f16 haalt de bedragen uit de 3 reguliere facturen', async () => {
  for (const naam of ['zo', 'moneymonk', 'cbei']) {
    const got = await extract(naam);
    const num = (v) => parseFloat(String(v).replace(',', '.'));
    assert.ok(Math.abs(num(got.totaal) - truth[naam].totaal) < 0.02, `${naam}: totaal was ${got.totaal}, verwacht ${truth[naam].totaal}`);
    assert.ok(Math.abs(num(got.bedrag_excl_btw) - truth[naam].excl) < 0.02, `${naam}: excl was ${got.bedrag_excl_btw}, verwacht ${truth[naam].excl}`);
    assert.ok(Math.abs(num(got.btw_bedrag) - truth[naam].btw) < 0.02, `${naam}: btw was ${got.btw_bedrag}, verwacht ${truth[naam].btw}`);
  }
}, { timeout: 300000 });
