// Data layer. Everything is a small document: { id, kind, data }.
// The phone always reads and writes its own copy first, then syncs, so the app works with no signal.
//  - 'supabase': the real thing (one shared house account behind row-level security)
//  - 'local':    development only (localhost with ?local=1), seeded from ../private/seed.json
const cfg = window.HOUSE_CONFIG;
const LS = { items: 'house.items.v1', dirty: 'house.dirty.v1', cursor: 'house.cursor.v1' };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const devLocal = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('local');
export const mode = () => (devLocal ? 'local' : 'supabase');

export const bus = new EventTarget();
let sb = null, leaving = false;
let items = new Map();
const dirty = new Set(read(LS.dirty, [])); // ids changed on this phone and not yet on the server
const rev = new Map();                     // bumps on every local edit, so a save in flight can't hide a newer one
let saveTimer = null;

function persist(now = false) {
  clearTimeout(saveTimer);
  const go = () => {
    try {
      localStorage.setItem(LS.items, JSON.stringify([...items.values()]));
      localStorage.setItem(LS.dirty, JSON.stringify([...dirty]));
    } catch (e) {
      console.warn('local save failed', e);
      bus.dispatchEvent(new CustomEvent('trouble', { detail: 'This phone is out of storage space for the app.' }));
    }
  };
  if (now) go(); else saveTimer = setTimeout(go, 60);
}
const flush = () => { if (items.size) persist(true); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
const changed = () => bus.dispatchEvent(new Event('change'));

export async function init() {
  items = new Map(read(LS.items, []).map((r) => [r.id, r]));
  if (mode() === 'supabase') {
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'house.auth' } });
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && !leaving) bus.dispatchEvent(new Event('signedout')); });
  } else if (!items.size) {
    try {
      const seed = await (await fetch('../private/seed.json', { cache: 'no-store' })).json();
      for (const r of seed) items.set(r.id, { deleted: false, ...r });
      persist(true);
    } catch (e) { console.warn('no local seed', e); }
  }
}

export async function isSignedIn() {
  if (mode() === 'local') return true;
  // Don't ask the server here: with no signal that takes 25 seconds and then looks like being signed out.
  if (read('house.auth', null)?.refresh_token) return true;
  const { data } = await sb.auth.getSession();
  return !!data.session;
}
export async function signIn(passcode) {
  const { error } = await sb.auth.signInWithPassword({ email: cfg.houseEmail, password: passcode });
  if (error) throw new Error(/invalid login/i.test(error.message) ? 'That passcode didn’t work. Check it and try again.' : 'Couldn’t sign in. Check your signal and try again.');
}
export async function signOut() {
  leaving = true;
  if (sb) await sb.auth.signOut({ scope: 'local' });
  clearTimeout(saveTimer); clearTimeout(pushTimer);
  items.clear(); dirty.clear();
  Object.values(LS).forEach((k) => localStorage.removeItem(k));
  if ('caches' in window) await caches.delete('photos-v1');
}
async function token() {
  if (!sb) return null;
  return (await sb.auth.getSession()).data.session?.access_token || null;
}

// ---------- documents ----------
export const all = (kind) => [...items.values()].filter((r) => r.kind === kind && !r.deleted).map((r) => ({ ...r.data, id: r.id }));
export const get = (id) => { const r = items.get(id); return r && !r.deleted ? { ...r.data, id } : null; };
export const count = () => items.size;
export const pending = () => dirty.size;

function touch(row) {
  items.set(row.id, row); dirty.add(row.id); rev.set(row.id, (rev.get(row.id) || 0) + 1);
  persist(); changed(); schedulePush();
}
export function put(kind, data, id = crypto.randomUUID()) {
  const { id: _drop, ...clean } = data;
  touch({ id, kind, data: clean, deleted: false });
  return { ...clean, id };
}
export function patch(id, part) {
  const r = items.get(id); if (!r) return null;
  return put(r.kind, { ...r.data, ...part }, id);
}
/** Update a document with a fixed id, creating it if it isn't there yet. */
export function upsert(kind, id, part) {
  const old = items.get(id);
  return put(kind, { ...(old && !old.deleted ? old.data : {}), ...part }, id);
}
export function remove(id) { const r = items.get(id); if (r) touch({ ...r, deleted: true }); }
export function restore(id) { const r = items.get(id); if (r) touch({ ...r, deleted: false }); }

/** Same text, same id on both phones, so two people can't create duplicates of a one-per-day thing. */
export function fixedId(text) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  const x = [h1 ^ h2 ^ h3 ^ h4, h2 ^ h1, h3 ^ h1, h4 ^ h1].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-8${x.slice(13, 16)}-a${x.slice(17, 20)}-${x.slice(20, 32)}`;
}
export const SETTINGS_ID = fixedId('settings');
export const settings = () => get(SETTINGS_ID) || {};
export const saveSettings = (part) => upsert('settings', SETTINGS_ID, part);

// ---------- sync ----------
let pushTimer = null, busy = null;
function schedulePush() { if (mode() === 'supabase') { clearTimeout(pushTimer); pushTimer = setTimeout(sync, 500); } }

async function push() {
  const ids = [...dirty];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    batch.filter((id) => !items.has(id)).forEach((id) => dirty.delete(id));
    const live = batch.filter((id) => items.has(id));
    if (!live.length) continue;
    const revs = live.map((id) => rev.get(id));
    const rows = live.map((id) => { const { kind, data, deleted } = items.get(id); return { id, kind, data, deleted: !!deleted }; });
    const { error } = await sb.from('items').upsert(rows, { onConflict: 'id' });
    if (error) throw error;
    live.forEach((id, n) => { if (rev.get(id) === revs[n]) dirty.delete(id); });
    persist();
  }
}
async function pull() {
  let cur = read(LS.cursor, null), got = 0;
  // Re-read the last couple of minutes each time, so a slow save from the other phone isn't skipped.
  let since = cur ? new Date(Date.parse(cur) - 120000).toISOString() : '1970-01-01T00:00:00Z';
  let lastId = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const { data, error } = await sb.from('items').select('id,kind,data,deleted,updated_at')
      .or(`updated_at.gt."${since}",and(updated_at.eq."${since}",id.gt.${lastId})`)
      .order('updated_at').order('id').limit(500);
    if (error) throw error;
    for (const { updated_at, ...r } of data) {
      if (!dirty.has(r.id) && !same(items.get(r.id), r)) { items.set(r.id, r); got++; }
      since = updated_at; lastId = r.id; cur = updated_at;
    }
    if (data.length < 500) break;
  }
  if (got) { persist(true); changed(); }
  if (cur) localStorage.setItem(LS.cursor, JSON.stringify(cur));
  return got;
}
// The database reorders keys inside a document, so compare them sorted.
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.keys(v).sort().map((k) => [k, canon(v[k])]) : v);
const same = (a, b) => !!a && a.kind === b.kind && !!a.deleted === !!b.deleted && JSON.stringify(canon(a.data)) === JSON.stringify(canon(b.data));

/** Send this phone's changes, then fetch the other phone's. Resolves false when that didn't work. */
export function sync() {
  if (mode() !== 'supabase') return Promise.resolve(true);
  if (navigator.onLine === false) return Promise.resolve(false);
  busy ??= (async () => {
    let ok = true;
    try { await push(); await pull(); }
    catch (e) { console.warn('will sync later:', e.message || e); ok = false; }
    busy = null;
    bus.dispatchEvent(new CustomEvent('synced', { detail: ok }));
    if (ok && dirty.size) schedulePush();
    return ok;
  })();
  return busy;
}

// ---------- photos (private storage) ----------
const urls = new Map();
async function shrink(file, max, quality) {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('That photo couldn’t be opened. Try a different one.')); img.src = src; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('That photo couldn’t be saved.'))), 'image/jpeg', quality));
  } finally { URL.revokeObjectURL(src); }
}
const dataUrl = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });

/** Saves a full copy and a small one. Redrawing the photo also strips its location data. */
export async function addPhoto(file, folder = 'photos') {
  const local = mode() === 'local';
  const big = await shrink(file, local ? 700 : 1600, 0.82), small = await shrink(file, local ? 240 : 480, 0.78);
  if (local) return { path: await dataUrl(big), thumb: await dataUrl(small) };
  const base = `${folder}/${crypto.randomUUID()}`;
  for (const [blob, path] of [[big, `${base}.jpg`], [small, `${base}-s.jpg`]]) {
    const { error } = await sb.storage.from(cfg.bucket).upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error('The photo didn’t upload. Check your signal and try again.');
  }
  return { path: `${base}.jpg`, thumb: `${base}-s.jpg` };
}
export async function photoUrl(path) {
  if (!path) return null;
  if (/^(data:|blob:)/.test(path)) return path;
  if (mode() === 'local') return `../private/${path}`;
  if (urls.has(path)) return urls.get(path);
  try {
    // Photos stay on the phone after the first look, so they load fast and work with no signal.
    const c = 'caches' in window ? await caches.open('photos-v1') : null, key = `/photo-cache/${path}`, hit = await c?.match(key);
    if (hit) { const u = URL.createObjectURL(await hit.blob()); urls.set(path, u); return u; }
    const t = await token(); if (!t) return null;
    const r = await fetch(`${cfg.supabaseUrl}/storage/v1/object/authenticated/${cfg.bucket}/${path}`, { headers: { Authorization: `Bearer ${t}`, apikey: cfg.supabaseKey } });
    if (!r.ok) return null;
    const blob = await r.blob();
    c?.put(key, new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
    const u = URL.createObjectURL(blob); urls.set(path, u); return u;
  } catch { return null; }
}

// ---------- recipe import ----------
export async function importRecipe(url) {
  const t = await token();
  let r;
  try { r = await fetch(`/api/import?url=${encodeURIComponent(url)}`, { headers: t ? { Authorization: `Bearer ${t}` } : {} }); }
  catch { throw new Error('No signal right now. Try again in a minute.'); }
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body.ingredients) throw new Error(body.error || 'That page couldn’t be read. You can paste the ingredients instead.');
  return body;
}
