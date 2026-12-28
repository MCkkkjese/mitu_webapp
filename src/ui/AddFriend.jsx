/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  用 QR Code 加好友：我的條碼／掃描好友（相機或相簿），條碼內容的格式在 src/data/friends.js
  js/vendor/qrcode.js（產生）、js/vendor/jsQR.js（辨識，約 250 KB）用到才載入
*/
import { useEffect, useRef, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import { Card, Btn } from './book';
import { Head } from './friend-parts';
import { account, qrKey } from '../../js/social.js';
import { toast } from './Toast';
import { myId, myQrUrl, parseFriendCode, addFriend } from '../data/friends';

const loading = {};
const script = (src) => (loading[src] ||= new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { delete loading[src]; s.remove(); fail(new Error(src)); };
  document.head.append(s);
}));

function MyCode({ me }) {
  const [path, setPath] = useState(null), [bad, setBad] = useState(''), [login] = useState(() => !account());
  useEffect(() => {
    let on = true;
    if (login) return;
    Promise.all([qrKey(), script('js/vendor/qrcode.js')]).then(([key]) => {
      if (!on) return;
      if (!key) { setBad('登入過期了，請重新登入'); return; }
      const qr = window.qrcode(0, 'M');
      qr.addData(myQrUrl(me, key));
      qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      setPath({ n, d });
    }).catch(() => on && setBad('條碼載入失敗，請檢查網路'));
    return () => { on = false; };
  }, [me, login]);
  if (login) return (
    <Card className="flex flex-col items-center gap-4 p-6 text-center"><p className="m-0 text-base">登入之後才有自己的條碼，好友才連得上你。</p><Btn onClick={() => { (window.top || window).location.href = 'login.html'; }}>去登入</Btn></Card>
  );
  return (
    <Card className="flex flex-col items-center gap-3 p-6">
      <Head look={me.look} size={72} />
      <b className="font-serif text-lg font-black">{me.nick}</b>
      <div role="img" aria-label="我的好友 QR Code" className="grid size-[240px] place-items-center rounded-2xl bg-white p-2 text-sm">
        {path ? <svg viewBox={`-2 -2 ${path.n + 4} ${path.n + 4}`} shapeRendering="crispEdges" className="size-full"><path d={path.d} fill="#1E2420" /></svg> : bad || '產生中…'}
      </div>
      <span className="text-xs font-bold text-line-soft">ID：{myId()}</span>
      <p className="m-0 text-center text-xs text-line-soft">見面時讓對方掃這個條碼，就能加為好友。成為好友後，會看到彼此的暱稱、長相、等級、獅仔、每週步數和動態。只給認識的人掃，也不要貼到網路上。</p>
    </Card>
  );
}

const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
function decode(src, w, h) {
  const k = Math.min(1, 640 / Math.max(w, h)), ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data;
}

function Scan({ found, setFound, friends, onAdded }) {
  const video = useRef(null), cam = useRef({ on: true, stream: null, timer: 0, run: 0 });
  const [live, setLive] = useState(false), [msg, setMsg] = useState('把好友的條碼對準框框');
  const stop = () => {
    const c = cam.current;
    c.run++; clearInterval(c.timer);
    c.stream?.getTracks().forEach((t) => t.stop());
    c.stream = null;
    if (video.current) video.current.srcObject = null;
    setLive(false);
  };
  const got = (text) => {
    const f = parseFriendCode(text);
    if (f) { stop(); setFound(f); } else setMsg('這不是謎途的好友條碼，換一個試試');
  };
  const start = async () => {
    const c = cam.current;
    if (c.stream) return;
    if (!navigator.mediaDevices?.getUserMedia) { setMsg('這個瀏覽器不能開相機，請改用「從相簿選」'); return; }
    const run = ++c.run;
    setMsg('正在開啟相機…');
    let stream = null;
    try {
      [stream] = await Promise.all([navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then((s) => (stream = s)), script('js/vendor/jsQR.js')]);
      if (c.run !== run || !video.current) { stream.getTracks().forEach((t) => t.stop()); return; } // 等待時已經切走
      c.stream = stream;
      video.current.srcObject = stream;
      await video.current.play();
      if (c.run !== run) return;
      setLive(true); setMsg('把好友的條碼對準框框');
      c.timer = setInterval(() => { const v = video.current; if (!v?.videoWidth) return; const t = decode(v, v.videoWidth, v.videoHeight); if (t) got(t); }, 250);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (c.run !== run) return;
      stop();
      setMsg(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? '沒有相機權限：請到手機設定允許使用相機，或改用「從相簿選」' : '打不開相機，請改用「從相簿選」');
    }
  };
  useEffect(() => { if (!found) start(); return stop; }, [!found]);
  useEffect(() => { const hide = () => document.hidden && stop(); document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide); }, []);
  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    stop(); setMsg('辨識照片中…');
    try {
      await script('js/vendor/jsQR.js');
      const bmp = await createImageBitmap(file), t = decode(bmp, bmp.width, bmp.height);
      if (t) got(t); else setMsg('這張照片裡找不到條碼，換一張試試');
    } catch (err) { setMsg('讀不到這張照片，換一張試試'); }
  };
  const file = useRef(null);

  if (found) {
    const self = found.id === myId() || (!!found.u && found.u === account()), had = friends.some((f) => (found.u ? f.id === found.u : f.id === `f-${found.id}`));
    return (
      <Card className="flex flex-col items-center gap-3 p-6">
        <Head look={found.look} size={80} />
        <b className="font-serif text-lg font-black">{found.name}</b>
        <span className="text-xs text-line-soft">Lv.{found.lv}・ID：{found.id}</span>
        {!self && !had && <p className="m-0 text-center text-[13px] text-line-soft">{found.u ? '成為好友後，會看到彼此的每週步數和動態。' : '對方還沒登入或還沒更新，加了也看不到步數。請對方登入後再掃一次。'}</p>}
        <div className="flex w-full gap-2">
          <Btn tone="cream" className="flex-1" onClick={() => setFound(null)}>重新掃描</Btn>
          <Btn className="flex-1" disabled={self || had} onClick={() => { if (addFriend(found)) onAdded(found); else toast('存不下了，好友最多 100 位'); }}>{self ? '這是你自己' : had ? '已經是好友' : '加為好友'}</Btn>
        </div>
      </Card>
    );
  }
  return (
    <Card className="flex flex-col items-center gap-3 p-6">
      <div className="relative size-[240px] overflow-hidden rounded-3xl bg-[#1E2420]">
        <video ref={video} playsInline muted aria-label="相機畫面" className={`absolute inset-0 size-full object-cover ${live ? '' : 'opacity-0'}`} />
        <span aria-hidden="true" className="absolute inset-9 rounded-2xl border-[3px] border-mustard" />
      </div>
      <p aria-live="polite" className="m-0 text-center text-sm">{msg}</p>
      <div className="flex w-full gap-2">
        <Btn className="flex-1" onClick={() => { if (live) { stop(); setMsg('相機已關閉'); } else start(); }}>{live ? '關閉相機' : '開啟相機'}</Btn>
        <Btn tone="cream" className="flex-1" onClick={() => file.current.click()}>從相簿選</Btn>
        <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
      </div>
      <p className="m-0 text-center text-xs text-line-soft">也可以用手機內建相機掃，會自動打開謎途。</p>
    </Card>
  );
}

export default function AddFriend({ me, friends, first, onAdded }) {
  const [tab, setTab] = useState(first ? 'scan' : 'mine'), [found, setFound] = useState(first);
  return (
    <>
      <GlassTabs aria-label="QR Code 模式" value={tab} onValueChange={setTab} size="lg" options={[{ value: 'mine', label: '我的條碼' }, { value: 'scan', label: '掃描好友' }]}
        className="!grid w-full grid-cols-2 !bg-white/55" highlightClassName="bg-white" />
      {tab === 'mine' ? <MyCode me={me} /> : <Scan found={found} setFound={setFound} friends={friends} onAdded={onAdded} />}
    </>
  );
}
