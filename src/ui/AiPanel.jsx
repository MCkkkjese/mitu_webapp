/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  謎途 AI 推薦：主頁左下角、「走路」左邊的獅仔玻璃按鈕，按了從按鈕上方冒出對話框（不是整頁），從按鈕刷一圈藍白琥珀的光
  - 三步：先選「找店家」或「找地標任務」（分開推薦，不混在一起）→ 打字或點種類 → 幫我找
    → 對話框收起來，地圖刷一圈藍白琥珀的光，只留選中的
  - 正在推薦時再按：看清單、重新找；按鈕上面有「結束推薦」
  - 種類、看懂文字、挑選都在 js/ai-pick.js；地圖的動作在 window.mituAi（js/game.js）；遊戲中、導航中不顯示
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GlassCard } from '../components/liquid-glass';
import { Btn, RoundBtn } from './book';
import { IconChevron, QuestMark } from './icons';
import { AiLion, ThinkText } from './AiReport';
import { aiWash, aiThink } from '../../js/ai-wash.js';
import { SHOPS, THEMES, GROUPS, likeById, walkMin } from '../../js/ai-pick.js';
import { fmtM } from '../data/quest';

const far = (d) => (d < 2500 ? `走路約 ${walkMin(d)} 分` : `離你 ${fmtM(d)}`);
const IconShop = ({ size = 40 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10v9.500h16V10M3 9l1.800-5h14.400L21 9a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" /><path d="M9.500 19.500V14h5v5.500" /></svg>;
const Pick = ({ like, on, onClick }) => <button type="button" aria-pressed={on} onClick={onClick} className={`ai-pick ${on ? 'is-on' : ''}`}>{like.name}</button>;

export default function AiPanel({ onOpen }) {
  const [open, setOpen] = useState(false), [step, setStep] = useState('mode'), [mode, setMode] = useState('shop'), [view, setView] = useState(null); // step：mode 選哪一種、ask 選種類、list 看清單
  const [likes, setLikes] = useState([]), [text, setText] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [n, setN] = useState(6), [total, setTotal] = useState({ shop: 0, quest: 0 });
  const [at, setAt] = useState(null), box = useRef(null);
  useEffect(() => { const on = () => setView(window.mituAi?.view() || null); addEventListener('mitu-ai', on); return () => removeEventListener('mitu-ai', on); }, []);
  useLayoutEffect(() => { // 貼在按鈕上面，尾巴對準按鈕中間
    if (!open) return undefined;
    const put = () => { const r = document.querySelector('[data-ai-btn]')?.getBoundingClientRect(); if (r?.width) setAt({ bottom: innerHeight - r.top + 14, tail: r.left + r.width / 2 - 12, max: r.top - 14 - 16 }); };
    put(); addEventListener('resize', put);
    return () => removeEventListener('resize', put);
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    box.current?.focus({ preventScroll: true });
    const out = (e) => { if (!box.current?.contains(e.target) && !e.target.closest?.('[data-ai-btn], .tour')) setOpen(false); }, esc = (e) => { if (e.key === 'Escape') setOpen(false); }, shut = () => setOpen(false);
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc); addEventListener('mitu-tab-change', shut);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc); removeEventListener('mitu-tab-change', shut); };
  }, [open]);

  useLayoutEffect(() => { if (!open || !at) return undefined; let live = true; const g = box.current.querySelector('.ai-glass'); aiThink(g, 420).then(() => { if (live) aiWash(g, true, { from: document.querySelector('[data-ai-btn]') }); }); return () => { live = false; }; }, [open, !!at]); // 打開時想一下，再刷開

  const press = () => {
    if (open) { setOpen(false); return; }
    if (!window.mituAi || window.mituMove?.locked()) return; // 地圖還沒載好、或車速太快
    onOpen?.();
    setMsg(''); setN(6); setTotal(window.mituAi.total()); setStep(view ? 'list' : 'mode');
    if (view) setMode(view.mode);
    window.mituKeep?.sfx('tap'); setOpen(true);
  };
  const choose = (m) => { setMode(m); setLikes(window.mituAi.likes(m)); setText(''); setMsg(''); setStep('ask'); };
  const flip = (id) => { setMsg(''); setLikes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); };
  const go = async (e) => {
    e?.preventDefault(); document.activeElement?.blur?.();
    setBusy(true);
    const g = box.current?.querySelector('.ai-glass'); if (g) await aiThink(g, 950);
    const r = await window.mituAi.start({ mode, likes, text });
    setBusy(false);
    if (r.no === 'empty') setMsg('打幾個字，或點一種你想逛的');
    else if (r.no === 'none') setMsg(text.trim() ? `找不到「${text.trim()}」，換個說法，或直接點下面的種類` : '20 公里內找不到這一種，多選幾種看看');
    else if (!r.no) setOpen(false);
  };
  const quest = mode === 'quest', list = (quest ? view?.quests : view?.places) || [];
  const title = step === 'mode' ? '謎途 AI' : step === 'ask' ? (quest ? '找地標任務' : '找店家') : quest ? `挑了 ${list.length} 個地標任務` : `挑了 ${list.length} 間店`;
  const sub = step === 'mode' ? '想找什麼？我在地圖上標給你看' : step === 'ask' ? (quest ? `從 ${total.quest} 條路線裡挑，不選就給你最近的` : `從 ${total.shop.toLocaleString('en-US')} 間店裡挑`) : quest ? '點一個，看看這個任務' : '點一間，看它在哪裡';

  return (
    <>
      <div className="ai-dock">
        {view && <button type="button" className="ai-end" onClick={() => { setOpen(false); window.mituAi.stop(); }}>結束推薦</button>}
        <RoundBtn css data-ai-btn="" label={view ? '看 AI 推薦的清單' : '謎途 AI 推薦：幫我找店家或地標任務'} aria-expanded={open} onClick={press} className={`ai-btn !h-[78px] !w-[78px] ${open ? 'is-open' : ''}`}>
          <span className="ai-face"><AiLion size={48} /><b>{view ? '看清單' : 'AI 推薦'}</b></span>
        </RoundBtn>
      </div>
      {open && at && createPortal(
        <div ref={box} tabIndex={-1} role="dialog" aria-label="謎途 AI 推薦" className="mv-box ai-box fixed inset-x-3 z-30 mx-auto max-w-[440px] outline-none" style={{ bottom: at.bottom, '--tail': `${at.tail}px` }}>
          <GlassCard css blur={16} className="ai-glass ai-paint !rounded-[28px]" style={{ maxHeight: at.max }}>
            <div className="ai-head">
              {step === 'ask' ? <button type="button" aria-label="回上一步" onClick={() => setStep('mode')} className="ai-back"><IconChevron size={22} className="rotate-180" /></button> : <AiLion size={50} />}
              <div className="min-w-0"><b>{title}</b><span>{sub}</span></div>
            </div>
            {step === 'mode' && (
              <div className="ai-modes">
                <button type="button" onClick={() => choose('shop')}><i><IconShop /></i><b>找店家</b><span>吃的、喝的、逛的</span></button>
                <button type="button" onClick={() => choose('quest')}><i><QuestMark size={44} /></i><b>找地標任務</b><span>老屋、廟宇、鐵道</span></button>
              </div>
            )}
            {step === 'ask' && (
              <form onSubmit={go} className="flex min-h-0 flex-1 flex-col">
                <div className="px-4"><input type="search" enterKeyHint="search" value={text} maxLength={40} onChange={(e) => { setText(e.target.value); setMsg(''); }} aria-label={quest ? '輸入地名或主題' : '輸入店名或種類'} placeholder={quest ? '輸入地名或主題，例如：淡水、廟' : '輸入店名或種類，例如：牛肉麵'} className="ai-input" /></div>
                {msg && <p role="alert" className="ai-msg">{msg}</p>}
                <div className="ai-scroll">
                  {(quest ? [['主題', THEMES]] : GROUPS.map((g, i) => [g, SHOPS.filter((l) => l.g === i)])).map(([g, items]) => (
                    <div key={g} role="group" aria-label={g}><small>{g}</small><div className="ai-picks">{items.map((l) => <Pick key={l.id} like={l} on={likes.includes(l.id)} onClick={() => flip(l.id)} />)}</div></div>
                  ))}
                </div>
                <div className="ai-foot"><Btn css type="submit" size="lg" disabled={busy} className="ai-go w-full">{busy ? <ThinkText /> : likes.length ? `幫我找（${likes.length} 種）` : '幫我找'}</Btn></div>
              </form>
            )}
            {step === 'list' && (
              <>
                <div className="ai-scroll !pt-0">
                  {!quest ? list.slice(0, n).map((o) => (
                    <button type="button" key={o.id} className="ai-row" onClick={() => { setOpen(false); window.mituAi.open(o.id); }}><span><b>{o.n}</b><small>{likeById(o.like).name}・{o.why}</small></span><em>{far(o.d)}</em></button>
                  )) : list.map(({ q, d, why }) => (
                    <button type="button" key={q.id} className="ai-row" onClick={() => { setOpen(false); window.mituShowQuest(q.id); }}>{q.stops[0].img ? <img src={q.stops[0].img} alt="" loading="lazy" /> : <i><QuestMark size={38} /></i>}<span><b>{q.name}</b><small>{why}</small></span><em>{far(d)}</em></button>
                  ))}
                  {!quest && list.length > n && <button type="button" className="ai-more" onClick={() => setN(99)}>看全部 {list.length} 間</button>}
                </div>
                <div className="ai-foot"><Btn css size="lg" onClick={() => { setMsg(''); setStep('mode'); }} className="ai-go w-full">重新找</Btn></div>
              </>
            )}
          </GlassCard>
        </div>, document.body)}
    </>
  );
}
