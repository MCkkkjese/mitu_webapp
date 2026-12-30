/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  四個全螢幕頁面：獅仔的家、兌換所、背包、圖鑑
  - 資料和動作都在遊戲引擎：window.mituKeep（js/game.js），改了什麼會發出 mitu-keep 事件，這裡就重畫
  - 任何地方呼叫 window.mituPage('lions' | 'shop' | 'bag' | 'dex') 就會打開；可以一頁疊一頁，返回會回到上一頁；mituPage(null) 全部關掉
  - 養成規則在 js/my-lions.js，鴿舍 3D 在 js/lion-loft.js
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import { Btn, Card, RoundBtn } from '../ui/book';
import { IconClose } from '../ui/icons';

const Back = () => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>;
const Arrow = ({ flip }) => <svg viewBox="0 0 40 56" width="40" height="56" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={flip ? '-scale-x-100' : ''}><path d="M28 10 11 28l17 18" stroke="#fff" strokeWidth="12" /><path d="M28 10 11 28l17 18" stroke="#E2574C" strokeWidth="6.5" /></svg>;
const TABS = { className: '!grid w-full !bg-white/60 [&_[role=radio]]:!px-1 [&_[role=radio]]:!text-[15px] [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral', highlightClassName: 'bg-white shadow-[0_2px_10px_rgba(35,48,42,.1)]' };
const nameOf = (st) => st.name.replace(/^[^・]+・/, '');

/* ---------- 共用：方塊 ---------- */
function Thumb({ id, className = 'size-16' }) { // 3D 獅仔縮圖：捲到才拍（js/game.js 的 dexIO）
  const ref = useRef(null);
  useEffect(() => { const img = ref.current; if (img.src) return; img.dataset.thumb = id; img.hidden = true; window.mituKeep.thumb(img); }, [id]);
  return <span className={`grid place-items-center ${className}`}><img key={id} ref={ref} alt="" className="size-full object-contain" /></span>;
}
function Tile({ img, pic, name, sub, n, on, dim, badge, onClick, label, children }) {
  return (
    <Card css flat blur={0} tint={on ? 0.95 : 0.7} className={`relative !rounded-[20px] ${on ? 'ring-[2.5px] ring-forest' : ''}`} style={{ contentVisibility: 'auto', containIntrinsicSize: '88px 118px' }}>
      <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} className="flex w-full flex-col items-center gap-0.5 rounded-[20px] border-0 bg-transparent px-1.5 pt-2.5 pb-2 text-center text-line active:scale-95">
        <span className={`grid h-[60px] w-full place-items-center ${dim ? 'opacity-35 grayscale' : ''}`}>{pic || <img src={img} alt="" className="size-[52px] object-contain" />}</span>
        <b className="line-clamp-2 w-full text-[13px] leading-[1.25] font-bold">{name}</b>
        {sub && <small className="text-[12px] leading-tight text-line-soft">{sub}</small>}
      </button>
      {n != null && <i className={`absolute top-1.5 right-1.5 min-w-6 rounded-full px-1.5 py-0.5 text-center text-[12px] leading-tight font-black not-italic ${n ? 'bg-forest text-cream' : 'bg-line/15 text-line-soft'}`}>{n}</i>}
      {badge && <i className="absolute top-1.5 left-1.5 rounded-full bg-coral px-1.5 py-0.5 text-[11px] font-black text-cream not-italic">{badge}</i>}
      {children}
    </Card>
  );
}
const Grid = ({ children, cols = 'grid-cols-4' }) => <div className={`grid ${cols} gap-2`}>{children}</div>;
const Sec = ({ title, note, children }) => <section className="mt-5 first:mt-1"><h3 className="m-0 mb-2 flex items-baseline justify-between gap-2 text-[17px] font-black">{title}{note && <span className="text-[13px] font-bold text-line-soft">{note}</span>}</h3>{children}</section>;
const Empty = ({ children }) => <p className="m-0 rounded-2xl bg-white/50 px-4 py-4 text-center text-[15px] leading-relaxed text-line-soft">{children}</p>;
const Coin = ({ size = 22 }) => <img src="icons/game/coin.svg" alt="" width={size} height={size} />;
const Coins = ({ n }) => <span className="flex h-12 items-center gap-1.5 rounded-full bg-white/80 px-4 text-[17px] font-black tabular-nums" aria-label={`金幣 ${n}`}><Coin />{n.toLocaleString('en-US')}</span>;

function Page({ title, right, back, children }) {
  return (
    <div className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      <header className="mx-auto grid w-full max-w-[560px] grid-cols-[1fr_auto_1fr] items-center px-4 py-2.5">
        <RoundBtn css label="返回" onClick={back}><Back /></RoundBtn><h2 className="m-0 font-serif text-[22px] font-black">{title}</h2><span className="justify-self-end">{right}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+28px)]"><div className="mx-auto max-w-[528px]">{children}</div></div>
    </div>
  );
}

/* ---------- 獅仔的家 ---------- */
const FoodIcon = () => <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3v7a2.5 2.5 0 0 1-5 0V3M4.5 12.5V21M17 21v-7h-2.5V7c0-2.5 1.5-4 3.5-4v18" transform="translate(1.5 0)" /></svg>;
const CrossIcon = () => <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" /></svg>;
const GearIcon = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z" /><path d="m8.5 12 2.5 2.5 4.5-5" strokeLinecap="round" /></svg>;
function Bar({ icon, color, label, v, text }) {
  return (
    <div className="grid grid-cols-[36px_1fr] items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl text-white" style={{ background: color }}>{icon}</span>
      <div>
        <div className="flex items-baseline justify-between gap-2 text-[14px]"><b className="text-[15px]">{label}</b><span className="font-bold text-line-soft">{v.full ? '滿了' : text}</span></div>
        <div className="mt-1 h-3 overflow-hidden rounded-full bg-line/10" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={v.need} aria-valuenow={v.cur}><i className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(v.cur / v.need) * 100}%`, background: color }} /></div>
      </div>
    </div>
  );
}

// 賽鴿場：保特瓶回收升級，寫清楚現在和下一級各加多少
function LoftCard({ k, lv, onUp }) {
  const have = k.save.bottles, next = k.lofts[lv], pct = (x) => `+${Math.round(x.plus * 100)}%`;
  return (
    <Card css flat blur={0} tint={0.75} className="p-3.5">
      <div className="flex items-center justify-between gap-3"><h2 className="m-0 font-serif text-[21px] font-black">賽鴿場 Lv.{lv}</h2><span className="shrink-0 rounded-full bg-forest px-3 py-1 text-[15px] font-black text-cream">獅仔成長 {pct(k.lofts[lv - 1])}</span></div>
      <ol className="m-0 mt-3 grid list-none grid-cols-5 gap-1.5 p-0" aria-label="每一級的加成">
        {k.lofts.map((x, i) => <li key={i} className={`rounded-xl py-1.5 text-center leading-tight ${i + 1 === lv ? 'bg-mustard/50' : i + 1 < lv ? 'bg-forest/15' : 'bg-line/6 text-line-soft'}`}><small className="block text-[12px] font-bold">Lv.{i + 1}</small><b className="text-[15px]">{pct(x)}</b></li>)}
      </ol>
      {next ? (
        <>
          <div className="mt-3 flex items-center gap-2.5"><img src="icons/game/bottle.png" alt="" className="size-10 shrink-0" />
            <div className="min-w-0 flex-1"><div className="flex items-baseline justify-between text-[14px]"><b className="text-[15px]">保特瓶</b><span className="font-bold text-line-soft tabular-nums">{have} / {next.need}</span></div>
              <div className="mt-1 h-3 overflow-hidden rounded-full bg-line/10" role="progressbar" aria-label="保特瓶" aria-valuemin={0} aria-valuemax={next.need} aria-valuenow={Math.min(have, next.need)}><i className="block h-full rounded-full bg-[#4F9A9E] transition-[width] duration-500" style={{ width: `${Math.min(100, (have / next.need) * 100)}%` }} /></div></div></div>
          <Btn css size="md" tone={have >= next.need ? 'forest' : 'cream'} className="mt-3 w-full" onClick={onUp}>{have >= next.need ? `回收 ${next.need} 個，升到 Lv.${lv + 1}` : `再撿 ${next.need - have} 個就能升級`}</Btn>
          <p className="m-0 mt-2 text-center text-[14px] text-line-soft">下一級多了{next.add}，獅仔成長 {pct(next)}</p>
        </>
      ) : <p className="m-0 mt-3 text-center text-[15px]">滿級了，這是全台灣最棒的賽鴿場！</p>}
    </Card>
  );
}

function Lions({ k, back, open }) {
  const { save } = k, cv = useRef(null), stageBox = useRef(null), loft = useRef(null), panel = useRef(null);
  const [sel, setSel] = useState(''), [float, setFloat] = useState(null), pickRef = useRef(null);
  const list = useMemo(() => save.buddyList.filter(k.style).reverse().sort((a, b) => save.newLions.includes(b) - save.newLions.includes(a)), [save.buddyList.length, save.newLions.length]); // 新來的在前面
  const say = (text, big) => setFloat({ text, big, t: Date.now() });
  const order = useRef([]); // 左右切換的順序：從獅仔的家點進來時記下來，看過新獅仔、列表重排也不會漏掉誰
  const pick = (id, keep) => {
    if (!sel || !order.current.includes(id)) order.current = list;
    const fresh = save.newLions.includes(id);
    setSel(id); if (!keep) panel.current?.scrollTo(0, 0); k.sfx(fresh ? 'unlock' : 'tap');
    if (fresh) { k.seen(id); setTimeout(() => { loft.current?.play('hi'); say('新夥伴！', true); }, 850); }
  };
  pickRef.current = pick;
  const nextId = (d) => { const l = order.current; return l[(l.indexOf(sel) + d + l.length) % l.length]; };
  useEffect(() => {
    try { loft.current = k.makeLoft(cv.current, { level: k.loft(), onPick: (id) => pickRef.current(id) }); } catch (e) { return undefined; } // 手機不能畫 3D：下面還是可以照顧獅仔
    return () => { loft.current?.destroy(); loft.current = null; };
  }, []);
  useEffect(() => { loft.current?.setLions(list); }, [list]);
  const t = sel ? k.care(sel) : null, st = sel ? k.style(sel) : null;
  useEffect(() => { loft.current?.focus(sel, { gear: t?.wear, size: sel ? k.size(sel) : 1 }); }, [sel, t?.wear, t?.lv]);
  useEffect(() => { // 三條都滿：升級
    if (!t?.ready) return undefined;
    const timer = setTimeout(() => {
      const lv = k.levelUp(sel);
      if (!lv) return;
      loft.current?.play('level'); say(`升到 Lv.${lv}！`, true); k.sfx('level'); navigator.vibrate?.([30, 40, 60]);
    }, 1100);
    return () => clearTimeout(timer);
  }, [sel, t?.ready, t?.lv]);
  useEffect(() => { if (!float) return undefined; const x = setTimeout(() => setFloat(null), 1300); return () => clearTimeout(x); }, [float]);

  const fly = (el, done) => { // 東西從按鈕飛到獅仔身上
    const img = el.querySelector('img'), box = stageBox.current;
    if (!img || !box || !img.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    const a = img.getBoundingClientRect(), b = box.getBoundingClientRect(), c = img.cloneNode();
    c.style.cssText = `position:fixed;z-index:60;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;object-fit:contain;pointer-events:none`;
    document.body.append(c);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height * 0.6 - a.top - a.height / 2;
    c.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.55}px,${dy - 46}px) scale(1.3) rotate(-14deg)`, offset: 0.6 }, { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0.6 }], { duration: 460, easing: 'ease-in-out' }).onfinish = () => { c.remove(); done(); };
  };
  const eat = (f, e) => {
    const r = k.feed(sel, f.id);
    if (r.no === 'max') k.toast('牠已經滿級了，換一隻獅仔餵吧！');
    else if (r.no === 'full') k.toast(`${nameOf(st)}吃飽了，接著顧其他兩條吧`);
    else if (r.no) { k.toast(`沒有${f.name}了，用金幣買吧`); open('shop'); }
    else fly(e.currentTarget, () => { loft.current?.play('eat'); k.sfx('eat'); say(`吃飽 +${r.pt}`); });
  };
  const put = (g, e) => {
    const r = k.dress(sel, g.id);
    if (r.no) { k.toast(`還沒有${g.name}，用金幣買吧`); open('shop'); }
    else if ('swap' in r) k.sfx('tap');
    else fly(e.currentTarget, () => { loft.current?.play('hi'); k.sfx('eat'); say(r.pt ? `裝備 +${r.pt}` : '好看！'); });
  };
  const today = k.today(), lv = k.loft(), plus = Math.round(k.lofts[lv - 1].plus * 100);
  const build = () => { const to = k.upLoft(); if (!to) return; loft.current?.setLevel(to); say(`賽鴿場 Lv.${to}！`, true); k.sfx('level'); navigator.vibrate?.([30, 40, 60]); };
  return (
    <div className="flex h-full flex-col">
      <div ref={stageBox} className="relative h-[43%] shrink-0 overflow-hidden bg-[linear-gradient(#9fd0dc,#dfeee6_58%,#f6e7c9)]">
        <canvas ref={cv} className="block size-full touch-none" aria-label={sel ? `${nameOf(st)}，可以左右拖著看` : '獅仔的家，點一隻獅仔'} />
        <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+10px)] mx-auto flex max-w-[528px] items-center justify-between">
          <RoundBtn css label={sel ? '回到獅仔的家' : '返回'} onClick={sel ? () => setSel('') : back}><Back /></RoundBtn>
          <button type="button" onClick={() => open('shop')} aria-label="去兌換所" className="border-0 bg-transparent p-0 text-line"><Coins n={save.coins} /></button>
        </div>
        {sel && list.length > 1 && [-1, 1].map((d) => (
          <button key={d} type="button" onClick={() => pick(nextId(d), true)} aria-label={`${d < 0 ? '上一隻' : '下一隻'}：${nameOf(k.style(nextId(d)))}`} className={`absolute top-[58%] grid h-[72px] w-14 -translate-y-1/2 place-items-center border-0 bg-transparent p-0 transition-transform active:scale-85 ${d < 0 ? 'left-[max(8px,calc(50%-264px))]' : 'right-[max(8px,calc(50%-264px))]'}`}><Arrow flip={d > 0} /></button>
        ))}
        {float && <b key={float.t} role="status" className={`keep-float absolute left-1/2 whitespace-nowrap ${float.big ? 'bottom-3 rounded-full bg-coral px-4 py-1.5 text-lg text-cream' : 'top-[34%] text-xl font-black text-[#8a3422] [text-shadow:0_0_6px_#fff,0_0_6px_#fff]'}`}>{float.text}</b>}
      </div>
      <div ref={panel} className="relative z-[1] -mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-t-[28px] bg-sage px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+24px)]">
        <div className="mx-auto max-w-[528px]">
          {!st ? (
            <>
              <LoftCard k={k} lv={lv} onUp={build} />
              <h2 className="m-0 mt-5 mb-3 flex items-baseline justify-between font-serif text-[21px] font-black">我的獅仔<span className="font-sans text-[14px] font-bold text-line-soft">{list.length} 隻・點一隻來照顧</span></h2>
              {list.length ? <Grid>{list.map((id) => { const c = k.care(id), s = k.style(id); return <Tile key={id} pic={<Thumb id={id} />} name={nameOf(s)} sub={`Lv.${c.lv}${k.walking().includes(id) ? '・同行' : ''}`} badge={save.newLions.includes(id) ? '新' : c.ready ? '升級' : ''} onClick={() => pick(id)} />; })}</Grid>
                : <Empty>還沒有獅仔。走近一個地方、聽完故事、答對題，迷路的獅仔就會跟你回家！</Empty>}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><h2 className="m-0 truncate font-serif text-[22px] leading-tight font-black">{nameOf(st)}</h2><span className="text-[14px] text-line-soft">{k.rarityName(sel)}・{k.group(st)}</span></div>
                <span className="shrink-0 rounded-full bg-forest px-4 py-1.5 text-lg font-black text-cream">Lv.{t.lv}</span>
              </div>
              <Card css flat blur={0} tint={0.7} className="mt-3 flex flex-col gap-3 p-3.5">
                <Bar icon={<FoodIcon />} color="#D98A2B" label="吃飽" v={t.food} text={`${t.food.cur} / ${t.food.need}`} />
                <Bar icon={<CrossIcon />} color="#D13B35" label="健康" v={t.health} text={`${t.health.cur} / ${t.health.need} 公克碳`} />
                <Bar icon={<GearIcon />} color="#3F7F9E" label="裝備" v={t.gear} text={`${t.gear.cur} / ${t.gear.need}`} />
                <p className="m-0 text-center text-[14px] text-line-soft">{t.max ? '滿級了，牠是最棒的獅仔！' : `三條都滿就升到 Lv.${t.lv + 1}`}{plus > 0 && !t.max && <b className="block text-forest">賽鴿場 Lv.{lv}：三條都多長 {plus}%</b>}</p>
              </Card>
              <Sec title="餵點心"><Grid cols="grid-cols-3">{k.foods.map((f) => <Tile key={f.id} img={f.img} name={f.name} sub={`吃飽 +${k.boost(f.pt)}`} n={save.snacks[f.id] || 0} dim={!(save.snacks[f.id] > 0)} onClick={(e) => eat(f, e)} />)}</Grid></Sec>
              <Sec title="穿裝備"><Grid cols="grid-cols-3">{k.gears.map((g) => { const own = t.own.includes(g.id); return <Tile key={g.id} img={g.img} name={g.name} sub={save.gears[g.id] > 0 && !t.gear.full && (t.wear === g.id || !own) ? `裝備 +${k.boost(g.pt)}` : t.wear === g.id ? '脫下' : own ? '換上' : `裝備 +${k.boost(g.pt)}`} n={save.gears[g.id] || 0} on={t.wear === g.id} dim={!own && !(save.gears[g.id] > 0)} onClick={(e) => put(g, e)} />; })}</Grid></Sec>
              <Sec title="變健康"><Card css flat blur={0} tint={0.7} className="p-3.5 text-[15px] leading-relaxed">你走路、搭捷運或公車省下的碳越多，空氣越乾淨，獅仔就越健康。今天走了 <b className="text-forest">{today.steps.toLocaleString('en-US')} 步</b>，省下 <b className="text-forest">{today.g} 公克</b>。</Card></Sec>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 兌換所 ---------- */
function Shop({ k, back }) {
  const n = k.save.coins, butts = k.save.butts || 0, groups = [...new Set(k.shop.map((x) => x.group))];
  const have = (x) => (x.snack ? k.save.snacks[x.snack] : x.gear ? k.save.gears[x.gear] : x.gift ? k.save.redeemed?.[x.gift] : null);
  return (
    <Page title="兌換所" back={back} right={<Coins n={n} />}>
      <Card css flat blur={0} tint={0.8} className="flex items-center gap-3 p-3.5">
        <img src="icons/game/butt.png" alt="" className="size-12 shrink-0 object-contain" />
        <span className="min-w-0 flex-1 leading-snug"><b className="block text-[17px]">菸蒂 {butts} 根</b><small className="text-[14px] text-line-soft">{butts ? `可以換 ${butts * k.buttCoins} 金幣` : `走路撿菸蒂，1 根換 ${k.buttCoins} 金幣`}</small></span>
        <Btn css size="md" tone={butts ? 'forest' : 'cream'} className="shrink-0" onClick={() => k.sell()}>全部換</Btn>
      </Card>
      {groups.map((g) => (
        <Sec key={g} title={g}>
          <Grid cols="grid-cols-3">
            {k.shop.filter((x) => x.group === g).map((x) => (
              <Card key={x.id} css flat blur={0} tint={0.7} className="flex flex-col items-center !rounded-[20px] px-2 pt-3 pb-2 text-center">
                <img src={x.icon} alt="" className="size-14 object-contain" />
                <b className="mt-1.5 text-[14px] leading-tight">{x.name}</b><small className="mt-0.5 mb-2 text-[12px] text-line-soft">{x.desc}{have(x) ? `・有 ${have(x)}` : ''}</small>
                <Btn css size="sm" tone={n >= x.cost ? 'forest' : 'cream'} className="mt-auto !h-10 w-full !px-1 !text-[15px]" aria-label={`用 ${x.cost} 金幣買${x.name}`} onClick={() => k.redeem(x.id)}><Coin size={19} />&nbsp;{x.cost}</Btn>
              </Card>
            ))}
          </Grid>
        </Sec>
      ))}
    </Page>
  );
}

/* ---------- 背包：方塊，點一個看說明和動作 ---------- */
const BAG = [{ value: 'all', label: '全部' }, { value: 'lion', label: '獅仔' }, { value: 'tool', label: '道具' }, { value: 'relic', label: '老物件' }, { value: 'gift', label: '好禮' }];
function Bag({ k, back, open }) {
  const { save } = k, [tab, setTab] = useState('all'), [sel, setSel] = useState('');
  const has = ([, n]) => n > 0, charm = Object.fromEntries(k.charms.map((c) => [c.gift, c]));
  const groups = [
    { id: 'lion', title: '獅仔的東西', empty: '點心和裝備都用完了，到兌換所用金幣買', go: 'shop', items: [
      ...k.foods.map((f) => ({ id: f.id, img: f.img, name: f.name, n: save.snacks[f.id] || 0, desc: `餵獅仔，吃飽 +${f.pt}`, act: ['去餵獅仔', () => open('lions')] })),
      ...k.gears.map((g) => ({ id: g.id, img: g.img, name: g.name, n: save.gears[g.id] || 0, desc: `給獅仔穿，裝備 +${g.pt}`, act: ['去幫獅仔穿', () => open('lions')] }))] },
    { id: 'tool', title: '道具', empty: '還沒有道具，撿寶盒有機會拿到', items: k.tools.map((x) => ({ id: x.id, img: x.img, name: x.name, n: k.toolCount(x), desc: x.desc, act: ['使用', () => k.useTool(x.id)] })) },
    { id: 'relic', title: '老物件', empty: '還沒有老物件，走在路上留意金色寶盒', items: Object.entries(save.items || {}).filter(has).map(([name, n]) => ({ id: name, img: k.relics[name] || 'icons/game/tools/medal.png', name, n, desc: n > 1 ? '有重複的，可以鑑定換 30 經驗和 50 分，會留下一件' : '只有一件，好好收著。撿到重複的可以鑑定換經驗', act: n > 1 ? ['鑑定一件', () => k.appraise(name)] : null })) },
    { id: 'gift', title: '好禮', empty: '還沒有好禮，到兌換所用金幣買', go: 'shop', items: Object.entries(save.redeemed || {}).filter(has).filter(([n]) => !k.tools.some((x) => x.fromRedeemed === n)).map(([name, n]) => { const c = charm[name], on = c && save.equipped?.charm === c.id; return { id: name, img: c?.img || 'icons/game/bag.png', name, n, on, desc: c?.desc || '在兌換所買的台灣好禮', act: c ? [on ? '收起來' : '帶在身上', () => k.equip(c.id)] : null }; }) },
  ].map((g) => ({ ...g, items: g.items.filter((x) => x.n > 0) }));
  const cur = groups.flatMap((g) => g.items).find((x) => x.id === sel), total = groups.reduce((a, g) => a + g.items.reduce((s, x) => s + x.n, 0), 0), boost = k.boostMins();
  return (
    <div className="relative h-full">
      <Page title="背包" back={back} right={<span className="text-[15px] font-bold text-line-soft">{total} 件</span>}>
        <GlassTabs aria-label="背包分類" value={tab} onValueChange={(v) => { setTab(v); setSel(''); }} options={BAG} size="lg" {...TABS} className={`${TABS.className} grid-cols-5`} />
        {boost > 0 && <p className="m-0 mt-3 rounded-2xl bg-mustard/30 px-4 py-2.5 text-[15px] font-bold">雙倍經驗中，還有 {boost} 分鐘</p>}
        <div className={cur ? 'pb-40 pt-3' : 'pt-3'}>
          {groups.filter((g) => tab === 'all' || tab === g.id).map((g) => (
            <Sec key={g.id} title={g.title}>
              {g.items.length ? <Grid>{g.items.map((x) => <Tile key={x.id} img={x.img} name={x.name} n={x.n} on={sel === x.id} badge={x.on ? '使用中' : ''} onClick={() => setSel(sel === x.id ? '' : x.id)} />)}</Grid>
                : <Empty>{g.empty}{g.go && <Btn css tone="cream" size="md" className="mt-2.5 w-full" onClick={() => open(g.go)}>去兌換所</Btn>}</Empty>}
            </Sec>
          ))}
        </div>
      </Page>
      {cur && (
        <Card css blur={14} tint={0.92} role="status" className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] mx-auto flex max-w-[528px] items-center gap-3 p-3.5">
          <img src={cur.img} alt="" className="size-16 shrink-0 object-contain" />
          <div className="min-w-0 flex-1"><b className="text-[17px]">{cur.name}</b><p className="m-0 text-[14px] leading-snug text-line-soft">{cur.desc}</p>{cur.act && <Btn css size="md" className="mt-2 w-full" onClick={cur.act[1]}>{cur.act[0]}</Btn>}</div>
          <button type="button" aria-label="關閉說明" onClick={() => setSel('')} className="grid size-11 shrink-0 place-items-center self-start rounded-full border-0 bg-transparent text-line"><IconClose size={20} /></button>
        </Card>
      )}
    </div>
  );
}

/* ---------- 圖鑑：所有可以收集的東西 ---------- */
const DEX = [{ value: 'lion', label: '獅仔' }, { value: 'goods', label: '兌換品' }, { value: 'relic', label: '老物件' }, { value: 'mark', label: '章和碎片' }];
// 獅仔卡片：背景照稀有度分（普通米白、稀有藍色光暈、非常稀有紫色放射光加金框），樣式在 src/theme.css 的 .dx-*
function LionTile({ k, s, on }) {
  const r = k.rarityOf(s.id);
  return (
    <Card css flat blur={0} tint={0.7} className={`dx is-${r} ${on ? '' : 'is-off'} relative !rounded-[18px]`} style={{ contentVisibility: 'auto', containIntrinsicSize: '110px 158px' }}>
      <span className="dx-bg" aria-hidden="true" />
      <button type="button" onClick={() => k.tapLion(s.id)} className="relative flex h-full w-full flex-col items-center rounded-[18px] border-0 bg-transparent px-1 pt-2 pb-2.5 text-center active:scale-95">
        <Thumb id={s.id} className="dx-pic size-[92px]" />
        <b className="dx-name line-clamp-2 w-full font-serif text-[15px] leading-[1.25] font-black">{on ? nameOf(s) : '？？？'}</b>
        <small className="dx-sub mt-0.5 text-[12px] leading-[1.35]"><span className="inline-block"><i className="dx-dot" aria-hidden="true" />{on ? `${k.counties[s.county] || k.group(s)}・` : k.rarityName(s.id)}</span>{on && <span className="inline-block">{k.rarityName(s.id)}</span>}</small>
        {!on && <small className="dx-sub text-[12px] leading-[1.35]"><span className="inline-block">{k.hint(s)}</span>{k.teamOnly(s.id) && <span className="block">要組隊</span>}</small>}
      </button>
    </Card>
  );
}
function LionDex({ k }) {
  const here = useMemo(() => k.here(), []), [area, setArea] = useState(here), [rar, setRar] = useState('');
  const have = new Set(k.save.buddyList), got = (l) => l.filter((s) => have.has(s.id)).length;
  const areas = [[here, `我在${k.counties[here]}`], ['all', '全部'], ['community', '全台通用'], ['festival', '節日限定'], ['airport', '機場限定'], ...Object.entries(k.counties).filter(([id]) => id !== here)];
  const pool = (area === 'all' ? k.styles : k.byCounty(area)), list = pool.filter((s) => !rar || k.rarityOf(s.id) === rar);
  const pickCls = 'h-12 w-full min-w-0 rounded-2xl border border-line/15 bg-white/85 px-3 text-[15px] font-bold text-line';
  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <select aria-label="地區" value={area} onChange={(e) => setArea(e.target.value)} className={pickCls}>{areas.map(([id, n]) => { const l = id === 'all' ? k.styles : k.byCounty(id); return <option key={id} value={id}>{n}（{got(l)}/{l.length}）</option>; })}</select>
        <select aria-label="稀有度" value={rar} onChange={(e) => setRar(e.target.value)} className={pickCls}><option value="">所有稀有度</option>{k.rarities.map((r) => <option key={r.id} value={r.id}>{r.name}（{got(pool.filter((s) => k.rarityOf(s.id) === r.id))}/{pool.filter((s) => k.rarityOf(s.id) === r.id).length}）</option>)}</select>
      </div>
      <Card css flat blur={0} tint={0.6} className="mt-2.5 flex items-center gap-3 !rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug">
        <span className="flex-1">{k.inParty() ? `組隊中（${k.inParty()} 人），三種稀有度都遇得到` : '一個人遇得到普通和一半的稀有，其他要組隊'}</span>{!k.inParty() && <a href="quest.html?for=explore#team" className="shrink-0 rounded-full bg-forest px-4 py-2 font-bold text-cream no-underline">去組隊</a>}
      </Card>
      <div className="mt-3">{list.length ? <Grid cols="grid-cols-3">{list.map((s) => <LionTile key={s.id} k={k} s={s} on={have.has(s.id)} />)}</Grid> : <Empty>這裡沒有這種稀有度的獅仔</Empty>}</div>
    </>
  );
}
function Dex({ k, back }) {
  const { save } = k, [tab, setTab] = useState('lion');
  const goods = [['獅仔點心', k.foods], ['獅仔裝備', k.gears], ['探險道具', k.tools.filter((x) => !x.fromRedeemed)], ['台灣好禮', k.shop.filter((x) => x.gift).map((x) => ({ id: x.gift, name: x.gift, img: x.icon }))]];
  const all = goods.flatMap(([, l]) => l), relics = Object.entries(k.relics), stamps = Object.values(save.stamps || {}).reverse(), pieces = Object.values(save.pieces || {}).reverse();
  const got = useMemo(() => new Set(all.filter((x) => k.got(x.id)).map((x) => x.id)), [tab]);
  const sum = { lion: [save.buddyList.length, k.styles.length], goods: [got.size, all.length], relic: [relics.filter(([n]) => save.items?.[n] > 0).length, relics.length] }[tab];
  return (
    <Page title="圖鑑" back={back}>
      <GlassTabs aria-label="圖鑑分類" value={tab} onValueChange={setTab} options={DEX} size="lg" {...TABS} className={`${TABS.className} grid-cols-4`} />
      {sum && <div className="mt-3.5"><div className="flex items-baseline justify-between text-[15px] font-bold"><span>收集到</span><span><b className="text-[22px] font-black text-forest">{sum[0]}</b> / {sum[1]}</span></div><div className="mt-1 h-3 overflow-hidden rounded-full bg-line/10"><i className="block h-full rounded-full bg-forest" style={{ width: `${(sum[0] / sum[1]) * 100}%` }} /></div></div>}
      {tab === 'lion' && <LionDex k={k} />}
      {tab === 'goods' && goods.map(([t, l]) => <Sec key={t} title={t} note={`${l.filter((x) => got.has(x.id)).length} / ${l.length}`}><Grid cols="grid-cols-3">{l.map((x) => <Tile key={x.id} img={x.img} dim={!got.has(x.id)} name={x.name} sub={got.has(x.id) ? '已收集' : '還沒有'} />)}</Grid></Sec>)}
      {tab === 'relic' && <div className="mt-3"><Grid cols="grid-cols-3">{relics.map(([n, img]) => { const c = save.items?.[n] || 0; return <Tile key={n} img={img} dim={!c} name={c ? n : '？？？'} sub={c ? `有 ${c} 件` : '撿寶盒找找'} />; })}</Grid></div>}
      {tab === 'mark' && (
        <>
          <Sec title="紀念章" note={`${stamps.length} 個`}>{stamps.length ? <Grid cols="grid-cols-3">{stamps.map((x, i) => <Tile key={i} img="icons/game/tools/medal.png" name={x.n} />)}</Grid> : <Empty>還沒有紀念章。走到古蹟、老店旁邊，點開它就能蓋章</Empty>}</Sec>
          <Sec title="記憶碎片" note={`${pieces.length} 個`}>{pieces.length ? <Grid cols="grid-cols-3">{pieces.map((n, i) => <Tile key={i} pic={<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><path d="M7 11 27 6l14 9-4 25-19 3L6 30Z" fill="#E9C77D" /><path d="m7 11 12 9 22-5M19 20l-1 23" fill="none" stroke="#B98A3A" strokeWidth="2" /></svg>} name={n} />)}</Grid> : <Empty>還沒有記憶碎片。在街上探索，走近地點就會拿到</Empty>}</Sec>
        </>
      )}
    </Page>
  );
}

/* ---------- 一頁疊一頁 ---------- */
const PAGES = { lions: Lions, shop: Shop, bag: Bag, dex: Dex }, TITLE = { lions: '獅仔的家', shop: '兌換所', bag: '背包', dex: '圖鑑' };
export default function Keep() {
  const [stack, setStack] = useState([]), [, redraw] = useState(0), top = stack.at(-1);
  const back = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const open = useCallback((name) => { if (!name) setStack([]); else if (PAGES[name]) setStack((s) => (s.includes(name) ? s.slice(0, s.indexOf(name) + 1) : [...s, name])); }, []); // 已經開過的就退回那一頁，不會越疊越多
  useEffect(() => {
    window.mituPage = open;
    const on = () => redraw((n) => n + 1);
    addEventListener('mitu-keep', on); addEventListener('mitu-keep-ready', on);
    return () => { delete window.mituPage; removeEventListener('mitu-keep', on); removeEventListener('mitu-keep-ready', on); };
  }, [open]);
  useEffect(() => { // 蓋住地圖時，地圖和小人先停下來（js/game.js、fog.js、birds.js）
    document.body.classList.toggle('page-open', !!top);
    dispatchEvent(new Event('mitu-tab-change'));
  }, [!!top]);
  useEffect(() => {
    if (!top) return undefined;
    const esc = (e) => { if (e.key === 'Escape' && document.getElementById('gmUnlock')?.hidden !== false) back(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [top, back]);
  const k = window.mituKeep;
  if (!top || !k) return null;
  return (
    <div className="paper-dots fixed inset-0 z-50 bg-sage text-line" role="dialog" aria-modal="true" aria-label={TITLE[top]}>
      {/* 疊在下面的頁不拆掉（獅仔還選著），只藏起來 */}
      {stack.map((name) => { const P = PAGES[name]; return <div key={name} className="absolute inset-0" hidden={name !== top}><P k={k} back={back} open={open} /></div>; })}
    </div>
  );
}
