// Plans: to-dos, what's coming up, school info, and gift ideas.
import * as store from '../store.js';
import { esc, safeUrl, icon, today, addDays, fmt, head, seg, empty, form, openSheet, removeItem, toast, tick, kids, people, meId, nameOf, nextDate, daysTo, inDays, age } from '../ui.js';

let tab = 'todo', showDone = false;
/** Countdowns, birthdays and trips in date order. */
export function comingUp() {
  const l = store.all('countdown').map((c) => ({ ...c, on: nextDate(c), edit: true }));
  for (const k of kids()) if (k.birthday) { const on = nextDate({ date: k.birthday, yearly: true }); l.push({ title: `${k.name} turns ${age(k.birthday, on) ?? '…'}`, on }); }
  for (const t of store.all('trip')) if (t.date >= today()) l.push({ title: t.title, on: t.date });
  return l.filter((x) => x.on).map((x) => ({ ...x, days: daysTo(x.on) })).sort((a, b) => a.days - b.days);
}
function todoForm(t) {
  form({ title: t ? 'Edit to-do' : 'Add a to-do', value: t || {}, fields: [{ k: 'text', label: 'What needs doing?', required: true, need: 'the to-do', max: 200 }, { k: 'who', label: 'Whose is it?', type: 'choice', options: [['', 'Either of us'], ...people().map((p) => [p.id, p.name])], def: '' }, { k: 'due', label: 'Due', type: 'date' }],
    save: (v) => { if (t) store.patch(t.id, v); else store.put('todo', { ...v, done: false, by: meId() }); }, remove: t && (() => removeItem(t.id, 'To-do removed')) });
}
function countdownForm(c) {
  form({ title: c ? 'Edit' : 'Something to look forward to', value: c || {}, fields: [{ k: 'title', label: 'What is it?', required: true, need: 'a name', max: 80 }, { k: 'date', label: 'When?', type: 'date', required: true, need: 'the date' }, { k: 'yearly', label: 'Comes around every year', type: 'check' }],
    save: (v) => { if (!v.yearly && v.date < today()) throw new Error('That date has already passed.'); if (c) store.patch(c.id, v); else store.put('countdown', { ...v, by: meId() }); }, remove: c && (() => removeItem(c.id, 'Removed')) });
}
function infoForm(i) {
  form({ title: i ? 'Edit' : 'Add school info', value: i || {}, fields: [{ k: 'title', label: 'Title', required: true, need: 'a title', ph: 'Library day', max: 80 }, { k: 'text', label: 'Details', type: 'area', ph: 'Bring books back on Tuesdays' }], intro: '<p class="hint" style="margin-bottom:14px">Good for schedules, teachers and spirit days. Please don’t keep passwords here.</p>',
    save: (v) => { if (i) store.patch(i.id, v); else store.put('info', { ...v, by: meId() }); }, remove: i && (() => removeItem(i.id, 'Removed')) });
}
const others = (cur) => { const l = [...people().filter((p) => p.id !== meId()).map((p) => [p.id, p.name]), ...kids().map((k) => [k.name, k.name]), ['Someone else', 'Someone else']]; if (cur && !l.some(([v]) => v === cur)) l.push([cur, nameOf(cur) || cur]); return l; };
const giftFor = (g) => (people().some((p) => p.id === g.for) ? nameOf(g.for) : g.for === 'Someone else' && g.name ? g.name : g.for);
/** Ideas for the person holding this phone never show here. They're hidden, not locked: it's one shared login. */
const gifts = () => store.all('gift').filter((g) => g.for !== meId());
function giftForm(g) {
  form({ title: g ? 'Edit gift idea' : 'Add a gift idea', value: g || {}, fields: [{ k: 'text', label: 'The idea', required: true, need: 'an idea', max: 200 }, { k: 'for', label: 'Who’s it for?', type: 'choice', options: others(g?.for), def: others()[0][0] }, { k: 'name', label: 'If someone else, who?', max: 40 }, { k: 'url', label: 'Link', type: 'url', max: 1000 }, { k: 'price', label: 'About how much?', max: 20, ph: '$40' }],
    save: (v) => { if (v.url && !safeUrl(v.url)) throw new Error('That link should start with https://'); if (g) store.patch(g.id, v); else store.put('gift', { ...v, by: meId() }); }, remove: g && (() => removeItem(g.id, 'Gift idea removed')) });
}
const todoRow = (t) => `<div class="row ${t.done ? 'done' : ''}">${tick(t.done, 'did', t.id, `Done: ${t.text}`)}<button class="grow plain" type="button" data-act="todo" data-id="${t.id}"><b>${esc(t.text)}</b>${t.who || t.due ? `<small>${[t.who && esc(nameOf(t.who)), t.due && (t.due < today() && !t.done ? `was due ${fmt(t.due, { month: 'short', day: 'numeric' })}` : `due ${fmt(t.due, { month: 'short', day: 'numeric' })}`)].filter(Boolean).join(' · ')}</small>` : ''}</button></div>`;
const V = {
  todo: () => {
    const l = store.all('todo').sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || String(a.text).localeCompare(b.text)), open = l.filter((t) => !t.done), done = l.filter((t) => t.done && (t.doneOn || '') >= addDays(today(), -30)).reverse();
    return `<form class="quick" data-form="todo"><input name="text" placeholder="Add a to-do" aria-label="Add a to-do" maxlength="200" autocomplete="off" enterkeyhint="done"><button class="round fill" type="submit" aria-label="Add">${icon('plus')}</button></form>
      ${open.length ? `<p class="hint" style="margin:0 0 10px">Tap one to set who and when.</p><div class="card list">${open.map(todoRow).join('')}</div>` : empty('All clear', 'Nothing on the list. Go enjoy it.')}
      ${done.length ? `<button class="linkbtn" type="button" data-act="showdone">${showDone ? 'Hide' : 'Show'} ${done.length} done</button>${showDone ? `<div class="card list">${done.map(todoRow).join('')}</div>` : ''}` : ''}`;
  },
  soon: () => { const l = comingUp(); return `<button class="btn block" type="button" data-act="addsoon">${icon('plus')} Add something</button><div style="height:14px"></div>${l.length ? `<div class="card list">${l.map((c) => `<${c.edit ? `button type="button" data-act="soon" data-id="${c.id}"` : 'div'} class="row"><span class="days">${c.days === 0 ? 'Now' : c.days}<small>${c.days === 0 ? 'today' : c.days === 1 ? 'day' : 'days'}</small></span><span class="grow"><b>${esc(c.title)}</b><small>${fmt(c.on, { weekday: 'short', month: 'short', day: 'numeric' })}</small></span></${c.edit ? 'button' : 'div'}>`).join('')}</div>` : empty('Nothing coming up', 'Add a birthday, a trip or a school break.')}<p class="hint">Trips and the kids’ birthdays show up here on their own.</p>`; },
  school: () => { const l = store.all('info').sort((a, b) => a.title.localeCompare(b.title)); return `<button class="btn block" type="button" data-act="addinfo">${icon('plus')} Add school info</button><div style="height:14px"></div>${l.length ? l.map((i) => `<button class="card" type="button" data-act="info" data-id="${i.id}"><span class="big">${esc(i.title)}</span>${i.text ? `<p class="prose">${esc(i.text)}</p>` : ''}</button>`).join('') : empty('No school info yet', 'Schedules, teachers, spirit days: all in one place.')}`; },
  gifts: () => { const l = gifts().sort((a, b) => !!a.done - !!b.done || giftFor(a).localeCompare(giftFor(b))); const whos = [...new Set(l.map(giftFor))]; return `<button class="btn block" type="button" data-act="addgift">${icon('plus')} Add a gift idea</button><p class="hint" style="margin:10px 0 14px">Ideas for ${esc(nameOf(people().find((p) => p.id !== meId())?.id))} don’t show on their phone. Tick one once it’s bought.</p>${l.length ? whos.map((w) => `<div class="card list"><h2>${esc(w)}</h2>${l.filter((g) => giftFor(g) === w).map((g) => `<div class="row ${g.done ? 'done' : ''}">${tick(g.done, 'bought', g.id, `Bought ${g.text}`)}<button class="grow plain" type="button" data-act="gift" data-id="${g.id}"><b>${esc(g.text)}</b>${g.price ? `<small>${esc(g.price)}</small>` : ''}</button>${safeUrl(g.url) ? `<a class="mini" href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener noreferrer" aria-label="Open the link">${icon('link')}</a>` : ''}</div>`).join('')}</div>`).join('') : empty('No ideas yet', 'Catch them when they mention something in July.')}`; },
};
export const render = () => `${head('Plans', 'What needs doing, and what’s coming')}${seg([['todo', 'To do'], ['soon', 'Coming up'], ['school', 'School'], ['gifts', 'Gifts']], tab)}${V[tab]()}`;
export const setTab = (t) => { tab = t; };
export const acts = {
  tab: (b, ctx) => { tab = b.dataset.k; ctx.draw(true); }, did: (b) => { const t = store.get(b.dataset.id); store.patch(t.id, { done: !t.done, doneOn: t.done ? '' : today() }); }, todo: (b) => todoForm(store.get(b.dataset.id)), showdone: (b, ctx) => { showDone = !showDone; ctx.draw(); },
  addsoon: () => countdownForm(), soon: (b) => countdownForm(store.get(b.dataset.id)), addinfo: () => infoForm(), info: (b) => infoForm(store.get(b.dataset.id)),
  addgift: () => giftForm(), gift: (b) => giftForm(store.get(b.dataset.id)), bought: (b) => { const g = store.get(b.dataset.id); store.patch(g.id, { done: g.done ? '' : today() }); },
};
export const forms = { todo: (fd) => { const text = String(fd.get('text') || '').trim(); if (text) store.put('todo', { text, who: '', due: '', done: false, by: meId() }); } };
