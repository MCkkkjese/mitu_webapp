/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  拍照驗證：從頭到尾同一個畫面（對準 → 拍 → 檢查 → 過關），不會再跳到別頁
  地標任務、平常探索、店家、蓋紀念章（GameScreen.jsx）共用。
  - 打開就是鏡頭，上面疊著半透明的老照片和白色輪廓線；下面可以切換「老照片／只看輪廓／不要疊」
  - 疊圖可以單指拖曳、兩指縮放，點兩下回到原位；拍下來的照片裡不會有它
  - 真的會檢查：現場剛拍的、離任務點 100 公尺內、夠不夠清楚、和老照片的輪廓像不像（js/match.js）。全部在手機上算，照片不上傳
  - 連兩次沒對上會放寬一點；人在現場拍三次都不過，可以按「我在這裡，先過關」（分數少一點）
  - 示範（沒有開放定位）：沒有鏡頭時，眼前的畫面就是那張老照片，會自己慢慢對準；按「範例照片」直接用老照片過關
  props：
    overlay    疊在鏡頭上的照片 { src, label, credit, link }，沒有就不疊
    gps        () => ({ ok, text })  拍照當下的位置檢查
    step       { no, total }：第幾站；pts、reportPts：過關、先過關各加幾分（0 就不寫）
    onPass     (縮圖) => void      onReport (縮圖) => void（不給就沒有「先過關」）
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn } from '../ui/book';
import { Confetti } from '../ui/QuestResult';
import { outline, likeness, PASS, EASY } from '../../js/match.js';
import { IconBack, IconCheck, Line } from '../ui/quest-parts';

const FRESH_MS = 3 * 60 * 1000; // 手機內建相機拍的：三分鐘內才算現場照片
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); if (/^http/.test(url)) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = url; });
}
// 縮圖＋清晰度：亮度平均、邊緣變化量（太糊、太暗、鏡頭被遮住都會很低）
async function analyse(url) {
  const img = await loadImage(url);
  const k = 360 / Math.max(img.naturalWidth, img.naturalHeight), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
  let mean = 0;
  for (let i = 0; i < g.length; i++) { g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114; mean += g[i]; }
  mean /= g.length;
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    s += l; s2 += l * l; n++;
  }
  const sharp = n ? s2 / n - (s / n) ** 2 : 0;
  const text = mean < 22 ? '太暗了' : mean > 243 ? '太亮了' : sharp < 18 ? '太模糊了' : '';
  return { thumb: cv.toDataURL('image/jpeg', 0.72), ok: !text, text: text || '清楚' };
}
function samplePhoto() { // 沒有照片的地點，示範時用畫的風景
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 480;
  const c = cv.getContext('2d');
  const rect = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  rect('#BFDCEB', 0, 0, 720, 260); rect('#8DB08F', 0, 210, 720, 70); rect('#6FA3B5', 0, 270, 720, 150); rect('#C9B98F', 0, 420, 720, 60);
  for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#3E6B4F' : '#54805F'; c.beginPath(); c.arc(i * 56 + 10, 214 - (i % 3) * 10, 34, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
  for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo((i * 97) % 640, 292 + (i * 23) % 116); c.lineTo(((i * 97) % 640) + 62, 292 + (i * 23) % 116); c.stroke(); }
  return cv.toDataURL('image/jpeg', 0.85);
}
// 把照片做成疊圖：泛黃的老照片＋白色的輪廓線
function artOf(img) {
  const k = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0, w, h);
  const id = c.getImageData(0, 0, w, h), d = id.data, g = new Float32Array(w * h), s = new Float32Array(w * h), m = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; let a = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) a += g[i + v * w + u]; s[i] = a / 25; } // 先抹平樹葉、磚紋，只留大輪廓
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const i = y * w + x; m[i] = Math.hypot(s[i + 1] - s[i - 1], s[i + w] - s[i - w]); }
  const top = Float32Array.from(m).sort(), hi = top[Math.floor(top.length * 0.955)] || 1, lo = top[Math.floor(top.length * 0.87)];
  for (let i = 0; i < g.length; i++) { const v = Math.min(255, (g[i] - 128) * 1.15 + 134); d[i * 4] = v * 1.02; d[i * 4 + 1] = v * 0.93; d[i * 4 + 2] = v * 0.76; }
  c.putImageData(id, 0, 0);
  const photo = cv.toDataURL('image/jpeg', 0.8);
  for (let i = 0; i < g.length; i++) { d[i * 4] = 255; d[i * 4 + 1] = 250; d[i * 4 + 2] = 232; d[i * 4 + 3] = Math.max(0, Math.min(1, (m[i] - lo) / (hi - lo + 0.01))) * 255; }
  c.putImageData(id, 0, 0);
  return { photo, line: cv.toDataURL('image/png') };
}

const LOOK = [['photo', '老照片'], ['line', '只看輪廓'], ['off', '不要疊']];
const Mark = ({ s }) => (
  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${s === 'ok' ? 'pc-tick bg-forest text-cream' : s === 'no' ? 'pc-tick bg-[#BF4733] text-white' : 'border-2 border-dashed border-line/25'}`}>
    {s === 'ok' ? <IconCheck /> : s === 'no' ? <Line size={15} d={<path d="M6 6l12 12M18 6 6 18" />} /> : null}
  </span>
);

export default function PhotoCheck({ title = '拍照驗證', tip, gps, gpsLabel = '你在這個地點附近', overlay = null, demo = false, back, onPass, onReport, onFail, passLabel = '繼續', passTitle = '過關！', step = null, pts = 0, reportPts = 0 }) {
  const input = useRef(null), video = useRef(null), box = useRef(null), area = useRef(null), frame = useRef(null), fingers = useRef(new Map());
  const [cam, setCam] = useState('wait'); // wait｜on｜none
  const [pic, setPic] = useState(null), [look, setLook] = useState('photo'); // pic：疊的那張照片 { img, w, h, art, ref }
  const [pos, setPos] = useState({ x: 0, y: 0, k: 1 }), [room, setRoom] = useState({ w: 1, h: 1 }), [near, setNear] = useState(0); // near：1＝剛好到門檻
  const [st, setSt] = useState('aim'), [shot, setShot] = useState(null), [res, setRes] = useState(null), [seen, setSeen] = useState(0), [misses, setMisses] = useState(0); // aim 對準 → check 檢查 → ok 過關／no 沒過
  const need = misses >= 2 ? EASY : PASS, live = cam === 'on', scene = demo && !live, shown = pic && (live || scene);
  const src = overlay?.src || '', fallback = useMemo(() => (demo && !src ? samplePhoto() : ''), [demo, src]);

  useEffect(() => { // 鏡頭
    let stream = null, gone = false;
    const open = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      : Promise.reject(new Error('no camera'));
    open.then((s) => {
      if (gone) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s; video.current.srcObject = s; video.current.play?.().catch(() => {});
      s.getVideoTracks()[0]?.addEventListener('ended', () => setCam('none'));
    }).catch(() => { if (!gone) setCam('none'); });
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  useEffect(() => { // 疊圖：讀得到像素就做輪廓線；讀不到就只疊照片
    let on = true; const url = src || fallback;
    if (!url) return undefined;
    const put = (img, plain) => { if (!on) return; let art = null, ref = null; if (!plain) { try { art = artOf(img); ref = outline(img); } catch (e) {} } setPic({ img, w: img.naturalWidth, h: img.naturalHeight, art, ref, url: img.src }); };
    loadImage(url).catch(() => wait(600).then(() => loadImage(/^http/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}again=1` : url))).then((i) => put(i, false)).catch(() => { const i = new Image(); i.onload = () => put(i, true); i.onerror = () => { if (on && demo) loadImage(samplePhoto()).then((x) => put(x, false)); }; i.src = url.replace(/[?&]mitu=1$/, ''); }); // 不能讀像素的版本用原本的網址，不和要比對的混在一起
    return () => { on = false; };
  }, [src, fallback, demo]);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(area.current); box.current?.focus();
    const key = (e) => e.key === 'Escape' && back(); addEventListener('keydown', key);
    return () => { ro.disconnect(); removeEventListener('keydown', key); };
  }, []);
  const fit = pic ? Math.min(room.w / pic.w, room.h / pic.h) : 1, size = pic ? { width: pic.w * fit, height: pic.h * fit } : null;

  // 示範：眼前的畫面先歪一點，再慢慢對準，像真的拿著手機在找角度
  const [drift, setDrift] = useState(1);
  useEffect(() => {
    if (!scene || !pic || st !== 'aim') return undefined;
    if (calm()) { setDrift(0); setNear(1.2); return undefined; }
    let raf = 0; const t0 = performance.now(), f = (now) => { const k = Math.min(1, (now - t0) / 2800), left = (1 - k) ** 2; setDrift(left); setNear((1 - left) * 1.2); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [scene, !!pic, st]);

  // 疊圖蓋住的那一塊，換算成鏡頭畫面上的位置，和老照片比輪廓
  const compare = () => {
    const el = video.current, w = el?.videoWidth, h = el?.videoHeight;
    if (!live || !pic?.ref || !w || !h || !frame.current) return null;
    const b = box.current.getBoundingClientRect(), r = frame.current.getBoundingClientRect(), k = Math.max(b.width / w, b.height / h);
    try { return likeness(pic.ref, outline(el, (r.left - b.left - (b.width - w * k) / 2) / k, (r.top - b.top - (b.height - h * k) / 2) / k, r.width / k, r.height / k)); } catch (e) { return null; }
  };
  const cmp = useRef(compare); cmp.current = compare;
  useEffect(() => {
    if (!pic?.ref || !live || st !== 'aim') return undefined;
    const t = setInterval(() => { const v = cmp.current(); if (v !== null) setNear((o) => o * 0.5 + (v / need) * 0.5); }, 350);
    return () => clearInterval(t);
  }, [pic, live, need, st]);

  const check = async (url, fresh, like = null) => {
    setShot(url); setSt('check'); setSeen(0); setRes(null); navigator.vibrate?.(30);
    const t0 = performance.now(), where = demo ? { ok: true, text: '示範' } : gps();
    let clear, same = null, thumb = '';
    try {
      const a = await analyse(url); thumb = a.thumb; clear = demo ? { ok: true, text: '清楚' } : a;
      if (pic?.ref && !demo) {
        const v = like ?? likeness(pic.ref, outline(await loadImage(url)));
        same = { ok: v >= need, text: v >= need ? '對上了' : v >= need * 0.7 ? '差一點' : '對不上' };
        if (where.ok && a.ok && !same.ok) setMisses((n) => n + 1);
      } else if (pic && demo) same = { ok: true, text: '對上了' };
    } catch (e) { clear = demo ? { ok: true, text: '清楚' } : { ok: false, text: '讀不到這張照片' }; }
    const rows = [[gpsLabel, where.ok, where.text], ['照片拍得清楚', clear.ok && fresh, fresh ? clear.text : '像是舊照片'], ...(same ? [['和老照片的輪廓一樣', same.ok, same.text]] : [])];
    setRes({ rows, thumb, near: where.ok, same });
    const beat = calm() ? 0 : 420;
    await wait(Math.max(0, beat - (performance.now() - t0)));
    for (let i = 1; i <= rows.length; i++) { setSeen(i); if (rows[i - 1][1]) window.mituKeep?.sfx('butt'); await wait(beat); }
    const ok = rows.every((r) => r[1]);
    setSt(ok ? 'ok' : 'no');
    if (ok) { window.mituKeep?.sfx('level'); navigator.vibrate?.([60, 40, 160]); } else { navigator.vibrate?.(120); onFail?.(); }
  };
  const flash = useRef(null);
  const shoot = () => {
    flash.current?.animate?.([{ opacity: 0.9 }, { opacity: 0 }], { duration: 320 });
    if (!live) { if (pic) check(pic.url, true); return; }
    const el = video.current, w = el.videoWidth, h = el.videoHeight;
    if (!w || !h) return;
    const like = compare(), r = box.current.getBoundingClientRect(), k = Math.max(r.width / w, r.height / h), cw = Math.min(w, r.width / k), ch = Math.min(h, r.height / k), out = Math.min(1, 1600 / Math.max(cw, ch));
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(cw * out), height: Math.round(ch * out) });
    cv.getContext('2d').drawImage(el, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cv.width, cv.height);
    check(cv.toDataURL('image/jpeg', 0.9), true, like);
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const url = URL.createObjectURL(f);
    await check(url, demo || Date.now() - f.lastModified < FRESH_MS); // 畫面還要用這張圖，離開頁面時瀏覽器會自己收掉
  };
  const again = () => { setSt('aim'); setShot(null); setRes(null); setNear(0); };

  const onMove = (e) => {
    const f = fingers.current, old = f.get(e.pointerId);
    if (!old || st !== 'aim') return;
    const gap = () => { const [a, b] = [...f.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, n = f.size, before = n > 1 ? gap() : 0;
    f.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const dx = (e.clientX - old.x) / n, dy = (e.clientY - old.y) / n, zoom = before > 0 ? gap() / before : 1;
    setPos((p) => ({ x: p.x + dx, y: p.y + dy, k: Math.min(4, Math.max(0.5, p.k * zoom)) }));
  };
  const drop = (e) => fingers.current.delete(e.pointerId);

  const aim = st === 'aim', done = st === 'ok', canReport = onReport && res?.near && (!pic?.ref || misses >= 3);
  const say = !pic ? (tip || '把目標整個拍進來') : near >= 1 ? '對上了，拍下去！' : near > 0.7 ? '快對上了，再靠近一點點' : '移動手機，讓輪廓疊在一起';
  const why = !res ? '' : !res.near ? `離這一站還有點遠（${res.rows[0][2]}），走近一點再拍。` : res.same && !res.same.ok ? (canReport ? '你人在現場，可能是這裡和老照片差太多了。可以先過關，分數會少一點。' : misses >= 2 ? '標準放寬了一點，對準屋頂和門窗再拍一張。' : '站到和老照片一樣的角度，讓屋頂和門窗的線疊在一起。') : canReport ? '再拍一張；真的拍不好，也可以先過關。' : '拿穩一點，再拍一張。';
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`拍照：${title}`} className="fixed inset-0 z-[62] overflow-hidden bg-[#18211C] text-white outline-none">
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      <video ref={video} autoPlay playsInline muted onLoadedData={() => setCam('on')} className={`absolute inset-0 size-full object-cover ${live ? '' : 'invisible'}`} />
      {scene && pic && <img src={pic.url} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-55 blur-2xl" />}
      {shot && live && <img src={shot} alt="剛拍的照片" className="absolute inset-0 size-full object-cover" />}

      <div ref={area} className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+84px)] bottom-[calc(env(safe-area-inset-bottom)+262px)] grid touch-none place-items-center" onDoubleClick={() => setPos({ x: 0, y: 0, k: 1 })}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={onMove} onPointerUp={drop} onPointerCancel={drop}>
        {shown && (
          <div className={`relative ${scene ? 'overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,.45)]' : ''} ${done ? 'pc-win' : ''}`} style={size}>
            {scene && <img src={pic.url} alt="示範畫面" className="absolute inset-0 size-full" style={{ transform: `translate(${drift * 26}px, ${drift * -18}px) scale(${1 + drift * 0.14}) rotate(${drift * 2.4}deg)` }} />}
            {aim && look !== 'off' && (
              <div ref={frame} className="pointer-events-none absolute inset-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${pos.k})` }}>
                {look === 'photo' && <img src={pic.art?.photo || pic.url} alt={overlay?.label || '疊圖'} className="absolute inset-0 size-full opacity-45" />}
                {pic.art && <img src={pic.art.line} alt="" className={`absolute inset-0 size-full [filter:drop-shadow(0_0_1.5px_rgba(0,0,0,.85))] ${near >= 1 ? 'pc-hit' : ''}`} />}
              </div>
            )}
            {['-left-0.5 -top-0.5 border-l-4 border-t-4 rounded-tl-xl', '-right-0.5 -top-0.5 border-r-4 border-t-4 rounded-tr-xl', '-bottom-0.5 -left-0.5 border-b-4 border-l-4 rounded-bl-xl', '-bottom-0.5 -right-0.5 border-b-4 border-r-4 rounded-br-xl'].map((c) => <i key={c} aria-hidden="true" className={`absolute size-9 transition-colors duration-300 ${near >= 1 || done ? 'border-[#8EDB9C]' : 'border-[#F2C766]'} ${c}`} />)}
            {st === 'check' && <span className="pc-scan" aria-hidden="true" />}
          </div>
        )}
        {!shown && !live && cam === 'none' && !demo && (
          <div className="flex flex-col items-center gap-3 px-8 text-center"><b className="text-[20px]">鏡頭打不開</b><p className="m-0 text-[16px] leading-relaxed text-white/85">請到瀏覽器設定允許使用相機，或改用手機內建的相機拍。</p><Btn css tone="cream" onClick={() => input.current?.click()}>用手機相機拍</Btn></div>
        )}
        {!shown && (demo || live || cam === 'wait') && src && !pic && <b className="text-[17px]">老照片載入中…</b>}
      </div>
      {done && <><span className="pc-ring" aria-hidden="true" />{!calm() && <Confetti />}
        <div className="pointer-events-none absolute inset-x-0 top-[34%] z-[5] grid place-items-center" role="status"><span className="pc-stamp"><b>{passTitle}</b>{pts > 0 && <small>+{pts} 分</small>}</span></div></>}
      <i ref={flash} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[3] bg-white opacity-0" />

      <header className="absolute inset-x-0 top-0 flex items-center gap-3 bg-gradient-to-b from-black/70 to-transparent px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-6">
        <button type="button" aria-label="返回地圖" onClick={back} className="grid size-12 shrink-0 place-items-center rounded-full border-0 bg-black/50 text-white"><IconBack /></button>
        <div className="min-w-0 flex-1 [text-shadow:0_1px_5px_rgba(0,0,0,.7)]">{step && <span className="block text-[14px] font-bold text-[#F6D58B]">第 {step.no} 站・共 {step.total} 站</span>}<h1 className="m-0 truncate font-serif text-[21px] leading-tight font-black">{title}</h1></div>
        {demo && <span className="shrink-0 rounded-full bg-[#F2C766] px-3 py-1 text-[14px] font-black text-[#3A2606]">示範</span>}
      </header>

      <div className="absolute inset-x-0 bottom-0 z-[6] mx-auto max-w-[520px]">
        {aim ? (
          <div className="flex flex-col items-center gap-3 bg-gradient-to-t from-black/85 via-black/60 to-transparent px-5 pt-10 pb-[calc(env(safe-area-inset-bottom)+20px)]">
            <div className="w-full" role="status"><p className="m-0 mb-1.5 text-center text-[19px] font-black">{say}</p>
              {pic?.ref && <div className="mx-auto h-3 max-w-[320px] overflow-hidden rounded-full bg-white/25"><i className={`block h-full rounded-full transition-[width] duration-300 ${near >= 1 ? 'bg-[#8EDB9C]' : 'bg-[#F2C766]'}`} style={{ width: `${Math.min(100, near * 84)}%` }} /></div>}</div>
            {pic && <div className="flex rounded-full bg-black/45 p-1" role="radiogroup" aria-label="疊在鏡頭上的老照片">{LOOK.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={look === k} onClick={() => setLook(k)} className={`min-h-10 rounded-full border-0 px-4 text-[15px] font-bold ${look === k ? 'bg-cream text-line' : 'bg-transparent text-white'}`}>{t}</button>)}</div>}
            <div className="grid w-full grid-cols-3 items-center">
              {demo && pic ? <button type="button" onClick={() => check(pic.url, true)} className="flex flex-col items-center gap-1 justify-self-start border-0 bg-transparent p-0 text-[14px] font-bold text-white"><img src={pic.url} alt="" className="size-14 rounded-xl border-2 border-white object-cover" />範例照片</button> : <span />}
              <button type="button" aria-label="拍照" onClick={shoot} disabled={!live && !scene} className={`grid size-[80px] place-items-center justify-self-center rounded-full border-[5px] bg-transparent p-0 transition-transform active:scale-90 disabled:opacity-40 ${near >= 1 ? 'pc-go border-[#8EDB9C]' : 'border-white'}`}><i className={`size-[60px] rounded-full ${near >= 1 ? 'bg-[#8EDB9C]' : 'bg-white'}`} /></button>
              <span className="justify-self-end text-right text-[12.5px] leading-snug text-white/80">{overlay?.credit ? (overlay.link ? <a href={overlay.link} target="_blank" rel="noreferrer" className="text-white/80">{overlay.credit}</a> : overlay.credit) : ''}</span>
            </div>
          </div>
        ) : (
          <div className="pc-sheet rounded-t-[30px] bg-cream px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+20px)] text-line shadow-[0_-10px_30px_rgba(0,0,0,.3)]">
            {done && step ? (
              <div className="text-center"><div className="flex items-center justify-center gap-2" role="img" aria-label={`完成 ${step.no} 站，總共 ${step.total} 站`}>{Array.from({ length: step.total }, (_, i) => <span key={i} className={`grid size-10 place-items-center rounded-full text-[16px] font-black ${i < step.no - 1 ? 'bg-forest text-cream' : i === step.no - 1 ? 'pc-tick bg-[#D8703F] text-white' : 'bg-sage text-line-soft'}`}>{i < step.no ? <IconCheck /> : i + 1}</span>)}</div>
                <p className="m-0 mt-3 text-[19px] font-black">{step.no < step.total ? `找到第 ${step.no} 站了，還有 ${step.total - step.no} 站` : '最後一站也找到了！'}</p></div>
            ) : (
              <><h2 className="m-0 font-serif text-[22px] font-black">{st === 'check' ? '正在檢查…' : done ? '拍到了！' : '還差一點點'}</h2>
                <ul className="m-0 mt-2 list-none p-0">{(res?.rows || []).map(([a, ok, b], i) => <li key={a} className="flex min-h-12 items-center gap-3 text-[17px]"><Mark s={seen > i ? (ok ? 'ok' : 'no') : ''} /><span className="flex-1 font-bold">{a}</span>{seen > i && !ok && <span className="text-[15px] font-bold text-[#BF4733]">{b}</span>}</li>)}</ul>
                {st === 'no' && <p className="m-0 mt-2 text-[16px] leading-relaxed">{why}</p>}</>
            )}
            {done && <Btn css className="mt-4 !h-15 w-full !text-[19px]" onClick={() => onPass(res?.thumb)}>{passLabel}</Btn>}
            {st === 'no' && <div className="mt-4 flex flex-col gap-2.5"><Btn css className="!h-14 w-full !text-[18px]" onClick={again}>再拍一張</Btn>{canReport && <Btn css tone="cream" className="!h-14 w-full !text-[17px]" onClick={() => onReport(res?.thumb)}>我在這裡，先過關{reportPts ? `（+${reportPts} 分）` : ''}</Btn>}</div>}
          </div>
        )}
      </div>
    </div>, document.body);
}
