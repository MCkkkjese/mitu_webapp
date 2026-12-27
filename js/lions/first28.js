/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 最早的 28 款獅仔造型（社區 6 款＋每縣市第 1 款），一款一個函式。
  名稱、顏色、介紹在 js/avatar3d.js 的 BUDDY_STYLES；其他款在同資料夾的 street／north／central／south／east.js。
*/
import { THREE, V, dir, PI, TAU, INK, WHITE, GOLD, GOLD_D, PINK, TONGUE, RED, tint, material, geoFrom, surfaceGeo, blobSurf, ballGeo, tubeGeo, turnGeo, plateGeo, patchGeo, squareMod, polar, roundRect, petal, star, spot, Clay, Lion, HEAD_AT, TAIL_AT, BODY_AT, leafR, flower, cup, disc, CH_WANG, CH_JI, apron, towel, sailor, cape, ingot, gourd, train } from './kit.js';
const { sin, cos, sqrt, abs, max, min, pow, round, exp } = Math;

export const SCULPT = {
  /* ===== 社區常見款 ===== */
  // 原版：廟口小石獅，螺旋捲毛、圓滾滾、沒有配件
  classic(L) {
    L.body().face({ mouth: 'smile', brow: 'soft' }).ears({ y: 0.14 }).cap().swirls().tail({ kind: 'swirl' });
  },
  // 鈴鐺金獅：蓬鬆金毛、綠項圈、大金鈴、背後紅蝴蝶結
  bell(L) {
    L.body().face({ eyes: 'happy' }).ears().cap().locks({ colors: ['#E3A94C', '#D9983A', '#EDBC68'] }).tail();
    L.collar('#3E6B4F', 0.017).collar('#F6E7BD', 0.0035, { lift: 0.0215 });
    L.chest((C) => {
      C.turn(GOLD, [[0, -0.04], [0.02, -0.0385], [0.036, -0.025], [0.041, -0.004], [0.036, 0.018], [0.02, 0.033], [0, 0.037]], { hard: false, seg: 22 });
      C.turn(GOLD_D, [[0.0405, -0.008], [0.0445, -0.003], [0.0405, 0.002]], { hard: false, seg: 22 });
      C.ball('#5A3A1C', [0.007, 0.007, 0.004], [0, -0.013, 0.0385], { w: 10, h: 8 });
      C.tube('#5A3A1C', [[0, -0.013, 0.039], [0, -0.028, 0.031], [0, -0.037, 0.016]], 0.0032, { seg: 6, sides: 6 });
      C.put(new THREE.TorusGeometry(0.0085, 0.0032, 6, 12), GOLD_D, { p: [0, 0.041, 0] });
    }, { el: 0.17, lift: 0.036 });
    const k = L.onBody(PI, 0.85, 0.012);
    L.B.at({ p: k.p, face: [0, 0.45, -1] }, (C) => {
      for (const s of [-1, 1]) {
        C.put(surfaceGeo(blobSurf(0.036, 0.024, 0.013, [[-PI / 2 * s, 0, -0.45, 0.6]]), 14, 10), RED, { p: [s * 0.034, 0.006, 0], r: [0, 0, s * 0.25] });
        C.plate(RED, [[-0.009, 0], [0.009, 0], [0.013, -0.055], [0, -0.046], [-0.013, -0.055]], 0.004, { p: [s * 0.012, -0.004, 0], r: [0, 0, s * 0.4], bevel: 0.0015 });
      }
      C.ball('#A93425', [0.012, 0.013, 0.012], [0, 0.004, 0.003]);
    });
  },
  // 超商小店員：頭頂關東煮杯（茶葉蛋、黑輪、蘿蔔）、綠圍裙、名牌
  convenience(L) {
    L.body({ fluff: null }).face({ eyes: 'round', mouth: 'open' }).ears().cap().puffs({ skipTop: 0.12 }).tail({ kind: 'ball' });
    L.H.at({ p: [0, 0.158, -0.005], r: [-0.06, 0, 0.05] }, (C) => {
      cup(C, WHITE, 0.066, 0.092, 0.085);
      C.turn('#3E8A5C', [[0.0745, 0.025], [0.083, 0.052], [0.0835, 0.052]], {});
      C.turn('#E8883C', [[0.0838, 0.0555], [0.086, 0.063], [0.0865, 0.063]], {});
      C.turn(WHITE, [[0.09, 0.08], [0.0965, 0.083], [0.0965, 0.09], [0.088, 0.09], [0.086, 0.078]], {});
      disc(C, '#C98B4A', 0.088, 0.078);
      C.ball('#A06A3C', [0.034, 0.041, 0.034], [-0.036, 0.095, 0.03], { r: [0.2, 0, 0.35], w: 16, h: 12 }); // 茶葉蛋裂紋
      for (const pts of [[[-0.3, 0.9], [0.1, 0.55], [0, 0.2], [0.4, 0]], [[0.1, 0.55], [0.55, 0.6]], [[0, 0.2], [-0.45, 0.25]]])
        C.tube('#5E3A1E', pts.map(([a, e]) => { const d = dir(a, e); return [-0.036 + d.x * 0.0345, 0.095 + d.y * 0.0415, 0.03 + d.z * 0.0345]; }), 0.0016, { seg: 6, sides: 5 });
      C.turn('#F3E7C8', [[0, -0.014], [0.029, -0.014], [0.031, -0.01], [0.031, 0.01], [0.029, 0.014], [0, 0.014]], { p: [0.036, 0.088, 0.036], r: [1.15, 0, -0.25] });
      C.at({ p: [0.022, 0.075, -0.03], r: [-0.12, 0, -0.28] }, (D) => {
        D.tube('#D9B173', [[0, 0, 0], [0, 0.112, 0]], 0.003, { seg: 2, sides: 6 });
        D.ball('#E7B36A', 0.0165, [0, 0.03, 0]); D.ball('#F6EBD2', 0.0165, [0, 0.059, 0]);
        D.plate('#C9854A', [[-0.02, 0], [0.02, 0], [0, 0.032]], 0.013, { p: [0, 0.076, 0] });
      });
    });
    apron(L, '#3E8A5C', WHITE);
    L.B.at({ p: L.onBody(0.3, 0.3, 0.012).p, face: L.onBody(0.3, 0.3).n }, (C) => { C.plate(WHITE, roundRect(0.036, 0.02, 0.004), 0.002, { bevel: 0.001 }); C.plate('#E8883C', roundRect(0.028, 0.004, 0.0015), 0.002, { p: [0, 0.003, 0.002], bevel: 0 }); });
  },
  // 巷口土地公：員外帽、白長眉、長鬍子、抱金元寶、木拐杖掛葫蘆
  temple(L) {
    const white = '#F7F3E8';
    L.mane = white;
    L.body({ fluff: null }).face({ eyes: 'happy', brow: 'long', browColor: WHITE, muzzle: '#FBF4E4', mouth: 'none', dot: null });
    L.ears().cap(white).swirls({ color: white, line: '#CFC5AC', skipTop: 0.1 }).tail({ kind: 'swirl', tip: white });
    // 白鬍子
    const lock = tubeGeo([[0, 0, 0], [0, -0.045, 0.014], [0, -0.1, 0.002]], leafR(0.022, 0.35), { seg: 8, sides: 8, flat: 0.6, hint: [0, 0, 1] });
    for (const [az, el, s, rz] of [[-0.42, -0.42, 0.72, -0.35], [0.42, -0.42, 0.72, 0.35], [-0.22, -0.46, 0.95, -0.16], [0.22, -0.46, 0.95, 0.16], [0, -0.5, 1.12, 0]]) L.H.put(lock, WHITE, { p: L.onHead(az, el, 0.001).p, s, r: [0.05, 0, rz] });
    for (const s of [-1, 1]) L.headLine(WHITE, [[s * 0.02, -0.25], [s * 0.18, -0.29], [s * 0.36, -0.36], [s * 0.5, -0.33]], leafR(0.013, 0.4), { lift: 0.004 });
    // 員外帽
    L.H.at({ p: [0, 0.125, -0.012], r: [-0.12, 0, 0] }, (C) => {
      C.turn('#9E2F27', [[0.118, 0], [0.122, 0.05], [0.112, 0.085], [0.07, 0.1], [0, 0.103]], { hard: false, seg: 28, mod: (a) => 1 + 0.035 * cos(a * 4) });
      C.turn(GOLD, [[0.121, -0.004], [0.127, 0], [0.127, 0.02], [0.121, 0.024]], { hard: false, seg: 28, mod: (a) => 1 + 0.035 * cos(a * 4) });
      C.plate(GOLD, petal(0.066, 0.092), 0.008, { p: [0, 0.012, 0.128], r: [-0.12, 0, 0] });
      C.ball('#4E9A78', [0.015, 0.019, 0.009], [0, 0.052, 0.134]);
      for (const s of [-1, 1]) {
        C.put(plateGeo(petal(0.05, 0.085), 0.006), '#9E2F27', { p: [s * 0.118, 0.02, -0.01], r: [0, 0, -s * 1.25] });
        C.put(plateGeo(petal(0.028, 0.06), 0.009), GOLD, { p: [s * 0.122, 0.021, -0.01], r: [0, 0, -s * 1.25] });
      }
    });
    L.chest((C) => ingot(C, 1), { el: 0.02, lift: 0.03 });
    L.collar('#9E2F27', 0.013).collar(GOLD, 0.004, { lift: 0.016 });
    L.B.at({ p: [0.185, 0, 0.075], r: [0, 0, -0.06] }, (C) => { // 拐杖
      C.tube('#8A5A34', [[0, 0, 0], [0.004, 0.13, 0], [-0.003, 0.26, 0], [0, 0.35, 0], [0.022, 0.385, 0], [0.047, 0.365, 0.004], [0.04, 0.338, 0.006]], (t) => 0.0095 + 0.002 * sin(t * 20), { seg: 22, sides: 8 });
      gourd(C, [0.043, 0.262, 0.012], 0.72);
      C.tube(RED, [[0.04, 0.338, 0.006], [0.043, 0.312, 0.012]], 0.0022, { seg: 2, sides: 5 });
    });
  },
  // 藍白拖：頭上斜放一隻、前腳也穿著，脖子掛毛巾
  slippers(L) {
    const blue = '#2F66B5';
    L.body({ fluff: null }).face({ eyes: 'wink', brow: 'up' }).ears().cap().locks({ curl: 0.45, colors: [blue, '#3F78C6'], skipTop: 0.1 }).tail();
    const slipper = (C) => {
      const sole = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * TAU, y = sin(a) * 0.096; return [cos(a) * (0.042 + 0.0085 * sin(a) - 0.007 * exp(-(((y + 0.012) / 0.03) ** 2))), y]; });
      C.plate(blue, sole, 0.008, { r: [-PI / 2, 0, 0], p: [0, 0.005, 0], bevel: 0.002 });
      C.plate(WHITE, sole, 0.009, { r: [-PI / 2, 0, 0], p: [0, 0.0165, 0], bevel: 0.002 });
      const arch = (z, r, hgt) => [[-r, 0.016, z], [-r * 0.78, hgt * 0.72, z - 0.003], [0, hgt, z - 0.006], [r * 0.78, hgt * 0.72, z - 0.003], [r, 0.016, z]];
      for (const [z, r, h] of [[-0.018, 0.045, 0.05], [-0.035, 0.0465, 0.048], [-0.052, 0.046, 0.044]]) C.tube(blue, arch(z, r, h), 0.0115, { seg: 14, sides: 8, flat: 0.42, hint: [0, 1, 0] });
      for (let i = 0; i < 5; i++) C.tube('#C9DCF2', [[-0.022, 0.0235, 0.018 + i * 0.013], [0.022, 0.0235, 0.018 + i * 0.013]], 0.0016, { seg: 1, sides: 5 });
    };
    L.H.at({ p: [0.004, 0.172, 0.005], r: [0.32, 0.9, 0.14], s: 1.32 }, slipper);
    for (const s of [-1, 1]) L.B.at({ p: [s * 0.087, -0.004, 0.09], r: [0, PI + s * 0.1, 0], s: 1.02 }, (C) => {
      C.plate(blue, roundRect(0.094, 0.15, 0.045), 0.008, { r: [-PI / 2, 0, 0], p: [0, 0.007, 0], bevel: 0.002 });
      C.plate(WHITE, roundRect(0.094, 0.15, 0.045), 0.006, { r: [-PI / 2, 0, 0], p: [0, 0.015, 0], bevel: 0.002 });
      C.tube(blue, [[-0.05, 0.016, -0.02], [-0.044, 0.052, -0.024], [0, 0.074, -0.026], [0.044, 0.052, -0.024], [0.05, 0.016, -0.02]], 0.017, { seg: 14, sides: 8, flat: 0.3, hint: [0, 1, 0] });
    });
    towel(L, WHITE, blue);
  },
  // 早餐店：封膜大冰奶、紅白格圍巾、胸前荷包蛋
  breakfast(L) {
    L.body({ fluff: null }).face({ eyes: 'round', mouth: 'smile' }).ears().cap().locks({ curl: 0.15, w: 0.042, len: 0.1, colors: ['#C87D4B', '#B86C3B'], skipTop: 0.12 }).tail();
    L.H.at({ p: [0, 0.155, -0.005], r: [-0.05, 0, -0.06] }, (C) => {
      cup(C, '#DDB081', 0.06, 0.08, 0.112);
      C.turn('#F3DDBF', [[0.0755, 0.086], [0.0805, 0.111], [0.081, 0.111]], {});
      C.turn('#E8673A', [[0.082, 0.108], [0.0865, 0.11], [0.0865, 0.116], [0.08, 0.1175], [0, 0.1175]], { seg: 24 });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; C.plate('#FFE2B8', [[-0.007, 0.03], [0.007, 0.03], [0.014, 0.074], [-0.014, 0.074]], 0.0012, { p: [0, 0.1185, 0], r: [-PI / 2, 0, a], bevel: 0 }); }
      C.tube('#C8402F', [[0.018, 0.09, 0.012], [0.03, 0.172, 0.02]], 0.0095, { seg: 2, sides: 10 });
      C.tube('#FFF3DF', [[0.0195, 0.1, 0.013], [0.0305, 0.1725, 0.0203]], 0.0068, { seg: 2, sides: 8 });
      C.at({ p: [0, 0.05, 0.0715], r: [-0.17, 0, 0] }, (D) => { // 杯身笑臉
        for (const s of [-1, 1]) D.ball('#7A4A2A', [0.006, 0.008, 0.003], [s * 0.02, 0.008, -0.001], { w: 8, h: 6 });
        D.tube('#7A4A2A', [[-0.011, -0.005, 0.0015], [0, -0.013, 0.003], [0.011, -0.005, 0.0015]], 0.0022, { seg: 8, sides: 5 });
      });
      for (const [a, y] of [[0.9, 0.075], [-0.85, 0.082], [1.5, 0.06], [-1.5, 0.066], [2.6, 0.075], [-2.5, 0.06]]) { const r = 0.06 + 0.02 * y / 0.112; C.plate('#F7ECDC', roundRect(0.026, 0.026, 0.006), 0.004, { p: [sin(a) * r, y, cos(a) * r], face: [sin(a), -0.15, cos(a)], roll: a }); }
    });
    L.bandana('#D9472F', { edge: WHITE });
    L.chest((C) => { C.plate(WHITE, polar(28, (a) => 0.033 + 0.004 * sin(a * 3 + 1) + 0.0025 * sin(a * 5)), 0.004, { bevel: 0.0025 }); C.ball('#F5B32E', [0.0145, 0.0145, 0.0105], [0.002, 0.001, 0.005]); C.ball('#FFE7A8', [0.004, 0.003, 0.002], [-0.003, 0.007, 0.0145], { w: 8, h: 6 }); }, { el: 0.1, lift: 0.014, r: [-0.1, 0, 0] });
  },

  /* ===== 22 縣市限定款 ===== */
  // 台北：蒸籠＋小籠包，中間長出一座 101
  taipei(L) {
    const jade = '#4E8B6E';
    L.body().face({ mouth: 'open' }).ears().cap().locks({ colors: [jade, '#3F7A5E', '#63A183'], curl: 0.12, w: 0.034, skipTop: 0.14 }).tail();
    L.H.at({ p: [0, 0.158, -0.005], r: [-0.05, 0, 0] }, (C) => {
      C.turn('#D8AE6C', [[0, 0], [0.098, 0], [0.1, 0.004], [0.1, 0.036], [0.092, 0.036], [0.09, 0.024], [0, 0.024]], { seg: 28 });
      for (const y of [0.009, 0.03]) C.turn('#B98947', [[0.1, y - 0.004], [0.1035, y], [0.1, y + 0.004]], { hard: false, seg: 28 });
      const bao = turnGeo([[0, 0], [0.024, 0], [0.031, 0.008], [0.029, 0.019], [0.017, 0.029], [0.006, 0.034], [0.008, 0.038], [0, 0.037]], { hard: false, seg: 32, mod: (a, t) => 1 + 0.09 * t * cos(a * 10 + t * 3) });
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + PI / 5; C.put(bao, '#FBF1DF', { p: [sin(a) * 0.063, 0.032, cos(a) * 0.061], s: 1.08 }); }
      // 101：一節一節往外張的竹節
      C.turn(jade, [[0.03, 0.02], [0.022, 0.05]], { mod: squareMod, seg: 32 });
      for (let k = 0; k < 5; k++) { const y = 0.048 + k * 0.0185, r = 0.0185 - k * 0.0012; C.turn(k % 2 ? '#5C9E80' : jade, [[r * 0.8, y], [r * 1.2, y + 0.0165], [r * 1.2, y + 0.0185], [0, y + 0.0185]], { mod: squareMod, seg: 32 }); }
      C.turn(jade, [[0.011, 0.14], [0.008, 0.151], [0, 0.151]], { mod: squareMod, seg: 24 });
      C.tube(GOLD, [[0, 0.15, 0], [0, 0.182, 0]], (t) => 0.0042 * (1 - t * 0.75), { seg: 3, sides: 6 });
    });
    L.collar(GOLD, 0.008);
    L.chest((C) => { C.turn(GOLD, [[0, -0.004], [0.023, -0.004], [0.025, 0], [0.023, 0.004], [0, 0.004]], { r: [PI / 2, 0, 0], seg: 24 }); C.plate(jade, roundRect(0.013, 0.013, 0.002), 0.004, { p: [0, 0, 0.004] }); }, { el: 0.24, lift: 0.012 });
  },
  // 新北：火焰鬃毛、寫著「吉」的天燈、平溪鐵道圍巾
  newtaipei(L) {
    L.body({ fluff: null }).face({ eyes: 'happy', mouth: 'smile', iris: '#C96A2C' }).ears().cap('#B73E27').locks({ colors: ['#C84B31', '#E0672F', '#F0923A'], curl: 0.5, len: 0.125, w: 0.033, skipTop: 0.1 }).tail({ tip: '#E0672F' });
    L.H.at({ p: [0, 0.166, -0.005], r: [-0.06, 0, 0.07] }, (C) => {
      const bulge = (a) => squareMod(a) * 0.86 + 0.14;
      C.turn('#F0632F', [[0.05, 0.012], [0.066, 0.06], [0.073, 0.105], [0.067, 0.136], [0.045, 0.152], [0, 0.156]], { hard: false, seg: 40, mod: bulge });
      C.turn('#FFC65A', [[0.0505, 0.01], [0.0605, 0.037], [0.0608, 0.037]], { seg: 40, mod: bulge });
      C.turn('#A9743A', [[0.0485, 0.006], [0.0535, 0.009], [0.0535, 0.014], [0.0485, 0.016]], { hard: false, seg: 40, mod: bulge });
      C.turn('#FFE58A', [[0, -0.004], [0.012, 0.002], [0.013, 0.012], [0.006, 0.027], [0, 0.036]], { hard: false, seg: 12, glow: true });
      for (const [a, b, c, d] of CH_JI) C.tube('#5A2016', [[a * 0.031, 0.089 + b * 0.031, 0.0735 + (0.006 * b)], [c * 0.031, 0.089 + d * 0.031, 0.0735 + 0.006 * d]], 0.0036, { seg: 2, sides: 6 });
    });
    const rail = (e) => L.neck(20, { front: 0.36 + e, back: 0.9 + e * 0.5, lift: 0.012 });
    L.B.tube('#7A7F85', rail(0.1), 0.0045, { closed: true, seg: 40, sides: 6 }).tube('#7A7F85', rail(-0.1), 0.0045, { closed: true, seg: 40, sides: 6 });
    const a = L.neck(22, { front: 0.52, back: 0.98, lift: 0.005 }), b = L.neck(22, { front: 0.2, back: 0.8, lift: 0.005 });
    a.forEach((p, i) => L.B.tube('#8A5A34', [p, b[i]], 0.0085, { seg: 2, sides: 6 }));
  },
  // 基隆：浪花鬃毛、船長帽、水手領
  keelung(L) {
    const navy = '#2F557F';
    L.body({ fluff: null }).face({ eyes: 'round', brow: 'up', mouth: 'smirk' }).ears({ y: 0.115, x: 0.14 }).cap(navy);
    // 浪花：捲起來的浪頭＋白色泡沫
    const wave = (s) => tubeGeo([[0, -0.02, 0], [s * 0.012, 0.045, 0], [s * 0.045, 0.084, 0], [s * 0.078, 0.07, 0], [s * 0.07, 0.044, 0], [s * 0.052, 0.05, 0]], (t) => 0.034 * (1 - t * 0.8), { seg: 14, sides: 9, flat: 0.75, hint: [0, 0, 1] });
    const W = wave(1), X = wave(-1);
    L.around([[1.36, 11, 0.9], [1.78, 11, 1], [2.25, 8, 1], [2.75, 4, 0.9]], ({ p, d, k, ri, size }) => {
      const o = { p: p.multiplyScalar(0.94), grow: [d.x, d.y, d.z - 0.25], back: d.z < -0.4 ? d : [0, 0, 1], s: size };
      L.H.put(d.x > 0 ? X : W, (k + ri) % 2 ? navy : '#3F74A6', o);
      L.H.at(o, (C) => { const s = d.x > 0 ? -1 : 1; C.ball(WHITE, 0.0135, [s * 0.052, 0.047, 0.004], { w: 9, h: 7 }); C.ball(WHITE, 0.009, [s * 0.07, 0.04, 0.006], { w: 8, h: 6 }); });
    }, { skipTop: 0.16 }).tail({ tip: navy, kind: 'ball' });
    L.H.at({ p: [0, 0.128, -0.005], r: [-0.13, 0, 0.09] }, (C) => {
      C.turn('#23385A', [[0.112, 0], [0.114, 0.034]], { seg: 32 });
      C.turn(GOLD, [[0.1135, 0.005], [0.1175, 0.009], [0.1175, 0.012], [0.1135, 0.016]], { hard: false, seg: 32 });
      C.turn(WHITE, [[0.112, 0.032], [0.142, 0.052], [0.15, 0.064], [0.142, 0.077], [0.1, 0.088], [0, 0.092]], { hard: false, seg: 36 });
      C.put(surfaceGeo((d) => { const f = max(0, d.z); return V([d.x * 0.112, d.y * 0.006 - f * 0.016, 0.05 + (d.z > 0 ? d.z * 0.105 : d.z * 0.01)]); }, 28, 10), '#1E2430', { p: [0, 0.002, 0.024] });
      C.at({ p: [0, 0.046, 0.134], r: [-0.25, 0, 0], s: 1.1 }, (D) => { // 金錨
        D.put(new THREE.TorusGeometry(0.006, 0.0026, 6, 12), GOLD, { p: [0, 0.021, 0] });
        D.tube(GOLD, [[0, 0.015, 0], [0, -0.018, 0]], 0.0036, { seg: 2, sides: 6 }).tube(GOLD, [[-0.011, 0.008, 0], [0.011, 0.008, 0]], 0.003, { seg: 2, sides: 6 });
        D.tube(GOLD, [[-0.018, -0.004, 0], [-0.012, -0.015, 0], [0, -0.02, 0], [0.012, -0.015, 0], [0.018, -0.004, 0]], 0.0034, { seg: 10, sides: 6 });
      });
    });
    sailor(L, '#2F557F', RED);
  },
  // 桃園：飛行帽＋護目鏡、白機翼、飛揚的白圍巾
  taoyuan(L) {
    L.body({ fluff: null }).face({ eyes: 'round', mouth: 'open' }).cap().puffs({ colors: ['#4F86B0', '#3D6B8E', '#6CA0C6'], skipTop: 0.2 });
    const leather = '#9A6238';
    L.H.put(surfaceGeo((d) => { const p = L.hs(d).multiplyScalar(1.1); p.y = max(p.y, 0.05 + 0.03 * abs(d.x)); return p; }, 30, 20), leather, { p: [0, 0.012, -0.012] });
    L.headLine('#F3E6CF', Array.from({ length: 9 }, (_, i) => { const u = -1 + i / 4; return [u * 1.05, 0.62 - 0.2 * u * u]; }), 0.0105, { lift: 0.013, seg: 20 });
    for (const s of [-1, 1]) { L.H.ball(leather, [0.03, 0.046, 0.034], [s * 0.176, 0.02, 0.012]); L.H.ball('#7D4C29', [0.01, 0.024, 0.019], [s * 0.203, 0.022, 0.014]); }
    L.H.at({ p: [0, 0.128, 0.112], r: [-0.72, 0, 0] }, (C) => { // 護目鏡
      for (const s of [-1, 1]) {
        C.put(new THREE.TorusGeometry(0.0375, 0.0085, 8, 24), GOLD_D, { p: [s * 0.045, 0, 0.008], r: [0, s * 0.3, 0] });
        C.ball('#8FD0EE', [0.034, 0.034, 0.014], [s * 0.045, 0, 0.008], { r: [0, s * 0.3, 0], w: 18, h: 12 });
        C.plate('#FFFFFF', [[-0.004, -0.014], [0.004, -0.014], [0.011, 0.014], [0.003, 0.014]], 0.001, { p: [s * 0.045 - 0.008, 0.004, 0.0215], r: [0, s * 0.3, 0], bevel: 0, flat: true });
        C.tube('#5A3A22', [[s * 0.082, 0, 0], [s * 0.135, -0.018, -0.055], [s * 0.17, -0.06, -0.12]], 0.0085, { seg: 8, sides: 6, flat: 0.5 });
      }
      C.tube(GOLD_D, [[-0.01, 0, 0.012], [0.01, 0, 0.012]], 0.0065, { seg: 2, sides: 6 });
    });
    // 機翼、引擎、尾翼
    for (const s of [-1, 1]) L.B.at({ p: [s * 0.105, 0.225, -0.03], r: [0, 0, s * 0.16] }, (C) => {
      C.plate(WHITE, [[0, 0.05], [s * 0.15, -0.005], [s * 0.162, -0.02], [s * 0.15, -0.032], [0, -0.045]].map((q) => (q)), 0.009, { r: [-PI / 2, 0, 0], bevel: 0.004 });
      C.plate('#4F86B0', [[s * 0.118, 0.0065], [s * 0.15, -0.005], [s * 0.162, -0.02], [s * 0.15, -0.032], [s * 0.118, -0.035]], 0.012, { r: [-PI / 2, 0, 0], bevel: 0.004 });
      C.turn('#D9E2E8', [[0.009, -0.026], [0.015, -0.012], [0.017, 0.014], [0.014, 0.024], [0, 0.02]], { hard: false, p: [s * 0.075, -0.016, -0.002], r: [PI / 2, 0, 0], seg: 14 });
      C.ball(RED, [0.0055, 0.0055, 0.007], [s * 0.075, -0.016, 0.022], { w: 8, h: 6 });
    });
    L.T.tube(L.coat, [[0, -0.03, 0.03], [0, 0.005, -0.03], [0, 0.045, -0.06]], (t) => 0.026 - t * 0.006, { seg: 7, sides: 10 });
    L.T.plate('#4F86B0', [[0.05, 0], [0.012, 0.1], [-0.02, 0.1], [-0.024, 0]], 0.009, { p: [0, 0.03, -0.055], r: [0, -PI / 2, 0], bevel: 0.004 }).plate(WHITE, [[-0.065, -0.018], [0.065, -0.018], [0.055, 0.008], [0, 0.028], [-0.055, 0.008]], 0.007, { p: [0, 0.042, -0.05], r: [-PI / 2, 0, 0], bevel: 0.003 });
    L.collar(WHITE, 0.018);
    L.B.tube(WHITE, [[0.08, 0.305, 0.04], [0.16, 0.3, -0.03], [0.205, 0.325, -0.12], [0.25, 0.3, -0.18]], (t) => 0.021 + t * 0.007, { seg: 14, sides: 8, flat: 0.28, hint: [0, 1, 0.3] });
  },
  // 新竹市：九降風把米粉鬃毛全吹向一邊，頭上一串貢丸
  hsinchuc(L) {
    L.mane = '#F2E4C6';
    L.body({ fluff: null }).face({ eyes: 'wink', browColor: '#A9774A', mouth: 'smile' }).ears({ y: 0.12, x: 0.135 }).cap('#E6D3AC', 1.25);
    const noodle = (s, l) => tubeGeo([[-0.01, -0.02, 0], [0.004, l * 0.45, 0.004], [0.034, l * 0.8, 0.008 * s], [0.072, l * 0.86 + 0.007 * s, 0], [0.108, l * 0.74 - 0.007 * s, -0.004 * s], [0.142, l * 0.8, 0]], (t) => 0.0115 * (1 - t * 0.45), { seg: 8, sides: 5 });
    const G = [noodle(1, 0.07), noodle(-1, 0.09), noodle(0.4, 0.055)], C3 = ['#FFF6DF', '#F0DDB0', '#E2C78E'];
    const WIND = V([1, 0.1, -0.22]).normalize();
    L.around([[1.3, 24, 1], [1.52, 24, 1.05], [1.8, 24, 1.1], [2.05, 22, 1.15], [2.3, 19, 1.2], [2.55, 15, 1.2], [2.85, 9, 1.2]], ({ p, d, k, ri, size }) => {
      const Y = V([d.x + 0.18, d.y, d.z - 0.25]).normalize(), X = WIND.clone().addScaledVector(Y, -WIND.dot(Y)).normalize();
      L.H.put(G[(k + ri) % 3], C3[(k * 2 + ri) % 3], { p: p.multiplyScalar(ri ? 1.2 : 1.08), grow: Y, back: X.cross(Y).toArray(), s: size * (d.x < -0.3 ? 0.8 : 1) });
    }, { skipTop: 0.06 }).tail({ tip: '#F0DFB8', kind: 'ball' });
    L.H.at({ p: [-0.004, 0.196, 0.012], r: [0.1, 0.25, 0.12] }, (C) => {
      C.tube('#C99A56', [[-0.135, -0.004, 0], [0.135, 0.004, 0]], 0.0045, { seg: 2, sides: 7 });
      const wob = surfaceGeo(blobSurf(0.048, 0.046, 0.047, [[0.6, 0.5, 0.04, 0.4], [-1, -0.2, 0.05, 0.5], [2.4, 0.3, 0.05, 0.5]]), 22, 16);
      C.put(wob, '#C4926A', { p: [-0.046, 0, 0] }).put(wob, '#CFA07A', { p: [0.046, 0.002, 0], r: [0, 2, 0.4] });
      for (const s of [-1, 1]) for (const [a, e] of [[0.35, 0.6], [-0.3, 0.35], [0.1, 0.15], [0.7, 0.2], [-0.5, 0.75]]) { const d = dir(a, e); C.ball('#8F5F3C', 0.0036, [s * 0.046 + d.x * 0.0475, d.y * 0.0465, d.z * 0.0475], { w: 6, h: 5 }); }
      for (const s of [-1, 1]) C.ball('#E9CDB0', [0.01, 0.006, 0.004], [s * 0.046 - 0.012, 0.031, 0.034], { w: 8, h: 6, r: [-0.6, 0, 0.3] });
    });
    L.collar('#5C9BB8', 0.017);
    L.B.tube('#5C9BB8', [[0.07, 0.29, 0.08], [0.15, 0.285, 0.07], [0.21, 0.315, 0.05], [0.275, 0.295, 0.03]], (t) => 0.02 + 0.006 * t, { seg: 14, sides: 8, flat: 0.28, hint: [0, 0.4, 1] });
    L.B.tube('#7DB6CF', [[0.06, 0.275, 0.09], [0.13, 0.25, 0.085], [0.18, 0.265, 0.075], [0.23, 0.24, 0.06]], (t) => 0.016 + 0.005 * t, { seg: 14, sides: 8, flat: 0.28, hint: [0, 0.4, 1] });
  },
  // 新竹縣：油桐花冠、客家藍衫（斜襟滾邊）、紅花布領巾
  hsinchux(L) {
    const ind = '#2D548A';
    L.body({ bib: false, fluff: null }).face({ eyes: 'happy', mouth: 'smile' }).ears({ y: 0.115, x: 0.14 }).cap().locks({ colors: [ind, '#3B66A0'], curl: 0.3, skipTop: 0.06 }).tail();
    for (const [x, y, z, s, rx, ry] of [[0, 0.176, 0.085, 1.25, -0.55, 0], [-0.075, 0.162, 0.075, 1, -0.5, -0.4], [0.076, 0.163, 0.073, 1, -0.5, 0.4], [-0.135, 0.12, 0.062, 0.85, -0.3, -0.7], [0.136, 0.12, 0.06, 0.85, -0.3, 0.7], [-0.04, 0.205, 0.03, 0.9, -1.1, -0.2], [0.045, 0.206, 0.02, 0.9, -1.1, 0.25]])
      L.H.at({ p: [x, y, z], r: [rx, ry, x * 6], s }, (C) => flower(C, WHITE, '#D9572E', { r: 0.043, w: 0.82, stamen: '#F2B441' }));
    for (const [x, y, z, a] of [[-0.105, 0.185, 0.05, 0.9], [0.107, 0.185, 0.045, -0.9], [0, 0.222, 0.035, 0]]) L.H.plate('#5F9A55', petal(0.03, 0.05), 0.003, { p: [x, y, z], r: [-0.5, 0, a], bevel: 0.0015 });
    // 藍衫：包住上半身
    L.B.put(surfaceGeo((d) => { const p = L.bsLocal(d).multiplyScalar(1.035); p.y = max(p.y, -0.058); return p; }, 30, 20), ind, { p: BODY_AT });
    L.bodyLine('#F2C661', [[0.05, 0.42], [-0.16, 0.2], [-0.42, 0.08], [-0.6, -0.12], [-0.66, -0.36]], 0.0055, { lift: 0.007, seg: 16 });
    L.bodyLine(RED, [[0.09, 0.38], [-0.12, 0.15], [-0.38, 0.02], [-0.53, -0.14], [-0.58, -0.36]], 0.0035, { lift: 0.007, seg: 16 });
    L.bodyLine('#F2C661', Array.from({ length: 24 }, (_, i) => [(i / 24) * TAU, -0.4]), 0.005, { closed: true, seg: 40, lift: 0.006 });
    L.bandana('#D23B33', { w: 0.6, drop: 0.42 });
    for (const [a, e, s] of [[0, 0.24, 1], [-0.3, 0.36, 0.7], [0.3, 0.36, 0.7]]) { const q = L.onBody(a, e, 0.011); L.B.at({ p: q.p, face: q.n, s }, (C) => { flower(C, '#F7A8B4', '#F2C661', { r: 0.024, n: 6, w: 1 }); }); }
    for (const [a, e] of [[-0.16, 0.36], [0.16, 0.36]]) { const q = L.onBody(a, e, 0.01); L.B.plate('#4E9A5C', petal(0.013, 0.022), 0.001, { p: q.p, face: q.n, roll: a * 5, bevel: 0.001 }); }
  },
  // 苗栗：石虎！尖耳白斑、額頭直紋、身上斑點、草莓帽
  miaoli(L) {
    const dark = '#5B3A22', fur = '#D59A5E';
    L.coat = fur; L.belly = '#FBF1DF';
    L.body().face({ mouth: 'smile', muzzle: '#FFF7E8', iris: '#7C9A45', dot: null, browColor: '#FFF7E8', brow: 'none' });
    L.ears({ kind: 'point', color: dark, y: 0.112, x: 0.135, size: 1.2, tilt: 0.62 });
    // 石虎特徵：眼內側往上的白線、額頭四條深色紋、頰紋
    for (const s of [-1, 1]) {
      L.headLine('#FFF7E8', [[s * 0.2, -0.02], [s * 0.21, 0.18], [s * 0.24, 0.4], [s * 0.27, 0.56]], leafR(0.0135, 0.4), { flat: 0.4, lift: 0.001 });
      L.headLine(dark, [[s * 0.07, 0.24], [s * 0.085, 0.42], [s * 0.1, 0.62]], leafR(0.0095, 0.5), { flat: 0.5, lift: 0.001 });
      L.headLine(dark, [[s * 0.4, 0.33], [s * 0.42, 0.45], [s * 0.44, 0.6]], leafR(0.0095, 0.5), { flat: 0.5, lift: 0.001 });
      L.headLine(dark, [[s * 0.76, 0.02], [s * 0.95, -0.02], [s * 1.15, -0.02]], leafR(0.009, 0.3), { flat: 0.5, lift: 0.001 });
      L.headLine(dark, [[s * 0.74, -0.33], [s * 0.93, -0.4], [s * 1.1, -0.42]], leafR(0.009, 0.3), { flat: 0.5, lift: 0.001 });
      for (const [e, y] of [[-0.22, 0.016], [-0.29, 0], [-0.36, -0.016]]) { const q = L.onHead(s * 0.36, e, 0).p; L.H.tube('#FFFDF7', [q, q.clone().add(V([s * 0.05, y * 0.5 + 0.003, 0.008])), q.clone().add(V([s * 0.105, y, -0.006]))], (t) => 0.0021 * (1 - t * 0.6), { seg: 5, sides: 5 }); }
      const e = V([s * 0.156, 0.142, 0.006]); L.H.ball('#FFF7E8', [0.015, 0.019, 0.008], e.clone().add(V([s * 0.004, 0, -0.024])), { r: [0, 0, -s * 0.6] });
    }
    L.locks({ rings: [[1.5, 15, 0.72], [1.85, 14, 0.8], [2.2, 12, 0.85], [2.55, 9, 0.85], [2.88, 5, 0.85]], colors: ['#C87D4B', '#D59A5E', '#A9683B'], curl: 0.1, len: 0.095, w: 0.034, skipTop: 0.2 }).cap('#C08048', 1.05);
    for (const s of [-1, 1]) for (const [a, e, r] of [[1.05, 0.5, 0.1], [1.45, 0.2, 0.11], [1.85, 0.55, 0.1], [2.2, 0.15, 0.11], [2.55, 0.5, 0.1], [1.2, -0.08, 0.08], [1.75, -0.12, 0.08]]) L.bodyPatch(dark, s * a, e, [r * 1.25, r * 0.8], { rings: 2, segs: 14, lift: 0.002 });
    for (const s of [-1, 1]) for (const y of [0.075, 0.105]) L.B.tube(dark, [[s * 0.122, y, 0.05], [s * 0.127, y, 0.075], [s * 0.112, y, 0.103]], 0.0045, { seg: 6, sides: 6 });
    // 粗粗的環紋尾巴
    const tp = [[0, -0.03, 0.03], [0, 0, -0.04], [0, 0.06, -0.085], [0, 0.14, -0.075], [0, 0.18, -0.045]].map(V), tc = new THREE.CatmullRomCurve3(tp);
    for (let k = 0; k < 9; k++) L.T.tube(k % 2 || k === 8 ? dark : fur, [0, 0.5, 1].map((u) => tc.getPointAt(min(1, (k + u) / 9))), 0.028, { seg: 3, sides: 12 });
    L.H.at({ p: [0, 0.128, -0.006], r: [-0.1, 0, 0.06] }, (C) => { // 草莓帽
      const R = (y) => 0.108 * sqrt(max(0, 1 - pow(max(0, y) / 0.132, 2.1)));
      C.turn('#DC3B3E', Array.from({ length: 11 }, (_, i) => { const y = 0.132 * sin((i / 10) * PI / 2); return [R(y), y]; }), { hard: false, seg: 28 });
      C.turn('#F6B8B6', [[0.104, -0.012], [0.114, -0.006], [0.115, 0.004], [0.106, 0.01]], { hard: false, seg: 28 });
      for (const [y, n, o] of [[0.03, 10, 0], [0.06, 9, 0.35], [0.088, 7, 0]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU + o; C.ball('#FFE08A', [0.0042, 0.0062, 0.003], [sin(a) * R(y), y, cos(a) * R(y)], { face: [sin(a), y * 5, cos(a)], w: 7, h: 5 }); }
      const leaf = plateGeo(petal(0.034, 0.066), 0.004, 0.002);
      for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; C.put(leaf, k % 2 ? '#4EA65D' : '#5DB56B', { p: [0, 0.133, 0], grow: [sin(a), -0.32, cos(a)], back: [0, 1, 0] }); }
      C.tube('#4EA65D', [[0, 0.13, 0], [0.004, 0.152, 0], [0.014, 0.17, 0.003]], 0.0065, { seg: 5, sides: 7 });
    });
  },
  // 台中：水泥消波塊、稜角石塊鬃毛、海線藍圍巾
  taichung(L) {
    const c1 = '#A9B0B2', c2 = '#8D9598', c3 = '#BEC4C5';
    L.coat = '#DDE1E0';
    L.body({ fluff: null }).face({ eyes: 'round', brow: 'up', mouth: 'smirk', iris: '#5C87A0', browColor: '#6C7477' }).ears({ y: 0.12, x: 0.138 }).cap(c2);
    const leg = (r1, r2, l) => turnGeo([[0, -0.01], [r1, -0.01], [r1, 0], [r2, l - 0.006], [r2 * 0.82, l], [0, l]], { seg: 9 });
    const pod = (C, s, color) => { const g = leg(0.031 * s, 0.022 * s, 0.075 * s); for (const d of [[0, 1, 0], [0.943, -0.333, 0], [-0.471, -0.333, 0.816], [-0.471, -0.333, -0.816]]) C.put(g, color, { grow: d }); C.ball(color, 0.033 * s, [0, 0, 0], { w: 10, h: 8 }); };
    L.around([[1.42, 12, 0.9], [1.82, 12, 1], [2.22, 10, 1.05], [2.7, 6, 1.05]], ({ p, d, k, ri, size }) => L.H.at({ p: p.multiplyScalar(1.14), grow: [d.x, d.y, d.z - 0.15], back: [0, 0, 1], roll: k * 1.3, s: size }, (C) => pod(C, 0.86, [c1, c2, c3][(k + ri) % 3])), { skipTop: 0.3 });
    L.tail({ tip: c2, kind: 'none' }); L.T.at({ p: [0, 0.135, -0.055], r: [0.2, 0.5, 0] }, (C) => pod(C, 0.72, c1));
    L.H.at({ p: [0, 0.212, 0.022], r: [0.08, 0.52, 0.04] }, (C) => pod(C, 1.5, '#CDD2D2'));
    L.H.ball('#6FA57A', [0.019, 0.006, 0.015], [-0.028, 0.236, 0.062], { r: [0.8, 0, 0.3], w: 10, h: 6 }); // 一點海藻
    L.collar('#4C7EA8', 0.019); L.B.tube('#4C7EA8', [[-0.075, 0.27, 0.115], [-0.095, 0.22, 0.135], [-0.088, 0.165, 0.142]], 0.019, { seg: 8, sides: 8, flat: 0.32, hint: [0, 0, 1] });
  },
  // 彰化：大佛的螺髮與垂耳、慈眉善目、蓮花瓣圍領、頭頂一杯珍奶
  changhua(L) {
    const br = '#8A5E3E';
    L.mane = br;
    L.body({ fluff: null }).face({ eyes: 'calm', brow: 'soft', browColor: '#7A4E33', mouth: 'smile' }).cap(br, 1.04);
    const curl = ballGeo(8, 6);
    L.around([[1.2, 23, 0.86], [1.42, 24, 0.95], [1.68, 23, 1], [1.95, 21, 1], [2.24, 17, 1], [2.55, 12, 1], [2.88, 7, 1]], ({ p, d, k, ri }) => {
      if (ri < 1 && d.y < 0.1) return;
      const o = p.multiplyScalar(1.06); L.H.put(curl, (k + ri) % 2 ? br : '#97694A', { p: o, s: [0.027, 0.027, 0.024], face: d });
      L.H.put(curl, '#6E472D', { p: o.clone().addScaledVector(d, 0.0215), s: [0.0085, 0.0085, 0.005], face: d });
    }, { skipTop: 0.05 }).tail({ kind: 'swirl' });
    for (const s of [-1, 1]) { // 長耳垂
      L.H.put(surfaceGeo(blobSurf(0.017, 0.05, 0.02, [[s * PI / 2, 0.3, -0.25, 0.5], [0, -PI / 2, 0.25, 0.5]]), 14, 12), L.coat, { p: [s * 0.196, -0.018, 0.056], r: [0, s * 0.35, s * 0.08], s: 1.15 });
      L.H.ball(GOLD, 0.0085, [s * 0.206, -0.076, 0.066], { w: 9, h: 7 });
    }
    L.H.at({ p: [0, 0.158, -0.012], r: [-0.05, 0, 0.05] }, (C) => { // 珍奶
      cup(C, '#D9AC78', 0.053, 0.074, 0.115);
      C.turn('#EBCDA2', [[0.0703, 0.092], [0.0745, 0.1145], [0.075, 0.1145]], {});
      C.turn(WHITE, [[0.0735, 0.112], [0.0805, 0.1145], [0.0805, 0.122], [0.074, 0.123]], { seg: 24 });
      C.turn('#F9F1E2', [[0.075, 0.122], [0.066, 0.139], [0.04, 0.148], [0, 0.15]], { hard: false, seg: 24 });
      for (const [y, n, o] of [[0.016, 9, 0], [0.035, 10, 0.3], [0.054, 7, 0.1]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU + o, r = 0.053 + 0.021 * y / 0.115 - 0.003; C.ball('#33221B', 0.0108, [sin(a) * r, y, cos(a) * r], { w: 9, h: 7 }); }
      C.tube('#3E6B4F', [[0.01, 0.12, 0], [0.026, 0.182, 0.004]], 0.0105, { seg: 2, sides: 10 });
    });
    const lotus = plateGeo(petal(0.052, 0.062), 0.006, 0.004); // 蓮花瓣圍領
    for (const [n, front, back, c, s] of [[15, 0.32, 0.86, '#F0A7AE', 1], [15, 0.42, 0.95, '#F8CBC8', 0.82]]) L.neck(n, { front, back, lift: 0.006 }).forEach((p, i) => { const a = ((i + (s < 1 ? 0.5 : 0)) / n) * TAU; const q = s < 1 ? L.onBody(a, front + (back - front) * (1 - cos(a)) / 2, 0.01).p : p; L.B.put(lotus, c, { p: q, grow: [sin(a) * 0.85, -0.6, cos(a) * 0.85], back: [sin(a) * 0.6, 0.8, cos(a) * 0.6], s }); });
  },
  // 南投：台灣黑熊，胸前白 V、玉山雪峰帽、登山小背包
  nantou(L) {
    const blk = '#34312F';
    L.coat = blk;
    L.body({ bib: false, fluff: null, socks: '#4A4542' }).face({ skull: blk, muzzle: '#D9B98E', iris: '#B07A3E', eyes: 'round', brow: 'soft', browColor: '#D9B98E', mouth: 'smile' }).ears({ color: blk, inner: '#6B5A50', size: 1.12 });
    for (const s of [-1, 1]) L.headPatch('#F3E8D6', s * 0.47, 0.055, [0.205, 0.24], { lift: 0.0012 });
    L.cap('#C98F3A').locks({ rings: [[1.42, 16, 0.85], [1.72, 14, 0.95], [2.05, 13, 1], [2.4, 10, 1], [2.8, 6, 1]], colors: ['#D9A04A', '#C98F3A', '#E8B765'], curl: 0.1, len: 0.095, w: 0.038, skipTop: 0.06 }).tail({ kind: 'none' });
    L.T.ball(blk, 0.036, [0, 0.03, -0.045]);
    L.bodyPatch('#FFFDF5', -0.2, 0.18, (a) => { const x = cos(a) * 0.09, y = sin(a) * 0.32; return [x - y * 0.62, y]; }, { lift: 0.004, dome: 0.005 }).bodyPatch('#FFFDF5', 0.2, 0.18, (a) => { const x = cos(a) * 0.09, y = sin(a) * 0.32; return [x + y * 0.62, y]; }, { lift: 0.004, dome: 0.005 });
    L.H.at({ p: [0, 0.128, -0.008], r: [-0.06, 0, 0], s: 1.12 }, (C) => { // 玉山
      const rough = (k) => (a) => 1 + 0.1 * cos(a * 5 + k) + 0.05 * cos(a * 9 + k * 2);
      C.turn('#5E8A62', [[0.112, 0], [0.108, 0.022], [0.08, 0.044], [0.07, 0.044]], { mod: rough(0), seg: 30 });
      C.turn('#7D8B93', [[0.086, 0.03], [0.066, 0.066], [0.045, 0.096]], { mod: rough(1), seg: 30 });
      C.turn('#FFFFFF', [[0.056, 0.076], [0.046, 0.1], [0.022, 0.131], [0.005, 0.148], [0, 0.148]], { mod: (a) => 1 + 0.15 * cos(a * 5 + 1) + 0.06 * cos(a * 9 + 2), seg: 30 });
      C.at({ p: [0.066, 0.03, 0.03], r: [-0.15, 0, -0.3] }, (D) => D.turn('#7D8B93', [[0.036, 0], [0.018, 0.034], [0.014, 0.04]], { mod: rough(2), seg: 20 }).turn('#FFFFFF', [[0.019, 0.032], [0.009, 0.05], [0, 0.057]], { mod: rough(2), seg: 20 }));
      const tree = [[0.013, 0], [0.004, 0.014], [0.01, 0.014], [0.003, 0.026], [0.007, 0.026], [0, 0.04]];
      for (const a of [-0.75, -0.42, 0.2, 1.5, 2.5, -1.8, -2.6]) C.turn('#3E6B4F', tree, { p: [sin(a) * 0.09, 0.03, cos(a) * 0.09], seg: 8 });
      C.tube('#6B4A2E', [[0, 0.145, 0], [0, 0.182, 0]], 0.0022, { seg: 2, sides: 5 }); C.plate(RED, [[0, 0], [0.028, -0.008], [0, -0.017]], 0.002, { p: [0.002, 0.181, 0], bevel: 0.001 });
    });
    L.B.at({ p: [0, 0.31, -0.135], r: [-0.62, 0, 0] }, (C) => { // 背包
      C.put(surfaceGeo((d) => V([Math.sign(d.x) * pow(abs(d.x), 0.6) * 0.066, Math.sign(d.y) * pow(abs(d.y), 0.6) * 0.06, Math.sign(d.z) * pow(abs(d.z), 0.7) * 0.036]), 24, 16), RED);
      C.put(surfaceGeo((d) => V([Math.sign(d.x) * pow(abs(d.x), 0.6) * 0.045, Math.sign(d.y) * pow(abs(d.y), 0.6) * 0.024, Math.sign(d.z) * pow(abs(d.z), 0.7) * 0.016]), 18, 12), '#A93425', { p: [0, -0.024, -0.034] });
      C.tube('#5C87A0', [[-0.062, 0.066, -0.004], [0.062, 0.066, -0.004]], 0.019, { seg: 3, sides: 12 });
      for (const s of [-1, 1]) C.tube(GOLD, [[s * 0.034, 0.045, 0.024], [s * 0.034, 0.088, -0.004], [s * 0.034, 0.045, -0.036]], 0.0042, { seg: 10, sides: 6 });
    });
    for (const s of [-1, 1]) L.bodyLine(RED, [[s * 2.4, 0.9], [s * 1.3, 0.75], [s * 0.78, 0.42], [s * 0.86, 0.05], [s * 1.4, -0.05]], 0.0085, { lift: 0.004, flat: 0.5, seg: 16 });
  },
  // 雲林：布袋戲偶，金戲冠絨球、雉雞翎、雲肩戲袍、開臉紅妝
  yunlin(L) {
    const red = '#B83A2D';
    L.body({ fluff: null }).face({ eyes: 'cool', brow: 'up', browColor: INK, mouth: 'smile', dot: null }).ears({ y: 0.1, x: 0.15 }).cap('#8F2A20').locks({ colors: [red, '#8F2A20', '#D2553C'], curl: 0.35, skipTop: 0.18 }).tail();
    for (const s of [-1, 1]) L.headLine(RED, [[s * 0.7, 0.1], [s * 0.8, 0.22], [s * 0.86, 0.36]], leafR(0.012, 0.35), { flat: 0.4 });
    L.headPatch(RED, 0, 0.4, (a) => { const k = pow(abs(sin(a / 2 + PI / 4)), 1.5); return [cos(a) * 0.06 * (1 - 0.5 * max(0, sin(a))), sin(a) * 0.12]; }, { lift: 0.003, dome: 0.002 });
    L.H.at({ p: [0, 0.122, 0.0], r: [-0.14, 0, 0] }, (C) => {
      C.turn(GOLD, [[0.106, 0], [0.112, 0.008], [0.106, 0.016], [0.1, 0.05], [0.082, 0.082], [0.05, 0.1], [0, 0.106]], { hard: false, seg: 30 });
      const tab = plateGeo(petal(0.052, 0.082), 0.006, 0.003);
      for (const [a, h] of [[0, 1.2], [-0.5, 1], [0.5, 1], [-0.98, 0.82], [0.98, 0.82]]) {
        C.put(tab, a ? GOLD : '#F7D27A', { p: [sin(a) * 0.106, 0.008, cos(a) * 0.106], face: [sin(a), 0.12, cos(a)], s: h });
        C.ball(a ? '#3F78C6' : RED, [0.011, 0.014, 0.008], [sin(a) * 0.113, 0.045 * h, cos(a) * 0.113], { face: [sin(a), 0, cos(a)] });
        C.ball(RED, 0.0155, [sin(a) * 0.105, 0.012 + 0.09 * h, cos(a) * 0.1], { w: 12, h: 9 });
      }
      for (let k = 0; k < 13; k++) { const a = -1.2 + k * 0.2; C.ball(WHITE, 0.0062, [sin(a) * 0.114, 0.003, cos(a) * 0.114], { w: 8, h: 6 }); }
      for (const s of [-1, 1]) {
        const pts = [[s * 0.06, 0.06, -0.05], [s * 0.1, 0.13, -0.075], [s * 0.17, 0.168, -0.11], [s * 0.235, 0.12, -0.15], [s * 0.26, 0.04, -0.165]]; // 雉雞翎
        C.tube('#B5793A', pts, (t) => 0.0125 * (1 - 0.55 * t), { seg: 22, sides: 7, flat: 0.45 });
        const cv = new THREE.CatmullRomCurve3(pts.map(V)); for (let k = 1; k < 10; k++) C.ball(k % 2 ? '#4A2E1C' : '#F3DDB0', [0.0118 * (1 - 0.05 * k), 0.0036, 0.0118 * (1 - 0.05 * k)], cv.getPointAt(k / 10), { grow: cv.getTangentAt(k / 10), w: 8, h: 6 });
        C.tube(RED, [[s * 0.11, 0.02, 0.02], [s * 0.15, -0.03, 0.04], [s * 0.152, -0.1, 0.05]], 0.0035, { seg: 8, sides: 5 });
        C.ball('#3F78C6', 0.0155, [s * 0.112, 0.024, 0.02]); C.turn(RED, [[0.011, -0.05], [0.007, -0.01], [0, 0]], { p: [s * 0.152, -0.098, 0.05], seg: 10 });
      }
    });
    // 戲袍與雲肩
    L.B.put(surfaceGeo((d) => { const p = L.bsLocal(d).multiplyScalar(1.04); p.y = max(p.y, -0.065); return p; }, 30, 20), '#2F6B78', { p: BODY_AT });
    L.bodyLine(GOLD, Array.from({ length: 24 }, (_, i) => [(i / 24) * TAU, -0.43]), 0.0065, { closed: true, seg: 40, lift: 0.006 });
    const lob = plateGeo(petal(0.07, 0.068), 0.005, 0.003), lob2 = plateGeo(petal(0.05, 0.052), 0.005, 0.003);
    L.neck(9, { front: 0.42, back: 0.95, lift: 0.01 }).forEach((p, i) => { const a = (i / 9) * TAU, o = { p, grow: [sin(a) * 0.55, -0.85, cos(a) * 0.55], back: [sin(a) * 0.85, 0.55, cos(a) * 0.85] }; L.B.put(lob, GOLD, o).put(lob2, i % 2 ? '#3F78C6' : RED, { ...o, p: p.clone().add(V([sin(a) * 0.004, 0.002, cos(a) * 0.004])) }); });
    L.collar(GOLD, 0.011, { front: 0.46, back: 1 });
  },
  // 嘉義市：青花碗火雞肉飯、黃蘿蔔、油蔥、筷子，尾巴是火雞扇尾
  chiayic(L) {
    L.body({ fluff: null }).face({ eyes: 'happy', mouth: 'smile', browColor: '#A97B33' }).ears({ y: 0.12, x: 0.138 }).cap('#C9903C').locks({ colors: ['#E0AE5C', '#C9903C', '#EFC988'], curl: 0.55, w: 0.03, len: 0.11, rings: [[1.32, 17, 1], [1.62, 16, 1.05], [1.98, 15, 1.05], [2.36, 12, 1.05], [2.78, 7, 1.05]], skipTop: 0.12 });
    L.H.at({ p: [0, 0.148, -0.004], r: [-0.05, 0, 0.05] }, (C) => {
      C.turn(WHITE, [[0, 0], [0.042, 0], [0.044, 0.012], [0.075, 0.03], [0.1, 0.056], [0.108, 0.078], [0.111, 0.08], [0.108, 0.083], [0.1, 0.078]], { hard: false, seg: 32 });
      C.turn('#3568A8', [[0.1045, 0.0665], [0.1072, 0.0725], [0.1076, 0.0725]], { seg: 32 }).turn('#3568A8', [[0.0445, 0.0045], [0.0455, 0.008], [0.0455, 0.009]], { seg: 24 });
      for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; C.at({ p: [sin(a) * 0.092, 0.046, cos(a) * 0.092], face: [sin(a), -0.75, cos(a)], s: 0.62 }, (D) => flower(D, '#3568A8', '#8FB6DE', { r: 0.018, w: 0.75 })); }
      C.turn('#FFFDF5', [[0.101, 0.076], [0.088, 0.096], [0.055, 0.109], [0, 0.113]], { hard: false, seg: 26 });
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 46; k++) { const a = rnd() * TAU, r = 0.095 * sqrt(rnd()), y = 0.1135 - 0.036 * pow(r / 0.1, 2.2); C.ball(WHITE, [0.0044, 0.0038, 0.0085], [sin(a) * r, y, cos(a) * r], { r: [0, rnd() * 3, 0], w: 6, h: 5 }); }
      for (let k = 0; k < 20; k++) { const a = rnd() * TAU, r = 0.05 * sqrt(rnd()), b = rnd() * PI, x = sin(a) * r + 0.012, z = cos(a) * r + 0.008, dx = cos(b) * 0.026, dz = sin(b) * 0.026, y = 0.117 + rnd() * 0.013; C.tube(['#E6BE87', '#D9A766', '#F0D2A4'][k % 3], [[x - dx, y - 0.005, z - dz], [x, y + 0.004, z], [x + dx, y - 0.006, z + dz]], leafR(0.0074, 0.5), { seg: 5, sides: 6 }); }
      for (let k = 0; k < 9; k++) { const a = rnd() * TAU, r = 0.04 * rnd(); C.ball('#8F5527', [0.0045, 0.003, 0.0035], [sin(a) * r + 0.01, 0.131 + rnd() * 0.004, cos(a) * r], { w: 6, h: 5 }); }
      C.plate('#F6C52F', Array.from({ length: 13 }, (_, i) => [cos((i / 12) * PI) * 0.029, sin((i / 12) * PI) * 0.029]), 0.009, { p: [-0.052, 0.095, 0.045], r: [-0.45, -0.5, 0.15] });
      for (const s of [0, 1]) C.tube('#B5452F', [[0.05, 0.095, -0.035 - s * 0.016], [0.108, 0.168, -0.05 - s * 0.02]], (t) => 0.0032 + t * 0.0016, { seg: 2, sides: 7 });
    });
    // 火雞扇尾
    const fe = plateGeo(petal(0.052, 0.16), 0.004, 0.002), f2 = plateGeo(petal(0.042, 0.125), 0.006, 0.002), f3 = plateGeo(petal(0.034, 0.09), 0.008, 0.002);
    L.T.at({ p: [0, 0.005, -0.03], r: [-0.3, 0, 0], s: 1.08 }, (C) => { for (let k = -4; k <= 4; k++) { const o = { p: [0, 0, -0.004 * abs(k)], r: [0, 0, -k * 0.29] }; C.put(fe, '#FBF1DC', o).put(f2, '#8A5130', o).put(f3, k % 2 ? '#C9903C' : '#D9A85A', o); } C.ball(L.coat, 0.034, [0, 0.004, 0.004]); });
    L.collar(RED, 0.013); L.B.put(surfaceGeo(blobSurf(0.017, 0.034, 0.014, [[0, PI / 2, -0.35, 0.8]]), 12, 10), RED, { p: L.onBody(-0.09, 0.24, 0.011).p }).put(surfaceGeo(blobSurf(0.017, 0.034, 0.014, [[0, PI / 2, -0.35, 0.8]]), 12, 10), '#DB5A48', { p: L.onBody(0.09, 0.2, 0.012).p });
  },
  // 嘉義縣：櫻花瓣鬃毛、頭頂阿里山小火車
  chiayix(L) {
    const pk = '#F2B4C0';
    L.body().face({ eyes: 'round', iris: '#B0607A', mouth: 'smile', browColor: '#C9788C' }).ears({ y: 0.128 }).cap('#DD93A5');
    const g = plateGeo(petal(0.088, 0.115, 0.13), 0.007, 0.005);
    L.blades(g, (k, ri) => ['#F2B4C0', '#F8CDD4', '#E699A8'][(k + ri) % 3], { rings: [[1.3, 12, 0.86], [1.55, 12, 1], [1.95, 10, 1], [2.32, 8, 1], [2.74, 5, 1]], sweep: 0.3, tilt: 0.1, skipTop: 0.1 }).tail({ tip: pk });
    L.H.at({ p: [0, 0.158, -0.005], r: [0, 0.42, 0.03], s: 1.12 }, (C) => train(C));
    for (const [x, y, z, s] of [[-0.118, 0.15, 0.075, 1], [0.125, 0.142, 0.07, 0.85]]) L.H.at({ p: [x, y, z], r: [-0.35, x * 4, 0], s }, (C) => flower(C, '#FBD9DF', '#E0607C', { r: 0.034, notch: 0.16, w: 0.95, stamen: '#F2C661' }));
    L.collar('#8FB58A', 0.007);
    for (const a of [-0.55, 0, 0.55, -1.2, 1.2, 2, -2, 3.1]) { const q = L.onBody(a, 0.4 + 0.27 * (1 - cos(a)), 0.012); L.B.at({ p: q.p, face: q.n, s: a ? 0.8 : 1 }, (C) => flower(C, a ? '#F8CDD4' : '#FBD9DF', '#E0607C', { r: 0.031, notch: 0.16, w: 0.95 })); }
  },
  // 台南：安平劍獅，咬七星劍、獠牙、火焰眉、胸前八卦
  tainan(L) {
    const red = '#BF4733';
    L.body({ fluff: null }).face({ eyes: 'wide', brow: 'up', browColor: '#3E6B4F', mouth: 'none', fangs: false, iris: '#D08A2E' }).ears().cap().swirls({ color: red, line: '#F2C661', turns: 1.4 }).tail({ kind: 'swirl' });
    for (const s of [-1, 1]) L.headLine('#3E6B4F', [[s * 0.52, 0.42], [s * 0.66, 0.5], [s * 0.74, 0.62]], leafR(0.014, 0.35), { flat: 0.6 });
    L.headPatch('#8C2F24', 0, -0.4, [0.34, 0.1], { lift: 0.002, segs: 30 });
    L.H.at({ p: [0, -0.066, 0.187], r: [0.12, 0, 0.05] }, (C) => {
      C.plate('#E9EDEE', [[-0.095, 0.0145], [0.155, 0.0125], [0.183, 0], [0.155, -0.0125], [-0.095, -0.0145]], 0.004, { bevel: 0.003 });
      for (let k = 0; k < 7; k++) C.plate('#3F78C6', star(5, 0.0062, 0.0028), 0.002, { p: [-0.07 + k * 0.034, k % 2 ? 0.0032 : -0.0032, 0.0055], bevel: 0 });
      C.plate(GOLD, [[-0.009, 0.034], [0.006, 0.026], [0.009, 0], [0.006, -0.026], [-0.009, -0.034], [-0.012, 0]], 0.012, { p: [-0.1, 0, 0] });
      C.tube('#3E6B4F', [[-0.108, 0, 0], [-0.152, 0, 0]], 0.0092, { seg: 3, sides: 10 }); for (const x of [-0.118, -0.13, -0.142]) C.turn(GOLD, [[0.0095, -0.002], [0.0108, 0], [0.0095, 0.002]], { hard: false, p: [x, 0, 0], r: [0, 0, PI / 2], seg: 10 });
      C.ball(GOLD, 0.0125, [-0.16, 0, 0]);
      C.tube(RED, [[-0.166, -0.004, 0], [-0.172, -0.025, 0.004], [-0.168, -0.045, 0.003]], 0.003, { seg: 6, sides: 5 }).turn(RED, [[0.013, -0.045], [0.009, -0.012], [0.004, 0]], { p: [-0.168, -0.043, 0.003], seg: 12 });
    });
    for (const s of [-1, 1]) { L.H.tube(WHITE, [[s * 0.057, -0.1, 0.176], [s * 0.06, -0.076, 0.2], [s * 0.064, -0.046, 0.202]], (t) => 0.0098 * (1 - t * 0.85), { seg: 6, sides: 8 }); L.H.ball(L.belly, [0.017, 0.013, 0.015], [s * 0.034, -0.051, 0.188], { w: 10, h: 8 }); }
    L.collar('#3E6B4F', 0.014).collar(GOLD, 0.004, { lift: 0.017 });
    L.chest((C) => { // 八卦
      const oct = polar(8, () => 0.044).map(([x, y]) => { const a = PI / 8; return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]; });
      C.plate(GOLD, oct, 0.005); C.plate('#3E6B4F', oct.map(([x, y]) => [x * 0.88, y * 0.88]), 0.006, { p: [0, 0, 0.0015] });
      for (let k = 0; k < 8; k++) C.at({ r: [0, 0, k * PI / 4], p: [0, 0, 0.008] }, (D) => { for (const [i, y] of [0.0255, 0.03, 0.0345].entries()) { if ((k >> i) & 1) D.plate('#F7D27A', roundRect(0.017, 0.0026, 0.001), 0.001, { p: [0, y, 0], bevel: 0 }); else for (const s of [-1, 1]) D.plate('#F7D27A', roundRect(0.007, 0.0026, 0.001), 0.001, { p: [s * 0.005, y, 0], bevel: 0 }); } });
      C.ball(WHITE, [0.0185, 0.0185, 0.005], [0, 0, 0.006], { w: 18, h: 10 });
      C.plate(INK, [...Array.from({ length: 9 }, (_, i) => { const a = PI / 2 + (i / 8) * PI; return [cos(a) * 0.0165, sin(a) * 0.0165]; }), ...Array.from({ length: 6 }, (_, i) => { const a = -PI / 2 + (i / 5) * PI; return [cos(a) * 0.00825, -0.00825 + sin(a) * 0.00825]; }), ...Array.from({ length: 6 }, (_, i) => { const a = -PI / 2 - (i / 5) * PI; return [cos(a) * 0.00825, 0.00825 + sin(a) * 0.00825]; }).slice(1, -1)], 0.001, { p: [0, 0, 0.0108], bevel: 0 });
      C.ball(WHITE, [0.0028, 0.0028, 0.002], [-0.001, 0.008, 0.0115], { w: 7, h: 5 }).ball(INK, [0.0028, 0.0028, 0.002], [0.001, -0.008, 0.0112], { w: 7, h: 5 });
    }, { el: 0.0, lift: 0.014, r: [0.04, 0, 0] });
  },
  // 高雄：飛機頭刺蝟鬃毛、墨鏡、花襯衫、粗金鍊
  kaohsiung(L) {
    L.body({ fluff: null }).face({ eyes: 'cool', brow: 'up', mouth: 'smirk' }).ears({ y: 0.115, x: 0.142 }).cap().locks({ colors: ['#D96B43', '#C4552F', '#EC8C5C'], curl: 0.08, len: 0.135, w: 0.038, sweep: 0.2, flat: 0.8, skipTop: 0.1 }).tail();
    const q = (x, y, w, l) => L.H.tube(x ? '#C4552F' : '#D96B43', [[x, 0.13, 0.05], [x * 1.1, 0.19, 0.115], [x * 0.9, 0.235, 0.1], [x * 0.8, 0.245 + y, 0.03], [x, 0.2 + y, -l]], leafR(w, 0.45), { seg: 14, sides: 10 }); // 飛機頭
    q(0, 0.012, 0.044, 0.07); q(-0.05, 0, 0.036, 0.06); q(0.05, 0, 0.036, 0.06); L.H.tube('#EC8C5C', [[0, 0.176, 0.135], [0.004, 0.245, 0.125], [0.002, 0.283, 0.06]], leafR(0.014, 0.4), { seg: 10, sides: 7 });
    L.H.at({ p: [0, 0.012, 0.158] }, (C) => { // 墨鏡
      const lens = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU, k = 1 / pow(pow(abs(cos(a)), 3) + pow(abs(sin(a)), 3), 1 / 3); return [cos(a) * 0.043 * k * (1 + 0.07 * sin(a)), sin(a) * 0.032 * k]; });
      for (const s of [-1, 1]) {
        C.at({ p: [s * 0.056, 0, -0.002], r: [0, s * 0.42, -s * 0.06] }, (D) => {
          D.plate(GOLD, lens.map(([x, y]) => [x * s * 1.09, y * 1.12]), 0.006); D.plate('#262A35', lens.map(([x, y]) => [x * s, y]), 0.01, { p: [0, 0, 0.002] });
          D.plate('#8FB3D9', [[-0.004, -0.017], [0.007, -0.017], [0.019, 0.02], [0.008, 0.02]], 0.001, { p: [-0.012, 0, 0.0108], bevel: 0, flat: true }).plate('#8FB3D9', [[0, -0.017], [0.004, -0.017], [0.016, 0.02], [0.012, 0.02]], 0.001, { p: [0.004, 0, 0.0108], bevel: 0, flat: true });
        });
        C.tube(GOLD, [[s * 0.098, 0.014, -0.026], [s * 0.15, 0.018, -0.07], [s * 0.172, 0.02, -0.14]], 0.0045, { seg: 8, sides: 6 });
      }
      C.tube(GOLD, [[-0.018, 0.012, 0.012], [0, 0.018, 0.018], [0.018, 0.012, 0.012]], 0.0045, { seg: 6, sides: 6 });
    });
    // 花襯衫（海軍藍底＋扶桑花）
    L.B.put(surfaceGeo((d) => { const p = L.bsLocal(d).multiplyScalar(1.035); p.y = max(p.y, -0.055); return p; }, 30, 20), '#2E7C8C', { p: BODY_AT });
    L.bodyPatch(L.belly, 0, 0.15, (a) => [cos(a) * 0.3 * (0.55 + 0.45 * sin(a)), sin(a) * 0.62], { lift: 0.0075, rings: 6 });
    for (const [a, e, c] of [[0.78, 0.2, '#F6D27A'], [-0.78, 0.2, '#F59A86'], [1.4, 0.42, '#F59A86'], [-1.45, 0.4, '#F6D27A'], [1.9, 0.05, '#F6D27A'], [-1.95, 0.08, '#F59A86'], [2.5, 0.5, '#F59A86'], [-2.55, 0.5, '#F6D27A'], [3.1, 0.1, '#FFFDF7']]) { const p = L.onBody(a, e, 0.0085); L.B.at({ p: p.p, face: p.n }, (C) => flower(C, c, RED, { r: 0.029, w: 0.95 })); }
    const ch = L.neck(26, { front: 0.24, back: 0.92, lift: 0.0125 }), T = new THREE.TorusGeometry(0.0125, 0.0046, 7, 14);
    ch.forEach((p, i) => L.B.put(T, i % 2 ? GOLD : GOLD_D, { p, grow: ch[(i + 1) % 26].clone().sub(p), back: i % 2 ? [0, 1, 0.2] : [0.3, 0, 1], s: [0.85, 1.25, 1] }));
    L.chest((C) => { C.turn(GOLD, [[0, -0.005], [0.025, -0.005], [0.027, 0], [0.025, 0.005], [0, 0.005]], { r: [PI / 2, 0, 0], seg: 24 }); for (const y of [0.005, -0.006]) C.tube('#2E7C8C', [[-0.016, y - 0.002, 0.006], [-0.008, y + 0.003, 0.0065], [0, y - 0.002, 0.0065], [0.008, y + 0.003, 0.0065], [0.016, y - 0.002, 0.006]], 0.0024, { seg: 14, sides: 5 }); }, { el: 0.04, lift: 0.018 });
  },
  // 屏東：熱帶葉片鬃毛、茄芷袋裝著洋蔥香蕉蓮霧、茄芷條紋領巾
  pingtung(L) {
    const gr = '#3E6B4F';
    L.body({ fluff: null }).face({ eyes: 'happy' }).ears().cap('#35603F');
    const leaf = plateGeo([...petal(0.066, 0.135)], 0.006, 0.004), vein = tubeGeo([[0, 0.01, 0.0075], [0, 0.07, 0.008], [0, 0.125, 0.0075]], 0.0026, { seg: 5, sides: 5 });
    L.around([[1.3, 13, 0.85], [1.58, 13, 1], [1.98, 11, 1.02], [2.36, 9, 1], [2.78, 5, 1]], ({ p, d, k, ri, size }) => { const o = { ...L.comb(p, d, { base: 0.92 }), s: size }; L.H.put(leaf, ['#4C8A55', gr, '#69A85C'][(k + ri) % 3], o).put(vein, '#A9CF86', o); }).tail({ tip: '#4C8A55' });
    L.H.at({ p: [0, 0.165, 0.03], r: [-0.1, 0, 0] }, (C) => { // 蓮霧
      const wax = turnGeo([[0, 0], [0.026, 0.001], [0.036, 0.01], [0.034, 0.028], [0.022, 0.052], [0.01, 0.066], [0, 0.068]], { hard: false, seg: 24, mod: (a, t) => 1 + 0.07 * (1 - t) * cos(a * 4) });
      C.put(wax, '#D8475A', { p: [-0.032, 0.004, 0.012], r: [0.1, 0, 0.32] }).put(wax, '#E8697A', { p: [0.034, 0.003, 0.006], r: [0.1, 0.4, -0.35], s: 0.92 });
      C.tube('#5F8A4A', [[-0.012, 0.066, 0.016], [0, 0.084, 0.01], [0.013, 0.064, 0.012]], 0.0036, { seg: 8, sides: 6 }); C.plate('#69A85C', petal(0.032, 0.062), 0.003, { p: [0, 0.08, 0.01], r: [-0.2, 0, -0.95], bevel: 0.002 }).plate('#4C8A55', petal(0.028, 0.052), 0.003, { p: [0, 0.08, 0.01], r: [-0.2, 0, 0.9], bevel: 0.002 });
    });
    const S = ['#C8402F', '#F6EBD2', '#3568B2', '#F6EBD2', '#3E8A5C', '#F6EBD2'];
    L.B.at({ p: [0.215, 0.135, 0.03], r: [0, -0.85, -0.05], s: 1.02 }, (C) => { // 茄芷袋
      const N = 11; for (let k = 0; k < N; k++) { const z0 = (k / N - 0.5), z1 = ((k + 1) / N - 0.5), W = 0.162, Wt = 0.19; C.plate(S[(k * 2) % 6 === 0 ? 0 : (k * 2) % 6 === 2 ? 2 : 4], [[z0 * W, -0.062], [z1 * W, -0.062], [z1 * Wt, 0.062], [z0 * Wt, 0.062]], 0.056, { r: [0, -PI / 2, 0], bevel: 0 }); }
      for (const y of [-0.04, -0.014, 0.012, 0.038]) for (const s of [-1, 1]) C.tube('#F6EBD2', [[s * 0.0285, y, -0.086 - y * 0.1], [s * 0.0285, y, 0.086 + y * 0.1]], 0.0017, { seg: 1, sides: 5 });
      for (const s of [-1, 1]) C.tube('#3568B2', [[s * 0.026, 0.05, -0.042], [s * 0.027, 0.105, -0.03], [s * 0.022, 0.122, 0], [s * 0.027, 0.105, 0.03], [s * 0.026, 0.05, 0.042]], 0.0052, { seg: 14, sides: 6 });
      C.turn('#E3B56C', [[0, 0], [0.022, 0.006], [0.027, 0.022], [0.016, 0.038], [0.005, 0.047], [0.003, 0.06]], { hard: false, p: [0, 0.052, -0.052], seg: 16 });
      for (const z of [0.026, 0.044, 0.062]) C.tube('#F2CB43', [[0, 0.045, z], [0.002, 0.08, z + 0.012], [-0.002, 0.105, z + 0.006]], (t) => 0.0125 * (1 - 0.55 * pow(t, 3)), { seg: 8, sides: 8 });
    });
    for (const [i, c] of [[0, '#C8402F'], [1, '#3568B2'], [2, '#3E8A5C']]) L.collar(c, 0.0085, { front: 0.5 - i * 0.13, back: 1.04 - i * 0.1, lift: 0.006 });
    L.bodyLine('#C8402F', [[0.04, 0.24], [0.13, 0.1], [0.17, -0.08]], 0.014, { flat: 0.4, lift: 0.008 }).bodyLine('#3E8A5C', [[-0.04, 0.24], [-0.13, 0.1], [-0.17, -0.08]], 0.014, { flat: 0.4, lift: 0.008 });
    L.B.ball('#3568B2', [0.017, 0.016, 0.013], L.onBody(0, 0.25, 0.013).p);
  },
  // 宜蘭：蔥鬃毛（蔥白到蔥綠）、蔥油餅貝雷帽、黃色雨鞋
  yilan(L) {
    L.body({ socks: '#F4C22F' }).face({ eyes: 'round', iris: '#6B8A3A', mouth: 'smile', browColor: '#3E8A4C' }).ears({ y: 0.115, x: 0.142 }).cap('#8FBF73');
    const wh = tubeGeo([[0, -0.01, 0], [0, 0.05, 0.002]], 0.0155, { seg: 1, sides: 6 }), gn = (c) => tubeGeo([[0, 0.045, 0.002], [c * 0.006, 0.095, 0.006], [c * 0.034, 0.15, 0.012]], (t) => 0.0158 * (1 - pow(t, 2) * 0.9), { seg: 5, sides: 6 });
    const a1 = gn(1), a2 = gn(-1);
    L.around([[1.3, 19, 0.82], [1.55, 18, 0.95], [1.88, 17, 1], [2.2, 15, 1], [2.52, 11, 1], [2.86, 6, 1]], ({ p, d, k, ri, size }) => { const o = { ...L.comb(p, d, { base: 0.93 }), s: size }; L.H.put(wh, '#F4F6E4', o).put(k % 2 ? a1 : a2, ['#4EA65D', '#3E8F4E', '#79BF6A'][(k + ri) % 3], o); }, { skipTop: 0.1 }).tail({ tip: '#4EA65D' });
    L.H.at({ p: [0.012, 0.168, 0.012], r: [0.62, 0, -0.2] }, (C) => { // 蔥油餅
      C.turn('#D99A45', [[0, 0], [0.105, 0.002], [0.122, 0.012], [0.121, 0.024], [0.1, 0.036], [0.05, 0.042], [0, 0.042]], { hard: false, seg: 36, mod: (a) => 1 + 0.02 * cos(a * 7) + 0.014 * cos(a * 11 + 1) });
      const H = (r) => 0.0425 - 0.0065 * pow(r / 0.1, 3); C.tube('#B87428', Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = t * 2.6 * TAU, r = 0.008 + t * 0.094; return [cos(a) * r, H(r) + 0.0005, sin(a) * r]; }), 0.0034, { seg: 60, sides: 5 });
      let sd = 11; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 26; k++) { const a = rn() * TAU, r = 0.1 * sqrt(rn()); C.put(k % 3 ? new THREE.TorusGeometry(0.0052, 0.0019, 5, 9) : ballGeo(7, 5), k % 2 ? '#3E8F4E' : '#5DB35F', { p: [cos(a) * r, H(r) + 0.0025, sin(a) * r], r: [PI / 2 + rn() * 0.3, 0, 0], s: k % 3 ? 1 : [0.0065, 0.004, 0.0025] }); }
      // 一把三星蔥
      C.at({ p: [0.01, 0.056, -0.048], r: [-0.1, 0.12, 1.42], s: 1.05 }, (D) => { for (const [x, z, b] of [[-0.012, 0, -1], [0.012, 0.002, 1], [0, 0.012, 0.3], [0, -0.011, -0.3]]) { D.tube(WHITE, [[x, -0.08, z], [x, -0.02, z]], 0.0098, { seg: 2, sides: 8 }).tube('#8CC97A', [[x, -0.022, z], [x, 0.02, z]], 0.0096, { seg: 2, sides: 8 }).tube('#3E8F4E', [[x, 0.018, z], [x + b * 0.01, 0.07, z], [x + b * 0.034, 0.115, z]], (t) => 0.0094 * (1 - t * 0.7), { seg: 6, sides: 7 }); for (const q of [-1, 0, 1]) D.tube('#EADFB8', [[x, -0.085, z], [x + q * 0.007, -0.1, z + 0.002]], 0.0014, { seg: 1, sides: 4 }); } D.turn('#D5402B', [[0.0225, -0.012], [0.0255, -0.008], [0.0255, 0.004], [0.0225, 0.008]], { hard: false, seg: 16 }); });
    });
    // 雨鞋
    for (const [x, z] of [[0.086, 0.076], [-0.086, 0.076], [0.106, -0.112], [-0.106, -0.112]]) { L.B.turn('#F4C22F', [[0.043, 0.03], [0.045, 0.07], [0.047, 0.088], [0.05, 0.092], [0.05, 0.1], [0.043, 0.1]], { hard: false, p: [x, 0, z], seg: 18 }); L.B.turn('#D99B1E', [[0.049, 0.0895], [0.0525, 0.093], [0.0525, 0.0985], [0.049, 0.102]], { hard: false, p: [x, 0, z], seg: 18 }); }
    L.collar('#7DB6CF', 0.0115); L.B.put(surfaceGeo(blobSurf(0.021, 0.024, 0.018, [[0, PI / 2, 0.7, 0.5]]), 16, 14), '#7DB6CF', { p: L.onBody(0, 0.27, 0.02).p }).ball('#DDF1F8', [0.004, 0.007, 0.003], L.onBody(0, 0.27, 0.036).p.add(V([-0.008, 0, 0])), { w: 7, h: 6 }); // 雨滴墜子
  },
  // 花蓮：織紋頭帶、雙白羽、貝殼片、山豬牙項鍊、流蘇披肩
  hualien(L) {
    const red = '#B83A2D', blk = '#2B2320';
    L.body({ fluff: null }).face({ eyes: 'round', brow: 'up', mouth: 'smile', browColor: '#7A2A20' }).ears({ y: 0.105, x: 0.148 }).cap('#7F2A21').locks({ colors: ['#9E3428', red, '#7F2A21'], curl: 0.2, len: 0.125, skipTop: 0.05 }).tail();
    // 頭帶：貼著額頭一整圈
    const band = (e, c, r, l) => L.H.tube(c, Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU, q = (1 - cos(a)) / 2; return L.onHead(a, 0.62 + e + q * 0.1, l + q * 0.03).p; }), r, { closed: true, seg: 48, sides: 7 });
    band(-0.1, blk, 0.0075, 0.01); band(0, red, 0.012, 0.0095); band(0.1, blk, 0.0075, 0.01);
    for (let k = -4; k <= 4; k++) { const q = L.onHead(k * 0.24, 0.62 + 0.006 * k * k * 0.3, 0.0215); L.H.plate(k % 2 ? WHITE : '#F2C661', [[0, 0.0125], [0.0105, 0], [0, -0.0125], [-0.0105, 0]], 0.002, { p: q.p, face: q.n, bevel: 0.001 }); if (!(k % 2)) L.H.plate(red, [[0, 0.006], [0.005, 0], [0, -0.006], [-0.005, 0]], 0.002, { p: L.onHead(k * 0.24, 0.62 + 0.0018 * k * k, 0.0235).p, face: q.n, bevel: 0 }); }
    const vane = plateGeo([...petal(0.042, 0.15)], 0.003, 0.002);
    for (const [x, rz, s] of [[-0.03, 0.26, 1], [0.03, -0.26, 1], [0, 0, 1.06]]) L.H.at({ p: [x, 0.142, 0.045], r: [-0.22, 0, rz], s }, (C) => {
      if (!x) return; C.put(vane, WHITE).plate(blk, [[-0.0135, 0.118], [0.0135, 0.118], [0.004, 0.149], [0, 0.152], [-0.004, 0.149]], 0.0045, { bevel: 0.002 });
      C.tube('#D9C39A', [[0, -0.01, 0.004], [0, 0.12, 0.004]], 0.0022, { seg: 2, sides: 5 }); for (const y of [0.045, 0.075, 0.1]) for (const s2 of [-1, 1]) C.tube('#DCD3BE', [[0, y - 0.008, 0.0038], [s2 * 0.015, y + 0.003, 0.0038]], 0.0011, { seg: 1, sides: 4 });
    });
    for (const s of [-1, 1]) L.H.at({ p: L.onHead(s * 1.02, 0.6, 0.026).p, face: L.onHead(s * 0.9, 0.5).n }, (C) => { C.turn('#FFF6E4', [[0, -0.003], [0.021, -0.003], [0.0225, 0], [0.021, 0.003], [0, 0.003]], { r: [PI / 2, 0, 0], seg: 20 }); C.ball(red, [0.006, 0.006, 0.004], [0, 0, 0.003], { w: 8, h: 6 }); for (const x of [-0.008, 0, 0.008]) C.tube(x ? red : '#F2C661', [[x, -0.02, 0], [x * 1.2, -0.056, 0.002]], 0.003, { seg: 2, sides: 5 }); });
    // 披肩＋流蘇
    L.B.put(surfaceGeo((d) => { const p = L.bsLocal(d).multiplyScalar(1.04); p.y = max(p.y, 0.008 + 0.012 * d.z); return p; }, 30, 20), blk, { p: BODY_AT });
    const hem = (e, l) => Array.from({ length: 28 }, (_, i) => L.onBody((i / 28) * TAU, e, l).p); L.B.tube(red, hem(0.13, 0.0065), 0.008, { closed: true, seg: 48, sides: 6 }).tube('#F2C661', hem(0.25, 0.0065), 0.0035, { closed: true, seg: 48, sides: 5 });
    for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU, p = L.onBody(a, 0.12, 0.007).p; L.B.tube(k % 2 ? red : '#F2C661', [p, L.onBody(a, -0.06, 0.007).p], 0.0042, { seg: 2, sides: 5 }); }
    L.neck(17, { front: 0.42, back: 1, lift: 0.012 }).forEach((p, i) => L.B.ball([red, '#F2C661', '#3F78C6', WHITE][i % 4], 0.0095, p, { w: 9, h: 7 }));
    for (const [a, e, s] of [[0, 0.24, 1.15], [-0.2, 0.29, 0.95], [0.2, 0.29, 0.95], [-0.39, 0.36, 0.78], [0.39, 0.36, 0.78]]) { const q = L.onBody(a, e, 0.013); L.B.put(tubeGeo([[0, 0.018, 0], [0.003, -0.008, 0.007], [-0.003, -0.038, 0.003]], (t) => 0.0095 * (1 - t * 0.88), { seg: 8, sides: 8 }), '#FFF6E4', { p: q.p, s: [a > 0 ? -s : s, s, s] }).ball(red, 0.0078 * s, q.p.clone().add(V([0, 0.021 * s, 0])), { w: 8, h: 6 }); }
  },
  // 台東：條紋熱氣球＋吊籃、氣球布片色鬃毛、向日黃領巾
  taitung(L) {
    const S = ['#E07A5F', '#F2C661', '#4FA3A5', '#F6EBD2'];
    L.body({ fluff: null }).face({ eyes: 'round', mouth: 'open', iris: '#4FA3A5' }).ears().cap('#D0664B').puffs({ rings: [[1.36, 12, 1], [1.75, 12, 1.1], [2.25, 8, 1.15], [2.8, 4, 1.1]], colors: S, skipTop: 0.1 }).tail({ kind: 'ball' });
    L.H.at({ p: [0, 0.15, -0.002], r: [-0.05, 0, 0.05] }, (C) => {
      C.turn('#B07A45', [[0, 0], [0.026, 0], [0.032, 0.03], [0.028, 0.03]], { mod: (a) => squareMod(a) * 0.9, seg: 32 }); C.turn('#8A5A34', [[0.0315, 0.026], [0.0355, 0.03], [0.0315, 0.034]], { hard: false, mod: (a) => squareMod(a) * 0.9, seg: 32 }); for (const y of [0.009, 0.018]) C.turn('#96633A', [[0.0275 + y * 0.18, y - 0.0015], [0.0292 + y * 0.18, y], [0.0275 + y * 0.18, y + 0.0015]], { hard: false, mod: (a) => squareMod(a) * 0.9, seg: 32 });
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) C.tube('#6B4A2E', [[x * 0.027, 0.03, z * 0.027], [x * 0.03, 0.062, z * 0.03]], 0.0018, { seg: 1, sides: 5 });
      const prof = [[0.033, 0.056], [0.052, 0.074], [0.076, 0.103], [0.083, 0.128], [0.077, 0.152], [0.056, 0.172], [0.026, 0.183], [0.001, 0.185]], N = 12;
      for (let k = 0; k < N; k++) { const pos = [], idx = [], M = 3; prof.forEach(([r, y]) => { for (let i = 0; i <= M; i++) { const a = ((k + i / M) / N) * TAU, q = r * (1 + 0.045 * sin((i / M) * PI)); pos.push(sin(a) * q, y, cos(a) * q); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + M + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); } C.put(geoFrom(pos, idx), S[k % 4]); }
      C.turn('#E07A5F', [[0.0315, 0.052], [0.0355, 0.056], [0.034, 0.061]], { hard: false, seg: 24 }); C.ball('#FFE58A', [0.007, 0.011, 0.007], [0, 0.047, 0], { flat: true, w: 8, h: 6 });
    });
    L.bandana('#F2C661', { edge: '#4FA3A5' });
    const q = L.onBody(0, 0.12, 0.013); L.B.at({ p: q.p, face: q.n }, (C) => { for (let k = 0; k < 10; k++) C.tube('#E07A5F', [[cos(k / 10 * TAU) * 0.016, sin(k / 10 * TAU) * 0.016, 0], [cos(k / 10 * TAU) * 0.024, sin(k / 10 * TAU) * 0.024, 0]], 0.0024, { seg: 1, sides: 5 }); C.ball('#E07A5F', [0.0125, 0.0125, 0.004], [0, 0, 0]); }); // 太陽
  },
  // 澎湖：整圈天人菊花瓣當鬃毛（紅心黃尖）、仙人掌＋桃紅果、貝殼項鍊
  penghu(L) {
    L.body({ fluff: null }).face({ eyes: 'round', iris: '#3B82A6', mouth: 'smile', browColor: '#A8432E' }).ears({ y: 0.118, x: 0.12, z: 0.055, size: 0.92 }).cap('#A8382C');
    const yl = plateGeo([[-0.012, 0], [0.012, 0], [0.03, 0.09], [0.028, 0.128], [0.014, 0.116], [0, 0.134], [-0.014, 0.116], [-0.028, 0.128], [-0.03, 0.09]], 0.006, 0.004), rd = plateGeo([[-0.012, 0], [0.012, 0], [0.0265, 0.078], [0.012, 0.09], [0, 0.082], [-0.012, 0.09], [-0.0265, 0.078]], 0.012, 0.004);
    L.around([[1.28, 15, 0.92], [1.52, 15, 1.02], [1.92, 13, 1], [2.3, 11, 1], [2.72, 7, 1]], ({ p, d, k, ri, size }) => { const o = { ...L.comb(p, d, { base: 0.93, sweep: ri ? 0.35 : 0.12 }), s: size }; L.H.put(yl, k % 2 ? '#F6C94A' : '#F2B836', o).put(rd, k % 2 ? '#CF4632' : '#BF3B2B', o); }, { skipTop: 0.14 });
    L.H.at({ p: [0, 0.152, 0.035], r: [-0.02, 0, 0], s: 1.28 }, (C) => { // 仙人掌
      const pad = (p, s, rz, c) => C.at({ p, s, r: [0, 0, rz] }, (D) => { D.put(surfaceGeo(blobSurf(0.04, 0.056, 0.016, [[0, -PI / 2, -0.2, 0.6]]), 20, 16), c, { p: [0, 0.05, 0] }); for (const [x, y] of [[0, 0.03], [-0.017, 0.048], [0.017, 0.048], [0, 0.066], [-0.017, 0.08], [0.017, 0.08]]) for (const q of [-1, 1]) D.put(new THREE.ConeGeometry(0.0022, 0.0085, 5), WHITE, { p: [x, y, q * 0.0172], grow: [x * 6, 0.1, q] }); });
      pad([0, -0.01, 0], 1.05, 0.05, '#5C9E62'); pad([-0.032, 0.045, 0.002], 0.68, 0.72, '#6DB06F'); pad([0.034, 0.04, -0.002], 0.74, -0.7, '#4F8F58');
      const fruit = turnGeo([[0, 0], [0.012, 0.003], [0.0175, 0.016], [0.0165, 0.029], [0.012, 0.0345], [0, 0.031]], { hard: false, seg: 14 });
      for (const [x, y, r, s] of [[-0.006, 0.096, 0.1, 1.1], [0.024, 0.088, -0.5, 0.9], [-0.072, 0.09, 0.95, 0.85], [0.084, 0.088, -0.9, 0.95]]) { C.put(fruit, '#D6336C', { p: [x, y, 0], r: [0, 0, r], s }); C.at({ p: [x, y, 0], r: [0, 0, r], s }, (D) => { for (let k = 0; k < 5; k++) D.ball('#F7C948', [0.0052, 0.007, 0.0032], [cos(k / 5 * TAU) * 0.0075, 0.036, sin(k / 5 * TAU) * 0.0075], { w: 7, h: 5 }); }); }
    });
    L.tail({ kind: 'none' }); L.T.at({ p: [0, 0.125, -0.06], r: [-0.45, PI, 0] }, (C) => { for (let k = 0; k < 11; k++) C.put(yl, '#F6C94A', { grow: [cos(k / 11 * TAU), sin(k / 11 * TAU), 0], back: [0, 0, 1], s: 0.52 }).put(rd, '#CF4632', { grow: [cos(k / 11 * TAU), sin(k / 11 * TAU), 0], back: [0, 0, 1], s: 0.52 }); for (const q of [-1, 1]) C.ball('#7A2A20', [0.018, 0.018, 0.01], [0, 0, q * 0.003]); });
    L.neck(19, { front: 0.4, back: 0.95, lift: 0.006 }).forEach((p, i) => L.B.ball(i % 2 ? '#9FD0DE' : WHITE, 0.0085, p, { w: 9, h: 7 }));
    L.chest((C) => { // 扇貝
      const f = 7; for (let k = 0; k < f; k++) { const a = (k / (f - 1) - 0.5) * 2; C.put(tubeGeo([[0, -0.018, 0.002], [sin(a) * 0.02, -0.018 + cos(a) * 0.024, 0.0075], [sin(a) * 0.036, -0.018 + cos(a) * 0.046, 0.002]], (t) => 0.0025 + 0.0052 * t, { seg: 6, sides: 7 }), k % 2 ? '#F7D9CF' : '#F2B9AE'); }
      C.plate('#F2B9AE', [[-0.014, -0.022], [0.014, -0.022], [0.009, -0.013], [-0.009, -0.013]], 0.006);
    }, { el: 0.14, lift: 0.01 });
  },
  // 金門：風獅爺，紅披風、額頭「王」、大眼大口露齒、葫蘆與令旗
  kinmen(L) {
    const gr = '#3E6B4F';
    L.body({ fluff: null }).face({ eyes: 'wide', brow: 'up', browColor: '#2F5540', mouth: 'none', dot: null, iris: '#B5762B', muzzle: '#F7E7C0' }).ears({ y: 0.128 }).cap(gr).swirls({ line: '#8FBF8F', skipTop: 0.1 }).tail({ kind: 'swirl' });
    L.write('head', RED, 0, 0.42, 0.115, CH_WANG, 0.0046, 0.002);
    L.headPatch('#8C2F24', 0, -0.42, (a) => [cos(a) * 0.4, sin(a) * 0.125 + 0.05 * cos(a) * cos(a)], { lift: 0.002, segs: 34, rings: 5 });
    for (let k = -3; k <= 3; k++) if (k) { const q = L.onHead(k * 0.095 - Math.sign(k) * 0.045, -0.335 + 0.0045 * k * k, 0.004); L.H.plate(WHITE, roundRect(0.0125, 0.012, 0.003), 0.004, { p: q.p, face: q.n, bevel: 0.001 }); }
    for (const s of [-1, 1]) { const q = L.onHead(s * 0.29, -0.45, 0.003).p; L.H.tube(WHITE, [q, q.clone().add(V([s * 0.002, 0.017, 0.006])), q.clone().add(V([s * 0.005, 0.036, 0.004]))], (t) => 0.0085 * (1 - t * 0.88), { seg: 5, sides: 7 }); }
    L.headPatch(TONGUE, 0, -0.475, [0.13, 0.05], { lift: 0.004, dome: 0.004 });
    L.H.at({ p: [0, 0.148, 0.004], r: [-0.12, 0, 0] }, (C) => { // 小金冠
      C.turn(GOLD, [[0.07, 0], [0.078, 0.004], [0.075, 0.03], [0.068, 0.03]], { seg: 26 }); const t = plateGeo(petal(0.036, 0.056), 0.006, 0.003); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; C.put(t, GOLD, { p: [sin(a) * 0.071, 0.018, cos(a) * 0.071], face: [sin(a), 0.2, cos(a)] }).ball(k % 2 ? '#4E9A78' : RED, [0.007, 0.009, 0.005], [sin(a) * 0.075, 0.042, cos(a) * 0.075], { face: [sin(a), 0, cos(a)], w: 9, h: 7 }); }
      C.turn('#A93425', [[0.069, 0.028], [0.058, 0.056], [0.03, 0.074], [0, 0.079]], { hard: false, seg: 22 }); C.ball(GOLD, 0.0165, [0, 0.087, 0]);
    });
    cape(L, '#C8402F', GOLD);
    L.B.at({ p: [-0.178, 0, 0.082], r: [0, 0, 0.07] }, (C) => { // 令旗
      C.tube('#8A5A34', [[0, 0, 0], [0, 0.335, 0]], 0.006, { seg: 2, sides: 8 }); C.ball(GOLD, [0.0085, 0.0165, 0.0085], [0, 0.348, 0]); C.plate(GOLD, [[0, 0.325], [-0.098, 0.27], [0, 0.215]], 0.004, { bevel: 0.002 }).plate('#3E6B4F', [[-0.004, 0.314], [-0.078, 0.27], [-0.004, 0.226]], 0.008, { bevel: 0.001 }); });
    L.B.at({ p: [0.158, 0.105, 0.085] }, (C) => gourd(C, [0, 0, 0], 1.15));
  },
  // 連江：台灣穿山甲，全身鱗甲、長吻、捧著發光的藍眼淚
  matsu(L) {
    const c1 = '#A6754B', c2 = '#8A5B36', blue = '#55C8FF';
    L.coat = '#D9B48A'; L.belly = '#F3E2C8';
    L.hs = blobSurf(0.166, 0.15, 0.15, [[0, -0.2, 0.62, 0.3], [0.85, -0.25, 0.07, 0.45], [-0.85, -0.25, 0.07, 0.45], [0, 0.7, 0.03, 0.5], [0, -0.6, 0.05, 0.35]]); // 長吻
    L.body().face({ eyes: 'round', iris: '#3B82C4', mouth: 'smile', brow: 'none', dot: null, nose: '#5C402C' }).ears({ y: 0.092, x: 0.15, z: 0.045, size: 0.72, color: '#D9B48A' });
    const sc = plateGeo([[-0.02, -0.01], [0.02, -0.01], [0.036, 0.03], [0.028, 0.058], [0, 0.078], [-0.028, 0.058], [-0.036, 0.03]], 0.007, 0.004), tip = plateGeo([[-0.02, 0.0585], [0, 0.0535], [0.02, 0.0585], [0, 0.0765]], 0.0095, 0.0035);
    const scale = (C, p, n, down, s, k) => { const o = { p, grow: V(down).addScaledVector(V(n), 0.32), back: n, s }; C.put(sc, k % 2 ? c1 : c2, o); C.put(tip, k % 3 === 0 ? blue : '#C89A6A', { ...o, flat: k % 3 === 0 }); };
    // 頭盔鱗片：從額頭一路往後疊
    L.cap(c2, 1.05); for (let r = 0; r < 8; r++) { const e = 0.62 + r * 0.33, n = [5, 7, 8, 8, 8, 8, 7, 5][r]; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 0.33 + (r % 2 ? 0.02 : 0); const d = V([sin(u * 1.0), cos(u) * sin(e), cos(u) * cos(e)]); const p = L.hs(d).multiplyScalar(1.05); const t = V([0, cos(e), -sin(e)]).negate(); scale(L.H, p, d, t.negate().toArray(), 0.92, k + r); } }
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const e = 0.38 - k * 0.27, d = dir(s * (1.22 + k * 0.03), e); scale(L.H, L.hs(d).multiplyScalar(1.02), d, [s * 0.65, -0.1 - k * 0.12, -0.6], 0.92, k + 1); } // 兩頰
    // 背甲
    for (let r = 0; r < 8; r++) { const z = max(-0.96, 0.62 - r * 0.235); for (let k = -3; k <= 3; k++) { const u = (k + (r % 2 ? 0.5 : 0)) * 0.4; if (abs(u) > 1.45) continue; const d = V([sin(u) * sqrt(1 - z * z * 0.8), cos(u) * sqrt(1 - z * z * 0.8), z]).normalize(); if (r === 7 && abs(k) > 1) continue; scale(L.B, L.bsLocal(d).add(V(BODY_AT)).addScaledVector(d, 0.002), d, [d.x * 0.15, -0.12 + (z < -0.4 ? -0.5 : 0), -1], 1, k + r + 4); } }
    // 大尾巴
    const tc = new THREE.CatmullRomCurve3([[0, -0.02, 0.05], [0, -0.03, -0.04], [0, 0, -0.13], [0, 0.07, -0.19], [0, 0.145, -0.185]].map(V)), W = (t) => 0.062 * (1 - t * 0.62);
    L.T.tube(L.coat, [0, 0.25, 0.5, 0.75, 1].map((t) => tc.getPointAt(t)), W, { seg: 16, sides: 12, flat: 0.6, hint: [0, 1, 0.4] });
    for (let r = 0; r < 9; r++) { const t = 0.04 + r * 0.108, P = tc.getPointAt(t), T = tc.getTangentAt(t), X = V([1, 0, 0]), N = X.clone().cross(T).negate().normalize(); if (N.y < 0 && t < 0.4) N.negate(); for (const u of r % 2 ? [-0.95, -0.32, 0.32, 0.95] : [-1.25, -0.62, 0, 0.62, 1.25]) { const n = N.clone().multiplyScalar(cos(u)).addScaledVector(X, sin(u)); scale(L.T, P.clone().addScaledVector(X, sin(u) * W(t) * 0.95).addScaledVector(N, cos(u) * W(t) * 0.6), n, T, 0.78 * (1 - t * 0.42), r + round(u * 2) + 6); } }
    L.chest((C) => { // 藍眼淚
      C.put(surfaceGeo(blobSurf(0.034, 0.036, 0.034, [[0, PI / 2, 0.62, 0.42]]), 22, 18), blue, { flat: true }).ball('#C9F1FF', [0.009, 0.0125, 0.005], [-0.012, 0.01, 0.0285], { flat: true, w: 10, h: 8 }).ball('#2F9FE8', [0.026, 0.012, 0.012], [0.002, -0.02, 0.0225], { flat: true, w: 14, h: 8 });
      for (const [x, y, z, s] of [[-0.052, 0.034, 0.008, 1], [0.054, 0.026, 0.006, 0.8], [0.044, -0.03, 0.012, 0.65], [-0.046, -0.026, 0.012, 0.6]]) C.ball('#8FE0FF', 0.0078 * s, [x, y, z], { flat: true, w: 8, h: 6 });
    }, { el: 0.04, lift: 0.036 });
  },
};
