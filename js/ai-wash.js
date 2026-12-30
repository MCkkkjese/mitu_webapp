/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  「謎途 AI」打開時的動畫（樣式在 css/ai.css）：先思考一下（框裡有一道光來回掃、星星晃一晃），再從手指按的地方刷一圈光，整個框變成 AI 的顏色
    aiThink(框, 毫秒)                  思考中，時間到會 resolve
    aiWash(框, true／false, { from })  刷開／刷回去，做完會 resolve；中途又叫一次會停掉上一次
    aiPaint(框)                        後台和一般頁面用：這個框每次從藏起來變成看得到，就自動思考一下、刷開
*/
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const running = new WeakMap();
let tap = null; // 最近一次按的地方：分頁按鈕按下去，就從那個方向刷過來
addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);

function layers(box) {
  let w = box.querySelector(':scope > .ai-wash-box');
  if (!w) { w = document.createElement('span'); w.className = 'ai-wash-box'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = '<span class="ai-wash" hidden><i></i><i></i></span><span class="ai-scan"></span><span class="ai-ring"></span>'; box.prepend(w); }
  return [w.firstElementChild, w.lastElementChild];
}
export function aiThink(box, ms = 800) {
  box.classList.add('ai-paint', 'ai-thinking'); layers(box);
  return new Promise((r) => setTimeout(() => { box.classList.remove('ai-thinking'); r(); }, still() ? Math.min(ms, 300) : ms));
}
export function aiWash(box, on, { from = null } = {}) {
  const [wash, ring] = layers(box);
  running.get(box)?.();
  box.classList.add('ai-paint');
  wash.hidden = false;
  if (still()) { wash.hidden = !on; return Promise.resolve(true); }
  // 大小用 offset 量：框自己還在放大的時候（對話框跳出來），getBoundingClientRect 量到的是縮小的，圓會畫不滿
  const W = box.offsetWidth, H = box.offsetHeight, r = box.getBoundingClientRect(), k = r.width / W || 1, f = from?.getBoundingClientRect(), near = tap && performance.now() - tap.t < 2500 ? tap : { x: r.left + 30, y: r.top + 24 };
  const cut = (v, m) => Math.max(0, Math.min(m, v)), x = cut(((f ? f.left + f.width / 2 : near.x) - r.left) / k, W), y = cut(((f ? f.top + f.height / 2 : near.y) - r.top) / k, H);
  const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.06 + 12; // 一定蓋過最遠的角
  const duration = on ? 900 + Math.min(350, far * 0.3) : 620, easing = on ? 'cubic-bezier(.42,.02,.5,1)' : 'cubic-bezier(.5,0,.3,1)', c = (v) => `circle(${v}px at ${x}px ${y}px)`;
  ring.style.cssText = `left:${x - far}px;top:${y - far}px;width:${far * 2}px;height:${far * 2}px`;
  const all = [wash.animate([{ clipPath: c(on ? 0 : far) }, { clipPath: c(on ? far : 0) }], { duration, easing, fill: 'both' }),
    ring.animate(on ? [{ transform: 'scale(.02)', opacity: 1 }, { opacity: 1, offset: 0.82 }, { transform: 'scale(1.02)', opacity: 0 }] : [{ transform: 'scale(1.02)', opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { transform: 'scale(.02)', opacity: 0 }], { duration, easing, fill: 'both' })];
  return new Promise((done) => {
    const end = (ok) => { running.delete(box); clearTimeout(t); if (!on) wash.hidden = true; for (const a of all) a.cancel(); done(ok); };
    const t = setTimeout(() => end(true), duration + 60); // 用計時器收尾：分頁切到背景時動畫不會自己結束
    running.set(box, () => { running.delete(box); clearTimeout(t); for (const a of all) a.cancel(); done(false); });
  });
}
export function aiPaint(...boxes) {
  const io = new IntersectionObserver((list) => {
    for (const e of list) {
      const b = e.target;
      if (e.isIntersecting && !b.dataset.aiSeen) { b.dataset.aiSeen = '1'; aiThink(b, 550).then(() => { if (b.dataset.aiSeen) aiWash(b, true); }); }
      else if (!e.isIntersecting && b.offsetParent === null) { delete b.dataset.aiSeen; const w = b.querySelector(':scope > .ai-wash-box > .ai-wash'); if (w) w.hidden = true; } // 整頁藏起來才算關掉，只是捲過去不算
    }
  });
  for (const b of boxes) if (b) { b.classList.add('ai-paint'); layers(b); io.observe(b); }
}
