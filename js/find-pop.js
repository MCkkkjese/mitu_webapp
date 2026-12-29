/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 路上撿到東西、遇見獅仔時，畫面中間跳出來的動畫（樣式在 src/theme.css 的 .fd-）
    - 不擋操作：除了「帶牠去聽故事」按鈕，點擊都會穿過去
    - 一次一張，排隊播；同一種東西連續撿到會合成一張（×2）
    - 地圖被別的畫面蓋住時先等著，回到地圖才播，不會漏看
    - 播完縮小飛進 to 指的按鈕（背包、獅仔）
  add({ key 合併用, tag 小標, name, n 數量, sub, img, to 選擇器, lion 獅仔（先黑影再現身）, rar 稀有度 ID, rarName, btn, onBtn, ms })
*/
export function createFindPop({ free, onShow }) {
  const box = document.createElement('div');
  box.className = 'fd'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
  document.body.appendChild(box);
  let q = [], now = null, timer = 0;
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(next, ms); };
  function next() {
    clearTimeout(timer); timer = 0; now = null; // 按了按鈕提早換下一張時，舊的計時要取消
    if (!q.length) { box.replaceChildren(); return; }
    if (!free()) { box.replaceChildren(); later(500); return; }
    now = q.shift();
    draw(now);
    onShow?.(now);
    const ms = (now.ms || 2300) * (q.length && !now.lion ? 0.7 : 1); // 後面還有的話快一點
    later(ms); leave(now, ms);
  }
  function leave(t, ms) { // 收掉前 0.45 秒開始飛走
    setTimeout(() => {
      const card = box.firstElementChild;
      if (now !== t || !card) return;
      const to = t.to && document.querySelector(t.to)?.getBoundingClientRect(), r = card.getBoundingClientRect();
      if (to?.width) { card.style.setProperty('--fx', `${to.left + to.width / 2 - r.left - r.width / 2}px`); card.style.setProperty('--fy', `${to.top + to.height / 2 - r.top - r.height / 2}px`); }
      card.classList.add('is-out');
    }, Math.max(0, ms - 450));
  }
  function draw(t) {
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    const card = el('div', `fd-card${t.lion ? ' is-lion' : ''}`), pic = el('div', 'fd-pic');
    pic.append(el('i', 'fd-rays'));
    for (let i = 0; i < 8; i++) { const s = el('i', 'fd-star'); s.style.setProperty('--a', `${i * 45 + 12}deg`); pic.append(s); }
    const img = el('img'); img.src = t.img; img.alt = ''; pic.append(img);
    card.append(pic, el('small', '', t.tag));
    const name = el('b', '', t.name);
    if (t.n > 1) name.append(el('em', '', ` ×${t.n}`));
    card.append(name);
    if (t.rar) card.append(el('span', `gm-rar is-${t.rar}`, t.rarName));
    if (t.sub) card.append(el('p', '', t.sub));
    if (t.btn) { const b = el('button', '', t.btn); b.type = 'button'; b.addEventListener('click', () => { t.onBtn(); next(); }); card.append(b); }
    box.replaceChildren(card);
  }
  function add(t) {
    const same = t.key && q.find((x) => x.key === t.key);
    if (same) { same.n = (same.n || 1) + (t.n || 1); same.sub = t.sub; } else q.push({ n: 1, ...t });
    if (!timer) later(0);
  }
  return { add, destroy() { clearTimeout(timer); q = []; box.remove(); } };
}
