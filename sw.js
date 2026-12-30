/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  ⚠️ 發布提醒：每次推新版到 GitHub Pages，一定要把下面的 VERSION 改掉（例如 +1），
     瀏覽器才會發現有新版本並跳出「更新」畫面。沒改 VERSION = 使用者永遠停在舊版快取。

  MiTu 謎途 — Service Worker
  策略：
    1. 快取優先（cache-first）：開 App 時全部直接從快取讀，瞬間啟動。
    2. 頁面載入後馬上檢查 sw.js 有沒有變（見 js/app.js），有新版就先在背景下載好。
    3. 新版下載完會停在 waiting，等使用者在畫面上點「立即更新」才接手、清掉舊快取、重新整理。
*/

const VERSION = '2026.12.31-2';

// 更新內容：「有新版本」提示會列出比使用者目前版本新的每一筆（新的放最上面）。
// ⚠️ 發新版時在最上面加一筆，version 要和上面的 VERSION 一樣；items 寫使用者看得懂的話，一句一件事。
const CHANGES = [
  { version: '2026.12.31-2', items: [
    '立體地標從 31 個變成 169 個，每個縣市都有 6 到 10 個，全部重新做過，也縮小了一點',
    '歌劇院、龍虎塔、風獅爺重新設計，看得出是哪裡；點地標可以看介紹',
    '地點介紹可以按「看更多」看全文',
    '朗讀不會唸到一半斷掉，可以暫停、繼續念，唸到哪一句會標出來',
    '設定可以選朗讀的聲音：兩位女生、兩位男生，點了先試聽',
  ] },
  { version: '2026.12.31-1', items: [
    '修正閃退：打開時不再一次載入所有分頁，也不會每次重新下載地圖引擎',
    '萬一還是閃退，會自動換成省記憶體模式，繼續剛剛的進度',
    '抽角色換成全螢幕的立體轉盤，停下來翻牌',
    '角色不能交換了，抽到什麼就是什麼',
    '組隊時右上角有房間代碼，不小心退出可以輸入代碼回來；房主退出，隊友也能繼續玩',
  ] },
  { version: '2026.12.30-14', items: [
    '地標任務組隊：角色改用抽的，進遊戲馬上抽，每過一關全隊一起重抽',
    '組隊頁可以調每個角色幾個人（四個人以上）',
    '看完角色說明會縮進上方的「i」，點「i」可以再看，也能和隊友交換角色',
    '解謎師走到之後可以答題，答對了尋寶師才能拍照',
    '進度改成小方塊，一眼看出走到第幾站、現在該誰',
    '進房間先填年齡，暱稱自動帶入',
    '房主沒開定位時變成展示模式，全隊都到房主那裡一起走',
    '遊戲設定只留和遊戲有關的，退出遊戲改成紅字',
  ] },
  { version: '2026.12.30-13', items: [
    '修好組隊出發後只有房主進得去遊戲的問題，現在全隊會一起進去',
    '組隊頁的角色換成大圖卡：引路師是地圖、解謎師是故事書和放大鏡、尋寶師是寶箱',
    '房主換角色不用選單了：點角色卡，再點要給誰',
  ] },
  { version: '2026.12.30-12', items: [
    '謎途 AI 換成金幣的金色，比較柔和，標誌改回小星星；前台和後台都一樣',
  ] },
  { version: '2026.12.30-11', items: [
    '地標任務組隊全新玩法：不再各走各的，大家走同一站，系統幫每個人分角色',
    '引路師：只有你看得到地圖、路線和導航',
    '解謎師：只有你看得到這一站的故事和線索，名字會遮起來讓大家猜',
    '尋寶師：只有你看得到這一站和附近的照片，到了由你拍照過關',
    '兩個人玩，其中一位會兼兩個角色；有人離開，他的角色會交給留下的人',
    '分數是全隊一起的，過關後每個人拿一樣稀有的獅仔',
  ] },
  { version: '2026.12.30-10', items: [
    '交通方式多了「單車」：YouBike 或自己的車都可以，里程和減碳跟走路分開記，不算步數',
    '騎單車時照樣能撿東西；時速超過 25 公里會先暫停，慢下來就繼續',
    '走路模式卻騎得很快時，會提醒你換成單車',
  ] },
  { version: '2026.12.30-9', items: [
    '謎途 AI 換成亮橘色，前台和後台都一樣，在太陽下更好認',
    'AI 會先思考一下，再從按鈕刷一圈光把整個框填滿',
    'AI 推薦：光圈刷到哪裡，店家和地標任務就一個一個跳出來',
  ] },
  { version: '2026.12.30-8', items: [
    'AI 有名字了，叫「謎途 AI」，標誌是一隻鬃毛會發光的獅仔',
    'AI 換成新配色：黑色玻璃，配上藍、珠光白、琥珀色的光。前台、管理員後台、商家後台都一樣',
    '每個 AI 功能打開時都會刷一圈光，整個框變成 AI 的樣子',
    '主頁的 AI 按鈕拿掉誇張的反光，改成乾淨的玻璃',
  ] },
  { version: '2026.12.30-7', items: [
    '歷史戰績分成平常探索、組隊探索、地標任務，點開看每一天，再點開看每一場',
  ] },
  { version: '2026.12.30-6', items: [
    '派獅仔改成每派一次，再走 50 公尺就能再派；按鈕上的圈圈會告訴你還剩多少',
    '舊的遊戲頁網址會直接帶你到主頁',
  ] },
  { version: '2026.12.30-5', items: [
    'AI 換成翡翠綠加金色的發光漸層，和謎途的綠色更搭，也看得出是 AI',
    '活動頁的「AI 幫我整理」、個人頁的「AI 分析今天」：按下去會從按鈕刷一圈光，整張卡變成 AI 的樣子，收起來再刷回去',
  ] },
  { version: '2026.12.30-4', items: [
    'AI 推薦改成先選「找店家」或「找地標任務」，分開推薦',
    '店家種類變成 25 種；也可以直接打字，例如「附近的牛肉麵」「淡水」',
    'AI 按鈕換成漸層的液態玻璃，對話框改成紫金色，和地圖分得更清楚',
    '活動頁按「AI 幫我整理」，整張卡片會變成 AI 的顏色',
    '導航時多一行 AI 提示：這段路大約幾步、消耗幾大卡、省多少碳，點開還有天氣提醒',
    '跳出卡片擋到小人時，小人會自動移到看得到的中間',
    '主頁玩家卡下面多了小小的天氣和溫度',
  ] },
  { version: '2026.12.30-3', items: [
    '照顧獅仔時，左右多了箭頭，不用返回就能換下一隻',
  ] },
  { version: '2026.12.30-2', items: [
    '主頁左下角多了 AI 推薦：選今天想逛什麼，地圖會刷出一圈紫金色的光，只留下適合你的店家和地標任務',
    '活動頁的今日成果可以按「AI 幫我整理」，把今天走的路整理成幾句話',
    '個人頁多了「AI 分析今天」和「AI 照片捏臉」，你的小人也轉過來面對你了',
    '地圖上的公車站牌換成真的位置，點了會說是哪一站；郵局、YouBike 站和路邊的東西也都點得到',
    '菸蒂、保特瓶太遠撿不到時，可以按「帶我去」',
    '修正：市區裡腳邊的 YouBike 站有時候不會出現',
  ] },
  { version: '2026.12.30-1', items: [
    '地標任務的紅色標誌改成浮在建築的屋頂正上方',
    '商家後台分成五頁，多了 AI 對話框和獅仔配件（示範版）',
  ] },
  { version: '2026.12.29-41', items: [
    '新玩家改從 Lv.1 見習偵探開始；已經在玩的人等級不變',
  ] },
  { version: '2026.12.29-40', items: [
    '新玩家第一次進來：送一隻原版小獅仔，牠會帶你把每一頁點過一次，最後再抽一隻新夥伴',
    '想再看一次教學：設定裡的「重看操作教學」',
    '登入時會清楚顯示正在驗證、讀取紀錄、打開地圖，不會再停在登入頁沒反應',
  ] },
  { version: '2026.12.29-39', items: [
    '派獅仔撿東西的範圍變大：200 公尺內的菸蒂、保特瓶和寶物都叼得回來，等級越高跑得越遠',
  ] },
  { version: '2026.12.29-38', items: [
    '圖鑑的獅仔卡片換新背景：普通是米白色，稀有是藍色光暈，非常稀有是紫色放射光加金框',
    '圖鑑裡的獅仔變大，看得更清楚',
  ] },
  { version: '2026.12.29-37', items: [
    '修正：拍照時老照片有時候沒有輪廓線',
  ] },
  { version: '2026.12.29-36', items: [
    '路上會隨機遇見獅仔：沒收集過的會跟著你找家，老朋友會送你點心',
    '路上多了獅仔的點心：雞蛋糕、烤香腸、紅龜粿，走過去就撿得到',
    '撿到東西時，畫面中間會跳出「你撿到了…」的動畫',
    '菸蒂和保特瓶每 1 分 30 秒換一次位置',
  ] },
  { version: '2026.12.29-35', items: [
    '地圖上的立體模型變細緻：邊緣沒有鋸齒，圓的地方更圓，腳下有柔和的影子',
    '菸蒂、保特瓶、寶箱、線索卷軸和 YouBike 重新做過',
  ] },
  { version: '2026.12.29-34', items: [
    '地圖上的廟、店家和 YouBike 站都轉向馬路，不再歪七扭八',
    '建築擋到小人時會變半透明，走開就恢復',
    '路邊多了十種東西：行道樹、機車、小吃攤、公車亭、郵筒、電線桿、廟口燈籠、夾娃娃機…',
  ] },
  { version: '2026.12.29-33', items: [
    '拍照驗證重新做：從對準、拍照到過關都在同一個畫面，老照片和白色輪廓線會疊在鏡頭上',
    '每通過一站都有過關動畫，看得到加了幾分、還剩幾站',
    '積分按鈕改成「看排名」：每個隊友一張卡片，左右滑看名次、分數和會遇到哪種獅仔',
    '點卡片左邊的「第幾站」，就能看整條路線每一站幾分',
    '過關後先看總分和排名，下一頁才是獅仔登場：黑影邊抖邊放大，最後現身',
    '在地圖上接任務，會先讓你選一個人或組隊',
    '修正：切換組隊後按鈕沒有字、從組隊返回後不能一個人玩',
  ] },
  { version: '2026.12.29-32', items: [
    '保特瓶換成手繪水彩圖示',
  ] },
  { version: '2026.12.29-31', items: [
    '地標任務過關時，地圖會刷回原本的顏色，全畫面慶祝',
    '新的結算畫面：總分、誰拿幾分、排名，還有每個人遇到的獅仔',
    '每個人的獅仔先是黑影和問號，抖三下、越變越大才現身；隊友遇到哪一隻也看得到',
    '分數越高，遇到的獅仔越稀有；圖鑑的稀有度也標上顏色',
    '過關要幾分寫在上方卡片最上面：4 站的任務拿到 160 分就過關',
  ] },
  { version: '2026.12.29-30', items: [
    '遊戲中上方的卡片變簡單：第幾站、照片、現在要做什麼，步驟改成箭頭',
    '積分變成一顆按鈕，組隊時點開就看得到隊友',
    '管理員後台：已經登入管理員帳號就直接進去，登入失敗會說清楚原因',
    '看完整條路線，再按一次就回到原本的視角',
  ] },
  { version: '2026.12.29-29', items: [
    '商家後台可以請 AI 寫店家故事、畫三張圖，店家確認後才使用（示範版）',
    '商家後台看得到玩家看到的樣子，還有店在哪些任務路線旁邊',
    '管理員後台多了 AI 排任務路線（示範版）、減碳與獅仔、每一條任務的卡關情況',
  ] },
  { version: '2026.12.29-28', items: [
    '一個人玩不會再跳隊友通知，遊戲裡的電腦隊友拿掉了',
    '「現在要做」看得到總積分，也寫清楚找到這一站加幾分',
    '組隊時多一個「隊友」按鈕：看每個人在路上還是到附近了、找到幾站、拿幾分',
    '按「開始玩」回到地圖就馬上變成尋找的畫面，不用等路線排好',
  ] },
  { version: '2026.12.29-27', items: [
    '選好人數按「開始玩」會直接進地圖，不用再等過場動畫',
    '一開始鏡頭就會在你背後，朝著要走的路',
  ] },
  { version: '2026.12.29-26', items: [
    '走路和導航時，鏡頭會跟在你背後往前看，轉彎也會跟著轉；自己轉過畫面，再走幾步就會轉回來',
    '修好玩過地標任務之後越來越卡、自己重新載入的問題；退出任務也不用再等重新載入',
    '小人走路更順，不會走一下停一下',
    '開始導航時只有地圖變色：從你腳下往外染開，按鈕和卡片不會跟著動',
  ] },
  { version: '2026.12.29-25', items: [
    '開始導航時，地圖刷成淡色的動畫更順：從你身上柔柔地刷開，再慢慢透出要走的路',
  ] },
  { version: '2026.12.29-24', items: [
    '有目標時地圖會刷成淡色，只留你要走的路和沿路的店家，店家照樣可以點',
    '修好沒在玩地標任務，也一直跳出「隊友撿到東西」的問題',
    '導航提示重新設計：大大寫出還有多遠、往哪轉，看得到走了多少和下一個轉彎；拿掉「大字安全」',
    '修好地圖轉了方向之後，店家和 YouBike 站不容易點到的問題',
    '修好沒開定位時，交通按鈕一打開會停在「公車」的問題',
    '點遠一點的店家或景點，會先出現「導航到這裡」；走到了才會叫你拍照解謎',
    '路線改成清楚的實線，走過的會收掉，後面幾站用淡色細線表示',
  ] },
  { version: '2026.12.29-23', items: [
    '交通方式點「走路」就直接切換，按鈕也會寫著你現在是走路、捷運、公車還是開車',
  ] },
  { version: '2026.12.29-22', items: [
    '主角附近 100 公尺的菸蒂、保特瓶、獅仔都看得到，跟著走過去就能撿',
  ] },
  { version: '2026.12.29-21', items: [
    '地圖近看全部變成立體：YouBike 站、菸蒂、保特瓶、寶盒、線索和獅仔都有自己的模型',
    '菸蒂、保特瓶、獅仔只在主角附近出現，要自己走過去',
    '速度太快會變成黑白地圖並暫停，請你選是在搭捷運、公車，還是開車',
    '新增「開車」模式：可以看地圖，但不會有獎勵；隨時能改回走路',
  ] },
  { version: '2026.12.29-20', items: [
    '「交通」改成按鈕上方的小對話框，不會蓋住整張地圖',
    '捷運可以按「進站」「出站」了：會顯示離你最近的車站，再和官方的行車時間比對，對得上才算減碳',
    '展示模式只留給沒開定位的人：打開定位權限，就會自動換成真的玩',
  ] },
  { version: '2026.12.29-19', items: [
    '獅仔裝備新增 3 款手繪配件：平安香火袋、茄芷袋斜背包、復古小相機，兌換後可在獅仔的家實際穿戴',
  ] },
  { version: '2026.12.29-18', items: [
    '上方的提示更醒目：撿到東西時，金色卡片會從上面彈下來發亮',
    '提示右邊多了叉叉，不想看按一下就收掉，往上滑也可以',
  ] },
  { version: '2026.12.29-17', items: [
    '修好從設定進管理員後台會變成空白的問題',
  ] },
  { version: '2026.12.29-16', items: [
    '路上除了菸蒂，還可以撿保特瓶',
    '新增金幣：菸蒂到兌換所換金幣，金幣買獅仔的點心和裝備',
    '賽鴿場可以升級了：回收保特瓶就能升，等級越高，獅仔長得越快',
    '主頁右下角多了「交通」：搭捷運、公車也算減碳。捷運看進出站的位置，公車在車上拍一張車內照片',
    '減碳改用環境部和台北捷運的數字重新計算，所以以前的總數會變小；獅仔的健康和減碳任務也跟著調整',
    '走路時的提示改在最上面的卡片亮一下，不再擋住地圖',
    '地圖更清楚：普通的房子是平面，店家、廟、YouBike 站和地標立起來',
  ] },
  { version: '2026.12.29-15', items: [
    '獅仔點心（雞蛋糕、烤香腸、紅龜粿）與獅仔裝備（平安鈴鐺、花布領巾、廟會披風）的介面圖示全面換成手繪水彩風格',
  ] },
  { version: '2026.12.29-14', items: [
    '點地圖上的「地標任務」會跳出接任務的視窗：看得到難度、關卡和獎勵，在起點附近按一下就出發',
    '迷霧回來了，縮小地圖就看得到',
    '地圖一打開拉遠很多，角度也比較舒服',
  ] },
  { version: '2026.12.29-13', items: [
    '地標任務有了專屬標誌：地圖上紅色、寫著「地標」的就是，活動頁和選模式也用同一個',
    '地圖先不顯示迷霧，畫面更清楚',
  ] },
  { version: '2026.12.29-12', items: [
    '地圖一打開拉遠了一點，看得到更多街道',
    '主頁的卡片和按鈕縮小，留更多空間給地圖',
    '主角身邊不再擠滿小鳥，寶盒、菸蒂、店名和 YouBike 也只留附近的，畫面清爽很多',
  ] },
  { version: '2026.12.29-11', items: [
    '遊戲中上方卡片直接告訴你「現在要做什麼」：往哪走、走多遠、到了要拍什麼，走到附近會提醒你拍照',
    '帶我去、看線索、整條路線、找不到，四顆按鈕都放在外面；設定移到右邊直排',
    '遊戲中按右下角「任務」，看得到主線走到哪、支線有哪些店、現在這一步要做什麼',
    '活動頁新增「地標任務」總覽，全台灣的任務由近到遠排好，挑一條就能玩',
    '地圖一打開更像走在路上，開始每一站時鏡頭會自動面向下一站',
    '小鳥變少，擠在一起的標記也收起來，地圖更乾淨',
  ] },
  { version: '2026.12.29-10', items: [
    '獅仔有家了：住在頂樓的鴿舍，點一隻就能照顧。吃飽、健康、裝備三條都滿才升級，你走路省下的碳會讓牠們更健康',
    '新增兌換所：用撿到的菸蒂換點心、鈴鐺、領巾和披風；背包改成方格，圖鑑改成看得到所有能收集的東西',
    '地標任務直接在主頁地圖上玩：上方是下一站的照片和線索，地圖畫出整條路線，找不到可以跳過，也能隨時退出',
    '沿途店家變成支線任務，三間都認識就送紅龜粿',
    '路邊多了九千多間在地小店，芥末黃的招牌就是；拍照、答一題就有獎勵',
    '選玩法的頁面改版，看得到會遇到哪些獅仔；選組隊會直接出現 QR Code',
    '修好明明登入了，組隊時卻要你再登入一次的問題',
    '開場動畫更順、小鳥會跟著地圖放大縮小、每支手機看到的比例都一樣，頁面也不會再左右滑動',
  ] },
  { version: '2026.12.29-9', items: [
    '全台灣都有地標任務了：21 個縣市五十多條範例路線，赤崁樓附近就有 4 條，一個人或約朋友都能玩',
    '地圖上看到磚紅色的大標就是地標任務，點了就能開始；主頁的「任務」按鈕會列出離你最近的',
    '按「開始」先選開始遊戲或加入遊戲，加入遊戲會直接打開掃描，也可以改成輸入代碼',
    '一打開地圖沒有迷霧，縮小地圖才會出現；霧裡到處都有麻雀和鴿子在飛',
    '地圖上的景點、文化、店家和 YouBike 都換成立體模型的圖示，一看就知道是什麼',
    '主頁上方的卡片變大：左邊是今天的步數、公里和省下的碳，右邊是獅仔、解謎、蓋章、菸蒂；按鈕也都放大了一點',
  ] },
  { version: '2026.12.29-8', items: [
    '手機通知開放了：到「活動 → 通知」按開啟，App 關著也收得到（iPhone 要先加到主畫面）',
    '地圖的資料來源文字移到導覽列下面，不再擋住地圖',
  ] },
  { version: '2026.12.29-7', items: [
    '平常探索全新玩法：地圖上方會出現「下一站」，照著照片找到附近的古蹟，拍照過關再往下走',
    '拍照時照片半透明疊在鏡頭上，畫面會告訴你輪廓對準了沒，對上才過關',
    '找不到可以放棄一站，但後面的路會變遠，也不會先告訴你地名',
    '組隊連線：開房間就有 QR Code 和 6 碼代碼，朋友加入後自己選角色，房主也能幫忙改；一個人拍到，全隊一起過關',
    '「開始」分成開始遊戲和加入遊戲；一個人和組隊各能遇到哪些獅仔寫清楚了',
    '個人頁大改版：你和獅仔會走在今天的路線地圖上，並分成個人、歷史戰績、收藏三頁',
    '設定頁左上角加了回上一頁',
  ] },
  { version: '2026.12.29-6', items: [
    '地圖預設變成立體，廟、三合院、老街、車站、公園等景點都有自己的立體模型，共 31 種',
    '新增 9 個特色地標：中正紀念堂、圓山大飯店、故宮、總統府、美麗華摩天輪、高雄 85 大樓、衛武營、佛陀紀念館、高美濕地',
    '地圖操作更直覺：兩指開合縮放，兩指上下調高低，單指左右轉方向',
    '獅仔、背包按鈕變大，移到右下角；環視、定位移到右上角',
    '會閃的光點換成飛過天空的麻雀和鴿子，畫面更順',
    '今日成果加上圖示和省下的碳排；每個今日任務都能「去地圖解」，地圖上方會提示你在解哪一個',
    '全台灣和 22 個縣市都有範例活動，會顯示你所在縣市的',
    '今天走的路線移到個人頁，可以打開地圖看',
  ] },
  { version: '2026.12.29-5', items: [
    '主頁右側的「獅仔」「背包」按鈕加上文字，角標數字也置中了',
  ] },
  { version: '2026.12.29-4', items: [
    '導覽列的「任務」改成「活動」，裡面分成任務、活動、通知三頁',
    '今日成果：步數、派獅仔收集、撿菸蒂、解謎數量，還有今天走的路線，點一下可以看地圖',
    '官方活動：和全台灣、或同一個縣市的玩家一起累積步數、撿菸蒂、蓋章',
    '通知：新活動、每日提醒和總結、好友超越你、好友達成成就，有新的會亮紅點，設定頁可以關',
    '好友連線了：掃新的條碼加好友，就看得到彼此的每週步數、獅仔和動態（兩個人都要登入並更新）',
    '好友資料可以解除好友；設定頁可以關掉「讓好友看到我的動態」',
  ] },
  { version: '2026.12.29-3', items: [
    '主頁地圖可以環視：單指左右拖轉方向，上下拖調高低，往下拖到底就像站在街上看',
    '壓低視角時看得到天空、地平線和遠方的迷霧，選「立體」地圖更有感覺',
    '右側新增「環視／移動」鈕，想拖動地圖看別的地方就按一下',
  ] },
  { version: '2026.12.29-2', items: [
    '好友頁全新改版：上面分成「好友」和「好友動態」兩頁',
    '本週低碳排行：看得到步數、走了幾公里、省下多少碳排，每週一重新開始',
    '好友變成可以左右滑的資訊卡：好友站中間，最稀有的幾隻獅仔圍在身邊；點「顯示所有好友」可以搜尋',
    '好友動態：完成任務、遇到新獅仔、蓋章時會自動出現，也可以分享自己的成就',
    '加好友的條碼會帶上你的等級和最稀有的獅仔（兩個人都要更新到新版）',
    '修正還沒抓到定位就先點亮台南市',
  ] },
  { version: '2026.12.29-1', items: [
    '獅仔分成普通、稀有、非常稀有，收藏庫可以只看其中一種',
    '新增「組隊探索」：兩個人以上一起走，才遇得到另一半的稀有和非常稀有的獅仔',
    '一個人玩會遇到普通和一半的稀有；已經收集到的獅仔都會留著',
    '新登場 6 隻傳說獅仔：祥獅獻瑞、台灣藍鵲、台灣雲豹、高山帝雉、遶境神轎、紫斑蝶谷',
  ] },
  { version: '2026.12.28-6', items: [
    '新增「我的獅仔」：點右側獅仔按鈕，看現在有哪些獅仔、餵點心讓牠升等，最高 Lv.10',
    '點心有雞蛋糕、烤香腸、紅龜粿：走路、撿老物件、答對題、完成今日任務都會拿到，也能用菸蒂換',
    '獅仔升級會長大，派獅仔也會聞得更遠',
    '新來的獅仔有登場動畫：先從霧裡走出來，再跳到你身邊',
  ] },
  { version: '2026.12.28-5', items: [
    '地圖右側改成「獅仔」和「背包」兩顆按鈕，點開就有派獅仔、集合、背包、圖鑑',
    '新增「集合」：把到處玩的獅仔叫回身邊',
    '獅仔鼻子變靈了：派獅仔也能叼回藏起來的東西（取代探索器）',
    '上方改顯示菸蒂數量；任務統一從下方導覽列進入，還沒做完會亮小點',
  ] },
  { version: '2026.12.28-4', items: [
    '地圖多了「立體」模式：點右上角的圖層按鈕，可以在平面和立體之間切換',
    '立體模式的樓房會站起來，22 個縣市各有一個地標，遠遠就能從霧裡看到',
  ] },
  { version: '2026.12.28-3', items: [
    '獅仔有了身世：牠們是忘了家的守護獅。聽完一個地方的故事、答對題，獅仔才會從霧裡走出來',
    '在牠的家鄉一定先遇到牠：到蘭陽博物館答對題，走出來的就是蘭陽博物館獅',
    '路上的獅仔圖示改成腳印，會帶你去最近一個還沒聽過故事的地方',
    '解完地標任務，也會有一隻獅仔跟你回家',
    '設定頁多了「店家」欄位：可以登入商家後台、申請成為合作店家、查看審核進度',
  ] },
  { version: '2026.12.28-1', items: [
    '開始遊戲分成兩種玩法：「平常探索」一個人也能玩；「地標任務」和家人朋友組隊解謎',
    '地標任務「埤塘暗號」四關全部可以玩：每個人看到的線索不一樣，找到地方後拍照過關，拿碎片、聽故事',
    '卡關可以看三級提示：方向 −10、範圍 −20、近乎答案 −40',
    '全員會合後拼碎片、解最終謎題，結算總分、星等、低碳里程和少排的碳，再讀完整的在地故事，每句都有出處',
    '人不在現場，也能用示範模式先走一遍',
    '點開地圖上的古蹟、老店和景點，可以聽故事、答題拿線索卡、蓋紀念章',
    '拍照時，老照片會半透明疊在鏡頭上，對準同一個角度再拍',
    '拍照驗證會真的檢查：現場剛拍的、離地點 100 公尺內、畫面清楚；沒過可以重拍',
    '30 張國家文化記憶庫的老照片放進拍照畫面，附年代、出處和授權，可以拖移、縮放、調透明度',
    '抓到獅仔時，牠會介紹自己代表的地方，246 隻都有，可以聽也可以看；收藏庫點獅仔也能再聽一次',
    '抵達新縣市的獅仔圖示和紀念章變清楚了',
  ] },
  { version: '2026.12.27-4', items: [
    '獅仔大爆發：從 28 款變成 246 款！22 個縣市各有 8～10 隻限定獅仔，九份、大稻埕、高美濕地、阿里山日出、蘭嶼拼板舟…走到當地就有機會遇見',
    '節日限定獅仔登場：春節、元宵、清明、端午、七夕、中元、中秋、國慶、重陽、冬至、耶誕、跨年、尾牙，只在節日期間出沒，全台灣都遇得到',
    '機場限定獅仔登場：全台 17 座機場各一隻，從松山、桃園、清泉崗、台南、小港到綠島、蘭嶼、七美、望安都有',
    '全台灣街上多了 20 隻新夥伴：加油站、鹹酥雞、機車待轉、半導體、電鍋、鐵花窗、鐵皮加蓋、電音三太子…隨時都可能碰到',
    '原本的 28 款也全部重新手刻，已收集的獅仔都還在',
    '獅仔收藏庫可以選縣市、節日、機場，看各收集了幾隻、什麼時候會出沒；跟著你走的會是最新抓到的 12 隻',
    '縣市判斷更準：在九份不會再被當成基隆，在阿里山不會再被當成南投',
  ] },
  { version: '2026.12.27-3', items: [
    '修正 iPhone 主頁最下面多一塊空白，地圖會鋪滿到螢幕最底',
    '開場動畫時先把任務、好友、個人和玻璃導覽列準備好，第一次點就順（開場可能多幾秒，點一下可跳過）',
  ] },
  { version: '2026.12.27-2', items: [
    '滑動地圖順很多：雲霧、3D 小人和玻璃按鍵的畫法全部改輕',
    '任務、好友、個人在背景先載好，點了馬上出現，而且每次切過去都是最新數字',
    '切到其他分頁時地圖會暫停，比較不耗電、不發燙',
  ] },
  { version: '2026.12.27-1', items: [
    '正式版網址換成最新的探險風版本，所有開發內容合併成同一版',
  ] },
  { version: '2026.12.14-2', items: [
    '探索道具（雷達充能器、雙倍經驗香氛、幸運探險羅盤、線索放大鏡）與紀念章徽章全面換上真正手繪鉛筆淡彩透明插畫！',
  ] },
  { version: '2026.12.14-1', items: [
    '底部導覽列改為 iOS 26 橫向 1+4 液態玻璃分離設計：左側為獨立圓形「開始／拍照」鈕（62px），右側為自適應手機寬度的 4 分頁滑動條（地圖／任務／好友／個人），滑動完全不被阻擋且釋放更多地圖可視空間',
  ] },
  { version: '2026.12.12-29', items: [
    '把地圖上的 YouBike 實心圓點換成專屬腳踏車圖示徽章（綠／金／灰依可借數量自動變色）。',
  ] },
  { version: '2026.12.12-28', items: [
    '恢復「仙境雲海」迷霧版本（柔霧紗底層＋6 款羽化水彩流雲＋腳步撥霧淡金微光粒子）。',
  ] },
  { version: '2026.12.12-27', items: [
    '全面重設 5 款地圖圖層風格（經典繪本／荒野草原／幽秘森林／沙漠風／台灣風）：取消隱藏建築與擋路 3D 雜物，改為低飽和高級水彩紙紋與協調色票，每個風格都清爽耐看。',
  ] },
  { version: '2026.12.12-26', items: [
    '重寫迷霧引擎為 5 階 FBM 體積雲霧：全縮放比例皆呈現自然連綿厚雲霧（無怪異圓點或 emoji），並以柔邊多瓣羽化撥開探索區',
    '全面重製 Three.js 真實 3D 地景建模：幽秘森林長出有機多層松柏與闊葉 3D 巨樹（隱藏建築只留道路）、沙漠風改為真正四面三角錐大金字塔（含金頂）＋3D 仙人掌＋3D 動態滾草球、荒野雜草隱藏建築鋪滿精緻暗色草地與 3D 灌木、台灣風改為真實 3D 珍奶、3D 塗鴉變電箱、紅椅、三角錐與街邊垃圾',
  ] },
  { version: '2026.12.12-24', items: [
    '引入「遊戲」分支的繪本遊戲配色（鼠尾草綠、奶油白、珊瑚紅主色、深棕線條、天空藍綠底圖），同時加入「設定 → 外觀配色」與地圖右上角「圖層風格」選單中供自由切換',
  ] },
  { version: '2026.12.12-23', items: [
    '重構迷霧系統：改為大量「釘在地圖世界座標上的立體雲朵」，隨地圖移動並依探索距離自然撥開退散，不再於畫面正中硬挖圓洞',
    '升級 5 款地圖風格：金字塔風改名「沙漠風」（加大型 3D 階梯金字塔＋仙人掌＋動態滾草球）、新增「台灣風」（地上珍珠奶茶、紙團鋁罐菸蒂垃圾與彩色街頭塗鴉）、「荒野雜草」改滿版覆蓋全部草叢、「幽秘森林」加入大量 3D 立體巨大樹叢',
  ] },
  { version: '2026.12.12-22', items: [
    '地圖右上角新增 Google Maps 風格「圖層切換」按鈕，支援即時切換 4 種地圖風格（經典繪本、荒野雜草、幽秘森林、金字塔風）並自動記住偏好',
  ] },
  { version: '2026.12.12-21', items: [
    '「開始／拍照」按鈕改為皮克敏風格適中圓形（72px），視覺更俐落直覺',
    '修復導覽列滑動切換後閃出全綠反白的問題（改為純白透光選中層）並加上 touch-none 讓手機端滑動更跟手順暢',
    '強化主頁迷霧地圖為厚實立體飄動雲層，新增「迷霧覆蓋中・移動腳步撥開雲霧」提示膠囊，並於地圖地面加上解謎風格凌亂深色雜草紋理',
  ] },
  { version: '2026.12.12-20', items: [
    '修復個人頁「基本資料」輸入框在手機版超出卡片寬度的跑版問題。',
  ] },
  { version: '2026.12.12-19', items: [
    '背包「老物件」全面換上 12 款手繪透明插畫（彈珠汽水瓶、鐵皮糖果罐、老火車票、花磚碎片等），探索道具與紀念章冊也換成手繪繪本圖示，移除系統 emoji。',
  ] },
  { version: '2026.12.12-18', items: [
    '將「開始遊戲」（遊戲中自動切換為「拍照驗證」）放大獨立移至底部導覽列正上方中間，作為最醒目的主要遊戲按鈕',
    '底部導覽列精簡為單一 4 分頁（地圖／任務／好友／個人）Liquid Glass 滑動條，四顆按鈕共用同一顆流動玻璃透鏡，切換更連續順暢',
  ] },
  { version: '2026.12.12-17', items: [
    '升級為常駐底部導覽列＋無刷新分頁切換架構：切換「地圖／任務／好友／個人」不再重新載入整個網頁，Liquid Glass 導覽列常駐滑順切換、地圖與已開啟的分頁秒開不卡頓',
  ] },
  { version: '2026.12.12-16', items: [
    '修正 Liquid Glass 紫色色散與白邊問題：關閉 rimShine 描邊、降低 dispersion／mirror／inner 還原純淨透明玻璃質感',
    '修正導覽列與側邊欄跳動層級：外框玻璃改為沉穩不亂跳（僅極微幅回饋），滑鼠／手指移過或切換時只有內層分頁透鏡與對應按鈕彈性跳動',
  ] },
  { version: '2026.12.12-15', items: [
    '全面將所有 Liquid Glass 元件（包含底部主導覽列、主頁玩家資料卡、右側與底部動作列、按鈕與卡片）升級為極致厚玻璃折射（bezel）、高透明、強反射／焦散／環境鏡射，並啟用即時折射（live）、互動液態膨脹（swell）與彈性浮動動感',
  ] },
  { version: '2026.12.12-14', items: [
    '簡化登入頁為單一俐落卡片：頂部直接切換「玩家／店家」、預設顯示登入畫面（Google 登入＋Email 登入），下方提供「還沒註冊嗎？歡迎註冊」一鍵切換至註冊',
  ] },
  { version: '2026.12.12-13', items: [
    '預設外觀恢復為原版「經典繪本探險風」（非漸變）',
    '移除 Liquid Glass 描邊框線，改為加厚光學玻璃折射（refraction / bendDepth / magnify）並加強鏡面反射（light），靜止時如厚實玻璃、互動時呈現流動感',
  ] },
  { version: '2026.12.12-12', items: [
    '背景改為俐落純白，所有卡片、按鈕、導覽列與彈出面板改採「京都抹茶漸層」配色',
    '大幅強化 Liquid Glass 靜止狀態光學效果（降低遮罩不透明度、開啟常駐邊緣高光、曲面折射與微色散），不用長按也能清楚看出液態玻璃質感',
  ] },
  { version: '2026.12.12-11', items: [
    '重構手機端與主畫面 Web App（PWA）Google 登入流程：透過 Firebase Hosting 同源橋接頁完成 Google 驗證並帶回憑證登入，徹底解決 iPhone／Android 手機端 Google 彈窗受限與跨網域防追蹤封鎖問題',
  ] },
  { version: '2026.12.12-10', items: [
    '移除主頁右側直排的「拍照驗證」按鈕；開始遊戲後，底部導覽列中間的「開始」按鈕會自動變成「拍照驗證」並支援附近可驗證脈動提示',
  ] },
  { version: '2026.12.12-9', items: [
    '全站預設配色切換為「京都抹茶漸變（Kyoto Matcha）」（#F5F3E8 → #C9CFAF → #68734A → #252A18），並於「設定 → 外觀配色」同時保留「香檳金屬漸變」與「經典繪本探險風」供隨時一鍵切換比較',
  ] },
  { version: '2026.12.12-8', items: [
    '新增「探險背包」完整系統：主頁與遊戲列新增背包入口，支援消耗道具（雷達充能器、雙倍經驗香氛、幸運探險羅盤、線索放大鏡、古早味冬瓜茶）、老物件重複鑑定換經驗、台味茄芷袋裝備加成與寶盒掉落，並自動同步至雲端存檔',
    '全站外觀升級為「香檳金屬漸變（Champagne Slate）」漸層配色，並完整保留原始「經典繪本探險風」配色，隨時可在「個人 → 設定 → 外觀配色」一鍵切回',
  ] },
  { version: '2026.12.12-7', items: [
    '玩家完整存檔（等級、遊戲進度、歷史戰績、偏好設定、自建隊伍、QR 好友、想去清單）與管理員修改內容全面上傳雲端 Firestore',
    '管理員後台新增「恢復修改前數據」按鈕：每次調整存檔前自動備份原數據至雲端與本機，一鍵即可完整還原',
  ] },
  { version: '2026.12.12-6', items: [
    '主頁上方改為「玩家資料卡」：顯示 3D 頭像、玩家名稱、等級與段位、持有獅仔數、已解謎題、蓋章數與累積減碳量，點擊可直接進入個人頁',
  ] },
  { version: '2026.12.12-5', items: [
    '修復管理員後台「商家審查」與「會員清單」分頁切換時被「遊戲數值」擋住無法切換的問題',
  ] },
  { version: '2026.12.12-4', items: [
    '登入頁自動套用最新版快取（避免手機端停在舊版登入頁無法登入），並加入 iPhone 主畫面 App 登入引導與修正登入表單欄位切換',
  ] },
  { version: '2026.12.12-3', items: [
    '修復手機端（iOS Safari / PWA）重複要求登入無法進入遊戲的問題：強化登入狀態本地持久化、避免跨網域跳轉被防追蹤封鎖、登入成功立即寫入 Cookie 並自動恢復進遊戲',
  ] },
  { version: '2026.12.12-2', items: [
    '初次開啟 App 於 Logo 進場動畫結束後自動進入登入／註冊頁；若瀏覽器 Cookie 已存有帳號則自動登入直接進遊戲',
    '個人 → 設定新增「帳號管理」子頁：可查看登入身份與 Cookie 狀態、手動雲端同步、切換帳號或登出',
  ] },
  { version: '2026.12.12-1', items: [
    '串接 Firebase 會員系統：支援 Google 一鍵登入與 Email 註冊登入，區分「探險玩家」（直接進遊戲）與「合作商家」（填寫商店資料並上傳所有權佐證證明，待管理員審查）',
    '新增隱藏管理員後台（個人 → 設定 → 關於謎途 → 版本連按 5 下）：可即時調整本機與雲端玩家的等級、經驗、煙蒂、老物件、線索、謎題、獅仔、紀念章、記憶碎片與里程，並審查商家申請與放大檢視佐證照片',
    '整併為全新「探險風」分支（/preview/explore/）',
  ] },
  { version: '2026.12.11-1', items: [
    '大幅擴充本地離線快取與換頁速度：將地圖引擎（MapLibre）、3D 引擎（Three.js）、全台地點資料與 Google 字型移入跨版本永久快取，並在背景靜默預熱，切換頁面與地圖幾乎秒開！',
    'OpenFreeMap 地圖目錄改為快取秒開＋背景更新，圖磚快取上限提高至 6,000 塊，並自動快取點過的古蹟／景點照片。',
    '3D 小人頭像改為持久化存進 localStorage，切換好友／個人／設定頁免重開 WebGL 立即顯示，底部導覽亦加入分頁預載。',
  ] },
  { version: '2026.12.10-28', items: [
    '修復「聽在地故事」20 秒在地語音導覽無聲問題：自動挑選中文語音、避開 Chrome 同幀 cancel 吞音問題，並支援正常暫停與異常提示。',
  ] },
  { version: '2026.12.10-27', items: [
    '修復手機版破圖與排版問題：計分板 3D 頭像恢復正圓、個人頁戰績改為整齊 3×3 格與圓角主色分享按鈕、調整地點卡片按鈕與地圖浮水印位置，並移除自動震動警告。',
  ] },
  { version: '2026.12.10-26', items: [
    '移除新增按鈕與畫面的 emoji，統一維持簡潔的謎途繪本風格介面。',
  ] },
  { version: '2026.12.10-25', items: [
    '修復個人頭像匯出 `portraitOf` 導致部分頁面無法啟動的問題，並更新離線快取。',
  ] },
  { version: '2026.12.10-24', items: [
    '新增四大無後端互動體驗：①「AR 相機與 3D 獅仔合照」可開鏡頭把 3D 獅仔／小人放進實景拍照；②「謎途減碳戰報」一鍵生成圖卡分享；③ 遊戲地圖串接 YouBike 2.0 即時站點；④ 全站繪本風 Web Audio 合成音效庫與設定頁總開關！',
  ] },
  { version: '2026.12.10-23', items: [
    '新增「大眾運輸與體感辨識」：支援手機動態感測（步行節奏／乘車平穩判讀）、交通部 TDX 公車即時位置與台灣捷運走廊比對，以及「模擬公車／捷運」Demo 切換；搭乘大眾運輸時改為綠色減碳護航條並持續累積大眾運輸減碳量！',
  ] },
  { version: '2026.12.10-22', items: [
    '新增 5 種慶祝與互動動畫：本趟結算 3D 隊伍歡呼＋減碳滾動＋星等印章、蓋章砰蓋下、煙蒂兌換手繪好禮開箱、踏入新縣市點亮通知，以及個人頁點一下 3D 小人與獅仔會跳躍揮手！',
  ] },
  { version: '2026.12.10-21', items: [
    '修復多頁面液態玻璃重疊破圖：隔離全螢幕彈層與導覽列的玻璃快照、移除全螢幕面板與內嵌小標籤／按鈕的雙層玻璃疊加、修正捲動面板的玻璃對齊',
    '修復各頁籤彈出畫面與底部導覽列重疊：統一全站 z-index 層級（好友／設定子頁面、遊戲卡片／圖鑑／任務／選單蓋過導覽列並自動淡出底列，導航面板避開凸出的「開始」圓鈕）',
    '任務頁補上「開始遊戲」選單，好友／個人／設定頁統一改用全螢幕繪本風開始選單',
  ] },
  { version: '2026.12.10-20', items: [
    '首次解鎖新獅仔加入 3D 慶祝動畫：先以神秘黑色影子旋轉，0.7 秒後爆出光芒切換全彩 3D 獅仔（支援 360° 拖曳轉動）、播放提示音與震動，顯示縣市／社區標籤、台灣味短介紹與收藏進度條！',
  ] },
  { version: '2026.12.10-19', items: [
    '底部導覽列「任務」分頁正式上線：可查看累積減碳（kg CO₂e）、煙蒂收集數、獅仔收藏進度、今日每日任務與村里解謎關卡',
  ] },
  { version: '2026.12.10-18', items: [
    '計分板與個人頁新增「減少碳排量（kg CO₂e）」即時換算顯示',
    '古蹟／老店卡片與蓋章過關新增「聽在地故事」中文語音導覽',
    '導航新增「大字安全」模式＋低頭提醒，每日任務新增減碳、語音導覽、安全大字導航項目',
  ] },
  { version: '2026.12.10-17', items: [
    '新增 25 km/h 行車安全測速鎖定：偵測到汽車或高速騎乘（超過時速 25 公里）時，自動暫停收集煙蒂／物件／腳印／迷霧並跳出安全提醒，防止事故',
  ] },
  { version: '2026.12.10-16', items: [
    '圖鑑新增「獅仔收藏庫（28 款）」：收服的獅仔顯示 3D 彩色圖鑑，還沒去過的縣市或還沒遇見的獅仔先以神秘影子剪影代替！',
  ] },
  { version: '2026.12.10-15', items: [
    '獅仔變得更呆萌可愛：水汪汪雙高光大眼＋粉嫩腮紅，其中 10 款還會俏皮吐小舌頭！',
  ] },
  { version: '2026.12.10-14', items: [
    '獅仔區分「一般社區款（6 款）」與「22 縣市限定款」：新增超商小店員獅、巷口土地公獅、藍白拖環保獅、早餐店大冰奶獅，平時社區就能撿到，走到各縣市才遇得到當地限定獅！',
  ] },
  { version: '2026.12.10-13', items: [
    '全台 22 縣市都有專屬 3D 代表獅仔（台北 101、新北天燈、台中消波塊東泉、苗栗草莓、宜蘭三星蔥、台東熱氣球、澎湖仙人掌天人菊、馬祖藍眼淚穿山甲…連同保留的兩款共 24 款）',
  ] },
  { version: '2026.12.10-12', items: [
    '獅仔全面換成正港台灣味 12 款：原住民勇士獅、客家桐花獅、台中消波塊獅、東泉辣椒醬獅、台灣穿山甲獅、台灣黑熊獅、安平劍獅、金門風獅爺、珍奶獅、茄芷獅，並保留原版與鈴鐺版',
  ] },
  { version: '2026.12.10-11', items: [
    '強化珍珠奶茶獅（整杯珍奶＋黑珍珠＋粗吸管）與茄芷環保獅（胸前紅綠藍條紋領巾＋側背立體茄芷托特包）的造型辨識度',
  ] },
  { version: '2026.12.10-10', items: [
    '小夥伴獅仔擴充到 12 種不同 3D 造型（保留原版＋鈴鐺版，新增安平劍獅、金門風獅爺、草帽探險獅、文青眼鏡獅、竹蜻蜓獅、台灣黑熊獅、珍珠奶茶獅、玉山小花獅、夜市墨鏡獅、茄芷環保獅）',
  ] },
  { version: '2026.12.10-9', items: [
    '腳印改版：換成極簡淡墨綠左右小鞋印，只保留身後 15 步漸層淡出，地圖更清爽',
  ] },
  { version: '2026.12.10-8', items: [
    '換上手繪淡彩版插畫：直接躺在路面上的煙蒂、古早味冬瓜茶、經典台味茄芷袋',
  ] },
  { version: '2026.12.10-7', items: [
    '路邊新增「煙蒂」收集：像皮克敏一樣走過就能自動撿起，街道更乾淨（派獅仔、探索器也找得到）',
    '圖鑑新增「煙蒂環保兌換所」：可用煙蒂兌換探索器充能、線索卡、召喚獅仔，或台灣環保好禮（冬瓜茶、環保飲料提袋）',
    '每日任務新增「撿 5 根煙蒂」',
  ] },
  { version: '2026.12.10-6', items: [
    '好友、隊伍、排行榜、設定的小頭像，換成和遊戲裡一樣的 3D 小人',
  ] },
  { version: '2026.12.10-5', items: [
    '地圖換成繪本風畫法：道路和水邊有描邊、水是淺藍色',
    '地圖顏色配合主題：墨綠描邊、金色大路、米色地面，迷霧維持米色',
  ] },
  { version: '2026.12.10-4', items: [
    '何彥緻版：遊戲版的所有功能，換回原本的謎途配色（米色點點底、墨綠、金色）',
    '字體換回 Noto Sans TC（內文）＋ Noto Serif TC（標題）',
    '地圖改用原本的謎途配色，迷霧改成米色系',
  ] },
  { version: '2026.12.10-3', items: [
    '抓到的獅仔會在你的小人旁邊到處跑、翻滾、跳、轉圈、追著小球踢',
    '按「派獅仔」，所有獅仔會先跑回來集合，再衝出去叼東西',
    '做小人：髮型 17 種（雙馬尾、麻花辮、爆炸頭、刺蝟頭、飛機頭、龐克頭…）',
    '做小人：眉毛 9 種、嘴巴 11 種、眼型 6 種，新增眼睛顏色、唇色、腮紅、雀斑',
    '做小人：膚色 15 種、髮色 15 種（含粉紅、紫、藍、綠），衣服顏色更多',
  ] },
  { version: '2026.12.10-2', items: [
    '遊戲就在主頁玩：組隊按「出發」後回到主頁，載入完就開始',
    '探索器、派獅仔、拍照驗證、圖鑑、任務改成主頁右側一排，隨時都能用',
    '遊戲中主頁上方會顯示隊伍分數，從右上角的選單可以退出遊戲',
  ] },
  { version: '2026.12.10-1', items: [
    '「有新版本」提示改到畫面下方，並列出這次改了什麼',
  ] },
  { version: '2026.12.09-15', items: [
    '每一頁的導覽列都一樣大，現在在哪一頁，那一格就是玻璃',
    '遊戲下方按鍵列和導覽列同一種樣子',
    '地圖和迷霧調暗一點，不會整片太亮',
  ] },
  { version: '2026.12.09-14', items: ['導覽列改回奶油白，選中的頁面是珊瑚紅'] },
  { version: '2026.12.09-13', items: ['按鈕和卡片拿掉黑框，改成透光的玻璃'] },
  { version: '2026.12.09-12', items: [
    '主頁就是遊戲地圖：有你的小人、附近地點和迷霧，可以直接走',
    '新遊戲 → 組隊 → 出發 → 載入 → 開始玩',
    '遊戲中間的「蓋章」改成「拍照驗證」',
    '地圖改成天空藍',
  ] },
];

// 快取名稱帶「網址範圍」：main（網站根目錄）和 /preview/xxx/ 分支預覽各用各的快取，互不刪除
// 例：mitu:/mitu_webapp/:2026.12.08-5、mitu:/mitu_webapp/preview/chen/:2026.12.08-6
const SCOPE_PATH = new URL(self.registration.scope).pathname;
const PREFIX = `mitu:${SCOPE_PATH}:`;
const CACHE = PREFIX + VERSION;

// 跨版本永久快取（不會隨 VERSION 更新被刪掉，大幅減少換頁與更新後的重新下載）：
//   1. STATIC_CACHE：大型不常變動引擎（MapLibre、Three.js）、地點 JSON、Google Fonts 字型
//   2. TILE_CACHE：OpenFreeMap 向量地圖圖磚（最多 6000 塊）
//   3. IMG_CACHE：古蹟／景點外部照片（最多 120 張）
const STATIC_CACHE = `mitu-static:${SCOPE_PATH}:v1`;
const TILE_CACHE = 'map-tiles:v1';
const IMG_CACHE = `mitu-img:${SCOPE_PATH}:v1`;
const MAX_TILES = 6000;
const MAX_IMGS = 120;

// 背景預熱清單：在瀏覽器閒置時預先存進 STATIC_CACHE（不拖慢初次開頁，但讓後續切頁／開地圖秒開）
const HEAVY_STATIC_ASSETS = [
  './js/vendor/maplibre/maplibre-gl.mjs',
  './js/vendor/maplibre/maplibre-gl-worker.mjs',
  './js/vendor/maplibre/maplibre-gl.css',
  './js/vendor/three/three.module.js',
  './js/vendor/three/three.core.js',
  './data/game/heritage.json',
  './data/game/places.json',
  './data/game/oldshops.json',
  './data/game/localshops.json',
  './data/game/book-style.json',
  './data/game/map-style.json',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900&display=swap',
];

// App 外殼：新增頁面 / 檔案時記得加進來
const ASSETS = [
  './',
  './index.html',
  './friends.html',
  './css/style.css',
  './css/theme-champagne.css',
  './js/theme.js',
  './js/quests.js',
  './js/quest-routes.js',
  './js/old-photos.js',
  './js/place-quiz.js',
  './js/lion-home.js',
  './js/my-lions.js',
  './js/lion-rarity.js',
  './js/app.js',
  './css/friends.css',
  './icons/taiwan-cities.svg',
  './js/avatar.js',
  './js/avatar-portrait.js',
  './js/week.js',
  './js/find-pop.js',
  './js/friend-scene.js',
  './js/lion-rank.js',
  './js/lion-loft.js',
  './js/shop-quiz.js',
  './js/quest-mark.js',
  './js/ride.js',
  './js/social.js',
  './js/notices.js',
  './js/push.js',
  './js/admin-activities.js',
  './settings.html',
  './css/settings.css',
  './js/settings.js',
  './js/levels.js',
  './nearby.html',
  './css/nearby.css',
  './js/youbike.js',
  './map.html',
  './css/map.css',
  './js/map.js',
  './js/counties.js',
  './js/footprint.js',
  './js/playmenu.js',
  './js/vendor/qrcode.js',
  './js/vendor/jsQR.js',
  './game.html',
  './css/game.css',
  './js/game.js',
  './js/fog.js',
  './js/birds.js',
  './js/look.js',
  './js/map-scenery3d.js',
  './js/city3d.js', './js/veil.js', './js/release.js',
  './js/city3d-kit.js',
  './js/landmarks/list.js', './js/landmarks/kit.js', './js/landmarks/north.js', './js/landmarks/central.js', './js/landmarks/south.js', './js/landmarks/east.js', './js/landmarks/more.js',
  './icons/game/roles/nav.webp', './icons/game/roles/memory.webp', './icons/game/roles/observe.webp',
  './js/poi3d.js', './js/ai-pick.js', './js/ai-day.js', './js/ai-nav.js',
  './js/daily.js',
  './js/match.js',
  './js/trip.js',
  './js/trip-play.js',
  './js/room.js',
  './js/route-map.js',
  './js/game-lobby.js',
  './js/game-boot.js',
  './js/game-icons.js',
  './js/transit.js',
  './js/sfx.js',
  './js/share-card.js',
  './js/ar-photo.js',
  './profile.html',
  './quest.html',
  './missions.html',
  './data/game/book-style.json',
  './data/game/map-style.json',
  './js/avatar3d.js',
  './js/lions3d.js',
  './js/lions/kit.js',
  './js/lions/props.js',
  './js/lions/first28.js',
  './js/lions/street.js',
  './js/lions/north.js',
  './js/lions/central.js',
  './js/lions/south.js',
  './js/lions/east.js',
  './js/lions/festival.js',
  './js/lions/legend.js',
  './js/lions/airport.js',
  './js/lions/stories.js',
  './js/speech.js',
  './js/story-full.js',
  './js/street.js',
  './js/lion-special.js',
  './avatar.html',
  './css/avatar-maker.css',
  './js/avatar-maker.js',
  './login.html',
  './css/login.css',
  './js/login.js',
  './admin.html',
  './css/admin.css', './css/ai.css', './js/ai-mark.js', './js/roles.js', './js/ai-wash.js',
  './js/admin.js',
  './js/admin-dash.js',
  './js/admin-content.js',
  './js/admin-routes.js',
  './js/admin-eco.js',
  './js/ai-chat.js',
  './js/merchant-ai.js',
  './js/quest-maker.js',
  './js/backend-demo.js',
  './js/charts.js',
  './js/safe.js',
  './js/cloud-content.js',
  './merchant.html',
  './js/merchant.js',
  './data/game/oldphotos.json',
  './js/firebase-app.js',
  // 地圖引擎與地點資料比較大，不預先下載：第一次進遊戲頁時才抓，抓到後一樣存進快取
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/game/butt.png',
  './icons/game/bottle.png',
  './icons/game/coin.svg',
  './icons/game/tea.png',
  './icons/game/gear/bell.png',
  './icons/game/gear/amulet.png',
  './icons/game/gear/scarf.png',
  './icons/game/gear/gaji.png',
  './icons/game/gear/cape.png',
  './icons/game/gear/camera.png',
  './icons/game/lions/kh_umbrella.webp',
  './icons/game/lions/kinmen.webp',
  './icons/game/lions/lg_dance.webp',
  './icons/game/lions/nu_sunmoon.webp',
  './icons/game/lions/pingtung.webp',
  './icons/game/lions/pt_kingboat.webp',
  './icons/game/lions/tainan.webp',
  './icons/game/lions/taipei.webp',
  './icons/game/lions/tn_chihkan.webp',
  './icons/game/food/cake.png',
  './icons/game/food/sausage.png',
  './icons/game/food/kueh.png',
  './icons/game/bag.png',
  './icons/game/items/marble-soda.png',
  './icons/game/items/candy-tin.png',
  './icons/game/items/train-ticket.png',
  './icons/game/items/floral-tile.png',
  './icons/game/items/bamboo-copter.png',
  './icons/game/items/turtle-mold.png',
  './icons/game/items/glove-puppet.png',
  './icons/game/items/vinyl-record.png',
  './icons/game/items/old-stamp.png',
  './icons/game/items/enamel-mug.png',
  './icons/game/items/maltose-jar.png',
  './icons/game/items/bottle-cap.png',
  './icons/game/tools/radar.png',
  './icons/game/tools/incense.png',
  './icons/game/tools/compass.png',
  './icons/game/tools/magnifier.png',
  './icons/game/tools/medal.png',
  // React 建置出來的檔案（npm run build 自動填）
  // @build-assets-start
  './assets/ai-day-i0lXZJJQ.js',
  './assets/ai-pick-Iz_smSXU.js',
  './assets/announce-Bgi2X_K2.js',
  './assets/daily-DLoZQEFY.js',
  './assets/firebase-app-DDc5AADN.js',
  './assets/friends-Cum0yhzt.js',
  './assets/friends-Q4_Q-aUB.js',
  './assets/game-Dbw1pv76.js',
  './assets/GameScreen-CRJgHkHL.js',
  './assets/index-BFY4q997.js',
  './assets/lion-rank-BM9jqPrC.js',
  './assets/lion-rarity-BucYaVF4.js',
  './assets/missions-CBF9aaq8.js',
  './assets/mitu-nav.js',
  './assets/profile-D_c3mCc4.js',
  './assets/QrScan-xxaoU2f9.js',
  './assets/quest-DZCXWy-i.js',
  './assets/QuestList-CEBguBxm.js',
  './assets/TabBar-BAogSsNs.js',
  './assets/theme-BffoT12q.js',
  './assets/theme-KDfHfyBt.css',
  './assets/trip-play-Bt0wTvjY.js',
  './assets/UpdateBanner-aiTrlZP8.js',
  // @build-assets-end
];

// 安裝：把新版檔案全部抓下來放進新的快取
// cache: 'reload' 會略過瀏覽器 HTTP 快取（GitHub Pages 預設快取 10 分鐘），確保拿到真正的新檔
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  // 不呼叫 skipWaiting()：讓新版停在 waiting，由使用者決定何時更新
});

// 啟用：刪除「自己範圍內」的舊版本快取（保留跨版本持久的 STATIC_CACHE / TILE_CACHE / IMG_CACHE），並立刻接管頁面
self.addEventListener('activate', (event) => {
  const KEEP = new Set([CACHE, STATIC_CACHE, TILE_CACHE, IMG_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => !KEEP.has(k) && ((k.startsWith(PREFIX) && k !== CACHE) || /^mitu-\d/.test(k)))
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 頁面按下「立即更新」時會傳這個訊息過來
// 問版本（GET_INFO）：回傳這一版的 VERSION 和更新內容，給「有新版本」提示顯示
// 背景預熱（WARM_CACHE）：把大型地圖／3D 引擎、地點 JSON、字型預先存進跨版本持久快取
let warming = false;
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'GET_INFO' && event.ports[0]) event.ports[0].postMessage({ version: VERSION, changes: CHANGES });
  if (event.data === 'WARM_CACHE') event.waitUntil(warmStaticCache());
});

async function warmStaticCache() {
  if (warming) return;
  warming = true;
  try {
    const cache = await caches.open(STATIC_CACHE);
    for (const url of HEAVY_STATIC_ASSETS) {
      try {
        const hit = await cache.match(url, { ignoreSearch: true });
        if (hit) continue;
        const res = await fetch(url);
        if (res && (res.ok || res.type === 'opaque')) await cache.put(url, res.clone());
      } catch (e) { /* 單一檔案失敗不影響其餘預熱 */ }
    }
  } finally {
    warming = false;
  }
}

// 判斷是否為跨版本持久靜態資源（大型引擎、字型、地點資料）
function isStaticAsset(url) {
  if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return true;
  if (url.origin !== location.origin) return false;
  return /\/js\/vendor\/(maplibre|three)\//.test(url.pathname) || /\/data\/game\/.*\.json$/.test(url.pathname);
}
function isStaleWhileRevalidate(url) { // 字型檔不會變，其他的每個版本更新一次
  return url.hostname !== 'fonts.gstatic.com';
}

// 讀取：多層快取優先，換頁 0ms 秒回
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // 不屬於自己範圍的網址不處理：根目錄的 SW 不能攔到 /preview/ 底下的分支預覽
  const url = new URL(req.url);
  if (url.origin === location.origin &&
      (!url.pathname.startsWith(SCOPE_PATH) || url.pathname.startsWith(SCOPE_PATH + 'preview/'))) return;

  // 1. 遊戲地圖的圖磚（OpenFreeMap）：存在獨立的 map-tiles 快取，換版本也不會刪
  //    /planet（圖磚目錄）改為 Stale-While-Revalidate：有快取立刻秒開地圖，同時背景更新
  if (url.hostname === 'tiles.openfreemap.org') {
    event.respondWith(tileFetch(req, url.pathname === '/planet'));
    return;
  }

  // 2. 跨版本持久資源（MapLibre、Three.js、地點 JSON、Google Fonts）：存在 STATIC_CACHE，不隨版本號清除
  if (isStaticAsset(url)) {
    event.respondWith(staticFetch(req, isStaleWhileRevalidate(url)));
    return;
  }

  // 3. 外部圖片（古蹟／景點照片）：存在 IMG_CACHE，點過的照片下次秒開（YouBike 等即時 API 不快取）
  if (url.origin !== location.origin) {
    if (req.destination === 'image') {
      event.respondWith(imageFetch(req));
    }
    return;
  }

  // 4. 頁面導覽：快取優先秒切，沒有才上網抓並補存
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req, { ignoreSearch: true })
          .then((hit) => hit || (url.pathname.endsWith('/') ? cache.match('./index.html') : null))
          .then((cached) => cached || fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          }))
      )
    );
    return;
  }

  // 5. 同站其餘資源：快取優先
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        });
      })
    )
  );
});

// 大檔（地圖和 3D 引擎、地點資料）：手機裡有就直接用。每個版本只在背景更新一次，
// 不要每次打開都重新下載：好幾 MB 一起進記憶體，手機會受不了
async function staticFetch(req, revalidate) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) {
    if (revalidate) refreshOnce(req, cache);
    return hit;
  }
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
  return res;
}
const refreshing = new Set();
async function refreshOnce(req, cache) {
  const key = new URL(`./__fresh?${encodeURIComponent(req.url)}`, self.registration.scope).href;
  if (refreshing.has(key)) return;
  refreshing.add(key);
  try {
    const mine = await caches.open(CACHE); // 這一版自己的快取：換版本就會清掉，記號也跟著重來
    if (await mine.match(key)) return;
    await new Promise((r) => setTimeout(r, 20000)); // 等開場忙完再抓
    const res = await fetch(req.url, { cache: 'no-cache' });
    if (res.ok) { await cache.put(req.url, res); await mine.put(key, new Response('1')); }
  } catch (e) { refreshing.delete(key); }
}

let imgCount = -1;
async function imageFetch(req) {
  const cache = await caches.open(IMG_CACHE);
  const hit = await cache.match(req);
  if (hit && !(req.mode === 'cors' && hit.type === 'opaque')) return hit; // 拍照比對要讀像素，存過不能讀的版本就重新抓
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) {
    cache.put(req, res.clone()).then(() => trimCache(cache, MAX_IMGS, (n) => (imgCount = n), () => imgCount));
  }
  return res;
}

// ===== 離線地圖圖磚 =====
let tileCount = -1;
async function tileFetch(req, revalidate) {
  const cache = await caches.open(TILE_CACHE);
  const hit = await cache.match(req);
  if (hit) {
    if (revalidate) {
      fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); }).catch(() => {});
    }
    return hit;
  }
  const res = await fetch(req);
  if (res && res.ok) {
    await cache.put(req, res.clone());
    trimCache(cache, MAX_TILES, (n) => (tileCount = n), () => tileCount);
  }
  return res;
}
async function trimCache(cache, max, setCount, getCount) {
  const cur = getCount();
  if (cur >= 0 && cur < max) { setCount(cur + 1); if ((cur + 1) % 50) return; }
  const keys = await cache.keys();
  setCount(keys.length);
  if (keys.length > max) for (const k of keys.slice(0, keys.length - max)) await cache.delete(k);
}

/* ---------- 手機推播（scripts/push.mjs 送出） ---------- */
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data.json(); } catch (e) {}
  event.waitUntil(self.registration.showNotification(String(d.title || 'MiTu 謎途'), { body: String(d.body || ''), tag: String(d.tag || 'mitu'), icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { go: d.go } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const go = event.notification.data?.go, tab = go === 'map' ? 'map' : go === 'friends' || go === 'feed' ? 'friends' : 'mission';
  const url = new URL(`./index.html${tab === 'map' ? '' : `#tab=${tab}`}`, self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
    const open = list.find((c) => c.frameType === 'top-level' && c.url.startsWith(self.registration.scope) && /\/(index\.html)?([?#]|$)/.test(c.url));
    if (!open) return self.clients.openWindow(url);
    open.postMessage({ type: 'mitu-switch-tab', tab });
    return open.focus();
  }));
});
