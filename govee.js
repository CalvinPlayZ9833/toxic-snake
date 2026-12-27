// Reads a CSV exported by the Govee Home app. Columns are found by name, because the exact layout differs per model and app version.
// Times in the file carry no time zone, so they are read in the zone of this device.
export function parseGovee(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const cells = (line, d) => line.split(d).map(c => c.trim().replace(/^"|"$/g, '').trim());
  let at = -1, delim, cols;
  for (let i = 0; i < Math.min(lines.length, 20) && at < 0; i++) for (const d of [',', ';', '\t']) {
    const names = cells(lines[i], d).map(n => n.toLowerCase());
    const c = {time: names.findIndex(n => /time|date/.test(n)), temp: names.findIndex(n => /temp/.test(n)), hum: names.findIndex(n => /hum/.test(n))};
    if (new Set(Object.values(c)).size === 3 && Math.min(...Object.values(c)) >= 0) { at = i; delim = d; cols = {...c, unit: names[c.temp]}; break; }
  }
  if (at < 0) throw new Error('This file has no time, temperature and humidity columns. Is it the CSV from Govee Home?');
  const num = s => /^-?\d+([.,]\d+)?/.test(s ?? '') ? parseFloat(s.replace(',', '.')) : NaN;
  const rows = []; let skipped = 0;
  for (const line of lines.slice(at + 1)) {
    const c = cells(line, delim), ts = seconds(c[cols.time] ?? ''), temp = num(c[cols.temp]), hum = num(c[cols.hum]);
    if (Number.isFinite(ts) && Number.isFinite(temp) && hum >= 0 && hum <= 100) rows.push([ts, temp, hum]); else skipped++;
  }
  if (!rows.length) throw new Error('No readings could be read from this file.');
  const named = /celsius|°c|℃|\(c\)|_c$/.test(cols.unit) ? true : /fahrenheit|°f|℉|\(f\)|_f$/.test(cols.unit) ? false : null;
  // No unit in the header: a snake enclosure is never below 45 °F or above 45 °C for most of a file.
  const celsius = named ?? rows.map(r => r[1]).sort((a, b) => a - b)[rows.length >> 1] < 45;
  if (celsius) for (const r of rows) r[1] = r[1] * 9 / 5 + 32;
  return {rows, skipped, celsius};
}
function seconds(s) {
  const m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  const d = m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : new Date(s);
  return Math.floor(d.getTime() / 1000);
}
