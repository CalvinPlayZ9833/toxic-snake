// One small window. The name after # picks which: widget.html#tank
import {api, h, icon, s, CARE, KINDS, METRICS, ORDER, SIDES, STALE} from './common.js';
const w = document.getElementById('w'), name = location.hash.slice(1), LAMPS = ['light', 'heat1', 'heat2'];
const value = (side, m, digits = m === 'temp' ? 1 : 0) => { const r = data.latest[side]; return r ? r[METRICS[m].col].toFixed(digits) : '–'; };
const off = (side, m) => { const r = data.latest[side], [lo, hi] = data.targets[`${side}_${m}`], v = r?.[METRICS[m].col]; return !r ? 'No reading' : v < lo ? (m === 'temp' ? 'Too cool' : 'Too dry') : v > hi ? (m === 'temp' ? 'Too hot' : 'Too humid') : ''; };
const state = (side, m) => h('p', {className: off(side, m) ? 'bad' : 'good'}, off(side, m) || 'On target');
const title = text => { const newest = Math.max(0, ...ORDER.map(k => data.latest[k]?.[0] || 0)); return h('h2', {}, text, ...(data.paused ? [h('small', {}, 'paused')] : data.now - newest > STALE ? [h('small', {className: 'bad'}, newest ? `${ago(newest)} old` : 'no readings')] : [])); };
function ago(ts) { const m = Math.max(0, Math.round((data.now - ts) / 60)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; }
function meter(side, m) {
  const [lo, hi] = data.targets[`${side}_${m}`], v = data.latest[side]?.[METRICS[m].col] ?? lo, from = m === 'temp' ? lo - 15 : 0, to = m === 'temp' ? hi + 15 : 100, at = n => Math.max(0, Math.min(100, (n - from) / (to - from) * 100)) + '%';
  const band = h('i'), mark = h('u'); band.style.left = at(lo); band.style.width = parseFloat(at(hi)) - parseFloat(at(lo)) + '%'; mark.style.left = at(v); return h('div', {className: 'meter'}, band, mark);
}
const side = k => () => [title(SIDES[k]), h('div', {}, h('div', {className: 'big'}, value(k, 'temp'), h('span', {}, '°F')), state(k, 'temp')), meter(k, 'temp'), h('div', {className: 'pair'}, 'Humidity', h('span', {}, value(k, 'hum') + '%')), meter(k, 'hum')];
const lines = m => () => {
  const {col, unit} = METRICS[m], all = ORDER.flatMap(k => data.series[k].map(r => r[col])), lo = Math.min(...all) - .5, hi = Math.max(...all) + .5, svg = s('svg', {viewBox: '0 0 320 72', preserveAspectRatio: 'none', 'aria-hidden': 'true'}), gap = Math.max(3 * data.bucket, 3600);
  for (const k of ORDER) svg.append(s('path', {stroke: `var(--${k})`, d: data.series[k].map((r, i, a) => `${i && r[0] - a[i - 1][0] <= gap ? 'L' : 'M'}${((r[0] - data.start) / (data.end - data.start) * 320).toFixed(1)} ${((hi - r[col]) / (hi - lo) * 72).toFixed(1)}`).join('') + (data.series[k].length ? 'h.01' : '')}));
  return [title(m === 'temp' ? 'Temperature, last 24 hours' : 'Humidity, last 24 hours'), h('div', {className: 'now'}, ...ORDER.map(k => h('span', {}, h('i', {className: k}), value(k, m) + unit))), svg];
};
// The snake and the lamps are drawn once, in the main page.
let art; const borrow = async query => { art ??= new DOMParser().parseFromString(await (await fetch('./')).text(), 'text/html'); return [...art.querySelectorAll(query)].map(e => document.importNode(e, true)); };
const DRAW = {
  tank: async () => { w.classList.toggle('dark', data.lamps.light === 0); return [h('div', {className: 'sides'}, ...ORDER.map(k => h('div', {}, title(SIDES[k]), h('div', {className: 'big'}, value(k, 'temp'), h('span', {}, '°F')), h('div', {className: 'pair'}, value(k, 'hum') + '% humidity'), state(k, 'temp'), ...(off(k, 'hum') && off(k, 'hum') !== 'No reading' ? [state(k, 'hum')] : [])))), ...await borrow('.snake')]; },
  cool: side('cool'), warm: side('warm'), temps: lines('temp'), hums: lines('hum'),
  lamps: async () => {
    const heats = data.lamps.heat1 + data.lamps.heat2, buttons = await borrow('button.lamp');
    for (const b of buttons) {
      const show = on => { b.ariaPressed = on; b.querySelector('b').textContent = on ? 'on' : 'off'; }; show(!!data.lamps[b.id]);
      b.onclick = async () => { const on = b.ariaPressed !== 'true'; show(on); b.classList.remove('tapped'); void b.offsetWidth; b.classList.add('tapped'); busy++; try { await api('/api/lamps', {lamp: b.id, on}); } catch { show(!on); } busy--; setTimeout(load, 1900); };
    }
    return [title(data.lamps.light && heats === 1 ? 'Day mode' : data.lamps.light === 0 && heats === 2 ? 'Night mode' : 'Lamps'), h('div', {className: 'set'}, ...buttons)];
  },
  score: () => {
    const parts = ORDER.flatMap(k => ['temp', 'hum'].map(m => !off(k, m))), svg = s('svg', {viewBox: '0 0 100 100', 'aria-hidden': 'true'});
    parts.forEach((ok, i) => svg.append(s('circle', {cx: 50, cy: 50, r: 42, fill: 'none', 'stroke-width': 11, stroke: ok ? 'var(--good)' : 'var(--bad)', opacity: ok ? 1 : .45, pathLength: 100, 'stroke-dasharray': '20 80', 'stroke-dashoffset': -(i * 25 + 2.5), transform: 'rotate(-90 50 50)', 'stroke-linecap': 'butt'})));
    const n = parts.filter(Boolean).length; svg.append(s('text', {x: 50, y: 60}, `${n}/4`)); return [title('On target'), svg, h('p', {}, n === 4 ? 'All good' : n ? 'Some need a look' : 'Needs a look')];
  },
  quick: () => [title('Quick log'), h('div', {className: 'set'}, ...['spray', 'water', 'bowl', 'moved', 'shed_start', 'snake'].map(k => { const b = h('button', {}, icon(k), KINDS[k]); b.onclick = async () => { b.disabled = true; busy++; try { await api('/api/events', {ts: Math.floor(Date.now() / 1000), kind: k, side: 'both', note: ''}); b.classList.add('saved'); b.lastChild.data = 'Saved'; } catch { b.lastChild.data = 'Not saved'; } busy--; setTimeout(load, 1500); }; return b; }))],
  last: () => { const seen = new Map(); for (const e of data.log.toReversed()) { const what = e.kind.replace(/^(fed|mist)_.*/, '$1').replace('spray', 'mist'); if ((e.kind in CARE && e.kind !== 'note' || /^(fed|shed|mist)_|^spray$/.test(e.kind)) && e.ts <= data.now && !seen.has(what)) seen.set(what, e); } return [title('Last done'), seen.size ? h('ul', {}, ...[...seen].slice(0, 3).map(([, e]) => h('li', {}, KINDS[e.kind], h('small', {}, ago(e.ts) + ' ago')))) : h('p', {className: 'none'}, 'Nothing saved yet')]; },
  range: () => [title('Low and high, last 24 hours'), ...ORDER.flatMap(k => ['temp', 'hum'].map(m => {
    const st = data.stats[k]?.[m], unit = m === 'temp' ? '°' : '%', mark = h('u'), v = data.latest[k]?.[METRICS[m].col]; if (st) mark.style.left = (st[2] > st[0] ? Math.max(0, Math.min(100, (v - st[0]) / (st[2] - st[0]) * 100)) : 50) + '%';
    return h('div', {className: 'row'}, h('span', {}, h('i', {className: k}), `${k === 'cool' ? 'Cool' : 'Warm'} ${METRICS[m].name}`), h('b', {}, st ? st[0].toFixed(0) + unit : '–'), h('div', {className: 'track'}, ...(st ? [mark] : [])), h('b', {}, st ? st[2].toFixed(0) + unit : '–'));
  }))],
};
let data, busy = 0;
async function load() {
  if (busy) return;
  try { const next = await api('/api/state?range=day&back=0'); if (busy) return; data = next; w.className = ({temps: 'lines', hums: 'lines'})[name] || name; const parts = await DRAW[name](); if (!busy) w.replaceChildren(...parts); }
  catch (e) { if (!data) w.replaceChildren(h('p', {className: 'none'}, 'Waiting for Toxic Snake')); }
}
if (Object.hasOwn(DRAW, name)) { load(); setInterval(load, 60000); setInterval(() => fetch('widget.js', {cache: 'no-cache'}).then(r => { if (r.ok) location.reload(); }).catch(() => {}), 1800000); } // picks up new versions by itself
