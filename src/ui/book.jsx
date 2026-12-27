/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  謎途的共用元件：全部是 Liquid Glass 玻璃元件（src/components/liquid-glass），
  彩色（珊瑚紅、芥末黃…）＝彩色玻璃（material="tinted"）；奶油白＝透光玻璃（material="clear"，染 75～80% 奶油白，讀起來是原型的奶油白，後面的地圖只隱約透出來）。
  不畫深色外框和實心厚度（2026-12-09 使用者：黑框沒有玻璃感），用玻璃本身的亮邊和柔和陰影。
  ⚠️ 規則（2026-12-09 使用者指定、最優先）：所有元件一律用 Liquid Glass，不要自己手刻卡片或按鈕。

  用法：
    <Btn tone="coral" onClick={…}>出發！</Btn>          tone：coral 珊瑚紅、mustard 芥末黃、cream 奶油白、forest 森林綠
    <Card className="p-4">…</Card>                       奶油白玻璃卡片（tone 可換 sage、mustard、sky…）
    <RoundBtn label="返回" onClick={…}><IconBack /></RoundBtn>
    <Tag tone="lavender">長輩</Tag>
*/
import { GlassButton, GlassCard } from '../components/liquid-glass';

export const TONES = {
  coral: 'bg-coral text-cream',
  mustard: 'bg-mustard text-line',
  cream: 'bg-cream text-line',
  forest: 'bg-forest text-cream',
  sage: 'bg-sage text-line',
  sky: 'bg-sky text-line',
  lavender: 'bg-lavender text-line',
  paper: 'bg-paper text-line',
  ink: 'bg-line text-cream',
};

// 透光玻璃的顏色（奶油白、鼠尾草…）：clear 材質，染一層淡淡的顏色
const CLEAR = { cream: '#FBF8F0', paper: '#FBF8F0', sage: '#F3EEE2', sky: '#DCE9DF' };
const clearText = 'text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line';
// 彩色玻璃：柔和的同色陰影＋上緣一條亮光
const GLOW = 'shadow-[0_8px_22px_rgba(35,48,42,.16),inset_0_1px_0_rgba(255,255,255,.45)]';

export function Btn({ tone = 'coral', size = 'lg', className = '', children, ...rest }) {
  if (CLEAR[tone]) return (
    <GlassButton material="clear" tint={0.22} size={size} className={`!rounded-[18px] font-bold ${clearText} ${className}`} {...rest}>{children}</GlassButton>
  );
  return (
    <GlassButton material="tinted" size={size} className={`!rounded-[18px] font-bold ${TONES[tone]} ${GLOW} ${className}`} {...rest}>
      {children}
    </GlassButton>
  );
}

export function RoundBtn({ tone = 'cream', label, className = '', children, ...rest }) {
  return (
    <GlassButton material={CLEAR[tone] ? 'clear' : 'tinted'} tint={CLEAR[tone] ? 0.2 : undefined} size="lg" aria-label={label}
      className={`aspect-square !h-12 !rounded-full !px-0 ${CLEAR[tone] ? clearText : `${TONES[tone]} ${GLOW}`} ${className}`} {...rest}>
      {children}
    </GlassButton>
  );
}

// 奶油白／鼠尾草／天空藍＝透光玻璃（高透明厚折射，清楚看得到後面）；芥末黃、薰衣草等＝彩色玻璃
// flat：卡片裡的小格子（淡一點的玻璃、沒有陰影）
export function Card({ tone = 'cream', flat = false, tint, live = false, css = false, className = '', children, ...rest }) {
  if (CLEAR[tone]) return (
    <GlassCard live={live} css={css} blur={css ? 10 : 1.6} tint={tint ?? (flat ? 0.18 : 0.26)} optics={{ tintColor: CLEAR[tone] }} className={`rounded-[22px] ${clearText} ${flat ? '!shadow-none' : ''} ${className}`} {...rest}>
      {children}
    </GlassCard>
  );
  return (
    <GlassCard material="tinted" className={`rounded-[22px] ${TONES[tone]} ${flat ? '' : GLOW} ${className}`} {...rest}>
      {children}
    </GlassCard>
  );
}

// 小標籤（長輩、家長、已找到…）：不套 WebGL2 玻璃避免在 Card 內玻璃疊玻璃破圖，保留柔和亮邊質感
export function Tag({ tone = 'mustard', className = '', children }) {
  return (
    <span className={`inline-flex items-center rounded-full border border-white/60 px-2.5 py-0.5 text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,.55)] ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}
