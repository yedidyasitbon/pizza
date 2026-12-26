/* סדנה זוגית: בחירת ארבע פיצות, שמות בני הזוג ושליחה לאותו גיליון הזמנות */
import { cfg, ymd, money, sendOrder } from './common.js?v=77';
import { parseWish } from './workshop-words.js?v=77';

const $ = (s) => document.querySelector(s), V = '?v=77', MAX = 4;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOUGH = `images/workshop/dough.webp${V}`, KEY = 'pizza.workshop';
let art = null;
const loadArt = () => (art ||= import('./workshop-art.js?v=77').catch((e) => { art = null; throw e; }));

/* ---------- מצב ---------- */
let st = { four: [], extra: {}, a: '', b: '' };
try { st = { ...st, ...JSON.parse(sessionStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
let uid = Date.now();
let tt; const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 2400); };
const go = (s) => $(s).scrollIntoView({ behavior: 'smooth', block: 'start' });
const FULL = 'כבר בחרתם ארבע. אפשר להסיר אחת למטה ולהחליף';
function add(p) {
  if (st.four.length >= MAX) { toast(FULL); return null; }
  const it = { ...p, id: ++uid }; st.four.push(it); render(st.four.length - 1);
  toast(st.four.length === MAX ? 'יש לכם ארבע' : `${p.name} בפנים`); return it;
}
const thumb = (c, s = 220) => { const t = document.createElement('canvas'); t.width = t.height = s; const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s, s); return t.toDataURL('image/webp', 0.85); };

/* ---------- תפריט ---------- */
const choc = cfg.desserts?.[0];
const ITEMS = [
  ...cfg.bases.map((b) => ({ key: b.id, name: `פיצה ${b.name}`, desc: `${b.desc}. את התוספות אתם בוחרים.`, img: `images/workshop/${b.id}.webp${V}`, base: b, cta: 'לבחור תוספות' })),
  ...(cfg.specials || []).map((s) => ({ key: s.id, name: s.name, desc: s.desc, img: `images/specials/${s.id}.webp${V}`, order: { type: 'special', base: s.name, toppings: s.toppings.map((t) => cfg.toppings.find((x) => x.id === t)?.name || cfg.specialToppingNames?.[t] || t) } })),
  ...(choc ? [{ key: choc.id, name: choc.name, desc: `${choc.desc}. לסיום מתוק.`, img: `images/desserts/${choc.id}.webp${V}`, order: { type: 'special', base: choc.name, toppings: [] } }] : [])
];
$('#list').innerHTML = ITEMS.map((x, i) => `<li class="item"><img src="${x.img}" alt="" loading="lazy" width="104" height="104"><div><h3>${esc(x.name)}</h3><p>${esc(x.desc)}</p></div><button type="button" class="btn ghost" data-i="${i}" aria-label="${x.cta || 'להוסיף'}: ${esc(x.name)}">${x.cta || 'להוסיף'}</button></li>`).join('');
$('#list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]'); if (!b) return; const x = ITEMS[+b.dataset.i];
  if (st.four.length >= MAX) return toast(FULL);
  if (x.base) return openBuild(x);
  add({ name: x.name, desc: x.desc, img: x.img, order: x.order });
});

/* ---------- הרכבה: בסיס ותוספות, עם תמונה שמתעדכנת ---------- */
const dlg = $('#build'), LIM = cfg.maxToppings || 9; let cur = null, seq = 0;
$('#chips').innerHTML = cfg.toppings.map((t) => `<button type="button" data-t="${t.id}" aria-pressed="false">${esc(t.name)}</button>`).join('');
function openBuild(x) {
  cur = { x, tops: [], canvas: null }; seq++;
  $('#bT').textContent = x.name; $('#bDesc').textContent = 'מה שמים עליה?'; $('#bImg').src = x.img; $('#bImg').classList.remove('wait');
  document.querySelectorAll('#chips button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  dlg.showModal(); loadArt().catch(() => {});
}
async function preview() {
  const me = ++seq, c = cur; c.canvas = null; $('#bImg').classList.add('wait');
  await wait(260); if (me !== seq) return;
  try {
    const canvas = await (await loadArt()).paintPizza({ kind: c.x.base.id, items: c.tops.map((id) => ({ id })) }, { size: 640, seed: 7 });
    if (me !== seq) return; c.canvas = canvas; $('#bImg').src = canvas.toDataURL('image/webp', 0.9);
  } catch (e) { console.error(e); }
  if (me === seq) $('#bImg').classList.remove('wait');
}
$('#chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]'); if (!b) return; const id = b.dataset.t, on = !cur.tops.includes(id);
  if (on && cur.tops.length >= LIM) return toast(`עד ${LIM} תוספות לפיצה`);
  cur.tops = on ? [...cur.tops, id] : cur.tops.filter((x) => x !== id); b.setAttribute('aria-pressed', on);
  if (cur.tops.length) preview(); else { seq++; cur.canvas = null; $('#bImg').src = cur.x.img; $('#bImg').classList.remove('wait'); }
});
$('#bAdd').addEventListener('click', () => {
  const c = cur, names = c.tops.map((id) => cfg.toppings.find((t) => t.id === id).name), pend = c.tops.length && !c.canvas;
  const it = add({ name: c.x.name, desc: names.join(', ') || 'בלי תוספות', img: c.canvas ? thumb(c.canvas) : c.x.img, order: { base: c.x.base.name, toppings: names } });
  seq++; dlg.close();
  if (it && pend) loadArt().then((A) => A.paintPizza({ kind: c.x.base.id, items: c.tops.map((id) => ({ id })) }, { size: 440, seed: 7 })).then((k) => { it.img = thumb(k); render(); }).catch(console.error);   // לחצו לפני שהתמונה הייתה מוכנה
});
$('#bX').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('close', () => { seq++; });

/* ---------- תתפרעו ---------- */
const STEPS = ['פותחים את הבצק', 'מורחים רוטב', 'מפזרים את מה שביקשתם', 'לטאבון'];
let wildId = null, busy = false;
const wildView = (done) => { $('#wildForm').hidden = done; $('#wildDone').hidden = !done; $('#wildLead').hidden = done; };
$('#wish').addEventListener('focus', () => loadArt().catch(() => {}), { once: true });
$('#wildForm').addEventListener('submit', async (e) => {
  e.preventDefault(); if (busy) return;
  const text = $('#wish').value.replace(/\s+/g, ' ').trim(), err = $('#wildErr'); err.textContent = '';
  if (text.length < 3) { err.textContent = 'כתבו מה תרצו על הפיצה'; $('#wish').focus(); return; }
  if (st.four.length >= MAX) { err.textContent = FULL; return; }
  busy = true; $('#wildGo').disabled = true; const box = $('.wild-img'); box.classList.remove('in'); box.classList.add('busy'); $('#baking').hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  let i = 0; $('#bakeTxt').textContent = STEPS[0]; const iv = setInterval(() => { $('#bakeTxt').textContent = STEPS[Math.min(++i, STEPS.length - 1)]; }, 800);
  const wish = parseWish(text); let canvas = null;
  try { [canvas] = await Promise.all([wait(500).then(loadArt).then((A) => A.paintPizza(wish.spec, { size: 800 })), wait(STEPS.length * 800)]); } catch (e2) { console.error(e2); }
  clearInterval(iv); $('#baking').hidden = true; box.classList.remove('busy'); busy = false; $('#wildGo').disabled = false;
  const img = $('#wildImg'); if (canvas) { img.src = canvas.toDataURL('image/webp', 0.92); img.alt = `הדמיה: ${text}`; box.classList.remove('idle'); void box.offsetWidth; box.classList.add('in'); }
  const it = add({ name: 'תתפרעו', desc: text, img: canvas ? thumb(canvas) : DOUGH, order: { type: 'special', base: `תתפרעו: ${text}`, toppings: [] } });
  if (!it) { err.textContent = FULL; return; }
  wildId = it.id; $('#wildQuote').textContent = text;
  $('#wildNote').textContent = !canvas ? 'לא הצלחנו לצייר אותה במכשיר הזה, אבל היא נכנסה לארבע שלכם בדיוק כמו שכתבתם.'
    : wish.unknown.length ? `נכנסה לארבע שלכם. את זה לא ידענו לצייר, אבל זה רשום אצלנו: ${wish.unknown.join(', ')}.` : 'נכנסה לארבע שלכם. התמונה היא הדמיה, האמיתית תצא מהטאבון.';
  wildView(true);
});
function resetWild(text) { wildId = null; $('#wildImg').src = DOUGH; $('#wildImg').alt = ''; $('.wild-img').classList.add('idle'); $('#wish').value = text; wildView(false); $('#wildErr').textContent = ''; $('#wish').focus(); }
$('#wildEdit').addEventListener('click', () => { const t = $('#wildQuote').textContent; st.four = st.four.filter((x) => x.id !== wildId); render(); resetWild(t); });
$('#wildMore').addEventListener('click', () => { if (st.four.length >= MAX) return toast(FULL); resetWild(''); });

/* ---------- ליד הפיצות ---------- */
const EX = [
  ...(cfg.pastas || []).map((p) => ({ id: `p-${p.id}`, type: 'pasta', name: `פסטה ${p.name}`, desc: p.desc, price: p.price })),
  ...(cfg.sidesLive ? cfg.sides || [] : []).map((s) => ({ id: `s-${s.id}`, type: 'side', name: s.name, desc: s.desc, price: s.price }))
];
$('#extras').addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; const id = b.dataset.x; st.extra[id] = Math.max(0, Math.min(9, (st.extra[id] || 0) + +b.dataset.d)); render(); $(`[data-x="${id}"][data-d="${b.dataset.d}"]`)?.focus(); });
const picked = () => EX.filter((x) => st.extra[x.id]);

/* ---------- תצוגה ---------- */
const row = (p, i) => p ? `<li><img src="${p.img}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></div><button type="button" class="rm" data-rm="${p.id}" aria-label="להסיר את ${esc(p.name)}">להסיר</button></li>` : `<li class="empty"><img src="${DOUGH}" alt=""><div>כדור ${['ראשון', 'שני', 'שלישי', 'רביעי'][i]} מחכה לכם</div></li>`;
function render(pop = -1) {
  save(); const n = st.four.length, left = MAX - n, slots = Array.from({ length: MAX }, (_, i) => st.four[i]);
  $('#four').innerHTML = slots.map(row).join('');
  $('#sideSum').innerHTML = picked().map((x) => `<li>${st.extra[x.id]} × ${esc(x.name)}${cfg.showPrices ? `, ${money(x.price * st.extra[x.id])}` : ''}</li>`).join('');
  $('#extras').innerHTML = EX.map((x) => { const q = st.extra[x.id] || 0; return `<li><div><b>${esc(x.name)}${cfg.showPrices ? ` · ${money(x.price)}` : ''}</b><small>${esc(x.desc)}</small></div><span class="qty"><button type="button" data-x="${x.id}" data-d="-1" ${q ? '' : 'disabled'} aria-label="פחות ${esc(x.name)}">−</button><span>${q}</span><button type="button" data-x="${x.id}" data-d="1" aria-label="עוד ${esc(x.name)}">+</button></span></li>`; }).join('');
  $('#balls').innerHTML = slots.map((p, i) => `<button type="button" class="ball ${i === pop ? 'pop' : ''}" aria-label="${p ? esc(p.name) : `כדור ${i + 1}, עוד לא נבחר`}"><img src="${p ? p.img : DOUGH}" alt=""></button>`).join('');
  const d = $('#dockGo'); d.textContent = left === 0 ? 'לסיום' : left === 1 ? 'נשארה אחת' : left === MAX ? 'בחרו ארבע' : `נשארו ${left}`; d.classList.toggle('ready', !left);
}
$('#four').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; const id = +b.dataset.rm; st.four = st.four.filter((x) => x.id !== id); if (id === wildId) resetWildQuiet(); render(); });
function resetWildQuiet() { wildId = null; $('#wildImg').src = DOUGH; $('#wildImg').alt = ''; $('.wild-img').classList.add('idle'); $('#wish').value = $('#wildQuote').textContent; wildView(false); }
$('#balls').addEventListener('click', () => go('#finish'));
$('#dockGo').addEventListener('click', () => go(st.four.length < MAX ? '#menu' : '#finish'));
$('#start').addEventListener('click', () => go('#menu'));
new IntersectionObserver(([e]) => { $('#dock').hidden = e.isIntersecting || !$('#done').hidden; }, { threshold: 0.35 }).observe($('.hero'));

/* ---------- שמות ושליחה ---------- */
const form = $('#form'); form.a.value = st.a; form.b.value = st.b;
const title = () => { const a = form.a.value.trim(), b = form.b.value.trim(); $('#fT').textContent = a && b ? `הערב של ${a} ו${/^[א-ת]/.test(b) ? '' : '-'}${b}` : 'הערב שלכם'; };
form.addEventListener('input', (e) => { st.a = form.a.value; st.b = form.b.value; e.target.classList.remove('bad'); $('#err').textContent = ''; title(); save(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault(); const err = $('#err'), a = form.a.value.trim(), b = form.b.value.trim(), left = MAX - st.four.length; err.textContent = '';
  if (left) { err.textContent = left === 1 ? 'חסרה עוד פיצה אחת' : `חסרות עוד ${left} פיצות`; return; }
  if (!a || !b) { err.textContent = 'כתבו את שני השמות'; const f = a ? form.b : form.a; f.classList.add('bad'); f.focus(); return; }
  const btn = $('#send'); btn.disabled = true; btn.textContent = 'שולחים…';
  const ex = picked(), items = [...st.four.map((p) => ({ ...p.order, qty: 1, price: 0 })), ...ex.map((x) => ({ type: x.type, base: x.name, toppings: [], qty: st.extra[x.id], price: x.price }))];
  const sum = ex.reduce((s, x) => s + x.price * st.extra[x.id], 0);
  const order = {
    saleDate: ymd(new Date()), firstName: `${a} ו${/^[א-ת]/.test(b) ? '' : '-'}${b}`, lastName: '', phone: 'סדנה זוגית', payment: 'סדנה', notes: 'סדנה זוגית, ארבעה כדורי בצק',
    pizzaCount: MAX, pastaCount: ex.filter((x) => x.type === 'pasta').reduce((s, x) => s + st.extra[x.id], 0), sideCount: ex.filter((x) => x.type === 'side').reduce((s, x) => s + st.extra[x.id], 0), dessertCount: 0,
    total: sum || '', items, itemsText: items.map((x) => `${x.qty}× ${x.base}${x.toppings.length && x.type !== 'special' ? ': ' + x.toppings.join(', ') : ''}`).join('\n'), createdAt: new Date().toISOString()
  };
  try {
    let res; for (let i = 1; i <= 6; i++) { res = await sendOrder({ ...order, slot: i === 1 ? 'סדנה זוגית' : `סדנה זוגית ${i}` }); if (res?.error !== 'FULL') break; }   // הגבלת הפיצות לשעה לא נוגעת לסדנאות
    if (!res?.ok) throw new Error(res?.error || 'שגיאה');
    $('#doneT').textContent = `נתראה ליד הטאבון, ${order.firstName}`; $('#doneFour').innerHTML = $('#four').innerHTML; $('#doneSide').innerHTML = $('#sideSum').innerHTML;
    $('#page').hidden = true; $('#done').hidden = false; $('#dock').hidden = true; try { sessionStorage.removeItem(KEY); } catch {}
    scrollTo(0, 0); $('#doneT').focus();
  } catch (e2) {
    console.error(e2); err.textContent = e2.message === 'CLOSED' ? 'ההזמנות סגורות כרגע. נסו שוב מאוחר יותר.' : 'השליחה לא הצליחה. הבחירות שלכם שמורות כאן, נסו שוב בעוד רגע.';
  } finally { btn.disabled = false; btn.textContent = 'שליחת הבחירות'; }
});
render(); title();
