#!/usr/bin/env python3
# ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
# MiTu 謎途 — 在地小店 → data/game/localshops.json（地圖上芥末黃招牌的店；老字號另外在 oldshops.json）
#   資料：OpenStreetMap（ODbL），用 Overpass 查台灣有店名、沒有標連鎖品牌的店；同名很多間的也當作連鎖拿掉
#   用法：python3 scripts/build-local-shops.py [先抓好的 Overpass JSON]
import collections, datetime, json, re, sys, urllib.parse, urllib.request
SHOP = {'bakery': '糕餅', 'pastry': '糕餅', 'confectionery': '糖果・甜點', 'chocolate': '糖果・甜點', 'tea': '茶行', 'coffee': '咖啡・茶', 'herbalist': '中藥', 'craft': '工藝', 'tailor': '裁縫', 'books': '書店', 'stationery': '文具', 'antiques': '老件',
        'religion': '宗教用品', 'art': '藝術', 'musical_instrument': '樂器', 'watches': '鐘錶', 'seafood': '海產', 'butcher': '肉舖', 'deli': '熟食', 'greengrocer': '蔬果', 'spices': '雜貨', 'rice': '雜貨', 'fabric': '布行', 'florist': '花店', 'general': '雜貨',
        'beverages': '飲料', 'dairy': '飲料', 'toys': '玩具', 'leather': '工藝', 'bag': '工藝', 'pottery': '工藝', 'photo': '攝影', 'frame': '工藝'}
FOOD = {'restaurant': '餐廳', 'fast_food': '小吃', 'cafe': '咖啡・茶', 'ice_cream': '冰品'}
CRAFT = {'confectionery': '糕餅', 'handicraft': '工藝', 'shoemaker': '工藝', 'carpenter': '工藝', 'blacksmith': '工藝', 'tailor': '裁縫', 'watchmaker': '鐘錶', 'sculptor': '工藝', 'photographer': '攝影', 'upholsterer': '工藝', 'pottery': '工藝'}
CHAIN = re.compile('金石堂|誠品|光南|墊腳石|85度|八五度|清心|50嵐|五十嵐|茶湯會|可不可|迷客夏|麻古|大苑子|CoCo|都可|鮮茶道|天仁|星巴克|路易莎|cama|丹堤|伯朗|多那之|三商|爭鮮|鬍鬚張|八方雲集|四海遊龍|麥當勞|肯德基|摩斯|吉野家|丸龜|薩莉亞|小北|寶雅|屈臣氏|康是美|全聯|家樂福|便利|超商|不動產|房屋|檳榔|彩券|菸酒|酒吧', re.I)
Q = '[out:json][timeout:170];area["ISO3166-1"="TW"][admin_level=2]->.a;(nwr["shop"~"^(%s)$"]["name"][!"brand"][!"brand:wikidata"](area.a);nwr["amenity"~"^(%s)$"]["name"]["cuisine"~"noodle|taiwanese|local|dumpling|rice|tofu|dessert|soup|beef|tea|snack|ice"][!"brand"][!"brand:wikidata"](area.a);nwr["craft"~"^(%s)$"]["name"][!"brand"](area.a););out center tags;' % ('|'.join(SHOP), '|'.join(FOOD), '|'.join(CRAFT))
if len(sys.argv) > 1: raw = json.load(open(sys.argv[1]))
else: raw = json.load(urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter', data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'osm-shop-query/1.0'}), timeout=180))
base = lambda n: re.sub(r'[\s（(\-－・].*$|(?<=..)(.{1,4})(門市|分店|店)$', '', n)[:4]
rows, old = [], {(round(x['lat'], 3), round(x['lng'], 3), x['n'][:3]) for x in json.load(open('data/game/oldshops.json'))['items']}
for e in raw['elements']:
    t = e['tags']; n = (t.get('name:zh') or t['name']).strip(); p = e.get('center') or e
    kind = SHOP.get(t.get('shop')) or FOOD.get(t.get('amenity')) or CRAFT.get(t.get('craft'))
    if not kind or not re.search('[\u4e00-\u9fff]{2}', n) or len(n) > 16 or CHAIN.search(n) or t.get('disused') or t.get('opening_hours') == 'closed': continue
    lat, lng = round(p['lat'], 5), round(p['lon'], 5)
    if (round(lat, 3), round(lng, 3), n[:3]) in old: continue
    y = t.get('start_date', '')[:4]
    rows.append([e['type'][0] + str(e['id']), n, kind, lng, lat, ''.join(x for x in (t.get('addr:city'), t.get('addr:district'), t.get('addr:street'), t.get('addr:housenumber') and t['addr:housenumber'].rstrip('號') + '號') if x), y if y.isdigit() else ''])
many = collections.Counter(base(r[1]) for r in rows)
seen, out = set(), []
for r in rows:
    k = (r[1], round(r[3], 3), round(r[4], 3))
    if many[base(r[1])] >= 6 or k in seen: continue
    seen.add(k); out.append(r if r[6] else r[:6] if r[5] else r[:5])
kinds = sorted({r[2] for r in out})
for r in out: r[2] = kinds.index(r[2])
json.dump({'updated': datetime.date.today().isoformat(), 'source': '© OpenStreetMap 貢獻者（ODbL）', 'cols': 'id,店名,類別,經度,緯度,地址,開業年', 'kinds': kinds, 'rows': out}, open('data/game/localshops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(raw['elements']), '→', len(out), '間', collections.Counter(kinds[r[2]] for r in out).most_common(8), '赤崁樓附近', sum(abs(r[3] - 120.2026) < .012 and abs(r[4] - 22.9975) < .012 for r in out))
