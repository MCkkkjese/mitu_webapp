/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  上方狀態列的提示：撿到東西、抵達、過關…在玩家卡片（或遊戲中的「現在要做」）上亮一下，字換成提示，過幾秒自己變回來
  - 放在 data-status 的框裡，蓋在卡片上面，卡片大小不變；不擋點擊
  - 內容來自 js/game.js 的 mitu-tip 事件：{ kind, label 小標, title, sub, icon, n }，null 就是收起來
*/
import { useEffect, useState } from 'react';

export default function StatusTip({ className = '' }) {
  const [t, setT] = useState(null), [on, setOn] = useState(false);
  useEffect(() => {
    const f = (e) => { if (e.detail) setT(e.detail); setOn(!!e.detail); };
    addEventListener('mitu-tip', f);
    return () => removeEventListener('mitu-tip', f);
  }, []);
  return (
    <div role="status" aria-live="polite" className={`st-tip ${on ? 'is-on' : ''} ${t && t.kind !== 'feed' ? 'is-glow' : ''} ${className}`}>
      {t && (
        <div key={t.n} className="st-tip-in">
          {t.icon && <img src={t.icon} alt="" />}
          <div className="min-w-0 flex-1">
            {t.label && <small>{t.label}</small>}
            <b className={t.label ? '' : 'is-text'}>{t.title}</b>
            {t.sub && <span>{t.sub}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
