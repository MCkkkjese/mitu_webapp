/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 專注模式的淡色：直接畫在地圖的地面上，從小人腳下像水彩一樣往外染開
  不是蓋在畫面上的網頁元素，所以介面（按鈕、卡片、導覽列）完全不受影響；每一格只多畫一個四邊形，不會卡。
    wave(中心, 做完)  往外染；near(點) 可以問「染到那裡了沒」
    full()            直接全部變淡（不播動畫）
    clear(中心)       從小人腳下刷回原本的顏色
    off()             整片慢慢恢復原本的顏色
*/
const ALPHA = 0.8, MS = 1050, OFF_MS = 650, HALF = 60000;
export function addVeil(map, maplibregl, before) {
  let base = 0, from = 0, offAt = 0, wave = null, prog, vao, u = {};
  const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos((b[1] * Math.PI) / 180), (a[1] - b[1]) * 111320);
  const radius = () => { const t = Math.min(1, (performance.now() - wave.t0) / MS); return 4 + wave.far * t * t * (0.35 + 0.65 * t); }; // 遠處看起來比較擠，越外面走越快，畫面上才會一樣快
  const finish = () => { if (!wave) return; const w = wave; wave = null; clearTimeout(w.timer); base = w.inv ? 0 : 1; map.triggerRepaint(); w.done?.(); };
  map.addLayer({
    id: 'focus-veil', type: 'custom', renderingMode: '2d',
    onAdd(m, gl) {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      prog = gl.createProgram();
      gl.attachShader(prog, make(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;uniform mat4 m;out vec2 q;void main(){q=p;gl_Position=m*vec4(p,0.,1.);}'));
      gl.attachShader(prog, make(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;in vec2 q;uniform float r,base,k,ring,inv;out vec4 c;
void main(){float d=length(q),soft=r*.3+5.,s=smoothstep(r-soft,r,d),a=mix(max(base,1.-s),s,inv),e=(d-r+soft*.55)/(soft*.42),o=ring*.6*exp(-e*e);
a=max(a*${ALPHA.toFixed(2)},o)*k;c=vec4(mix(vec3(.976,.961,.922),vec3(.92,.66,.46),o)*a,a);}`));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error('veil', gl.getProgramInfoLog(prog));
      for (const n of ['m', 'r', 'base', 'k', 'ring', 'inv']) u[n] = gl.getUniformLocation(prog, n);
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-HALF, -HALF, HALF, -HALF, -HALF, HALF, HALF, HALF]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    },
    render(gl, a) {
      const now = performance.now();
      let k = 1;
      if (offAt) { k = Math.max(0, 1 - (now - offAt) / OFF_MS); k = from * k * k * (3 - 2 * k); if (!k) { offAt = 0; base = 0; } }
      if (!wave && !base) return;
      const g = wave ? wave.at : map.getCenter().toArray(), c = maplibregl.MercatorCoordinate.fromLngLat(g, 0), s = c.meterInMercatorCoordinateUnits(), P = a.defaultProjectionData.mainMatrix, M = new Float32Array(16);
      for (let i = 0; i < 4; i++) { M[i] = P[i] * s; M[4 + i] = -P[4 + i] * s; M[8 + i] = P[8 + i] * s; M[12 + i] = P[i] * c.x + P[4 + i] * c.y + P[12 + i]; } // 以中心為原點、單位是公尺
      const t = wave ? Math.min(1, (now - wave.t0) / MS) : 1;
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(u.m, false, M); gl.uniform1f(u.r, wave ? radius() : 1); gl.uniform1f(u.base, base); gl.uniform1f(u.k, k); gl.uniform1f(u.inv, wave?.inv ? 1 : 0); gl.uniform1f(u.ring, wave ? Math.min(1, t * 8) * Math.min(1, (1 - t) * 4) : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
      if (wave && t >= 1) setTimeout(finish, 0);
      if (wave || offAt) map.triggerRepaint();
    },
  }, before);
  return {
    wave(at, done, inv = false) {
      if (wave) { clearTimeout(wave.timer); if (wave.inv) base = 0; }
      if (offAt) { offAt = 0; base = 0; }
      const mpp = (78271.5 * Math.cos((at[1] * Math.PI) / 180)) / 2 ** map.getZoom();
      wave = { at, done, inv, far: mpp * map.getCanvas().clientHeight * 3.2, t0: performance.now(), timer: setTimeout(finish, MS + 500) }; // 畫面沒在畫（切到背景）也要做完
      map.triggerRepaint();
    },
    move(at) { if (wave) wave.at = at; }, // 刷到一半才抓到真正的位置：中心跟著小人
    passed: (p) => (wave ? metres(p, wave.at) - radius() * 0.8 : null), // 小於 0：已經染過了
    clear(at) { if (wave && !wave.inv) { this.off(); return; } if (!base || offAt || wave) return; this.wave(at, null, true); },
    full() { if (wave && !wave.inv) return; if (wave) { clearTimeout(wave.timer); wave = null; } offAt = 0; base = 1; map.triggerRepaint(); },
    off() { if (wave?.inv) return; if (wave) { clearTimeout(wave.timer); wave = null; base = 1; } if (!base || offAt) return; from = 1; offAt = performance.now(); map.triggerRepaint(); },
  };
}
