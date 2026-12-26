/* =========================================================
   תוספות: כל תוספת היא כמה וריאציות של גאומטריה אחת עם צבע לכל נקודה,
   טקסטורות בחתכים (עגבנייה, פטרייה, בזיליקום) וחומר שמשתנה באפייה
   ========================================================= */
import * as THREE from 'three';
import { R, rnd, lerp, clamp01, smooth, fbm, vnoise, cnv, tex, spot, speckle, param, mergeGeos, rgb, mixc } from './kit3d.js?v=78';

const PI = Math.PI, TAU = PI * 2, S = Math.sin, C = Math.cos;
const G = {}, M = {}, BAKE = [];
const phys = (p) => { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...p }); m.envMapIntensity = p.envMapIntensity ?? 1; return m; };
const reg = (m, to, rough) => { BAKE.push([m, new THREE.Color(to), rough]); m.userData.c0 = m.color.clone(); m.userData.r0 = m.roughness; return m; };
const nz = (x, y, z, k) => fbm(x + k * 3.1, y + k * 1.7, z + k * 2.3) - 0.5;

/* קנבס 512 עם פינה לבנה (0,0) — לחלקים שצבעם מהקודקודים */
function sheet(draw) { const c = cnv(512, 512), x = c.getContext('2d'); draw(x, 512); x.fillStyle = '#fff'; x.fillRect(0, 464, 48, 48); return c; }
const disc = (x, z) => [0.54 + x * 0.45, 0.54 - z * 0.45];

/* גוש אורגני: כדור מעוות. fn(dir)→רדיוסים, col(dir,p) */
function blob(nu, nv, shape, col) {
  return param(nu, nv, (u, v) => {
    const a = u * TAU, t = v * PI, d = [S(t) * C(a), C(t), S(t) * S(a)], p = shape(d, a, t); return { p, c: col(d, p, a, t) };
  }, { wrap: true });
}
/* קובייה חתוכה בסכין: שש פאות מחולקות, פינות מעוגלות, עיוות רציף ונורמלים מאוחים */
function cuboid(X, Y, Z, rd, n, warp, col) {
  const F = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]], H = [X, Y, Z];
  const g = mergeGeos(F.map(([a, b, c, s]) => param(n, n, (u, v) => {
    const p = [0, 0, 0]; p[a] = (u * 2 - 1) * H[a]; p[b] = (v * 2 - 1) * H[b]; p[c] = s * H[c];
    const q = p.map((w, i) => Math.max(-H[i] + rd, Math.min(H[i] - rd, w))), d = p.map((w, i) => w - q[i]), l = Math.hypot(...d) || 1, o = q.map((w, i) => w + d[i] / l * rd);
    const e = p.map((w, i) => Math.abs(w) / H[i]).sort((x, y) => y - x);
    return { p: warp(o, d.map((w) => w / l)), c: col(o, smooth(0.62, 1, e[1]), smooth(0.7, 1, e[2])) };
  }, { flip: s < 0 })));
  const P = g.attributes.position, N = g.attributes.normal, map = new Map(), key = (i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), v = map.get(k) || new THREE.Vector3(); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); map.set(k, v); }
  for (let i = 0; i < P.count; i++) { const v = map.get(key(i)), l = v.length() || 1; N.setXYZ(i, v.x / l, v.y / l, v.z / l); }
  return g;
}
/* טבעת: פרופיל סגור שמסתובב, r0 = רדיוס */
function ringGeo(nu, prof, r0, wob, rise = () => 0, arc = 1) {
  const n = prof.length;
  return param(nu, n, (u, v) => {
    const a = u * TAU * arc, q = prof[Math.round(v * n) % n], r = r0(a) + q[0] * (wob ? 1 + wob * S(a * 7 + 1) : 1), taper = arc < 1 ? smooth(0, 0.05, Math.min(u, 1 - u)) * 0.75 + 0.25 : 1;
    return { p: [C(a) * (r0(a) + (r - r0(a)) * taper), rise(a) + q[1] * taper, S(a) * (r0(a) + (r - r0(a)) * taper)], c: q[2](a) };
  }, { wrap: arc === 1, flip: true });
}
/* פרופיל מלבן מעוגל לטבעת */
function rrect(w, h, r, colOut, colIn, colCut, seg = 3) {
  const out = [], cs = [[w - r, h - r, 0], [-w + r, h - r, PI / 2], [-w + r, -h + r, PI], [w - r, -h + r, PI * 1.5]];
  for (const [x, y, a0] of cs) for (let i = 0; i <= seg; i++) {
    const a = a0 + (i / seg) * PI / 2, nx = C(a), c = nx > 0.6 ? colOut : nx < -0.6 ? colIn : colCut; out.push([x + C(a) * r, y + S(a) * r, c]);
  }
  return out;
}

/* ---------- טקסטורות ---------- */
const tomatoSheet = (k, roast) => sheet((x, W) => {
  const c = W * 0.54, Rr = W * 0.45, n = 3 + (k % 2), a0 = rnd(0, 6);
  x.fillStyle = roast ? '#8c1c0c' : '#c02a16'; x.fillRect(0, 0, W, W);
  const g = x.createRadialGradient(c, c, 0, c, c, Rr);
  (roast ? [['0', '#c9502e'], ['.5', '#b83018'], ['.86', '#a8220f'], ['.97', '#7c1408'], ['1', '#5c0e06']] : [['0', '#ee8a66'], ['.35', '#dc4a2c'], ['.82', '#d63a20'], ['.93', '#c22412'], ['1', '#a5170a']]).forEach(([o, h]) => g.addColorStop(+o, h));
  x.fillStyle = g; x.beginPath(); x.arc(c, c, Rr * 1.03, 0, 7); x.fill();
  for (let i = 0; i < 240; i++) { const a = rnd(0, TAU), r0 = Rr * rnd(0.76, 0.86); x.strokeStyle = `rgba(255,${150 + rnd(-30, 30) | 0},110,${rnd(0.05, 0.18)})`; x.lineWidth = rnd(1, 2.4); x.beginPath(); x.moveTo(c + C(a) * r0, c + S(a) * r0); x.lineTo(c + C(a) * Rr * 0.95, c + S(a) * Rr * 0.95); x.stroke(); }   // סיבי הדופן
  for (let q = 0; q < n; q++) {
    const a = a0 + (q / n) * TAU, cx = c + C(a) * Rr * 0.44, cy = c + S(a) * Rr * 0.44, L = Rr * 0.3, wd = Rr * (n === 3 ? 0.44 : 0.34);
    x.save(); x.translate(cx, cy); x.rotate(a);
    const gg = x.createRadialGradient(0, 0, 0, 0, 0, wd);                                          // חלל עם ג'ל שקוף
    gg.addColorStop(0, roast ? 'rgba(168,58,20,1)' : 'rgba(206,92,34,1)'); gg.addColorStop(0.72, roast ? 'rgba(128,30,10,1)' : 'rgba(176,44,16,1)'); gg.addColorStop(1, 'rgba(120,20,8,0)');
    x.fillStyle = gg; x.scale(L / wd, 1); x.beginPath(); x.arc(0, 0, wd, 0, 7); x.fill(); x.restore();
    for (let i = 0; i < 9; i++) {
      const u = rnd(-0.75, 0.75), v = rnd(-0.55, 0.55), sx = cx + C(a) * v * L - S(a) * u * wd, sy = cy + S(a) * v * L + C(a) * u * wd, sa = Math.atan2(sy - c, sx - c);
      x.save(); x.translate(sx, sy); x.rotate(sa); x.fillStyle = 'rgba(110,26,8,.55)'; x.beginPath(); x.ellipse(1, 3, 13, 8.5, 0, 0, 7); x.fill();
      x.fillStyle = roast ? '#d9a452' : '#ecc67a'; x.beginPath(); x.ellipse(0, 0, 10.5, 6.2, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,246,214,.75)'; x.beginPath(); x.ellipse(-2, -1.6, 5, 2, 0, 0, 7); x.fill(); x.restore();
    }
  }
  spot(x, c, c, Rr * 0.16, Rr * 0.14, roast ? '#d88a5c' : '#f6b996', 0.8, 0.3);
  if (roast) for (let i = 0; i < 34; i++) { const a = rnd(0, TAU), r = Rr * rnd(0.74, 1.02); spot(x, c + C(a) * r, c + S(a) * r, rnd(10, 44), rnd(8, 26), R() < 0.4 ? '#1e0a04' : '#4a1408', rnd(0.3, 0.75), 0.2); }
});
const mushSheet = (k) => sheet((x, W) => {
  // מרחב: x -1..1 → רוחב, y -1..1 → גובה הפרוסה
  x.fillStyle = '#eadcc0'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 260; i++) spot(x, rnd(0, W), rnd(0, W), rnd(10, 60), rnd(8, 40), R() < 0.5 ? '#f6ecd6' : '#d2bb94', 0.25, 0.1);
  for (let i = 0; i < 700; i++) { const px = rnd(0, W), py = rnd(0, W); x.strokeStyle = `rgba(176,142,96,${rnd(0.08, 0.3)})`; x.lineWidth = rnd(0.6, 1.6); x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-4, 4), py + rnd(10, 34)); x.stroke(); }
  for (const sx of [-1, 1]) for (let i = 0; i < 74; i++) {                                          // זימים משני צידי הגבעול
    const u = i / 73, px = W * (0.5 + sx * lerp(0.13, 0.41, u)), y0 = W * (0.50 + 0.035 * S(u * PI)), L = W * 0.115 * S(PI * clamp01(u * 0.86 + 0.14)) + 8;
    x.strokeStyle = i % 2 ? '#7a5638' : '#b8946a'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(px, y0); x.quadraticCurveTo(px + sx * 7, y0 - L * 0.5, px + sx * 3, y0 - L); x.stroke();
  }
  for (let i = 0; i < 60; i++) spot(x, rnd(0, W), rnd(0, W), rnd(8, 60), rnd(8, 40), R() < 0.5 ? '#b0773a' : '#8a5426', rnd(0.12, 0.42), 0.1);      // השחמה
});
const basilSheet = () => sheet((x, W) => {
  x.fillStyle = '#2f6a1c'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 300; i++) spot(x, rnd(0, W), rnd(0, W), rnd(8, 50), rnd(8, 50), R() < 0.5 ? '#3f7f26' : '#235414', 0.3, 0.1);
  const mid = W / 2; x.lineCap = 'round';
  const vein = (pts, w, a) => { x.strokeStyle = `rgba(158,196,104,${a})`; x.lineWidth = w; x.beginPath(); x.moveTo(...pts[0]); x.quadraticCurveTo(...pts[1], ...pts[2]); x.stroke(); };
  vein([[mid, W], [mid + 3, mid], [mid, 0]], 9, 0.95);
  for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const y = W * (1 - i / 9.4) + (s > 0 ? 9 : 0), L = W * 0.44 * S(PI * (0.12 + i * 0.09)); vein([[mid, y], [mid + s * L * 0.55, y - 16], [mid + s * L, y - 66]], 4, 0.7); for (let q = 1; q < 5; q++) { const px = mid + s * L * q / 5, py = y - 6 - q * q * 2.4; vein([[px, py], [px + s * 8, py - 14], [px + s * 6 + rnd(-6, 6), py - 30]], 1.4, 0.4); } }
});

/* ---------- בנייה ---------- */
function init() {
  if (G.ready) return; G.ready = true;
  const T = (c) => tex(c), V3 = [0, 1, 2];

  /* עגבניית שרי חצויה: פנים עם שקעי זרעים, שפה מעוגלת וקליפה מתוחה */
  const tomato = (k, roast) => {
    const rad = roast ? 0.1 : 0.108, dep = roast ? 0.045 : 0.07, wr = roast ? 0.05 : 0.012, el = roast ? 1.12 : 1.02;
    const rr = (a) => rad * (1 + wr * (S(a * 5 + k) * 0.6 + S(a * 11 + k * 2) * 0.4)), n = 3 + (k % 2);
    const face = param(48, 14, (u, v) => { const a = u * TAU, q = v, r = rr(a) * q * 0.965; const sag = -(roast ? 0.016 : 0.007) * S(PI * clamp01((q - 0.12) / 0.74)) * (0.6 + 0.4 * C(a * n)) + (roast ? 0.012 : 0.004) * smooth(0.75, 1, q);
      return { p: [C(a) * r, sag, S(a) * r * el], t: disc(C(a) * q, S(a) * q) }; }, { wrap: true });
    const red = rgb(roast ? '#8e1a0c' : '#c41f0e'), dk = rgb(roast ? '#3a0d05' : '#8a1208');
    const skin = param(48, 14, (u, v) => { const a = u * TAU, t = v * PI / 2, lip = smooth(0, 0.16, v), r = rr(a) * (0.965 + 0.035 * lip) * Math.pow(C(Math.max(0, t - 0.12)), 0.75) * (v > 0.999 ? 0 : 1), y = (roast ? 0.012 : 0.004) - dep * S(t) - 0.004 * lip;
      const w = roast ? nz(C(a) * 9, y * 40, S(a) * 9, k) * 0.014 : 0; return { p: [C(a) * (r + w), y, S(a) * (r + w) * el], c: mixc(red, dk, clamp01(v * 0.6 + (roast ? nz(C(a) * 4, 2, S(a) * 4, k) * 2 : 0))) }; }, { wrap: true });
    return mergeGeos([face, skin]);
  };
  const wet = { roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.14 };
  M.tomato = V3.map((k) => { const t = T(tomatoSheet(k, false)); return reg(phys({ ...wet, map: t, bumpMap: t, bumpScale: 1.2 }), '#d9a08a', 0.4); });
  G.tomato = V3.map((k) => tomato(k, false));
  M.tomRoast = V3.map((k) => { const t = T(tomatoSheet(k, true)); return reg(phys({ ...wet, roughness: 0.36, map: t, bumpMap: t, bumpScale: 1.6 }), '#e6c8b8', 0.36); });
  G.tomRoast = V3.map((k) => tomato(k, true));

  /* טבעות זית ירוק: קליפה כהה, חתך בהיר, חור לא עגול */
  M.olive = [reg(phys({ roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.2 }), '#c9b592', 0.45)];
  G.greenOlive = V3.map((k) => {
    const skin = rgb(['#7d8426', '#6f7a22', '#8b8c30'][k]), cut = rgb(['#b9b45e', '#aeab54', '#c4bb6a'][k]), hole = rgb('#8f8a3c');
    return ringGeo(40, rrect(0.0195, 0.02, 0.008, () => skin, () => hole, (a) => mixc(cut, rgb('#8d8a38'), clamp01(vnoise(C(a) * 5 + k, S(a) * 5, 1) * 0.9 - 0.2))), (a) => 0.043 + 0.0035 * S(a * 2 + k) + 0.0018 * S(a * 5 + k * 3), 0.05, (a) => 0.022 + 0.003 * S(a + k));
  });
  /* קלמטה: חצאים כהים ומקומטים עם שקע של הגלעין */
  M.kala = [reg(phys({ roughness: 0.27, clearcoat: 0.8, clearcoatRoughness: 0.16 }), '#a8948c', 0.36)];
  G.kalamata = [0, 1, 2, 3].map((k) => {
    const hi = rgb(['#4a1f2c', '#3b1a26', '#56282c', '#432030'][k]), lo = rgb('#1c0a10'), meat = rgb('#8a5546'), pit = rgb('#4b2622'), L = 0.1, W = 0.058, up = k % 2;
    const pr = (a) => { const c = C(a), s = S(a), pt = 1 - 0.18 * Math.max(0, c) ** 3; return [c * L * (1 + 0.06 * Math.max(0, c) ** 6), s * W * pt]; };
    const dome = param(44, 14, (u, v) => { const a = u * TAU, t = v * PI / 2, q = pr(a), w = 1 + nz(q[0] * C(t) * 26, S(t) * 2, q[1] * C(t) * 70, k) * 0.16; const y = S(t) * 0.05 * w;
      return { p: [q[0] * C(t) * w, up ? -y : y, q[1] * C(t) * w], c: mixc(hi, lo, clamp01(0.4 + nz(q[0] * C(t) * 40, y * 30, q[1] * C(t) * 60, k) * 1.6)) }; }, { wrap: true, flip: !up });
    if (!up) return dome;
    const face = param(44, 12, (u, v) => { const a = u * TAU, q = pr(a), g = smooth(0.62, 0.4, v); return { p: [q[0] * v, -0.02 * g + 0.002 * S(v * 9), q[1] * v], c: mixc(mixc(meat, hi, smooth(0.86, 1, v)), pit, g * 0.85) }; }, { wrap: true });
    return mergeGeos([dome, face]).translate(0, 0.045, 0);
  });

  /* טונה: נתחים סיביים שמתפוררים לשכבות */
  M.tuna = [reg(phys({ roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5 }), '#d9b795', 0.6)];
  G.tuna = [0, 1, 2, 3].map((k) => {
    const parts = [], n = 7 + (k % 3), a = rgb('#edd2bc'), b = rgb('#cfa386'), d = rgb('#94634a');
    for (let i = 0; i < n; i++) {
      const L = rnd(0.026, 0.05), W = rnd(0.018, 0.034), H = rnd(0.007, 0.013), kk = k * 9 + i, f = (q) => Math.abs(S(q[2] * 8 + q[1] * 5 + kk + q[0] * 1.2));
      const g = blob(30, 18, (q) => { const w = 1 + nz(q[0] * 1.7, q[1] * 2, q[2] * 1.7, kk) * 1.7 + nz(q[0] * 6, q[1] * 6, q[2] * 6, kk) * 0.5, x = q[0] * L * w; return [x, (q[1] * H + Math.sign(q[1]) * 0.003 * (1 - f(q))) * w + 6 * x * x, q[2] * W * w * (1 + 0.5 * q[0])]; },
        (q) => mixc(mixc(a, b, clamp01((1 - f(q)) * 0.9 + nz(q[0] * 4, 1, q[2] * 4, kk) * 1.4)), d, clamp01(smooth(0.86, 1, 1 - f(q)) * 0.55 + nz(q[0] * 5, 5, q[2] * 5, kk) * 2)));
      g.rotateZ(rnd(-0.5, 0.5)); g.rotateX(rnd(-0.4, 0.4)); g.rotateY(rnd(0, 6)); const r = Math.sqrt(i / n) * 0.062, an = i * 2.4; g.translate(C(an) * r, 0.013 + (1 - i / n) * 0.022, S(an) * r); parts.push(g);
    }
    return mergeGeos(parts);
  });

  /* בצל סגול: כמה טבעות, שפה סגולה ובשר חלבי עם פסים */
  M.onion = [reg(phys({ roughness: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.2, side: THREE.DoubleSide }), '#d6a692', 0.4)];
  G.onion = [0, 1, 2, 3, 4].map((k) => {
    const parts = [], pur = rgb('#7c1f58'), pk = rgb('#cf8fb4'), wh = rgb('#f3e6ea'); let r = [0.115, 0.095, 0.125, 0.075, 0.105][k]; const N = [3, 2, 2, 1, 3][k];
    for (let i = 0; i < N; i++) {
      const w = 0.0085, h = 0.0125, r1 = r, ph = k * 2 + i, arc = i === 0 && k % 2 ? 1 : R() < 0.45 ? rnd(0.55, 0.88) : 1;
      const sh = (a) => clamp01(0.5 + 0.5 * S(a * 9 + ph));
      const g = ringGeo(60, rrect(w, h, 0.005, () => pur, (a) => mixc(wh, pk, 0.25 * sh(a)), (a) => mixc(pk, wh, 0.55 + 0.3 * sh(a))), (a) => r1 * (1 + 0.07 * S(a * 2 + ph) + 0.03 * S(a * 3 + ph * 2)), 0, (a) => 0.014 + 0.009 * S(a * 2 + ph * 1.7) + 0.009, arc);
      g.rotateY(rnd(0, 6)); g.translate(rnd(-0.006, 0.006), 0, rnd(-0.006, 0.006)); parts.push(g); r -= rnd(0.026, 0.033);
    }
    return mergeGeos(parts);
  });

  /* פלפל חריף: טבעת דקה, מחיצות פנימיות וגרעינים */
  M.chili = [reg(phys({ roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }), '#b7b27e', 0.36)];
  G.chili = [0, 1, 2, 3].map((k) => {
    const sk = rgb(['#3f8a1c', '#4d9a22', '#357a18', '#5aa42a'][k]), cut = rgb('#a9cf6a'), inn = rgb('#c4dc90'), seed = rgb('#f1e4b4'), r0 = 0.043 + k * 0.003;
    const parts = [ringGeo(36, rrect(0.0068, 0.0125, 0.004, () => sk, () => inn, () => cut), (a) => r0 * (1 + 0.07 * S(a * 3 + k) + 0.03 * S(a * 2)), 0, () => 0.014)], n = 2 + (k % 2);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k; const m = param(8, 6, (u, v) => { const q = v * TAU, r = u * r0 * 0.98; return { p: [r, 0.012 + S(q) * 0.0085, C(q) * (0.0035 + 0.004 * Math.abs(u - 0.4))], c: mixc(rgb('#dfe9b8'), inn, u) }; }); m.rotateY(a); parts.push(m); }
    for (let i = 0; i < 5; i++) { const a = rnd(0, TAU), r = r0 * rnd(0.3, 0.68), ry = rnd(0, 6), q = blob(10, 6, (d) => [d[0] * 0.0095, d[1] * 0.0035, d[2] * 0.0078], () => mixc(seed, rgb('#d8bf7c'), R())); q.rotateX(rnd(-0.4, 0.4)); q.rotateY(ry); q.translate(C(a) * r, 0.019 + rnd(-0.003, 0.004), S(a) * r); parts.push(q); }
    return mergeGeos(parts);
  });

  /* בולגרית: קובייה מתפוררת עם פירורים */
  M.feta = [reg(phys({ roughness: 0.72, clearcoat: 0.08, sheen: 0.4, sheenColor: new THREE.Color('#fff4dc') }), '#f2dcae', 0.62)];
  G.feta = [0, 1, 2, 3].map((k) => {
    const wh = rgb('#f8f4ea'), sh = rgb('#dccfb2'), sx = rnd(0.034, 0.044), sy = rnd(0.027, 0.034), sz = rnd(0.032, 0.042);
    const mk = (X, Y, Z, kk, n) => cuboid(X, Y, Z, X * 0.2, n, (o, d) => { const w = (nz(o[0] * 22, o[1] * 22, o[2] * 22, kk) * 0.5 + nz(o[0] * 80, o[1] * 80, o[2] * 80, kk) * 0.26) * X; return [o[0] + d[0] * w, o[1] + d[1] * w, o[2] + d[2] * w]; }, (o, e) => mixc(wh, sh, clamp01(0.3 + nz(o[0] * 90, o[1] * 90, o[2] * 90, kk) * 2.6 - e * 0.2)));
    const parts = [mk(sx, sy, sz, k, 16).translate(0, sy * 0.85, 0)];
    for (let i = 0; i < 5; i++) { const s = rnd(0.005, 0.012), a = rnd(0, TAU), r = rnd(0.05, 0.075); parts.push(mk(s, s * 0.8, s, k * 7 + i, 4).translate(C(a) * r, s * 0.6, S(a) * r)); }
    return mergeGeos(parts);
  });

  /* שום קונפי: שן אגס קמורה, זהובה, שחומה בקצוות */
  M.garlic = [reg(phys({ roughness: 0.28, clearcoat: 0.75, clearcoatRoughness: 0.12, sheen: 0.3, sheenColor: new THREE.Color('#ffd890') }), '#dcae74', 0.3)];
  G.garlic = [0, 1, 2, 3].map((k) => {
    const li = rgb('#ecc983'), md = rgb('#cf9242'), dk = rgb('#8a4c1a');
    return blob(34, 24, (d) => { const u = d[0], w = (1 - 0.42 * Math.max(0, u) ** 1.6) * (1 - 0.1 * Math.max(0, -u) ** 3), rg = 1 + 0.05 * Math.abs(S(Math.atan2(d[1], d[2]) * 2.5 + k)) + nz(u * 3, d[1] * 2, d[2] * 2, k) * 0.12; return [u * 0.082, 0.038 + d[1] * 0.04 * w * rg, d[2] * 0.046 * w * rg + u * u * 0.022]; },
      (d) => mixc(mixc(li, md, clamp01(0.3 + nz(d[0] * 2.4, d[1] * 2, d[2] * 2, k) * 2.6)), dk, clamp01(smooth(0.7, 1, Math.abs(d[0])) * 0.8 + smooth(0.12, 0.3, nz(d[0] * 4, d[1] * 3 + 8, d[2] * 4, k)) * 0.7)));
  });

  /* תירס: גרעינים — עטרה עגולה, שיפוע לקצה בהיר */
  M.corn = [reg(phys({ roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12 }), '#dfb37a', 0.32)];
  G.corn = [0, 1, 2, 3].map((k) => {
    const y = rgb('#f2b51c'), o = rgb('#e09610'), tip = rgb('#f3df9c'), parts = [], n = 5 + k;
    for (let i = 0; i < n; i++) {
      const s = rnd(0.021, 0.027), kk = k * 5 + i, g = blob(16, 12, (d) => { const u = d[0], w = (u < 0 ? 1 + u * 0.48 : 1) * (1 - 0.1 * Math.max(0, 1 - Math.hypot(u - 1, d[2]) * 2)), sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.78); return [sq(u) * s * 1.15, sq(d[1]) * s * 0.6 * w, sq(d[2]) * s * 0.92 * w]; }, (d) => mixc(mixc(y, o, clamp01(0.3 + nz(d[0] * 3, d[1] * 3, d[2] * 3, kk) * 2)), tip, smooth(-0.55, -0.95, d[0])));
      g.rotateZ(rnd(-0.3, 0.3)); g.rotateY(rnd(0, 6)); const a = i * 2.4 + k, r = 0.024 * Math.sqrt(i) + 0.004; g.translate(C(a) * r * 1.35, 0.015 + rnd(0, 0.004), S(a) * r * 1.35); parts.push(g);
    }
    return mergeGeos(parts);
  });

  /* בטטה: קוביות מטוגנות / נתחים צלויים — פאות כמעט ישרות, שוליים מקורמלים */
  const sweet = (k, X, Y, Z, roast) => {
    const org = rgb(roast ? '#d8741f' : '#e8851f'), deep = rgb(roast ? '#a4460f' : '#c65c10'), burn = rgb(roast ? '#33130a' : '#5e270b'), f = roast ? 26 : 44;
    return cuboid(X, Y, Z, roast ? 0.013 : 0.009, roast ? 22 : 16,
      (o, d) => { const w = nz(o[0] * 12, o[1] * 12, o[2] * 12, k) * (roast ? 0.05 : 0.02) + nz(o[0] * 60, o[1] * 60, o[2] * 60, k) * (roast ? 0.011 : 0.006), sk = o[2] * (k % 2 ? 0.25 : -0.2); return [o[0] + d[0] * w + sk, Y * 0.92 + o[1] * (1 + o[0] * 1.5) + d[1] * w, o[2] + d[2] * w + o[0] * 0.12]; },
      (o, e, c) => { const n = nz(o[0] * f, o[1] * f, o[2] * f, k), n2 = nz(o[0] * 90, o[1] * 90, o[2] * 90, k + 3); return mixc(mixc(org, deep, clamp01(0.35 + n * 2 + n2)), burn, clamp01((e * 0.75 + c * 0.3) * (0.55 + n * 2.6) * (roast ? 1.15 : 0.85) + smooth(0.09, 0.26, n + n2 * 0.4) * (roast ? 0.7 : 0.25))); });
  };
  M.sweet = [reg(phys({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.28 }), '#d8a884', 0.42)];
  G.sweet = [0, 1, 2, 3].map((k) => sweet(k, 0.037, 0.03, 0.035, false));
  M.sweetRoast = [reg(phys({ roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.3 }), '#e6cbb4', 0.46)];
  G.sweetRoast = [0, 1, 2, 3].map((k) => sweet(k + 5, 0.08 + k * 0.004, 0.036, 0.06 - k * 0.003, true));

  /* פטריות: פרוסה עם זימים, קליפה וכיפוף טבעי */
  M.mush = V3.map((k) => { const t = T(mushSheet(k)); return reg(phys({ map: t, bumpMap: t, bumpScale: 0.8, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide }), '#c99f74', 0.4); });
  G.mush = [0, 1, 2, 3].map((k) => {
    const W = 0.105 * (1 + 0.05 * (k % 3)), Hc = 0.082, sw = 0.03, sl = 0.075, pts = [], arc = (n, f) => { for (let i = 0; i < n; i++) pts.push(f(i / n)); };
    arc(26, (u) => { const a = PI * u; return [C(a) * W * (1 + 0.03 * S(a * 3 + k)), 0.004 + Math.pow(S(a), 0.8) * Hc]; });                       // כיפה
    arc(5, (u) => [lerp(-W, -W * 0.86, S(u * PI / 2)), lerp(0.004, -0.017, u)]); arc(9, (u) => [lerp(-W * 0.86, -sw, u), lerp(-0.017, 0.008, smooth(0, 1, u))]);
    arc(8, (u) => [-sw * (1 + 0.18 * u * u), lerp(0.008, -sl, u)]); arc(8, (u) => [lerp(-sw * 1.18, sw * 1.18, u), -sl - 0.006 * S(PI * u)]);
    arc(8, (u) => [sw * (1.18 - 0.18 * u), lerp(-sl, 0.008, u)]); arc(9, (u) => [lerp(sw, W * 0.86, u), lerp(0.008, -0.017, smooth(0, 1, u))]); arc(5, (u) => [lerp(W * 0.86, W, u), lerp(-0.017, 0.004, u)]);
    const n = pts.length, th = 0.0085, bend = (x, z) => 0.012 + 0.9 * x * x * (k % 2 ? 1 : 1.6) + 0.35 * z * z + nz(x * 9, 0, z * 9, k) * 0.012, skin = rgb('#7a5232'), sk2 = rgb('#4f3019'), wt = [1, 1, 1];
    const uvt = (x, z) => [0.5 + x / 0.24, 0.5 + z / 0.24 + 0.0], side = (s) => param(n, 9, (u, v) => { const p = pts[Math.round(u * n) % n], q = v, x = p[0] * q, z = p[1] * q + (1 - q) * 0.012, e = smooth(0.9, 1, q); return { p: [x, bend(x, z) + s * th * (1 - e * 0.35), -z], c: mixc(wt, p[1] > 0.004 ? rgb('#a97c50') : rgb('#d9c09a'), e * 0.8), t: uvt(x, z) }; }, { wrap: true, flip: s > 0 });
    const rim = param(n, 4, (u, v) => { const p = pts[Math.round(u * n) % n], a = lerp(-PI / 2, PI / 2, v), o = 1 + C(a) * 0.035, cap = p[1] > 0.004; return { p: [p[0] * o, bend(p[0], p[1]) + S(a) * th * 0.65, -p[1] * o], c: cap ? mixc(skin, sk2, clamp01(0.5 + nz(p[0] * 30, 1, p[1] * 30, k) * 2)) : rgb('#d8c19c') }; }, { wrap: true });
    return mergeGeos([side(1), side(-1), rim]);
  });

  /* בזיליקום: עלה מנופח בין העורקים, שוליים גליים */
  { const t = T(basilSheet()); M.basil = [phys({ map: t, bumpMap: t, bumpScale: -1.5, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#9fd060') })]; }
  G.basil = [0, 1, 2, 3].map((k) => {
    const L = 0.115 * (1 + 0.12 * (k % 3)), W = 0.078 * (1 + 0.1 * (k % 2)), curl = 1 + (k % 2) * 0.7;
    return param(26, 40, (u, v) => { const s = u * 2 - 1, y = v * 2 - 1, wd = W * Math.pow(S(PI * Math.pow(v, 0.82)), 0.72) + 0.0015, x = s * wd, rib = Math.abs(S((v * 8.8 + Math.abs(s) * 1.5) * PI)); return { p: [x, 0.02 + curl * (0.016 * Math.abs(s) ** 1.6 - 0.014 * y * y) + 0.0075 * rib * S(PI * Math.min(1, Math.abs(s) * 1.05)) + 0.006 * S(v * 17 + k) * Math.abs(s) ** 3, y * L * 0.98 + 0.012 * S(s * 2 + k)], c: mixc([1, 1, 1], [0.72, 0.8, 0.6], Math.abs(s) ** 4), t: [0.12 + u * 0.86, 0.12 + v * 0.86] }; }, { flip: true });
  });

  /* מוצרלה בייבי: כדור שהתחיל להימס ונשפך לשוליים */
  M.babyMozz = [phys({ roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, sheen: 0.5, sheenColor: new THREE.Color('#fff2d6') })];
  G.babyMozz = V3.map((k) => { const wh = rgb('#faf6ea'), cr = rgb('#eadbb6');
    return param(48, 26, (u, v) => { const a = u * TAU, sk = 1 + 0.18 * nz(C(a) * 1.4, 3, S(a) * 1.4, k), r = v < 0.55 ? 0.088 * S((v / 0.55) * PI * 0.5) : lerp(0.088, 0.108 * sk, Math.pow((v - 0.55) / 0.45, 1.3)); const y = v < 0.55 ? 0.028 + 0.05 * C((v / 0.55) * PI * 0.5) : lerp(0.028, -0.004, Math.pow((v - 0.55) / 0.45, 0.55)); const w = nz(C(a) * r * 26, y * 20, S(a) * r * 26, k) * 0.007; return { p: [C(a) * r, y + w, S(a) * r], c: mixc(wh, cr, clamp01(smooth(0.6, 1, v) * 0.8 + nz(C(a) * v * 4, 0, S(a) * v * 4, k))) }; }, { wrap: true }); });

  /* בצל מקורמל: סבך רצועות שקופות־זהובות */
  M.caraOnion = [reg(phys({ roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide }), '#d6c2b0', 0.26)];
  G.caraOnion = [0, 1, 2, 3].map((k) => {
    const parts = [], go = rgb('#b5732c'), br = rgb('#74390f'), dk = rgb('#331505');
    for (let i = 0; i < 9; i++) {
      const L = rnd(0.16, 0.3), cv = rnd(6, 15) * (R() < 0.5 ? -1 : 1), w = rnd(0.007, 0.0125), kk = k * 11 + i, f = rnd(3, 7), y0 = 0.008 + i * 0.0034;
      const g = param(30, 8, (u, v) => { const s = (u - 0.5) * L, th = s * cv, X = S(th) / cv, Z = (1 - C(th)) / cv, q = v * TAU, tp = Math.pow(S(PI * clamp01(u * 0.94 + 0.03)), 0.4), tw = S(u * f + kk) * 0.7, a = C(q) * w * tp, b = S(q) * 0.0042 * tp, n = nz(u * 5, v, 2, kk); return { p: [X + (-S(th)) * 0 + S(-th) * a * C(tw), y0 + b + a * S(tw) * 0.7 + 0.008 * S(u * 6 + kk), Z + C(th) * a * C(tw)], c: mixc(mixc(go, br, clamp01(0.45 + n * 2.4)), dk, clamp01(smooth(0.8, 1, Math.abs(u * 2 - 1)) * 0.8 + n)) }; });
      g.rotateY(rnd(0, 6)); g.translate(rnd(-0.05, 0.05), 0, rnd(-0.05, 0.05)); parts.push(g);
    }
    return mergeGeos(parts);
  });
}

const FAM = { greenOlive: 'olive', kalamata: 'kala' };
/* רדיוס המגע של כל תוספת (לצל שמתחתיה) */
export const FOOT = { basil: 0.1, babyMozz: 0.13, caraOnion: 0.12, sweetRoast: 0.1, tomRoast: 0.1, mush: 0.11, sweet: 0.055, greenOlive: 0.06, kalamata: 0.085, tuna: 0.085, onion: 0.11, tomato: 0.105, chili: 0.05, feta: 0.06, garlic: 0.075, corn: 0.07 };
const LIFT = { tomato: 0.045, tomRoast: 0.032, sweet: -0.004, sweetRoast: -0.006, feta: -0.006, garlic: -0.006, tuna: -0.004, corn: -0.004, kalamata: -0.004 };
export function makePiece(id) {
  init();
  const g = new THREE.Group(), gl = G[id] || G.corn, k = (R() * gl.length) | 0, ms = M[FAM[id] || id] || M.corn;
  const m = new THREE.Mesh(gl[k], ms[(R() * ms.length) | 0]); m.castShadow = m.receiveShadow = true;
  m.position.y = LIFT[id] || 0; m.rotation.set(rnd(-0.1, 0.1), R() * TAU, rnd(-0.1, 0.1), 'YXZ'); m.scale.setScalar(rnd(0.88, 1.14));
  if (id === 'onion' || id === 'mush' || id === 'basil') { m.rotation.x *= 0.5; m.rotation.z *= 0.5; }
  g.add(m); g.scale.setScalar(1.3); g.userData.foot = (FOOT[id] || 0.07) * 1.3 * m.scale.x;
  return g;
}
/* אפייה: צבע וברק של כל התוספות לפי t */
export function setBake(t) { for (const [m, to, r] of BAKE) { m.color.copy(m.userData.c0).lerp(to, t); if (r !== undefined) m.roughness = lerp(m.userData.r0, r, t); } }
/* אבני בניין לתוספות נוספות (דף הסדנה) */
export { blob, cuboid, ringGeo, rrect, phys, nz };
/* גאומטריה וחומר של תוספת — לשימוש חוזר בפסטות */
export function part(id, k = 0) { init(); return { geo: G[id][k % G[id].length], mat: M[FAM[id] || id][0] }; }
