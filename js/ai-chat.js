/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  後台的 AI 對話框（管理員 admin.html、商家 merchant.html 共用；樣式在 css/admin.css 的 ai-）
  - mountAi()：首頁那塊金色的對話框；magic()：產生中的步驟；flow()：流動的光線
  ⚠️ 語言模型還沒接上（示範版）：聽懂指令靠關鍵字，內容由各頁的固定規則產生
    之後接真的 AI：把傳進來的 think(text) 換成呼叫伺服器，回傳一樣的 { steps, run } 就好，畫面不用改
*/
import { aiMarkSvg } from './ai-mark.js';
import { aiPaint, aiWash } from './ai-wash.js';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 頁面上的「謎途 AI」標誌、AI 的表單卡（.ai-form）：打開那一頁就刷成 AI 的顏色
for (const m of document.querySelectorAll('.ai-mark')) m.innerHTML = aiMarkSvg(m.closest('h3') ? 22 : 17);
aiPaint(...document.querySelectorAll('.ai-form'));

/* ---------- 流動的光線：平常慢慢飄，產生時光點變多、變快 ---------- */
export function flow(canvas, dark = false) { // dark：深咖啡底（產生過程），線用金色；不然底是金色，線用白色
  const g = canvas.getContext('2d'), N = 6, dots = Array.from({ length: 64 }, (_, i) => ({ l: i % N, t: Math.random(), v: 0.05 + Math.random() * 0.07, r: 0.8 + Math.random() * 1.7 }));
  let w = 0, h = 0, raf = 0, last = 0, time = 3, power = 0, goal = 0;
  const y = (l, u) => h * (0.12 + (0.76 * l) / (N - 1)) + Math.sin(u * 5.2 + l * 0.9 + time * 0.55) * h * 0.11 + Math.sin(u * 11 - l * 1.7 + time * 0.9) * h * (0.02 + power * 0.05);
  function draw() {
    g.clearRect(0, 0, w, h);
    const c = g.createLinearGradient(0, 0, w, 0);
    const [p, q] = dark ? ['224,166,48', '248,211,116'] : ['255,255,255', '255,244,196']; c.addColorStop(0, `rgba(${p},0)`); c.addColorStop(0.3, `rgba(${p},1)`); c.addColorStop(0.72, `rgba(${q},1)`); c.addColorStop(1, `rgba(${q},0)`);
    g.strokeStyle = c; g.lineWidth = 1 + power * 0.7; g.globalAlpha = (dark ? 0.2 : 0.34) + power * 0.33;
    for (let l = 0; l < N; l++) { g.beginPath(); for (let i = 0; i <= 48; i++) g.lineTo((i / 48) * w, y(l, i / 48)); g.stroke(); }
    dots.forEach((d, i) => {
      if (i > 16 + power * 48) return;
      const a = Math.sin(d.t * Math.PI), x = d.t * w, py = y(d.l, d.t);
      g.globalAlpha = a * (0.4 + power * 0.6); g.fillStyle = dark ? (d.t > 0.5 ? '#F8D374' : '#F0B93C') : '#FFFDF4';
      g.beginPath(); g.arc(x, py, d.r * (1 + power * 0.5), 0, 7); g.fill();
      if (power > 0.1) { g.globalAlpha = a * power * 0.18; g.beginPath(); g.arc(x, py, d.r * 4.5, 0, 7); g.fill(); }
    });
    g.globalAlpha = 1;
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!canvas.clientWidth || document.hidden) return;
    power += (goal - power) * 0.06; time += dt * (0.5 + power * 2.4);
    for (const d of dots) { d.t += d.v * dt * (1 + power * 5); if (d.t > 1) d.t -= 1; }
    draw();
  }
  const fit = () => { const k = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; if (!w) return; canvas.width = w * k; canvas.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); draw(); };
  const ro = new ResizeObserver(fit); ro.observe(canvas); fit();
  if (!still) raf = requestAnimationFrame(tick);
  return { busy(on) { goal = on ? 1 : 0; if (still) { power = goal; draw(); } }, stop() { cancelAnimationFrame(raf); ro.disconnect(); } };
}

const stepList = (steps, n) => steps.map((t, i) => { const li = document.createElement('li'); li.textContent = t; li.className = i < n ? 'is-done' : i === n ? 'is-now' : ''; return li; });

// 表單裡的產生過程：box 會變成一塊流動的面板。at(n)：做到第幾步；end()：全部做完；off()：收起來
const running = new WeakMap();
export function magic(box, steps) {
  running.get(box)?.stop();
  box.hidden = false; box.className = 'ai-magic is-busy'; box.innerHTML = '<canvas aria-hidden="true"></canvas><ol class="ai-steps" role="status"></ol>';
  const f = flow(box.firstChild, true), ol = box.lastChild, at = (n) => ol.replaceChildren(...stepList(steps, n));
  running.set(box, f); f.busy(true); at(0);
  return { at, end() { at(steps.length); box.classList.remove('is-busy'); f.busy(false); }, off() { f.stop(); box.hidden = true; } };
}

/* ---------- 對話框 ----------
   think(text) 回傳 { steps: ['讀懂你說的話', …], run: async () => ({ text, node?, actions?: [{ label, go }], chips?: [] }) } */
export function mountAi(el, { title, hint, chips, note, think }) {
  el.className = 'ai-hero';
  el.innerHTML = `<canvas aria-hidden="true"></canvas>
    <div class="ai-top"><span class="ai-mark" aria-hidden="true">${aiMarkSvg(38)}</span><div><small>謎途 AI</small><h2></h2></div><span class="ai-demo">示範版</span></div>
    <div class="ai-log" role="log" aria-live="polite" hidden></div>
    <form class="ai-bar"><textarea rows="1" maxlength="300" aria-label="跟謎途 AI 說你想做什麼"></textarea><button type="submit">送出</button></form>
    <div class="ai-chips"></div><p class="ai-note"></p>`;
  aiPaint(el);
  const q = (s) => el.querySelector(s), log = q('.ai-log'), input = q('textarea'), send = q('.ai-bar button'), f = flow(q('canvas'));
  let busy = false;
  q('h2').textContent = title; input.placeholder = innerWidth < 600 ? '想做什麼？直接打字' : hint; q('.ai-note').textContent = note;
  const make = (tag, cls, text = '') => { const x = document.createElement(tag); x.className = cls; x.textContent = text; return x; };
  const chipBtn = (t) => { const b = make('button', 'ai-chip', t); b.type = 'button'; b.addEventListener('click', () => ask(t)); return b; };
  q('.ai-chips').append(...chips.map(chipBtn));
  const down = () => { log.scrollTop = log.scrollHeight; };

  async function ask(text) {
    text = text.trim();
    if (!text || busy) return;
    busy = true; send.disabled = true; input.value = ''; grow(); f.busy(true); el.classList.add('is-busy');
    log.hidden = false; log.append(make('p', 'ai-me', text));
    const box = make('div', 'ai-re'), ol = make('ol', 'ai-steps'); box.append(ol); log.append(box);
    let out;
    try {
      const plan = await think(text), job = plan.run(); job.catch(() => {});
      for (let i = 0; i < plan.steps.length; i++) { ol.replaceChildren(...stepList(plan.steps, i)); down(); await wait(still ? 80 : 460); }
      out = await job; ol.replaceChildren(...stepList(plan.steps, plan.steps.length));
    } catch (e) { console.warn(e); out = { text: '剛剛沒有做成功，請確認網路後再試一次。' }; }
    const p = make('p', 'ai-say'); box.append(p);
    if (still) p.textContent = out.text;
    else for (let i = 0, n = Math.max(1, Math.ceil(out.text.length / 45)); i < out.text.length; i += n) { p.textContent = out.text.slice(0, i + n); down(); await wait(18); }
    if (out.node) box.append(out.node);
    if (out.actions?.length || out.chips?.length) {
      const row = make('div', 'ai-acts');
      row.append(...(out.actions || []).map((a) => { const b = make('button', 'ai-act', a.label); b.type = 'button'; b.addEventListener('click', a.go); return b; }), ...(out.chips || []).map(chipBtn));
      box.append(row);
    }
    box.classList.add('is-in'); f.busy(false); el.classList.remove('is-busy'); busy = false; send.disabled = false; down();
  }
  const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(120, input.scrollHeight)}px`; };
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); } }); // 注音選字按 Enter 不送出
  q('form').addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  return { ask, focus() { aiWash(el, true); input.focus({ preventScroll: true }); el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); }, clear() { log.replaceChildren(); log.hidden = true; } };
}

/* ---------- AI 分析卡：list: [{ text, why, label?, go? }]，每一句都要附依據的數字 ---------- */
export function insightCard(el, list, empty) {
  el.className = 'card ad-card ai-card';
  el.innerHTML = `<div class="ad-row-between"><h3><span class="ai-mark" aria-hidden="true">${aiMarkSvg(22)}</span>謎途 AI 分析</h3><span class="ad-badge">示範版</span></div><ul class="ai-ins"></ul><p class="ad-muted">用固定規則整理這一頁的數字，原因是推測，請再到現場確認。</p>`;
  delete el.dataset.aiSeen; aiPaint(el);
  const ul = el.querySelector('ul');
  if (!list.length) { const li = document.createElement('li'); li.textContent = empty; ul.append(li); return; }
  for (const x of list) {
    const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
    b.textContent = x.text; s.textContent = `依據：${x.why}`; d.append(b, s); li.append(d);
    if (x.go) { const a = document.createElement('button'); a.type = 'button'; a.className = 'fr-pill'; a.textContent = x.label; a.addEventListener('click', x.go); li.append(a); }
    ul.append(li);
  }
}
