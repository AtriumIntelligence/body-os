// GitHub is the only database. Files are read and written with the Contents API.
// Every change is a small operation kept in a queue on this device until GitHub confirms it,
// then replayed on the newest copy of the file, so edits made elsewhere are never overwritten.
const REPO = 'AtriumIntelligence/life-projects', BRANCH = 'main', DIR = 'projects/02-gym-and-nutrition/data/';
const FILES = {
  food: 'food-log-archive.csv', lifts: 'lifts.csv', cardio: 'cardio.csv', markers: 'daily-markers.csv', cfg: 'app-config.json'
};
const n0 = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0 };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('bodyos.' + k)) ?? d } catch { return d } },
  set(k, v) { localStorage.setItem('bodyos.' + k, JSON.stringify(v)) },
  del(k) { localStorage.removeItem('bodyos.' + k) }
};

// ---- CSV that leaves untouched lines exactly as they were
function parseCsv(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n', recs = [];
  let cells = [], cell = '', quoted = false, start = 0;
  const end = i => { cells.push(cell); const raw = text.slice(start, i); if (raw !== '') recs.push({ raw, cells }); cells = []; cell = '' };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += ch }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { cells.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { end(i); if (ch === '\r' && text[i + 1] === '\n') i++; start = i + 1 }
    else cell += ch;
  }
  if (start < text.length) end(text.length);
  const head = recs.shift() || { raw: '', cells: [] };
  return { eol, head: head.cells, headRaw: head.raw, rows: recs };
}
const quote = v => { v = String(v ?? ''); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
const writeCsv = t => [t.headRaw ?? t.head.map(quote).join(','), ...t.rows.map(r => r.raw ?? r.cells.map(quote).join(','))].join(t.eol) + t.eol;
const rowObj = (t, r) => Object.fromEntries(t.head.map((h, i) => [h, r.cells[i] ?? '']));
function setCells(t, r, obj) {
  for (const k in obj) if (!t.head.includes(k)) { t.head.push(k); t.headRaw = null }
  t.head.forEach((h, i) => { r.cells[i] = h in obj ? String(obj[h] ?? '') : r.cells[i] ?? '' }); r.raw = null;
}
const same = (t, r, obj) => { const o = rowObj(t, r); return Object.keys(obj).every(k => String(o[k] ?? '') === String(obj[k] ?? '')) };
function insert(t, obj) {
  const d = t.head.indexOf('Date'); let at = t.rows.length;
  while (at > 0 && (t.rows[at - 1].cells[d] || '') > obj.Date) at--;
  const r = { cells: [] }; setCells(t, r, obj); t.rows.splice(at, 0, r); return r;
}
function renumber(t, date, ex) {
  let i = 0; for (const r of t.rows) { const o = rowObj(t, r); if (o.Date === date && o.Exercise === ex && o.Set !== String(++i)) setCells(t, r, { Set: i }) }
}

// ---- operations
function apply(parsed, op) {
  if (op.f === 'cfg') { parsed[op.key] = op.val; return }
  if (op.t === 'add') for (const o of op.rows) { insert(parsed, op.f === 'lifts' ? { ...o, Set: 0 } : o); if (op.f === 'lifts') renumber(parsed, o.Date, o.Exercise) }
  if (op.t === 'del') for (const o of op.rows) {
    for (let i = parsed.rows.length - 1; i >= 0; i--) if (same(parsed, parsed.rows[i], o)) { parsed.rows.splice(i, 1); break }
    if (op.f === 'lifts') renumber(parsed, o.Date, o.Exercise);
  }
  if (op.t === 'mark') {
    const r = parsed.rows.find(r => rowObj(parsed, r).Date === op.date) || insert(parsed, { Date: op.date }), o = rowObj(parsed, r), s = { ...op.set };
    for (const k in op.inc || {}) s[k] = Math.max(0, n0(o[k]) + op.inc[k]);
    if (op.sup) { const l = new Set((o.Supplements || '').split(';').filter(Boolean)); for (const k in op.sup) { l.delete(k); l.delete('-' + k); l.add(op.sup[k] ? k : '-' + k) } s.Supplements = [...l].join(';') }
    setCells(parsed, r, s);
  }
}
const parse = (f, text) => f === 'cfg' ? JSON.parse(text || '{}') : parseCsv(text);
const print = (f, p) => f === 'cfg' ? JSON.stringify(p, null, 2) + '\n' : writeCsv(p);

// ---- GitHub
const b64 = s => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o) };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
class ApiError extends Error { constructor(status, msg) { super(msg || 'GitHub ' + status); this.status = status } }
async function api(path, opt = {}) {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch('https://api.github.com/repos/' + REPO + path, { ...opt, signal: c.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + store.get('token'), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...opt.headers } });
    if (!r.ok) { let m; try { m = (await r.json()).message } catch { } throw new ApiError(r.status, m) }
    return await r.json();
  } finally { clearTimeout(timer) }
}
async function pull(f) {
  try { const j = await api('/contents/' + DIR + FILES[f] + '?ref=' + BRANCH); return { sha: j.sha, text: unb64(j.content) } }
  catch (e) { if (e.status === 404 && f === 'cfg') return { sha: null, text: '{}' }; throw e }
}

const Sync = {
  state: 'idle', error: '', onchange() { },
  ops: () => store.get('ops', []),
  base: () => store.get('base', null),
  ready() { return !!store.get('token') && !!this.base() },
  view() { // what the screen shows: last known GitHub copy plus changes still waiting
    const base = this.base(); if (!base) return null; const out = {};
    for (const f in FILES) { out[f] = parse(f, base[f].text); for (const op of this.ops()) if (op.f === f) apply(out[f], op) }
    return out;
  },
  push(op) { op.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); store.set('ops', [...this.ops(), op]); this.onchange(); clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 1500); return op },
  async run(full) {
    if (!store.get('token')) return;
    const work = async () => {
      this.state = 'busy'; this.onchange();
      try {
        const base = this.base() || {}, head = (await api('/commits/' + BRANCH)).sha;
        if (full || head !== store.get('head') || !this.base()) {
          const got = await Promise.all(Object.keys(FILES).map(async f => [f, await pull(f)]));
          store.set('base', Object.fromEntries(got)); store.set('head', head);
        }
        for (const f in FILES) await this.send(f);
        this.state = 'ok'; this.error = ''; store.set('at', Date.now());
      } catch (e) {
        this.state = 'error';
        this.error = e.status === 401 ? 'GitHub did not accept the key. It may have expired. Reconnect under Targets.' : e.status === 403 || e.status === 404 ? 'The key cannot reach the repo, or GitHub is limiting requests. Check that it allows Contents: Read and write.' : e.status ? 'GitHub returned an error (' + e.status + ').' : 'Offline.';
      }
      this.onchange();
    };
    return navigator.locks ? navigator.locks.request('bodyos-sync', work) : (this.chain = (this.chain || Promise.resolve()).then(work));
  },
  async send(f) {
    for (let tries = 0; tries < 4; tries++) {
      let mine = this.ops().filter(o => o.f === f); if (!mine.length) return;
      if (mine.some(o => o.tried)) { // a reply was lost earlier: see whether that commit landed
        const log = await api('/commits?sha=' + BRANCH + '&per_page=30&path=' + encodeURIComponent(DIR + FILES[f])), done = new Set(mine.filter(o => log.some(c => c.commit.message.includes(o.id))).map(o => o.id));
        store.set('ops', this.ops().filter(o => !done.has(o.id)).map(o => { if (o.f === f) delete o.tried; return o }));
        store.set('base', { ...this.base(), [f]: await pull(f) }); mine = this.ops().filter(o => o.f === f); if (!mine.length) return;
      }
      const cur = this.base()[f], p = parse(f, cur.text); mine.forEach(o => apply(p, o));
      const text = print(f, p), ids = new Set(mine.map(o => o.id));
      if (text === cur.text) { store.set('ops', this.ops().filter(o => !ids.has(o.id))); return }
      store.set('ops', this.ops().map(o => ids.has(o.id) ? { ...o, tried: true } : o));
      try {
        const r = await api('/contents/' + DIR + FILES[f], { method: 'PUT', body: JSON.stringify({ message: 'Body OS: update ' + FILES[f] + '\n\nops: ' + [...ids].join(' '), content: b64(text), branch: BRANCH, ...(cur.sha && { sha: cur.sha }) }) });
        store.set('base', { ...this.base(), [f]: { sha: r.content.sha, text } }); store.set('head', r.commit.sha);
        store.set('ops', this.ops().filter(o => !ids.has(o.id)));
      } catch (e) {
        if (e.status) store.set('ops', this.ops().map(o => { if (ids.has(o.id)) delete o.tried; return o }));
        if (e.status === 409 || e.status === 422) { await new Promise(r => setTimeout(r, 400 * (tries + 1))); store.set('base', { ...this.base(), [f]: await pull(f) }); store.del('head'); continue }
        throw e;
      }
    }
    if (this.ops().some(o => o.f === f)) throw new ApiError(409, 'busy');
  },
  async connect(token) {
    const old = store.get('token'); store.set('token', token);
    try { const r = await api(''); if (!r.permissions?.push) throw new ApiError(403) } catch (e) { old ? store.set('token', old) : store.del('token'); throw e }
    await this.run(true); if (!this.base()) throw new Error(this.error);
  },
  disconnect() { for (const k of ['token', 'base', 'ops', 'head', 'at']) store.del(k) }
};
