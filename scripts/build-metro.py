#!/usr/bin/env python3
"""捷運、輕軌車站資料 → data/game/metro.json（js/ride.js 判斷有沒有搭捷運用）
車站位置、路線順序、顏色：OpenStreetMap 貢獻者（ODbL），Overpass 查台灣所有捷運／輕軌路線
站到站的行車時間：交通部 TDX 運輸資料流通服務「捷運站間行駛時間」S2STravelTime（政府資料開放授權）
  淡海、安坑輕軌 TDX 沒有提供，用時速 22 公里估算
用法：python3 scripts/build-metro.py [存放下載檔的資料夾]（裡面已經有的就不再下載）
輸出：{ s: [[站名, 經度, 緯度, 路線顏色]…], e: [[站A, 站B, 幾秒（含停靠）]…] }，同名而且 400 公尺內的站合成一站（可以轉乘）
"""
import json, math, os, statistics, sys, time, urllib.parse, urllib.request

DIR = sys.argv[1] if len(sys.argv) > 1 else '/tmp/metro'
os.makedirs(DIR, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (metro-build)'}
QUERY = '''[out:json][timeout:110];area["ISO3166-1"="TW"][admin_level=2]->.t;
relation(area.t)[type=route][route~"^(subway|light_rail|monorail)$"]->.r;.r out body;node(r.r);out body;'''
def load(name, url, data=None):
    p = os.path.join(DIR, name)
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, data, UA), timeout=130) as r: open(p, 'wb').write(r.read())
        time.sleep(1.5)
    return json.load(open(p, encoding='utf8'))

data = load('m.json', 'https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': QUERY}).encode())
def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 111320)
def clean(name):
    name = name.split('/')[0].split(' (')[0].strip().removeprefix('捷運')
    return name[:-1] if name.endswith('站') and len(name) > 2 and not name.endswith('車站') else name
key = lambda n: clean(n).replace('臺', '台').removesuffix('車站')
FIX = {'orange': '#F8A01C', '#ffd900': '#E8C400', '#FEBEB5': '#E5786A', '#d4cde7': '#2C5AA5'}

nodes = {e['id']: e for e in data['elements'] if e['type'] == 'node'}
stations, colors, where, edges = [], [], {}, set()
def station(nid):
    if nid in where: return where[nid]
    n = nodes.get(nid)
    name = (n or {}).get('tags', {}).get('name:zh') or (n or {}).get('tags', {}).get('name')
    if not name: return None
    name, at = clean(name), (n['lon'], n['lat'])
    for i, (m, *p) in enumerate(stations):
        if m == name and dist(p, at) < 400: where[nid] = i; return i
    stations.append([name, round(at[0], 5), round(at[1], 5)]); colors.append([]); where[nid] = len(stations) - 1
    return where[nid]

for r in (e for e in data['elements'] if e['type'] == 'relation'):
    t = r.get('tags', {})
    ids = [s for s in (station(m['ref']) for m in r['members'] if m['type'] == 'node') if s is not None]
    color = t.get('colour') or ('#6BA539' if '臺中' in t.get('name', '') else '#6E7A74')
    color = FIX.get(color, color).upper()
    for i in ids:
        if color not in colors[i]: colors[i].append(color)
    if '直達車' not in t.get('name', ''):
        for a, b in zip(ids, ids[1:]):
            if a != b: edges.add((min(a, b), max(a, b)))

times = {}
for op in ['TRTC', 'KRTC', 'TYMC', 'TMRT', 'NTMC', 'KLRT']:
    for route in load(f'{op}-S2STravelTime.json', f'https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/S2STravelTime/{op}?%24format=JSON'):
        for x in route['TravelTimes']:
            run = x.get('RunTime') or 0
            if 30 <= run <= 1200: times.setdefault(frozenset((key(x['FromStationName']['Zh_tw']), key(x['ToStationName']['Zh_tw']))), []).append(run + min(90, x.get('StopTime') or 0))
out, guess = [], []
for a, b in sorted(edges):
    t = times.get(frozenset((key(stations[a][0]), key(stations[b][0]))))
    d = dist(stations[a][1:], stations[b][1:])
    if t and 8 < d / statistics.median(t) * 3.6 < 100: out.append([a, b, round(statistics.median(t))])
    else: guess.append(f'{stations[a][0]}-{stations[b][0]}'); out.append([a, b, round(d / 22 * 3.6 + 25)])
for a in range(len(stations)): # 同名但離得比較遠（台北車站的捷運和機捷）：走路轉乘 5 分鐘
    for b in range(a + 1, len(stations)):
        if stations[a][0] == stations[b][0] and dist(stations[a][1:], stations[b][1:]) < 900: out.append([a, b, 300]); print('走路轉乘', stations[a][0])
print(len(stations), '站', len(out), '段；沒有官方時間、用估算的', len(guess), '段：', ' '.join(guess))
json.dump({'s': [[*s, ','.join(c[:3])] for s, c in zip(stations, colors)], 'e': out}, open('data/game/metro.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
