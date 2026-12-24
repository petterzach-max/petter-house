// Today: the front porch. A photo, tonight's dinner, something the kids said, what's coming, a note.
import * as store from '../store.js';
import { esc, icon, today, fmt, head, photo, HOUSE, nameOf, meId, dailyPick, inDays, tick, daysTo } from '../ui.js';
import { dinnerOn, openDay, pickForUs, openRecipe } from './kitchen.js';
import { onThisDay, openPhoto, quoteForm, openQuote } from './family.js';
import { writeNote, latestNote } from './us.js';
import { comingUp } from './plans.js';
import { openSettings } from './settings.js';
import { playReview, reviewReady } from '../film.js';

const hello = () => { const h = new Date().getHours(); return h < 4 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export function render() {
  const d = dinnerOn(today()), r = d?.recipeId && store.get(d.recipeId), mem = onThisDay();
  const pics = store.all('photo').filter((p) => p.kind !== 'art');
  const pic = mem.find((m) => m.path) || dailyPick(pics, 'hero');
  const cap = pic ? (mem.includes(pic) ? `${daysTo(today(), pic.date) > 330 ? `${+today().slice(0, 4) - +pic.date.slice(0, 4)} year${+today().slice(0, 4) - +pic.date.slice(0, 4) > 1 ? 's' : ''} ago today` : ''}${pic.caption ? `: ${pic.caption}` : ''}` : pic.caption || fmt(pic.date)) : '';
  const quotes = store.all('quote'), q = mem.find((m) => m.text && m.q) || dailyPick(quotes, 'quote');
  const next = comingUp()[0], note = latestNote(), due = store.all('todo').filter((t) => !t.done && t.due && t.due <= today()).slice(0, 4);
  const yr = reviewReady();
  return `${head(`${hello()},<br>${esc(nameOf(meId()))}`, fmt(today(), { weekday: 'long', month: 'long', day: 'numeric' }), `<button class="round" type="button" data-act="settings" aria-label="Settings">${icon('gear')}</button>`)}
    ${pic ? `<button class="hero" type="button" data-act="photo" data-id="${pic.id}" aria-label="Open photo">${photo(pic.path, pic.caption || 'Family photo')}</button><p class="cap">${esc(cap)}</p>` : `<div class="hero">${HOUSE}</div><p class="cap">Add a family photo and it shows up here.</p>`}
    <div class="card"><p class="k">Tonight’s dinner</p>${d ? `<div class="flex"><button class="grow plain" type="button" data-act="${r ? 'recipe' : 'dinner'}"><span class="big">${esc(d.title)}</span></button>${d.cook ? `<button class="pill" type="button" data-act="dinner">${d.cook === meId() ? 'You’re cooking' : `${esc(nameOf(d.cook))} is cooking`}</button>` : '<button class="chip" type="button" data-act="dinner">Who’s cooking?</button>'}</div>`
      : `<p class="big">Not decided yet</p><div class="btnrow" style="margin:10px 0 0"><button class="btn" type="button" data-act="pick">Pick for us</button><button class="btn soft" type="button" data-act="dinner">Choose</button></div>`}</div>
    <div class="duo"><button class="card" type="button" data-act="${q ? 'quote' : 'addquote'}" data-id="${q?.id || ''}"><p class="k">They said it</p>${q ? `<b class="clip">“${esc(q.text)}”</b><small>${esc(q.who)}</small>` : '<b>Write down something funny they said</b>'}</button>
      <button class="card" type="button" data-act="coming"><p class="k">Coming up</p>${next ? `<b class="clip">${esc(next.title)}</b><small>${next.days < 2 ? inDays(next.days) : `in ${inDays(next.days)}`}</small>` : '<b>Add something to look forward to</b>'}</button></div>
    ${due.length ? `<div class="card list"><h2>Due now</h2>${due.map((t) => `<div class="row">${tick(false, 'did', t.id, `Done: ${t.text}`)}<span class="grow"><b>${esc(t.text)}</b></span></div>`).join('')}</div>` : ''}
    <div class="card"><p class="k">${note ? `A note from ${esc(nameOf(note.from))}` : 'Notes'}</p>${note ? `<p class="quote prose">${esc(note.text)}</p>` : `<p>Leave each other a little something.</p>`}<button class="linkbtn" type="button" data-act="note">Write ${note ? 'one back' : 'the first one'}</button></div>
    ${yr ? `<button class="card" type="button" data-act="review"><p class="k">Year in review</p><span class="big">Our ${yr}, in a few pages</span></button>` : ''}`;
}
export const acts = {
  settings: (b, ctx) => openSettings(ctx), photo: (b) => openPhoto(b.dataset.id), recipe: () => openRecipe(dinnerOn(today()).recipeId),
  dinner: () => openDay(today()), pick: () => pickForUs(), quote: (b) => openQuote(b.dataset.id), addquote: () => quoteForm(), note: () => writeNote(),
  coming: (b, ctx) => ctx.go('plans', 'soon'), did: (b) => store.patch(b.dataset.id, { done: true, doneOn: today() }), review: () => playReview(reviewReady()),
};
