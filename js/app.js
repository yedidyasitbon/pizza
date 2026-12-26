import { cfg, nextSaleDate, closeDate, ymd, heDate, heDay, money, fmtPhone, fetchSlotCounts, sendOrder, fetchStatus, applyStatus } from './common.js?v=79';

const $ = (s, el = document) => el.querySelector(s);
const panel = $('#panel');
const P = cfg.showPrices;
const MAXT = cfg.maxToppings || 99;
const FREE = cfg.freeToppings ?? 3, EXTRA = cfg.extraToppingPrice ?? 3;
let saleDate, saleKey;
const hours = `${cfg.timeSlots[0]} עד ${cfg.timeSlots[cfg.timeSlots.length - 1]}`;
$('#factHours').textContent = hours;
$('#factPrice').textContent = P ? `${money(cfg.bases[0].price)}` : '—';
{
  const ps = [...new Set(cfg.toppings.map((t) => t.price || EXTRA))].sort((a, b) => a - b), low = ps[0];
  const hi = cfg.toppings.filter((t) => (t.price || EXTRA) > low);
  $('#howTop').textContent = `${FREE} כלולות במחיר, כל נוספת ${money(low)}` + (hi.length ? ` (${hi.map((t) => t.name).join(' ו')} ${money(Math.max(...hi.map((t) => t.price)))})` : '') + '.';
}
document.querySelectorAll('.pay .num').forEach((el) => { el.textContent = fmtPhone(cfg.payPhone); });

/* ---------- פרטי המכירה (מתעדכן לפי מצב הפתיחה בדף הניהול) ---------- */
function applySale() {
  saleDate = nextSaleDate();
  saleKey = ymd(saleDate);
  const close = closeDate(saleDate);
  const closeTxt = `${heDay(close)} ${String(close.getHours()).padStart(2, '0')}:${String(close.getMinutes()).padStart(2, '0')}`;
  $('#factDay').textContent = heDate(saleDate);
  $('#factClose').textContent = closeTxt;
  $('#howClose').textContent = `עד ${closeTxt}, למכירה של ${heDate(saleDate)}.`;
  $('#slotDay').textContent = `· ${heDate(saleDate)}`;
  $('#footDate').textContent = `המכירה הקרובה: ${heDate(saleDate)}`;
  $('#closedNote').hidden = cfg.ordersOpen;
  $('#submitBtn').disabled = !cfg.ordersOpen;
}
applySale();
const statusP = fetchStatus().then((st) => {
  const before = saleKey;
  applyStatus(st); applySale();
  if (saleKey !== before) loadSlots();
}).catch((e) => console.warn('status', e));

/* ---------- הסצנה ---------- */
let scene = null;
try {
  const { createPizzaScene } = await import('./scene.js?v=79');
  scene = createPizzaScene($('#pizzaCanvas'), { fadeEl: $('#fade'), onCut: () => { if (!busy) $('#caption').classList.remove('show'); } });
  setTimeout(() => { if (!busy) caption('גררו את הגלגלת כדי לחתוך', 7000); }, 1200);
  if (/[?&]shots\b/.test(location.search)) { window.__scene = scene; window.__startBuild = (id) => startBuild(id); }   // כלי פנימי לצילום תמונות
} catch (e) {
  console.error(e);
  caption('אפשר להזמין כרגיל');
}

/* ---------- מצב ---------- */
const cur = { base: cfg.bases[0].id, toppings: [], special: null };
let cart = [];
try { cart = JSON.parse(sessionStorage.getItem('pizza.cart') || '[]'); } catch {}
const saveCart = () => { try { sessionStorage.setItem('pizza.cart', JSON.stringify(cart)); } catch {} };
const baseById = (id) => cfg.bases.find((b) => b.id === id);
const topById = (id) => cfg.toppings.find((t) => t.id === id);
const topPrice = (id) => topById(id)?.price || EXTRA;
const PASTAS = cfg.pastas || [];
const pastaById = (id) => PASTAS.find((x) => x.id === id) || PASTAS[0];
const isPasta = (c) => c.type === 'pasta';
/* קינוחים: מוצגים כשהם פעילים בהגדרות, או בקישור עם ?dessert (לבדיקה) */
const DESSERTS = (cfg.dessertsLive || /[?&]dessert\b/.test(location.search)) ? (cfg.desserts || []) : [];
const dsById = (id) => (cfg.desserts || []).find((x) => x.id === id) || (cfg.desserts || [])[0];
const isDessert = (c) => c.type === 'dessert';
const dessertImg = (id) => `images/desserts/${id}-top.webp`;
/* לחם שום (תוספת בצד, בלי תוספות): מוצג כשהוא פעיל בהגדרות, או בקישור עם ?sides */
const SIDES = (cfg.sidesLive || /[?&]sides\b/.test(location.search)) ? (cfg.sides || []) : [];
const sdById = (id) => (cfg.sides || []).find((x) => x.id === id) || (cfg.sides || [])[0];
const isBread = (c) => c.type === 'side';
const sideImg = (id) => `images/sides/${id}-top.webp?v=79`;
/* פיצות מיוחדות: מוצגות כשהן פעילות בהגדרות, או בקישור עם ?specials (לבדיקה) */
const SPECIALS = (cfg.specialsLive || /[?&]specials\b/.test(location.search)) ? (cfg.specials || []) : [];
const spById = (id) => SPECIALS.find((x) => x.id === id) || (cfg.specials || []).find((x) => x.id === id);
const topName = (id) => topById(id)?.name || cfg.specialToppingNames?.[id] || id;
const pizzaPrice = (p) => isBread(p) ? sdById(p.id).price : isDessert(p) ? dsById(p.id).price : isPasta(p) ? pastaById(p.sauce).price : p.special ? spById(p.special).price : baseById(p.base).price + p.toppings.slice(FREE).reduce((s, id) => s + topPrice(id), 0);
const pizzaDesc = (p) => isBread(p) ? sdById(p.id).desc : isDessert(p) ? dsById(p.id).desc : isPasta(p) ? pastaById(p.sauce).desc : p.special ? spById(p.special).desc : (p.toppings.length ? p.toppings.map((id) => topById(id).name).join(' · ') : 'בלי תוספות');
const itemName = (c) => isBread(c) ? sdById(c.id).name : isDessert(c) ? dsById(c.id).name : isPasta(c) ? `פסטה ${pastaById(c.sauce).name}` : c.special ? spById(c.special).name : `מגש ${baseById(c.base).name}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- בסיס ---------- */
$('#bases').innerHTML = cfg.bases.map((b) => `
  <button type="button" class="opt" role="radio" data-id="${b.id}" aria-checked="${b.id === cur.base}">
    <span class="tick"></span>
    <span><span class="opt-name">${esc(b.name)}</span><span class="opt-desc">${esc(b.desc)}</span></span>
    <span class="opt-price"></span>
  </button>`).join('');
$('#bases').addEventListener('click', (e) => {
  const b = e.target.closest('.opt'); if (!b || (busy && !introP)) return;
  skipAhead();
  cur.base = b.dataset.id; cur.special = null;
  document.querySelectorAll('#bases .opt').forEach((x) => x.setAttribute('aria-checked', x === b));
  scene?.setBase(cur.base);
  updatePrice();
});

/* ---------- תוספות (עד MAXT) ---------- */
$('#toppings').innerHTML = cfg.toppings.map((t) => `
  <button type="button" class="opt" data-id="${t.id}" aria-pressed="false">
    <span class="tick"></span>
    <span><span class="opt-name">${esc(t.name)}</span>${t.desc ? `<span class="opt-desc">${esc(t.desc)}</span>` : ''}</span>
    <span class="opt-price"></span>
  </button>`).join('');
$('#toppings').addEventListener('click', (e) => {
  const b = e.target.closest('.opt'); if (!b || (busy && !introP)) return;
  skipAhead();
  const id = b.dataset.id, on = !cur.toppings.includes(id);
  if (on && cur.toppings.length >= MAXT) { toast(`עד ${MAXT} תוספות למגש`); return; }
  cur.toppings = on ? [...cur.toppings, id] : cur.toppings.filter((x) => x !== id);
  syncToppings();
  scene?.setToppings(cur.toppings);
  updatePrice();
});
function syncToppings() {
  const full = cur.toppings.length >= MAXT;
  document.querySelectorAll('#toppings .opt').forEach((b) => {
    const on = cur.toppings.includes(b.dataset.id);
    b.setAttribute('aria-pressed', on);
    const extra = on ? cur.toppings.indexOf(b.dataset.id) >= FREE : cur.toppings.length >= FREE;
    b.querySelector('.opt-price').textContent = P && extra ? `+${money(topPrice(b.dataset.id))}` : '';
    b.setAttribute('aria-disabled', full && !on);
  });
  const c = $('#topCount');
  const n = cur.toppings.length;
  c.textContent = n <= FREE ? `${n} מתוך ${FREE} כלולות` : `${FREE} כלולות + ${n - FREE}`;
  c.classList.toggle('full', full);
}
function updatePrice() { $('#priceNow').innerHTML = P ? `<b>${money(pizzaPrice(cur))}</b> למגש` : ''; }
syncToppings(); updatePrice();

/* ---------- כיתוב על הבמה ---------- */
var capTimer;
function caption(text, ms) {
  const c = $('#caption'); c.textContent = text; c.classList.add('show');
  clearTimeout(capTimer); if (ms) capTimer = setTimeout(() => c.classList.remove('show'), ms);
}

/* ---------- פתיחה: תהליך ההכנה ---------- */
let busy = false;
const INTRO = { dough: 'כדור בצק שתפח 24 שעות', stretch: 'פותחים את הבצק', cheese: 'גבינה', ready: 'התוספות שלכם' };
let introP = null;
/* לחיצה על תוספת/בסיס באמצע הפתיחה מדלגת עליה */
function skipAhead() { if (introP) scene?.fastForward(); }
$('#startBtn').addEventListener('click', () => startBuild(null));
async function startBuild(spId) {
  if (spId) pickSpecial(spId, true); else if (cur.special) pickCustom(true);
  setMode('build'); busy = true;
  if (scene) {
    introP = scene.playIntro((s) => caption(s === 'sauce' ? sauceCap() : INTRO[s], s === 'ready' ? 2200 : 0));
    await introP; introP = null;
  }
  busy = false;
  scene?.setToppings(cur.toppings);
}
const sauceCap = () => cur.special ? spById(cur.special).sauceName : cur.base === 'red' ? 'רוטב עגבניות' : 'רוטב שמנת ושום';

/* ---------- פיצות מיוחדות ---------- */
const sauceKind = () => cur.special ? spById(cur.special).sauce : cur.base;
function syncSpecialUI() {
  panel.classList.toggle('is-special', !!cur.special);
  document.querySelectorAll('#spOpts .opt').forEach((x) => x.setAttribute('aria-checked', x.dataset.id === (cur.special || '')));
  const sp = cur.special && spById(cur.special);
  $('#spInfo').hidden = !sp;
  if (sp) $('#spInfo').innerHTML = `<b>${esc(sp.name)}</b>${esc(sp.desc)}`;
  syncToppings(); updatePrice();
}
// quiet = לפני הפתיחה (בלי הנפשת החלפת רוטב)
function pickSpecial(id, quiet) {
  const sp = spById(id); if (!sp) return;
  cur.special = id; cur.toppings = [...sp.toppings];
  syncSpecialUI();
  if (quiet) scene?.setSauceKind?.(sp.sauce); else scene?.setBase(sp.sauce);
  scene?.setToppings(cur.toppings);
}
function pickCustom(quiet) {
  cur.special = null; cur.toppings = [];
  syncSpecialUI();
  if (quiet) scene?.setSauceKind?.(cur.base); else scene?.setBase(cur.base);
  scene?.setToppings(cur.toppings);
}
if (SPECIALS.length) {
  $('#specialsIntro').hidden = false; $('#spBuild').hidden = false;
  $('#spCards').innerHTML = SPECIALS.map((x) => `
    <button type="button" class="sp-card" data-id="${x.id}"><img class="sp-img" src="images/specials/${x.id}.webp?v=79" alt="" loading="lazy" onerror="this.remove()"><b>${esc(x.name)}</b><span class="sp-price">${P ? money(x.price) : ''}</span><span class="sp-desc">${esc(x.desc)}</span></button>`).join('');
  $('#spCards').addEventListener('click', (e) => { const b = e.target.closest('.sp-card'); if (b && !busy) startBuild(b.dataset.id); });
  $('#spOpts').innerHTML = [{ id: '', name: 'הרכבה אישית', desc: 'בסיס ותוספות לבחירה', price: cfg.bases[0].price }, ...SPECIALS].map((x) => `
    <button type="button" class="opt" role="radio" data-id="${x.id}" aria-checked="${!x.id}">
      <span class="tick"></span>
      <span><span class="opt-name">${esc(x.name)}</span><span class="opt-desc">${esc(x.desc)}</span></span>
      <span class="opt-price">${P && x.price ? money(x.price) : ''}</span>
    </button>`).join('');
  $('#spOpts').addEventListener('click', (e) => {
    const b = e.target.closest('.opt'); if (!b || (busy && !introP)) return;
    if ((b.dataset.id || null) === cur.special) return;
    skipAhead();
    if (b.dataset.id) pickSpecial(b.dataset.id); else pickCustom();
  });
}
function setMode(m) {
  panel.dataset.mode = m;
  if (matchMedia('(max-width: 860px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- שעון אפייה דרמטי ---------- */
const TICKS = 18;
let lastTick = -1;
function timerStart() {
  const m = $('#ovenMeter'), g = $('#ovenTicks');
  if (!g.children.length) {
    for (let i = 0; i < TICKS; i++) {
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
      l.setAttribute('x1', 60 + Math.cos(a) * 46); l.setAttribute('y1', 60 + Math.sin(a) * 46);
      l.setAttribute('x2', 60 + Math.cos(a) * 54); l.setAttribute('y2', 60 + Math.sin(a) * 54);
      g.appendChild(l);
    }
  }
  [...g.children].forEach((l) => l.classList.remove('lit'));
  lastTick = -1; $('#ovenSec').textContent = '90';
  $('#ovenRing').style.strokeDashoffset = 0;
  m.classList.remove('end'); m.hidden = false;
}
function timerTick(p) {
  const k = Math.min(TICKS, Math.floor(p * TICKS + 0.001));
  $('#ovenRing').style.strokeDashoffset = (p * 339.3).toFixed(1);
  if (k === lastTick) return;
  lastTick = k;
  [...$('#ovenTicks').children].forEach((l, i) => l.classList.toggle('lit', i < k));
  const num = $('#ovenSec');
  num.textContent = String(90 - k * 5);
  const m = $('#ovenMeter');
  m.classList.remove('tick'); void m.offsetWidth; m.classList.add('tick');
  if (k >= TICKS - 3) m.classList.add('hot');
}
function timerEnd() {
  const m = $('#ovenMeter');
  m.classList.add('end'); $('#ovenSec').textContent = '0';
  setTimeout(() => { m.hidden = true; m.classList.remove('end', 'hot', 'tick'); }, 1300);
}

/* ---------- לטאבון ---------- */
$('#bakeBtn').addEventListener('click', async () => {
  if (introP) { skipAhead(); await introP; await new Promise((r) => setTimeout(r, 900)); }
  if (busy) return;
  if (!cfg.ordersOpen) return toast('ההזמנות סגורות כרגע');
  busy = true;
  const pizza = { base: cur.base, toppings: [...cur.toppings].sort(), ...(cur.special && { special: cur.special }) };
  // נכנס לסל מיד — לא צריך לחכות לאפייה
  let img = scene ? scene.snapshot(240) : null;
  let item = cart.find((c) => !isPasta(c) && (c.special || '') === (pizza.special || '') && c.base === pizza.base && c.toppings.join() === pizza.toppings.join());
  if (item) item.qty++; else { item = { ...pizza, qty: 1, img, uid: Date.now() }; cart.push(item); }
  saveCart(); renderCart();
  toast('נוסף לסל');
  $('#ovenCard').innerHTML = `${img ? `<img src="${img}" alt="">` : ''}<div><b>${esc(itemName(pizza))}</b><div class="c-desc">${esc(pizzaDesc(pizza))}</div></div>`;
  wantMore = false;
  setMode('oven');

  if (scene) {
    scene.setBoxName?.(form.lastName.value);
    await scene.bake((s, p) => {
      if (s === 'baking') { timerStart(); caption('דקה וחצי, 450 מעלות'); }
      if (s === 'bakeProgress') timerTick(p);
      if (s === 'out') { timerEnd(); caption('מוכנה!', 1800); }
      if (s === 'garnish') caption(pizza.toppings.includes('basil') ? 'עלי בזיליקום טריים' : 'מוצרלה בייבי', 1800);
      if (s === 'sliced') img = scene.snapshot(240);   // הפיצה עצמה, לפני שהמכסה נסגר
    });
    if (cart.includes(item)) { item.img = img; saveCart(); renderCart(); }
  }
  if (wantMore) { busy = false; return startNext(); }
  $('#doneCard').innerHTML = `${img ? `<img src="${img}" alt="">` : ''}<div><b>${esc(itemName(pizza))}</b><div class="c-desc">${esc(pizzaDesc(pizza))}</div></div>`;
  caption('בתיאבון', 2200);
  setMode('done');
  busy = false;
});
// "עוד מגש" בזמן האפייה: מדלגים לסוף ומתחילים מגש חדש
let wantMore = false;
$('#ovenMoreBtn').addEventListener('click', () => { wantMore = true; scene?.fastForward(); });
$('#moreBtn').addEventListener('click', () => startNext());
async function startNext() {
  if (busy) return; busy = true;
  if (cur.special) { cur.special = null; scene?.setSauceKind?.(cur.base); }
  cur.toppings = []; syncSpecialUI();
  setMode('build');
  await scene?.newPizza();
  busy = false;
}

/* ---------- עגלה ---------- */
const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#c99050"/><circle cx="32" cy="32" r="23" fill="#962515"/></svg>')}`;
const PASTA_IMG = {};
// תמונה אמיתית (תלת־ממד) של המנה; עד שמוכנה — איור פשוט
let pastaKit = null, pastaMod = null;
function pastaReal() {
  if (pastaKit || !cart.some(isPasta)) return;
  pastaKit = import('./pasta-sketch.js?v=79').then((m) => {
    pastaMod = m;
    for (const p of PASTAS) PASTA_IMG[p.id] = m.renderPlate(120, [p.id]);
    renderCart();
  }).catch((e) => console.warn('pasta img', e));
}
// הערימה בסצנה: כמה מגשים, ואילו קופסאות פסטה מעליהם — תמיד לפי הסל
function syncStack() {
  if (!scene?.setStack) return;
  const pastas = cart.filter(isPasta).flatMap((c) => Array(c.qty).fill(c.sauce));
  scene.setStack(count(), pastaMod ? pastas : [], pastaMod?.makePastaBox, pastaMod?.PASTA_BOX);
}
const pastaImg = (id) => PASTA_IMG[id] ||= `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#b8865a"/><circle cx="32" cy="32" r="25" fill="#9c6c42"/><circle cx="32" cy="32" r="22" fill="${{ cream: '#e6d1a0', rosa: '#df7a3e', pesto: '#9aa64c' }[id] || '#df7a3e'}"/><g fill="none" stroke="#f3dca4" stroke-width="4" stroke-linecap="round" opacity=".75"><path d="M20 26l7 5M33 20l5 7M38 36l7 3M24 40l5-6M30 30l3 6"/></g></svg>`)}`;
// מגשים בלבד (לפי זה מוגבלות השעות); כל הפריטים — לתג בסל
const count = () => cart.reduce((s, c) => s + (c.type ? 0 : c.qty), 0);
const dessertCount = () => cart.reduce((s, c) => s + (isDessert(c) ? c.qty : 0), 0);
const pastaCount = () => cart.reduce((s, c) => s + (isPasta(c) ? c.qty : 0), 0);
const sideCount = () => cart.reduce((s, c) => s + (isBread(c) ? c.qty : 0), 0);
function renderCart() {
  pastaReal();
  $('#cart').innerHTML = cart.map((c, i) => `
    <li data-i="${i}">
      <img src="${isBread(c) ? sideImg(c.id) : isDessert(c) ? dessertImg(c.id) : isPasta(c) ? pastaImg(c.sauce) : c.img || PLACEHOLDER}" alt="">
      <div><div class="c-name">${esc(itemName(c))}</div><div class="c-desc">${esc(pizzaDesc(c))}</div></div>
      <div class="c-side">
        <div class="qty"><button type="button" data-a="plus" aria-label="עוד אחד">+</button><span>${c.qty}</span><button type="button" data-a="minus" aria-label="אחד פחות">−</button></div>
        <button type="button" class="c-del" data-a="del">הסרה</button>
      </div>
    </li>`).join('');
  const n = count(), np = pastaCount(), nd = dessertCount(), nb = sideCount(), all = n + np + nd + nb, total = cart.reduce((s, c) => s + c.qty * pizzaPrice(c), 0);
  $('#cartEmpty').hidden = all > 0;
  $('#cartTotal').hidden = !all;
  const parts = [n && `${n} ${n === 1 ? 'מגש' : 'מגשים'}`, np && `${np} ${np === 1 ? 'פסטה' : 'פסטות'}`, nb && (nb === 1 ? 'לחם שום' : `${nb} לחמי שום`), nd && `${nd} ${nd === 1 ? 'קינוח' : 'קינוחים'}`].filter(Boolean).join(' · ');
  $('#cartTotal').innerHTML = `<span>${parts}</span>${P ? `<b>${money(total)}</b>` : ''}`;
  $('#cartBadge').hidden = !all; $('#cartBadge').textContent = all;
  syncStack();
  renderSlots();
}
$('#cart').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const i = +b.closest('li').dataset.i, c = cart[i];
  if (b.dataset.a === 'plus') c.qty++;
  if (b.dataset.a === 'minus') c.qty = Math.max(1, c.qty - 1);
  if (b.dataset.a === 'del') cart.splice(i, 1);
  saveCart(); renderCart();
});

/* ---------- שעות ---------- */
let slotCounts = {};
async function loadSlots() {
  const k = saleKey; let c = {};
  try { c = await fetchSlotCounts(k); } catch (e) { console.warn('slots', e); }
  if (k !== saleKey) return; // התאריך התחלף בינתיים
  slotCounts = c;
  renderSlots();
}
function renderSlots() {
  const max = cfg.maxPizzasPerSlot, need = Math.max(1, count());
  const chosen = $('#slots input:checked')?.value;
  $('#slots').innerHTML = cfg.timeSlots.map((t) => {
    const left = max ? max - (slotCounts[t] || 0) : Infinity;
    const full = left < need;
    const note = !max ? '' : left <= 0 ? 'מלא' : left <= 3 || full ? `נשארו ${left}` : 'פנוי';
    return `<label class="slot"><input type="radio" name="slot" value="${t}" ${full ? 'disabled' : ''} ${chosen === t && !full ? 'checked' : ''}><span>${t}<i>${note}</i></span></label>`;
  }).join('');
}
loadSlots(); renderCart();

/* ---------- שליחה ---------- */
const form = $('#orderForm');
form.lastName.addEventListener('change', () => scene?.setBoxName?.(form.lastName.value));
// שדות הפרטים בפתיחה ממלאים את טופס ההזמנה (ושם המשפחה מופיע על המגש)
document.querySelectorAll('#who input').forEach((inp) => {
  const target = form[inp.dataset.to];
  if (target.value) inp.value = target.value;
  inp.addEventListener('input', () => { target.value = inp.value; target.classList.remove('bad'); if (inp.dataset.to === 'lastName') scene?.setBoxName?.(inp.value); });
});
form.addEventListener('input', (e) => { e.target.classList?.remove('bad'); });
form.addEventListener('change', (e) => { e.target.closest('.slots,.pays')?.classList.remove('bad'); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (askDessert(() => form.requestSubmit())) return;
  const err = $('#formError'); err.textContent = '';
  await statusP;
  if (!cfg.ordersOpen) { err.textContent = 'ההזמנות סגורות כרגע'; return; }
  const v = Object.fromEntries(new FormData(form).entries());
  const phone = (v.phone || '').replace(/\D/g, '');
  const problems = [];
  if (cart.length && !count() && !pastaCount()) problems.push('לחם שום וקינוח מצטרפים להזמנה עם פיצה או פסטה');
  if (!cart.length) problems.push(cur.toppings.length ? 'המגש עוד לא נכנס לטאבון — לחצו "לטאבון" למעלה' : 'עוד אין מגשים בהזמנה');
  if (!v.firstName?.trim()) { problems.push('חסר שם פרטי'); form.firstName.classList.add('bad'); }
  if (!v.lastName?.trim()) { problems.push('חסר שם משפחה'); form.lastName.classList.add('bad'); }
  if (!/^05\d{8}$/.test(phone)) { problems.push('מספר נייד לא תקין'); form.phone.classList.add('bad'); }
  if (!v.slot) { problems.push('בחרו שעת איסוף'); $('#slots').classList.add('bad'); }
  if (!v.payment) { problems.push('בחרו צורת תשלום'); $('.pays').classList.add('bad'); }
  if (problems.length) { err.textContent = problems[0]; return; }

  const btn = $('#submitBtn'); btn.disabled = true; btn.textContent = 'שולחים…';
  const order = {
    saleDate: saleKey, slot: v.slot,
    firstName: v.firstName.trim(), lastName: v.lastName.trim(), phone,
    payment: v.payment, notes: (v.notes || '').trim(),
    pizzaCount: count(), pastaCount: pastaCount(), dessertCount: dessertCount(), sideCount: sideCount(), total: P ? cart.reduce((s, c) => s + c.qty * pizzaPrice(c), 0) : '',
    // פסטה נשמרת כפריט עם base = "פסטה <רוטב>" ובלי תוספות, כך שדף הניהול והגיליון מציגים אותה כמו מגש
    items: cart.map((c) => isBread(c) ? { type: 'side', base: itemName(c), toppings: [], qty: c.qty, price: pizzaPrice(c) }
      : isDessert(c) ? { type: 'dessert', base: itemName(c), toppings: [], qty: c.qty, price: pizzaPrice(c) }
      : isPasta(c)
      ? { type: 'pasta', base: itemName(c), toppings: [], qty: c.qty, price: pizzaPrice(c) }
      : c.special ? { type: 'special', base: spById(c.special).name, toppings: c.toppings.map(topName), qty: c.qty, price: pizzaPrice(c) }
      : { base: baseById(c.base).name, toppings: c.toppings.map((id) => topById(id).name), qty: c.qty, price: pizzaPrice(c) }),
    itemsText: cart.map((c) => isPasta(c) || isDessert(c) || isBread(c) || c.special ? `${c.qty}× ${itemName(c)}` : `${c.qty}× ${baseById(c.base).name}${c.toppings.length ? ': ' + c.toppings.map((id) => topById(id).name).join(', ') : ''}`).join('\n'),
    createdAt: new Date().toISOString()
  };
  try {
    const res = await sendOrder(order);
    if (!res?.ok) throw new Error(res?.error || 'שגיאה');
    showDone(order, res.orderNo);
    cart = []; saveCart(); renderCart(); form.reset(); loadSlots();
  } catch (e2) {
    console.error(e2);
    err.textContent = e2.message === 'FULL' ? 'השעה הזו התמלאה הרגע — בחרו שעה אחרת' : e2.message === 'CLOSED' ? 'ההזמנות סגורות כרגע' : 'משהו השתבש בשליחה. נסו שוב בעוד רגע.';
    if (e2.message === 'FULL') loadSlots();
  } finally {
    btn.disabled = !cfg.ordersOpen; btn.textContent = 'שליחת ההזמנה';
  }
});

function showDone(o, no) {
  $('#ddNo').textContent = `הזמנה מס׳ ${no} · ${heDate(saleDate)} בשעה ${o.slot}`;
  const amount = P ? ` ${money(o.total)}` : '';
  const what = o.pizzaCount ? 'הפיצה' : 'הפסטה';
  $('#ddBody').innerHTML = o.payment === 'מזומן'
    ? `<p>${what} תהיה מוכנה ב-${o.slot}. באים לאסוף בשעה הזו, ומשלמים במזומן באיסוף.</p>`
    : `<p>${what} תהיה מוכנה ב-${o.slot}. באים לאסוף בשעה הזו.</p><div class="dd-pay"><div>להעביר${amount} ב${o.payment} למספר:</div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="big">${fmtPhone(cfg.payPhone)}</span><button type="button" class="copy" id="copyNum">העתקה</button></div>
        <div class="c-desc">כדאי לרשום בהעברה את השם.</div>
        ${o.payment === 'ביט' && cfg.bitLink ? `<a class="btn btn-fire btn-wide bit-go" href="${cfg.bitLink}" target="_blank" rel="noopener">לתשלום בביט${amount}</a>` : ''}
        ${o.payment === 'פייבוקס' && cfg.payboxLink ? `<a class="btn btn-fire btn-wide bit-go" href="${cfg.payboxLink}" target="_blank" rel="noopener">לתשלום בפייבוקס${amount}</a>` : ''}</div>`;
  $('#copyNum')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cfg.payPhone); toast('המספר הועתק'); } catch { toast(cfg.payPhone); } });
  $('#doneDialog').showModal();
}
$('#ddClose').addEventListener('click', () => $('#doneDialog').close());

/* ---------- פסטה: חלון על גבי האתר ---------- */
const pd = $('#pastaDlg');
let pastaSk = null, pastaSkP = null, pPick = PASTAS[1]?.id || PASTAS[0]?.id, pQ = 1;
$('#pastaOpts').innerHTML = PASTAS.map((x) => `
  <button type="button" class="opt" role="radio" data-id="${x.id}" aria-checked="${x.id === pPick}">
    <span class="tick"></span>
    <span><span class="opt-name">${esc(x.name)}</span><span class="opt-desc">${esc(x.desc)}</span></span>
    <span class="opt-price">${P ? money(x.price) : ''}</span>
  </button>`).join('');
const hasPizza = () => count() > 0 || panel.dataset.mode !== 'intro';
function playPasta() {
  $('#pdCap').textContent = `פנה ${pastaById(pPick).name}`;
  pastaSk?.play(pPick, hasPizza());
}
function pastaView(done) { $('.pd-pick').hidden = done; $('.pd-done').hidden = !done; }
async function openPasta() {
  if (!PASTAS.length) return;
  if (!cfg.ordersOpen) return toast('ההזמנות סגורות כרגע');
  pQ = 1; $('#pdQ').textContent = pQ; pastaView(false);
  pd.showModal();
  if (!pastaSkP) pastaSkP = import('./pasta-sketch.js?v=79').then((m) => { pastaSk = m.createPastaSketch($('#pastaCanvas')); }).catch((e) => { console.error(e); $('.pd-stage').hidden = true; });
  await pastaSkP;
  pastaSk?.resume(); pastaSk?.setName(form.lastName.value);
  playPasta();
}
$('#pastaBtn').addEventListener('click', openPasta);
// תמונת הכפתור: צלחת אמיתית בתלת־ממד (אחרי שהעמוד נטען). אם לא הצליח — נשאר האיור
// חלון "חדש: פסטות" — פעם אחת לכל ביקור, עם תמונה אמיתית של הצלחת
const news = $('#newsDlg');
let newsSeen = false;
try { newsSeen = sessionStorage.getItem('pizza.newsPasta') === '1'; } catch {}
$('#newsList').innerHTML = PASTAS.map((x) => `<li><b>${esc(x.name)}</b>${P ? `<span>${money(x.price)}</span>` : ''}</li>`).join('');
const closeNews = () => { news.close(); try { sessionStorage.setItem(NEWS_KEY, '1'); } catch {} };
$('#newsX').addEventListener('click', closeNews);
$('#newsLater').addEventListener('click', closeNews);
news.addEventListener('click', (e) => { if (e.target === news) closeNews(); });
news.addEventListener('cancel', () => { try { sessionStorage.setItem(NEWS_KEY, '1'); } catch {} });
$('#newsGo').addEventListener('click', () => {
  closeNews();
  if (!NEWS_SP) return openPasta();
  const sec = $('#specialsIntro'); sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
  sec.classList.remove('flash'); void sec.offsetWidth; sec.classList.add('flash');
});
// כשיש פיצות מיוחדות — החלון מציג אותן במקום הפסטות
const NEWS_SP = SPECIALS.length > 0;
if (NEWS_SP) {
  try { newsSeen = sessionStorage.getItem('pizza.newsSpecials') === '1'; } catch {}
  news.setAttribute('aria-label', 'חדש: פיצות מיוחדות');
  $('.news-img').innerHTML = `<div class="news-trio">${SPECIALS.map((x) => `<img src="images/specials/${x.id}.webp?v=79" alt="${esc(x.name)}">`).join('')}</div>`;
  $('.news-body .display').textContent = 'פיצות מיוחדות';
  $('.news-txt').textContent = 'שלוש פיצות שהרכבנו בשבילכם, מוכנות לבחירה';
  $('#newsList').innerHTML = SPECIALS.map((x) => `<li><div><b>${esc(x.name)}</b><small>${esc(x.desc)}</small></div>${P ? `<span>${money(x.price)}</span>` : ''}</li>`).join('');
  $('#newsGo').textContent = 'לבחירת פיצה';
}
// לחם שום חדש: מופיע גם בחלון הפתיחה (גם למי שכבר ראה את החלון של הפיצות המיוחדות)
const NEWS_BR = NEWS_SP && SIDES.length > 0;
if (NEWS_BR) {
  const b = SIDES[0];
  try { newsSeen = sessionStorage.getItem('pizza.newsBread') === '1'; } catch {}
  news.setAttribute('aria-label', `חדש: ${b.name} ופיצות מיוחדות`);
  $('.news-trio')?.classList.add('news-four');
  $('.news-trio')?.insertAdjacentHTML('beforeend', `<img class="news-trio-bread" src="images/sides/${b.id}.webp?v=79" alt="${esc(b.name)}">`);
  $('.news-body .eyebrow').textContent = 'חדש באתר';
  $('.news-body .display').textContent = `${b.name} ופיצות מיוחדות`;
  $('.news-txt').textContent = `${b.name} חם מהטאבון, ושלוש פיצות שהרכבנו בשבילכם`;
  $('#newsList').insertAdjacentHTML('afterbegin', `<li class="news-br"><div><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>${P ? `<span>${money(b.price)}</span>` : ''}</li>`);
}
const NEWS_KEY = NEWS_BR ? 'pizza.newsBread' : NEWS_SP ? 'pizza.newsSpecials' : 'pizza.newsPasta';
function showNews() {
  if (newsSeen || !PASTAS.length || !cfg.ordersOpen || document.querySelector('dialog[open]')) return;
  newsSeen = true; news.showModal();
}
setTimeout(() => import('./pasta-sketch.js?v=79').then((m) => {
  $('#pastaIco').src = m.renderPlate(240);
  if (!newsSeen && !NEWS_SP) { const im = $('#newsImg'); im.src = m.renderPlate(520); im.hidden = false; }
  showNews();
}).catch((e) => { console.warn('plate', e); showNews(); }), 900);
$('#addPastaLink').addEventListener('click', openPasta);
document.querySelectorAll('.more-pasta').forEach((b) => b.addEventListener('click', openPasta));
pd.addEventListener('close', () => pastaSk?.pause());
$('#pdClose').addEventListener('click', () => pd.close());
pd.addEventListener('click', (e) => { if (e.target === pd) pd.close(); }); // לחיצה מחוץ לחלון
$('#pastaOpts').addEventListener('click', (e) => {
  const b = e.target.closest('.opt'); if (!b) return;
  pPick = b.dataset.id;
  document.querySelectorAll('#pastaOpts .opt').forEach((x) => x.setAttribute('aria-checked', x === b));
  playPasta();
});
$('#pdPlus').addEventListener('click', () => { pQ = Math.min(20, pQ + 1); $('#pdQ').textContent = pQ; });
$('#pdMinus').addEventListener('click', () => { pQ = Math.max(1, pQ - 1); $('#pdQ').textContent = pQ; });
$('#pdAdd').addEventListener('click', () => {
  const item = cart.find((c) => isPasta(c) && c.sauce === pPick);
  if (item) item.qty += pQ; else cart.push({ type: 'pasta', sauce: pPick, qty: pQ, uid: Date.now() });
  saveCart(); renderCart(); toast('נוסף לסל');
  $('#pdWhat').textContent = `${pQ > 1 ? pQ + ' × ' : ''}פסטה ${pastaById(pPick).name}${P ? ' · ' + money(pQ * pastaById(pPick).price) : ''}`;
  pastaView(true);
});
$('#pdMore').addEventListener('click', () => { pQ = 1; $('#pdQ').textContent = pQ; pastaView(false); playPasta(); });
$('#pdGo').addEventListener('click', () => pd.close());

/* ---------- קינוח: קלצונה על צלחת, מסתובבת בתלת־ממד ---------- */
const dd = $('#dessertDlg');
let dSk = null, dSkP = null, dQ = 1;
const dPick = () => DESSERTS[0];
function dView(done) { $('.dd-pick').hidden = done; $('.dd-done').hidden = !done; }
async function openDessert() {
  if (!DESSERTS.length) return;
  if (!cfg.ordersOpen) return toast('ההזמנות סגורות כרגע');
  const x = dPick();
  $('#ddsName').textContent = x.name;
  $('#ddsDesc').innerHTML = `${esc(x.desc)}${P ? ` · <b>${money(x.price)}</b>` : ''}`;
  dQ = 1; $('#ddsQ').textContent = dQ; dView(false);
  if (!dd.open) dd.showModal();
  if (!dSkP) dSkP = import('./dessert-sketch.js?v=79').then((m) => { dSk = m.createDessertSketch($('#dessertCanvas')); }).catch((e) => { console.error(e); dd.querySelector('canvas').hidden = true; });
  await dSkP;
  dSk?.resume();
  if (dSk) requestAnimationFrame(() => setTimeout(() => dd.querySelector('.pd-stage').classList.remove('wait'), 60));
}
if (DESSERTS.length) {
  $('#dessertBtn').hidden = false; $('#addDessertLink').hidden = false;
  $('#dessertBtn').addEventListener('click', openDessert);
  $('#addDessertLink').addEventListener('click', openDessert);
}
dd.addEventListener('close', () => dSk?.pause());
$('#ddsClose').addEventListener('click', () => dd.close());
dd.addEventListener('click', (e) => { if (e.target === dd) dd.close(); });
$('#ddsPlus').addEventListener('click', () => { dQ = Math.min(20, dQ + 1); $('#ddsQ').textContent = dQ; });
$('#ddsMinus').addEventListener('click', () => { dQ = Math.max(1, dQ - 1); $('#ddsQ').textContent = dQ; });
$('#ddsAdd').addEventListener('click', () => {
  const x = dPick(), item = cart.find((c) => isDessert(c) && c.id === x.id);
  if (item) item.qty += dQ; else cart.push({ type: 'dessert', id: x.id, qty: dQ, uid: Date.now() });
  saveCart(); renderCart(); toast('נוסף לסל');
  $('#ddsWhat').textContent = `${dQ > 1 ? dQ + ' × ' : ''}${x.name}${P ? ' · ' + money(dQ * x.price) : ''}`;
  dView(true);
});
$('#ddsMore').addEventListener('click', () => { dQ = 1; $('#ddsQ').textContent = dQ; dView(false); });
$('#ddsGo').addEventListener('click', () => dd.close());

/* ---------- לחם שום: הנפשת הכנה בתלת־ממד, כמות והוספה לסל ---------- */
const bd = $('#breadDlg');
let bSk = null, bSkP = null, bQ = 1;
const BR_CAP = { oil: 'שמן זית', garlic: 'שום ועשבי תיבול', bake: 'לטאבון', done: '' };
const bPick = () => SIDES[0];
function bView(done) { $('.br-pick').hidden = done; $('.br-done').hidden = !done; }
async function openBread() {
  if (!SIDES.length) return;
  if (!cfg.ordersOpen) return toast('ההזמנות סגורות כרגע');
  const x = bPick();
  $('#brName').textContent = x.name;
  $('#brDesc').innerHTML = `${esc(x.desc)}${P ? ` · <b>${money(x.price)}</b>` : ''}`;
  bQ = 1; $('#brQ').textContent = bQ; bView(false);
  if (!bd.open) bd.showModal();
  if (!bSkP) bSkP = import('./bread-sketch.js?v=79').then((m) => { bSk = m.createBreadSketch($('#breadCanvas'), (s) => { $('#brCap').textContent = BR_CAP[s] || ''; }); })
    .catch((e) => { console.error(e); const st = bd.querySelector('.pd-stage'); st.querySelector('canvas').hidden = true; });   // בלי תלת־ממד: נשארת התמונה
  await bSkP;
  if (bd.open) bSk?.resume(); else bSk?.pause();
  if (bSk) requestAnimationFrame(() => setTimeout(() => bd.querySelector('.pd-stage').classList.remove('wait'), 60));
}
if (SIDES.length) {
  $('#breadBtn').hidden = false; $('#addBreadLink').hidden = false;
  $('#breadBtn').addEventListener('click', openBread);
  $('#addBreadLink').addEventListener('click', openBread);
}
bd.addEventListener('close', () => bSk?.pause());
$('#brClose').addEventListener('click', () => bd.close());
bd.addEventListener('click', (e) => { if (e.target === bd) bd.close(); });
$('#brPlus').addEventListener('click', () => { bQ = Math.min(20, bQ + 1); $('#brQ').textContent = bQ; });
$('#brMinus').addEventListener('click', () => { bQ = Math.max(1, bQ - 1); $('#brQ').textContent = bQ; });
$('#brAdd').addEventListener('click', () => {
  const x = bPick(), item = cart.find((c) => isBread(c) && c.id === x.id);
  if (item) item.qty += bQ; else cart.push({ type: 'side', id: x.id, qty: bQ, uid: Date.now() });
  saveCart(); renderCart(); toast('נוסף לסל');
  $('#brWhat').textContent = `${bQ > 1 ? bQ + ' × ' : ''}${x.name}${P ? ' · ' + money(bQ * x.price) : ''}`;
  bView(true);
});
$('#brMore').addEventListener('click', () => { bQ = 1; $('#brQ').textContent = bQ; bView(false); bSk?.play(); });
$('#brGo').addEventListener('click', () => bd.close());

/* ---------- "משהו מתוק?" — פעם אחת בביקור, כשמגיעים להשלמת ההזמנה בלי קינוח ---------- */
const ask = $('#dessertAsk');
let askSeen = false, askThen = null;
try { askSeen = sessionStorage.getItem('pizza.askDessert') === '1'; } catch {}
if (DESSERTS.length) $('#askTxt').textContent = `${DESSERTS[0].name} חמה מהטאבון: ${DESSERTS[0].desc}${P ? ` · ${money(DESSERTS[0].price)}` : ''}`;
// מחזיר true אם החלון נפתח (והפעולה תמשיך אחרי הבחירה)
function askDessert(then) {
  if (askSeen || !DESSERTS.length || dessertCount() || !(count() + pastaCount()) || document.querySelector('dialog[open]')) return false;
  askSeen = true; try { sessionStorage.setItem('pizza.askDessert', '1'); } catch {}
  askThen = then; ask.showModal(); return true;
}
const askDone = (go) => { ask.close(); const f = askThen; askThen = null; if (go) f?.(); };
$('#askNo').addEventListener('click', () => askDone(true));
$('#askX').addEventListener('click', () => askDone(true));
ask.addEventListener('cancel', (e) => { e.preventDefault(); askDone(true); });
$('#askAdd').addEventListener('click', () => { askDone(false); openDessert(); });
// לחיצה על "להשלמת ההזמנה" (בכל מקום) — שואלים קודם
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href="#order"]'); if (!a) return;
  setTimeout(() => { if (askDessert(() => $('#order').scrollIntoView({ behavior: 'smooth' }))) {} }, 350);
});

let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }
