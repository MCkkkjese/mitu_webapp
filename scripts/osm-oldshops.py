#!/usr/bin/env python3
# ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
# MiTu 謎途 — 從 OpenStreetMap 台灣完整資料檔篩出「老地方店家」→ data/game/oldshops.json
#
# 公開的 Overpass 查詢伺服器常常塞車，所以改用 Geofabrik 每天更新的台灣資料檔在本機篩選。
# 用法（在專案根目錄）：
#   1. 下載台灣資料檔（約 330 MB）：
#        curl -L -o taiwan-latest.osm.pbf https://download.geofabrik.de/asia/taiwan-latest.osm.pbf
#   2. 安裝 pyosmium：python3 -m pip install osmium
#   3. python3 scripts/osm-oldshops.py taiwan-latest.osm.pbf
# 篩選條件和 scripts/build-game-data.mjs 一樣：店名有「老店、百年、古早…」關鍵字，或開業年份在 1979 年以前。
import datetime
import json
import re
import sys

import osmium

KW = re.compile('老店|百年|古早|老字號|老牌|本舖|本鋪|老舖|創始|祖傳|傳統|老味道')
OLD = re.compile(r'^(1[0-8]\d{2}|19[0-7]\d)')
FOOD = {'restaurant', 'cafe', 'fast_food', 'ice_cream', 'food_court', 'bar', 'pub'}
SHOP_ZH = {
    'restaurant': '餐廳', 'cafe': '咖啡・茶', 'fast_food': '小吃', 'ice_cream': '冰品', 'food_court': '美食街', 'bar': '酒吧', 'pub': '酒館',
    'bakery': '餅舖', 'pastry': '糕餅', 'confectionery': '糖果・甜點', 'tea': '茶行', 'coffee': '咖啡', 'beverages': '飲料',
    'convenience': '雜貨', 'clothes': '服飾', 'tailor': '裁縫', 'hardware': '五金', 'herbalist': '中藥', 'chemist': '藥房',
    'books': '書店', 'stationery': '文具', 'craft': '工藝', 'seafood': '海產', 'butcher': '肉舖', 'deli': '熟食', 'greengrocer': '蔬果',
}


def wanted(tags):
    name = tags.get('name')
    if not name:
        return None
    kind = tags.get('shop') or (tags.get('amenity') if tags.get('amenity') in FOOD else None)
    if not kind:
        return None
    if KW.search(name) or OLD.match(tags.get('start_date', '')):
        return kind
    return None


def main(pbf):
    out, seen = [], set()
    fp = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.KeyFilter('shop', 'amenity'))
    for o in fp:
        if o.is_relation():
            continue
        tags = dict(o.tags)
        kind = wanted(tags)
        if not kind:
            continue
        if o.is_node():
            lat, lng, typ = o.location.lat, o.location.lon, 'node'
        else:
            pts = [n.location for n in o.nodes if n.location.valid()]
            if not pts:
                continue
            lat, lng, typ = sum(p.lat for p in pts) / len(pts), sum(p.lon for p in pts) / len(pts), 'way'
        if not (21.8 < lat < 26.5 and 118 < lng < 122.2):
            continue
        key = (tags['name'], round(lat, 3), round(lng, 3))
        if key in seen:
            continue
        seen.add(key)
        hn = tags.get('addr:housenumber')
        out.append({
            'id': f'o{typ[0]}{o.id}',
            'n': tags.get('name:zh') or tags['name'],
            't': SHOP_ZH.get(kind, '店家'),
            'y': tags.get('start_date', '')[:4],
            'a': ''.join(x for x in [tags.get('addr:city'), tags.get('addr:district'), tags.get('addr:street'), hn and hn + '號'] if x),
            'lat': round(lat, 5), 'lng': round(lng, 5),
            'url': f'https://www.openstreetmap.org/{typ}/{o.id}',
        })
    data = {'updated': datetime.date.today().isoformat(), 'source': '© OpenStreetMap 貢獻者（ODbL）', 'items': out}
    with open('data/game/oldshops.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'老店家 {len(out)} 筆 → data/game/oldshops.json')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('用法：python3 scripts/osm-oldshops.py taiwan-latest.osm.pbf')
    main(sys.argv[1])
