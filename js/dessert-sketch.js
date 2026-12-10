/* =========================================================
   קינוח: קלצונה שוקולד — בצק, מילוי שוקולד, קיפול וסגירה,
   טאבון, ואחרי האפייה סירופ שוקולד ואבקת סוכר.
   הכול מחושב לפי הזמן t, כך שאפשר לקפוץ לכל רגע (seek)
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sceneKit } from './scene.js?v=46';

const { tex, std, cnv, spot, burntWoodCanvas, noiseCanvas } = sceneKit;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(11);
const rnd = (a, b) => a + R() * (b - a);

/* ---------- ציר הזמן ---------- */
const T = {
  drop: [0, 0.9], flat: [0.9, 1.9], choc: [2.0, 4.1], fold: [4.2, 5.7], puff: [5.6, 6.2], crimp: [6.2, 7.4],
  ovenIn: [7.5, 8.7], bake: [8.7, 11.0], ovenOut: [11.0, 12.2], sugar: [12.4, 14.4], syrup: [14.4, 16.6], end: 17.6
};
export const STEPS = [
  [0, 'כדור בצק'], [2.0, 'מילוי שוקולד'], [4.2, 'מקפלים וסוגרים'], [7.5, 'לטאבון'],
  [12.4, 'אבקת סוכר'], [14.4, 'סירופ שוקולד'], [16.8, 'בתיאבון']
];

/* ---------- צורת הקלצונה: חצי עיגול תפוח, עגול בקפל ושטוח בשוליים הסגורים ---------- */
const RAD = 1, ZS = 0.92, H = 0.5;
function heightAt(x, z) {
  const r2 = (x * x) / (RAD * RAD) + (z * z) / (RAD * ZS * RAD * ZS);
  return H * Math.pow(Math.max(0, 1 - r2), 0.42) * Math.sqrt(clamp01(z / 0.26));
}
function domeGeo() {
  const NA = 72, NV = 28, pos = [], uv = [], idx = [];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NV; j++) {
    const a = (Math.PI * i) / NA, v = j / NV, x = Math.cos(a) * v * RAD, z = Math.sin(a) * v * RAD * ZS;
    pos.push(x, heightAt(x, z), z); uv.push(x * 0.5 + 0.5, z);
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
// כתמי אפייה (שקוף, רק הכתמים) — שכבה מעל הבצק
function bakeSpotsCanvas() {
  const S = 512, c = cnv(S, S), x = c.getContext('2d');
  for (let i = 0; i < 160; i++) { const r = rnd(8, 26); spot(x, rnd(0, S), rnd(0, S), r, r * rnd(0.7, 1.1), R() < 0.25 ? '#8a4c1c' : '#c07a34', rnd(0.3, 0.6), 0.3); }
  for (let i = 0; i < 70; i++) spot(x, rnd(0, S), rnd(0, S), rnd(3, 7), rnd(3, 7), '#5a2e12', 0.6, 0.45);   // נקודות חרוכות קטנות
  return c;
}
// אבקת סוכר: נקודות לבנות צפופות, יותר במרכז
function sugarCanvas() {
  const S = 512, c = cnv(S, S), x = c.getContext('2d');
  for (let i = 0; i < 16000; i++) {
    const px = rnd(0, S), py = rnd(0, S), d = Math.hypot(px - S / 2, py - S * 0.45) / (S / 2);
    if (R() > 1.15 - d) continue;
    x.fillStyle = `rgba(255,255,255,${rnd(0.45, 0.95)})`; x.fillRect(px, py, rnd(1, 3), rnd(1, 3));
  }
  for (let i = 0; i < 40; i++) spot(x, rnd(0, S), rnd(0, S), rnd(20, 50), rnd(20, 50), '#ffffff', 0.25, 0.2);
  return c;
}
function glowCanvas() {
  const S = 256, c = cnv(S, S), x = c.getContext('2d');
  x.fillStyle = '#0d0402'; x.fillRect(0, 0, S, S);
  const g = x.createRadialGradient(S / 2, S * 0.95, 4, S / 2, S * 0.95, S * 0.8);
  g.addColorStop(0, '#ffd27a'); g.addColorStop(0.25, '#ff8a2a'); g.addColorStop(0.6, '#7a2a08'); g.addColorStop(1, 'rgba(13,4,2,1)');
  x.fillStyle = g; x.fillRect(0, 0, S, S); return c;
}

export function createDessertSketch(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 10, 20);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 80);

  scene.add(new THREE.HemisphereLight(0xffe7cc, 0x140b07, 0.45));
  const key = new THREE.DirectionalLight(0xffe2bf, 2.6);
  key.position.set(-2.4, 6, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 16 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
  const fire = new THREE.PointLight(0xff7a30, 0, 0, 2); fire.position.set(0, 1.2, -2.6); scene.add(fire);

  const table = new THREE.Mesh(new THREE.PlaneGeometry(26, 26),
    std({ map: tex(burntWoodCanvas(), { repeat: [2.6, 2.6] }), roughness: 0.85, bumpMap: tex(noiseCanvas(256, 22, 60, 200), { repeat: [6, 6], srgb: false }), bumpScale: 0.6 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

  /* טאבון ברקע: כיפת אבן עם פתח זוהר */
  const oven = new THREE.Group(); oven.position.set(0, 0, -6.2); scene.add(oven);
  {
    const stone = std({ color: 0x6e4a34, roughness: 0.95, bumpMap: tex(noiseCanvas(256, 30, 40, 220), { repeat: [3, 3], srgb: false }), bumpScale: 1.2 });
    const dome = mesh(new THREE.SphereGeometry(2.6, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), stone); dome.scale.y = 0.85;
    const arch = mesh(new THREE.TorusGeometry(1.42, 0.2, 14, 40, Math.PI), std({ color: 0x8a5a3a, roughness: 0.9 })); arch.position.set(0, 0, 2.5);
    oven.add(dome, arch);
  }
  const mouthMat = new THREE.MeshBasicMaterial({ map: tex(glowCanvas()), toneMapped: false });
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.36, 40, 0, Math.PI), mouthMat); mouth.position.set(0, 0.005, -3.68); scene.add(mouth);

  /* מרדה עגולה מעץ — הקלצונה עליה כל הזמן */
  const item = new THREE.Group(); scene.add(item);
  const wood = std({ color: 0xb88a58, roughness: 0.7, bumpMap: tex(noiseCanvas(256, 8, 90, 170), { repeat: [1, 4], srgb: false }), bumpScale: 0.3 });
  const peel = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.04, 64), wood); peel.position.y = 0.02;
  const handle = mesh(new THREE.BoxGeometry(0.22, 0.04, 2.2), wood); handle.position.set(0, 0.02, 2.25);
  item.add(peel, handle);
  const cz = new THREE.Group(); cz.position.set(0, 0.04, -0.42); item.add(cz);   // הקלצונה, מרכז הקפל באמצע המרדה

  const DOUGH_RAW = new THREE.Color('#f2e2c2'), DOUGH_BAKED = new THREE.Color('#dca263');
  const RIM_BAKED = new THREE.Color('#cf8c46');
  const doughBump = tex(noiseCanvas(256, 26, 70, 190), { repeat: [3, 3], srgb: false });
  const doughMat = std({ color: DOUGH_RAW.clone(), roughness: 0.85, bumpMap: doughBump, bumpScale: 0.9 });
  const rimMat = std({ color: DOUGH_RAW.clone(), roughness: 0.82, bumpMap: doughBump, bumpScale: 0.9 });
  const chocMat = new THREE.MeshPhysicalMaterial({ color: 0x3a1a0c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.18, bumpMap: tex(noiseCanvas(256, 10, 90, 160), { repeat: [2, 2], srgb: false }), bumpScale: 0.6 });

  // כדור בצק
  const ball = mesh(new THREE.SphereGeometry(0.42, 32, 20), doughMat); cz.add(ball);
  // שני חצאי עיגול: הקדמי נשאר, האחורי מתקפל עליו
  const halfGeo = (start) => { const g = new THREE.CylinderGeometry(RAD, RAD, 0.05, 64, 1, false, start, Math.PI); g.translate(0, 0.025, 0); g.scale(1, 1, ZS); return g; };
  const front = mesh(halfGeo(-Math.PI / 2), doughMat);
  const pivot = new THREE.Group(); const back = mesh(halfGeo(Math.PI / 2), doughMat); pivot.add(back);
  cz.add(front, pivot);
  // שוקולד: נמרח על החצי הקדמי
  const choc = mesh((() => { const g = new THREE.CircleGeometry(0.8, 56, Math.PI, Math.PI); g.rotateX(-Math.PI / 2); g.scale(1, 1, ZS); return g; })(), chocMat);
  choc.position.y = 0.056; cz.add(choc);
  const chocTop = mesh(new THREE.SphereGeometry(0.2, 20, 12), chocMat); chocTop.scale.y = 0.4; cz.add(chocTop);   // ערימת השוקולד לפני המריחה
  // כף שמורחת
  const steel = std({ color: 0xb9b6b2, metalness: 0.9, roughness: 0.25, envMapIntensity: 1 });
  const spoon = new THREE.Group();
  { const bowl = mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel); bowl.scale.set(1, 0.4, 1.35);
    const h = mesh(new THREE.CylinderGeometry(0.02, 0.026, 1.1, 10), steel); h.rotation.x = Math.PI / 2 - 0.5; h.position.set(0, 0.28, 0.62);
    const load = mesh(new THREE.SphereGeometry(0.1, 14, 10), chocMat); load.scale.y = 0.45; load.position.y = -0.02; spoon.userData.load = load;
    spoon.add(bowl, h, load); }
  scene.add(spoon);

  // הקלצונה התפוחה + שכבות אפייה ואבקת סוכר
  const dGeo = domeGeo();
  const dome = mesh(dGeo, doughMat);
  const spotsMat = new THREE.MeshStandardMaterial({ map: tex(bakeSpotsCanvas()), transparent: true, opacity: 0, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const spots = new THREE.Mesh(dGeo, spotsMat);
  const sugarMat = new THREE.MeshStandardMaterial({ map: tex(sugarCanvas()), transparent: true, opacity: 0, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const sugarSkin = new THREE.Mesh(dGeo, sugarMat);
  cz.add(dome, spots, sugarSkin);
  // שוליים מקופלים (סגירה בלחיצות)
  const bumps = [];
  { const g = new THREE.SphereGeometry(0.085, 14, 10); g.scale(1.25, 0.5, 0.8);
    const N = 26;
    for (let i = 0; i < N; i++) {
      const a = lerp(0.05, 0.95, i / (N - 1)) * Math.PI, b = mesh(g, rimMat);
      b.position.set(Math.cos(a) * 0.97, 0.05, Math.sin(a) * 0.97 * ZS); b.rotation.y = -a + Math.PI / 2 + rnd(-0.15, 0.15);
      cz.add(b); bumps.push(b);
    } }

  // סירופ שוקולד בזיגזג על הקלצונה, והזרם מלמעלה
  const syrupCurve = (() => {
    // שני מעברים בזיגזג לא אחיד — הלוך וחזור, כך שהפסים מצטלבים כמו בבית
    const pts = [], N = 340;
    for (let i = 0; i <= N; i++) {
      const u = i / N, back = u > 0.5, w = back ? (1 - u) * 2 : u * 2;
      const x = lerp(-0.8, 0.8, w) + Math.sin(u * 53) * 0.03;
      const ph = back ? 2.1 : 0, f = back ? 7.5 : 9;
      const z = 0.16 + 0.62 * (0.5 + 0.5 * Math.sin(w * Math.PI * f + ph + Math.sin(u * 17) * 0.5)) * (0.5 + 0.5 * Math.sin(w * Math.PI));
      pts.push(V(x, heightAt(x, z) + 0.024, z));
    }
    return new THREE.CatmullRomCurve3(pts);
  })();
  const SYR_SEG = 900, SYR_RAD = 8;
  const syrup = mesh(new THREE.TubeGeometry(syrupCurve, SYR_SEG, 0.026, SYR_RAD, false), chocMat);
  cz.add(syrup);
  const stream = mesh(new THREE.CylinderGeometry(0.014, 0.018, 1, 8), chocMat); scene.add(stream);
  const bottle = new THREE.Group();
  { const body = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 20), new THREE.MeshPhysicalMaterial({ color: 0x5a2a12, roughness: 0.3, clearcoat: 1 }));
    const tip = mesh(new THREE.ConeGeometry(0.06, 0.18, 16), std({ color: 0xf3efe6, roughness: 0.4 })); tip.rotation.x = Math.PI; tip.position.y = -0.39;
    bottle.add(body, tip); }
  scene.add(bottle);

  // אבקת סוכר: חלקיקים שנופלים ממסננת ונוחתים
  const NS = 800, sPos = new Float32Array(NS * 3), sFrom = [], sTo = [], sT0 = [];
  for (let i = 0; i < NS; i++) {
    const a = rnd(0.05, 0.95) * Math.PI, v = Math.sqrt(R()) * 0.9, x = Math.cos(a) * v, z = Math.sin(a) * v * ZS;
    sTo.push(V(x, heightAt(x, z) + 0.012, z)); sFrom.push(V(x + rnd(-0.12, 0.12), rnd(1.5, 1.8), z + rnd(-0.12, 0.12))); sT0.push(rnd(0, 1.5));
  }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sugar = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.022, transparent: true, opacity: 0.9, depthWrite: false }));
  cz.add(sugar);
  const sieve = new THREE.Group();
  { const ring = mesh(new THREE.TorusGeometry(0.32, 0.02, 10, 40), steel); ring.rotation.x = Math.PI / 2;
    const net = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a8a8a, metalness: 0.7, roughness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    net.scale.y = 0.55;
    const powder = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 8), std({ color: 0xffffff, roughness: 1 })); powder.scale.y = 0.3; powder.position.y = -0.05;
    const h = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), std({ color: 0xc9a77a, roughness: 0.6 })); h.rotation.z = Math.PI / 2; h.position.x = 0.7;
    sieve.add(ring, net, powder, h); }
  scene.add(sieve);

  /* מצלמה: נקודות מפתח לפי הזמן */
  const CAM = [
    [0, V(0, 3.4, 3.3), V(0, 0.1, -0.1)],
    [2.0, V(0.4, 2.7, 2.6), V(0, 0.05, 0)],
    [4.2, V(2.4, 2.2, 2.4), V(0, 0.15, -0.3)],
    [7.4, V(2.6, 2.4, 2.2), V(0, 0.4, -2.6)],
    [11.2, V(0.3, 2.7, 2.7), V(0, 0.2, -0.3)],
    [14.4, V(-0.3, 2.5, 2.3), V(0, 0.2, -0.25)],
    [16.4, V(1.4, 2.1, 2.3), V(0, 0.18, -0.3)]
  ];
  let aspectK = 1;
  function camAt(t) {
    const pos = CAM[0][1].clone(), tg = CAM[0][2].clone();
    for (let i = 1; i < CAM.length; i++) { const k = ease(seg(t, CAM[i][0], CAM[i][0] + 1.1)); pos.lerp(CAM[i][1], k); tg.lerp(CAM[i][2], k); }
    pos.sub(tg).multiplyScalar(aspectK).add(tg);
    camera.position.copy(pos); camera.lookAt(tg);
  }

  function apply(t) {
    // בצק: נופל ונפתח לעיגול
    const dp = easeOut(seg(t, ...T.drop)), fl = ease(seg(t, ...T.flat));
    ball.visible = fl < 1; ball.position.y = lerp(2.2, 0.38, dp * dp) - fl * 0.3;
    ball.scale.set(1 + fl * 1.6, Math.max(0.1, 1 - fl * 0.9), 1 + fl * 1.6);
    const discS = Math.max(0.001, ease(seg(t, T.flat[0] + 0.4, T.flat[1])));
    front.scale.setScalar(discS); pivot.scale.setScalar(discS);
    // שוקולד: ערימה, ואז נמרח עם הכף בספירלה
    const ch = seg(t, ...T.choc);
    chocTop.visible = t > T.choc[0] && ch < 0.9; chocTop.position.set(0, 0.07, 0.42); chocTop.scale.set(1 - ch * 0.9, 0.4 * (1 - ch), 1 - ch * 0.9);
    choc.visible = ch > 0.05 && t < T.fold[1]; choc.scale.setScalar(Math.max(0.001, easeOut(clamp01((ch - 0.05) / 0.85))));
    spoon.visible = t > T.choc[0] - 0.4 && t < T.choc[1] + 0.5;
    if (spoon.visible) {
      const s = clamp01((t - T.choc[0] + 0.4) / (T.choc[1] - T.choc[0] + 0.9)), th = s * Math.PI * 5, r = 0.05 + 0.5 * Math.min(1, s * 1.2);
      const lift = (1 - seg(s, 0, 0.12)) + seg(s, 0.88, 1);
      spoon.position.set(cz.position.x + Math.cos(th) * r * 0.9, 0.16 + lift * 0.9, cz.position.z + 0.42 + Math.sin(th) * r * 0.62);
      spoon.rotation.y = -th * 0.3; spoon.userData.load.scale.setScalar(Math.max(0.01, 1 - s * 1.3));
    }
    // קיפול: החצי האחורי מתהפך על השוקולד, ואז הקלצונה "תופחת"
    const fo = ease(seg(t, ...T.fold));
    pivot.rotation.x = fo * Math.PI; pivot.position.y = Math.sin(fo * Math.PI) * 0.06 + fo * 0.1;
    const pf = easeOut(seg(t, ...T.puff));
    const domed = t >= T.puff[0];
    pivot.visible = !domed || pf < 0.3;
    dome.visible = spots.visible = sugarSkin.visible = domed;
    dome.scale.set(1, Math.max(0.05, pf), 1); spots.scale.copy(dome.scale); sugarSkin.scale.copy(dome.scale);
    // סגירת השוליים בלחיצות
    const cr = seg(t, ...T.crimp);
    bumps.forEach((b, i) => { const k = easeOut(clamp01(cr * bumps.length * 1.15 - i)); b.visible = k > 0; b.scale.setScalar(Math.max(0.001, k)); });
    // לטאבון וחזרה
    const inn = ease(seg(t, ...T.ovenIn)), out = ease(seg(t, ...T.ovenOut));
    item.position.z = lerp(0, -5.6, inn) * (1 - out);
    item.position.y = Math.sin(inn * Math.PI) * 0.04;
    // אפייה: צבע זהוב, כתמים חומים, הלהבה מהבהבת
    const bk = seg(t, T.bake[0] - 0.2, T.bake[1]);
    doughMat.color.copy(DOUGH_RAW).lerp(DOUGH_BAKED, bk); rimMat.color.copy(DOUGH_RAW).lerp(RIM_BAKED, bk);
    spotsMat.opacity = bk * 0.95;
    const burn = t > T.ovenIn[0] && t < T.ovenOut[1] ? Math.sin(seg(t, T.ovenIn[0], T.ovenOut[1]) * Math.PI) : 0;
    fire.intensity = burn * (26 + Math.sin(t * 23) * 5 + Math.sin(t * 37) * 3);
    mouthMat.color.setScalar(0.75 + burn * 0.35 + Math.sin(t * 19) * 0.05);
    // סירופ: הזרם עוקב אחרי הקצה
    const sy = seg(t, ...T.syrup), drawn = Math.floor(sy * SYR_SEG);
    syrup.visible = drawn > 0; syrup.geometry.setDrawRange(0, drawn * SYR_RAD * 6);
    const pour = t > T.syrup[0] - 0.4 && t < T.syrup[1] + 0.4;
    bottle.visible = pour; stream.visible = pour && sy > 0 && sy < 1;
    if (pour) {
      const tip = syrupCurve.getPointAt(clamp01(sy)).add(cz.position).add(item.position);
      const away = 1 - seg(t, T.syrup[0] - 0.4, T.syrup[0]) + seg(t, T.syrup[1], T.syrup[1] + 0.4);
      bottle.position.set(tip.x, 1.55 + away * 1.2, tip.z); bottle.rotation.z = 0.08;
      stream.position.set(tip.x, (tip.y + 1.16) / 2, tip.z); stream.scale.y = Math.max(0.01, 1.16 - tip.y);
    }
    // אבקת סוכר
    const su = t - T.sugar[0];
    sugar.visible = su > 0;
    if (sugar.visible) {
      for (let i = 0; i < NS; i++) { const k = clamp01((su - sT0[i]) / 0.55), p = sFrom[i].clone().lerp(sTo[i], k * k); if (k <= 0) p.y = 5; sPos.set([p.x, p.y, p.z], i * 3); }
      sGeo.attributes.position.needsUpdate = true;
    }
    sugarMat.opacity = seg(t, T.sugar[0] + 0.3, T.sugar[1]);
    sieve.visible = t > T.sugar[0] - 0.5 && t < T.sugar[1] + 0.3;
    if (sieve.visible) {
      const away = 1 - seg(t, T.sugar[0] - 0.5, T.sugar[0]) + seg(t, T.sugar[1] - 0.2, T.sugar[1] + 0.3);
      sieve.position.set(Math.sin(t * 7) * 0.35, 1.9 + away * 1.3, cz.position.z + 0.4 + Math.sin(t * 3.1) * 0.15);
      sieve.rotation.z = Math.sin(t * 14) * 0.08;
    }
    camAt(t);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    aspectK = w / h < 1 ? Math.min(1.75, 1 + (1 - w / h) * 1.1) : 1;
  }
  new ResizeObserver(resize).observe(canvas); resize();

  let Tn = 0, playing = false, last = performance.now(), onEnd = null;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing) { Tn += dt; if (Tn >= T.end) { Tn = T.end; playing = false; onEnd?.(); } }
    apply(Tn);
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
  apply(0);

  return {
    play() { Tn = 0; playing = true; },
    seek(t) { playing = false; Tn = t; },
    onEnd(fn) { onEnd = fn; },
    pause() { renderer.setAnimationLoop(null); },
    resume() { last = performance.now(); resize(); renderer.setAnimationLoop(loop); },
    get t() { return Tn; },
    get end() { return T.end; },
    // צילום של הקלצונה המוכנה מזווית שלושת־רבעי (לתמונות באתר)
    snapshot(size = 480) {
      apply(T.end);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60), p = cz.getWorldPosition(V()).add(V(0, 0.12, 0.42));
      cam.position.copy(p).add(V(0.2, 3.3, 2.6)); cam.lookAt(p);
      renderer.setSize(size, size, false); renderer.render(scene, cam);
      const c = cnv(size, size), src = renderer.domElement; c.getContext('2d').drawImage(src, 0, 0, src.width, src.height, 0, 0, size, size);
      resize(); return c.toDataURL('image/webp', 0.88);
    }
  };
}
