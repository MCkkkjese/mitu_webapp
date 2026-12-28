/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 輪廓比對：拍到的畫面和半透明疊上去的照片，輪廓像不像（全部在手機上算，照片不上傳）
  做法：兩張都縮到 64 格寬，只看「邊緣往哪個方向走」，不看顏色和明暗，所以黑白老照片也能比；
        每個位置再扣掉「一般古蹟照片都長這樣」的部分（COMMON，用 145 張文資局照片算的），拍到別的房子才不會也很像；
        容許站的位置差一點（上下左右約 9%、遠近約 ±10%），取最像的一次
  outline(來源, 來源範圍) 算出輪廓；likeness(甲, 乙) 回傳 0～1
  門檻（145 張照片模擬測試）：拍到別的地方誤過 PASS 約 0.5%、EASY 約 3%；站對地方的都過。連兩次沒過改用 EASY
*/
const N = 64, BINS = 6;
export const PASS = 0.28, EASY = 0.21;
const COMMON = {"n":145,"M":0.257807961144407,"D":0.309393207808252,"mean":"lllNSU5QT0xRVExOUldamPJ9ZmJmZ2RgYGlfXWxxc+7mdmhhYmFjXl1jYV9kbnDd33ZnZmJjZlxbYWNkZm923MR2ZmZmWmFkWF9jZW1xeda3cm5qbWRuYlVraW14cXm7toF4c3FydmxoeXNyf3uJu62MhYd+e351eIR9f4CDlLm7m5CVl42Oh5KinpCJmJ3Dw6GXmZ6hpZultKuWkqutz8OjjpWdp7CYpbWqlJKmr8e9mJOTl5ecf4uflo2Ql5a8vJOIhIaMiniFi4OAi4yFs7qHe3V2eXlrbnVxbnVzdrfFgHVsZmtpXWVybGVpZ3DAjGFYTkxRTUlLU1FLTk9RfIVtZWRpZ2ViaWxpbHRxb3GLg3Z4eXZ0dHp8fIeKiIaNgoJ4dXN5d3VtdXmCfn6ElIaCe359gX13cnV0fX6Gi5yIgX+Ff359dWpvbnd/hZGij4uGiYJ+fHNqcnR/gYmSpZiThIWIgoF2dHZ6e4OIlKCblYaDgYSEeXZ6hYaEhpKVl5SNiIGHiIJ9h4mIg4WKlZ2bkYiGjo+Cf4WGgoSHi5OgnZKJio6Ne4GDgnmCiI+XnpCKhouMjXx8eXp5f4WJk5qPiYKJhn91c3N5eYKEgY6ajoN+g3x5d3F0dHJ1dHuJnI+Hfnp4eHZxdXZzdnR8i3p2cWxtaGVjYmdoZWlqbYN5f3h3dnJtb3h3eHl3e35nYXVydXNwc3p7eICFhI6QeFlrbHB2f4OHd3mGjI2JjXlfb3F2foqQjoCIkYyMho94bYF9gYuNlI6KkIqGiISLen2VjZGPk5SPio6KiYWLmoyGoouMkZOQiIN8fIWBipWGgZWLjYiJhXx8eIGFf4OJgnOFhoR4e4R+eHd2d3d1fXhshoF4cXZ8fXVydXVzbn1zd4yKfHR5fHp1bm93dnWHfnyNgX1/g4N+dXN1gXt6iHl5iICDjYV3eHFweoB+fn1xgpOFh4V8fX52c3mBgX6Cboqflo2OjJKKg4KGhoJ+jXZwiomEgYGCe3+AhX9/goiAdt3n7uLm8u7m4ufj4tTXcjZXXmJZYWlqZGNeXF1VYD80VlpjZW12dHFydnRvZGtDO2NdZWxqd4WEfnx4dmVrQ0p9dnp7f4eXmI6CfHBnc0lOfnd8i5ufpqqnmYlwa3tQUod6c36Pm6CZmJOKdW5zSlaAdnBvfpGTgn99eW9rdVVMamNhX2l2hnZnbm5gW2tMRmtiYWBbYXNpW2BlW1ZoRE16cXFuaHOJe2dnaWVkbkhReGltcXt/ko15fXBpb3xPUXtyfHh4eo2Nd316c2t+VlWEgIaEhoaVmIOGiIZ/h1ldm5afpp+cqquYmZWIiZpffenm5vL09f/+8e3v39nlhG2FeXl9eXV0bW5oa25udnR5kIyKgXx+entzamtua3Jid4mEkIN+e3N8e29wd3B2ZHeMf4WDgYx/gX15eHl6f2eAnI2Gg4WOi4yHfn13e4hrfqCUg32BhJCflY+BgoGMcXyPh4V9fHx/io2RkZCLjnCHkXx7gHp9fHeCh4uNj5N4gpF3cXd1d3d0eHt8gYaUe3+Od3V1c3Vzc3d6dnl+iXZ4iHh+e3V0e3d1dHt+gYlzdYqBf3p5dYKEgX2ChIaagHmKfn53eX1/gIuMiX6EnYhzhnl3e399en+GjIiBiaGJdox6h46PhIKEhY2Xk5qvi4CKfoaDhYSAfHt/iYmHlHZ5empja2xmZ2RiY2Vmbm+DmpuKfH2Ce3V0cHJycXZ9gZ2ShId9endwdHZ0bm51fYScloeGfnt9c3R4enN4eoGIoJCEfnxxdHl5d396e36JkJmGgnp6cHR3enaBgoeBjYydh4F/fXl4cnaBh4mKf42Un4x7fIB8eHl8iYODiYmTlaCSgHuFgXp6goeFgYuSn56cjoSAgYd/foWLiYOIkpujmIqEg3qAfoOBh4eIhYydoZOKhX56fHh4fI6NhIqOlZuOiYF7d3l6d3mPkIaFhZCZi4d9eXd1d3R2e4F/foKLnY6DdnZzdndyeHx4f4aIi6CHb2VkZGVnZGdrZ2lwbG93","sd":"g3tkXWJrbVpjdltfb3B0iKPAjIyVmZGChKeBd56jpsWjp4J6koSIeXaKgX2Uo5GptqB9hY98inJwfn54gpWZqbOaeXmRY4WJcHJyeZGOm7Oql5B/ioGkil6Win+ji5OzpayVgXeRsZ6FrZB6ppShsaa1q7CZnrelma+dmZuesLSyyLrCua7Bs7rczrCov83Ns9GzusnJ2NDZ7eG3q8rv3M3ZoLrU2eXO2/XXtqbQ5tO9yri/0MTHpsDUvLi3xrS4sLumqbW6sJq5qaipqK+Tq6OsmJiRuaSBj5SjkJ2amrKkrbamlbibaYmptImIh7O0hYWFb2N1YFBWbXBbWFxsdFZgXVJeVlVQW2pYX3hnVVd0gXZza2lqaH6FcZOiiIOAbI14eVpwam5TZHB7b2V2iW+IdJCFcnBqXmRcZmiEhI1pc4iheH12X0tYSmZpd5CZd4SThXWGcGFMUld4cH+LiXiQcmp2cn91VFBiZHJ6hnuIkmdfX2JzXE1Xbmlid4xwg39qaFZiZl9SeHJnbGxvaHuEcWxlbmpVW2hkZGhjcmt/jW9uZmlyU2VoXE1dZ35tf25uamZ4e1xmVltSYnl4b2pudWd0dGdYTUtXWGpxZmlwd29edXFgZFJTW05UUHFngYd/e25vZlxYZV9XWFNvcV9rZFxYTkdIQlJMTEdPW1ZRdG11e2FWZXNzenxudntgVoN7f4Fpa3uFepaPj6KmikZnbXWGmJ2qd26Fg5KSmHdUbHN2ibS5nX+YopWFipFxa4Z+j6ups5qnsI2EhXyId3mfmp6WmKGck4d7gH6EppWKt4yKjIqEfXNlZXl8g6WWe5KMl3pybWhmaGx6enyGfGl6hYp2aXRwZWNXW29leG9dcXBmVFxqa2JfYmJeUm1oaXiAcltibm9aVF5zYlyAe3CHe25xe3pzVF5pjHZod2pzjn6BloBaYVVYboR1dWtefJqCe3BkZmZmX2dvcmh5aJi3lIiKipWIfHqBh4Btk35siIF8cW95amlldXJuYnhdi7iztLW8wby+t7ChnJ2phoa2usq4xtrY1tbQwLamtoxxqaq3v9bq5d/Y29rFw9WUgsSuuMjHyt712dDey7vHio3c19jJ0t3v69HFybm515qOxavH1Nzn7Ofp2tayo9WWldDBu8HT5PPr7trJvKCwj5TGwbCtv9/l0MrDxLSszZ2ax7Sonra918+sw8StqL2Phrupq6+kqc3Hqa2woJ62iYzNvb+8wc/t4s7Iv7S2vYaRvK2yy+bf7O3n7svDybyLpOfT1cvLzuLh09DP0b/YnZza2+TZ2t3v7tbR0+PU3qSn+vr/9eHg9f/t49XTyd6po+DNycjKydDOzM/EwMDPoGuQfXJ2hIBsZ29laFxeZEmDqZ+ZiIGYhol9bmx1d25Sf4+RpIaHdGN7j3B8fmltWoOReYaOl6yKkIOAi4mUjmCOsIt8ipilu6qViH5qdI9qkc6qeWN5iJ62nJ2Eh36Mb3SUlpN0aG93iImMnaKCmWuCkmptfV9nZVp0j5iYnJZvh6VwV1VdYF9canVxe4mQcoGNYl1eYmNcWWVvZHpxfWpvkGVyb2NfX2hpZ252e4dpbIyOgHFqYHaFem+AfoeigXKIfo1rZmpxfoeGgXWGnohpfmdhaWtoaGt7hIVzfqSGbY9shpCVe2x4fZGsmZO6lWR8bHhwe3hgaGlvgH58m3dsfltLYGhWWVFMWVROX2RbnrKRbn6fgG5oaXRyXmx/aJ2egIN2h3FfWmxoY1RkgX2RrYiEfnmAd2Fof2lxb3d4jY14cG5dZ4F5bYZ5c3SKe4d2c2VwVl1xeWJ+iIR4iG5+cGxhYGBgU2CBfIt8YXZ7e3FZXFdgW15WeWlvcmp7cnqAalpnZVpdYm1gXXJxh4NxdWxpY2ldZGRxbl9wcXp5hHhoclNYXG1lb21obXSLgIJ6Y1hWXU9TWH6HXHF0f35zcWVjVlFWWVZ4kWxyZXd2bHpsXlRMUldrYHFwZ2x0dXF5bW5UYF9TbHFcbnp8gnpQWklOS1VORU5VTlFpVF5a"};

function blur(a, r) { // 盒狀模糊，橫的直的各一次
  const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < N; y++) { let s = 0; for (let x = -r; x < N; x++) { s += x + r < N ? a[y * N + x + r] : 0; if (x - r - 1 >= 0) s -= a[y * N + x - r - 1]; if (x >= 0) t[y * N + x] = s / n; } }
  for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y < N; y++) { s += y + r < N ? t[(y + r) * N + x] : 0; if (y - r - 1 >= 0) s -= t[(y - r - 1) * N + x]; if (y >= 0) o[y * N + x] = s / n; } }
  return o;
}
// gray：N×N 的亮度。每一格除以附近的平均強度，逆光或褪色的地方也有份量
export function featuresOf(gray) {
  const g = blur(gray, 1), mag = new Float32Array(N * N), ang = new Float32Array(N * N);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x, gx = g[i + 1] - g[i - 1], gy = g[i + N] - g[i - N];
    mag[i] = Math.hypot(gx, gy); ang[i] = ((Math.atan2(gy, gx) + Math.PI) % Math.PI) / Math.PI * BINS;
  }
  const near = blur(mag, 8), maps = Array.from({ length: BINS }, () => new Float32Array(N * N));
  for (let i = 0; i < N * N; i++) {
    const m = Math.min(2.5, mag[i] / (near[i] + 2.5)), b = ang[i], b0 = Math.floor(b) % BINS, f = b - Math.floor(b);
    maps[b0][i] += m * (1 - f); maps[(b0 + 1) % BINS][i] += m * f;
  }
  return maps.map((m) => { const b = blur(m, 2); let s = 0; for (const v of b) s += v; s /= b.length; for (let i = 0; i < b.length; i++) b[i] -= s; return b; });
}
export function likeness(A, B) {
  let best = 0;
  for (const k of [1, 0.9, 1.11]) for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) {
    let ab = 0, aa = 0, bb = 0;
    for (let y = 2; y < N - 2; y += 2) {
      const v = Math.round((y - N / 2) * k + N / 2 + dy);
      if (v < 2 || v >= N - 2) continue;
      for (let x = 2; x < N - 2; x += 2) {
        const u = Math.round((x - N / 2) * k + N / 2 + dx);
        if (u < 2 || u >= N - 2) continue;
        const i = y * N + x, j = v * N + u;
        for (let c = 0; c < BINS; c++) { const p = A[c][i], q = B[c][j]; ab += p * q; aa += p * p; bb += q * q; }
      }
    }
    if (aa && bb) best = Math.max(best, ab / Math.sqrt(aa * bb));
  }
  return best;
}
let cv = null;
// 把圖片、影片畫面的某一塊變成輪廓；讀不到像素（別的網站不允許）會丟錯
export function rawOutline(src, x = 0, y = 0, w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height) {
  cv ||= Object.assign(document.createElement('canvas'), { width: N, height: N });
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.fillStyle = '#808080'; c.fillRect(0, 0, N, N);
  c.drawImage(src, x, y, w, h, 0, 0, N, N);
  const d = c.getImageData(0, 0, N, N).data, g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  return featuresOf(g);
}
let common = null;
export function outline(...a) {
  const raw = rawOutline(...a);
  common ||= ['mean', 'sd'].map((k) => Uint8Array.from(atob(COMMON[k]), (c) => c.charCodeAt(0)));
  return raw.map((m, c) => m.map((v, i) => { // COMMON 是 16×16 的粗格子
    const k = c * 256 + ((i >> 6) >> 2) * 16 + ((i & 63) >> 2), sd = (common[1][k] / 255) * COMMON.D;
    return (v - ((common[0][k] - 128) / 127) * COMMON.M) / Math.sqrt(sd * sd + 0.004);
  }));
}
