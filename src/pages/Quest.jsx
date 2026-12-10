/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  關卡流程（照繪本風原型 03～06），同一頁切換畫面：
    03 組隊與角色 → 出發！→ 04 解謎任務 → 拍照解謎 → 05 拍照驗證 → 前往會合點 → 06 會合與結算
  元件全部是 Liquid Glass（src/ui/book.jsx）；地圖是真實道路（src/ui/BookMap.jsx）。
  內容是示範資料（src/data/quest.js）。插畫素材（A06 家人頭像、A08 老照片、A09 小鹿歡呼）還沒做，先放位置。
*/
import { useEffect, useRef, useState } from 'react';
import BookMap from '../ui/BookMap';
import { Card, Btn, RoundBtn, Tag } from '../ui/book';
import { QUEST, TEAM, STAGE } from '../data/quest';
import { toast } from '../ui/Toast';

const Line = ({ d, size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const IconBack = () => <Line d={<path d="M15 6l-6 6 6 6" />} />;
const IconInvite = () => <Line d={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6" /></>} />;
const IconBulb = () => <Line d={<><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" /></>} />;
const IconCamera = () => <Line d={<><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></>} />;
const IconCheck = () => <Line size={16} d={<path d="M5 12l4 4 10-10" />} />;
const IconStar = () => <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8Z" fill="#D9A04A" stroke="#23302A" strokeWidth="1.6" strokeLinejoin="round" /></svg>;

function Header({ title, sub, eyebrow, onBack, right }) {
  return (
    <header className="relative flex min-h-14 items-center justify-center px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}>
      {onBack && <RoundBtn label="返回" onClick={onBack} className="absolute left-4"><IconBack /></RoundBtn>}
      <div className="text-center">
        {eyebrow && <p className="m-0 text-xs font-bold tracking-[4px] text-forest">{eyebrow}</p>}
        <h1 className="m-0 text-xl font-bold leading-tight">{title}</h1>
        {sub}
      </div>
      {right && <div className="absolute right-4">{right}</div>}
    </header>
  );
}

function Footer({ children }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex gap-3 px-4 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 14px)', background: 'linear-gradient(transparent, #F3EEE2 30%)' }}>
      {children}
    </div>
  );
}

/* ---------- 03 組隊與角色 ---------- */
function TeamUp({ next }) {
  return (
    <>
      <Header title={<span className="tracking-[6px]">TEAM UP</span>} sub={<p className="m-0 mt-0.5 text-xs text-line-soft">邀請家人，一起出發</p>} onBack={() => history.back()} />
      <div className="flex flex-col gap-4 px-4 pt-3">
        <Card className="p-3">
          <BookMap quest={QUEST} padding={26} className="h-44 rounded-2xl shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]" />
          <h2 className="m-0 mt-3 text-lg font-bold">{QUEST.name}・{QUEST.area}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[[`${QUEST.stops.length} 關`, '關卡'], [`${QUEST.km} km`, '步行'], [`約 ${QUEST.minutes} 分`, '預估']].map(([a, b]) => (
              <div key={b} className="rounded-2xl bg-sage/75 py-2 text-center"><div className="text-base font-bold">{a}</div><div className="text-xs text-line-soft">{b}</div></div>
            ))}
          </div>
        </Card>
        <div className="flex items-baseline justify-between px-1">
          <h2 className="m-0 text-lg font-bold">隊員與角色</h2>
          <span className="text-xs text-line-soft">未滿 12 歲需與大人同組</span>
        </div>
        <div className="flex flex-col gap-2.5">
          {TEAM.map((m) => (
            <Card key={m.id} className="flex items-center gap-3 p-3">
              {/* 家人頭像（素材 A06 a／b／c，做好後換成圖） */}
              <span className="grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-line-soft/50 text-xs text-line-soft" style={{ background: m.color + '55' }}>{m.id}</span>
              <span className="flex flex-1 flex-col">
                <strong className="text-base">{m.name}</strong>
                <small className="text-xs text-line-soft">{m.clue}</small>
              </span>
              <Tag tone={m.role === '長輩' ? 'lavender' : m.role === '家長' ? 'sage' : 'mustard'}>{m.role}</Tag>
            </Card>
          ))}
        </div>
      </div>
      <Footer>
        <Btn tone="cream" className="flex-1" onClick={() => toast('邀請連結（尚未實作）')}><IconInvite />邀請</Btn>
        <Btn tone="coral" className="flex-[2]" onClick={next}>出發！</Btn>
      </Footer>
    </>
  );
}

/* ---------- 04 解謎任務 ---------- */
function Puzzle({ back, next }) {
  const segs = Array.from({ length: STAGE.steps }, (_, i) => (i + 1 < STAGE.step ? 'bg-forest' : i + 1 === STAGE.step ? 'bg-coral' : 'bg-white/50'));
  return (
    <>
      <Header title={STAGE.title} onBack={back} right={<span className="text-xs font-bold">{STAGE.score} 分</span>}
        sub={<div className="mt-1.5 flex justify-center gap-1.5">{segs.map((c, i) => <i key={i} className={`h-2 w-7 rounded-full ${c}`} />)}</div>} />
      <div className="flex flex-col gap-4 px-4 pt-3">
        <Card className="p-2">
          <div className="relative">
            <BookMap quest={QUEST} me={QUEST.me} padding={30} className="h-52 rounded-2xl shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]" />
            <Tag tone="cream" className="absolute bottom-2 left-2">低碳步行中</Tag>
          </div>
        </Card>
        <Card className="p-4">
          <Tag tone="mustard">{STAGE.myClueType}</Tag>
          <p className="m-0 mt-3 text-base leading-relaxed">{STAGE.myClue}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-base font-bold">隊友進度</h2>
            <span className="text-xs text-line-soft">碎片 {STAGE.pieces}／{STAGE.steps}</span>
          </div>
          <div className="mt-3 flex flex-col gap-2 text-xs">
            <div className="flex justify-between"><span>阿公・記憶線索</span><b className="text-forest">已找到</b></div>
            <div className="flex justify-between"><span>媽媽・導航線索</span><b className="text-coral">前往中・120 m</b></div>
          </div>
          <div className="mt-3 flex gap-2">
            {['bg-mustard', 'bg-lavender', '', ''].map((c, i) => (
              <i key={i} className={`size-8 rounded-md ${c ? `${c} shadow-[inset_0_1px_0_rgba(255,255,255,.6)]` : 'border-[1.5px] border-dashed border-line-soft/50'}`} />
            ))}
          </div>
        </Card>
      </div>
      <Footer>
        <Btn tone="cream" className="flex-1" onClick={() => toast('提示：說明牌在步道入口旁邊（提示會扣 10 分）')}><IconBulb />提示</Btn>
        <Btn tone="coral" className="flex-[2]" onClick={next}><IconCamera />拍照解謎</Btn>
      </Footer>
    </>
  );
}

/* ---------- 05 拍照驗證 ---------- */
export function Photo({ back, next, nextLabel = '前往會合點' }) {
  const input = useRef(null);
  const [shot, setShot] = useState(null);
  useEffect(() => () => shot && URL.revokeObjectURL(shot), [shot]);
  const take = () => input.current?.click();
  const checks = [['App 內建相機拍攝', '通過'], ['GPS 在任務點 100 m 內', '通過'], ['AI 比對：同一個物件', '通過']];
  return (
    <>
      <Header title="拍照驗證" onBack={back} />
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setShot(URL.createObjectURL(f)); }} />
      <div className="flex flex-col gap-4 px-4 pt-3">
        <Card className="p-3">
          <button type="button" onClick={take} className="relative grid h-48 w-full place-items-center overflow-hidden rounded-2xl bg-sage/60 text-xs text-line-soft">
            {shot ? <img src={shot} alt="剛拍的照片" className="absolute inset-0 size-full object-cover" /> : '點這裡拍照（示意）'}
            {['left-3 top-3 border-l-[3px] border-t-[3px]', 'right-3 top-3 border-r-[3px] border-t-[3px]', 'bottom-3 left-3 border-b-[3px] border-l-[3px]', 'bottom-3 right-3 border-b-[3px] border-r-[3px]'].map((c) => (
              <i key={c} className={`absolute size-7 border-cream ${c}`} />
            ))}
          </button>
        </Card>
        <Card className="flex flex-col gap-2.5 p-4">
          {checks.map(([a, b]) => (
            <div key={a} className="flex items-center gap-3 text-base">
              <span className="grid size-6 place-items-center rounded-full bg-forest text-cream"><IconCheck /></span>
              <span className="flex-1">{a}</span>
              <span className="text-xs font-bold text-forest">{b}</span>
            </div>
          ))}
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            {/* 素材 A09 小鹿歡呼 */}
            <span className="grid size-12 place-items-center rounded-2xl border-[1.5px] border-dashed border-line-soft/50 bg-mustard/40 text-xs">A09</span>
            <div>
              <p className="m-0 text-lg font-bold text-forest">過關！</p>
              <p className="m-0 text-xs text-line-soft">取得碎片 3／4・+100 分</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-center text-xs text-line-soft">
            <div><div className="grid h-24 place-items-center rounded-2xl border-[1.5px] border-dashed border-line-soft/50 bg-paper">A08 老照片</div><p className="m-0 mt-1">[拍攝年代]</p></div>
            <div><div className="grid h-24 place-items-center overflow-hidden rounded-2xl border-[1.5px] border-dashed border-line-soft/50 bg-sky/50">{shot ? <img src={shot} alt="" className="size-full object-cover" /> : '你剛拍的'}</div><p className="m-0 mt-1">現在</p></div>
          </div>
        </Card>
      </div>
      <Footer>
        <Btn tone="cream" className="flex-1" onClick={take}>重拍</Btn>
        <Btn tone="coral" className="flex-[2]" onClick={next}>{nextLabel}</Btn>
      </Footer>
    </>
  );
}

/* ---------- 06 會合與結算 ---------- */
function Result() {
  return (
    <>
      <Header eyebrow="ALL TOGETHER" title="會合成功！" sub={<p className="m-0 mt-0.5 text-xs text-line-soft">{QUEST.name}・3 位隊員在{QUEST.stops.at(-1).name}到齊</p>} />
      <div className="flex flex-col gap-4 px-4 pt-3">
        <Card className="p-2">
          <div className="relative">
            <BookMap quest={QUEST} padding={26} className="h-40 rounded-2xl shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]" />
            <Tag tone="cream" className="absolute bottom-2 right-2">全家今天的足跡</Tag>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="grid shrink-0 grid-cols-2 gap-1">
            {['bg-mustard', 'bg-lavender', 'bg-[#F4C9BF]', 'bg-sky'].map((c) => <i key={c} className={`size-9 rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,.6)] ${c}`} />)}
          </div>
          <div className="flex-1">
            <p className="m-0 text-base font-bold">最終謎題</p>
            <p className="m-0 mt-1 text-xs text-line-soft">四片碎片拼起來，會出現哪兩個字？</p>
            <Btn tone="mustard" size="md" className="mt-2" onClick={() => toast('輸入答案（尚未實作）')}>輸入答案</Btn>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-1"><IconStar /><IconStar /><IconStar /></div>
            <div className="text-2xl font-bold text-coral">590 <span className="text-xs text-line">分</span></div>
          </div>
          <p className="m-0 mt-2 text-xs text-line-soft">解謎 400・提示 −10・低碳 +100・最終 +100</p>
        </Card>
        <div className="grid grid-cols-3 gap-2">
          <Card tone="forest" className="py-3 text-center"><div className="text-base font-bold">{QUEST.km} km</div><div className="text-xs opacity-90">低碳里程</div></Card>
          <Card className="py-3 text-center"><div className="text-base font-bold">100%</div><div className="text-xs text-line-soft">低碳占比</div></Card>
          <Card className="py-3 text-center"><div className="text-base font-bold">約 0.2 kg</div><div className="text-xs text-line-soft">少排碳</div></Card>
        </div>
        <p className="m-0 text-center text-xs text-line-soft">以同距離改開汽車換算，僅供參考</p>
      </div>
      <Footer>
        <Btn tone="cream" className="flex-1" onClick={() => { location.href = 'index.html'; }}>回地圖</Btn>
        <Btn tone="coral" className="flex-[2]" onClick={() => toast('在地故事（尚未實作）')}>閱讀在地故事</Btn>
      </Footer>
    </>
  );
}

const STEPS = ['team', 'puzzle', 'photo', 'result'];
// 從「新遊戲／組隊解謎」進來（quest.html?next=game#team）：組隊按出發後回主頁玩（主頁就是遊戲畫面：載入畫面 → 遊戲）
const NEXT_GAME = new URLSearchParams(location.search).get('next') === 'game';
export default function Quest() {
  const [step, setStep] = useState(() => (STEPS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'team'));
  // 每一步寫進網址（#puzzle…），手機的返回手勢會回上一步
  useEffect(() => {
    const on = () => setStep(STEPS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'team');
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const page = useRef(null);
  useEffect(() => { page.current?.scrollTo(0, 0); }, [step]);
  const go = (s) => { location.hash = s; };
  return (
    // 整頁 fixed 貼滿螢幕、裡面自己捲動（不靠 dvh／innerHeight，iPhone 底部才不會空白）
    <div ref={page} data-glass-backdrop="" className="paper-dots fixed inset-0 overflow-y-auto overscroll-contain bg-sage pb-[calc(env(safe-area-inset-bottom)+110px)]">
      {step === 'team' && <TeamUp next={() => (NEXT_GAME ? (location.href = 'index.html?start=team') : go('puzzle'))} />}
      {step === 'puzzle' && <Puzzle back={() => history.back()} next={() => go('photo')} />}
      {step === 'photo' && <Photo back={() => history.back()} next={() => go('result')} />}
      {step === 'result' && <Result />}
    </div>
  );
}
