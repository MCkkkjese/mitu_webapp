/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 送出手機推播（GitHub Actions 每小時跑一次，見 .github/workflows/push.yml）
  1. 讀 push/（開啟通知的人）、activities/、每個人的好友名片  2. 用 js/notices.js 算出「新的」通知  3. 送到手機，記在 push_state/，同一則不會送兩次
  ⚠️ 專案是公開的，執行紀錄誰都看得到：只能印數字，不能印暱稱、帳號、訂閱網址或通知內容
  環境變數：TOKEN（Google 短期通行證）、VAPID_PUBLIC_KEY、VAPID_PRIVATE_KEY、TZ=Asia/Taipei；DRY=1 只算不送也不寫
*/
import { pathToFileURL } from 'node:url';
import { makeNotices } from '../js/notices.js';

const P = 'mitu-webapp-tw', BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const plain = (v) => ('mapValue' in v ? fields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'integerValue' in v ? Number(v.integerValue) : 'timestampValue' in v ? Date.parse(v.timestampValue) : 'nullValue' in v ? null : Object.values(v)[0]);
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const parse = (s, fb) => { try { return JSON.parse(s) ?? fb; } catch (e) { return fb; } };
// 訂閱網址是使用者的手機填的，只送到各家瀏覽器的推播伺服器
const HOSTS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)?push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[\w-]+\.notify\.windows\.com$/];
export const okSub = (s) => { try { const u = new URL(s.e); return u.protocol === 'https:' && HOSTS.some((h) => h.test(u.hostname)) && /^[\w-]{80,100}$/.test(s.p) && /^[\w-]{16,30}$/.test(s.a); } catch (e) { return false; } };
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n);

// 這個人現在有哪些新通知；第一次跑時不翻舊帳
export function plan({ push, friends, activities, state, now = new Date() }) {
  const days = parse(push.days, {}), first = !state;
  const box = makeNotices({ save: { walkLog: days.walkLog || {}, dayLog: days.dayLog || {} }, friends, activities: activities.filter((a) => a.active), settings: parse(push.settings, {}), county: push.county || '', box: { list: [], state: state || {} }, now });
  const h = now.getHours(), quiet = parse(push.settings, {}).quiet !== false && (h >= 22 || h < 8);
  return { state: box.state, send: first || quiet ? [] : box.list.slice(0, 3), hold: quiet && !first && box.list.length > 0 };
}

async function main() {
  const { TOKEN, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, DRY } = process.env, H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };
  const call = async (path, opt = {}) => { const r = await fetch(`${BASE}${path}`, { ...opt, headers: H, signal: AbortSignal.timeout(20000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`Firestore ${r.status}`); return r.json(); };
  const all = async (name) => { const out = []; let page = ''; do { const r = await call(`/${name}?pageSize=300${page && `&pageToken=${encodeURIComponent(page)}`}`); out.push(...(r?.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fields(d.fields) }))); page = r?.nextPageToken || ''; } while (page); return out; };
  const query = async (field, uid) => (await call(':runQuery', { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'friends' }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: uid } } }, limit: 100 } }) })).filter((x) => x.document).map((x) => fields(x.document.fields));
  const [people, acts] = [(await all('push')).filter((p) => parse(p.subs, []).length), await all('activities')];
  const areas = { all: '全台灣' };
  for (const a of acts) { const t = a.active && await call(`/activities/${a.id}/stats/total`); a.n = t ? fields(t.fields).n || 0 : 0; a.areaName = areas[a.area] || '同縣市的玩家'; }
  const cards = new Map(), card = async (id) => { if (!cards.has(id)) { const d = await call(`/cards/${id}`); cards.set(id, d ? fields(d.fields) : null); } return cards.get(id); };
  const web = DRY ? null : (await import('web-push')).default;
  if (web) web.setVapidDetails('https://mckkkjese.github.io/mitu_webapp/', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  let sent = 0, gone = 0, failed = 0;
  for (const p of people) {
    try {
      const friends = [];
      for (const f of [...await query('a', p.id), ...await query('b', p.id)]) {
        const id = f.a === p.id ? f.b : f.a, c = await card(id);
        if (c) friends.push({ uid: id, name: clean(c.name, 20) || '好友', week: c.week, weekM: Number(c.weekM) || 0, since: f.at || 0, byMe: f.by === p.id,
          news: parse(c.news, []).filter((x) => x && Number.isFinite(x.t) && x.t <= Date.now()).slice(0, 10).map((x) => ({ t: x.t, k: String(x.k), x: clean(x.x, 40) })) });
      }
      const old = await call(`/push_state/${p.id}`), { state, send, hold } = plan({ push: p, friends, activities: acts, state: old && parse(fields(old.fields).s, null) });
      if (DRY) { sent += send.length; continue; }
      if (hold) continue; // 安靜時間：先不記，早上再送
      let subs = parse(p.subs, []).filter(okSub).slice(0, 5);
      const before = subs.length;
      for (const n of send) for (const s of [...subs]) {
        try { await web.sendNotification({ endpoint: s.e, keys: { p256dh: s.p, auth: s.a } }, JSON.stringify({ title: clean(n.title, 60), body: clean(n.text, 160), tag: n.id, go: n.go }), { TTL: 6 * 3600, timeout: 15000 }); sent++; } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) { subs = subs.filter((x) => x !== s); gone++; } else failed++; // 那支手機已經取消，拿掉
        }
      }
      await call(`/push_state/${p.id}`, { method: 'PATCH', body: JSON.stringify({ fields: { s: { stringValue: JSON.stringify(state) } } }) });
      if (subs.length < before) await call(`/push/${p.id}?updateMask.fieldPaths=subs`, { method: 'PATCH', body: JSON.stringify({ fields: { subs: { stringValue: JSON.stringify(subs) } } }) });
    } catch (e) { failed++; }
  }
  console.log(`開啟通知 ${people.length} 人，${DRY ? '應該送' : '送出'} ${sent} 則，失效手機 ${gone}，失敗 ${failed}`);
  if (failed && !sent && people.length) process.exitCode = 1;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
