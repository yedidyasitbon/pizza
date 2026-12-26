/* =========================================================
   גוף הפיצה: משטח אחד רציף — בצק, רוטב, גבינה נמסה וקרום.
   הצורה הגדולה (קרום שתופח, בועות) מחושבת כגאומטריה, והפרטים
   (שלפוחיות, חריכה, שמן) נצבעים פעם אחת בכרטיס הגרפי מאותן נוסחאות
   ========================================================= */
import * as THREE from 'three';
import { fbm, vnoise, rng, lerp, clamp01, smooth, cnv } from './kit3d.js?v=78';

const TAU = Math.PI * 2;
export const RS = 0.655;                 // גבול הרוטב במרחב הטקסטורה
const ARC = 1.88;                        // רדיוס הטקסטורה ביחידות עולם
const FLAT = RS * ARC;                   // רדיוס האזור השטוח
const Y0 = 0.05;                         // גובה הבצק באמצע
const HMAX = 0.12;                       // קנה מידה לקריאת גבהים

const COMMON = `
  float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
  float fb(vec2 p){ float s = 0., a = .5; mat2 m = mat2(.8,.6,-.6,.8); for (int i = 0; i < 5; i++){ s += a * vn(p); p = m * p * 2.03 + 17.3; a *= .5; } return s / .97; }
  // תאים: x = מרחק מהמרכז יחסית לרדיוס אקראי, y = מזהה אקראי, z = מזהה שני
  vec3 cells(vec2 p, float rMin, float rMax){
    vec2 i = floor(p), f = fract(p); vec3 best = vec3(9., 0., 0.);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 g = vec2(x, y), o = h2(i + g + 3.1); float id = h1(i + g + 71.7), r = mix(rMin, rMax, id * id);
      vec2 d = g + .15 + o * .7 - f; float an = o.x * 6.28; d = mat2(cos(an), -sin(an), sin(an), cos(an)) * d; d.x *= .72 + .5 * o.y;
      float v = length(d) / r; if (v < best.x) best = vec3(v, id, h1(i + g + 11.9));
    } return best; }
  vec3 C(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
  uniform float uSeed; uniform float uCover; uniform int uKind; uniform vec4 uBub[56];
  uniform vec3 uS0, uS1, uS2;
  varying vec2 vUv;
  #define RS ${RS}
  #define ARC ${ARC}
`;
const FRAG = COMMON + `
  uniform int uPass;
  void main(){
    vec2 p = (vUv - .5) * 2.04; float rho = length(p); vec2 dir = rho > 1e-4 ? p / rho : vec2(1., 0.);
    vec2 w = p * ARC + uSeed * 7.3;                                   // יחידת עולם = 10 ס"מ
    float t = (rho - RS) / (1. - RS);
    float eN = fb(dir * 2.3 + uSeed) * .6 + fb(dir * 9. + uSeed) * .4;                                   // קו שפה לא ישר
    float rimK = smoothstep(-.03, .05, t + (eN - .5) * .22 + .02);
    float top = smoothstep(.02, .3, t) * (1. - smoothstep(.55, .92, t));
    float n1 = fb(w * 1.4), n2 = fb(w * 3.7 + 5.), n3 = fb(w * 9. + 9.), n4 = fb(w * 26. + 2.);

    /* ---- בצק נא: שמנתי, קמח ובועות קטנות ---- */
    vec3 raw = mix(C(233., 215., 182.), C(222., 199., 160.), n2);
    raw = mix(raw, C(246., 238., 222.), smoothstep(.45, .75, fb(w * 5. + 30.)) * .55);
    raw = mix(raw, C(251., 247., 238.), smoothstep(.55, .75, fb(w * 38.)) * .6 * smoothstep(.35, .6, n1));
    vec3 rb = cells(w * 9., .12, .34); float rdome = step(.88, rb.z) * smoothstep(1., .2, rb.x);
    float hRaw = .006 * n2 + .003 * n3 + .010 * rdome + .0012 * n4;

    /* ---- רוטב: סימני מריחה של המצקת, חתיכות ועשבים ---- */
    float arcs = fb(dir * 1.6 + rho * vec2(13., -19.) + (n1 - .5) * 1.5);
    vec3 sauce = mix(uS0, uS1, smoothstep(.3, .7, n2)); sauce = mix(sauce, uS2, smoothstep(.5, .8, arcs) * .6);
    float hS = .012 + .013 * arcs + .007 * n3; float rS = .3 + .14 * n3;
    if (uKind == 0) { vec3 ch = cells(w * 13., .1, .42); float k = step(.6, ch.z) * smoothstep(1., .55, ch.x);
      sauce = mix(sauce, C(196., 44., 18.), k * .5); hS += k * .008;
      vec3 hb = cells(w * 20., .05, .14); sauce = mix(sauce, C(62., 70., 22.), step(.86, hb.z) * smoothstep(1., .6, hb.x)); }
    if (uKind == 3) { float g = smoothstep(.5, .68, fb(w * 30.)); sauce = mix(sauce, C(44., 70., 14.), g * .8); hS += g * .006;
      vec3 nb = cells(w * 17., .07, .2); float k = step(.8, nb.z) * smoothstep(1., .6, nb.x); sauce = mix(sauce, C(222., 196., 130.), k); hS += k * .01;
      rS -= .1 * smoothstep(.5, .75, n1); }
    if (uKind == 1 || uKind == 4) { vec3 gb = cells(w * 15., .06, .22); float k = step(.72, gb.z) * smoothstep(1., .5, gb.x); sauce = mix(sauce, C(232., 200., 128.), k * .8); hS += k * .008;
      float den = uKind == 4 ? .55 : .86; vec3 pp = cells(w * 31., .06, .2); sauce = mix(sauce, C(88., 58., 32.), step(den, pp.z) * smoothstep(1., .5, pp.x) * .85); }
    if (uKind == 2) { vec3 hb = cells(w * 21., .06, .18); sauce = mix(sauce, C(70., 84., 26.), step(.8, hb.z) * smoothstep(1., .5, hb.x) * .9); }

    /* ---- גבינה נמסה: שכבה בעובי משתנה, הרוטב נראה דרכה ---- */
    vec2 ww = w + (vec2(fb(w * 1.9 + 3.), fb(w * 1.9 + 40.)) - .5) * .5;
    float edgeF = 1. - smoothstep(-.17 + .13 * eN, -.03 + .06 * eN, t);
    float th = smoothstep(.5 - uCover, .7 - uCover, fb(ww * 2.1 + 12.) * .8 + fb(ww * 6.5 + 80.) * .2) * edgeF;
    vec3 b1 = cells(ww * 4.6, .16, .5), b2 = cells(ww * 9.5 + 4., .14, .46);
    float hot = smoothstep(.36, .66, fb(w * 1.15 + 21.));                                               // צד אחד קרוב יותר לאש
    float d1 = step(.45, b1.z) * smoothstep(1., .1, b1.x + (n3 - .5) * .5), d2 = step(.5, b2.z) * smoothstep(1., .1, b2.x + (n3 - .5) * .5);
    float dome = max(d1, d2 * .75) * smoothstep(.25, .7, th);
    vec3 che = mix(C(249., 226., 164.), C(238., 192., 104.), smoothstep(.3, .72, n2));
    che = mix(che, C(253., 239., 200.), smoothstep(.55, .8, fb(ww * 4.2 + 50.)) * .7);
    che = mix(che, C(222., 158., 72.), smoothstep(.48, .74, fb(w * 2.7 + 70.)) * (.25 + .5 * hot));      // הזהבה
    float br = dome * (.45 + .75 * hot) + (n3 - .5) * .35 * dome;
    che = mix(che, C(204., 126., 48.), smoothstep(.22, .5, br) * .9);
    che = mix(che, C(150., 78., 26.), smoothstep(.5, .74, br) * .85);
    che = mix(che, C(74., 36., 14.), smoothstep(.74, .95, br) * .8);
    vec3 sB = sauce * mix(vec3(.62, .5, .45), vec3(.95, .9, .84), smoothstep(.3, .7, n3 * .5 + n2 * .5));
    if (uKind == 0) sB = mix(sB, C(138., 34., 14.), .4);
    float a = 1. - exp(-th * 3.6);
    vec3 inn = mix(sB, che, a);
    if (uKind == 0) inn = mix(inn, C(226., 116., 40.), a * (1. - a) * 2.4 * .75);                        // שוליים כתומים של שמן ועגבנייה
    vec3 ol = cells(ww * 7.3 + 9., .1, .42); float oil = step(.52, ol.z) * smoothstep(1., .75, ol.x) * (1. - dome) * smoothstep(.1, -.05, t);
    vec3 oc = uKind == 5 ? sauce * 1.6 : uKind == 0 ? C(224., 112., 26.) : uKind == 3 ? C(150., 150., 30.) : C(230., 176., 62.);
    inn = mix(inn, inn * .55 + oc * .45, oil * .6);
    float hB = .010 + (.003 * arcs + .010 * n3 + .003 * n4) * (1. - th) + .030 * th + .022 * dome + .010 * n2 * th + .0022 * n3 * th - .006 * step(.62, b2.z) * smoothstep(.5, .0, b2.x) * th * (1. - dome);
    float rB = mix(rS + .05, .36 + .16 * n3, a); rB = mix(rB, .6, smoothstep(.5, .9, br)); rB = mix(rB, .13, oil);

    /* ---- קרום: זהוב, בועות חרוכות וכתמי נמר בצברים ---- */
    float lg = fb(dir * 2.1 + uSeed * 3.), bake = clamp(top * .62 + (lg - .5) * 1.1 + (n2 - .5) * .7, 0., 1.);
    vec3 cr = mix(C(236., 203., 146.), C(222., 166., 92.), smoothstep(.05, .45, bake));
    cr = mix(cr, C(194., 122., 54.), smoothstep(.4, .75, bake)); cr = mix(cr, C(148., 82., 34.), smoothstep(.72, 1., bake) * .8);
    float bub = 0., chr = 0.;
    for (int i = 0; i < 56; i++) { vec4 b = uBub[i]; float d = length(p - b.xy) / b.z; float k = max(0., 1. - d * d); bub = max(bub, k); chr = max(chr, k * step(.022, abs(b.w))); }
    cr = mix(cr, C(172., 102., 44.), smoothstep(.1, .6, bub) * .55);
    float cl = smoothstep(.42, .66, fb(w * 1.9 + 60.) + (lg - .5) * .5 + .12 * top) * smoothstep(-.02, .22, t) * (1. - smoothstep(.62, .95, t));
    vec3 l1 = cells(w * 12. + n2 * .8, .14, .52), l2 = cells(w * 27. + n2, .12, .5);
    float e1 = l1.x + (n4 - .5) * .55, e2 = l2.x + (n4 - .5) * .5;
    float s1 = step(1. - .42 * cl, l1.z), s2 = step(1. - .5 * cl * cl - .03, l2.z);
    float halo = max(s1 * smoothstep(2.1, .6, e1), s2 * smoothstep(2.2, .6, e2) * .7);
    float core = max(s1 * smoothstep(1.15, .25, e1) * (.55 + .45 * l1.y), s2 * smoothstep(1.2, .2, e2) * (.35 + .5 * l2.y));
    float ch2 = smoothstep(.38, .8, chr + (n3 - .5) * .5); halo = max(halo, smoothstep(.15, .5, chr) * .8); core = max(core, ch2);
    cr = mix(cr, C(134., 74., 32.), halo * .72); cr = mix(cr, C(52., 28., 16.), core * .92);
    cr = mix(cr, C(104., 74., 50.), ch2 * smoothstep(.42, .7, n3) * .4);                                 // אפר דק על החרוך
    float fl = smoothstep(.45, .7, fb(w * 6. + 90.)) * (smoothstep(.45, .85, t) * .75 + .12);
    cr = mix(cr, C(243., 232., 210.), fl * smoothstep(.35, .7, fb(w * 34.)) * .55);
    cr = mix(cr, cr * mix(vec3(1.), uKind == 0 ? vec3(1., .66, .5) : vec3(1., .9, .72), .8), (1. - smoothstep(0., .16, t)));   // רוטב שנספג בשפה
    float hC = .004 * n3 + .0045 * n4 + .005 * core * (1. - ch2) + .006 * (1. - smoothstep(0., .5, abs(fb(w * 6.5 + 44.) - .5) * 8.)) * -.35;
    float rC = .74 + .14 * n3 - .16 * smoothstep(.4, .8, bake) * (1. - core);

    vec3 baked = mix(inn, cr, rimK); float hBk = mix(hB, hC, rimK), rBk = mix(rB, rC, rimK);
    if (uPass == 0) gl_FragColor = vec4(pow(raw, vec3(1. / 2.2)), 1.);
    else if (uPass == 1) gl_FragColor = vec4(pow(sauce, vec3(1. / 2.2)), eN);
    else if (uPass == 2) gl_FragColor = vec4(pow(baked, vec3(1. / 2.2)), clamp(mix(1. - dome * .6 - hot * .35, 1. - core * .8, rimK) * .7 + n1 * .3, 0., 1.));
    else if (uPass == 3) gl_FragColor = vec4(hRaw, hS, hBk, rBk);
    else gl_FragColor = vec4(hBk / ${HMAX.toFixed(3)}, 0., 0., 1.);
  }`;

const KIND = { red: 0, white: 1, rosa: 2, pesto: 3, bianca: 4, tint: 5 };
const SAUCE = {                                    // שלושה גוונים (לינארי) וכמה גבינה מכסה
  red: ['#bb2c10', '#a01d0a', '#d2481c', 0.13], white: ['#f3ead4', '#ead9b4', '#fbf6e8', 0.12],
  rosa: ['#e0743c', '#cf5a28', '#efa06a', 0.03], pesto: ['#66821f', '#4c6a14', '#8ba038', -0.05], bianca: ['#f0e6cc', '#e4cfa2', '#faf3e2', 0.05],
  tint: ['#8a4a20', '#6a3412', '#a86434', 0.05]   // רוטב בצבע חופשי (דף הסדנה)
};

/* ---------- צורת הקרום: a = זווית, s = 0 בגבול הרוטב .. 1 בתחתית מבחוץ ---------- */
function makeShape(seed) {
  const r = rng((seed * 1000 + 77) | 0), bubs = [];
  for (let i = 0; i < 56; i++) {
    const big = i < 13, a = r() * TAU, s = big ? 0.2 + r() * 0.3 : 0.12 + r() * 0.5, rad = big ? 0.05 + r() * 0.05 : 0.016 + r() * 0.026;
    const h = (big ? 0.022 + r() * 0.03 : 0.008 + r() * 0.012) * (big && r() < 0.35 ? 0.7 : 1), rho = RS + s * (1 - RS);
    bubs.push([Math.cos(a) * rho, Math.sin(a) * rho, rad, big && r() < 0.45 ? h * 0.35 : h]);   // הגבוהות גם נחרכות
  }
  function at(rho, a, baked) {
    const ca = Math.cos(a), sa = Math.sin(a);
    if (rho <= RS) { const k = rho / RS; return [ca * FLAT * k, Y0 + (fbm(ca * k * 3 + seed, sa * k * 3, 1.5) - 0.5) * 0.016 * (baked ? 1.3 : 0.7), sa * FLAT * k]; }
    const s = (rho - RS) / (1 - RS);
    const wob = fbm(ca * 1.6 + seed, sa * 1.6, 4.2) - 0.5, wob2 = fbm(ca * 5 + seed, sa * 5, 8.8) - 0.5;
    const hw = baked ? 0.158 * (1 + wob * 0.32 + wob2 * 0.12) : 0.125 * (1 + wob * 0.25), hh = baked ? 0.125 * (1 + wob * 0.6 + wob2 * 0.4) : 0.066 * (1 + wob * 0.4);
    const cy = baked ? 0.088 + wob * 0.03 : 0.056, rc = FLAT + hw * 0.97 + (fbm(ca * 1.1, sa * 1.1, seed) - 0.5) * 0.05;
    const phi = lerp(Math.PI + 0.32, -1.15, s), sq = 0.86;                                         // מהשפה הפנימית, מעל הגב ועד התחתית
    let x = Math.sign(Math.cos(phi)) * Math.pow(Math.abs(Math.cos(phi)), sq) * hw, y = Math.sign(Math.sin(phi)) * Math.pow(Math.abs(Math.sin(phi)), sq) * hh;
    let rr = rc + x, yy = cy + y;
    const k = smooth(0, 0.13, s); rr = lerp(FLAT * (rho / RS), rr, k); yy = lerp(Y0, yy, k);
    if (baked) {
      const px = ca * rho, pz = sa * rho; let b = 0;
      for (const q of bubs) { const d = Math.hypot(px - q[0], pz - q[1]) / q[2]; if (d < 1) b = Math.max(b, q[3] * Math.pow(1 - d * d, 1.3)); }
      const n = (vnoise(ca * 11 + seed, sa * 11, s * 5) - 0.5) * 0.026 + (vnoise(ca * 27 + seed, sa * 27, s * 9) - 0.5) * 0.012 + b;
      rr += Math.cos(phi) * n * k; yy += Math.max(0, Math.sin(phi)) * n * k * 1.15;
    }
    return [ca * rr, Math.max(0.004, yy), sa * rr];
  }
  return { at, bubs };
}

let QUAD = null;
function bakeQuad() {
  if (QUAD) return QUAD;
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = { uSeed: { value: 0 }, uCover: { value: 0 }, uKind: { value: 0 }, uPass: { value: 0 }, uBub: { value: Array.from({ length: 56 }, () => new THREE.Vector4()) }, uS0: { value: new THREE.Color() }, uS1: { value: new THREE.Color() }, uS2: { value: new THREE.Color() } };
  const m = new THREE.ShaderMaterial({ uniforms: u, fragmentShader: FRAG, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  return (QUAD = { sc, cam, u });
}

/* ---------- יצירת גוף פיצה ---------- */
export function makePizzaBody(renderer, { kind = 'red', seed = 1, size = 1536, NA = 288, NR = 104, tint = null, cover = null } = {}) {
  const shape = makeShape(seed);
  const rt = (type = THREE.UnsignedByteType, s = size) => { const t = new THREE.WebGLRenderTarget(s, s, { depthBuffer: false, type }); t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.anisotropy = 8; return t; };
  const T = { raw: rt(THREE.UnsignedByteType, size >> 1), sauce: rt(), baked: rt(), h: rt(THREE.HalfFloatType) }, probe = new THREE.WebGLRenderTarget(128, 128, { depthBuffer: false });
  const hBuf = new Uint8Array(128 * 128 * 4);
  let curKind = null;
  function setKind(k) {
    if (k === curKind || !SAUCE[k]) return; const first = curKind === null; curKind = k;
    const q = bakeQuad(), u = q.u, S = [...SAUCE[k]]; if (tint) tint.forEach((c, i) => { S[i] = c; }); if (cover !== null) S[3] = cover;
    u.uSeed.value = seed; u.uKind.value = KIND[k]; u.uCover.value = S[3]; u.uS0.value.set(S[0]); u.uS1.value.set(S[1]); u.uS2.value.set(S[2]);
    shape.bubs.forEach((b, i) => u.uBub.value[i].set(b[0], -b[1], b[2], b[3]));
    const old = renderer.getRenderTarget(), pass = (i, t) => { u.uPass.value = i; renderer.setRenderTarget(t); renderer.render(q.sc, q.cam); };
    if (first) pass(0, T.raw);
    pass(1, T.sauce); pass(2, T.baked); pass(3, T.h); pass(4, probe);
    renderer.readRenderTargetPixels(probe, 0, 0, 128, 128, hBuf); renderer.setRenderTarget(old);
  }
  setKind(kind);

  /* צל מגע: כתם רך מתחת לכל תוספת */
  const cc = cnv(256, 256), cx = cc.getContext('2d'), ct = new THREE.CanvasTexture(cc);
  function setContacts(list) {                         // [{x,z,r,k}]
    cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.fillRect(0, 0, 256, 256);
    for (const o of list) {
      const s = 128 / (ARC * 1.02), px = 128 + o.x * s, py = 128 + o.z * s, r = o.r * s * 1.55, g = cx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(30,12,4,${0.62 * o.k})`); g.addColorStop(0.5, `rgba(30,12,4,${0.46 * o.k})`); g.addColorStop(1, 'rgba(30,12,4,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(px, py, r, 0, 7); cx.fill();
    }
    ct.needsUpdate = true;
  }
  setContacts([]);

  /* גאומטריה: רשת קוטבית, מצב נא + מצב אפוי */
  const rhos = []; const NI = Math.round(NR * 0.52);
  for (let j = 0; j <= NI; j++) rhos.push(RS * Math.pow(j / NI, 0.8)); for (let j = 1; j <= NR - NI; j++) rhos.push(RS + (1 - RS) * (j / (NR - NI)));
  const build = (baked) => {
    const pos = new Float32Array((NA + 1) * (NR + 1) * 3), uv = new Float32Array((NA + 1) * (NR + 1) * 2);
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NR; j++) {
      const a = ((i % NA) / NA) * TAU, q = shape.at(rhos[j], a, baked), k = i * (NR + 1) + j; pos.set(q, k * 3);
      uv[k * 2] = 0.5 + Math.cos(a) * rhos[j] / 2.04; uv[k * 2 + 1] = 0.5 - Math.sin(a) * rhos[j] / 2.04;
    }
    return { pos, uv };
  };
  const index = (i0, n) => { const idx = []; for (let q = 0; q < n; q++) { const i = ((i0 + q) % NA + NA) % NA; for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; if (j) idx.push(a, b, a + 1); idx.push(b, b + 1, a + 1); } } return idx; };
  const A = build(false), B = build(true), all = index(0, NA);
  const normals = (pos) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(all); g.computeVertexNormals(); const n = g.attributes.normal;
    for (let j = 0; j <= NR; j++) { const b = NA * (NR + 1) + j, x = n.getX(j) + n.getX(b), y = n.getY(j) + n.getY(b), z = n.getZ(j) + n.getZ(b), l = Math.hypot(x, y, z); n.setXYZ(j, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    for (let i = 0; i <= NA; i++) n.setXYZ(i * (NR + 1), 0, 1, 0);
    return n;
  };
  const geo = new THREE.BufferGeometry(), nA = normals(A.pos), nB = normals(B.pos), sub = (x, y) => x.map((v, i) => v - y[i]);
  geo.setAttribute('position', new THREE.BufferAttribute(A.pos, 3)); geo.setAttribute('normal', nA); geo.setAttribute('uv', new THREE.BufferAttribute(A.uv, 2));
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [new THREE.BufferAttribute(sub(B.pos, A.pos), 3)]; geo.morphAttributes.normal = [new THREE.BufferAttribute(sub(nB.array, nA.array), 3)];
  geo.setIndex(all); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.1, 0), 1.75);

  /* חומר */
  const U = { tRaw: { value: T.raw.texture }, tSauce: { value: T.sauce.texture }, tBaked: { value: T.baked.texture }, tH: { value: T.h.texture }, tC: { value: ct }, uBake: { value: 0 }, uSauce: { value: 0 } };
  const patch = (m) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec2 vP; uniform sampler2D tH, tSauce; uniform float uBake, uSauce;`)
        .replace('#include <displacementmap_vertex>', `vP = uv; { vec4 h = texture2D(tH, uv); float rho = length(uv - .5) * 2.04; float e = texture2D(tSauce, uv).a;
          float ms = smoothstep(0., .03, uSauce * ${(RS + 0.012).toFixed(3)} + (e - .5) * .1 - rho);
          transformed += normalize(objectNormal) * mix(mix(h.r, h.g, ms), h.b, uBake); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vP; uniform sampler2D tRaw, tSauce, tBaked, tH, tC; uniform float uBake, uSauce; float gMs, gKb; vec4 gH;`)
        .replace('#include <map_fragment>', `{ vec4 S = texture2D(tSauce, vP), K = texture2D(tBaked, vP); float rho = length(vP - .5) * 2.04;
          gMs = smoothstep(0., .02, uSauce * ${(RS + 0.012).toFixed(3)} + (S.a - .5) * .1 - rho);
          gKb = smoothstep(K.a * .62, K.a * .62 + .38, uBake); gH = texture2D(tH, vP);
          vec3 c = mix(pow(texture2D(tRaw, vP).rgb, vec3(2.2)), pow(S.rgb, vec3(2.2)), gMs);
          c = mix(c, pow(K.rgb, vec3(2.2)), gKb);
          diffuseColor.rgb *= c * pow(texture2D(tC, vP).rgb, vec3(2.2)); }`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(.86, .36, gMs), gH.a, gKb);`)
        .replace('#include <normal_fragment_maps>', `{ vec3 wt = vec3((1. - gMs) * (1. - gKb), gMs * (1. - gKb), gKb); vec2 dx = dFdx(vP), dy = dFdy(vP);
          float h0 = dot(gH.rgb, wt), hx = dot(texture2D(tH, vP + dx).rgb, wt) - h0, hy = dot(texture2D(tH, vP + dy).rgb, wt) - h0;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
          vec3 gr = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gr); }`);
    };
    m.customProgramCacheKey = () => 'pizzaBody';
    m.clone = () => patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: m.envMapIntensity, side: m.side, transparent: m.transparent }));
    return m;
  };
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 1 })); mat.envMapIntensity = 1;
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.morphTargetInfluences = [0]; mesh.morphTargetDictionary = {};
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.42, 96), new THREE.MeshStandardMaterial({ color: '#b98a50', roughness: 0.9, side: THREE.DoubleSide })); base.rotation.x = -Math.PI / 2; base.position.y = 0.004;
  mesh.userData.wedgeGeo = (a0, span) => {             // רק המשולשים של הפלח
    const st = TAU / NA, i0 = Math.floor(a0 / st) - 1, n = Math.min(NA, Math.ceil(span / st) + 3), g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); g.morphTargetsRelative = true; g.morphAttributes = geo.morphAttributes; g.boundingSphere = geo.boundingSphere; g.setIndex(index(i0, n)); return g;
  };
  /* גובה פני הפיצה בנקודה (באזור הרוטב) */
  function heightAt(x, z) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), rho = Math.min(0.99, r / ARC), q = shape.at(Math.min(rho, RS), a, U.uBake.value > 0.5);
    const i = Math.max(0, Math.min(127, Math.round((0.5 + Math.cos(a) * rho / 2.04) * 127))), j = Math.max(0, Math.min(127, Math.round((0.5 - Math.sin(a) * rho / 2.04) * 127)));
    return q[1] + (hBuf[(j * 128 + i) * 4] / 255) * HMAX;
  }
  /* דופן חתך: פירור אוורירי בין התחתית לפני השטח */
  let crumbMat = null;
  function cutFace(a) {
    const N = NR, pos = [], uv = [], idx = [], ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j <= N; j++) { const q = shape.at(rhos[j], a, true), r = Math.hypot(q[0], q[2]), y = q[1] + (rhos[j] < RS ? 0.03 : 0); pos.push(ca * r, 0.004, sa * r, ca * r, y, sa * r); uv.push(r / 0.8, 0, r / 0.8, y / 0.8); }
    for (let j = 0; j < N; j++) idx.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 1, j * 2 + 2, j * 2 + 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (!crumbMat) {
      const c = cnv(512, 512), x = c.getContext('2d'), r = rng(9); x.fillStyle = '#ecd6a8'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) { const s = Math.pow(r(), 2.4) * 26 + 2, px = r() * 512, py = r() * 512; x.fillStyle = `rgba(${150 + r() * 40},${104 + r() * 30},${54 + r() * 20},${0.25 + r() * 0.4})`; x.beginPath(); x.ellipse(px, py, s, s * (0.5 + r() * 0.4), 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,240,208,.5)'; x.beginPath(); x.ellipse(px, py + s * 0.35, s * 0.8, s * 0.25, 0, 0, 7); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      crumbMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide });
    }
    return new THREE.Mesh(g, crumbMat);
  }
  return {
    mesh, base, U, heightAt, setContacts, cutFace, setKind,
    get kind() { return curKind; },
    setSauce(v) { U.uSauce.value = v; },
    setBake(t) { U.uBake.value = t; mesh.morphTargetInfluences[0] = smooth(0, 0.7, t); base.material.color.set('#e2cba0').lerp(new THREE.Color('#a8713a'), t); },
    dispose() { Object.values(T).forEach((t) => t.dispose()); probe.dispose(); ct.dispose(); geo.dispose(); mat.dispose(); }
  };
}
