// The opening film (family photos, then a note) and the year in review.
import * as store from './store.js';
import { esc, icon, today, fmt, people, nameOf, photo, hydrate, HOUSE } from './ui.js';

const over = (cls) => { const el = document.createElement('div'); el.className = `over ${cls}`; document.body.append(el); document.body.classList.add('locked'); return el; };
const shut = (el) => { el.remove(); if (!document.querySelector('.over, .sheet-wrap')) document.body.classList.remove('locked'); };

async function loadShots(list) {
  const shots = await Promise.all(list.map(async (p) => {
    try {
      const u = await store.photoUrl(p.path); if (!u) return null;
      const img = new Image(); img.alt = ''; img.src = u;
      await Promise.race([img.decode(), new Promise((r, x) => setTimeout(() => x(new Error('slow')), 9000))]);
      return img;
    } catch { return null; }
  }));
  return shots.filter(Boolean);
}
/** Photos drift by, the title comes up, then the note. About 30 seconds with eight photos. */
export async function playFilm() {
  const s = store.settings(), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, el = over('film');
  const title = s.filmTitle || `Merry Christmas, ${nameOf('b')}`;
  el.innerHTML = `<div class="shots"></div><div class="shade"></div><div class="words one"><p>${esc(s.filmLine || 'For the best part of every day')}</p></div><div class="words two"><p>${esc(title)}</p><h1>Petter House</h1></div><button class="skip" type="button">Skip</button>`;
  const ac = new AbortController(), $ = (q) => el.querySelector(q);
  const wait = (ms) => new Promise((r) => { if (ac.signal.aborted) return r(); const t = setTimeout(r, ms); ac.signal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); });
  $('.skip').onclick = () => ac.abort();
  const loading = loadShots((s.film || []).slice(0, 10));
  await wait(300); $('.one').classList.add('on');
  const shots = await Promise.race([Promise.all([loading, wait(2600)]).then((x) => x[0]), new Promise((r) => ac.signal.addEventListener('abort', () => r([]), { once: true }))]);
  $('.one').classList.remove('on'); await wait(900);
  const box = $('.shots');
  if (!shots.length) { box.innerHTML = `<div class="shot on">${HOUSE}</div>`; }
  for (let i = 0; i < shots.length && !ac.signal.aborted; i++) {
    const img = shots[i], d = document.createElement('div'), wide = img.naturalWidth > img.naturalHeight * 1.1 && innerHeight > innerWidth;
    d.className = `shot ${wide ? 'wide' : ''}`;
    if (wide) { const bg = img.cloneNode(); bg.className = 'bg'; d.append(bg); }
    d.append(img); box.append(d); d.getBoundingClientRect(); d.classList.add('on');
    if (box.children.length > 2) box.firstElementChild.remove();
    await wait(reduce ? 2000 : 3100);
  }
  el.classList.add('dim'); $('.two').classList.add('on'); await wait(4200);
  $('.two').classList.remove('on'); $('.skip').hidden = true;
  await new Promise((done) => {
    const w = document.createElement('div'); w.className = 'letter-wrap';
    w.innerHTML = `<div class="letter">${s.filmNote ? `<p class="k">For ${esc(nameOf('b'))}</p><p class="prose">${esc(s.filmNote)}</p>` : `<p class="huge">Welcome home</p><p class="prose">Dinners, photos, plans and the funny things they say, all in one place for the two of us.</p>`}<button class="btn block" type="button">Come on in</button></div>`;
    el.append(w); w.querySelector('button').onclick = done;
  });
  shut(el);
}

// ---------- year in review ----------
const inYear = (list, y, k = 'date') => list.filter((x) => String(x[k] || '').startsWith(`${y}-`) && x[k] <= today());
function yearData(y) {
  const pics = inYear(store.all('photo'), y);
  return { dinners: inYear(store.all('plan').filter((p) => p.title && p.title !== 'Eating out'), y), photos: pics.filter((p) => p.kind !== 'art'), art: pics.filter((p) => p.kind === 'art'), quotes: inYear(store.all('quote'), y), miles: inYear(store.all('milestone'), y), dates: inYear(store.all('dateidea'), y, 'done'), trips: inYear(store.all('trip'), y) };
}
const total = (d) => Object.values(d).reduce((n, l) => n + l.length, 0);
export const reviewYears = () => { const now = +today().slice(0, 4); return Array.from({ length: 30 }, (_, i) => now - i).filter((y) => total(yearData(y)) >= 5); };
/** Around New Year, the year to look back on (if there's enough in it). */
export function reviewReady() {
  const [y, m, d] = today().split('-').map(Number), yr = m === 12 && d >= 26 ? y : m === 1 && d <= 15 ? y - 1 : 0;
  return yr && total(yearData(yr)) >= 5 ? yr : 0;
}
export function playReview(y) {
  const d = yearData(y), pages = [], every = (l, n) => { const s = [...l].sort((a, b) => a.date.localeCompare(b.date)); return s.length <= n ? s : Array.from({ length: n }, (_, i) => s[Math.floor((i * (s.length - 1)) / (n - 1))]); };
  const stat = (n, one, many, sub = '') => pages.push(`<p class="num">${n}</p><p class="big">${n === 1 ? one : many}</p><p class="sub">${sub}</p>`);
  pages.push(`<p class="big">${esc(people().map((p) => p.name).join(' and '))}</p><p class="num">${y}</p><p class="sub">A look back at the year in this house</p>`);
  if (d.dinners.length) { const c = {}; d.dinners.forEach((p) => { c[p.title] = (c[p.title] || 0) + 1; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; stat(d.dinners.length, 'dinner at our table', 'dinners at our table', top[1] > 1 ? `The favorite: ${esc(top[0])}, ${top[1]} times` : ''); }
  const pics = every(d.photos, 5), qs = every(d.quotes, 4);
  for (let i = 0; i < Math.max(pics.length, qs.length); i++) {
    if (pics[i]) pages.push(`${photo(pics[i].path, pics[i].caption || 'Photo', 'full')}<p class="big">${esc(pics[i].caption || '')}</p><p class="sub">${fmt(pics[i].date, { month: 'long', day: 'numeric' })}</p>`);
    if (qs[i]) pages.push(`<p class="big">“${esc(qs[i].text)}”</p><p class="sub">${esc(qs[i].who || '')}, ${fmt(qs[i].date, { month: 'long' })}</p>`);
  }
  if (d.miles.length) pages.push(`<p class="big">Firsts and big days</p>${every(d.miles, 6).map((m) => `<p style="margin-top:12px"><b>${esc(m.text)}</b><br>${esc(m.who || '')}</p>`).join('')}`);
  every(d.art, 2).forEach((a) => pages.push(`${photo(a.path, a.caption || 'Artwork', 'full')}<p class="big">${esc(a.caption || 'Untitled')}</p><p class="sub">${esc(a.who || '')}</p>`));
  if (d.dates.length) stat(d.dates.length, 'date night', 'date nights', esc(d.dates.at(-1).text));
  if (d.trips.length) pages.push(`<p class="big">Where we went</p>${d.trips.slice(0, 8).map((t) => `<p style="margin-top:10px">${esc(t.title)}</p>`).join('')}`);
  pages.push(`<p class="huge">Here’s to ${y + 1}</p><p class="sub">Same table, same people.</p>`);
  const el = over('review'); let i = 0;
  const draw = () => { el.innerHTML = `<div class="gate" aria-live="polite">${pages[i]}</div><div class="foot"><button class="btn soft" type="button">${i ? 'Back' : 'Close'}</button><button class="btn" type="button">${i === pages.length - 1 ? 'Done' : `Next ${icon('go')}`}</button></div>`; hydrate(el); el.scrollTop = 0; const [b, n] = el.querySelectorAll('.foot button'); b.onclick = () => (i ? (i--, draw()) : shut(el)); n.onclick = () => (i === pages.length - 1 ? shut(el) : (i++, draw())); };
  draw();
}
export { over, shut };
