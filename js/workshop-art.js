/* =========================================================
   מצייר פיצה לפי מתכון ומחזיר תמונה שקופה — אותו מנוע של האתר,
   עם עוד תוספות, רטבים, פיצת חצי־חצי וצורת לב
   ========================================================= */
import * as THREE from 'three';
import { R, rnd, lerp, clamp01, smooth, fbm, cnv, tex, spot, param, mergeGeos, rgb, mixc, setupRenderer, studioEnv, rng } from './kit3d.js?v=79';
import { makePizzaBody, RS } from './pizza3d.js?v=79';
import { makePiece, setBake, part, blob, cuboid, ringGeo, rrect, phys, nz, FOOT } from './toppings3d.js?v=79';
import { PANTRY } from './workshop-pantry.js?v=79';
import { makeDoughBall } from './props3d.js?v=79';

const TAU = Math.PI * 2, S = Math.sin, C = Math.cos, FLAT = RS * 1.88;
const G = {}, wet = (r = 0.36, c = 0.4) => phys({ roughness: r, clearcoat: c, clearcoatRoughness: 0.2, side: THREE.DoubleSide });

/* ---------- תוספות נוספות ---------- */
/* פרוסה עגולה: פנים מצוירות, קליפה בצבע אחר */
function slice(rad, th, rim, draw, { wob = 0.03, cup = 0, rough = 0.45, coat = 0.3 } = {}) {
  const c = cnv(256, 256), x = c.getContext('2d'); draw(x, 256); x.fillStyle = '#fff'; x.fillRect(0, 232, 24, 24); const map = tex(c), rc = rgb(rim);
  const geo = [0, 1].map((k) => { const rr = (a) => rad * (1 + wob * S(a * 2 + k) + wob * 0.5 * S(a * 5 + k));
    const y = (a, q) => 0.012 + cup * q * q + 0.006 * S(a * 2 + k) * q;
    const face = param(40, 10, (u, v) => { const a = u * TAU, r = rr(a) * v; return { p: [C(a) * r, y(a, v) + th, S(a) * r], t: [0.5 + C(a) * v * 0.47, 0.5 - S(a) * v * 0.47] }; }, { wrap: true, flip: true });
    const edge = param(40, 6, (u, v) => { const a = u * TAU, t = v * Math.PI, r = rr(a) + S(t) * th * 0.6; return { p: [C(a) * r, y(a, 1) + th * C(t), S(a) * r], c: rc, t: [0.02, 0.02] }; }, { wrap: true, flip: true });
    return mergeGeos([face, edge]); });
  return { geo, mat: phys({ map, bumpMap: map, bumpScale: 0.8, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.25, side: THREE.DoubleSide }) };
}
const fill = (x, W, c) => { x.fillStyle = c; x.fillRect(0, 0, W, W); };
const dots = (x, W, n, cols, a, b, al) => { for (let i = 0; i < n; i++) spot(x, rnd(0, W), rnd(0, W), rnd(a, b), rnd(a, b), cols[(R() * cols.length) | 0], al, 0.3); };
const chunk = (X, Y, Z, a, b, burn, k, w = 0.12) => cuboid(X, Y, Z, Y * 0.45, 12, (o, d) => { const n = nz(o[0] * 24, o[1] * 24, o[2] * 24, k) * w; return [o[0] + d[0] * n + o[2] * 0.2, Y * 0.9 + o[1] + d[1] * n, o[2] + d[2] * n]; },
  (o, e) => mixc(mixc(rgb(a), rgb(b), clamp01(0.4 + nz(o[0] * 50, o[1] * 50, o[2] * 50, k) * 2)), rgb(burn), clamp01(e * 0.6 + nz(o[0] * 30, 2, o[2] * 30, k) * 1.4)));
const lump = (s, a, b, k, r = 0.5) => blob(18, 12, (d) => { const w = 1 + nz(d[0] * 2, d[1] * 2, d[2] * 2, k) * r; return [d[0] * s[0] * w, s[1] * 0.8 + d[1] * s[1] * w, d[2] * s[2] * w]; }, (d) => mixc(rgb(a), rgb(b), clamp01(0.5 + nz(d[0] * 4, d[1] * 4, d[2] * 4, k) * 2.4)));
const cluster = (n, spread, make) => mergeGeos(Array.from({ length: n }, (_, i) => { const g = make(i), a = i * 2.4, r = Math.sqrt((i + 0.3) / n) * spread; g.rotateY(rnd(0, 6)); g.translate(C(a) * r, rnd(0, 0.006), S(a) * r); return g; }));
/* רצועה קשתית (פלפל, אספרגוס) */
const strip = (L, w, h, bend, a, b, k) => param(26, 10, (u, v) => { const t = (u - 0.5) * L, q = v * TAU, e = Math.pow(S(Math.PI * clamp01(u * 0.96 + 0.02)), 0.35), n = 1 + nz(u * 6, v * 2, 1, k) * 0.3, th = t * bend, cx = bend ? S(th) / bend : t, cz = bend ? (1 - C(th)) / bend : 0, o = C(q) * w * e * n; return { p: [cx - S(th) * o, h + S(q) * h * e, cz + C(th) * o], c: mixc(rgb(a), rgb(b), clamp01(0.45 + nz(u * 9, v * 4, 3, k) * 2.2)) }; }, { flip: true });
const leaf = (L, W, a, b, k, lobes = 0) => param(18, 26, (u, v) => { const s = u * 2 - 1, w = W * Math.pow(S(Math.PI * Math.pow(v, 0.8)), 0.8) * (1 - lobes * 0.5 * (0.5 + 0.5 * S(v * 26))) + 0.002, x = s * w; return { p: [x + 0.02 * S(v * 3 + k), 0.03 + 0.03 * S(v * 3.4 + k) + 0.02 * Math.abs(s) + 0.006 * S(v * 20 + s * 4), (v - 0.5) * L], c: mixc(rgb(a), rgb(b), clamp01(smooth(0.22, 0.02, Math.abs(s)) * 0.8 + nz(x * 40, v * 6, 1, k))) }; });

const MAKE = {
  pineapple: () => ({ geo: [0, 1, 2].map((k) => chunk(0.085, 0.028, 0.055, '#fbd23c', '#f0b51c', '#b8700e', k, 0.03)), mat: wet(0.28, 0.6), n: 17, foot: 0.09 }),
  egg: () => ({ geo: [0, 1].map((k) => mergeGeos([
    param(56, 18, (u, v) => { const a = u * TAU, r = (0.27 + 0.05 * S(a * 2 + k) + 0.03 * S(a * 5 + k * 2) + 0.012 * S(a * 11)) * v; return { p: [C(a) * r, 0.02 + 0.026 * (1 - v ** 4) + 0.008 * fbm(C(a) * r * 14, 1, S(a) * r * 14), S(a) * r], c: mixc(rgb('#fbf8ef'), rgb('#c98a3c'), smooth(0.9, 1, v) * (0.4 + 0.5 * vnear(a, k))) }; }, { wrap: true, flip: true }),
    param(40, 16, (u, v) => { const a = u * TAU, t = v * Math.PI / 2; return { p: [C(a) * S(t) * 0.105, 0.035 + C(t) * 0.062, S(a) * S(t) * 0.105], c: mixc(rgb('#f5a51a'), rgb('#ee8f10'), v) }; }, { wrap: true, flip: true })])), mat: wet(0.22, 0.8), n: 3, foot: 0.27, max: 0.7, fresh: true }),
  eggplant: () => ({ ...slice(0.17, 0.014, '#2a1030', (x, W) => { fill(x, W, '#c9a468'); dots(x, W, 90, ['#b0854a', '#dcc088', '#8a5a2a'], 6, 24, 0.4); for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), r = W * rnd(0.12, 0.34); x.fillStyle = '#8a6030'; x.beginPath(); x.ellipse(W / 2 + C(a) * r, W / 2 + S(a) * r, 4, 2, a, 0, 7); x.fill(); } x.strokeStyle = 'rgba(52,24,10,.6)'; x.lineWidth = 12; for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(20, W / 2 + i * 62 - 14); x.lineTo(W - 20, W / 2 + i * 62 + 14); x.stroke(); } }), n: 7, foot: 0.17 }),
  zucchini: () => ({ ...slice(0.115, 0.01, '#2f5a1a', (x, W) => { fill(x, W, '#dfe0a0'); dots(x, W, 60, ['#c9d084', '#eeeec0', '#b98a44'], 6, 20, 0.35); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = W * 0.24; x.fillStyle = '#b8b870'; x.beginPath(); x.ellipse(W / 2 + C(a) * r, W / 2 + S(a) * r, 9, 4, a, 0, 7); x.fill(); } }), n: 11, foot: 0.115 }),
  salami: () => ({ ...slice(0.14, 0.008, '#7a1a0e', (x, W) => { fill(x, W, '#b03420'); dots(x, W, 110, ['#e09a7c', '#7c1a0c', '#f0c8ae'], 5, 13, 0.95); dots(x, W, 12, ['#5a1408'], 10, 26, 0.3); }, { cup: 0.035, coat: 0.6, rough: 0.32 }), n: 10, foot: 0.14 }),
  potato: () => ({ ...slice(0.125, 0.008, '#a8712c', (x, W) => { fill(x, W, '#efd48a'); dots(x, W, 60, ['#d9a84c', '#f7e6ae', '#b87a2a'], 8, 26, 0.4); }), n: 10, foot: 0.125 }),
  beet: () => ({ ...slice(0.12, 0.009, '#4a0c22', (x, W) => { fill(x, W, '#8a1638'); for (let i = 1; i < 6; i++) { x.strokeStyle = i % 2 ? '#a83258' : '#6a0e2a'; x.lineWidth = 9; x.beginPath(); x.arc(W / 2, W / 2, i * 20, 0, 7); x.stroke(); } }), n: 9, foot: 0.12 }),
  pear: () => ({ ...slice(0.12, 0.009, '#b8a040', (x, W) => { fill(x, W, '#f4e6b4'); dots(x, W, 50, ['#e2c67c', '#fbf3d2', '#c98e40'], 8, 22, 0.35); }), n: 9, foot: 0.12 }),
  carrot: () => ({ ...slice(0.08, 0.009, '#c85a10', (x, W) => { fill(x, W, '#ee8420'); x.fillStyle = '#f6a040'; x.beginPath(); x.arc(W / 2, W / 2, 54, 0, 7); x.fill(); }), n: 13, foot: 0.08 }),
  avocado: () => ({ geo: [0, 1, 2].map((k) => strip(0.24, 0.036, 0.016, 5, '#dfe08a', '#8fae3a', k)), mat: wet(0.4, 0.3), n: 9, foot: 0.11, fresh: true }),
  peppers: () => ({ geo: [0, 1, 2].map((k) => strip(0.32 + k * 0.03, 0.03, 0.017, 4.4 + k, '#d42a14', '#9a1408', k)), mat: wet(0.26, 0.7), n: 16, foot: 0.11 }),
  pepperY: () => ({ geo: [0, 1, 2].map((k) => strip(0.33, 0.03, 0.017, 4.4 + k, '#f2b21c', '#dc860e', k)), mat: wet(0.26, 0.7), n: 12, foot: 0.11 }),
  pepperG: () => ({ geo: [0, 1, 2].map((k) => strip(0.33, 0.03, 0.017, 4.4 + k, '#5a9a26', '#336a14', k)), mat: wet(0.26, 0.7), n: 12, foot: 0.11 }),
  greens: () => ({ geo: [0, 1, 2].map((k) => strip(0.34, 0.017, 0.017, 1.2, '#6a9a30', '#3c661a', k)), mat: wet(0.36, 0.4), n: 11, foot: 0.12 }),
  leaves: () => ({ geo: [0, 1, 2, 3].map((k) => leaf(0.36, 0.062, '#3a7420', '#8ab85a', k, 1)), mat: wet(0.46, 0.2), n: 20, foot: 0.08, fresh: true }),
  spinach: () => ({ geo: [0, 1, 2].map((k) => leaf(0.26, 0.09, '#2a5c1c', '#76a04a', k)), mat: wet(0.42, 0.3), n: 13, foot: 0.1, fresh: true }),
  herbs: () => ({ geo: [0, 1].map((k) => cluster(6, 0.09, (i) => leaf(0.055, 0.016, '#3a7a20', '#6aa03a', i + k))), mat: wet(0.5, 0.1), n: 22, foot: 0.04, fresh: true }),
  nuts: () => ({ geo: [0, 1, 2].map((k) => cluster(4, 0.055, (i) => lump([0.034, 0.017, 0.019], '#ecd09a', '#b87a34', i + k * 5, 0.25))), mat: wet(0.45, 0.2), n: 16, foot: 0.06 }),
  sesame: () => ({ geo: [0, 1].map((k) => cluster(14, 0.13, (i) => lump([0.011, 0.005, 0.007], '#f2e0b0', '#c89a54', i + k, 0.2))), mat: wet(0.5, 0.1), n: 17, foot: 0.05 }),
  capers: () => ({ geo: [0, 1].map((k) => cluster(4, 0.06, (i) => lump([0.02, 0.018, 0.02], '#6a7a30', '#4a5a20', i + k, 0.2))), mat: wet(0.35, 0.4), n: 13, foot: 0.06 }),
  parmesan: () => ({ geo: [0, 1, 2].map((k) => param(16, 8, (u, v) => { const x = (u - 0.5) * 0.22, z = (v - 0.5) * 0.09 * (1 + 0.3 * S(u * 8 + k)); return { p: [x, 0.03 + 0.03 * S(u * 4 + k) + 0.012 * S(v * 5 + k), z], c: mixc(rgb('#f7e9bc'), rgb('#e6c980'), clamp01(0.4 + nz(x * 40, 1, z * 40, k) * 2)) }; })), mat: wet(0.55, 0.1), n: 13, foot: 0.09, fresh: true }),
  goat: () => ({ geo: [0, 1, 2].map((k) => lump([0.08, 0.036, 0.066], '#fbf8f0', '#eadfc6', k, 0.7)), mat: wet(0.6, 0.15), n: 11, foot: 0.08 }),
  salmon: () => ({ geo: [0, 1, 2].map((k) => param(26, 10, (u, v) => { const x = (u - 0.5) * 0.32, z = (v - 0.5) * 0.15 * (1 + 0.25 * S(u * 6 + k)), f = Math.abs(S(u * 16 + v * 3)); return { p: [x, 0.035 + 0.026 * S(u * 7 + k) + 0.02 * S(v * 4 + u * 5), z], c: mixc(rgb('#f08a5a'), rgb('#fbd2b4'), smooth(0.25, 0.02, f)) }; })), mat: wet(0.28, 0.6), n: 8, foot: 0.14, fresh: true }),
  anchovy: () => ({ geo: [0, 1].map((k) => strip(0.34, 0.02, 0.009, 2 + k * 2, '#7a5a44', '#b89a80', k)), mat: wet(0.24, 0.8), n: 9, foot: 0.12 }),
  meat: () => ({ geo: [0, 1, 2].map((k) => cluster(5, 0.07, (i) => lump([0.036, 0.024, 0.032], '#7a4022', '#4a2210', i + k * 6, 1))), mat: wet(0.5, 0.35), n: 15, foot: 0.09 }),
  chicken: () => ({ geo: [0, 1, 2].map((k) => chunk(0.075, 0.03, 0.042, '#e6bd84', '#c98f4c', '#7a441a', k, 0.07)), mat: wet(0.48, 0.25), n: 13, foot: 0.085 }),
  broccoli: () => ({ geo: [0, 1].map((k) => mergeGeos([strip(0.1, 0.02, 0.02, 0, '#9ab85a', '#7a9a3a', k).translate(-0.04, 0, 0), ...[0, 1, 2, 3, 4, 5].map((i) => lump([0.034, 0.032, 0.034], '#3c6a1e', '#28500f', i + k, 1.4).translate(0.03 + 0.035 * C(i), 0.006 * i, 0.045 * S(i * 1.7)))])), mat: wet(0.7, 0.05), n: 10, foot: 0.09 }),
  artichoke: () => ({ geo: [0, 1].map((k) => mergeGeos([0, 1, 2, 3].map((i) => lump([0.07 - i * 0.008, 0.013, 0.036], i % 2 ? '#c9c07a' : '#a8a258', '#7a6a2a', i + k, 0.4).rotateY((i - 1.5) * 0.38).translate(0, i * 0.009, 0)))), mat: wet(0.4, 0.4), n: 10, foot: 0.09 }),
  berries: () => ({ geo: [0, 1, 2].map((k) => cluster(2, 0.04, (i) => lump([0.066, 0.042, 0.052], '#d8202c', '#9a0e1a', i + k * 3, 0.2))), mat: wet(0.22, 0.8), n: 14, foot: 0.08, fresh: true }),
  blueberry: () => ({ geo: [0, 1, 2].map((k) => cluster(3, 0.05, (i) => lump([0.034, 0.03, 0.034], '#38305e', '#221a3c', i + k * 3, 0.15))), mat: wet(0.4, 0.3), n: 12, foot: 0.08, fresh: true }),
  chocolate: () => ({ geo: [0, 1, 2].map((k) => chunk(0.046, 0.022, 0.04, '#4a2412', '#341608', '#220c04', k, 0.03)), mat: wet(0.3, 0.5), n: 18, foot: 0.055 }),
  marsh: () => ({ geo: [0, 1].map((k) => chunk(0.05, 0.042, 0.05, '#fdf8f2', '#f6e6d8', '#d8a46c', k, 0.02)), mat: wet(0.6, 0.1), n: 15, foot: 0.07 }),
  artif: () => ({ geo: [0, 1].map((k) => cluster(9, 0.13, (i) => lump([0.02, 0.006, 0.006], ['#e84a6a', '#f2c02a', '#4aa8d8', '#6abf4a', '#f08ac0'][i % 5], ['#e84a6a', '#f2c02a', '#4aa8d8', '#6abf4a', '#f08ac0'][i % 5], i, 0))), mat: wet(0.3, 0.5), n: 17, foot: 0.05, fresh: true })
};
function vnear(a, k) { return 0.5 + 0.5 * S(a * 3 + k * 2) * S(a * 7 + 1); }
/* ---------- צורות כלליות למזווה: צורה + צבעים + מידות ---------- */
const bit = (s, a, b, k) => blob(8, 6, (d) => { const w = 1 + nz(d[0] * 2, d[1] * 2, d[2] * 2, k) * 0.5; return [d[0] * s * w * 1.2, s * 0.7 + d[1] * s * 0.8 * w, d[2] * s * w]; }, () => mixc(rgb(a), rgb(b), R()));
const ribbon = (L, W, a, b, k) => param(26, 12, (u, v) => { const x = (u - 0.5) * L, e = 1 - 0.35 * Math.pow(Math.abs(u * 2 - 1), 4), z = (v - 0.5) * W * e * (1 + 0.12 * S(u * 9 + k)); return { p: [x, 0.03 + 0.018 * S(u * 8 + k) + 0.016 * S(v * 5 + u * 4 + k), z], c: mixc(rgb(a), rgb(b), smooth(0.45, 0.75, 0.5 + 0.5 * S(v * 11 + S(u * 5 + k) * 1.2) + nz(x * 12, 1, z * 12, k) * 0.5)) }; });
const SHAPES = {
  sl: ([rim, face, mark], [r, m = 'd']) => ({ ...slice(+r, 0.01, rim, (x, W) => {
    const c = W / 2; fill(x, W, face); dots(x, W, 40, [face, mark], 6, 20, 0.22);
    const core = (q) => { x.fillStyle = mark; x.beginPath(); x.arc(c, c, q, 0, 7); x.fill(); }; if (m === 'c') core(54);
    if (m === 'd') dots(x, W, 90, [mark, mark, rim], 4, 11, 0.75);
    if (m === 'o') for (let i = 1; i < 6; i++) { x.strokeStyle = mark; x.globalAlpha = 0.8; x.lineWidth = 6; x.beginPath(); x.arc(c, c, i * 21, 0, 7); x.stroke(); x.globalAlpha = 1; }
    if (m === 'r') { x.strokeStyle = mark; x.lineWidth = 7; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; x.beginPath(); x.moveTo(c, c); x.lineTo(c + C(a) * 104, c + S(a) * 104); x.stroke(); } x.lineWidth = 12; x.beginPath(); x.arc(c, c, 108, 0, 7); x.stroke(); }
    if (m === 's') { core(26); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, q = 58 + (i % 2) * 12; x.fillStyle = mark; x.beginPath(); x.ellipse(c + C(a) * q, c + S(a) * q, 11, 5, a, 0, 7); x.fill(); } }
  }), n: Math.max(7, Math.min(16, Math.round(1.25 / r))), foot: +r }),
  st: ([a, b], [L, w, h, bend]) => ({ geo: [0, 1, 2].map((k) => strip(+L, +w, +h, +bend + k * 0.3, a, b, k)), mat: wet(0.34, 0.45), n: L > 0.2 ? 12 : 16, foot: Math.min(0.12, L * 0.42) }),
  lf: ([a, b], [L, w, lob]) => ({ geo: [0, 1, 2].map((k) => leaf(+L, +w, a, b, k, +lob)), mat: wet(0.45, 0.25), n: L < 0.15 ? 18 : 13, foot: Math.max(0.05, L * 0.34), fresh: true }),
  cl: ([a, b], [n, sp, s]) => ({ geo: [0, 1, 2].map((k) => cluster(+n, +sp, (i) => +s < 0.013 ? bit(+s, a, b, i + k * 7) : lump([s * 1.15, s * 0.9, +s], i % 3 === 2 ? b : a, i % 3 === 2 ? a : b, i + k * 7, 0.22))), mat: wet(0.34, 0.45), n: 14, foot: +sp }),
  ck: ([a, b, c], [x, y, z]) => ({ geo: [0, 1, 2].map((k) => chunk(+x, +y, +z, a, b, c, k, 0.04)), mat: wet(0.42, 0.3), n: x > 0.07 ? 13 : 16, foot: x * 1.15 }),
  lp: ([a, b], [x, y, z]) => ({ geo: [0, 1, 2].map((k) => lump([+x, +y, +z], a, b, k, 0.4)), mat: wet(0.36, 0.45), n: x > 0.1 ? 5 : 14, foot: x * 1.1, fresh: x > 0.1, max: x > 0.1 ? 0.85 : 0 }),
  sh: ([a, b], [n, L, w]) => ({ geo: [0, 1, 2].map((k) => cluster(+n, L * 0.5, (i) => strip(L * rnd(0.6, 1.1), +w, w * 0.7, rnd(-9, 9), a, b, i + k * 9).translate(0, i * 0.0025, 0))), mat: wet(0.44, 0.25), n: 13, foot: Math.max(0.06, L * 0.6) }),
  dl: ([a, b], [r]) => ({ geo: [0, 1].map((k) => param(48, 18, (u, v) => { const t = u * TAU, q = r * v * (1 + 0.08 * S(t * 3 + k) + 0.03 * S(t * 5 + k)), sw = 0.5 + 0.5 * S(t * 2 + v * 11 + k); return { p: [C(t) * q, 0.004 + 0.034 * (1 - v ** 3) + 0.009 * sw * (1 - v), S(t) * q], c: mixc(rgb(a), rgb(b), clamp01(0.2 + 0.5 * (1 - sw) * v)) }; }, { wrap: true, flip: true })), mat: wet(0.32, 0.45), n: 8, foot: +r, fresh: true }),
  pw: ([a, b]) => ({ geo: [0, 1].map((k) => cluster(34, 0.2, (i) => bit(rnd(0.006, 0.013), a, b, i + k))), mat: wet(0.7, 0), n: 26, foot: 0.05, fresh: true }),
  rg: ([a, b], [r]) => ({ geo: [0, 1, 2].map((k) => ringGeo(40, rrect(r * 0.13 + 0.004, r * 0.1 + 0.006, r * 0.06 + 0.002, () => rgb(a), () => rgb(b), () => mixc(rgb(a), rgb(b), 0.6)), (t) => r * (1 + 0.08 * S(t * 2 + k) + 0.03 * S(t * 3 + k * 2)), 0, (t) => 0.02 + 0.006 * S(t * 2 + k))), mat: wet(0.36, 0.4), n: r < 0.04 ? 24 : 13, foot: Math.max(0.045, +r) }),
  sv: ([a, b], [L, w]) => ({ geo: [0, 1, 2].map((k) => ribbon(+L, +w, a, b, k)), mat: wet(0.4, 0.35), n: 9, foot: L * 0.4 })
};
for (const [id, p] of Object.entries(PANTRY)) MAKE[id] = () => { const d = SHAPES[p.shape](p.c, p.d), k = d.max || p.shape === 'pw' ? 1 : 1.38; return { ...d, sc: k, foot: d.foot * k * 0.94, n: Math.round(d.n * (d.max ? 1 : 1.1)) }; };

const COUNT = { tomato: 11, tomRoast: 11, greenOlive: 15, kalamata: 13, tuna: 12, caraOnion: 12, onion: 11, chili: 14, feta: 17, garlic: 11, corn: 18, sweetRoast: 10, sweet: 15, mush: 12, basil: 8, babyMozz: 8 };
const FRESH = new Set(['basil', 'babyMozz']);

function piece(id) {
  if (!MAKE[id]) { const g = makePiece(COUNT[id] ? id : 'corn'); return g; }
  const d = G[id] || (G[id] = MAKE[id]()), g = new THREE.Group(), m = new THREE.Mesh(d.geo[(R() * d.geo.length) | 0], d.mat);
  m.castShadow = m.receiveShadow = true; m.rotation.set(rnd(-0.08, 0.08), R() * TAU, rnd(-0.08, 0.08), 'YXZ'); m.scale.setScalar(rnd(0.9, 1.12)); g.add(m); g.scale.setScalar(1.15 * (d.sc || 1)); g.userData.foot = d.foot; return g;
}
const info = (id) => MAKE[id] ? (G[id] || (G[id] = MAKE[id]())) : { n: COUNT[id] || 12, foot: FOOT[id] || 0.08, fresh: FRESH.has(id) };

/* ---------- צורת לב: כמה למתוח כל זווית ---------- */
const HT = (() => {
  const N = 360, t = new Float32Array(N), pts = [];
  for (let i = 0; i < 2000; i++) { const q = i / 2000 * TAU, x = 16 * S(q) ** 3, y = 13 * C(q) - 5 * C(2 * q) - 2 * C(3 * q) - C(4 * q) + 2.2; pts.push([x, y]); }
  for (const [x, y] of pts) { const a = ((Math.atan2(-y, x) / TAU + 1) % 1) * N, i = Math.floor(a) % N; t[i] = Math.max(t[i], Math.hypot(x, y) / 14.2); }
  for (let i = 0; i < N; i++) if (!t[i]) t[i] = t[(i + N - 1) % N];
  let s = t; for (let k = 0; k < 5; k++) s = s.map((v, i) => (s[(i + N - 1) % N] + v * 2 + s[(i + 1) % N]) / 4); return s;
})();
const heartK = (a) => { const f = ((a / TAU) % 1 + 1) % 1 * 360, i = Math.floor(f); return lerp(HT[i % 360], HT[(i + 1) % 360], f - i); };
const warp = (x, z) => { const r = Math.hypot(x, z); if (r < 1e-5) return [x, z]; const h = heartK(Math.atan2(z, x)), k = (r <= FLAT ? r * h : FLAT * h + (r - FLAT) * lerp(1, h, 0.35)) / r; return [x * k, z * k]; };
function heartBody(mesh) {
  const g = mesh.geometry, P = g.attributes.position, D = g.morphAttributes.position[0];
  for (let i = 0; i < P.count; i++) { const [x, z] = warp(P.getX(i) + D.getX(i), P.getZ(i) + D.getZ(i)); P.setXYZ(i, x, P.getY(i) + D.getY(i), z); }
  g.morphAttributes = {}; mesh.morphTargetInfluences = undefined; g.computeVertexNormals();
  const n = g.attributes.normal, m = new Map(), key = (i) => `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
  for (let i = 0; i < P.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
}

/* ---------- סטודיו קבוע: מצלמה, אור ורקע שקוף ---------- */
let ST = null;
function studio() {
  if (ST) return ST;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setClearColor(0, 0); setupRenderer(renderer, 1);
  const scene = new THREE.Scene(); scene.environment = studioEnv(renderer);
  const key = new THREE.DirectionalLight('#ffe9cf', 2.1); key.position.set(-3.2, 6, -2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4;
  const fillL = new THREE.DirectionalLight('#ffc6a0', 0.5); fillL.position.set(4, 3, 4); scene.add(key, fillL);
  return (ST = { renderer, scene, cam: new THREE.PerspectiveCamera(28, 1, 0.1, 60) });
}
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const tick = () => new Promise((r) => setTimeout(r, 0));
function shoot(size, tilt, dist, y = 0.05, z = 0) {
  const { renderer, scene, cam } = ST; cam.position.set(0, y + dist * C(tilt), z + dist * S(tilt)); cam.lookAt(0, y, z);
  renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.render(scene, cam); const c = cnv(size, size); c.getContext('2d').drawImage(renderer.domElement, 0, 0); return c;
}
let chain = Promise.resolve();
/* spec: { kind, tint, cover, heart, items:[{id, amt, side}], drizzles:[{c, side}] } → canvas */
export function paintPizza(spec, opt) { const p = chain.then(() => paint(spec, opt)); chain = p.catch(() => {}); return p; }
async function paint(spec, { size = 720, tilt = 0.42, seed = 1 + Math.random() * 40 } = {}) {
  const { renderer, scene } = studio(), g = new THREE.Group(), junk = [];
  const body = makePizzaBody(renderer, { kind: spec.kind || 'red', seed, size: touch ? 1024 : 1536, NA: touch ? 224 : 320, NR: touch ? 84 : 112, tint: spec.tint || null, cover: spec.cover ?? null });
  body.setSauce(1); body.setBake(1); body.base.visible = false; await tick();
  const W = spec.heart ? warp : (x, z) => [x, z], r = rng((seed * 977) | 0), placed = [], contacts = [], list = spec.items || [], n = list.length;
  const share = n <= 1 ? 1.25 : n === 2 ? 0.95 : n === 3 ? 0.76 : n <= 5 ? 0.6 : 0.45;
  setBake(0.75);
  for (const it of [...list].sort((a, b) => info(a.id).fresh - info(b.id).fresh || info(b.id).foot - info(a.id).foot)) {
    const d = info(it.id), cnt = Math.max(it.side ? 2 : 3, Math.round((d.max ? d.n : d.n * share) * (it.amt || 1) * (it.side ? 0.55 : 1)));
    for (let q = 0; q < cnt; q++) {
      let best = null, bd = -9;
      for (let t = 0; t < 46; t++) { const a = r() * TAU, rr = Math.sqrt(r()) * (d.max || 1.06), x = C(a) * rr, z = S(a) * rr; if (it.side && x * it.side < d.foot * 0.7) continue; let m = 1; for (const o of placed) m = Math.min(m, Math.hypot(x - o.x, z - o.z) - (o.f + d.foot) * (o.id === it.id ? 1.35 : 0.8)); if (m > bd) { bd = m; best = { x, z }; } }
      if (!best) continue;
      const p = piece(it.id), [wx, wz] = W(best.x, best.z), lift = bd < -0.05 ? 0.045 : 0; p.position.set(wx, body.heightAt(best.x, best.z) + (MAKE[it.id] ? 0.004 : -0.012) + lift, wz); g.add(p);
      placed.push({ ...best, f: d.foot, id: it.id }); contacts.push({ ...best, r: p.userData.foot || d.foot, k: d.fresh ? 0.6 : 0.9 });
    }
    await tick();
  }
  body.setContacts(contacts);
  for (const [zi, z] of (spec.drizzles || []).entries()) {      // זילוף: זיגזג אלכסוני לא אחיד, עם טיפות בקצה
    const m = phys({ color: z.c, vertexColors: false, roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 }), pts = [], rows = 13, th = z.side ? 0.25 : 0.5 + zi * 1.15, ct = C(th), sn = S(th); junk.push(m);
    const put = (x, q) => { const [a, b] = W(x, q); return new THREE.Vector3(a, body.heightAt(x, q) + 0.022, b); };
    for (let i = 0; i <= rows; i++) {
      const v = lerp(-1, 1, i / rows) + (r() - 0.5) * 0.05, w = Math.sqrt(Math.max(0.02, 1.12 - v * v)) * lerp(0.8, 1, r()), end = i % 2 ? 1 : -1;
      for (const k of [-1, -0.45, 0.1, 0.62]) { const u = k * end * w, q = v + (k + 1) / 2 * (2 / rows) * 0.9 + (r() - 0.5) * 0.03; let x = u * ct - q * sn, y = u * sn + q * ct; if (z.side) x = z.side * (0.07 + (x + 1.06) * 0.46); const l = Math.hypot(x, y); if (l > 1.08) { x *= 1.08 / l; y *= 1.08 / l; } pts.push([x, y]); }
    }
    const flat = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), false, 'catmullrom', 0.6).getPoints(520).map((p) => put(p.x, p.z));
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(flat), 900, 0.015, 7), line = new THREE.Mesh(geo, m); line.castShadow = true; g.add(line); junk.push(geo);
    const dg = new THREE.SphereGeometry(1, 14, 10); junk.push(dg);
    for (let i = 0; i < 16; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 1.05; let x = C(a) * q; if (z.side) x = z.side * Math.abs(x); const d = new THREE.Mesh(dg, m), e = lerp(0.014, 0.034, r() ** 2); d.position.copy(put(x, S(a) * q)); d.position.y -= 0.01; d.scale.set(e, e * 0.5, e); d.castShadow = true; g.add(d); }
  }
  if (spec.heart) heartBody(body.mesh);
  g.add(body.mesh); scene.add(g); await tick();
  const out = shoot(size, tilt, spec.heart ? 8.3 : 7.05);
  scene.remove(g); junk.forEach((x) => x.dispose()); body.dispose(); setBake(0); return out;
}
export function paintDough(size = 320) { const { scene } = studio(), b = makeDoughBall(); b.scale.set(1, 0.72, 1); b.position.y = 0.36; scene.add(b); const c = shoot(size, 0.9, 2.75, 0.33); scene.remove(b); return c; }
