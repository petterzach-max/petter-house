// Shared screen helpers: dates, icons, pop-up sheets, forms, photos.
import * as store from './store.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');

// ---------- dates (always plain YYYY-MM-DD in this phone's own time zone) ----------
const p2 = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => ymd(new Date());
export const toDate = (s) => new Date(`${s}T12:00`);
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const daysTo = (s, from = today()) => Math.round((toDate(s) - toDate(from)) / 864e5);
export const fmt = (s, o = { month: 'short', day: 'numeric', year: 'numeric' }) => (s ? toDate(s).toLocaleDateString('en-US', o) : '');
export const dayName = (s) => { const n = daysTo(s); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : fmt(s, { weekday: 'long' }); };
/** The next time this date comes around (yearly) or the date itself; null once a one-time date has passed. */
export function nextDate(c, from = today()) {
  if (!c.date) return null;
  if (!c.yearly) return c.date >= from ? c.date : null;
  const [, m, d] = c.date.split('-').map(Number), y = +from.slice(0, 4);
  const at = (yr) => ymd(new Date(yr, m - 1, d, 12));
  return at(y) >= from ? at(y) : at(y + 1);
}
export const inDays = (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`);
export function age(birthday, on = today()) {
  if (!birthday) return null;
  const a = +on.slice(0, 4) - +birthday.slice(0, 4) - (on.slice(5) < birthday.slice(5) ? 1 : 0);
  return a >= 0 && a < 120 ? a : null;
}

// ---------- icons ----------
const P = {
  today: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', kitchen: '<path d="M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 2-1.500 2-4M14 7c0-2 2-1.500 2-4"/>',
  family: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="15.500" cy="9" r="1.300"/>',
  us: '<path d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8 2C20 15 12 20 12 20z"/>',
  plans: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14l2.500 2.500L16 13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l5 5 9-10"/>', go: '<path d="M9 5l7 7-7 7"/>', search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', link: '<path d="M14 5h5v5M19 5l-9 9M17 14v5H5V7h5"/>',
  shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.800 0 2.900-1.200 3.800-2.800M20 7h-3c-1.800 0-2.900 1.200-3.800 2.800M18 4.500L20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500"/>',
  no: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>', camera: '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.500" r="3.500"/><path d="M8 7l1.500-3h5L16 7"/>',
};
export const icon = (n, fill = false) => `<svg class="ic" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const leaf = (x, y, r, s) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0Q9-13 0-30Q-9-13 0 0z"/>`;
export const SPRIG = `<svg class="sprig" viewBox="0 0 120 120" aria-hidden="true"><path class="stem" d="M14 112Q60 70 104 14"/>${[[32, 94, 10, 0.9], [40, 86, 95, 0.9], [52, 73, 5, 0.9], [60, 64, 92, 0.9], [73, 49, 0, 0.85], [80, 41, 88, 0.8], [94, 25, 20, 0.75]].map((v) => leaf(...v)).join('')}</svg>`;
export const HOUSE = '<svg class="scene" viewBox="0 0 350 210" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A little house in the hills"><rect width="350" height="210" fill="#f3dcc0"/><circle cx="268" cy="62" r="27" fill="#fbeed2"/><path d="M0 132Q80 88 172 124T350 104V210H0z" fill="#b9c0a0"/><path d="M0 160Q110 118 210 150T350 142V210H0z" fill="#94a37f"/><path d="M112 150v-42l37-29 37 29v42z" fill="#fbf4e6"/><path d="M103 112l46-37 46 37-5 6-41-32-41 32z" fill="#b5654a"/><rect x="141" y="124" width="17" height="27" rx="8" fill="#74866a"/><rect x="120" y="117" width="13" height="13" rx="2" fill="#f0c987"/><rect x="166" y="117" width="13" height="13" rx="2" fill="#f0c987"/><path d="M0 184Q120 142 350 174V210H0z" fill="#74866a"/></svg>';

// ---------- people ----------
const ME = 'house.me.v1';
export const people = () => store.settings().people || [{ id: 'a', name: 'Me' }, { id: 'b', name: 'You' }];
export const kids = () => store.settings().kids || [];
export const meId = () => localStorage.getItem(ME);
export const setMe = (id) => localStorage.setItem(ME, id);
export const otherId = () => (meId() === 'a' ? 'b' : 'a');
export const nameOf = (id) => people().find((p) => p.id === id)?.name || '';

// ---------- toast ----------
let toastTimer;
export function toast(msg, undo) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`; el.hidden = false;
  if (undo) el.querySelector('button').onclick = () => { undo(); el.hidden = true; };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, undo ? 6000 : 2800);
}
/** Delete with an Undo button instead of an "are you sure" question. */
export function removeItem(id, what = 'Removed') { store.remove(id); toast(what, () => store.restore(id)); }

// ---------- sheets: one stack of pop-ups that slide up ----------
const stack = [];
const root = () => document.getElementById('sheets');
/** body: html string or () => html (redrawn when data changes). acts: { name(el, sheet, event) } */
export function openSheet({ title = '', body, acts = {}, cls = '', onClose }) {
  const el = document.createElement('div');
  el.className = `sheet-wrap ${cls}`;
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-top"><h2>${esc(title)}</h2><button class="round" type="button" data-x aria-label="Close">${icon('x')}</button></div><div class="sheet-body"></div></div>`;
  const s = { el, body: el.querySelector('.sheet-body'), from: document.activeElement,
    draw() { if (typeof body === 'function') { repaint(s.body, body(s)); } },
    close() { const i = stack.indexOf(s); if (i < 0) return; stack.splice(i, 1); el.remove(); document.body.classList.toggle('locked', !!stack.length); onClose?.(); s.from?.isConnected && s.from.focus?.({ preventScroll: true }); } };
  if (typeof body === 'function') s.draw(); else { s.body.innerHTML = body; hydrate(s.body); }
  let typed = false; el.addEventListener('input', (e) => { if (e.target.closest('form:not(.quick)')) typed = true; });
  el.addEventListener('click', (e) => {
    if (e.target === el && typed) return; // a stray tap outside shouldn't throw away a half-written note
    if (e.target === el || e.target.closest('[data-x]')) return s.close();
    const b = e.target.closest('[data-act]'); if (b && acts[b.dataset.act]) { leaveBox(b); acts[b.dataset.act](b, s, e); }
  });
  el.addEventListener('input', (e) => { const b = e.target.closest('[data-in]'); if (b && acts[b.dataset.in]) acts[b.dataset.in](b, s, e); });
  root().append(el); stack.push(s); document.body.classList.add('locked');
  el.querySelector('.sheet').tabIndex = -1; el.querySelector('.sheet').focus({ preventScroll: true });
  return s;
}
/** Redraw without losing half-typed text in a quick-add box. */
export function repaint(el, html) {
  const typed = {}; el.querySelectorAll('.quick input').forEach((i) => { typed[i.getAttribute('aria-label')] = i.value; });
  el.innerHTML = html;
  el.querySelectorAll('.quick input').forEach((i) => { i.value = typed[i.getAttribute('aria-label')] || ''; }); // same box only, never another tab's
  hydrate(el);
}
/** iPhones leave the cursor in the text box when you tap a button, which would hold back the redraw. */
export const leaveBox = (b) => { const a = document.activeElement; if (b.tagName === 'BUTTON' && b.type !== 'submit' && a?.matches('.quick input, .search')) a.blur(); };
export const redrawSheets = () => stack.forEach((s) => { if (!s.body.contains(document.activeElement) || !document.activeElement.matches('input:not([type=checkbox]):not([type=radio]), textarea')) s.draw(); });
export const closeSheets = () => [...stack].reverse().forEach((s) => s.close());
addEventListener('keydown', (e) => { if (e.key === 'Escape') stack.at(-1)?.close(); });

// ---------- forms ----------
const field = (f, v) => {
  const id = `f-${f.k}`, a = `id="${id}" name="${f.k}" ${f.required ? 'required' : ''}`;
  if (f.type === 'choice') return `<fieldset class="fld"><legend>${esc(f.label)}</legend><div class="chips">${f.options.map(([val, text]) => `<label class="chip"><input type="radio" name="${f.k}" value="${esc(val)}" ${String(v ?? f.def ?? '') === String(val) ? 'checked' : ''}><span>${esc(text)}</span></label>`).join('')}</div></fieldset>`;
  if (f.type === 'check') return `<label class="fld check"><input type="checkbox" ${a} ${v ?? f.def ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
  const val = v ?? f.def ?? '';
  const box = f.type === 'area' ? `<textarea ${a} rows="${f.rows || 3}" maxlength="${f.max || 4000}" placeholder="${esc(f.ph || '')}">${esc(val)}</textarea>`
    : `<input type="${f.type || 'text'}" ${a} value="${esc(val)}" maxlength="${f.max || 200}" placeholder="${esc(f.ph || '')}" ${f.type === 'url' ? 'inputmode="url" autocapitalize="off"' : ''} ${f.type === 'number' ? 'inputmode="numeric" min="0"' : ''}>`;
  return `<div class="fld"><label for="${id}">${esc(f.label)}</label>${box}${f.hint ? `<p class="hint">${esc(f.hint)}</p>` : ''}</div>`;
};
/** A simple add/edit form. save(values) may throw to show an error. */
export function form({ title, fields, value = {}, save, remove, button = 'Save', intro = '' }) {
  const s = openSheet({ title, body: `<form novalidate>${intro}${fields.map((f) => field(f, value[f.k])).join('')}<p class="err" role="alert"></p><button class="btn block" type="submit">${esc(button)}</button>${remove ? '<button class="linkbtn danger" type="button" data-act="del">Remove</button>' : ''}</form>`,
    acts: { del: () => { s.close(); remove(); } } });
  s.body.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target), out = {}, err = e.target.querySelector('.err'), btn = e.target.querySelector('[type=submit]');
    for (const f of fields) out[f.k] = f.type === 'check' ? fd.has(f.k) : String(fd.get(f.k) ?? '').trim();
    const miss = fields.find((f) => f.required && !out[f.k]);
    if (miss) { err.textContent = `Add ${miss.need || miss.label.toLowerCase()} first.`; e.target.elements[miss.k]?.focus?.(); return; }
    btn.disabled = true; err.textContent = '';
    try { if ((await save(out)) !== false) s.close(); } catch (x) { err.textContent = x.message; }
    btn.disabled = false;
  });
  return s;
}

// ---------- photos ----------
/** <img> that fills in once the private photo has loaded. */
export const photo = (path, alt = '', cls = '') => `<img class="${cls} ph-wait" data-photo="${esc(path)}" alt="${esc(alt)}">`;
export function hydrate(el) {
  el.querySelectorAll('img[data-photo]').forEach(async (img) => {
    const path = img.dataset.photo; img.removeAttribute('data-photo');
    const u = await store.photoUrl(path);
    if (u) { img.onload = () => img.classList.remove('ph-wait'); img.src = u; } else img.classList.add('ph-gone');
  });
}
export function choosePhotos(multiple = false) {
  return new Promise((res) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple; i.hidden = true;
    document.body.append(i);
    const done = (v) => { i.remove(); res(v); };
    i.onchange = () => done([...i.files]); i.addEventListener('cancel', () => done([]));
    i.click();
  });
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older phones */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* shown below */ }
  t.remove(); return ok;
}

// ---------- small building blocks ----------
export const seg = (tabs, cur) => `<div class="seg" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === cur}" data-act="tab" data-k="${k}">${t}</button>`).join('')}</div>`;
export const empty = (big, small, act = '', label = '') => `<div class="empty"><p class="big">${big}</p><p>${small}</p>${act ? `<button class="btn" type="button" data-act="${act}">${label}</button>` : ''}</div>`;
export const head = (title, sub = '', right = '') => `<header class="top">${SPRIG}<div class="top-txt"><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${right}</header>`;
export const tick = (on, act, id, label) => `<button class="tick ${on ? 'on' : ''}" type="button" role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}" data-act="${act}" data-id="${esc(id)}">${icon('check')}</button>`;
export const byDate = (k, dir = -1) => (a, b) => dir * String(a[k] || '').localeCompare(String(b[k] || ''));
/** A steady "random" pick that stays the same all day. */
export const dailyPick = (list, salt = '') => { if (!list.length) return null; const h = parseInt(store.fixedId(today() + salt).slice(0, 8), 16); return list[h % list.length]; };
