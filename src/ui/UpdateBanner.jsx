/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  版本更新：註冊 Service Worker（sw.js）＋「有新版本」提示卡（在畫面下方、導覽列上面）
  流程：先用快取秒開 → 馬上檢查 sw.js 有沒有新版 → 有就跳出更新卡片，按「立即更新」才換新版
  卡片會列出「改了什麼」：問新版和目前版本的 sw.js（GET_INFO），列出比目前版本新的每一筆 CHANGES。
  （發新版時記得改 sw.js 的 VERSION，並在 CHANGES 最上面加一筆，詳見 ai.md）
  主頁、關卡、遊戲頁，以及舊頁面（經 src/nav.jsx）都用這一個。
*/
import { useEffect, useRef, useState } from 'react';
import { IconRefresh } from './icons';
import { Card, Btn } from './book';
import { GlassButton } from '../components/liquid-glass';

// 問某個 Service Worker 的版本和更新內容
function ask(worker) {
  return new Promise((resolve) => {
    if (!worker) return resolve(null);
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(null), 1500); // 舊版 sw.js 不會回答
    ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data); };
    worker.postMessage('GET_INFO', [ch.port2]);
  });
}
// 版本比大小：2026.12.09-15 → [2026, 12, 9, 15]
const parts = (v) => String(v).split(/[.-]/).map(Number);
function newer(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

// bottom：離底部多高（預設在導覽列和中間「開始」鈕上面）
export default function UpdateBanner({ bottom = 124 }) {
  const [worker, setWorker] = useState(null);
  const [info, setInfo] = useState(null); // { version, items }
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let reloading = false;
    // 新版接手後自動重新整理一次，只有使用者按了「立即更新」才會（第一次安裝不會亂跳）
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !asked.current) return;
      reloading = true;
      location.reload();
    });
    const show = async (w) => {
      setWorker(w);
      const [next, cur] = await Promise.all([ask(w), ask(navigator.serviceWorker.controller)]);
      if (!next) return;
      const list = (next.changes || []).filter((c) => !cur || newer(c.version, cur.version));
      setInfo({ version: next.version, items: (list.length ? list : (next.changes || []).slice(0, 1)).flatMap((c) => c.items) });
    };
    // updateViaCache: 'none' → 檢查更新時不吃瀏覽器 HTTP 快取
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      // 申請持久化儲存，降低手機空間不足時清除快取的機率
      navigator.storage?.persist?.().catch?.(() => {});
      // 畫面穩定後背景預熱大型靜態資源與遊戲地點資料至 STATIC_CACHE
      const triggerWarm = () => {
        const target = navigator.serviceWorker.controller || reg.active;
        if (target) target.postMessage('WARM_CACHE');
        else navigator.serviceWorker.ready.then((r) => r.active?.postMessage('WARM_CACHE')).catch(() => {});
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(triggerWarm, { timeout: 2500 });
      } else {
        setTimeout(triggerWarm, 1500);
      }

      if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) show(nw);
        });
      });
      reg.update().catch(() => {});
      // iOS 主畫面 App 常常是「切回來」而不是重開，回到前景時也檢查
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch((err) => console.warn('Service Worker 註冊失敗', err));
  }, []);

  if (!worker) return null;
  const now = () => { setBusy(true); asked.current = true; worker.postMessage('SKIP_WAITING'); };
  return (
    <div role="alertdialog" aria-labelledby="updateTitle" className="fixed inset-x-4 z-50 mx-auto max-w-[452px]"
      style={{ bottom: `calc(env(safe-area-inset-bottom) + ${bottom}px)` }}>
      <Card tint={0.94} className="p-3.5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky"><IconRefresh size={20} /></span>
          <span className="flex flex-1 flex-col leading-tight">
            <strong id="updateTitle">有新版本囉</strong>
            <span className="text-xs text-line-soft">{info?.version ? `版本 ${info.version}` : '點更新就能用最新版'}</span>
          </span>
        </div>
        {info?.items?.length > 0 && (
          <>
            <p className="m-0 mt-3 text-xs font-bold text-line-soft">這次更新</p>
            <ul className="m-0 mt-1.5 max-h-40 list-none overflow-y-auto p-0 text-sm leading-snug">
              {info.items.map((t, i) => (
                <li key={i} className="flex gap-2 py-1"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-coral" />{t}</li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-3 flex gap-2">
          <GlassButton size="md" material="clear" tint={0.9} onClick={() => setWorker(null)} className="flex-1 !rounded-[16px] font-bold text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line">稍後</GlassButton>
          <Btn tone="coral" size="md" onClick={now} disabled={busy} className="flex-[2]">{busy ? '更新中…' : '立即更新'}</Btn>
        </div>
      </Card>
    </div>
  );
}
