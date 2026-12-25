// Kitchen: this week's dinners, recipes, and the grocery list that goes to My H-E-B.
import * as store from '../store.js';
import * as F from '../food.js';
import { esc, safeUrl, icon, today, addDays, fmt, dayName, daysTo, people, nameOf, meId, toast, removeItem, openSheet, closeSheets, form, copyText, seg, empty, head, tick } from '../ui.js';

let tab = 'week', query = '', filter = 'all', showPantry = false;
const TYPES = ['Mexican', 'Pasta', 'Asian', 'Beef', 'Chicken', 'Fish', 'Breakfast', 'Other'];

// ---------- plan ----------
const planId = (date) => store.fixedId(`plan:${date}`);
export const dinnerOn = (date) => { const p = store.get(planId(date)); return p?.title ? p : null; };
export const setDinner = (date, part) => store.upsert('plan', planId(date), { date, ...part });
export const clearDinner = (date) => { const old = dinnerOn(date); if (!old) return; const { id, ...data } = old; setDinner(date, { title: '', recipeId: '', cook: '' }); toast('Dinner cleared', () => setDinner(date, data)); };
export const recipes = () => store.all('recipe').sort((a, b) => a.title.localeCompare(b.title));
/** recipeId -> the closest date it was cooked or planned, for "haven't had it lately". */
function lastDates(near) {
  const m = {};
  for (const p of store.all('plan')) if (p.recipeId && p.date !== near) { const d = Math.abs(daysTo(p.date, near)); if (!m[p.recipeId] || d < Math.abs(daysTo(m[p.recipeId], near))) m[p.recipeId] = p.date; }
  return m;
}
function suggest(date, exclude = []) {
  const usedTypes = [-2, -1, 1, 2].map((n) => { const p = dinnerOn(addDays(date, n)); return p?.recipeId && store.get(p.recipeId)?.type; });
  return F.pick(recipes(), { date, last: lastDates(date), usedTypes, exclude });
}
const planRecipe = (date, r) => setDinner(date, { title: r.title, recipeId: r.id });
const mins = (n) => (!n ? '' : n < 90 ? `${n} min` : `${F.niceNum(Math.round(n / 30) / 2)} hr`);
export const meta = (r) => [mins(r.mins), r.serves && `serves ${r.serves}`, r.slow && 'slow cooker'].filter(Boolean).join(' · ');

/** "Pick dinner for us": one suggestion at a time. */
export function pickForUs(date = today()) {
  const seen = []; let r = suggest(date);
  openSheet({ title: date === today() ? 'Pick dinner for us' : `Dinner for ${dayName(date)}`,
    body: () => (r ? `<div class="pick" aria-live="polite"><p class="k">How about</p><p class="huge">${esc(r.title)}</p><p class="sub">${esc(meta(r))}</p>
      <button class="btn block" data-act="yes">Yes, let’s have it</button><button class="btn soft block" data-act="next">${icon('shuffle')} Something else</button><button class="linkbtn" data-act="see">See what’s in it</button></div>`
      : empty('That’s all of them', 'Add a few more recipes, or start over.', 'again', 'Start over')),
    acts: {
      yes: (b, s) => { planRecipe(date, r); s.close(); toast(`${r.title} is on for ${dayName(date).toLowerCase()}`); },
      next: (b, s) => { seen.push(r.id); r = suggest(date, seen); s.draw(); },
      again: (b, s) => { seen.length = 0; r = suggest(date); s.draw(); },
      see: () => openRecipe(r.id),
    } });
}

function dayCard(date, p) {
  const r = p?.recipeId && store.get(p.recipeId);
  return `<div class="day ${p ? '' : 'open'}"><button class="day-main" type="button" data-act="day" data-date="${date}"><span class="dow">${dayName(date)}<small>${fmt(date, { month: 'short', day: 'numeric' })}</small></span>
    <span class="grow"><b>${p ? esc(p.title) : 'Nothing planned'}</b>${p && (p.cook || r) ? `<small>${[p.cook && `${esc(nameOf(p.cook))} is cooking`, r && esc(mins(r.mins))].filter(Boolean).join(' · ')}</small>` : ''}</span>${icon(p ? 'go' : 'plus')}</button></div>`;
}
function weekView() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i)), open = days.filter((d) => !dinnerOn(d));
  return `<div class="btnrow">${open.length ? `<button class="btn" type="button" data-act="fill">${icon('shuffle')} Fill the open nights</button>` : ''}<button class="btn soft" type="button" data-act="tab" data-k="shop">Groceries</button></div>
    <div class="card list">${days.map((d) => dayCard(d, dinnerOn(d))).join('')}</div>`;
}
export function openDay(date) {
  openSheet({ title: `${dayName(date)}’s dinner`, body: () => {
    const p = dinnerOn(date), r = p?.recipeId && store.get(p.recipeId);
    return `${p ? `<div class="card flat"><p class="big">${esc(p.title)}</p>${r ? `<p class="sub">${esc(meta(r))}</p><button class="linkbtn" data-act="see">Open the recipe</button>` : ''}</div>
      <fieldset class="fld"><legend>Who’s cooking?</legend><div class="chips">${people().map((x) => `<button class="chip ${p.cook === x.id ? 'on' : ''}" type="button" aria-pressed="${p.cook === x.id}" data-act="cook" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div></fieldset>` : ''}
      <button class="btn block" type="button" data-act="pick">${icon('shuffle')} Pick dinner for us</button>
      <button class="btn soft block" type="button" data-act="choose">Choose from our recipes</button>
      <div class="chips spaced">${['Leftovers', 'Eating out', 'Pizza night'].map((t) => `<button class="chip" type="button" data-act="quick" data-t="${t}">${t}</button>`).join('')}<button class="chip" type="button" data-act="own">Type our own</button></div>
      ${p ? '<button class="linkbtn danger" type="button" data-act="clear">Clear this night</button>' : ''}`;
  }, acts: {
    cook: (b) => setDinner(date, { cook: dinnerOn(date)?.cook === b.dataset.id ? '' : b.dataset.id }),
    pick: (b, s) => { s.close(); pickForUs(date); }, choose: (b, s) => { s.close(); chooseRecipe(date); },
    quick: (b, s) => { setDinner(date, { title: b.dataset.t, recipeId: '' }); s.close(); },
    own: (b, s) => { s.close(); form({ title: `${dayName(date)}’s dinner`, fields: [{ k: 'title', label: 'What are we having?', required: true, need: 'a dinner', max: 80 }], save: (v) => setDinner(date, { title: v.title, recipeId: '' }) }); },
    see: () => openRecipe(dinnerOn(date).recipeId), clear: (b, s) => { s.close(); clearDinner(date); },
  } });
}
function chooseRecipe(date) {
  let q = '';
  const rows = () => recipes().filter((r) => r.title.toLowerCase().includes(q.toLowerCase())).map((r) => `<button class="row" type="button" data-act="take" data-id="${r.id}"><span class="grow"><b>${esc(r.title)}</b><small>${esc(meta(r))}</small></span>${icon('plus')}</button>`).join('') || '<p class="sub pad">No recipe by that name yet.</p>';
  openSheet({ title: `Choose for ${dayName(date)}`, body: `<input class="search" type="search" placeholder="Search recipes" aria-label="Search recipes" data-in="find"><div class="card list" data-rows>${rows()}</div>`,
    acts: { find: (b, s) => { q = b.value; s.body.querySelector('[data-rows]').innerHTML = rows(); }, take: (b, s) => { const r = store.get(b.dataset.id); planRecipe(date, r); s.close(); toast(`${r.title} is on for ${dayName(date).toLowerCase()}`); } } });
}

// ---------- recipes ----------
const FILTERS = [['all', 'All'], ['loved', 'Loved'], ['quick', '35 min or less'], ['slow', 'Slow cooker']];
const passes = (r) => (filter === 'loved' ? F.love(r) > 0 : filter === 'quick' ? r.mins && r.mins <= 35 : filter === 'slow' ? r.slow : filter.startsWith('t:') ? r.type === filter.slice(2) : true);
function recipeRows() {
  const list = recipes().filter((r) => passes(r) && `${r.title} ${r.type} ${(r.ingredients || []).join(' ')}`.toLowerCase().includes(query.toLowerCase().trim()));
  return list.map((r) => `<div class="row"><button class="grow plain" type="button" data-act="recipe" data-id="${r.id}"><b>${esc(r.title)}</b><small>${esc(meta(r))}</small></button><button class="heart ${r.likes?.[meId()] > 0 ? 'on' : ''}" type="button" aria-pressed="${r.likes?.[meId()] > 0}" aria-label="Love ${esc(r.title)}" data-act="love" data-id="${r.id}">${icon('us', r.likes?.[meId()] > 0)}</button></div>`).join('')
    || `<p class="sub pad">${filter === 'loved' ? 'Tap the heart on a dinner you love and it shows up here.' : 'Nothing matches that.'}</p>`;
}
function recipesView() {
  const types = TYPES.filter((t) => recipes().some((r) => r.type === t));
  return `<div class="btnrow"><button class="btn" type="button" data-act="addlink">${icon('link')} Add from a link</button><button class="btn soft" type="button" data-act="addpaste">Paste or type</button></div>
    <input class="search" type="search" placeholder="Search a dinner or an ingredient" aria-label="Search recipes" value="${esc(query)}" data-in="find">
    <div class="chips scroll">${[...FILTERS, ...types.map((t) => [`t:${t}`, t])].map(([k, t]) => `<button class="chip ${filter === k ? 'on' : ''}" type="button" aria-pressed="${filter === k}" data-act="filter" data-k="${k}">${t}</button>`).join('')}</div>
    <div class="card list" data-rows>${recipeRows()}</div>`;
}
export function openRecipe(id) {
  if (!store.get(id)) return;
  openSheet({ title: 'Recipe', cls: 'tall', body: () => {
    const r = store.get(id); if (!r) return '<p class="sub">This recipe was removed.</p>';
    const mine = r.likes?.[meId()] || 0, url = safeUrl(r.url);
    return `<p class="huge">${esc(r.title)}</p><p class="sub">${esc(meta(r))}</p>
      <div class="chips spaced"><button class="chip ${mine > 0 ? 'on' : ''}" type="button" aria-pressed="${mine > 0}" data-act="like" data-v="1">${icon('us', mine > 0)} Love it</button><button class="chip ${mine < 0 ? 'on' : ''}" type="button" aria-pressed="${mine < 0}" data-act="like" data-v="-1">${icon('no')} Don’t suggest it</button></div>
      ${people().filter((p) => p.id !== meId() && r.likes?.[p.id] > 0).map((p) => `<p class="sub">${esc(p.name)} loves this one.</p>`).join('')}
      <button class="btn block" type="button" data-act="cookit">Put it on the week</button>
      ${url ? `<a class="btn soft block" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon('link')} Directions${r.site ? ` at ${esc(r.site)}` : ''}</a>` : ''}
      <h3>Ingredients</h3><ul class="ing">${(r.ingredients || []).map((i) => `<li>${esc(i.replace(/\(\s*,\s*/g, '(').replace(/\b0\.6666+\d*/, '2/3').replace(/\b0\.333+\d*/, '1/3'))}</li>`).join('')}</ul>
      ${r.steps ? `<h3>Directions</h3><p class="prose">${esc(r.steps)}</p>` : ''}${r.notes ? `<h3>Our notes</h3><p class="prose">${esc(r.notes)}</p>` : ''}
      <h3>My H-E-B</h3><label class="fld check"><input type="checkbox" data-in="heb" ${r.heb ? 'checked' : ''}><span>This dinner has its own saved list in My H-E-B</span></label>
      <button class="btn soft block" type="button" data-act="ownlist">${r.heb ? 'Copy its list again' : 'Make its own H-E-B list'}</button>
      <p class="hint">Worth doing for dinners you repeat: match the products once, then move them all at once each time.</p>
      <button class="linkbtn" type="button" data-act="edit">Edit this recipe</button>`;
  }, acts: {
    like: (b) => { const r = store.get(id), v = +b.dataset.v; store.patch(id, { likes: { ...r.likes, [meId()]: r.likes?.[meId()] === v ? 0 : v } }); },
    cookit: () => { const r = store.get(id); openSheet({ title: 'Which night?', body: `<div class="card list">${Array.from({ length: 14 }, (_, i) => addDays(today(), i)).map((d) => `<button class="row" type="button" data-act="on" data-date="${d}"><span class="grow"><b>${dayName(d)}, ${fmt(d, { month: 'short', day: 'numeric' })}</b><small>${esc(dinnerOn(d)?.title || 'Nothing planned')}</small></span>${icon('plus')}</button>`).join('')}</div>`,
      acts: { on: (b) => { planRecipe(b.dataset.date, r); closeSheets(); toast(`${r.title} is on for ${dayName(b.dataset.date).toLowerCase()}`); } } }); },
    heb: (b) => store.patch(id, { heb: b.checked }),
    ownlist: () => { const r = store.get(id); const rows = F.combine([r], fixes()); copyFlow(rows.filter((x) => !x.pantry).map((x) => x.name), F.listName(r.title), () => store.patch(id, { heb: true })); },
    edit: () => editRecipe(store.get(id)),
  } });
}
const lines = (t) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 80);
function editRecipe(r = {}, title = r.id ? 'Edit recipe' : 'Add a recipe', why = '') {
  form({ title, intro: why ? `<p class="sub">${esc(why)}</p>` : '', value: { ...r, ingredients: (r.ingredients || []).join('\n') }, fields: [
    { k: 'title', label: 'Name', required: true, need: 'a name', max: 120 },
    { k: 'ingredients', label: 'Ingredients, one per line', type: 'area', rows: 8, required: true, need: 'the ingredients', ph: '1 lb ground beef\n1 onion\n2 cans black beans' },
    { k: 'mins', label: 'Minutes to make', type: 'number' }, { k: 'serves', label: 'Serves', type: 'number' },
    { k: 'type', label: 'Kind', type: 'choice', options: TYPES.map((t) => [t, t]), def: 'Other' }, { k: 'slow', label: 'Slow cooker', type: 'check' },
    { k: 'url', label: 'Link to the directions', type: 'url', max: 1000 }, { k: 'steps', label: 'Directions, if there’s no link', type: 'area', rows: 4, max: 8000 }, { k: 'notes', label: 'Our notes', type: 'area' },
  ], save: (v) => {
    if (v.url && !safeUrl(v.url)) throw new Error('That link should start with https://');
    const data = { ...r, ...v, ingredients: lines(v.ingredients), mins: +v.mins || 0, serves: +v.serves || null };
    if (r.id) store.put('recipe', data, r.id); else store.put('recipe', { likes: {}, ...data });
    toast(r.id ? 'Recipe saved' : `${v.title} is in your recipes`);
  }, remove: r.id ? () => { closeSheets(); removeItem(r.id, 'Recipe removed'); } : null });
}
function addFromLink() {
  form({ title: 'Add from a link', button: 'Get the recipe', intro: '<p class="sub">Copy the link from a recipe page and paste it here. The directions stay on their site, one tap away.</p>',
    fields: [{ k: 'url', label: 'Recipe link', type: 'url', required: true, need: 'the link', ph: 'https://', max: 2000 }],
    save: async (v) => {
      const same = recipes().find((r) => r.url && r.url.replace(/[?#].*/, '') === v.url.replace(/[?#].*/, ''));
      if (same) throw new Error(`You already have this one: ${same.title}.`);
      let r; const ok = safeUrl(v.url);
      try { r = await store.importRecipe(v.url); } catch (e) {
        // Some big sites refuse apps like this one. Keep the link and let them paste the ingredients.
        if (!ok || !/blocks recipe importing/.test(e.message)) throw e;
        const site = new URL(ok).hostname.replace(/^www\./, '');
        setTimeout(() => editRecipe({ url: ok, site, title: F.titleFromUrl(ok) }, 'Paste the ingredients', `${site} doesn’t let apps read its recipes. Copy the ingredients from the page and paste them below. The link is saved for the directions.`), 0);
        return;
      }
      setTimeout(() => editRecipe(r, 'Look it over'), 0);
    } });
}

// ---------- groceries ----------
const fixes = () => Object.fromEntries(store.all('fix').map((f) => [f.key, f]));
const markId = (key) => store.fixedId(`mark:${key}`);
/** Ticks last a week, so last week's "have it" can't hide something you need this week. */
const mark = (key) => { const m = store.get(markId(key)); return !m || (m.on && !key.startsWith('night:') && daysTo(m.on) < -6) ? '' : m.state || ''; };
const setMark = (key, state) => store.upsert('mark', markId(key), { key, state, on: today() });
const nights = () => Array.from({ length: 7 }, (_, i) => addDays(today(), i)).map((d) => ({ date: d, p: dinnerOn(d) })).filter((x) => x.p?.recipeId && store.get(x.p.recipeId));
// The recipe is part of the key, so swapping a dinner after shopping puts the new one back on the list.
const nightKey = (n) => `night:${n.date}:${n.p.recipeId}`;
const nightOn = (n) => mark(nightKey(n)) !== 'skip';
/** Everything on the list right now, split into to-buy, have, pantry, and dinners with their own H-E-B list. */
export function shopping() {
  const on = nights().filter(nightOn).map((n) => ({ ...store.get(n.p.recipeId), date: n.date }));
  const saved = on.filter((r) => r.heb), rows = F.combine(on.filter((r) => !r.heb), fixes());
  const need = rows.filter((r) => (r.pantry ? mark(r.key) === 'need' : true));
  const extras = store.all('grocery').sort((a, b) => String(a.name).localeCompare(b.name));
  const onList = extras.filter((x) => !x.basic || x.on);
  const names = new Set(onList.map((x) => x.name.toLowerCase()));
  const buy = [...need.filter((r) => mark(r.key) !== 'have').map((r) => r.name).filter((n) => !names.has(n.toLowerCase())), ...onList.filter((x) => !x.done).map((x) => x.name)];
  return { on, saved, need, pantry: rows.filter((r) => r.pantry && mark(r.key) !== 'need'), extras: onList, basics: extras.filter((x) => x.basic), buy };
}
function shopRow(r) {
  const have = mark(r.key) === 'have';
  return `<div class="row ${have ? 'done' : ''}">${tick(have, 'have', r.key, `Have ${r.name}`)}<button class="grow plain" type="button" data-act="item" data-key="${esc(r.key)}"><b>${esc(r.name)}</b></button><span class="q">${esc(r.amount)}</span></div>`;
}
function shopView() {
  const s = shopping(), all = nights();
  const aisles = F.AISLES.map((a) => [a, s.need.filter((r) => r.aisle === a)]).filter(([, l]) => l.length);
  return `${all.length ? `<div class="chips scroll" aria-label="Nights to shop for">${all.map((n) => `<button class="chip ${nightOn(n) ? 'on' : ''}" type="button" aria-pressed="${nightOn(n)}" data-act="night" data-date="${n.date}">${fmt(n.date, { weekday: 'short' })}: ${esc(n.p.title)}</button>`).join('')}</div>` : ''}
    <form class="quick" data-form="extra"><input name="name" placeholder="Add milk, snacks, anything" aria-label="Add an item" maxlength="60" autocomplete="off" enterkeyhint="done"><button class="round fill" type="submit" aria-label="Add">${icon('plus')}</button></form>
    ${s.buy.length || s.need.length || s.extras.length ? `<p class="sub">Tick what you already have. Amounts are estimates, so give them a quick look.</p>` : all.length ? '<p class="sub">All shopped. Tap a night above to put its groceries back on the list.</p>' : empty('No groceries yet', 'Plan a few dinners and the list builds itself.', 'toweek', 'Plan the week')}
    ${s.saved.length ? `<div class="card"><p class="k">Already saved in My H-E-B</p>${s.saved.map((r) => `<p><b>${esc(r.title)}</b>: open its list and use Move items.</p>`).join('')}</div>` : ''}
    ${s.extras.length ? `<div class="card list"><h2>Added by us</h2>${s.extras.map((x) => `<div class="row ${x.done ? 'done' : ''}">${tick(x.done, 'gotextra', x.id, `Have ${x.name}`)}<span class="grow"><b>${esc(x.name)}</b></span><button class="mini" type="button" data-act="dropextra" data-id="${x.id}" aria-label="Take ${esc(x.name)} off the list">${icon('x')}</button></div>`).join('')}</div>` : ''}
    ${aisles.map(([a, l]) => `<div class="card list"><h2>${a}</h2>${l.map(shopRow).join('')}</div>`).join('')}
    ${s.pantry.length ? `<div class="card list"><button class="row head" type="button" data-act="pantry" aria-expanded="${showPantry}"><span class="grow"><b>Probably in your pantry (${s.pantry.length})</b><small>Not on the list. Tap to check for anything you’re out of.</small></span>${icon(showPantry ? 'x' : 'go')}</button>${showPantry ? s.pantry.map((r) => `<div class="row"><span class="grow"><b>${esc(r.name)}</b></span><span class="q">${esc(r.amount)}</span><button class="chip" type="button" data-act="need" data-key="${esc(r.key)}">We’re out</button></div>`).join('') : ''}</div>` : ''}
    <div class="btnrow"><button class="btn soft" type="button" data-act="basics">Weekly basics</button>${s.need.length || s.extras.length ? '<button class="btn soft" type="button" data-act="reset">We’ve shopped</button>' : ''}</div>
    ${s.buy.length ? `<div class="stick"><button class="btn block" type="button" data-act="heb">Copy ${s.buy.length} for H-E-B</button></div>` : ''}`;
}
function openItem(key) {
  const row = shopping().need.find((r) => r.key === key); if (!row) return;
  const fixId = store.fixedId(`fix:${row.raw}`), save = (part) => store.upsert('fix', fixId, { key: row.raw, ...part });
  openSheet({ title: row.name, body: `<ul class="ing">${row.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p class="sub">For ${esc(row.from.join(', '))}</p>
    <a class="btn block" href="${esc(F.hebSearch(row.name))}" target="_blank" rel="noopener noreferrer">${icon('search')} Find it at H-E-B</a>
    <button class="btn soft block" type="button" data-act="rename">Rename it</button>
    <button class="btn soft block" type="button" data-act="pantry">We always have this</button>
    <button class="linkbtn danger" type="button" data-act="never">Never put this on a list</button>`,
  acts: {
    rename: (b, s) => { s.close(); form({ title: 'Rename it', value: { name: row.name, aisle: row.aisle }, intro: '<p class="sub">The app remembers this for every recipe.</p>', fields: [{ k: 'name', label: 'What to call it', required: true, need: 'a name', max: 60 }, { k: 'aisle', label: 'Aisle', type: 'choice', options: F.AISLES.map((a) => [a, a]) }], save: (v) => { save(v); } }); },
    pantry: (b, s) => { save({ pantry: true }); setMark(row.key, ''); s.close(); toast(`${row.name} moved to the pantry`, () => save({ pantry: false })); },
    never: (b, s) => { save({ skip: true }); s.close(); toast(`${row.name} won’t show up again`, () => save({ skip: false })); },
  } });
}
/** The H-E-B steps: copy, paste into Siri, then match and move inside My H-E-B. */
function copyFlow(names, list = 'Petter House', onDone) {
  const parts = F.siriLines(names, list); if (!parts.length) return toast('There’s nothing on the list yet');
  const done = new Set();
  openSheet({ title: 'Send to My H-E-B', cls: 'tall', body: () => `
    ${list === 'Petter House' ? '' : `<p>First make a list named <b>${esc(list)}</b> in My H-E-B.</p>`}
    <ol class="steps"><li><b>Copy</b>${parts.length > 1 ? ` part 1. There are ${parts.length} parts, so do them one at a time.` : ' the line.'}</li><li>Open Siri by holding the side button, and <b>paste it</b> into the typing box.</li><li>In My H-E-B, open <b>${esc(list)}</b>. Tap <b>Find item</b> on each one to pick the product, then <b>Move items</b> to your cart.</li></ol>
    ${parts.map((p, i) => `<div class="card flat ${done.has(i) ? 'copied' : ''}"><p class="k">${parts.length > 1 ? `Part ${i + 1} of ${parts.length}: ` : ''}${p.count} item${p.count > 1 ? 's' : ''}</p><p class="siri">${esc(p.text)}</p><button class="btn block" type="button" data-act="copy" data-i="${i}">${done.has(i) ? `${icon('check')} Copied` : 'Copy'}</button></div>`).join('')}
    <button class="btn soft block" type="button" data-act="one">Or find them one at a time</button>
    <p class="hint">If Siri says it can’t: check that Settings, Siri is set to Siri Classic, with “Use with Siri Requests” on for My H-E-B.</p>
    ${onDone ? '<button class="btn block" type="button" data-act="fin">The list is saved in My H-E-B</button>' : ''}`,
  acts: {
    copy: async (b, s) => { const i = +b.dataset.i; if (await copyText(parts[i].text)) { done.add(i); s.draw(); toast('Copied. Now paste it into Siri.'); } else toast('Press and hold the line to copy it'); },
    one: () => openSheet({ title: 'Find each one', body: `<p class="sub">Opens a search at H-E-B for each item.</p><div class="card list">${names.map((n) => `<a class="row" href="${esc(F.hebSearch(n))}" target="_blank" rel="noopener noreferrer"><span class="grow"><b>${esc(n)}</b></span>${icon('search')}</a>`).join('')}</div>` }),
    fin: (b, s) => { onDone(); s.close(); toast('Saved. Next time, just open that list.'); },
  } });
}
function openBasics() {
  openSheet({ title: 'Weekly basics', body: () => { const l = shopping().basics; return `<p class="sub">Things you buy most weeks. Tick what you need this time.</p><form class="quick" data-act="noop"><input name="name" placeholder="Milk, eggs, bananas" aria-label="Add a basic" maxlength="60" autocomplete="off"><button class="round fill" type="submit" data-act="add" aria-label="Add">${icon('plus')}</button></form>
    ${l.length ? `<div class="card list">${l.map((x) => `<div class="row">${tick(x.on, 'flip', x.id, `Need ${x.name}`)}<span class="grow"><b>${esc(x.name)}</b></span><button class="mini" type="button" data-act="rm" data-id="${x.id}" aria-label="Remove ${esc(x.name)}">${icon('x')}</button></div>`).join('')}</div>` : ''}`; },
  acts: { add: (b, s, e) => { e.preventDefault(); const i = s.body.querySelector('input'), v = i.value; i.value = ''; i.blur(); addItems(v, { basic: true, on: true }); s.draw(); s.body.querySelector('input').focus(); },
    flip: (b) => { const x = store.get(b.dataset.id); store.patch(x.id, { on: !x.on, done: false }); }, rm: (b) => removeItem(b.dataset.id) } });
}
function addItems(text, more = {}) {
  const have = store.all('grocery');
  for (const name of text.split(/[,\n]+/).map((x) => F.cap(x.trim())).filter(Boolean)) {
    const old = have.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (old) store.patch(old.id, old.basic || more.basic ? { basic: true, on: true, done: false } : { done: false }); else have.push(store.put('grocery', { name, by: meId(), done: false, ...more }));
  }
}
function resetList() {
  const before = [...store.all('mark'), ...store.all('grocery')];
  for (const m of store.all('mark')) if (m.state && !m.key.startsWith('night:')) store.patch(m.id, { state: '' });
  for (const n of nights()) if (nightOn(n)) setMark(nightKey(n), 'skip');
  for (const x of store.all('grocery')) if (x.basic) { if (x.on || x.done) store.patch(x.id, { on: false, done: false }); } else store.remove(x.id);
  const ids = new Set(before.map((x) => x.id)), made = store.all('mark').filter((m) => !ids.has(m.id));
  toast('Nice. The list is clear for next time.', () => { made.forEach((m) => store.patch(m.id, { state: '' })); before.forEach(({ id, ...d }) => { store.restore(id); store.patch(id, d); }); });
}

// ---------- screen ----------
export function render() {
  const n = tab === 'shop' ? shopping().buy.length : 0, planned = nights().length;
  const sub = tab === 'shop' ? `${planned} dinner${planned === 1 ? '' : 's'}, ${n} thing${n === 1 ? '' : 's'} to buy` : tab === 'recipes' ? `${recipes().length} dinners to choose from` : 'What’s for dinner this week';
  return `${head('Kitchen', sub)}${seg([['week', 'This week'], ['recipes', 'Recipes'], ['shop', 'Groceries']], tab)}${tab === 'week' ? weekView() : tab === 'recipes' ? recipesView() : shopView()}`;
}
export const setTab = (t) => { tab = t; };
export const acts = {
  tab: (b, ctx) => { tab = b.dataset.k; ctx.draw(true); }, toweek: (b, ctx) => { tab = 'week'; ctx.draw(true); },
  day: (b) => openDay(b.dataset.date),
  fill: () => {
    const made = [];
    for (let i = 0; i < 7; i++) { const d = addDays(today(), i); if (dinnerOn(d)) continue; const r = suggest(d, nights().map((n) => n.p.recipeId)); if (r) { planRecipe(d, r); made.push(d); } }
    toast(made.length ? `${made.length} night${made.length > 1 ? 's' : ''} filled. Tap one to change it.` : 'Add a few more recipes first', made.length ? () => made.forEach((d) => setDinner(d, { title: '', recipeId: '' })) : null);
  },
  recipe: (b) => openRecipe(b.dataset.id),
  love: (b) => { const r = store.get(b.dataset.id); store.patch(r.id, { likes: { ...r.likes, [meId()]: r.likes?.[meId()] > 0 ? 0 : 1 } }); },
  filter: (b, ctx) => { filter = b.dataset.k; ctx.draw(); }, find: (b, ctx) => { query = b.value; ctx.el.querySelector('[data-rows]').innerHTML = recipeRows(); },
  addlink: addFromLink, addpaste: () => editRecipe(),
  have: (b) => setMark(b.dataset.id, mark(b.dataset.id) === 'have' ? (shopping().need.find((r) => r.key === b.dataset.id)?.pantry ? 'need' : '') : 'have'),
  need: (b) => setMark(b.dataset.key, 'need'), item: (b) => openItem(b.dataset.key), pantry: (b, ctx) => { showPantry = !showPantry; ctx.draw(); },
  night: (b) => { const n = nights().find((x) => x.date === b.dataset.date); if (n) setMark(nightKey(n), nightOn(n) ? 'skip' : ''); },
  gotextra: (b) => { const x = store.get(b.dataset.id); store.patch(x.id, { done: !x.done }); },
  dropextra: (b) => { const x = store.get(b.dataset.id); if (x.basic) store.patch(x.id, { on: false }); else removeItem(x.id, `${x.name} removed`); },
  basics: openBasics, reset: resetList, heb: () => copyFlow(shopping().buy),
};
export const forms = { extra: (fd) => addItems(String(fd.get('name') || '')) };
