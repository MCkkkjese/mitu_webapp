/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 挑出最稀有的幾隻獅仔（好友資訊卡、好友名片用；不用載入 3D）
  稀有度看 js/lion-rarity.js；一樣稀有的，等級高的、比較晚遇到的在前
*/
import { rarityOf } from './lion-rarity.js';
import { petLv } from './my-lions.js';

export const MAX_AROUND = 6;
const RANK = { common: 0, rare: 1, very: 2 };
export function topLions(list, pets = {}, n = MAX_AROUND) {
  return [...new Set(list || [])].filter((id) => /^\w{2,24}$/.test(id)).map((id, i) => ({ id, i, r: RANK[rarityOf(id)], lv: petLv(pets?.[id]) }))
    .sort((a, b) => b.r - a.r || b.lv - a.lv || b.i - a.i).slice(0, n).map((x) => x.id);
}
