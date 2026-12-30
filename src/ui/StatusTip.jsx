/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  上方狀態列的提示：撿到東西、抵達、過關…從上面彈下來蓋住玩家卡片（或遊戲中的「現在要做」），過幾秒自己收回去
  - 放在 data-status 的框裡，卡片大小不變；右邊的叉叉（或往上滑）馬上收掉，排在後面的也一起不播
  - 三種樣子（src/theme.css 的 .st-card）：pop 撿到、過關＝金色，最顯眼；toast 按鈕的回應＝墨綠；feed 隊友、獅仔的消息＝奶油色，安靜
  - 內容來自 js/game.js 的 mitu-tip 事件：{ kind, label 小標, title, sub, icon, ms, n, act }（act：{ label, go } 多一顆按鈕，例如太遠撿不到時的「帶我去」），null 就是收起來；按叉叉發出 mitu-tip-close
*/
import { useEffect, useRef, useState } from 'react';
import { IconClose } from './icons';

const Spark = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.600-7.400L2 12l7.400-2.600Z" fill="currentColor" /></svg>;

export default function StatusTip({ className = '' }) {
  const [t, setT] = useState(null), [on, setOn] = useState(false), y0 = useRef(null);
  useEffect(() => {
    const f = (e) => { if (e.detail) setT(e.detail); setOn(!!e.detail); };
    addEventListener('mitu-tip', f);
    return () => removeEventListener('mitu-tip', f);
  }, []);
  const close = () => dispatchEvent(new Event('mitu-tip-close'));
  return (
    <div className={`st-tip ${on ? 'is-on' : ''} ${className}`} inert={!on}
      onPointerDown={(e) => { y0.current = e.clientY; }} onPointerUp={(e) => { if (y0.current != null && y0.current - e.clientY > 24) close(); y0.current = null; }}>
      {t && (
        <div key={t.n} className={`st-card is-${t.kind}`} style={{ '--ms': `${t.ms}ms` }}>
          {t.kind === 'pop' && <i className="st-shine" aria-hidden="true" />}
          {t.kind !== 'feed' && <span className="st-ic">{t.icon ? <img src={t.icon} alt="" /> : <Spark />}</span>}
          <div className="st-text" role="status" aria-live="polite">
            {t.label && <small>{t.label}</small>}
            <b className={t.label ? '' : 'is-text'}>{t.title}</b>
            {t.sub && <span>{t.sub}</span>}
          </div>
          {t.act && <button type="button" className="st-go" onClick={() => { close(); t.act.go(); }}>{t.act.label}</button>}
          <button type="button" aria-label="關閉提示" onClick={close} className="st-x"><IconClose size={20} strokeWidth={2.6} /></button>
          <i className="st-time" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
