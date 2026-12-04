/* =========================================================
   סקיצה: פסטה במחבת ← קופסת קרטון עגולה ← על מגש הפיצה
   הכול מחושב לפי הזמן t, כך שאפשר לקפוץ לכל רגע (__seek)
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { sceneKit } from './scene.js?v=44';

const { tex, std, cnv, spot, speckle, burntWoodCanvas, noiseCanvas } = sceneKit;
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
  cream: { name: 'שמנת פטריות', base: '#e8d4a4', spots: ['#dcc38c', '#f1e3c0', '#d7bd86'], flecks: [['#3a2f25', 220, 0.8, 1.8], ['#5d7431', 90, 0.8, 2.2]], pool: '#e9d6a8', extra: 'mush' },
  rosa:  { name: 'רוזה',        base: '#e27b3e', spots: ['#d2642c', '#ef9a5c', '#e88a4a'], flecks: [['#b5341c', 140, 1.5, 4], ['#40601f', 70, 0.6, 1.6]], pool: '#e07037', extra: 'tomato' },
  pesto: { name: 'שמנת פסטו',   base: '#98a447', spots: ['#8a983c', '#b4bb6c', '#7f9236'], flecks: [['#2a4410', 1100, 1.2, 3.2], ['#466a1c', 700, 1, 2.6], ['#f1e7c6', 300, 1, 2.4]], pool: '#9aa64c', extra: null }
};

function sauceCanvas(s) {
  const c = cnv(512, 512), x = c.getContext('2d');
  x.fillStyle = s.base; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) spot(x, R() * 512, R() * 512, rnd(14, 60), rnd(10, 40), s.spots[(R() * s.spots.length) | 0], 0.35, 0.3);
  for (const [col, n, a, b] of s.flecks) speckle(x, 512, 512, n, [col], a, b, 0.9);
  return c;
}
function pastaCanvas() {
  const c = cnv(256, 256), x = c.getContext('2d');
  x.fillStyle = '#ecd292'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) spot(x, R() * 256, R() * 256, rnd(10, 40), rnd(6, 20), R() > 0.5 ? '#f3dca4' : '#dfc07c', 0.3, 0.3);
  return c;
}
function kraftCanvas(light) {
  const c = cnv(512, 512), x = c.getContext('2d');
  x.fillStyle = light ? '#c79f71' : '#b4895a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) spot(x, R() * 512, R() * 512, rnd(20, 80), rnd(20, 80), R() > 0.5 ? '#d0ab7e' : '#a77c4f', 0.18, 0.2);
  speckle(x, 512, 512, 2600, ['#8a6238', '#e1c39d', '#6e4c2b'], 0.4, 1.3, 0.35);
  return c;
}

/* ---------- גאומטריות ---------- */
// פנה: צינור עם חריצים, קצוות חתוכים באלכסון
function penneGeo(L = 0.36, ro = 0.066, ri = 0.05) {
  const sh = new THREE.Shape(), n = 120, ribs = 22;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, r = ro * (1 + 0.014 * Math.cos(a * ribs));
    i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= 48; i++) { const a = -(i / 48) * Math.PI * 2; i ? hole.lineTo(Math.cos(a) * ri, Math.sin(a) * ri) : hole.moveTo(Math.cos(a) * ri, Math.sin(a) * ri); }
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: L, steps: 8, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -L / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    uv.setXY(i, (Math.atan2(y, x) / (Math.PI * 2) + 0.5) * 1.6 + R() * 0.0, (z / L + 0.5) * 1.1 + Math.hypot(x, y) * 4); // UV עגול, בלי פסים
    p.setZ(i, z + x * 1.05);                                   // חיתוך אלכסוני
    const k = 1 + 0.06 * Math.sin((z / L) * Math.PI);          // קצת עבה באמצע
    p.setX(i, x * k); p.setY(i, y * k * 0.94);
  }
  g.computeVertexNormals();
  return g;
}
function mushGeo() {
  const sh = new THREE.Shape(), W = 0.13, H = 0.11, sw = 0.036, sl = 0.09;
  sh.moveTo(-sw, -sl);
  sh.quadraticCurveTo(-sw * 1.25, -sl * 0.4, -sw * 1.1, 0);
  sh.quadraticCurveTo(-W * 0.6, -0.006, -W, -0.008);
  sh.bezierCurveTo(-W * 1.05, H * 0.9, W * 1.05, H * 0.9, W, -0.008);
  sh.quadraticCurveTo(W * 0.6, -0.006, sw * 1.1, 0);
  sh.quadraticCurveTo(sw * 1.25, -sl * 0.4, sw, -sl);
  sh.quadraticCurveTo(0, -sl * 1.12, -sw, -sl);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2, curveSegments: 14 });
  g.translate(0, 0, -0.009); g.computeVertexNormals();
  // צבע: שוליים חומים, פנים בהיר
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const inner = Math.abs(p.getZ(i)) > 0.012 && (y < 0 ? Math.abs(x) < sw * 0.8 && y > -sl * 0.9 : (x * x) / (W * W * 0.7) + (y * y) / (H * H * 0.42) < 1);
    const c = new THREE.Color(inner ? '#c8b293' : '#6f5137');
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}


/* ---------- קופסת קרטון עגולה ומכסה שקוף (משותף להנפשה ולערימה באתר) ---------- */
const BOXH = 0.58;
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
function buildBowl(g) {
    const kOut = std({ map: tex(kraftCanvas(false), { repeat: [3, 1] }), roughness: 0.92 });
    const kIn = std({ map: tex(kraftCanvas(true), { repeat: [3, 1] }), roughness: 0.95, side: THREE.BackSide });
    const prof = [[0.001, 0], [0.74, 0], [0.76, 0.012], [0.88, BOXH], [0.905, BOXH + 0.012]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(prof, 96), kOut));
    const inner = [[0.001, 0.025], [0.735, 0.025], [0.865, BOXH]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(inner, 96), kIn));
    const rim = mesh(new THREE.TorusGeometry(0.888, 0.018, 10, 96), kOut); rim.rotation.x = Math.PI / 2; rim.position.y = BOXH + 0.004; g.add(rim);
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
export function makePastaBox(k) {
  const s = SAUCES[k] || SAUCES.rosa;
  R = rng(k.length * 31 + 5);
  const g = new THREE.Group();
  buildBowl(g);
  const lid = new THREE.Group(); lid.position.y = BOXH + 0.01; buildLid(lid, true); g.add(lid);
  const mat = PB_MAT[k] ||= new THREE.MeshPhysicalMaterial({ map: tex(sauceCanvas(s)), roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 0.7, ...(k === 'cream' ? { color: 0xf3dfb0 } : {}) });
  const N = 70, im = new THREE.InstancedMesh(penneGeo(), mat, N), d = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 0.62, y = 0.1 + R() * 0.3 + (1 - r / 0.62) * 0.12;
    d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); d.rotation.set(rnd(-0.35, 0.35), R() * 6.28, rnd(-0.4, 0.4), 'YXZ'); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  }
  im.castShadow = true; g.add(im);
  return g;
}

/* ---------- הסצנה ---------- */
export function createPastaSketch(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 9, 17);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 80);

  scene.add(new THREE.HemisphereLight(0xffe7cc, 0x140b07, 0.4));
  const key = new THREE.DirectionalLight(0xffe2bf, 2.7);
  key.position.set(-2.4, 6, 2.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 16 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
  const warm = new THREE.PointLight(0xff7a30, 14, 0, 2); warm.position.set(3.5, 1.6, -2.5); scene.add(warm);

  const table = new THREE.Mesh(new THREE.PlaneGeometry(22, 22),
    std({ map: tex(burntWoodCanvas(), { repeat: [2.6, 2.6] }), roughness: 0.85, bumpMap: tex(noiseCanvas(256, 22, 60, 200), { repeat: [6, 6], srgb: false }), bumpScale: 0.6 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

  /* מחבת */
  const pan = new THREE.Group(); scene.add(pan);
  {
    const pts = [[0, 0], [0.98, 0], [1.07, 0.03], [1.2, 0.3], [1.23, 0.315], [1.2, 0.322], [1.165, 0.3], [1.045, 0.065], [0.97, 0.05], [0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = mesh(new THREE.LatheGeometry(pts, 96), std({ color: 0x29272a, metalness: 0.75, roughness: 0.42, envMapIntensity: 0.8 }));
    const floor = mesh(new THREE.CircleGeometry(0.975, 96), std({ color: 0x1d1b1d, metalness: 0.6, roughness: 0.55 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.051;
    // ידית: פלטה מסומרת לדופן, צוואר מתכת ואחיזת עץ — כולם על אותו קו
    const steel = std({ color: 0x5a585b, metalness: 0.9, roughness: 0.35, envMapIntensity: 1 });
    const between = (g, a, b) => { const o = mesh(g, steel); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return o; };
    const A = V(-1.1, 0.2, 0), B = V(-1.62, 0.36, 0), C = V(-2.85, 0.66, 0);
    const plate = mesh(new THREE.BoxGeometry(0.05, 0.2, 0.2), steel);
    plate.position.set(-1.155, 0.19, 0); plate.rotation.z = -0.4;   // צמוד לדופן המשופעת
    const neck = between(new THREE.CylinderGeometry(0.05, 0.06, A.distanceTo(B) + 0.04, 16), A, B);
    const grip = between(new THREE.CylinderGeometry(0.075, 0.068, B.distanceTo(C), 20), B.clone().lerp(C, 0.02), C);
    grip.material = std({ color: 0x8d6440, roughness: 0.55 });
    const cap = mesh(new THREE.SphereGeometry(0.068, 16, 10), grip.material); cap.position.copy(C);
    const ferrule = between(new THREE.CylinderGeometry(0.082, 0.082, 0.07, 20), B, B.clone().lerp(C, 0.06));
    const rivets = [-0.055, 0.055].map((z) => { const r = mesh(new THREE.SphereGeometry(0.022, 10, 8), steel); r.position.set(-1.11, 0.2, z); return r; });
    pan.add(body, floor, plate, neck, grip, cap, ferrule, ...rivets);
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
  const poolMat = new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.18, transparent: true, alphaMap: tex(blob, { srgb: false }), depthWrite: false });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), poolMat);
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.056; pool.receiveShadow = true; pan.add(pool);
  const smearMat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6, transparent: true, alphaMap: tex(smear, { srgb: false }), depthWrite: false });
  const residue = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), smearMat);
  residue.rotation.x = -Math.PI / 2; residue.position.y = 0.054; pan.add(residue);

  // סיר רוטב קטן שנוטה ושופך
  const SP = V(0.55, 1.75, -0.55);
  const pot = new THREE.Group(); scene.add(pot);
  {
    const st = std({ color: 0xb9b6b2, metalness: 0.95, roughness: 0.28, envMapIntensity: 1.2 });
    const pr = [[0, 0], [0.3, 0], [0.33, 0.03], [0.34, 0.36], [0.365, 0.4], [0.35, 0.405], [0.32, 0.37], [0.31, 0.035], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = mesh(new THREE.LatheGeometry(pr, 48), st); body.position.y = -0.2; pot.add(body);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.31, 40), poolMat.clone()); inner.material.alphaMap = null; inner.material.transparent = false;
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.1; pot.add(inner); pot.userData.sauce = inner;
    const h = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.9, 12), st); h.rotation.z = Math.PI / 2 - 0.25; h.position.set(-0.75, 0.25, 0); pot.add(h);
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
  buildBowl(box);
  const lid = new THREE.Group(); scene.add(lid);
  buildLid(lid, false);

  /* מגש פיצה סגור (רק כשיש גם פיצה בהזמנה) */
  const PBW = 3.45, PBH = 0.34;
  const pbox = new THREE.Group(); scene.add(pbox);
  {
    const out = std({ map: tex(kraftCanvas(false)), roughness: 0.93 });
    const pb = mesh(new RoundedBoxGeometry(PBW, PBH, PBW, 2, 0.02), out); pb.position.y = PBH / 2; pbox.add(pb);
    const c = cnv(1024, 190), x = c.getContext('2d');
    x.fillStyle = '#121010'; x.beginPath(); x.roundRect(6, 6, 1012, 178, 34); x.fill();
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.232), new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.45 }));
    st.position.set(0, PBH * 0.5, PBW / 2 + 0.003); pbox.add(st);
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
  const pastaMat = std({ map: tex(pastaCanvas()), roughness: 0.48, envMapIntensity: 0.5 });
  const coatMat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.22, transparent: true, envMapIntensity: 0.7 });
  const penne = new THREE.InstancedMesh(pGeo, pastaMat, NP); penne.castShadow = penne.receiveShadow = true;
  const coat = new THREE.InstancedMesh(pGeo, coatMat, NP); coat.receiveShadow = true;
  const NM = 26, mush = new THREE.InstancedMesh(mushGeo(), std({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.5 }), NM); mush.castShadow = true;
  const NT = 34, tom = new THREE.InstancedMesh(new RoundedBoxGeometry(0.06, 0.04, 0.05, 2, 0.012), new THREE.MeshPhysicalMaterial({ color: 0xb8301a, roughness: 0.3, clearcoat: 0.6 }), NT);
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
      if (p.im === penne) { _m.scale(V(1.04, 1.04, 1.01)); coat.setMatrixAt(p.i, _m); }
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x3a2414, 0.7));
  const key = new THREE.DirectionalLight(0xffe7c8, 2.6); key.position.set(-2, 5, 3); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1 / AR, 0.1, 50);
  if (one) { camera.position.set(0, 4.9, 1.6); camera.lookAt(0, -0.05, 0); } else { camera.position.set(0, 3.0, 3.9); camera.lookAt(0, -0.02, 0.05); }

  // קערה קרמית לבנה
  const bowlPts = [[0, -0.32], [0.55, -0.32], [0.6, -0.3], [0.95, -0.12], [1.2, 0.14], [1.26, 0.18], [1.23, 0.2], [1.15, 0.12], [0.9, -0.1], [0.55, -0.24], [0, -0.24]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts.map(([x, y]) => new THREE.Vector2(x, y)), 96),
    new THREE.MeshPhysicalMaterial({ color: 0xf7f3ec, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }));
  scene.add(bowl);

  const geo = penneGeo(), mg = mushGeo();
  const dummy = new THREE.Object3D();
  keys.forEach((k, si) => {
    const s = SAUCES[k];
    const mat = new THREE.MeshPhysicalMaterial({ map: tex(sauceCanvas(s)), roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 0.7 });
    if (k === 'cream') mat.color.set('#f3dfb0');
    const N = one ? 120 : 52, im = new THREE.InstancedMesh(geo, mat, N);
    const span = Math.PI * 2 / keys.length, a0 = Math.PI / 2 + si * span - span / 2; // שלושה פלחים, אחד מהם מול המצלמה
    const place = (o, lift = 0) => {
      const a = a0 + (one ? R() * span : rnd(0.12, span - 0.12)), r = 0.1 + Math.sqrt(R()) * 0.64;
      o.position.set(Math.cos(a) * r, -0.16 + (1 - r * r) * 0.3 + rnd(0, 0.1) + lift, Math.sin(a) * r);
      return o;
    };
    for (let i = 0; i < N; i++) {
      place(dummy); dummy.rotation.set(rnd(-0.35, 0.35), R() * 6.28, rnd(-0.4, 0.4), 'YXZ');
      dummy.scale.setScalar(1.25); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, new THREE.Color().setHSL(0, 0, rnd(0.88, 1.05)));
    }
    scene.add(im);
    if (s.extra === 'mush') {
      const m = new THREE.InstancedMesh(mg, std({ vertexColors: true, roughness: 0.5 }), 9);
      for (let i = 0; i < 9; i++) { place(dummy, 0.1); dummy.rotation.set(-Math.PI / 2 + rnd(-0.5, 0.5), 0, R() * 6.28); dummy.scale.setScalar(1.15); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      scene.add(m);
    }
    if (s.extra === 'tomato') {
      const m = new THREE.InstancedMesh(new RoundedBoxGeometry(0.09, 0.06, 0.08, 2, 0.02), new THREE.MeshPhysicalMaterial({ color: 0xb02a14, roughness: 0.3, clearcoat: 0.6 }), 12);
      for (let i = 0; i < 12; i++) { place(dummy, 0.1); dummy.rotation.set(R() * 3, R() * 3, R() * 3); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      scene.add(m);
    }
    if (k === 'pesto') { // עלי בזיליקום
      const leaf = new THREE.Shape(); leaf.moveTo(0, -0.09); leaf.quadraticCurveTo(0.07, 0, 0, 0.09); leaf.quadraticCurveTo(-0.07, 0, 0, -0.09);
      const m = new THREE.InstancedMesh(new THREE.ShapeGeometry(leaf), new THREE.MeshPhysicalMaterial({ color: 0x3d6a1a, roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide }), 7);
      for (let i = 0; i < 7; i++) { place(dummy, 0.14); dummy.rotation.set(-Math.PI / 2 + rnd(-0.4, 0.4), 0, R() * 6.28); dummy.scale.setScalar(1.2); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      scene.add(m);
    }
  });
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
  pm.dispose(); renderer.dispose(); renderer.forceContextLoss();
  return url;
}
