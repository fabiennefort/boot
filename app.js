import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { ic, CAT_ICONS, DL_ICONS } from './icons.js';
import {
  parseDate, isoDate, addDays, addMonths, monthKey, daysBetween, holidayOn, holidays, dayStatus, statusRange,
  conflictRanges, simulate, quickRanges, costStats, contractPayments, deadlineStatus, nextDue,
} from './logic.js';

// ---------------------------------------------------------------------------
//  Hilfsfunktionen
// ---------------------------------------------------------------------------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => isoDate(new Date());
const nf = (d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmt = (n, d = 0) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '–' : nf(d).format(n));
const eur = (n, d = 2) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '–' : `${fmt(n, d)} €`);
const dDate = (s) => (s ? parseDate(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const dShort = (s) => { const d = parseDate(s); return `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]} ${d.getDate()}. ${['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'][d.getMonth()]}`; };
const dLong = (s) => parseDate(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MSHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const mName = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const parseNum = (v) => { if (v === null || v === undefined) return null; const s = String(v).trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (s === '') return null; const n = Number(s); return Number.isFinite(n) ? n : NaN; };
const numIn = (n) => (n === null || n === undefined || n === '' ? '' : String(Number(n)).replace('.', ','));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
const INTERVALS = { 1: 'monatlich', 3: 'vierteljährlich', 6: 'halbjährlich', 12: 'jährlich', 24: 'alle 2 Jahre' };
const CH_FLAG = '<svg class="flag" role="img" aria-label="Schweizer Feiertag" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#da291c"/><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff"/></svg>';

const THEMES = [['salbei', 'Salbei', ['#f4f2ee', '#1e6b5c', '#c25f1c']], ['klar', 'Klar', ['#f5f6f8', '#1f5fbf', '#eb6834']], ['graphit', 'Graphit', ['#17191c', '#e2b04a', '#3987e5']]];
const currentTheme = () => document.documentElement.dataset.theme || 'salbei';
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch { /* egal */ }
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  $$('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg));
}

function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
const MSG = [
  [/Invalid login credentials/i, 'E-Mail oder Passwort falsch.'],
  [/Signups not allowed|signup.*disabled/i, 'Neue Registrierungen sind gesperrt. Bitte in Supabase kurz freischalten.'],
  [/User already registered/i, 'Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.'],
  [/Password should be at least/i, 'Das Passwort muss mindestens 6 Zeichen haben.'],
  [/Email not confirmed/i, 'Bitte zuerst die E-Mail bestätigen.'],
  [/invalid.*email|Unable to validate email/i, 'Bitte eine gültige E-Mail-Adresse eingeben.'],
  [/rate limit/i, 'Zu viele Versuche. Bitte kurz warten.'],
  [/Failed to fetch|NetworkError|Load failed/i, 'Keine Verbindung. Bitte Internet prüfen.'],
  [/JWT expired/i, 'Sitzung abgelaufen. Bitte neu anmelden.'],
  [/payload too large|exceeded the maximum allowed size/i, 'Die Datei ist zu groß (höchstens 15 MB).'],
  [/mime type .* is not supported/i, 'Dieser Dateityp geht nicht. Bitte ein Foto oder ein PDF wählen.'],
];
function fail(err) {
  if (err?.silent) return;
  if (!err?.user) console.error(err);
  const m = String(err?.message || '');
  const hit = MSG.find(([re]) => re.test(m));
  toast(hit ? hit[1] : err?.user ? m : m ? `Fehler: ${m}` : 'Etwas ist schiefgelaufen', 4500);
}
const ue = (m) => Object.assign(new Error(m), { user: true }); // Hinweis an den Nutzer, kein technischer Fehler
const cancelled = () => Object.assign(new Error('abgebrochen'), { silent: true });

// ---------------------------------------------------------------------------
//  Supabase & Zustand
// ---------------------------------------------------------------------------
const configured = !SUPABASE_URL.includes('DEIN-PROJEKT') && !SUPABASE_ANON_KEY.includes('DEIN-ANON');
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
const BUCKET = 'files';

const EMPTY = () => ({ parties: [], members: [], categories: [], expenses: [], contracts: [], bookings: [], comments: [], events: [], responses: [], deadlines: [], defects: [], dphotos: [] });
const S = {
  session: null,
  boats: [],
  boatId: localStorage.getItem('boatId'),
  d: EMPTY(),
  tab: 'home',
  page: null,
  wiz: null,
  sub: { costs: 'stats', care: 'defects', cal: 'month' },
  calMonth: today().slice(0, 7),
  period: Number(localStorage.getItem('period')) || 12,
  filter: 'all',
  authMode: 'login',
};
const boat = () => S.boats.find((b) => b.id === S.boatId);
const myId = () => S.session?.user?.id;
const me = () => S.d.members.find((m) => m.user_id === myId());
const member = (uid) => S.d.members.find((m) => m.user_id === uid);
const who = (uid) => { const m = member(uid); return m ? (m.display_name || m.email?.split('@')[0] || 'Unbekannt') : 'ehemaliges Mitglied'; };
const PARTY_COLORS = 6;
const parties = () => S.d.parties;
const partyById = (id) => S.d.parties.find((p) => p.id === id);
const partyName = (id) => partyById(id)?.name || 'Ohne Partei';
const partyCls = (id) => `p${(partyById(id)?.color ?? 0) % PARTY_COLORS}`;
const myParty = () => me()?.party;
/** Kurzzeichen für den Kalender: Anfangsbuchstabe, bei Doppelungen zwei Buchstaben, sonst Nummer. */
function partyShort(id) {
  const list = parties();
  const base = (p) => p.name.trim().replace(/^(Partei|Familie|Fam\.|Team)\s+/i, '') || p.name.trim() || '?';
  for (const len of [1, 2]) {
    const keys = list.map((p) => base(p).slice(0, len).toUpperCase());
    if (new Set(keys).size === keys.length) { const i = list.findIndex((p) => p.id === id); return i < 0 ? '?' : (len === 1 ? keys[i] : keys[i][0] + keys[i][1].toLowerCase()); }
  }
  return String(list.findIndex((p) => p.id === id) + 1);
}
const membersOf = (id) => S.d.members.filter((m) => m.party === id);
/** Mitglieder nach Parteien sortiert (für Listen) */
const membersByParty = () => [...parties().flatMap((p) => membersOf(p.id)), ...S.d.members.filter((m) => !partyById(m.party))];
function nextPartyColor() {
  const used = parties().map((p) => p.color % PARTY_COLORS);
  for (let c = 0; c < PARTY_COLORS; c++) if (!used.includes(c)) return c;
  return parties().length % PARTY_COLORS;
}
const wishParties = (entries, exclude) => [...new Set([...entries.values()].filter((b) => b.status === 'fest' || b.status === 'vielleicht').map((b) => member(b.user_id)?.party).filter((x) => x && x !== exclude))];
const catById = (id) => S.d.categories.find((c) => c.id === id);
const activeCats = () => S.d.categories.filter((c) => !c.archived).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));

async function q(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

async function loadBoats() {
  S.boats = await q(sb.from('boats').select('*').order('created_at'));
  if (!S.boats.find((b) => b.id === S.boatId)) S.boatId = S.boats[0]?.id || null;
  if (S.boatId) localStorage.setItem('boatId', S.boatId);
}
async function loadBoatData() {
  if (!S.boatId) { S.d = EMPTY(); return; }
  const id = S.boatId;
  const t = (name, order = 'created_at', asc = true) => q(sb.from(name).select('*').eq('boat_id', id).order(order, { ascending: asc }));
  const [parties, members0, categories, expenses, contracts, bookings, comments, events, responses, deadlines, defects, dphotos] = await Promise.all([
    q(sb.from('parties').select('*').eq('boat_id', id).order('sort').order('created_at')),
    t('boat_members', 'joined_at'), t('categories', 'sort'),
    q(sb.from('expenses').select('*').eq('boat_id', id).order('date', { ascending: false }).order('created_at', { ascending: false })),
    t('contracts', 'start_date'), t('bookings', 'date_from'), t('day_comments'), t('events', 'date'), t('event_responses', 'updated_at'),
    t('deadlines', 'due_date'), t('defects', 'created_at', false), t('defect_photos'),
  ]);
  const members = members0.map((m) => ({ ...m, party: m.party_id })); // party = ID der Partei
  S.d = { parties, members, categories, expenses, contracts, bookings, comments, events, responses, deadlines, defects, dphotos };
}
async function refresh() {
  try { await loadBoats(); await loadBoatData(); render(); } catch (e) { fail(e); }
}

// ---------------------------------------------------------------------------
//  Dateien: Fotos verkleinern, PDFs unverändert, signierte Links
// ---------------------------------------------------------------------------
const isPdf = (p) => /\.pdf$/i.test(p || '');
async function compressImage(file, max = 1600, quality = 0.72) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Das Bild konnte nicht gelesen werden.')); i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  } finally { URL.revokeObjectURL(url); }
}
async function uploadFile(file) {
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (pdf && file.size > 15 * 1024 * 1024) throw ue('Das PDF ist größer als 15 MB.');
  if (!pdf && !file.type.startsWith('image/')) throw ue('Bitte ein Foto oder ein PDF wählen.');
  const blob = pdf ? file : await compressImage(file);
  const path = `${S.boatId}/${uuid()}.${pdf ? 'pdf' : 'jpg'}`;
  await q(sb.storage.from(BUCKET).upload(path, blob, { contentType: pdf ? 'application/pdf' : 'image/jpeg', upsert: false }));
  return path;
}
const urlCache = new Map();
async function signedUrls(paths) {
  const need = [...new Set(paths.filter((p) => p && !urlCache.has(p)))];
  if (need.length) {
    try {
      const res = await q(sb.storage.from(BUCKET).createSignedUrls(need, 60 * 60 * 6));
      res.forEach((r) => r.signedUrl && urlCache.set(r.path, r.signedUrl));
    } catch (e) { console.warn(e); }
  }
}
async function hydratePhotos(root = document) {
  const imgs = $$('img[data-path]', root).filter((i) => !i.src);
  await signedUrls(imgs.map((i) => i.dataset.path));
  imgs.forEach((i) => { const u = urlCache.get(i.dataset.path); if (u) i.src = u; });
}
async function openFile(path) {
  if (!isPdf(path)) return viewPhoto(path);
  const w = window.open('', '_blank');
  await signedUrls([path]);
  const u = urlCache.get(path);
  if (!u) { w?.close(); return toast('Datei nicht gefunden'); }
  if (w) w.location.href = u; else location.href = u;
}
function viewPhoto(path) {
  const v = document.createElement('div');
  v.className = 'viewer';
  v.innerHTML = `<img alt="" data-path="${esc(path)}">`;
  v.onclick = () => v.remove();
  document.body.appendChild(v);
  hydratePhotos(v);
}
async function removeFiles(paths) {
  const list = paths.filter(Boolean);
  if (list.length) await sb.storage.from(BUCKET).remove(list);
}

// ---------------------------------------------------------------------------
//  Bottom-Sheet
// ---------------------------------------------------------------------------
function openSheet(title, html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="grab"></div>
      <h3><span>${esc(title)}</span><button type="button" data-close aria-label="Schließen">${ic('x')}</button></h3>
      <div class="sheet-body">${html}</div>
    </div>`;
  $('.backdrop', root).onclick = closeSheet;
  $('[data-close]', root).onclick = closeSheet;
  const body = $('.sheet-body', root);
  onMount?.(body);
  hydratePhotos(body);
}
function closeSheet() { $('#sheet-root').innerHTML = ''; }
function busy(form, on) { $$('button', form).forEach((b) => (b.disabled = on)); }
async function submitWith(form, fn, keepOpen = false) {
  busy(form, true);
  try { await fn(); if (!keepOpen) closeSheet(); await refresh(); return true; }
  catch (e) { fail(e); return false; }
  finally { busy(form, false); }
}
function checkAmount(a, label = 'Betrag') {
  if (a === null || Number.isNaN(a)) throw ue(`Bitte ${label} prüfen.`);
  if (a <= 0) throw ue(`${label} muss größer als 0 sein.`);
  if (a > 100000 && !confirm(`${eur(a)} – stimmt der Betrag?`)) throw cancelled();
}
function segHtml(name, opts, current, cls = '') {
  return `<div class="seg ${cls}" style="grid-template-columns:repeat(${opts.length},1fr)" role="tablist">${opts.map(([id, l]) => `<button type="button" data-${name}="${id}" class="${current === id ? 'on' : ''}" aria-pressed="${current === id}">${l}</button>`).join('')}</div>`;
}
function bindSeg(root, name, cb) { $$(`[data-${name}]`, root).forEach((b) => (b.onclick = () => cb(b.dataset[name]))); }
const sectionHead = (title, link) => `<div class="shead"><h2>${title}</h2>${link || ''}</div>`;
const chev = () => `<div class="amt">${ic('chevron-right', 'chev-i')}</div>`;

// ---------------------------------------------------------------------------
//  Anmeldung
// ---------------------------------------------------------------------------
function renderNotConfigured() {
  $('#app').innerHTML = `<div class="auth">
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1>Fast geschafft</h1>
    <p class="sub">Trage in <b>config.js</b> die Project URL und den Publishable key deines Supabase-Projekts ein (siehe Anleitung, Schritt 3).</p>
  </div>`;
}
function renderAuth() {
  const login = S.authMode === 'login';
  $('#app').innerHTML = `<div class="auth">
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1>Mein Boot</h1>
    <p class="sub">Kosten, Kalender und Pflege für euer Boot</p>
    <div class="seg"><button data-m="login" class="${login ? 'on' : ''}">Anmelden</button><button data-m="signup" class="${login ? '' : 'on'}">Registrieren</button></div>
    <form id="auth">
      <label class="f"><span>E-Mail</span><input name="email" type="email" autocomplete="email" required></label>
      <label class="f"><span>Passwort</span><input name="password" type="password" autocomplete="${login ? 'current-password' : 'new-password'}" minlength="6" required></label>
      <div class="btns"><button class="btn" type="submit">${login ? 'Anmelden' : 'Konto erstellen'}</button></div>
    </form>
  </div>`;
  $$('.seg button').forEach((b) => (b.onclick = () => { S.authMode = b.dataset.m; renderAuth(); }));
  $('#auth').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const email = f.get('email').trim(), password = f.get('password');
    busy(ev.target, true);
    try {
      if (login) await q(sb.auth.signInWithPassword({ email, password }));
      else {
        const data = await q(sb.auth.signUp({ email, password }));
        if (!data.session) toast('Konto erstellt. Bitte E-Mail bestätigen und dann anmelden.', 5000);
      }
    } catch (e) { fail(e); } finally { busy(ev.target, false); }
  };
}

// ---------------------------------------------------------------------------
//  Begrüßung, Boot anlegen, Beitreten
// ---------------------------------------------------------------------------
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

function renderOnboarding() {
  $('#app').innerHTML = `<div class="wiz welcome">
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1>Mein Boot</h1>
    <p class="sub">Die App für eure Eignergemeinschaft: was das Boot kostet, wer wann draußen ist und was zu tun ist.</p>
    <ul class="feat">
      <li><span>${ic('wallet')}</span><div><b>Kosten pro Monat</b><br>tatsächliche Ausgaben, Durchschnitt über 12 oder 24 Monate</div></li>
      <li><span>${ic('calendar-days')}</span><div><b>Kalender</b><br>wer wann an Bord will, mit Feiertagen in BW und Basel</div></li>
      <li><span>${ic('users')}</span><div><b>Termine</b><br>Kranen, Arbeitseinsatz – wer kommt?</div></li>
      <li><span>${ic('wrench')}</span><div><b>Pflege</b><br>Mängelliste mit Fotos und Fristen mit Erinnerung</div></li>
    </ul>
    <div class="btns">
      <button class="btn" id="new">Boot anlegen</button>
      <button class="btn secondary" id="join">Mit Einladungscode beitreten</button>
    </div>
    <p class="small muted" style="margin-top:16px">Das Boot legt nur eine Person an. Alle anderen treten mit einem Code bei.</p>
  </div>`;
  $('#new').onclick = () => { S.wiz = { step: 'boat' }; render(); };
  $('#join').onclick = openJoin;
}

function renderWizard() {
  const w = S.wiz;
  const steps = ['boat', 'regular', 'share'];
  const n = steps.indexOf(w.step);
  const top = `<div class="wiztop"><div class="small muted">Schritt ${n + 1} von 3</div><div class="prog"><i style="width:${((n + 1) / 3) * 100}%"></i></div></div>`;
  if (w.step === 'boat') {
    $('#app').innerHTML = `<div class="wiz">${top}
      <h1>Das Boot</h1>
      <p class="sub">Die Eckdaten lassen sich später unter Einstellungen ändern.</p>
      <form id="wb">
        <label class="f"><span>Name des Boots</span><input name="name" placeholder="z. B. Seeschwalbe" required></label>
        <div class="grid2">
          <label class="f"><span>Kauf- oder Startdatum</span><input name="date" type="date" value="${today()}" required></label>
          <label class="f"><span>Kaufpreis oder Schätzwert (€)</span><input name="price" inputmode="decimal" placeholder="optional"></label>
        </div>
        <small class="help" style="margin:-8px 2px 14px">Gibt es das Boot schon länger in der Gemeinschaft? Dann das Datum, ab dem ihr Kosten erfasst, und einen geschätzten Wert. Der Kaufpreis fließt nicht in die Durchschnitte ein.</small>
        <div class="grid2">
          <label class="f"><span>Länge (m)</span><input name="len" inputmode="decimal" placeholder="optional"></label>
          <label class="f"><span>Breite (m)</span><input name="wid" inputmode="decimal" placeholder="optional"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>Tiefgang (m)</span><input name="dra" inputmode="decimal" placeholder="optional"></label>
          <label class="f"><span>Gewicht (kg)</span><input name="wei" inputmode="decimal" placeholder="optional"></label>
        </div>
        <h4 style="margin:18px 2px 4px">Parteien</h4>
        <p class="small muted" style="margin:0 2px 10px">Eine Partei sind alle, die zusammen an Bord gehen, z. B. eine Familie. Im Kalender gibt es nur zwischen verschiedenen Parteien Absprachen. Weitere Parteien lassen sich jederzeit ergänzen.</p>
        <div id="plist"></div>
        <button type="button" class="btn secondary small" id="addp" style="margin:-4px 0 14px">${ic('plus')}Weitere Partei</button>
        <h4 style="margin:10px 2px 8px">Du</h4>
        <label class="f"><span>Dein Name in der App</span><input name="me" placeholder="z. B. Fabienne" required></label>
        <div class="f"><span class="flabel">Du gehörst zu</span><div class="chips wrapchips" id="mypick"></div></div>
        <div class="btns"><button class="btn" type="submit">Weiter</button><button type="button" class="btn danger" id="cancel">Abbrechen</button></div>
      </form></div>`;
    const form = $('#wb');
    const P = { names: ['', ''], mine: 0 };
    const ph = ['z. B. Familie Berg', 'z. B. Familie Kern', 'z. B. Familie Weber', 'z. B. Freunde'];
    const drawPick = () => {
      $('#mypick').innerHTML = P.names.map((n, i) => `<button type="button" class="chip ${P.mine === i ? 'on' : ''}" data-mine="${i}">${esc(n.trim() || `Partei ${i + 1}`)}</button>`).join('');
      $$('[data-mine]', form).forEach((x) => (x.onclick = () => { P.mine = Number(x.dataset.mine); drawPick(); }));
    };
    const drawList = () => {
      $('#plist').innerHTML = P.names.map((n, i) => `<div class="prow"><input data-pi="${i}" value="${esc(n)}" placeholder="${ph[i] || 'Name der Partei'}" aria-label="Partei ${i + 1}">${P.names.length > 1 ? `<button type="button" class="pdel" data-pdel="${i}" aria-label="Partei entfernen">${ic('x')}</button>` : ''}</div>`).join('');
      $$('[data-pi]', form).forEach((x) => (x.oninput = () => { P.names[Number(x.dataset.pi)] = x.value; drawPick(); }));
      $$('[data-pdel]', form).forEach((x) => (x.onclick = () => { const i = Number(x.dataset.pdel); P.mine = P.mine === i ? 0 : P.mine > i ? P.mine - 1 : P.mine; P.names.splice(i, 1); drawList(); }));
      drawPick();
    };
    $('#addp').onclick = () => { P.names.push(''); drawList(); $(`[data-pi="${P.names.length - 1}"]`, form).focus(); };
    drawList();
    $('#cancel').onclick = () => { S.wiz = null; render(); };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const nums = ['price', 'len', 'wid', 'dra', 'wei'].map((k) => parseNum(form[k].value));
      if (nums.some((x) => Number.isNaN(x) || (x !== null && x < 0))) return toast('Bitte die Zahlen prüfen');
      const names = P.names.map((n, i) => n.trim() || `Partei ${i + 1}`);
      if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return toast('Zwei Parteien heißen gleich');
      busy(form, true);
      try {
        const id = await q(sb.rpc('create_boat', { p_name: form.name.value.trim(), p_purchase_date: form.date.value, p_purchase_price: nums[0] ?? 0,
          p_parties: names, p_my_name: form.me.value.trim(), p_my_party: P.mine }));
        if (nums.slice(1).some((x) => x !== null)) await q(sb.from('boats').update({ length_m: nums[1], width_m: nums[2], draft_m: nums[3], weight_kg: nums[4] }).eq('id', id));
        S.boatId = id; localStorage.setItem('boatId', id);
        S.wiz = { step: 'regular' };
        await refresh(); window.scrollTo(0, 0);
      } catch (e) { fail(e); busy(form, false); }
    };
    return;
  }
  if (w.step === 'regular') {
    const preset = [['Versicherung', 'Versicherung'], ['Liegeplatz Sommer', 'Liegeplatz Sommer'], ['Winterlager', 'Winterlager']];
    $('#app').innerHTML = `<div class="wiz">${top}
      <h1>Feste Jahreskosten</h1>
      <p class="sub">Posten mit festem Preis trägt man einmal ein, danach zählen sie jedes Jahr automatisch im Monat der Zahlung. Kranen und Transport erfasst ihr als einzelne Ausgaben, weil der Preis schwankt.</p>
      <form id="wr">
        ${preset.map(([name, cat], i) => `<div class="card wizcard"><div class="wizlabel">${ic(catByName(cat)?.icon || 'receipt')} ${name}</div>
          <div class="grid2"><label class="f"><span>Betrag pro Jahr (€)</span><input name="a${i}" inputmode="decimal" placeholder="leer = überspringen"></label>
          <label class="f"><span>Nächste Zahlung</span><input name="d${i}" type="date" value="${today()}"></label></div></div>`).join('')}
        <small class="help" style="margin:-4px 2px 6px">Zählen ab der eingetragenen Zahlung. Wurde dieses Jahr schon gezahlt, das Datum dieser Zahlung nehmen.</small>
        <div class="btns"><button class="btn" type="submit">Weiter</button><button type="button" class="btn secondary" id="skip">Überspringen</button></div>
      </form></div>`;
    const form = $('#wr');
    $('#skip').onclick = () => { S.wiz = { step: 'share' }; render(); window.scrollTo(0, 0); };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const rows = [];
      for (let i = 0; i < preset.length; i++) {
        const a = parseNum(form[`a${i}`].value);
        if (a === null) continue;
        if (Number.isNaN(a) || a <= 0) return toast('Bitte die Beträge prüfen');
        const c = catByName(preset[i][1]);
        if (c) rows.push({ boat_id: S.boatId, category_id: c.id, name: preset[i][0], amount: a, interval_months: 12, start_date: form[`d${i}`].value || today() });
      }
      busy(form, true);
      try { if (rows.length) await q(sb.from('contracts').insert(rows)); S.wiz = { step: 'share' }; await refresh(); window.scrollTo(0, 0); }
      catch (e) { fail(e); busy(form, false); }
    };
    return;
  }
  const b = boat();
  $('#app').innerHTML = `<div class="wiz">${top}
    <h1>Die anderen einladen</h1>
    <p class="sub">Jede Person bekommt einen eigenen Code und wählt beim Beitreten ihre Partei oder legt eine neue an.</p>
    <div class="card wizcard"><div class="wizlabel">${ic('users')} Einladungscode</div><div id="inv">${inviteBox(b)}</div></div>
    <p class="small muted" style="margin:0 4px 12px">Einen weiteren Code erzeugst du jederzeit unter Einstellungen → Nutzer und Parteien.</p>
    ${isStandalone() ? '' : `<div class="card wizcard"><div class="wizlabel">${ic('smartphone')} Als App auf den Home-Bildschirm</div><div class="small">In Safari auf <b>Teilen</b> → <b>„Zum Home-Bildschirm“</b>.</div></div>`}
    <div class="btns"><button class="btn" id="go">Los geht’s</button></div></div>`;
  const rebind = () => { $('#inv').innerHTML = inviteBox(boat()); bindInviteBox($('#inv'), boat(), rebind); };
  bindInviteBox($('#inv'), b, rebind);
  $('#go').onclick = () => { S.wiz = null; S.tab = 'home'; render(); };
}
const catByName = (n) => S.d.categories.find((c) => c.name.toLowerCase() === n.toLowerCase());

function openJoin() {
  openSheet('Einladungscode', `<form id="join">
    <label class="f"><span>Einladungscode</span><input name="code" autocapitalize="characters" autocomplete="off" placeholder="z. B. 7F3A9C21" required></label>
    <div id="joinmore"></div>
    <div class="btns"><button class="btn" type="submit">Weiter</button></div>
  </form>`, (b) => {
    const form = $('#join', b);
    let info = null, party = null;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      busy(form, true);
      try {
        if (!info) {
          const rows = await q(sb.rpc('peek_invite', { p_code: form.code.value }));
          info = rows?.[0];
          if (!info) throw ue('Code ungültig oder abgelaufen – bitte um einen neuen Code.');
          form.code.readOnly = true;
          $('#joinmore', b).innerHTML = `<p style="margin:0 2px 14px">Du trittst <b>„${esc(info.name)}“</b> bei.</p>
            <label class="f"><span>Dein Name in der App</span><input name="me" placeholder="z. B. Jonas" required></label>
            <div class="f"><span class="flabel">Du gehörst zu</span><div class="chips wrapchips">${(info.parties || []).map((p) => `<button type="button" class="chip" data-jp="${p.id}">${esc(p.name)}</button>`).join('')}<button type="button" class="chip" data-jp="new">${ic('plus')}Neue Partei</button></div></div>
            <label class="f" id="newp" hidden><span>Name der neuen Partei</span><input name="newparty" placeholder="z. B. Familie Weber"></label>`;
          $$('[data-jp]', b).forEach((x) => (x.onclick = () => {
            party = x.dataset.jp;
            $$('[data-jp]', b).forEach((y) => y.classList.toggle('on', y === x));
            $('#newp', b).hidden = party !== 'new';
            if (party === 'new') form.newparty.focus();
          }));
          $('button[type=submit]', form).textContent = 'Beitreten';
          form.me.focus();
          return;
        }
        if (!party) throw ue('Bitte deine Partei wählen.');
        if (party === 'new' && !form.newparty.value.trim()) throw ue('Bitte einen Namen für die neue Partei eingeben.');
        const id = await q(sb.rpc('join_boat', { p_code: form.code.value, p_name: form.me.value.trim(), p_party: party === 'new' ? null : party, p_new_party: party === 'new' ? form.newparty.value.trim() : null }));
        S.boatId = id; localStorage.setItem('boatId', id); S.tab = 'home'; S.page = null; S.wiz = null;
        closeSheet(); await refresh();
        toast(`Willkommen an Bord der „${info.name}“`, 3000);
      } catch (e) { fail(/ungültig|abgelaufen/.test(e.message || '') ? { message: 'Code ungültig oder abgelaufen – bitte um einen neuen Code.' } : e); }
      finally { busy(form, false); }
    };
  });
}

const inviteActive = (b) => !!(b?.invite_code && b.invite_expires_at && new Date(b.invite_expires_at) > new Date());
const inviteUntil = (b) => new Date(b.invite_expires_at).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function inviteBox(b) {
  return inviteActive(b)
    ? `<div class="code">${esc(b.invite_code)}</div>
       <div class="small muted" style="text-align:center;margin-top:6px">gültig bis ${inviteUntil(b)} Uhr · nur einmal verwendbar</div>
       <div class="grid2" style="margin-top:10px"><button type="button" class="btn secondary small" id="sharecode">Code teilen</button><button type="button" class="btn secondary small" id="cancelcode">Zurückziehen</button></div>`
    : `<div class="small muted" style="margin-bottom:10px">Der Code ist <b>24 Stunden gültig</b> und funktioniert <b>nur einmal</b>. Für jede Person einen eigenen Code erzeugen.</div>
       <button type="button" class="btn" id="newcode">Einladungscode erzeugen</button>`;
}
function bindInviteBox(root, b, after) {
  $('#sharecode', root)?.addEventListener('click', () => shareInvite(boat()));
  $('#newcode', root)?.addEventListener('click', async (ev) => {
    ev.target.disabled = true;
    try { await q(sb.rpc('new_invite_code', { p_boat: b.id })); await loadBoats(); after(); } catch (e) { fail(e); ev.target.disabled = false; }
  });
  $('#cancelcode', root)?.addEventListener('click', async () => {
    try { await q(sb.rpc('cancel_invite', { p_boat: b.id })); await loadBoats(); toast('Einladung zurückgezogen'); after(); } catch (e) { fail(e); }
  });
}
async function shareInvite(b) {
  const text = `Tritt unserem Boot „${b.name}“ in der App bei: ${location.origin}${location.pathname}\nCode: ${b.invite_code}\n(gültig bis ${inviteUntil(b)} Uhr, nur einmal verwendbar)`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Kopiert'); } } catch { /* abgebrochen */ }
}

// ---------------------------------------------------------------------------
//  Hauptansicht & Navigation
// ---------------------------------------------------------------------------
const TABS = [
  { id: 'home', icon: 'house', label: 'Übersicht' },
  { id: 'cal', icon: 'calendar-days', label: 'Kalender' },
  { id: 'add', icon: 'plus', label: '' },
  { id: 'costs', icon: 'wallet', label: 'Kosten' },
  { id: 'care', icon: 'wrench', label: 'Pflege' },
];
const PAGE_TITLES = { cal: 'Kalender', costs: 'Kosten', care: 'Pflege', settings: 'Einstellungen', boats: 'Boote' };

function go(tab, sub) {
  S.page = null; S.tab = tab;
  if (sub) S.sub[tab] = sub;
  render(); window.scrollTo(0, 0);
}
function openPage(p) { S.page = p; render(); window.scrollTo(0, 0); }

function render() {
  if (!S.session) return renderAuth();
  if (S.wiz) return renderWizard();
  if (!S.boats.length) return renderOnboarding();
  const b = boat();
  const key = S.page || S.tab;
  let head;
  if (S.page) head = `<button class="back" id="back" aria-label="Zurück">${ic('chevron-left')}</button><h1>${PAGE_TITLES[S.page]}</h1>`;
  else if (key !== 'home') head = `<h1>${PAGE_TITLES[key]}</h1>`;
  else head = `<button class="carbtn" data-page="boats" aria-label="Boote verwalten"><h1>${esc(b.name)}</h1><span class="caret">${ic('chevron-down')}</span></button>`;
  $('#app').innerHTML = `
    <header class="top"><div class="ttl">${head}</div>${S.page ? '' : `<button class="gear" id="gear" aria-label="Einstellungen">${ic('settings')}</button>`}</header>
    <main id="view"></main>
    <nav class="tabs">${TABS.map((t) => t.id === 'add'
      ? `<button data-tab="add" aria-label="Neuer Eintrag"><span class="plus">${ic('plus')}</span></button>`
      : `<button data-tab="${t.id}" class="${!S.page && S.tab === t.id ? 'on' : ''}"><span class="i">${ic(t.icon)}</span>${t.label}</button>`).join('')}</nav>`;
  $$('nav.tabs button').forEach((x) => (x.onclick = () => (x.dataset.tab === 'add' ? openNew(S.tab === 'cal' ? 'days' : S.tab === 'care' ? 'defect' : 'exp') : go(x.dataset.tab))));
  $('#gear')?.addEventListener('click', () => openPage('settings'));
  $('#back')?.addEventListener('click', () => { S.page = null; render(); window.scrollTo(0, 0); });
  const v = $('#view');
  ({ home: viewHome, cal: viewCalendar, costs: viewCosts, care: viewCare, settings: viewSettings, boats: viewBoats })[key](v);
  bindNav(v); bindNav($('header.top'));
  hydratePhotos(v);
  updateBadge();
}
function bindNav(root) {
  $$('[data-go]', root).forEach((el) => (el.onclick = () => { const [t, s] = el.dataset.go.split(':'); go(t, s); }));
  $$('[data-page]', root).forEach((el) => (el.onclick = () => openPage(el.dataset.page)));
  $$('[data-day]', root).forEach((el) => (el.onclick = () => openDay(el.dataset.day)));
  $$('[data-ev]', root).forEach((el) => (el.onclick = () => openEvent(S.d.events.find((e) => e.id === el.dataset.ev))));
  $$('[data-dl]', root).forEach((el) => (el.onclick = () => openDeadline(S.d.deadlines.find((e) => e.id === el.dataset.dl))));
  $$('[data-def]', root).forEach((el) => (el.onclick = () => openDefect(S.d.defects.find((e) => e.id === el.dataset.def))));
  $$('[data-exp]', root).forEach((el) => (el.onclick = () => openExpense(S.d.expenses.find((e) => e.id === el.dataset.exp))));
}
function segment(name, opts) {
  return `<div class="seg" style="grid-template-columns:repeat(${opts.length},1fr)">${opts.map(([id, l]) => `<button data-sub="${name}:${id}" class="${S.sub[name] === id ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
function bindSegment(root) {
  $$('[data-sub]', root).forEach((x) => (x.onclick = () => { const [n, id] = x.dataset.sub.split(':'); S.sub[n] = id; render(); }));
}
const stats = (period = S.period) => costStats({ boat: boat(), categories: S.d.categories, expenses: S.d.expenses, contracts: S.d.contracts }, period);

// ---------------------------------------------------------------------------
//  Kalender-Bausteine
// ---------------------------------------------------------------------------
function tagFor(st) {
  switch (st.state) {
    case 'party': return `<span class="stt ${partyCls(st.party)}">${esc(partyShort(st.party))}</span>`;
    case 'shared': return `<span class="stt both">${st.parties.length <= 3 ? st.parties.map((p) => esc(partyShort(p))).join('+') : `${st.parties.length} P`}</span>`;
    case 'conflict': return '<span class="stt conflict">!</span>';
    case 'free': return st.party === myParty() ? '<span class="stt free">frei</span>' : '';
    default: return '';
  }
}
function stateLine(st) {
  const names = (ids) => ids.map(partyName).join(', ').replace(/, ([^,]*)$/, ' und $1');
  switch (st.state) {
    case 'party': return [`Belegt von ${partyName(st.party)}`, ''];
    case 'free': return [`Frei für ${partyName(st.party)}`, parties().length > 2 ? 'Alle anderen Parteien können nicht.' : `${partyName(parties().find((p) => p.id !== st.party)?.id)} kann nicht.`];
    case 'shared': return ['Gemeinsam', `${names(st.parties)} sind zusammen an Bord und haben das abgesprochen.`];
    case 'conflict': return ['Absprache nötig', `${names(st.parties)} möchten an Bord.${st.soft ? ' Mindestens eine Seite hat nur „Vielleicht“ eingetragen.' : ''}`];
    case 'none': return ['Niemand an Bord', 'Alle Parteien können nicht.'];
    default: return ['Noch offen', 'Niemand hat sich eingetragen.'];
  }
}
const STATUS_LABEL = { fest: 'Fest', vielleicht: 'Vielleicht', kann_nicht: 'Kann nicht', offen: 'Offen' };
const holName = (iso) => { const h = holidayOn(iso); return h ? `${h.ch ? CH_FLAG + ' ' : ''}${esc(h.name)}` : ''; };
const EV_TYPES = { kranen: ['Kranen', 'move-vertical'], transport: ['Transport', 'truck'], werft: ['Werfttermin', 'warehouse'], arbeit: ['Arbeitseinsatz', 'users'], sonst: ['Termin', 'calendar'] };
const evIcon = (e) => EV_TYPES[e.type]?.[1] || 'calendar';
const ANSWERS = { ja: ['Komme', 'ok'], vielleicht: ['Vielleicht', 'warn'], nein: ['Komme nicht', 'grey'] };
function evSummary(e) {
  const rs = S.d.responses.filter((r) => r.event_id === e.id);
  const ja = rs.filter((r) => r.answer === 'ja').length, vl = rs.filter((r) => r.answer === 'vielleicht').length;
  const when = `${dShort(e.date)}${e.time ? `, ${e.time}` : ''}`;
  const past = e.date < today();
  const bits = [ja ? `${ja} ${past ? 'kamen' : ja === 1 ? 'kommt' : 'kommen'}` : '', vl && !past ? `${vl} vielleicht` : ''].filter(Boolean);
  return `${when}${bits.length ? ' · ' + bits.join(', ') : ''}`;
}
function evRow(e) {
  const mine = S.d.responses.find((r) => r.event_id === e.id && r.user_id === myId());
  const right = !mine && e.date >= today() ? '<span class="pill warn">Antworten</span>' : chev();
  return `<button class="row" data-ev="${e.id}"><div class="ic">${ic(evIcon(e))}</div><div class="main"><div class="t">${esc(e.title)}</div><div class="d">${evSummary(e)}</div></div>${right}</button>`;
}

// ---------------------------------------------------------------------------
//  Übersicht
// ---------------------------------------------------------------------------
function viewHome(v) {
  const st = stats(12), now = new Date();
  const t = today();
  const dow = (now.getDay() + 6) % 7;
  const mon = addDays(parseDate(t), -dow);
  const week = statusRange(isoDate(mon), isoDate(addDays(mon, 6)), S.d.bookings, S.d.members);
  const wkHol = week.map((d) => [d.iso, holidayOn(d.iso)]).filter(([, h]) => h);
  const conflicts = conflictRanges(statusRange(t, isoDate(addDays(parseDate(t), 120)), S.d.bookings, S.d.members)).slice(0, 3);
  const evs = S.d.events.filter((e) => e.date >= t && daysBetween(t, e.date) <= 60).slice(0, 3);
  const dls = S.d.deadlines.filter((f) => !f.done_at).map((f) => ({ f, s: deadlineStatus(f) })).filter((x) => x.s.level !== 'ok');
  const openDef = S.d.defects.filter((d) => !d.done_at);
  const avgLabel = st.monthsOwned >= 12 ? 'letzte 12 Monate' : `seit Kauf (${st.monthsOwned} ${st.monthsOwned === 1 ? 'Monat' : 'Monate'})`;
  const cflRow = (c) => {
    const d0 = c.days[0];
    const txt = d0.parties.map((p) => {
      const ss = [...d0.entries.values()].filter((b) => member(b.user_id)?.party === p && (b.status === 'fest' || b.status === 'vielleicht')).map((b) => STATUS_LABEL[b.status]);
      return `${partyName(p)}: ${ss.includes('Fest') ? 'Fest' : 'Vielleicht'}`;
    }).join(' · ');
    const label = c.from === c.to ? dShort(c.from) : `${dShort(c.from)} bis ${dShort(c.to)}`;
    return `<button class="row" data-day="${c.from}"><div class="ic" style="background:var(--warn-soft);color:var(--warn)">${ic('message-circle')}</div><div class="main"><div class="t">${label}</div><div class="d">${esc(txt)}</div></div><span class="pill warn">Absprache</span></button>`;
  };
  v.innerHTML = `
    <section>
      <button class="card hero tap" data-go="costs:stats">
        <div class="label">Kosten im ${MONTHS[now.getMonth()]}</div>
        <div class="value num">${eur(st.thisMonth, 0)}</div>
        <div class="hint">Ø pro Monat, ${avgLabel}: <b style="color:var(--text)">${eur(st.avgPerMonth, 0)}</b></div>
        <span class="chev">${ic('chevron-right')}</span>
      </button>
    </section>
    <section>
      ${sectionHead('Diese Woche', '<button class="linklike" data-go="cal:month">Kalender</button>')}
      <div class="card week">${week.map((d, i) => `<button data-day="${d.iso}" class="${d.iso === t ? 'today' : ''}" aria-label="${dLong(d.iso)}">
        <span class="wd">${WD[i]}</span><span class="dn ${holidayOn(d.iso) ? 'hol' : ''}">${parseDate(d.iso).getDate()}</span>${tagFor(d) || '<span class="none">–</span>'}</button>`).join('')}</div>
      ${wkHol.length ? `<div class="small muted" style="margin:6px 4px 0">${wkHol.map(([iso]) => `${parseDate(iso).getDate()}. ${MONTHS[parseDate(iso).getMonth()]}: ${holName(iso)}`).join(' · ')}</div>` : ''}
    </section>
    ${conflicts.length ? `<section>${sectionHead('Absprache nötig', '<button class="linklike" data-go="cal:talk">Alle</button>')}<div class="list">${conflicts.map(cflRow).join('')}</div></section>` : ''}
    <section>
      ${sectionHead('Termine und Fristen', '<button class="linklike" data-go="care:deadlines">Fristen</button>')}
      ${evs.length || dls.length ? `<div class="list">${evs.map(evRow).join('')}${dls.map(({ f, s }) => dlRow(f, s)).join('')}</div>`
        : `<button class="card tap emptycta" id="addev">${ic('calendar-plus')}<span>Termin anlegen, z. B. Kranen oder Arbeitseinsatz</span><span class="chev">${ic('chevron-right')}</span></button>`}
    </section>
    ${openDef.length ? `<section>${sectionHead('Mängel', '<button class="linklike" data-go="care:defects">Alle</button>')}
      <button class="card tap emptycta" data-go="care:defects">${ic('circle-alert')}<span>${openDef.length} offene${openDef.length === 1 ? 'r Mangel' : ' Mängel'}, zuletzt: ${esc(openDef[0].title)}</span><span class="chev">${ic('chevron-right')}</span></button></section>` : ''}
    <section>
      ${sectionHead('Zuletzt eingetragen', '<button class="linklike" data-go="costs:entries">Alle</button>')}
      ${expenseList(S.d.expenses.slice(0, 3))}
    </section>`;
  $('#addev', v)?.addEventListener('click', () => openNew('event'));
}

// ---------------------------------------------------------------------------
//  Kalender
// ---------------------------------------------------------------------------
function viewCalendar(v) {
  const t = today();
  const upcoming = conflictRanges(statusRange(t, isoDate(addDays(parseDate(t), 365)), S.d.bookings, S.d.members));
  v.innerHTML = segment('cal', [['month', 'Monat'], ['talk', `Absprachen${upcoming.length ? ` (${upcoming.length})` : ''}`]]) + '<div id="sub"></div>';
  bindSegment(v);
  const s = $('#sub', v);
  if (S.sub.cal === 'talk') return calTalk(s, upcoming);
  const [y, m] = S.calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
  const days = statusRange(isoDate(first), isoDate(last), S.d.bookings, S.d.members);
  const lead = (first.getDay() + 6) % 7;
  const evMonth = S.d.events.filter((e) => e.date.slice(0, 7) === S.calMonth);
  const evDays = new Map(evMonth.map((e) => [e.date, e]));
  const hol = [...holidays(y).entries()].filter(([d]) => d.slice(0, 7) === S.calMonth).sort();
  s.innerHTML = `
    <div class="mnav"><button id="prev" aria-label="Vormonat">${ic('chevron-left')}</button><span class="m">${MONTHS[m - 1]} ${y}</span><button id="next" aria-label="Nächster Monat">${ic('chevron-right')}</button></div>
    <div class="cal">${WD.map((w) => `<div class="wdh">${w}</div>`).join('')}${'<div></div>'.repeat(lead)}${days.map((d) => {
      const e = evDays.get(d.iso), h = holidayOn(d.iso);
      return `<button class="cday ${h ? 'hol' : ''} ${d.iso === t ? 'today' : ''} ${d.iso < t ? 'past' : ''}" data-day="${d.iso}" aria-label="${dLong(d.iso)}${h ? ', ' + esc(h.name) : ''}">
        <span class="top"><span class="n">${parseDate(d.iso).getDate()}</span>${e ? `<span class="evi">${ic(evIcon(e))}</span>` : h?.ch ? CH_FLAG : ''}</span><span class="ul"></span>${tagFor(d) || '<span></span>'}</button>`;
    }).join('')}</div>
    <div class="legend2">
      ${parties().map((p) => `<span><span class="stt ${partyCls(p.id)}">${esc(partyShort(p.id))}</span>${esc(p.name)}</span>`).join('')}
      <span><span class="stt both">+</span>gemeinsam</span><span><span class="stt conflict">!</span>Absprache</span><span><span class="stt free">frei</span>frei für euch</span>
    </div>
    ${hol.length ? `<section><h2>Feiertage im ${MONTHS[m - 1]}</h2><div class="card holist">${hol.map(([d, h]) => `${parseDate(d).getDate()}. ${MONTHS[m - 1]} · ${h.ch ? CH_FLAG + ' ' : ''}${esc(h.name)}`).join('<br>')}</div></section>` : ''}
    <section>${sectionHead(`Termine im ${MONTHS[m - 1]}`, '<button class="linklike" id="addev">+ Termin</button>')}
      <div class="list">${evMonth.length ? evMonth.map(evRow).join('') : '<div class="empty">Keine Termine</div>'}</div></section>
    <p class="small muted" style="margin:0 4px">Tippe auf einen Tag, um dich einzutragen. Mehrere Tage am Stück trägst du über <b>+</b> ein.</p>`;
  const shift = (n) => { const d = addMonths(first, n); S.calMonth = monthKey(d); render(); };
  $('#prev', s).onclick = () => shift(-1);
  $('#next', s).onclick = () => shift(1);
  $('#addev', s).onclick = () => openNew('event', { date: S.calMonth === t.slice(0, 7) ? t : `${S.calMonth}-01` });
  let x0 = null;
  s.addEventListener('touchstart', (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
  s.addEventListener('touchend', (ev) => { if (x0 === null) return; const dx = ev.changedTouches[0].clientX - x0; if (Math.abs(dx) > 70) shift(dx < 0 ? 1 : -1); x0 = null; });
}
function calTalk(s, ranges) {
  s.innerHTML = ranges.length ? `<p class="small muted" style="margin:0 4px 10px">An diesen Tagen möchten mehrere Parteien an Bord. Das ist nur ein Hinweis: sprecht euch ab, zum Beispiel über die Kommentare am Tag.</p>
    <div class="list">${ranges.map((c) => {
      const label = c.from === c.to ? dLong(c.from) : `${dShort(c.from)} bis ${dShort(c.to)}`;
      const names = [...c.days[0].entries.values()].filter((b) => b.status === 'fest' || b.status === 'vielleicht').map((b) => `${who(b.user_id)} (${STATUS_LABEL[b.status]})`).join(', ');
      const nc = S.d.comments.filter((x) => x.date >= c.from && x.date <= c.to).length;
      return `<button class="row" data-day="${c.from}"><div class="ic" style="background:var(--warn-soft);color:var(--warn)">${ic('message-circle')}</div><div class="main"><div class="t">${label}</div><div class="d wrap">${esc(names)}${nc ? ` · ${nc} Kommentar${nc === 1 ? '' : 'e'}` : ''}</div></div>${chev()}</button>`;
    }).join('')}</div>` : '<div class="card empty">Keine Überschneidungen in den nächsten zwölf Monaten.</div>';
}

// Ein Tag: Einträge, Kommentare, eigener Eintrag
function openDay(iso) {
  const st = dayStatus(iso, S.d.bookings, S.d.members);
  const h = holidayOn(iso);
  const [t1, t2] = stateLine(st);
  const mine = st.entries.get(myId());
  const comments = S.d.comments.filter((c) => c.date === iso);
  const evs = S.d.events.filter((e) => e.date === iso);
  const byParty = membersByParty();
  const kind = { fest: 'ok', vielleicht: 'warn', kann_nicht: 'grey' };
  openSheet(dLong(iso), `
    ${h ? `<div style="margin-bottom:12px"><span class="chip">${h.ch ? CH_FLAG : ic('calendar')}${esc(h.name)}</span></div>` : ''}
    <div class="banner ${st.state === 'conflict' ? 'warn' : ''}">${ic(st.state === 'conflict' ? 'message-circle' : st.state === 'shared' ? 'users' : 'sailboat')}<div><div class="t">${esc(t1)}</div>${t2 ? `<div class="d">${esc(t2)}</div>` : ''}</div></div>
    ${evs.length ? `<div class="list" style="margin-bottom:14px">${evs.map(evRow).join('')}</div>` : ''}
    <h4 class="flabel" style="margin:4px 2px 8px">Eingetragen</h4>
    <div class="list">${byParty.map((m) => {
      const e = st.entries.get(m.user_id);
      const label = e ? STATUS_LABEL[e.status] + (e.together && e.status !== 'kann_nicht' ? ', gemeinsam' : '') : 'Offen';
      return `<div class="row"><div class="ic ${partyCls(m.party)}">${esc(partyShort(m.party))}</div><div class="main"><div class="t">${esc(who(m.user_id))}${m.user_id === myId() ? ' <span class="small muted">(du)</span>' : ''}</div><div class="d wrap">${esc(partyName(m.party))}${e?.note ? ` · ${esc(e.note)}` : ''}</div></div><span class="pill ${e ? kind[e.status] : 'grey'}">${label}</span></div>`;
    }).join('')}</div>
    <h4 class="flabel" style="margin:18px 2px 8px">Kommentare zur Absprache</h4>
    <div class="list">${comments.map((c) => `<div class="comment"><div class="who">${esc(who(c.user_id))} · ${new Date(c.created_at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${c.user_id === myId() ? ` · <button class="linklike small" data-delc="${c.id}">löschen</button>` : ''}</div>${esc(c.text)}</div>`).join('')}
      <form id="cm" class="comment" style="display:flex;gap:8px;align-items:center"><input name="text" placeholder="z. B. Wir könnten auch nur Samstag nehmen" style="height:42px" required><button class="btn small" style="width:auto" type="submit" aria-label="Senden">${ic('send')}</button></form></div>
    <h4 class="flabel" style="margin:18px 2px 8px">Mein Eintrag</h4>
    ${mine && mine.date_from !== mine.date_to ? `<p class="small muted" style="margin:-2px 2px 10px">Bisher: ${STATUS_LABEL[mine.status]} vom ${dDate(mine.date_from)} bis ${dDate(mine.date_to)}. Was du hier speicherst, gilt nur für den gewählten Zeitraum.</p>` : ''}
    <form id="me">
      ${segHtml('st', [['fest', 'Fest'], ['vielleicht', 'Vielleicht'], ['kann_nicht', 'Kann nicht'], ['offen', 'Offen']], mine?.status || 'offen', 's4')}
      <label class="check" id="togl"><input type="checkbox" name="together" ${mine?.together ? 'checked' : ''}><span>Gemeinsam mit anderen Parteien</span></label>
      <div class="grid2"><label class="f"><span>Von</span><input name="from" type="date" value="${iso}" required></label><label class="f"><span>Bis</span><input name="to" type="date" value="${iso}" required></label></div>
      <label class="f"><span>Notiz (optional)</span><input name="note" value="${esc(mine?.note)}" placeholder="z. B. mit Übernachtung"></label>
      <div id="pv"></div>
      <div class="btns"><button class="btn" type="submit">Speichern</button></div>
    </form>`, (b) => {
    const form = $('#me', b);
    let status = mine?.status || 'offen';
    const upd = () => {
      $$('[data-st]', b).forEach((x) => x.classList.toggle('on', x.dataset.st === status));
      $('#togl', b).hidden = !(status === 'fest' || status === 'vielleicht');
      preview($('#pv', b), form.from.value, form.to.value, status, form.together.checked);
    };
    bindSeg(b, 'st', (s) => { status = s; upd(); });
    form.together.onchange = form.from.onchange = form.to.onchange = upd;
    form.from.addEventListener('change', () => { if (form.to.value < form.from.value) form.to.value = form.from.value; upd(); });
    upd();
    form.onsubmit = (ev) => { ev.preventDefault(); saveDays(form, form.from.value, form.to.value, status, form.together.checked, form.note.value); };
    $('#cm', b).onsubmit = (ev) => {
      ev.preventDefault();
      const text = ev.target.text.value.trim();
      if (!text) return;
      submitWith(ev.target, () => q(sb.from('day_comments').insert({ boat_id: S.boatId, date: iso, text })), true).then((ok) => ok && openDay(iso));
    };
    $$('[data-delc]', b).forEach((x) => (x.onclick = () => confirm('Kommentar löschen?') && submitWith(form, () => q(sb.from('day_comments').delete().eq('id', x.dataset.delc)), true).then(() => openDay(iso))));
  });
}
function preview(el, from, to, status, together) {
  if (!el) return;
  if (!from || !to || to < from) { el.innerHTML = ''; return; }
  if (status !== 'fest' && status !== 'vielleicht') { el.innerHTML = ''; return; }
  const sim = simulate(S.d.bookings, myId(), from, to, status, together);
  const days = statusRange(from, to, sim, S.d.members).filter((d) => d.state === 'conflict');
  if (!days.length) { el.innerHTML = ''; return; }
  const others = [...new Set(days.flatMap((d) => wishParties(d.entries, myParty())))];
  const who2 = others.map(partyName).join(', ').replace(/, ([^,]*)$/, ' und $1');
  const lst = days.slice(0, 4).map((d) => `${parseDate(d.iso).getDate()}. ${MSHORT[parseDate(d.iso).getMonth()]}`).join(', ') + (days.length > 4 ? ` und ${days.length - 4} weitere` : '');
  el.innerHTML = `<div class="note">${ic('message-circle')}<span>${esc(who2)} ${others.length === 1 ? 'hat' : 'haben'} an ${days.length === 1 ? 'diesem Tag' : 'diesen Tagen'} auch eingetragen: ${lst}. Dort wird eine Absprache angezeigt. Wollt ihr zusammen raus, „Gemeinsam mit anderen Parteien“ anhaken.</span></div>`;
}
async function saveDays(form, from, to, status, together, note) {
  if (!from || !to) return toast('Bitte Zeitraum wählen');
  if (to < from) return toast('Das Ende liegt vor dem Anfang');
  if (daysBetween(from, to) > 370) return toast('Höchstens ein Jahr auf einmal');
  const n = daysBetween(from, to) + 1;
  await submitWith(form, async () => {
    await q(sb.rpc('set_days', { p_boat: S.boatId, p_from: from, p_to: to, p_status: status, p_together: !!together && status !== 'kann_nicht', p_note: note || null }));
    toast(status === 'offen' ? (n === 1 ? 'Eintrag entfernt' : `${n} Tage freigegeben`) : `${n === 1 ? '1 Tag' : `${n} Tage`} eingetragen`);
  });
}

// ---------------------------------------------------------------------------
//  Neuer Eintrag (+): Ausgabe, Tage, Termin, Mangel
// ---------------------------------------------------------------------------
const NEW_KINDS = [['exp', 'Ausgabe'], ['days', 'Tage'], ['event', 'Termin'], ['defect', 'Mangel']];
function openNew(kind = 'exp', preset = {}) {
  const forms = { exp: expenseForm, days: daysForm, event: eventForm, defect: defectForm };
  const f = forms[kind](null, preset);
  openSheet('Neuer Eintrag', segHtml('kind', NEW_KINDS, kind, 's4') + f.html, (b) => {
    bindSeg(b, 'kind', (k) => k !== kind && openNew(k));
    f.bind(b);
  });
}

function daysForm(_, preset = {}) {
  const t = today();
  const R = { from: preset.from || null, to: preset.to || null, month: (preset.from || t).slice(0, 7), status: 'fest' };
  const quick = quickRanges();
  const html = `<form id="days">
    <div class="chips" style="flex-wrap:wrap">${quick.map((x, i) => `<button type="button" class="chip" data-q="${i}">${esc(x.label)}</button>`).join('')}</div>
    <div class="card" style="padding:10px 10px 8px"><div id="rc"></div></div>
    <div class="rsum" id="rsum"></div>
    <div id="pv"></div>
    <div style="margin-top:14px">${segHtml('st', [['fest', 'Fest'], ['vielleicht', 'Vielleicht'], ['kann_nicht', 'Kann nicht']], 'fest', 's3')}</div>
    <label class="check" id="togl"><input type="checkbox" name="together"><span>Gemeinsam mit anderen Parteien</span></label>
    <label class="f"><span>Notiz (optional)</span><input name="note" placeholder="z. B. Pfingsttörn, zwei Übernachtungen"></label>
    <div class="btns"><button class="btn" type="submit" id="save">Zeitraum wählen</button></div>
  </form>`;
  const bind = (b) => {
    const form = $('#days', b);
    const draw = () => {
      const [y, m] = R.month.split('-').map(Number);
      const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
      const lead = (first.getDay() + 6) % 7;
      const days = statusRange(isoDate(first), isoDate(last), S.d.bookings, S.d.members);
      $('#rc', b).innerHTML = `<div class="mnav" style="margin:0 0 6px"><button type="button" data-m="-1" aria-label="Vormonat">${ic('chevron-left')}</button><span class="m" style="font-size:17px">${MONTHS[m - 1]} ${y}</span><button type="button" data-m="1" aria-label="Nächster Monat">${ic('chevron-right')}</button></div>
        <div class="rcal">${WD.map((w) => `<div class="wdh">${w}</div>`).join('')}${'<div></div>'.repeat(lead)}${days.map((d) => {
          const inR = R.from && d.iso >= R.from && d.iso <= (R.to || R.from);
          const edge = d.iso === R.from || d.iso === R.to;
          const otherWish = wishParties(d.entries, myParty())[0];
          return `<button type="button" class="rday ${inR ? 'in' : ''} ${edge ? 'edge' : ''} ${holidayOn(d.iso) ? 'hol' : ''} ${d.iso < t ? 'past' : ''}" data-r="${d.iso}">${parseDate(d.iso).getDate()}${otherWish ? `<span class="mk ${partyCls(otherWish)}"></span>` : ''}</button>`;
        }).join('')}</div>`;
      $$('[data-m]', b).forEach((x) => (x.onclick = () => { R.month = monthKey(addMonths(parseDate(`${R.month}-01`), Number(x.dataset.m))); draw(); }));
      $$('[data-r]', b).forEach((x) => (x.onclick = () => {
        const d = x.dataset.r;
        if (!R.from || (R.from && R.to) || d < R.from) { R.from = d; R.to = null; } else R.to = d;
        $$('[data-q]', b).forEach((c) => c.classList.remove('on'));
        draw(); sum();
      }));
    };
    const sum = () => {
      const from = R.from, to = R.to || R.from;
      $$('[data-st]', b).forEach((x) => x.classList.toggle('on', x.dataset.st === R.status));
      $('#togl', b).hidden = R.status === 'kann_nicht';
      if (!from) { $('#rsum', b).innerHTML = '<span class="muted">Ersten und letzten Tag antippen oder oben eine Schnellwahl nutzen.</span>'; $('#save', b).textContent = 'Zeitraum wählen'; $('#pv', b).innerHTML = ''; return; }
      const n = daysBetween(from, to) + 1;
      const hs = statusRange(from, to, [], []).map((d) => [d.iso, holidayOn(d.iso)]).filter(([, h]) => h);
      $('#rsum', b).innerHTML = `<b>${from === to ? dShort(from) : `${dShort(from)} bis ${dShort(to)}`}</b> · ${n} ${n === 1 ? 'Tag' : 'Tage'}${hs.length ? ` <span class="muted">(${hs.map(([d, h]) => `${parseDate(d).getDate()}. ${MSHORT[parseDate(d).getMonth()]}: ${esc(h.name)}`).join(', ')})</span>` : ''}`;
      $('#save', b).textContent = `${n === 1 ? '1 Tag' : `${n} Tage`} eintragen`;
      preview($('#pv', b), from, to, R.status, form.together.checked);
    };
    $$('[data-q]', b).forEach((x) => (x.onclick = () => {
      const r = quick[Number(x.dataset.q)];
      R.from = r.from; R.to = r.to; R.month = r.from.slice(0, 7);
      $$('[data-q]', b).forEach((c) => c.classList.toggle('on', c === x));
      draw(); sum();
    }));
    bindSeg(b, 'st', (s) => { R.status = s; sum(); });
    form.together.onchange = sum;
    form.onsubmit = (ev) => {
      ev.preventDefault();
      if (!R.from) return toast('Bitte ersten und letzten Tag antippen');
      saveDays(form, R.from, R.to || R.from, R.status, form.together.checked, form.note.value);
    };
    draw(); sum();
  };
  return { html, bind };
}

// ---------------------------------------------------------------------------
//  Kosten
// ---------------------------------------------------------------------------
function viewCosts(v) {
  v.innerHTML = segment('costs', [['stats', 'Auswertung'], ['entries', 'Einträge'], ['regular', 'Regelmäßig']]) + '<div id="sub"></div>';
  bindSegment(v);
  ({ stats: costsStats, entries: costsEntries, regular: costsRegular })[S.sub.costs]($('#sub', v));
}
const monthRange = (a, b) => (monthKey(a) === monthKey(b) ? mName(monthKey(a)) : `${MONTHS[a.getMonth()]} ${a.getFullYear()} bis ${MONTHS[b.getMonth()]} ${b.getFullYear()}`);

function costsStats(v) {
  const all = stats('all');
  if (S.period !== 'all' && !all.options.includes(S.period)) S.period = all.options.length ? all.options[0] : 'all';
  const st = stats(S.period);
  const chips = [...st.options.map((n) => [n, `${n} Monate`]), ['all', 'Seit Kauf']];
  const bars = st.monthly.slice(-36);
  const max = Math.max(...bars.map((m) => m.sum), 1);
  v.innerHTML = `
    <section><div class="card hero">
      <div class="label">Durchschnitt pro Monat</div>
      <div class="value num">${eur(st.avgPerMonth, 0)}</div>
      <div class="chips" style="flex-wrap:wrap;margin-top:6px">${chips.map(([k, l]) => `<button class="chip ${String(S.period) === String(k) ? 'on' : ''}" data-per="${k}">${l}</button>`).join('')}</div>
      <div class="hint" style="margin-top:6px">${monthRange(st.periodStart, st.periodEnd)} · ${eur(st.periodTotal, 0)} gesamt</div>
      ${st.monthsOwned < 12 ? `<div class="hint">Das Boot ist seit ${st.monthsOwned} ${st.monthsOwned === 1 ? 'Monat' : 'Monaten'} erfasst, Durchschnitte über 12 Monate gibt es ab dem 12. Monat.</div>` : ''}
    </div></section>
    <section><h2>Kosten pro Monat</h2><div class="card" style="padding:0">
      <div class="bars" style="grid-template-columns:repeat(${bars.length},minmax(0,1fr))">${bars.map((m, i) => `<button class="b" data-bar="${i}" aria-label="${mName(m.month)}: ${eur(m.sum, 0)}"><i class="${m.sum ? '' : 'zero'}" style="height:${m.sum ? Math.max(3, Math.round((m.sum / max) * 128)) : 2}px"></i><span>${bars.length > 14 && i % 3 ? '' : MSHORT[Number(m.month.slice(5)) - 1]}</span></button>`).join('')}</div>
      <div class="barinfo" id="binfo">Tippe auf einen Balken.</div></div>
      <div class="small muted" style="margin:6px 4px 0">Jede Ausgabe zählt im Monat, in dem sie anfällt. Jahresbeiträge werden nicht verteilt.${st.monthly.length > 36 ? ' Gezeigt sind die letzten 36 Monate.' : ''}</div></section>
    <section><h2>Nach Kategorie</h2>${categoryList(st)}</section>
    <section><h2>Pro Kalenderjahr</h2><div class="list">${st.byYear.length ? st.byYear.map((y) => {
      const n = y.toMonth - y.fromMonth + 1;
      return `<div class="row"><div class="ic">${ic('calendar-days')}</div><div class="main"><div class="t">${y.year}</div><div class="d">${n === 12 ? 'ganzes Jahr' : `${MONTHS[y.fromMonth]} bis ${MONTHS[y.toMonth]}`} · Ø ${eur(y.sum / n, 0)} pro Monat</div></div><div class="amt num">${eur(y.sum, 0)}</div></div>`;
    }).join('') : '<div class="empty">Noch keine Kosten erfasst.</div>'}</div>
      <div class="small muted" style="margin:6px 4px 0">Der Kaufpreis ist nicht eingerechnet. Nach einem Verkauf zeigt die App hier zusätzlich die Gesamtbilanz.</div></section>
    ${st.balance ? `<section><h2>Gesamtbilanz nach Verkauf</h2><div class="list">
      <div class="row"><div class="main"><div class="t">Kaufpreis</div></div><div class="amt num">${eur(st.balance.purchase, 0)}</div></div>
      <div class="row"><div class="main"><div class="t">Verkaufserlös</div></div><div class="amt num pos">− ${eur(st.balance.sale, 0)}</div></div>
      <div class="row"><div class="main"><div class="t">Alle Kosten</div><div class="d">${st.monthsOwned} Monate</div></div><div class="amt num">${eur(st.balance.costs, 0)}</div></div>
      <div class="row total"><div class="ic">${ic('sigma')}</div><div class="main"><div class="t">Das Boot hat gekostet</div><div class="d">${eur(st.balance.perMonth, 0)} pro Monat Besitz</div></div><div class="amt num">${eur(st.balance.net, 0)}</div></div></div></section>` : ''}`;
  $$('[data-per]', v).forEach((x) => (x.onclick = () => { S.period = x.dataset.per === 'all' ? 'all' : Number(x.dataset.per); try { localStorage.setItem('period', S.period); } catch { /* egal */ } render(); }));
  $$('[data-bar]', v).forEach((x) => (x.onclick = () => {
    $$('[data-bar]', v).forEach((y) => y.classList.toggle('sel', y === x));
    const m = bars[Number(x.dataset.bar)];
    const top = st.items.filter((i) => monthKey(i.date) === m.month).sort((a, c) => c.amount - a.amount).slice(0, 3).map((i) => `${esc(catById(i.category_id)?.name || '–')} ${eur(i.amount, 0)}`);
    $('#binfo', v).innerHTML = `<b>${mName(m.month)}: ${eur(m.sum, 0)}</b>${top.length ? ` · ${top.join(', ')}` : ''}`;
  }));
}
function categoryList(st) {
  if (!st.byCategory.length) return '<div class="list"><div class="empty">Keine Kosten im Zeitraum.</div></div>';
  const max = st.byCategory[0].sum, total = st.periodTotal || 1;
  return `<div class="list">${st.byCategory.map((r) => `<div class="row"><div class="ic">${ic(r.icon)}</div>
    <div class="main"><div class="t">${esc(r.name)}</div><div class="catbar"><i style="width:${(r.sum / max) * 100}%"></i></div></div>
    <div class="amt num">${eur(r.sum, 0)}<div class="d">${fmt((r.sum / total) * 100)} %</div></div></div>`).join('')}</div>`;
}
function expenseList(items) {
  if (!items.length) return '<div class="list"><div class="empty">Noch nichts eingetragen. Tippe unten auf <b>+</b>.</div></div>';
  return `<div class="list">${items.map((e) => {
    const c = catById(e.category_id) || { name: '–', icon: 'tag' };
    const bits = [dDate(e.date), e.comment ? esc(e.comment) : '', esc(who(e.created_by))].filter(Boolean);
    return `<button class="row" data-exp="${e.id}"><div class="ic">${ic(c.icon)}</div><div class="main"><div class="t">${esc(c.name)}${e.receipt_path ? ic(isPdf(e.receipt_path) ? 'file-text' : 'paperclip', 'inl') : ''}</div><div class="d">${bits.join(' · ')}</div></div><div class="amt num">${eur(e.amount)}</div></button>`;
  }).join('')}</div>`;
}
function costsEntries(v) {
  const cats = activeCats().filter((c) => S.d.expenses.some((e) => e.category_id === c.id));
  if (S.filter !== 'all' && !cats.find((c) => c.id === S.filter)) S.filter = 'all';
  const items = S.d.expenses.filter((e) => S.filter === 'all' || e.category_id === S.filter);
  const sum = items.reduce((a, e) => a + Number(e.amount), 0);
  v.innerHTML = `
    <div class="chips"><button class="chip ${S.filter === 'all' ? 'on' : ''}" data-f="all">Alle</button>${cats.map((c) => `<button class="chip ${S.filter === c.id ? 'on' : ''}" data-f="${c.id}">${esc(c.name)}</button>`).join('')}</div>
    <div class="small muted" style="margin:0 4px 8px">${items.length} ${items.length === 1 ? 'Ausgabe' : 'Ausgaben'} · ${eur(sum)}. Regelmäßige Zahlungen stehen unter „Regelmäßig“.</div>
    ${expenseList(items)}
    <div class="btns"><button class="btn secondary" id="add">+ Ausgabe</button></div>`;
  $$('[data-f]', v).forEach((x) => (x.onclick = () => { S.filter = x.dataset.f; render(); }));
  $('#add', v).onclick = () => openNew('exp');
}
function costsRegular(v) {
  const t = today();
  const ended = (k) => k.end_date && k.end_date < t;
  const running = S.d.contracts.filter((k) => !ended(k) && k.start_date <= t);
  const upcoming = S.d.contracts.filter((k) => !ended(k) && k.start_date > t);
  const old = S.d.contracts.filter(ended);
  const paid = (k) => contractPayments(k, boat().sale_date ? parseDate(boat().sale_date) : parseDate(t), parseDate(boat().purchase_date));
  const row = (k) => {
    const p = paid(k), nxt = contractPayments({ ...k }, addMonths(parseDate(t), 25)).find((x) => isoDate(x.date) > t);
    const d = ended(k) ? `bis ${dDate(k.end_date)} · ${p.length} Zahlungen` : nxt ? `${INTERVALS[k.interval_months]} · nächste am ${dDate(isoDate(nxt.date))}` : INTERVALS[k.interval_months];
    return `<button class="row" data-k="${k.id}"><div class="ic">${ic(catById(k.category_id)?.icon || 'repeat')}</div><div class="main"><div class="t">${esc(k.name)}</div><div class="d">${d}</div></div><div class="amt num">${eur(k.amount)}<div class="d">${fmt(p.length)}× bisher</div></div></button>`;
  };
  const perYear = running.reduce((a, k) => a + (Number(k.amount) * 12) / Number(k.interval_months), 0);
  v.innerHTML = `
    <p class="small muted" style="margin:4px 4px 12px">Für Posten mit festem Preis: einmal mit Betrag, Turnus und Zahltermin anlegen, danach zählen die Zahlungen automatisch im jeweiligen Monat. Ändert sich der Preis, den Eintrag antippen und „Betrag ändert sich ab …“ wählen.</p>
    <section>${sectionHead('Laufend', running.length ? `<span class="small muted num">${eur(perYear, 0)} pro Jahr</span>` : '')}
      <div class="list">${running.length ? running.map(row).join('') : '<div class="empty">z. B. Versicherung, Liegeplatz Sommer, Winterlager</div>'}</div>
      <div class="btns"><button class="btn secondary" id="addk">+ Regelmäßige Kosten</button></div></section>
    ${upcoming.length ? `<section><h2>Ab später</h2><div class="list">${upcoming.map(row).join('')}</div></section>` : ''}
    ${old.length ? `<section><h2>Frühere Beträge</h2><div class="list">${old.map(row).join('')}</div></section>` : ''}`;
  $('#addk', v).onclick = () => openContract();
  $$('[data-k]', v).forEach((x) => (x.onclick = () => openContract(S.d.contracts.find((k) => k.id === x.dataset.k))));
}

// Ausgabe
function receiptField(path) {
  const cur = path ? (isPdf(path)
    ? `<div class="th pdf"><button type="button" class="pdfchip" id="rcopen">${ic('file-text')}PDF-Beleg öffnen</button><button type="button" class="x" id="rcx" aria-label="Beleg entfernen">${ic('x')}</button></div>`
    : `<div class="th"><img data-path="${esc(path)}" alt="Beleg" id="rcopen"><button type="button" class="x" id="rcx" aria-label="Beleg entfernen">${ic('x')}</button></div>`) : '';
  return `<div class="f"><span class="flabel">Beleg (optional)</span>
    <div class="thumbs" id="rc">${cur}</div>
    <label class="filebtn">${ic('paperclip')} Foto oder PDF hinzufügen<input type="file" name="receipt" accept="image/*,application/pdf,.pdf"></label><div class="calc" id="rcname" style="margin-top:6px"></div></div>`;
}
function expenseForm(e, preset = {}) {
  const cats = activeCats();
  if (e && !cats.find((c) => c.id === e.category_id)) { const c = catById(e.category_id); if (c) cats.push(c); }
  const sel = e?.category_id ?? preset.category_id ?? cats[0]?.id;
  const html = `<form id="exp">
    <label class="f"><span>Kategorie</span><select name="cat">${cats.map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <div class="grid2">
      <label class="f"><span>Betrag (€)</span><input name="amount" inputmode="decimal" value="${numIn(e?.amount ?? preset.amount)}" required></label>
      <label class="f"><span>Datum</span><input name="date" type="date" value="${e?.date ?? preset.date ?? today()}" required></label>
    </div>
    <label class="f"><span>Worum ging’s? (optional)</span><input name="comment" value="${esc(e?.comment ?? preset.comment)}" placeholder="z. B. Kranen ins Wasser"></label>
    ${receiptField(e?.receipt_path)}
    <div class="btns"><button class="btn" type="submit">Speichern</button>${e ? '<button type="button" class="btn danger" id="del">Ausgabe löschen</button>' : ''}</div>
    ${e ? `<p class="small muted" style="text-align:center">Eingetragen von ${esc(who(e.created_by))}</p>` : `<div style="text-align:center;margin-top:14px"><button type="button" class="linklike" id="toreg">Stattdessen regelmäßige Kosten anlegen</button><div class="small muted" style="margin-top:4px">für feste Preise wie Versicherung oder Liegeplatz</div></div>`}
  </form>`;
  const bind = (b) => {
    const form = $('#exp', b);
    let removeReceipt = false;
    $('#rcx', b)?.addEventListener('click', () => { removeReceipt = true; $('#rc', b).innerHTML = ''; });
    $('#rcopen', b)?.addEventListener('click', () => openFile(e.receipt_path));
    form.receipt.onchange = () => { const f = form.receipt.files[0]; $('#rcname', b).textContent = f ? (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name) ? `PDF: ${f.name}` : 'Foto ausgewählt') : ''; };
    $('#toreg', b)?.addEventListener('click', () => openContract(null, { category_id: form.cat.value, amount: parseNum(form.amount.value) }));
    form.onsubmit = (ev) => {
      ev.preventDefault();
      submitWith(form, async () => {
        const amount = parseNum(form.amount.value);
        checkAmount(amount);
        const row = { category_id: form.cat.value, amount, date: form.date.value, comment: form.comment.value.trim() || null };
        const file = form.receipt.files[0];
        if (file) { row.receipt_path = await uploadFile(file); removeReceipt = !!e?.receipt_path; }
        else if (removeReceipt) row.receipt_path = null;
        if (e) await q(sb.from('expenses').update(row).eq('id', e.id));
        else await q(sb.from('expenses').insert({ ...row, boat_id: S.boatId }));
        if (removeReceipt && e?.receipt_path) await removeFiles([e.receipt_path]);
        preset.after?.();
        toast('Gespeichert');
      });
    };
    $('#del', b)?.addEventListener('click', () => {
      if (!confirm('Ausgabe wirklich löschen?')) return;
      submitWith(form, async () => { await q(sb.from('expenses').delete().eq('id', e.id)); await removeFiles([e.receipt_path]); toast('Gelöscht'); });
    });
  };
  return { html, bind };
}
function openExpense(e, preset = {}) {
  const f = expenseForm(e, preset);
  openSheet(e ? 'Ausgabe bearbeiten' : 'Ausgabe erfassen', f.html, f.bind);
}

// Regelmäßige Kosten
function openContract(k, preset = {}) {
  const cats = activeCats();
  const defCat = k?.category_id ?? preset.category_id ?? catByName('Versicherung')?.id ?? cats[0]?.id;
  const running = k && (!k.end_date || k.end_date >= today());
  openSheet(k ? 'Regelmäßige Kosten' : 'Neue regelmäßige Kosten', `<form id="con">
    <label class="f"><span>Bezeichnung</span><input name="name" value="${esc(k?.name ?? (preset.category_id ? catById(preset.category_id)?.name : ''))}" placeholder="z. B. Liegeplatz Hafen Kembs" required></label>
    <label class="f"><span>Kategorie</span><select name="cat">${cats.map((c) => `<option value="${c.id}" ${c.id === defCat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <div class="grid2">
      <label class="f"><span>Betrag je Zahlung (€)</span><input name="amount" inputmode="decimal" value="${numIn(k?.amount ?? preset.amount)}" required></label>
      <label class="f"><span>Turnus</span><select name="int">${Object.entries(INTERVALS).map(([m, l]) => `<option value="${m}" ${Number(m) === (k?.interval_months ?? 12) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <div class="grid2">
      <label class="f"><span>Erste Zahlung am</span><input name="start" type="date" value="${k?.start_date ?? today()}" required></label>
      <label class="f"><span>Endet (optional)</span><input name="end" type="date" value="${k?.end_date ?? ''}"></label>
    </div>
    <small class="help" style="margin:-6px 2px 12px">Jede Zahlung zählt im Monat ihres Termins, nicht verteilt aufs Jahr.</small>
    <div class="btns"><button class="btn" type="submit">Speichern</button>
      ${running ? '<button type="button" class="btn secondary" id="change">Betrag ändert sich ab …</button>' : ''}
      ${k ? '<button type="button" class="btn danger" id="del">Löschen</button>' : ''}</div>
    ${k ? '<p class="small muted">„Löschen“ entfernt auch alle bisherigen Zahlungen aus der Auswertung. Läuft der Vertrag nur aus, stattdessen ein Enddatum eintragen.</p>' : ''}
  </form>`, (b) => {
    const form = $('#con', b);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const amount = parseNum(form.amount.value);
      if (amount === null || Number.isNaN(amount) || amount <= 0) return toast('Bitte einen Betrag größer als 0 eingeben');
      if (form.end.value && form.end.value < form.start.value) return toast('Das Ende liegt vor der ersten Zahlung');
      const row = { name: form.name.value.trim(), category_id: form.cat.value, amount, interval_months: Number(form.int.value), start_date: form.start.value, end_date: form.end.value || null };
      submitWith(form, () => (k ? q(sb.from('contracts').update(row).eq('id', k.id)) : q(sb.from('contracts').insert({ ...row, boat_id: S.boatId }))));
    };
    $('#change', b)?.addEventListener('click', () => openContractChange(k));
    $('#del', b)?.addEventListener('click', () => confirm('Wirklich löschen?') && submitWith(form, () => q(sb.from('contracts').delete().eq('id', k.id))));
  });
}
function openContractChange(k) {
  openSheet('Neuer Betrag', `<form id="chg">
    <p class="small muted" style="margin-top:0">„${esc(k.name)}“: bisher ${eur(k.amount)} ${INTERVALS[k.interval_months]}. Die alten Zahlungen bleiben in der Auswertung.</p>
    <div class="grid2">
      <label class="f"><span>Neuer Betrag (€)</span><input name="amount" inputmode="decimal" required></label>
      <label class="f"><span>Turnus</span><select name="int">${Object.entries(INTERVALS).map(([m, l]) => `<option value="${m}" ${Number(m) === k.interval_months ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <label class="f"><span>Erste Zahlung mit neuem Betrag am</span><input name="start" type="date" value="${today()}" required></label>
    <div class="btns"><button class="btn" type="submit">Übernehmen</button></div>
  </form>`, (b) => {
    const form = $('#chg', b);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const amount = parseNum(form.amount.value);
      if (amount === null || Number.isNaN(amount) || amount <= 0) return toast('Bitte einen Betrag größer als 0 eingeben');
      if (form.start.value <= k.start_date) return toast('Das Datum muss nach der ersten Zahlung liegen');
      const dayBefore = isoDate(addDays(parseDate(form.start.value), -1));
      submitWith(form, async () => {
        await q(sb.from('contracts').update({ end_date: dayBefore }).eq('id', k.id));
        await q(sb.from('contracts').insert({ boat_id: S.boatId, category_id: k.category_id, name: k.name, amount, interval_months: Number(form.int.value), start_date: form.start.value, end_date: k.end_date }));
        toast('Neuer Betrag gilt ab ' + dDate(form.start.value));
      });
    };
  });
}

// ---------------------------------------------------------------------------
//  Termine
// ---------------------------------------------------------------------------
function eventForm(e, preset = {}) {
  const type = e?.type || preset.type || 'kranen';
  const html = `<form id="evf">
    <div class="f"><span class="flabel">Art</span><div class="chips" style="flex-wrap:wrap">${Object.entries(EV_TYPES).map(([k, [l, i]]) => `<button type="button" class="chip ${k === type ? 'on' : ''}" data-ty="${k}">${ic(i)}${l}</button>`).join('')}</div></div>
    <label class="f"><span>Titel</span><input name="title" value="${esc(e?.title ?? EV_TYPES[type][0])}" required></label>
    <div class="grid2">
      <label class="f"><span>Datum</span><input name="date" type="date" value="${e?.date ?? preset.date ?? today()}" required></label>
      <label class="f"><span>Uhrzeit (optional)</span><input name="time" type="time" value="${esc(e?.time)}"></label>
    </div>
    <label class="f"><span>Notiz (optional)</span><textarea name="note" placeholder="z. B. was erledigt werden soll, wer was mitbringt">${esc(e?.note)}</textarea></label>
    <div class="btns"><button class="btn" type="submit">Speichern</button></div>
    <p class="small muted" style="margin:10px 2px 0">Ein Termin sperrt keine Tage. Alle sehen ihn im Kalender und sagen zu oder ab.</p>
  </form>`;
  const bind = (b) => {
    const form = $('#evf', b);
    let ty = type;
    $$('[data-ty]', b).forEach((x) => (x.onclick = () => {
      const oldDefault = Object.values(EV_TYPES).some(([l]) => l === form.title.value.trim()) || !form.title.value.trim();
      ty = x.dataset.ty;
      $$('[data-ty]', b).forEach((y) => y.classList.toggle('on', y === x));
      if (oldDefault) form.title.value = EV_TYPES[ty][0];
    }));
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const row = { type: ty, title: form.title.value.trim(), date: form.date.value, time: form.time.value || null, note: form.note.value.trim() || null };
      submitWith(form, async () => {
        if (e) await q(sb.from('events').update(row).eq('id', e.id));
        else {
          const ne = await q(sb.from('events').insert({ ...row, boat_id: S.boatId }).select('*').single());
          if (ne?.id) await q(sb.from('event_responses').upsert({ event_id: ne.id, boat_id: S.boatId, user_id: myId(), answer: 'ja', updated_at: new Date().toISOString() }));
        }
        toast('Gespeichert');
      });
    };
  };
  return { html, bind };
}
function openEvent(e) {
  if (!e) return;
  const rs = S.d.responses.filter((r) => r.event_id === e.id);
  const mine = rs.find((r) => r.user_id === myId());
  const past = e.date < today();
  const byParty = membersByParty();
  const catFor = { kranen: 'Kranen', transport: 'Transport', werft: 'Reparatur' }[e.type];
  openSheet(EV_TYPES[e.type]?.[0] || 'Termin', `
    <div class="card evhead" style="margin-bottom:14px"><div class="big">${ic(evIcon(e))}</div><div><div class="t">${esc(e.title)}</div><div class="d">${dLong(e.date)}${e.time ? ` · ${esc(e.time)} Uhr` : ''}</div></div></div>
    ${e.note ? `<p style="margin:0 4px 14px;white-space:pre-wrap;color:var(--text-2)">${esc(e.note)}</p>` : ''}
    <h4 class="flabel" style="margin:4px 2px 8px">Wer kommt?</h4>
    <div class="list">${byParty.map((m) => { const r = rs.find((x) => x.user_id === m.user_id); const [l, k] = r ? ANSWERS[r.answer] : ['Noch offen', 'grey'];
      return `<div class="row"><div class="ic ${partyCls(m.party)}">${esc(partyShort(m.party))}</div><div class="main"><div class="t">${esc(who(m.user_id))}</div><div class="d">${esc(partyName(m.party))}</div></div><span class="pill ${k}">${l}</span></div>`; }).join('')}</div>
    <h4 class="flabel" style="margin:18px 2px 8px">Meine Antwort</h4>
    ${segHtml('ans', [['ja', past ? 'War da' : 'Komme'], ['vielleicht', 'Vielleicht'], ['nein', past ? 'War nicht da' : 'Komme nicht']], mine?.answer, 's3')}
    <div class="btns">
      ${past ? '' : `<button class="btn secondary" id="ics">${ic('calendar-plus')}In den Kalender</button>`}
      <button class="btn secondary" id="cost">${ic('receipt')}Kosten zu diesem Termin erfassen</button>
      <button class="btn secondary" id="edit">${ic('pencil')}Bearbeiten</button>
      <button class="btn danger" id="del">Termin löschen</button>
    </div>`, (b) => {
    bindSeg(b, 'ans', async (a) => {
      try {
        await q(sb.from('event_responses').upsert({ event_id: e.id, boat_id: S.boatId, user_id: myId(), answer: a, updated_at: new Date().toISOString() }));
        await refresh(); openEvent(S.d.events.find((x) => x.id === e.id));
      } catch (err) { fail(err); }
    });
    $('#ics', b)?.addEventListener('click', () => eventIcs(e));
    $('#cost', b).onclick = () => openExpense(null, { date: e.date, comment: e.title, category_id: catFor ? catByName(catFor)?.id : undefined });
    $('#edit', b).onclick = () => { const f = eventForm(e); openSheet('Termin bearbeiten', f.html, f.bind); };
    $('#del', b).onclick = () => confirm('Termin für alle löschen?') && submitWith(b, () => q(sb.from('events').delete().eq('id', e.id)));
  });
}
function downloadIcs(name, lines) {
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bootsapp//DE', 'CALSCALE:GREGORIAN', ...lines, 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `${name.replace(/[^\wäöüÄÖÜß-]+/g, '_')}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const icsTxt = (s) => String(s || '').replace(/[\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
const icsDay = (iso) => iso.replace(/-/g, '');
const icsStamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
function eventIcs(e) {
  const d = icsDay(e.date);
  let when;
  if (e.time) {
    const [h, m] = e.time.split(':').map(Number);
    const end = new Date(2000, 0, 1, h + 2, m);
    when = [`DTSTART:${d}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`, `DTEND:${d}T${String(end.getHours()).padStart(2, '0')}${String(end.getMinutes()).padStart(2, '0')}00`];
  } else when = [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${icsDay(isoDate(addDays(parseDate(e.date), 1)))}`];
  downloadIcs(e.title, ['BEGIN:VEVENT', `UID:${e.id}@bootsapp`, `DTSTAMP:${icsStamp()}`, ...when, `SUMMARY:${icsTxt(`${e.title} (${boat().name})`)}`, `DESCRIPTION:${icsTxt(e.note)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTxt(e.title)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT']);
}

// ---------------------------------------------------------------------------
//  Pflege: Mängel und Fristen
// ---------------------------------------------------------------------------
function viewCare(v) {
  const open = S.d.defects.filter((d) => !d.done_at);
  v.innerHTML = segment('care', [['defects', `Mängel${open.length ? ` (${open.length})` : ''}`], ['deadlines', 'Fristen']]) + '<div id="sub"></div>';
  bindSegment(v);
  (S.sub.care === 'deadlines' ? careDeadlines : careDefects)($('#sub', v));
}
const photosOf = (d) => S.d.dphotos.filter((p) => p.defect_id === d.id);
function defectRow(d) {
  const ph = photosOf(d);
  const desc = d.done_at ? `erledigt am ${dDate(d.done_at)}${d.done_by ? ` von ${esc(who(d.done_by))}` : ''}` : `gemeldet von ${esc(who(d.created_by))} · ${dDate(d.created_at.slice(0, 10))}`;
  return `<button class="row" data-def="${d.id}"><div class="ic">${ph.length ? `<img data-path="${esc(ph[0].path)}" alt="" style="width:36px;height:36px;border-radius:10px;object-fit:cover">` : ic(d.done_at ? 'check' : 'wrench')}</div><div class="main"><div class="t">${esc(d.title)}</div><div class="d">${desc}${ph.length > 1 ? ` · ${ph.length} Fotos` : ''}</div></div>${chev()}</button>`;
}
function careDefects(v) {
  const open = S.d.defects.filter((d) => !d.done_at);
  const done = S.d.defects.filter((d) => d.done_at).sort((a, b) => (a.done_at < b.done_at ? 1 : -1));
  v.innerHTML = `
    <section style="margin-top:4px"><h2>Offen</h2><div class="list">${open.length ? open.map(defectRow).join('') : '<div class="empty">Keine offenen Mängel.</div>'}</div>
      <div class="btns"><button class="btn secondary" id="add">${ic('plus')}Mangel melden</button></div></section>
    ${done.length ? `<section><h2>Erledigt</h2><div class="list">${done.slice(0, S.showAllDone ? 999 : 5).map(defectRow).join('')}</div>
      ${done.length > 5 && !S.showAllDone ? `<div class="btns"><button class="btn secondary small" id="more">Alle ${done.length} anzeigen</button></div>` : ''}</section>` : ''}`;
  $('#add', v).onclick = () => openNew('defect');
  $('#more', v)?.addEventListener('click', () => { S.showAllDone = true; render(); });
}
function defectForm(d) {
  const ph = d ? photosOf(d) : [];
  const html = `<form id="def">
    <label class="f"><span>Was ist los?</span><input name="title" value="${esc(d?.title)}" placeholder="z. B. Toilette undicht" required></label>
    <label class="f"><span>Details (optional)</span><textarea name="note" placeholder="Wo genau, seit wann, was schon versucht wurde">${esc(d?.note)}</textarea></label>
    <div class="f"><span class="flabel">Fotos</span>
      <div class="thumbs" id="ph">${ph.map((p) => `<div class="th"><img data-path="${esc(p.path)}" alt="" data-view="${esc(p.path)}"><button type="button" class="x" data-rm="${p.id}" aria-label="Foto entfernen">${ic('x')}</button></div>`).join('')}</div>
      <label class="filebtn">${ic('camera')} Foto aufnehmen oder auswählen<input type="file" name="photos" accept="image/*" multiple></label><div class="calc" id="phn" style="margin-top:6px"></div></div>
    <div class="btns">
      ${d && !d.done_at ? `<button type="button" class="btn" id="done">${ic('check')}Erledigt</button>` : ''}
      <button class="btn ${d && !d.done_at ? 'secondary' : ''}" type="submit">Speichern</button>
      ${d?.done_at ? `<button type="button" class="btn secondary" id="reopen">${ic('undo-2')}Wieder öffnen</button>` : ''}
      ${d ? '<button type="button" class="btn danger" id="del">Löschen</button>' : ''}
    </div>
    ${d ? `<p class="small muted" style="text-align:center">Gemeldet von ${esc(who(d.created_by))} am ${dDate(d.created_at.slice(0, 10))}</p>` : ''}
  </form>`;
  const bind = (b) => {
    const form = $('#def', b);
    const rm = new Set();
    $$('[data-rm]', b).forEach((x) => (x.onclick = () => { rm.add(x.dataset.rm); x.parentElement.remove(); }));
    $$('[data-view]', b).forEach((x) => (x.onclick = () => viewPhoto(x.dataset.view)));
    form.photos.onchange = () => { const n = form.photos.files.length; $('#phn', b).textContent = n ? `${n} ${n === 1 ? 'Foto' : 'Fotos'} ausgewählt` : ''; };
    form.onsubmit = (ev) => {
      ev.preventDefault();
      submitWith(form, async () => {
        const row = { title: form.title.value.trim(), note: form.note.value.trim() || null };
        let id = d?.id;
        if (d) await q(sb.from('defects').update(row).eq('id', id));
        else id = (await q(sb.from('defects').insert({ ...row, boat_id: S.boatId }).select('*').single())).id;
        let n = 0;
        for (const f of form.photos.files) {
          toast(`Foto ${++n} von ${form.photos.files.length} wird hochgeladen …`, 30000);
          const path = await uploadFile(f);
          await q(sb.from('defect_photos').insert({ defect_id: id, boat_id: S.boatId, path }));
        }
        const gone = ph.filter((p) => rm.has(p.id));
        if (gone.length) { await q(sb.from('defect_photos').delete().in('id', gone.map((p) => p.id))); await removeFiles(gone.map((p) => p.path)); }
        toast('Gespeichert');
      });
    };
    $('#done', b)?.addEventListener('click', () => defectDone(d));
    $('#reopen', b)?.addEventListener('click', () => submitWith(form, () => q(sb.from('defects').update({ done_at: null, done_by: null }).eq('id', d.id))));
    $('#del', b)?.addEventListener('click', () => {
      if (!confirm('Mangel mit allen Fotos löschen?')) return;
      submitWith(form, async () => { await q(sb.from('defects').delete().eq('id', d.id)); await removeFiles(ph.map((p) => p.path)); });
    });
  };
  return { html, bind };
}
function openDefect(d) { if (!d) return; const f = defectForm(d); openSheet(d.done_at ? 'Erledigter Mangel' : 'Mangel', f.html, f.bind); }
function doneSheet(title, { catId, comment, onDone }) {
  const cats = activeCats();
  openSheet(title, `<form id="dn">
    <label class="f"><span>Erledigt am</span><input name="date" type="date" value="${today()}" required></label>
    <div class="grid2">
      <label class="f"><span>Kosten (optional, €)</span><input name="amount" inputmode="decimal" placeholder="z. B. 85"></label>
      <label class="f"><span>Kategorie</span><select name="cat">${cats.map((c) => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    </div>
    ${receiptField(null)}
    <div class="calc" id="nx"></div>
    <div class="btns"><button class="btn" type="submit">Fertig</button></div>
  </form>`, (b) => {
    const form = $('#dn', b);
    form.receipt.onchange = () => { $('#rcname', b).textContent = form.receipt.files[0] ? 'Beleg ausgewählt' : ''; };
    onDone.preview?.(form, $('#nx', b));
    form.onsubmit = (ev) => {
      ev.preventDefault();
      submitWith(form, async () => {
        const amount = parseNum(form.amount.value);
        if (amount !== null) checkAmount(amount);
        await onDone.save(form.date.value);
        if (amount !== null) {
          const receipt_path = form.receipt.files[0] ? await uploadFile(form.receipt.files[0]) : null;
          await q(sb.from('expenses').insert({ boat_id: S.boatId, category_id: form.cat.value, date: form.date.value, amount, comment: comment, receipt_path }));
        }
        toast(amount !== null ? 'Erledigt, Ausgabe gespeichert' : 'Erledigt');
      });
    };
  });
}
function defectDone(d) {
  doneSheet(`${d.title}: erledigt`, { catId: catByName('Reparatur')?.id, comment: d.title,
    onDone: { save: (date) => q(sb.from('defects').update({ done_at: date, done_by: myId() }).eq('id', d.id)) } });
}

const DL_PRESETS = [
  { icon: 'flame', title: 'Gasanlage prüfen', months: 24, cat: 'Prüfungen' },
  { icon: 'fire-extinguisher', title: 'Feuerlöscher prüfen', months: 24, cat: 'Prüfungen' },
  { icon: 'life-buoy', title: 'Rettungswesten warten', months: 24, cat: 'Wartung' },
  { icon: 'circle-alert', title: 'Seenotsignale laufen ab', months: null, cat: 'Bootsausrüstung', hint: 'Ablaufdatum steht auf den Signalen.' },
  { icon: 'shield', title: 'Versicherung kündbar bis', months: 12, cat: null, hint: 'Letzten Tag der Kündigungsfrist eintragen.' },
  { icon: 'snowflake', title: 'Winterlager anmelden', months: 12, cat: null },
  { icon: 'bell', title: '', months: null, cat: null },
];
function dlRow(f, s = deadlineStatus(f)) {
  const when = s.days === 0 ? 'heute' : s.days === 1 ? 'morgen' : s.days < 0 ? `seit ${-s.days} Tagen` : s.days <= 60 ? `in ${s.days} Tagen` : '';
  const pill = f.done_at ? '<span class="pill grey">Erledigt</span>' : s.level === 'overdue' ? '<span class="pill lv-over">Überfällig</span>' : s.level === 'soon' ? '<span class="pill warn">Bald</span>' : chev();
  return `<button class="row" data-dl="${f.id}"><div class="ic">${ic(f.icon)}</div><div class="main"><div class="t">${esc(f.title)}</div><div class="d">${f.done_at ? `erledigt am ${dDate(f.done_at)}` : `fällig ${dDate(f.due_date)}${when ? ` · ${when}` : ''}`}${f.repeat_months ? ` · ${INTERVALS[f.repeat_months] || `alle ${f.repeat_months} Monate`}` : ''}</div></div>${pill}</button>`;
}
function careDeadlines(v) {
  const open = S.d.deadlines.filter((f) => !f.done_at).sort((a, b) => (a.due_date < b.due_date ? -1 : 1));
  const done = S.d.deadlines.filter((f) => f.done_at).sort((a, b) => (a.done_at < b.done_at ? 1 : -1)).slice(0, 8);
  const canBadge = 'setAppBadge' in navigator && 'Notification' in window && Notification.permission === 'default';
  v.innerHTML = `
    <section style="margin-top:4px"><h2>Anstehend</h2><div class="list">${open.length ? open.map((f) => dlRow(f)).join('') : '<div class="empty">Noch keine Fristen, z. B. Gasprüfung oder Feuerlöscher.</div>'}</div>
      <div class="btns"><button class="btn secondary" id="add">${ic('plus')}Frist anlegen</button></div></section>
    <p class="small muted" style="margin:0 4px">Fällige Fristen erscheinen in der Übersicht. Für eine Erinnerung auf dem iPhone die Frist öffnen und „In den Kalender“ wählen. Mit „Erledigt“ erfasst du gleich die Kosten, wiederkehrende Fristen rücken automatisch weiter.</p>
    ${canBadge ? '<div class="btns"><button class="btn secondary" id="badge">Zähler am App-Symbol einschalten</button></div>' : ''}
    ${done.length ? `<section><h2>Zuletzt erledigt</h2><div class="list">${done.map((f) => dlRow(f)).join('')}</div></section>` : ''}`;
  $('#add', v).onclick = () => openDeadline();
  $('#badge', v)?.addEventListener('click', async () => { await Notification.requestPermission(); updateBadge(); render(); });
}
function openDeadline(f) {
  if (!f) {
    openSheet('Neue Frist', `<div class="choose">${DL_PRESETS.map((p, i) => `<button data-p="${i}"><span class="i">${ic(p.icon)}</span>${p.title ? esc(p.title.replace(' bis', '')) : 'Eigene'}</button>`).join('')}</div>`, (b) => {
      $$('[data-p]', b).forEach((x) => (x.onclick = () => deadlineForm(null, DL_PRESETS[Number(x.dataset.p)])));
    });
    return;
  }
  deadlineForm(f);
}
function deadlineForm(f, p = {}) {
  const cats = activeCats();
  const catId = f ? f.category_id : (p.cat ? catByName(p.cat)?.id : null);
  openSheet(f ? f.title : (p.title || 'Eigene Frist'), `<form id="dlf">
    <div class="f"><span class="flabel">Symbol</span><div class="iconpick" role="radiogroup">${DL_ICONS.map((k) => `<label title="${k}"><input type="radio" name="icon" value="${k}" ${k === (f?.icon ?? p.icon ?? 'bell') ? 'checked' : ''}>${ic(k)}</label>`).join('')}</div></div>
    <label class="f"><span>Was?</span><input name="title" value="${esc(f?.title ?? p.title ?? '')}" placeholder="z. B. Antifouling erneuern" required></label>
    ${p.hint ? `<p class="small muted" style="margin:-4px 2px 12px">${esc(p.hint)}</p>` : ''}
    <div class="grid2">
      <label class="f"><span>Fällig am</span><input name="date" type="date" value="${f?.due_date ?? ''}" required></label>
      <label class="f"><span>Wiederholen</span><select name="rm"><option value="">nicht</option>${[[12, 'jährlich'], [24, 'alle 2 Jahre'], [36, 'alle 3 Jahre'], [60, 'alle 5 Jahre'], [6, 'halbjährlich']].map(([m, l]) => `<option value="${m}" ${Number(f?.repeat_months ?? p.months) === m ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <label class="f"><span>Kategorie für die Kosten (optional)</span><select name="cat"><option value="">–</option>${cats.map((c) => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="f"><span>Notiz (optional)</span><input name="note" value="${esc(f?.note)}"></label>
    <div class="btns">
      ${f && !f.done_at ? `<button type="button" class="btn" id="done">${ic('check')}Erledigt</button>` : ''}
      <button class="btn ${f && !f.done_at ? 'secondary' : ''}" type="submit">Speichern</button>
      ${f && !f.done_at ? `<button type="button" class="btn secondary" id="cal">${ic('calendar-plus')}In den Kalender</button>` : ''}
      ${f ? '<button type="button" class="btn danger" id="del">Löschen</button>' : ''}
    </div>
  </form>`, (b) => {
    const form = $('#dlf', b);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const row = { icon: form.icon.value || 'bell', title: form.title.value.trim(), due_date: form.date.value, repeat_months: form.rm.value ? Number(form.rm.value) : null, category_id: form.cat.value || null, note: form.note.value.trim() || null };
      submitWith(form, () => (f ? q(sb.from('deadlines').update(row).eq('id', f.id)) : q(sb.from('deadlines').insert({ ...row, boat_id: S.boatId }))));
    };
    $('#done', b)?.addEventListener('click', () => deadlineDone(f));
    $('#cal', b)?.addEventListener('click', () => downloadIcs(f.title, ['BEGIN:VEVENT', `UID:${f.id}@bootsapp`, `DTSTAMP:${icsStamp()}`, `DTSTART;VALUE=DATE:${icsDay(f.due_date)}`, `DTEND;VALUE=DATE:${icsDay(isoDate(addDays(parseDate(f.due_date), 1)))}`,
      `SUMMARY:${icsTxt(`${f.title} (${boat().name})`)}`, `DESCRIPTION:${icsTxt(f.note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTxt(f.title)}`, 'TRIGGER:-P14D', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTxt(f.title)}`, 'TRIGGER:-PT0M', 'END:VALARM', 'END:VEVENT']));
    $('#del', b)?.addEventListener('click', () => confirm('Frist löschen?') && submitWith(form, () => q(sb.from('deadlines').delete().eq('id', f.id))));
  });
}
function deadlineDone(f) {
  doneSheet(`${f.title}: erledigt`, { catId: f.category_id, comment: f.title, onDone: {
    preview: (form, el) => { const upd = () => { const n = nextDue(f, form.date.value || today()); el.textContent = n ? `Nächste Frist: ${dDate(n)}` : 'Wird nicht wiederholt.'; }; form.date.oninput = upd; upd(); },
    save: async (date) => {
      await q(sb.from('deadlines').update({ done_at: date }).eq('id', f.id));
      const n = nextDue(f, date);
      if (n) await q(sb.from('deadlines').insert({ boat_id: S.boatId, title: f.title, icon: f.icon, due_date: n, repeat_months: f.repeat_months, category_id: f.category_id, note: f.note }));
    },
  } });
}
function updateBadge() {
  if (!('setAppBadge' in navigator) || !S.boatId) return;
  try {
    const n = S.d.deadlines.filter((f) => !f.done_at && deadlineStatus(f).level !== 'ok').length
      + S.d.events.filter((e) => e.date >= today() && !S.d.responses.some((r) => r.event_id === e.id && r.user_id === myId())).length;
    (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  } catch { /* nicht unterstützt */ }
}

// ---------------------------------------------------------------------------
//  Einstellungen und Steckbrief
// ---------------------------------------------------------------------------
const m2 = (x, u) => (x === null || x === undefined ? '–' : `${fmt(x, u === 'kg' ? 0 : 2)} ${u}`);
function viewSettings(v) {
  const b = boat(), mine = me();
  const isCreator = b.created_by === myId();
  v.innerHTML = `
    <section style="margin-top:4px"><button class="card tap" id="editboat" style="display:flex;gap:14px;align-items:center">
      <div class="ic" style="width:52px;height:52px;border-radius:14px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;flex:none">${ic('sailboat')}</div>
      <div style="flex:1;min-width:0"><div style="font:650 24px/1.2 var(--display)">${esc(b.name)}</div><div class="small muted">in der Gemeinschaft seit ${dDate(b.purchase_date)}</div></div>
      <span style="color:var(--muted);display:grid">${ic('chevron-right')}</span></button></section>
    <section><h2>Maße</h2><button class="tiles" id="editdims" style="border:0;background:none;padding:0;width:100%;font:inherit;color:inherit;text-align:left">
      <div class="tile"><div class="k">Länge</div><div class="v num">${m2(b.length_m, 'm')}</div></div>
      <div class="tile"><div class="k">Breite</div><div class="v num">${m2(b.width_m, 'm')}</div></div>
      <div class="tile"><div class="k">Tiefgang</div><div class="v num">${m2(b.draft_m, 'm')}</div></div>
      <div class="tile"><div class="k">Gewicht</div><div class="v num">${m2(b.weight_kg, 'kg')}</div></div></button></section>
    <section><h2>Kauf und Verkauf</h2><div class="list">
      <button class="row" id="editbuy"><div class="ic">${ic('calendar-days')}</div><div class="main"><div class="t">Kauf am ${dDate(b.purchase_date)}</div><div class="d">${eur(b.purchase_price, 0)} · nicht in den Durchschnitten enthalten</div></div>${chev()}</button>
      <button class="row" id="editsale"><div class="ic">${ic('sailboat')}</div><div class="main"><div class="t">Verkauf</div><div class="d">${b.sale_date ? `${dDate(b.sale_date)} für ${eur(b.sale_price, 0)}` : 'noch nicht verkauft'}</div></div>${chev()}</button>
    </div></section>
    <section><h2>Nutzer und Parteien</h2><div class="list">
      ${parties().map((p) => `<button class="row" data-party="${p.id}"><div class="ic ${partyCls(p.id)}">${esc(partyShort(p.id))}</div><div class="main"><div class="t">${esc(p.name)}</div><div class="d wrap">${membersOf(p.id).map((m) => esc(who(m.user_id)) + (m.user_id === myId() ? ' (du)' : '')).join(', ') || 'noch niemand'}</div></div>${chev()}</button>`).join('')}
      <button class="row" id="addparty"><div class="ic">${ic('plus')}</div><div class="main"><div class="t" style="color:var(--accent)">Partei anlegen</div></div></button>
      <button class="row" id="editme"><div class="ic">${ic('user')}</div><div class="main"><div class="t">Mein Name und meine Partei</div><div class="d">${esc(mine?.display_name || '–')} · ${esc(partyName(mine?.party))}</div></div>${chev()}</button>
    </div>
    <div class="card" style="margin-top:10px" id="inv">${inviteBox(b)}</div></section>
    <section><h2>Kosten</h2><div class="list">
      <button class="row" data-go="costs:regular"><div class="ic">${ic('repeat')}</div><div class="main"><div class="t">Regelmäßige Kosten</div><div class="d">Versicherung, Liegeplatz, Winterlager</div></div>${chev()}</button>
    </div></section>
    <section><h2>Kategorien</h2><div class="list">
      ${[...S.d.categories].sort((a, c) => a.archived - c.archived || a.sort - c.sort).map((k) => `<button class="row" data-cat="${k.id}"><div class="ic">${ic(k.icon)}</div><div class="main"><div class="t">${esc(k.name)}${k.archived ? ' <span class="small muted">· ausgeblendet</span>' : ''}</div></div>${chev()}</button>`).join('')}
    </div><div class="btns"><button class="btn secondary" id="addcat">+ Eigene Kategorie</button></div></section>
    <section><h2>Darstellung</h2><div class="themes">${THEMES.map(([id, label, cols]) => `<button data-theme-set="${id}" class="${currentTheme() === id ? 'on' : ''}"><span class="sw">${cols.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${label}</button>`).join('')}</div></section>
    <section><h2>Datensicherung</h2><div class="list">
      <button class="row" id="zip"><div class="ic">${ic('download')}</div><div class="main"><div class="t">Komplette Sicherung (ZIP)</div><div class="d wrap">Alle Daten, Belege (Fotos und PDFs) und Mängel-Fotos. Am besten alle paar Monate.</div></div></button>
      <button class="row" id="csv"><div class="ic">${ic('file-spreadsheet')}</div><div class="main"><div class="t">Ausgaben als Tabelle (CSV)</div><div class="d">Für Excel oder Numbers</div></div></button>
      <button class="row" id="json"><div class="ic">${ic('database')}</div><div class="main"><div class="t">Nur Daten (JSON)</div><div class="d">Klein und schnell, ohne Dateien</div></div></button>
    </div></section>
    <section><h2>Konto</h2><div class="list">
      <button class="row" data-page="boats"><div class="ic">${ic('anchor')}</div><div class="main"><div class="t">Boote</div><div class="d">Wechseln, weiteres Boot, beitreten</div></div>${chev()}</button>
      <button class="row" id="logout"><div class="ic">${ic('log-out')}</div><div class="main"><div class="t">Abmelden</div><div class="d">${esc(S.session.user.email)}</div></div></button>
    </div>
    ${isCreator ? '<div class="btns"><button class="btn danger" id="delboat">Boot komplett löschen</button></div>' : '<div class="btns"><button class="btn danger" id="leave">Boot verlassen</button></div>'}</section>`;
  $('#editboat', v).onclick = $('#editbuy', v).onclick = $('#editdims', v).onclick = openBoatEdit;
  $('#editsale', v).onclick = openSale;
  $$('[data-party]', v).forEach((x) => (x.onclick = () => openParty(partyById(x.dataset.party))));
  $('#addparty', v).onclick = () => openParty();
  $('#editme', v).onclick = openMe;
  const rebind = () => { $('#inv', v).innerHTML = inviteBox(boat()); bindInviteBox($('#inv', v), boat(), rebind); };
  bindInviteBox($('#inv', v), b, rebind);
  $('#addcat', v).onclick = () => openCategory();
  $$('[data-cat]', v).forEach((x) => (x.onclick = () => openCategory(catById(x.dataset.cat))));
  $$('[data-theme-set]', v).forEach((x) => (x.onclick = () => { setTheme(x.dataset.themeSet); render(); }));
  $('#csv', v).onclick = exportCsv;
  $('#json', v).onclick = exportJson;
  $('#zip', v).onclick = (ev) => exportZip(ev.currentTarget);
  $('#logout', v).onclick = async () => { if (confirm('Abmelden?')) await sb.auth.signOut(); };
  $('#leave', v)?.addEventListener('click', leaveBoat);
  $('#delboat', v)?.addEventListener('click', deleteBoat);
}
function openBoatEdit() {
  const b = boat();
  openSheet('Steckbrief', `<form id="bt">
    <label class="f"><span>Name</span><input name="name" value="${esc(b.name)}" required></label>
    <div class="grid2">
      <label class="f"><span>Kauf- oder Startdatum</span><input name="date" type="date" value="${b.purchase_date}" required></label>
      <label class="f"><span>Kaufpreis / Schätzwert (€)</span><input name="price" inputmode="decimal" value="${numIn(b.purchase_price)}"></label>
    </div>
    <div class="grid2">
      <label class="f"><span>Länge (m)</span><input name="len" inputmode="decimal" value="${numIn(b.length_m)}"></label>
      <label class="f"><span>Breite (m)</span><input name="wid" inputmode="decimal" value="${numIn(b.width_m)}"></label>
    </div>
    <div class="grid2">
      <label class="f"><span>Tiefgang (m)</span><input name="dra" inputmode="decimal" value="${numIn(b.draft_m)}"></label>
      <label class="f"><span>Gewicht (kg)</span><input name="wei" inputmode="decimal" value="${numIn(b.weight_kg)}"></label>
    </div>
    <small class="help" style="margin:-6px 2px 12px">Ausgaben vor dem Kauf- oder Startdatum zählen nicht in die Auswertung.</small>
    <div class="btns"><button class="btn" type="submit">Speichern</button></div>
  </form>`, (x) => {
    const form = $('#bt', x);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const n = ['price', 'len', 'wid', 'dra', 'wei'].map((k) => parseNum(form[k].value));
      if (n.some((y) => Number.isNaN(y) || (y !== null && y < 0))) return toast('Bitte die Zahlen prüfen');
      submitWith(form, () => q(sb.from('boats').update({ name: form.name.value.trim(), purchase_date: form.date.value, purchase_price: n[0] ?? 0, length_m: n[1], width_m: n[2], draft_m: n[3], weight_kg: n[4] }).eq('id', b.id)));
    };
  });
}
function openSale() {
  const b = boat();
  openSheet('Verkauf', `<form id="sl">
    <p class="small muted" style="margin-top:0">Erst beim Verkauf eintragen. Danach rechnet die App bis zum Verkaufsdatum und zeigt die Gesamtbilanz: Kaufpreis minus Erlös plus alle Kosten.</p>
    <div class="grid2">
      <label class="f"><span>Verkaufsdatum</span><input name="date" type="date" value="${b.sale_date ?? ''}"></label>
      <label class="f"><span>Erlös (€)</span><input name="price" inputmode="decimal" value="${numIn(b.sale_price)}"></label>
    </div>
    <div class="btns"><button class="btn" type="submit">Speichern</button>${b.sale_date ? '<button type="button" class="btn danger" id="undo">Verkauf zurücknehmen</button>' : ''}</div>
  </form>`, (x) => {
    const form = $('#sl', x);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const p = parseNum(form.price.value);
      if (Number.isNaN(p)) return toast('Bitte den Erlös prüfen');
      if ((p === null) !== !form.date.value) return toast('Bitte Datum und Erlös angeben');
      if (form.date.value && form.date.value < b.purchase_date) return toast('Der Verkauf liegt vor dem Kauf');
      submitWith(form, () => q(sb.from('boats').update({ sale_date: form.date.value || null, sale_price: p }).eq('id', b.id)));
    };
    $('#undo', x)?.addEventListener('click', () => submitWith(form, () => q(sb.from('boats').update({ sale_date: null, sale_price: null }).eq('id', b.id))));
  });
}
function openParty(p) {
  const n = p ? membersOf(p.id).length : 0;
  openSheet(p ? 'Partei' : 'Neue Partei', `<form id="pt">
    <label class="f"><span>Name</span><input name="name" value="${esc(p?.name)}" placeholder="z. B. Familie Weber" required></label>
    <div class="f"><span class="flabel">Farbe im Kalender</span><div class="iconpick colorpick">${Array.from({ length: PARTY_COLORS }, (_, c) => `<label><input type="radio" name="color" value="${c}" ${c === (p ? p.color % PARTY_COLORS : nextPartyColor()) ? 'checked' : ''}><span class="sw p${c}"></span></label>`).join('')}</div></div>
    ${p ? `<p class="small muted">${n ? `Mitglieder: ${membersOf(p.id).map((m) => esc(who(m.user_id))).join(', ')}. Wer zu welcher Partei gehört, legt jede Person unter „Mein Name und meine Partei“ selbst fest.` : 'Noch niemand gehört zu dieser Partei.'}</p>` : '<p class="small muted">Danach kann jede Person unter „Mein Name und meine Partei“ in die neue Partei wechseln. Neue Mitglieder wählen sie beim Beitreten.</p>'}
    <div class="btns"><button class="btn" type="submit">Speichern</button>${p ? '<button type="button" class="btn danger" id="del">Partei löschen</button>' : ''}</div>
  </form>`, (x) => {
    const form = $('#pt', x);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const name = form.name.value.trim();
      if (parties().some((o) => o.id !== p?.id && o.name.trim().toLowerCase() === name.toLowerCase())) return toast('Diese Partei gibt es schon');
      const row = { name, color: Number(form.color.value) };
      const sort = Math.max(0, ...parties().map((o) => o.sort)) + 10;
      submitWith(form, () => (p ? q(sb.from('parties').update(row).eq('id', p.id)) : q(sb.from('parties').insert({ ...row, sort, boat_id: S.boatId }))));
    };
    $('#del', x)?.addEventListener('click', () => {
      if (n) return toast('Es gehören noch Personen dazu. Sie müssen zuerst die Partei wechseln.', 4000);
      if (confirm(`Partei „${p.name}“ löschen?`)) submitWith(form, () => q(sb.from('parties').delete().eq('id', p.id)));
    });
  });
}
function openMe() {
  const mine = me();
  let party = mine?.party || parties()[0]?.id;
  openSheet('Mein Name und meine Partei', `<form id="mf">
    <label class="f"><span>Name in der App</span><input name="name" value="${esc(mine?.display_name)}" required></label>
    <div class="f"><span class="flabel">Partei</span><div class="chips wrapchips">${parties().map((p) => `<button type="button" class="chip ${p.id === party ? 'on' : ''}" data-mp="${p.id}">${esc(p.name)}</button>`).join('')}</div></div>
    <p class="small muted">Deine Kalendereinträge bleiben erhalten und zählen danach für die neue Partei.</p>
    <div class="btns"><button class="btn" type="submit">Speichern</button></div>
  </form>`, (x) => {
    const form = $('#mf', x);
    $$('[data-mp]', x).forEach((y) => (y.onclick = () => { party = y.dataset.mp; $$('[data-mp]', x).forEach((z) => z.classList.toggle('on', z === y)); }));
    form.onsubmit = (ev) => { ev.preventDefault(); submitWith(form, () => q(sb.from('boat_members').update({ display_name: form.name.value.trim(), party_id: party }).eq('boat_id', S.boatId).eq('user_id', myId()))); };
  });
}
function openCategory(k) {
  openSheet(k ? 'Kategorie bearbeiten' : 'Neue Kategorie', `<form id="cat">
    <div class="f"><span class="flabel">Symbol</span><div class="iconpick" role="radiogroup">${CAT_ICONS.map((i) => `<label title="${i}"><input type="radio" name="icon" value="${i}" ${i === (k?.icon || 'tag') ? 'checked' : ''}>${ic(i)}</label>`).join('')}</div></div>
    <label class="f"><span>Name</span><input name="name" value="${esc(k?.name)}" placeholder="z. B. Hafengebühren, Antifouling" required></label>
    ${k ? `<label class="check"><input type="checkbox" name="arch" ${k.archived ? 'checked' : ''}><span>Ausblenden (bleibt in der Auswertung)</span></label>` : ''}
    <div class="btns"><button class="btn" type="submit">Speichern</button>${k ? '<button type="button" class="btn danger" id="del">Löschen</button>' : ''}</div>
  </form>`, (b) => {
    const form = $('#cat', b);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const row = { name: form.name.value.trim(), icon: form.icon.value || 'tag' };
      if (k) row.archived = form.arch.checked;
      submitWith(form, () => (k ? q(sb.from('categories').update(row).eq('id', k.id)) : q(sb.from('categories').insert({ ...row, boat_id: S.boatId, sort: 200 }))));
    };
    $('#del', b)?.addEventListener('click', () => {
      const used = S.d.expenses.some((e) => e.category_id === k.id) || S.d.contracts.some((c) => c.category_id === k.id);
      if (used) return toast('Wird noch verwendet – stattdessen „Ausblenden“ nutzen.', 3500);
      if (confirm('Kategorie löschen?')) submitWith(form, () => q(sb.from('categories').delete().eq('id', k.id)));
    });
  });
}
async function leaveBoat() {
  if (!confirm(`„${boat().name}“ wirklich verlassen? Deine Kalendereinträge bleiben für die anderen sichtbar.`)) return;
  try {
    await q(sb.from('boat_members').delete().eq('boat_id', S.boatId).eq('user_id', myId()));
    localStorage.removeItem('boatId'); S.boatId = null; S.page = null; S.tab = 'home';
    await refresh();
  } catch (e) { fail(e); }
}
async function deleteBoat() {
  const b = boat();
  const typed = prompt(`Wirklich ALLES zu „${b.name}“ löschen, auch für alle anderen? Vorher eine Sicherung machen. Zum Bestätigen den Namen eintippen:`);
  if (typed === null) return;
  if (typed.trim() !== b.name) return toast('Name stimmt nicht – nichts gelöscht.');
  try {
    await removeFiles([...S.d.dphotos.map((p) => p.path), ...S.d.expenses.map((e) => e.receipt_path)]);
    await q(sb.from('boats').delete().eq('id', b.id));
    localStorage.removeItem('boatId'); S.boatId = null; S.tab = 'home'; S.page = null;
    await refresh();
  } catch (e) { fail(e); }
}
function viewBoats(v) {
  v.innerHTML = `
    <section style="margin-top:4px"><div class="list">${S.boats.map((x) => `<button class="row" data-boat="${x.id}">
      <div class="ic">${ic('sailboat')}</div><div class="main"><div class="t">${esc(x.name)}</div><div class="d">seit ${dDate(x.purchase_date)}${x.sale_date ? ` · verkauft ${dDate(x.sale_date)}` : ''}</div></div>
      <div class="amt">${ic(x.id === S.boatId ? 'check' : 'chevron-right', 'chev-i')}</div></button>`).join('')}</div></section>
    <div class="btns"><button class="btn secondary" id="nb">+ Weiteres Boot anlegen</button><button class="btn secondary" id="jb">Mit Einladungscode beitreten</button></div>`;
  $$('[data-boat]', v).forEach((x) => (x.onclick = async () => { S.boatId = x.dataset.boat; localStorage.setItem('boatId', S.boatId); S.page = null; S.tab = 'home'; await refresh(); }));
  $('#nb', v).onclick = () => { S.wiz = { step: 'boat' }; S.page = null; render(); };
  $('#jb', v).onclick = openJoin;
}

// ---------------------------------------------------------------------------
//  Export und Sicherung
// ---------------------------------------------------------------------------
async function saveFile(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const file = new File([blob], name, { type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const slug = (s = boat().name) => String(s).replace(/[^\wäöüÄÖÜß-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
function csvText() {
  const cell = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const n = (v) => (v === null || v === undefined ? '' : Number(v).toFixed(2).replace('.', ','));
  const rows = [['Datum', 'Kategorie', 'Betrag €', 'Kommentar', 'Art', 'Beleg', 'Eingetragen von']];
  const st = stats('all');
  for (const i of [...st.items].reverse()) {
    const c = catById(i.category_id);
    if (i.src === 'exp') rows.push([i.iso, c?.name, n(i.amount), i.ref.comment, 'Einzelausgabe', i.ref.receipt_path ? i.ref.receipt_path.split('/').pop() : '', who(i.ref.created_by)]);
    else rows.push([i.iso, c?.name, n(i.amount), i.ref.name, `regelmäßig, ${INTERVALS[i.ref.interval_months]}`, '', '']);
  }
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}
function exportCsv() { saveFile(`Bootskosten_${slug()}_${today()}.csv`, csvText(), 'text/csv'); }
function exportJson() { saveFile(`Boot_${slug()}_${today()}.json`, JSON.stringify({ exportiert: new Date().toISOString(), version: 1, boot: boat(), ...S.d }, null, 2), 'application/json'); }
const JSZIP_URL = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
function loadJsZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = JSZIP_URL; sc.onload = () => res(window.JSZip); sc.onerror = () => rej(new Error('ZIP-Funktion konnte nicht geladen werden'));
    document.head.appendChild(sc);
  });
}
async function exportZip(btn) {
  if (btn) btn.disabled = true;
  try {
    toast('Sicherung wird erstellt …', 60000);
    const JSZip = await loadJsZip();
    const zip = new JSZip();
    zip.file('daten.json', JSON.stringify({ exportiert: new Date().toISOString(), version: 1, boot: boat(), ...S.d }, null, 2));
    zip.file('ausgaben.csv', csvText());
    const files = [];
    for (const e of S.d.expenses) if (e.receipt_path) files.push([e.receipt_path, `belege/${e.date}_${slug(catById(e.category_id)?.name || 'Beleg')}_${e.receipt_path.split('/').pop()}`]);
    for (const p of S.d.dphotos) { const d = S.d.defects.find((x) => x.id === p.defect_id); files.push([p.path, `maengel/${slug(d?.title || 'Mangel')}_${p.path.split('/').pop()}`]); }
    let ok = 0;
    for (let i = 0; i < files.length; i += 50) {
      const part = files.slice(i, i + 50);
      const urls = await q(sb.storage.from(BUCKET).createSignedUrls(part.map(([p]) => p), 600));
      for (const u of urls) {
        if (!u.signedUrl) continue;
        toast(`Dateien werden gesichert … ${ok + 1} von ${files.length}`, 60000);
        const r = await fetch(u.signedUrl);
        if (!r.ok) continue;
        zip.file(part.find(([p]) => p === u.path)[1], await r.blob());
        ok += 1;
      }
    }
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    toast(`Sicherung fertig: ${ok} ${ok === 1 ? 'Datei' : 'Dateien'}`, 2500);
    await saveFile(`Boot_${slug()}_Sicherung_${today()}.zip`, blob, 'application/zip');
  } catch (e) { fail(e); } finally { if (btn) btn.disabled = false; }
}

// ---------------------------------------------------------------------------
//  Start
// ---------------------------------------------------------------------------
async function start() {
  if (!sb) return renderNotConfigured();
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  sb.auth.onAuthStateChange((event, session) => {
    const changed = (S.session?.user?.id || null) !== (session?.user?.id || null);
    S.session = session;
    if (changed) setTimeout(() => { S.boats = []; S.d = EMPTY(); S.tab = 'home'; S.page = null; S.wiz = null; closeSheet(); session ? refresh() : render(); }, 0);
  });
  if (S.session) await refresh(); else render();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.session && !S.wiz && !$('#sheet-root').innerHTML) refresh();
  });
}
start().catch(fail);
