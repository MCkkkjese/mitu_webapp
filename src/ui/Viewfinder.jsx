/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  全螢幕取景畫面：即時鏡頭＋半透明老照片（PhotoCheck.jsx 用）
  - 老照片只疊在畫面上幫忙對準，拍下來的照片裡不會有它
  - 老照片可以單指拖曳、兩指縮放，幫忙對準；點兩下回到原位
  - 鏡頭打不開（沒給權限、沒有相機）：示範模式用 demoSrc 畫面代替；真的在玩就請玩家改用手機內建相機
  - 有給 ref（老照片的輪廓，js/match.js）時，每 0.35 秒比一次眼前的畫面，告訴玩家對準了沒
  props：overlay {src,label,credit,link}|null、demoSrc、refOutline、need（過關門檻）、onShot(dataURL, 相似度)、onSystemCamera()、onClose()
*/
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Line } from './quest-parts';
import { outline, likeness } from '../../js/match.js';

const pill = 'cursor-pointer rounded-full border-0 bg-black/50 px-4 py-2.5 text-sm font-bold text-white';

export default function Viewfinder({ overlay, demoSrc, refOutline = null, need = 1, onShot, onSystemCamera, onClose }) {
  const video = useRef(null), box = useRef(null), demoImg = useRef(null);
  const [cam, setCam] = useState('wait'); // wait｜on｜none
  const [alpha, setAlpha] = useState(50);
  const [broken, setBroken] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0, k: 1 });
  const fingers = useRef(new Map());
  const guide = overlay && !broken ? overlay : null;
  const guideImg = useRef(null), [near, setNear] = useState(0); // near：1＝剛好到門檻
  const onMove = (e) => {
    const f = fingers.current, old = f.get(e.pointerId);
    if (!old) return;
    const pts = [...f.values()], gap = () => Math.hypot(...['x', 'y'].map((a) => [...f.values()][0][a] - [...f.values()][1][a]));
    const before = pts.length > 1 ? gap() : 0;
    f.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const dx = (e.clientX - old.x) / pts.length, dy = (e.clientY - old.y) / pts.length, zoom = before > 0 ? gap() / before : 1;
    setPos((p) => ({ x: p.x + dx, y: p.y + dy, k: Math.min(4, Math.max(0.5, p.k * zoom)) }));
  };
  const drop = (e) => fingers.current.delete(e.pointerId);

  useEffect(() => {
    let stream = null, gone = false;
    const open = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      : Promise.reject(new Error('no camera'));
    open.then((s) => {
      if (gone) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      video.current.srcObject = s;
      video.current.play?.().catch(() => {});
      s.getVideoTracks()[0]?.addEventListener('ended', () => setCam('none'));
    }).catch(() => { if (!gone) setCam('none'); });
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const live = cam === 'on', demo = cam === 'none' && !!demoSrc;
  // 疊圖蓋住的那一塊，換算成鏡頭畫面上的位置，拿來和老照片比輪廓
  const compare = () => {
    const el = live ? video.current : demoImg.current, g = guideImg.current;
    const w = live ? el?.videoWidth : el?.naturalWidth, h = live ? el?.videoHeight : el?.naturalHeight;
    if (!refOutline || !g?.naturalWidth || !w || !h) return null;
    const r = box.current.getBoundingClientRect(), p = posNow.current, kv = Math.max(r.width / w, r.height / h);
    const s = Math.min(r.width / g.naturalWidth, r.height / g.naturalHeight) * p.k, gw = g.naturalWidth * s, gh = g.naturalHeight * s;
    const x = r.width / 2 + p.x - gw / 2, y = r.height / 2 + p.y - gh / 2;
    try { return likeness(refOutline, outline(el, (x - (r.width - w * kv) / 2) / kv, (y - (r.height - h * kv) / 2) / kv, gw / kv, gh / kv)); } catch (e) { return null; }
  };
  const posNow = useRef(pos), cmp = useRef(compare);
  posNow.current = pos; cmp.current = compare;
  useEffect(() => {
    if (!refOutline || !(live || demo)) return undefined;
    const t = setInterval(() => { const v = cmp.current(); if (v !== null) setNear((o) => o * 0.5 + (v / need) * 0.5); }, 350);
    return () => clearInterval(t);
  }, [refOutline, live, demo, need]);
  // 照畫面上看到的範圍裁切，存成照片（不含老照片）
  const shoot = () => {
    const el = live ? video.current : demoImg.current;
    const w = live ? el?.videoWidth : el?.naturalWidth, h = live ? el?.videoHeight : el?.naturalHeight;
    if (!w || !h) return;
    const r = box.current.getBoundingClientRect(), k = Math.max(r.width / w, r.height / h);
    const cw = Math.min(w, r.width / k), ch = Math.min(h, r.height / k), out = Math.min(1, 1600 / Math.max(cw, ch));
    const cv = document.createElement('canvas');
    cv.width = Math.round(cw * out); cv.height = Math.round(ch * out);
    cv.getContext('2d').drawImage(el, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cv.width, cv.height);
    onShot(cv.toDataURL('image/jpeg', 0.9), compare());
  };

  return createPortal(
    <div ref={box} role="dialog" aria-modal="true" aria-label="拍照" className="fixed inset-0 z-[90] overflow-hidden bg-[#161D19] text-white">
      <video ref={video} autoPlay playsInline muted onLoadedData={() => setCam('on')} className={`absolute inset-0 size-full object-cover ${live ? '' : 'invisible'}`} />
      {demo && <img ref={demoImg} src={demoSrc} alt="示範畫面" className="absolute inset-0 size-full object-cover" />}
      {guide && (live || demo) && (
        <div className="absolute inset-0 touch-none" onDoubleClick={() => setPos({ x: 0, y: 0, k: 1 })}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
          onPointerMove={onMove} onPointerUp={drop} onPointerCancel={drop}>
          <img ref={guideImg} src={guide.src} alt={guide.label} draggable="false" onError={() => setBroken(true)}
            style={{ opacity: alpha / 100, transform: `translate(${pos.x}px, ${pos.y}px) scale(${pos.k})` }}
            className="pointer-events-none size-full object-contain" />
        </div>
      )}
      {!live && !demo && (
        <div className="absolute inset-0 grid place-items-center px-8 text-center">
          {cam === 'wait' ? <p className="m-0 text-base font-bold">正在打開鏡頭…</p> : (
            <div className="flex flex-col items-center gap-4">
              <p className="m-0 text-lg font-bold">鏡頭打不開</p>
              <p className="m-0 text-sm leading-relaxed text-white/80">請到瀏覽器設定允許使用相機。也可以改用手機內建的相機拍，只是看不到疊上去的照片。</p>
              <button type="button" className={`${pill} bg-white/20`} onClick={onSystemCamera}>用手機內建相機拍</button>
            </div>
          )}
        </div>
      )}

      <div className="absolute inset-x-0 top-0 flex items-start gap-3 bg-gradient-to-b from-black/60 to-transparent px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
        <button type="button" aria-label="關閉相機" onClick={onClose} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-black/50 text-white"><Line size={20} d={<path d="M6 6l12 12M18 6 6 18" />} /></button>
        {guide && (
          <p className="m-0 flex-1 pt-0.5 text-right text-base font-bold [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">{guide.label}
            {guide.credit && <span className="block text-xs font-normal text-white/85">{guide.link ? <a href={guide.link} target="_blank" rel="noreferrer" className="text-white/85">{guide.credit}</a> : guide.credit}</span>}
          </p>
        )}
      </div>

      {(live || demo) && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 bg-gradient-to-t from-black/70 to-transparent px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-12">
          {refOutline && guide && (
            <div className="w-full max-w-[340px]" role="status"><p className="m-0 mb-1.5 text-center text-lg font-bold">{near >= 1 ? '對上了，拍下去！' : near > 0.7 ? '快對上了' : '找找看照片裡的角度'}</p>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/25"><div className={`h-full rounded-full transition-[width] duration-300 ${near >= 1 ? 'bg-[#7FD08F]' : 'bg-[#D9A04A]'}`} style={{ width: `${Math.min(100, near * 80)}%` }} /></div></div>
          )}
          <p className="m-0 text-center text-sm font-bold">{guide ? '讓照片和眼前的景色重疊；照片可以拖曳、兩指縮放' : '把目標整個拍進來'}</p>
          {guide && (
            <label className="flex w-full max-w-[340px] items-center gap-3 text-xs font-bold">
              現在
              <input type="range" min="0" max="100" value={alpha} onChange={(e) => setAlpha(+e.target.value)} aria-label="疊圖的深淺" className="h-11 flex-1 accent-[#D9A04A]" />
              照片
            </label>
          )}
          <button type="button" aria-label="拍照" onClick={shoot} className="grid size-[76px] cursor-pointer place-items-center rounded-full border-4 border-white bg-transparent p-0 active:scale-95">
            <i className="size-[58px] rounded-full bg-white" />
          </button>
        </div>
      )}
    </div>, document.body);
}
