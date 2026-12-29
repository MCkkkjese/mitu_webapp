#!/usr/bin/env python3
"""捷運、輕軌車站資料 → data/game/metro.json（js/ride.js 判斷有沒有搭捷運用）
資料：OpenStreetMap 貢獻者（ODbL），Overpass 查台灣所有捷運／輕軌路線的停靠站順序。
用法：python3 scripts/build-metro.py [已下載的.json]
輸出：{ s: [[站名, 經度, 緯度]…], e: [[站A, 站B]…] }，同名而且 400 公尺內的站合成一站（可以轉乘）
"""
import json, math, sys, urllib.parse, urllib.request

QUERY = '''[out:json][timeout:110];area["ISO3166-1"="TW"][admin_level=2]->.t;
relation(area.t)[type=route][route~"^(subway|light_rail|monorail)$"]->.r;.r out body;node(r.r);out body;'''
if len(sys.argv) > 1:
    data = json.load(open(sys.argv[1], encoding='utf8'))
else:
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': QUERY}).encode(), {'User-Agent': 'metro-build/1.0'})
    data = json.load(urllib.request.urlopen(req, timeout=130))

def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 111320)

nodes = {e['id']: e for e in data['elements'] if e['type'] == 'node'}
stations, where, edges = [], {}, set()
def station(nid):
    if nid in where: return where[nid]
    n = nodes.get(nid)
    name = (n or {}).get('tags', {}).get('name:zh') or (n or {}).get('tags', {}).get('name')
    if not name: return None
    name = name.split('/')[0].split(' (')[0].strip().removeprefix('捷運')
    name = name[:-1] if name.endswith('站') and len(name) > 2 and not name.endswith('車站') else name
    at = (n['lon'], n['lat'])
    for i, (m, *p) in enumerate(stations):
        if m == name and dist(p, at) < 400: where[nid] = i; return i
    stations.append([name, round(at[0], 5), round(at[1], 5)]); where[nid] = len(stations) - 1
    return where[nid]

for r in (e for e in data['elements'] if e['type'] == 'relation'):
    stops = [m['ref'] for m in r['members'] if m['type'] == 'node' and (m.get('role') or '').startswith(('stop', ''))]
    ids = [s for s in map(station, stops) if s is not None]
    express = '直達車' in r.get('tags', {}).get('name', '')
    for a, b in zip(ids, ids[1:]):
        if a != b and not express: edges.add((min(a, b), max(a, b)))
far = [(stations[a][0], stations[b][0], round(dist(stations[a][1:], stations[b][1:]))) for a, b in edges if dist(stations[a][1:], stations[b][1:]) > 5000]
print(len(stations), '站', len(edges), '段；特別長的：', far)
json.dump({'s': stations, 'e': sorted(edges)}, open('data/game/metro.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
