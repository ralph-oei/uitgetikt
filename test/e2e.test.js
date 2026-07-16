// test/e2e.test.js — end-to-end belofte-bewaker
//
// Draait het echte model (q4) op alle 5 fixtures door de volledige pijplijn
// (model -> verifieer) en bewaakt de invariant die telt:
//   1. 0 stille fouten — nooit een fout getal als 'bevestigd' doorlaten
//   2. de schoon-gelabelde facturen gaan vanzelf (moneymonk, cbei)
//   3. verzekeringsfacturen worden NOOIT auto-bevestigd (anwb, kna)
//   4. elke vlag is bruikbaar (reden + kandidaten)
//
// De ratio auto/gevlagd wordt bewust NIET hardgecodeerd — die is ruisgevoelig
// op 5 facturen. LANGZAAM op CPU (~4min laden + ~1min/factuur). Uitgesloten uit
// CI; draai handmatig met `node --test test/e2e.test.js`.
import { test, before } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';
import { buildPrompt } from '../lib/prompt.js';
import { verifieer } from '../lib/verify.js';

const truth = JSON.parse(readFileSync(new URL('./fixtures/truth.json', import.meta.url)));
let generator;

before(async () => {
  // dtype q4 (niet q4f16 — die crasht op WebGPU en laadt niet op CPU). Traag op CPU: ~4min laden.
  generator = await pipeline('text-generation', 'onnx-community/Qwen2.5-1.5B-Instruct', { dtype: 'q4', device: 'cpu' });
}, { timeout: 900000 });

async function verwerk(naam) {
  const tekst = readFileSync(new URL(`./fixtures/${naam}.txt`, import.meta.url), 'utf8');
  const prompt = buildPrompt(tekst);
  const out = await generator(prompt, { max_new_tokens: 200, do_sample: false });
  const raw = out[0].generated_text.slice(prompt.length);
  const m = raw.match(/\{[\s\S]*?\}/);
  return verifieer(m ? JSON.parse(m[0]) : {}, tekst);
}

test('DE BELOFTE: 0 stille fouten + vangnetten werken', async () => {
  const status = {};
  const stilleFouten = [];

  for (const [naam, echt] of Object.entries(truth)) {
    const r = await verwerk(naam);
    status[naam] = r.status;

    if (r.status === 'bevestigd') {
      // INVARIANT 1: een bevestigd resultaat dat afwijkt van de waarheid is een STILLE FOUT — de enige onvergeeflijke bug
      for (const [veld, verwacht] of [['excl', echt.excl], ['btw', echt.btw], ['totaal', echt.totaal]]) {
        if (verwacht !== null && Math.abs(r.velden[veld] - verwacht) >= 0.02) {
          stilleFouten.push(`${naam}.${veld}: ${r.velden[veld]} ≠ ${verwacht}`);
        }
      }
    } else {
      // INVARIANT 4: elke vlag moet bruikbaar zijn
      assert.ok(r.reden, `${naam}: een vlag zonder reden is nutteloos`);
      assert.ok(r.kandidaten.length > 0, `${naam}: een vlag zonder kandidaten is een dood spoor`);
    }
  }

  // INVARIANT 1: nul stille fouten, altijd
  assert.deepEqual(stilleFouten, [], `STILLE FOUTEN — dit mag nooit:\n${stilleFouten.join('\n')}`);

  // INVARIANT 2: de schoon-gelabelde facturen gaan vanzelf (anders is het ding waardeloos)
  assert.equal(status.moneymonk, 'bevestigd', 'moneymonk hoort automatisch te gaan');
  assert.equal(status.cbei, 'bevestigd', 'cbei hoort automatisch te gaan (kolomkop + afleider correct verwerkt)');

  // INVARIANT 3: verzekeringsfacturen worden NOOIT auto-bevestigd (assurantiebelasting ≠ btw)
  assert.equal(status.anwb, 'gevlagd', 'anwb (assurantiebelasting) mag nooit auto-bevestigd worden');
  assert.equal(status.kna, 'gevlagd', 'kna (geen btw) mag nooit auto-bevestigd worden');
}, { timeout: 900000 });
