/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  用 QR Code 加好友：我的條碼／掃描好友（相機或相簿），條碼內容的格式在 src/data/friends.js
  掃描和產生條碼圖共用 src/ui/QrScan.jsx
*/
import { useEffect, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import { Card, Btn } from './book';
import { Head } from './friend-parts';
import QrScan, { QrImage } from './QrScan';
import { account, qrKey } from '../../js/social.js';
import { toast } from './Toast';
import { myId, myQrUrl, parseFriendCode, addFriend } from '../data/friends';

function MyCode({ me }) {
  const [url, setUrl] = useState(''), [bad, setBad] = useState(''), [login] = useState(() => !account());
  useEffect(() => {
    let on = true;
    if (login) return undefined;
    qrKey().then((key) => { if (!on) return; if (key) setUrl(myQrUrl(me, key)); else setBad('登入過期了，請重新登入'); }).catch(() => on && setBad('條碼載入失敗，請檢查網路'));
    return () => { on = false; };
  }, [me, login]);
  if (login) return (
    <Card className="flex flex-col items-center gap-4 p-6 text-center"><p className="m-0 text-base">登入之後才有自己的條碼，好友才連得上你。</p><Btn onClick={() => { (window.top || window).location.href = 'login.html'; }}>去登入</Btn></Card>
  );
  return (
    <Card className="flex flex-col items-center gap-3 p-6">
      <Head look={me.look} size={72} />
      <b className="font-serif text-lg font-black">{me.nick}</b>
      {bad ? <p className="m-0 grid size-[240px] place-items-center text-center text-sm">{bad}</p> : <QrImage text={url} label="我的好友 QR Code" className="size-[240px]" />}
      <span className="text-xs font-bold text-line-soft">ID：{myId()}</span>
      <p className="m-0 text-center text-xs text-line-soft">見面時讓對方掃這個條碼，就能加為好友。成為好友後，會看到彼此的暱稱、長相、等級、獅仔、每週步數和動態。只給認識的人掃，也不要貼到網路上。</p>
    </Card>
  );
}

function Scan({ found, setFound, friends, onAdded }) {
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
    <Card className="flex flex-col gap-3 p-5">
      <QrScan hint="把好友的條碼對準框框" onText={(t) => { const f = parseFriendCode(t); if (!f) return '這不是謎途的好友條碼，換一個試試'; setFound(f); return true; }} />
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
