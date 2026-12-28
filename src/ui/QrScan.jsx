/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  掃 QR Code 的相機畫面（加好友、加入遊戲共用）：開後鏡頭，或從相簿選一張
  onText(文字) 回傳 true 代表認得、停止掃描；回傳字串代表不認得、顯示那句話
  js/vendor/qrcode.js（產生）、jsQR.js（辨識，約 250 KB）用到才載入
*/
import { useEffect, useRef, useState } from 'react';
import { Btn } from './book';

const loading = {};
export const script = (src) => (loading[src] ||= new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { delete loading[src]; s.remove(); fail(new Error(src)); };
  document.head.append(s);
}));
// 文字 → 條碼圖
export function QrImage({ text, label, className = 'size-[220px]' }) {
  const [p, setP] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => {
    let on = true;
    if (text) script('js/vendor/qrcode.js').then(() => {
      if (!on) return;
      const qr = window.qrcode(0, 'M');
      qr.addData(text); qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      setP({ n, d });
    }).catch(() => on && setBad(true));
    return () => { on = false; };
  }, [text]);
  return <div role="img" aria-label={label} className={`grid place-items-center rounded-2xl bg-white p-2 text-center text-sm ${className}`}>{p ? <svg viewBox={`-2 -2 ${p.n + 4} ${p.n + 4}`} shapeRendering="crispEdges" className="size-full"><path d={p.d} fill="#1E2420" /></svg> : bad ? '條碼載入失敗，請檢查網路' : '產生中…'}</div>;
}

let canvas = null;
function decode(src, w, h) {
  canvas ||= document.createElement('canvas');
  const k = Math.min(1, 640 / Math.max(w, h)), ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data;
}
export default function QrScan({ hint = '把條碼對準框框', onText }) {
  const video = useRef(null), file = useRef(null), cam = useRef({ stream: null, timer: 0, run: 0 }), text = useRef(onText);
  text.current = onText;
  const [live, setLive] = useState(false), [msg, setMsg] = useState(hint);
  const stop = () => {
    const c = cam.current;
    c.run++; clearInterval(c.timer);
    c.stream?.getTracks().forEach((t) => t.stop());
    c.stream = null;
    if (video.current) video.current.srcObject = null;
    setLive(false);
  };
  const got = (t) => { const r = text.current(t); if (r === true) stop(); else setMsg(r || '不認得這個條碼'); };
  const start = async () => {
    const c = cam.current;
    if (c.stream) return;
    if (!navigator.mediaDevices?.getUserMedia) { setMsg('這個瀏覽器不能開相機，請改用「從相簿選」'); return; }
    const run = ++c.run;
    setMsg('正在開啟相機…');
    let stream = null;
    try {
      await Promise.all([navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then((s) => { stream = s; }), script('js/vendor/jsQR.js')]);
      if (c.run !== run || !video.current) { stream.getTracks().forEach((t) => t.stop()); return; } // 等待時已經切走
      c.stream = stream;
      video.current.srcObject = stream;
      await video.current.play();
      if (c.run !== run) return;
      setLive(true); setMsg(hint);
      c.timer = setInterval(() => { const v = video.current; if (!v?.videoWidth) return; const t = decode(v, v.videoWidth, v.videoHeight); if (t) got(t); }, 250);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (c.run !== run) return;
      stop();
      setMsg(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? '沒有相機權限：請到手機設定允許使用相機，或改用「從相簿選」' : '打不開相機，請改用「從相簿選」');
    }
  };
  useEffect(() => {
    start();
    const hide = () => document.hidden && stop();
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); stop(); };
  }, []);
  const pick = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    stop(); setMsg('辨識照片中…');
    try {
      await script('js/vendor/jsQR.js');
      const bmp = await createImageBitmap(f), t = decode(bmp, bmp.width, bmp.height);
      if (t) got(t); else setMsg('這張照片裡找不到條碼，換一張試試');
    } catch (err) { setMsg('讀不到這張照片，換一張試試'); }
  };
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative size-[220px] overflow-hidden rounded-3xl bg-[#1E2420]">
        <video ref={video} playsInline muted aria-label="相機畫面" className={`absolute inset-0 size-full object-cover ${live ? '' : 'opacity-0'}`} />
        <span aria-hidden="true" className="absolute inset-8 rounded-2xl border-[3px] border-mustard" />
      </div>
      <p aria-live="polite" className="m-0 text-center text-sm">{msg}</p>
      <div className="flex w-full gap-2">
        <Btn css tone="cream" size="md" className="flex-1" onClick={() => { if (live) { stop(); setMsg('相機已關閉'); } else start(); }}>{live ? '關閉相機' : '開啟相機'}</Btn>
        <Btn css tone="cream" size="md" className="flex-1" onClick={() => file.current.click()}>從相簿選</Btn>
        <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
      </div>
    </div>
  );
}
