// When to change the bedding and when to buy the next block. A guess with rules, not a measurement:
// guides say anything from 1 to 4 months for coco husk, so a clean, quiet tank starts at 90 "days of wear" and use takes days off.
const DAY = 86400, WEAR = 90, MEAL = 2, SHED = 4, WET = 20, LEAD = 14;
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, within = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const gap = (list, lo, hi) => { const g = list.slice(1).map((t, i) => (t - list[i]) / DAY).filter(d => d >= lo && d <= hi); return g.length ? mean(g.slice(-6)) : null; };

// events: everything with a kind and ts, in order of time. humid: the share of readings since the last change at 85 % or more, 0 to 1.
export function plan(events, humid, now) {
  const past = events.filter(e => e.ts <= now), times = test => past.filter(e => test(e.kind)).map(e => e.ts), after = (list, t) => list.filter(x => x > t);
  const beds = times(k => k === 'bedding'), last = beds.at(-1), meals = times(k => k.startsWith('fed_')), sheds = times(k => k === 'shed_end'), bad = times(k => k === 'bed_bad');
  const shedEvery = gap(sheds, 14, 200), out = {last: last ?? null, shedEvery, due: null};
  if (last === undefined) return {...out, buy: null, buyBy: null};
  // Bedding that went bad before teaches how long it really lasts in this tank.
  const went = beds.map((t, i) => bad.find(b => b > t && b <= (beds[i + 1] ?? last)) - t).filter(d => d > 0).map(d => d / DAY), learned = went.length > 0;
  const age = (now - last) / DAY, fed = after(meals, last).length, shed = after(sheds, last).length, wet = WET * (humid || 0) * Math.min(1, age / 14);
  let left = learned ? within(mean(went) - 7, 30, 120) - age : (WEAR - age - fed * MEAL - shed * SHED - wet) / (1 + MEAL / (gap(meals, 3, 60) ?? 14) + SHED / (shedEvery ?? 40));
  let due = now + Math.max(0, left) * DAY, why = learned ? 'learned' : 'rules';
  const state = past.findLast(e => e.kind === 'shed_start' || e.kind === 'shed_end'), shedding = state?.kind === 'shed_start' && now - state.ts < 21 * DAY;
  // Right after a shed is the cleanest moment, so a change within two weeks of one waits for it or comes forward.
  if (shedEvery && left > 0) { const n = Math.max(1, Math.round((due - 2 * DAY - sheds.at(-1)) / DAY / shedEvery)), at = sheds.at(-1) + (n * shedEvery + 2) * DAY; if (at > now && Math.abs(at - due) <= 14 * DAY) { due = at; why += ' shed'; } }
  if (after(bad, last).length) { due = now; why = 'bad'; }
  const buyBy = due - LEAD * DAY;
  return {...out, due: Math.round(due), why, shedding, age, fed, shed, humid: humid || 0, buyBy: Math.round(buyBy), buy: now >= buyBy ? 'now' : 'wait'};
}
