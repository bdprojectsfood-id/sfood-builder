---
name: "gas-instant-ux-pro"
description: "Performa app Google Apps Script REST API (gas-pro-api / gas-pro-api-2) dengan frontend terpisah. Mode Baru: 10 prinsip agar instan di HP. Mode Retrofit: audit dan percepat app produksi yang melambat saat data/member banyak (cache berversi, antrean notifikasi, warmup, batch) tanpa mengubah data. Pakai saat app GAS lambat, saat audit performa, atau saat membangun app ber-login."
---

# GAS Instant UX PRO — Edisi REST (fetch + ContentService)

Fondasinya: SPA, optimistic UI, CacheService, dan batch. Semua pola di sini ditulis untuk arsitektur **frontend terpisah + GAS sebagai REST API** (`fetch()` ke `/exec`, JSON via ContentService). Skill ini tidak untuk `google.script.run` atau HtmlService.

Skill ini juga memuat **Mode Retrofit** (dulu skill `gas-scale-turbo`) untuk app produksi yang sudah lambat. Lihat `references/retrofit.md`.

Semua komunikasi, komentar kode, dan penjelasan dalam **Bahasa Indonesia** kecuali user meminta lain.

## Kapan dipakai & hubungan dengan skill lain

| Situasi | Skill |
|---|---|
| Arsitektur, router, setup, deploy app REST | `gas-pro-api` (publik) / `gas-pro-api-2` (login + role) |
| **Kecepatan & ketahanan app REST** (skill ini) | `gas-instant-ux-pro` — lapisan performa di atas skill arsitektur |
| Token sesi HMAC, hash sandi, akses darurat | `gas-rahasia-script-properties` (**sumber kode token; jangan menulis ulang**) |
| App HtmlService / `google.script.run` / iframe | Di luar cakupan skill ini |
| Notifikasi WA/Email, blast | `gas-notifikasi-wa-crm` (kirim notifikasi **di luar** lock — lihat Prinsip 6) |
| Pindah data ke app baru | `gas-migrasi-database` |

Dua mode kerja:
- **Mode Baru** (membangun app) → terapkan Prinsip 0–10 sebagai default.
- **Mode Retrofit** (app produksi sudah lambat) → baca `references/retrofit.md` **sebelum menyentuh kode**. Isinya: Aturan Emas (data suci, URL tetap, kompatibel silang), checklist gejala, pola lanjutan, pengujian wajib, dan paket update. Jalankan **Alur Audit** (bagian akhir) dulu, sajikan temuan berbukti + prioritas, minta persetujuan, baru ubah kode. App produksi punya user aktif.

---

## Model latensi GAS REST (pahami sebelum mengoptimasi)

Satu panggilan `fetch(POST /exec)` = rangkaian ini. Angka adalah **kisaran umum**, bukan janji — selalu ukur (Prinsip 0).

| Tahap | Kisaran | Catatan |
|---|---|---|
| Cold start (script lama tidak dipakai) | 1–4 dtk | Paling terasa di "masuk pertama" |
| Redirect 302 → `script.googleusercontent.com` | 0,2–0,5 dtk | Selalu terjadi pada ContentService; pakai `redirect:'follow'` |
| `SpreadsheetApp.openById` | 0,1–0,4 dtk | Sekali per eksekusi — memo di variabel global |
| `getDataRange().getValues()` per sheet | 0,1–0,8 dtk | Naik seiring baris & kolom JSON besar |
| `appendRow` / `setValues` / `setValue` | 0,2–0,7 dtk | Tulis selalu lebih mahal dari baca |
| `CacheService.get/put` | 10–60 ms | 100 KB per nilai, TTL maks 6 jam |
| `PropertiesService` get | 20–80 ms | Total **500 KB** per script |
| Kirim email/WA (UrlFetch) | 0,3–2 dtk | Jangan di dalam lock |

Rumus kasar yang dirasakan user:
`waktu layar = (jumlah panggilan BERURUTAN) × (redirect + cold/warm) + Σ kerja server + render`

Maka tuas terbesar hampir selalu: **kurangi panggilan berurutan**, **kurangi baca/tulis Sheets per panggilan**, dan **jangan menunggu server bila data lokal sudah ada**.

---

## Prinsip 0 — Ukur dulu (wajib)

Tanpa angka, optimasi hanya tebakan. Pasang pengukur di router dan klien.

**Backend — waktu server di setiap respons:**
```javascript
const SLOW_MS = 3000;
function doPost(e) {
  const t0 = Date.now();
  let body = {}, res;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    res = dispatch(body);                       // router: auth → idempotensi → fungsi
  } catch (err) {
    res = fail(err && err.message ? err.message : String(err));
  }
  res.ms = Date.now() - t0;                     // waktu kerja server (tanpa cold start & jaringan)
  if (res.ms > SLOW_MS) queueLog(['', 'SYSTEM', 'SLOW', body.action + ' ' + res.ms + 'ms', '']);
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}
```

**Frontend — catat total vs server:**
```javascript
const Perf = {
  rows: [],
  add(action, total, server) {
    this.rows.push({ action, total, server: server ?? null, net: server != null ? total - server : null, at: Date.now() });
    if (this.rows.length > 200) this.rows.shift();
  },
  table() { console.table(this.rows.slice(-30)); }  // panggil Perf.table() di console
};
```
`net` besar + `server` kecil → masalah jaringan/cold start (Prinsip 3, 8). `server` besar → masalah Sheets/tulis (Prinsip 4, 5, 7).

**Anggaran performa (target):**

| Momen | Target |
|---|---|
| Tampil shell + data dari cache perangkat | < 1 dtk di 4G |
| Pindah menu yang datanya sudah ada | < 100 ms, tanpa spinner |
| Server `ms` baca (cache hit) | < 300 ms |
| Server `ms` baca (cache miss) | < 1.500 ms |
| Server `ms` tulis | < 2.000 ms |
| Login pertama (1 panggilan, warm) | < 3 dtk |
| JS+CSS member (gzip) | < 150 KB |

---

## Prinsip 1 — SPA dengan halaman yang "hidup"

- Router hash (`#/halaman/param`). Setiap halaman dibuat sekali lalu disembunyikan/ditampilkan — DOM & state tidak dibuang.
- `show()` halaman **merender dari state/cache dulu**, baru memutuskan perlu ke server atau tidak (Prinsip 2).
- Penjaga akses (guest/member/admin) di router, bukan di tiap halaman.
- Filter, cari, urut, paging dilakukan **lokal** atas data yang sudah dimuat (debounce 250–300 ms).

```javascript
const Pages = {};
function registerPage(name, def) { Pages[name] = Object.assign({ auth: 'member' }, def); }
function go(name, param) { const h = '#/' + name + (param ? '/' + encodeURIComponent(param) : ''); if (location.hash === h) route(); else location.hash = h; }
function route() {
  const [name, param] = location.hash.replace(/^#\/?/, '').split('/');
  const def = Pages[name] || Pages[defaultPage()];
  let el = document.querySelector('.page[data-page="' + name + '"]');
  if (!el) { el = document.createElement('section'); el.className = 'page'; el.dataset.page = name; el.innerHTML = def.template(); app.appendChild(el); }
  document.querySelectorAll('.page').forEach(p => p.hidden = p !== el);
  def.show && def.show(el, param && decodeURIComponent(param));   // render dari cache → SWR
}
```

---

## Prinsip 2 — SWR + batas kesegaran + render hanya bila berubah

Pola *stale-while-revalidate*: tampilkan cache seketika, segarkan di latar. Tiga tambahan PRO yang sering terlewat:

1. **Freshness TTL** — jangan ke server bila cache masih segar (mis. 60 dtk). Tanpa ini setiap klik menu = 1 panggilan GAS.
2. **Render hanya bila data berubah** — bandingkan hash; hindari tabel dibangun ulang dua kali.
3. **Namespace per user + versi skema** — perangkat bersama aman, dan cache lama otomatis tak terpakai saat struktur data berubah.

```javascript
const LS_PREFIX = 'app:v3:';                       // naikkan versi bila bentuk data berubah
const Store = {
  get(k, d) { try { const v = localStorage.getItem(LS_PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) {
    const s = JSON.stringify(v);
    try { localStorage.setItem(LS_PREFIX + k, s); }
    catch (e) {                                       // kuota penuh → buang cache user lain, coba sekali lagi
      Object.keys(localStorage).filter(x => x.indexOf(LS_PREFIX + 'u:') === 0 && x.indexOf(userKey('')) !== LS_PREFIX.length).forEach(x => localStorage.removeItem(x));
      try { localStorage.setItem(LS_PREFIX + k, s); } catch (e2) { /* tetap jalan tanpa cache */ }
    }
  },
  del(k) { try { localStorage.removeItem(LS_PREFIX + k); } catch (e) {} }
};
function userKey(k) { return 'u:' + (AppState.email || 'anon') + ':' + k; }
function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ':' + s.length; }

/** render(data, fromCache) dipanggil maksimal 2× dan hanya bila data berbeda. */
async function swr(key, action, payload, render, opt = {}) {
  const fresh = opt.fresh ?? 60000;
  const c = Store.get(userKey(key), null);
  if (c) render(c.data, true);
  if (c && !opt.force && Date.now() - c.t < fresh) return { success: true, data: c.data, cached: true };
  const res = await api(action, payload);
  if (res.success) {
    const h = hashStr(JSON.stringify(res.data));
    Store.set(userKey(key), { t: Date.now(), h, data: res.data });
    if (!c || c.h !== h) render(res.data, false);
  } else if (!c && opt.onError) opt.onError(res);   // belum ada cache sama sekali → tampilkan tombol Coba lagi
  return res;
}
```

**Tabel besar (DataTables):** perbarui baris, jangan `destroy()` + bangun ulang.
```javascript
function upsertTable(id, cfg, rows) {
  const el = document.getElementById(id), t = AppState.tables[id];
  if (t && el && t.table().node() === el) { t.clear().rows.add(rows).draw(false); return t; }
  if (t) try { t.destroy(); } catch (e) {}
  return (AppState.tables[id] = jQuery(el).DataTable(Object.assign({ data: rows, deferRender: true, autoWidth: false }, cfg)));
}
```

**Optimistic UI** untuk aksi kecil (toggle status, blokir, simpan catatan): ubah state + render dulu, kirim ke server, **rollback** bila gagal.
```javascript
async function toggleStatus(id) {
  const row = AppState.rows.find(r => r.id === id), prev = row.status;
  row.status = prev === 'Active' ? 'Blocked' : 'Active'; renderRows();          // instan
  const res = await api('setStatus', { id, status: row.status });
  if (!res.success) { row.status = prev; renderRows(); showToast('Gagal', res.message, 'error'); }
}
```
Jangan "fire & forget" untuk hal bernilai uang/akses (pesanan, pembayaran, pemberian akses): tunggu jawaban server, tapi tampilkan status proses yang jelas.

---

## Prinsip 3 — Satu panggilan untuk satu layar (bootstrap & batch)

Panggilan berurutan adalah pembunuh terbesar di HP.

- **Login mengembalikan data layar pertama.** Jangan `login` lalu `bootstrap` (2 × cold/redirect).
- **Satu endpoint bootstrap per peran**: `memberBootstrap` (profil, katalog + status milik, pesanan, pengumuman, pengaturan) dan `adminBootstrap` (angka ringkas + data menu yang paling sering dibuka).
- **Endpoint `batch`** untuk prefetch beberapa aksi baca dalam 1 eksekusi.

```javascript
// Backend
function apiLoginMember(ctx, d) {
  // CONTOH DISEDERHANAKAN: di app nyata, buktikan identitas SEBELUM menerbitkan token
  // (ID token Google lewat verifyGoogleIdToken_, atau sandi lewat auth.login di gas-pro-api-2).
  // Email saja BUKAN bukti identitas.
  const u = findUserByEmail(d.email);
  if (!u) return fail('Akun tidak ditemukan atau tidak aktif.', { code: 'NOT_REGISTERED' });
  const token = signToken({ e: lower(u.Email), r: 'member', i: Date.now(), x: Date.now() + 30 * 864e5 });
  touchLastLogin(u);                                   // throttled, lihat Prinsip 5
  queueLog([lower(u.Email), 'member', 'LOGIN', '', '']);
  return ok({ token, email: lower(u.Email), boot: memberBootstrapData(lower(u.Email)) });  // ← 1 panggilan
}

function apiBatch(ctx, d) {
  const out = {};
  (d.calls || []).slice(0, 8).forEach(function (c) {
    const r = ROUTES[c.action];
    if (!r || r.write || !authorized(r, ctx)) { out[c.action] = fail('Tidak diizinkan dalam batch.'); return; }
    try { out[c.action] = r.fn(ctx, c.data || {}); } catch (e) { out[c.action] = fail(e.message); }
  });
  return ok(out);                                      // semua memakai memo _ROWS yang sama → Sheets dibaca sekali
}
```
```javascript
// Frontend: prefetch menu admin saat idle, satu panggilan
function prefetchAdmin() {
  const run = () => api('batch', { calls: ['ordersAdmin', 'productsAdmin', 'crm', 'notifConfig'].map(a => ({ action: a })) })
    .then(res => { if (res.success) Object.keys(res.data).forEach(a => { const r = res.data[a]; if (r.success) Store.set(userKey('a:' + a), { t: Date.now(), h: hashStr(JSON.stringify(r.data)), data: r.data }); }); });
  (window.requestIdleCallback || setTimeout)(run, 1500);
}
```

---

## Prinsip 4 — Cache server berlapis

| Lapisan | Isi | Umur | Kunci |
|---|---|---|---|
| Memo per eksekusi | Baris sheet yang sudah dibaca (`_ROWS`) | 1 panggilan | nama sheet |
| Cache global | Katalog, pengaturan, halaman publik, indeks akses | 10–60 mnt | `cat_{ver}` |
| Cache per user | Bootstrap member | 5–10 mnt | `boot_{verGlobal}_{verUser}_{email}` |
| Idempotensi | Hasil aksi tulis | 6 jam | `idem_{reqId}` |

Aturan:
- **Batas 100 KB per nilai.** Nilai lebih besar gagal diam-diam → cache tidak pernah hit. Pecah (chunk) atau jangan di-cache.
- **Data per user tidak boleh di kunci global.**
- **Invalidasi pakai versi**, bukan menghapus banyak kunci: naikkan `ver_global` saat katalog/pengaturan berubah, `ver_u_{email}` saat data user berubah.

```javascript
const CacheX = {
  SZ: 50000,                                   // aman untuk teks non-ASCII (batas 100 KB dalam byte)
  c() { return CacheService.getScriptCache(); },
  get(key) {
    const c = this.c(), head = c.get(key);
    if (head == null) return null;
    if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
    const n = +head.slice(9), keys = [];
    for (let i = 0; i < n; i++) keys.push(key + '#' + i);
    const parts = c.getAll(keys); let s = '';
    for (let i = 0; i < n; i++) { if (parts[keys[i]] == null) return null; s += parts[keys[i]]; }
    return JSON.parse(s);
  },
  put(key, val, ttl) {
    const s = JSON.stringify(val), c = this.c();
    try {
      if (s.length <= this.SZ) return c.put(key, s, ttl);
      const n = Math.ceil(s.length / this.SZ); if (n > 20) return;        // > ±1 MB: jangan di-cache
      const m = {}; for (let i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl);
    } catch (e) { /* cache opsional */ }
  }
};
function ver(scope) {
  const c = CacheService.getScriptCache(), k = 'ver_' + scope;
  let v = c.get(k); if (!v) { v = String(Date.now()); c.put(k, v, 21600); }
  return v;
}
function bump(scope) { CacheService.getScriptCache().put('ver_' + scope, String(Date.now()), 21600); }
function cached(key, ttl, build) { const v = CacheX.get(key); if (v !== null) return v; const d = build(); CacheX.put(key, d, ttl); return d; }

// Pakai:
function memberBootstrapData(email) {
  return cached('boot_' + ver('global') + '_' + ver('u_' + email) + '_' + email, 300, function () { return buildMemberBootstrap(email); });
}
// Setelah menulis pesanan/akses/profil milik email → bump('u_' + email)
// Setelah menyimpan produk/pengaturan/pengumuman → bump('global')
```

Memo per eksekusi (wajib) — satu sheet dibaca sekali per panggilan walau dipakai banyak fungsi:
```javascript
const _ROWS = {};
function readSheet(name) {
  if (_ROWS[name]) return _ROWS[name];
  const v = getSheet(name).getDataRange().getValues(), h = v[0].map(String);
  return (_ROWS[name] = v.slice(1).filter(r => r.join('') !== '').map(r => { const o = {}; h.forEach((k, i) => k && (o[k] = r[i])); return o; }));
}
function invalidateRows(name) { delete _ROWS[name]; }
```
Membangun bootstrap: ambil judul produk dari **katalog yang sudah di-cache**, bukan membaca ulang sheet Products.

---

## Prinsip 5 — Jalur baca tidak boleh menulis

Menulis ke Sheets di tengah aksi baca (log "membuka produk", "jam login terakhir") menambah 0,3–0,7 dtk ke setiap klik.

- **Log non-kritis masuk antrean cache**, ditulis sekaligus oleh trigger (1–5 menit). Log kritis (persetujuan pembayaran, pemberian akses) tetap ditulis langsung.
- **Throttle** tulis yang berulang: `Last_Login_At` cukup diperbarui bila sudah > 6 jam.
- Penampil log realtime menggabungkan isi sheet + antrean yang belum di-flush.

```javascript
function queueLog(row) {                                // row = [email, role, action, detail, target]
  const full = [Utilities.getUuid(), new Date().toISOString()].concat(row);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(300)) return appendLogRows([full]);  // sibuk → tulis langsung (tetap benar)
  try {
    const c = CacheService.getScriptCache(), q = JSON.parse(c.get('logq') || '[]');
    q.push(full);
    if (q.length >= 150) { appendLogRows(q); c.remove('logq'); }
    else c.put('logq', JSON.stringify(q), 21600);
  } finally { lock.releaseLock(); }
}
function flushLogs() {                                  // trigger: everyMinutes(1..5)
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    const c = CacheService.getScriptCache(), q = JSON.parse(c.get('logq') || '[]');
    if (!q.length) return;
    appendLogRows(q);                                   // tulis dulu…
    c.remove('logq');                                   // …baru hapus antrean
  } finally { lock.releaseLock(); }
}
function appendLogRows(rows) {
  const sh = getSheet('Logs');
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows.map(r => { r[1] = new Date(r[1]); return r; }));
}
function touchLastLogin(u) {
  if (Date.now() - new Date(u.Last_Login_At || 0).getTime() > 6 * 3600e3) updateByKey('Users', 'Email', u.Email, { Last_Login_At: new Date() });
}
```
Catatan jujur: antrean cache bisa hilang bila cache dikosongkan Google — terima risiko ini hanya untuk log non-kritis.

---

## Prinsip 6 — Tulis yang aman & bisa diulang

- **Semua tulis di dalam `LockService`**, dan bagian terkunci dibuat **sesingkat mungkin**.
- **Kirim email/WA SETELAH lock dilepas.** Notifikasi di dalam lock membuat user lain antre 1–3 dtk per notifikasi.
- **Idempotensi**: klien mengirim `reqId` unik untuk setiap aksi tulis; server menyimpan hasilnya 6 jam. Aksi tulis jadi **aman di-retry** saat HP putus-sambung — tanpa pesanan ganda.
- Kunci idempotensi **wajib memuat identitas pengguna**. Rute yang respons-nya berisi rahasia (sandi sementara, token) **tidak boleh** disimpan di cache idempotensi.

```javascript
function dispatch(body) {
  const r = ROUTES[body.action]; if (!r) return fail('Aksi tidak dikenal.');
  const ctx = { session: verifyToken(body.token), reqId: String(body.reqId || ''), after: [] };
  if (!authorized(r, ctx)) return fail('Sesi berakhir atau akses ditolak.', { code: ctx.session ? 'FORBIDDEN' : 'AUTH' });
  if (!r.write) return r.fn(ctx, body.data || {});
  const res = withLock(function () {
    const c = CacheService.getScriptCache(), who = ctx.session ? ctx.session.email : 'anon', k = ctx.reqId && 'idem_' + who + '_' + ctx.reqId;   // kunci memuat identitas: user lain tak bisa memutar ulang respons orang
    const hit = k && c.get(k); if (hit) return JSON.parse(hit);       // permintaan ulang → hasil sama
    const out = r.fn(ctx, body.data || {});
    if (k && out.success) { const s = JSON.stringify(out); if (s.length < 90000) c.put(k, s, 21600); }
    return out;
  });
  ctx.after.forEach(function (fn) { try { fn(); } catch (e) { Logger.log(e); } });  // notifikasi di luar lock
  return res;
}
// Di dalam fungsi tulis: ctx.after.push(() => notifyEvent('orderNew', adminContact(), msg));
```

---

## Prinsip 7 — Batch Sheets yang benar

- Baca: `getDataRange().getValues()` sekali (memo `_ROWS`), atau `getRange(baris akhir - n)` untuk "N terbaru" (log).
- Tambah: kumpulkan objek → **satu** `setValues` (bukan `appendRow` dalam loop).
- Ubah banyak baris: ubah array di memori → tulis **blok kontigu** sekali. Jangan `setValues` per baris dalam loop.
- Hapus banyak baris: filter array lalu tulis ulang blok + `clearContent` sisa, atau hapus dari bawah bila hanya sedikit.
- Setelah tulis → `invalidateRows(sheet)` + `bump(...)` versi cache terkait.

```javascript
function updateWhere(name, keyCol, patchesByKey) {           // {key: {Kolom: nilai}}
  const sh = getSheet(name), v = sh.getDataRange().getValues(), h = v[0], ki = h.indexOf(keyCol);
  let min = Infinity, max = -1;
  for (let i = 1; i < v.length; i++) {
    const p = patchesByKey[String(v[i][ki])]; if (!p) continue;
    Object.keys(p).forEach(k => { const c = h.indexOf(k); if (c > -1) v[i][c] = p[k]; });
    min = Math.min(min, i); max = Math.max(max, i);
  }
  if (max > -1) sh.getRange(min + 1, 1, max - min + 1, h.length).setValues(v.slice(min, max + 1));  // 1 panggilan
  invalidateRows(name);
}
```

---

## Prinsip 8 — Tahan jaringan HP

- `fetch` dengan **timeout** (`AbortController`) — tanpa ini HP bisa menunggu > 1 menit.
- **Aksi baca di-retry** hingga 3× dengan jeda bertahap; percobaan pertama timeout lebih pendek (25 dtk) agar cepat pulih dari cold start.
- **Aksi tulis di-retry hanya bila membawa `reqId`** (Prinsip 6).
- Tunggu `online` bila perangkat offline; deteksi respons non-JSON (halaman error Google) sebagai kegagalan yang bisa di-retry.
- **Warm-up ping** saat app dibuka & saat kembali dari latar belakang > 2 menit.
- Tidak ada cache + server gagal → tampilkan **tombol "Coba lagi"**, bukan skeleton selamanya.

```javascript
const READ_ACTIONS = /^(memberBootstrap|adminBootstrap|batch|productDetail|dashboard|crm|logs|logsSince)$/;  // sesuaikan
async function apiOnce(action, data, timeout, reqId) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeout), t0 = performance.now();
  try {
    const res = await fetch(GAS_URL, { method: 'POST', redirect: 'follow', cache: 'no-store', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },          // hindari CORS preflight
      body: JSON.stringify({ action, token: AppState.token || '', reqId, data: data || {} }) });
    const text = await res.text();
    try { const j = JSON.parse(text); Perf.add(action, Math.round(performance.now() - t0), j.ms); return j; }
    catch (e) { return { success: false, network: true, retryable: res.status >= 500 || res.status === 429, message: 'Server membalas HTTP ' + res.status + ' (bukan JSON).' }; }
  } catch (err) {
    return { success: false, network: true, retryable: true, message: err.name === 'AbortError' ? 'Server terlalu lama merespons.' : 'Koneksi terputus.' };
  } finally { clearTimeout(timer); }
}
async function api(action, data, opt = {}) {
  const isRead = READ_ACTIONS.test(action);
  const reqId = isRead ? '' : (opt.reqId || (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random()));
  const tries = isRead ? 3 : 2;                       // tulis aman di-retry karena reqId sama
  let res;
  for (let i = 0; i < tries; i++) {
    if (i) { await new Promise(r => setTimeout(r, 1200 * i)); if (navigator.onLine === false) await waitOnline(15000); }
    res = await apiOnce(action, data, isRead ? (i ? 40000 : 25000) : 90000, reqId);
    if (res.success || !res.retryable) break;
  }
  if (!res.success && (res.code || (res.data && res.data.code)) === 'AUTH') onSessionExpired();
  return res;
}
function waitOnline(ms) { return new Promise(r => { if (navigator.onLine !== false) return r(); const t = setTimeout(done, ms); function done() { clearTimeout(t); removeEventListener('online', done); r(); } addEventListener('online', done); }); }
function warmUpServer() { fetch(GAS_URL + '?ping=' + Date.now(), { mode: 'no-cors', cache: 'no-store' }).catch(() => {}); }
```

---

## Prinsip 9 — Aset ringan

| Masalah umum | Perbaikan |
|---|---|
| Tailwind CDN Play (kompilasi di browser, ±300 KB JS) | Build sekali: `npx tailwindcss@3 -c tailwind.config.js -i in.css -o css/tw.css --minify` (content: `./index.html`, `./js/**/*.js`), muat **setelah** CSS app |
| Pustaka ikon penuh (Lucide UMD ±354 KB) | Subset ikon yang dipakai saja (skrip di bawah) → ±15–25 KB |
| jQuery/DataTables/Chart.js dimuat untuk semua | Muat lazy hanya saat halaman admin dibuka |
| Semua JS admin ikut ke HP member | Pisahkan bundel admin, muat setelah login Superadmin |
| Skrip memblok render | Semua `<script defer>`; GSI `async defer` |
| Koneksi awal lambat | `<link rel="preconnect">` ke `script.google.com`, `script.googleusercontent.com`, CDN |
| Gambar Drive ukuran asli | URL thumbnail `https://drive.google.com/thumbnail?id=ID&sz=w600` + `loading="lazy"` |
| CSS lib dimuat dinamis menimpa CSS app | Sisipkan `<link>` **sebelum** CSS app (urutan: lib → base → app → tw) |

Subset ikon Lucide (Node, jalankan di folder frontend):
```javascript
// tools/build-icons.js — npm i lucide-static && node tools/build-icons.js
const fs = require('fs');
const files = ['index.html'].concat(fs.readdirSync('js').filter(f => f.endsWith('.js')).map(f => 'js/' + f));
const src = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
const EXTRA = [];                                       // ikon yang namanya dirakit dinamis — tambahkan manual
const names = new Set(EXTRA);
for (const re of [/data-lucide="([a-z0-9-]+)"/g, /icon:\s*'([a-z0-9-]+)'/g, /'([a-z]+(?:-[a-z0-9]+)+)'/g])
  for (const m of src.matchAll(re)) if (fs.existsSync('node_modules/lucide-static/icons/' + m[1] + '.svg')) names.add(m[1]);
const icons = {};
for (const n of names) icons[n] = fs.readFileSync('node_modules/lucide-static/icons/' + n + '.svg', 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim();
fs.writeFileSync('js/icons.js', 'window.ICONS=' + JSON.stringify(icons) + ';\n' +
  "function refreshIcons(root){(root||document).querySelectorAll('i[data-lucide]').forEach(function(el){var n=el.getAttribute('data-lucide'),b=ICONS[n];if(!b){console.warn('Ikon hilang:',n);return;}var t=document.createElement('template');t.innerHTML='<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-'+n+' '+el.className+'\">'+b+'</svg>';el.replaceWith(t.content.firstChild);});}\n");
console.log(names.size + ' ikon →', (fs.statSync('js/icons.js').size / 1024).toFixed(1) + ' KB');
```
Setelah itu hapus `<script>` Lucide CDN, muat `js/icons.js` sebelum `core.js`, lalu buka setiap halaman dan pastikan console tidak menampilkan "Ikon hilang".

---

## Prinsip 10 — Kuota & konkurensi

| Batas GAS | Dampak | Strategi |
|---|---|---|
| ±30 eksekusi serentak per user — dengan *Execute as: Me*, **semua pengunjung memakai jatah pemilik** | Saat ramai (setelah blast, jam kuliah) permintaan antre / timeout → "gagal akses" | Buat eksekusi singkat (cache hit), kurangi polling, blast bertahap per batch |
| Script Properties total 500 KB | Sesi per-token di Properties akhirnya penuh → sesi hilang, user logout massal | **Token bertanda tangan HMAC** (stateless), simpan hanya waktu cabut per user |
| Eksekusi maks 6 menit | Import/blast besar gagal di tengah | Proses bertahap via trigger + checkpoint |
| Email Gmail ±100 penerima/hari (akun biasa) | Notifikasi berhenti | Sakelar per event, prioritaskan WA, tampilkan sisa kuota |
| Waktu trigger harian | Trigger terlalu sering boros | Gabungkan pekerja (log flush + blast) dalam satu trigger bila memungkinkan |

**Polling hemat:** hanya untuk admin, hanya saat tab terlihat (`document.visibilityState`), interval memanjang bila tidak ada perubahan (15 → 30 → 60 dtk), berhenti saat meninggalkan halaman. Member tidak perlu polling.

**Token HMAC (tanpa penyimpanan sesi):** kodenya ada di `gas-rahasia-script-properties` (aturan R8 dan bagian "Kode inti" nomor 3: `buatSesi_`, `verifyToken_`, `revokeAll_`). **Pakai kode itu, jangan menulis ulang.** Alasannya: versi itu membandingkan tanda tangan dengan `samaAman_` (waktu konstan), membungkus parsing dengan `try/catch`, dan mencabut sesi lewat `REV_<ID>`. Versi sederhana (`!==`, tanpa `try/catch`) bocor lewat waktu dan bisa melempar galat.

Aturan yang tetap berlaku di skill ini:
- Token bertanda tangan HMAC, tanpa penyimpanan per sesi. Simpan hanya waktu cabut per pengguna (`REV_<ID>`).
- Token dikirim di **body POST**, bukan URL.
- Setelah token valid, cek ulang bahwa pengguna masih aktif dan perannya sama.
- Migrasi dari sesi lama: bila `verifyToken_` gagal, coba validasi cara lama sampai sesi lama kedaluwarsa, lalu hapus jalur lama. Jangan paksa ratusan user login ulang sekaligus.

**Deploy tanpa mengganti URL:** *Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.* Membuat "New deployment" menghasilkan URL `/exec` baru dan mematikan frontend.

---

## Alur Audit (untuk app yang sudah berjalan)

Setelah audit disetujui, perbaiki dengan pola di `references/retrofit.md` (Aturan Emas, pola lanjutan, pengujian, paket update).

1. **Inventaris layar → panggilan**: untuk setiap momen (buka pertama, login, beranda, buka detail, tiap menu admin) catat aksi API yang dipanggil dan apakah **berurutan** atau paralel.
2. **Per aksi, hitung**: sheet yang dibaca penuh, tulis yang terjadi (termasuk log & jam login), apakah pakai cache, notifikasi di dalam lock.
3. **Frontend**: ada freshness TTL? render ulang tanpa cek perubahan? tabel `destroy()` tiap render? prefetch berurutan? polling? ukuran aset (gzip) & pustaka yang dimuat untuk semua peran?
4. **Kuota**: jumlah sesi di Properties, pemicu (trigger) aktif, polling × jumlah admin, pola blast.
5. **Ukur** (Prinsip 0) bila bisa — bedakan `net` vs `server`.
6. **Laporkan** dalam tabel lalu minta persetujuan sebelum mengubah:

| # | Gejala | Penyebab (fungsi/berkas) | Bukti | Perkiraan dampak | Perbaikan | Risiko |
|---|---|---|---|---|---|---|

Urutkan dari dampak terbesar. Tandai angka sebagai perkiraan bila belum diukur. Pisahkan "yang sudah baik" agar tidak ikut diubah.

---

## Anti-pattern (jangan)

| Anti-pattern | Akibat | Ganti dengan |
|---|---|---|
| `login` lalu `bootstrap` berurutan | 2× cold start/redirect | Login mengembalikan bootstrap (P3) |
| Setiap klik menu memanggil server | Delay + beban eksekusi | Freshness TTL (P2) |
| Render ulang tabel walau data sama | Tersendat, kedip | Hash compare + `upsertTable` (P2) |
| Bootstrap membaca 5–6 sheet tiap panggilan | 1,5–3 dtk server | Cache per user + versi (P4) |
| Cache seluruh sheet > 100 KB dalam satu kunci | Gagal diam-diam, tak pernah hit | Chunk / cache hasil olahan (P4) |
| Data per user di kunci cache global | Bocor antar user | Kunci per email (P4) |
| Log/jam login ditulis di aksi baca | +0,3–0,7 dtk per aksi | Antrean + throttle (P5) |
| Kirim email/WA di dalam lock | User lain antre | `ctx.after` di luar lock (P6) |
| Fire & forget untuk pesanan/akses | Data hilang/ganda | Tunggu server + `reqId` idempoten (P6) |
| `setValues`/`appendRow` per baris dalam loop | Lambat | Satu blok `setValues` (P7) |
| `fetch` tanpa timeout & retry | "Gagal akses" di HP | `api()` PRO (P8) |
| Tailwind CDN / ikon penuh / lib admin untuk semua | Tampilan awal berat | Build CSS, subset ikon, lazy-load (P9) |
| Sesi per-token tanpa batas di Properties | Logout massal saat penuh | Token HMAC (P10) |
| Polling untuk semua user tanpa henti | Jatah eksekusi habis | Polling admin saja, sadar visibilitas (P10) |
| "New deployment" tiap update | URL berubah, app mati | Edit deployment → New version (P10) |

---

## Checklist sebelum menyerahkan

**Ukur**
- [ ] Respons API membawa `ms`; ada `Perf.table()` di klien
- [ ] Aksi > 3 dtk tercatat sebagai `SLOW`

**Frontend**
- [ ] SPA hash router; halaman tidak dibuang saat berpindah
- [ ] `swr()` dengan freshness TTL, namespace per user, versi skema
- [ ] Render ulang hanya bila data berubah; tabel diperbarui, bukan dibangun ulang
- [ ] `api()` dengan timeout, retry baca, `reqId` untuk tulis, tunggu online
- [ ] Tampilan gagal punya tombol "Coba lagi"
- [ ] Prefetch menu yang sering dibuka lewat `batch` saat idle
- [ ] CSS build (bukan CDN Play), ikon subset, lib admin lazy, semua skrip `defer`, preconnect

**Backend**
- [ ] Login mengembalikan bootstrap; satu bootstrap per peran; endpoint `batch`
- [ ] Memo `_ROWS` per eksekusi; cache global + per user dengan versi; chunk > 50 KB
- [ ] Tidak ada tulis di jalur baca (log antre, jam login throttle)
- [ ] Semua tulis di lock singkat; notifikasi di luar lock; idempotensi `reqId`
- [ ] Batch `setValues` untuk tambah/ubah banyak baris
- [ ] Token HMAC atau sesi dengan pembersihan & pemantauan ukuran Properties
- [ ] Polling hanya admin & sadar visibilitas; trigger flush log terpasang

**Keamanan**
- [ ] Token memakai kode `gas-rahasia-script-properties` (bukan salinan sederhana)
- [ ] Kunci idempotensi memuat identitas pengguna; rute berisi rahasia tidak di-cache
- [ ] Data per user tidak pernah di kunci cache global

**Deploy**
- [ ] Update lewat *Manage deployments → Edit → New version* (URL tetap)
- [ ] Diuji di viewport HP (390 px) tanpa scroll horizontal dan dengan jaringan lambat (DevTools → Slow 4G)