import {parseGovee} from './govee.js';
import {plan} from './plan.js';
import {api, clock, h, icon, s, CARE, FED, KINDS, LOCAL, METRICS, MIST, ORDER, RANGES, SETUPS, SHED, SIDES, SIZES, STALE} from './common.js';
const VERDICTS = {helping: ['Helping', 'good'], hurting: ['Making it worse', 'bad'], in_range: ['Stays in range', 'good'], little: ['Little effect', 'soft']};
const $ = id => document.getElementById(id);
let data, range = localStorage.range in RANGES ? localStorage.range : 'day', back = 0, toastTimer, asked = 0, tapping = 0, taps = Promise.resolve();

function toast(text) { $('toast').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').textContent = '', 5000); }
const tried = fn => async e => { e?.preventDefault?.(); try { await fn(e); } catch (err) { toast(err.message); } };
async function load() { const mine = ++asked, next = await api(`/api/state?range=${range}&back=${back}`); if (mine === asked) { data = next; draw(); } }

function radios(box, name, items, checked, change) {
  for (const [value, label] of Object.entries(items)) box.append(h('label', {}, h('input', {type: 'radio', name, value, required: name !== 'kind', checked: value === String(checked), onchange: change}), ...(name === 'kind' ? [icon(value)] : []), label));
}
function setNow() { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); $('log').when.value = d.toISOString().slice(0, 16); }

// The number, how far it is from the target, and where that is on a scale around the target.
function read(side, metric) {
  const {col, unit} = METRICS[metric], v = data.latest[side][col], [low, high] = data.targets[`${side}_${metric}`], temp = metric === 'temp';
  const from = temp ? low - 15 : 0, to = temp ? high + 15 : 100, at = n => Math.max(0, Math.min(100, (n - from) / (to - from) * 100)), off = v < low ? low - v : v - high;
  const state = off <= 0 ? h('p', {className: 'good'}, 'On target') : h('p', {className: 'bad'}, `${Number(off.toFixed(1))}${temp ? '°' : '%'} too ${temp ? (v < low ? 'cool' : 'hot') : v < low ? 'dry' : 'humid'}`);
  const band = h('i'), mark = h('u'), meter = h('div', {className: 'meter', ariaHidden: 'true'}, band, mark);
  band.style.left = at(low) + '%'; band.style.width = at(high) - at(low) + '%'; mark.style.left = at(v) + '%';
  return h('div', {className: 'read'}, h('b', {}, v.toFixed(temp ? 1 : 0), h('span', {}, unit)), meter, state, h('small', {}, `Target ${low}–${high}${unit}`));
}
function drawLamps() {
  const {light, heat1, heat2, since} = data.lamps, heats = heat1 + heat2;
  for (const name of ['light', 'heat1', 'heat2']) lampOn($(name), !!data.lamps[name]);
  const mode = light && heats === 1 ? 'Day mode' : light === 0 && heats === 2 ? 'Night mode' : '', parts = ['No heat lamps on', 'One heat lamp on', 'Both heat lamps on'][heats] + (light === null ? '' : light ? ', light on' : ', light off');
  $('lights').replaceChildren(...(since ? [mode || parts, ...(mode ? [h('small', {}, parts)] : []), h('small', {}, 'Since ' + clock(since))] : ['What is plugged in?', h('small', {}, 'Tap each lamp that is on')]));
}
function lampOn(button, on) {
  button.ariaPressed = on; button.querySelector('b').textContent = on ? 'on' : 'off';
  $('tank').dataset.heat = ['heat1', 'heat2'].filter(id => $(id).ariaPressed === 'true').length; $('tank').dataset.light = $('light').ariaPressed === 'true' ? 'on' : data?.lamps.light === null && button.id !== 'light' ? '' : 'off';
}
function draw() {
  const newest = Math.max(...ORDER.map(k => data.latest[k]?.[0] || 0)), stale = data.now - newest > STALE;
  $('age').textContent = newest ? (stale ? 'No new readings since ' : 'Updated ') + clock(newest) : 'No readings yet'; $('age').className = stale ? 'stale' : '';
  if (data.paused) { $('age').textContent = 'Paused for the bedding since ' + clock(data.paused); $('age').className = ''; }
  $('now').replaceChildren(...ORDER.map(side => h('div', {className: 'side'}, h('h2', {}, SIDES[side]), data.latest[side] ? h('div', {className: 'reads'}, read(side, 'temp'), read(side, 'hum')) : h('p', {}, 'No readings yet'))));
  if (!tapping) drawLamps(); // while a tap is being saved, the lamps already show it
  data.events = data.events.filter(e => !(e.kind in SIZES)); // a measurement is nothing that was done to the tank
  drawSnake(); drawBedding(); drawCharts(); drawTable(); drawEffects(); drawEvents(); drawTargets();
  $('undo').hidden = !data.can_undo; $('mac').hidden = !data.mac || !/Macintosh/.test(navigator.userAgent) || /Electron/.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
}

const day = ts => new Date(ts * 1000).toLocaleDateString('en-US', {month: 'short', day: 'numeric', ...(Math.abs(ts * 1000 - Date.now()) < 300 * 864e5 ? {} : {year: 'numeric'})});
const daysTo = (a, b) => Math.round((new Date(b * 1000).setHours(0, 0, 0, 0) - new Date(a * 1000).setHours(0, 0, 0, 0)) / 864e5), days = n => n + (n === 1 ? ' day' : ' days');
const ago = ts => { const n = daysTo(ts, data.now); return n < 1 ? 'Today' : n === 1 ? 'Yesterday' : days(n) + ' ago'; }, amount = (kind, v) => `${v.toLocaleString('en-US', {maximumFractionDigits: 1})} ${SIZES[kind]?.[1] ?? (v === 1 ? 'spray' : 'sprays')}`;
const fact = (name, value, small) => h('div', {}, h('dt', {}, name), h('dd', {className: value ? '' : 'unset'}, value || 'Not added', ...(small ? [h('small', {}, small)] : [])));
function drawBedding() {
  const p = plan(data.snake, data.humid, data.now), left = p.due && daysTo(data.now, p.due), many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  $('bedfacts').replaceChildren(
    fact('Change it', p.due && (left < 1 ? 'Now' : 'Around ' + day(p.due)), p.due ? (left < 1 ? (p.shedding ? 'But wait until this shed is finished' : p.why === 'bad' ? 'You noticed a smell or mold' : 'It has had enough use') : `In about ${days(left)}`) : 'Save Finished changing bedding under Care'),
    fact('Last changed', p.last && ago(p.last), p.last && `Since then ${many(p.fed, 'meal', 'meals')}, ${many(p.shed, 'shed', 'sheds')}`),
    fact('Sheds', p.shedEvery && `Every ${days(Math.round(p.shedEvery))}`, p.shedEvery ? '' : 'Save two finished sheds to see how often'),
    fact('Buy husk', {now: 'Buy now', wait: p.buyBy && 'By ' + day(p.buyBy)}[p.buy], {now: 'So it is here in time', wait: 'Two weeks before you need it'}[p.buy]));
}
function drawSnake() {
  const past = data.snake.filter(e => e.ts <= data.now);
  const fed = past.findLast(e => e.kind in FED), sheds = past.filter(e => e.kind in SHED), shed = sheds.at(-1), before = sheds.at(-2);
  $('facts').replaceChildren(...Object.entries(SIZES).map(([k, [name]]) => {
    const all = past.filter(e => e.kind === k), now = all.at(-1), old = all.at(-2), diff = old && Math.round((now.value - old.value) * 10) / 10;
    return fact(name, now && amount(k, now.value), now && (old ? `${diff ? (diff > 0 ? '+' : '−') + amount(k, Math.abs(diff)) : 'No change'} since ${day(old.ts)}` : day(now.ts)));
  }), fact('Last fed', fed && ago(fed.ts), fed && FED[fed.kind]),
  fact('Shedding', shed && (shed.kind === 'shed_start' ? 'Day ' + (daysTo(shed.ts, data.now) + 1) : ago(shed.ts)), shed && (shed.kind === 'shed_start' ? 'Started ' + day(shed.ts) : 'Last finished' + (before?.kind === 'shed_start' ? `, took ${days(daysTo(before.ts, shed.ts) + 1)}` : ''))));
}

// One panel per side and measurement, laid out like the graphs in Govee Home.
function panel(side, metric) {
  const box = h('div', {className: 'chart'});
  $('charts').append(h('section', {className: 'panel'}, h('h3', {}, h('i', {className: side}), `${SIDES[side]} ${METRICS[metric].name}`), box));
  return () => chart(box, side, metric);
}
function chart(box, side, metric) {
  const {col, unit, name} = METRICS[metric], rows = data.series[side], title = `${SIDES[side]} ${name}`;
  if (!rows.length) { box.append(h('div', {className: 'none'}, 'No readings in this time range.')); return; }
  const W = box.clientWidth, H = box.clientHeight, L = 58, R = 8, T = 18, B = 26, color = `var(--${side})`, bottom = H - B;
  const [min, avg, max] = data.stats[side][metric], pad = max > min ? 0 : 1, lo = min - pad, hi = max + pad, [low, high] = data.targets[`${side}_${metric}`];
  const x = t => L + (t - data.start) / (data.end - data.start) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (bottom - T);
  const svg = s('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${title}: highest ${max.toFixed(1)}${unit}, average ${avg.toFixed(1)}${unit}, lowest ${min.toFixed(1)}${unit}`});
  if (high > lo && low < hi) { const top = y(Math.min(high, hi)); svg.append(s('rect', {x: L, width: W - L - R, y: top, height: y(Math.max(low, lo)) - top, fill: 'var(--band)'})); }
  const length = data.end - data.start, few = W < 420 ? 3 : 4;
  for (let i = 1; i <= few; i++) {
    const t = data.start + length * i / (few + 1);
    svg.append(s('line', {x1: x(t), x2: x(t), y1: T, y2: bottom, class: 'grid'}), s('text', {x: x(t), y: H - 8, 'text-anchor': 'middle'}, clock(t, length <= 2 * 86400 ? {hour: 'numeric', minute: '2-digit'} : length <= 400 * 86400 ? {month: 'short', day: 'numeric'} : {month: 'short', year: '2-digit'})));
  }
  // The three labels keep 30 px between them when the lines are close together.
  const at = [y(max), y(avg), y(min)], label = [...at]; label[1] = Math.min(Math.max(label[1], label[0] + 30), label[2] - 30);
  ['Max', 'Avg', 'Min'].forEach((word, i) => svg.append(s('line', {x1: L, x2: W - R, y1: at[i], y2: at[i], class: i === 1 ? 'grid avg' : 'grid', ...(i === 1 ? {style: `stroke: ${color}`} : {})}),
    s('text', {x: L - 6, y: label[i] - 2, 'text-anchor': 'end'}, word), s('text', {x: L - 6, y: label[i] + 12, 'text-anchor': 'end', class: 'value'}, [max, avg, min][i].toFixed(1) + unit)));
  for (const e of data.events) svg.append(s('line', {x1: x(e.ts), x2: x(e.ts), y1: T, y2: bottom, stroke: 'var(--ink)', opacity: .4}), s('circle', {cx: x(e.ts), cy: T - 8, r: 4.5, fill: 'var(--ink)'}));
  const gap = Math.max(3 * data.bucket, 3600), parts = [];
  rows.forEach((r, i) => { if (!i || r[0] - rows[i - 1][0] > gap) parts.push([]); parts.at(-1).push(`${x(r[0]).toFixed(1)} ${y(r[col]).toFixed(1)}`); });
  for (const p of parts) {
    const line = 'M' + p.join('L'), from = p[0].split(' ')[0], to = p.at(-1).split(' ')[0];
    svg.append(s('path', {d: `${line}L${to} ${bottom}L${from} ${bottom}Z`, fill: color, opacity: .16}), s('path', {d: line + 'h.01', class: 'line', stroke: color}));
  }
  const cross = s('line', {y1: T, y2: bottom, stroke: 'var(--soft)', visibility: 'hidden'}), tip = h('div', {className: 'tip', hidden: true}); svg.append(cross); box.append(svg, tip);
  let on = rows.length - 1;
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  const show = i => {
    on = i; const [t] = rows[i], px = x(t), near = data.events.filter(e => Math.abs(x(e.ts) - px) < 10);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren(h('b', {}, rows[i][col].toFixed(1) + unit), h('div', {}, clock(t)), ...near.map(e => h('div', {}, `● ${KINDS[e.kind]}`)));
    tip.hidden = false; tip.style.left = Math.max(0, Math.min(W - 160, px > W / 2 ? px - 172 : px + 12)) + 'px';
  };
  box.onpointermove = e => { const px = e.clientX - box.getBoundingClientRect().left; let best = 0; rows.forEach((r, i) => { if (Math.abs(x(r[0]) - px) < Math.abs(x(rows[best][0]) - px)) best = i; }); show(best); };
  box.onpointerleave = box.onblur = hide; box.tabIndex = 0;
  box.onkeydown = e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) { e.preventDefault(); show(Math.max(0, Math.min(rows.length - 1, tip.hidden ? on : on + d))); } };
}
function drawCharts() {
  const focused = [...document.querySelectorAll('.chart')].indexOf(document.activeElement);
  $('charts').style.minHeight = $('charts').offsetHeight + 'px'; $('charts').replaceChildren(); // keeps the page from jumping
  // All panels first: each one's width depends on how many share the row.
  for (const draw of ['temp', 'hum'].flatMap(m => ORDER.map(k => panel(k, m)))) draw();
  $('charts').style.minHeight = ''; if (focused >= 0) document.querySelectorAll('.chart')[focused].focus({preventScroll: true});
  const long = data.end - data.start > 40 * 86400 ? {month: 'short', day: 'numeric', year: 'numeric'} : undefined;
  $('span').textContent = `${clock(data.start, long)} – ${clock(data.end, long)}`;
  $('older').hidden = $('newer').hidden = range === 'all';
  $('older').disabled = !data.first || data.start <= data.first; $('newer').disabled = back === 0;
}

function drawTable() {
  const by = new Map(); for (const k of ['warm', 'cool']) for (const r of data.series[k]) by.set(r[0], {...by.get(r[0]), [k]: r});
  const cell = (r, col, unit) => h('td', {}, r ? r[col].toFixed(1) + unit : '–');
  $('table').replaceChildren(h('tr', {}, ...['Time', 'Cool °F', 'Cool %', 'Warm °F', 'Warm %'].map(t => h('th', {scope: 'col'}, t))), ...[...by].sort((a, b) => b[0] - a[0]).map(([t, r]) => h('tr', {}, h('td', {}, clock(t)), cell(r.cool, 1, '°'), cell(r.cool, 2, '%'), cell(r.warm, 1, '°'), cell(r.warm, 2, '%'))));
}
function drawEffects() {
  const kinds = Object.keys(KINDS).filter(k => data.effects.some(e => e.kind === k));
  $('effects').replaceChildren(...(kinds.length ? kinds.map(k => h('div', {className: 'effect'}, h('h3', {}, icon(k), KINDS[k]), h('div', {className: 'cells'}, ...ORDER.flatMap(side => ['temp', 'hum'].map(m => data.effects.find(e => e.kind === k && e.side === side && e.metric === m))).filter(Boolean).map(e => {
    const [text, cls] = VERDICTS[e.verdict] || [`Too early, ${e.n} of 3`, 'soft'], m = METRICS[e.metric];
    return h('div', {}, `${SIDES[e.side]} ${m.name}`, h('b', {}, `${e.change > 0 ? '+' : ''}${e.change}${m.unit}`), h('span', {className: cls}, text + (e.verdict === 'early' ? '' : ` (${e.n} times)`)));
  })))) : [h('p', {className: 'empty'}, 'Save what you do above. About an hour later, the first comparison shows up here, and after three times you get a verdict.')]));
}
function drawEvents() {
  const why = {mixed: '. Not compared, something else happened within an hour', no_data: '. Waiting for readings'};
  $('events').replaceChildren(...(data.log.length ? data.log.toReversed().map(e => h('li', {}, h('div', {}, KINDS[e.kind], e.value == null ? '' : ': ' + amount(e.kind, e.value), e.note ? ': ' + e.note : '', h('small', {}, `${clock(e.ts)}${e.kind in CARE || e.kind in MIST ? ', ' + SIDES[e.side].toLowerCase() : ''}${why[e.result] || ''}`)),
    h('button', {ariaLabel: `Delete ${KINDS[e.kind]}, ${clock(e.ts)}`, onclick: tried(async () => { if (confirm(`Delete "${KINDS[e.kind]}"?`)) { await api('/api/events/' + e.id, {}, 'DELETE'); await load(); } })}, 'Delete'))) : [h('li', {className: 'empty'}, 'Nothing saved yet.')]));
}
function drawTargets() {
  if ($('targets').contains(document.activeElement)) return;
  $('targets').replaceChildren(...Object.entries({cool_temp: 'Cool side °F', warm_temp: 'Warm side °F', cool_hum: 'Cool side humidity', warm_hum: 'Warm side humidity'}).map(([k, label]) => h('fieldset', {}, h('legend', {}, label),
    ...data.targets[k].flatMap((v, i) => [i ? 'to' : '', h('input', {type: 'number', step: 'any', name: k, value: v, required: true, ariaLabel: `${label} ${i ? 'high' : 'low'}`})]))), h('button', {}, 'Save targets'));
}

// Only care has a side to choose; the rest is for the whole tank or the snake.
const TABS = {mist: 'Misting', lamps: 'Lamps', snake: 'Snake', care: 'Care'};
const pick = () => {
  const f = $('log'), tab = f.tab.value; localStorage.tab = tab; for (const box of f.querySelectorAll('[data-tab]')) box.hidden = box.dataset.tab !== tab;
  const chosen = f.querySelector('[name=kind]:checked'); if (chosen?.closest('[hidden]')) chosen.checked = false; // never save something that is out of sight
  $('sides').hidden = tab !== 'mist' && tab !== 'care'; $('sides').querySelector('[value=both]').parentNode.lastChild.data = tab === 'mist' ? 'Equal' : SIDES.both;
  $('own').hidden = !(f.value.required = f.kind.value === 'mist_custom');
};
radios($('tabs'), 'tab', TABS, localStorage.tab in TABS ? localStorage.tab : 'mist', pick); radios($('mistkinds'), 'kind', MIST, '', pick);
// The owner's own amounts.
for (const [kind, sprays] of Object.entries({mist_light: '1–5 sprays', mist_medium: '6–15 sprays', mist_heavy: '16–30 sprays', mist_custom: 'Exact number'})) { const label = $('mistkinds').querySelector(`[value=${kind}]`).parentNode; label.append(h('span', {}, label.lastChild, h('small', {}, sprays))); }
radios($('lightkinds'), 'kind', SETUPS, '', pick); radios($('fedkinds'), 'kind', FED, '', pick); radios($('shedkinds'), 'kind', SHED, '', pick); radios($('kinds'), 'kind', CARE, '', pick); radios($('sides'), 'side', SIDES, 'both'); pick();
radios($('ranges'), 'range', RANGES, range, tried(async e => { range = localStorage.range = e.target.value; back = 0; await load(); }));
$('older').onclick = tried(async () => { back++; await load(); }); $('newer').onclick = tried(async () => { back = Math.max(0, back - 1); await load(); });
for (const button of document.querySelectorAll('button.lamp')) {
  button.onclick = () => {
    const on = button.ariaPressed !== 'true'; lampOn(button, on); tapping++;
    button.classList.remove('tapped'); void button.offsetWidth; button.classList.add('tapped'); // starts the animation again
    taps = taps.then(tried(() => api('/api/lamps', {lamp: button.id, on}))).then(() => { tapping--; }).then(tried(async () => { if (!tapping) await load(); }));
  };
}
for (const [name, [label]] of Object.entries(LOOKS)) {
  const pickLook = () => { localStorage.look = name; useLook(); draw(); }, box = h('label', {}, h('input', {type: 'radio', name: 'look', value: name, checked: document.documentElement.dataset.style === name, onchange: pickLook}), h('span', {ariaHidden: true}, '80.6°'), h('b', {}, label));
  box.dataset.style = name; $('looks').append(box);
}
$('gear').onclick = () => $('settings').showModal(); $('closesettings').onclick = () => $('settings').close(); $('settings').onclick = e => { if (e.target === $('settings')) $('settings').close(); };
setNow();
$('log').onsubmit = tried(async () => {
  const f = $('log'), sided = f.kind.value in CARE || f.kind.value in MIST; if (!f.kind.value) throw new Error('Choose what you did first');
  await api('/api/events', {value: f.value.required ? +f.value.value : undefined, ts: Math.floor(new Date(f.when.value).getTime() / 1000), kind: f.kind.value, side: sided ? f.side.value : 'both', note: f.note.value.trim()});
  f.note.value = f.value.value = ''; setNow(); toast('Saved'); await load();
});
$('targets').onsubmit = tried(async () => { const f = new FormData($('targets')); document.activeElement?.blur(); await api('/api/targets', Object.fromEntries(Object.keys(data.targets).map(k => [k, f.getAll(k).map(Number)]))); toast('Targets saved'); await load(); });
for (const input of document.querySelectorAll('[type=file]')) input.onchange = tried(async () => {
  const file = input.files[0]; if (!file) return;
  try {
    const {rows, skipped} = parseGovee(await file.text()), batch = Date.now(); let added = 0;
    for (let i = 0; i < rows.length; i += 20000) { toast(`Adding ${file.name}…`); added += (await api('/api/readings', {side: input.dataset.side, batch, rows: rows.slice(i, i + 20000)})).added; }
    toast(`${added} new readings on the ${SIDES[input.dataset.side].toLowerCase()}` + (skipped ? `, ${skipped} lines could not be read` : ''));
  } finally { input.value = ''; await load(); }
});
$('widgets').hidden = !window.snakeApp; if (LOCAL) navigator.serviceWorker?.register('sw.js').catch(() => {});
$('backup').onclick = tried(async () => {
  const file = new File([JSON.stringify(await (await import('./local.js')).backup())], `Toxic Snake backup ${new Date().toLocaleDateString('sv')}.json`, {type: 'application/json'});
  if (navigator.canShare?.({files: [file]}) && matchMedia('(pointer: coarse)').matches) return navigator.share({files: [file]}).catch(e => { if (e.name !== 'AbortError') throw e; }); // the way to Files on a phone
  const a = h('a', {href: URL.createObjectURL(file), download: file.name}); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
});
$('restore').onchange = tried(async () => {
  const file = $('restore').files[0]; if (!file) return;
  const text = await file.text(); $('restore').value = ''; if (!confirm('Replace everything on this device with this backup?')) return;
  await (await import('./local.js')).restore(text); toast('Backup loaded'); await load();
});
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); $('sizes').day.value = $('sizes').day.max = today();
$('sizes').onsubmit = tried(async () => {
  const f = $('sizes'), body = {ts: Math.floor((f.day.value === today() ? Date.now() : new Date(f.day.value + 'T12:00').getTime()) / 1000)}; for (const k in SIZES) if (f[k].value) body[k] = +f[k].value;
  await api('/api/sizes', body); for (const k in SIZES) f[k].value = ''; f.day.value = f.day.max = today(); toast('Saved'); await load();
});
$('typed').onsubmit = tried(async () => { const f = $('typed'); await api('/api/readings', {side: f.side.value, batch: 0, rows: [[Math.floor(Date.now() / 1000), +f.temp.value, +f.hum.value]]}); f.temp.value = f.hum.value = ''; toast('Saved'); await load(); });
$('undo').onclick = tried(async () => { if (confirm('Remove the readings added by the last file?')) { const r = await api('/api/undo-import', {}); toast(`${r.removed} readings removed`); await load(); } });
let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width && data) { width = innerWidth; drawCharts(); } });
setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load().catch(() => {}); });
load().catch(e => toast(e.message));
