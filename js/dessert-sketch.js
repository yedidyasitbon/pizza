/* =========================================================
   קינוח: קלצונה שוקולד על צלחת — מסתובבת לאט בתלת־ממד.
   פני הקלצונה הם צילום אמיתי (מבט מלמעלה); הצורה נבנית מקו המתאר
   של הצילום ומקבלת נפח מעוגל, כך שהיא נראית אמיתית מכל זווית
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sceneKit } from './scene.js?v=48';

const { tex, std, cnv, burntWoodCanvas, noiseCanvas } = sceneKit;

// קו המתאר של הקלצונה בתמונה (0..1), נלקח מהצילום
const HULL = [[0.008,0.2847],[0.0444,0.1901],[0.0462,0.1866],[0.0514,0.1814],[0.0636,0.1709],[0.0707,0.1709],[0.9877,0.4733],[0.9894,0.475],[0.9912,0.5083],[0.9894,0.538],[0.9735,0.5853],[0.9295,0.6745],[0.9084,0.6955],[0.8468,0.7478],[0.8292,0.7582],[0.8081,0.7704],[0.7835,0.7825],[0.7677,0.7894],[0.7624,0.7912],[0.4167,0.8277],[0.4133,0.8277],[0.1423,0.7031],[0.1371,0.6996],[0.0934,0.6441],[0.0899,0.6389],[0.0776,0.6198],[0.0424,0.5538],[0.0265,0.5189],[0.0212,0.4962],[0.0176,0.4788],[0.0158,0.4631],[0.0102,0.3915],[0.0081,0.3198]];
const SZ = 2.45;                        // גודל התמונה בעולם
const HM = 0.36, DR = 0.55;             // גובה מרבי, רוחב הקימור בשוליים
const CX = HULL.reduce((s, p) => s + p[0], 0) / HULL.length, CY = HULL.reduce((s, p) => s + p[1], 0) / HULL.length;

// מרחק חתום מקו המתאר (חיובי בפנים) והנקודה הקרובה על הקו
function sdf(u, v) {
  let best = 1e9, bu = u, bv = v, inside = true;
  for (let i = 0; i < HULL.length; i++) {
    const [ax, ay] = HULL[i], [bx, by] = HULL[(i + 1) % HULL.length];
    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1e-9;
    if (ex * (v - ay) - ey * (u - ax) < 0) inside = false;
    const t = Math.max(0, Math.min(1, ((u - ax) * ex + (v - ay) * ey) / l2));
    const px = ax + ex * t, py = ay + ey * t, d = Math.hypot(u - px, v - py);
    if (d < best) { best = d; bu = px; bv = py; }
  }
  return { d: inside ? best : -best, bu, bv };
}

function calzoneGeo() {
  const N = 220, pos = [], uv = [], idx = [], out = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    let u = i / N, v = j / N; const s = sdf(u, v); let y = 0.012;
    if (s.d > 0) {
      const t = Math.min(1, (s.d * SZ) / DR);
      y = HM * (1 - Math.pow(1 - t, 2.3)) * (0.9 + 0.1 * t) + 0.012;
      out.push(false);
    } else {
      // נקודה בחוץ: נצמדת לקו המתאר בגובה הצלחת
      u = s.bu; v = s.bv; out.push(true);
    }
    pos.push((u - 0.5) * SZ, y, (v - 0.5) * SZ);
    // מזיזים קצת פנימה כדי לא לדגום את השקיפות שבקצה
    uv.push(u + (CX - u) * 0.012, 1 - (v + (CY - v) * 0.012));
  }
  const W = N + 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * W + i, b = a + W, c = a + 1, d = b + 1;
    if (!(out[a] && out[b] && out[c])) idx.push(a, b, c);
    if (!(out[b] && out[d] && out[c])) idx.push(b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// מפת חספוס מהצילום: השוקולד מבריק, הבצק מט
function roughCanvas(img) {
  const S = 512, c = cnv(S, S), x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S), p = d.data;
  for (let k = 0; k < p.length; k += 4) {
    const r = p[k], g = p[k + 1], b = p[k + 2], lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
    const choc = lum < 0.32 && r > b ? 1 : 0, sugar = lum > 0.82 ? 1 : 0;
    const v = choc ? 0.16 : sugar ? 0.95 : 0.7;
    p[k] = p[k + 1] = p[k + 2] = Math.round(v * 255); p[k + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c;
}

const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let imgP = null;
const photo = () => (imgP ||= loadImg(new URL('../images/desserts/calzone-tex.webp', import.meta.url).href));

export async function makeCalzone() {
  const img = await photo();
  const map = new THREE.Texture(img); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true;
  const rough = tex(roughCanvas(img), { srgb: false });
  const g = new THREE.Group();
  const top = new THREE.Mesh(calzoneGeo(), new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0, envMapIntensity: 0.35, toneMapped: false }));   // צבעי הצילום כמו שהם
  top.castShadow = top.receiveShadow = true; g.add(top);
  // טיפות שוקולד שנזלו לצלחת
  const choc = new THREE.MeshPhysicalMaterial({ color: 0x2a1206, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  for (const [x, z, r, sx] of [[0.42, 0.62, 0.075, 1.5], [-0.35, 0.58, 0.06, 1.2], [1.02, 0.28, 0.055, 1.3], [-0.9, 0.42, 0.05, 1.1]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12), choc);
    m.scale.set(sx, 0.28, 1); m.position.set(x, 0.006, z); m.receiveShadow = true; g.add(m);
  }
  return g;
}

function plateSugarCanvas() {
  const S = 512, c = cnv(S, S), x = c.getContext('2d');
  for (let i = 0; i < 9000; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * S * 0.49, cx = S / 2 + Math.cos(a) * r, cy = S / 2 + Math.sin(a) * r;
    if (Math.random() > 0.35 + 0.65 * Math.max(0, Math.sin(a * 2 + 1) * Math.cos(r * 0.02))) continue;
    x.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.6})`; x.fillRect(cx, cy, 1.3, 1.3);
  }
  return c;
}

// צלחת קרמיקה לבנה חלקה עם שוליים רחבים
export function makePlate() {
  const g = new THREE.Group();
  const pts = [[0, 0], [1.2, 0], [1.28, 0.02], [1.6, 0.12], [1.66, 0.13], [1.68, 0.115], [1.6, 0.095], [1.26, 0.035], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y));
  const plate = new THREE.Mesh(new THREE.LatheGeometry(pts, 128), new THREE.MeshPhysicalMaterial({ color: 0xe9e5df, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }));
  plate.castShadow = plate.receiveShadow = true;
  const dust = new THREE.Mesh(new THREE.CircleGeometry(1.25, 64), new THREE.MeshStandardMaterial({ map: tex(plateSugarCanvas()), transparent: true, depthWrite: false, roughness: 1 }));
  dust.rotation.x = -Math.PI / 2; dust.position.y = 0.037;
  g.add(plate, dust);
  return g;
}

function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x1a0f08, 0.45));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.1);
  key.position.set(-2.8, 5, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5; scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd8b0, 0.9); rim.position.set(3, 2.2, -3.5); scene.add(rim);
}

function setup(renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  lights(scene);
  return scene;
}

/* ---------- החלון: צלחת על השולחן, מסתובבת לאט ---------- */
export function createDessertSketch(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = setup(renderer);
  scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 7, 14);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20),
    std({ map: tex(burntWoodCanvas(), { repeat: [2.4, 2.4] }), roughness: 0.85, bumpMap: tex(noiseCanvas(256, 22, 60, 200), { repeat: [6, 6], srgb: false }), bumpScale: 0.6 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const turn = new THREE.Group(); scene.add(turn);
  turn.add(makePlate());
  makeCalzone().then((cz) => { cz.position.y = 0.036; turn.add(cz); });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const k = w / h < 1 ? 1 + (1 - w / h) * 1.2 : 1;
    camera.position.set(0, 4.3 * k, 4.3 * k); camera.lookAt(0, 0, 0.05);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    turn.rotation.y += dt * 0.3;
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
  return {
    pause() { renderer.setAnimationLoop(null); },
    resume() { last = performance.now(); resize(); renderer.setAnimationLoop(loop); }
  };
}

/* ---------- תמונה עם רקע שקוף (לבאנר, לסל ולחלון התזכורת) ---------- */
export async function renderCalzone(px = 480, { plate = true, angle = 0.5, top = false } = {}) {
  const canvas = cnv(px, px);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(px, px, false);
  const scene = setup(renderer);
  const g = new THREE.Group(); g.rotation.y = angle; scene.add(g);
  if (plate) g.add(makePlate());
  const cz = await makeCalzone(); cz.position.y = 0.036; g.add(cz);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const d = plate ? 1.9 : 1.15;
  if (top) camera.position.set(0, 3.95 * d, 0.9 * d); else camera.position.set(0, 2.75 * d, 2.75 * d);
  camera.lookAt(0, 0.05, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/webp', 0.9);
  renderer.dispose();
  return url;
}
