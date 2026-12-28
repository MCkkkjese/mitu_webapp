var e=e=>e.trim().split(/\s+/),t=e(`
  st_garbage st_claw st_grille st_typhoon
  tp_zoo tp_dadao nt_jiufen nt_tamsui kl_zhengbin ty_pond ty_shimen hc_gate hc_glass hx_neiwan ml_bridge ml_station
  tc_opera tc_gaomei ch_lantern nu_sunmoon nu_jiji yl_bridge cy_tower cx_tropic tn_chihkan tn_saltmount
  kh_ferry kh_tram pt_eluanbi pt_tuna yi_museum yi_hotspring hl_qixingtan hl_daylily tt_sanxiantai tt_rice
  ph_bridge km_yanglou mt_stone
  fs_qingming fs_dragon fs_moon fs_dongzhi fs_xmas
  ap_tsa ap_tpe ap_rmq ap_tnn ap_khh ap_hun ap_mzg`),n=e(`
  st_chip st_santaizi st_weave st_banquet
  tp_dome tp_elephant nt_sandiao nt_fugui kl_heping ty_peach ty_lotus hc_hall hc_crab hx_yimin ml_mazu ml_wood
  tc_rainbow tc_expo ch_wanggong nu_deer nu_sheep yl_beigang cy_hinoki cx_museum tn_spoonbill tn_mango
  kh_umbrella kh_weiwuying pt_turtle pt_cacao yi_grab yi_bongbong hl_whale hl_sunfish tt_sika tt_flyingfish
  ph_basalt km_tunnel mt_mazu
  fs_lantern fs_qixi fs_ghost fs_chongyang fs_weiya
  ap_cyi ap_hcn ap_ttt ap_gni ap_knh ap_mfk ap_lzn`),r=e(`
  lg_dance lg_magpie lg_leopard lg_pheasant lg_palanquin lg_butterfly
  tp_cks nt_queen kl_ghost ty_top hc_chenghuang hx_smangus miaoli tc_salmon ch_roundhouse nantou yunlin cy_baseball
  cx_sunrise tn_beehive kh_dragon pt_kingboat yi_turtle hl_taroko tt_tatala ph_heart kinmen mt_tern
  fs_spring fs_national fs_newyear
  ap_kyd ap_cmj ap_wot`),i=[{id:`common`,name:`普通`},{id:`rare`,name:`稀有`},{id:`very`,name:`非常稀有`}],a=new Set(t),o=new Set(n),s=new Set(r),c=e=>s.has(e)?`very`:a.has(e)||o.has(e)?`rare`:`common`,l={solo:{common:75,rare:25,very:0},team:{common:35,rare:45,very:20}},u=`mitu-party`;function d(e){try{return localStorage.setItem(u,JSON.stringify({t:Date.now(),team:e.map(e=>({name:String(e.name).slice(0,8),age:e.age}))})),!0}catch{return!1}}function f(){try{localStorage.removeItem(u)}catch{}}export{d as a,c as i,i as n,f as r,l as t};