/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 我的獅仔：看現在有哪些獅仔、餵點心升等、新來的從霧裡登場
  存檔（都在 mitu-game 裡，會跟著雲端同步）：
    save.pets      { 獅仔 ID: 經驗值 }，沒有的就是 0（Lv.1）
    save.snacks    { cake: 幾個, sausage, kueh }
    save.newLions  還沒在「我的獅仔」打過招呼的新獅仔 ID
  畫面在 src/pages/GameScreen.jsx 的 #gmPets；樣式在 css/game.css 的「我的獅仔」。
*/
export const MAX_LV = 10;
const NEED = 20; // 升下一級要的經驗＝目前等級 × 20（Lv.1→2 要 20，Lv.9→10 要 180）
export const FOODS = [
  { id: 'cake', name: '雞蛋糕', xp: 10, img: 'icons/game/food/cake.png', from: '走路、撿老物件就會拿到，也能用菸蒂換' },
  { id: 'sausage', name: '烤香腸', xp: 25, img: 'icons/game/food/sausage.png', from: '聽完故事、答對題就會拿到' },
  { id: 'kueh', name: '紅龜粿', xp: 60, img: 'icons/game/food/kueh.png', from: '完成今日任務就會拿到' },
];
export const foodOf = (id) => FOODS.find((f) => f.id === id);

// 經驗值 → 等級、這一級走到哪裡
export function petInfo(xp) {
  let lv = 1, cur = Math.max(0, Number(xp) || 0);
  while (lv < MAX_LV && cur >= lv * NEED) { cur -= lv * NEED; lv++; }
  return lv >= MAX_LV ? { lv, cur: 1, need: 1, max: true } : { lv, cur, need: lv * NEED, max: false };
}
export const petLv = (xp) => petInfo(xp).lv;
export const petSize = (xp) => 1 + (petLv(xp) - 1) * 0.035; // 地圖上：每升一級大一點，滿級約 1.3 倍

export function fixSave(save) {
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!obj(save.pets)) save.pets = {};
  if (!obj(save.snacks)) save.snacks = { cake: 5, sausage: 1 }; // 第一次打開送的點心
  if (!Array.isArray(save.newLions)) save.newLions = [];
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createMyLions({ $, save, party, buddyStyle, groupName, rarityTag, rarityName, makeStage, watchThumbs, showSheet, syncSheetOpen, closeOthers, toast, sfx, onChange }) {
  const sheet = $('gmPets');
  let stage = null, sel = '', burstTimer = 0;
  const has = (id) => save.buddyList.includes(id);
  const isNew = (id) => save.newLions.includes(id);
  const shortName = (st) => st.name.replace(/^[^・]+・/, '');
  const stageSize = (id) => 1 + (petLv(save.pets[id]) - 1) * 0.014;

  function badge() {
    save.newLions = save.newLions.filter(has);
    const n = save.newLions.length;
    if ($('gmPetNew')) $('gmPetNew').hidden = !n;
    document.body.classList.toggle('has-new-lion', n > 0);
  }
  function burst() { // 光芒＋星星
    const box = $('gmPetStage');
    box.classList.remove('is-burst'); void box.offsetWidth; box.classList.add('is-burst');
    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => box.classList.remove('is-burst'), 1300);
  }
  function floatText(text, big = false) {
    const el = document.createElement('b');
    el.className = `gm-pet-float${big ? ' is-big' : ''}`;
    el.textContent = text;
    $('gmPetStage').append(el);
    setTimeout(() => el.remove(), 1300);
  }

  function renderInfo() {
    const st = buddyStyle(sel);
    if (!st) return;
    const p = petInfo(save.pets[sel]);
    $('gmPetName').textContent = shortName(st);
    $('gmPetLv').textContent = `Lv.${p.lv}`;
    $('gmPetTag').textContent = `${rarityName(sel)}・${groupName(st)}` + (party().includes(sel) ? '・跟著你走' : '');
    $('gmPetXp').style.width = `${(p.cur / p.need) * 100}%`;
    $('gmPetXpText').textContent = p.max ? '滿級了' : `再 ${p.need - p.cur} 點升級`;
  }
  function renderFoods() {
    $('gmPetFoods').innerHTML = FOODS.map((f) => {
      const n = save.snacks[f.id] || 0;
      return `<button type="button" class="gm-pet-food" data-food="${f.id}" ${n ? '' : 'data-low="1"'} aria-label="餵${f.name}，經驗加 ${f.xp}，還有 ${n} 個">
        <img src="${f.img}" alt=""><span><b>${f.name}</b><small>經驗 +${f.xp}</small></span><i>${n}</i></button>`;
    }).join('');
  }
  function renderGrid() {
    const walk = new Set(party());
    const list = save.buddyList.filter(buddyStyle).reverse().sort((a, b) => isNew(b) - isNew(a)); // 新來的排最前面，再來是最近遇到的
    $('gmPetCount').textContent = `${list.length} 隻`;
    $('gmPetGrid').innerHTML = list.map((id, i) => {
      const st = buddyStyle(id);
      return `<button type="button" class="gm-dex-card gm-pet-card ${id === sel ? 'is-on' : ''} ${isNew(id) ? 'is-new' : ''}" style="--i:${Math.min(i, 11)}" data-pet="${id}" aria-pressed="${id === sel}">
        ${rarityTag(id)}<div class="gm-dex-img-wrap"><img class="gm-dex-img" data-thumb="${id}" alt="" hidden></div>
        <b>${shortName(st)}</b><small><em>Lv.${petLv(save.pets[id])}</em>${walk.has(id) ? '同行中' : ''}</small></button>`;
    }).join('');
    watchThumbs($('gmPetGrid').querySelectorAll('[data-thumb]'));
  }
  const cardOf = (id) => $('gmPetGrid').querySelector(`[data-pet="${CSS.escape(id)}"]`);

  function pick(id) {
    if (!has(id)) return;
    cardOf(sel)?.classList.remove('is-on'); cardOf(sel)?.setAttribute('aria-pressed', 'false');
    sel = id;
    const card = cardOf(id), fresh = isNew(id);
    card?.classList.add('is-on'); card?.setAttribute('aria-pressed', 'true');
    renderInfo();
    if (!stage) stage = makeStage($('gmPetCv'));
    const box = $('gmPetStage');
    box.classList.remove('is-fog', 'is-burst');
    if (!fresh) { stage.start(id, null, { instant: true, size: stageSize(id) }); return; }
    // 新來的：先是霧裡的影子，霧散開才看清楚是誰
    void box.offsetWidth; box.classList.add('is-fog');
    $('gmPetName').textContent = '霧裡有誰？';
    stage.start(id, () => {
      if (sel !== id) return;
      renderInfo(); burst(); floatText('新夥伴！', true); sfx('unlock');
    }, { calm: true, size: stageSize(id) });
    save.newLions = save.newLions.filter((x) => x !== id);
    card?.classList.remove('is-new');
    badge(); onChange();
  }

  function feed(foodId, btn) {
    const f = foodOf(foodId), id = sel;
    if (!f || !has(id)) return;
    if (petInfo(save.pets[id]).max) { toast('牠已經滿級了，換一隻獅仔餵吧！'); return; }
    if (!(save.snacks[f.id] > 0)) { toast(`${f.name}吃完了。${f.from}`); return; }
    save.snacks[f.id]--;
    const before = petLv(save.pets[id]);
    save.pets[id] = (save.pets[id] || 0) + f.xp;
    const after = petInfo(save.pets[id]).lv;
    onChange();
    const n = save.snacks[f.id]; // 只改數字，不重畫按鈕，連續點才不會斷
    btn.querySelector('i').textContent = n;
    btn.toggleAttribute('data-low', !n);
    btn.setAttribute('aria-label', `餵${f.name}，經驗加 ${f.xp}，還有 ${n} 個`);
    const eat = () => {
      if (sel !== id || !sheet.classList.contains('is-show')) return;
      renderInfo();
      floatText(`+${f.xp}`);
      sfx('eat');
      stage.play('eat');
      if (after <= before) return;
      const lvEl = cardOf(id)?.querySelector('em');
      if (lvEl) lvEl.textContent = `Lv.${after}`;
      setTimeout(() => {
        if (sel !== id || !sheet.classList.contains('is-show')) return;
        stage.play('level', stageSize(id));
        burst(); floatText(`升到 Lv.${after}！`, true); sfx('level');
        navigator.vibrate?.([30, 40, 60]);
      }, 650);
    };
    // 點心從按鈕飛到獅仔嘴邊
    const a = btn.querySelector('img').getBoundingClientRect(), b = $('gmPetStage').getBoundingClientRect();
    if (calm() || !document.body.animate) { eat(); return; }
    const fly = document.createElement('img');
    fly.src = f.img; fly.className = 'gm-pet-fly'; fly.alt = '';
    fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
    document.body.append(fly);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height * 0.56 - a.top - a.height / 2;
    fly.animate([
      { transform: 'none' },
      { transform: `translate(${dx * 0.55}px, ${dy - 46}px) scale(1.25) rotate(-14deg)`, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(.3) rotate(10deg)`, opacity: 0.6 },
    ], { duration: 460, easing: 'ease-in-out' }).onfinish = () => { fly.remove(); eat(); };
  }

  function open() {
    closeOthers();
    badge();
    const empty = !save.buddyList.length;
    $('gmPetMain').hidden = empty;
    $('gmPetEmpty').hidden = !empty;
    if (empty) $('gmPetCount').textContent = '0 隻';
    else {
      sel = save.newLions[save.newLions.length - 1] || (has(sel) ? sel : save.buddyList[save.buddyList.length - 1]);
      renderFoods(); renderGrid();
      $('gmPetGrid').scrollTop = 0;
    }
    showSheet(sheet);
    if (!empty) setTimeout(() => { if (!sheet.hidden) pick(sel); }, 60); // 面板打開後才量得到畫布大小
  }
  function close() {
    if (!sheet?.classList.contains('is-show')) return;
    sheet.classList.remove('is-show');
    stage?.stop();
    syncSheetOpen();
    setTimeout(() => { if (!sheet.classList.contains('is-show')) sheet.hidden = true; }, 320);
  }
  $('gmPetGrid')?.addEventListener('click', (e) => { const c = e.target.closest('[data-pet]'); if (c) pick(c.dataset.pet); });
  $('gmPetFoods')?.addEventListener('click', (e) => { const b = e.target.closest('[data-food]'); if (b) feed(b.dataset.food, b); });
  sheet?.querySelector('[data-close-pets]')?.addEventListener('click', close);
  badge();
  return { open, close, badge, isOpen: () => !!sheet?.classList.contains('is-show') };
}
