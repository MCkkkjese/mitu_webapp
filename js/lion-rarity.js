/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 獅仔稀有度與組隊規則
    普通      一個人就遇得到
    稀有      一半一個人遇得到（RARE_SOLO），另一半要組隊（RARE_TEAM）
    非常稀有  組隊才遇得到（VERY）
  沒列在下面的都是普通。要調整哪一隻，就把牠的 ID 搬到別的清單；兩份稀有清單要一樣多。
  組隊：平常探索從「組隊探索」出發（quest.html?for=explore），或地標任務有兩位以上隊員。遊戲大廳的電腦隊友不算。
*/
const ids = (s) => s.trim().split(/\s+/);
export const RARE_SOLO = ids(`
  st_garbage st_claw st_grille st_typhoon
  tp_zoo tp_dadao nt_jiufen nt_tamsui kl_zhengbin ty_pond ty_shimen hc_gate hc_glass hx_neiwan ml_bridge ml_station
  tc_opera tc_gaomei ch_lantern nu_sunmoon nu_jiji yl_bridge cy_tower cx_tropic tn_chihkan tn_saltmount
  kh_ferry kh_tram pt_eluanbi pt_tuna yi_museum yi_hotspring hl_qixingtan hl_daylily tt_sanxiantai tt_rice
  ph_bridge km_yanglou mt_stone
  fs_qingming fs_dragon fs_moon fs_dongzhi fs_xmas
  ap_tsa ap_tpe ap_rmq ap_tnn ap_khh ap_hun ap_mzg`);
export const RARE_TEAM = ids(`
  st_chip st_santaizi st_weave st_banquet
  tp_dome tp_elephant nt_sandiao nt_fugui kl_heping ty_peach ty_lotus hc_hall hc_crab hx_yimin ml_mazu ml_wood
  tc_rainbow tc_expo ch_wanggong nu_deer nu_sheep yl_beigang cy_hinoki cx_museum tn_spoonbill tn_mango
  kh_umbrella kh_weiwuying pt_turtle pt_cacao yi_grab yi_bongbong hl_whale hl_sunfish tt_sika tt_flyingfish
  ph_basalt km_tunnel mt_mazu
  fs_lantern fs_qixi fs_ghost fs_chongyang fs_weiya
  ap_cyi ap_hcn ap_ttt ap_gni ap_knh ap_mfk ap_lzn`);
export const VERY = ids(`
  lg_dance lg_magpie lg_leopard lg_pheasant lg_palanquin lg_butterfly
  tp_cks nt_queen kl_ghost ty_top hc_chenghuang hx_smangus miaoli tc_salmon ch_roundhouse nantou yunlin cy_baseball
  cx_sunrise tn_beehive kh_dragon pt_kingboat yi_turtle hl_taroko tt_tatala ph_heart kinmen mt_tern
  fs_spring fs_national fs_newyear
  ap_kyd ap_cmj ap_wot`);

export const RARITIES = [
  { id: 'common', name: '普通' },
  { id: 'rare', name: '稀有' },
  { id: 'very', name: '非常稀有' },
];
const solo = new Set(RARE_SOLO), team = new Set(RARE_TEAM), very = new Set(VERY);
export const rarityOf = (id) => (very.has(id) ? 'very' : solo.has(id) || team.has(id) ? 'rare' : 'common');
export const rarityName = (id) => RARITIES.find((r) => r.id === rarityOf(id)).name;
export const teamOnly = (id) => very.has(id) || team.has(id);

// 遇到各種稀有度的比重（這一批裡沒有那種稀有度時，自動分給其他的）
export const ODDS = { solo: { common: 75, rare: 25, very: 0 }, team: { common: 35, rare: 45, very: 20 } };
// 先抽稀有度，再從那一種裡面隨機挑一隻
export function pickByRarity(pool, inTeam) {
  const w = ODDS[inTeam ? 'team' : 'solo'], tiers = RARITIES.map((r) => r.id).filter((r) => w[r] && pool.some((st) => rarityOf(st.id) === r));
  let x = Math.random() * tiers.reduce((a, r) => a + w[r], 0);
  const tier = tiers.find((r) => (x -= w[r]) < 0) || tiers[tiers.length - 1];
  const list = pool.filter((st) => rarityOf(st.id) === tier);
  return list[Math.floor(Math.random() * list.length)];
}

/* ---------- 平常探索的隊伍：存在這支手機，退出遊戲、改成單人探索或過 12 小時就解散 ---------- */
const PARTY_KEY = 'mitu-party', PARTY_MS = 12 * 3600e3;
export function startParty(members) {
  try { localStorage.setItem(PARTY_KEY, JSON.stringify({ t: Date.now(), team: members.map((m) => ({ name: String(m.name).slice(0, 8), age: m.age })) })); return true; } catch (e) { return false; }
}
export function endParty() { try { localStorage.removeItem(PARTY_KEY); } catch (e) {} }
export function partyNow() {
  try {
    const p = JSON.parse(localStorage.getItem(PARTY_KEY) || 'null');
    return p && Array.isArray(p.team) && p.team.length > 1 && Date.now() - p.t < PARTY_MS ? p.team : [];
  } catch (e) { return []; }
}
