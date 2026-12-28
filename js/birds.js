/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 地圖上空飛過的小鳥：麻雀（成群、拍得快）和鴿子（一兩隻、拍得慢、會滑翔）
  以前是在迷霧上畫發光的小點，每秒只畫十幾張，看起來一頓一頓。現在每隻鳥是一張圖，
  只用 transform 和 opacity 動畫，由手機的顯示晶片直接移動，不用每一格重畫地圖，所以不會掉幀
  - 拍翅膀：三張翅膀位置不同的圖輪流顯示   - 影子：地上淡淡一個跟著走
  - 切到其他分頁、開面板時停下來；手機設定「減少動態效果」就不飛
*/
const KINDS = {
  sparrow: { body: '#A9774A', back: '#6E4A2E', wing: '#7E5535', belly: '#F0E2C8', beak: '#4A3A2C', size: 40, flap: 210, speed: 92, band: 0 },
  pigeon:  { body: '#93A2AC', back: '#6F7E89', wing: '#A9B6BE', belly: '#C9D1D4', beak: '#D98B6A', size: 52, flap: 460, speed: 74, band: 1 },
};
// 側面的鳥，頭朝右；up：翅膀往上 1、平 0、往下 -1
function svg(k, up) {
  const y = 30 - up * 21, tip = 22 - Math.abs(up) * 4;
  const wing = (c, dx, o) => `<path d="M${37 + dx} 31C${33 + dx} ${31 - up * 12} ${28 + dx} ${y + 2} ${tip + dx} ${y}C${22 + dx} ${y + up * 7 + 4} ${22 + dx} ${33 - up * 2} ${29 + dx} 35Z" fill="${c}" opacity="${o}"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 60">${wing(k.back, 5, 0.85)}
    <path d="M18 33 5 29l2 5-3 4 14 0Z" fill="${k.back}"/><path d="M15 34c4-7 15-10 26-8 3-5 12-5 14 1 1 4-2 7-5 9-7 6-25 8-35-2Z" fill="${k.body}"/>
    <path d="M20 37c8 5 22 4 29-1-2 7-20 10-29 1Z" fill="${k.belly}"/>${k.band ? '<path d="M41 27c1 4 1 7-1 11l5-2c2-3 2-6 1-9Z" fill="#6E9A8C" opacity=".8"/>' : `<path d="M44 22c4-1 8 0 10 3-3 1-8 0-11-1Z" fill="${k.back}"/><circle cx="47.5" cy="30" r="1.8" fill="${k.back}"/>`}
    <circle cx="50.5" cy="26.5" r="1.7" fill="#23302A"/><path d="m55 27 6 1.5-6 2Z" fill="${k.beak}"/>${wing(k.wing, 0, 1)}</svg>`)}`;
}
const CSS = `.gm-birds{position:fixed;inset:0;z-index:4;overflow:hidden;pointer-events:none;contain:strict}
.gm-bird{position:absolute;left:0;top:0;will-change:transform}
.gm-bird span{position:absolute;inset:0;animation:gm-bob var(--bob) ease-in-out infinite alternate}
.gm-bird img{position:absolute;inset:0;width:100%;height:100%;opacity:0;animation:gm-flap var(--flap) steps(1) infinite;will-change:opacity}
.gm-bird img:nth-child(2){animation-delay:calc(var(--flap) * -.66)}.gm-bird img:nth-child(3){animation-delay:calc(var(--flap) * -.33)}
.gm-bird i{position:absolute;left:18%;width:60%;height:18%;border-radius:50%;background:#23302A;opacity:.13;filter:blur(1px)}
@keyframes gm-flap{0%{opacity:1}33.4%{opacity:0}100%{opacity:0}}@keyframes gm-bob{from{transform:translateY(-3px)}to{transform:translateY(4px)}}
body.tab-away .gm-birds,body.lobby-open .gm-birds{display:none}`;

export function addBirds(host = document.body) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const st = document.createElement('style'), box = document.createElement('div'), art = {};
  st.textContent = CSS; document.head.append(st);
  box.className = 'gm-birds'; box.setAttribute('aria-hidden', 'true'); host.append(box);
  const rnd = (a, b) => a + Math.random() * (b - a);
  function fly(name, x0, y0, right, tilt, late) {
    const k = KINDS[name], w = innerWidth, far = rnd(0.72, 1.12), s = k.size * far, el = document.createElement('div');
    art[name] ||= [1, 0, -1].map((u) => svg(k, u));
    el.className = 'gm-bird';
    el.style.cssText = `width:${s}px;height:${s * 0.94}px;opacity:0;--flap:${Math.round(k.flap * rnd(0.88, 1.15))}ms;--bob:${Math.round(rnd(900, 1500))}ms`;
    el.innerHTML = `<i style="top:${Math.round(150 * far)}%"></i><span>${art[name].map((u) => `<img src="${u}" alt="">`).join('')}</span>`;
    box.append(el);
    // 一條微微起伏的弧線，從畫面一邊飛到另一邊
    const len = w + 160, from = right ? -80 + x0 : w + 80 - x0, dir = right ? 1 : -1, bend = rnd(-46, 46), pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push({ opacity: 1, transform: `translate3d(${from + dir * len * t}px,${y0 + tilt * t + Math.sin(t * Math.PI) * bend}px,0) scaleX(${dir}) rotate(${(tilt / len) * 40 - Math.cos(t * Math.PI) * bend * 0.12}deg)` }); }
    const a = el.animate(pts, { duration: (len / (k.speed * far)) * 1000, delay: late, easing: 'linear', fill: 'none' });
    a.onfinish = a.oncancel = () => el.remove();
  }
  function flock() {
    const name = Math.random() < 0.62 ? 'sparrow' : 'pigeon', n = name === 'sparrow' ? 3 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
    const right = Math.random() < 0.5, y = innerHeight * rnd(0.22, 0.62), tilt = rnd(-120, 60);
    for (let i = 0; i < n; i++) fly(name, -rnd(0, 26) * i, y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * rnd(16, 28), right, tilt + rnd(-14, 14), i * rnd(140, 340));
  }
  let timer = 0;
  const next = (ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!document.hidden && !document.body.matches('.tab-away, .lobby-open, .sheet-open') && box.childElementCount < 7) flock(); next(rnd(6000, 12000)); }, ms); };
  next(2500);
}
