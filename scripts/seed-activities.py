"""
⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
建立範例活動：全台灣 1 個＋22 縣市各 1 個，寫進 Firestore 的 activities/（代號 sample-縣市，畫面上標「範例」）
用專案擁有者的 gcloud 登入執行：python3 scripts/seed-activities.py [開始 YYYY-MM-DD] [結束 YYYY-MM-DD]
已經有的不會覆蓋（後台改過的內容會留著）；不要的可以在後台「活動」下架或刪除
"""
import datetime, json, subprocess, sys, urllib.error, urllib.request

P = 'mitu-webapp-tw'
TW = datetime.timezone(datetime.timedelta(hours=8))
start, end = (sys.argv + ['2026-12-29', '2027-01-31'])[1:3] if len(sys.argv) > 2 else ('2026-12-29', '2027-01-31')
ms = lambda d, t: int(datetime.datetime.fromisoformat(f'{d}T{t}').replace(tzinfo=TW).timestamp() * 1000)
S, B, M = 'steps', 'butts', 'stamps'
ACTS = [
    ('all', S, 100000, '全台一起走 10 萬步', '不管你在哪個縣市，每一步都算進去。'),
    ('taipei', S, 30000, '台北走走看', '下班、下課提早一站下車，用走的回家。'),
    ('newtaipei', B, 200, '新北河岸淨起來', '淡水河邊、老街旁，看到菸蒂就撿起來。'),
    ('keelung', M, 20, '雨都蓋章之旅', '帶把傘，去砲台和老街蓋紀念章。'),
    ('taoyuan', S, 30000, '桃園埤塘散步', '繞著家附近的埤塘走一圈。'),
    ('hsinchuc', M, 20, '風城古蹟蓋章', '火車站、東門城，走路就到得了。'),
    ('hsinchux', S, 20000, '新竹老街慢慢走', '湖口、北埔的紅磚騎樓，慢慢走才看得到細節。'),
    ('miaoli', M, 15, '山城舊鐵道蓋章', '舊車站、舊隧道，沿著鐵道找故事。'),
    ('taichung', B, 200, '台中街角撿菸蒂', '從巷口開始，一起讓街角變乾淨。'),
    ('changhua', M, 20, '鹿港古厝蓋章', '老廟、老屋好多間，看大家能蓋幾個章。'),
    ('nantou', S, 20000, '南投山水健走', '湖邊、茶山邊走邊休息，步數一樣算。'),
    ('yunlin', M, 15, '雲林廟口蓋章', '北港、西螺的廟口和老街等你來。'),
    ('chiayic', S, 20000, '嘉義市走讀木造老屋', '沿著舊鐵道，找找還在的木造房子。'),
    ('chiayix', B, 100, '嘉義海邊山邊淨一淨', '去布袋、去阿里山，順手撿起菸蒂。'),
    ('tainan', M, 30, '府城蓋章大會', '走幾步就有一間古蹟，章冊準備好。'),
    ('kaohsiung', S, 30000, '高雄港邊一起走', '從港邊走到老街，吹海風順便累積步數。'),
    ('pingtung', B, 100, '國境之南撿菸蒂', '沙灘和漁港的菸蒂，不要讓它流進海裡。'),
    ('yilan', S, 20000, '宜蘭水圳散步', '沿著水圳和田邊走，空氣特別好。'),
    ('hualien', S, 20000, '花蓮海岸線健走', '走一段看得到海的路。'),
    ('taitung', B, 100, '台東海岸淨起來', '海邊散步時，帶走看到的菸蒂。'),
    ('penghu', M, 10, '澎湖島嶼蓋章', '老街、燈塔、古厝，一座島一座島蓋。'),
    ('kinmen', M, 10, '金門聚落蓋章', '洋樓和坑道，都藏著故事。'),
    ('matsu', S, 10000, '馬祖坡道挑戰', '石階多、坡又陡，每一步都很扎實。'),
]
assert len(ACTS) == 23 and all(len(t) <= 30 and len(d) <= 200 for _, _, _, t, d in ACTS)
import shutil
gcloud = shutil.which('gcloud') or '/Users/wayne/google-cloud-sdk/bin/gcloud'
tok = subprocess.check_output([gcloud, 'auth', 'print-access-token'], text=True).strip()
base = f'https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents/activities'
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
for area, metric, target, title, desc in ACTS:
    f = {'title': {'stringValue': title}, 'desc': {'stringValue': desc}, 'area': {'stringValue': area}, 'metric': {'stringValue': metric}, 'target': {'integerValue': str(target)},
         'fromMs': {'integerValue': str(ms(start, '00:00:00'))}, 'toMs': {'integerValue': str(ms(end, '23:59:59'))}, 'active': {'booleanValue': True}, 'updatedAt': {'timestampValue': now}, 'updatedBy': {'stringValue': 'seed'}}
    req = urllib.request.Request(f'{base}?documentId=sample-{area}', json.dumps({'fields': f}).encode(), {'Authorization': f'Bearer {tok}', 'x-goog-user-project': P, 'Content-Type': 'application/json'})
    try:
        urllib.request.urlopen(req); print('新增', title)
    except urllib.error.HTTPError as e:
        print('已經有了，不覆蓋' if e.code == 409 else e.read().decode()[:200], title)
