/* =========================================================
   סצנה תלת־ממדית: שולחן עץ חרוך, הכנת הפיצה (מצקת, גבינה,
   תוספות, שמן זית), וטאבון עצים עם אש אמיתית
   ========================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { mulberry32, R, rnd, lerp, clamp01, easeInOut, easeOut, easeIn, V, hash3, vnoise, fbm, cnv, tex, speckle, spot, noiseCanvas, std } from './kit3d.js?v=79';
import { smooth, param, setupRenderer, studioEnv, rgb, mixc } from './kit3d.js?v=79';
import { mat, steel, makeTable, makeLadle, makeBottle, makePeel, makeCutterMesh, makeDoughBall, makeBoxMesh, archBrick, makeLog, makeCoals, surface } from './props3d.js?v=79';
import { makePizzaBody } from './pizza3d.js?v=79';
import { makePiece, setBake as bakeToppings } from './toppings3d.js?v=79';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPEED = REDUCED ? 0.4 : 1;

/* ---------- טקסטורות ---------- */
function flourCanvas() {
  const W = 1024, c = cnv(W, W), x = c.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const a = R() * 7, d = Math.pow(R(), 0.6) * 470;
    spot(x, 512 + Math.cos(a) * d, 512 + Math.sin(a) * d, rnd(20, 90), rnd(20, 90), 'rgba(245,238,225,1)', rnd(0.02, 0.06), 0.05);
  }
  for (let i = 0; i < 9000; i++) {
    const a = R() * 7, d = Math.pow(R(), 0.7) * 500;
    x.globalAlpha = rnd(0.15, 0.7) * (1 - d / 520); x.fillStyle = '#f4eee2';
    x.beginPath(); x.arc(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, rnd(0.4, 1.6), 0, 7); x.fill();
  }
  x.globalAlpha = 1; return c;
}
function dotCanvas(inner, outer) {
  const c = cnv(64, 64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
}

function glowCanvas() {
  const S = 512, c = cnv(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(150,62,18,0.55)'); g.addColorStop(0.45, 'rgba(90,34,10,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S); return c;
}

/* ---------- שיידר אש ---------- */
const fireVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const fireFrag = `
uniform float uTime; uniform float uSeed; uniform float uPower; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=.5; } return v; }
void main(){
  vec2 uv = vUv; float t = uTime * 1.6 + uSeed * 10.;
  vec2 q = vec2(uv.x * 3.0, uv.y * 2.2 - t);
  float d = fbm(q + fbm(q * 1.7 + vec2(0., -t * .5)) * 1.2);
  float shape = smoothstep(0.5, 0.0, abs(uv.x - .5) * (1.3 + uv.y * 1.6));
  float f = shape * (1.15 - uv.y) * d * 2.3 * uPower;
  f = smoothstep(0.18, 1.0, f);
  vec3 col = mix(vec3(.55,.06,0.), vec3(1.,.42,.05), smoothstep(.0,.45,f));
  col = mix(col, vec3(1.,.86,.5), smoothstep(.55,.95,f));
  gl_FragColor = vec4(col * f * 1.6, f);
}`;

/* =========================================================
   יצירת הסצנה
   ========================================================= */
export function createPizzaScene(canvasEl, { fadeEl, onCut } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  setupRenderer(renderer, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0806);
  scene.fog = new THREE.Fog(0x0b0806, 10.5, 21);
  scene.environment = studioEnv(renderer);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 120);
  const OV = V(60, 0, 0);                 // מיקום הטאבון בעולם
  const ov = (x, y, z) => OV.clone().add(V(x, y, z));
  let distK = 1;
  const mkView = (pos, target, kMax = 2.1) => ({
    get pos() { const t = target.clone(); return t.add(pos.clone().sub(target).multiplyScalar(Math.min(kMax, distK))); },
    get target() { return target.clone(); }
  });
  const VIEW_BUILD = mkView(V(0.15, 4.5, 2.7), V(0, -0.05, 0.08));
  const VIEW_OVEN_WIDE = mkView(ov(3.2, 4.6, 14), ov(0, 1.4, -1.5), 1.5);
  const VIEW_OVEN_IN = mkView(ov(0.35, 1.6, 4.6), ov(0, 0.75, -4.4), 1.6);
  const VIEW_OVEN_CLOSE = mkView(ov(0.15, 1.45, 3.2), ov(0, 0.6, -4.4), 1.6);
  const VIEW_OVEN_OUT = mkView(ov(3.6, 4.6, 15.5), ov(0, 0.9, 2.6), 1.5);
  const VIEW_OIL = mkView(V(1.6, 3.2, 3.6), V(0, 0.05, 0));
  const VIEW_AWAY = mkView(V(0.6, 2.4, 2.2), V(0, 0.1, -3.5));
  const VIEW_BOX = mkView(V(1.3, 5.6, 6.6), V(0, 0.45, -0.7));
  const VIEW_BOX_FAR = mkView(V(2.6, 8.2, 9.8), V(0, 0.5, -0.7));
  let viewNow = VIEW_BUILD;
  camera.position.copy(VIEW_BUILD.pos);

  const controls = new OrbitControls(camera, canvasEl);
  controls.target.copy(VIEW_BUILD.target);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.minPolarAngle = 0.3; controls.maxPolarAngle = 0.95;
  controls.minAzimuthAngle = -0.6; controls.maxAzimuthAngle = 0.6; controls.rotateSpeed = 0.45;
  const limits = (on) => Object.assign(controls, on
    ? { minPolarAngle: 0.3, maxPolarAngle: 0.95, minAzimuthAngle: -0.6, maxAzimuthAngle: 0.6 }
    : { minPolarAngle: 0, maxPolarAngle: Math.PI, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity });
  const isTouch = matchMedia('(pointer: coarse)').matches;
  controls.enabled = true;
  // בטלפון: גרירה לצדדים מסובבת את הפיצה, גרירה למעלה/למטה עדיין גוללת את הדף
  if (isTouch) { canvasEl.style.touchAction = 'pan-y'; controls.rotateSpeed = 0.8; }

  /* ---------- תאורה ---------- */
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x5a3418, 0.35));
  const key = new THREE.DirectionalLight(0xffe6c8, 1.9);
  key.position.set(-3.6, 4.9, 0.9); key.castShadow = true;
  key.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
  scene.add(key);
  const glow = new THREE.PointLight(0xff8a40, 12, 0, 2);
  glow.position.set(2.8, 0.9, -1.8); scene.add(glow);

  /* ---------- שולחן ---------- */
  const table = makeTable(renderer, 16); scene.add(table);
  const flour = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshStandardMaterial({ map: tex(flourCanvas()), transparent: true, depthWrite: false, roughness: 1 }));
  flour.rotation.x = -Math.PI / 2; flour.position.y = 0.002; flour.receiveShadow = true; scene.add(flour);

  /* ---------- חומרי הפיצה ---------- */
  const LADLE = { red: 0xb42a10, white: 0xf0e6cf, bianca: 0xf0e6cc, rosa: 0xe0743c, pesto: 0x66821f };
  // גבינה צהובה מגוררת + שכבה נמסה
  const shredMat = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color('#ffe9b0') });
  // שבבי גבינה מגוררת: חתך מלבני־מעוגל, מתעקלים ומתחדדים בקצוות
  const shredGeos = [0, 1, 2, 3].map((k) => {
    const L = [0.15, 0.2, 0.11, 0.17][k], cv = [4, -6, 7, -3][k];
    return param(9, 8, (u, v) => {
      const q = v * Math.PI * 2, tp = 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * clamp01(u * 0.92 + 0.04)), 0.5), x = (u - 0.5) * L, sq = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.6);
      return { p: [x, sq(Math.sin(q)) * 0.0085 * tp + Math.sin(u * 3 + k) * 0.007, cv * x * x + sq(Math.cos(q)) * 0.013 * tp] };
    }, { flip: true });
  });

  function paintBake(t) {
    bakeToppings(t);
    if (!pizza) return;
    const ud = pizza.userData, k = smooth(0.08, 0.62, t);
    ud.body.setBake(t);
    ud.cheese.scale.y = 1 - 0.93 * k; ud.cheese.position.y = lerp(ud.cheeseY, 0.03, k); ud.cheese.visible = ud.cheese.children.length > 0 && t < 0.6;
    ud.toppings.position.y = -0.014 * smooth(0.2, 1, t);
    shredMat.color.set('#ffffff').lerp(new THREE.Color('#e9bd6a'), t);
  }

  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
  const TOPPING_COUNT = { basil: 7, babyMozz: 8, caraOnion: 12, sweetRoast: 9, tomRoast: 12, mush: 12, sweet: 17, greenOlive: 17, kalamata: 11, tuna: 13, onion: 10, tomato: 10, chili: 20, feta: 17, garlic: 12, corn: 22 };

  /* ---------- בניית פיצה ---------- */
  let pizza = null, baseKind = 'red';
  const TOP_Y = 0.105;
  const TEX = isTouch ? 1280 : 2048;
  function buildPizza(kind = baseKind) {
    const p = new THREE.Group(), body = makePizzaBody(renderer, { kind, seed: 1 + R() * 40, size: TEX, NA: isTouch ? 224 : 320, NR: isTouch ? 84 : 112 });
    const cheese = new THREE.Group(), toppings = new THREE.Group(), oil = new THREE.Group();
    p.add(body.mesh, body.base, cheese, toppings, oil);
    p.userData = { body, rim: body.mesh, cheese, cheeseY: 0, toppings, oil, pieces: {} };
    return p;
  }
  // צל מגע מתחת לכל תוספת, לפי כמה היא כבר נחתה
  function contacts(P = pizza) {
    const list = [], SOFT = ['white', 'bianca'].includes(P.userData.body.kind) ? 0.5 : 1;     // על רוטב לבן הצל עדין יותר
    Object.values(P.userData.pieces).forEach((a) => a.forEach((o) => list.push({ x: o.position.x, z: o.position.z, r: o.userData.foot, k: (o.userData.k ?? 1) * SOFT })));
    P.userData.body.setContacts(list);
  }
  const placePiece = (P, o, x, z) => { o.position.set(x, P.userData.body.heightAt(x, z) - 0.006, z); };

  /* גבינה צהובה מגוררת שנופלת כגשם — המון */
  let rain = null;
  function addCheese(animated) {
    const ud = pizza.userData;
    ud.cheese.clear();
    const N = (baseKind === 'white' ? 1200 : baseKind === 'red' ? 1150 : baseKind === 'pesto' ? 420 : 760) / shredGeos.length | 0;   // במיוחדות פחות גבינה — הרוטב נראה
    const sc = ['#f6dc92', '#f2d27e', '#f9e6ae', '#efcb70', '#f7e0a0'].map((h) => new THREE.Color(h));
    const parts = shredGeos.map((geo) => {
      const im = new THREE.InstancedMesh(geo, shredMat, N);
      im.castShadow = true; im.receiveShadow = true;
      const data = [];
      for (let i = 0; i < N; i++) {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 1.13;
        data.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: rnd(0.074, 0.112), ry: R() * 6, rz: rnd(-0.3, 0.3), s: rnd(0.75, 1.25), d: R() * 1.1, h: rnd(1.2, 2.2) });
        im.setColorAt(i, sc[(R() * sc.length) | 0]);
      }
      ud.cheese.add(im);
      return { im, data };
    });
    rain = { parts, start: now, done: !animated };
    writeRain(animated ? 0 : 99);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  function writeRain(t) {
    let all = true;
    for (const { im, data } of rain.parts) {
    for (let i = 0; i < data.length; i++) {
      const d = data[i], f = clamp01((t - d.d) / 0.55 * SPEED);
      if (f < 1) all = false;
      const y = d.y + d.h * (1 - f * f);
      _e.set(0, d.ry + (1 - f) * 3, d.rz + (1 - f) * 2); _q.setFromEuler(_e);
      _s.setScalar(f <= 0 ? 0.0001 : d.s);
      _p.set(d.x, y, d.z); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    }
    if (all) rain.done = true;
  }

  function scatter(n, radius, existing, minD) {
    const out = [];
    for (let i = 0; i < n; i++) {
      let best = null, bestD = -1;
      for (let k = 0; k < 30; k++) {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * radius;
        const c = { x: Math.cos(a) * r, z: Math.sin(a) * r };
        let d = 9;
        for (const e of existing) d = Math.min(d, Math.hypot(e.x - c.x, e.z - c.z));
        for (const e of out) d = Math.min(d, Math.hypot(e.x - c.x, e.z - c.z));
        if (d > bestD) { bestD = d; best = c; }
        if (d > minD * 2.2) break;
      }
      out.push(best);
    }
    return out;
  }

  /* ---------- נפילה טבעית ---------- */
  const drops = []; let contactsDirty = false;
  let now = 0;
  function drop(obj, delayMs = 0, height = 1.6) {
    const rest = obj.position.clone(), restQ = obj.quaternion.clone();
    const startQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-1.8, 1.8), rnd(-2, 2), rnd(-1.8, 1.8))).multiply(restQ);
    const off = V(rnd(-0.25, 0.25), 0, rnd(-0.25, 0.25));
    obj.visible = false; obj.userData.k = 0;
    drops.push({ obj, rest, restQ, startQ, off, baseScale: obj.scale.clone(), start: now + delayMs / 1000, dur: (0.7 + rnd(0, 0.2)) / SPEED, h: height + rnd(0, 0.6) });
  }
  function updateDrops() {
    if (drops.length || contactsDirty) { contactsDirty = false; contacts(); }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], p = (now - d.start) / d.dur;
      if (p < 0) continue;
      d.obj.visible = true;
      const q = clamp01(p);
      let y, sq = 0;
      if (q < 0.62) { const f = q / 0.62; y = d.h * (1 - f * f); }
      else if (q < 0.82) { const f = (q - 0.62) / 0.2; y = d.h * 0.018 * 4 * f * (1 - f); sq = Math.max(0, 1 - f * 4); }
      else { y = 0; sq = Math.max(0, 1 - (q - 0.82) * 8) * 0.3; }
      const fall = clamp01(q / 0.62); d.obj.userData.k = fall * fall * fall;
      d.obj.position.set(d.rest.x + d.off.x * (1 - fall), d.rest.y + y, d.rest.z + d.off.z * (1 - fall));
      d.obj.quaternion.copy(d.startQ).slerp(d.restQ, easeOut(clamp01(q / 0.7)));
      d.obj.scale.set(d.baseScale.x * (1 + sq * 0.1), d.baseScale.y * (1 - sq * 0.15), d.baseScale.z * (1 + sq * 0.1));
      if (p >= 1) { d.obj.position.copy(d.rest); d.obj.quaternion.copy(d.restQ); d.obj.scale.copy(d.baseScale); d.obj.userData.k = 1; drops.splice(i, 1); }
    }
  }

  /* ---------- טוויני אנימציה ---------- */
  const tweens = [];
  let FF = false;   // דילוג על הפתיחה
  const tween = (sec, fn, ease = easeInOut) => new Promise((res) => {
    if (FF) { fn(1, 1); res(); return; }
    tweens.push({ t0: null, dur: Math.max(0.01, sec / SPEED), fn, ease, res });
  });
  const wait = (s) => tween(s, () => {});
  function updateTweens() {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i]; if (t.t0 === null) t.t0 = now;
      const p = FF ? 1 : clamp01((now - t.t0) / t.dur); t.fn(t.ease(p), p);
      if (p >= 1) { tweens.splice(i, 1); t.res(); }
    }
  }
  /* מעבר רך: תמונה של הפריים הנוכחי נמוגה מעל הסצנה החדשה (בלי מסך שחור) */
  function dissolve(sec) {
    if (!fadeEl || FF) return;
    renderer.render(scene, camera);
    const c = cnv(renderer.domElement.width, renderer.domElement.height);
    c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    c.style.cssText = `position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;opacity:1;transition:opacity ${sec / SPEED}s ease-in-out`;
    fadeEl.parentNode.insertBefore(c, fadeEl);
    requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = 0; }));
    setTimeout(() => c.remove(), (sec / SPEED) * 1000 + 150);
  }
  function fade(to, sec) {
    if (!fadeEl) return wait(sec);
    fadeEl.style.transition = `opacity ${sec / SPEED}s ease`; fadeEl.style.opacity = to;
    return wait(sec);
  }

  /* ---------- קמח ואדים ---------- */
  const puffTex = tex(dotCanvas('rgba(255,255,255,1)', 'rgba(255,255,255,0)'));
  const puffs = [];
  function flourPuff(center, count = 50, spread = 1.4) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 3), vel = [];
    for (let i = 0; i < count; i++) {
      const a = R() * 6.28, r = rnd(0.2, spread);
      pos.set([center.x + Math.cos(a) * r * 0.5, center.y + 0.05, center.z + Math.sin(a) * r * 0.5], i * 3);
      vel.push(V(Math.cos(a) * rnd(0.2, 0.8), rnd(0.3, 0.9), Math.sin(a) * rnd(0.2, 0.8)));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, map: puffTex, transparent: true, depthWrite: false, opacity: 0.6, color: 0xf7f0e2 }));
    scene.add(pts); puffs.push({ pts, vel, born: now, life: 1.5 });
  }
  const steamTex = tex(dotCanvas('rgba(255,255,255,0.5)', 'rgba(255,255,255,0)'));
  const steams = [];
  function steam() {
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 }));
      s.position.set(rnd(-0.8, 0.8), 0.2, rnd(-0.8, 0.8)); s.scale.setScalar(0.4);
      scene.add(s); steams.push({ s, born: now + i * 0.16, life: 2.8, sx: s.position.x, sw: rnd(0, 6) });
    }
  }

  /* =========================================================
     מצקת רוטב
     ========================================================= */
  const metal = steel(renderer);
  const ladle = makeLadle(renderer);
  ladle.scale.setScalar(1.55);
  ladle.visible = false; scene.add(ladle);

  /* =========================================================
     בקבוק שמן זית
     ========================================================= */
  const bottle = makeBottle(renderer);
  bottle.visible = false; scene.add(bottle);
  const oilStreamMat = new THREE.MeshPhysicalMaterial({ color: 0xd2ae28, roughness: 0.03, transparent: true, opacity: 0.78, clearcoat: 1, emissive: 0x3a2a00, envMapIntensity: 1.6 });
  const oilStream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 1, 10), oilStreamMat);
  oilStream.visible = false; scene.add(oilStream);
  const oilDropGeo = new THREE.SphereGeometry(0.04, 12, 8);
  const oilDropMat = new THREE.MeshPhysicalMaterial({ color: 0xcf9f1c, roughness: 0.03, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8 });

  /* =========================================================
     הטאבון — בסגנון התמונה: כיפה לבנה, קשת לבנים, בסיס שחור,
     מעמד לבנים כתומות וארובה
     ========================================================= */
  const oven = new THREE.Group(); oven.position.copy(OV); scene.add(oven);
  const MW = 3.9, MRECT = 0.45, DR = 4.7, IR = 4.4, GAP = 1.0;
  const zc = -(DR * Math.cos(GAP / 2)) - 0.05;
  const plaster = mat(renderer, 'plaster', { repeat: [3, 2], roughness: 0.92, bump: 3 }), front = mat(renderer, 'plaster', { repeat: [0.16, 0.16], roughness: 0.92, bump: 3 });
  const sootMat = mat(renderer, 'dome', { repeat: [2, 1], roughness: 1, bump: 5, side: THREE.BackSide });
  const capO = Math.acos(2.95 / DR), capI = Math.acos(2.95 / IR);
  const domeParts = [
    [new THREE.SphereGeometry(DR, 72, 24, 0, Math.PI * 2, 0, capO), plaster],
    [new THREE.SphereGeometry(DR, 72, 24, Math.PI / 2 + GAP / 2, Math.PI * 2 - GAP, capO, Math.PI / 2 - capO), plaster],
    [new THREE.SphereGeometry(IR, 72, 24, 0, Math.PI * 2, 0, capI), sootMat],
    [new THREE.SphereGeometry(IR, 72, 24, Math.PI / 2 + GAP / 2, Math.PI * 2 - GAP, capI, Math.PI / 2 - capI), sootMat]
  ];
  domeParts.forEach(([g, m]) => { const d = new THREE.Mesh(g, m); d.position.z = zc; d.castShadow = m === plaster; oven.add(d); });
  // חזית לבנה עם פתח קשתי
  const fShape = new THREE.Shape();
  fShape.moveTo(-DR - 0.1, 0); fShape.absarc(0, 0, DR + 0.1, Math.PI, 0, true); fShape.lineTo(-DR - 0.1, 0);
  const hole = new THREE.Path();
  hole.moveTo(-MW / 2, 0); hole.lineTo(-MW / 2, MRECT); hole.absarc(0, MRECT, MW / 2, Math.PI, 0, true); hole.lineTo(MW / 2, 0); hole.lineTo(-MW / 2, 0);
  fShape.holes.push(hole);
  const facade = new THREE.Mesh(new THREE.ExtrudeGeometry(fShape, { depth: 0.5, bevelEnabled: false, curveSegments: 64 }), front);
  facade.position.z = -0.5; oven.add(facade);
  // קשת לבנים: כתום ואפור כהה לסירוגין
  const brickCols = [['#c8743e', '#b9622f', '#d08248'], ['#5a5350', '#4b4542', '#686059']].map((a) => a.map((c) => mat(renderer, 'clay', { color: c, roughness: 0.9, bump: 4 })));
  const brickGeo = archBrick(renderer);
  const placeBrick = (x, y, rotZ, i) => { const b = mesh(brickGeo, brickCols[i % 2 ? 0 : 1][(R() * 3) | 0]); b.position.set(x, y, 0.05 + rnd(-0.012, 0.012)); b.rotation.set(rnd(-0.015, 0.015), rnd(-0.02, 0.02), rotZ + rnd(-0.012, 0.012)); oven.add(b); };
  const ar = MW / 2 + 0.28, nArch = 21;
  for (let i = 0; i < nArch; i++) { const a = Math.PI - (i / (nArch - 1)) * Math.PI; placeBrick(Math.cos(a) * ar, MRECT + Math.sin(a) * ar, a - Math.PI / 2, i); }
  [0.12, 0.42].forEach((y, k) => { for (const sx of [-1, 1]) { const b = mesh(new RoundedBoxGeometry(0.5, 0.27, 0.42, 3, 0.02), brickCols[k][0]); b.position.set(sx * ar, y - 0.0, 0.05); oven.add(b); } });
  const mortar = mesh(new THREE.TorusGeometry(ar, 0.17, 10, 80, Math.PI), mat(renderer, 'clay', { color: 0x9c8c78, roughness: 1, bump: 3 })); mortar.position.set(0, MRECT, -0.02); oven.add(mortar);
  // מדחום
  const thermo = new THREE.Group();
  thermo.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 32), metal));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.14, 32), std({ color: 0xf4f1ea, roughness: 0.5 })); face.rotation.x = -Math.PI / 2; face.position.y = 0.03; thermo.add(face);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.012), std({ color: 0xb01d10 })); needle.position.set(0.04, 0.04, 0); thermo.add(needle);
  thermo.rotation.x = Math.PI / 2; thermo.position.set(-1.25, MRECT + MW / 2 + 0.85, 0.05); oven.add(thermo);
  // רצפה, בסיס שחור, מעמד לבנים, ארובה
  const floorM = new THREE.Mesh(new THREE.CircleGeometry(IR, 64), mat(renderer, 'floor', { repeat: [1.4, 1.4], roughness: 0.94, bump: 4 }));
  floorM.rotation.x = -Math.PI / 2; floorM.position.set(0, 0.003, zc); floorM.receiveShadow = true; oven.add(floorM);
  const slab = mesh(new THREE.BoxGeometry(2 * DR + 0.9, 0.45, 2 * DR + 1.4), mat(renderer, 'clay', { color: 0x3a3836, roughness: 0.6, bump: 1.4, repeat: [4, 1] }));
  slab.position.set(0, -0.225, zc + 0.35); oven.add(slab);
  const stand = mesh(new THREE.BoxGeometry(2 * DR + 0.4, 4.2, 2 * DR), mat(renderer, 'bricks', { repeat: [2.4, 1.6], roughness: 0.92, bump: 6 }));
  stand.position.set(0, -2.55, zc); oven.add(stand);
  const chimney = mesh(new THREE.BoxGeometry(1.2, 2.6, 1.2), mat(renderer, 'bricks', { repeat: [0.5, 1], roughness: 0.92, bump: 6, color: 0x8a8884 }));
  chimney.position.set(0, 4.2, -1.3); oven.add(chimney);
  const chimCap = mesh(new THREE.BoxGeometry(1.55, 0.22, 1.55), std({ color: 0xe9e6df, roughness: 0.8 })); chimCap.position.set(0, 5.6, -1.3); oven.add(chimCap);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std({ color: 0x15110e, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -4.65; ground.receiveShadow = true; oven.add(ground);
  // אש פנימית
  const FZ = zc - 2.6;
  [[-1.0, 0.3, 0.4], [0.3, -0.1, -0.3], [1.2, 0.2, 0.15], [-0.2, 0.25, 1.4]].forEach(([x, dz, ry], i) => {
    const l = makeLog(renderer, 1.9, 0.21, i * 3.1);
    l.rotation.set(0, ry, Math.PI / 2); l.position.set(x, i === 3 ? 0.42 : 0.22, FZ + dz); oven.add(l);
  });
  oven.add(makeCoals(renderer, isTouch ? 90 : 160, 1.95, FZ + 0.1, 0.8));
  const flames = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.ShaderMaterial({ vertexShader: fireVert, fragmentShader: fireFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uSeed: { value: R() * 10 }, uPower: { value: 1 } } });
    const w = rnd(1.4, 2.4), h = rnd(2.0, 3.2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    f.position.set(rnd(-1.7, 1.7), h / 2 - 0.05, FZ + rnd(-0.4, 0.5)); oven.add(f); flames.push(f);
  }
  const fireLight = new THREE.PointLight(0xff8a40, 80, 0, 2); fireLight.position.set(0, 1.4, FZ + 0.9); oven.add(fireLight);
  const fireLight2 = new THREE.PointLight(0xffa050, 18, 0, 2); fireLight2.position.set(0, 2.6, zc + 1.8); oven.add(fireLight2);
  const mouthGlow = new THREE.PointLight(0xff8a3a, 14, 0, 2); mouthGlow.position.set(0, 1.4, 1.6); oven.add(mouthGlow);
  const EMB = 120, embGeo = new THREE.BufferGeometry(), embPos = new Float32Array(EMB * 3), embData = [];
  for (let i = 0; i < EMB; i++) embData.push({ t: R(), x: rnd(-1.8, 1.8), z: FZ + rnd(-0.4, 0.6), sp: rnd(0.2, 0.5), sw: rnd(0, 6) });
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  oven.add(new THREE.Points(embGeo, new THREE.PointsMaterial({ size: 0.05, map: tex(dotCanvas('rgba(255,220,150,1)', 'rgba(255,80,0,0)')), color: 0xffa050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  const PIZZA_IN = ov(0, 0.01, zc + 1.0), PIZZA_MOUTH = ov(0, 0.05, 3.6), PIZZA_OUT = ov(0, 0.6, 5.6);

  /* ---------- מרדה: להב אלומיניום גדול מהפיצה, ידית עץ ---------- */
  const peel = makePeel(renderer);
  const peelMats = [];
  peel.traverse((o) => { if (o.material) { o.material.transparent = true; peelMats.push(o.material); } });
  const peelAlpha = (a) => { peelMats.forEach((m) => { m.opacity = a; m.depthWrite = a > 0.98; }); };
  peel.visible = false; scene.add(peel);

  /* ---------- מגש קרטון ---------- */
  const BOX_FLOOR = 0.03;
  const BOX_W = 3.45, BOX_HH = 0.32, BOX_T = 0.025, BOX_H = BOX_HH + BOX_T / 2 + 0.004;
  function makeBox() {
    const pizzaBox = makeBoxMesh(renderer, BOX_W, BOX_HH, BOX_T);
    pizzaBox.visible = false; scene.add(pizzaBox);
    return pizzaBox;
  }
  // מדבקה שחורה עם שם המשפחה, על החזית של המכסה
  function labelBox(box, name) {
    const lid = box.userData.lid; let st = box.userData.sticker;
    if (!name) { if (st) st.visible = false; return; }
    if (box.userData.label === name && st) { st.visible = true; return; }
    const c = cnv(1024, 190), x = c.getContext('2d');
    x.fillStyle = '#121010'; x.beginPath(); x.roundRect(6, 6, 1012, 178, 34); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 4; x.beginPath(); x.roundRect(22, 22, 980, 146, 24); x.stroke();
    const fam = getComputedStyle(document.body).fontFamily || 'sans-serif';
    let fs = 112; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f6efe4';
    do { x.font = `700 ${fs}px ${fam}`; fs -= 6; } while (x.measureText(name).width > 900 && fs > 40);
    x.fillText(name, 512, 100);
    const t = tex(c);
    if (!st) {
      st = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.232), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
      st.position.set(0, -BOX_HH * 0.4, BOX_W + 0.04 + BOX_T / 2 + 0.003); lid.add(st); box.userData.sticker = st;
    } else { st.material.map.dispose(); st.material.map = t; st.material.needsUpdate = true; }
    st.visible = true; box.userData.label = name;
  }
  let boxName = '';
  const pile = [];                                   // מגשים סגורים שכבר הוכנו — נערמים אחד על השני
  let pizzaBox = makeBox();
  // הלהב מתחת לפיצה — לא חודר לתוכה
  const peelUnder = () => { peel.position.set(pizza.position.x, pizza.position.y - 0.016, pizza.position.z + 0.2); };

  /* ---------- כדור בצק ---------- */
  const doughBall = makeDoughBall();
  doughBall.scale.set(1, 0.72, 1); doughBall.position.y = 0.36; scene.add(doughBall);
  pizza = buildPizza('red'); pizza.visible = false; scene.add(pizza);
  paintBake(0);


  /* ---------- גלגלת פיצה (משותפת לפתיחה ולקופסה) ---------- */
  const makeCutter = (WR) => makeCutterMesh(renderer, WR);

  /* =========================================================
     פתיחה: פיצה נפוליטנית מוכנה, מרחפת באוויר ומסתובבת
     ========================================================= */
  const HP = V(-60, 0, 0);                       // מיקום הפיצה של הפתיחה, רחוק מהשולחן
  const hero = new THREE.Group(); hero.position.copy(HP); scene.add(hero);
  const heroTilt = new THREE.Group(); hero.add(heroTilt);
  const heroPizza = new THREE.Group(); heroTilt.add(heroPizza);
  let heroCut = null;
  {
    // אותו מנוע של הפיצה שבונים, אפויה עד הסוף — עגבניות שרי, קלמטה, בולגרית ובזיליקום
    const RP = 1.53, TAU = Math.PI * 2;
    const body = makePizzaBody(renderer, { kind: 'red', seed: 6.4, size: isTouch ? 1536 : 2048, NA: 320, NR: 112 });
    body.setSauce(1); body.setBake(1); bakeToppings(0.75);
    const placed = [], topP = [], cList = [], cp = new Map();
    const bakedClone = (m) => { if (!cp.has(m)) cp.set(m, m.clone()); return cp.get(m); };            // הצבע האפוי נשאר גם כשהפיצה של הבנייה נאה
    [['tomato', 7, 0.24], ['kalamata', 8, 0.2], ['feta', 9, 0.18], ['basil', 5, 0.26]].forEach(([id, n, d]) => scatter(n, 1.02, placed, d).forEach((c) => {
      placed.push(c); const piece = makePiece(id); piece.traverse((o) => { if (o.material) o.material = bakedClone(o.material); });
      piece.position.set(c.x, body.heightAt(c.x, c.z) - 0.014, c.z); cList.push({ x: c.x, z: c.z, r: piece.userData.foot, k: 1 }); topP.push({ piece, a: (Math.atan2(c.z, c.x) + TAU) % TAU });
    }));
    body.setContacts(cList); bakeToppings(0);
    const inSpan = (a, a0, s) => ((a - a0) % TAU + TAU) % TAU <= s + 1e-6;
    let wedges = [], cuts = [], resetting = false;
    function build() {
      const old = wedges;
      const rays = cuts.flatMap((a) => [a, a + Math.PI]).map((a) => a % TAU).sort((a, b) => a - b);
      const spans = rays.length ? rays.map((a, i) => [a, i === rays.length - 1 ? rays[0] + TAU - a : rays[i + 1] - a]) : [[0, TAU]];
      wedges = spans.map(([a0, span]) => {
        const g = new THREE.Group(); heroPizza.add(g);
        const cutW = span < TAU - 1e-6, mid = a0 + span / 2;
        const planesL = cutW ? [new THREE.Plane(V(-Math.sin(a0), 0, Math.cos(a0)), 0), new THREE.Plane(V(Math.sin(a0 + span), 0, -Math.cos(a0 + span)), 0)] : [];
        const planesW = planesL.map((p) => p.clone());
        const geo = cutW ? body.mesh.userData.wedgeGeo(a0, span) : body.mesh.geometry, m1 = body.mesh.material.clone(), m2 = body.base.material.clone();
        if (cutW) { m1.clippingPlanes = planesW; m2.clippingPlanes = planesW; }
        const s = body.mesh.clone(); s.geometry = geo; s.material = m1; g.add(s);
        const b = body.base.clone(); b.material = m2; g.add(b);
        if (cutW) for (const e of [a0, a0 + span]) g.add(body.cutFace(e));
        const dist = cutW ? Math.min(0.085, 0.024 / Math.sin(span / 2)) : 0;
        const prev = old.find((w) => inSpan(mid, w.a0, w.span));
        if (prev) g.position.copy(prev.g.position);
        return { g, planesL, planesW, a0, span, geo, mats: [m1, m2], tgt: V(Math.cos(mid) * dist, 0, Math.sin(mid) * dist) };
      });
      topP.forEach((t) => (wedges.find((w) => inSpan(t.a, w.a0, w.span)) || wedges[0]).g.add(t.piece));
      old.forEach((w) => { heroPizza.remove(w.g); if (w.geo !== body.mesh.geometry) w.geo.dispose(); w.mats.forEach((m) => m.dispose()); });
    }
    renderer.localClippingEnabled = true;
    build();

    // ---------- גלגלת פיצה ----------
    const WR = 0.32;
    const { g: cutter, spin: spinG } = makeCutter(WR); heroPizza.add(cutter);

    const IDLE = V(RP * 0.5, 0, RP * 0.62);
    const cs = { on: false, hover: false, start: null, last: null, pos: IDLE.clone(), tgt: IDLE.clone(), head: -1.75, headT: -1.75, lift: 0.45, liftT: 0.45, roll: 0 };
    const MAXC = 6, ZERO = V(0, 0, 0);
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), plTop = new THREE.Plane(V(0, 1, 0), -0.08);
    function hitLocal(e) {
      const r = canvasEl.getBoundingClientRect();
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera); inv.copy(heroPizza.matrixWorld).invert(); ray.ray.applyMatrix4(inv);
      const p = V(0, 0, 0); return ray.ray.intersectPlane(plTop, p) ? p : null;
    }
    function track(h) {
      if (cs.last) { const dx = h.x - cs.last.x, dz = h.z - cs.last.z; if (dx * dx + dz * dz < 0.0009) return; cs.headT = Math.atan2(dx, dz); }
      cs.last = h.clone();
    }
    function addCut(a, b) {
      const ang = ((Math.atan2(b.z - a.z, b.x - a.x) % Math.PI) + Math.PI) % Math.PI;
      if (cuts.length >= MAXC || cuts.some((c) => { const d = Math.abs(c - ang) % Math.PI; return Math.min(d, Math.PI - d) < 0.21; })) return;
      cuts.push(ang); build(); onCut?.();
    }
    let ht = 0;
    heroCut = {
      dispose() { body.dispose(); },
      tick(dt) {
        if (!cs.on) ht += dt;                                  // בזמן חיתוך הפיצה נעצרת
        heroPizza.rotation.y = 0.4 + Math.sin(ht * 0.13) * 0.2;
        heroTilt.rotation.x = 0.4 + Math.sin(ht * 0.27) * 0.05;
        heroTilt.rotation.z = Math.sin(ht * 0.21) * 0.03;
        heroTilt.position.y = 0.1 + Math.sin(ht * 0.8) * 0.03;
        const k = 1 - Math.exp(-dt * 6);
        for (const w of wedges) w.g.position.lerp(resetting ? ZERO : w.tgt, k);
        if (resetting && wedges.every((w) => w.g.position.lengthSq() < 1e-6)) { resetting = false; cuts = []; build(); }
        if (!cs.on && !cs.hover) { cs.tgt.copy(IDLE); cs.liftT = 0.42 + Math.sin(now * 1.3) * 0.04; cs.headT = -1.75 + Math.sin(now * 0.5) * 0.12; cs.last = null; }
        const kc = 1 - Math.exp(-dt * (cs.on ? 24 : 7));
        const px = cs.pos.x, pz = cs.pos.z;
        cs.pos.lerp(cs.tgt, kc); cs.lift += (cs.liftT - cs.lift) * kc;
        const dh = ((cs.headT - cs.head + Math.PI) % TAU + TAU) % TAU - Math.PI; cs.head += dh * Math.min(1, kc * 1.4);
        cs.roll += ((cs.pos.x - px) * Math.sin(cs.head) + (cs.pos.z - pz) * Math.cos(cs.head)) / WR;
        spinG.rotation.x = cs.roll;
        cutter.position.set(cs.pos.x, 0.035 + cs.lift, cs.pos.z);
        cutter.rotation.set(cs.lift * 0.35, cs.head, 0, 'YXZ');
        hero.updateMatrixWorld(true);
        for (const w of wedges) w.planesL.forEach((p, i) => w.planesW[i].copy(p).applyMatrix4(w.g.matrixWorld));
      },
      down(e) {
        if (resetting) return false;
        const h = hitLocal(e); if (!h || Math.hypot(h.x, h.z) > RP * 1.3) return false;
        if (cuts.length >= MAXC) { resetting = true; return true; }   // אחרי כל החיתוכים: נגיעה מחברת אותה בחזרה
        cs.on = true; cs.start = h.clone(); cs.last = null; track(h); cs.tgt.copy(h); cs.liftT = 0; return true;
      },
      move(e) {
        const h = hitLocal(e);
        if (!cs.on) {
          cs.hover = e.pointerType === 'mouse' && !!h && Math.hypot(h.x, h.z) < RP * 1.15;
          if (cs.hover) { track(h); cs.tgt.copy(h); cs.liftT = 0.14; }
          return;
        }
        if (!h) return;
        track(h); cs.tgt.copy(h);
        if (h.distanceTo(cs.start) > RP * 1.7) { addCut(cs.start, h); cs.start = h.clone(); }
      },
      up() {
        if (!cs.on) return;
        if (cs.last && cs.last.distanceTo(cs.start) > RP * 0.75) addCut(cs.start, cs.last);
        cs.on = false; cs.liftT = cs.hover ? 0.14 : 0.42;
      },
    };
  }
  // הילה חמה מאחור + גחלים מרחפות
  const heroGlow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: tex(glowCanvas()), transparent: true, opacity: 0.5, depthWrite: false }));
  hero.add(heroGlow);
  const HEMB = 50, hembPos = new Float32Array(HEMB * 3), hembData = [];
  for (let i = 0; i < HEMB; i++) hembData.push({ x: rnd(-3.2, 3.2), z: rnd(-2.5, 1.5), t: R(), sp: rnd(0.04, 0.12), sw: R() * 6 });
  const hembGeo = new THREE.BufferGeometry(); hembGeo.setAttribute('position', new THREE.BufferAttribute(hembPos, 3));
  const hembMat = new THREE.PointsMaterial({ size: 0.05, map: tex(dotCanvas('rgba(255,215,150,1)', 'rgba(255,90,0,0)')), color: 0xd08040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  hero.add(new THREE.Points(hembGeo, hembMat));
  // תאורה של הפתיחה (רק באזור שלה) — רכה, לא מסנוורת
  const hKey = new THREE.PointLight(0xffecd4, 19, 14, 2); hKey.position.copy(HP).add(V(-2.2, 3.4, 2.6)); scene.add(hKey);
  const hRim = new THREE.PointLight(0xff7a30, 30, 12, 2); hRim.position.copy(HP).add(V(2.4, 0.6, -2.6)); scene.add(hRim);
  const hFill = new THREE.PointLight(0xffd2a0, 8, 12, 2); hFill.position.copy(HP).add(V(2.6, 1.2, 3.2)); scene.add(hFill);

  const VIEW_HERO = mkView(HP.clone().add(V(0, 1.1, 6.9)), HP.clone().add(V(0, 0.1, 0)), 1.9);
  let heroOn = true;
  function heroView() {
    camera.position.copy(VIEW_HERO.pos); controls.target.copy(VIEW_HERO.target); controls.update();
    scene.fog.near = 40; scene.fog.far = 90;
    heroGlow.position.set(0, 0.2, -2.4); heroGlow.lookAt(camera.position);
  }
  function updateHero(dt) {
    heroCut.tick(dt);
    const ea = hembGeo.attributes.position;
    for (let i = 0; i < HEMB; i++) {
      const e = hembData[i]; e.t += dt * e.sp; if (e.t > 1) { e.t = 0; e.x = rnd(-3.2, 3.2); }
      ea.setXYZ(i, e.x + Math.sin(e.t * 6 + e.sw) * 0.25, -1.6 + e.t * 4.2, e.z);
    }
    ea.needsUpdate = true;
  }
  canvasEl.addEventListener('pointerdown', (e) => {
    if (state !== 'hero') return;
    if (heroCut.down(e)) canvasEl.setPointerCapture?.(e.pointerId);
  });
  canvasEl.addEventListener('pointermove', (e) => { if (state === 'hero') heroCut.move(e); });
  const endDrag = () => { if (state === 'hero') heroCut.up(); };
  canvasEl.addEventListener('pointerup', endDrag); canvasEl.addEventListener('pointercancel', endDrag);
  canvasEl.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && state === 'hero') heroCut.move({ pointerType: 'none', clientX: -1e5, clientY: -1e5 }); });
  if (isTouch) canvasEl.style.touchAction = 'none';
  async function leaveHero() {
    // מעבר רך (פייד) ישר לשולחן
    dissolve(1.0);
    hero.visible = false; heroOn = false; heroCut.dispose();
    controls.enabled = true;
    if (isTouch) canvasEl.style.touchAction = 'pan-y';
    setView(VIEW_BUILD);
    doughBall.visible = true; doughBall.position.y = 2.4;
    state = 'dough';
    await wait(0.35);
  }
  hero.visible = true; doughBall.visible = false; controls.enabled = false;
  let state = 'hero';
  let spin = 0;

  function setView(v) {
    if (v === VIEW_BUILD || v === VIEW_BOX) viewNow = v;
    camera.position.copy(v.pos); controls.target.copy(v.target); controls.update();
    const far = v.target.x > 30; scene.fog.near = far ? 18 : 10.5; scene.fog.far = far ? 48 : 21;
  }
  function lookTween(from, to, sec, ease = easeInOut) {
    const p0 = from.pos.clone(), t0 = from.target.clone(), p1 = to.pos.clone(), t1 = to.target.clone();
    return tween(sec, (t) => { camera.position.lerpVectors(p0, p1, t); controls.target.lerpVectors(t0, t1, t); }, ease);
  }
  const curView = () => ({ pos: camera.position.clone(), target: controls.target.clone() });

  /* ---------- פתיחה ---------- */
  async function playIntro(onStep = () => {}) {
    if (state === 'hero') await leaveHero();
    if (state !== 'dough') return;
    state = 'intro';
    onStep('dough');
    await tween(0.65, (t) => { doughBall.position.y = lerp(2.4, 0.36, t * t); }, (t) => t);
    flourPuff(V(0, 0, 0), 60, 1.2);
    onStep('stretch');
    for (let k = 0; k < 2; k++) await tween(0.36, (t) => { const s = Math.sin(t * Math.PI); doughBall.scale.set(1 + 0.3 * s, 0.72 - 0.26 * s, 1 + 0.3 * s); doughBall.rotation.y += 0.05; });
    pizza.visible = true; pizza.scale.setScalar(0.001);
    const ud = pizza.userData; ud.body.setSauce(0); ud.cheese.visible = false;
    await tween(1.3, (t) => {
      doughBall.scale.set(1 + 1.6 * t, 0.72 * (1 - t) + 0.06, 1 + 1.6 * t);
      doughBall.position.y = lerp(0.36, 0.03, t); doughBall.rotation.y += 0.04;
      pizza.scale.setScalar(Math.max(0.001, easeOut(clamp01((t - 0.4) / 0.6))));
      if (t > 0.86) doughBall.visible = false;
    });
    doughBall.visible = false;
    flourPuff(V(0, 0, 0), 70, 2.2);
    onStep('sauce'); await spreadSauce();
    onStep('cheese'); ud.cheese.visible = true; addCheese(!FF);
    await wait(1.8);
    state = 'build'; FF = false; onStep('ready');
  }

  /* מצקת: נשפכת במרכז ומורחת בספירלה עם כיוון השעון עד הקצוות */
  async function spreadSauce() {
    const body = pizza.userData.body; body.setSauce(0);
    const center = pizza.position.clone();
    const inMat = ladle.userData.sauceIn.material;
    const tintLadle = () => inMat.color.set(LADLE[baseKind] ?? 0xc23716);   // הרוטב במצקת בצבע של הבסיס שנבחר
    tintLadle();
    ladle.visible = true; ladle.userData.sauceIn.scale.setScalar(1);
    ladle.position.set(center.x, 1.6, center.z); ladle.rotation.set(0, 0, 0);
    await tween(0.5, (t) => { ladle.position.y = lerp(1.6, 0.07, t); }, easeOut);
    const TURNS = 2.6, RMAX = 1.12;
    await tween(2.6, (t) => {
      const r = RMAX * Math.pow(t, 0.8), th = t * TURNS * Math.PI * 2;   // זווית עולה = עם כיוון השעון במבט מלמעלה
      ladle.position.set(center.x + Math.cos(th) * r, 0.07 + Math.sin(t * 40) * 0.006, center.z + Math.sin(th) * r);
      ladle.rotation.y = -th;
      body.setSauce(Math.min(1, r / RMAX + 0.12 * (1 - t)));
      ladle.userData.sauceIn.scale.setScalar(Math.max(0.05, 1 - t));
      tintLadle();
    }, (t) => t);
    body.setSauce(1);
    await tween(0.5, (t) => { ladle.position.y = lerp(0.07, 1.8, t); ladle.position.x += 0.04; }, easeIn);
    ladle.visible = false;
  }

  function fastForward() { if (state === 'intro' || state === 'oven') FF = true; }
  function skipIntro() {
    if (state !== 'dough') return;
    doughBall.visible = false; pizza.visible = true; pizza.scale.setScalar(1);
    pizza.userData.body.setSauce(1); pizza.userData.cheese.visible = true;
    addCheese(false); state = 'build';
  }
  // מחליף רוטב בלי הנפשה (לפיצה הבאה)
  function setSauceKind(kind) { baseKind = kind; pizza?.userData.body.setKind(kind); }
  async function setBase(kind) {
    if (kind === baseKind) return;
    baseKind = kind;
    if (state === 'hero' || state === 'dough' || state === 'intro') { pizza.userData.body.setKind(kind); return; }
    state = 'intro';
    const ud = pizza.userData;
    await tween(0.35, (t) => { ud.body.setSauce(1 - t); ud.cheese.scale.setScalar(Math.max(0.001, 1 - t)); });
    ud.cheese.clear(); ud.cheese.scale.setScalar(1);
    ud.body.setKind(kind);
    await spreadSauce();
    addCheese(true);
    await wait(1.2);
    state = 'build';
    if (pendingToppings) setToppings(pendingToppings);
  }

  function addTopping(id) {
    const ud = pizza.userData; if (ud.pieces[id]) return;
    const existing = [];
    Object.values(ud.pieces).forEach((arr) => arr.forEach((o) => existing.push({ x: o.position.x, z: o.position.z })));
    const pts = scatter(TOPPING_COUNT[id] || 10, 1.06, existing, 0.15);
    const arr = [];
    pts.forEach((pt, i) => {
      const o = makePiece(id); placePiece(pizza, o, pt.x, pt.z);
      ud.toppings.add(o); arr.push(o); drop(o, i * 35 + rnd(0, 50));
    });
    ud.pieces[id] = arr; contactsDirty = true;
  }
  function removeTopping(id) {
    const ud = pizza.userData, arr = ud.pieces[id]; if (!arr) return;
    delete ud.pieces[id]; contactsDirty = true;
    arr.forEach((o, i) => {
      for (let k = drops.length - 1; k >= 0; k--) if (drops[k].obj === o) drops.splice(k, 1);
      const y0 = o.position.y, s0 = o.scale.clone(), x0 = o.position.x, z0 = o.position.z;
      setTimeout(() => tween(0.35, (t) => {
        o.position.set(x0, y0 + Math.sin(t * Math.PI) * 0.35 + t * 0.15, z0);
        o.scale.copy(s0).multiplyScalar(Math.max(0.001, 1 - t)); o.rotation.x += 0.1;
      }, (t) => t).then(() => ud.toppings.remove(o)), i * 15);
    });
  }
  let pendingToppings = null;
  // עלי בזיליקום ומוצרלה בייבי — מונחים רק אחרי האפייה
  const POST = ['basil', 'babyMozz'];
  let postToppings = [];
  function setToppings(ids) {
    if (state !== 'build') { pendingToppings = ids; return; }
    pendingToppings = null;
    postToppings = ids.filter((id) => POST.includes(id)); ids = ids.filter((id) => !POST.includes(id));
    const cur = Object.keys(pizza.userData.pieces);
    cur.filter((id) => !ids.includes(id)).forEach(removeTopping);
    ids.filter((id) => !cur.includes(id)).forEach(addTopping);
  }

  /* ---------- שמן זית בסיבוב ---------- */
  async function pourOil() {
    const ud = pizza.userData;
    const MAXD = 150;
    const drip = new THREE.InstancedMesh(oilDropGeo, oilDropMat, MAXD); drip.count = 0; ud.oil.add(drip);
    const placeBottle = (x, y, z, th, tilt) => {
      const qz = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt);
      const qy = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -th);
      bottle.quaternion.copy(qy.multiply(qz)); bottle.position.set(x, y, z);
    };
    const H = 0.85, c = pizza.position, R0 = 1.0, R1 = 0.5;
    bottle.visible = true;
    await tween(0.45, (t) => placeBottle(c.x + lerp(2.6, R0, t), lerp(2.4, H, t), c.z, 0, lerp(0.4, 2.4, t)), easeOut);
    oilStream.visible = true;
    const TURNS = 1.25;
    let last = 0;
    await tween(1.8, (t) => {
      const r = lerp(R0, R1, t), th = t * TURNS * Math.PI * 2;
      const x = c.x + Math.cos(th) * r, z = c.z + Math.sin(th) * r;
      placeBottle(x, H, z, th, 2.4);
      const flow = Math.min(1, t * 8, (1 - t) * 8);
      const yTop = H - 0.02, yBot = c.y + TOP_Y;
      oilStream.position.set(x, (yTop + yBot) / 2, z); oilStream.scale.set(flow, yTop - yBot, flow);
      const n = Math.floor(t * MAXD);
      for (let i = last; i < n && i < MAXD; i++) {
        const tt = i / MAXD, rr = lerp(R0, R1, tt) + rnd(-0.03, 0.03), a = tt * TURNS * Math.PI * 2 + rnd(-0.03, 0.03);
        const local = pizza.worldToLocal(V(c.x + Math.cos(a) * rr, c.y, c.z + Math.sin(a) * rr)); local.y = ud.body.heightAt(local.x, local.z) + 0.003;
        _p.copy(local); _e.set(0, R() * 6, 0); _q.setFromEuler(_e); _s.set(rnd(0.5, 1.2), 0.1, rnd(0.4, 0.8));
        _m.compose(_p, _q, _s); drip.setMatrixAt(i, _m);
      }
      if (n > last) { drip.count = Math.min(n, MAXD); drip.instanceMatrix.needsUpdate = true; last = n; }
    }, (t) => t);
    oilStream.visible = false;
    await tween(0.4, (t) => placeBottle(c.x + lerp(R1, 2.8, t), lerp(H, 2.6, t), c.z, 0, lerp(2.4, 0.3, t)), easeIn);
    bottle.visible = false;
  }

  /* מרדה שנכנסת/יוצאת בהתפוגגות — בלי לעבור דרך המצלמה */
  async function peelIn(fromZ, toZ, sec = 0.35) {
    peel.visible = true; peelAlpha(0);
    await tween(sec, (t) => { peel.position.z = lerp(fromZ, toZ, t); peelAlpha(t); }, easeOut);
    peelAlpha(1);
  }
  async function peelOut(fromZ, toZ, sec = 0.35) {
    await tween(sec, (t) => { peel.position.z = lerp(fromZ, toZ, t); peelAlpha(1 - t); }, easeIn);
    peel.visible = false; peelAlpha(1);
  }

  /* ---------- אפייה: שמן, מרדה, טאבון, ואז לקופסת קרטון ---------- */
  async function bake(onStage = () => {}) {
    if (state !== 'build') return;
    state = 'oven'; controls.enabled = false; limits(false);
    while (!FF && (drops.length || (rain && !rain.done))) await wait(0.1);
    const homeRot = pizza.rotation.y;
    onStage('oil');
    // המצלמה יורדת לזווית צד בזמן השמן
    await Promise.all([lookTween(curView(), VIEW_OIL, 0.7), pourOil()]);
    onStage('peel');
    await tween(0.2, (t) => { pizza.position.y = 0.05 * t; });
    peel.rotation.y = 0; peel.position.set(0, 0.034, 2.2);
    await peelIn(2.2, 0.2, 0.45);
    onStage('in');
    const p0 = pizza.position.clone();
    await Promise.all([
      tween(0.55, (t) => { pizza.position.set(p0.x, p0.y + Math.sin(t * Math.PI) * 0.15, lerp(p0.z, -2.2, t)); peelUnder(); }, easeIn),
      lookTween(VIEW_OIL, VIEW_AWAY, 0.55, easeIn)
    ]);
    // מול הטאבון — מעבר רך
    dissolve(0.7);
    pizza.position.copy(PIZZA_MOUTH); peelUnder();
    setView(VIEW_OVEN_WIDE);
    await Promise.all([
      lookTween(VIEW_OVEN_WIDE, VIEW_OVEN_IN, 1.1),
      tween(1.0, (t) => { pizza.position.lerpVectors(PIZZA_MOUTH, PIZZA_IN, t); peelUnder(); }, easeInOut)
    ]);
    const pz = peel.position.z;
    peelOut(pz, pz + 1.2, 0.35);
    onStage('baking');
    // אפייה: המצלמה מתקרבת בקשת סביב הפתח
    const a0 = VIEW_OVEN_IN.pos, b0 = VIEW_OVEN_CLOSE.pos, ta = VIEW_OVEN_IN.target, tb = VIEW_OVEN_CLOSE.target;
    await tween(3, (t, raw) => {
      paintBake(raw);
      const e = easeInOut(raw);
      camera.position.lerpVectors(a0, b0, e); camera.position.x += Math.sin(raw * Math.PI) * 0.9;
      controls.target.lerpVectors(ta, tb, e);
      pizza.rotation.y = homeRot + easeInOut(clamp01((raw - 0.45) / 0.15)) * Math.PI * 0.5;
      onStage('bakeProgress', raw);
    }, (t) => t);
    onStage('out');
    await peelIn(PIZZA_IN.z + 1.4, PIZZA_IN.z + 0.2, 0.3);
    // יוצאת מהטאבון — המצלמה מתרחקת יחד איתה
    await Promise.all([
      lookTween(curView(), VIEW_OVEN_OUT, 1.5),
      tween(1.4, (t) => { pizza.position.lerpVectors(PIZZA_IN, PIZZA_OUT, t); pizza.position.y = PIZZA_IN.y + (PIZZA_OUT.y - PIZZA_IN.y) * Math.max(0, t * 1.5 - 0.5); peelUnder(); }, easeInOut)
    ]);
    // לקופסת הקרטון — מעבר רך, והפיצה נוחתת בעדינות בתוך הקופסה
    dissolve(0.8);
    peel.visible = false; limits(true);
    pizzaBox.visible = true; pizzaBox.position.set(0, 0, 0); pizzaBox.userData.lid.rotation.x = -1.85;
    pizza.position.set(0, 0.75, 0.35);
    setView(VIEW_BOX_FAR);
    await Promise.all([
      lookTween(VIEW_BOX_FAR, VIEW_BOX, 1.4),
      tween(1.1, (t) => {
        pizza.position.set(0, lerp(0.75, BOX_FLOOR, t) + Math.sin(t * Math.PI) * 0.08, lerp(0.35, 0, t));
        pizza.rotation.x = Math.sin(t * Math.PI) * 0.06;
      }, easeInOut)
    ]);
    pizza.rotation.x = 0;
    viewNow = VIEW_BOX;
    steam();
    if (postToppings.length) {
      onStage('garnish');
      postToppings.forEach(addTopping); postToppings = [];
      await wait(FF ? 0.6 : 1.6);
      while (drops.length) await wait(0.1);
    }
    await slicePizza();
    onStage('sliced');                 // רגע טוב לתמונה של הפיצה עצמה (לסל)
    await closeBox();
    controls.enabled = true; FF = false;
    state = 'baked'; onStage('done');
  }

  /* ---------- חיתוך הפיצה במגש למשולשים ---------- */
  const TAU2 = Math.PI * 2;
  const inSpanA = (a, a0, sp) => ((a - a0) % TAU2 + TAU2) % TAU2 <= sp + 1e-6;
  // כל קו חיתוך עובר במרכז; הפיצה נחתכת לפי הקווים, וכל קו נפתח (open 0→1) ברגע שהגלגלת עוברת
  const SLICE_G = 0.022;
  function sliceAt(P, lines) {
    const ud = P.userData;
    if (!ud.sliceSrc) ud.sliceSrc = P.children.filter((c) => !c.userData.isCutter);
    const src = ud.sliceSrc, old = ud.slices || [];
    src.forEach((k) => { k.visible = false; });
    ud.lines = lines;
    const rays = lines.flatMap((l) => [l.a, l.a + Math.PI]).map((a) => ((a % TAU2) + TAU2) % TAU2).sort((x, y) => x - y);
    const spans = rays.map((a, i) => [a, i === rays.length - 1 ? rays[0] + TAU2 - a : rays[i + 1] - a]);
    ud.slices = spans.map(([a0, span]) => {
      const g = new THREE.Group(); P.add(g);
      const planesL = [new THREE.Plane(V(-Math.sin(a0), 0, Math.cos(a0)), 0), new THREE.Plane(V(Math.sin(a0 + span), 0, -Math.cos(a0 + span)), 0)];
      const planesW = planesL.map((q) => q.clone());
      const mats = new Map();
      const clip = (m) => { if (!mats.has(m)) { const c = m.clone(); c.clippingPlanes = planesW; c.side = THREE.DoubleSide; mats.set(m, c); } return mats.get(m); };
      const near = (x, z) => {                         // תוספת שנוגעת במשולש הזה (גם אם רק חלק ממנה)
        if (inSpanA((Math.atan2(z, x) + TAU2) % TAU2, a0, span)) return true;
        return [a0, a0 + span].some((e) => x * Math.cos(e) + z * Math.sin(e) > -0.2 && Math.abs(-x * Math.sin(e) + z * Math.cos(e)) < 0.16);
      };
      for (const k of src) {
        const c = k.clone(); c.visible = true; g.add(c);
        if (k === ud.body.mesh) c.geometry = k.userData.wedgeGeo(a0, span);
        if (k === ud.toppings) c.children.slice().forEach((pc) => { if (!near(pc.position.x, pc.position.z)) c.remove(pc); });
        c.traverse((o) => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(clip) : clip(o.material); });
      }
      for (const e of [a0, a0 + span]) g.add(ud.body.cutFace(e));
      const mid = a0 + span / 2;
      return { g, a0, span, planesL, planesW, mats: [...mats.values()], mx: Math.cos(mid), mz: Math.sin(mid) };
    });
    old.forEach((w) => { P.remove(w.g); w.mats.forEach((m) => m.dispose()); });
    updateSlices(P);
  }
  function updateSlices(P) {
    const ud = P.userData, sl = ud.slices; if (!sl) return;
    for (const w of sl) {
      let x = 0, z = 0;
      for (const l of ud.lines) {                      // כל חצי מתרחק מהקו שלו
        const nx = -Math.sin(l.a), nz = Math.cos(l.a), sg = Math.sign(nx * w.mx + nz * w.mz) || 1;
        x += nx * sg * SLICE_G * l.o; z += nz * sg * SLICE_G * l.o;
      }
      w.g.position.set(x, 0, z);
    }
    P.updateWorldMatrix(true, true);
    for (const w of sl) w.planesL.forEach((q, i) => w.planesW[i].copy(q).applyMatrix4(w.g.matrixWorld));
  }
  async function slicePizza() {
    const P = pizza, RZ = 1.36, WRb = 0.3;
    renderer.localClippingEnabled = true;
    // קו אופקי ושני אלכסונים → 6 משולשים (זוויות בעולם, מומרות למערכת של הפיצה)
    const worldA = [0, Math.PI / 3, -Math.PI / 3].map((a) => a + P.rotation.y);
    const lines = [];
    if (FF) { worldA.forEach((a) => lines.push({ a, o: 1 })); sliceAt(P, lines); return; }
    const { g: cut, spin } = makeCutter(WRb); cut.userData.isCutter = true; P.add(cut);
    const st = { pos: V(0, 0, 0), lift: 0.7, head: 0, roll: 0 };
    const place = () => { cut.position.set(st.pos.x, 0.04 + st.lift, st.pos.z); cut.rotation.set(st.lift * 0.3, st.head, 0, 'YXZ'); spin.rotation.x = st.roll; };
    const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    let curA = worldA[0] + Math.PI, first = true;      // מתחילים מהקצה השמאלי
    for (const a of worldA) {
      // מתחילים מהקצה הקרוב למקום שבו הגלגלת נמצאת
      const s0 = Math.abs(ang(a - curA)) < Math.abs(ang(a + Math.PI - curA)) ? a : a + Math.PI;
      const S = V(Math.cos(s0) * RZ * 1.08, 0, Math.sin(s0) * RZ * 1.08), E = S.clone().negate();
      const head = Math.atan2(E.x - S.x, E.z - S.z);
      if (first) { st.pos.copy(S); st.head = head; place(); await tween(0.18, (t) => { st.lift = lerp(0.7, 0, t); place(); }, easeOut); first = false; }
      else {
        const f0 = st.pos.clone(), h0 = st.head, dh = ang(head - h0);
        await tween(0.12, (t) => { st.pos.lerpVectors(f0, S, t); st.head = h0 + dh * t; st.lift = Math.sin(t * Math.PI) * 0.12; place(); }, easeInOut);
      }
      const line = { a, o: 0 }; lines.push(line); sliceAt(P, lines);
      let last = 0;
      await tween(0.3, (t) => {
        st.pos.lerpVectors(S, E, t); st.roll += (t - last) * RZ * 2.16 / WRb; last = t; place();
        line.o = clamp01(t * 1.15);                    // החלק שמאחורי הגלגלת נפתח מיד
      }, (t) => t);
      line.o = 1; curA = s0 + Math.PI;
    }
    const f0 = st.pos.clone(), out = st.pos.clone().multiplyScalar(1.9);
    await tween(0.2, (t) => { st.pos.lerpVectors(f0, out, t); st.lift = lerp(0, 1.2, t); place(); }, easeIn);
    P.remove(cut);
  }

  // המכסה נסגר; אם כבר יש מגשים מוכנים — המגש החדש עולה על הערימה
  const stackView = (h) => mkView(V(1.0, 4.3 + h * 0.8, 8.4 + h * 1.0), V(0, 0.25 + h * 0.5, 0.1));
  async function closeBox() {
    const box = pizzaBox, lid = box.userData.lid;
    box.attach(pizza);
    labelBox(box, boxName);
    const v0 = curView(), v1 = stackView(0);
    await Promise.all([
      FF ? null : lookTween(v0, v1, 0.9),
      tween(FF ? 0.01 : 0.7, (t) => { lid.rotation.x = lerp(-1.85, 0, t); }, (t) => { const e = easeInOut(t); return e + Math.sin(t * Math.PI) * 0.04 * (1 - t); })
    ]);
    lid.rotation.x = 0;
    let view = v1;
    syncPile(Math.min(MAX_PILE, Math.max(1, stack.pizzas)) - 1);
    if (pile.length) {
      const n = pile.length, top = n * BOX_H;
      pile.forEach((b, i) => { b.visible = true; b.position.set(-7, i * BOX_H, 0); labelBox(b, boxName || b.userData.label); });
      view = stackView(top + BOX_H);
      const pv = curView();
      await Promise.all([
        FF ? null : lookTween(pv, view, 1.2),
        tween(FF ? 0.01 : 0.5, (t) => { box.position.y = lerp(0, top + 0.35, t); }, easeOut),
        tween(FF ? 0.01 : 0.8, (t) => { pile.forEach((b) => { b.position.x = lerp(-7, 0, t); }); }, easeInOut),
      ]);
      await tween(FF ? 0.01 : 0.35, (t) => { box.position.y = lerp(top + 0.35, top, t) + Math.sin(t * Math.PI) * 0.02; }, easeIn);
      box.position.y = top;
    }
    if (!FF) setView(view); else { camera.position.copy(view.pos); controls.target.copy(view.target); controls.update(); }
    viewNow = view;
    stackReady = true;
    await layoutStack(!FF);
  }

  /* ---------- ערימה שמשקפת את הסל: מגשים למטה, קופסאות פסטה מעליהם ---------- */
  const MAX_PILE = 8, MAX_PASTA = 8;
  const stack = { pizzas: 0, pastas: [], make: null, boxH: 0.75, r: 0.905 };
  let stackReady = false, stackBusy = null;
  const pastaG = new THREE.Group(); scene.add(pastaG);
  function syncPile(want) {
    while (pile.length > want) scene.remove(pile.pop());
    while (pile.length < want) { const b = makeBox(); b.userData.lid.rotation.x = 0; pile.push(b); }
    pile.forEach((b, i) => { b.visible = true; b.position.set(0, i * BOX_H, 0); labelBox(b, boxName); });
  }
  // מקומות לקופסאות פסטה על המגש העליון: עד 4 בשכבה (2×2), ואז שכבה נוספת
  const PASTA_SCALE = 0.85, PSLOT = { 1: [[0, 0]], 2: [[-0.85, 0], [0.85, 0]], 3: [[-0.85, 0.5], [0.85, 0.5], [0, -0.75]], 4: [[-0.85, 0.82], [0.85, 0.82], [-0.85, -0.82], [0.85, -0.82]] };
  async function layoutStack(animate) {
    if (!stackReady) return;
    const n = Math.min(MAX_PILE, stack.pizzas);
    syncPile(Math.max(0, n - 1));
    pizzaBox.visible = n > 0;
    if (n > 0) { pizzaBox.position.set(0, (n - 1) * BOX_H, 0); labelBox(pizzaBox, boxName); }
    const base = n * BOX_H;
    // קופסאות פסטה: משתמשים מחדש באלה שכבר יש לפי סוג הרוטב
    const keys = stack.make ? stack.pastas.slice(0, MAX_PASTA) : [];
    const old = [...pastaG.children], fresh = [];
    const kids = keys.map((k) => {
      const i = old.findIndex((o) => o.userData.k === k);
      if (i >= 0) return old.splice(i, 1)[0];
      const o = stack.make(k, renderer); o.userData.k = k; o.scale.setScalar(PASTA_SCALE); pastaG.add(o); fresh.push(o); return o;
    });
    old.forEach((o) => pastaG.remove(o));
    const H = stack.boxH * PASTA_SCALE;
    kids.forEach((o, i) => {
      const layer = Math.floor(i / 4), inLayer = Math.min(4, keys.length - layer * 4), [x, z] = PSLOT[inLayer][i % 4];
      o.userData.to = V(x, base + layer * H, z);
      if (!fresh.includes(o) || !animate) o.position.copy(o.userData.to);
      else o.position.set(x, o.userData.to.y + 2.5, z);
    });
    const top = base + (kids.length ? Math.ceil(kids.length / 4) * H : 0);
    const view = stackView(Math.max(0, top - BOX_H));
    if (animate) {
      await Promise.all([
        lookTween(curView(), view, 0.7),
        ...fresh.map((o, j) => tween(0.55, (t) => { o.position.y = lerp(o.userData.to.y + 2.5, o.userData.to.y, t) + (t > 0.85 ? Math.sin((t - 0.85) / 0.15 * Math.PI) * 0.03 : 0); }, easeIn))
      ]);
    } else setView(view);
    viewNow = view;
  }
  // נקרא מהאתר בכל שינוי בסל
  function setStack(pizzas, pastas, make, dims) {
    stack.pizzas = pizzas; stack.pastas = pastas || []; if (make) stack.make = make; if (dims) { stack.boxH = dims.h; stack.r = dims.r; }
    if (!stackReady || state !== 'baked') return;
    stackBusy = (stackBusy || Promise.resolve()).then(() => layoutStack(true));
  }
  function setBoxName(name) {
    boxName = (name || '').trim();
    pile.forEach((b) => labelBox(b, boxName));
    if (pizzaBox.visible && pizzaBox.userData.lid.rotation.x === 0) labelBox(pizzaBox, boxName);
  }

  function snapshot(size = 320) {
    if (!pizza) return null;
    const p = pizza.getWorldPosition(V()), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200), d = 6.7;       // מבט מלמעלה, ממלא את העיגול שבסל
    cam.position.set(p.x, p.y + d * Math.cos(0.25), p.z + d * Math.sin(0.25)); cam.lookAt(p);
    renderer.setSize(size, size, false); renderer.render(scene, cam);
    const c = cnv(size, size), src = renderer.domElement; c.getContext('2d').drawImage(src, 0, 0, src.width, src.height, 0, 0, size, size);
    resize(); renderer.render(scene, camera);
    return c.toDataURL('image/jpeg', 0.85);
  }

  // צילום מלמעלה של הפיצה (לתמונות של הפיצות המיוחדות) — אפויה, עם התוספות שאחרי האפייה
  async function portrait(size = 480, fit = 0.8, keep = false) {
    if (state !== 'build') return null;
    paintBake(1);
    const post = postToppings; post.forEach(addTopping);
    await wait(2.2);
    for (const d of drops.splice(0)) { d.obj.visible = true; d.obj.position.copy(d.rest); d.obj.quaternion.copy(d.restQ); d.obj.scale.copy(d.baseScale); d.obj.userData.k = 1; } contacts();   // מה שעוד נופל — נוחת מיד
    const p = pizza.getWorldPosition(V());
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    const d = 1.58 * fit / Math.tan((14 * Math.PI) / 180);
    cam.position.set(p.x, p.y + d * Math.cos(0.22), p.z + d * Math.sin(0.22)); cam.lookAt(p);
    renderer.setSize(size, size, false); renderer.render(scene, cam);
    const c = cnv(size, size); { const src = renderer.domElement, cx = c.getContext('2d'); cx.drawImage(src, 0, 0, src.width, src.height, 0, 0, size, size); }
    resize(); if (!keep) { paintBake(0); post.forEach(removeTopping); }
    return c.toDataURL('image/webp', 0.86);
  }

  async function newPizza() {
    const old = pizza; state = 'intro';
    const bx = pizzaBox.visible;
    stackReady = false;
    const movers = bx ? [pizzaBox, ...pile, pastaG] : [old, pastaG];
    await Promise.all([
      lookTween(curView(), VIEW_BUILD, 0.8),
      tween(0.8, (t) => { movers.forEach((m) => { m.position.x = lerp(0, -7, t); }); }, easeIn)
    ]);
    viewNow = VIEW_BUILD;
    if (bx) {
      pizzaBox.remove(old); pile.push(pizzaBox);          // המגש הסגור נשמר לערימה
      pile.forEach((b) => { b.visible = false; });
      pizzaBox = makeBox();
    } else scene.remove(old);
    old.userData.body.dispose();
    pastaG.clear(); pastaG.position.x = 0;
    pizza = buildPizza(); paintBake(0);
    pizza.position.x = 6; scene.add(pizza);
    pizza.userData.body.setSauce(0);
    await tween(0.7, (t) => { pizza.position.x = lerp(6, 0, t); }, easeOut);
    flourPuff(V(0, 0, 0), 50, 2);
    await spreadSauce(); addCheese(!FF);
    await wait(1.0); state = 'build';
    if (pendingToppings) setToppings(pendingToppings);
  }

  /* ---------- לולאה ---------- */
  const clock = new THREE.Clock();
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvasEl);
  function resize() {
    const w = canvasEl.clientWidth, h = canvasEl.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    distK = Math.min(2.1, Math.max(1, 1.1 / camera.aspect));
    camera.updateProjectionMatrix();
    if (state === 'hero') heroView(); else if (state !== 'oven') setView(viewNow);
  }
  new ResizeObserver(resize).observe(canvasEl); resize();

  const tmp = new THREE.Vector3(), fp = new THREE.Vector3();
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    now += dt;
    if (!visible) return;
    updateTweens(); updateDrops();
    if (heroOn) updateHero(dt);
    if (pizza.userData.slices) updateSlices(pizza);
    if (rain && !rain.done) writeRain(now - rain.start);
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i], age = now - p.born, a = p.pts.geometry.attributes.position;
      for (let k = 0; k < p.vel.length; k++) {
        const v = p.vel[k]; v.y -= dt * 1.0; v.multiplyScalar(1 - dt * 1.8);
        a.setXYZ(k, a.getX(k) + v.x * dt, Math.max(0.01, a.getY(k) + v.y * dt), a.getZ(k) + v.z * dt);
      }
      a.needsUpdate = true; p.pts.material.opacity = 0.6 * (1 - age / p.life);
      if (age > p.life) { scene.remove(p.pts); p.pts.geometry.dispose(); p.pts.material.dispose(); puffs.splice(i, 1); }
    }
    for (let i = steams.length - 1; i >= 0; i--) {
      const st = steams[i], age = now - st.born; if (age < 0) continue;
      const f = age / st.life;
      st.s.position.y = 0.2 + f * 1.6; st.s.position.x = st.sx + Math.sin(age * 2 + st.sw) * 0.12;
      st.s.scale.setScalar(0.4 + f * 1.2); st.s.material.opacity = Math.sin(Math.PI * f) * 0.35;
      if (f >= 1) { scene.remove(st.s); st.s.material.dispose(); steams.splice(i, 1); }
    }
    if (controls.target.x > 30) {
      const ea = embGeo.attributes.position;
      for (let i = 0; i < EMB; i++) {
        const e = embData[i]; e.t += dt * e.sp; if (e.t > 1) { e.t = 0; e.x = rnd(-1.8, 1.8); }
        ea.setXYZ(i, e.x + Math.sin(e.t * 5 + e.sw) * 0.2, 0.15 + e.t * 3.6, e.z + e.t * 1.2);
      }
      ea.needsUpdate = true;
      camera.getWorldPosition(tmp);
      flames.forEach((f) => { f.material.uniforms.uTime.value = now; f.getWorldPosition(fp); f.lookAt(tmp.x, fp.y, tmp.z); });
      const fl = 0.8 + 0.2 * Math.sin(now * 11) * Math.sin(now * 6.7) + 0.1 * Math.sin(now * 23);
      fireLight.intensity = 80 * fl; mouthGlow.intensity = 14 * fl;
    }
    if (state === 'build' || state === 'dough') {
      spin += dt * 0.08 * SPEED;
      if (pizza) pizza.rotation.y = spin;
    }
    glow.intensity = 12 * (0.85 + 0.1 * Math.sin(now * 3.1) + 0.05 * Math.sin(now * 11.3));
    controls.update();
    renderer.render(scene, camera);
  }
  loop();

  return {
    playIntro, skipIntro, fastForward, setBase, setToppings, bake, newPizza, snapshot, portrait, setBoxName, setStack, setSauceKind,
    get state() { return state; },
    _bake: (t) => paintBake(t),
    get _dbg() { return { pieces: pizza && Object.fromEntries(Object.entries(pizza.userData.pieces).map(([k, v]) => [k, v.length])), post: postToppings, pending: pendingToppings, drops: drops.length }; }
  };
}

/* עזרים משותפים לסקיצות (למשל סקיצת הפסטה) */
export const sceneKit = { tex, std, cnv, spot, speckle, noiseCanvas, fbm };
