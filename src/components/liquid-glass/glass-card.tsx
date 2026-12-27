'use client'

// GlassCard — a card made of liquid glass. Your content sits on it; its face frosts and
// tints whatever lies behind the card, so the text stays readable, and its rim pulls it
// towards the centre.
//
//   <GlassCard className="w-64 p-5">…</GlassCard>                              // frosted glass
//   <GlassCard live className="size-44 p-4">…</GlassCard>                      // something moves behind it
//   <GlassCard blur={0} tint={0.3} className="w-64 p-5">…</GlassCard>          // clearer glass
//   <GlassCard material="tinted" className="bg-sky-500 p-5 text-white">…</GlassCard>
//
// The glass takes the card's corners (rounded-[28px] unless you bring a `rounded-*` class)
// and stays still under the pointer: a card holds content, it is not a button. Size and
// padding are yours, with classes. COPY VERBATIM. MIT — https://github.com/bilalgursen/liquid-glass

import { useMemo, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'

import { GlassLayer, type GlassMaterial, type GlassOptics } from './glass-layer'

export type GlassCardProps = {
  children?: ReactNode
  /** Glass look. Default `clear`: frosts and bends what is behind. `tinted` takes the card's own background colour. */
  material?: GlassMaterial
  /** Clear glass: how much tint covers the backdrop (0–1). Default: 0.85 of white on a light page, 0.62 of a dark grey on a dark one; yours applies to both. */
  tint?: number
  /** Clear glass: how much the backdrop is frosted, in px like CSS `blur()` (default 3). `0` shows it sharp. */
  blur?: number
  /** Repaint the backdrop every frame, for content that moves behind the card. It then draws while on screen. */
  live?: boolean
  /** Liquid swell & fluid wave when touched/hovered. Default `true`. */
  swell?: boolean
  /** 只用 CSS 玻璃，不開 WebGL：蓋在一直在動的地圖上時用。 */
  css?: boolean
  /** Fine-tuning of the glass: tint colour, a rim line, frost mix, bend, light and shadow. Merged over the card's own. */
  optics?: GlassOptics
  className?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>

// The card's own glass: the rim pulls the backdrop towards the centre by 6.5% of the viewport,
// fading as (1 − d / (0.7 × half))^12, so the bend stays close to the edge; then a 3 px frost over
// the bent picture, 1.5 times as saturated, under an 85% white tint (62% of rgb(40 40 40) on a dark
// page). Light glass draws no line at its edge. Dark glass has a white line at 45% just inside its
// rim, 0.95 px wide, and a 0.1 px black outline at 17% on its very edge (DARK, below). The dark
// tint, the frost and the saturation are those of Glisse's glass (github.com/0kzh/glisse, MIT);
// the white tint is heavier than its 60%, so what is on a light card reads over any colour. No
// colour split, no light. The drop shadow is CSS (SHADOW, below), two soft layers under the card,
// so it reads the same at every card size.
const CARD_OPTICS: GlassOptics = {
  bendMode: 'bezel',
  // 純淨透明厚玻璃：關閉 rimShine（避免白邊）、大幅降低 dispersion／mirror／inner（避免紫色色散與暗灰髒邊）
  borderColor: '#000000',
  borderAlpha: 0,
  borderWidth: 0,
  outlineColor: '#000000',
  outlineAlpha: 0,
  outlineWidth: 0,
  frostMix: 0.35,
  frostEdge: 0.6,
  saturation: 1.32,
  refraction: 1.9,
  bendDepth: 0.45,
  dispersion: 0.06,
  zoom: 1.05,
  rimShine: 0,
  light: 0.85,
  rim: 0.3,
  rimWidth: 0.6,
  bevel: 0.55,
  fresnel: 0.8,
  inner: 0.3,
  reflection: 0.95,
  caustic: 0.55,
  mirror: 0.2,
  cursorLight: true,
  shadow: 1.05,
  shadowSoftness: 1.25,
  shadowOffset: 1.0,
  shadowFlush: true,
}
const SHADOW = '0 12px 30px rgba(35, 48, 42, 0.11), 0 3px 10px rgba(35, 48, 42, 0.06)'
const TINT = 0.32
/** Dark glass: its own tint colour and cover, a white line just inside the rim and a faint black outline on the very edge. */
const DARK = { tintColor: '#282828', tint: 0.42, borderColor: '#ffffff', borderAlpha: 0, outlineColor: '#000000', outlineAlpha: 0 }
const BLUR = 2.2

// The look before the glass draws (first paint, and the permanent look without WebGL2):
// the same tint, frost and line in CSS, through --glass-card-tint (-dark) and --glass-card-blur.
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

// css：蓋在「一直在動的地圖」上的玻璃用。WebGL 玻璃每一格都要把整個畫面拍一次照，手機會卡；
// 改用同一個元件的 CSS 玻璃（瀏覽器直接模糊後面的地圖），加上亮邊
const CSS_RIM = '!bg-[rgba(247,241,229,.66)] shadow-[inset_0_1px_0_rgba(255,255,255,.85),inset_0_0_0_1px_rgba(255,255,255,.38),inset_0_-10px_18px_-12px_rgba(255,255,255,.7)]'

export function GlassCard({ children, material = 'clear', tint, blur = BLUR, live = false, swell = false, css = false, optics, className = '', style, ...rest }: GlassCardProps) {
  // Rounded unless you bring your own corners: any `rounded-*` class replaces the default
  // (the stylesheet's order, not the class order, would otherwise decide which one wins).
  const corners = /(^|\s)!?rounded-/.test(className) ? '' : 'rounded-[28px]'
  const look = {
    '--glass-card-tint': `${Math.min(1, Math.max(0, tint ?? TINT)) * 100}%`,
    '--glass-card-tint-dark': `${Math.min(1, Math.max(0, tint ?? DARK.tint)) * 100}%`,
    '--glass-card-blur': `${Math.max(0, blur)}px`,
  } as CSSProperties
  // Yours over the card's own. Dark glass has its own tint, line and outline; a `tint`, a line or
  // outline colour, or a line or outline opacity of yours applies to it too.
  const glass = useMemo<GlassOptics>(
    () => ({
      ...CARD_OPTICS,
      ...optics,
      dark: {
        tintColor: DARK.tintColor,
        tint: tint ?? DARK.tint,
        borderColor: optics?.borderColor ?? DARK.borderColor,
        borderAlpha: optics?.borderAlpha ?? DARK.borderAlpha,
        outlineColor: optics?.outlineColor ?? DARK.outlineColor,
        outlineAlpha: optics?.outlineAlpha ?? DARK.outlineAlpha,
        ...optics?.dark,
      },
    }),
    [optics, tint],
  )
  return (
    <div data-glass-host="" className={`${corners} ${fallback[material]} ${css ? CSS_RIM : ''} ${className}`} style={{ ...look, ...style }} {...rest}>
      {/* The glass layer must be the host's first child. */}
      <GlassLayer disabled={css} material={material} tint={tint ?? TINT} blur={blur} live={live} swell={swell} optics={glass} />
      {/* The drop shadow, under the glass: an outer box-shadow never paints inside its own box. */}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ zIndex: -2, boxShadow: SHADOW }} />
      {children}
    </div>
  )
}

export default GlassCard
