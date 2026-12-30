/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務組隊時，三個角色各自的畫面（角色怎麼分在 js/roles.js；資料是 window.mituTrip.view() 的 roles）
  - RoleIntro  出發時全畫面告訴你：你是誰、要做什麼、隊友各是誰
  - RoleHead   上方卡片：第幾站、還有幾站、現在要做什麼、積分
  - RolePage   解謎師、尋寶師整頁蓋住地圖：這一站的故事／這一站和附近的照片、拍照。引路師看的是地圖，沒有這一頁
  - 一個人兼兩個角色時，兩段都有；兼引路師的，用上方按鈕打開另一段
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn, Card } from './book';
import { ROLES, maskName, roleNames } from '../../js/roles.js';
import { useSpeech } from './speak';
import { fmtM } from '../data/quest';

const PIC = { // 小圖示：地圖、翻開的書、寶箱（大圖在 icons/game/roles/）
  nav: <><path d="M9 4.500 3.500 7v13L9 17.500l6 2.500 5.500-2.500v-13L15 7 9 4.500Z" /><path d="M9 4.500v13M15 7v13" /></>,
  memory: <><path d="M4 5.500C6.500 4 9.500 4 12 6c2.500-2 5.500-2 8-.5V19c-2.500-1.500-5.500-1.500-8 .5-2.500-2-5.500-2-8-.5Z" /><path d="M12 6v13.500" /></>,
  observe: <><path d="M3.500 11V9a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v2M3.500 11h17v8.500h-17Z" /><path d="M10 9.500h4v4.500h-4Z" /></>,
};
export const RolePic = ({ role, size = 24 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PIC[role]}</svg>;
export const RoleTag = ({ role }) => <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] leading-none font-black whitespace-nowrap text-white" style={{ background: ROLES[role].color }}><RolePic role={role} size={16} />{ROLES[role].name}</span>;
const who = (v, role) => (v.team || []).filter((m) => m.roles?.includes(role)).map((m) => (m.me ? '你' : m.name)).join('、') || '隊友';
const NEAR = 100; // 和拍照驗證一樣
const openCamera = () => dispatchEvent(new Event('mitu-open-photo'));

export function RoleIntro({ v }) {
  const key = 'mitu-role-seen', now = `${v.t}|${v.roles.join()}`, [seen, setSeen] = useState(() => { try { return sessionStorage.getItem(key); } catch (e) { return ''; } }), box = useRef(null), open = seen !== now;
  useEffect(() => { if (open) { box.current?.focus(); window.mituKeep?.sfx('unlock'); navigator.vibrate?.(30); } }, [open]);
  if (!open) return null;
  const ok = () => { try { sessionStorage.setItem(key, now); } catch (e) {} setSeen(now); };
  return createPortal(
    <div className="fixed inset-0 z-[64] grid place-items-center overflow-x-hidden overflow-y-auto bg-[#1c2a22]/75 px-5 py-8">
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="你的角色" className="qc-in w-full max-w-[370px] rounded-[30px] bg-cream p-5 text-center text-line outline-none">
        <p className="m-0 text-[16px] font-bold text-line-soft">今天你是</p>
        {v.roles.map((r) => (
          <div key={r} className="mt-3 overflow-hidden rounded-[24px] text-left text-white" style={{ background: ROLES[r].color }}>
            <span className="block bg-[radial-gradient(circle_at_50%_45%,#FFF9EA,#F3E6C6)]"><img src={`icons/game/roles/${r}.webp`} alt="" className={`mx-auto block object-contain ${v.roles.length > 1 ? 'h-[104px]' : 'h-[168px]'}`} /></span>
            <span className="block p-4"><b className="block font-serif text-[27px] leading-tight font-black">{ROLES[r].name}</b><span className="mt-0.5 block text-[16px] leading-snug">{ROLES[r].job}</span></span>
          </div>
        ))}
        <ul className="m-0 mt-4 list-none rounded-[22px] bg-sage px-4 py-1.5 text-left">
          {v.team.filter((m) => !m.me && !m.local).map((m) => <li key={m.id} className="flex min-h-12 items-center gap-2"><b className="min-w-0 flex-1 truncate text-[17px]">{m.name}</b><span className="flex flex-wrap justify-end gap-1">{(m.roles || []).map((r) => <RoleTag key={r} role={r} />)}</span></li>)}
        </ul>
        <p className="m-0 mt-3 text-[16px] leading-relaxed">每個人看到的不一樣，說出來才走得到。</p>
        <Btn css className="mt-4 !h-14 w-full !text-[19px]" onClick={ok}>我知道了</Btn>
      </div>
    </div>, document.body);
}

const now = (v) => { // 上方那一句：照角色說現在要做什麼
  const r = v.roles, d = v.way?.d, near = d != null && d <= NEAR, shoot = r.includes('observe');
  if (d == null) return ['正在抓你的位置…', '到空曠一點的地方會比較快'];
  if (near) return shoot ? ['就在附近了！', '找到照片裡的角度，拍照過關'] : ['到了！', `請尋寶師 ${who(v, 'observe')} 拍照過關`];
  if (r.includes('nav')) return [`往${v.way.dir}走 ${fmtM(d)}`, `帶大家走到第 ${v.no} 站`];
  if (r.includes('observe')) return [d < 250 ? '快到了，提醒大家！' : `還有 ${fmtM(d)}`, `跟著引路師 ${who(v, 'nav')} 走`];
  return ['說故事給大家聽', `跟著引路師 ${who(v, 'nav')} 走`];
};
const Act = ({ icon, label, main, onClick }) => <Btn css tone={main ? 'forest' : 'cream'} size="md" onClick={onClick} className="!h-[50px] !min-w-0 flex-1 !rounded-[14px] !px-0 !text-[13px]"><span className="flex flex-col items-center gap-1 leading-none">{icon}{label}</span></Btn>;
const I = ({ children }) => <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.100" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export function RoleHead({ v, far, onPage, onTeam, onTasks }) {
  const [title, sub] = now(v), left = v.total - v.no, map = v.roles.includes('nav'), extra = map ? v.roles.filter((r) => r !== 'nav') : [];
  return (
    <Card css tint={0.92} className="overflow-hidden">
      <div data-tip-area="" className="px-3.5 pt-3 pb-2.5">
        <div className="flex items-center justify-between gap-2"><span className="flex flex-wrap gap-1.5">{v.roles.map((r) => <RoleTag key={r} role={r} />)}</span><span className="shrink-0 text-[15px] font-bold">第 {v.no} 站・{left ? `還有 ${left} 站` : '最後一站'}</span></div>
        <b className="mt-2 block font-serif text-[23px] leading-tight font-black" role="status">{title}</b>
        <span className="mt-0.5 block text-[16px]">{sub}</span>
      </div>
      <div className="flex gap-1.5 px-2 pb-2">
        {map && <Act main icon={<I><path d="M20.500 3.500 3.500 10.500l7 3 3 7Z" /></I>} label="導航" onClick={() => window.mituTrip.go()} />}
        {map && <Act main={far} icon={<I><circle cx="5.500" cy="18.500" r="2.500" /><circle cx="18.500" cy="5.500" r="2.500" /><path d="M8 18.500h7a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h7" /></I>} label={far ? '回來' : '整條路線'} onClick={() => window.mituTripOverview?.()} />}
        {extra.map((r) => <Act key={r} icon={<RolePic role={r} size={19} />} label={r === 'memory' ? '看故事' : '看照片'} onClick={() => onPage(r)} />)}
        <Act icon={<I><path d="M5 20V11M12 20V4M19 20v-6" /></I>} label={`${v.score} 分`} onClick={onTeam} />
        <Act icon={<I><path d="M5 7h14M5 12h14M5 17h9" /></I>} label="更多" onClick={onTasks} />
      </div>
    </Card>
  );
}

function Story({ v }) {
  const s = v.stop, { speaking, speak, stop } = useSpeech(), text = useMemo(() => maskName(s.d, s.n), [s.id]), bare = (t) => t.replace(/○○|這裡|[「」『』\s]/g, '').slice(0, 14), clues = v.clues.filter((c) => bare(c.text) !== bare(text)); // 有些任務的記憶線索就是故事本身，不用再說一次
  return (
    <section aria-label="這一站的故事">
      <Card css tint={0.95} className="p-4.5">
        <p className="m-0 text-[15px] font-bold text-line-soft">第 {v.no} 站的故事</p>
        <h2 className="m-0 mt-0.5 font-serif text-[25px] leading-tight font-black">{v.known ? s.n : s.t}</h2>
        <p className="m-0 mt-3 text-[18px] leading-[1.75]">{v.known ? s.d : text}</p>
        {!v.known && text.includes('○○') && <p className="m-0 mt-2 text-[15px] text-line-soft">○○ 就是這一站的名字，一起猜猜看。</p>}
        <Btn css tone="cream" size="lg" className="mt-3 w-full" onClick={() => (speaking ? stop() : speak('role', text.replaceAll('○○', '這裡')))}>{speaking ? '停止' : '唸給大家聽'}</Btn>
      </Card>
      <Card css tint={0.95} className="mt-3 p-4.5">
        <h3 className="m-0 text-[18px] font-black">線索</h3>
        {clues.map((c) => <div key={c.k} className="mt-2.5"><b className="text-[15px] text-[#8A4E12]">{c.label}</b><p className="m-0 text-[17px] leading-relaxed">{c.text}</p></div>)}
        {v.hint ? <p className="m-0 mt-3 rounded-2xl bg-mustard/25 p-3.5 text-[17px] leading-relaxed font-bold">{v.hints[0]}</p>
          : <Btn css tone="mustard" size="lg" className="mt-3.5 w-full" onClick={() => window.mituTrip.seeHint()}>猜不到，看答案（少 20 分）</Btn>}
      </Card>
    </section>
  );
}
function Photos({ v, onLost }) {
  const s = v.stop, d = v.way?.d, near = d != null && d <= NEAR, around = useMemo(() => window.mituAround?.(s.at, s.n) || [], [s.id]), [bad, setBad] = useState({}), list = around.filter((x) => !bad[x.id]);
  const tell = d == null ? '正在抓你的位置…' : near ? '到了！找到這個角度，拍照過關' : d < 250 ? `快到了，還有 ${fmtM(d)}，跟大家說！` : `還有 ${fmtM(d)}`;
  return (
    <section aria-label="這一站的照片">
      <Card css tint={0.95} className="overflow-hidden p-0">
        <p className={`m-0 px-4 py-3 text-center text-[19px] font-black ${near ? 'bg-[#D8703F] text-white' : d != null && d < 250 ? 'bg-mustard text-line' : 'bg-sage text-line'}`} role="status">{tell}</p>
        {s.img ? <><img src={s.img} alt="下一站的照片" className="block max-h-[46vh] w-full bg-sage object-contain" /><p className="m-0 px-3 py-1 text-right text-[13px] text-line-soft">{s.label}・{s.credit}</p></>
          : <div className="p-4"><b className="text-[17px]">這一站沒有照片，照這句話找</b><p className="m-0 mt-1 text-[18px] leading-relaxed">{v.clues.find((c) => c.k === 'observe')?.text}</p></div>}
        <div className="flex gap-2 p-3 pt-2"><Btn css tone="cream" size="lg" className="shrink-0" onClick={onLost}>找不到</Btn><Btn css size="lg" className={`flex-1 !text-[18px] ${near ? 'qc-go' : ''}`} disabled={!near} onClick={openCamera}>{near ? '拍照過關' : '走到附近才能拍照'}</Btn></div>
      </Card>
      {list.length > 0 && <Card css tint={0.95} className="mt-3 p-4">
        <h3 className="m-0 text-[18px] font-black">附近看得到</h3><p className="m-0 text-[15px] text-line-soft">看到這些，就快到了</p>
        <ul className="m-0 mt-2.5 grid list-none grid-cols-2 gap-2.5 p-0">{list.map((x) => (
          <li key={x.id} className="min-w-0 overflow-hidden rounded-2xl bg-sage"><img src={x.img} alt="" loading="lazy" onError={() => setBad((o) => ({ ...o, [x.id]: 1 }))} className="block h-[104px] w-full object-cover" /><span className="block px-2.5 py-2"><b className="line-clamp-2 text-[15px] leading-snug">{x.n}</b><small className="block text-[14px] text-line-soft">在它的{x.dir}邊 {fmtM(x.d)}</small></span></li>
        ))}</ul>
      </Card>}
    </section>
  );
}
export default function RolePage({ v, only = '', onClose, onLost }) { // only：兼引路師的人從上方按鈕打開的那一段
  const roles = only ? [only] : v.roles;
  const box = useRef(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [v.no]);
  return createPortal(
    <div ref={box} className="role-page paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-sage px-3.5 text-line" data-role-page={roles.join()}>
      <div className="mx-auto flex max-w-[520px] flex-col gap-3">
        {roles.includes('observe') && <Photos v={v} onLost={onLost} />}
        {roles.includes('memory') && <Story v={v} />}
        {only && <Btn css size="lg" className="w-full" onClick={onClose}>回到地圖</Btn>}
      </div>
    </div>, document.body);
}

/* 全隊積分：大家分工，分數是一起的 */
export function RoleTeam({ v, stateOf, face }) {
  return (
    <ul className="m-0 mt-1 flex list-none flex-col gap-2 p-0">
      {v.team.map((m) => (
        <li key={m.id} className="flex min-h-[70px] items-center gap-3 rounded-[22px] bg-white px-3 py-2">{face(m, 50)}
          <span className="min-w-0 flex-1"><b className="block truncate text-[18px]">{m.name}{m.me ? '（你）' : ''}</b><small className="block text-[14px] text-line-soft">{stateOf(m)}</small></span>
          <span className="flex flex-col items-end gap-1">{(m.roles || []).map((r) => <RoleTag key={r} role={r} />)}</span></li>
      ))}
    </ul>
  );
}
export { roleNames };
