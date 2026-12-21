/* =========================================================
   ארגז כלים משותף לכל הסצנות: רעש, קנבסים, בניית משטחים,
   תאורת סטודיו ומיפוי צבע ששומר על צבעי האוכל
   ========================================================= */
import * as THREE from 'three';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const R = mulberry32(20261116);
export const rnd = (a, b) => a + R() * (b - a);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a, b, d) => hash3(xi + a, yi + b, zi + d);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
           l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => vnoise(x, y, z) * 0.55 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

export function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, { repeat, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export function speckle(x, w, h, n, colors, rMin, rMax, alpha) {
  for (let i = 0; i < n; i++) {
    x.globalAlpha = alpha * rnd(0.3, 1); x.fillStyle = colors[(R() * colors.length) | 0];
    x.beginPath(); x.arc(R() * w, R() * h, rnd(rMin, rMax), 0, 7); x.fill();
  }
  x.globalAlpha = 1;
}
export function spot(x, px, py, rx, ry, color, alpha, hard = 0.55) {
  x.save(); x.translate(px, py); x.scale(1, ry / rx);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, color); g.addColorStop(hard, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = alpha; x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill();
  x.restore(); x.globalAlpha = 1;
}
export function noiseCanvas(size, scale, lo, hi) {
  const c = cnv(size, size), x = c.getContext('2d'), img = x.createImageData(size, size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const v = lo + (hi - lo) * fbm(i / scale, j / scale, 3.7) + (R() - 0.5) * 18;
    const k = (j * size + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
export function std(p) { const m = new THREE.MeshStandardMaterial(p); m.envMapIntensity = p.envMapIntensity ?? 0.35; return m; }
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { return mulberry32(seed); }

/* ---------- משטח פרמטרי: fn(u,v) → { p:[x,y,z], c:[r,g,b], t:[u,v] } ---------- */
export function param(nu, nv, fn, { wrap = false, flip = false } = {}) {
  const pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const o = fn(wrap && i === nu ? 0 : i / nu, j / nv);
    pos.push(...o.p); col.push(...(o.c || [1, 1, 1])); uv.push(...(o.t || [0.01, 0.01]));
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    flip ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal;
  if (wrap) for (let j = 0; j <= nv; j++) {                     // בלי תפר בחיבור
    const a = j, b = nu * (nv + 1) + j, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  for (const j of [0, nv]) {                                    // קוטב: נקודה אחת — נורמל אחד
    const x0 = pos[j * 3], y0 = pos[j * 3 + 1], z0 = pos[j * 3 + 2], k = Math.floor(nu / 2) * (nv + 1) + j;
    if (Math.hypot(pos[k * 3] - x0, pos[k * 3 + 1] - y0, pos[k * 3 + 2] - z0) > 1e-5) continue;
    const v = new THREE.Vector3();
    for (let i = 0; i <= nu; i++) { const q = i * (nv + 1) + j; v.x += n.getX(q); v.y += n.getY(q); v.z += n.getZ(q); }
    v.normalize(); for (let i = 0; i <= nu; i++) n.setXYZ(i * (nv + 1) + j, v.x, v.y, v.z);
  }
  return g;
}
export function mergeGeos(list) {
  const out = new THREE.BufferGeometry(), idx = []; let base = 0;
  for (const g of list) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx.push(I[i] + base); base += g.attributes.position.count; }
  for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) {
    const a = new Float32Array(base * n); let o = 0;
    for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, n));
  }
  out.setIndex(idx); return out;
}
const _c = new THREE.Color();
export const rgb = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ---------- מיפוי צבע: Khronos Neutral — צבעי האוכל נשארים נכונים, רק הברק מתעגל ---------- */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,
  `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float x = min(color.r, min(color.g, color.b));
    float off = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= off;
    float peak = max(color.r, max(color.g, color.b));
    if (peak < 0.72) return color;
    float d = 1.0 - 0.72, np = 1.0 - d * d / (peak + d - 0.72);
    color *= np / peak;
    return mix(color, vec3(np), 1.0 - 1.0 / (0.15 * (peak - np) + 1.0));
  }`);
export function setupRenderer(r, exposure = 1) {
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = exposure;
}

/* ---------- סביבת סטודיו: חלון רך גדול, פס אור צדדי וחום של טאבון — נותנת השתקפויות של צילום אוכל ---------- */
export function studioEnv(renderer) {
  const s = new THREE.Scene(), B = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#8a7560').multiplyScalar(0.55), side: THREE.BackSide })));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(19, 32), B('#4a3222', 0.5)); floor.rotation.x = -Math.PI / 2; floor.position.y = -3; s.add(floor);
  const panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), B(c, k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  for (const dx of [-2.1, 2.1]) for (const dy of [-1.6, 1.6]) panel(3.9, 2.9, -7 + dx * 0.8, 9 + dy * 0.6, -4 + dy, '#fff3e2', 9);   // חלון מחולק לארבע
  panel(1.4, 8, 10, 4, 2, '#ffe9d0', 5);
  panel(9, 1.4, 1, 3, -11, '#ff9a4a', 4);
  panel(7, 4, 2, 6, 11, '#ffe6cc', 1.4);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.015).texture;
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}
