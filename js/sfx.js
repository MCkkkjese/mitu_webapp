/*
  MiTu 謎途 — 全站繪本風合成音效庫（Web Audio API，免音檔、離線可用）
  讀取 localStorage 的 mitu-settings.sound（預設開啟），可在設定頁一鍵開關。
*/

const SETTINGS_KEY = 'mitu-settings';
let audioCtx = null;

export function isSoundOn() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    return s && typeof s.sound === 'boolean' ? s.sound : true;
  } catch (e) {
    return true;
  }
}

function getCtx() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx || audioCtx.state === 'closed') audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(ctx, freq, at, dur, type = 'sine', vol = 0.16, slideTo = null) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + at + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(ctx.currentTime + at);
  o.stop(ctx.currentTime + at + dur + 0.02);
}

export function playSfx(kind = 'tap') {
  if (!isSoundOn()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (kind === 'tap') {
      tone(ctx, 520, 0, 0.055, 'triangle', 0.10, 380);
    } else if (kind === 'butt') {
      tone(ctx, 680, 0, 0.08, 'sine', 0.16, 1020);
      tone(ctx, 1020, 0.06, 0.11, 'triangle', 0.12);
    } else if (kind === 'stamp') {
      tone(ctx, 150, 0, 0.12, 'triangle', 0.28, 65);
      tone(ctx, 880, 0.06, 0.16, 'sine', 0.14);
      tone(ctx, 1175, 0.14, 0.22, 'sine', 0.14);
    } else if (kind === 'unlock') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ctx, f, i * 0.085, 0.28, 'triangle', 0.15));
    } else if (kind === 'redeem') {
      [783.99, 987.77, 1174.66].forEach((f, i) => tone(ctx, f, i * 0.08, 0.24, 'sine', 0.16));
    } else if (kind === 'eat') {
      tone(ctx, 330, 0, 0.06, 'triangle', 0.16, 220);
      tone(ctx, 360, 0.13, 0.06, 'triangle', 0.16, 230);
      tone(ctx, 390, 0.26, 0.07, 'triangle', 0.15, 250);
    } else if (kind === 'level') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(ctx, f, i * 0.07, 0.3, 'triangle', 0.14));
    } else if (kind === 'shutter') {
      tone(ctx, 1400, 0, 0.04, 'square', 0.09, 420);
      tone(ctx, 900, 0.05, 0.06, 'triangle', 0.11, 300);
    }
  } catch (e) {}
}

// AI 推薦的店家一個一個跳出來：短短一聲「嘟」，一聲比一聲高（五聲音階，怎麼接都好聽）
const STEPS = [523.25, 587.33, 659.25, 783.99, 880];
export function aiBeep(n) {
  if (!isSoundOn()) return;
  try { const ctx = getCtx(); if (ctx) tone(ctx, STEPS[n % 5] * (1 + Math.min(1, Math.floor(n / 5) * 0.5)), 0, 0.09, 'sine', 0.1); } catch (e) {}
}
