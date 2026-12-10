/*
  MiTu 謎途 — 大眾運輸辨識模組（企劃書 2-3、3-4）
  1. Web 活動狀態感測（DeviceMotionEvent）：以 3 秒滑動視窗分析加速度震動與步頻特徵，
     彌補網頁版無法直接讀取原生 Android Activity Recognition / iOS Core Motion 的限制。
  2. 交通部 TDX 公車即時位置比對（支援填入 Client ID / Secret 取得 OAuth2 權杖查詢）＋
     台灣主要捷運／輕軌走廊比對（免金鑰備援）＋ 評審 Demo 模擬切換。
*/

const CFG_KEY = 'mitu-transit-cfg';

export function getTransitConfig() {
  try {
    return Object.assign({ clientId: '', clientSecret: '', demoMode: 'off' }, JSON.parse(localStorage.getItem(CFG_KEY) || 'null') || {});
  } catch (e) {
    return { clientId: '', clientSecret: '', demoMode: 'off' };
  }
}

export function saveTransitConfig(patch) {
  const next = Object.assign(getTransitConfig(), patch || {});
  try { localStorage.setItem(CFG_KEY, JSON.stringify(next)); } catch (e) {}
  return next;
}

// 台灣縣市名稱對應 TDX City 代碼
const COUNTY_TO_TDX = {
  '台北市': 'Taipei', '新北市': 'NewTaipei', '基隆市': 'Keelung', '桃園市': 'Taoyuan',
  '新竹市': 'Hsinchu', '新竹縣': 'HsinchuCounty', '苗栗縣': 'MiaoliCounty',
  '台中市': 'Taichung', '彰化縣': 'ChanghuaCounty', '南投縣': 'NantouCounty',
  '雲林縣': 'YunlinCounty', '嘉義市': 'Chiayi', '嘉義縣': 'ChiayiCounty',
  '台南市': 'Tainan', '高雄市': 'Kaohsiung', '屏東縣': 'PingtungCounty',
  '宜蘭縣': 'YilanCounty', '花蓮縣': 'HualienCounty', '台東縣': 'TaitungCounty',
  '澎湖縣': 'PenghuCounty', '金門縣': 'KinmenCounty', '連江縣': 'LienchiangCounty',
};

// 台灣主要捷運／輕軌重點站點與路網走廊（免金鑰離線備援比對）
const METRO_CORRIDORS = [
  // 台北捷運 / 環狀線 / 機捷
  { name: '台北捷運路網', lng: 121.5171, lat: 25.0478, r: 9500 },
  { name: '桃園機場捷運', lng: 121.2330, lat: 25.0777, r: 6500 },
  // 台中捷運綠線
  { name: '台中捷運綠線', lng: 120.6469, lat: 24.1618, r: 5200 },
  // 高雄捷運紅橘線 / 輕軌
  { name: '高雄捷運／輕軌', lng: 120.3021, lat: 22.6314, r: 7500 },
  // 安坑 / 淡海輕軌
  { name: '淡海輕軌', lng: 121.4456, lat: 25.1825, r: 3200 },
];

function metersBetween(a, b) {
  const R = 6371000;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/* ---------- 1. Web 活動狀態感測（DeviceMotion） ---------- */
const motionSamples = []; // { t, mag }
let motionActive = false;
let motionSupported = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
let lastGMag = 9.81;

function onDeviceMotion(ev) {
  motionActive = true;
  const acc = ev.acceleration && ev.acceleration.x !== null ? ev.acceleration : ev.accelerationIncludingGravity;
  if (!acc) return;
  let mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
  if (!ev.acceleration || ev.acceleration.x === null) {
    const filtered = Math.abs(mag - lastGMag);
    lastGMag = lastGMag * 0.9 + mag * 0.1;
    mag = filtered;
  }
  const now = performance.now();
  motionSamples.push({ t: now, mag });
  while (motionSamples.length && now - motionSamples[0].t > 3000) motionSamples.shift();
}

export function startMotionSensor() {
  if (!motionSupported || motionActive) return false;
  if (typeof DeviceMotionEvent.requestPermission === 'function') return false; // 需由使用者點擊按鈕授權
  window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
  motionActive = true;
  return true;
}

export async function requestMotionPermission() {
  if (!motionSupported) return { ok: false, reason: '裝置不支援動態感測器' };
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      const res = await DeviceMotionEvent.requestPermission();
      if (res !== 'granted') return { ok: false, reason: '未允許動態感測權限' };
    }
    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    motionActive = true;
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e?.message || '感測器授權失敗' };
  }
}

export function getMotionState() {
  const now = performance.now();
  while (motionSamples.length && now - motionSamples[0].t > 3000) motionSamples.shift();
  if (!motionActive || motionSamples.length < 8) {
    return { active: motionActive, supported: motionSupported, kind: 'unknown', label: motionActive ? '感測分析中' : '未啟用感測' };
  }
  const n = motionSamples.length;
  const mean = motionSamples.reduce((s, x) => s + x.mag, 0) / n;
  const variance = motionSamples.reduce((s, x) => s + (x.mag - mean) ** 2, 0) / n;
  let peaks = 0;
  for (let i = 1; i < n - 1; i++) {
    if (motionSamples[i].mag > mean + 0.55 && motionSamples[i].mag > motionSamples[i - 1].mag && motionSamples[i].mag > motionSamples[i + 1].mag) {
      peaks++;
    }
  }
  const spanSec = Math.max(1, (motionSamples[n - 1].t - motionSamples[0].t) / 1000);
  const cadenceHz = peaks / spanSec;
  if (cadenceHz >= 1.2 && cadenceHz <= 2.9 && variance >= 0.4) {
    return { active: true, supported: true, kind: 'walking', cadenceHz, variance, label: '步行節奏' };
  }
  if (variance < 1.6) {
    return { active: true, supported: true, kind: 'smooth', cadenceHz, variance, label: '平穩乘車' };
  }
  return { active: true, supported: true, kind: 'active', cadenceHz, variance, label: '動態移動' };
}

/* ---------- 2. 交通部 TDX 公車即時位置比對 ---------- */
let tdxToken = null, tdxTokenExp = 0;
let busCache = { at: 0, city: '', list: [] };

async function ensureTdxToken(cfg) {
  if (!cfg.clientId || !cfg.clientSecret) return null;
  if (tdxToken && Date.now() < tdxTokenExp - 30000) return tdxToken;
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: cfg.clientId.trim(),
    client_secret: cfg.clientSecret.trim(),
  });
  const res = await fetch('https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`TDX 驗證失敗 (${res.status})`);
  const data = await res.json();
  tdxToken = data.access_token;
  tdxTokenExp = Date.now() + (data.expires_in || 3600) * 1000;
  return tdxToken;
}

export async function refreshTdxBuses(countyName) {
  const cfg = getTransitConfig();
  const city = COUNTY_TO_TDX[countyName];
  if (!cfg.clientId || !cfg.clientSecret || !city) return [];
  if (busCache.city === city && Date.now() - busCache.at < 20000) return busCache.list;
  try {
    const token = await ensureTdxToken(cfg);
    if (!token) return [];
    const url = `https://tdx.transportdata.tw/api/basic/v2/Bus/RealTimeByFrequency/City/${city}?$top=250&$format=JSON`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return busCache.list;
    const arr = await res.json();
    busCache = { at: Date.now(), city, list: Array.isArray(arr) ? arr : [] };
    return busCache.list;
  } catch (e) {
    return busCache.list;
  }
}

export function matchNearbyTransit(lng, lat, speedKmh) {
  // 1) TDX 公車即時位置比對（140 公尺內）
  if (busCache.list.length) {
    let best = null, bestD = 140;
    for (const b of busCache.list) {
      const p = b?.BusPosition;
      if (!p || typeof p.PositionLon !== 'number' || typeof p.PositionLat !== 'number') continue;
      const d = metersBetween([lng, lat], [p.PositionLon, p.PositionLat]);
      if (d < bestD) {
        bestD = d;
        best = {
          type: 'bus',
          route: b?.RouteName?.Zh_tw || b?.RouteID || '公車路線',
          plate: b?.PlateNumb || '',
          dist: Math.round(d),
          source: 'TDX 即時比對',
        };
      }
    }
    if (best) return best;
  }
  // 2) 台灣主要捷運／輕軌路網走廊比對（速度 > 18 km/h）
  if (speedKmh > 18) {
    for (const c of METRO_CORRIDORS) {
      if (metersBetween([lng, lat], [c.lng, c.lat]) <= c.r) {
        return { type: 'metro', route: c.name, dist: 0, source: '路網走廊比對' };
      }
    }
  }
  return null;
}

/* ---------- 3. 綜合移動狀態判讀 ---------- */
export function classifyMovement({ speedKmh = 0, lng, lat, motion }) {
  const cfg = getTransitConfig();
  if (cfg.demoMode === 'bus') {
    return {
      mode: 'transit_bus', icon: '🚌', label: '公車搭乘中（Demo）',
      isTransit: true, overSpeed: false, allowStep: false, allowCollect: false,
      co2Factor: 0.14, detail: 'TDX 公車比對：紅幹線（示範模式）— 持續累積大眾運輸減碳',
    };
  }
  if (cfg.demoMode === 'metro') {
    return {
      mode: 'transit_metro', icon: '🚇', label: '捷運搭乘中（Demo）',
      isTransit: true, overSpeed: false, allowStep: false, allowCollect: false,
      co2Factor: 0.17, detail: '捷運走廊比對（示範模式）— 持續累積大眾運輸減碳',
    };
  }

  const m = motion || getMotionState();
  const match = (lng && lat && speedKmh > 15) ? matchNearbyTransit(lng, lat, speedKmh) : null;

  // 若時速 > 18 km/h 且符合 TDX 公車／捷運比對（且非明顯步行節奏）→ 大眾運輸模式
  if (speedKmh > 18 && match && m.kind !== 'walking') {
    const isBus = match.type === 'bus';
    return {
      mode: isBus ? 'transit_bus' : 'transit_metro',
      icon: isBus ? '🚌' : '🚇',
      label: isBus ? `公車 ${match.route}` : match.route,
      isTransit: true, overSpeed: false, allowStep: false, allowCollect: false,
      co2Factor: isBus ? 0.14 : 0.17,
      detail: `${match.source}（${Math.round(speedKmh)} km/h）— 已暫停計步與拾取，持續累積減碳`,
    };
  }

  // 超過 25 km/h 且未匹配大眾運輸 → 私人汽機車／高速鎖定
  if (speedKmh > 25) {
    return {
      mode: 'vehicle', icon: '🚗', label: `車速過快 ${Math.round(speedKmh)} km/h`,
      isTransit: false, overSpeed: true, allowStep: false, allowCollect: false,
      co2Factor: 0, detail: '超過 25 km/h 上限 — 已暫停收集與計分，請注意行車安全！',
    };
  }

  if (speedKmh > 12) {
    return {
      mode: 'bike', icon: '🚲', label: '單車／電輔車',
      isTransit: false, overSpeed: false, allowStep: true, allowCollect: true,
      co2Factor: 0.21, detail: `${Math.round(speedKmh)} km/h（${m.label}）`,
    };
  }

  return {
    mode: 'walking', icon: '🚶', label: '步行探索',
    isTransit: false, overSpeed: false, allowStep: true, allowCollect: true,
    co2Factor: 0.21, detail: m.active ? `感測：${m.label}` : 'GPS 步行偵測中',
  };
}
