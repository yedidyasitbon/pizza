import { cfg, nextSaleDate, ymd, fromYmd, heDate, fmtPhone, isLocal, fetchOrders, fetchWeeks, adminEdit, sendOrder, closeDate, heDay, fetchStatus, applyStatus, saveStatus, thisWeekSale, regularClose, OPEN_UNTIL, nextSale, thisWeek, saleMoves } from './common.js?v=77';
const FREE_PAY = 'ללא תשלום';                     // לעצמי / מתנה — לא נספר בסה״כ
const PAYS = ['מזומן', 'ביט', 'פייבוקס', FREE_PAY];

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

$('#date').value = ymd(nextSaleDate());
// קישור אישי: report.html#k=הסיסמה — נכנסים בלי להקליד
const hk = new URLSearchParams(location.hash.slice(1)).get('k');
if (hk) store.set('pizza.adminKey', hk);
$('#key').value = hk || store.get('pizza.adminKey') || '';
if (isLocal()) $('#key').style.display = 'none';

let orders = [];

async function load(quiet = false) {
  const date = $('#date').value;
  $('#title').textContent = `דוח הזמנות · ${heDate(fromYmd(date))}`;
  if (!quiet) $('#out').innerHTML = '<p class="empty">טוען…</p>';
  try {
    const key = $('#key').value.trim();
    const res = await fetchOrders(date, key);
    if (!res.ok) throw new Error(res.error === 'KEY' ? 'סיסמה שגויה' : res.error);
    store.set('pizza.adminKey', key);
    orders = res.orders.sort((a, b) => a.slot.localeCompare(b.slot) || a.orderNo - b.orderNo);
    render(date);
    loadWeeks(key);
  } catch (e) {
    if (quiet) return;
    $('#out').innerHTML = `<p class="empty">לא הצלחתי לטעון: ${esc(e.message)}</p>`;
  }
}

let shownDate = null;
function render(date) {
  shownDate = date;
  const doneKey = `pizza.done.${date}`;
  const done = new Set(JSON.parse(store.get(doneKey) || '[]'));
  const pzKey = `pizza.donePz.${date}`;                       // סימון לכל פיצה בנפרד
  const pz = new Set(JSON.parse(store.get(pzKey) || '[]'));
  const pizzas = orders.reduce((s, o) => s + Number(o.pizzaCount), 0);
  const pastas = orders.reduce((s, o) => s + pastaN(o), 0);
  const desserts = orders.reduce((s, o) => s + dessertN(o), 0);
  const breads = orders.reduce((s, o) => s + sideN(o), 0);
  const money = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const byPay = {}, freeN = orders.filter((o) => o.payment === FREE_PAY).length;
  orders.forEach((o) => { if (o.payment !== FREE_PAY) byPay[o.payment] = (byPay[o.payment] || 0) + (Number(o.total) || 0); });

  // מה צריך להכין: בסיסים ותוספות (לפי כמות)
  const prep = {};
  orders.forEach((o) => (o.items || []).forEach((it) => {
    prep[it.base] = (prep[it.base] || 0) + it.qty;
    it.toppings.forEach((t) => { prep[t] = (prep[t] || 0) + it.qty; });
  }));

  let html = '';
  if (isLocal()) html += '<div class="note">מצב ניסיון: מוצגות רק הזמנות שנשמרו בדפדפן הזה. אחרי חיבור לגוגל שיטס יופיעו כאן כל ההזמנות.</div>';
  html += `<div class="tiles">
    <div class="tile"><b>${orders.length}</b><span>הזמנות</span></div>
    <div class="tile"><b>${pizzas}</b><span>פיצות</span></div>
    ${pastas ? `<div class="tile"><b>${pastas}</b><span>פסטות</span></div>` : ''}
    ${breads ? `<div class="tile"><b>${breads}</b><span>לחם שום</span></div>` : ''}
    ${desserts ? `<div class="tile"><b>${desserts}</b><span>קינוחים</span></div>` : ''}
    <div class="tile"><b>${money ? money + ' ₪' : '—'}</b><span>הכנסות</span></div>
    ${expTiles(date, money)}
    <div class="tile"><b style="font-size:16px;line-height:1.4">${[...Object.entries(byPay).map(([k, v]) => `${esc(k)}: ${v} ₪`), ...(freeN ? [`ללא תשלום: ${freeN}`] : [])].join('<br>') || '—'}</b><span>לפי תשלום</span></div>
  </div>`;
  if (!orders.length) { $('#out').innerHTML = html + '<p class="empty">אין עדיין הזמנות לתאריך הזה.</p>'; return; }

  html += `<h2>מה להכין</h2><div class="prep">${Object.entries(prep).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${esc(k)}<b>${v}</b></span>`).join('')}</div>`;
  html += '<h2>לפי שעות הכנה</h2>';
  const slots = [...new Set([...cfg.timeSlots, ...orders.map((o) => o.slot)])].sort();
  for (const s of slots) {
    const list = orders.filter((o) => o.slot === s);
    if (!list.length) continue;
    const n = list.reduce((a, o) => a + Number(o.pizzaCount), 0), np = list.reduce((a, o) => a + pastaN(o), 0);
    html += `<section class="slot"><div class="slot-h"><span class="t">${esc(s)}</span><span class="c">${n} פיצות${np ? ` · ${np} פסטות` : ''} · ${list.length} הזמנות</span></div>`;
    for (const o of list) {
      const items = (o.items && o.items.length)
        ? o.items.map((it, i) => {
            const ids = Array.from({ length: it.qty }, (_, k) => `${o.orderNo}:${i}:${k}`);
            const all = ids.every((id) => pz.has(id) || done.has(o.orderNo));
            return `<li class="${all ? 'pz-done' : ''}"><span class="pzs">${ids.map((id) => `<input type="checkbox" class="pz" data-pz="${id}" ${pz.has(id) || done.has(o.orderNo) ? 'checked' : ''} aria-label="פיצה הוכנה">`).join('')}</span><b>${it.qty}×</b> ${esc(it.base)}${it.toppings.length ? ' — ' + esc(it.toppings.join(', ')) : ''}</li>`;
          }).join('')
        : esc(o.itemsText).split('\n').map((l) => `<li>${l}</li>`).join('');
      html += `<div class="ord ${done.has(o.orderNo) ? 'done' : ''}" data-no="${o.orderNo}">
        <input type="checkbox" class="ord-cb" ${done.has(o.orderNo) ? 'checked' : ''} aria-label="כל ההזמנה הוכנה">
        <div class="no">#${o.orderNo}</div>
        <div><div class="who">${esc(o.firstName)} ${esc(o.lastName)}<a href="tel:${esc(o.phone)}">${esc(fmtPhone(o.phone))}</a></div>
          <ul class="items">${items}</ul>${o.notes ? `<div class="notes">${esc(o.notes)}</div>` : ''}</div>
        <div class="pay"><b>${o.payment === FREE_PAY ? 'ללא תשלום' : o.total ? esc(o.total) + ' ₪' : ''}</b><select class="pay-sel" aria-label="אמצעי תשלום">${[...new Set([...PAYS, o.payment].filter(Boolean))].map((x) => `<option ${x === o.payment ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
          <div class="acts"><a class="wa" href="${waLink(o)}" target="_blank" rel="noopener">וואטסאפ: מוכנה</a><button type="button" data-act="edit">עריכה</button><button type="button" class="del" data-act="del">מחיקה</button></div></div>
      </div>`;
    }
    html += '</section>';
  }
  $('#out').innerHTML = html;
  const save = () => { store.set(doneKey, JSON.stringify([...done])); store.set(pzKey, JSON.stringify([...pz])); };
  const paintLis = (el) => el.querySelectorAll('.items li').forEach((li) => {
    const cbs = [...li.querySelectorAll('.pz')]; if (cbs.length) li.classList.toggle('pz-done', cbs.every((c) => c.checked));
  });
  // וי על כל ההזמנה מסמן את כל הפיצות שבה (ולהפך)
  $('#out').querySelectorAll('.ord-cb').forEach((cb) => cb.addEventListener('change', () => {
    const el = cb.closest('.ord'), no = Number(el.dataset.no);
    cb.checked ? done.add(no) : done.delete(no);
    el.querySelectorAll('.pz').forEach((p) => { p.checked = cb.checked; cb.checked ? pz.add(p.dataset.pz) : pz.delete(p.dataset.pz); });
    el.classList.toggle('done', cb.checked); paintLis(el); save();
  }));
  // וי על פיצה; כשכל הפיצות מסומנות — כל ההזמנה מסומנת
  $('#out').querySelectorAll('.pz').forEach((p) => p.addEventListener('change', () => {
    const el = p.closest('.ord'), no = Number(el.dataset.no), ocb = el.querySelector('.ord-cb');
    p.checked ? pz.add(p.dataset.pz) : pz.delete(p.dataset.pz);
    const all = [...el.querySelectorAll('.pz')].every((c) => c.checked);
    ocb.checked = all; all ? done.add(no) : done.delete(no);
    el.classList.toggle('done', all); paintLis(el); save();
  }));
}

function csv() {
  const head = ['שעה', 'מס׳ הזמנה', 'שם', 'טלפון', 'פיצות', 'כמות', 'סכום', 'תשלום', 'הערות'];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = orders.map((o) => [o.slot, o.orderNo, `${o.firstName} ${o.lastName}`, fmtPhone(o.phone), o.itemsText, o.pizzaCount, o.total, o.payment, o.notes]);
  const text = '﻿' + [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = `הזמנות-פיצה-${$('#date').value}.csv`;
  a.click();
}

/* הודעת וואטסאפ ללקוח שההזמנה מוכנה */
function waLink(o) {
  const p = String(o.phone).replace(/\D/g, '').replace(/^0/, '972');
  const lines = String(o.itemsText || '').split('\n').filter(Boolean);
  const text = [`היי ${o.firstName}, ${Number(o.pizzaCount) ? 'הפיצה' : 'הפסטה'} שלכם מוכנה!`, ...lines, o.total ? `סה״כ ${o.total} ₪ (${o.payment})` : '', 'בואו לאסוף לפני שתתקרר'].filter(Boolean).join('\n');
  return `https://api.whatsapp.com/send?phone=${p}&text=${encodeURIComponent(text)}`;
}

/* ---------- שבועות ---------- */
async function loadWeeks(key) {
  try {
    const res = await fetchWeeks(key);
    if (!res.ok) return;
    const list = res.weeks.slice();
    const cur = $('#date').value;
    for (const d of [ymd(nextSaleDate()), cur]) if (d && !list.some((w) => w.date === d)) list.push({ date: d, orders: 0, pizzas: 0 });
    list.sort((a, b) => b.date.localeCompare(a.date));
    $('#weeks').innerHTML = list.map((w) => `<button type="button" data-d="${w.date}" class="${w.date === cur ? 'on' : ''}"><b>${esc(heDate(fromYmd(w.date)))}</b><span>${w.orders} הזמנות · ${w.pizzas} פיצות</span></button>`).join('');
  } catch {}
}
$('#weeks').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-d]'); if (!b) return;
  $('#date').value = b.dataset.d; load();
});

/* ---------- מחיקה ועריכה ---------- */
const FREE = cfg.freeToppings ?? 3, EXTRA = cfg.extraToppingPrice ?? 3;
const basePrice = (name) => (cfg.bases.find((b) => b.name === name) || cfg.bases[0]).price;
const topPriceN = (name) => cfg.toppings.find((t) => t.name === name)?.price || EXTRA;
const PASTAS = cfg.pastas || [];
const pastaName = (p) => `פסטה ${p.name}`;
const pastaOf = (it) => it.type === 'pasta' ? (PASTAS.find((p) => pastaName(p) === it.base) || { price: Number(it.price) || 0 }) : null;
// קינוחים: נשמרים עם type = 'dessert' ושם הקינוח ב-base
const DESSERTS = cfg.desserts || [];
const DS_ON = cfg.dessertsLive || /[?&]dessert\b/.test(location.search);
const dsOf = (it) => DESSERTS.find((x) => x.name === it.base) || { price: Number(it.price) || 0 };
// לחם שום (תוספת בצד): נשמר עם type = 'side' והשם ב-base
const SIDES = cfg.sides || [];
const SD_ON = cfg.sidesLive || /[?&]sides\b/.test(location.search);
const sdOf = (it) => SIDES.find((x) => x.name === it.base) || { price: Number(it.price) || 0 };
function sideN(o) { return (o.items || []).reduce((s, it) => s + (it.type === 'side' ? Number(it.qty) || 0 : 0), 0); }
const isSide = (it) => it.type === 'pasta' || it.type === 'dessert' || it.type === 'side';
function dessertN(o) { return (o.items || []).reduce((s, it) => s + (it.type === 'dessert' ? Number(it.qty) || 0 : 0), 0); }
function pastaN(o) { return (o.items || []).reduce((s, it) => s + (it.type === 'pasta' ? Number(it.qty) || 0 : 0), 0); }
// פיצות מיוחדות: נשמרות עם base = שם הפיצה ורשימת הרכיבים, במחיר קבוע
const SPECIALS = cfg.specials || [];
const SP_ON = cfg.specialsLive || /[?&]specials\b/.test(location.search);
const spOf = (it) => SPECIALS.find((x) => x.name === it.base);
const spTops = (sp) => sp.toppings.map((id) => cfg.toppings.find((t) => t.id === id)?.name || cfg.specialToppingNames?.[id] || id);
const itemPrice = (it) => it.type === 'side' ? sdOf(it).price : it.type === 'dessert' ? dsOf(it).price : it.type === 'pasta' ? pastaOf(it).price : spOf(it) ? spOf(it).price : it.type === 'special' ? Number(it.price) || 0 : basePrice(it.base) + it.toppings.slice(FREE).reduce((s, n) => s + topPriceN(n), 0);
let editing = null;

/* ---------- שינוי מהיר של התשלום מהכרטיס ---------- */
// "ללא תשלום" (לעצמי / מתנה): הסכום של ההזמנה יורד ל-0 ולא נספר בסה״כ
$('#out').addEventListener('change', async (e) => {
  const sel = e.target.closest('.pay-sel'); if (!sel) return;
  const no = Number(sel.closest('.ord').dataset.no), o = orders.find((x) => Number(x.orderNo) === no); if (!o) return;
  const payment = sel.value, items = o.items || [];
  const full = items.length ? items.reduce((s, it) => s + (Number(it.qty) || 0) * itemPrice(it), 0) : Number(o.total) || 0;
  const total = cfg.showPrices === false ? '' : payment === FREE_PAY ? 0 : (o.payment === FREE_PAY || !Number(o.total) ? full : o.total);
  sel.disabled = true;
  const order = { firstName: o.firstName, lastName: o.lastName, phone: String(o.phone).replace(/\D/g, ''), slot: o.slot, payment, notes: o.notes || '',
    items, pizzaCount: o.pizzaCount, total, itemsText: o.itemsText };
  const res = await adminEdit('update', o.saleDate || $('#date').value, no, $('#key').value.trim(), order).catch(() => ({ ok: false }));
  if (!res.ok) { alert('לא נשמר: ' + (res.error || '')); sel.value = o.payment; sel.disabled = false; return; }
  load(true);
});

$('#out').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const no = Number(b.closest('.ord').dataset.no);
  const o = orders.find((x) => Number(x.orderNo) === no); if (!o) return;
  if (b.dataset.act === 'del') {
    if (!confirm(`למחוק את הזמנה #${no} של ${o.firstName} ${o.lastName}?`)) return;
    b.disabled = true; b.textContent = 'מוחק…';
    const res = await adminEdit('delete', o.saleDate || $('#date').value, no, $('#key').value.trim());
    if (!res.ok) { alert('המחיקה נכשלה: ' + (res.error || '')); b.disabled = false; b.textContent = 'מחיקה'; return; }
    load(true);
  } else openEdit(o);
});

function openEdit(o) {
  editing = {
    o, items: (o.items && o.items.length ? o.items : [{ base: cfg.bases[0].name, toppings: [], qty: Number(o.pizzaCount) || 1 }])
      // כל מגש בשורה משלו, כדי שאפשר יהיה לערוך כל פיצה בנפרד
      .flatMap((it) => isSide(it) ? [{ type: it.type, base: it.base, toppings: [], qty: Math.max(1, Number(it.qty) || 1), price: it.price }]
        : Array.from({ length: Math.max(1, Number(it.qty) || 1) }, () => ({ ...(it.type === 'special' && { type: 'special', price: it.price }), base: it.base, toppings: [...(it.toppings || [])], qty: 1 })))
  };
  drawEdit();
  $('#editDlg').showModal();
}
function drawEdit() {
  const { o, items } = editing, f = $('#editForm');
  const keep = f.querySelector('[name=firstName]') ? Object.fromEntries(['firstName', 'lastName', 'phone', 'slot', 'payment', 'notes'].map((k) => [k, f.elements[k].value])) : o;
  const opt = (arr, v) => arr.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const slots = [...new Set([...cfg.timeSlots, keep.slot])];
  const pays = [...new Set([...PAYS, keep.payment].filter(Boolean))];
  f.innerHTML = `<h3>${o.orderNo ? `עריכת הזמנה #${o.orderNo}` : `הזמנה ידנית · ${esc(heDate(fromYmd(o.saleDate)))}`}</h3>
    <div class="two"><label>שם פרטי<input name="firstName" value="${esc(keep.firstName)}"></label><label>שם משפחה<input name="lastName" value="${esc(keep.lastName)}"></label></div>
    <div class="two"><label>טלפון<input name="phone" dir="ltr" value="${esc(keep.phone)}"></label><label>שעת הכנה<select name="slot">${opt(slots, keep.slot)}</select></label></div>
    <label>תשלום<select name="payment">${opt(pays, keep.payment)}</select></label>
    ${items.map((it, i) => isSide(it) ? `<div class="it" data-i="${i}">
      <div class="it-h"><b class="it-n">${it.type === 'dessert' ? 'קינוח' : it.type === 'side' ? 'בצד' : 'פסטה'}</b><select data-f="base">${opt([...new Set([...(it.type === 'dessert' ? DESSERTS.map((x) => x.name) : it.type === 'side' ? SIDES.map((x) => x.name) : PASTAS.map(pastaName)), it.base])], it.base)}</select>
        <input type="number" min="1" max="20" data-f="qty" value="${it.qty}" aria-label="כמות">
        ${items.length > 1 ? '<button type="button" class="x" data-f="rm">הסרה</button>' : ''}</div>
    </div>` : `<div class="it" data-i="${i}">
      <div class="it-h"><b class="it-n">מגש ${items.slice(0, i + 1).filter((x) => !isSide(x)).length}</b><select data-f="base">${opt([...new Set([...cfg.bases.map((b) => b.name), ...(SP_ON || it.type === 'special' ? SPECIALS.map((x) => x.name) : []), it.base])], it.base)}</select>
        <input type="number" min="1" max="20" data-f="qty" value="${it.qty}" aria-label="כמות">
        ${items.length > 1 ? '<button type="button" class="x" data-f="rm">הסרה</button>' : ''}</div>
      ${it.type === 'special' ? `<div class="tops sp-tops">${esc(it.toppings.join(' · '))}</div>` : `<div class="tops">${cfg.toppings.map((t) => `<label><input type="checkbox" data-f="top" value="${esc(t.name)}" ${it.toppings.includes(t.name) ? 'checked' : ''}>${esc(t.name)}</label>`).join('')}</div>`}
    </div>`).join('')}
    <button type="button" class="add" data-f="add">+ עוד מגש</button>${PASTAS.length ? ' <button type="button" class="add" data-f="addPasta">+ פסטה</button>' : ''}${SIDES.length && SD_ON ? ` <button type="button" class="add" data-f="addSide">+ ${esc(SIDES[0].name)}</button>` : ''}${DESSERTS.length && DS_ON ? ' <button type="button" class="add" data-f="addDessert">+ קינוח</button>' : ''}
    <label>הערות<textarea name="notes" rows="2">${esc(keep.notes)}</textarea></label>
    <div class="ef-err" id="efErr"></div>
    <div class="ef-foot"><span class="sum" id="efSum"></span>
      <div class="ef-btns"><button type="button" data-f="cancel">ביטול</button><button type="button" class="main" data-f="save">שמירה</button></div></div>`;
  sumEdit();
}
function sumEdit() {
  if ($('#editForm').elements.payment?.value === FREE_PAY) {
    const n0 = editing.items.reduce((s, it) => s + it.qty, 0);
    $('#efSum').textContent = `${n0} פריטים · ללא תשלום`; return;
  }
  const t = editing.items.reduce((s, it) => s + it.qty * itemPrice(it), 0);
  const n = editing.items.reduce((s, it) => s + (isSide(it) ? 0 : it.qty), 0);
  const np = editing.items.reduce((s, it) => s + (it.type === 'pasta' ? it.qty : 0), 0);
  const nd = editing.items.reduce((s, it) => s + (it.type === 'dessert' ? it.qty : 0), 0);
  const nb = editing.items.reduce((s, it) => s + (it.type === 'side' ? it.qty : 0), 0);
  $('#efSum').textContent = `${n} מגשים${np ? ` · ${np} פסטות` : ''}${nb ? ` · ${nb} לחם שום` : ''}${nd ? ` · ${nd} קינוחים` : ''} · ${t} ₪`;
}
$('#editForm').addEventListener('change', (e) => { if (e.target.name === 'payment') sumEdit(); });
$('#editForm').addEventListener('input', (e) => {
  const box = e.target.closest('.it'); if (!box) return;
  const it = editing.items[Number(box.dataset.i)], f = e.target.dataset.f;
  if (f === 'base') {
    it.base = e.target.value;
    const sp = spOf(it), was = it.type === 'special';
    if (sp) { it.type = 'special'; it.toppings = spTops(sp); delete it.price; }
    else if (was) { delete it.type; it.toppings = []; }
    if (sp || was) return drawEdit();
  }
  if (f === 'qty') it.qty = Math.max(1, Number(e.target.value) || 1);
  if (f === 'top') it.toppings = [...box.querySelectorAll('[data-f=top]:checked')].map((c) => c.value);
  sumEdit();
});
$('#editForm').addEventListener('click', async (e) => {
  const f = e.target.dataset?.f; if (!f) return;
  if (f === 'add') { editing.items.push({ base: cfg.bases[0].name, toppings: [], qty: 1 }); drawEdit(); }
  if (f === 'addDessert') { editing.items.push({ type: 'dessert', base: DESSERTS[0].name, toppings: [], qty: 1 }); drawEdit(); }
  if (f === 'addSide') { editing.items.push({ type: 'side', base: SIDES[0].name, toppings: [], qty: 1 }); drawEdit(); }
  if (f === 'addPasta') { editing.items.push({ type: 'pasta', base: pastaName(PASTAS[0]), toppings: [], qty: 1 }); drawEdit(); }
  if (f === 'rm') { editing.items.splice(Number(e.target.closest('.it').dataset.i), 1); drawEdit(); }
  if (f === 'cancel') $('#editDlg').close();
  if (f === 'save') {
    const el = $('#editForm').elements, phone = el.phone.value.replace(/\D/g, '');
    if (!el.firstName.value.trim()) { $('#efErr').textContent = 'חסר שם'; return; }
    if (!/^05\d{8}$/.test(phone) && !String(editing.o.slot || '').startsWith('סדנה')) {   // בסדנה זוגית אין טלפון
      $('#efErr').textContent = 'מספר נייד לא תקין'; return; }
    const items = editing.items.map((it) => ({ ...it, price: itemPrice(it) }));
    const order = {
      firstName: el.firstName.value.trim(), lastName: el.lastName.value.trim(), phone, slot: el.slot.value,
      payment: el.payment.value, notes: el.notes.value.trim(), items,
      pizzaCount: items.reduce((s, it) => s + (isSide(it) ? 0 : it.qty), 0),
      total: cfg.showPrices === false ? '' : el.payment.value === FREE_PAY ? 0 : items.reduce((s, it) => s + it.qty * it.price, 0),
      itemsText: items.map((it) => `${it.qty}× ${it.base}${it.toppings.length ? ': ' + it.toppings.join(', ') : ''}`).join('\n')
    };
    e.target.disabled = true; e.target.textContent = 'שומר…';
    const date = editing.o.saleDate || $('#date').value, key = $('#key').value.trim();
    let no = editing.o.orderNo, res = { ok: true };
    if (!no) {
      // הזמנה ידנית: השרת מגביל מגשים לשעה, לכן נרשמת קודם כמגש אחד ואז מתעדכנת במלואה (בלי הגבלה)
      const base = { ...order, saleDate: date, createdAt: new Date().toISOString(), pizzaCount: 1 };
      res = await sendOrder(base).catch(() => ({ ok: false }));
      if (!res.ok && res.error === 'FULL') res = await sendOrder({ ...base, slot: 'ידני' }).catch(() => ({ ok: false }));
      no = res.orderNo;
      if (!res.ok) { e.target.disabled = false; e.target.textContent = 'שמירה'; $('#efErr').textContent = res.error === 'CLOSED' ? 'ההזמנות באתר עצורות — פתחו אותן ונסו שוב' : 'השמירה נכשלה: ' + (res.error || ''); return; }
    }
    res = await adminEdit('update', date, no, key, order);
    e.target.disabled = false; e.target.textContent = 'שמירה';
    if (!res.ok) { $('#efErr').textContent = 'השמירה נכשלה: ' + (res.error || ''); return; }
    $('#editDlg').close();
    if ($('#date').value !== date) { $('#date').value = date; load(); } else load(true);
  }
});

$('#load').addEventListener('click', () => load());
// הזמנה ידנית נכנסת תמיד ליום ההזמנות הקרוב (היום אם היום יום הכנה)
const addDate = () => ymd(thisWeekSale());
function setAddLabel() { const d = thisWeekSale(); $('#addOrder').textContent = `+ הזמנה ידנית ל${heDay(d)} ${d.getDate()}.${d.getMonth() + 1}`; }
setAddLabel();
$('#addOrder').addEventListener('click', () => openEdit({ saleDate: addDate(), orderNo: 0, firstName: '', lastName: '', phone: '', slot: cfg.timeSlots[cfg.timeSlots.length - 1], payment: 'מזומן', notes: '', items: [{ base: cfg.bases[0].name, toppings: [], qty: 1 }] }));
$('#date').addEventListener('change', () => load());
$('#print').addEventListener('click', () => print());
$('#csv').addEventListener('click', csv);
/* ---------- פתיחה / סגירה של ההזמנות באתר ---------- */
let status = {};
/* ---------- הוצאות ונטו לכל מכירה (נשמר בגוגל) ---------- */
function expTiles(date, income) {
  const ex = Number(status.expenses?.[date]) || 0;
  return `<div class="tile exp"><label><b><input type="number" inputmode="decimal" min="0" step="1" id="expIn" data-date="${esc(date)}" value="${ex || ''}" placeholder="0"> ₪</b><span>הוצאות <small id="expMsg"></small></span></label></div>
    <div class="tile net"><b id="netVal" class="${income - ex < 0 ? 'neg' : ''}">${income - ex} ₪</b><span>נטו</span></div>`;
}
$('#out').addEventListener('change', async (e) => {
  if (e.target.id !== 'expIn') return;
  const inp = e.target, date = inp.dataset.date, amount = Math.max(0, Number(inp.value) || 0), msg = $('#expMsg');
  msg.textContent = '· שומר…'; inp.disabled = true;
  try {
    const res = await saveStatus($('#key').value.trim(), { expense: { date, amount } });
    if (!res.ok) throw new Error(res.error === 'KEY' ? 'סיסמה שגויה' : res.error);
    if (!res.expenses) throw new Error('צריך לעדכן את הקוד בגוגל (Apps Script) לגרסה החדשה');
    status = res; render(date);
  } catch (err) { inp.disabled = false; msg.textContent = '· לא נשמר'; alert('ההוצאות לא נשמרו: ' + err.message); }
});
$('#out').addEventListener('keydown', (e) => { if (e.target.id === 'expIn' && e.key === 'Enter') e.target.blur(); });
const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
function drawStatus() {
  applyStatus(status);
  const now = new Date();
  const next = nextSaleDate();
  const wk = thisWeekSale(), wkKey = ymd(wk);
  const wkEnd = new Date(`${wkKey}T${OPEN_UNTIL}`);
  const late = now >= regularClose(wk) && now < wkEnd; // מועד הסגירה הרגיל של השבוע עבר
  const line = !cfg.ordersOpen
    ? `<div class="st off"><i></i>ההזמנות באתר סגורות<small>אף אחד לא יכול להזמין עד שתפתח שוב</small></div>`
    : `<div class="st"><i></i>האתר מקבל הזמנות ל${esc(heDate(next))}<small>עד ${esc(heDay(closeDate(next)))} ${hm(closeDate(next))}</small></div>`;
  let btns = '';
  if (late && status.openSale === wkKey) btns += `<button type="button" data-s="close-week">סגירת ההזמנות ל${esc(heDay(wk))} ${wk.getDate()}.${wk.getMonth() + 1}</button>`;
  else if (late) btns += `<button type="button" class="go" data-s="open-week">פתיחת הזמנות ל${esc(heDay(wk))} ${wk.getDate()}.${wk.getMonth() + 1}</button>`;
  // המכירה של השבוע (גם אם ההזמנות אליה כבר נסגרו) — אותה מזיזים
  const ns = thisWeek(), moved = saleMoves()[ymd(ns.regular)];
  btns += `<button type="button" data-s="move">שינוי תאריך המכירה של ${esc(heDay(ns.date))} ${ns.date.getDate()}.${ns.date.getMonth() + 1}</button>`;
  if (moved) btns += `<button type="button" data-s="unmove">החזרה ל${esc(heDay(ns.regular))} ${ns.regular.getDate()}.${ns.regular.getMonth() + 1}</button>`;
  btns += `<div class="mv" hidden><label>המכירה של ${esc(heDate(ns.date))} תעבור ל־<input type="date" id="mvDate" value="${ymd(ns.date)}" min="${ymd(new Date())}"></label>
    <button type="button" class="go" data-s="move-save">שמירה</button><button type="button" data-s="move-cancel">ביטול</button>
    <small>ההזמנות שכבר נכנסו יעברו לתאריך החדש, והאתר יציג ללקוחות את התאריך החדש. ההזמנות ייסגרו יום לפני בשעה ${esc(cfg.closeTime)}.</small></div>`;
  btns += status.paused
    ? `<button type="button" class="go" data-s="resume">פתיחת ההזמנות באתר</button>`
    : `<button type="button" data-s="pause">עצירת כל ההזמנות</button>`;
  $('#status').innerHTML = line + btns;
}
async function loadStatus() {
  try {
    const before = ymd(nextSaleDate());
    const exBefore = JSON.stringify(status.expenses || {});
    status = await fetchStatus(); drawStatus(); setAddLabel();
    // ההוצאות מגיעות עם הסטטוס — מציירים מחדש אם השתנו (ולא בזמן הקלדה)
    if (shownDate && JSON.stringify(status.expenses || {}) !== exBefore && document.activeElement?.id !== 'expIn') render(shownDate);
    // אם המכירה הקרובה הוזזה — עוברים אליה (רק אם עדיין מוצג התאריך הרגיל)
    const now = ymd(nextSaleDate());
    if (now !== before && $('#date').value === before) { $('#date').value = now; load(true); }
  } catch (e) { console.warn('status', e); }
}
$('#status').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-s]'); if (!b) return;
  const a = b.dataset.s, wkKey = ymd(thisWeekSale());
  if (a === 'move' || a === 'move-cancel') { $('#status .mv').hidden = a === 'move-cancel'; return; }
  let patch;
  if (a === 'move-save' || a === 'unmove') {
    const ns = thisWeek(), to = a === 'unmove' ? ymd(ns.regular) : $('#mvDate').value;
    if (!to) return;
    if (to === ymd(ns.date)) { $('#status .mv').hidden = true; return; }
    if (!confirm(`להעביר את המכירה של ${heDate(ns.date)} ל${heDate(fromYmd(to))}?\nכל ההזמנות שכבר נכנסו יעברו לתאריך החדש.`)) return;
    patch = { move: { regular: ymd(ns.regular), to } };
  } else patch = a === 'open-week' ? { openSale: wkKey } : a === 'close-week' ? { openSale: '' } : { paused: a === 'pause' };
  b.disabled = true; b.textContent = 'שומר…';
  try {
    const res = await saveStatus($('#key').value.trim(), patch);
    if (!res.ok) throw new Error(res.error === 'KEY' ? 'סיסמה שגויה' : res.error);
    if (patch.move && !res.moves) throw new Error('צריך לעדכן את הקוד בגוגל (Apps Script) לגרסה החדשה');
    status = res; drawStatus(); loadWeeks($('#key').value.trim());
    if (patch.move) { $('#date').value = ymd(nextSaleDate()); load(); setAddLabel(); }
  } catch (err) { alert('לא נשמר: ' + err.message); drawStatus(); }
});

loadStatus();
if (isLocal() || $('#key').value) load();
// רענון אוטומטי כל דקה, כדי שהזמנות חדשות יופיעו לבד
setInterval(() => { if (!document.hidden && (isLocal() || $('#key').value)) { load(true); loadStatus(); } }, 60000);
