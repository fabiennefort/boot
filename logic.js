// Rechenlogik der Boots-App: Datum, Feiertage, Kalenderstatus, Kosten, Fristen.
// Reine Funktionen ohne Datenbank – werden auch in den Tests verwendet.

export function parseDate(s) {
  if (s instanceof Date) return new Date(s.getFullYear(), s.getMonth(), s.getDate());
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function isoDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export function addMonths(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d.getDate(), last));
  return r;
}
export const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);

// ---------------------------------------------------------------------------
//  Feiertage: Baden-Württemberg schlicht, Basel-Stadt nur, wenn in BW keiner ist
// ---------------------------------------------------------------------------
export function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const hcache = new Map();
/** Map ISO-Datum → { name, ch } für ein Jahr. ch = Schweizer Feiertag (Basel-Stadt), der in BW keiner ist. */
export function holidays(y) {
  if (hcache.has(y)) return hcache.get(y);
  const e = easterSunday(y);
  const fix = (m, d) => isoDate(new Date(y, m - 1, d));
  const rel = (n) => isoDate(addDays(e, n));
  const bw = [
    [fix(1, 1), 'Neujahr'], [fix(1, 6), 'Heilige Drei Könige'], [rel(-2), 'Karfreitag'], [rel(1), 'Ostermontag'],
    [fix(5, 1), 'Tag der Arbeit'], [rel(39), 'Christi Himmelfahrt'], [rel(50), 'Pfingstmontag'], [rel(60), 'Fronleichnam'],
    [fix(10, 3), 'Tag der Deutschen Einheit'], [fix(11, 1), 'Allerheiligen'], [fix(12, 25), '1. Weihnachtstag'], [fix(12, 26), '2. Weihnachtstag'],
  ];
  const bs = [
    [fix(1, 1), 'Neujahr'], [rel(-2), 'Karfreitag'], [rel(1), 'Ostermontag'], [fix(5, 1), 'Tag der Arbeit'],
    [rel(39), 'Auffahrt'], [rel(50), 'Pfingstmontag'], [fix(8, 1), 'Nationalfeiertag'], [fix(12, 25), 'Weihnachten'], [fix(12, 26), 'Stephanstag'],
  ];
  const map = new Map(bw.map(([d, name]) => [d, { name, ch: false }]));
  for (const [d, name] of bs) if (!map.has(d)) map.set(d, { name: `${name} (Schweiz)`, ch: true });
  hcache.set(y, map);
  return map;
}
export const holidayOn = (iso) => holidays(Number(iso.slice(0, 4))).get(iso) || null;

// ---------------------------------------------------------------------------
//  Buchungskalender
//  Einträge: { user_id, status: fest|vielleicht|kann_nicht, date_from, date_to, together }
//  Mitglieder: { user_id, party: A|B }
// ---------------------------------------------------------------------------
export const WISH = (s) => s === 'fest' || s === 'vielleicht';

/** Einträge aller Nutzer an einem Tag (neuester Eintrag zählt, falls sich welche überschneiden). */
export function entriesOn(iso, bookings) {
  const byUser = new Map();
  for (const b of bookings) {
    if (b.date_from > iso || b.date_to < iso) continue;
    const prev = byUser.get(b.user_id);
    if (!prev || String(b.created_at || '') > String(prev.created_at || '')) byUser.set(b.user_id, b);
  }
  return byUser;
}

/**
 * Status eines Tages bei beliebig vielen Parteien.
 * Mitglieder: { user_id, party } – party ist die ID der Partei.
 *  open      – nichts eindeutig
 *  party     – Wünsche nur aus einer Partei (belegt); party = diese Partei
 *  shared    – Wünsche aus mehreren Parteien, abgesprochen: höchstens eine Partei
 *              hat Wünsche, die nicht als „gemeinsam“ markiert sind
 *  conflict  – Wünsche aus mehreren Parteien → Absprache nötig
 *  free      – keine Wünsche, alle anderen Parteien können nicht → frei für party
 *  none      – keine Wünsche, alle Parteien können nicht
 * parties: Parteien mit Wünschen an diesem Tag (in Reihenfolge der Mitgliederliste)
 */
export function dayStatus(iso, bookings, members) {
  const byUser = entriesOn(iso, bookings);
  const P = new Map();
  for (const m of members) {
    if (m.party == null) continue;
    if (!P.has(m.party)) P.set(m.party, { id: m.party, wish: [], cant: 0, n: 0 });
    P.get(m.party).n += 1;
  }
  const partyOf = (uid) => P.get(members.find((m) => m.user_id === uid)?.party);
  for (const [uid, b] of byUser) {
    const p = partyOf(uid);
    if (!p) continue;
    if (WISH(b.status)) p.wish.push(b);
    else if (b.status === 'kann_nicht') p.cant += 1;
  }
  const all = [...P.values()];
  const wishing = all.filter((p) => p.wish.length);
  const cantAll = (x) => x.n > 0 && x.cant === x.n;
  let state = 'open', party = null;
  if (wishing.length >= 2) {
    const notTogether = wishing.filter((p) => !p.wish.every((x) => x.together));
    state = notTogether.length <= 1 ? 'shared' : 'conflict';
  } else if (wishing.length === 1) { state = 'party'; party = wishing[0].id; }
  else if (all.length && all.every(cantAll)) state = 'none';
  else {
    const able = all.filter((p) => !cantAll(p));
    if (able.length === 1 && all.length > 1) { state = 'free'; party = able[0].id; }
  }
  const soft = state === 'conflict' && wishing.some((p) => p.wish.some((x) => x.status === 'vielleicht'));
  return { state, party, parties: wishing.map((p) => p.id), soft, entries: byUser };
}

/** Status für alle Tage von–bis (inklusive). */
export function statusRange(from, to, bookings, members) {
  const out = [];
  const lo = isoDate(parseDate(from)), hi = isoDate(parseDate(to));
  const rel = bookings.filter((b) => b.date_to >= lo && b.date_from <= hi);
  for (let d = parseDate(from); d <= parseDate(to); d = addDays(d, 1)) {
    const iso = isoDate(d);
    out.push({ iso, ...dayStatus(iso, rel, members) });
  }
  return out;
}

/** Fasst Tage mit Absprache-Bedarf zu Zeiträumen zusammen. */
export function conflictRanges(days) {
  const out = [];
  for (const d of days) {
    if (d.state !== 'conflict') continue;
    const last = out[out.length - 1];
    if (last && daysBetween(last.to, d.iso) === 1) { last.to = d.iso; last.days.push(d); }
    else out.push({ from: d.iso, to: d.iso, days: [d] });
  }
  return out;
}

/** Wie würde der Tag aussehen, wenn ich diesen Eintrag speichere? (für die Vorschau) */
export function simulate(bookings, me, from, to, status, together) {
  const rest = bookings.filter((b) => !(b.user_id === me && b.date_from <= to && b.date_to >= from));
  for (const b of bookings) {
    if (b.user_id !== me || b.date_from > to || b.date_to < from) continue;
    if (b.date_from < from) rest.push({ ...b, date_to: isoDate(addDays(parseDate(from), -1)) });
    if (b.date_to > to) rest.push({ ...b, date_from: isoDate(addDays(parseDate(to), 1)) });
  }
  if (status !== 'offen') rest.push({ user_id: me, status, together, date_from: from, date_to: to, created_at: '9999' });
  return rest;
}

/** Schnellwahl-Zeiträume ab heute. */
export function quickRanges(today = new Date()) {
  const t = parseDate(today);
  const dow = (t.getDay() + 6) % 7; // Mo = 0
  const sat = addDays(t, dow >= 5 ? 12 - dow : 5 - dow); // am Wochenende: das folgende
  const MS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  const we = (s) => { const e = addDays(s, 1); return `Wochenende ${s.getDate()}.${s.getMonth() === e.getMonth() ? '' : ` ${MS[s.getMonth()]}`}/${e.getDate()}. ${MS[e.getMonth()]}`; };
  const out = [
    { label: we(sat), from: isoDate(sat), to: isoDate(addDays(sat, 1)) },
    { label: we(addDays(sat, 7)), from: isoDate(addDays(sat, 7)), to: isoDate(addDays(sat, 8)) },
  ];
  // nächstes langes Wochenende durch einen Feiertag
  for (let i = 1; i < 150; i++) {
    const d = addDays(t, i), h = holidayOn(isoDate(d));
    if (!h) continue;
    const wd = d.getDay();
    let f = null, e = null, label = h.name.replace(' (Schweiz)', '');
    if (h.name === 'Karfreitag') { f = d; e = addDays(d, 3); label = 'Ostern'; }
    else if (h.name === 'Ostermontag') continue;
    else if (wd === 1) { f = addDays(d, -2); e = d; if (label === 'Pfingstmontag') label = 'Pfingsten'; }
    else if (wd === 5) { f = d; e = addDays(d, 2); }
    else if (wd === 4) { f = d; e = addDays(d, 3); }
    if (f) { out.push({ label, from: isoDate(f), to: isoDate(e) }); break; }
  }
  return out;
}

// ---------------------------------------------------------------------------
//  Kosten
// ---------------------------------------------------------------------------
/** Zahlungstermine einer regelmäßigen Ausgabe zwischen from und until (jeweils inklusive). */
export function contractPayments(c, until, from = null) {
  const out = [];
  const start = parseDate(c.start_date), end = c.end_date ? parseDate(c.end_date) : null;
  const step = Number(c.interval_months) || 12;
  for (let i = 0; i < 1200; i++) {
    const d = addMonths(start, i * step);
    if (d > until || (end && d > end)) break;
    if (from && d < from) continue;
    out.push({ date: d, amount: Number(c.amount) });
  }
  return out;
}

/** Alle Kostenposten: Einzelausgaben + fällige Zahlungen der regelmäßigen Kosten. */
export function costItems({ boat, expenses, contracts }, today = new Date()) {
  const start = parseDate(boat.purchase_date);
  const end = boat.sale_date ? parseDate(boat.sale_date) : parseDate(today);
  const items = [];
  for (const e of expenses) {
    const d = parseDate(e.date);
    if (d > end) continue;
    items.push({ date: d, iso: e.date, amount: Number(e.amount), category_id: e.category_id, src: 'exp', ref: e });
  }
  for (const c of contracts) {
    for (const p of contractPayments(c, end, start)) items.push({ date: p.date, iso: isoDate(p.date), amount: p.amount, category_id: c.category_id, src: 'reg', ref: c });
  }
  return items.sort((a, b) => (a.date < b.date ? 1 : -1));
}

/**
 * Kennzahlen. period = Anzahl Monate (12, 24, …) oder 'all' (seit Kauf).
 * Monate zählen als Kalendermonate, der laufende Monat ist dabei.
 */
export function costStats(data, period = 12, today = new Date()) {
  const { boat, categories } = data;
  const items = costItems(data, today);
  const start = parseDate(boat.purchase_date);
  const end = boat.sale_date ? parseDate(boat.sale_date) : parseDate(today);
  const s0 = new Date(start.getFullYear(), start.getMonth(), 1);
  const e0 = new Date(end.getFullYear(), end.getMonth(), 1);
  const monthsOwned = Math.max(1, (e0.getFullYear() - s0.getFullYear()) * 12 + e0.getMonth() - s0.getMonth() + 1);
  const total = items.reduce((a, i) => a + i.amount, 0);

  const n = period === 'all' ? monthsOwned : Math.min(Number(period) || 12, monthsOwned);
  const pStart = addMonths(e0, -(n - 1));
  const pKey = monthKey(pStart);
  const inP = items.filter((i) => monthKey(i.date) >= pKey);
  const pTotal = inP.reduce((a, i) => a + i.amount, 0);

  const monthly = [];
  for (let k = 0; k < n; k++) monthly.push({ month: monthKey(addMonths(pStart, k)), sum: 0 });
  const idx = Object.fromEntries(monthly.map((m) => [m.month, m]));
  for (const i of inP) { const r = idx[monthKey(i.date)]; if (r) r.sum += i.amount; }

  const catMap = new Map();
  for (const i of inP) {
    const c = categories.find((x) => x.id === i.category_id) || { id: i.category_id, name: '–', icon: 'tag' };
    const r = catMap.get(c.id) || { id: c.id, name: c.name, icon: c.icon, sum: 0, count: 0 };
    r.sum += i.amount; r.count += 1; catMap.set(c.id, r);
  }
  const byCategory = [...catMap.values()].sort((a, b) => b.sum - a.sum);

  const years = new Map();
  for (const i of items) { const y = i.date.getFullYear(); years.set(y, (years.get(y) || 0) + i.amount); }
  const byYear = [...years.entries()].sort((a, b) => b[0] - a[0]).map(([year, sum]) => {
    const first = year === s0.getFullYear() ? s0.getMonth() : 0;
    const last = year === e0.getFullYear() ? e0.getMonth() : 11;
    return { year, sum, fromMonth: first, toMonth: last };
  });

  const nowKey = monthKey(e0);
  const thisMonth = items.filter((i) => monthKey(i.date) === nowKey).reduce((a, i) => a + i.amount, 0);
  const options = [12, 24, 36, 48, 60, 72, 84, 96, 108, 120].filter((x) => x <= monthsOwned);

  let balance = null;
  if (boat.sale_date && boat.sale_price != null) {
    const net = Number(boat.purchase_price || 0) - Number(boat.sale_price) + total;
    balance = { purchase: Number(boat.purchase_price || 0), sale: Number(boat.sale_price), costs: total, net, perMonth: net / monthsOwned };
  }
  return {
    items, total, monthsOwned, months: n, periodStart: pStart, periodEnd: e0, periodTotal: pTotal,
    avgPerMonth: pTotal / n, monthly, byCategory, byYear, thisMonth, thisMonthKey: nowKey, options, balance,
  };
}

// ---------------------------------------------------------------------------
//  Fristen
// ---------------------------------------------------------------------------
export function deadlineStatus(f, today = new Date()) {
  const days = daysBetween(isoDate(parseDate(today)), f.due_date);
  return { days, level: days < 0 ? 'overdue' : days <= 30 ? 'soon' : 'ok' };
}
/** Nächster Termin einer wiederholten Frist: im festen Rhythmus ab dem alten Termin, aber nach dem Erledigt-Datum. */
export function nextDue(f, doneIso) {
  const rm = Number(f.repeat_months);
  if (!rm) return null;
  let d = parseDate(f.due_date);
  const done = parseDate(doneIso);
  for (let i = 0; i < 100; i++) { d = addMonths(parseDate(f.due_date), rm * (i + 1)); if (d > done) break; }
  return isoDate(d);
}
