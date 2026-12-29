/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務怎麼從官方古蹟資料變成關卡：分類、把答案遮起來、寫三種線索。產生全台路線（scripts/build-quest-routes.mjs）和後台的「AI 排路線」示範（js/admin-routes.js）共用
  - 線索、故事只用文化資產局的官方介紹改寫和算出來的方向距離，不自己編內容；每站附出處
*/
import { kindOf } from './poi3d.js';
import { distM, dirName } from './quests.js';

export const COUNTY = [['taipei', '台北市', '臺北市'], ['newtaipei', '新北市', '新北市'], ['keelung', '基隆市', '基隆市'], ['taoyuan', '桃園市', '桃園市'], ['hsinchuc', '新竹市', '新竹市'], ['hsinchux', '新竹縣', '新竹縣'], ['miaoli', '苗栗縣', '苗栗縣'], ['taichung', '台中市', '臺中市'], ['changhua', '彰化縣', '彰化縣'], ['nantou', '南投縣', '南投縣'], ['yunlin', '雲林縣', '雲林縣'],
  ['chiayic', '嘉義市', '嘉義市'], ['chiayix', '嘉義縣', '嘉義縣'], ['tainan', '台南市', '臺南市'], ['kaohsiung', '高雄市', '高雄市'], ['pingtung', '屏東縣', '屏東縣'], ['yilan', '宜蘭縣', '宜蘭縣'], ['hualien', '花蓮縣', '花蓮縣'], ['taitung', '台東縣', '臺東縣'], ['penghu', '澎湖縣', '澎湖縣'], ['kinmen', '金門縣', '金門縣'], ['matsu', '連江縣', '連江縣']];
export const KIND = { // 名詞、給小孩的說法、路線主題
  temple: ['一座廟', '以前的人會來這裡拜拜，求平安。', '廟宇巡禮'], hall: ['一間祠堂或書院', '以前的人在這裡祭拜祖先，或是讀書。', '宗祠書院散步'], courtyard: ['一棟老房子', '很久以前有一家人住在這裡。', '古厝尋訪'], japanese: ['一棟日式老房子', '日本時代的人住過的房子。', '日式老屋散步'], mansion: ['一棟老洋樓', '以前的人在這裡上班辦事。', '洋樓散步'],
  shophouse: ['一間老街屋', '以前這裡是做生意的店。', '老街屋散步'], church: ['一間教堂', '大家會來這裡唱歌、禱告。', '教堂散步'], station: ['一個和火車有關的地方', '以前的人在這裡搭火車。', '鐵道散步'], gate: ['一座牌坊', '這是用石頭做的大門，用來紀念好人好事。', '牌坊散步'], fort: ['一個以前用來防守的地方', '以前的士兵在這裡保護大家。', '城門砲台探險'], school: ['一間老學校', '以前的小朋友在這裡上課。', '老校舍散步'],
  factory: ['一個老工廠或倉庫', '以前的人在這裡工作、做東西。', '產業遺跡散步'], museum: ['一棟老建築', '裡面收藏了以前的故事。', '老建築散步'], theater: ['一間老戲院或禮堂', '以前的人在這裡看表演。', '老戲院散步'], bridge: ['一座老橋', '以前的人從這裡走過去。', '老橋散步'], lighthouse: ['一座燈塔', '晚上會發光，幫船找到路。', '燈塔散步'], monument: ['一座石碑', '石頭上刻了字，記下以前的事。', '古蹟散步'],
};
export const tidy = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').replace(/&\w+;/g, '');
export const cut = (s, n) => { if (s.length <= n) return s; const t = s.slice(0, n), i = Math.max(t.lastIndexOf('。'), t.lastIndexOf('；')); return i > n * 0.4 ? t.slice(0, i + 1).replace(/；$/, '。') : `${t.replace(/[，、「（]?[^，、。；]*$/, '')}…`; };
export const short = (n) => n.replace(/[(（〈].*$/, '').replace(/^(原|舊|前)(?=.{4})/, '');
export function mask(text, name) { // 把答案遮起來；還看得出來就不用這段
  let t = text;
  for (const n of [name, short(name)].flatMap((x) => [x, x.replaceAll('臺', '台'), x.replaceAll('台', '臺')])) if (n.length > 1) t = t.replaceAll(`「${n}」`, '這裡').replaceAll(`『${n}』`, '這裡').replaceAll(n, '這裡');
  const core = short(name);
  for (let i = 0; i + 3 <= core.length; i++) if (t.includes(core.slice(i, i + 3)) && !/^(臺|台|基|桃|新|苗|彰|南|雲|嘉|高|屏|宜|花|澎|金|連)/.test(core.slice(i, i + 3))) return '';
  return t.replace(/^這裡，?/, '這裡').replace(/(這裡){2,}/g, '這裡');
}
export const place = (a) => tidy(a).replace(/[(（].*$/, '').replace(/\d+(之\d+)?(號|鄰|巷|弄|樓).*$/, '').replace(/^.{2}[市縣]/, '');
// 可以當關卡的古蹟
export const usable = (items) => items.map((x) => ({ ...x, at: [x.lng, x.lat], d: tidy(x.d), kind: kindOf({ n: x.n, k: 'heritage', t: `${x.c}・${x.t}` }) }))
  .filter((x) => /^https:\/\/data\.boch\.gov\.tw\//.test(x.img) && KIND[x.kind] && x.d.length >= 55 && x.a && !/墓|遺址|舊址|拆除|防空|水圳|管線|宿舍群/.test(x.n) && !/自縊|自殺|自盡|上吊|槍決|處決|處死|斬首|屠殺|姦|妓|酒家|虐|刑求|絞刑/.test(x.d) && short(x.n).length >= 3 && short(x.n).length <= 16)
  .map((x) => { const parts = x.d.match(/[^。]+。?/g) || [], m = mask(cut(parts.slice(0, 3).join(''), 95), x.n); return { ...x, clue: m.length >= 24 ? m : '' }; }).filter((x) => x.clue);
// 一串地點 → 每一站的標題、線索、故事、出處
export const round = (p) => p.map((v) => +v.toFixed(5));
export const makeStops = (r, town) => r.map((x, n) => {
      const [noun, kid] = KIND[x.kind], p = r[n - 1], d = p && distM(p.at, x.at), dir = p && dirName(p.at, x.at), m = d && Math.round(d / 10) * 10;
      return { n: n + 1, name: short(x.n), at: round(x.at), area: place(x.a) || town, title: `找${noun}`, img: x.img, ...(n === r.length - 1 ? { meet: true } : {}),
        clues: { memory: { t: x.clue, kid: `我們要找${noun}。${kid}` },
          nav: p ? { t: `從「${short(p.n)}」往${dir}走，直線大約 ${m} 公尺。`, kid: `請大人帶你往${dir}邊走，大約要走 ${Math.max(1, Math.round((d * 1.3) / 60))} 分鐘。` } : { t: `起點在${place(x.a) || town}一帶。`, kid: `請大人帶你走到${place(x.a) || town}附近。` },
          observe: { t: `找${noun}。站到和照片一樣的角度，對照屋頂、門和窗的線條。`, kid: `看看照片，找到一樣的地方，把它拍下來！` } },
        near: `答案是「${short(x.n)}」，在${tidy(x.a).replace(/^.{2}[市縣]/, '')}。`, story: cut(x.d, 190), src: [{ n: `國家文化資產網・${short(x.n)}`, u: x.url.replace(/^http:/, 'https:') }] };
});
