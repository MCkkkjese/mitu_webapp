/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務（quest.html）：照企劃書「地標任務（組隊每一關）」＋「會合與結算」
    #team   一個人或組隊、房間、角色 → 出發回到主頁地圖（src/pages/Team.jsx）
    #puzzle 每位隊員各自看線索（一支手機輪流看，或傳連結到對方手機）→ 三級提示 → 拍照
    #photo  拍照驗證 → 過關：+100、碎片、約 20 秒故事 → 下一關
    #result 全員會合 → 拼碎片、最終謎題 → 計分、星等、低碳里程
    #story  完整在地故事，每句附出處
  - 關卡內容、線索分配、計分規則都在 js/quests.js；進度只存在這支手機（localStorage mitu-quest）
  - 真的用 GPS；人不在現場可以用「示範模式」走一遍（畫面會標示範，分數不算進個人紀錄）
  - 組隊時每支手機看自己的線索（team[i].away＝別人的手機），過關會透過房間同步（js/room.js）；過關後回主頁地圖看下一站
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BookMap from '../ui/BookMap';
import { Card, Btn, Tag } from '../ui/book';
import { Header, Footer, IconBulb, IconCamera, IconCheck, IconSound, IconStar, Piece, StoryCard } from '../ui/quest-parts';
import { useSpeech } from '../ui/speak';
import PhotoCheck from './PhotoCheck';
import Team from './Team';
import { myRoom, watchRoom, patchRoom } from '../../js/room.js';
import { loadOldPhotos, overlayFor } from '../../js/old-photos.js';
import { loadCloud, track as logEvent, flush } from '../../js/cloud-content.js';

loadOldPhotos();
flush();
import { toast } from '../ui/Toast';
import { classifyMovement, startMotionSensor } from '../../js/transit.js';
import { QUESTS, questById, CLUES, HINTS, PHOTO_M, CAR_KG_PER_KM, REWARD_KEY, distM, dirName, fmtM, scoreRun, loadRun, saveRun, newRun } from '../data/quest';

const params = new URLSearchParams(location.search);
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const field = 'h-12 min-w-0 rounded-2xl border border-line/15 bg-white/80 px-3 text-base text-line';
const MAP_BOX = 'rounded-2xl shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]';

/* ---------- 定位、里程、低碳占比 ----------
  走路、騎車、大眾運輸算低碳；時速超過 25 又不是大眾運輸，算開車並暫停拍照（和地圖同一套判斷 js/transit.js） */
function useTracker(run, update) {
  const [pos, setPos] = useState(null);
  const [err, setErr] = useState('');
  const [move, setMove] = useState(null);
  const active = !!run && !run.done, demo = !!run?.demo;
  const up = useRef(update);
  up.current = update;
  useEffect(() => {
    if (!active || demo) return undefined;
    if (!navigator.geolocation) { setErr('這台裝置不支援定位'); return undefined; }
    startMotionSensor();
    let last = null, kmh = 0;
    const id = navigator.geolocation.watchPosition((p) => {
      const at = [p.coords.longitude, p.coords.latitude], ts = p.timestamp || Date.now();
      if (p.coords.accuracy > 80) { setErr('定位還不準，請走到空曠一點的地方'); return; }
      setErr(''); setPos(at);
      if (!last) { last = { at, ts }; return; }
      const d = distM(last.at, at), dt = (ts - last.ts) / 1000;
      if (d < 4) return; // GPS 原地飄動不算
      const v = p.coords.speed >= 0 && p.coords.speed !== null ? p.coords.speed * 3.6 : dt > 0.5 ? (d / dt) * 3.6 : kmh;
      kmh = kmh ? kmh * 0.4 + v * 0.6 : v;
      const st = classifyMovement({ speedKmh: kmh, lng: at[0], lat: at[1] });
      setMove(st);
      last = { at, ts };
      if (d > 1500 && !st.isTransit) return; // 定位亂跳
      up.current((r) => addMove(r, at, d, st.isTransit ? 'transit' : st.overSpeed ? 'car' : 'walk', st.co2Factor));
    }, (e) => setErr(e.code === 1 ? '沒有定位權限，請到瀏覽器設定打開' : '暫時抓不到位置'), { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [active, demo]);
  return { pos: demo ? run.trail.at(-1) || questById(run.id).route[0] : pos, err, over: !!move?.overSpeed, move };
}
function addMove(r, at, d, kind, factor) {
  const tail = r.trail.at(-1);
  return { ...r, trail: !tail || distM(tail, at) > 8 ? [...r.trail, at].slice(-900) : r.trail,
    m: { ...r.m, [kind]: r.m[kind] + d, co2: r.m.co2 + (d / 1000) * (kind === 'car' ? 0 : factor ?? CAR_KG_PER_KM) } };
}

/* ---------- 解謎任務 ---------- */
function Clue({ m, kind, stop, speech }) {
  const c = stop.clues[kind], text = m.age === 'kid' ? c.kid : c.t, id = `${stop.n}-${kind}`, on = speech.speaking === id;
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2">
        <Tag tone="mustard">{CLUES[kind].label}</Tag>
        <button type="button" onClick={() => (on ? speech.stop() : speech.speak(id, text) || toast('這台裝置沒有中文語音'))} className="flex min-h-9 items-center gap-1 rounded-full px-2 text-sm font-bold text-forest"><IconSound on={on} />{on ? '停止' : '唸給我聽'}</button>
      </div>
      <p className={`m-0 mt-1.5 leading-relaxed ${m.age === 'elder' ? 'text-[21px]' : m.age === 'kid' ? 'text-[19px]' : 'text-[17px]'}`}>{text}</p>
    </div>
  );
}
function Puzzle({ q, run, update, track, back, next }) {
  // 這支手機上的人：自己，加上沒帶手機的隊員
  const s = q.stops[run.stage], mine = run.team.map((_, i) => i).filter((i) => !run.team[i].away), solo = mine.length === 1;
  const [who, setWho] = useState(mine[0] ?? 0);
  const [open, setOpen] = useState(solo);
  const [ask, setAsk] = useState(false);
  const speech = useSpeech();
  const lv = run.hints[run.stage], sc = scoreRun(q, run), readBy = run.read[run.stage] || {};
  const markRead = (i) => update((r) => ({ ...r, read: { ...r.read, [r.stage]: { ...(r.read[r.stage] || {}), [i]: 1 } } }));
  useEffect(() => { if (solo && !readBy[who]) markRead(who); }, [run.stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const { pos, err, over } = track;
  // 提示圈故意不把答案放在正中央
  const area = useMemo(() => (lv >= 2 ? { at: [s.at[0] + (run.stage % 2 ? 0.00042 : -0.00042), s.at[1] + (run.stage > 1 ? -0.0003 : 0.0003)], r: 110 } : null), [lv, s, run.stage]);
  const live = useMemo(() => ({ me: pos, trail: run.trail, area,
    pins: [...q.stops.slice(0, run.stage).map((x) => ({ at: x.at, label: `${x.name} ✓`, kind: 'label' })), ...(lv >= 3 ? [{ at: s.at, label: '?', kind: 'ask' }] : [])] }), [pos, run.trail, area, lv, run.stage, q, s]);
  const hintText = [
    pos ? (distM(pos, s.at) < 40 ? '目標就在你附近，看看四周。' : `目標在你的${dirName(pos, s.at)}方。`) : '打開定位後，這裡會告訴你往哪個方向走。',
    `範圍在${s.area}${pos ? `，離你大約 ${fmtM(distM(pos, s.at))}` : ''}。地圖上的圈圈裡面就是。`,
    s.near,
  ];
  // 示範模式：小人沿著真實路線走到任務點附近
  const walking = useRef(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => clearInterval(walking.current), []);
  const near = (p) => q.route.reduce((b, c, i) => { const d = distM(c, p); return d < b[1] ? [i, d] : b; }, [0, Infinity])[0];
  const demoWalk = () => {
    const from = run.trail.length ? near(run.trail.at(-1)) : 0, to = near(s.at);
    const path = [...q.route.slice(from, to + 1)];
    if (path.length < 2) { update((r) => ({ ...r, trail: r.trail.length ? r.trail : [q.route[0]] })); toast('已經在任務點附近了'); return; }
    let i = 0;
    setBusy(true);
    clearInterval(walking.current);
    walking.current = setInterval(() => {
      i++;
      const a = path[i - 1], b = path[i];
      update((r) => addMove({ ...r, trail: r.trail.length ? r.trail : [path[0]] }, b, distM(a, b), 'walk'));
      if (i >= path.length - 1) { clearInterval(walking.current); setBusy(false); toast('走到了，拍照看看'); }
    }, 170);
  };
  const m = run.team[who];
  return (
    <>
      <Header title={s.title} onBack={back} demo={run.demo} right={<span className="text-sm font-bold">{sc.solve - sc.hint} 分</span>}
        sub={<div className="mt-1.5 flex justify-center gap-1.5" role="img" aria-label={`第 ${run.stage + 1} 關，共 ${q.stops.length} 關`}>{q.stops.map((x, i) => <i key={x.n} className={`h-2 w-7 rounded-full ${i < run.stage ? 'bg-forest' : i === run.stage ? 'bg-mustard' : 'bg-line/15'}`} />)}</div>} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        {over && <Card tone="mustard" className="p-3 text-sm font-bold">車速太快了，先暫停解謎和拍照。請注意行車安全，停好再繼續。</Card>}
        <Card className="p-2">
          <div className="relative">
            <BookMap quest={q} live={live} interactive padding={30} className={`h-52 ${MAP_BOX}`} />
            <Tag tone="cream" className="absolute right-2 top-2">{run.demo ? '示範・沿真實路線走' : err || track.move?.label || (pos ? '步行探索' : '定位中…')}</Tag>
          </div>
          {run.demo && <Btn tone="cream" size="md" className="mt-2 w-full" onClick={demoWalk} disabled={busy}>{busy ? '小人走路中…' : '示範：走到任務點'}</Btn>}
        </Card>
        <Card className="p-4">
          {!solo && (
            <div className="mb-1 flex flex-wrap gap-2" role="group" aria-label="現在是誰在看線索">
              {mine.map((i) => [run.team[i], i]).map(([x, i]) => (
                <button key={i} type="button" aria-pressed={i === who} onClick={() => { speech.stop(); setWho(i); setOpen(false); }}
                  className={`flex min-h-10 items-center gap-1 rounded-full border px-3.5 text-sm font-bold ${i === who ? 'border-forest bg-forest text-cream' : 'border-line/15 bg-white/60 text-line'}`}>{x.name}{readBy[i] ? <IconCheck /> : null}</button>
              ))}
            </div>
          )}
          {open ? m.clues.map((k) => <Clue key={k} m={m} kind={k} stop={s} speech={speech} />) : (
            <div className="mt-3 rounded-2xl bg-white/55 p-4 text-center">
              <p className="m-0 text-base font-bold">把手機交給{m.name}</p>
              <p className="m-0 mt-1 text-sm leading-relaxed text-line-soft">這是{m.name}的{m.clues.map((k) => CLUES[k].label).join('、')}。看完用說的告訴大家。</p>
              <Btn tone="mustard" size="md" className="mt-3" onClick={() => { setOpen(true); markRead(who); }}>我是{m.name}，打開線索</Btn>
            </div>
          )}
        </Card>
        {(lv > 0 || ask) && (
          <Card className="p-4">
            <h2 className="m-0 text-base font-bold">提示</h2>
            <ol className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
              {hintText.slice(0, lv).map((t, i) => <li key={i} className="flex gap-2 text-base leading-relaxed"><Tag tone="cream" className="h-6 shrink-0">{HINTS[i].label}</Tag><span>{t}</span></li>)}
            </ol>
            {ask && lv < 3 && (
              <div className="mt-3 rounded-2xl bg-white/55 p-3">
                <p className="m-0 text-base">看「{HINTS[lv].label}」提示，會扣 {HINTS[lv].cost} 分。</p>
                <div className="mt-2 flex gap-2">
                  <Btn tone="cream" size="md" className="flex-1" onClick={() => setAsk(false)}>再想一下</Btn>
                  <Btn tone="mustard" size="md" className="flex-1" onClick={() => { setAsk(false); if (!run.demo) logEvent('hint', `${q.id}-${s.n}`); update((r) => ({ ...r, hints: r.hints.map((n, i) => (i === r.stage ? Math.min(3, n + 1) : n)) })); }}>看提示</Btn>
                </div>
              </div>
            )}
          </Card>
        )}
        <Card className="p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-base font-bold">{!solo ? '隊友進度' : q.final ? '記憶碎片' : '進度'}</h2>
            <span className="text-xs text-line-soft">{q.final ? '碎片' : '已過關'} {run.stage}／{q.stops.length}</span>
          </div>
          {!solo && <div className="mt-3 flex flex-col gap-2 text-sm">{run.team.map((x, i) => <div key={i} className="flex justify-between gap-2"><span>{x.name}・{x.clues.map((k) => CLUES[k].label).join('、')}</span><b className={`shrink-0 ${readBy[i] ? 'text-forest' : 'text-line-soft'}`}>{readBy[i] ? '看過線索了' : '還沒看線索'}</b></div>)}</div>}
          {q.final && <div className="mt-3 flex gap-2">{q.stops.map((x, i) => <Piece key={x.n} i={i} piece={i < run.stage ? x.piece : null} />)}</div>}
        </Card>
      </div>
      <Footer>
        <Btn tone="cream" className="flex-1" disabled={lv >= 3} onClick={() => { setAsk(true); if (ask) setAsk(false); }}><IconBulb />{lv >= 3 ? '提示用完' : `提示 −${HINTS[lv].cost}`}</Btn>
        <Btn tone="coral" className="flex-[2]" onClick={() => (over ? toast('車速太快，請停好再拍') : next())}><IconCamera />拍照解謎</Btn>
      </Footer>
    </>
  );
}

/* ---------- 拍照驗證與過關 ---------- */
function PhotoStep({ q, run, update, track, back, next }) {
  const s = q.stops[run.stage], got = run.results[run.stage], pos = useRef(null);
  pos.current = track.pos;
  const settle = (status, thumb) => { if (!run.demo) logEvent(status, `${q.id}-${s.n}`); update((r) => ({ ...r, results: r.results.map((x, i) => (i === r.stage ? { status, t: Date.now(), photo: thumb } : x)) })); };
  if (!got) {
    const gps = () => {
      if (!pos.current) return { ok: false, text: '還沒抓到位置' };
      const ok = distM(pos.current, s.at) <= PHOTO_M;
      return { ok, text: ok ? (run.demo ? '通過（示範位置）' : '通過') : '還沒走到' };
    };
    return <PhotoCheck demo={run.demo} onFail={() => !run.demo && logEvent('retake', `${q.id}-${s.n}`)} back={back} gps={gps} overlay={overlayFor(`${q.id}-${s.n}`) || (s.img ? { src: `${s.img}?mitu=1`, label: '古蹟照片', credit: '文化部文化資產局' } : null)} passLabel={s.piece ? '收下碎片' : '過關'} tip="拍下你們猜的地方。走到任務點附近，把目標整個拍進去。" onPass={(p) => settle('pass', p)} onReport={(p) => settle('report', p)} />;
  }
  const last = run.stage === q.stops.length - 1, ok = got.status === 'pass';
  return (
    <>
      <Header eyebrow={ok ? 'FOUND IT' : 'REPORTED'} title={ok ? '過關！' : '已回報'} demo={run.demo} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">{s.name}</p>} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        <Card className="flex items-center gap-4 p-4">
          {s.piece && <Piece piece={s.piece} i={run.stage} size={68} />}
          <div>
            <p className="m-0 text-lg font-bold text-forest">{s.piece ? '拿到碎片' : '找到了'} {run.stage + 1}／{q.stops.length}</p>
            <p className="m-0 mt-0.5 text-sm leading-relaxed text-line-soft">{ok ? '解謎 +100 分' : '這一關先不計分。回報記在這支手機上，之後可以拿給工作人員看。'}</p>
          </div>
        </Card>
        {got.photo && <Card className="p-3"><img src={got.photo} alt={`在${s.name}拍的照片`} className="h-48 w-full rounded-2xl object-cover" /></Card>}
        <StoryCard id={`s${s.n}`} title={`${s.name}的故事`} text={s.story} src={s.src} />
      </div>
      <Footer><Btn tone="coral" className="flex-1" onClick={() => { const n = run.stage + 1; update((r) => ({ ...r, stage: n })); if (!run.demo && myRoom()) patchRoom(myRoom().code, { stage: n }).catch(() => toast('連線不穩，隊友晚一點才會看到')); setTimeout(() => next(last), 60); }}>{last ? '全員會合' : `前往第 ${run.stage + 2} 關`}</Btn></Footer>
    </>
  );
}

/* ---------- 會合與結算 ---------- */
function Assemble({ q, solved }) {
  const right = q.stops.map((s) => s.piece);
  const [order, setOrder] = useState([2, 1, 3, 0].slice(0, right.length));
  const [sel, setSel] = useState(null);
  const cur = solved ? right.map((_, i) => i) : order;
  // 兩個字的左半邊可能長得一樣（都是三點水），所以只看左右位置和右半邊是哪個字
  const joined = cur.every((k, i) => right[k][1] === right[i][1] && (right[k][1] === 'L' || right[k][0] === right[i][0]));
  const tap = (i) => {
    if (sel === null) { setSel(i); return; }
    if (sel !== i) { const o = order.slice(); [o[sel], o[i]] = [o[i], o[sel]]; setOrder(o); }
    setSel(null);
  };
  return (
    <div className="flex flex-col items-center">
      <div className="flex justify-center">
        {cur.map((k, i) => <span key={i} style={{ marginLeft: i === 0 ? 0 : joined ? (i % 2 ? 0 : 14) : 8 }}><Piece piece={right[k]} i={k} size={74} join={joined} on={sel === i} onClick={joined ? undefined : () => tap(i)} /></span>)}
      </div>
      {!solved && <p className="m-0 mt-2 text-sm text-line-soft">{joined ? '拼好了！看出是哪兩個字了嗎？' : '點兩片碎片，就會交換位置'}</p>}
    </div>
  );
}
const Stat = ({ big, small, tone }) => <Card tone={tone} className="px-1 py-3 text-center"><div className="text-base font-bold">{big}</div><div className={`text-xs ${tone ? 'opacity-90' : 'text-line-soft'}`}>{small}</div></Card>;
function Result({ q, run, update, story, restart }) {
  const here = run.team.every((_, i) => run.arrived[i]) || run.team.length === 1;
  const [ans, setAns] = useState('');
  const sc = scoreRun(q, run), end = q.stops.at(-1);
  const finish = (ok) => update((r) => {
    if (r.done) return r;
    const out = { ...r, final: { ...r.final, ok, skip: !ok }, done: true, end: Date.now() };
    if (!r.demo) { reward(q, out); logEvent('finish', q.id); }
    return out;
  });
  const submit = () => {
    const a = ans.replace(/\s/g, '');
    if (!a) { toast('先輸入兩個字'); return; }
    if (q.final.answers.includes(a)) finish(true);
    else { update((r) => ({ ...r, final: { ...r.final, tries: r.final.tries + 1 } })); setAns(''); toast('不是這兩個字，再拼拼看'); }
  };
  useEffect(() => { if (here && !run.done && !q.final) finish(false); }, [here, run.done]); // 範例路線沒有最終謎題，到齊就結算
  const live = useMemo(() => ({ trail: run.trail, pins: q.stops.map((s) => ({ at: s.at, label: String(s.n), kind: 'num' })), fit: 'trail' }), [q, run.trail]);
  if (!here) return (
    <>
      <Header title="全員會合" demo={run.demo} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">在{end.name}等大家到齊</p>} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-2.5 px-4 pt-4">
        {run.team.map((m, i) => (
          <Card key={i} className="flex items-center gap-3 p-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/70 font-serif text-lg font-black text-forest">{m.name[0]}</span>
            <strong className="flex-1 text-base">{m.name}</strong>
            {run.arrived[i] ? <span className="flex items-center gap-1 px-3 text-base font-bold text-forest"><IconCheck />到了</span>
              : <Btn tone="mustard" size="md" onClick={() => update((r) => ({ ...r, arrived: { ...r.arrived, [i]: 1 } }))}>我到了</Btn>}
          </Card>
        ))}
        <p className="m-0 px-1 text-sm leading-relaxed text-line-soft">每個人到了就按一下。全員到齊就能結算。</p>
      </div>
    </>
  );
  if (!run.done && !q.final) return null;
  if (!run.done) return (
    <>
      <Header eyebrow="ALL TOGETHER" title="最終謎題" demo={run.demo} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">大家都到齊了，把碎片拼起來</p>} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-4">
        <Card className="p-5">
          <Assemble q={q} />
          <p className="m-0 mt-4 text-center text-base font-bold">{q.final.q}</p>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <input className={`${field} flex-1 text-center text-xl font-bold tracking-[6px]`} value={ans} maxLength={6} aria-label="輸入答案" placeholder="兩個字" onChange={(e) => setAns(e.target.value)} />
            <Btn tone="coral" size="lg" type="submit">送出</Btn>
          </form>
          {run.final.tries >= 2 && <p className="m-0 mt-3 rounded-2xl bg-white/55 p-3 text-base leading-relaxed">{q.final.hint}</p>}
        </Card>
        <button type="button" className="min-h-11 text-sm text-line-soft underline" onClick={() => finish(false)}>不解了，直接結算（少 100 分）</button>
      </div>
    </>
  );
  return (
    <>
      <Header eyebrow="ALL TOGETHER" title="會合成功！" demo={run.demo} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">{q.name}・{run.team.length === 1 ? '獨自完成' : `${run.team.length} 位隊員在${end.name}到齊`}</p>} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        <Card className="p-2">
          <div className="relative"><BookMap quest={q} live={live} padding={26} className={`h-40 ${MAP_BOX}`} /><Tag tone="cream" className="absolute bottom-2 right-2">{run.demo ? '示範的足跡' : '今天的足跡'}</Tag></div>
        </Card>
        {q.final && <Card className="p-4"><Assemble q={q} solved /><p className="m-0 mt-3 text-center text-sm leading-relaxed text-line-soft">{run.final.ok ? `答對了！以前的人挖埤塘存水，就是為了「${q.final.word}」農田。` : `答案是「${q.final.word}」。以前的人挖埤塘存水，就是為了這件事。`}</p></Card>}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-1" role="img" aria-label={`${sc.stars} 顆星`}>{[1, 2, 3].map((n) => <IconStar key={n} lit={n <= sc.stars} />)}</div>
            <div className="text-3xl font-bold text-forest">{sc.total} <span className="text-xs text-line">分</span></div>
          </div>
          <dl className="m-0 mt-3 grid grid-cols-4 gap-1 text-center text-xs text-line-soft">
            {[['解謎', sc.solve], ['提示', sc.hint ? `−${sc.hint}` : 0], ['低碳', `+${sc.carbon}`], ...(q.final ? [['最終', `+${sc.final}`]] : [])].map(([a, b]) => <div key={a}><dt>{a}</dt><dd className="m-0 text-base font-bold text-line">{b}</dd></div>)}
          </dl>
          {sc.reported > 0 && <p className="m-0 mt-2 text-xs text-line-soft">有 {sc.reported} 關是回報通過，沒有計分。</p>}
        </Card>
        <div className="grid grid-cols-3 gap-2">
          <Stat tone="forest" big={`${sc.km.toFixed(1)} km`} small="低碳里程" />
          <Stat big={sc.ratio === null ? '—' : `${Math.round(sc.ratio * 100)}%`} small="低碳占比" />
          <Stat big={`約 ${sc.co2.toFixed(2)} kg`} small="少排碳" />
        </div>
        <p className="m-0 text-center text-xs leading-relaxed text-line-soft">{sc.ratio === null ? '這次沒有移動紀錄，所以沒有低碳加分。' : `以同距離改開汽車、每公里約 ${CAR_KG_PER_KM} 公斤換算，僅供參考。`}{run.demo && <><br />這是示範，分數不會算進你的紀錄。</>}</p>
        <button type="button" className="min-h-11 text-sm text-line-soft underline" onClick={restart}>再玩一次</button>
      </div>
      <Footer>
        <Btn tone="cream" className="flex-1" onClick={() => { location.href = 'index.html'; }}>回地圖</Btn>
        <Btn tone="coral" className="flex-[2]" onClick={story}>閱讀在地故事</Btn>
      </Footer>
    </>
  );
}
// 真的玩完：分數交給遊戲地圖加進總分（js/game.js 讀 mitu-quest-reward），再記一筆歷史戰績
function reward(q, run) {
  const sc = scoreRun(q, run), list = read(REWARD_KEY, []);
  if (list.some((x) => x.t === run.t)) return;
  write(REWARD_KEY, [...list, { t: run.t, n: q.name, at: q.stops[0].at, team: run.team.length, puzzles: sc.passed, bonus: sc.total - sc.passed * 100, walk: Math.round(run.m.walk), transit: Math.round(run.m.transit), transitCo2: Math.max(0, run.m.co2 - (run.m.walk / 1000) * CAR_KG_PER_KM) }]);
  const h = read('mitu-game-history', []);
  if (!h.some((x) => x.t === run.t)) write('mitu-game-history', [{ t: run.t, end: run.end, mode: 'quest', title: `地標任務・${q.name}`, team: [], score: sc.total, m: Math.round(run.m.walk + run.m.transit), st: 0, pc: q.stops.length, pz: sc.passed + (run.final.ok ? 1 : 0), mates: [], gaveUp: false }, ...h].slice(0, 60));
}

/* ---------- 完整在地故事 ---------- */
function Story({ q, run, back }) {
  const full = q.full || q.stops.map((x) => ({ t: `${x.name}：${x.story}`, s: x.src[0].n, u: x.src[0].u }));
  const { speaking, speak, stop } = useSpeech();
  const shots = run.results.map((r, i) => ({ ...r, name: q.stops[i].name })).filter((r) => r.photo);
  return (
    <>
      <Header title="在地故事" onBack={back} demo={run.demo} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">{q.name}・{q.area}</p>} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        <Card className="p-5">
          <Btn tone="mustard" size="md" className="w-full" onClick={() => (speaking ? stop() : speak('full', full.map((x) => x.t).join('')) || toast('這台裝置沒有中文語音，請用看的'))}><IconSound on={!!speaking} />{speaking ? '停止' : '聽完整故事'}</Btn>
          {full.map((x, i) => (
            <div key={i} className="mt-4">
              <p className="m-0 text-[18px] leading-relaxed">{x.t}</p>
              <p className="m-0 mt-0.5 text-xs text-line-soft">{x.u ? <a href={x.u} target="_blank" rel="noopener" className="text-forest underline">{x.s}</a> : x.s}</p>
            </div>
          ))}
        </Card>
        {shots.length > 0 && (
          <Card className="p-4">
            <h2 className="m-0 text-base font-bold">你們拍的照片</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">{shots.map((r) => <figure key={r.name} className="m-0"><img src={r.photo} alt="" className="h-28 w-full rounded-2xl object-cover" /><figcaption className="mt-1 text-center text-xs text-line-soft">{r.name}</figcaption></figure>)}</div>
          </Card>
        )}
        <p className="m-0 px-1 text-xs leading-relaxed text-line-soft">內容依公開資料整理，還沒有請在地文史工作者審過。發現寫錯，歡迎告訴我們。</p>
      </div>
      <Footer><Btn tone="coral" className="flex-1" onClick={() => { location.href = 'index.html'; }}>回地圖</Btn></Footer>
    </>
  );
}

const STEPS = ['team', 'puzzle', 'photo', 'result', 'story'];
export default function Quest() {
  const [run, setRun] = useState(loadRun);
  const [pick, setPick] = useState(() => { const q = questById(params.get('id')); return q?.ready ? q : QUESTS.find((x) => x.ready); });
  const [hash, setHash] = useState(() => location.hash.slice(1));
  const update = useCallback((fn) => setRun((r) => (r ? fn(r) : r)), []);
  useEffect(() => {
    if (!run) return;
    // 照片太多存不下時，寧可丟照片也要留住進度
    if (!saveRun(run)) saveRun({ ...run, results: run.results.map((r) => r && { ...r, photo: '' }) });
  }, [run]);
  const track = useTracker(run, update);
  // 後台改過的謎題、老照片到了就重畫一次
  const [, redraw] = useState(0);
  useEffect(() => { loadCloud({ shops: false }).then(() => redraw((n) => n + 1)); }, []);
  // 每一步寫進網址（#puzzle…），手機的返回手勢會回上一步
  useEffect(() => {
    const on = () => setHash(location.hash.slice(1));
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const q = run ? questById(run.id) : pick;
  // 網址和進度對不上時，以進度為準（例如結算完又按返回）
  let step = STEPS.includes(hash) ? hash : 'team';
  if (step !== 'team') {
    if (!run) step = 'team';
    else if (step === 'story') step = run.done ? 'story' : 'team';
    else if (run.stage >= q.stops.length) step = 'result';
    else if (step === 'result') step = 'puzzle';
    else if (run.results[run.stage]) step = 'photo';
  }
  const page = useRef(null);
  useEffect(() => { page.current?.scrollTo(0, 0); }, [step, run?.stage, run?.done]);
  const go = (s) => { location.hash = s; };
  // 隊友過關了：這支手機也往下一站
  useEffect(() => {
    const room = run && !run.demo && !run.done && myRoom();
    if (!room) return undefined;
    let stop = null, dead = false;
    watchRoom(room.code, (r) => { if (r.mode === 'quest') update((x) => (r.stage > x.stage ? { ...x, stage: Math.min(r.stage, q.stops.length), results: x.results.map((v, i) => v || (i < r.stage ? { status: 'pass', photo: '' } : null)) } : x)); }).then((f) => { if (dead) f(); else stop = f; }).catch(() => {});
    return () => { dead = true; stop?.(); };
  }, [run?.t, run?.done]); // eslint-disable-line react-hooks/exhaustive-deps
  const home = () => { location.href = 'index.html'; };
  const start = (team, demo) => { setRun({ ...newRun(pick, team, demo), invited: false }); go('puzzle'); };
  return (
    // 整頁 fixed 貼滿螢幕、裡面自己捲動（不靠 dvh／innerHeight，iPhone 底部才不會空白）
    <div ref={page} data-glass-backdrop="" className="paper-dots fixed inset-0 overflow-y-auto overscroll-contain bg-sage pb-[calc(env(safe-area-inset-bottom)+120px)] text-line" onScroll={(e) => { if (e.currentTarget.scrollLeft) e.currentTarget.scrollLeft = 0; }}>
      <div className="overflow-x-clip">
      {step === 'team' && <Team q={pick} setQ={setPick} startDemo={(team) => start(team, true)} />}
      {step === 'puzzle' && <Puzzle key={run.stage} q={q} run={run} update={update} track={track} back={() => (run.demo ? go('team') : home())} next={() => go('photo')} />}
      {step === 'photo' && <PhotoStep key={run.stage} q={q} run={run} update={update} track={track} back={() => go('puzzle')} next={(last) => (last ? go('result') : run.demo ? go('puzzle') : home())} />}
      {step === 'result' && <Result q={q} run={run} update={update} story={() => go('story')} restart={() => { setRun(null); saveRun(null); go('team'); }} />}
      {step === 'story' && <Story q={q} run={run} back={() => go('result')} />}
      </div>
    </div>
  );
}
