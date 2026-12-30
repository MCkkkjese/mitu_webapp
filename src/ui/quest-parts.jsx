/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務各畫面共用的小零件：圖示、頁首、頁尾按鈕列、碎片（半個字）、故事卡
*/
import { Btn, Card, RoundBtn, Tag } from './book';
import { useSpeech } from './speak';
import { toast } from './Toast';

export const Line = ({ d, size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">{d}</svg>
);
export const IconBack = () => <Line d={<path d="M15 6l-6 6 6 6" />} />;
export const IconInvite = () => <Line d={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6" /></>} />;
export const IconBulb = () => <Line d={<><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" /></>} />;
export const IconCamera = ({ size }) => <Line size={size} d={<><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></>} />;
export const IconCheck = () => <Line size={16} d={<path d="M5 12l4 4 10-10" />} />;
export const IconSound = ({ on }) => <Line size={18} d={<><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />{on ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}</>} />;
export const IconStar = ({ lit = true }) => <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8Z" fill={lit ? '#D9A04A' : 'none'} stroke="#23302A" strokeOpacity={lit ? 1 : 0.35} strokeWidth="1.6" strokeLinejoin="round" /></svg>;

export function Header({ title, sub, eyebrow, onBack, right, demo }) {
  return (
    <header className="relative flex min-h-14 items-center justify-center px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}>
      {onBack && <RoundBtn label="返回" onClick={onBack} className="absolute left-4"><IconBack /></RoundBtn>}
      <div className="px-16 text-center">
        {eyebrow && <p className="m-0 text-xs font-bold tracking-[4px] text-forest">{eyebrow}</p>}
        <h1 className="m-0 text-xl font-bold leading-tight">{title}</h1>
        {sub}
      </div>
      {(right || demo) && <div className="absolute right-4 flex flex-col items-end gap-1">{right}{demo && <Tag tone="lavender">示範</Tag>}</div>}
    </header>
  );
}

export function Footer({ children }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20" style={{ background: 'linear-gradient(transparent, var(--color-sage) 34%)' }}>
      <div className="mx-auto flex max-w-[520px] gap-3 px-4 pt-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 14px)' }}>{children}</div>
    </div>
  );
}

// 碎片＝半個字：side L 是左半邊、R 是右半邊；join＝拼好了，左右靠在一起
const CUT0 = 0.31; // 左半邊占字寬的比例，個別的字可以在資料裡另外給（碎片的第三個值）
const TINT = ['bg-mustard', 'bg-lavender', 'bg-[#F4C9BF]', 'bg-sky'];
export function Piece({ piece, i = 0, size = 44, join = false, on = false, ...rest }) {
  if (!piece) return <i className="block rounded-lg border-[1.5px] border-dashed border-line-soft/50" style={{ width: size * 0.8, height: size * 1.1 }} />;
  const [ch, side, CUT = CUT0] = piece, w = side === 'L' ? CUT : 1 - CUT, f = size * 0.86, pad = join ? 0 : size * 0.12;
  const El = rest.onClick ? 'button' : 'span';
  return (
    <El {...rest} {...(rest.onClick ? { type: 'button' } : {})} aria-label={`碎片：「${ch}」的${side === 'L' ? '左' : '右'}半邊`}
      className={`relative block shrink-0 overflow-hidden text-line transition-all ${TINT[i % 4]} ${join ? (side === 'L' ? 'rounded-l-lg' : 'rounded-r-lg') : 'rounded-lg'} ${on ? 'ring-[3px] ring-forest' : ''}`}
      style={{ width: f * w + pad * 2, height: size * 1.1 }}>
      <b className="absolute font-serif font-black leading-none" style={{ fontSize: f, top: size * 0.1, left: pad - (side === 'L' ? 0 : f * CUT), clipPath: side === 'L' ? `inset(-10% ${(1 - CUT) * 100}% -10% 0)` : `inset(-10% 0 -10% ${CUT * 100}%)` }}>{ch}</b>
    </El>
  );
}

// 故事卡：可以用聽的；每一則都附資料出處
export function StoryCard({ id, title, text, src }) {
  const { speaking, paused, speak, pause, resume } = useSpeech();
  const on = speaking === id;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold">{title}</h2>
        <Btn tone="cream" size="sm" onClick={() => (on ? (paused ? resume() : pause()) : speak(id, text) || toast('這台裝置沒有中文語音，請用看的'))}><IconSound on={on && !paused} />{on ? (paused ? '繼續念' : '暫停') : '聽故事'}</Btn>
      </div>
      <p className="m-0 mt-2 text-base leading-relaxed">{text}</p>
      <p className="m-0 mt-2 text-xs text-line-soft">資料出處：{src.map((s, i) => <span key={s.u}>{i > 0 && '、'}<a href={s.u} target="_blank" rel="noopener" className="text-forest underline">{s.n}</a></span>)}</p>
    </Card>
  );
}
