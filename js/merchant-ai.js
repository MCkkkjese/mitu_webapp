/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  商家後台・請 AI 幫忙（merchant.html）：店家說幾句話 → 寫成店家故事、畫三張示意圖 → 店家確認後才會放進表單
  ⚠️ AI 還沒接上（示範版）：故事是把店家自己寫的話照句型排好，不會多加店家沒說的事；圖片是用遊戲裡的立體店面模型在這台裝置畫的
    之後接真的 AI：把 writeStory()、drawPicture() 換成呼叫伺服器，回傳文字和圖片就好
  - 圖片會印上「示意圖」，玩家才不會以為是店裡的實景
*/
const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const end = (s) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t && !/[。！？!?…]$/.test(t) ? `${t}。` : t; };
const TONES = {
  warm: [({ n, a, b, c }) => `${a}這就是「${n}」的開始。${b ? `來到店裡，別錯過我們最用心的：${b}` : ''}${c ? `老闆想跟你說：${c}` : ''}有空進來坐坐。`,
    ({ n, a, b, c }) => `「${n}」的故事，要從這裡說起。${a}${b ? `直到今天，我們還是一樣認真：${b}` : ''}${c}路過的時候，進來打聲招呼吧。`],
  fun: [({ n, a, b, c }) => `欸，你找到「${n}」了！${a}${b ? `來都來了，一定要認識這個：${b}` : ''}${c ? `${c}` : ''}`,
    ({ n, a, b, c }) => `叮咚！歡迎來到「${n}」。${a}${b ? `店裡的主角登場：${b}` : ''}${c}`],
  old: [({ n, a, b, c }) => `${a}日子一天一天過，「${n}」還在這裡。${b ? `留下來的手藝是：${b}` : ''}${c}`,
    ({ n, a, b, c }) => `巷子裡的「${n}」，藏著一段往事。${a}${b}${c ? `老闆常說：${c}` : ''}`],
};
export function writeStory({ name, tone, from, sign, say }, turn = 0) {
  const l = TONES[tone] || TONES.warm;
  return l[turn % l.length]({ n: name, a: end(from), b: end(sign), c: end(say) }).slice(0, 600);
}

const STYLES = { book: { name: '繪本風', sky: ['#FBF3DC', '#F6E3B8'], hill: ['#C9D8B0', '#A9C293'], ink: '#23302A', sun: '#E0982B' }, dusk: { name: '黃昏懷舊', sky: ['#F7C98B', '#E58F62'], hill: ['#B5643C', '#8A4A2E'], ink: '#4A2514', sun: '#FBE7B5' }, night: { name: '夜市燈火', sky: ['#1F3350', '#3B5A74'], hill: ['#2B4634', '#1E3427'], ink: '#FBF3DC', sun: '#F6D58B' } };
let rig = null;
async function model(kind) { // 立體店面拍一張透明底的圖
  const [T, { poiGeometry }] = await Promise.all([import('./vendor/three/three.module.js'), import('./poi3d.js')]);
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), sun = new T.DirectionalLight(0xffecc8, 2.4), geo = poiGeometry(kind), cam = new T.PerspectiveCamera(26, 1, 1, 900);
  r.setSize(760, 760, false); sun.position.set(-0.6, 1, 0.8); scene.add(new T.HemisphereLight(0xfff6e2, 0x8a7a5c, 1.9), sun, new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: T.DoubleSide })));
  geo.computeBoundingSphere(); const c = geo.boundingSphere, d = c.radius * 4.5;
  cam.position.set(c.center.x + d * 0.36, c.center.y + d * 0.4, c.center.z + d * 0.84); cam.lookAt(c.center); r.render(scene, cam);
  const cv = document.createElement('canvas'); cv.width = cv.height = 760; cv.getContext('2d').drawImage(r.domElement, 0, 0);
  geo.dispose(); r.dispose(); r.forceContextLoss();
  return cv;
}
export async function drawPicture({ name, category }, style, turn = 0) {
  const { kindOf } = await import('./poi3d.js'), kind = kindOf({ n: name, k: 'shop', t: category });
  if (rig?.kind !== kind) rig = { kind, cv: await model(kind) };
  const S = STYLES[style], W = 960, H = 720, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = H;
  let seed = 11 + turn * 97 + style.length * 13; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, S.sky[0]); sky.addColorStop(1, S.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = S.sun; const sx = 140 + rnd() * 660; g.globalAlpha = 0.9; g.beginPath(); g.arc(sx, 130 + rnd() * 40, style === 'night' ? 42 : 66, 0, 7); g.fill(); g.globalAlpha = 1;
  if (style === 'night') for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(251,243,220,${0.3 + rnd() * 0.6})`; g.beginPath(); g.arc(rnd() * W, rnd() * 340, 1 + rnd() * 2, 0, 7); g.fill(); }
  else for (let i = 0; i < 3; i++) { const x = rnd() * W, y = 90 + rnd() * 130; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); for (const [dx, dy, r] of [[0, 0, 34], [36, -14, 42], [78, 2, 32]]) { g.moveTo(x + dx + r, y + dy); g.arc(x + dx, y + dy, r, 0, 7); } g.fill(); }
  for (const [i, y] of [[0, 455], [1, 545]]) { g.fillStyle = S.hill[i]; const a = 24 + rnd() * 26, f = 150 + rnd() * 90, o = rnd() * 9; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, y + Math.sin(x / f + o) * a); g.lineTo(W, H); g.fill(); }
  g.fillStyle = 'rgba(20,28,22,.22)'; g.beginPath(); g.ellipse(W / 2, 592, 250, 34, 0, 0, 7); g.fill();
  g.drawImage(rig.cv, W / 2 - 300, 40, 600, 600);
  if (style !== 'book') for (let i = 0; i <= 12; i++) { const x = (i / 12) * W, y = 60 + Math.sin((i / 12) * Math.PI) * 58; g.fillStyle = ['#D8703F', '#F6D58B', '#C8402F'][i % 3]; g.shadowColor = '#F6D58B'; g.shadowBlur = style === 'night' ? 26 : 8; g.beginPath(); g.ellipse(x, y, 13, 17, 0, 0, 7); g.fill(); } g.shadowBlur = 0;
  g.textAlign = 'center'; g.fillStyle = S.ink; let px = 62; do { g.font = `900 ${px}px "Noto Serif TC", serif`; px -= 3; } while (g.measureText(name).width > W - 120 && px > 24);
  if (style !== 'night') { g.strokeStyle = 'rgba(251,248,240,.85)'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeText(name, W / 2, 678); } g.fillText(name, W / 2, 678);
  g.textAlign = 'right'; g.font = '700 22px "Noto Sans TC", sans-serif'; g.fillStyle = 'rgba(20,28,22,.55)'; g.beginPath(); g.roundRect(W - 122, 16, 106, 38, 19); g.fill(); g.fillStyle = '#fff'; g.fillText('示意圖', W - 36, 43);
  return cv.toDataURL('image/jpeg', 0.84);
}

export function initMerchantAi({ toast, info, useStory, usePhoto }) {
  let turn = 0, busy = false, pics = [], picked = -1;
  const val = (id) => $(id).value.trim();
  const sync = () => { const ok = $('aiOk').checked; $('aiUseStory').disabled = !ok || !val('aiStory'); $('aiUsePic').disabled = !ok || picked < 0; };
  async function make() {
    const { name, category } = info(), from = val('aiFrom');
    if (busy) return;
    if (!name) { toast('請先在下面填店名'); return; }
    if (from.length < 6) { toast('先說說這間店是怎麼開始的，一兩句就好'); $('aiFrom').focus(); return; }
    busy = true; const b = $('aiGo'); b.disabled = true; $('aiOut').hidden = false; $('aiOk').checked = false; picked = -1; pics = [];
    b.textContent = '寫故事中…'; $('aiPics').innerHTML = '<p class="ad-empty">畫圖中…</p>'; await wait(700);
    $('aiStory').value = writeStory({ name, tone: $('aiTone').value, from, sign: val('aiSign'), say: val('aiSay') }, turn);
    b.textContent = '畫圖中…';
    try { for (const s of Object.keys(STYLES)) { pics.push(await drawPicture({ name, category }, s, turn)); await wait(250); }
      $('aiPics').innerHTML = pics.map((p, i) => `<button type="button" class="ai-pic" data-pic="${i}" aria-pressed="false"><img src="${p}" alt="${Object.values(STYLES)[i].name}示意圖" /><span>${Object.values(STYLES)[i].name}</span></button>`).join('');
    } catch (e) { console.warn(e); $('aiPics').innerHTML = '<p class="ad-empty">這台裝置畫不出圖片，故事還是可以用。</p>'; }
    turn++; busy = false; b.disabled = false; b.textContent = '不滿意，重新產生'; sync();
    $('aiOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  $('aiGo').addEventListener('click', make);
  $('aiPics').addEventListener('click', (e) => { const b = e.target.closest('[data-pic]'); if (!b) return; picked = +b.dataset.pic; $('aiPics').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); sync(); });
  $('aiOk').addEventListener('change', sync); $('aiStory').addEventListener('input', sync);
  $('aiUseStory').addEventListener('click', () => { useStory(val('aiStory')); toast('故事放進下面的表單了，記得按儲存'); });
  $('aiUsePic').addEventListener('click', () => { usePhoto(pics[picked]); toast('圖片放進下面的表單了，記得按儲存'); });
}
