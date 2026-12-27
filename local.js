// Keeps everything in this browser (IndexedDB) and answers like the server does. Readings are stored one record per side and day.
import {book, DEFAULTS} from './core.js';
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), SIDES = ['warm', 'cool'], DAY = 86400;
let opened, data = {events: [], targets: DEFAULTS, readings: {warm: [], cool: []}}, rev = -1;
const database = () => opened ??= new Promise((ok, no) => { const r = indexedDB.open('snake-care', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('days'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

// Another window (a widget) may have written since: the small record is read each time, the readings only when their number changed.
async function fresh(tx) {
  const meta = await wait(tx.objectStore('meta').get('meta')) || {events: [], targets: DEFAULTS, rev: 0}; data.events = meta.events; data.targets = meta.targets;
  if (meta.rev !== rev) {
    const days = tx.objectStore('days'), [keys, values] = await Promise.all([wait(days.getAllKeys()), wait(days.getAll())]); data.readings = {warm: [], cool: []};
    keys.map((k, i) => [k, values[i]]).sort((a, b) => a[0][1] - b[0][1]).forEach(([[side], rows]) => { for (const r of rows) data.readings[side].push(r); }); rev = meta.rev;
  }
}
export async function local(path, body, method) {
  const db = await database(), url = new URL(path, 'http://x/'), name = url.pathname.replace(/^\/?api\//, ''), b = book(data);
  if (body === undefined) { await fresh(db.transaction(['meta', 'days'])); return b.state(url.searchParams.get('range'), +url.searchParams.get('back')); }
  const tx = db.transaction(['meta', 'days'], 'readwrite'), done = new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error || new Error('Could not be saved on this device')); });
  try {
    await fresh(tx); const old = {...data.readings}, result = method === 'DELETE' ? b.remove(+name.split('/')[1]) : b[name](body), days = tx.objectStore('days'); let next = rev;
    for (const side of SIDES) if (data.readings[side] !== old[side]) {
      const split = rows => { const m = new Map(); for (const r of rows) { const d = Math.floor(r[0] / DAY); m.has(d) ? m.get(d).push(r) : m.set(d, [r]); } return m; }, was = split(old[side]), now = split(data.readings[side]); next = rev + 1;
      for (const [d, rows] of now) if (was.get(d)?.length !== rows.length) days.put(rows, [side, d]);
      for (const d of was.keys()) if (!now.has(d)) days.delete([side, d]);
    }
    tx.objectStore('meta').put({events: data.events, targets: data.targets, rev: next}, 'meta'); await done; rev = next; navigator.storage?.persist?.(); return result;
  } catch (e) { done.catch(() => {}); try { tx.abort(); } catch { } rev = -1; throw e; } // the next call reads everything again
}
export async function backup() {
  await fresh((await database()).transaction(['meta', 'days'])); return {app: 'toxic-snake', version: 1, events: data.events, targets: data.targets, readings: data.readings};
}
export async function restore(text) {
  let b; try { b = JSON.parse(text); } catch { } const num = Number.isFinite;
  if (b?.app !== 'toxic-snake' || !b.targets || typeof b.targets !== 'object' || !Array.isArray(b.events) || !b.events.every(e => num(e.id) && num(e.ts) && typeof e.kind === 'string') || !SIDES.every(s => Array.isArray(b.readings?.[s]) && b.readings[s].every(r => Array.isArray(r) && num(r[0]) && num(r[1]) && num(r[2])))) throw new Error('This is not a Toxic Snake backup');
  const tx = (await database()).transaction(['meta', 'days'], 'readwrite'), done = new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error || new Error('Could not be saved on this device')); }), days = tx.objectStore('days'); days.clear();
  for (const side of SIDES) { const m = new Map(); for (const r of b.readings[side]) { const d = Math.floor(r[0] / DAY); m.has(d) ? m.get(d).push(r) : m.set(d, [r]); } for (const [d, rows] of m) days.put(rows, [side, d]); }
  tx.objectStore('meta').put({events: b.events, targets: b.targets, rev: Date.now()}, 'meta'); await done; rev = -1;
}
