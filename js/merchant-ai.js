/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  商家後台的 AI（merchant.html）
  - 店家故事：店家說幾句話 → 寫成故事、畫三張示意圖 → 店家確認後才會放進表單
  - 獅仔配件：說招牌商品和顏色 → 從遊戲道具庫（js/lions/props.js）挑一個、換色 → 三種戴法
  ⚠️ AI 還沒接上（示範版）：故事是把店家自己寫的話照句型排好，不會多加店家沒說的事；圖片是用遊戲裡的立體店面模型在這台裝置畫的
    之後接真的 AI：把 writeStory()、drawPicture() 換成呼叫伺服器，回傳文字和圖片就好
  - 圖片會印上「示意圖」，玩家才不會以為是店裡的實景
*/
import { magic, wait } from './ai-chat.js';
import { esc } from './safe.js';

const $ = (id) => document.getElementById(id);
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
    if (busy) return null;
    if (!name) { toast('請先到「店家資料」填店名'); return null; }
    if (from.length < 6) { toast('先說說這間店是怎麼開始的，一兩句就好'); $('aiFrom').focus(); return null; }
    busy = true; const b = $('aiGo'); b.disabled = true; $('aiOut').hidden = true; $('aiOk').checked = false; picked = -1; pics = [];
    b.textContent = '生成中…'; const m = magic($('aiRun'), ['讀你說的話', '寫成故事', '畫三張示意圖']); await wait(450); m.at(1); await wait(500);
    $('aiStory').value = writeStory({ name, tone: $('aiTone').value, from, sign: val('aiSign'), say: val('aiSay') }, turn);
    m.at(2);
    try { for (const s of Object.keys(STYLES)) { pics.push(await drawPicture({ name, category }, s, turn)); await wait(250); }
      $('aiPics').innerHTML = pics.map((p, i) => `<button type="button" class="ai-pic" data-pic="${i}" aria-pressed="false"><img src="${p}" alt="${Object.values(STYLES)[i].name}示意圖" /><span>${Object.values(STYLES)[i].name}</span></button>`).join('');
    } catch (e) { console.warn(e); $('aiPics').innerHTML = '<p class="ad-empty">這台裝置畫不出圖片，故事還是可以用。</p>'; }
    turn++; busy = false; b.disabled = false; b.textContent = '不滿意，重新生成'; sync();
    m.end(); $('aiOut').hidden = false; $('aiOut').classList.add('ai-in'); $('aiOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return { story: val('aiStory'), pic: pics[0] };
  }
  $('aiGo').addEventListener('click', make);
  $('aiPics').addEventListener('click', (e) => { const b = e.target.closest('[data-pic]'); if (!b) return; picked = +b.dataset.pic; $('aiPics').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); sync(); });
  $('aiOk').addEventListener('change', sync); $('aiStory').addEventListener('input', sync);
  $('aiUseStory').addEventListener('click', () => { useStory(val('aiStory')); toast('故事放進店家資料了，記得按儲存'); });
  $('aiUsePic').addEventListener('click', () => { usePhoto(pics[picked]); toast('圖片放進店家資料了，記得按儲存'); });
  return { // 給總覽的對話框用
    tone: (t) => (/活潑|有趣|好玩|搞笑/.test(t) ? 'fun' : /懷舊|復古|老派/.test(t) ? 'old' : 'warm'),
    make({ from, tone }) { $('aiFrom').value = from.slice(0, 200); $('aiSign').value = $('aiSay').value = ''; $('aiTone').value = tone; return make(); },
  };
}

/* ---------- 獅仔配件 ---------- */
const COLORS = [[/紅/, '紅色', '#C8402F'], [/粉/, '粉紅色', '#E58FA0'], [/橘|橙/, '橘色', '#E07A38'], [/金|黃/, '金黃色', '#E9B23F'], [/綠/, '綠色', '#4E8F63'], [/藍/, '藍色', '#3F78B6'], [/紫/, '紫色', '#8A6BB0'], [/黑/, '黑色', '#3A3F47'], [/白/, '白色', '#F7F2E6'], [/棕|咖啡色|褐/, '棕色', '#8A5A34']];
// 由上往下比對，越明確的放越前面。draw(C, P, c)：C 是雕塑工具、P 是道具庫、c 是顏色
const ITEMS = [
  [/茶壺|茶行|茶葉|泡茶|茗/, '小茶壺', '#9A4E32', (C, P, c) => P.teapot(C, { c, s: 1.25 })],
  [/麵包|包子|饅頭|餅|糕|粿|甜點|蛋糕/, '點心盤', '#E0A858', (C, P, c) => { P.dish(C, '#FBF7EE', 0.085, '#C8402F'); for (const [x, z] of [[-0.03, 0.02], [0.032, 0.018], [0, -0.03]]) P.dome(C, c, 0.032, 0.032, [x, 0.012, z]); P.dome(C, c, 0.03, 0.03, [0, 0.042, 0]); }],
  [/麵|飯|粥|湯|豆花|冰|羹|火鍋|滷|小吃/, '小湯碗', '#C8402F', (C, P, c) => { P.bowl(C, { c, r: 0.08, h: 0.055, band: '#F7E9C4' }); P.chopsticks(C, [0.02, 0.05, 0.01], '#8A5A34'); }],
  [/醬|醃|蜜餞|中藥|甕|糖果|蜂蜜/, '老甕罐', '#7A4A2E', (C, P, c) => P.jar(C, { c, r: 0.052, h: 0.095, tag: '#F7E9C4' })],
  [/酒|汽水|瓶|醋|油/, '玻璃瓶', '#4E8F63', (C, P, c) => P.bottle(C, { c, h: 0.17 })],
  [/茶|咖啡|飲|果汁|奶/, '小茶杯', '#F7F2E6', (C, P, c) => P.teacup(C, { c, r: 0.055, h: 0.062, saucer: '#E9B23F' })],
  [/水果|芒果|橘子|柳丁|番茄|蘋果|果園/, '大水果', '#E07A38', (C, P, c) => P.fruit(C, c, 0.052)],
  [/魚|海鮮|海產/, '小魚', '#5C87A0', (C, P, c) => C.at({ p: [0, 0.035, 0] }, (D) => P.fish(D, { c, len: 0.16 }))],
  [/傘/, '小紙傘', '#C8402F', (C, P, c) => P.umbrella(C, { cs: [c, '#F7F2E6'], r: 0.1 })],
  [/斗笠|農|米/, '小斗笠', '#E0C080', (C, P, c) => P.hatCone(C, c, 0.12, 0.07)],
  [/燈|香|廟|佛|民宿|旅館/, '小燈籠', '#C8402F', (C, P, c) => P.lantern(C, { c, r: 0.05, p: [0, 0.115, 0] })],
  [/./, '小店旗', '#C8402F', (C, P, c) => P.flag(C, { h: 0.17, c, w: 0.1, fh: 0.08 })],
];
const WEAR = [['戴頭上', 'hat'], ['掛身側', 'side'], ['別胸前', 'badge']];
export function readGear(text, fallback = '') {
  const c = COLORS.find(([re]) => re.test(text.replace(/咖啡(?!色)|冰淇淋|金針|紅豆|綠豆|紅茶|綠茶|白飯|黑糖|紅龜/g, ''))), hit = (t) => ITEMS.slice(0, -1).find(([re]) => re.test(t)), it = hit(text) || hit(fallback) || ITEMS.at(-1);
  return { name: `${c ? c[1] : ''}${it[1]}`, color: c ? c[2] : it[2], item: ITEMS.indexOf(it), sure: !!hit(text) };
}
const KEY = 'mitu-shop-gear', drafts = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
let kitP = null, serial = 0;
const kit = () => (kitP ||= Promise.all([import('./vendor/three/three.module.js'), import('./lions3d.js'), import('./lions/props.js')]).catch((e) => { kitP = null; throw e; }));

export function initGear({ toast, shop }) {
  let g = null, view = null, picked = 0, busy = false;
  const fit = () => { const cv = $('geStage'), w = cv.clientWidth, h = cv.clientHeight; if (!view || !w) return; view.r.setSize(w, h, false); view.cam.aspect = w / h; view.cam.updateProjectionMatrix(); };
  async function stage() {
    if (view) return view;
    const [T] = await kit(), cv = $('geStage'), r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }), scene = new T.Scene(), sun = new T.DirectionalLight('#FFF1D6', 1.6), cam = new T.PerspectiveCamera(28, 1, 0.1, 20);
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); sun.position.set(1.6, 3, 3); scene.add(new T.HemisphereLight('#FFF8EA', '#9BAF9F', 1.7), sun); cam.position.set(0, 0.62, 2.1); cam.lookAt(0, 0.37, 0);
    view = { r, scene, cam, lion: null, spin: 0.45, drag: null };
    new ResizeObserver(fit).observe(cv);
    cv.addEventListener('pointerdown', (e) => { view.drag = [e.clientX, view.spin]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (view.drag) view.spin = view.drag[1] + (e.clientX - view.drag[0]) * 0.012; });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { view.drag = null; });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    (function tick() { requestAnimationFrame(tick); if (!cv.clientWidth || document.hidden || !view.lion || busy) return; if (!still && !view.drag) view.spin += 0.006; view.lion.rotation.y = view.spin; r.render(scene, cam); })();
    return view;
  }
  async function lionWith(gear, k) {
    const [, { buildLion }, P] = await kit(), [, , , draw] = ITEMS[gear.item];
    return buildLion({ id: `shop-gear-${gear.no}-${k}`, mane: '#D9A04A', body: '#F3E2C6', belly: '#FFF9EC', nose: '#B5643C', sculpt(L) {
      L.body().face({ mouth: 'smile', brow: 'soft' }).ears({ y: 0.14 }).cap().swirls().tail({ kind: 'swirl' }); L.collar(gear.color, 0.014);
      const put = (C) => draw(C, P, gear.color);
      if (WEAR[k][1] === 'hat') L.hat(put, { y: 0.19, s: 1.45 }); // 比毛高一點才不會陷進去
      else if (WEAR[k][1] === 'side') { P.ring(L.B, '#8A5A34', 0.168, 0.009, [0.02, 0.245, 0.01], { r: [0.22, 0.18, -0.68] }); L.side(put, { x: 0.18, y: 0.09, z: 0.085, s: 1.05 }); }
      else L.badge((C) => C.at({ p: [0, -0.03, 0.03] }, put), { s: 0.72 });
    } });
  }
  async function pick(k) {
    const v = await stage(); picked = k;
    if (v.lion) v.scene.remove(v.lion);
    v.lion = await lionWith(g, k); v.scene.add(v.lion); v.spin = 0.45; fit();
    $('gePics').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === k));
  }
  async function make(text) {
    if (busy) return null;
    if (text.trim().length < 2) { toast('先說說你的招牌是什麼'); $('geSay').focus(); return null; }
    busy = true; $('geSay').value = text; const b = $('geGo'); b.disabled = true; b.textContent = '生成中…'; $('geOut').hidden = true;
    const m = magic($('geRun'), ['讀你說的話', '挑出像招牌的東西', '換上顏色', '幫獅仔戴上']);
    try {
      const { dropLion } = (await kit())[1]; if (g) WEAR.forEach((_, k) => dropLion(`shop-gear-${g.no}-${k}`));
      const s = shop(); g = { ...readGear(text, `${s.category} ${s.name}`), no: ++serial, imgs: [] };
      await wait(400); m.at(1); await wait(400); m.at(2); await wait(400); m.at(3);
      const v = await stage(); if (v.lion) v.scene.remove(v.lion);
      v.r.setSize(300, 300, false); v.cam.aspect = 1; v.cam.updateProjectionMatrix();
      for (let k = 0; k < WEAR.length; k++) { const l = await lionWith(g, k); l.rotation.y = 0.45; v.scene.add(l); v.r.render(v.scene, v.cam); g.imgs.push(v.r.domElement.toDataURL('image/webp', 0.85)); v.scene.remove(l); await wait(60); }
      $('gePics').innerHTML = WEAR.map(([n], k) => `<button type="button" class="ai-pic" data-wear="${k}" aria-pressed="false"><img src="${g.imgs[k]}" alt="獅仔把${esc(g.name)}${n}" /><span>${n}</span></button>`).join('');
      $('geNote').textContent = g.sure ? `做了一個「${g.name}」。` : `道具庫裡沒有完全一樣的，先用「${g.name}」代替。`;
      m.end(); $('geOut').hidden = false; $('geOut').classList.add('ai-in'); await pick(0);
    } catch (e) { console.warn(e); m.off(); g = null; toast('這台裝置畫不出立體模型'); }
    busy = false; b.disabled = false; b.textContent = '重新生成';
    return g;
  }
  const list = () => { $('geList').innerHTML = drafts().map((x, i) => `<article><img src="${esc(x.img)}" alt="" /><div><b>${esc(x.name)}</b><small>${esc(x.wear)}・${esc(x.text)}</small></div><button type="button" class="fr-pill ad-danger" data-gone="${i}">刪除</button></article>`).join('') || '<p class="ad-empty">還沒有配件，先在上面做一個吧。</p>'; };
  const save = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 12))); return true; } catch (e) { return false; } };
  $('geGo').addEventListener('click', () => make($('geSay').value));
  $('gePics').addEventListener('click', (e) => { const b = e.target.closest('[data-wear]'); if (b) pick(+b.dataset.wear); });
  $('geSave').addEventListener('click', () => { if (!g) return; if (save([{ name: g.name, wear: WEAR[picked][0], text: $('geSay').value.trim(), img: g.imgs[picked], item: g.item, color: g.color }, ...drafts()])) { list(); toast(`「${g.name}」存成草稿了`); } else toast('這台裝置的空間不夠，沒有存成功'); });
  $('geList').addEventListener('click', (e) => { const b = e.target.closest('[data-gone]'); if (!b) return; const l = drafts(); l.splice(+b.dataset.gone, 1); save(l); list(); });
  list();
  return { make };
}
