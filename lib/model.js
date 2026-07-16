// lib/model.js
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/+esm';
import { buildPrompt } from './prompt.js';

const MODEL_ID = 'onnx-community/Qwen2.5-1.5B-Instruct';
let generator = null;
let status = 'leeg';

export function modelStatus() { return status; }

/** Laadt het model. onProgress krijgt echte percentages — zonder balk lijkt dit vastgelopen. */
export async function laadModel(onProgress = () => {}) {
  if (status === 'klaar') return;
  status = 'laden';
  const perFile = new Map();

  try {
    const webgpu = 'gpu' in navigator;
    generator = await pipeline('text-generation', MODEL_ID, {
      dtype: 'q4',
      device: webgpu ? 'webgpu' : 'wasm',
      progress_callback: (p) => {
        if (p.status === 'progress' && p.total) {
          perFile.set(p.file, { loaded: p.loaded, total: p.total });
          let loaded = 0, total = 0;
          for (const v of perFile.values()) { loaded += v.loaded; total += v.total; }
          const pct = total ? Math.round((loaded / total) * 100) : 0;
          onProgress(pct, `Model downloaden… ${pct}% — eenmalig`);
        } else if (p.status === 'ready') {
          onProgress(100, 'Model voorbereiden…');
        }
      }
    });
    status = 'klaar';
    onProgress(100, webgpu ? 'Klaar' : 'Klaar (langzamere modus: je browser heeft geen WebGPU)');
  } catch (e) {
    status = 'fout';
    throw e;
  }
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
