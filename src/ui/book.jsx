/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  謎途的共用元件：全部是 Liquid Glass 玻璃元件（src/components/liquid-glass），
  顏色照繪本風原型（material="tinted" ＋ 背景色 class，玻璃就是那個顏色），外緣一圈深棕描邊。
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

// 深棕描邊（插畫的線條感）
// 按鈕沒有 optics 設定，描邊用 CSS 外框畫在玻璃上
const LINE = 'outline-[2.5px] outline-line -outline-offset-[2.5px]';
// 原型的「厚度」：底下一條實心深棕，按下去往下沉
const THICK = '!shadow-[0_4px_0_#4A3B32] active:!shadow-[0_1px_0_#4A3B32] active:translate-y-[3px] transition-[transform,box-shadow] duration-75';
export const LINE_OPTICS = { borderColor: '#4A3B32', borderAlpha: 0.95, borderWidth: 2, outlineColor: '#4A3B32', outlineAlpha: 0.35 };

export function Btn({ tone = 'coral', size = 'lg', className = '', children, ...rest }) {
  return (
    <GlassButton material="tinted" size={size} className={`!rounded-[18px] font-bold ${TONES[tone]} ${LINE} ${THICK} ${className}`} {...rest}>
      {children}
    </GlassButton>
  );
}

export function RoundBtn({ tone = 'cream', label, className = '', children, ...rest }) {
  return (
    <GlassButton material="tinted" size="lg" aria-label={label} className={`aspect-square !h-12 !rounded-[16px] !px-0 ${TONES[tone]} ${LINE} ${THICK} ${className}`} {...rest}>
      {children}
    </GlassButton>
  );
}

// flat：卡片裡的小格子（不要描邊和厚度）
export function Card({ tone = 'cream', flat = false, className = '', children, ...rest }) {
  return (
    <GlassCard material="tinted" className={`rounded-[22px] ${TONES[tone]} ${flat ? '' : 'outline-[2.5px] -outline-offset-[2.5px] outline-line !shadow-[0_4px_0_#4A3B32]'} ${className}`} optics={LINE_OPTICS} {...rest}>
      {children}
    </GlassCard>
  );
}

// 小標籤（長輩、家長、已找到…）：小塊的玻璃卡片
export function Tag({ tone = 'mustard', className = '', children }) {
  return (
    <GlassCard material="tinted" className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${TONES[tone]} ${className}`}>
      {children}
    </GlassCard>
  );
}
