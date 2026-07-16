import { readFileSync, writeFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';
import { buildPrompt } from '../lib/prompt.js';

const names = ['zo','moneymonk','cbei','anwb','kna'];
const truth = JSON.parse(readFileSync(new URL('./fixtures/truth.json', import.meta.url)));
const num = v => { if(v==null) return null; const s=String(v).replace(/[^\d,.-]/g,'').replace(',','.'); const n=parseFloat(s); return Number.isFinite(n)?Math.round(n*100)/100:null; };
const close = (a,b)=> a!=null && b!=null && Math.abs(a-b)<0.02;

const log = m => { console.log(m); };
log(`[${new Date().toISOString()}] model laden (q4, cpu)…`);
const t0 = Date.now();
const gen = await pipeline('text-generation','onnx-community/Qwen2.5-1.5B-Instruct',{ dtype:'q4', device:'cpu' });
log(`[${new Date().toISOString()}] geladen in ${((Date.now()-t0)/1000).toFixed(0)}s`);

let nrGoed=0, bedragGoed=0, bedragTot=0;
const results={};
for (const naam of names) {
  const tekst = readFileSync(new URL(`./fixtures/${naam}.txt`, import.meta.url),'utf8');
  const prompt = buildPrompt(tekst);
  const s = Date.now();
  const out = await gen(prompt,{ max_new_tokens:200, do_sample:false });
  const raw = out[0].generated_text.slice(prompt.length);
  const m = raw.match(/\{[\s\S]*?\}/);
  let got={}; try{ got = m?JSON.parse(m[0]):{}; }catch{}
  results[naam]=got;
  const echt=truth[naam];
  const nrOk = String(got.factuurnummer)===echt.nr; if(nrOk)nrGoed++;
  let cel;
  if(echt.verwacht==='bevestigd'){
    const e=close(num(got.bedrag_excl_btw),echt.excl), b=close(num(got.btw_bedrag),echt.btw), t=close(num(got.totaal),echt.totaal);
    bedragTot+=3; bedragGoed+=(e?1:0)+(b?1:0)+(t?1:0);
    cel=`excl ${e?'OK':'FOUT('+got.bedrag_excl_btw+')'} btw ${b?'OK':'FOUT('+got.btw_bedrag+')'} tot ${t?'OK':'FOUT('+got.totaal+')'}`;
  } else cel=`(gevlagd verwacht) excl ${got.bedrag_excl_btw} btw ${got.btw_bedrag} tot ${got.totaal}`;
  log(`[${((Date.now()-s)/1000).toFixed(0)}s] ${naam}: nr ${got.factuurnummer}=${nrOk?'OK':'FOUT('+echt.nr+')'} | ${cel}`);
}
const verdict={ model:'onnx-community/Qwen2.5-1.5B-Instruct q4 (node/cpu)', factuurnummers:`${nrGoed}/5`, bedragen_regulier:`${bedragGoed}/${bedragTot}`, gate:(nrGoed===5 && (bedragTot-bedragGoed)<=1)?'GROEN':'ROOD', per_factuur:results };
log('VERDICT '+JSON.stringify(verdict));
writeFileSync(new URL('../gate-node-result.json', import.meta.url), JSON.stringify(verdict,null,2));
