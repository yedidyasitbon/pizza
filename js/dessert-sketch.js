/* =========================================================
   קינוח: קלצונה שוקולד על צלחת — מסתובבת לאט בתלת־ממד.
   צורה של חצי סהר, שוליים מקופלים כמו חבל, בצק זהוב עם כתמי אפייה,
   הרבה אבקת סוכר ופסי סירופ שוקולד מבריקים שמצטלבים
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sceneKit } from './scene.js?v=68';

const { tex, std, cnv, spot, speckle, burntWoodCanvas, noiseCanvas } = sceneKit;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let R = rng(5);
const rnd = (a, b) => a + R() * (b - a);

/* ---------- צורה: a לאורך הקשת (0..π), v מהקפל (0) אל השוליים הסגורים (1) ---------- */
const H = 0.17, ZOFF = 0.5;
const RIM = 0.068, RIMY = 0.72, RIM_TOP = RIM * RIMY * 2;   // שוליים מעוגלים סביב כל הקלצונה
const outer = (a) => [Math.cos(a) * 1.0, Math.sin(a) * 1.02];
const inner = (a) => [Math.cos(a) * 0.95, Math.sin(a) * 0.07];       // הקפל מתעקל פנימה — צורת סהר
const prof = (v) => Math.pow(Math.sin(Math.PI * v), 0.7) * (0.85 + 0.15 * (1 - v));   // כרית רכה ונמוכה
function surf(a, v, lift = 0) {
  const [ox, oz] = outer(a), [ix, iz] = inner(a);
  const x = lerp(ix, ox, v), z = lerp(iz, oz, v);
  const sv = Math.sin(v * Math.PI);   // גבשושיות לא סדירות, כמו בצק אמיתי
  const bump = 1 + (0.07 * Math.sin(a * 5.3 + v * 3.1 + 0.7) + 0.05 * Math.sin(a * 12.7 - v * 6.3 + 2.1) + 0.03 * Math.sin(a * 23 + v * 11)) * sv;
  return V(x, RIM_TOP * 0.9 + H * prof(Math.min(1, Math.max(0, v))) * Math.pow(Math.sin(a), 0.5) * bump + lift, z - ZOFF);
}
const uvOf = (x, z) => [x * 0.5 + 0.5, (z + ZOFF + 0.1) / 1.0];

function calzoneGeo() {
  const NA = 120, NV = 48, pos = [], uv = [], idx = [];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NV; j++) {
    const p = surf((Math.PI * i) / NA, j / NV); pos.push(p.x, p.y, p.z); uv.push(i / NA, 0.08 + 0.84 * (j / NV));   // לאורך המשטח — בלי מריחה בצדדים
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j, b = a + NV + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- טקסטורות ---------- */
// בצק אפוי: זהוב, אזורים שחומים יותר, נקודות חרוכות קטנות ("עור נמר")
function doughCanvas() {
  const S = 1024, c = cnv(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S * 0.5, 60, S / 2, S * 0.5, S * 0.62);
  g.addColorStop(0, '#d09040'); g.addColorStop(0.55, '#d89c4c'); g.addColorStop(1, '#c07a32');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 300; i++) spot(x, rnd(0, S), rnd(0, S), rnd(18, 80), rnd(14, 60), R() < 0.5 ? '#e6b46a' : '#b06a26', rnd(0.15, 0.32), 0.15);
  for (let i = 0; i < 70; i++) spot(x, rnd(S * 0.1, S * 0.9), rnd(S * 0.2, S * 0.8), rnd(25, 70), rnd(18, 50), '#9e5a20', rnd(0.18, 0.34), 0.2);   // אזורים שהשחימו יותר
  for (let i = 0; i < 650; i++) {                      // נקודות נמר: עיגולים קטנים וחדים עם הילה
    const r = Math.pow(R(), 1.6) * 5 + 1.4, px = rnd(0, S), py = rnd(0, S);
    spot(x, px, py, r * 2.2, r * 2.4, '#8a5226', 0.3, 0.15);
    spot(x, px, py, r, r * 1.15, R() < 0.5 ? '#2c170b' : '#45240f', rnd(0.65, 0.95), 0.6);
  }
  speckle(x, S, S, 1400, ['#5a3216', '#3a1f0e'], 0.5, 1.4, 0.4);
  return c;
}
// אבקת סוכר: שכבה לבנה צפופה במרכז, דלילה בשוליים
function sugarCanvas() {
  const S = 1024, c = cnv(S, S), x = c.getContext('2d');
  for (let i = 0; i < 40; i++) spot(x, S / 2 + rnd(-320, 320), S * 0.5 + rnd(-150, 150), rnd(30, 90), rnd(24, 70), '#ffffff', rnd(0.12, 0.3), 0.15);
  for (let i = 0; i < 200000; i++) {
    const px = rnd(0, S), py = rnd(0, S), d = Math.hypot((px - S / 2) / (S * 0.42), (py - S * 0.5) / (S * 0.3));
    if (R() > 1.5 - d * 0.9) continue;
    x.fillStyle = `rgba(255,255,255,${rnd(0.5, 1)})`; const r = rnd(0.8, 2.4); x.fillRect(px, py, r, r);
  }
  return c;
}
function plateSugarCanvas() {
  const S = 512, c = cnv(S, S), x = c.getContext('2d');
  for (let i = 0; i < 5000; i++) {
    const a = rnd(0, 6.28), r = Math.sqrt(R()) * S * 0.48;
    x.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.85)})`; const s = rnd(0.8, 2); x.fillRect(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, s, s);
  }
  return c;
}

/* ---------- הקלצונה עם הסירופ והסוכר ---------- */
const MAT = {};
function mats() {
  if (MAT.dough) return MAT;
  const bump = tex(noiseCanvas(256, 24, 60, 200), { repeat: [3, 3], srgb: false });
  MAT.dough = std({ map: tex(doughCanvas()), roughness: 0.82, bumpMap: bump, bumpScale: 2.6, envMapIntensity: 0.3 });
  MAT.rim = std({ map: MAT.dough.map, color: 0xe6c8a4, roughness: 0.82, bumpMap: bump, bumpScale: 1.6, envMapIntensity: 0.3 });
  MAT.sugar = new THREE.MeshStandardMaterial({ map: tex(sugarCanvas()), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  MAT.choc = new THREE.MeshPhysicalMaterial({ color: 0x2a1207, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 });
  MAT.dot = new THREE.PointsMaterial({ color: 0xffffff, size: 0.018, transparent: true, opacity: 0.95, depthWrite: false });
  return MAT;
}
// שוליים מקופלים: צינור לאורך הקשת עם פיתול, כמו חבל
function ropeGeo() {
  const pts = [];
  for (let i = 0; i <= 90; i++) { const a = (Math.PI * i) / 90, [x, z] = outer(a); pts.push(V(x, 0, z - ZOFF)); }
  pts.push(V(-0.97, 0, -0.035 - ZOFF));                                   // קצה מעוגל
  for (let i = 60; i >= 0; i--) { const a = (Math.PI * i) / 60, [x, z] = inner(a); pts.push(V(x, 0, z - ZOFF)); }
  pts.push(V(0.97, 0, -0.035 - ZOFF));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), TS = 640, RS = 18;
  const g = new THREE.TubeGeometry(curve, TS, RIM, RS, true), p = g.attributes.position, uv = g.attributes.uv;
  const ph = [0.4, 2.3, 4.1];
  for (let i = 0; i <= TS; i++) {
    const u = i / TS, c = curve.getPointAt(u % 1);
    const w = 1 + 0.08 * Math.sin(u * 6.283 * 9 + ph[0]) + 0.05 * Math.sin(u * 6.283 * 23 + ph[1]) + 0.03 * Math.sin(u * 6.283 * 51 + ph[2]);   // לחיצות יד, לא סדירות
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j, d = V(p.getX(k), p.getY(k), p.getZ(k)).sub(c).multiplyScalar(w);
      const y = Math.max(0.004, RIM * RIMY + d.y * RIMY);                 // תחתית שטוחה שיושבת על הצלחת
      p.setXYZ(k, c.x + d.x, y, c.z + d.z);
      uv.setXY(k, 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(u * 6.283 * 5)), 0.35 + 0.3 * (j / RS));   // מרכז הטקסטורה, בלי תפרים
    }
  }
  g.computeVertexNormals(); return g;
}
// פס סירופ: עובר על פני הקלצונה, עובי משתנה
function syrupGeo(seed, freq, phase, a0, a1) {
  const r = rng(seed), pts = [], N = 160;
  for (let i = 0; i <= N; i++) {
    const s = i / N, a = lerp(a0, a1, s) * Math.PI;
    const v = 0.14 + 0.76 * (0.5 + 0.5 * Math.sin(s * Math.PI * 2 * freq + phase + Math.sin(s * 9 + seed) * 0.6));
    pts.push(surf(a, v, 0.022));
  }
  const curve = new THREE.CatmullRomCurve3(pts), TS = 700, RS = 10;
  const g = new THREE.TubeGeometry(curve, TS, 0.03, RS, false), p = g.attributes.position;
  const w = Array.from({ length: 12 }, () => r());
  for (let i = 0; i <= TS; i++) {
    const u = i / TS, c = curve.getPointAt(u);
    const th = 0.6 + 0.55 * (0.5 + 0.5 * Math.sin(u * 37 + w[0] * 6)) * (0.7 + 0.3 * Math.sin(u * 91 + w[1] * 6));
    const end = Math.min(1, Math.min(u, 1 - u) * 30);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j, d = V(p.getX(k), p.getY(k), p.getZ(k)).sub(c).multiplyScalar(th * end);
      d.y *= 0.6; p.setXYZ(k, c.x + d.x, c.y + d.y - 0.006, c.z + d.z);
    }
  }
  g.computeVertexNormals(); return g;
}
// קו סירופ ישר באלכסון על פני הקלצונה (a = c0 + k·v), מהקפל עד השוליים
function lineGeo(seed, c0, k) {
  const r = rng(seed), pts = [];
  for (let i = 0; i <= 60; i++) {
    const v = lerp(0.04, 1.0, i / 60), a = c0 + k * (v - 0.5) + 0.018 * Math.sin(v * 7 + seed) + 0.008 * Math.sin(v * 19 + seed * 2);
    if (a < 0.06 || a > 0.94) continue;
    pts.push(surf(a * Math.PI, Math.min(0.985, v), v > 0.95 ? 0.05 : 0.02));
  }
  if (pts.length < 8) return null;
  const curve = new THREE.CatmullRomCurve3(pts), TS = 240, RS = 10;
  const g = new THREE.TubeGeometry(curve, TS, 0.022, RS, false), p = g.attributes.position;
  const w = [r() * 6, r() * 6];
  for (let i = 0; i <= TS; i++) {
    const u = i / TS, c = curve.getPointAt(u);
    const th = 0.75 + 0.35 * Math.sin(u * 23 + w[0]) * Math.sin(u * 51 + w[1]) + (u > 0.93 ? (u - 0.93) * 9 : 0);   // עבה יותר בקצה — טיפה
    const end = Math.min(1, u * 25);
    for (let j = 0; j <= RS; j++) {
      const q = i * (RS + 1) + j, d = V(p.getX(q), p.getY(q), p.getZ(q)).sub(c).multiplyScalar(th * end);
      d.y *= 0.65; p.setXYZ(q, c.x + d.x, c.y + d.y - 0.005, c.z + d.z);
    }
  }
  g.computeVertexNormals(); return g;
}
export function makeCalzone() {
  R = rng(5);
  const M = mats(), g = new THREE.Group();
  const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o; };
  const geo = calzoneGeo();
  g.add(mesh(geo, M.dough), mesh(ropeGeo(), M.rim));
  const sug = new THREE.Mesh(geo, M.sugar); g.add(sug);
  // גרגרי סוכר על השוליים ועל הצלחת לידה
  const N = 5000, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rnd(0.08, 0.92) * Math.PI, v = Math.pow(R(), 0.8) * 0.98, p = surf(a, v, 0.006);
    sp.set([p.x + rnd(-0.01, 0.01), p.y, p.z + rnd(-0.01, 0.01)], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  g.add(new THREE.Points(sg, M.dot));
  // סירופ: שלושה פסים שמצטלבים
  for (let k = 0; k < 7; k++) for (const dir of [1, -1]) {
    const c0 = 0.14 + k * 0.12 - (dir > 0 ? 0.1 : -0.1) + (R() - 0.5) * 0.035, geo = lineGeo(k * 7 + (dir > 0 ? 1 : 50), c0, dir * 0.3);
    if (geo) g.add(mesh(geo, M.choc));
  }
  return g;
}
export function makePlate() {
  const g = new THREE.Group();
  const pts = [[0, 0], [1.2, 0], [1.28, 0.02], [1.6, 0.12], [1.66, 0.13], [1.68, 0.115], [1.6, 0.095], [1.26, 0.035], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y));
  const plate = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), new THREE.MeshPhysicalMaterial({ color: 0xeeebe6, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 }));
  plate.castShadow = plate.receiveShadow = true;
  const dust = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshStandardMaterial({ map: tex(plateSugarCanvas()), transparent: true, depthWrite: false, roughness: 1 }));
  dust.rotation.x = -Math.PI / 2; dust.position.y = 0.037;
  g.add(plate, dust);
  return g;
}

function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x1a0f08, 0.55));
  const key = new THREE.DirectionalLight(0xffe8cc, 2.6);
  key.position.set(-2.6, 5.5, 2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4; scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd2a0, 1.4); rim.position.set(3, 2.2, -3.5); scene.add(rim);   // ברק על השוקולד
}

/* ---------- החלון: צלחת על השולחן, מסתובבת לאט ---------- */
export function createDessertSketch(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 7, 14);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  lights(scene);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20),
    std({ map: tex(burntWoodCanvas(), { repeat: [2.4, 2.4] }), roughness: 0.85, bumpMap: tex(noiseCanvas(256, 22, 60, 200), { repeat: [6, 6], srgb: false }), bumpScale: 0.6 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const turn = new THREE.Group(); scene.add(turn);
  turn.add(makePlate());
  const cz = makeCalzone(); cz.position.y = 0.036; cz.scale.setScalar(1.32); turn.add(cz);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const k = w / h < 1 ? 1 + (1 - w / h) * 1.2 : 1;
    camera.position.set(0, 4.1 * k, 4.6 * k); camera.lookAt(0, 0, 0.05);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const AUTO = 0.3;   // סיבוב איטי לבד; גרירה באצבע או בעכבר מסובבת, עם תנופה
  let last = performance.now(), spin = AUTO, drag = null;
  canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, t: performance.now(), v: 0 }; spin = 0;
    canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const now = performance.now(), da = ((e.clientX - drag.x) / Math.max(200, canvas.clientWidth)) * 5.5;
    turn.rotation.y += da;
    drag.v = lerp(drag.v, da / Math.max(0.008, (now - drag.t) / 1000), 0.5);
    drag.x = e.clientX; drag.t = now;
  });
  const up = () => {
    if (!drag) return;
    spin = performance.now() - drag.t > 120 ? 0 : Math.max(-9, Math.min(9, drag.v));
    drag = null; canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!drag) { turn.rotation.y += spin * dt; spin += (AUTO * Math.sign(spin || 1) - spin) * Math.min(1, dt * 1.6); }
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
  return {
    pause() { renderer.setAnimationLoop(null); },
    resume() { last = performance.now(); resize(); renderer.setAnimationLoop(loop); }
  };
}

/* ---------- תמונה עם רקע שקוף (לבאנר, לסל ולחלון) ---------- */
export function renderCalzone(px = 480, { plate = true, angle = 0.5 } = {}) {
  const canvas = cnv(px, px);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(px, px, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  lights(scene);
  const g = new THREE.Group(); g.rotation.y = angle; scene.add(g);
  if (plate) g.add(makePlate());
  const cz = makeCalzone(); cz.position.y = 0.036; cz.scale.setScalar(1.32); g.add(cz);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const d = plate ? 1.9 : 1.5;
  camera.position.set(0, 2.75 * d, 2.75 * d); camera.lookAt(0, 0.05, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/webp', 0.9);
  renderer.dispose();
  return url;
}
