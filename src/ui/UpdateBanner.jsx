/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  版本更新：註冊 Service Worker（sw.js）＋「有新版本」提示卡
  流程：先用快取秒開 → 馬上檢查 sw.js 有沒有新版 → 有就跳出更新卡片，按「立即更新」才換新版
  （發新版時記得改 sw.js 的 VERSION，詳見 ai.md）
*/
import { useEffect, useRef, useState } from 'react';
import { IconRefresh } from './icons';
import { Card, Btn } from './book';
import { GlassButton } from '../components/liquid-glass';

export default function UpdateBanner() {
  const [worker, setWorker] = useState(null);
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
    // updateViaCache: 'none' → 檢查更新時不吃瀏覽器 HTTP 快取
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWorker(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) setWorker(nw);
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
      style={{ top: 'calc(env(safe-area-inset-top) + 10px)' }}>
      <Card className="flex items-center gap-3 p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky"><IconRefresh size={20} /></span>
      <span className="flex flex-1 flex-col leading-tight">
        <strong id="updateTitle">有新版本囉</strong>
        <span className="text-xs text-line-soft">點更新就能用最新版</span>
      </span>
      <GlassButton size="sm" material="clear" onClick={() => setWorker(null)} className="text-line-soft">稍後</GlassButton>
      <Btn tone="coral" size="sm" onClick={now} disabled={busy}>{busy ? '更新中…' : '立即更新'}</Btn>
      </Card>
    </div>
  );
}
