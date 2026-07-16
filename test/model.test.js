// test/model.test.js — GATE smoke test (dtype q4)
//
// Draait het echte browser-model in Node om te bevestigen dat het laadt en de
// robuuste velden leest. LANGZAAM op CPU (model laadt ~4 min, ~1 min per
// factuur) — daarom uitgesloten uit CI (zie .github/workflows/ci.yml) en alleen
// handmatig via `npm run test:model`.
//
// Gate-verdict (16-07-2026, q4, node/cpu): factuurnummers 5/5; moneymonk + cbei
// bedragen volledig correct; zo's excl wordt misgelezen (18,15 i.p.v. 15,00) en
// door de rekenvalidatie in verify.js terecht gevlagd. De end-to-end invariant
// (0 stille fouten) wordt bewaakt in test/e2e.test.js, niet hier.
import { test, before } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';
import { buildPrompt } from '../lib/prompt.js';

const truth = JSON.parse(readFileSync(new URL('./fixtures/truth.json', import.meta.url)));
let generator;

before(async () => {
  generator = await pipeline('text-generation', 'onnx-community/Qwen2.5-1.5B-Instruct', { dtype: 'q4', device: 'cpu' });
}, { timeout: 900000 });

async function extract(naam) {
  const tekst = readFileSync(new URL(`./fixtures/${naam}.txt`, import.meta.url), 'utf8');
  const prompt = buildPrompt(tekst);
  const out = await generator(prompt, { max_new_tokens: 200, do_sample: false });
  const raw = out[0].generated_text.slice(prompt.length);
  const m = raw.match(/\{[\s\S]*?\}/);
  return m ? JSON.parse(m[0]) : {};
}

test('q4 haalt het factuurnummer uit alle 5 fixtures', async () => {
  for (const naam of Object.keys(truth)) {
    const got = await extract(naam);
    assert.equal(String(got.factuurnummer), truth[naam].nr, `${naam}: factuurnummer`);
  }
}, { timeout: 900000 });

test('q4 leest de bedragen van de schoon-gelabelde facturen (moneymonk, cbei)', async () => {
  const num = (v) => parseFloat(String(v).replace(',', '.'));
  for (const naam of ['moneymonk', 'cbei']) {
    const got = await extract(naam);
    assert.ok(Math.abs(num(got.totaal) - truth[naam].totaal) < 0.02, `${naam}: totaal was ${got.totaal}, verwacht ${truth[naam].totaal}`);
    assert.ok(Math.abs(num(got.bedrag_excl_btw) - truth[naam].excl) < 0.02, `${naam}: excl was ${got.bedrag_excl_btw}, verwacht ${truth[naam].excl}`);
    assert.ok(Math.abs(num(got.btw_bedrag) - truth[naam].btw) < 0.02, `${naam}: btw was ${got.btw_bedrag}, verwacht ${truth[naam].btw}`);
  }
}, { timeout: 600000 });
