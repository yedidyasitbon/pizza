/* =========================================================
   סקיצה: פסטה במחבת ← קופסת קרטון עגולה ← על מגש הפיצה
   הכול מחושב לפי הזמן t, כך שאפשר לקפוץ לכל רגע (__seek)
   ========================================================= */
import * as THREE from 'three';
import { sceneKit } from './scene.js?v=76';
import { param, mergeGeos, fbm, smooth, rgb, mixc, setupRenderer, studioEnv } from './kit3d.js?v=76';
import { mat, steel, makeTable, woodHandle, makeBoxMesh } from './props3d.js?v=76';
import { part } from './toppings3d.js?v=76';

const { tex, std, cnv, spot, speckle } = sceneKit;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let R = rng(7);
const rnd = (a, b) => a + R() * (b - a);

/* ---------- רטבים ---------- */
export const SAUCES = {
  cream: { name: 'שמנת פטריות', base: '#efe0bb', spots: ['#e4d0a0', '#f7edd2', '#e0c996'], flecks: [['#3a2f25', 220, 0.8, 1.8], ['#5d7431', 90, 0.8, 2.2]], pool: '#efe0bb', extra: 'mush' },
  rosa:  { name: 'רוזה',        base: '#e39466', spots: ['#d27a48', '#f0b78e', '#e8a070'], flecks: [['#b5341c', 140, 1.5, 4], ['#40601f', 70, 0.6, 1.6]], pool: '#e18f60', extra: 'tomato' },
  pesto: { name: 'שמנת פסטו',   base: '#a3ad55', spots: ['#8d9a40', '#c3c885', '#83953a'], flecks: [['#2a4410', 1100, 1.2, 3.2], ['#466a1c', 700, 1, 2.6], ['#f1e7c6', 300, 1, 2.4]], pool: '#a3ad55', extra: null }
};

function sauceCanvas(s) {
  const S = 1024, c = cnv(S, S), x = c.getContext('2d');
  x.fillStyle = s.base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) spot(x, R() * S, R() * S, rnd(20, 110), rnd(20, 100), s.spots[(R() * s.spots.length) | 0], 0.1, 0.04);
  for (const [col, n, a, b] of s.flecks) for (let i = 0; i < n * 2; i++) {            // שבבי עשבים/פלפל לא עגולים
    x.save(); x.translate(R() * S, R() * S); x.rotate(R() * 6.28); x.globalAlpha = rnd(0.55, 1); x.fillStyle = col; const w = rnd(a, b) * 1.5; x.beginPath(); x.ellipse(0, 0, w, w * rnd(0.35, 0.8), 0, 0, 7); x.fill(); x.restore();
  }
  x.globalAlpha = 1; return c;
}
const reliefCanvas = () => {
  const c = cnv(512, 512), x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) spot(x, R() * 512, R() * 512, rnd(6, 40), rnd(5, 24), R() < 0.5 ? '#aaa' : '#444', 0.35, 0.1);
  for (let i = 0; i < 260; i++) spot(x, R() * 512, R() * 512, rnd(2, 6), rnd(2, 5), '#ddd', 0.7, 0.3); return c;
};
/* רוטב סמיך: מבריק, עם תבליט עדין */
const sauceMat = (o = {}) => { const m = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 1.05, bumpMap: tex(reliefCanvas(), { srgb: false }), bumpScale: 0.5, ...o }); return m; };
function pastaCanvas() {
  const c = cnv(512, 512), x = c.getContext('2d');
  x.fillStyle = '#edcf86'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) spot(x, R() * 512, R() * 512, rnd(12, 60), rnd(8, 30), R() > 0.5 ? '#f6e0a6' : '#dcb466', 0.3, 0.2);
  speckle(x, 512, 512, 500, ['#c89a4c', '#fff0c4'], 0.5, 1.2, 0.35); return c;
}
/* ---------- גאומטריות ---------- */
// פנה: צינור עם חריצים, קצוות חתוכים באלכסון
function penneGeo(wet = 0, L = 0.36, ro = 0.066, ri = 0.047) {       // wet = מצופה רוטב: החריצים מתמלאים והדופן גלית
  const RB = wet ? 0.0007 : 0.0022, RC = wet ? 0.012 : 0.05, RN = wet ? 15 : 22;
  // דופן אחת רציפה: בחוץ (חריצים) ← שפה מעוגלת ← בפנים, חיתוך אלכסוני וכיפוף קל
  const NU = wet ? 60 : 88, out = [1, 1, 1], prof = []; const nz = wet ? 18 : 9, ni = 6;
  for (let i = 0; i <= nz; i++) prof.push([ro, lerp1(-1, 1, i / nz) * 0.985, 0]);
  prof.push([lerp1(ri, ro, 0.72), 1.012, 0.3], [lerp1(ri, ro, 0.28), 1.012, 0.45]);
  for (let i = 0; i <= ni; i++) prof.push([ri, lerp1(1, -1, i / ni) * 0.985, 1]);
  prof.push([lerp1(ri, ro, 0.28), -1.012, 0.45], [lerp1(ri, ro, 0.72), -1.012, 0.3], prof[0]);
  const n = prof.length - 1;
  return param(NU, n, (u, v) => {
    const a = u * Math.PI * 2, [r0, z0, inn] = prof[Math.round(v * n)], rib = inn === 0 ? RB * Math.cos(a * RN) : 0, lump = wet && inn === 0 ? 0.0035 + 0.0024 * Math.sin(a * 2 + z0 * 3.1) * Math.cos(z0 * 4.3 + 1) : 0, r = r0 + rib + lump + 0.0025 * Math.sin(z0 * 3), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.93, z = z0 * L / 2;
    const deep = inn === 1 ? 1 - 0.72 * (1 - Math.pow(Math.abs(z0), 3)) : 1, g = inn === 0 ? 1 - RC + RC * Math.cos(a * RN) : 1, k = deep * g;
    return { p: [x, y + 0.16 * z * z, z + x * (wet ? 0.5 : 0.7)], c: [k * out[0], k * k, k * k * 0.92], t: [u * 0.55 + 0.2, (z0 * 0.5 + 0.5) * 0.45 + (inn ? 0.5 : 0)] };
  }, { wrap: true });
}
function lerp1(a, b, t) { return a + (b - a) * t; }
/* קוביות עגבנייה מבושלות: גושים רכים לא אחידים */
function chunkGeo(s = 0.034) {
  const a = rgb('#b02c16'), b = rgb('#cf4a26'), d = rgb('#7a1a0c');
  return param(22, 14, (u, v) => { const t = u * Math.PI * 2, p = v * Math.PI, q = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)], n = fbm(q[0] * 1.8 + 5, q[1] * 1.8, q[2] * 1.8) - 0.5, w = 1 + n * 0.7; return { p: [q[0] * s * 1.25 * w, q[1] * s * 0.72 * w, q[2] * s * w], c: mixc(mixc(a, b, clamp01(0.4 + n * 2)), d, clamp01(-n * 2)) }; }, { wrap: true });
}
/* תלולית רוטב מתחת לפסטה — בלי חורים שחורים בין החתיכות */
function moundGeo(r, h, seed) {
  return param(72, 26, (u, v) => { const a = u * Math.PI * 2, w = 1 + (fbm(Math.cos(a) * 1.8 + seed, 1, Math.sin(a) * 1.8) - 0.5) * 0.16, x = Math.cos(a) * r * v * w, z = Math.sin(a) * r * v * w, k = 0.5 + 0.22 * v; return { p: [x, h * (1 - v * v) + (fbm(x * 7 + seed, 2, z * 7) - 0.5) * 0.07 * (1 - v ** 4) + 0.02 * Math.sqrt(Math.max(0, 1 - v)), z], c: [k, k * 0.92, k * 0.84], t: [0.5 + x * 0.5 / r, 0.5 + z * 0.5 / r] }; }, { wrap: true });
}


/* ---------- קופסת קרטון עגולה ומכסה שקוף (משותף להנפשה ולערימה באתר) ---------- */
const BOXH = 0.58;
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
function buildBowl(g, renderer) {
    const kr = (o) => mat(renderer, 'kraft', { roughness: 0.88, bump: 0.5, envMapIntensity: 0.6, ...o }), wall = (pts, N = 128) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), N);
    g.add(mesh(wall([[0.001, 0.018], [0.71, 0.018], [0.715, 0], [0.738, 0], [0.745, 0.01], [0.88, BOXH - 0.004]]), kr({ repeat: [2, 0.5], color: 0xf2e4d0 })));
    g.add(mesh(wall([[0.865, BOXH], [0.735, 0.04], [0.7, 0.028], [0.001, 0.026]]), kr({ repeat: [2, 0.5], color: 0xfff4e4, roughness: 0.55 })));          // פנים מצופה, מבריק קלות
    const lip = new THREE.TorusGeometry(0.886, 0.021, 14, 128); const rim = mesh(lip, kr({ repeat: [3, 0.1], color: 0xf6ead8 })); rim.rotation.x = Math.PI / 2; rim.position.y = BOXH + 0.002; g.add(rim);
    const seam = mesh(new THREE.BoxGeometry(0.03, BOXH * 0.985, 0.004), kr({ color: 0xdcc6a6, repeat: [0.1, 0.5] })); seam.position.set(0, BOXH / 2, 0.814); seam.rotation.x = 0.228; g.add(seam);                                    // תפר ההדבקה
}
function buildLid(g, cheap) {
    // מכסה PET: חצאית שנצמדת על שפת הקערה, טבעת נעילה, וכיפה נמוכה וחלקה
    const prof = [[0.925, -0.055], [0.93, -0.01], [0.94, 0.012], [0.925, 0.03], [0.9, 0.026], [0.885, 0.04], [0.87, 0.062]];
    for (let i = 1; i <= 14; i++) { const u = i / 14, r = 0.86 * (1 - u); prof.push([Math.max(0.001, r), 0.062 + 0.1 * Math.sqrt(1 - Math.pow(1 - u, 2)) * (1 - 0.15 * u) ]); }
    const geo = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 128);
    // שקוף עם שבירת אור והשתקפות — כמו פלסטיק אמיתי
    const clear = cheap
      // בערימה באתר: בלי שבירת אור (כבד בטלפון), רק שקיפות והשתקפות
      ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.04, ior: 1.57,
      specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2, transparent: true, opacity: 1, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(geo, clear));
    // קצוות הפלסטיק נראים לבנבנים (עובי החומר)
    const edgeMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ee, roughness: 0.15, transparent: true, opacity: 0.38, clearcoat: 1, depthWrite: false });
    const rimA = new THREE.Mesh(new THREE.TorusGeometry(0.935, 0.011, 8, 128), edgeMat); rimA.rotation.x = Math.PI / 2; rimA.position.y = 0.014; g.add(rimA);
    const rimB = new THREE.Mesh(new THREE.TorusGeometry(0.926, 0.006, 6, 128), edgeMat); rimB.rotation.x = Math.PI / 2; rimB.position.y = -0.055; g.add(rimB);
    const rimC = new THREE.Mesh(new THREE.TorusGeometry(0.875, 0.006, 6, 128), edgeMat); rimC.rotation.x = Math.PI / 2; rimC.position.y = 0.05; g.add(rimC);
}

/* קופסת פסטה סגורה ומלאה, לערימה שבסצנת הפיצה */
const PB_MAT = {};
export const PASTA_BOX = { h: BOXH + 0.17, r: 0.905 };
export function makePastaBox(k, renderer) {
  const s = SAUCES[k] || SAUCES.rosa;
  R = rng(k.length * 31 + 5);
  const g = new THREE.Group();
  buildBowl(g, renderer);
  const lid = new THREE.Group(); lid.position.y = BOXH + 0.01; buildLid(lid, true); g.add(lid);
  const sm = PB_MAT[k] ||= sauceMat({ map: tex(sauceCanvas(s)), vertexColors: true });
  const mound = mesh(moundGeo(0.77, 0.16, 3), sm); mound.position.y = 0.2; g.add(mound);
  const N = 74, im = new THREE.InstancedMesh(penneGeo(1), sm, N), d = new THREE.Object3D(); im.receiveShadow = true;
  for (let i = 0; i < N; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 0.58, y = 0.24 + R() * 0.17 + (1 - r / 0.58) * 0.13;
    d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); d.rotation.set(rnd(-0.35, 0.35), R() * 6.28, rnd(-0.4, 0.4), 'YXZ'); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new THREE.Color().setScalar(0.72 + (y - 0.24) * 1.1));
  }
  im.castShadow = true; g.add(im);
  return g;
}

/* ---------- הסצנה ---------- */
export function createPastaSketch(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  setupRenderer(renderer, 1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 9, 17);
  scene.environment = studioEnv(renderer);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 80);

  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x5a3418, 0.35));
  const key = new THREE.DirectionalLight(0xffe8cc, 1.9);
  key.position.set(-2.4, 6, 2.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 16 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4; scene.add(key);
  const warm = new THREE.PointLight(0xff8a40, 8, 0, 2); warm.position.set(3.5, 1.6, -2.5); scene.add(warm);

  scene.add(makeTable(renderer, 22));
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

  /* מחבת */
  const pan = new THREE.Group(); scene.add(pan);
  {
    const pts = new THREE.CatmullRomCurve3([[0.0001, 0], [0.9, 0], [1.0, 0.004], [1.07, 0.04], [1.13, 0.14], [1.2, 0.3], [1.235, 0.326], [1.232, 0.338], [1.2, 0.33], [1.165, 0.29], [1.1, 0.15], [1.045, 0.075], [0.98, 0.052], [0.9, 0.05], [0.0001, 0.05]].map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(120).map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y));
    const pg = new THREE.LatheGeometry(pts, 128), pp = pg.attributes.position, pu = pg.attributes.uv; for (let i = 0; i < pp.count; i++) pu.setXY(i, Math.atan2(pp.getZ(i), pp.getX(i)) / 3.14, Math.hypot(pp.getX(i), pp.getZ(i)) * 1.4);     // סימני חריטה מעגליים
    const iron = steel(renderer, { color: 0x4c4a4b, metalness: 0.75, roughness: 0.42, bump: 0.35, envMapIntensity: 1.2, side: THREE.DoubleSide }), st = steel(renderer, { color: 0xb4b2b0, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.5 });
    pan.add(mesh(pg, iron));
    const cv = new THREE.CatmullRomCurve3([V(-1.1, 0.19, 0), V(-1.2, 0.22, 0), V(-1.36, 0.3, 0), V(-1.6, 0.375, 0), V(-1.76, 0.415, 0)]), ng = new THREE.TubeGeometry(cv, 40, 0.03, 14, false), np = ng.attributes.position;
    for (let i = 0; i < np.count; i++) { const x = np.getX(i); np.setZ(i, np.getZ(i) * (2.2 + 1.6 * smooth(-1.35, -1.12, x))); } ng.computeVertexNormals(); pan.add(mesh(ng, st));
    for (const [y, z] of [[0.235, 0], [0.19, -0.06], [0.19, 0.06]]) { const rv = mesh(new THREE.SphereGeometry(0.02, 14, 10), st); rv.position.set(-1.115 - (y - 0.19) * 0.3, y, z); pan.add(rv); }
    const grip = woodHandle(renderer, 1.25, 0.08, 0xa87446); grip.quaternion.setFromUnitVectors(V(0, 1, 0), V(-1.13, 0.26, 0).normalize()); grip.position.set(-1.68, 0.4, 0); pan.add(grip);
    const fer = mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.07, 28), st); fer.quaternion.copy(grip.quaternion); fer.position.set(-1.69, 0.402, 0); pan.add(fer);
  }
  // רוטב במחבת: כתם לא עגול עם שוליים רכים, שמתפשט מנקודת הנפילה
  const blob = (() => {
    const c = cnv(512, 512), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
    x.filter = 'blur(10px)'; x.fillStyle = '#fff'; x.beginPath();
    for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, r = 200 + 22 * Math.sin(a * 3 + 1) + 14 * Math.sin(a * 7) + rnd(-6, 6); x.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); }
    x.fill();
    for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = rnd(205, 235); x.beginPath(); x.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, rnd(10, 22), 0, 7); x.fill(); }
    return c;
  })();
  // שאריות אחרי הערבוב: פסים דקים ולא כתם מלא
  const smear = (() => {
    const c = cnv(512, 512), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
    x.filter = 'blur(6px)'; x.strokeStyle = '#fff'; x.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const r = rnd(60, 220), a = R() * 6.28; x.globalAlpha = rnd(0.25, 0.7); x.lineWidth = rnd(6, 22); x.beginPath(); x.arc(256, 256, r, a, a + rnd(0.4, 1.6)); x.stroke(); }
    return c;
  })();
  const poolMat = sauceMat({ transparent: true, alphaMap: tex(blob, { srgb: false }), depthWrite: false });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), poolMat);
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.056; pool.receiveShadow = true; pan.add(pool);
  const smearMat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6, transparent: true, alphaMap: tex(smear, { srgb: false }), depthWrite: false });
  const residue = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), smearMat);
  residue.rotation.x = -Math.PI / 2; residue.position.y = 0.054; pan.add(residue);

  // סיר רוטב קטן שנוטה ושופך
  const SP = V(0.55, 1.75, -0.55);
  const pot = new THREE.Group(); scene.add(pot);
  {
    const st = steel(renderer, { side: THREE.DoubleSide, roughness: 0.24 });
    const pr = [[0, 0], [0.3, 0], [0.33, 0.03], [0.34, 0.36], [0.365, 0.4], [0.35, 0.405], [0.32, 0.37], [0.31, 0.035], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = mesh(new THREE.LatheGeometry(pr, 80), st); body.position.y = -0.2; pot.add(body);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.31, 40), poolMat.clone()); inner.material.alphaMap = null; inner.material.transparent = false;
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.1; pot.add(inner); pot.userData.sauce = inner;
    const h = woodHandle(renderer, 0.8, 0.042, 0x9a6238); h.rotation.z = Math.PI / 2 - 0.25; h.position.set(-0.45, 0.17, 0); pot.add(h); const j = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.2, 16), st); j.rotation.z = Math.PI / 2 - 0.25; j.position.set(-0.4, 0.158, 0); pot.add(j);
  }
  pot.position.copy(SP); pot.rotation.y = -0.6;
  // זרם רוטב: צינור מעוקל מפי הסיר אל המחבת, נחשף מלמעלה למטה
  const LIP = V(0.92, 1.95, -0.2), DROP = V(0.05, 0.08, 0.05);
  const streamCurve = new THREE.CatmullRomCurve3([LIP, V(0.98, 1.6, -0.12), V(0.7, 0.9, -0.03), V(0.35, 0.4, 0.02), DROP]);
  const SEG = 48, RS = 10;
  const streamGeo = new THREE.TubeGeometry(streamCurve, SEG, 0.045, RS, false);
  { // צר יותר למטה, כמו נוזל שנמתח
    const p = streamGeo.attributes.position, tmp = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      const seg = Math.floor(i / (RS + 1)) / SEG, c = streamCurve.getPointAt(seg);
      tmp.fromBufferAttribute(p, i).sub(c).multiplyScalar(1.15 - 0.45 * seg + 0.06 * Math.sin(seg * 40)); p.setXYZ(i, c.x + tmp.x, c.y + tmp.y, c.z + tmp.z);
    }
    streamGeo.computeVertexNormals();
  }
  const stream = new THREE.Mesh(streamGeo, new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 0.8 }));
  stream.castShadow = true; scene.add(stream);
  const STREAM_N = streamGeo.index.count;

  /* קופסת קרטון עגולה עם מכסה שקוף */
  const BOX0 = V(2.55, 0, 0.35);
  const box = new THREE.Group(); scene.add(box);
  buildBowl(box, renderer);
  const lid = new THREE.Group(); scene.add(lid);
  buildLid(lid, false);

  /* מגש פיצה סגור (רק כשיש גם פיצה בהזמנה) */
  const PBW = 3.45, PBH = 0.34;
  const pbox = new THREE.Group(); scene.add(pbox);
  {
    const pb = makeBoxMesh(renderer, PBW, 0.32, 0.025); pbox.add(pb);
    const c = cnv(1024, 190), x = c.getContext('2d');
    x.fillStyle = '#121010'; x.beginPath(); x.roundRect(6, 6, 1012, 178, 34); x.fill();
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.232), new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.45 }));
    st.position.set(0, PBH * 0.55, PBW / 2 + 0.058); pbox.add(st);
    var setName = (name) => {
      name = String(name || '').trim().slice(0, 14); st.visible = !!name; if (!name) return;
      x.clearRect(0, 0, 1024, 190); x.fillStyle = '#121010'; x.beginPath(); x.roundRect(6, 6, 1012, 178, 34); x.fill();
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f6efe4'; x.font = '700 110px Assistant, sans-serif'; x.fillText(name, 512, 100);
      st.material.map.needsUpdate = true;
    };
    setName('');
  }

  /* ---------- חלקים: פנה, פטריות, עגבניות ---------- */
  const NP = 130;
  const pGeo = penneGeo();
  const pastaMat = new THREE.MeshPhysicalMaterial({ map: tex(pastaCanvas()), roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.3, vertexColors: true });
  const coatMat = sauceMat({ transparent: true, vertexColors: true });
  const penne = new THREE.InstancedMesh(pGeo, pastaMat, NP); penne.castShadow = penne.receiveShadow = true;
  const coat = new THREE.InstancedMesh(penneGeo(1), coatMat, NP); coat.receiveShadow = true;
  const NM = 26, mp = part('mush', 1), mush = new THREE.InstancedMesh(mp.geo.clone().scale(1.15, 1.15, 1.15), mp.mat.clone(), NM); mush.castShadow = true;
  const NT = 34, tom = new THREE.InstancedMesh(chunkGeo(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.12 }), NT);
  scene.add(penne, coat, mush, tom);
  for (let i = 0; i < NP; i++) { const c = new THREE.Color().setHSL(0, 0, rnd(0.9, 1.05)); penne.setColorAt(i, c); coat.setColorAt(i, c); }

  // מיקום בסיס במחבת ובקופסה לכל חלק
  const pieces = [];
  const mk = (im, i, kind) => {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.82;
    const br = Math.sqrt(R()) * 0.7, ba = R() * Math.PI * 2;
    const layerBox = rnd(0, 1);
    pieces.push({
      im, i, kind,
      a, r, y: 0.11 + rnd(0, 0.24) * (1 - r / 1.25), e: V(rnd(-0.25, 0.25), R() * 6.28, rnd(-0.25, 0.25)),
      hop: rnd(0.25, 0.5), dl: rnd(0, 0.28), spin: V(rnd(-3, 3), rnd(-2, 2), rnd(-3, 3)),
      ...(() => { // בתוך הקופסה, בלי לחדור את הדופן המשופעת
        const by = 0.1 + layerBox * 0.36 + (1 - br / 0.7) * 0.1, maxR = 0.74 + 0.14 * (by / BOXH) - 0.27;
        const rr = Math.min(br, maxR); return { bx: Math.cos(ba) * rr, bz: Math.sin(ba) * rr, by };
      })(), be: V(rnd(-0.3, 0.3), R() * 6.28, rnd(-0.3, 0.3)),
      fly: 0, drop: 0
    });
  };
  for (let i = 0; i < NP; i++) mk(penne, i, 'penne');
  for (let i = 0; i < NM; i++) mk(mush, i, 'mush');
  for (let i = 0; i < NT; i++) mk(tom, i, 'tom');
  // סדר מעבר לקופסה: מהצד הקרוב לקופסה קודם
  const order = pieces.slice().sort((p, q) => Math.cos(q.a) * q.r - Math.cos(p.a) * p.r);
  order.forEach((p, k) => { p.fly = k / order.length; });
  pieces.forEach((p) => { p.drop = R(); });

  /* ---------- מצב ---------- */
  let sauce = 'rosa', withPizza = true, T = 0, playing = false;
  const TINT = new THREE.Color();
  const TL = { pour0: 1.2, pour1: 2.1, toss0: 2.1, toss1: 4.5, lift0: 4.5, lift1: 5.0, fly0: 4.8, fly1: 6.0, away0: 6.0, away1: 6.8, lid0: 6.5, lid1: 7.3, stack0: 7.5, stack1: 9.0 };
  const END = () => (withPizza ? TL.stack1 + 0.6 : TL.lid1 + 0.8);
  function setSauce(k) {
    sauce = k; const s = SAUCES[k];
    coatMat.map?.dispose(); coatMat.map = tex(sauceCanvas(s)); coatMat.needsUpdate = true;
    pool.material.color.set(s.pool); pool.material.map?.dispose(); pool.material.map = tex(sauceCanvas(s)); pool.material.needsUpdate = true;
    stream.material.color.set(s.pool); pot.userData.sauce.material.color.set(s.pool);
    smearMat.color.set(s.pool);
    mush.visible = s.extra === 'mush'; tom.visible = s.extra === 'tomato';
    TINT.set(s.pool).lerp(new THREE.Color('#ffffff'), 0.15);
  }

  /* מטריצות לפי זמן */
  const dummy = new THREE.Object3D();
  function panPose(t, o = dummy) {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
    if (t > TL.toss0 && t < TL.toss1) {
      const s = ((t - TL.toss0) / 0.8) % 1;
      o.position.x = -0.1 * Math.sin(s * Math.PI * 2); o.position.y = 0.05 * Math.sin(s * Math.PI);
      o.rotation.z = 0.07 * Math.sin(s * Math.PI * 2);
    }
    const u = ease(seg(t, TL.lift0, TL.lift1)), w = ease(seg(t, TL.away0, TL.away1));
    o.position.x += 0.55 * u * (1 - w) - 8 * w; o.position.y += 0.75 * u * (1 - w); o.rotation.z += -0.55 * u * (1 - w);
    o.updateMatrix(); return o.matrix.clone();
  }
  const PB_END = V(-0.4, 0, -0.35);
  function boxPose(t) {
    const s = ease(seg(t, TL.stack0 + 0.55, TL.stack1)), arc = Math.sin(Math.PI * s) * 1.2;
    const p = withPizza ? BOX0.clone().lerp(V(PB_END.x, PBH, PB_END.z), s) : BOX0.clone();
    if (withPizza) p.y += arc;
    return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z);
  }
  // מיקום מקומי במחבת
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
  function localInPan(p, t) {
    const tossT = clamp01((t - TL.toss0) / (TL.toss1 - TL.toss0)) * 3, c = Math.floor(tossT), s = tossT - c;
    const ang = p.a + 0.32 * (Math.min(c, 3) + (c < 3 ? ease(s) : 0));
    const h = c < 3 && t > TL.toss0 ? p.hop * Math.sin(Math.PI * clamp01((s - p.dl) / 0.62)) : 0;
    let y = p.y + h;
    // נפילה פנימה (פטריות/עגבניות)
    let dropK = 1;
    if (p.kind !== 'penne') { const d0 = p.kind === 'mush' ? 0.55 : TL.pour0 + 0.1; dropK = easeOut(seg(t, d0 + p.drop * 0.55, d0 + p.drop * 0.55 + 0.45)); y += (1 - dropK) * 2.6; }
    _p.set(Math.cos(ang) * p.r, y, Math.sin(ang) * p.r);
    const spinK = clamp01(tossT / 3);
    _e.set(p.e.x + p.spin.x * spinK, p.e.y + p.spin.y * spinK + (ang - p.a), p.e.z + p.spin.z * spinK);
    _q.setFromEuler(_e);
    return new THREE.Matrix4().compose(_p.clone(), _q.clone(), new THREE.Vector3(1, 1, 1)).toArray();
  }
  const _m = new THREE.Matrix4(), _a = new THREE.Matrix4(), _b = new THREE.Matrix4();
  const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
  function apply(t) {
    T = t;
    const S = SAUCES[sauce];
    // מחבת ובריכת רוטב
    pan.matrixAutoUpdate = false; pan.matrix.copy(panPose(t)); pan.matrixWorldNeedsUpdate = true;
    // הרוטב מתפשט, ובערבוב נספג בפסטה — נשארים רק פסים דקים במחבת
    const g = easeOut(seg(t, TL.pour0 + 0.2, TL.pour1 + 0.3)), mix = ease(seg(t, TL.toss0 + 0.2, TL.toss0 + 1.8));
    pool.scale.setScalar(Math.max(0.0001, 0.25 + 0.75 * g));
    pool.visible = mix < 1; poolMat.opacity = 0.97 * (1 - mix) * Math.min(1, g * 3);
    residue.material.opacity = 0.75 * mix * (1 - 0.3 * seg(t, TL.fly0, TL.fly1));
    // סיר: נכנס, נוטה, שופך ויוצא
    const pin = ease(seg(t, TL.pour0 - 0.7, TL.pour0 - 0.1)), tilt = ease(seg(t, TL.pour0 - 0.25, TL.pour0 + 0.1)) * (1 - ease(seg(t, TL.pour1 - 0.15, TL.pour1 + 0.25)));
    const pout = ease(seg(t, TL.pour1 + 0.2, TL.pour1 + 0.8));
    pot.visible = pin > 0 && pout < 1;
    // הסיר מסתובב סביב השפה שלו, כך שהזרם יוצא בדיוק משם
    pot.rotation.set(0, -0.6, -1.05 * tilt); pot.position.set(0, 0, 0); pot.updateMatrixWorld();
    const lipW = V(0.36, 0.2, 0).applyMatrix4(pot.matrixWorld);
    pot.position.copy(LIP).sub(lipW).add(V((1 - pin) * 2.5 + pout * 2.5, (1 - pin) * 0.8 + pout * 0.8, 0));
    // זרם: נחשף מפי הסיר כלפי מטה, ובסוף הזנב נופל
    const head = seg(t, TL.pour0, TL.pour0 + 0.3), tail = seg(t, TL.pour1 - 0.2, TL.pour1 + 0.15);
    stream.visible = head > 0 && tail < 1;
    const s0 = Math.floor(tail * SEG) * RS * 6, s1 = Math.floor(head * SEG) * RS * 6;
    streamGeo.setDrawRange(s0, Math.max(0, Math.min(STREAM_N, s1) - s0));
    coatMat.opacity = ease(seg(t, TL.toss0 - 0.1, TL.toss0 + 1.4));
    if (coatMat.transparent !== coatMat.opacity < 0.995) { coatMat.transparent = !coatMat.transparent; coatMat.needsUpdate = true; }   // אטום בסוף — אחרת לא רואים אותו מבעד למכסה
    // גם הפנים של הפנה נצבע ברוטב
    pastaMat.color.set('#ffffff').lerp(TINT, coatMat.opacity);
    // קופסה ומכסה
    const bm = boxPose(t); box.matrixAutoUpdate = false; box.matrix.copy(bm); box.matrixWorldNeedsUpdate = true;
    const lk = ease(seg(t, TL.lid0, TL.lid1));
    lid.matrixAutoUpdate = false;
    lid.matrix.copy(bm).multiply(new THREE.Matrix4().makeRotationZ((1 - lk) * 0.5)).premultiply(new THREE.Matrix4().makeTranslation(0, BOXH + 0.01 + (1 - lk) * 2.2, 0));
    lid.matrixWorldNeedsUpdate = true;
    lid.visible = t > TL.lid0 - 0.05;
    // מגש פיצה
    pbox.visible = withPizza && t > TL.stack0;
    const pk = ease(seg(t, TL.stack0, TL.stack0 + 0.8));
    pbox.position.set(lerpN(-9, PB_END.x, pk), 0, PB_END.z);
    // חלקים
    const panM = panPose(t);
    for (const p of pieces) {
      if (!p.im.visible) continue;
      const f0 = TL.fly0 + p.fly * (TL.fly1 - TL.fly0 - 0.45), f = clamp01((t - f0) / 0.45);
      // במחבת
      _a.fromArray(localInPan(p, Math.min(t, f0))); _a.premultiply(f > 0 ? panPose(f0) : panM);
      if (f <= 0) { _m.copy(_a); }
      else {
        _p.set(p.bx, p.by, p.bz); _e.set(p.be.x, p.be.y, p.be.z); _q.setFromEuler(_e); _s.set(1, 1, 1);
        _b.compose(_p, _q, _s).premultiply(bm);
        _a.decompose(_pa, _qa, _s); _b.decompose(_pb, _qb, _s); _s.set(1, 1, 1);
        const k = ease(f), pos = _pa.clone().lerp(_pb, k); pos.y += Math.sin(Math.PI * k) * 0.55;
        _m.compose(pos, _qa.clone().slerp(_qb, k), _s);
      }
      p.im.setMatrixAt(p.i, _m);
      if (p.im === penne) { _m.scale(V(1.07, 1.07, 1.015)); coat.setMatrixAt(p.i, _m); }
    }
    for (const im of [penne, coat, mush, tom]) im.instanceMatrix.needsUpdate = true;
    // צבע הפטריות: מתכסות ברוטב
    mush.material.color.set('#ffffff').lerp(new THREE.Color(S.pool), 0.35 * coatMat.opacity);
    // מצלמה
    camAt(t);
  }
  const lerpN = (a, b, k) => a + (b - a) * k;
  const KEYS = () => [
    [0, V(0.5, 4.3, 4.3), V(0.1, 0.1, 0.1)],
    [TL.lift0, V(1.5, 4.6, 5.4), V(1.2, 0.3, 0.2)],
    [TL.away0 + 0.3, V(2.9, 3.2, 3.9), V(2.55, 0.4, 0.35)],
    ...(withPizza ? [[TL.stack0, V(0.9, 5.4, 8.2), V(0.4, 0.5, -0.1)]] : [])
  ];
  let aspectK = 1;
  function camAt(t) {
    const ks = KEYS(); let pos = ks[0][1].clone(), tg = ks[0][2].clone();
    for (let i = 1; i < ks.length; i++) {
      const k = ease(seg(t, ks[i][0], ks[i][0] + 1.0));
      pos.lerp(ks[i][1], k); tg.lerp(ks[i][2], k);
    }
    pos.sub(tg).multiplyScalar(aspectK).add(tg);
    camera.position.copy(pos); camera.lookAt(tg);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    aspectK = w / h < 1 ? Math.min(1.75, 1 + (1 - w / h) * 1.1) : 1;
  }
  new ResizeObserver(resize).observe(canvas); resize();

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing) { T += dt; if (T >= END()) { T = END(); playing = false; onEnd?.(); } }
    apply(T);
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
  let onEnd = null;
  setSauce('rosa'); apply(0);

  return {
    play(k, pizza) { R = rng(7); setSauce(k); withPizza = pizza; T = 0; playing = true; },
    setPizza(v) { withPizza = v; },
    seek(t) { playing = false; T = t; },
    onEnd(fn) { onEnd = fn; },
    setName(n) { setName(n); },
    // עצירת הציור כשהחלון סגור (חוסך סוללה)
    pause() { renderer.setAnimationLoop(null); },
    resume() { last = performance.now(); resize(); renderer.setAnimationLoop(loop); },
    get t() { return T; }
  };
}

/* ---------- תמונה קטנה לכפתור: צלחת עם שלוש הפסטות (מצוירת פעם אחת בתלת־ממד) ---------- */
// keys: אילו רטבים (שלושה = צלחת מחולקת, אחד = מנה אחת מלמעלה, לסל)
export function renderPlate(px = 240, keys = ['rosa', 'cream', 'pesto']) {
  const one = keys.length === 1, AR = one ? 1 : 0.8;
  R = rng(21);
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2); renderer.setSize(px, Math.round(px * AR), false);
  setupRenderer(renderer, 1); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x5a3418, 0.35));
  const key = new THREE.DirectionalLight(0xffeedb, 2); key.position.set(-3, 4.6, 0.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = 0.012; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 1, far: 10 }); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1 / AR, 0.1, 50);
  if (one) { camera.position.set(0, 4.9, 1.6); camera.lookAt(0, -0.05, 0); } else { camera.position.set(0, 3.0, 3.9); camera.lookAt(0, -0.02, 0.05); }

  // קערה קרמית לבנה
  const bowlPts = [[0, -0.32], [0.55, -0.32], [0.6, -0.3], [0.95, -0.12], [1.2, 0.14], [1.26, 0.18], [1.23, 0.2], [1.15, 0.12], [0.9, -0.1], [0.55, -0.24], [0, -0.24]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(new THREE.CatmullRomCurve3(bowlPts.map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(100).map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), 128),
    new THREE.MeshPhysicalMaterial({ color: 0xf1ece2, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide })); bowl.castShadow = bowl.receiveShadow = true;
  scene.add(bowl);

  const geo = penneGeo(1), mg = part('mush', 1), sh = (m) => { m.castShadow = m.receiveShadow = true; scene.add(m); };
  const dummy = new THREE.Object3D();
  keys.forEach((k, si) => {
    const s = SAUCES[k];
    const sm = sauceMat({ map: tex(sauceCanvas(s)), vertexColors: true });
    const N = one ? 120 : 52, im = new THREE.InstancedMesh(geo, sm, N);
    if (one) { const mo = new THREE.Mesh(moundGeo(0.86, 0.27, 2), sm); mo.position.y = -0.13; sh(mo); }
    const span = Math.PI * 2 / keys.length, a0 = Math.PI / 2 + si * span - span / 2; // שלושה פלחים, אחד מהם מול המצלמה
    const place = (o, lift = 0) => {
      const a = a0 + (one ? R() * span : rnd(0.12, span - 0.12)), r = 0.1 + Math.sqrt(R()) * 0.64;
      o.position.set(Math.cos(a) * r, -0.16 + (1 - r * r) * 0.3 + rnd(-0.02, 0.1) + lift, Math.sin(a) * r);
      return o;
    };
    for (let i = 0; i < N; i++) {
      place(dummy); dummy.rotation.set(rnd(-0.34, 0.3), R() * 6.28, rnd(-0.3, 0.3), 'YXZ');
      dummy.scale.setScalar(1.25); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, new THREE.Color().setScalar(rnd(0.9, 1.04)));
    }
    sh(im);
    if (s.extra === 'mush') {
      const m = new THREE.InstancedMesh(mg.geo, mg.mat, 9);
      for (let i = 0; i < 9; i++) { place(dummy, 0.1); dummy.rotation.set(rnd(-0.4, 0.4), R() * 6.28, rnd(-0.4, 0.4)); dummy.scale.setScalar(1.6); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      sh(m);
    }
    if (s.extra === 'tomato') {
      const m = new THREE.InstancedMesh(chunkGeo(0.05), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.12 }), 12);
      for (let i = 0; i < 12; i++) { place(dummy, 0.1); dummy.rotation.set(R() * 3, R() * 3, R() * 3); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      sh(m);
    }
    if (k === 'pesto') { // עלי בזיליקום
      const lf = part('basil', 1), m = new THREE.InstancedMesh(lf.geo, lf.mat, 7);
      for (let i = 0; i < 7; i++) { place(dummy, 0.13); dummy.rotation.set(rnd(-0.3, 0.3), R() * 6.28, rnd(-0.3, 0.3)); dummy.scale.setScalar(1.25); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      sh(m);
    }
  });
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
 renderer.dispose(); renderer.forceContextLoss();
  return url;
}
