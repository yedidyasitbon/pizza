/* =========================================================
   לחם שום: כיכר עם שני חתכים, שמן זית, שום קלוי ועשבי תיבול —
   הנפשת הכנה (שמן ← שום ← טאבון) ואז סיבוב חופשי במגע
   ========================================================= */
import * as THREE from 'three';
import { V, lerp, clamp01, smooth, fbm, cnv, param, rng, setupRenderer, studioEnv } from './kit3d.js?v=77';
import { mat, makeTable, makeBottle } from './props3d.js?v=77';

const AX = 1.2, AZ = 0.5, H = 0.27, Y0 = 0.17, TAU = Math.PI * 2;
const CUTS = [[-0.55, 0.06], [0.5, -0.09]], CA = Math.cos(0.2), SA = Math.sin(0.2);      // תואם לטקסטורה garlic ב־props3d
const sup = (x, z) => Math.pow(Math.pow(Math.abs(x) / AX, 5) + Math.pow(Math.abs(z) / AZ, 5), 0.2);
function relief(x, z) {                                     // תבליט: גלי תפיחה, חתכים פתוחים עם "אוזן"
  let y = (fbm(x * 1.7 + 5, 1, z * 2.4) - 0.5) * 0.12 + (fbm(x * 6, 3, z * 6) - 0.5) * 0.028;
  for (const [cx, cz] of CUTS) {
    const ox = x - cx, oy = -(z - cz), l = ox * CA + oy * SA, d = -ox * SA + oy * CA, t = l / 0.43; if (Math.abs(t) >= 1.1) continue;
    const w = 0.088 * Math.sqrt(Math.max(0, 1 - t * t)), f = smooth(1.1, 0.85, Math.abs(t));
    y -= 0.04 * smooth(w + 0.01, w * 0.5, Math.abs(d) + (fbm(x * 11, 5, z * 11) - 0.5) * 0.035) * f * (0.25 + 1.6 * fbm(x * 15, 2, z * 30));
    y += 0.034 * Math.exp(-(((d - w - 0.022) / 0.026) ** 2)) * f + 0.018 * Math.exp(-(((d + w + 0.024) / 0.03) ** 2)) * f;
  }
  return y;
}
function topY(x, z) { const sn = Math.pow(Math.min(1, sup(x, z)), 1 / 0.42), c = Math.sqrt(Math.max(0, 1 - sn * sn)); return Y0 + H * Math.pow(c, 0.72) + relief(x, z) * smooth(0, 0.45, c); }
/* אורך הקשת של החתך — כדי שהטקסטורה לא תימרח על הדפנות */
const ARC = (() => { const a = [0]; let py = 0, L = 0; const f = (v) => H * Math.pow(Math.sqrt(Math.max(0, 1 - Math.pow(v, 2 / 0.42))), 0.72); py = f(0); for (let i = 1; i <= 2000; i++) { const y = f(i / 2000); L += Math.hypot(AZ / 2000, y - py); py = y; a.push(L - AZ * i / 2000); } return (v) => a[Math.round(clamp01(v) * 2000)]; })();
function loafGeo() {
  return param(380, 150, (u, w) => {
    const a = u * TAU, dx = Math.cos(a) * AX, dz = Math.sin(a) * AZ, e = 1 / sup(dx, dz);
    if (w < 0.74) { const s = w / 0.74, v = 1 - Math.pow(1 - s, 2.6), x = dx * e * v, z = dz * e * v; const k = 1 + ARC(v) / (Math.hypot(dx, dz) * e * Math.max(v, 0.1)); return { p: [x, topY(x, z), z], t: [0.5 + x * k / 3.4, 0.5 - z * k / 2.1] }; }
    const s = (w - 0.74) / 0.26, bot = s > 0.78, wob = 1 + (fbm(Math.cos(a) * 2 + 4, 2, Math.sin(a) * 2) - 0.5) * 0.03, q = Math.min(1, s / 0.78);           // דופן ותחתית
    const y = bot ? 0.002 : Y0 * Math.pow(1 - q, 0.8) + 0.002, ins = 1 - 0.06 * q * q * q, r = (bot ? ins * (1 - (s - 0.78) / 0.22) : ins) * lerp(1, wob, smooth(0, 0.3, q)), ex = ARC(1) + (1 - Math.pow(1 - q, 0.8)) * Y0, L = Math.hypot(dx, dz) * e;
    const x = dx * e * r, z = dz * e * r, sh = 1 - 0.4 * smooth(0.7, 1, q); return { p: [x, y, z], c: [sh, sh * 0.95, sh * 0.88], t: [0.5 + dx * e * (1 + ex / L) / 3.4, 0.5 - dz * e * (1 + ex / L) / 2.1] };
  }, { wrap: true });
}
/* שבב שום קצוץ: גוש זוויתי עם פאות חתוכות */
const chunk = (seed) => {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position, cuts = [...Array(7)].map(() => [V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.42 + r() * 0.35]), v = V(), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const k = v.dot(n); if (k > d) v.addScaledVector(n, d - k); } v.multiply(V(1.25, 0.8, 0.95)); p.setXYZ(i, v.x, v.y, v.z); }
  for (let i = 0; i < p.count; i += 3) { const k = 0.7 + r() * 0.3; c.fill(k, i * 3, i * 3 + 9); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
};

/* הכיכר עם כל מה שעליה. set({oil, garlic, herbs, bake}) — כולם 0..1 */
export function makeBread(renderer) {
  const g = new THREE.Group(), U = { uBk: { value: 1 }, uOil: { value: 1 } }, r = rng(77);
  const m = mat(renderer, 'garlic', { vertexColors: true, roughness: 0.66, bump: 3.2, envMapIntensity: 1.25 }), base = m.onBeforeCompile;
  m.onBeforeCompile = (q) => {
    base(q); Object.assign(q.uniforms, U);
    q.fragmentShader = 'uniform float uBk, uOil; float gOil;\n' + q.fragmentShader.replace('diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb, vec3(2.2));', `
      vec3 bc = pow(texture2D(map, vMapUv).rgb, vec3(2.2)); float gl = dot(bc, vec3(.3, .6, .1));
      vec3 pale = vec3(.86, .69, .43) * (.72 + .42 * gl); bc = mix(pale, bc, smoothstep(0., 1., uBk + (gl - .4) * -.5 * uBk * (1. - uBk) * 4.));
      float on = texture2D(bumpMap, vMapUv * .33 + .21).r * .6 + texture2D(bumpMap, vMapUv * .9 + .4).r * .5;
      gOil = smoothstep(.33, .46, on) * smoothstep(-.05, .06, uOil * 1.15 - vMapUv.x) * smoothstep(.47, .3, abs(vMapUv.y - .5) * 1.9);
      diffuseColor.rgb *= mix(bc, bc * vec3(.97, .8, .42), gOil * .85);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .13, gOil);');
  };
  m.customProgramCacheKey = () => 'garlicLoaf';
  const loaf = new THREE.Mesh(loafGeo(), m); loaf.castShadow = loaf.receiveShadow = true; g.add(loaf);

  /* שום קצוץ: צברים סביב החתכים ופיזור על כל הגב */
  const spots = [], gm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const cl = []; for (let i = 0; i < 26; i++) cl.push([(r() * 2 - 1) * 1.0, (r() * 2 - 1) * 0.34]); cl.push([0, 0], [0.05, 0.1], [-0.1, -0.04], [0.12, -0.05]);
  for (let i = 0; i < 560; i++) { const c = cl[(r() * cl.length) | 0], f = r() < 0.8, x = f ? c[0] + (r() + r() - 1) * 0.12 : (r() * 2 - 1) * 1.08, z = f ? c[1] + (r() + r() - 1) * 0.09 : (r() * 2 - 1) * 0.42; if (sup(x, z) < 0.93) spots.push({ x, z, s: 0.01 + r() ** 2 * 0.019, d: r(), tone: r(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 1.2, r() * 6, (r() - 0.5) * 1.2)) }); }
  const geos = [chunk(3), chunk(11), chunk(27)], bits = geos.map((geo, k) => { const l = spots.filter((_, i) => i % 3 === k), im = new THREE.InstancedMesh(geo, gm, l.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.l = l; g.add(im); return im; });
  const RAW = new THREE.Color('#f3e6bf'), GOLD = new THREE.Color('#d99a3c'), DARK = new THREE.Color('#8a4414'), PALE = new THREE.Color('#f0d28c');
  /* עשבי תיבול */
  const hl = []; while (hl.length < 95) { const x = (r() * 2 - 1) * 1.1, z = (r() * 2 - 1) * 0.44; if (sup(x, z) < 0.92) hl.push({ x, z, s: 0.012 + r() * 0.014, d: r(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9)) }); }
  const leaf = param(8, 4, (u, v) => { const a = u * TAU; return { p: [Math.cos(a) * v * 1.25, 0.25 * v * v * Math.cos(a * 2), Math.sin(a) * v * 0.55 * (1 + 0.3 * Math.sin(a * 3))] }; }, { wrap: true, flip: true });
  const herbs = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: 0x3f5f1d, roughness: 0.6, side: THREE.DoubleSide }), hl.length); herbs.castShadow = true; herbs.frustumCulled = false; g.add(herbs);

  const o = new THREE.Object3D(), qq = new THREE.Quaternion(), ax = V(0.6, 0.5, 0.62).normalize(), col = new THREE.Color(); let was = [-1, -1, -1];
  const fall = (im, i, p, t, lift) => {                     // נפילה עם סיבוב, ונחיתה על פני הלחם
    const k = clamp01(t * 1.75 - p.d * 0.75), f = 1 - k * k; o.position.set(p.x, topY(p.x, p.z) + lift * p.s + f * 1.9, p.z); o.quaternion.copy(p.q).multiply(qq.setFromAxisAngle(ax, f * 7)); o.scale.setScalar(k > 0 ? p.s : 0.00001); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  };
  g.userData.set = ({ oil = 1, garlic = 1, herbs: he = 1, bake = 1 } = {}) => {
    U.uOil.value = oil; U.uBk.value = bake; m.bumpScale = lerp(1.6, 3.2, bake); loaf.scale.set(1, lerp(0.86, 1, smooth(0, 0.6, bake)), 1); const sy = loaf.scale.y;
    if (garlic !== was[0] || bake !== was[2]) bits.forEach((im) => { im.userData.l.forEach((p, i) => { fall(im, i, p, garlic, 0.35); col.copy(p.tone < 0.45 ? DARK : p.tone < 0.82 ? GOLD : PALE); if (p.tone < 0.82) col.lerp(p.tone < 0.45 ? GOLD : DARK, (p.d * 7) % 1 * 0.5); im.setColorAt(i, col.lerp(RAW, 1 - smooth(0.1, 1, bake))); }); im.scale.y = sy; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; });
    if (he !== was[1] || bake !== was[2]) { hl.forEach((p, i) => fall(herbs, i, p, he, 0.25)); herbs.scale.y = sy; herbs.instanceMatrix.needsUpdate = true; herbs.material.color.set('#55802a').lerp(new THREE.Color('#39501c'), bake); }
    was = [garlic, he, bake];
  };
  g.userData.set(); return g;
}

/* קרש הגשה מעץ */
export function makeBoard(renderer) {
  const s = new THREE.Shape(), w = 1.72, h = 0.98, q = 0.2; s.moveTo(-w + q, -h); s.lineTo(w - q, -h); s.quadraticCurveTo(w, -h, w, -h + q); s.lineTo(w, h - q); s.quadraticCurveTo(w, h, w - q, h); s.lineTo(-w + q, h); s.quadraticCurveTo(-w, h, -w, h - q); s.lineTo(-w, -h + q); s.quadraticCurveTo(-w, -h, -w + q, -h);
  const hole = new THREE.Path(); hole.absarc(w - 0.2, 0, 0.075, 0, TAU, true); s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 20 }), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.6 + 0.5, (p.getY(i) + p.getZ(i)) / 1.1);
  const b = new THREE.Mesh(geo, mat(renderer, 'wood', { color: 0xffffff, roughness: 0.6, bump: 0.9, envMapIntensity: 0.7 })); b.material.color.setRGB(1.2, 1.42, 1.65); b.rotation.x = -Math.PI / 2; b.position.y = 0.025; b.castShadow = b.receiveShadow = true;
  const g = new THREE.Group(); g.add(b); return g;
}
const BY = 0.12;                                             // גובה פני הקרש
function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x5a3418, 0.35));
  const key = new THREE.DirectionalLight(0xffeedb, 1.9); key.position.set(-3.6, 4.2, -1.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4; scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd2a0, 0.7); rim.position.set(3, 2.2, -3.5); scene.add(rim); return key;
}

/* ---------- החלון ---------- */
const T = { oil: [0.5, 2.7], garlic: [2.6, 4.4], herbs: [3.7, 5.0], bake: [5.1, 7.6], end: 7.9 };
export function createBreadSketch(canvas, onStep = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); setupRenderer(renderer, 1);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 7, 14); scene.environment = studioEnv(renderer); const key = lights(scene);
  scene.add(makeTable(renderer, 20));
  const turn = new THREE.Group(); scene.add(turn); turn.add(makeBoard(renderer));
  const bread = makeBread(renderer); bread.position.y = BY; turn.add(bread);
  const bottle = makeBottle(renderer); bottle.scale.setScalar(1.15); turn.add(bottle);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.016, 1, 12, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xd2ae28, roughness: 0.04, transparent: true, opacity: 0.82, clearcoat: 1, emissive: 0x3a2a00 })); stream.geometry.translate(0, -0.5, 0); turn.add(stream);
  const fire = new THREE.PointLight(0xff9a50, 0, 0, 2); fire.position.set(1.6, 1.3, -1.7); scene.add(fire);
  /* אדים */
  const sc = cnv(128, 128), sx = sc.getContext('2d'), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,240,.5)'); gr.addColorStop(1, 'rgba(255,250,240,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const st = new THREE.CanvasTexture(sc), steam = [...Array(9)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { p: i / 9, x: (i * 0.618 % 1 - 0.5) * 1.7 }; scene.add(s); return s; });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); const k = w / h < 1 ? 1 + (1 - w / h) * 1.2 : 1; camera.position.set(0, 4.3 * k, 4.7 * k); camera.lookAt(0, 0.12, 0.05);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const seg = (t, [a, b]) => clamp01((t - a) / (b - a)), AUTO = 0.3; let t = 0, step = '', last = performance.now(), spin = 0, drag = null, steamK = 0;
  const say = (s) => { if (s !== step) { step = s; onStep(s); } };
  function frame(dt) {
    t += dt; const o = seg(t, T.oil), inn = smooth(0, 0.18, o), out = smooth(0.86, 1, o), pour = clamp01((o - 0.18) / 0.66);
    bottle.visible = o > 0 && o < 1; const bx = lerp(-1.0, 1.0, pour), bz = 0.2 * Math.sin(pour * 15), by = topY(bx, bz) + BY + 0.55;
    bottle.position.set(bx - (1 - inn) * 1.6 + out * 1.2, by + (1 - inn) * 1.2 + out * 1.6, bz); bottle.rotation.z = -lerp(0.7, 2.05, inn * (1 - out)); 
    stream.visible = o > 0.18 && o < 0.85; stream.position.set(bx, by, bz); stream.scale.set(1, 0.57, 1);
    const bake = smooth(0, 1, seg(t, T.bake)); bread.userData.set({ oil: pour, garlic: seg(t, T.garlic), herbs: seg(t, T.herbs), bake });
    const glow = Math.sin(Math.PI * seg(t, T.bake)); fire.intensity = glow * 20 * (0.9 + 0.1 * Math.sin(t * 17) * Math.sin(t * 9)); key.intensity = 1.9 - 0.9 * glow;
    steamK += ((t > T.bake[1] - 0.6 ? 1 : 0) - steamK) * Math.min(1, dt * 1.5);
    for (const s of steam) { const u = (t * 0.22 + s.userData.p) % 1; s.position.set(s.userData.x + 0.12 * Math.sin(t + s.userData.p * 9), 0.45 + u * 1.3, -0.1); s.scale.setScalar(0.35 + u * 0.8); s.material.opacity = steamK * 0.16 * Math.sin(Math.PI * u); }
    say(t < T.oil[0] ? '' : t < T.garlic[0] ? 'oil' : t < T.bake[0] ? 'garlic' : t < T.end ? 'bake' : 'done');
    if (!drag) { const auto = t > T.end ? AUTO : 0.05; turn.rotation.y += spin * dt; spin += (auto * Math.sign(spin || 1) - spin) * Math.min(1, dt * 1.6); }
    renderer.render(scene, camera);
  }
  canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: performance.now(), v: 0 }; spin = 0; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const n = performance.now(), da = ((e.clientX - drag.x) / Math.max(200, canvas.clientWidth)) * 5.5; turn.rotation.y += da; drag.v = lerp(drag.v, da / Math.max(0.008, (n - drag.t) / 1000), 0.5); drag.x = e.clientX; drag.t = n; });
  const up = () => { if (!drag) return; spin = performance.now() - drag.t > 120 ? 0 : Math.max(-9, Math.min(9, drag.v)); drag = null; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt); };
  const play = () => { t = matchMedia('(prefers-reduced-motion: reduce)').matches ? T.end : 0; steamK = 0; spin = 0; turn.rotation.y = 0.32; };
  play(); renderer.setAnimationLoop(loop);
  return { play, seek(s) { t = s; }, pause() { renderer.setAnimationLoop(null); }, resume() { last = performance.now(); resize(); play(); renderer.setAnimationLoop(loop); } };
}

/* ---------- תמונה עם רקע שקוף ---------- */
export function renderBread(w = 1090, h = 630, { angle = 0.42 } = {}) {
  const canvas = cnv(w, h), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(w, h, false); setupRenderer(renderer, 1.04);
  const scene = new THREE.Scene(); scene.environment = studioEnv(renderer); lights(scene);
  const g = makeBread(renderer); g.rotation.y = angle; scene.add(g);
  const a = w / h, camera = new THREE.PerspectiveCamera(22, a, 0.05, 60), d = 1.42 / Math.tan(11 * Math.PI / 180) / Math.min(a, 1.73); camera.position.set(0, d * 0.76 + 0.2, d * 0.65); camera.lookAt(0, 0.2, 0); renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png'); renderer.dispose(); return url;
}
