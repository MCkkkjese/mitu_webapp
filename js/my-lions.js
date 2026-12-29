/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 獅仔養成規則：每一級有三條要顧，三條都滿才升一級（畫面在 src/pages/Keep.jsx，鴿舍在 js/lion-loft.js）
    吃飽  餵點心（雞蛋糕、烤香腸、紅龜粿），點心用金幣買（菸蒂換金幣）
    健康  主人走路、搭捷運公車省下的碳：省越多、空氣越乾淨，所有獅仔一起變健康，不用另外操作
    裝備  穿上裝備（鈴鐺、花布領巾、廟會披風），裝備用金幣買
  多出來的會留到下一級，不會浪費。
  賽鴿場：用撿到的保特瓶回收升級（LOFTS），等級越高，三條都長得越快
  存檔（都在 mitu-game 裡，會跟著雲端同步）：
    save.pets      { 獅仔 ID: 經驗值 }，等級就是從這裡算的（好友頁、排行也讀這個），升級時直接加到下一級的門檻
    save.care      { 獅仔 ID: { f 吃飽點數, g 裝備點數, h 這一級的健康從哪裡開始算（airM：走路公尺＋搭車省下的碳換算成的公尺）, w 現在穿的, own 有的裝備 } }
    save.snacks    { cake: 幾個, sausage, kueh }
    save.gears     { bell: 還沒穿的有幾個, scarf, cape }
    save.loft      賽鴿場等級 1～5；save.bottles 現有的保特瓶、save.bottlesTotal 一共撿過幾個
    save.coins     金幣；save.butts 還沒換成金幣的菸蒂
    save.newLions  還沒打過招呼的新獅仔 ID
*/
import { CAR_KG_PER_KM, weekWalk } from './week.js';

export const MAX_LV = 10;
const NEED = 20;        // 吃飽、裝備：目前等級 × 20 點（Lv.1→2 各 20 點，Lv.9→10 各 180 點）
const AIR_G = 55;       // 健康：目前等級 × 55 公克的碳（Lv.1→2 大約走 480 公尺）
export const FOODS = [
  { id: 'cake', name: '雞蛋糕', pt: 10, img: 'icons/game/food/cake.png' },
  { id: 'sausage', name: '烤香腸', pt: 25, img: 'icons/game/food/sausage.png' },
  { id: 'kueh', name: '紅龜粿', pt: 60, img: 'icons/game/food/kueh.png' },
];
export const GEARS = [
  { id: 'bell', name: '平安鈴鐺', pt: 10, img: 'icons/game/gear/bell.png' },
  { id: 'amulet', name: '平安香火袋', pt: 15, img: 'icons/game/gear/amulet.png' },
  { id: 'scarf', name: '花布領巾', pt: 25, img: 'icons/game/gear/scarf.png' },
  { id: 'gaji', name: '茄芷袋斜背包', pt: 35, img: 'icons/game/gear/gaji.png' },
  { id: 'cape', name: '廟會披風', pt: 60, img: 'icons/game/gear/cape.png' },
  { id: 'camera', name: '復古小相機', pt: 100, img: 'icons/game/gear/camera.png' },
];
export const BUTT_COINS = 10; // 一根菸蒂換幾個金幣
// 賽鴿場每一級：升到這級要幾個保特瓶、獅仔成長加多少、多了什麼（模型在 js/lion-loft.js）
export const LOFTS = [
  { need: 0, plus: 0, add: '' },
  { need: 5, plus: 0.1, add: '保特瓶花盆' },
  { need: 10, plus: 0.2, add: '太陽能板' },
  { need: 15, plus: 0.35, add: '保特瓶風車' },
  { need: 25, plus: 0.5, add: '金屋頂和燈籠' },
];
export const loftLv = (save) => Math.min(LOFTS.length, Math.max(1, Math.floor(Number(save.loft) || 1)));
export const growth = (save) => 1 + LOFTS[loftLv(save) - 1].plus;
// 回收保特瓶升一級：回傳升到幾級，不夠或滿級回傳 0
export function upLoft(save) {
  const next = LOFTS[loftLv(save)];
  if (!next || !(save.bottles >= next.need)) return 0;
  save.bottles -= next.need;
  save.loft = loftLv(save) + 1;
  return save.loft;
}
export const foodOf = (id) => FOODS.find((f) => f.id === id);
export const gearOf = (id) => GEARS.find((g) => g.id === id);

const floorXp = (lv) => (NEED * lv * (lv - 1)) / 2; // 升到這一級總共要多少經驗值
export function petLv(xp) {
  const n = Math.max(0, Number(xp) || 0);
  let lv = 1;
  while (lv < MAX_LV && n >= floorXp(lv + 1)) lv++;
  return lv;
}
export const petSize = (xp) => 1 + (petLv(xp) - 1) * 0.035; // 地圖上：每升一級大一點，滿級約 1.3 倍

const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const airM = (save) => (Number(save.meters) || 0) + ((Number(save.transitCo2) || 0) / CAR_KG_PER_KM) * 1000;
const num = (v) => Math.max(0, Number(v) || 0);
// 這隻獅仔的養成紀錄；沒有就建一筆（舊存檔餵過的經驗換成吃飽點數，健康從今天走的開始算）
export function careFor(save, id) {
  const c = save.care[id];
  if (obj(c)) return c;
  const xp = num(save.pets[id]), lv = petLv(xp);
  return (save.care[id] = { f: lv < MAX_LV ? xp - floorXp(lv) : 0, g: 0, h: Math.round(Math.max(0, airM(save) - weekWalk(save).today)), w: '', own: [] });
}
export function fixSave(save) {
  if (!obj(save.pets)) save.pets = {};
  if (!obj(save.snacks)) save.snacks = { cake: 5, sausage: 1 }; // 第一次打開送的點心
  if (!obj(save.gears)) save.gears = { bell: 1 };               // 第一次打開送的裝備
  if (!obj(save.care)) save.care = {};
  if (!obj(save.got)) save.got = {};
  if (!Array.isArray(save.newLions)) save.newLions = [];
  for (const k of ['coins', 'bottles', 'bottlesTotal']) save[k] = Math.floor(num(save[k]));
  save.loft = loftLv(save);
  for (const id of save.buddyList || []) careFor(save, id);
}

const gramsOf = (m) => m * CAR_KG_PER_KM; // 公尺 × 公斤/公里 ＝ 公克
// 現在幾級、三條各到哪裡
export function careInfo(save, id) {
  const lv = petLv(save.pets[id]), c = careFor(save, id), max = lv >= MAX_LV, need = lv * NEED, air = lv * AIR_G;
  const bar = (have, to) => ({ cur: max ? to : Math.min(to, Math.floor(have)), need: to, full: max || have >= to });
  const food = bar(num(c.f), need), health = bar(gramsOf(Math.max(0, airM(save) - num(c.h))) * growth(save), air), gear = bar(num(c.g), need);
  return { lv, max, food, health, gear, wear: c.w || '', own: Array.isArray(c.own) ? c.own : [], ready: !max && food.full && health.full && gear.full };
}
// 三條都滿就升級，回傳升到幾級（沒升回傳 0）
export function levelUp(save, id) {
  const t = careInfo(save, id);
  if (!t.ready) return 0;
  const c = careFor(save, id);
  c.f = num(c.f) - t.food.need; c.g = num(c.g) - t.gear.need;
  c.h = Math.round(num(c.h) + t.health.need / CAR_KG_PER_KM / growth(save));
  save.pets[id] = floorXp(t.lv + 1);
  return t.lv + 1;
}
// 餵點心、穿裝備：成功回傳加了幾點，不行回傳原因 { no: 'max' | 'full' | 'none' }
export function feed(save, id, foodId) {
  const f = foodOf(foodId), t = careInfo(save, id);
  if (t.max) return { no: 'max' };
  if (t.food.full) return { no: 'full' };
  if (!(save.snacks[foodId] > 0)) return { no: 'none' };
  save.snacks[foodId]--;
  const pt = Math.round(f.pt * growth(save));
  careFor(save, id).f = num(careFor(save, id).f) + pt;
  return { pt };
}
export function dress(save, id, gearId) {
  const g = gearOf(gearId), t = careInfo(save, id), c = careFor(save, id);
  if (t.own.includes(gearId) && (t.wear !== gearId || t.max || t.gear.full || !(save.gears[gearId] > 0))) { // 已經有了：換上或脫下，不用再花一個
    c.w = t.wear === gearId ? '' : gearId;
    return { swap: c.w };
  }
  if (!(save.gears[gearId] > 0)) return { no: 'none' };
  save.gears[gearId]--;
  c.own = [...new Set([...t.own, gearId])]; c.w = gearId;
  const pt = t.max ? 0 : Math.round(g.pt * growth(save));
  c.g = num(c.g) + pt;
  return { pt };
}
