/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 獅仔的家（企劃書「迷路的守護獅」）
  台灣的廟口、村口、門楣本來就有獅子守護。故事沒人聽，地方起了霧，牠們忘了自己的家；玩家聽完一個地方的故事、答對題，獅仔才想起來。
  獅仔 ID: 地點名稱裡出現這些字，就是牠的家（只比對同一個縣市的地點），答對那裡的題目會先遇到牠。
  沒列在這裡的獅仔，家是整個縣市，在當地任何地方答對都可能遇到。
*/
const HOME = {
  taipei: /101$|小籠包/, tp_dome: /大巨蛋/, tp_cks: /中正紀念堂/, tp_dadao: /大稻埕|迪化/, tp_ximen: /西門/, tp_elephant: /象山/, tp_maokong: /貓空|木柵/, tp_zoo: /動物園/,
  newtaipei: /平溪|十分|菁桐/, nt_queen: /野柳/, nt_tamsui: /淡水/, nt_jiufen: /九份/, nt_sanxia: /三峽/, nt_sandiao: /三貂角/, nt_fugui: /富貴角/, nt_soymilk: /永和|豆漿/, nt_yingge: /鶯歌/,
  kl_ice: /廟口|奠濟宮/, kl_tempura: /廟口|奠濟宮/, kl_zhengbin: /正濱/, kl_heping: /和平島/,
  ty_tofu: /大溪/, ty_top: /大溪/, ty_pond: /埤|塘/, ty_shimen: /石門水庫/, ty_peach: /拉拉山|角板山/, ty_peanut: /龍潭/, ty_migan: /忠貞/, ty_lotus: /觀音|蓮/,
  hsinchuc: /貢丸|米粉/, hc_hall: /州廳|市政府/, hc_waterpie: /竹塹/, hc_chenghuang: /城隍/, hc_glass: /玻璃/, hc_kite: /南寮/, hc_crab: /香山/, hc_gate: /迎曦門|東門/, hc_hippo: /動物園/,
  hsinchux: /客家|桐花/, hx_persimmon: /新埔/, hx_neiwan: /內灣/, hx_leicha: /北埔/, hx_beauty: /峨眉|茶/, hx_smangus: /司馬庫斯/, hx_yimin: /義民/, hx_grassjelly: /關西|仙草/,
  ml_strawberry: /大湖|草莓/, ml_hakka: /客家/, ml_wood: /三義|木雕/, ml_bridge: /斷橋|魚藤坪/, ml_station: /勝興/, ml_mazu: /白沙屯|拱天宮/, ml_rush: /苑裡|藺草/, ml_tung: /桐/,
  tc_suncake: /太陽堂|太陽餅/, tc_expo: /會展中心/, tc_opera: /歌劇院/, tc_gaomei: /高美/, tc_rainbow: /彩虹眷村/, tc_taro: /大甲/, tc_salmon: /武陵/,
  changhua: /大佛|八卦山/, ch_bawan: /肉圓/, ch_roundhouse: /扇形車庫/, ch_lantern: /鹿港/, ch_garden: /田尾/, ch_wanggong: /王功/, ch_grape: /溪湖/,
  nantou: /玉山|黑熊/, nu_sunmoon: /日月潭/, nu_deer: /邵|伊達邵/, nu_shaoxing: /埔里/, nu_bamboo: /竹山/, nu_jiji: /集集/, nu_sheep: /清境/, nu_plum: /信義/, nu_dongding: /鹿谷|凍頂/,
  yunlin: /布袋戲/, yl_pomelo: /斗六/, yl_soysauce: /西螺|醬油/, yl_bridge: /西螺大橋/, yl_coffee: /古坑/, yl_beigang: /北港|朝天宮/, yl_peanut: /北港/, yl_towel: /虎尾|毛巾/,
  chiayic: /火雞肉飯/, cy_tower: /射日塔/, cy_baseball: /棒球/, cy_hinoki: /檜意/, cy_railway: /北門驛/, cy_fountain: /噴水/,
  chiayix: /阿里山/, cx_sunrise: /阿里山/, cx_oyster: /東石/, cx_salt: /布袋/, cx_bento: /奮起湖/, cx_pineapple: /民雄|鳳梨/, cx_museum: /故宮/, cx_tropic: /北回歸線/,
  tainan: /安平/, tn_beefsoup: /牛肉/, tn_milkfish: /虱目魚/, tn_beehive: /鹽水/, tn_chihkan: /赤[崁嵌]/, tn_saltmount: /七股鹽/, tn_mango: /玉井|芒果/, tn_spoonbill: /黑面琵鷺/, tn_danzai: /擔仔麵/,
  kh_dragon: /蓮池潭|左營/, kh_umbrella: /美濃/, kh_banana: /旗山/, kh_ferry: /旗津/, kh_tram: /輕軌/, kh_bean: /岡山|豆瓣/, kh_weiwuying: /衛武/,
  pt_eluanbi: /鵝鑾鼻/, pt_tuna: /東港/, pt_kingboat: /東港|東隆宮/, pt_knuckle: /萬巒|豬腳/, pt_onion: /恆春/, pt_turtle: /琉球/, pt_waxapple: /林邊/, pt_cacao: /可可|屏東市/,
  yilan: /三星|蔥/, yi_turtle: /龜山島/, yi_museum: /蘭陽博物館/, yi_hotspring: /礁溪/, yi_kumquat: /金棗/, yi_grab: /頭城/, yi_bongbong: /太平山/,
  hualien: /原住民/, hl_taroko: /太魯閣/, hl_mochi: /麻糬/, hl_sunfish: /曼波/, hl_qixingtan: /七星潭/, hl_milk: /瑞穗/, hl_daylily: /赤科山|六十石山|金針/,
  taitung: /熱氣球|鹿野/, tt_rice: /池上/, tt_sanxiantai: /三仙台/, tt_tatala: /蘭嶼/, tt_flyingfish: /蘭嶼|飛魚/, tt_sika: /綠島|梅花鹿/,
  penghu: /仙人掌|天人菊/, ph_heart: /雙心石滬/, ph_basalt: /玄武岩/, ph_sugarcake: /黑糖糕/, ph_bridge: /跨海大橋/, ph_aragonite: /文石/,
  km_gongtang: /貢糖/, km_kaoliang: /酒廠|高[粱梁]/, km_yanglou: /洋樓/, km_tunnel: /坑道/, kinmen: /風獅爺/,
  matsu: /藍眼淚/, mt_stone: /芹壁/, mt_wine: /酒廠/, mt_dongyong: /東湧/, mt_mazu: /媽祖/,
};
export const isHome = (lionId, placeName) => !!HOME[lionId]?.test(placeName || '');
