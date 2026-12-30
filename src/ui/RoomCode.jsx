/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲中右上角的房間代碼：有人不小心退出，看隊友的畫面就能輸入代碼回來；按一下複製
*/
import { toast } from './Toast';
export default function RoomCode({ code }) {
  const copy = async () => { try { await navigator.clipboard.writeText(code); toast('代碼複製好了，傳給隊友就能回來'); } catch (e) { toast(`房間代碼 ${code}`); } };
  return <button type="button" onClick={copy} aria-label={`房間代碼 ${code.split('').join(' ')}，按一下複製`} className="flex min-h-11 shrink-0 items-center border-0 bg-transparent p-0 text-line active:opacity-70"><span className="flex h-[32px] items-center gap-1.5 rounded-full bg-white px-3 shadow-[0_2px_8px_rgba(35,48,42,.12)]"><small className="text-[13px] text-line-soft">房間</small><b className="text-[16px] tracking-[1.5px] tabular-nums">{code}</b></span></button>;
}
