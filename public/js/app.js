// App start: sign in, sync, pick who's here, play the film once, then tabs.
import * as store from './store.js';
import { esc, icon, HOUSE, people, meId, setMe, repaint, leaveBox, redrawSheets, closeSheets, toast, today } from './ui.js';
import { over, shut, playFilm } from './film.js';
import { FILM_KEY } from './views/settings.js';
import * as todayView from './views/today.js';
import * as kitchen from './views/kitchen.js';
import * as family from './views/family.js';
import * as us from './views/us.js';
import * as plans from './views/plans.js';

const VIEWS = { today: todayView, kitchen, family, us, plans };
const NAMES = { today: 'Today', kitchen: 'Kitchen', family: 'Family', us: 'Us', plans: 'Plans' };
const main = document.querySelector('main'), nav = document.querySelector('.nav');
let cur = 'today', stale = false, day = today(), ready = false, saved = false, playing = false, hiddenAt = 0, asking = false;
const typing = () => main.contains(document.activeElement) && document.activeElement.matches('input:not([type=checkbox]):not([type=radio]), textarea');

const ctx = { el: main, go, draw };
function draw(top = false) {
  if (!ready) return;
  stale = false;
  // Keep side-scrolling chip rows where they were
  const x = [...main.querySelectorAll('.scroll')].map((e) => e.scrollLeft);
  repaint(main, VIEWS[cur].render());
  if (!top) [...main.querySelectorAll('.scroll')].forEach((e, i) => { e.scrollLeft = x[i] || 0; });
  if (top) scrollTo(0, 0);
}
function go(name, tab) {
  if (!VIEWS[name]) name = 'today';
  cur = name; if (tab) VIEWS[name].setTab?.(tab);
  nav.querySelectorAll('button').forEach((b) => (b.dataset.go === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  history.replaceState(null, '', `${location.search}#${name}`); draw(true);
}

nav.innerHTML = Object.entries(NAMES).map(([k, t]) => `<button type="button" data-go="${k}">${icon(k)}${t}</button>`).join('');
nav.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
main.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { leaveBox(b); VIEWS[cur].acts[b.dataset.act]?.(b, ctx, e); } });
main.addEventListener('input', (e) => { const b = e.target.closest('[data-in]'); if (b) VIEWS[cur].acts[b.dataset.in]?.(b, ctx, e); });
main.addEventListener('submit', (e) => {
  e.preventDefault(); const k = e.target.dataset.form, f = VIEWS[cur].forms?.[k]; if (!f) return;
  const fd = new FormData(e.target); e.target.reset(); document.activeElement.blur(); f(fd); draw(); main.querySelector(`[data-form="${k}"] input`)?.focus();
});
main.addEventListener('focusout', () => setTimeout(() => { if (stale && !typing()) draw(); }, 0));

let queued = false;
store.bus.addEventListener('change', () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; if (typing()) stale = true; else draw(); redrawSheets(); }); });
store.bus.addEventListener('trouble', (e) => toast(e.detail));
// The server ended this phone's sign-in: ask for the passcode again, and keep everything already on the phone.
store.bus.addEventListener('signedout', async () => { if (asking) return; asking = true; await signInScreen(); asking = false; store.sync(); });
// iPhones often keep an app open in the background, so a saved film also plays when the app is simply reopened later.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 20000 && !playing && (saved || ready) && !localStorage.getItem(FILM_KEY)) location.reload();
});

function signInScreen() {
  return new Promise((done) => {
    const el = over('');
    el.innerHTML = `<form class="gate"><div class="hero">${HOUSE}</div><h1>Petter House</h1><p class="sub">Enter our passcode. You only do this once on each phone.</p><input type="password" autocomplete="current-password" placeholder="Passcode" aria-label="Passcode" required><p class="err" role="alert"></p><button class="btn block" type="submit">Come on in</button></form>`;
    el.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const b = el.querySelector('button'), err = el.querySelector('.err'); b.disabled = true; err.textContent = '';
      try { await store.signIn(el.querySelector('input').value.trim()); shut(el); done(); } catch (x) { err.textContent = x.message; b.disabled = false; }
    };
  });
}
/** First time on a phone: whose is it, and play the film now or keep it as a surprise. Resolves true to play now. */
function whoScreen() {
  return new Promise((done) => {
    const el = over('');
    el.innerHTML = `<div class="gate"><div class="hero">${HOUSE}</div><h1>Whose phone is this?</h1><p class="sub">You can change it later in Settings.</p>${people().map((p) => `<button class="btn block" type="button" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`;
    el.onclick = (e) => {
      const b = e.target.closest('[data-id]'); if (!b) return; setMe(b.dataset.id);
      if (localStorage.getItem(FILM_KEY)) { shut(el); return done(false); }
      el.innerHTML = `<div class="gate"><div class="hero">${HOUSE}</div><h1>The opening film</h1><p class="sub">It plays once on this phone. Setting it up as a surprise? Save it for next time.</p><button class="btn block" type="button" data-f="now">Play it now</button><button class="btn soft block" type="button" data-f="later">Save it for next time</button></div>`;
      el.onclick = (x) => {
        const f = x.target.closest('[data-f]')?.dataset.f; if (!f) return;
        if (f === 'now') { shut(el); return done(true); }
        const say = (h, p) => { el.innerHTML = `<div class="gate"><div class="hero">${HOUSE}</div><h1>${h}</h1><p class="sub">${p}</p></div>`; };
        el.onclick = null; say('One moment…', 'Saving the film on this phone.');
        // Save the photos on this phone now, so it plays smoothly
        Promise.race([Promise.all((store.settings().film || []).map((p) => store.photoUrl(p.path))), new Promise((r) => setTimeout(r, 20000))])
          .then(() => { saved = true; say('All set', 'Swipe the app closed now. The film plays the next time it opens.'); });
      };
    };
  });
}

async function start() {
  await store.init();
  let fresh = Promise.resolve();
  let signedIn = false; try { signedIn = await store.isSignedIn(); } catch { /* offline: use what this phone has */ signedIn = store.count() > 0; }
  if (!signedIn) await signInScreen();
  if (!store.count()) {
    const el = over(''); el.innerHTML = '<div class="gate"><p class="huge">Getting the house ready…</p><p class="sub"></p></div>';
    while (!(await store.sync()) || !store.count()) { el.querySelector('.sub').textContent = 'Waiting for signal. It keeps trying.'; await new Promise((r) => setTimeout(r, 3000)); }
    shut(el);
  } else fresh = store.sync();
  const first = !['a', 'b'].includes(meId());
  let play = !localStorage.getItem(FILM_KEY);
  if (first) play = await whoScreen();
  if (play) { // the film should have the latest photos and note, even if they were added after this phone was set up
    const el = over('');
    await Promise.race([fresh, new Promise((r) => setTimeout(r, 6000))]); shut(el);
  }
  ready = true; go(location.hash.slice(1) || 'today');
  if (play) { playing = true; await playFilm(); localStorage.setItem(FILM_KEY, '1'); playing = false; }

  const wake = () => { if (document.visibilityState !== 'visible') return; if (day !== today()) { day = today(); closeSheets(); draw(); } store.sync(); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); setInterval(wake, 45000);
  if ('serviceWorker' in navigator && store.mode() !== 'local') navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
}
start().catch((e) => { console.error(e); main.innerHTML = `<div class="empty"><p class="big">Something went wrong opening the app</p><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button></div>`; });
