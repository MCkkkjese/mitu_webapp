/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  AI 推薦：主頁左下角、「走路」左邊的紫金色大按鈕，按了從按鈕上方冒出對話框（不是整頁）
  - 每次按都先問今天想逛什麼（上次選的先勾好）→「幫我找」→ 對話框收起來，地圖刷一圈紫金色的光，只留選中的地方
  - 正在推薦時再按：看清單（推薦的店家、地標任務兩頁）、換興趣；按鈕上面有「結束推薦」
  - 挑選在 js/ai-pick.js，地圖的動作在 window.mituAi（js/game.js）；遊戲中、導航中不顯示
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GlassTabs } from '../components/liquid-glass';
import { Btn, Card, RoundBtn } from './book';
import { QuestMark } from './icons';
import { LIKES, likeById, walkMin } from '../../js/ai-pick.js';
import { fmtM } from '../data/quest';

const ICON = {
  food: <><path d="M3.500 11.500h17a8.500 8.500 0 0 1-5.500 8h-6a8.500 8.500 0 0 1-5.500-8Z" /><path d="M9 8c-1-1.300 1-2 0-3.500M13 8c-1-1.300 1-2 0-3.500M17 8l3.500-5" /></>,
  cafe: <><path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z" /><path d="M16 10.500h1.500a2.500 2.500 0 0 1 0 5H16M8.500 6c-.8-1 .8-1.700 0-3M12.500 6c-.8-1 .8-1.700 0-3" /></>,
  sweet: <><path d="M4 13h16v7H4Z" /><path d="M4 16c2 1.600 3.300 1.600 5.300 0s3.400-1.600 5.400 0 3.300 1.600 5.300 0M12 13V8.500" /><path d="M12 3.500c1.500 1.700 1.500 3.400 0 4-1.500-.6-1.500-2.300 0-4Z" /></>,
  fresh: <><path d="M12 8c-3-2.500-8-1-8 4.500C4 17 7 21 9.500 21c1 0 1.500-.5 2.500-.5s1.500.5 2.500.5c2.500 0 5.500-4 5.500-8.500C20 7 15 5.500 12 8Z" /><path d="M12 8c0-2.500 1-4.500 3.500-5" /></>,
  book: <><path d="M4 5.500C6.500 4 9.500 4 12 6c2.500-2 5.500-2 8-.5V19c-2.500-1.500-5.500-1.500-8 .5-2.500-2-5.500-2-8-.5Z" /><path d="M12 6v13.500" /></>,
  art: <><path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18c1.800 0 2.500-1.500 2.500-3.500 0-4.700-3.800-8.500-8.500-8.500Z" /><path d="M8 11v.1M11 7.500v.1M15.500 8.500v.1" strokeWidth="2.800" /></>,
  old: <><circle cx="12" cy="13" r="7.500" /><path d="M12 9v4l2.500 2M9.500 2.500h5" /></>,
  fun: <><circle cx="12" cy="9" r="2" /><path d="M12 7c-2.500-4 2.500-4 0 0ZM14 9c4-2.500 4 2.500 0 0ZM12 11c2.500 4-2.500 4 0 0ZM10 9c-4 2.500-4-2.500 0 0ZM12 13v8M12 18c1.500-2 3.500-2.500 5-2" /></>,
  faith: <><path d="M2.500 9.500C6 9 8.500 7.500 10 5h4c1.500 2.500 4 4 7.500 4.500L20 12H4Z" /><path d="M6 12v8M18 12v8M10 20v-5h4v5M3.500 20h17" /></>,
  house: <><path d="M3 11 12 4l9 7M5.500 9.500V20h13V9.500" /><path d="M10 20v-6h4v6" /></>,
  rail: <><rect x="6" y="3.500" width="12" height="13" rx="3" /><path d="M6 11h12M9 14v.1M15 14v.1M8.500 16.500 6 21M15.500 16.500 18 21" /></>,
  fort: <><path d="M4 20V6h3v2.500h3V6h4v2.500h3V6h3v14Z" /><path d="M9.500 20v-4a2.500 2.500 0 0 1 5 0v4" /></>,
};
const Pic = ({ id, size = 26 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[id]}</svg>;
const Spark = ({ size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d="M10 3.500c.9 4.700 2.300 6.100 7 7-4.700.9-6.100 2.300-7 7-.9-4.700-2.300-6.100-7-7 4.700-.9 6.100-2.300 7-7ZM18.500 14c.4 2.100 1 2.700 3 3.100-2 .4-2.600 1-3 3.100-.4-2.100-1-2.700-3-3.100 2-.4 2.600-1 3-3.100Z" /></svg>;
const far = (d) => (d < 2500 ? `走路約 ${walkMin(d)} 分` : `離你 ${fmtM(d)}`);

function Pick({ like, on, onClick }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`ai-pick ${on ? 'is-on' : ''}`}>
      <Pic id={like.id} /><span>{like.name}</span>
    </button>
  );
}

export default function AiPanel({ onOpen }) {
  const [open, setOpen] = useState(false), [ask, setAsk] = useState(true), [view, setView] = useState(null), [likes, setLikes] = useState([]), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [tab, setTab] = useState('shop'), [n, setN] = useState(5), [total, setTotal] = useState(0);
  const [at, setAt] = useState(null), box = useRef(null);
  useEffect(() => { const on = () => setView(window.mituAi?.view() || null); addEventListener('mitu-ai', on); return () => removeEventListener('mitu-ai', on); }, []);
  useLayoutEffect(() => { // 貼在按鈕上面，尾巴對準按鈕中間
    if (!open) return undefined;
    const put = () => { const r = document.querySelector('[data-ai-btn]')?.getBoundingClientRect(); if (r?.width) setAt({ bottom: innerHeight - r.top + 14, tail: r.left + r.width / 2 - 12, max: r.top - 14 - 70 }); };
    put(); addEventListener('resize', put);
    return () => removeEventListener('resize', put);
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    box.current?.focus({ preventScroll: true });
    const out = (e) => { if (!box.current?.contains(e.target) && !e.target.closest?.('[data-ai-btn], .tour')) setOpen(false); }, esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    const shut = () => setOpen(false);
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc); addEventListener('mitu-tab-change', shut);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc); removeEventListener('mitu-tab-change', shut); };
  }, [open]);

  const press = () => {
    if (open) { setOpen(false); return; }
    if (!window.mituAi || window.mituMove?.locked()) return; // 地圖還沒載好、或車速太快
    onOpen?.();
    setMsg(''); setAsk(!view); setTab('shop'); setN(5); setTotal(window.mituAi.total());
    setLikes(view?.likes || window.mituAi.likes());
    window.mituKeep?.sfx('tap'); setOpen(true);
  };
  const flip = (id) => { setMsg(''); setLikes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); };
  const go = async () => {
    if (!likes.length) { setMsg('先選一個你有興趣的'); return; }
    setBusy(true);
    const r = await window.mituAi.start(likes);
    setBusy(false);
    if (r.no === 'none') { setMsg('20 公里內找不到這一類，多選幾種看看'); return; }
    if (!r.no) setOpen(false);
  };
  const list = view?.places || [], quests = view?.quests || [];

  return (
    <>
      <div className="ai-dock">
        {view && <button type="button" className="ai-end" onClick={() => { setOpen(false); window.mituAi.stop(); }}>結束推薦</button>}
        <span className="ai-halo" aria-hidden="true" />
        <RoundBtn css data-ai-btn="" label={view ? `AI 推薦了 ${list.length} 個地方，看清單` : 'AI 推薦：幫我找想逛的店'} aria-expanded={open} onClick={press} className={`ai-btn !h-[84px] !w-[84px] ${open ? 'is-open' : ''}`}>
          <span className="ai-rim" aria-hidden="true" />
          <span className="ai-face"><Spark size={17} /><b>AI</b><small>{view ? `看清單 ${list.length}` : '幫我推薦'}</small></span>
        </RoundBtn>
      </div>
      {open && at && createPortal(
        <div ref={box} tabIndex={-1} role="dialog" aria-label="AI 推薦" className="mv-box ai-box fixed inset-x-3 z-30 mx-auto max-w-[440px] outline-none" style={{ bottom: at.bottom, '--tail': `${at.tail}px` }}>
          <Card css blur={12} tint={0.96} className="relative z-[1] !rounded-[26px] p-0 text-line">
            <span className="absolute inset-0 -z-[1] rounded-[26px] bg-[#FBF6EA]" />
            <div className="ai-head"><Spark size={24} /><div className="min-w-0"><b>{ask ? '今天想逛什麼？' : `AI 幫你挑了 ${list.length} 個地方`}</b><span>{ask ? `可以選好幾個，AI 從 ${total.toLocaleString('en-US')} 間店裡幫你挑` : '地圖上紫金色的就是，點名字看位置'}</span></div></div>
            <div className="overflow-x-hidden overflow-y-auto overscroll-contain p-3.5" style={{ maxHeight: Math.max(220, at.max - 76) }}>
              {ask ? (
                <>
                  <small className="mb-1.5 block text-[14px] font-bold text-line-soft">店家</small>
                  <div className="grid grid-cols-4 gap-2" role="group" aria-label="有興趣的店家">{LIKES.filter((l) => !l.place).map((l) => <Pick key={l.id} like={l} on={likes.includes(l.id)} onClick={() => flip(l.id)} />)}</div>
                  <small className="mt-3 mb-1.5 block text-[14px] font-bold text-line-soft">老地方和地標任務</small>
                  <div className="grid grid-cols-4 gap-2" role="group" aria-label="有興趣的老地方">{LIKES.filter((l) => l.place).map((l) => <Pick key={l.id} like={l} on={likes.includes(l.id)} onClick={() => flip(l.id)} />)}</div>
                  {msg && <p role="alert" className="m-0 mt-2.5 rounded-2xl bg-[#BF4733]/12 px-3.5 py-2.5 text-[15px] leading-snug font-bold text-[#8F2F1F]">{msg}</p>}
                  <Btn css size="lg" disabled={busy} onClick={go} className="ai-go mt-3.5 w-full"><Spark size={20} />{busy ? '挑選中…' : likes.length ? `幫我找（選了 ${likes.length} 種）` : '幫我找'}</Btn>
                </>
              ) : (
                <>
                  <GlassTabs aria-label="推薦的種類" value={tab} onValueChange={setTab} options={[{ value: 'shop', label: `地方 ${list.length}` }, { value: 'quest', label: `地標任務 ${quests.length}` }]} size="lg"
                    className="!grid w-full grid-cols-2 !bg-sage [&_[role=radio]]:!px-1 [&_[role=radio]]:!text-[16px] [&_[role=radio]]:!font-bold [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-[#5B2A8C]" highlightClassName="bg-white shadow-[0_2px_10px_rgba(35,48,42,.12)]" />
                  <div className="mt-2.5 flex flex-col gap-2">
                    {tab === 'shop' ? list.slice(0, n).map((o) => (
                      <button type="button" key={o.id} className="ai-row" onClick={() => { setOpen(false); window.mituAi.open(o.id); }}>
                        <i><Pic id={o.like} size={24} /></i><span><b>{o.n}</b><small>{likeById(o.like).name}・{o.why}</small></span><em>{far(o.d)}</em>
                      </button>
                    )) : quests.map(({ q, d, why }) => (
                      <button type="button" key={q.id} className="ai-row" onClick={() => { setOpen(false); window.mituShowQuest(q.id); }}>
                        {q.stops[0].img ? <img src={q.stops[0].img} alt="" loading="lazy" /> : <i><QuestMark size={38} /></i>}<span><b>{q.name}</b><small>{why}</small></span><em>{far(d)}</em>
                      </button>
                    ))}
                    {tab === 'shop' && list.length > n && <Btn css tone="cream" size="md" onClick={() => setN(99)}>看全部 {list.length} 個</Btn>}
                  </div>
                  <Btn css tone="cream" size="lg" className="mt-2.5 w-full" onClick={() => { setMsg(''); setAsk(true); }}>換別的興趣</Btn>
                </>
              )}
            </div>
          </Card>
        </div>, document.body)}
    </>
  );
}
