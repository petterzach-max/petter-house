// Us: the date night jar, places to try, trips, and notes to each other.
import * as store from '../store.js';
import { esc, safeUrl, icon, today, fmt, head, seg, empty, form, openSheet, closeSheets, removeItem, toast, tick, byDate, meId, otherId, nameOf, daysTo, inDays } from '../ui.js';

let tab = 'jar', where = 'any', drawn = null;
const ideas = () => store.all('dateidea');
export const latestNote = () => store.all('note').filter((n) => n.from !== meId()).sort(byDate('at'))[0];

const JAR = '<svg viewBox="0 0 190 200" aria-hidden="true"><path d="M44 48h102q26 14 26 44v70q0 28-28 28H46q-28 0-28-28V92q0-30 26-44z" fill="#fffdf6" stroke="#8a9a78" stroke-width="4"/><g stroke="#3f3a3114"><rect x="38" y="140" width="50" height="22" rx="3" fill="#e9b89c" transform="rotate(-14 63 151)"/><rect x="92" y="146" width="54" height="22" rx="3" fill="#c3ceb1" transform="rotate(9 119 157)"/><rect x="58" y="112" width="50" height="22" rx="3" fill="#f3dcc0" transform="rotate(12 83 123)"/><rect x="100" y="108" width="48" height="22" rx="3" fill="#dc9b82" transform="rotate(-18 124 119)"/><rect x="66" y="160" width="58" height="20" rx="3" fill="#f0d9a8" transform="rotate(-3 95 170)"/></g><rect x="40" y="22" width="110" height="28" rx="8" fill="#a9573d"/><path d="M95 78s-16-10-16-20a8.500 8.500 0 0 1 16-4 8.500 8.500 0 0 1 16 4c0 10-16 20-16 20z" fill="#a9573d" transform="translate(0 14)"/></svg>';

function jarView() {
  const left = ideas().filter((i) => !i.done && (where === 'any' || !!i.home === (where === 'home'))), done = ideas().filter((i) => i.done).sort(byDate('done'));
  const pick = drawn && store.get(drawn);
  return `<div class="chips spaced" style="justify-content:center">${[['any', 'Anything'], ['home', 'At home'], ['out', 'Going out']].map(([k, t]) => `<button class="chip ${where === k ? 'on' : ''}" type="button" aria-pressed="${where === k}" data-act="where" data-k="${k}">${t}</button>`).join('')}</div>
    <button class="jar" type="button" data-act="draw" aria-label="Pull an idea from the jar">${JAR}</button>
    ${pick && !pick.done ? `<div class="slip" aria-live="polite"><p class="big">${esc(pick.text)}</p><small>${pick.home ? 'At home' : 'Going out'}</small></div><div class="btnrow"><button class="btn" type="button" data-act="did" data-id="${pick.id}">We did it</button><button class="btn soft" type="button" data-act="draw">Pull another</button></div>`
      : `<p class="sub" style="text-align:center;margin-bottom:14px">${left.length ? `${left.length} idea${left.length > 1 ? 's' : ''} inside. Tap the jar.` : 'The jar is empty. Add an idea.'}</p>`}
    <div class="btnrow"><button class="btn soft" type="button" data-act="addidea">Add an idea</button><button class="btn soft" type="button" data-act="allideas">See them all</button></div>
    ${done.length ? `<div class="card list"><h2>Dates we’ve had</h2>${done.slice(0, 12).map((i) => `<button class="row" type="button" data-act="idea" data-id="${i.id}"><span class="grow"><b>${esc(i.text)}</b><small>${fmt(i.done)}</small></span></button>`).join('')}</div>` : ''}`;
}
function ideaForm(i) {
  form({ title: i ? 'Edit idea' : 'Add a date idea', value: i ? { ...i, home: i.home ? 'home' : 'out' } : {}, fields: [{ k: 'text', label: 'The idea', required: true, need: 'an idea', max: 160 }, { k: 'home', label: 'Where?', type: 'choice', options: [['home', 'At home'], ['out', 'Going out']], def: 'home' }, ...(i?.done ? [{ k: 'done', label: 'We did it on', type: 'date' }] : [])],
    save: (v) => { const d = { ...v, home: v.home === 'home' }; if (i) store.patch(i.id, d); else { store.put('dateidea', { ...d, by: meId() }); toast('Folded up and in the jar'); } }, remove: i && (() => removeItem(i.id, 'Idea removed')) });
}
function placeForm(p) {
  form({ title: p ? 'Edit place' : 'Add a place to try', value: p || {}, fields: [{ k: 'name', label: 'Place', required: true, need: 'a name', max: 100 }, { k: 'note', label: 'What for?', ph: 'Tacos, patio, kids eat free', max: 300 }, { k: 'url', label: 'Link', type: 'url', max: 1000 }],
    save: (v) => { if (v.url && !safeUrl(v.url)) throw new Error('That link should start with https://'); if (p) store.patch(p.id, v); else store.put('place', { ...v, by: meId() }); }, remove: p && (() => removeItem(p.id, 'Place removed')) });
}
function tripForm(t) {
  form({ title: t ? 'Edit trip' : 'Plan a trip', value: t || {}, fields: [{ k: 'title', label: 'Where to?', required: true, need: 'a place', max: 100 }, { k: 'date', label: 'Leaving', type: 'date' }, { k: 'end', label: 'Coming home', type: 'date' }, { k: 'notes', label: 'Notes', type: 'area', ph: 'Flights, hotel, ideas', rows: 5 }],
    save: (v) => { if (v.date && v.end && v.end < v.date) throw new Error('Coming home should be after leaving.'); if (t) store.patch(t.id, v); else store.put('trip', { ...v, pack: [], by: meId() }); }, remove: t && (() => { closeSheets(); removeItem(t.id, 'Trip removed'); }) });
}
const range = (t) => (t.date ? `${fmt(t.date, { month: 'short', day: 'numeric' })}${t.end ? ` to ${fmt(t.end)}` : `, ${t.date.slice(0, 4)}`}` : 'Someday');
function openTrip(id) {
  const items = () => store.get(id)?.pack || [];
  openSheet({ title: store.get(id).title, cls: 'tall', body: () => { const t = store.get(id); if (!t) return ''; return `<p class="sub">${range(t)}${t.date && t.date >= today() ? ` · ${inDays(daysTo(t.date))}${daysTo(t.date) > 1 ? ' away' : ''}` : ''}</p>${t.notes ? `<p class="prose card flat" style="margin-top:12px">${esc(t.notes)}</p>` : ''}
    <h3>Packing list</h3><form class="quick"><input placeholder="Swimsuits, chargers" aria-label="Add to the packing list" maxlength="80" autocomplete="off"><button class="round fill" type="submit" data-act="add" aria-label="Add">${icon('plus')}</button></form>${items().length ? `<div class="card list">${items().map((x, i) => `<div class="row ${x.done ? 'done' : ''}">${tick(x.done, 'tick', i, `Packed ${x.text}`)}<span class="grow"><b>${esc(x.text)}</b></span><button class="mini" type="button" data-act="rm" data-id="${i}" aria-label="Remove ${esc(x.text)}">${icon('x')}</button></div>`).join('')}</div>` : ''}<button class="linkbtn" type="button" data-act="edit">Edit trip</button>`; },
  acts: { add: (b, s, e) => { e.preventDefault(); const i = s.body.querySelector('input'), v = i.value.split(',').map((x) => x.trim()).filter(Boolean); i.value = ''; i.blur(); if (v.length) store.patch(id, { pack: [...items(), ...v.map((text) => ({ text, done: false }))] }); s.draw(); s.body.querySelector('input').focus(); },
    tick: (b) => store.patch(id, { pack: items().map((x, i) => (i === +b.dataset.id ? { ...x, done: !x.done } : x)) }), rm: (b) => store.patch(id, { pack: items().filter((x, i) => i !== +b.dataset.id) }), edit: () => tripForm(store.get(id)) } });
}
export function writeNote() {
  form({ title: `A note for ${nameOf(otherId())}`, button: 'Leave it', fields: [{ k: 'text', label: 'Your note', type: 'area', rows: 5, required: true, need: 'a few words', max: 2000 }], save: (v) => { store.put('note', { text: v.text, from: meId(), at: new Date().toISOString() }); toast(`${nameOf(otherId())} will see it on the Today page`); } });
}
const V = {
  jar: jarView,
  places: () => { const l = store.all('place').sort((a, b) => !!a.done - !!b.done || String(a.name).localeCompare(b.name)); return `<button class="btn block" type="button" data-act="addplace">${icon('plus')} Add a place</button><div style="height:14px"></div>${l.length ? `<div class="card list">${l.map((p) => `<div class="row ${p.done ? 'done' : ''}">${tick(p.done, 'been', p.id, `Been to ${p.name}`)}<button class="grow plain" type="button" data-act="place" data-id="${p.id}"><b>${esc(p.name)}</b>${p.note ? `<small>${esc(p.note)}</small>` : ''}</button>${safeUrl(p.url) ? `<a class="mini" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer" aria-label="Open the link for ${esc(p.name)}">${icon('link')}</a>` : ''}</div>`).join('')}</div>` : empty('Nowhere yet', 'Restaurants, parks and little towns you want to try.')}`; },
  trips: () => { const l = store.all('trip').sort((a, b) => (a.date || '9').localeCompare(b.date || '9')), past = (t) => (t.end || t.date || '9') < today(); const row = (t) => `<button class="card" type="button" data-act="trip" data-id="${t.id}"><span class="big">${esc(t.title)}</span><small>${range(t)}${t.date && t.date >= today() ? ` · ${inDays(daysTo(t.date))}` : ''}</small></button>`; return `<button class="btn block" type="button" data-act="addtrip">${icon('plus')} Plan a trip</button><div style="height:14px"></div>${l.length ? l.filter((t) => !past(t)).map(row).join('') + (l.some(past) ? `<h3>Where we’ve been</h3>${l.filter(past).reverse().map(row).join('')}` : '') : empty('No trips yet', 'Even “someday” counts.')}`; },
  notes: () => { const l = store.all('note').sort(byDate('at')); return `<button class="btn block" type="button" data-act="note">${icon('plus')} Write a note</button><div style="height:14px"></div>${l.length ? l.map((n) => `<div class="card"><p class="k">From ${esc(nameOf(n.from))}</p><p class="quote prose">${esc(n.text)}</p><div class="flex"><small>${new Date(n.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small>${n.from === meId() ? `<button class="mini" type="button" data-act="rmnote" data-id="${n.id}" aria-label="Remove this note">${icon('x')}</button>` : ''}</div></div>`).join('') : empty('No notes yet', 'The newest one shows up on their Today page.')}`; },
};
export const render = () => `${head('Us', 'Just the two of you')}${seg([['jar', 'Dates'], ['places', 'Places'], ['trips', 'Trips'], ['notes', 'Notes']], tab)}${V[tab]()}`;
export const setTab = (t) => { tab = t; };
export const acts = {
  tab: (b, ctx) => { tab = b.dataset.k; ctx.draw(true); }, where: (b, ctx) => { where = b.dataset.k; drawn = null; ctx.draw(); },
  draw: (b, ctx) => {
    const l = ideas().filter((i) => !i.done && (where === 'any' || !!i.home === (where === 'home'))), pool = l.length > 1 ? l.filter((i) => i.id !== drawn) : l;
    if (!pool.length) return ideaForm();
    ctx.el.querySelector('.jar').classList.add('shake');
    setTimeout(() => { drawn = pool[Math.floor(Math.random() * pool.length)].id; ctx.draw(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
  },
  did: (b) => { const i = store.get(b.dataset.id); store.patch(i.id, { done: today() }); toast('Added to dates we’ve had', () => store.patch(i.id, { done: '' })); }, addidea: () => ideaForm(), idea: (b) => ideaForm(store.get(b.dataset.id)),
  allideas: () => openSheet({ title: 'In the jar', body: () => `<div class="card list">${ideas().filter((i) => !i.done).sort((a, b) => a.text.localeCompare(b.text)).map((i) => `<button class="row" type="button" data-act="e" data-id="${i.id}"><span class="grow"><b>${esc(i.text)}</b><small>${i.home ? 'At home' : 'Going out'}</small></span></button>`).join('') || '<p class="sub pad">Nothing in the jar.</p>'}</div>`, acts: { e: (b) => ideaForm(store.get(b.dataset.id)) } }),
  addplace: () => placeForm(), place: (b) => placeForm(store.get(b.dataset.id)), been: (b) => { const p = store.get(b.dataset.id); store.patch(p.id, { done: p.done ? '' : today() }); },
  addtrip: () => tripForm(), trip: (b) => openTrip(b.dataset.id), note: writeNote, rmnote: (b) => removeItem(b.dataset.id, 'Note removed'),
};
