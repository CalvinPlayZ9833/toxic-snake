// The same rules as server.py, for people who keep their data on their own device. test_core.mjs checks that both give the same answers.
export const DEFAULTS = {warm_temp: [88, 92], cool_temp: [75, 82], warm_hum: [50, 70], cool_hum: [50, 70]};
const LAMPS = {lamps_000: [0, 0, 0], lamps_001: [0, 0, 1], lamps_010: [0, 1, 0], lamps_100: [1, 0, 0], lamps_110: [1, 1, 0], lamps_111: [1, 1, 1], day: [1, 0, 1], night: [0, 1, 1]};
const JUDGED = new Set([...Object.keys(LAMPS), 'mist_light', 'mist_medium', 'mist_heavy', 'mist_custom', 'spray', 'water', 'bedding', 'bowl', 'moved', 'heat_up', 'heat_down', 'lid_covered', 'lid_opened', 'one_heat', 'both_heat']), SNAKE = new Set(['fed_small_mouse', 'fed_medium_mouse', 'fed_large_mouse', 'fed_small_rat', 'fed_medium_rat', 'shed_start', 'shed_end']), KINDS = new Set([...JUDGED, ...SNAKE, 'snake', 'note', 'bed_start', 'bed_bad']), SIZES = {weight: [1, 20000], length: [1, 200], girth: [.1, 40]}; // grams, inches, inches
const HOUR = 3600, SPANS = {hour: HOUR, day: 86400, week: 7 * 86400, month: 30 * 86400, year: 365 * 86400, all: null}, NAMES = ['light', 'heat1', 'heat2'], both = ['warm', 'cool'];
const need = (ok, text) => { if (!ok) throw new Error(text); }, one = v => Math.round(v * 10) / 10, mean = (rows, i) => rows.reduce((sum, r) => sum + r[i], 0) / rows.length;

// data: {events: [{id, ts, kind, side, note}], targets, readings: {warm: [[ts, temp, hum, batch]], cool: []}}, readings in order of time.
export function book(data, clock = () => Math.floor(Date.now() / 1000)) {
  const order = () => data.events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  const add = (ts, kind, side, note, value = null) => { data.events.push({id: Math.max(0, ...data.events.map(e => e.id)) + 1, ts, kind, side, note, value}); order(); };
  const find = (rows, ts) => { let a = 0, b = rows.length; while (a < b) { const m = a + b >> 1; if (rows[m][0] < ts) a = m + 1; else b = m; } return a; }; // first reading at or after ts
  let shown = data.readings; // without the readings from while the sensors were out
  const between = (side, from, to) => shown[side].slice(find(shown[side], from), find(shown[side], to)); // without `to` itself
  const when = ts => { need(Number.isFinite(ts) && ts >= 946684800 && ts <= clock() + 86400, 'Time is not possible'); return Math.floor(ts); };

  function lamps(events) {
    let on = [null, 0, 0], last = null;
    for (const e of events) {
      if (LAMPS[e.kind]) on = [...LAMPS[e.kind]]; else if (e.kind === 'both_heat') on = [on[0], 1, 1]; else if (e.kind === 'one_heat') { if (on[1] === on[2]) on = [on[0], 0, 1]; } else continue;
      last = e;
    }
    return [on, last];
  }
  function pauses(events) {
    const out = [], most = 6 * HOUR; let start = null;
    for (const e of events) {
      if (start !== null && e.ts > start + most) { out.push([start, start + most]); start = null; }
      if (e.kind === 'bed_start' && start === null) start = e.ts; else if (e.kind === 'bedding' && start !== null) { out.push([start, e.ts]); e.begun = start; start = null; }
    }
    return start === null ? out : [...out, [start, start + most]];
  }
  function judge(events) {
    const groups = new Map(), acts = events.filter(e => JUDGED.has(e.kind)), off = (v, [lo, hi]) => Math.max(lo - v, 0, v - hi);
    acts.forEach((e, i) => {
      const prev = acts[i - 1], next = acts[i + 1];
      const begun = e.begun ?? e.ts; delete e.begun;
      if ((prev && begun - prev.ts < HOUR) || (next && next.ts - e.ts < HOUR)) { e.result = 'mixed'; return; }
      const end = Math.min(e.ts + 3 * HOUR, next ? next.ts : Infinity); e.result = 'no_data';
      for (const side of e.side === 'both' ? both : [e.side]) {
        const before = between(side, begun - HOUR, begun), after = between(side, e.ts + HOUR / 2, end); if (before.length < 2 || after.length < 2) continue;
        e.result = 'counted';
        ['temp', 'hum'].forEach((metric, m) => {
          const lim = data.targets[`${side}_${metric}`], b = mean(before, m + 1), a = mean(after, m + 1), key = `${e.kind} ${side} ${metric}`;
          if (!groups.has(key)) groups.set(key, {kind: e.kind, side, metric, rows: []}); groups.get(key).rows.push([a - b, off(b, lim), off(a, lim)]);
        });
      }
    });
    return [...groups.values()].map(({rows, ...g}) => {
      const n = rows.length, [change, was, now] = [0, 1, 2].map(i => mean(rows, i)), enough = g.metric === 'hum' ? 2 : 1;
      return {...g, n, change: one(change), verdict: n < 3 ? 'early' : was - now >= enough ? 'helping' : now - was >= enough ? 'hurting' : now < .5 ? 'in_range' : 'little'};
    });
  }
  return {
    state(name, back) {
      need(name in SPANS, 'Unknown range');
      const now = clock(), events = data.events.map(e => ({...e})), out = pauses(events);
      shown = out.length ? Object.fromEntries(both.map(k => [k, data.readings[k].filter(r => !out.some(([a, b]) => r[0] >= a && r[0] < b))])) : data.readings;
      const firsts = both.flatMap(k => shown[k].slice(0, 1).map(r => r[0])), first = firsts.length ? Math.min(...firsts) : null;
      const span = SPANS[name] || Math.max(HOUR, now - (first ?? now)), end = now - back * span, start = end - span, bucket = Math.max(60, Math.floor(Math.floor(span / 700) / 60) * 60);
      const effects = judge(events), series = {}, stats = {}, latest = {};
      for (const side of both) {
        const rows = between(side, start, end + 1), groups = new Map(); for (const r of rows) { const k = Math.floor(r[0] / bucket); groups.has(k) ? groups.get(k).push(r) : groups.set(k, [r]); }
        series[side] = [...groups].map(([k, g]) => [Math.max(k * bucket, start), one(mean(g, 1)), one(mean(g, 2))]);
        const three = i => { let lo = Infinity, hi = -Infinity; for (const r of rows) { lo = Math.min(lo, r[i]); hi = Math.max(hi, r[i]); } return [lo, mean(rows, i), hi]; };
        stats[side] = rows.length ? {temp: three(1), hum: three(2)} : null; latest[side] = shown[side].at(-1)?.slice(0, 3) ?? null;
      }
      const bed = events.findLast(e => e.kind === 'bedding' && e.ts <= now)?.ts, since = bed === undefined ? [] : both.flatMap(k => between(k, bed, Infinity)), humid = since.length ? since.filter(r => r[2] >= 85).length / since.length : null;
      const [on, last] = lamps(events.filter(e => e.ts <= now));
      return {now, paused: out.find(([a, b]) => a <= now && now < b)?.[0] ?? null, lamps: {light: on[0], heat1: on[1], heat2: on[2], since: last && last.ts}, start, end, first, bucket, targets: data.targets, series, stats, latest, effects,
        events: events.filter(e => e.ts >= start && e.ts <= end), log: events.slice(-100), humid, snake: events.filter(e => SNAKE.has(e.kind) || e.kind in SIZES || e.kind === 'bedding' || e.kind === 'bed_bad'), can_undo: both.some(k => shown[k].some(r => r[3] > 0)), mac: false};
    },
    events({ts, kind, side, note, value}) { need(KINDS.has(kind) && [...both, 'both'].includes(side), 'Choose what you did and which side'); const own = kind === 'mist_custom'; need(!own || (Number.isFinite(value) && value >= 1 && value <= 1000), 'Sprays has to be between 1 and 1000'); add(when(ts), kind, side, String(note || '').slice(0, 500), own ? value : null); return {}; },
    sizes(b) {
      const ts = when(b.ts), given = Object.keys(SIZES).filter(k => b[k] != null); need(given.length, 'Fill in at least one measurement');
      for (const k of given) need(Number.isFinite(b[k]) && b[k] >= SIZES[k][0] && b[k] <= SIZES[k][1], `${k[0].toUpperCase() + k.slice(1)} has to be between ${SIZES[k][0]} and ${SIZES[k][1]}`);
      for (const k of given) add(ts, k, 'both', '', b[k]); return {};
    },
    remove(id) { data.events = data.events.filter(e => e.id !== id); return {}; },
    readings({side, batch, rows}) {
      need(both.includes(side), 'Choose a side'); const known = new Map(data.readings[side].map(r => [r[0], r])); let added = 0;
      for (const [ts, temp, hum] of rows) { const t = when(ts); need(temp >= -20 && temp <= 160 && hum >= 0 && hum <= 100, 'A reading is not possible'); if (!known.has(t)) { known.set(t, [t, temp, hum, batch]); added++; } }
      data.readings[side] = [...known.values()].sort((a, b) => a[0] - b[0]); return {added};
    },
    'undo-import'() {
      let last = 0, removed = 0; for (const k of both) for (const r of data.readings[k]) last = Math.max(last, r[3]);
      if (last) for (const k of both) { const keep = data.readings[k].filter(r => r[3] !== last); removed += data.readings[k].length - keep.length; data.readings[k] = keep; } return {removed};
    },
    targets(b) {
      const next = {}; for (const k in DEFAULTS) { const [lo, hi] = b[k] || []; need(Number.isFinite(lo) && Number.isFinite(hi) && lo >= 0 && hi <= (k.endsWith('temp') ? 130 : 100), 'Fill in every target'); need(lo < hi, 'The low target has to be below the high one'); next[k] = [lo, hi]; }
      data.targets = next; return {};
    },
    lamps({lamp, on}) {
      need(NAMES.includes(lamp) && typeof on === 'boolean', 'Choose a lamp');
      const now = clock(), events = data.events.filter(e => e.ts <= now), [old, last] = lamps(events), next = old.map((v, i) => NAMES[i] === lamp ? +on : v || 0); if (last && String(next) === String(old)) return {};
      const kind = Object.keys(LAMPS).find(k => String(LAMPS[k]) === String(next));
      if (last && now - last.ts < 600) { const [before, earlier] = lamps(events.filter(e => e !== last)); if (earlier && String(before) === String(next) && !last.note) this.remove(last.id); else last.kind = kind; } else add(now, kind, 'both', '');
      return {};
    },
  };
}
