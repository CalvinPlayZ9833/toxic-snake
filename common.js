// Shared by the page and the widgets.
export const SETUPS = {one_heat: 'One heat lamp plugged in', both_heat: 'Both heat lamps plugged in', day: 'Day mode', night: 'Night mode'};
export const MIST = {mist_light: 'Light', mist_medium: 'Medium', mist_heavy: 'Heavy', mist_custom: 'Custom'};
export const CARE = {water: 'Added water to bedding', bowl: 'Filled water bowl', bed_start: 'Started changing bedding', bedding: 'Finished changing bedding', bed_bad: 'Bedding smells or has mold', moved: 'Moved things around', snake: 'Noticed the snake moved', note: 'Just a note'};
// Every other mix of light, left and right heat lamp, as saved by tapping the lamps.
export const MIXES = {lamps_000: 'All lamps off', lamps_100: 'Only the light on', lamps_010: 'Only the left heat lamp on', lamps_001: 'Only the right heat lamp on', lamps_110: 'Day mode with the left heat lamp', lamps_111: 'Light and both heat lamps on'};
export const FED = {fed_small_mouse: 'Small mouse', fed_medium_mouse: 'Medium mouse', fed_large_mouse: 'Large mouse', fed_small_rat: 'Small rat', fed_medium_rat: 'Medium rat'}, SHED = {shed_start: 'Shed started', shed_end: 'Shed finished'};
export const SIZES = {weight: ['Weight', 'g'], length: ['Length', 'in'], girth: ['Around the middle', 'in']};
// Not offered any more, but older entries keep their names.
const OLD = {heat_up: 'Turned heat up', heat_down: 'Turned heat down', lid_covered: 'Covered the lid', lid_opened: 'Opened the lid'};
export const KINDS = {...OLD, spray: 'Misted', ...Object.fromEntries(Object.entries(MIST).map(([k, v]) => [k, v + ' misting'])), ...SETUPS, ...MIXES, ...CARE, ...SHED, ...Object.fromEntries(Object.entries(FED).map(([k, v]) => [k, 'Fed a ' + v.toLowerCase()])), ...Object.fromEntries(Object.entries(SIZES).map(([k, v]) => [k, v[0]]))};
export const ICONS = {one_heat: 'M8 4h8M6 8h12M12 12c-2 3 2 4 0 8', both_heat: 'M3 4h6M2 8h8M6 12c-2 3 2 4 0 8M15 4h6M14 8h8M18 12c-2 3 2 4 0 8', day: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5', night: 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z',
  water: 'M12 3c3 4 5 6.500 5 9.500a5 5 0 0 1-10 0C7 9.500 9 7 12 3zM3 21h18', bowl: 'M3 11h18l-2.500 8h-13zM7 7c1.500-1.500 3-1.500 5 0s3.500 1.500 5 0', moved: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  heat_up: 'M10 13.500V5a2 2 0 1 0-4 0v8.500a4 4 0 1 0 4 0zM17 18V7M13.800 10L17 6.800l3.200 3.200', heat_down: 'M10 13.500V5a2 2 0 1 0-4 0v8.500a4 4 0 1 0 4 0zM17 7v11M13.800 15l3.200 3.200 3.200-3.200', lid_covered: 'M3 8h18M5 8v11h14V8M8 5h8', lid_opened: 'M3 10l17-6M5 11v8h14v-8', snake: 'M4 18c4 3 7-1 5-4s0-7 4-6 1 6 4 6 4-5 1-8M18 6h.01', note: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'};
// One mouse and one rat, drawn smaller or larger from the ground up.
const grown = (d, k) => d.replace(/M([\d.]+) ([\d.]+)|-?[\d.]+/g, (m, x, y) => x ? `M${12 + (x - 12) * k} ${19 + (y - 19) * k}` : m * k), MOUSE = 'M3 19c0-5 4-10 10-10c5 0 7 5 7 10zM8 10c-3-4 3-7 5-1M8 15h.1M20 19c4-1 2-6 1-8', RAT = 'M1 19c1-4 4-7 8-8c6-2 10 2 10 8zM6 12c-2-4 3-5 4-1M6 15h.1M19 19c5 0 5-6 2-9c-1-2 0-4 1-5';
const BOTTLE = 'M6 10h6v11H6zM7 10V6h4v4M7 6V3h6l1 2h-3';
Object.assign(ICONS, {bed_bad: 'M3 20h18M3 16c3-3 5 1 8-1s5-2 10 1M8 11c-2-2 2-3 0-6M12 11c-2-2 2-3 0-6M16 11c-2-2 2-3 0-6', spray: BOTTLE + 'M17 4h.1', mist_light: BOTTLE + 'M17 4h.1', mist_medium: BOTTLE + 'M17 4h.1M20 2h.1M20 6h.1', mist_heavy: BOTTLE + 'M17 4h.1M20 2h.1M20 6h.1M17 8h.1M22 4h.1M21 10h.1', mist_custom: BOTTLE + 'M19 3v6M16 6h6', bed_start: 'M3 20h18M3 16c3-3 5 1 8-1s5-2 10 1M12 3v8M9 6l3-3 3 3', bedding: 'M3 20h18M3 16c3-3 5 1 8-1s5-2 10 1M12 11V3M9 8l3 3 3-3', fed_small_mouse: grown(MOUSE, .55), fed_medium_mouse: grown(MOUSE, .75), fed_large_mouse: grown(MOUSE, .95), fed_small_rat: grown(RAT, .8), fed_medium_rat: RAT, shed_start: 'M4 18c4 3 7-1 5-4s0-7 4-6 1 6 4 6 4-5 1-8M3 13h.1M14 18h.1M20 17h.1', shed_end: 'M4 13l5 5L20 6', weight: 'M5 21l2-13h10l2 13zM9 8a3 3 0 1 1 6 0', length: 'M2 8h20v8H2zM6 8v3M10 8v4M14 8v3M18 8v4', girth: 'M12 5a8 5 0 1 0 0 10 8 5 0 0 0 0-10zM4 10v4c0 3 4 5 8 5s8-2 8-5v-4'});
export const ORDER = ['cool', 'warm'], SIDES = {cool: 'Cool side', both: 'Both sides', warm: 'Warm side'}, RANGES = {hour: 'Hour', day: 'Day', week: 'Week', month: 'Month', year: 'Year', all: 'All'};
export const METRICS = {temp: {col: 1, unit: '°F', name: 'temperature'}, hum: {col: 2, unit: '%', name: 'humidity'}};
export function h(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
export function s(tag, attrs = {}, text) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
export const clock = (ts, opts = {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) => new Date(ts * 1000).toLocaleString([], opts);
export function icon(kind) { const e = s('svg', {viewBox: '0 0 24 24', 'aria-hidden': 'true'}); e.append(s('path', {d: ICONS[kind] || ICONS.both_heat})); return e; }
// The copy for other people keeps everything on their own device; publish.py marks its pages with data-local.
export const LOCAL = document.documentElement.hasAttribute('data-local');
export const STALE = LOCAL ? 86400 : 900; // seconds until a reading is called old: typed ones come once a day or so
export async function api(path, body, method = 'POST') {
  if (LOCAL) return (await import('./local.js')).local(path, body, method);
  let res;
  try { res = await fetch(path, body === undefined ? {} : {method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}); }
  catch { throw new Error('No connection. Is Tailscale on?'); }
  const out = await res.json().catch(() => ({})); if (!res.ok) throw new Error(out.error || 'Something went wrong'); return out;
}

// Loads the newest page and readings. It asks first, so a phone without a connection keeps the page it has.
const again = document.getElementById('refresh');
if (again) again.onclick = async () => {
  again.disabled = true; again.className = 'round busy'; again.title = 'Refresh';
  try { if (!(await fetch(location.pathname, {cache: 'no-cache', signal: AbortSignal.timeout(10000)})).ok) throw 0; location.reload(); }
  catch { again.disabled = false; again.className = 'round failed'; again.title = 'Could not reach Toxic Snake'; const t = document.getElementById('toast'); if (t) { t.textContent = 'Could not reach Toxic Snake. Try again.'; setTimeout(() => { t.textContent = ''; }, 5000); } }
};
