// Tiruan minimal layanan Apps Script untuk menguji logika Kode.gs di Node
const crypto = require('crypto');
const toSigned = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
const toBuf = (x) => (typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x.map((b) => b & 255)));

let CLOCK = 1700000000000;                      // jam palsu
const realNow = Date.now;
Date.now = () => CLOCK;
global.__advance = (ms) => { CLOCK += ms; };
global.__sleptMs = 0;

global.Utilities = {
  DigestAlgorithm: { SHA_256: 'SHA_256' },
  Charset: { UTF_8: 'UTF_8' },
  getUuid: () => crypto.randomUUID(),
  computeDigest: (a, s) => toSigned(crypto.createHash('sha256').update(toBuf(s)).digest()),
  computeHmacSha256Signature: (v, k) => toSigned(crypto.createHmac('sha256', toBuf(k)).update(toBuf(v)).digest()),
  base64Encode: (x) => toBuf(x).toString('base64'),
  base64EncodeWebSafe: (x) => toBuf(x).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
  base64DecodeWebSafe: (s) => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return toSigned(Buffer.from(s, 'base64')); },
  newBlob: (bytes) => ({ getDataAsString: () => toBuf(bytes).toString('utf8') }),
  sleep: (ms) => { global.__sleptMs += ms; }
};

function makeCache() {
  const m = new Map();
  return {
    _m: m,
    get: (k) => { const e = m.get(k); if (!e) return null; if (e.exp <= CLOCK) { m.delete(k); return null; } return e.v; },
    put: (k, v, sec) => { m.set(k, { v: String(v), exp: CLOCK + (sec || 600) * 1000 }); },
    remove: (k) => { m.delete(k); }
  };
}
const CACHE = makeCache();
global.CacheService = { getScriptCache: () => CACHE };

const PROPS_STORE = {};
global.PropertiesService = {
  getScriptProperties: () => ({
    getProperties: () => Object.assign({}, PROPS_STORE),
    getProperty: (k) => (k in PROPS_STORE ? PROPS_STORE[k] : null),
    setProperty: (k, v) => { PROPS_STORE[k] = String(v); },
    setProperties: (o) => { Object.keys(o).forEach((k) => { PROPS_STORE[k] = String(o[k]); }); },
    deleteProperty: (k) => { delete PROPS_STORE[k]; }
  })
};
global.__PROPS = PROPS_STORE;

let LOCK_HELD = false;
global.__forceBusy = false;
global.LockService = {
  getScriptLock: () => ({
    waitLock: () => { if (LOCK_HELD || global.__forceBusy) throw new Error('lock busy'); LOCK_HELD = true; },
    releaseLock: () => { LOCK_HELD = false; }
  })
};

global.ContentService = {
  MimeType: { JSON: 'json' },
  createTextOutput: (s) => ({ _s: s, setMimeType() { return this; }, getContent() { return this._s; } })
};

const LOG = [];
global.Logger = { log: (m) => LOG.push(String(m)) };
global.__LOG = LOG;

// ---- Spreadsheet ----
const BOOKS = {};
function colIdx(a1) { return a1.split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0); }
function makeSheet(name) {
  const s = { _name: name, rows: [], fmt: {}, frozen: 0 };
  s.getName = () => s._name;
  s.setName = (n) => { s._name = n; return s; };
  s.setFrozenRows = (n) => { s.frozen = n; };
  s.appendRow = (arr) => { s.rows.push(arr.slice()); return s; };
  s.getLastRow = () => s.rows.length;
  s.getLastColumn = () => s.rows.reduce((m, r) => Math.max(m, r.length), 0);
  s.getMaxRows = () => Math.max(1000, s.rows.length);
  s.getDataRange = () => ({ getValues: () => s.rows.map((r) => r.slice()) });
  s.getRange = (a, b, c, d) => {
    if (typeof a === 'string') {
      const m = a.match(/^([A-Z]+):([A-Z]+)$/);
      const lo = colIdx(m[1]), hi = colIdx(m[2]);
      const rg = { setNumberFormat: (f) => { for (let i = lo; i <= hi; i++) s.fmt[i] = f; return rg; } };
      return rg;
    }
    const r0 = a, c0 = b, nr = c || 1, nc = d || 1;
    return {
      getValues: () => { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (s.rows[r0 - 1 + i] || [])[c0 - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
      setValue: (v) => { while (s.rows.length < r0) s.rows.push([]); s.rows[r0 - 1][c0 - 1] = v; },
      setValues: (vs) => { vs.forEach((row, i) => row.forEach((v, j) => { while (s.rows.length < r0 + i) s.rows.push([]); s.rows[r0 - 1 + i][c0 - 1 + j] = v; })); },
      setNumberFormat: () => {}
    };
  };
  return s;
}
function makeBook(name) {
  const id = 'BOOK' + (Object.keys(BOOKS).length + 1);
  const b = { id, name, sheets: [makeSheet('Sheet1')] };
  b.getId = () => id; b.getUrl = () => 'https://docs.example/' + id;
  b.getSheets = () => b.sheets.slice();
  b.getSheetByName = (n) => b.sheets.find((s) => s._name === n) || null;
  b.insertSheet = (n) => { const s = makeSheet(n); b.sheets.push(s); return s; };
  b.deleteSheet = (s) => { b.sheets = b.sheets.filter((x) => x !== s); };
  BOOKS[id] = b; return b;
}
global.SpreadsheetApp = { create: makeBook, openById: (id) => BOOKS[id] };
global.__BOOKS = BOOKS;
