/* =========================================================
   כלים, חומרים ורקע: עץ, קרטון, לבנים, טיח, מתכת מוברשת —
   טקסטורות שמחושבות פעם אחת בכרטיס הגרפי, וגאומטריות של הכלים
   ========================================================= */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { R, rnd, lerp, clamp01, smooth, fbm, cnv, tex, param, mergeGeos, rgb, mixc } from './kit3d.js?v=79';

const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y)), PI = Math.PI, TAU = PI * 2;
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

const FR = `
  varying vec2 vUv; uniform int uK, uP; uniform vec2 uR;
  float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
  float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = mat2(.8,.6,-.6,.8) * p * 2.03 + 17.3; a *= .5; } return s / .97; }
  float fa(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 7.7; a *= .5; } return s / .94; }
  vec3 C(float r, float g, float b){ return vec3(r, g, b) / 255.; }
  // אבן/לבנה: xy = בתוך התא, z = מרחק מהמישק, w = מזהה
  vec4 brick(vec2 p, vec2 n, float m){ vec2 q = p * n; float row = floor(q.y); q.x += mod(row, 2.) * .5; vec2 id = vec2(mod(floor(q.x), n.x), mod(row, n.y)), f = fract(q); vec2 e = min(f, 1. - f) / n * n.y; return vec4(f, min(e.x, e.y) - m, h1(id + 3.7)); }
  vec2 cel(vec2 p){ vec2 i = floor(p), f = fract(p), b = vec2(9., 0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); float a = h1(i + g + 3.1), k = h1(i + g + 51.7), id = h1(i + g + 11.9), r = mix(.14, .5, id * id); float v = length(g + .15 + vec2(a, k) * .7 - f) / r; if (v < b.x) b = vec2(v, h1(i + g + 77.)); } return b; }
  void main(){
    vec2 u = vUv, w = u * uR; vec3 c = vec3(.5); float h = .5;
    if (uK == 0 || uK == 1) {                                    // עץ: 0 שולחן קרשים, 1 ידית
      float N = uK == 0 ? 5. : 1., pl = floor(u.y * N), f = fract(u.y * N), id = h1(vec2(pl, 4.2));
      vec2 g = vec2(w.x * 1.1 + id * 31., w.y * 1. + id * 9.); float wa = fb(vec2(g.x * .9, g.y * 2.2)) * 1.6;
      vec2 kn = vec2(fract(id * 7.3) * uR.x, (pl + .3 + .4 * id) / N * uR.y); float kd = length((w - kn) * vec2(.55, 1.6)); wa += exp(-kd * kd * 5.) * 2.2;
      float ring = fa(vec2(g.x * .35, g.y * 7. + wa * 3.)), line = .5 + .5 * sin((g.y * 5. + wa * 2.4) * 6.283), fib = fa(vec2(g.x * 5., g.y * 120.));
      float pore = smoothstep(.66, .8, fa(vec2(g.x * 9., g.y * 90. + 40.)));
      if (uK == 0) { c = mix(C(74., 48., 32.), C(122., 82., 54.), ring * .7 + line * .25); c *= .72 + .45 * fib; c *= .82 + .36 * id; c = mix(c, C(30., 18., 12.), pore * .7); c = mix(c, C(26., 16., 11.), exp(-kd * kd * 26.) * .85);
        c = mix(c, C(34., 23., 17.), smoothstep(.5, .8, fb(w * .7 + 8.)) * .6); }
      else { c = mix(C(150., 98., 56.), C(202., 146., 92.), ring * .6 + line * .3); c *= .78 + .34 * fib; c = mix(c, C(88., 52., 28.), pore * .5); }
      float gap = uK == 0 ? smoothstep(0., .022, min(f, 1. - f)) : 1.; c *= .12 + .88 * gap; h = (.55 + .25 * ring + .2 * fib - .3 * pore) * (.2 + .8 * gap);
    } else if (uK == 2) {                                        // קרטון
      float fi = fa(vec2(w.x * 46., w.y * 5.)) , fi2 = fa(vec2(w.x * 6. + 9., w.y * 60.)), fl = .5 + .5 * sin(w.x * 62.);
      c = mix(C(176., 130., 84.), C(203., 160., 112.), fb(w * 1.3) * .7 + fi * .35); c = mix(c, C(136., 94., 56.), smoothstep(.68, .84, fi2) * .45); c = mix(c, C(226., 192., 148.), smoothstep(.7, .85, fi) * .35); c *= .965 + .05 * fl; h = .5 + .22 * fl + .2 * fi;
    } else if (uK == 3 || uK == 4) {                             // 3 לבני טרקוטה, 4 רצפת שמוט
      vec4 b = uK == 3 ? brick(u, vec2(4., 10.), .07) : brick(u, vec2(5., 8.), .025); float n = fb(w * 5.), n2 = fb(w * 22.), e = smoothstep(-.02, .05, b.z + (n2 - .5) * .1);
      vec3 br = uK == 3 ? mix(C(150., 72., 40.), C(196., 108., 62.), b.w) : mix(C(142., 112., 88.), C(182., 150., 120.), b.w); br = mix(br, uK == 3 ? C(104., 46., 28.) : C(98., 72., 54.), smoothstep(.4, .75, n) * .55); br *= .82 + .36 * n2;
      vec3 mo = uK == 3 ? C(150., 134., 114.) * (.8 + .3 * n2) : C(48., 36., 28.); c = mix(mo, br, e);
      if (uK == 4) { c = mix(c, C(34., 25., 20.), smoothstep(.42, .8, fb(w * 1.3 + 4.)) * .75); c = mix(c, C(214., 200., 180.), smoothstep(.62, .85, fb(w * 3. + 30.)) * .35); }
      h = e * (.7 + .3 * n) + .12 * n2;
    } else if (uK == 5) {                                        // טיח לבן מוחלק ביד
      float n = fb(w * 1.6), n2 = fb(w * 9.), tr = fa(vec2(w.x * 2.4 + n * 2., w.y * 9.)); c = mix(C(226., 218., 204.), C(243., 238., 228.), n * .6 + tr * .4); c *= .94 + .1 * n2;
      float cr = 1. - smoothstep(0., .012, abs(fb(w * .9 + 3.) - .5)); c = mix(c, C(168., 154., 136.), cr * .35 * smoothstep(.5, .7, n)); h = .4 * n + .35 * tr + .2 * n2 - .3 * cr;
    } else if (uK == 6) {                                        // פנים הכיפה: לבני שמוט מפוחמות
      vec4 b = brick(u, vec2(16., 14.), .05); float n = fb(w * 1.2), n2 = fb(w * 8.), e = smoothstep(-.02, .06, b.z); c = mix(C(30., 22., 18.), mix(C(84., 60., 46.), C(120., 90., 70.), b.w), e); c = mix(c, C(17., 12., 10.), smoothstep(.28, .62, n) * .88); c *= .75 + .5 * n2; h = e * .8 + n2 * .2;
    } else if (uK == 7) {                                        // מתכת מוברשת
      float s = fa(vec2(w.x * 3., w.y * 220.)), t = fa(vec2(w.x * .8 + 9., w.y * 40.)); c = vec3(.72 + .2 * s + .1 * t); float sc = smoothstep(.82, .9, fa(vec2(w.x * 2. + w.y * 1.4, w.y * 90. - w.x * 30.))); c += sc * .12; h = s * .7 + t * .3;
    } else if (uK == 8) {                                        // קליפת עץ מפוחמת עם גחלים בסדקים (אלפא = לוהט)
      float n = fb(vec2(w.x * 3., w.y * 14.)), g = abs(fb(vec2(w.x * 2.2, w.y * 9.) + n) - .5) * 2.; float cr = 1. - smoothstep(.0, .16, g); c = mix(C(26., 20., 17.), C(74., 60., 50.), n); c = mix(c, C(150., 142., 134.), smoothstep(.6, .8, fb(w * 5. + 3.)) * .5); h = g; if (uP == 2) c = mix(vec3(0.), C(255., 96., 22.), cr * smoothstep(.35, .7, fb(w * 1.7 + 2.)));
    } else if (uK == 10) {                                       // מאפה: זהוב, צברי נמר וחריכה; אבקת סוכר מלמעלה
      vec2 q = (u - .5) * uR; float n1 = fb(w * 1.7), n2 = fb(w * 4.6 + 5.), n3 = fb(w * 13.), n4 = fb(w * 34.);
      float bk = clamp((n1 - .5) * 1.7 + .42 + (n2 - .5) * .7, 0., 1.); c = mix(C(232., 192., 128.), C(216., 154., 82.), smoothstep(.1, .5, bk)); c = mix(c, C(180., 108., 48.), smoothstep(.45, .85, bk)); c = mix(c, C(136., 74., 32.), smoothstep(.8, 1., bk) * .7);
      float cl = smoothstep(.44, .7, fb(w * 2.3 + 60.)); vec2 l1 = cel(w * 13. + n2), l2 = cel(w * 29. + n2); float s1 = step(1. - .5 * cl, l1.y), s2 = step(1. - .55 * cl, l2.y), e1 = l1.x + (n4 - .5) * .6, e2 = l2.x + (n4 - .5) * .5;
      c = mix(c, C(140., 78., 34.), max(s1 * smoothstep(2.1, .6, e1), s2 * smoothstep(2.2, .6, e2) * .7) * .7); float core = max(s1 * smoothstep(1.15, .3, e1), s2 * smoothstep(1.2, .3, e2) * .7); c = mix(c, C(56., 30., 17.), core * .85); c *= .9 + .2 * n3;
      float d = length(q * vec2(.95, 1.75) + vec2(0., .02)), den = clamp(1.25 - d * 1.05 + (n2 - .5) * 1.1 + (n3 - .5) * .7, .03, .97);
      float gr = 0.; for (int i = 0; i < 3; i++) { vec2 g = w * (150. + 90. * float(i)); vec2 id = floor(g), f = fract(g) - .5 + (h1(id + 9.) - .5) * .4; gr = max(gr, step(h1(id + float(i) * 13.), den * .62) * smoothstep(.55, .3, length(f))); }
      float su = max(gr, smoothstep(.62, .95, den + (n4 - .5) * .5) * .86); c = mix(c, C(252., 249., 243.) * (.93 + .07 * n4), su); h = .3 * n2 + .25 * n3 + .12 * n4 + .2 * su;
    } else if (uK == 11) {                                       // לחם שום: קרום זהוב מבעבע, קצוות שחומים, שני חתכים עם פנים בהיר
      vec2 q = (u - .5) * uR; float n1 = fb(w * 1.5 + 2.), n2 = fb(w * 4.2 + 9.), n3 = fb(w * 14.), n4 = fb(w * 42.);
      vec2 dd2 = abs(q) - vec2(.95, .25); float k = length(max(dd2, 0.)) + min(max(dd2.x, dd2.y), 0.) - .25, side = smoothstep(.2, .36, k + (n2 - .5) * .1);
      float bk = clamp(.2 + (n1 - .5) * 1.5 + (n2 - .5) * .7 + .42 * smoothstep(.72, 1.25, abs(q.x)) + .2 * smoothstep(-.12, .14, k), 0., 1.);
      c = mix(C(246., 222., 164.), C(236., 194., 118.), smoothstep(.08, .42, bk)); c = mix(c, C(202., 138., 68.), smoothstep(.42, .78, bk)); c = mix(c, C(150., 80., 32.), smoothstep(.7, 1., bk) * .85);
      vec2 b1 = cel(w * 3.4 + n2 * .7), b2 = cel(w * 8. + n2); float s1 = step(.62, b1.y) * smoothstep(1.15, .25, b1.x + (n3 - .5) * .5), s2 = step(.7, b2.y) * smoothstep(1.2, .3, b2.x + (n3 - .5) * .5);
      c = mix(c, C(146., 74., 28.), max(s1 * .85, s2 * .6)); c = mix(c, C(98., 46., 18.), s1 * smoothstep(.55, .2, b1.x + (n3 - .5) * .6) * .7);
      c = mix(c, C(240., 214., 164.), side * .72); float mb = smoothstep(.62, .8, fb(w * 30.)); c = mix(c, C(252., 232., 184.), mb * .28); c *= .92 + .16 * n4;
      float cut = 0., rim = 0.; for (int i = 0; i < 2; i++) { vec2 o = q - (i == 0 ? vec2(-.55, -.06) : vec2(.5, .09)); float a = .2; vec2 l = vec2(o.x * cos(a) + o.y * sin(a), -o.x * sin(a) + o.y * cos(a)); float t = l.x / .43, ww = .088 * sqrt(max(0., 1. - t * t)), dd = abs(l.y + (n2 - .5) * .03); if (abs(t) < 1.) { cut = max(cut, smoothstep(ww, ww * .72, dd)); rim = max(rim, smoothstep(ww + .07, ww, dd) * (1. - smoothstep(ww, ww * .8, dd)) * smoothstep(0., .03, ww)); } }
      c = mix(c, C(164., 88., 34.), rim * .95 * smoothstep(.25, .5, n3 + .1)); float ho = smoothstep(.5, .62, fb(vec2(w.x * 9., w.y * 22.))); vec3 cr = mix(C(250., 232., 186.), C(236., 202., 138.), n3); cr = mix(cr, C(160., 104., 50.), ho * .85); c = mix(c, cr, cut);
      h = mix(.35 * n2 + .25 * n3 + .12 * n4 + .12 * mb + .1 * s1, .5 + .3 * n3 - .45 * ho, cut);
    } else {                                                     // 9: לבנה בודדת / חימר
      float n = fb(w * 3.), n2 = fb(w * 16.); c = vec3(.72 + .36 * n) * (.84 + .3 * n2); c *= 1. - .35 * smoothstep(.66, .8, fb(w * 9. + 20.)); h = n * .5 + n2 * .5 - .5 * smoothstep(.66, .8, fb(w * 9. + 20.));
    }
    gl_FragColor = vec4(uP == 1 ? vec3(h) : c, 1.);
  }`;
const KEYS = { table: [0, 1024, 1024, 5, 5], wood: [1, 512, 512, 3, 1], kraft: [2, 1024, 1024, 4, 4], bricks: [3, 1024, 1024, 4, 4], floor: [4, 1024, 1024, 6, 6], plaster: [5, 1024, 1024, 5, 5], dome: [6, 1024, 512, 10, 5], brushed: [7, 512, 512, 2, 2], bark: [8, 512, 256, 4, 2], clay: [9, 256, 256, 2, 2], calzone: [10, 2048, 1120, 2.2, 1.2], garlic: [11, 2048, 1264, 3.4, 2.1] };
const CACHE = new WeakMap();
/* מחזיר { map, bump, glow } — ה־RT נשמר לכל renderer */
export function surface(renderer, key) {
  let c = CACHE.get(renderer); if (!c) CACHE.set(renderer, (c = {})); if (c[key]) return c[key];
  const [k, w, h, rx, ry] = KEYS[key], sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const m = new THREE.ShaderMaterial({ fragmentShader: FR, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', uniforms: { uK: { value: k }, uP: { value: 0 }, uR: { value: new THREE.Vector2(rx, ry) } }, depthTest: false, blending: THREE.NoBlending });
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); const old = renderer.getRenderTarget();
  const go = (p) => { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.wrapS = t.texture.wrapT = THREE.MirroredRepeatWrapping; t.texture.anisotropy = 8; m.uniforms.uP.value = p; renderer.setRenderTarget(t); renderer.render(sc, cam); return t.texture; };
  const o = { map: go(0), bump: go(1), glow: key === 'bark' ? go(2) : null }; renderer.setRenderTarget(old); m.dispose(); return (c[key] = o);
}
/* חומר מוכן ממשטח. צבע הטקסטורה נשמר כ־sRGB ומומר בשיידר */
export function mat(renderer, key, { repeat = [1, 1], bump = 1, physical = false, ...p } = {}) {
  const s = surface(renderer, key), M = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const re = (t) => { const q = t.clone(); q.repeat.set(...repeat); return q; };
  const m = new M({ map: s.map, bumpMap: s.bump, bumpScale: bump, ...p }); void re;
  if (key === 'kraft') m.color.multiplyScalar(1.55);
  if (s.glow && p.emissive) m.emissiveMap = s.glow;
  const [a, b] = repeat; m.envMapIntensity = p.envMapIntensity ?? 0.8;
  m.onBeforeCompile = (q) => {
    q.vertexShader = q.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv *= vec2(${a.toFixed(3)}, ${b.toFixed(3)}); vBumpMapUv = vMapUv; ${m.emissiveMap ? 'vEmissiveMapUv = vMapUv;' : ''}`);
    q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb, vec3(2.2));');
  };
  m.customProgramCacheKey = () => `prop${a}_${b}_${!!m.emissiveMap}`;
  return m;
}
export const steel = (renderer, p = {}) => mat(renderer, 'brushed', { metalness: 1, roughness: 0.3, bump: 0.12, envMapIntensity: 1.25, color: 0xe6e8ea, ...p });

/* ---------- שולחן ---------- */
export function makeTable(renderer, size = 16) {
  const t = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(renderer, 'table', { repeat: [size / 6, size / 6], bump: 2.2, roughness: 0.62, envMapIntensity: 0.55 }));
  t.rotation.x = -PI / 2; t.receiveShadow = true; return t;
}

/* ---------- מצקת ---------- */
export function makeLadle(renderer) {
  const g = new THREE.Group(), st = steel(renderer, { side: THREE.DoubleSide, roughness: 0.22 }), pr = [];
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * PI * 0.5; pr.push([Math.sin(a) * 0.205 + 0.0001, 0.2 - Math.cos(a) * 0.17]); } pr.push([0.214, 0.206], [0.216, 0.212], [0.211, 0.214]);
  for (let i = 17; i >= 0; i--) { const a = (i / 18) * PI * 0.5; pr.push([Math.sin(a) * 0.194 + 0.0001, 0.204 - Math.cos(a) * 0.16]); }
  const bowl = mesh(new THREE.LatheGeometry(V2(pr), 56), st);
  const sauceIn = mesh(param(40, 8, (u, v) => { const a = u * TAU, r = v * 0.187; return { p: [Math.cos(a) * r, 0.004 * Math.sin(v * 9 + 1) + 0.008 * v ** 6 + 0.006 * (fbm(Math.cos(a) * v * 3, 1, Math.sin(a) * v * 3) - 0.5), Math.sin(a) * r] }; }, { wrap: true }), new THREE.MeshPhysicalMaterial({ color: 0xb42a10, roughness: 0.28, clearcoat: 0.4, clearcoatRoughness: 0.2 })); sauceIn.position.y = 0.165;
  const cv = new THREE.CatmullRomCurve3([[0.196, 0.13], [0.225, 0.2], [0.29, 0.3], [0.55, 0.5], [1.1, 0.87], [1.62, 1.22], [1.72, 1.27], [1.75, 1.23]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const hg = new THREE.TubeGeometry(cv, 80, 0.02, 12, false), p = hg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 1.55); hg.computeVertexNormals();
  g.add(bowl, sauceIn, mesh(hg, st)); for (const z of [-0.012, 0.012]) { const r = mesh(new THREE.SphereGeometry(0.008, 10, 8), st); r.position.set(0.215, 0.16, z); g.add(r); }
  g.userData.sauceIn = sauceIn; return g;
}

/* ---------- בקבוק שמן זית: זכוכית, שמן בפנים, תווית נייר ופיית מזיגה ---------- */
export function makeBottle(renderer) {
  const inner = new THREE.Group();
  const pr = V2([[0, 0.012], [0.12, 0.004], [0.19, 0], [0.213, 0.012], [0.22, 0.04], [0.22, 0.68], [0.214, 0.76], [0.19, 0.84], [0.135, 0.925], [0.088, 0.985], [0.068, 1.05], [0.064, 1.2], [0.07, 1.215], [0.076, 1.23], [0.076, 1.275], [0.068, 1.29], [0.05, 1.292]]);
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pr, 64), new THREE.MeshPhysicalMaterial({ color: 0x2a3d12, roughness: 0.05, transparent: true, opacity: 0.74, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7, side: THREE.DoubleSide, depthWrite: false })); glass.castShadow = true; glass.renderOrder = 2;
  const oil = new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0.03], [0.196, 0.03], [0.205, 0.05], [0.205, 0.68], [0.198, 0.76], [0.175, 0.84], [0.12, 0.93], [0.07, 1.0], [0.05, 1.08], [0, 1.08]]), 48), new THREE.MeshPhysicalMaterial({ color: 0x8d8414, roughness: 0.2, emissive: 0x2a2602, envMapIntensity: 1 }));
  const c = cnv(1024, 512), x = c.getContext('2d'); x.fillStyle = '#ece0c4'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '140,110,70' : '255,250,235'},${rnd(0.04, 0.16)})`; x.fillRect(R() * 1024, R() * 512, rnd(1, 5), rnd(1, 2)); }
  for (const ox of [256, 768]) {
    x.strokeStyle = '#5a5a22'; x.lineWidth = 5; x.strokeRect(ox - 200, 34, 400, 444); x.lineWidth = 2; x.strokeRect(ox - 188, 46, 376, 420);
    x.fillStyle = '#3c3a14'; x.textAlign = 'center'; x.direction = 'rtl'; x.font = '800 92px Assistant, sans-serif'; x.fillText('שמן זית', ox, 330); x.font = '600 36px Assistant, sans-serif'; x.fillText('כתית מעולה', ox, 392);
    x.strokeStyle = '#5c6420'; x.lineWidth = 5; x.beginPath(); x.moveTo(ox - 100, 190); x.quadraticCurveTo(ox, 120, ox + 105, 150); x.stroke();
    for (let i = 0; i < 9; i++) { const u = i / 8, px = ox - 95 + u * 190, py = 186 - Math.sin(u * 2.1) * 48; x.save(); x.translate(px, py); x.rotate((i % 2 ? 0.8 : -0.9) + u * 0.3); x.fillStyle = i % 2 ? '#6d7a2c' : '#87933c'; x.beginPath(); x.ellipse(20, 0, 24, 7, 0, 0, 7); x.fill(); x.restore(); }
    for (const [dx, dy] of [[-30, 20], [34, 14]]) { x.fillStyle = '#4b5418'; x.beginPath(); x.ellipse(ox + dx, 162 + dy, 13, 17, 0.3, 0, 7); x.fill(); }
  }
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.2225, 0.2225, 0.4, 64, 1, true), new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.82 })); label.position.y = 0.4; label.castShadow = true;
  const st = steel(renderer, { roughness: 0.2 }), cork = mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.07, 24), mat(renderer, 'clay', { color: 0xb98a58, roughness: 0.9 })); cork.position.y = 1.31;
  const sp = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.32], [0, 1.37], [0.008, 1.42], [0, 1.45]].map(([a, b]) => new THREE.Vector3(a, b, 0))), 20, 0.02, 14, false), st), col = mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.03, 24), st); col.position.y = 1.355;
  inner.add(oil, glass, label, cork, sp, col); inner.scale.set(1, 0.68, 1); inner.position.y = -1.44 * 0.68;
  const g = new THREE.Group(); g.add(inner); return g;
}

/* ידית עץ חרוטה: ציר לאורך z שלילי, מתחילה ב־z0 */
export function woodHandle(renderer, len, r, tint = 0xc89a6a) {
  const pr = [[0.0001, 0], [r * 0.8, 0.0], [r * 0.95, len * 0.012], [r * 0.92, len * 0.08], [r * 0.82, len * 0.2], [r * 0.95, len * 0.5], [r * 1.12, len * 0.78], [r * 1.08, len * 0.92], [r * 0.8, len * 0.985], [r * 0.4, len], [0.0001, len]];
  const cv = new THREE.CatmullRomCurve3(pr.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(60), g = new THREE.LatheGeometry(cv.map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), 32), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) / len * 1.4, uv.getX(i));
  return mesh(g, mat(renderer, 'wood', { color: tint, roughness: 0.48, bump: 0.5, physical: true, clearcoat: 0.25, clearcoatRoughness: 0.35 }));
}

/* ---------- גלגלת ---------- */
export function makeCutterMesh(renderer, WR) {
  const cutter = new THREE.Group(), st = steel(renderer, { color: 0xc9ced4, roughness: 0.34, metalness: 0.42, envMapIntensity: 1.8 }), sd = steel(renderer, { color: 0xb9bdc2, roughness: 0.34 });
  const spin = new THREE.Group(); spin.name = 'spin'; spin.position.y = WR; cutter.add(spin);
  const wg = new THREE.LatheGeometry(V2([[0.0001, -0.009], [WR * 0.3, -0.009], [WR * 0.32, -0.0065], [WR - 0.05, -0.0065], [WR, -0.0008], [WR, 0.0008], [WR - 0.05, 0.0065], [WR * 0.32, 0.0065], [WR * 0.3, 0.009], [0.0001, 0.009]]), 128);
  { const p = wg.attributes.position, uv = wg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, Math.atan2(p.getZ(i), p.getX(i)) / PI, Math.hypot(p.getX(i), p.getZ(i)) / WR); }
  const wheel = mesh(wg, st); wheel.rotation.z = PI / 2; spin.add(wheel);
  for (const s of [-1, 1]) { const h = mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.016, 32), sd); h.rotation.z = PI / 2 * s; h.position.x = s * 0.036; spin.add(h); const n = mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.014, 6), st); n.rotation.z = PI / 2 * s; n.position.x = s * 0.05; spin.add(n); }
  const fork = new THREE.Group(); fork.position.y = WR; fork.rotation.x = 0.7; cutter.add(fork);
  for (const sx of [-1, 1]) {
    const cv = new THREE.CatmullRomCurve3([[0.027, 0.03], [0.028, -0.14], [0.034, -0.3], [0.022, -0.41], [0.012, -0.47]].map(([x, z]) => new THREE.Vector3(sx * x, 0, z))), g = new THREE.TubeGeometry(cv, 40, 0.007, 10, false), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (4.6 + 1.2 * smooth(-0.1, 0.03, p.getZ(i)))); g.computeVertexNormals(); fork.add(mesh(g, sd));
  }
  const collar = mesh(new THREE.LatheGeometry(V2([[0.0001, 0], [0.034, 0], [0.05, 0.02], [0.052, 0.07], [0.047, 0.08], [0.052, 0.09], [0.05, 0.11], [0.0001, 0.11]]), 40), st); collar.rotation.x = -PI / 2; collar.position.z = -0.42; fork.add(collar);
  const h = woodHandle(renderer, 0.8, 0.056, 0xa8683a); h.rotation.x = -PI / 2; h.position.z = -0.52; fork.add(h);
  return { g: cutter, spin };
}

/* ---------- מרדה ---------- */
export function makePeel(renderer) {
  const peel = new THREE.Group(), w = 3.5, h = 3.4, r = 1.15, s = new THREE.Shape();
  s.moveTo(-w / 2 + 0.06, -h / 2); s.lineTo(w / 2 - 0.06, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 0.1); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + 0.1); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + 0.06, -h / 2);
  const st = steel(renderer, { color: 0xc9cacb, roughness: 0.4 }), blade = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 24 }), st);
  blade.rotation.x = PI / 2; blade.position.y = 0.012; peel.add(blade);
  const neck = mesh(new THREE.LatheGeometry(V2([[0.0001, 0], [0.13, 0], [0.1, 0.16], [0.075, 0.4], [0.07, 0.72], [0.078, 0.74], [0.078, 0.8], [0.0001, 0.8]]), 32), st); neck.rotation.x = PI / 2; neck.scale.z = 0.55; neck.position.set(0, 0.012, 1.62); peel.add(neck);
  for (const x of [-0.07, 0.07]) { const q = mesh(new THREE.SphereGeometry(0.018, 12, 8), st); q.scale.y = 0.5; q.position.set(x * 0.8, 0.075, 1.78); peel.add(q); }
  const hd = woodHandle(renderer, 2.7, 0.085, 0xd0a574); hd.rotation.x = PI / 2; hd.position.set(0, 0.012, 2.38); peel.add(hd);
  return peel;
}

/* ---------- כדור בצק תפוח עם קמח ---------- */
export function makeDoughBall() {
  const a = rgb('#efe0c2'), b = rgb('#dcc49a'), f = rgb('#fbf7ee');
  const g = param(96, 56, (u, v) => {
    const t = u * TAU, p = v * PI, d = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)], n = fbm(d[0] * 1.6 + 4, d[1] * 1.6, d[2] * 1.6) - 0.5, n2 = fbm(d[0] * 7, d[1] * 7 + 3, d[2] * 7) - 0.5, r = 0.52 * (1 + n * 0.1 + n2 * 0.012), low = d[1] < -0.35 ? 1 + (-0.35 - d[1]) * 0.12 : 1;
    const bub = 0;
    return { p: [d[0] * (r + bub) * low, Math.max(-0.42, d[1] * (r + bub)), d[2] * (r + bub) * low], c: mixc(mixc(a, b, clamp01(0.35 + n * 1.6 - d[1] * 0.25)), f, clamp01(smooth(0.02, 0.2, fbm(d[0] * 13, d[1] * 13, d[2] * 13 + 6) - 0.5) * (0.35 + 0.5 * Math.max(0, d[1])))) };
  }, { wrap: true });
  return mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.78, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff0d4') }));
}

/* ---------- מגש קרטון גלי ---------- */
let FLUTE = null;
export function makeBoxMesh(renderer, W, H, T) {
  if (!FLUTE) { const c = cnv(512, 32), x = c.getContext('2d'); x.fillStyle = '#7a5530'; x.fillRect(0, 0, 512, 32); x.strokeStyle = '#d4a874'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 512; i += 2) x.lineTo(i, 16 + Math.sin(i * PI / 16) * 10); x.stroke(); x.fillStyle = '#c99c68'; x.fillRect(0, 0, 512, 5); x.fillRect(0, 27, 512, 5); FLUTE = tex(c, { repeat: [4, 1] }); }
  const k = (o) => mat(renderer, 'kraft', { roughness: 0.92, bump: 0.7, envMapIntensity: 0.6, ...o });
  const out = k({}), inn = k({ color: 0xfff2e0 }), edge = new THREE.MeshStandardMaterial({ map: FLUTE, roughness: 0.95 });
  const g = new THREE.Group(), pan = (w, h, d, x, y, z, m, par = g) => { const s = [w, h, d], thin = s.indexOf(Math.min(...s)); const o = mesh(new THREE.BoxGeometry(w, h, d), [0, 1, 2, 3, 4, 5].map((i) => ((i >> 1) === thin ? (Array.isArray(m) ? m[i % 2] : m) : edge))); o.position.set(x, y, z); par.add(o); return o; };
  pan(W, T, W, 0, T / 2, 0, [inn, out]); pan(W, H, T, 0, H / 2, W / 2, [out, inn]); pan(W, H, T, 0, H / 2, -W / 2, [inn, out]); pan(T, H, W, W / 2, H / 2, 0, [out, inn]); pan(T, H, W, -W / 2, H / 2, 0, [inn, out]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = pan(0.42, H * 0.9, T * 0.7, sx * (W / 2 - 0.24), H * 0.46, sz * (W / 2 - T * 1.2), inn); f.rotation.y = -sx * sz * 0.035; }     // לשוניות פינה
  const lid = new THREE.Group(); lid.position.set(0, H, -W / 2); g.add(lid); const L = W + 0.04;
  pan(L, T, L, 0, 0, W / 2 + 0.02, [out, inn], lid); pan(L, H * 0.8, T, 0, -H * 0.4, W + 0.04, [out, inn], lid);
  for (const s of [-1, 1]) pan(T, H * 0.6, W * 0.9, s * (W / 2 + 0.02), -H * 0.3, W / 2, s > 0 ? [out, inn] : [inn, out], lid);
  const cr = new THREE.MeshStandardMaterial({ color: 0x7d5a36, roughness: 1 });                         // קווי קיפול
  for (const z of [0.05, W - 0.01]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.02, 0.008), cr); c.rotation.x = -PI / 2; c.position.set(0, T / 2 + 0.0012, z); lid.add(c); }
  g.userData.lid = lid; return g;
}

/* ---------- טאבון: לבני קשת, בולי עץ וגחלים ---------- */
export function archBrick(renderer) {
  const g = new RoundedBoxGeometry(0.3, 0.5, 0.42, 4, 0.022), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (fbm(x * 9 + 4, y * 9, z * 9) - 0.5) * 0.022; p.setXYZ(i, x * (1 + y * 0.26) + n, y + n, z + n); }
  g.computeVertexNormals(); return g;
}
export function makeLog(renderer, len, r, k) {
  const g = param(28, 24, (u, v) => { const a = u * TAU, ed = Math.min(v, 1 - v), w = 1 + ((fbm(Math.cos(a) * 2 + k, v * 5, Math.sin(a) * 2) - 0.5) * 0.4 + (fbm(Math.cos(a) * 7 + k, v * 2, Math.sin(a) * 7) - 0.5) * 0.22) * smooth(0, 0.05, ed), rr = r * w * Math.sqrt(clamp01(ed / 0.042) * (2 - clamp01(ed / 0.042))); return { p: [Math.cos(a) * rr, (v - 0.5) * len, Math.sin(a) * rr + 0.05 * Math.sin(v * 4 + k)], t: [v * 1.4, u] }; }, { wrap: false, flip: true });
  const log = mesh(g, mat(renderer, 'bark', { roughness: 1, bump: 5, color: 0x9a8a80, emissive: 0xff6a20, emissiveIntensity: 0.9 }));
  const c = cnv(256, 256), x = c.getContext('2d'); x.fillStyle = '#4a3322'; x.fillRect(0, 0, 256, 256);                    // חתך עם טבעות גיל וסדקי חריכה
  for (let q = 124; q > 3; q -= rnd(3, 7)) { x.strokeStyle = R() < 0.5 ? 'rgba(122,84,52,.7)' : 'rgba(26,16,10,.7)'; x.lineWidth = rnd(1, 3); x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, w = q * (1 + 0.05 * Math.sin(a * 3 + k) + 0.02 * Math.sin(a * 7)); x.lineTo(128 + Math.cos(a) * w, 128 + Math.sin(a) * w); } x.stroke(); }
  for (let i = 0; i < 7; i++) { const a = R() * TAU; x.strokeStyle = 'rgba(8,5,3,.9)'; x.lineWidth = rnd(1, 4); x.beginPath(); x.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14); x.lineTo(128 + Math.cos(a + 0.1) * rnd(60, 124), 128 + Math.sin(a + 0.1) * rnd(60, 124)); x.stroke(); }
  const cm = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 1, side: THREE.DoubleSide });
  for (const e of [-1, 1]) { const d = mesh(new THREE.CircleGeometry(r * 0.93, 32), cm); d.rotation.x = -e * PI / 2; d.position.set(0, e * (len / 2 + 0.002), 0.05 * Math.sin((e > 0 ? 4 : 0) + k)); log.add(d); }
  return log;
}
export function makeCoals(renderer, n, spanX, z0, dz) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 0.75 + 0.6 * fbm(x * 1.7 + 3, y * 1.7, z * 1.7); p.setXYZ(i, x * w, y * w * 0.8, z * w); } g.computeVertexNormals();
  const m = mat(renderer, 'bark', { roughness: 1, bump: 3, color: 0x8c7c74, emissive: 0xff6a1c, emissiveIntensity: 1.5 }), im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const s = rnd(0.05, 0.14); o.position.set(rnd(-spanX, spanX), s * 0.5, z0 + rnd(-dz, dz)); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setScalar(rnd(0.6, 1.8))); }
  return im;
}
