/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  拍照驗證（企劃書：App 內相機拍照 → GPS 100 公尺內＋影像比對 → 通過；沒通過就重拍或回報，不直接判定失敗）
  地標任務（Quest.jsx）和平常探索的蓋章（GameScreen.jsx）共用。
  - 真的會檢查：現場剛拍的照片、離任務點 100 公尺內、畫面夠不夠清楚（在手機上算，照片不會上傳）
  - 有老照片時比對輪廓（js/match.js）：對得上才過。連兩次沒過會放寬一點；人在現場但拍三次都不過，可以用「回報」往下走
  - 照片讀不到像素（別的網站不允許）或沒有照片時，不比輪廓
  - 按拍照會打開 src/ui/Viewfinder.jsx：即時鏡頭上半透明疊著老照片，對準再拍
  props：
    overlay    疊在鏡頭上的照片 { src, label, credit, link }，沒有就不疊（資料在 js/old-photos.js）
    gps        () => ({ ok, text, demo })  拍照當下的位置檢查
    demo       示範模式：可以用示範照片，位置和拍攝時間不檢查
    onPass     (縮圖 dataURL) => void      onReport (縮圖) => void（不給就沒有回報鈕）
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, Btn } from '../ui/book';
import Viewfinder from '../ui/Viewfinder';
import { outline, likeness, PASS, EASY } from '../../js/match.js';
import { Header, Footer, IconCamera, IconCheck, Line } from '../ui/quest-parts';

const FRESH_MS = 3 * 60 * 1000; // 三分鐘內拍的才算現場照片

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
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
// 示範照片：畫一張簡單的風景，明顯寫上「示範照片」
function samplePhoto(old = false) {
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 480;
  const c = cv.getContext('2d');
  const rect = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  rect('#BFDCEB', 0, 0, 720, 260); rect('#8DB08F', 0, 210, 720, 70); rect('#6FA3B5', 0, 270, 720, 150); rect('#C9B98F', 0, 420, 720, 60);
  for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#3E6B4F' : '#54805F'; c.beginPath(); c.arc(i * 56 + 10, 214 - (i % 3) * 10, 34, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
  for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo((i * 97) % 640, 292 + (i * 23) % 116); c.lineTo(((i * 97) % 640) + 62, 292 + (i * 23) % 116); c.stroke(); }
  if (old) { // 示範疊圖：同一個景的黑白版，稍微偏一點，看得出「要對準」
    const o = document.createElement('canvas'); o.width = 720; o.height = 480;
    const x = o.getContext('2d'); x.filter = 'grayscale(1) sepia(.35) contrast(1.25)'; x.drawImage(cv, 26, -14);
    x.filter = 'none'; x.strokeStyle = '#FBF8F0'; x.lineWidth = 10; x.strokeRect(5, 5, 710, 470);
    return o.toDataURL('image/jpeg', 0.85);
  }
  c.fillStyle = 'rgba(35,48,42,.72)'; c.fillRect(230, 32, 260, 58);
  c.fillStyle = '#FBF8F0'; c.font = '700 34px "Noto Sans TC", sans-serif'; c.textAlign = 'center'; c.fillText('示範照片', 360, 73);
  return cv.toDataURL('image/jpeg', 0.85);
}

const Mark = ({ s }) => (
  <span className={`grid size-6 shrink-0 place-items-center rounded-full ${s === 'ok' ? 'bg-forest text-cream' : s === 'no' ? 'bg-[#BF4733] text-white' : 'border-[1.5px] border-dashed border-line-soft/60 text-line-soft'}`}>
    {s === 'ok' ? <IconCheck /> : s === 'no' ? <Line size={14} d={<path d="M6 6l12 12M18 6 6 18" />} /> : <i className="size-1.5 rounded-full bg-line-soft/60" />}
  </span>
);

export default function PhotoCheck({ title = '拍照驗證', tip, gps, gpsLabel = '離任務點 100 公尺內', overlay = null, demo = false, back, onPass, onReport, onFail, passLabel = '過關' }) {
  const input = useRef(null);
  const [res, setRes] = useState(null); // { thumb, fresh, gps, clear }
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(false); // 取景畫面開著嗎
  const take = () => setView(true);
  // 示範模式沒有鏡頭時用畫的風景；這個地點還沒有老照片時，也放一張示範疊圖給人看效果
  const sample = useMemo(() => (demo ? { scene: samplePhoto(), old: { src: samplePhoto(true), label: '示範疊圖', credit: '這裡還沒有老照片' } } : null), [demo]);
  const guide = overlay || sample?.old || null;
  // 老照片的輪廓；misses：人在現場但輪廓沒對上幾次
  const [ref, setRef] = useState(null), [misses, setMisses] = useState(0), need = misses >= 2 ? EASY : PASS;
  useEffect(() => {
    if (!overlay?.src || demo) return undefined;
    let on = true;
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => { try { if (on) setRef(outline(i)); } catch (e) {} };
    i.src = overlay.src;
    return () => { on = false; };
  }, [overlay?.src, demo]);
  const check = async (url, fresh, like = null) => {
    setBusy(true);
    const where = gps();
    try {
      const a = await analyse(url);
      let same = null;
      if (ref) { // 手機內建相機拍的沒有對位資訊，整張拿來比
        const v = like ?? likeness(ref, outline(await loadImage(url)));
        same = { ok: v >= need, text: v >= need ? '對上了' : v >= need * 0.7 ? '差一點，再對準' : '對不上，換個角度' };
        if (where.ok && a.ok && !same.ok) setMisses((n) => n + 1);
      }
      setRes({ thumb: a.thumb, fresh, gps: where, clear: a, same }); if (!fresh || !where.ok || !a.ok || same?.ok === false) onFail?.();
    }
    catch (e) { setRes({ thumb: '', fresh, gps: where, clear: { ok: false, text: '讀不到這張照片' } }); }
    setBusy(false);
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const url = URL.createObjectURL(f);
    await check(url, demo || Date.now() - f.lastModified < FRESH_MS);
    URL.revokeObjectURL(url);
  };
  const st = (v) => (!res ? 'wait' : v ? 'ok' : 'no');
  const rows = [
    ['現場剛拍的照片', st(res?.fresh), !res ? '' : demo ? '示範不檢查' : res.fresh ? '通過' : '像是舊照片'],
    [gpsLabel, st(res?.gps.ok), res?.gps.text || ''],
    ['畫面清楚', st(res?.clear.ok), !res ? '' : res.clear.ok ? '通過' : res.clear.text],
    ...(ref ? [['輪廓和照片對得上', st(res?.same?.ok), res?.same?.text || '']] : guide && !demo ? [['輪廓和照片對得上', 'wait', '這張照片不能比對，不列入']] : []),
  ];
  const pass = res && res.fresh && res.gps.ok && res.clear.ok && res.same?.ok !== false;
  const canReport = onReport && (!ref || misses >= 3); // 有輪廓比對時，在現場拍三次都沒過才能回報
  return (
    <>
      <Header title={title} onBack={back} demo={demo} />
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      {view && <Viewfinder overlay={guide} demoSrc={sample?.scene} refOutline={ref} need={need} onClose={() => setView(false)}
        onShot={(url, like) => { setView(false); check(url, true, like); }} onSystemCamera={() => { setView(false); input.current?.click(); }} />}
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        <Card className="p-3">
          <button type="button" onClick={take} className="relative grid h-60 w-full place-items-center overflow-hidden rounded-2xl bg-sage/60 text-base text-line-soft">
            {res?.thumb ? <img src={res.thumb} alt="剛拍的照片" className="absolute inset-0 size-full object-cover" />
              : <span className="flex flex-col items-center gap-2 font-bold text-forest"><IconCamera size={34} />{busy ? '檢查中…' : '點這裡打開相機'}</span>}
            {['left-3 top-3 border-l-[3px] border-t-[3px]', 'right-3 top-3 border-r-[3px] border-t-[3px]', 'bottom-3 left-3 border-b-[3px] border-l-[3px]', 'bottom-3 right-3 border-b-[3px] border-r-[3px]'].map((c) => (
              <i key={c} className={`absolute size-7 border-cream ${c}`} />
            ))}
          </button>
          {overlay && !res && <p className="m-0 mt-3 px-1 text-sm font-bold text-forest">打開相機後，{overlay.label.split('・')[0]}會半透明疊在鏡頭上，對準再拍。</p>}
          {tip && <p className="m-0 mt-3 px-1 text-sm leading-relaxed">{tip}</p>}
        </Card>
        <Card className="flex flex-col gap-2.5 p-4">
          {rows.map(([a, s, b]) => (
            <div key={a} className="flex items-center gap-3 text-base">
              <Mark s={s} /><span className="flex-1">{a}</span>
              <span className={`text-right text-xs font-bold ${s === 'ok' ? 'text-forest' : s === 'no' ? 'text-[#BF4733]' : 'text-line-soft'}`}>{b}</span>
            </div>
          ))}
          <p className="m-0 text-xs text-line-soft">照片只在這支手機上檢查，不會上傳。</p>
        </Card>
        {res && !pass && (
          <Card className="p-4">
            <p className="m-0 text-base font-bold">這張還沒通過</p>
            <p className="m-0 mt-1 text-sm leading-relaxed text-line-soft">{res.same?.ok === false && res.gps.ok ? (canReport ? '你人在現場，可能是這裡和老照片差太多了。按「回報」就能往下走，分數會少一點。' : misses >= 2 ? '標準放寬了一點，對準屋頂和門窗再拍一張。' : '走到和照片一樣的角度，讓屋頂、門窗的線重疊再拍。') : canReport ? '沒關係，不算失敗。可以重拍一張；如果明明拍對了卻過不了，按「回報」先往下走。' : '沒關係，走近一點或換個角度再拍一張。'}</p>
          </Card>
        )}
        {demo && !pass && <Btn tone="cream" size="md" onClick={() => check(samplePhoto(), true)}>用示範照片試試看</Btn>}
      </div>
      <Footer>
        {!res ? <Btn tone="coral" className="flex-1" onClick={take}><IconCamera />拍照</Btn> : (
          <>
            <Btn tone="cream" className="flex-1" onClick={take}>重拍</Btn>
            {pass ? <Btn tone="coral" className="flex-[2]" onClick={() => onPass(res.thumb)}>{passLabel}</Btn>
              : canReport && <Btn tone="mustard" className="flex-1" onClick={() => onReport(res.thumb)}>回報</Btn>}
          </>
        )}
      </Footer>
    </>
  );
}
