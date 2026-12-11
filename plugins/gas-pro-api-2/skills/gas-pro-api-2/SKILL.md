---
name: "gas-pro-api-2"
description: "GAS sebagai REST API dengan login dan peran (RBAC) untuk frontend terpisah (GitHub Pages/Vercel/Netlify): login ID+sandi di Sheets, token HMAC, 3 peran, manajemen pengguna, audit, akses darurat. Pakai saat app GAS REST butuh login, peran, atau area admin/member. App publik tanpa login: gas-pro-api."
---

# GAS-PRO-API-2 — REST API dengan Login dan Peran

Skill ini melanjutkan `gas-pro-api`. Frontend tetap terpisah dan GAS tetap REST API (`fetch()` + `ContentService`). Bedanya: semua rute, kecuali yang ditandai publik, butuh login dan peran yang cocok.

Semua komunikasi dan komentar kode dalam **Bahasa Indonesia** kecuali user meminta lain.

Kode inti di skill ini **sudah diuji**: 104 uji backend dan 13 uji frontend, ditambah uji perusakan sengaja (kode dirusak, uji harus gagal). Berkas ujinya ada di `references/uji/`.

---

## Kapan dipakai

| Situasi | Skill |
|---|---|
| App publik tanpa login (landing page, katalog, form) | `gas-pro-api` |
| **App ber-login dengan peran (skill ini)** | `gas-pro-api-2` |
| Penyimpanan rahasia, hash sandi, token HMAC, akses darurat | `gas-rahasia-script-properties` (**wajib**, helper-nya dipakai di sini) |
| App lambat, cache, batch, antrean | `gas-instant-ux-pro` |
| Tagihan, notifikasi WA/Email, dokumen | `gas-tagihan-pembayaran`, `gas-notifikasi-wa-crm`, `gas-doc-engine` |
| Menulis PRD, wireframe, desain | `prd-for-gas` → `prd-to-wireframe` → `wireframe-to-uiux` |
| Deploy frontend ke GitHub Pages | `github-pages-deploy-guide` |

---

## Keputusan desain (default)

Tanyakan dulu ke user. Bila user tidak punya preferensi, pakai default ini.

| Hal | Default | Alasan |
|---|---|---|
| Login | ID masuk + kata sandi, disimpan di Google Sheets | Tanpa layanan luar |
| Peran | `admin`, `operator`, `member` (tetap) | Sederhana dan mudah diuji |
| Database | Google Sheets | Cukup untuk ratusan pengguna |
| Sesi | Token HMAC tanpa state, 12 jam, bisa dicabut | Tidak memenuhi Script Properties |
| Sandi | Hash iteratif + salt unik + **PEPPER** di Script Properties | Isi sheet tidak berguna tanpa PEPPER |
| Pembatasan | 5 gagal → kunci 15 menit **per ID masuk** | GAS tidak memberi IP klien |
| Akses darurat | Ada (`auth.darurat`), dikunci rapat | Pulihkan akses bila admin terkunci |

Bila user memilih Login Google (OAuth), pakai `verifyGoogleIdToken_` dari `gas-rahasia-script-properties` sebagai pengganti `auth.login`. Bagian lain (peran, dispatcher, audit) tidak berubah. Bila user memilih Supabase, lihat `gas-tagihan-pembayaran`.

---

## Alur kerja

1. **Tanya** (satu pertanyaan per topik): cara login, daftar peran, database. Konfirmasi default di atas.
2. **PRD**: pakai `prd-for-gas`. Tambahkan **matriks peran × fitur** (siapa boleh baca, tulis, hapus apa). Tanpa matriks ini jangan lanjut.
3. **Visual**: `prd-to-wireframe` lalu `wireframe-to-uiux`, atau referensi gambar dari user.
4. **Backend**: tempel `Kode.gs` di bawah. Tambahkan rute aplikasi di `ROUTES`.
5. **Frontend**: pakai `js/config.js` dan `js/api.js` di bawah. Buat halaman login dan halaman ganti sandi.
6. **Uji dan serah**: jalankan uji di `references/uji/`, isi Checklist, lalu serahkan dengan Panduan Instalasi.

---

## Aturan keras

1. **Server yang memutuskan.** Menu per peran di frontend hanya kosmetik. Setiap rute dicek di server.
2. **Gagal tertutup.** Rute non-publik tanpa `roles` ditolak. Aksi yang tidak dikenal ditolak. `PASSWORD_PEPPER` hilang → login gagal, bukan lolos.
3. **Satu pesan untuk semua sebab gagal login.** "ID masuk atau kata sandi salah." Jangan bedakan ID tidak ada, sandi salah, atau akun nonaktif.
4. **Token hanya di body POST.** Jangan di URL. `doGet` hanya melayani rute publik yang ditandai `get: true`.
5. **Cek ulang pengguna di setiap permintaan.** Token valid belum cukup. Pengguna harus masih ada, aktif, dan perannya sama dengan di token.
6. **Rahasia tidak keluar dari server.** Hash, salt, PEPPER, secret sesi tidak ada di respons, cache idempotensi, log, atau audit. Rute yang memberi sandi sementara wajib `tanpaIdem: true`.
7. **Setiap data dari server yang masuk `innerHTML` lewat `esc()`.** Tanpa pengecualian.
8. **Tulis di dalam kunci.** Rute `write: true` jalan di `LockService`, dengan `reqId` agar aman diulang.
9. **Jaga admin terakhir.** Admin aktif terakhir tidak boleh dinonaktifkan atau diturunkan. Pengguna tidak boleh mengubah peran atau status akunnya sendiri.
10. **Ubah hak → cabut sesi.** Peran, status, atau sandi berubah → `revokeAll_()`.

---

## Envelope dan kode galat

Sukses: `{ ok: true, success: true, data, message }`
Gagal: `{ ok: false, success: false, error, message, code }`

`success` hanya alias agar kode lama `gas-pro-api` tetap jalan. Kode baru memakai `ok`.

| `code` | Arti | Tindakan frontend |
|---|---|---|
| `AUTH` | Sesi tidak ada, habis, atau dicabut | Hapus sesi, tampilkan login |
| `FORBIDDEN` | Peran tidak boleh | Tampilkan "tidak punya akses" |
| `MUST_CHANGE_PASSWORD` | Akun wajib ganti sandi | Tampilkan halaman ganti sandi |
| `BAD_LOGIN` | ID atau sandi salah | Tampilkan pesan dari server |
| `LOCKED` | Akun dikunci sementara | Tampilkan pesan dari server |
| `VALIDATION` | Input tidak valid | Tampilkan pesan dari server |
| `NOT_FOUND` | Aksi atau data tidak ada | Tampilkan pesan |
| `BUSY` | Server sibuk (kunci penuh) | Coba lagi otomatis |
| `SERVER` | Galat tak terduga | Pesan umum. Detail hanya di log server |
| `NETWORK`, `CONFIG` | Dibuat oleh `api.js` di browser | Pesan ramah |

---

## Skema Sheets

Dibuat otomatis oleh `setupAppEnvironment()`. Semua kolom berformat **teks biasa** agar rumus dan angka tidak diproses.

| Sheet | Kolom | Catatan |
|---|---|---|
| `Pengguna` | id, username, nama, role, aktif (Y/N), wajib_ganti (Y/N), dibuat, login_terakhir | Tanpa rahasia |
| `Kredensial` | id, salt, hash, diubah | Tidak pernah dikirim ke frontend. Hash tidak berguna tanpa `PASSWORD_PEPPER` |
| `Audit_Log` | waktu, pelaku, aksi, entitas, detail | Payload disamarkan oleh `redaksi_()` |

Jangan bagikan spreadsheet ini ke banyak orang. Edit pengguna lewat dashboard. Edit manual di Sheets baru berlaku setelah cache pengguna habis (maks. 5 menit).

---

## Kode.gs

Tempel setelah helper dari `gas-rahasia-script-properties` (blok 1, 2, 3, 7, 8: `prop_`, `acak_`, `hashPass_`, `samaAman_`, `buatSesi_`, `verifyToken_`, `revokeAll_`, `redaksi_`, `setupRahasia_`). Jangan menulis ulang helper itu.

```js
// ============================================================
// KODE.GS — GAS-PRO-API-2 (REST + login + peran)
// Helper rahasia (prop_, acak_, hashPass_, samaAman_, buatSesi_,
// verifyToken_, revokeAll_, redaksi_, setupRahasia_) diambil APA ADANYA
// dari skill gas-rahasia-script-properties. Jangan ditulis ulang.
// ============================================================

// ---------- KONFIGURASI ----------
const NAMA_APP = 'Nama Aplikasi';              // ganti sesuai PRD
const VERSI_APP = '1.0.0';
const ROLES = ['admin', 'operator', 'member'];  // peran tetap (ganti sesuai PRD)
const ADM = ['admin'];
const STAF = ['admin', 'operator'];
const SEMUA = ROLES;

const SCHEMA = {
  Pengguna:   ['id', 'username', 'nama', 'role', 'aktif', 'wajib_ganti', 'dibuat', 'login_terakhir'],
  Kredensial: ['id', 'salt', 'hash', 'diubah'],        // TIDAK PERNAH dikirim ke frontend
  Audit_Log:  ['waktu', 'pelaku', 'aksi', 'entitas', 'detail']
};
const POLA_USERNAME = /^[a-z0-9._-]{3,30}$/;
const POLA_NAMA = /^[\p{L}\p{N}][\p{L}\p{N} .,'’-]{0,59}$/u;
const LOGIN_MAKS_GAGAL = 5;
const LOGIN_KUNCI_DETIK = 900;                 // 15 menit
const USER_CACHE_DETIK = 300;

// ---------- RESPONS (envelope) ----------
// { ok, success, data, message }  atau  { ok:false, success:false, error, message, code }
// `success` hanya alias agar kode lama gas-pro-api tetap jalan.
function ok_(data, message) {
  return { ok: true, success: true, data: data === undefined ? null : data, message: message || '' };
}
function fail_(message, extra) {
  const o = { ok: false, success: false, error: message, message: message, code: 'ERROR' };
  if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
  return o;
}
function kirim_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- RUTE ----------
// publik:true  → tanpa login | roles:[...] → daftar peran yang boleh (WAJIB; tanpa roles = ditolak)
// write:true   → dijalankan di dalam kunci + idempotensi (reqId)
// audit:true   → tercatat di Audit_Log (payload disamarkan)
// tanpaIdem:true → hasil TIDAK disimpan di cache idempotensi (wajib bila respons memuat rahasia)
// bolehWajibGanti:true → boleh dipanggil saat akun masih wajib ganti kata sandi
const ROUTES = {
  'ping':                { publik: true, get: true, fn: apiPing_ },
  'auth.login':          { publik: true, fn: apiLogin_ },
  'auth.darurat':        { publik: true, fn: apiDarurat_ },
  'auth.me':             { roles: SEMUA, bolehWajibGanti: true, fn: apiMe_ },
  'auth.gantiSandi':     { roles: SEMUA, bolehWajibGanti: true, write: true, tanpaIdem: true, fn: apiGantiSandi_ },
  'auth.keluarSemua':    { roles: SEMUA, bolehWajibGanti: true, fn: apiKeluarSemua_ },
  'pengguna.list':       { roles: ADM, fn: apiPenggunaList_ },
  'pengguna.buat':       { roles: ADM, write: true, audit: true, tanpaIdem: true, fn: apiPenggunaBuat_ },
  'pengguna.ubah':       { roles: ADM, write: true, audit: true, fn: apiPenggunaUbah_ },
  'pengguna.resetSandi': { roles: ADM, write: true, audit: true, tanpaIdem: true, fn: apiPenggunaResetSandi_ }
  // === TAMBAHKAN RUTE APLIKASI DI SINI. Bila fungsinya ada di berkas .gs lain, bungkus agar aman dari urutan muat berkas: ===
  // 'data.list':   { roles: SEMUA, fn: function (c, d) { return apiDataList_(c, d); } },
  // 'data.simpan': { roles: STAF, write: true, audit: true, fn: function (c, d) { return apiDataSimpan_(c, d); } },
};

// ---------- ENTRY POINT ----------
function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'ping');
  const r = ownRoute_(action);
  if (!r || !r.get || !r.publik) return kirim_(fail_('Aksi tidak dikenal.', { code: 'NOT_FOUND' }));   // GET hanya rute publik
  return kirim_(jalankan_({ action: action, data: {} }));
}

function doPost(e) {
  let body;
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (!raw || raw.length > 200000) return kirim_(fail_('Permintaan tidak valid.', { code: 'VALIDATION' }));
    body = JSON.parse(raw);
  } catch (err) { return kirim_(fail_('Permintaan tidak valid.', { code: 'VALIDATION' })); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return kirim_(fail_('Permintaan tidak valid.', { code: 'VALIDATION' }));
  return kirim_(jalankan_(body));
}

function ownRoute_(a) { return Object.prototype.hasOwnProperty.call(ROUTES, a) ? ROUTES[a] : null; }

// ---------- DISPATCHER ----------
function jalankan_(body) {
  const action = String(body.action || '');
  const r = ownRoute_(action);
  if (!r) return fail_('Aksi tidak dikenal.', { code: 'NOT_FOUND' });
  const ctx = { action: action, session: null, user: null, reqId: String(body.reqId || '').slice(0, 64), after: [], pelaku: '' };
  try {
    if (!r.publik) {                                       // fail-closed: tanpa roles = ditolak
      ctx.session = verifyToken_(body.token);
      ctx.user = ctx.session ? userDariSesi_(ctx.session) : null;
      if (!ctx.user) return fail_('Sesi berakhir. Silakan masuk lagi.', { code: 'AUTH' });
      if (ctx.user.wajibGanti && !r.bolehWajibGanti) return fail_('Anda harus mengganti kata sandi dulu.', { code: 'MUST_CHANGE_PASSWORD' });
      if (!r.roles || r.roles.indexOf(ctx.user.role) === -1) return fail_('Anda tidak punya akses ke fitur ini.', { code: 'FORBIDDEN' });
    }
    const data = (body.data && typeof body.data === 'object' && !Array.isArray(body.data)) ? body.data : {};
    let out;
    if (!r.write) {
      out = r.fn(ctx, data);
    } else {
      const idemKey = (!r.tanpaIdem && ctx.reqId && ctx.user) ? 'idem_' + ctx.user.username + '_' + ctx.reqId : '';
      out = denganKunci_(function () {
        const c = CacheService.getScriptCache();
        const hit = idemKey && c.get(idemKey);
        if (hit) return JSON.parse(hit);                   // permintaan ulang → hasil sama, tidak dobel
        const o = r.fn(ctx, data);
        if (idemKey && o && o.ok) { const s = JSON.stringify(o); if (s.length < 90000) c.put(idemKey, s, 21600); }
        if (o && o.ok && r.audit) ctx.auditBaru = true;
        return o;
      });
    }
    if (!out || typeof out !== 'object') out = fail_('Terjadi kesalahan di server. Coba lagi.', { code: 'SERVER' });
    const aEnt = out.auditEntitas, aDet = out.auditDetail;
    delete out.auditEntitas; delete out.auditDetail;
    if (ctx.auditBaru) ctx.after.push(function () { audit_(ctx, action, aEnt || action, aDet || ringkasData_(data)); });
    ctx.after.forEach(function (fn) { try { fn(); } catch (e) { console.error('after: ' + e.message); } });   // di luar kunci
    return out;
  } catch (err) {
    console.error('[' + action + '] ' + (err && err.message));   // hanya pesan; tanpa payload
    return fail_('Terjadi kesalahan di server. Coba lagi.', { code: 'SERVER' });
  }
}

function denganKunci_(fn) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (e) { return fail_('Server sibuk. Coba lagi sebentar.', { code: 'BUSY' }); }
  try { return fn(); } finally { lock.releaseLock(); }
}

// ---------- VALIDASI ----------
function ringkasData_(d) { try { const s = JSON.stringify(redaksi_(d || {})); return s.length > 300 ? s.slice(0, 297) + '…' : s; } catch (e) { return ''; } }
function teks_(v, maks) { return String(v === undefined || v === null ? '' : v).trim().slice(0, maks || 200); }
// Untuk teks bebas dari pengguna yang ditulis ke sheet DATA APLIKASI (bukan 3 sheet di atas, yang berformat teks biasa)
function cleanCell_(v) { return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v; }
function cekKekuatanSandi_(sandi, username) {
  if (sandi.length < 10) return 'Kata sandi minimal 10 karakter.';
  if (sandi.length > 200) return 'Kata sandi terlalu panjang.';
  if (!/[A-Za-z]/.test(sandi) || !/\d/.test(sandi)) return 'Kata sandi harus berisi huruf dan angka.';
  if (username && sandi.toLowerCase().indexOf(String(username).toLowerCase()) !== -1) return 'Kata sandi tidak boleh memuat ID masuk.';
  return '';
}

// ---------- DATA (Sheets) ----------
const DB = {
  sheet: function (n) { return SpreadsheetApp.openById(prop_('SPREADSHEET_ID')).getSheetByName(n); },
  all: function (n) {
    const v = this.sheet(n).getDataRange().getValues(); if (v.length < 2) return [];
    const h = v[0];
    return v.slice(1).map(function (r) { const o = {}; h.forEach(function (k, j) { o[k] = r[j] === null || r[j] === undefined ? '' : String(r[j]); }); return o; });
  },
  append: function (n, obj) {                               // appendRow = atomik; kolom berformat teks (lihat setup)
    const s = this.sheet(n), h = SCHEMA[n];
    s.appendRow(h.map(function (k) { return obj[k] === undefined ? '' : obj[k]; }));
  },
  patchById: function (n, id, obj) {                        // cari baris segar berdasar id (kolom A), bukan nomor baris lama
    const s = this.sheet(n), h = SCHEMA[n], last = s.getLastRow();
    if (last < 2) return false;
    const ids = s.getRange(1, 1, last, 1).getValues();
    for (let i = 1; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) {
        Object.keys(obj).forEach(function (k) { const j = h.indexOf(k); if (j > -1) s.getRange(i + 1, j + 1).setValue(String(obj[k])); });
        return true;
      }
    }
    return false;
  }
};

// ---------- AUDIT ----------
function audit_(ctx, aksi, entitas, detail) {
  try {
    DB.append('Audit_Log', { waktu: new Date().toISOString(), pelaku: (ctx.user && ctx.user.username) || ctx.pelaku || '-', aksi: aksi, entitas: entitas || '', detail: String(detail || '').slice(0, 300) });
  } catch (e) { console.error('audit gagal: ' + e.message); }   // audit tidak boleh menggagalkan aksi
}

// ---------- PENGGUNA & KREDENSIAL ----------
function cariUser_(username) {
  username = String(username || '').toLowerCase();
  if (!POLA_USERNAME.test(username)) return null;
  const c = CacheService.getScriptCache(), k = 'usr_' + username, hit = c.get(k);
  if (hit) return hit === '-' ? null : JSON.parse(hit);
  const u = DB.all('Pengguna').filter(function (x) { return x.username === username; })[0] || null;
  c.put(k, u ? JSON.stringify(u) : '-', USER_CACHE_DETIK);
  return u;
}
function hapusCacheUser_(username) { CacheService.getScriptCache().remove('usr_' + String(username).toLowerCase()); }

// Pengguna pada sesi HARUS masih ada, aktif, dan perannya sama dengan di token
function userDariSesi_(sesi) {
  if (sesi.darurat) return sesi.email === 'darurat' ? { id: 'darurat', username: 'darurat', nama: 'Akses Darurat', role: 'admin', wajibGanti: false, darurat: true } : null;
  const u = cariUser_(sesi.email);
  if (!u || u.aktif !== 'Y' || u.role !== sesi.role) return null;
  return { id: u.id, username: u.username, nama: u.nama, role: u.role, wajibGanti: u.wajib_ganti === 'Y', darurat: false };
}
function publik_(u) {
  return { id: u.id, username: u.username, nama: u.nama, role: u.role, aktif: u.aktif === 'Y', wajibGanti: u.wajib_ganti === 'Y', dibuat: u.dibuat, loginTerakhir: u.login_terakhir };
}

function pepper_() {
  const p = prop_('PASSWORD_PEPPER');
  if (!p) throw new Error('PASSWORD_PEPPER belum ada. Jalankan setupAppEnvironment().');   // gagal tertutup
  return p;
}
// Hash sandi = hashPass_ (iteratif) dengan salt + PEPPER rahasia. Isi sheet Kredensial tidak berguna tanpa PEPPER.
function hashSandi_(sandi, salt) { return 'h1$' + hashPass_(sandi, salt + pepper_()); }
function saltBaru_() { return 's' + Utilities.getUuid().replace(/-/g, ''); }
function kredensialDari_(id) { return DB.all('Kredensial').filter(function (x) { return x.id === id; })[0] || null; }

// Pembatas percobaan per ID masuk (GAS tidak memberi IP klien, jadi pembatasan hanya per akun)
function sedangDikunci_(username) { return !!CacheService.getScriptCache().get('lk_' + username); }
function catatGagal_(username, ctx) {                       // true bila akun baru saja terkunci
  const c = CacheService.getScriptCache(), n = Number(c.get('lf_' + username) || 0) + 1;
  c.put('lf_' + username, String(n), LOGIN_KUNCI_DETIK);
  Utilities.sleep(400);
  if (n >= LOGIN_MAKS_GAGAL) {
    c.put('lk_' + username, '1', LOGIN_KUNCI_DETIK); c.remove('lf_' + username);
    ctx.pelaku = username; audit_(ctx, 'AKUN_DIKUNCI', 'Keamanan', 'Terlalu banyak percobaan gagal');
    return true;
  }
  return false;
}
function bersihGagal_(username) { const c = CacheService.getScriptCache(); c.remove('lf_' + username); c.remove('lk_' + username); }

// ---------- API: AUTH ----------
function apiPing_() { return ok_({ app: NAMA_APP, versi: VERSI_APP }); }

function apiLogin_(ctx, d) {
  const username = teks_(d.username, 40).toLowerCase(), sandi = String(d.sandi || '').slice(0, 200);
  const formatOk = POLA_USERNAME.test(username);
  if (formatOk && sedangDikunci_(username)) return fail_('Akun dikunci sementara karena terlalu banyak percobaan. Coba lagi ±15 menit.', { code: 'LOCKED' });
  const u = formatOk ? cariUser_(username) : null;
  const kred = u ? kredensialDari_(u.id) : null;
  const hitung = hashSandi_(sandi, kred ? kred.salt : 'sTIDAKADA');   // selalu dihitung → waktu tidak membocorkan "ID ada/tidak"
  const benar = !!(u && kred && u.aktif === 'Y' && samaAman_(hitung, kred.hash));
  if (!benar) {
    if (formatOk && catatGagal_(username, ctx)) return fail_('Akun dikunci sementara karena terlalu banyak percobaan. Coba lagi ±15 menit.', { code: 'LOCKED' });
    return fail_('ID masuk atau kata sandi salah.', { code: 'BAD_LOGIN' });   // pesan sama untuk semua sebab
  }
  bersihGagal_(username);
  ctx.pelaku = username; ctx.after.push(function () { DB.patchById('Pengguna', u.id, { login_terakhir: new Date().toISOString() }); audit_(ctx, 'LOGIN', 'Sesi', ''); });
  return ok_({ token: buatSesi_(u.username, u.role, u.nama, false), exp: Date.now() + SESI_JAM * 3600e3, me: publik_(u) });
}

function apiDarurat_(ctx, d) {                              // pola gas-rahasia-script-properties §5, peran = admin
  const c = CacheService.getScriptCache(), kunci = Number(prop_('DARURAT_KUNCI_SAMPAI') || 0);
  if (kunci > Date.now()) return fail_('Akses darurat dikunci sementara.', { code: 'LOCKED' });
  const user = prop_('EMERGENCY_USER'), hash = prop_('EMERGENCY_PASS_HASH'), salt = prop_('EMERGENCY_SALT');
  if (!user || !hash || !salt) return fail_('Akses darurat belum dikonfigurasi.', { code: 'ERROR' });
  const benar = samaAman_(String(d.username || ''), user) && samaAman_(hashPass_(String(d.password || ''), salt), hash);
  if (!benar) {
    const n = Number(c.get('darurat_gagal') || 0) + 1; c.put('darurat_gagal', String(n), 900);
    if (n >= LOGIN_MAKS_GAGAL) { setProp_('DARURAT_KUNCI_SAMPAI', String(Date.now() + 15 * 60000)); c.remove('darurat_gagal'); }
    ctx.pelaku = 'darurat'; audit_(ctx, 'LOGIN_DARURAT_GAGAL', 'Keamanan', 'Percobaan ke-' + n);
    Utilities.sleep(600);
    return fail_('Nama pengguna atau kata sandi salah.', { code: 'BAD_LOGIN' });
  }
  c.remove('darurat_gagal');
  ctx.pelaku = 'darurat'; audit_(ctx, 'LOGIN_DARURAT', 'Keamanan', 'Akses darurat dipakai');
  const me = { id: 'darurat', username: 'darurat', nama: 'Akses Darurat', role: 'admin', aktif: true, wajibGanti: false };
  return ok_({ token: buatSesi_('darurat', 'admin', 'Akses Darurat', true), exp: Date.now() + SESI_JAM * 3600e3, me: me });
}

function apiMe_(ctx) { return ok_({ username: ctx.user.username, nama: ctx.user.nama, role: ctx.user.role, wajibGanti: ctx.user.wajibGanti }); }

function apiKeluarSemua_(ctx) {
  if (ctx.user.darurat) return fail_('Sesi darurat dicabut lewat rotasi kredensial darurat.');
  revokeAll_(ctx.user.username);
  ctx.after.push(function () { audit_(ctx, 'KELUAR_SEMUA', 'Sesi', ''); });
  return ok_(null, 'Semua perangkat sudah dikeluarkan.');
}

function apiGantiSandi_(ctx, d) {
  if (ctx.user.darurat) return fail_('Akun darurat tidak punya kata sandi di sini. Rotasi lewat resetAksesDarurat().');
  const u = ctx.user, lama = String(d.sandiLama || ''), baru = String(d.sandiBaru || '');
  if (sedangDikunci_(u.username)) return fail_('Terlalu banyak percobaan. Coba lagi ±15 menit.', { code: 'LOCKED' });
  const kred = kredensialDari_(u.id);
  if (!kred || !samaAman_(hashSandi_(lama, kred.salt), kred.hash)) { catatGagal_(u.username, ctx); return fail_('Kata sandi lama salah.', { code: 'BAD_LOGIN' }); }
  const msg = cekKekuatanSandi_(baru, u.username); if (msg) return fail_(msg, { code: 'VALIDATION' });
  if (baru === lama) return fail_('Kata sandi baru harus berbeda dari yang lama.', { code: 'VALIDATION' });
  const salt = saltBaru_();
  DB.patchById('Kredensial', u.id, { salt: salt, hash: hashSandi_(baru, salt), diubah: new Date().toISOString() });
  DB.patchById('Pengguna', u.id, { wajib_ganti: 'N' });
  hapusCacheUser_(u.username); bersihGagal_(u.username);
  revokeAll_(u.username);                                   // semua token lama mati...
  ctx.pelaku = u.username; ctx.after.push(function () { audit_(ctx, 'GANTI_SANDI', 'Sesi', ''); });
  const p = cariUser_(u.username);                          // ...lalu terbitkan token baru
  return ok_({ token: buatSesi_(p.username, p.role, p.nama, false), exp: Date.now() + SESI_JAM * 3600e3, me: publik_(p) }, 'Kata sandi diganti.');
}

// ---------- API: PENGGUNA (admin) ----------
function apiPenggunaList_() {
  return ok_(DB.all('Pengguna').map(publik_));
}

function apiPenggunaBuat_(ctx, d) {
  const username = teks_(d.username, 40).toLowerCase(), nama = teks_(d.nama, 80), role = teks_(d.role, 20);
  if (!POLA_USERNAME.test(username) || username === 'darurat') return fail_('ID masuk harus 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.', { code: 'VALIDATION' });
  if (!POLA_NAMA.test(nama)) return fail_('Nama tidak valid (maks. 60 karakter, tanpa simbol di awal).', { code: 'VALIDATION' });
  if (ROLES.indexOf(role) === -1) return fail_('Peran tidak dikenal.', { code: 'VALIDATION' });
  if (DB.all('Pengguna').some(function (x) { return x.username === username; })) return fail_('ID masuk sudah dipakai.', { code: 'VALIDATION' });
  const id = 'U' + acak_(8, 'abcdefghjkmnpqrstuvwxyz23456789'), sandi = sandiAcak_(12), salt = saltBaru_(), now = new Date().toISOString();
  DB.append('Pengguna', { id: id, username: username, nama: nama, role: role, aktif: 'Y', wajib_ganti: 'Y', dibuat: now, login_terakhir: '' });
  DB.append('Kredensial', { id: id, salt: salt, hash: hashSandi_(sandi, salt), diubah: now });
  hapusCacheUser_(username);
  const res = ok_({ id: id, username: username, role: role, sandiSementara: sandi }, 'Pengguna dibuat. Sampaikan kata sandi sementara secara aman; hanya tampil sekali.');
  res.auditEntitas = 'Pengguna:' + id; res.auditDetail = 'dibuat: ' + username + ' (' + role + ')';
  return res;
}

function jumlahAdminAktif_(kecualiId) {
  return DB.all('Pengguna').filter(function (x) { return x.role === 'admin' && x.aktif === 'Y' && x.id !== kecualiId; }).length;
}

function apiPenggunaUbah_(ctx, d) {
  const id = teks_(d.id, 20), target = DB.all('Pengguna').filter(function (x) { return x.id === id; })[0];
  if (!target) return fail_('Pengguna tidak ditemukan.', { code: 'NOT_FOUND' });
  const patch = {};
  if (d.nama !== undefined) { const n = teks_(d.nama, 80); if (!POLA_NAMA.test(n)) return fail_('Nama tidak valid.', { code: 'VALIDATION' }); patch.nama = n; }
  if (d.role !== undefined) { const r = teks_(d.role, 20); if (ROLES.indexOf(r) === -1) return fail_('Peran tidak dikenal.', { code: 'VALIDATION' }); patch.role = r; }
  if (d.aktif !== undefined) patch.aktif = (d.aktif === true || d.aktif === 'Y') ? 'Y' : 'N';
  if (!Object.keys(patch).length) return fail_('Tidak ada perubahan.', { code: 'VALIDATION' });
  const ubahHak = (patch.role !== undefined && patch.role !== target.role) || (patch.aktif !== undefined && patch.aktif !== target.aktif);
  if (ubahHak && target.id === ctx.user.id) return fail_('Anda tidak boleh mengubah peran atau status akun sendiri.', { code: 'FORBIDDEN' });
  const jadiBukanAdmin = target.role === 'admin' && target.aktif === 'Y' && ((patch.role && patch.role !== 'admin') || patch.aktif === 'N');
  if (jadiBukanAdmin && jumlahAdminAktif_(target.id) === 0) return fail_('Tidak boleh: ini admin aktif terakhir.', { code: 'FORBIDDEN' });
  DB.patchById('Pengguna', id, patch);
  hapusCacheUser_(target.username);
  if (ubahHak) revokeAll_(target.username);                 // peran/status berubah → sesi lama mati
  const res = ok_({ id: id }, 'Pengguna diperbarui.');
  res.auditEntitas = 'Pengguna:' + id; res.auditDetail = 'ubah: ' + ringkasData_(patch);
  return res;
}

function apiPenggunaResetSandi_(ctx, d) {
  const id = teks_(d.id, 20), target = DB.all('Pengguna').filter(function (x) { return x.id === id; })[0];
  if (!target) return fail_('Pengguna tidak ditemukan.', { code: 'NOT_FOUND' });
  const sandi = sandiAcak_(12), salt = saltBaru_();
  DB.patchById('Kredensial', id, { salt: salt, hash: hashSandi_(sandi, salt), diubah: new Date().toISOString() });
  DB.patchById('Pengguna', id, { wajib_ganti: 'Y' });
  hapusCacheUser_(target.username); bersihGagal_(target.username); revokeAll_(target.username);
  const res = ok_({ username: target.username, sandiSementara: sandi }, 'Kata sandi sementara dibuat. Hanya tampil sekali.');
  res.auditEntitas = 'Pengguna:' + id; res.auditDetail = 'reset sandi: ' + target.username;
  return res;
}

// ---------- SETUP (aman dijalankan ulang) ----------
function setupAppEnvironment() {
  let ss, baru = false;
  const sid = prop_('SPREADSHEET_ID');
  if (sid) ss = SpreadsheetApp.openById(sid);
  else { ss = SpreadsheetApp.create('Database — ' + NAMA_APP); setProp_('SPREADSHEET_ID', ss.getId()); baru = true; }
  const bawaan = ss.getSheets()[0];
  Object.keys(SCHEMA).forEach(function (n) {
    let s = ss.getSheetByName(n);
    if (!s) { s = ss.insertSheet(n); s.appendRow(SCHEMA[n]); s.setFrozenRows(1); }
    s.getRange('A:' + String.fromCharCode(64 + SCHEMA[n].length)).setNumberFormat('@');   // seluruh kolom (termasuk baris baru) = teks biasa
  });
  if (baru && bawaan && !SCHEMA[bawaan.getName()]) ss.deleteSheet(bawaan);
  setupRahasia_();                                          // SESSION_SECRET + akses darurat (tidak menimpa yang ada)
  if (!prop_('PASSWORD_PEPPER')) setProp_('PASSWORD_PEPPER', acak_(64));   // JANGAN dirotasi: semua sandi jadi tidak valid
  if (!DB.all('Pengguna').length) {
    const sandi = sandiAcak_(14), salt = saltBaru_(), id = 'U' + acak_(8, 'abcdefghjkmnpqrstuvwxyz23456789'), now = new Date().toISOString();
    DB.append('Pengguna', { id: id, username: 'admin', nama: 'Administrator', role: 'admin', aktif: 'Y', wajib_ganti: 'Y', dibuat: now, login_terakhir: '' });
    DB.append('Kredensial', { id: id, salt: salt, hash: hashSandi_(sandi, salt), diubah: now });
    Logger.log('🔐 ADMIN PERTAMA (catat sekarang — hanya tampil sekali, wajib diganti saat login pertama)');
    Logger.log('   ID masuk   : admin');
    Logger.log('   Kata sandi : ' + sandi);
  }
  Logger.log('✅ Setup selesai. Spreadsheet: ' + ss.getUrl());
}
```

### Menambah rute aplikasi

Pola untuk setiap rute baru:

```js
// 1. Daftarkan di ROUTES
'data.list':   { roles: SEMUA, fn: function (c, d) { return apiDataList_(c, d); } },
'data.simpan': { roles: STAF, write: true, audit: true, fn: function (c, d) { return apiDataSimpan_(c, d); } },

// 2. Tulis fungsinya. Validasi di server, kembalikan hanya kolom yang aman.
function apiDataSimpan_(ctx, d) {
  const judul = teks_(d.judul, 100);
  if (!judul) return fail_('Judul wajib diisi.', { code: 'VALIDATION' });
  DB.append('Data', { id: acak_(8), judul: cleanCell_(judul), oleh: ctx.user.username, waktu: new Date().toISOString() });
  return ok_({ judul: judul }, 'Tersimpan.');
}

// 3. Data milik sendiri: member hanya boleh melihat barisnya sendiri
function apiDataList_(ctx) {
  const semua = DB.all('Data');
  const rows = ctx.user.role === 'member' ? semua.filter(function (x) { return x.oleh === ctx.user.username; }) : semua;
  return ok_(rows.map(function (x) { return { id: x.id, judul: x.judul, waktu: x.waktu }; }));   // daftar kolom eksplisit
}
```

Aturan rute baru:
- Selalu beri `roles`. Tanpa `roles`, rute ditolak.
- Kembalikan **daftar kolom eksplisit**, jangan seluruh baris.
- Cek kepemilikan di server untuk peran `member`.
- Teks bebas dari pengguna yang masuk sheet data biasa melewati `cleanCell_()`.
- Notifikasi (WA/Email) lewat `ctx.after.push(function () { ... })` agar jalan **setelah** kunci dilepas.

---

## Frontend

### js/config.js dan js/api.js

```js
// js/config.js — satu-satunya nilai di frontend (URL /exec bukan rahasia)
window.APP_CONFIG = { GAS_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec' };

// js/api.js — klien API: token di body POST, reqId untuk aksi tulis, retry aman
(function () {
  const KUNCI = 'app_sesi';

  // Escape HTML — WAJIB untuk setiap data dari server yang dimasukkan ke innerHTML
  window.esc = function (s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  };

  // Sesi: token berumur pendek & bisa dicabut server, jadi boleh di localStorage
  window.Sesi = {
    get: function () {
      try { const s = JSON.parse(localStorage.getItem(KUNCI) || 'null'); return s && s.token && s.exp > Date.now() ? s : null; } catch (e) { return null; }
    },
    set: function (data) { try { localStorage.setItem(KUNCI, JSON.stringify({ token: data.token, exp: data.exp, me: data.me })); } catch (e) {} },
    hapus: function () { try { localStorage.removeItem(KUNCI); } catch (e) {} }
  };

  function reqId_() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2); }
  function tidur_(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // api('pengguna.list')  |  api('data.simpan', {...}, { write: true })
  window.api = async function (action, data, opt) {
    opt = opt || {};
    const url = (window.APP_CONFIG || {}).GAS_URL || '';
    if (!url || /GANTI|XXXX/.test(url)) return { ok: false, code: 'CONFIG', error: 'Konfigurasi belum lengkap (GAS_URL).' };
    const reqId = opt.write ? reqId_() : '';              // sama untuk semua percobaan ulang → server tidak menggandakan
    const maks = opt.write ? 3 : 1;
    let out = null;
    for (let i = 0; i < maks; i++) {
      const s = window.Sesi.get();
      const ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, opt.timeout || 30000);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // bukan application/json → tanpa preflight CORS
          body: JSON.stringify({ action: action, data: data || {}, token: s ? s.token : '', reqId: reqId }),
          signal: ctl.signal
        });
        out = await res.json();
        clearTimeout(timer);
        break;
      } catch (e) {
        clearTimeout(timer);
        out = { ok: false, code: 'NETWORK', error: e && e.name === 'AbortError' ? 'Koneksi lambat. Coba lagi.' : 'Tidak bisa terhubung ke server.' };
        if (i < maks - 1) await tidur_(600 * (i + 1));
      }
    }
    if (out && out.code === 'AUTH') { window.Sesi.hapus(); window.dispatchEvent(new Event('sesi-berakhir')); }
    if (out && out.code === 'MUST_CHANGE_PASSWORD') window.dispatchEvent(new Event('wajib-ganti-sandi'));
    return out;
  };

  // Menu per peran — HANYA kosmetik. Penjaga sebenarnya ada di server (roles pada ROUTES).
  window.menuUntuk = function (menu, role) { return menu.filter(function (m) { return !m.roles || m.roles.indexOf(role) !== -1; }); };
})();
```

### Alur login

```js
// Halaman login
async function masuk(username, sandi) {
  const r = await api('auth.login', { username: username, sandi: sandi });
  if (!r.ok) return tampilkanGalat(r.error);                 // pesan dari server apa adanya
  Sesi.set(r.data);                                          // { token, exp, me }
  if (r.data.me.wajibGanti) return tampilkanHalamanGantiSandi();
  mulaiApp(r.data.me);
}

// Ganti sandi: server mengembalikan token baru, token lama otomatis mati
async function gantiSandi(lama, baru) {
  const r = await api('auth.gantiSandi', { sandiLama: lama, sandiBaru: baru }, { write: true });
  if (r.ok) { Sesi.set(r.data); mulaiApp(r.data.me); } else tampilkanGalat(r.error);
}

window.addEventListener('sesi-berakhir', tampilkanLogin);
window.addEventListener('wajib-ganti-sandi', tampilkanHalamanGantiSandi);

// Setiap data dari server → esc()
tbody.innerHTML = rows.map(function (x) { return '<tr><td>' + esc(x.nama) + '</td><td>' + esc(x.role) + '</td></tr>'; }).join('');
```

Input sandi: `type="password"`, `autocomplete="current-password"` (login) dan `"new-password"` (ganti sandi). Kosongkan field setelah dikirim.

---

## Deploy

1. Apps Script → **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**.
2. Salin URL `/exec` ke `js/config.js`. URL ini bukan rahasia. Keamanan ada di token dan peran di server.
3. Frontend: GitHub Pages lewat `github-pages-deploy-guide`. Blogger, Vercel, Netlify, WordPress: lihat `gas-pro-api`.
4. Serahkan backend dan frontend sesuai kontrak ZIP di `github-pages-deploy-guide` (backend satu per satu, frontend satu ZIP dengan `index.html` di root).
5. Setiap perubahan `Kode.gs` butuh **New version** pada deployment yang sama agar URL tidak berubah.

---

## Panduan instalasi (sertakan di setiap serah-terima)

```
📋 PANDUAN INSTALASI — [Nama Aplikasi]

=== BACKEND ===
1. script.google.com → Proyek baru. Tempel helper rahasia + Kode.gs.
2. Ganti NAMA_APP di bagian konfigurasi.
3. Jalankan setupAppEnvironment() — aman diulang (tidak menimpa apa pun).
   - Buka Execution log. CATAT SEKARANG (hanya tampil sekali):
     • ID masuk dan kata sandi ADMIN PERTAMA
     • Kata sandi AKSES DARURAT
4. Deploy → Web app → Execute as: Me, Access: Anyone → salin URL /exec.
5. JANGAN tambah editor proyek sembarangan (editor bisa membaca Script Properties).
6. JANGAN bagikan spreadsheet database.

=== FRONTEND ===
1. Tempel URL /exec ke js/config.js.
2. Deploy sesuai panduan platform.

=== LOGIN PERTAMA ===
1. Masuk sebagai admin dengan sandi dari log. Sistem langsung meminta ganti sandi.
2. Buat pengguna lain di menu Pengguna. Sandi sementara tampil sekali.
3. Simpan sandi darurat di tempat aman. Jangan dipakai harian.

=== JIKA ADMIN TERKUNCI ===
- Tunggu 15 menit, atau masuk lewat auth.darurat, atau jalankan resetAksesDarurat() di editor.
```

---

## Pengujian wajib

Jalankan uji otomatis: lihat `references/uji/README.md`. Lalu uji manual di app yang sudah di-deploy:

- [ ] `setupAppEnvironment()` dua kali → pengguna, hash, dan rahasia tidak berubah
- [ ] Login admin pertama → langsung diminta ganti sandi → rute lain ditolak sebelum ganti
- [ ] 5× sandi salah → terkunci. Sandi benar pun ditolak sampai 15 menit lewat
- [ ] Member memanggil rute admin (lewat DevTools) → `FORBIDDEN`
- [ ] Token diedit 1 karakter → `AUTH`
- [ ] Admin menurunkan peran member → sesi member lama → `AUTH`
- [ ] Nonaktifkan pengguna → sesinya mati, tidak bisa login
- [ ] Nonaktifkan admin aktif terakhir → ditolak
- [ ] Nama pengguna `<img src=x onerror=alert(1)>` → ditolak. Data bertanda `<` yang lolos di rute lain tampil sebagai teks
- [ ] Respons API dan sheet `Audit_Log` tidak memuat sandi, hash, salt, atau token
- [ ] Putuskan jaringan saat simpan → ulangi → tidak ada data ganda
- [ ] Buka DevTools → Network: tidak ada galat CORS, tidak ada token di URL

---

## Anti-pola

| ❌ Jangan | ✅ Lakukan |
|---|---|
| Menyembunyikan menu admin dan menganggap itu cukup | Cek `roles` di server |
| Rute tanpa `roles` "karena hanya dipakai internal" | Selalu isi `roles` |
| Token di URL (`?token=`) | Token di body POST |
| Pesan beda untuk "ID tidak ada" dan "sandi salah" | Satu pesan untuk semua |
| Mengembalikan seluruh baris sheet | Daftar kolom eksplisit |
| `innerHTML = data.nama` | `innerHTML = esc(data.nama)` |
| Menyimpan sandi (walau "dienkripsi") | Hash + salt + PEPPER |
| Menyimpan PEPPER, SESSION_SECRET, atau token API di Sheets | Script Properties |
| Mengirim WA/Email di dalam kunci | `ctx.after.push(...)` |
| Rute yang memberi sandi sementara tanpa `tanpaIdem` | Selalu `tanpaIdem: true` |
| Mengirim `err.message` ke browser | Pesan umum, detail di log server |
| Membagikan proyek Apps Script ke banyak editor | Editor seminimal mungkin |

---

## Checklist sebelum serah

- [ ] Matriks peran × fitur ada di PRD dan sesuai `roles` di `ROUTES`
- [ ] Semua rute non-publik punya `roles`
- [ ] Rute tulis punya `write: true`. Rute yang memberi rahasia punya `tanpaIdem: true`
- [ ] Tidak ada literal rahasia di kode, `config.js`, README, atau panduan (`grep` dari `gas-rahasia-script-properties`)
- [ ] Setiap `innerHTML` dengan data server memakai `esc()`
- [ ] `GAS_URL` di `config.js` bukan placeholder
- [ ] Uji otomatis lulus. Uji manual di atas lulus
- [ ] Panduan Instalasi memuat: sandi admin dan darurat tampil sekali, ganti sandi pertama, editor terbatas

---

## Batasan yang harus disampaikan ke user

- **Tidak ada pembatasan per IP.** GAS tidak memberi IP klien. Pembatasan hanya per ID masuk. Penyerang bisa mengunci akun orang lain selama 15 menit. Jalur pulih: tunggu, akses darurat, atau `resetAksesDarurat()`.
- **Hitungan gagal login ada di cache.** Cache bisa terhapus lebih awal, jadi penguncian bukan jaminan mutlak.
- **`PASSWORD_PEPPER` tidak boleh dirotasi.** Merotasi atau menghapusnya membuat semua sandi tidak valid. Simpan cadangan di tempat aman.
- **Token ada di `localStorage`.** Aman selama tidak ada XSS. Karena itu `esc()` wajib.
- **`Audit_Log` dan properti `REV_<ID>` terus bertambah.** Pangkas `Audit_Log` secara berkala. Batas total Script Properties ±500 KB.
- **Jalur baca membaca sheet saat cache pengguna habis.** Untuk ribuan pengguna, pindahkan pencarian ke `gas-instant-ux-pro` (cache berversi).
