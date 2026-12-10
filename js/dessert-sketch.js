/* =========================================================
   קינוח: קלצונה שוקולד על צלחת — מסתובבת לאט בתלת־ממד.
   צורה של חצי סהר, שוליים מקופלים כמו חבל, בצק זהוב עם כתמי אפייה,
   הרבה אבקת סוכר ופסי סירופ שוקולד מבריקים שמצטלבים
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sceneKit } from './scene.js?v=47';

const { tex, std, cnv, spot, burntWoodCanvas, noiseCanvas } = sceneKit;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let R = rng(5);
const rnd = (a, b) => a + R() * (b - a);

/* ---------- צורה: a לאורך הקשת (0..π), v מהקפל (0) אל השוליים הסגורים (1) ---------- */
const H = 0.5, ZOFF = 0.5;
const outer = (a) => [Math.cos(a) * 1.0, Math.sin(a) * 0.95];
const inner = (a) => [Math.cos(a) * 0.94, Math.sin(a) * 0.2];       // הקפל מתעקל פנימה — צורת סהר
const prof = (v) => Math.pow(v, 0.5) * Math.pow(1 - v, 0.32) / 0.58;
function surf(a, v, lift = 0) {
  const [ox, oz] = outer(a), [ix, iz] = inner(a);
  const x = lerp(ix, ox, v), z = lerp(iz, oz, v);
  const bump = 1 + 0.05 * Math.sin(a * 9 + v * 4) * Math.sin(v * Math.PI);   // לא חלק לגמרי
  return V(x, H * prof(Math.min(0.999, Math.max(0.001, v))) * Math.pow(Math.sin(a), 0.45) * bump + lift, z - ZOFF);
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
  const g = x.createRadialGradient(S / 2, S * 0.5, 40, S / 2, S * 0.5, S * 0.6);
  g.addColorStop(0, '#c98238'); g.addColorStop(0.6, '#d79a50'); g.addColorStop(1, '#e2b06a');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) spot(x, rnd(0, S), rnd(0, S), rnd(20, 90), rnd(16, 70), R() < 0.5 ? '#e8bd78' : '#b8752f', rnd(0.15, 0.35), 0.15);
  for (let i = 0; i < 90; i++) spot(x, rnd(S * 0.15, S * 0.85), rnd(S * 0.25, S * 0.75), rnd(25, 70), rnd(18, 50), '#a8622a', rnd(0.2, 0.4), 0.2);
  for (let k = 0; k < 40; k++) {                       // אשכולות של נקודות חרוכות
    const cx = rnd(0, S), cy = rnd(0, S);
    for (let i = 0; i < 6; i++) spot(x, cx + rnd(-30, 30), cy + rnd(-30, 30), rnd(3, 11), rnd(3, 9), R() < 0.4 ? '#3e1f0c' : '#6b3816', rnd(0.5, 0.85), 0.5);
  }
  return c;
}
// אבקת סוכר: שכבה לבנה צפופה במרכז, דלילה בשוליים
function sugarCanvas() {
  const S = 1024, c = cnv(S, S), x = c.getContext('2d');
  for (let i = 0; i < 26; i++) spot(x, S / 2 + rnd(-260, 260), S * 0.5 + rnd(-120, 120), rnd(40, 110), rnd(30, 80), '#ffffff', rnd(0.06, 0.16), 0.1);
  for (let i = 0; i < 150000; i++) {
    const px = rnd(0, S), py = rnd(0, S), d = Math.hypot((px - S / 2) / (S * 0.42), (py - S * 0.5) / (S * 0.3));
    if (R() > 1.45 - d * 1.0) continue;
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
  MAT.dough = std({ map: tex(doughCanvas()), roughness: 0.72, bumpMap: bump, bumpScale: 2.2, envMapIntensity: 0.45 });
  MAT.rim = std({ map: MAT.dough.map, color: 0xffe2c0, roughness: 0.75, bumpMap: bump, bumpScale: 1.2 });
  MAT.sugar = new THREE.MeshStandardMaterial({ map: tex(sugarCanvas()), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  MAT.choc = new THREE.MeshPhysicalMaterial({ color: 0x2e1408, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.3, sheenColor: new THREE.Color(0x6a3a1c) });
  MAT.dot = new THREE.PointsMaterial({ color: 0xffffff, size: 0.018, transparent: true, opacity: 0.95, depthWrite: false });
  return MAT;
}
// שוליים מקופלים: צינור לאורך הקשת עם פיתול, כמו חבל
function ropeGeo() {
  const pts = [];
  for (let i = 0; i <= 80; i++) { const a = lerp(0.03, 0.97, i / 80) * Math.PI, p = surf(a, 1.0); pts.push(V(p.x, 0.035, p.z)); }
  const curve = new THREE.CatmullRomCurve3(pts), TS = 420, RS = 12;
  const g = new THREE.TubeGeometry(curve, TS, 0.095, RS, false), p = g.attributes.position;
  for (let i = 0; i <= TS; i++) {
    const u = i / TS, c = curve.getPointAt(u), taper = Math.min(1, Math.min(u, 1 - u) * 10);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j, phi = (j / RS) * Math.PI * 2;
      const d = V(p.getX(k), p.getY(k), p.getZ(k)).sub(c);
      const tw = 1 + 0.16 * Math.sin(phi + u * 2 * Math.PI * 20);   // הפיתול
      d.multiplyScalar(tw * (0.5 + 0.5 * taper)); d.y *= 0.5;
      p.setXYZ(k, c.x + d.x, c.y + d.y, c.z + d.z);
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
  [[3, 4.5, 0.3, 0.08, 0.92], [8, 3.6, 2.2, 0.9, 0.1], [13, 2.4, 4.1, 0.16, 0.84]].forEach(([s, f, ph, a0, a1]) => g.add(mesh(syrupGeo(s, f, ph, a0, a1), M.choc)));
  // טיפות שוקולד שנזלו לצלחת
  for (const a of [0.3, 0.62]) {
    const p = surf(a * Math.PI, 1.0), d = mesh(new THREE.SphereGeometry(0.09, 18, 10), M.choc);
    d.scale.set(1.3, 0.12, 0.9); d.position.set(p.x * 1.1, 0.006, p.z + 0.08); g.add(d);
  }
  return g;
}
export function makePlate() {
  const g = new THREE.Group();
  const pts = [[0, 0], [1.2, 0], [1.28, 0.02], [1.6, 0.12], [1.66, 0.13], [1.68, 0.115], [1.6, 0.095], [1.26, 0.035], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y));
  const plate = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), new THREE.MeshPhysicalMaterial({ color: 0xf4f1ec, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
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

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    turn.rotation.y += dt * 0.32;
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
  const d = plate ? 1.9 : 1.15;
  camera.position.set(0, 2.75 * d, 2.75 * d); camera.lookAt(0, 0.05, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/webp', 0.9);
  renderer.dispose();
  return url;
}
