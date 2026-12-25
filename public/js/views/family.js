// Family: what the kids said, photos, the art gallery, and milestones.
import * as store from '../store.js';
import { esc, icon, today, fmt, head, seg, empty, form, openSheet, closeSheets, removeItem, toast, photo, choosePhotos, kids, age, byDate, meId } from '../ui.js';
import { playReview, reviewYears } from '../film.js';

let tab = 'quotes';
const isArt = (p) => p.kind === 'art';
export const photos = () => store.all('photo').filter((p) => !isArt(p)).sort(byDate('date'));
const art = () => store.all('photo').filter(isArt).sort(byDate('date'));
/** Anything dated this month and day in an earlier year. */
export function onThisDay(on = today()) {
  const hit = (x) => x.date && x.date.slice(5) === on.slice(5) && x.date < on;
  return [...photos().filter(hit), ...store.all('quote').filter(hit).map((q) => ({ ...q, q: true })), ...store.all('milestone').filter(hit)].sort(byDate('date'));
}
/** cur: who it's already for, so editing an older one never drops a name that isn't in the kids list. */
const whoField = (cur) => ({ k: 'who', label: 'Who?', max: 40, ...(kids().length ? { type: 'choice', options: [...new Set([...kids().map((k) => k.name), 'Everyone', ...(cur ? [cur] : [])])].map((n) => [n, n]), def: kids()[0].name } : { required: true, need: 'a name', ph: 'Name' }) });
const whoAge = (x) => { const a = age(kids().find((k) => k.name === x.who)?.birthday, x.date); return `${x.who || ''}${a ? `, age ${a}` : ''}`; };

export function quoteForm(q) {
  form({ title: q ? 'Edit quote' : 'They said it', value: q || {}, fields: [{ k: 'text', label: 'What did they say?', type: 'area', required: true, need: 'the quote', max: 600 }, whoField(q?.who), { k: 'date', label: 'When?', type: 'date', def: today() }],
    save: (v) => { if (q) store.patch(q.id, v); else store.put('quote', { ...v, by: meId() }); toast('Saved. That one’s a keeper.'); }, remove: q && (() => { closeSheets(); removeItem(q.id, 'Quote removed'); }) });
}
export function openQuote(id) {
  openSheet({ title: 'They said it', body: () => { const q = store.get(id); return q ? `<p class="quote">“${esc(q.text)}”</p><p class="sub">${esc(whoAge(q))} · ${fmt(q.date)}</p><button class="linkbtn" type="button" data-act="edit">Edit</button>` : '<p class="sub">Removed.</p>'; }, acts: { edit: () => quoteForm(store.get(id)) } });
}
function milestoneForm(m) {
  form({ title: m ? 'Edit milestone' : 'Add a milestone', value: m || {}, fields: [{ k: 'text', label: 'What happened?', required: true, need: 'the milestone', ph: 'Lost a first tooth', max: 200 }, whoField(m?.who), { k: 'date', label: 'When?', type: 'date', def: today() }],
    save: (v) => { if (m) store.patch(m.id, v); else store.put('milestone', { ...v, by: meId() }); }, remove: m && (() => removeItem(m.id, 'Milestone removed')) });
}
export function openPhoto(id) {
  openSheet({ title: isArt(store.get(id) || {}) ? 'Kid art' : 'Photo', cls: 'tall', body: () => { const p = store.get(id); return p ? `${photo(p.path, p.caption || 'Photo', 'full')}<p class="big">${esc(p.caption || '')}</p><p class="sub">${[isArt(p) && whoAge(p), fmt(p.date)].filter(Boolean).map(esc).join(' · ')}</p><button class="linkbtn" type="button" data-act="edit">Edit</button>` : '<p class="sub">Removed.</p>'; },
    acts: { edit: () => { const p = store.get(id); form({ title: 'Edit', value: p, fields: [{ k: 'caption', label: isArt(p) ? 'Title' : 'Caption', max: 160 }, ...(isArt(p) ? [whoField(p.who)] : []), { k: 'date', label: 'Date', type: 'date' }], save: (v) => { store.patch(id, v); }, remove: () => { closeSheets(); removeItem(id, 'Photo removed'); } }); } } });
}
async function add(kind) {
  const files = await choosePhotos(kind !== 'art'); if (!files.length) return;
  let ok = 0, last;
  for (const f of files.slice(0, 30)) {
    toast(files.length > 1 ? `Saving photo ${ok + 1} of ${files.length}…` : 'Saving photo…');
    try {
      const paths = await store.addPhoto(f, kind);
      const taken = f.lastModified && f.lastModified < Date.now() ? new Date(f.lastModified) : new Date();
      last = store.put('photo', { ...paths, kind, caption: '', date: `${taken.getFullYear()}-${String(taken.getMonth() + 1).padStart(2, '0')}-${String(taken.getDate()).padStart(2, '0')}`, who: kind === 'art' ? kids()[0]?.name || '' : '', by: meId() }); ok++;
    } catch (e) { toast(e.message); return; }
  }
  toast(ok > 1 ? `${ok} photos saved` : 'Photo saved');
  if (ok === 1) form({ title: kind === 'art' ? 'Hang it up' : 'About this photo', value: last, fields: [{ k: 'caption', label: kind === 'art' ? 'Title' : 'Caption', max: 160, ph: kind === 'art' ? 'Our house with a dragon' : 'What’s happening here?' }, ...(kind === 'art' ? [{ ...whoField(), label: 'Artist' }] : []), { k: 'date', label: 'Date', type: 'date' }], save: (v) => { store.patch(last.id, v); } });
}

const V = {
  quotes: () => { const l = store.all('quote').sort(byDate('date')); return `<button class="btn block" type="button" data-act="addquote">${icon('plus')} Write one down</button>${l.length ? `<div style="height:14px"></div>${l.map((q) => `<button class="card" type="button" data-act="quote" data-id="${q.id}"><p class="quote">“${esc(q.text)}”</p><small>${esc(whoAge(q))} · ${fmt(q.date)}</small></button>`).join('')}` : empty('No quotes yet', 'The funny things they say, kept for good.')}`; },
  photos: () => { const l = photos(); return `<button class="btn block" type="button" data-act="addphoto">${icon('camera')} Add photos</button><div style="height:14px"></div>${l.length ? `<div class="grid">${l.map((p) => `<button type="button" data-act="photo" data-id="${p.id}" aria-label="${esc(p.caption || fmt(p.date))}">${photo(p.thumb || p.path, '')}</button>`).join('')}</div>` : empty('No photos yet', 'Your favorites show up on the Today page, and again on the same day next year.')}`; },
  art: () => { const l = art(); return `<button class="btn block" type="button" data-act="addart">${icon('camera')} Hang something up</button><div style="height:18px"></div>${l.length ? `<div class="wall">${l.map((p) => `<div><button class="frame" type="button" data-act="photo" data-id="${p.id}" aria-label="${esc(p.caption || 'Artwork')}">${photo(p.thumb || p.path, '')}</button><p class="plaque"><b>${esc(p.caption || 'Untitled')}</b><small>${esc(whoAge(p))}</small></p></div>`).join('')}</div>` : empty('An empty gallery', 'Take a picture of their art, then you can let the paper go.')}`; },
  miles: () => { const l = store.all('milestone').sort(byDate('date')); return `<button class="btn block" type="button" data-act="addmile">${icon('plus')} Add a milestone</button><div style="height:14px"></div>${l.length ? `<div class="card list">${l.map((m) => `<button class="row" type="button" data-act="mile" data-id="${m.id}"><span class="grow"><b>${esc(m.text)}</b><small>${esc(whoAge(m))} · ${fmt(m.date)}</small></span></button>`).join('')}</div>` : empty('No milestones yet', 'First steps, lost teeth, big games.')}`; },
};
export function render() {
  const mem = onThisDay(), yrs = reviewYears();
  return `${head('Family', 'The things you’ll want to remember')}${seg([['quotes', 'Quotes'], ['photos', 'Photos'], ['art', 'Art'], ['miles', 'Firsts']], tab)}
    ${mem.length ? `<div class="card"><p class="k">On this day</p>${mem.slice(0, 3).map((m) => `<p><b>${m.date.slice(0, 4)}:</b> ${esc(m.q ? `“${m.text}” ${m.who}` : m.text || m.caption || 'a photo')}</p>`).join('')}</div>` : ''}${V[tab]()}
    ${yrs.length ? `<div class="card" style="margin-top:22px"><p class="k">Year in review</p><div class="chips">${yrs.map((y) => `<button class="chip" type="button" data-act="review" data-y="${y}">${y}</button>`).join('')}</div></div>` : ''}`;
}
export const setTab = (t) => { tab = t; };
export const acts = {
  tab: (b, ctx) => { tab = b.dataset.k; ctx.draw(true); }, addquote: () => quoteForm(), quote: (b) => openQuote(b.dataset.id), addphoto: () => add('photo'), addart: () => add('art'),
  photo: (b) => openPhoto(b.dataset.id), addmile: () => milestoneForm(), mile: (b) => milestoneForm(store.get(b.dataset.id)), review: (b) => playReview(+b.dataset.y),
};
