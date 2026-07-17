// lib/model.js
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/+esm';
import { buildPrompt } from './prompt.js';

const MODEL_ID = 'onnx-community/Qwen2.5-1.5B-Instruct';
let generator = null;
let status = 'leeg';
let laadPromise = null;

export function modelStatus() { return status; }

function maakProgressCallback(onProgress, prefix) {
  const perFile = new Map();
  return (p) => {
    if (p.status === 'progress' && p.total) {
      perFile.set(p.file, { loaded: p.loaded, total: p.total });
      let loaded = 0, total = 0;
      for (const v of perFile.values()) { loaded += v.loaded; total += v.total; }
      const pct = total ? Math.round((loaded / total) * 100) : 0;
      onProgress(pct, `${prefix}${pct}%, eenmalig`);
    } else if (p.status === 'ready') {
      onProgress(100, 'Model voorbereiden, dit kan even duren…');
    }
  };
}

async function bouw(device, onProgress, prefix) {
  return pipeline('text-generation', MODEL_ID, {
    dtype: 'q4',
    device,
    progress_callback: maakProgressCallback(onProgress, prefix),
  });
}

/**
 * Laadt het model. Probeert eerst WebGPU (snel); lukt dat niet, dan WASM (traag maar werkt).
 * onProgress krijgt echte percentages — zonder balk lijkt dit vastgelopen.
 */
export async function laadModel(onProgress = () => {}) {
  if (status === 'klaar') return;
  if (laadPromise) return laadPromise;   // voorkom dat een tweede drop het laden herstart

  laadPromise = (async () => {
    status = 'laden';

    if ('gpu' in navigator) {
      try {
        generator = await bouw('webgpu', onProgress, 'Model downloaden… ');
        status = 'klaar';
        onProgress(100, 'Klaar');
        return;
      } catch (e) {
        // WebGPU faalde (bekend probleem met sommige GPU's/drivers). Val terug op WASM.
        console.warn('[Uitgetikt] WebGPU werkte niet, overschakelen naar WASM:', e);
        onProgress(100, 'WebGPU lukt niet op deze machine, overschakelen naar de langzamere modus…');
      }
    }

    try {
      generator = await bouw('wasm', onProgress, 'Model laden (langzamere modus)… ');
      status = 'klaar';
      onProgress(100, 'Klaar (langzamere modus: deze machine gebruikt geen WebGPU)');
    } catch (e) {
      status = 'fout';
      laadPromise = null;   // sta een nieuwe poging toe
      throw e;
    }
  })();

  return laadPromise;
}

/** Geeft het ruwe voorstel van het model. Verifieren gebeurt elders — dit is de laag die mag gokken. */
export async function leesFactuur(factuurtekst) {
  if (status !== 'klaar') throw new Error('model nog niet geladen');
  const prompt = buildPrompt(factuurtekst);
  const out = await generator(prompt, { max_new_tokens: 200, do_sample: false });
  const raw = out[0].generated_text.slice(prompt.length);
  const m = raw.match(/\{[\s\S]*?\}/);
  if (!m) return {};
  try { return JSON.parse(m[0]); } catch { return {}; }
}
