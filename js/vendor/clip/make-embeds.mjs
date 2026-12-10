/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  在電腦上執行（不是網頁用的）：把 prompts.json 的描述句算成 CLIP 文字向量 → text-embeds.json
  用法：npm i @huggingface/transformers@4.3.2，然後 node js/vendor/clip/make-embeds.mjs
*/
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import fs from 'fs';
const M = 'Xenova/clip-vit-base-patch32'; // 和 js/avatar-maker.js 的 CLIP_MODEL 一樣
const tok = await AutoTokenizer.from_pretrained(M);
const text = await CLIPTextModelWithProjection.from_pretrained(M, { dtype: 'fp32' });
const GROUPS = JSON.parse(fs.readFileSync(new URL('./prompts.json', import.meta.url), 'utf8'));
const out = {};
for (const [group, classes] of Object.entries(GROUPS)) {
  out[group] = {};
  for (const [cls, prompts] of Object.entries(classes)) {
    const inputs = tok(prompts, { padding: 'max_length', truncation: true });
    const { text_embeds } = await text(inputs);
    const d = text_embeds.dims[1], data = text_embeds.data;
    const mean = new Array(d).fill(0);
    for (let i = 0; i < prompts.length; i++) {
      let n = 0; for (let k = 0; k < d; k++) n += data[i * d + k] ** 2; n = Math.sqrt(n);
      for (let k = 0; k < d; k++) mean[k] += data[i * d + k] / n;
    }
    let n = Math.hypot(...mean);
    out[group][cls] = mean.map((v) => +(v / n).toFixed(5));
  }
}
fs.writeFileSync(new URL('./text-embeds.json', import.meta.url), JSON.stringify(out));
console.log('dims', Object.values(Object.values(out)[0])[0].length);
