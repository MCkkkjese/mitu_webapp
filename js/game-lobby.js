/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲大廳（game.html 一進來的全螢幕畫面）
  流程：① 開場動畫（金色台灣＋綠色 Logo 腳印沿著 M 字路線走，出現「謎途」）→ ② 選 AI 隊員（選 2 位）
        → ③ 匹配＋載入：隊員一個一個加入，同時下載這一關的離線地圖（顯示進度）→ 出發
  下方一直輪播遊戲小提示；開場動畫點一下可以跳過。
  AI 隊員都是原創角色，資料在 ROSTER；之後要做真人連線，只要把「匹配」那段換成伺服器配對。
*/
export const ROSTER = [
  { id: 'xiuying', name: '秀英阿嬤', role: '老店通', skill: '找老店家的記憶碎片特別快', look: { skin: '#E8B88E', hair: '#8A8A86', shirt: '#B5643C' }, rate: 1.0 },
  { id: 'awen', name: '阿文', role: '解謎書僮', skill: '線索卡一看就懂，解謎加分', look: { skin: '#F2C9A0', hair: '#23302A', shirt: '#4F7FA8' }, rate: 1.15 },
  { id: 'youzi', name: '小柚', role: '街頭攝影師', skill: '專拍地標，常發現隱藏景點', look: { skin: '#F7DCC0', hair: '#7A4E2D', shirt: '#D9A04A' }, rate: 0.95 },
  { id: 'ade', name: '德伯', role: '廟埕說書人', skill: '古蹟故事都知道，古蹟加分', look: { skin: '#C98E64', hair: '#23302A', shirt: '#3E6B4F', hat: true }, rate: 1.05 },
  { id: 'mia', name: '米亞', role: '跑腿快手', skill: '腳程快，路邊老物件撿得多', look: { skin: '#F2C9A0', hair: '#B07A45', shirt: '#8CC08A' }, rate: 1.1 },
];
export const TEAM_SIZE = 2;

const TIPS = [
  '走到古蹟、老店 30 公尺內，就能拿到記憶碎片',
  '路邊的金色寶盒是老物件，走近就會自動撿起來',
  '集滿 5 張謎題線索卡，就能解開一道謎題',
  '撿到獅仔，牠會一路跟著你走（最多 6 隻）',
  '地圖會先存進手機，沒有網路也看得到',
  '隊員會在附近幫忙找東西，分數一起算',
  '按下方「探索器」，能找出藏在附近的東西',
  '走到古蹟、老店旁邊，按中間「拍照驗證」收集紀念章',
  '有獅仔就能「派獅仔」，幫你把附近的東西叼回來',
  '每天有 3 個任務，完成一項 +100 分',
  '過馬路請看路，不要邊走邊盯著手機',
];

const avatar = (look, size, label) => (window.mituAvatar ? window.mituAvatar(Object.assign({}, look, { size, label })) : '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * 跑完整個大廳，回傳選好的隊員 id 陣列。
 * @param {object} o
 *   title / sub：關卡名稱（自由探索就是「自由探索」）
 *   me：{ name, look } 玩家自己
 *   team：上次選的隊員 id（預設勾選）
 *   footIcons：{ tw, logo } 腳印圖片網址（跟地圖上一樣）
 *   load(progress)：載入工作，progress(0~1, 文字)；大廳會等它跑完（最多等 25 秒）
 */
export async function runLobby(o) {
  const root = document.getElementById('gmLobby');
  root.hidden = false;
  document.body.classList.add('lobby-open');
  startTips(root.querySelector('.lb-tip'));

  // 載入工作從一開始就跑，開場動畫和選隊員的時間都在偷偷下載
  let pct = 0, msg = '準備地圖中…', failed = false;
  const loading = Promise.race([
    Promise.resolve().then(() => o.load((p, m) => { pct = p; if (m) msg = m; renderLoad(); }))
      .catch((e) => { console.error(e); failed = true; }),
    wait(25000),
  ]).then(() => { pct = 1; msg = failed ? '載入失敗，請確認網路後重新整理' : '地圖準備好了'; renderLoad(); return failed; });
  function renderLoad() {
    const bar = root.querySelector('.lb-load i'), txt = root.querySelector('.lb-load span');
    if (bar) bar.style.width = Math.round(pct * 100) + '%';
    if (txt) txt.textContent = `${msg} ${Math.round(pct * 100)}%`;
  }

  // 開場動畫和地圖載入一起跑：動畫比較快就等地圖（顯示百分比），地圖比較快就等動畫播完
  await playIntro(root, o);
  renderLoad();
  const loadFailed = await loading;
  if (loadFailed) {
    const skipEl = root.querySelector('.lb-skip');
    skipEl.innerHTML = '<button class="lb-go" type="button">重新整理</button>';
    skipEl.querySelector('button').addEventListener('click', () => location.reload());
    await new Promise(() => {}); // 停在這裡等重新整理
  }
  root.querySelector('.lb-load')?.classList.add('is-done');
  await wait(350);
  // skipPick：組隊頁已經選好隊伍（從組隊頁按「出發」進來），只播載入畫面
  const team = o.skipPick ? (o.team?.length ? o.team : ROSTER.slice(0, TEAM_SIZE).map((m) => m.id)) : await pickTeam(root, o);
  if (!o.skipPick) await matchTeam(root, o, team);

  root.classList.add('is-leaving');
  await wait(450);
  root.hidden = true;
  root.classList.remove('is-leaving');
  document.body.classList.remove('lobby-open');
  return team;
}

/* ---------- 提示輪播 ---------- */
let tipTimer;
function startTips(el) {
  let i = Math.floor(Math.random() * TIPS.length);
  const show = () => {
    el.classList.remove('is-in');
    setTimeout(() => { el.textContent = TIPS[i++ % TIPS.length]; el.classList.add('is-in'); }, 220);
  };
  show();
  clearInterval(tipTimer);
  tipTimer = setInterval(show, 3200);
}

/* ---------- ① 開場動畫 ---------- */
// M 字路線（和 Logo 同一條），腳印沿線一步一步出現：台灣（金）、Logo（綠）交替
const M_PATH = 'M40 176 V108 A30 30 0 0 1 100 108 V142 A28 28 0 0 0 156 142 V108 A30 30 0 0 1 216 108 V176';
async function playIntro(root, o) {
  const stage = root.querySelector('.lb-stage');
  stage.innerHTML = `
    <div class="lb-intro">
      <svg class="lb-m" viewBox="16 56 226 150" aria-hidden="true">
        <path class="lb-m-trail" d="${M_PATH}"/>
        <g class="lb-steps"></g>
      </svg>
      <h1 class="lb-word">謎途 <span>MiTu</span></h1>
      <p class="lb-quest"><small>${esc(o.sub || '')}</small>${esc(o.title)}</p>
      <div class="lb-load"><i></i><span>準備地圖中… 0%</span></div>
      <p class="lb-skip">點一下畫面跳過動畫</p>
    </div>`;
  const svg = stage.querySelector('svg');
  const path = svg.querySelector('path');
  const g = svg.querySelector('.lb-steps');
  const len = path.getTotalLength();
  const N = 22;
  let skipped = false;
  const skip = () => { skipped = true; };
  root.addEventListener('click', skip, { once: true });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (let i = 0; i < N; i++) {
    const at = (len * (i + 0.5)) / N;
    const p = path.getPointAtLength(at), q = path.getPointAtLength(Math.min(len, at + 1));
    const ang = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + 90;
    const side = i % 2 ? 5 : -5; // 左右腳錯開一點
    const rad = ((ang) * Math.PI) / 180;
    const x = p.x + Math.cos(rad) * side, y = p.y + Math.sin(rad) * side;
    const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    img.setAttribute('href', i % 2 ? o.footIcons.logo : o.footIcons.tw);
    img.setAttribute('width', 19); img.setAttribute('height', 19);
    img.setAttribute('x', -9.5); img.setAttribute('y', -9.5);
    img.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(0)})`);
    img.classList.add('lb-step');
    img.style.animationDelay = reduce ? '0s' : `${0.25 + i * 0.075}s`;
    g.appendChild(img);
  }
  stage.querySelector('.lb-intro').classList.add('is-play');
  const until = performance.now() + (reduce ? 1200 : 4200);
  while (!skipped && performance.now() < until) await wait(80);
  root.removeEventListener('click', skip);
  // 動畫播完：腳印全部顯示（跳過時也一樣），提示改成等地圖
  stage.querySelector('.lb-intro').classList.add('is-done');
  stage.querySelector('.lb-skip').textContent = '';
}

/* ---------- ② 選隊員 ---------- */
function pickTeam(root, o) {
  return new Promise((resolve) => {
    const chosen = new Set((o.team || []).filter((id) => ROSTER.some((r) => r.id === id)).slice(0, TEAM_SIZE));
    for (const r of ROSTER) if (chosen.size < TEAM_SIZE) chosen.add(r.id);
    const stage = root.querySelector('.lb-stage');
    stage.innerHTML = `
      <div class="lb-pick">
        <p class="lb-kicker">${esc(o.title)}</p>
        <h2>選擇你的隊員</h2>
        <p class="lb-hint">選 ${TEAM_SIZE} 位 AI 隊員和你一起探索，他們會在附近幫忙找東西</p>
        <div class="lb-roster" role="group" aria-label="AI 隊員"></div>
        <button class="lb-go" type="button">開始匹配</button>
      </div>`;
    const box = stage.querySelector('.lb-roster');
    const go = stage.querySelector('.lb-go');
    const render = () => {
      box.innerHTML = ROSTER.map((r) => `
        <button class="lb-mate" type="button" data-id="${r.id}" aria-pressed="${chosen.has(r.id)}">
          ${avatar(r.look, 52, r.name)}
          <span><b>${esc(r.name)}</b><small>${esc(r.role)}</small><em>${esc(r.skill)}</em></span>
        </button>`).join('');
      go.disabled = chosen.size !== TEAM_SIZE;
      go.textContent = chosen.size === TEAM_SIZE ? '開始匹配' : `再選 ${TEAM_SIZE - chosen.size} 位`;
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (!b) return;
      const id = b.dataset.id;
      if (chosen.has(id)) chosen.delete(id);
      else { if (chosen.size >= TEAM_SIZE) chosen.delete([...chosen][0]); chosen.add(id); }
      render();
    });
    go.addEventListener('click', () => resolve([...chosen]));
    render();
  });
}

/* ---------- ③ 匹配（地圖已經準備好，隊員到齊就直接進遊戲） ---------- */
async function matchTeam(root, o, team) {
  const stage = root.querySelector('.lb-stage');
  const mates = team.map((id) => ROSTER.find((r) => r.id === id));
  const slot = (look, name, sub, cls = '') => `<div class="lb-slot ${cls}">${avatar(look, 64, name)}<b>${esc(name)}</b><small>${esc(sub)}</small></div>`;
  stage.innerHTML = `
    <div class="lb-match">
      <p class="lb-kicker">${esc(o.title)}</p>
      <h2 class="lb-match-title">尋找隊員中…</h2>
      <div class="lb-slots">
        ${slot(o.me.look, o.me.name || '你', '隊長', 'is-in')}
        ${mates.map(() => '<div class="lb-slot is-wait"><div class="lb-radar"></div><b>搜尋中</b><small>&nbsp;</small></div>').join('')}
      </div>
    </div>`;
  const slots = stage.querySelectorAll('.lb-slot');
  for (let i = 0; i < mates.length; i++) {
    await wait(550 + Math.random() * 400);
    const m = mates[i];
    slots[i + 1].outerHTML = slot(m.look, m.name, m.role, 'is-in is-new');
  }
  stage.querySelector('.lb-match-title').textContent = '隊伍到齊，出發！';
  await wait(800);
}
