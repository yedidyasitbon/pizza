/* =========================================================
   קינוח: קלצונה שוקולד על צלחת — מסתובבת לאט בתלת־ממד.
   צורה של חצי סהר, שוליים מקופלים כמו חבל, בצק זהוב עם כתמי אפייה,
   הרבה אבקת סוכר ופסי סירופ שוקולד מבריקים שמצטלבים
   ========================================================= */
import * as THREE from 'three';
import { V, lerp, clamp01, smooth, fbm, cnv, param, rng, setupRenderer, studioEnv } from './kit3d.js?v=74';
import { mat, makeTable } from './props3d.js?v=74';

/* ---------- צורה: חצי סהר עם פינות מעוגלות, משטח אחד רציף מלמעלה ועד מתחת ---------- */
const CZ = -0.08, ZF = -0.5;                              // מרכז הצורה וקו הקיפול
function outline(t) {                                     // רדיוס מהמרכז, וכמה זה הצד הקשתי (לעומת הקפל)
  const c = Math.cos(t), s = Math.sin(t), oz = CZ - ZF, b = oz * s, rc = -b + Math.sqrt(b * b + 1 - oz * oz), rl = s < -0.02 ? (ZF + 0.02 * Math.cos(c * 3) - CZ) / s : 99;
  return { r: Math.pow(Math.pow(rc, -9) + Math.pow(rl, -9), -1 / 9) * (1 + 0.012 * Math.sin(t * 5 + 1) + 0.008 * Math.sin(t * 13)), arc: smooth(-0.12, 0.12, rl - rc) };
}
function topY(t, v) {                                     // גובה לפי כיוון ומרחק יחסי (0 מרכז .. 1 שפה)
  const { r, arc } = outline(t), x = Math.cos(t) * r * v, z = CZ + Math.sin(t) * r * v, e = 1 - v;
  const n = fbm(x * 2.6 + 3, 0, z * 2.6) - 0.5, n2 = fbm(x * 8, 4, z * 8) - 0.5;
  let y = 0.105 + 0.125 * smooth(0.05, 0.62, e) * (1 + n * 0.9) + n2 * 0.022;
  const k = Math.abs(((t * 26 / 6.283) % 1 + 1) % 1 - 0.5) * 2;                                         // צביטות אצבע לאורך הסגירה
  y += arc * (-0.05 * Math.exp(-(((v - 0.83) / 0.045) ** 2)) * (0.75 + 0.5 * k) + 0.022 * smooth(0.84, 0.92, v) * (k - 0.35));
  const q = clamp01((v - 0.885) / 0.115); return Math.max(0.004, y * Math.pow(Math.max(0, 1 - q * q), 0.5));
}
const yAt = (x, z) => { const t = Math.atan2(z - CZ, x); return topY(t, Math.hypot(x, z - CZ) / outline(t).r); };
const inside = (x, z) => Math.hypot(x, z - CZ) / outline(Math.atan2(z - CZ, x)).r;
function calzoneGeo() {
  return param(300, 96, (u, w) => {
    const t = u * Math.PI * 2, { r, arc } = outline(t), under = w > 0.9, v = under ? 1 - ((w - 0.9) / 0.1) * 0.9 : 1 - Math.pow(1 - w / 0.9, 1.7), k = Math.abs(((t * 26 / 6.283) % 1 + 1) % 1 - 0.5) * 2;
    const out = 1 + arc * 0.018 * (k - 0.5) * smooth(0.85, 1, v), x = Math.cos(t) * r * v * out, z = CZ + Math.sin(t) * r * v * out, y = under ? 0.003 : topY(t, v), ex = under ? 1.04 : 1 + 0.05 * smooth(0.9, 1, v);
    const s = 1 - 0.3 * arc * Math.exp(-(((v - 0.83) / 0.04) ** 2)) - 0.45 * smooth(0.95, 1, v); return { p: [x, y, z], c: [s, s * 0.95, s * 0.88], t: [0.5 + x * ex / 2.2, 0.5 - z * ex / 1.2] };
  }, { wrap: true });
}
/* פס סירופ: יושב על פני המאפה, מתעבה ונוזל בקצה */
function lineGeo(seed, x0, slope) {
  const r = rng(seed), pts = [], w0 = r() * 6, w1 = r() * 6;
  for (let i = 0; i <= 90; i++) { const z = lerp(-0.62, 0.56, i / 90), x = x0 + slope * z + 0.014 * Math.sin(z * 11 + w0) + 0.006 * Math.sin(z * 31 + w1), v = inside(x, z); if (v < 0.985) pts.push(V(x, yAt(x, z) + 0.004, z)); }
  if (pts.length < 10) return null;
  const n = pts.length - 1, rad = (u) => (0.0165 + 0.006 * Math.sin(u * 19 + w0) * Math.sin(u * 43 + w1)) * (1 + 0.75 * Math.exp(-(((u - 0.985) / 0.03) ** 2)) + 0.5 * Math.exp(-(((u - 0.02) / 0.03) ** 2)));
  return param(n * 2, 10, (u, v) => {
    const f = u * n, i = Math.min(n - 1, Math.floor(f)), p = pts[i].clone().lerp(pts[i + 1], f - i), d = pts[Math.min(n, i + 2)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), sd = V(d.z, 0, -d.x).normalize(), up = sd.clone().cross(d).multiplyScalar(-1), a = v * Math.PI * 2, cap = Math.sqrt(clamp01(Math.min(u, 1 - u) * 45)), q = rad(u) * cap;
    p.addScaledVector(sd, Math.cos(a) * q * 1.15).addScaledVector(up, Math.sin(a) * q * 0.72); return { p: [p.x, p.y, p.z] };
  }, { flip: true });
}
export function makeCalzone(renderer) {
  const g = new THREE.Group(), mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o; };
  g.add(mesh(calzoneGeo(), mat(renderer, 'calzone', { vertexColors: true, roughness: 0.8, bump: 2.6, envMapIntensity: 0.8 })));
  const choc = new THREE.MeshPhysicalMaterial({ color: 0x2c1408, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.3, side: THREE.DoubleSide }), r = rng(12);
  for (let k = 0; k < 9; k++) for (const dir of [1, -1]) { const geo = lineGeo(k * 7 + (dir > 0 ? 1 : 50), (k - 4) * 0.235 + (r() - 0.5) * 0.06, dir * 0.62); if (geo) g.add(mesh(geo, choc)); }
  return g;
}
export function makePlate() {                             // צלחת אבן־חרס בזיגוג שמנת, שפה מנומשת
  const g = new THREE.Group(), pts = [[0.0001, 0.012], [0.9, 0.012], [0.95, 0], [1.02, 0.004], [1.2, 0.02], [1.46, 0.075], [1.62, 0.13], [1.665, 0.152], [1.672, 0.166], [1.655, 0.174], [1.6, 0.158], [1.42, 0.1], [1.24, 0.052], [1.1, 0.04], [0.0001, 0.036]];
  const cv = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(90), c = cnv(1024, 1024), x = c.getContext('2d'), r = rng(4);
  x.fillStyle = '#efe9dd'; x.fillRect(0, 0, 1024, 1024); const gr = x.createRadialGradient(512, 512, 440, 512, 512, 512); gr.addColorStop(0, 'rgba(150,112,72,0)'); gr.addColorStop(0.75, 'rgba(158,118,78,.18)'); gr.addColorStop(1, 'rgba(120,80,48,.85)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(96,66,42,${0.15 + r() * 0.5})`; x.beginPath(); x.arc(r() * 1024, r() * 1024, 0.5 + r() ** 3 * 2.6, 0, 7); x.fill(); }
  for (let i = 0; i < 5200; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 390; x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; const s = 0.7 + r() * 1.5; x.fillRect(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, s, s); }
  const geo = new THREE.LatheGeometry(cv.map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), 128), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 3.36, 0.5 - p.getZ(i) / 3.36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const plate = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, side: THREE.DoubleSide })); plate.castShadow = plate.receiveShadow = true; g.add(plate); return g;
}

function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x5a3418, 0.35));
  const key = new THREE.DirectionalLight(0xffeedb, 1.9);
  key.position.set(-3.6, 4.2, -1.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4; scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd2a0, 0.7); rim.position.set(3, 2.2, -3.5); scene.add(rim);   // ברק על השוקולד
}

/* ---------- החלון: צלחת על השולחן, מסתובבת לאט ---------- */
export function createDessertSketch(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  setupRenderer(renderer, 1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 7, 14);
  scene.environment = studioEnv(renderer);
  lights(scene);
  scene.add(makeTable(renderer, 20));
  const turn = new THREE.Group(); scene.add(turn);
  turn.add(makePlate());
  const cz = makeCalzone(renderer); cz.position.y = 0.038; cz.scale.setScalar(1.32); turn.add(cz);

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
  setupRenderer(renderer, 1);
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  lights(scene);
  const g = new THREE.Group(); g.rotation.y = angle; scene.add(g);
  if (plate) g.add(makePlate());
  const cz = makeCalzone(renderer); cz.position.y = 0.038; cz.scale.setScalar(1.32); g.add(cz);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const d = plate ? 1.9 : 1.5;
  camera.position.set(0, 2.75 * d, 2.75 * d); camera.lookAt(0, 0.05, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/webp', 0.9);
  renderer.dispose();
  return url;
}
