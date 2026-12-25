// Settings: who's using this phone, the kids, the opening film, and updating the app.
import * as store from '../store.js';
import { esc, icon, fmt, people, kids, meId, setMe, nameOf, openSheet, closeSheets, form, toast, photo, choosePhotos } from '../ui.js';
import { playFilm } from '../film.js';

export const FILM_KEY = 'house.film.v1'; // on this phone only: has the opening film played yet?
const saveKids = (l) => store.saveSettings({ kids: l });
/** Fixing a spelling should carry over to everything already saved under the old name. */
function renameKid(from, to) {
  for (const kind of ['quote', 'photo', 'milestone']) for (const x of store.all(kind)) if (x.who === from) store.patch(x.id, { who: to });
  for (const g of store.all('gift')) if (g.for === from) store.patch(g.id, { for: to });
}
function kidForm(i) {
  const k = kids()[i];
  form({ title: k ? 'Edit' : 'Add a child', value: k || {}, fields: [{ k: 'name', label: 'Name', required: true, need: 'a name', max: 30 }, { k: 'birthday', label: 'Birthday', type: 'date' }],
    save: (v) => { saveKids(k ? kids().map((x, n) => (n === i ? v : x)) : [...kids(), v]); if (k && k.name !== v.name) renameKid(k.name, v.name); }, remove: k && (() => { const old = kids(); saveKids(old.filter((x, n) => n !== i)); toast(`${k.name} removed`, () => saveKids(old)); }) });
}
function filmSheet() {
  const film = () => store.settings().film || [];
  openSheet({ title: 'Opening film', cls: 'tall', body: () => { const s = store.settings(); return `<p class="sub">Plays once on each phone: the photos, a title, then your note. Six to ten photos is about right. Upright ones fill the screen.</p>
    <div class="grid" style="margin:14px 0">${film().map((p, i) => `<button type="button" data-act="shot" data-i="${i}" aria-label="Film photo ${i + 1}">${photo(p.thumb || p.path, '')}</button>`).join('')}</div>
    ${film().length < 10 ? `<button class="btn block" type="button" data-act="add">${icon('camera')} Add photos (${film().length} of 10)</button>` : ''}
    <button class="btn soft block" type="button" data-act="words">${s.filmNote ? 'Change the words' : 'Write the note'}</button>
    ${s.filmNote ? `<div class="card flat" style="margin-top:14px"><p class="prose">${esc(s.filmNote)}</p></div>` : ''}
    <button class="btn soft block" type="button" data-act="play">Watch it</button>
    <button class="btn soft block" type="button" data-act="next">Play it the next time this phone opens the app</button>`; },
  acts: {
    add: async () => {
      const files = (await choosePhotos(true)).slice(0, 10 - film().length); let n = 0;
      for (const f of files) { toast(`Saving photo ${n + 1} of ${files.length}…`); try { const p = await store.addPhoto(f, 'film'); store.saveSettings({ film: [...film(), p] }); n++; } catch (e) { return toast(e.message); } }
      if (n) toast(`${n} photo${n > 1 ? 's' : ''} added`);
    },
    shot: (b) => { const i = +b.dataset.i; openSheet({ title: `Photo ${i + 1}`, body: `${photo(film()[i].path, 'Film photo', 'full')}<div class="btnrow">${i ? '<button class="btn soft" type="button" data-act="mv" data-d="-1">Earlier</button>' : ''}${i < film().length - 1 ? '<button class="btn soft" type="button" data-act="mv" data-d="1">Later</button>' : ''}</div><button class="linkbtn danger" type="button" data-act="rm">Remove</button>`,
      acts: { mv: (x, s) => { const l = film(), j = i + +x.dataset.d; [l[i], l[j]] = [l[j], l[i]]; store.saveSettings({ film: [...l] }); s.close(); }, rm: (x, s) => { const old = film(); store.saveSettings({ film: old.filter((p, n) => n !== i) }); s.close(); toast('Photo removed', () => store.saveSettings({ film: old })); } } }); },
    words: () => { const s = store.settings(); form({ title: 'The words', value: s, fields: [{ k: 'filmLine', label: 'First line', max: 80, ph: 'For the best part of every day' }, { k: 'filmTitle', label: 'Greeting', max: 60, ph: `Merry Christmas, ${nameOf('b')}` }, { k: 'filmNote', label: 'Your note', type: 'area', rows: 8, max: 3000 }], save: (v) => { store.saveSettings(v); } }); },
    play: () => playFilm(), next: () => { localStorage.removeItem(FILM_KEY); closeSheets(); toast('Ready. Close the app now, and it plays next time.'); },
  } });
}
export function openSettings(ctx) {
  let ver = '…';
  const s = openSheet({ title: 'Settings', cls: 'tall', body: () => `<fieldset class="fld"><legend>Who uses this phone?</legend><div class="chips">${people().map((p) => `<button class="chip ${meId() === p.id ? 'on' : ''}" type="button" aria-pressed="${meId() === p.id}" data-act="me" data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div></fieldset>
    <div class="card list"><h2>The kids</h2>${kids().map((k, i) => `<button class="row" type="button" data-act="kid" data-i="${i}"><span class="grow"><b>${esc(k.name)}</b><small>${k.birthday ? fmt(k.birthday) : 'Add a birthday'}</small></span>${icon('go')}</button>`).join('')}<button class="row" type="button" data-act="kid" data-i="-1"><span class="grow"><b>Add a child</b></span>${icon('plus')}</button></div>
    <div class="card list"><button class="row" type="button" data-act="film"><span class="grow"><b>Opening film</b><small>Photos and a note</small></span>${icon('go')}</button><button class="row" type="button" data-act="names"><span class="grow"><b>Our names</b></span>${icon('go')}</button></div>
    <button class="btn block" type="button" data-act="update">Update app</button><p class="hint" style="text-align:center">Version ${esc(ver)}${store.pending() ? ` · ${store.pending()} change${store.pending() > 1 ? 's' : ''} waiting for signal` : ' · everything is saved'}</p>
    <button class="linkbtn" type="button" data-act="out">Sign out on this phone</button>`,
  acts: {
    me: (b, sh) => { setMe(b.dataset.id); sh.draw(); ctx.draw(); }, kid: (b) => kidForm(+b.dataset.i), film: filmSheet,
    names: () => form({ title: 'Our names', value: { a: nameOf('a'), b: nameOf('b') }, fields: [{ k: 'a', label: 'First person', required: true, need: 'a name', max: 30 }, { k: 'b', label: 'Second person', required: true, need: 'a name', max: 30 }], save: (v) => { store.saveSettings({ people: [{ id: 'a', name: v.a }, { id: 'b', name: v.b }] }); } }),
    update: (b) => update(b),
    out: async () => { if (store.pending() && !(await store.sync())) return toast('Wait for signal first, so nothing is lost'); if (store.pending()) return toast('Still saving. Try again in a moment.'); await store.signOut(); location.reload(); },
  } });
  installed().then((v) => { ver = v || 'not saved for offline yet'; s.draw(); });
}
async function installed() { try { return (await caches.keys()).find((n) => n.startsWith('shell-'))?.slice(6); } catch { return null; } }
async function update(btn) {
  btn.disabled = true; btn.textContent = 'Checking…';
  try {
    const r = await fetch('sw.js', { cache: 'no-store' }); if (!r.ok) throw new Error('unreachable');
    const latest = ((await r.text()).match(/VERSION = '([^']+)'/) || [])[1], have = await installed();
    btn.textContent = latest !== have ? `Updating to ${latest}…` : 'Up to date. Reloading…';
    await store.sync();
    const reg = await navigator.serviceWorker?.getRegistration();
    await Promise.race([reg?.update(), new Promise((x) => setTimeout(x, 4000))]).catch(() => {});
    setTimeout(() => location.reload(), 700);
  } catch { btn.disabled = false; btn.textContent = 'Update app'; toast('Couldn’t check for updates. Try again with better signal.'); }
}
