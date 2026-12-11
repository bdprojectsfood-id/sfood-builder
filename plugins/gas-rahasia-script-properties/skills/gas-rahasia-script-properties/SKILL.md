---
name: "gas-rahasia-script-properties"
description: "Aturan wajib menyimpan rahasia app Google Apps Script (token API, hash sandi, secret sesi, Client ID OAuth, ID spreadsheet/folder) di Script Properties, bukan di kode, Sheets, atau frontend. Pakai saat membangun, menambah integrasi/login, atau mengaudit app GAS."
---

# Penyimpanan Rahasia App GAS — Wajib Script Properties

Pola ini sudah teruji di app **School Profile & PPDB Hub** (GAS sebagai REST API + frontend GitHub Pages) dan dipakai ulang untuk app GAS lain — baik pola REST (`gas-pro-api`, `gas-pro-api-2`) maupun HtmlService.

**Aturan emas:** setiap nilai yang bila bocor memungkinkan orang lain *masuk*, *mengirim atas nama aplikasi*, atau *memalsukan sesi* hanya boleh hidup di **Script Properties** — tidak di berkas `.gs`, tidak di `.html`/`config.js`, tidak di Google Sheets, tidak di README/panduan, tidak di commit Git, tidak di log, dan tidak pernah dikirim balik ke browser.

Alasannya sederhana: kode frontend publik (GitHub Pages wajib repo publik), spreadsheet sering dibagikan ke panitia, dan log/audit dibaca banyak orang. Script Properties hanya bisa dibaca kode server dan editor proyek Apps Script.

---

## Cara memakai skill ini

1. **Inventaris** — dari PRD/kode, daftar semua nilai yang tergolong rahasia & konfigurasi (lihat Klasifikasi).
2. **Klasifikasi** setiap nilai ke Kelas A/B/C/D.
3. **Terapkan pola kode** di bagian *Kode Inti* (satu pintu `prop_()`, secret sesi otomatis, hash sandi, masking, redaksi log, endpoint simpan rahasia ber-allowlist).
4. **Setup otomatis** membangkitkan rahasia yang bisa dibangkitkan sendiri dan tidak pernah menimpa yang sudah ada.
5. **UI konfigurasi** untuk rahasia pihak ketiga (input tersamar, respons tersamar).
6. **Audit** dengan checklist sebelum menyerahkan app.
7. **Dokumentasikan** di panduan instalasi: mana yang diisi otomatis, mana yang diisi pengguna dan di mana.

---

## Klasifikasi data

| Kelas | Isi (contoh) | Disimpan di | Boleh ke frontend? | Boleh di log/Sheets? |
|---|---|---|---|---|
| **A — Rahasia** | `FONNTE_TOKEN` & API key pihak ketiga lain, `SESSION_SECRET`, `EMERGENCY_PASS_HASH`, `EMERGENCY_SALT`, secret webhook, kata sandi SMTP | Script Properties **saja** | ❌ Tidak pernah. Hanya versi tersamar (`ABCD••••••xyz`) + flag `ada: true/false` | ❌ Tidak pernah |
| **B — Konfigurasi identitas** | `SPREADSHEET_ID`, `DRIVE_ROOT_FOLDER_ID`, `FOLDER_*`, `GOOGLE_CLIENT_ID`, `EMERGENCY_USER` | Script Properties (sumber kebenaran) | Hanya yang memang publik secara desain: `GOOGLE_CLIENT_ID` lewat endpoint `auth.config` | Boleh dicerminkan ke sheet `AppConfig` sebagai **catatan baca-saja**; kode tidak pernah membacanya dari sana |
| **C — Pengaturan biasa** | nama instansi, warna, saklar fitur (`NOTIF_WA_AKTIF`), templat pesan, jeda/batch | Sheet `Pengaturan` (bisa diubah dari dashboard) | ✅ Yang aman (allowlist `SETTING_PUBLIK`) | ✅ |
| **D — State operasional** | `REV_<email>` (cabut sesi), `VER_<scope>` (versi cache), `*_KUNCI_SAMPAI` (penguncian), penunjuk antrean | Script Properties (kecil, sering berubah) | ❌ | Boleh dicatat sebagai kejadian, bukan nilainya |

Catatan penting:
- **`GOOGLE_CLIENT_ID` bukan rahasia** (Google Identity Services memang membutuhkannya di browser), tetapi tetap disimpan di Script Properties agar tidak di-*hardcode* dan bisa diganti dari dashboard tanpa redeploy frontend. Frontend mengambilnya dari `auth.config`.
- **URL `/exec` Web App bukan rahasia** — satu-satunya nilai yang boleh ada di `js/config.js`. Keamanan dijaga token sesi + cek peran di server, bukan dengan menyembunyikan URL.
- **Kata sandi tidak pernah disimpan** — yang disimpan hanya hash + salt (Kelas A).
- Gunakan **Script Properties**, bukan *User Properties* (per pengguna) atau *Document Properties*.

---

## Aturan wajib

**R1 — Nol literal rahasia.** Tidak ada token, kunci, kata sandi, atau hash di `.gs`, `.html`, `.js`, `.md`, Sheets, maupun contoh di panduan (pakai `XXXX`/`GANTI_…`). Placeholder frontend harus ditolak oleh kode (`/GANTI|XXXX/` → tampilkan "konfigurasi belum lengkap").

**R2 — Satu pintu akses.** Semua baca/tulis lewat helper `prop_()/setProp_()/delProp_()`; dibaca sekali per eksekusi (`getProperties()`) untuk menghemat kuota.

**R3 — Bangkitkan, jangan ketik.** Rahasia internal (`SESSION_SECRET`, salt, kata sandi darurat awal) dibangkitkan otomatis oleh setup dengan sumber acak kuat (`Utilities.getUuid()` + `computeDigest`), bukan `Math.random()`.

**R4 — Sandi = hash iteratif + salt unik.** Simpan `HASH` dan `SALT`, bandingkan hash dengan perbandingan waktu-konstan. Sandi awal ditampilkan **sekali** di log setup, lalu **wajib dirotasi** setelah login pertama (log eksekusi tersimpan di riwayat Apps Script). Sediakan fungsi `resetAksesDarurat()` yang bisa dijalankan dari editor.

**R5 — Rahasia pihak ketiga diisi lewat dashboard (peran tertinggi saja).** Endpoint menerima **allowlist kunci** (tidak pernah kunci bebas — kalau tidak, penyerang bisa menimpa `SESSION_SECRET`/`EMERGENCY_PASS_HASH`), validasi format, menulis ke Script Properties, dan merespons hanya `{ ada, samar }`. Input kosong = tidak berubah; nilai khusus `__HAPUS__` = hapus.

**R6 — Tidak pernah keluar dari server.** Rahasia Kelas A tidak boleh ada di: respons API, cache idempotensi, `Audit_Log`, `console.log`/`Logger.log`, pesan error, ekspor JSON/backup, atau data `boot`. Semua pencatatan *payload* melewati `redaksi_()`.

**R7 — Verifikasi di server, bukan di browser.** ID token Google diverifikasi lewat `https://oauth2.googleapis.com/tokeninfo` dan dicocokkan: `aud === GOOGLE_CLIENT_ID` (dari Script Properties), `iss`, `email_verified`, `exp`; lalu email dicek ke daftar pengguna aktif. `Session.getActiveUser()` tidak dijadikan satu-satunya penjaga.

**R8 — Token sesi HMAC tanpa state.** Token = `payload.base64url + "." + HMAC-SHA256(payload, SESSION_SECRET)`, berisi email, peran, waktu terbit, kedaluwarsa (mis. 12 jam). Dikirim di **body POST**, bukan query string. Pencabutan per akun lewat `REV_<email>` (waktu terbit < REV → ditolak). Rotasi `SESSION_SECRET` = keluarkan semua orang.

**R9 — Akses darurat terkunci rapat.** Username + hash + salt di Script Properties; batas 5 percobaan → kunci 15 menit (`DARURAT_KUNCI_SAMPAI`); jeda kecil setiap gagal; setiap percobaan & pemakaian dicatat di Audit_Log (tanpa sandi); halaman login darurat tidak ditautkan dari mana pun; rotasi dari dashboard dengan syarat kekuatan (≥12 karakter, huruf + angka) dan mencabut sesi darurat lama.

**R10 — Setup idempoten.** `setupAppEnvironment()` boleh dijalankan berulang: rahasia yang sudah ada **tidak ditimpa**, ID resource dicari ulang/ dibuat lalu disimpan ke Script Properties.

**R11 — Frontend hanya memegang yang publik.** `config.js` = URL `/exec` saja. Panggilan ke API pihak ketiga (Fonnte, dll.) selalu dari server (`UrlFetchApp`). Input rahasia di UI: `type="password"`, `autocomplete="off"`, dikosongkan setelah simpan, placeholder menampilkan versi tersamar.

**R12 — Batasi editor proyek.** Siapa pun yang punya akses **edit** ke proyek Apps Script bisa melihat Script Properties (Setelan Proyek). Jangan menambah editor sembarangan; deploy Web App sebagai *Execute as: Me*.

**R13 — Hormati batas Script Properties.** ±9 KB per nilai, ±500 KB per store, dan ada kuota baca/tulis harian (jauh lebih besar di Workspace). Jangan simpan daftar pengguna, data besar, atau log di sana — itu tugas Sheets/CacheService.

---

## Kode inti (tempel ke `Kode.gs`)

### 1. Satu pintu Script Properties
```js
const PROPS = PropertiesService.getScriptProperties();
let _PROP_MEMO = null;                                   // dibaca sekali per eksekusi (hemat kuota)
function prop_(key, def) {
  if (!_PROP_MEMO) _PROP_MEMO = PROPS.getProperties();
  const v = _PROP_MEMO[key];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}
function setProp_(key, val) { PROPS.setProperty(key, String(val)); if (_PROP_MEMO) _PROP_MEMO[key] = String(val); }
function setProps_(obj) { PROPS.setProperties(obj); if (_PROP_MEMO) Object.keys(obj).forEach(function (k) { _PROP_MEMO[k] = String(obj[k]); }); }
function delProp_(key) { PROPS.deleteProperty(key); if (_PROP_MEMO) delete _PROP_MEMO[key]; }
```

### 2. Acak kuat, hash sandi, perbandingan aman, masking
```js
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { const s = acak_(n || 16); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }

function hashPass_(pass, salt) {                         // HMAC-SHA256 iteratif (lambat disengaja)
  let h = String(pass);
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {                               // perbandingan waktu-konstan
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
```

### 3. Secret sesi + token HMAC + pencabutan
```js
const SESI_JAM = 12;
function secret_() {
  let s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); }
  return s;
}
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { const body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatSesi_(email, role, nama, darurat) {
  const now = Date.now();
  return signToken_({ e: email, r: role, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}
function verifyToken_(t) {
  try {
    const parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    let b = parts[0]; while (b.length % 4) b += '=';
    const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    const rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
    if (p.i < rev) return null;                          // dicabut ("keluar dari semua perangkat")
    return { email: p.e, role: p.r, nama: p.n || '', exp: p.x, darurat: !!p.d };
  } catch (e) { return null; }
}
function revokeAll_(email) { const t = String(Date.now()); setProp_('REV_' + email, t); CacheService.getScriptCache().put('rev_' + email, t, 21600); }
function rotasiSecretSesi() { setProp_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi berakhir.'); }
```
Setelah token valid, **tetap cek** pengguna masih aktif & perannya sama (dari sheet `Pengguna`, di-cache berversi) pada setiap permintaan.

### 4. Verifikasi login Google
```js
function verifyGoogleIdToken_(idToken) {
  const cid = prop_('GOOGLE_CLIENT_ID');
  if (!cid) throw new Error('GOOGLE_CLIENT_ID belum diisi. Masuk dengan akses darurat lalu isi di Pengaturan → Keamanan.');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Token Google tidak valid atau kedaluwarsa.');
  const p = JSON.parse(r.getContentText());
  if (p.aud !== cid) throw new Error('Token Google bukan untuk aplikasi ini.');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(p.iss) === -1) throw new Error('Penerbit token tidak dikenal.');
  if (String(p.email_verified) !== 'true') throw new Error('Email Google belum terverifikasi.');
  if (Number(p.exp) * 1000 < Date.now()) throw new Error('Token Google kedaluwarsa.');
  return { email: String(p.email).toLowerCase(), nama: p.name || '', foto: p.picture || '' };
}
// Endpoint publik untuk frontend — hanya nilai yang memang publik
function apiAuthConfig_() { return ok_({ googleClientId: prop_('GOOGLE_CLIENT_ID') }); }
```

### 5. Akses darurat dengan penguncian
```js
function apiAuthDarurat_(ctx, d) {
  const c = CacheService.getScriptCache(), kunci = Number(prop_('DARURAT_KUNCI_SAMPAI') || 0);
  if (kunci > Date.now()) return fail_('Akses darurat dikunci sementara. Coba lagi ' + Math.ceil((kunci - Date.now()) / 60000) + ' menit lagi.', { code: 'LOCKED' });
  const user = prop_('EMERGENCY_USER'), hash = prop_('EMERGENCY_PASS_HASH'), salt = prop_('EMERGENCY_SALT');
  if (!user || !hash || !salt) return fail_('Akses darurat belum dikonfigurasi. Jalankan setupAppEnvironment().');
  const ok = samaAman_(String(d.username || ''), user) && samaAman_(hashPass_(String(d.password || ''), salt), hash);
  if (!ok) {
    const n = Number(c.get('darurat_gagal') || 0) + 1;
    c.put('darurat_gagal', String(n), 900);
    if (n >= 5) { setProp_('DARURAT_KUNCI_SAMPAI', String(Date.now() + 15 * 60000)); c.remove('darurat_gagal'); }
    audit_({ session: { email: 'darurat' } }, 'LOGIN_DARURAT_GAGAL', 'Keamanan', 'Percobaan ke-' + n);   // tanpa sandi
    Utilities.sleep(600);
    return fail_('Nama pengguna atau kata sandi salah.' + (n >= 3 ? ' Sisa percobaan: ' + Math.max(0, 5 - n) + '.' : ''));
  }
  c.remove('darurat_gagal');
  const me = { email: 'darurat', role: 'superadmin', nama: 'Akses Darurat', darurat: true };
  audit_({ session: me }, 'LOGIN_DARURAT', 'Keamanan', 'Akses darurat dipakai');
  return ok_({ token: buatSesi_('darurat', 'superadmin', 'Akses Darurat', true), me: me });
}
```
Rute `auth.*` **tidak** diberi `audit: true` di dispatcher — pencatatan dilakukan manual seperti di atas agar *payload* (berisi sandi/ID token) tidak pernah tertulis.

### 6. Endpoint simpan rahasia (allowlist + respons tersamar)
```js
// Daftarkan: 'rahasia.simpan': { roles: SA, fn: apiRahasiaSimpan_, write: true, audit: true }
const RAHASIA_DASHBOARD = {
  FONNTE_TOKEN:     { maks: 200 },
  GOOGLE_CLIENT_ID: { pola: /\.apps\.googleusercontent\.com$/, pesan: 'Client ID harus berakhiran .apps.googleusercontent.com' }
  // tambahkan API key lain di sini — JANGAN pernah SESSION_SECRET / EMERGENCY_* / SPREADSHEET_ID
};
function apiRahasiaSimpan_(ctx, d) {
  const k = String(d.kunci || ''), aturan = RAHASIA_DASHBOARD[k];
  if (!aturan) return fail_('Kunci tidak diizinkan.');
  if (d.nilai === '__HAPUS__') delProp_(k);
  else {
    const v = String(d.nilai || '').trim();
    if (!v) return fail_('Nilai kosong — tidak ada yang diubah.');
    if (aturan.pola && !aturan.pola.test(v)) return fail_(aturan.pesan || 'Format tidak valid.');
    setProp_(k, v.slice(0, aturan.maks || 500));
  }
  const res = ok_({ kunci: k, ada: !!prop_(k), samar: samarkan_(prop_(k)) }, 'Tersimpan.');
  res.auditEntitas = 'Rahasia:' + k;
  res.auditDetail = d.nilai === '__HAPUS__' ? 'dihapus' : 'diperbarui';          // nilai tidak pernah dicatat
  return res;
}
// Saat menampilkan status: kirim { tokenAda: !!prop_('FONNTE_TOKEN'), token: samarkan_(prop_('FONNTE_TOKEN')) }
```
Rotasi kredensial darurat dari dashboard memakai pola yang sama tetapi menyimpan **hash** (`EMERGENCY_SALT` baru + `EMERGENCY_PASS_HASH`), memvalidasi kekuatan sandi, dan memanggil `revokeAll_('darurat')`.

### 7. Redaksi otomatis untuk log & audit
```js
const POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;
function redaksi_(o, d) {
  d = d || 0;
  if (o === null || typeof o !== 'object' || d > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, d + 1); });
  const out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], d + 1); });
  return out;
}
// Ringkasan payload untuk Audit_Log bila handler tidak memberi auditDetail sendiri
function ringkasData_(d) { try { const s = JSON.stringify(redaksi_(d || {})); return s.length > 300 ? s.slice(0, 297) + '…' : s; } catch (e) { return ''; } }
```
Pesan error untuk pengguna tidak pernah menyertakan nilai rahasia; `console.error` cukup memuat `e.message`.

### 8. Setup — bangkitkan sekali, jangan timpa
```js
function setupRahasia_() {
  secret_();                                             // SESSION_SECRET otomatis bila belum ada
  if (!prop_('EMERGENCY_PASS_HASH')) {
    const sandi = sandiAcak_(16), salt = Utilities.getUuid();
    setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali, rotasi setelah login pertama)');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
  }
}
function resetAksesDarurat() {                           // jalankan manual dari editor bila sandi hilang
  const p = sandiAcak_(16), salt = Utilities.getUuid();
  setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  delProp_('DARURAT_KUNCI_SAMPAI'); revokeAll_('darurat');
  Logger.log('🔐 Akses darurat baru → darurat / ' + p);
}
// Di setupAppEnvironment(): cari/buat spreadsheet & folder, lalu
//   setProps_({ SPREADSHEET_ID: ss.getId(), DRIVE_ROOT_FOLDER_ID: root.getId(), FOLDER_…: … });
//   setupRahasia_();
// Opsional: cerminkan HANYA Kelas B ke sheet AppConfig sebagai catatan baca-saja.
```

### 9. Frontend
```js
// js/config.js — satu-satunya nilai di frontend
window.APP_CONFIG = { GAS_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec' };

// Client ID diambil saat runtime, bukan di-hardcode
const cfg = await api('auth.config', {});
google.accounts.id.initialize({ client_id: cfg.data.googleClientId, callback: onGoogleCredential });

// Token sesi dikirim di body POST (bukan query string)
fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({ action, token: Sesi.token, data }) });
```
Token **sesi** boleh disimpan di `localStorage` karena berumur pendek dan bisa dicabut; rahasia **aplikasi** (Kelas A) tidak pernah menyentuh browser.

---

## Checklist audit sebelum app diserahkan

- [ ] `grep` repo frontend & backend tidak menemukan literal rahasia (lihat perintah di bawah). URL `/exec` di `config.js` adalah satu-satunya pengecualian.
- [ ] Tidak ada kolom/baris di Sheets yang berisi Kelas A (cek `AppConfig`, `Pengaturan`, `Audit_Log`).
- [ ] Simpan token lewat dashboard → respons, layar, dan `Audit_Log` hanya menampilkan versi tersamar.
- [ ] Ekspor JSON/backup tidak memuat Script Properties.
- [ ] Jalankan `setupAppEnvironment()` dua kali → `SESSION_SECRET` dan hash darurat **tidak berubah**.
- [ ] Login darurat salah 5× → terkunci 15 menit; berhasil → tercatat di Audit_Log.
- [ ] Rotasi kredensial darurat → sesi darurat lama ditolak. "Keluar dari semua perangkat" → token lama ditolak.
- [ ] Token Google dengan `aud` lain ditolak; email yang tidak terdaftar/nonaktif ditolak.
- [ ] Endpoint simpan rahasia menolak kunci di luar allowlist (uji `SESSION_SECRET`).
- [ ] Editor proyek Apps Script hanya orang tepercaya.

```bash
# literal mencurigakan (abaikan baris GAS_URL di js/config.js)
grep -RInE "(ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|sk-[A-Za-z0-9]{20,}|xox[bp]-|-----BEGIN [A-Z ]*PRIVATE KEY)" .
grep -RInE "(token|secret|password|sandi|api[_-]?key)\s*[:=]\s*['\"][A-Za-z0-9_\-]{12,}['\"]" --include=*.gs --include=*.js --include=*.html .
# pastikan semua akses lewat satu pintu
grep -RIn "getScriptProperties()" --include=*.gs . | grep -v "const PROPS"
```

---

## Anti-pola

| ❌ Jangan | ✅ Lakukan |
|---|---|
| `const FONNTE_TOKEN = 'abc123…'` di `.gs` | `prop_('FONNTE_TOKEN')` |
| Menyimpan token di sheet `Pengaturan` "biar mudah diubah" | Form dashboard → `apiRahasiaSimpan_` → Script Properties |
| `GOOGLE_CLIENT_ID` di-*hardcode* di `admin.html` | Ambil dari `auth.config` |
| Mengembalikan token utuh agar bisa "dilihat lagi" | Kembalikan `samarkan_()` + `ada: true` |
| Endpoint generik `setProperty(d.key, d.value)` | Allowlist kunci per rahasia |
| `audit: true` pada rute login / simpan rahasia tanpa `auditDetail` | Catat manual tanpa nilai, atau andalkan `redaksi_()` |
| Menyimpan kata sandi (walau "dienkripsi") | Hash iteratif + salt; sandi tidak bisa dibaca ulang |
| `Math.random()` untuk sandi/secret | `Utilities.getUuid()` + `computeDigest` |
| Token sesi di query string `?token=` | Di body POST |
| Menulis rahasia di panduan/README sebagai contoh | `XXXX` / `GANTI_…` |
| Membagikan proyek Apps Script ke banyak editor | Editor seminimal mungkin; panitia cukup akses dashboard |

---

## Rotasi & penanganan kebocoran

| Rahasia | Cara rotasi | Dampak |
|---|---|---|
| `SESSION_SECRET` | Jalankan `rotasiSecretSesi()` | Semua pengguna harus login ulang |
| `FONNTE_TOKEN` / API key lain | Buat token baru di layanan → simpan lewat dashboard → hapus token lama di layanan | Tidak ada |
| Kredensial darurat | Dashboard (Login & Keamanan) atau `resetAksesDarurat()` | Sesi darurat lama dicabut |
| `GOOGLE_CLIENT_ID` | Buat OAuth client baru (origin sama) → simpan → hapus client lama | Login berikutnya memakai client baru |
| `SPREADSHEET_ID` / folder | Bukan rahasia; pindah database lewat modul migrasi, lalu perbarui properti | — |

Bila curiga bocor: rotasi rahasia terkait → `rotasiSecretSesi()` → periksa `Audit_Log` (login, perubahan konfigurasi) → kurangi editor proyek.

---

## Teks siap tempel untuk PRD berikutnya

> **Penyimpanan Rahasia (Wajib Script Properties).** Seluruh rahasia (`SESSION_SECRET`, token/API key pihak ketiga, `EMERGENCY_USER`, `EMERGENCY_PASS_HASH` + `EMERGENCY_SALT`) dan konfigurasi identitas (`GOOGLE_CLIENT_ID`, `SPREADSHEET_ID`, `DRIVE_ROOT_FOLDER_ID`, `FOLDER_*`) disimpan di **Script Properties**, bukan di kode atau Sheets. Rahasia internal dibangkitkan otomatis oleh skrip setup; rahasia pihak ketiga diisi superadmin lewat dashboard dan hanya ditampilkan tersamar. Kata sandi disimpan sebagai hash + salt. Rahasia tidak pernah dikirim ke frontend, tidak dicatat di log/audit, dan dapat dirotasi dari dashboard.

## Bagian wajib di panduan instalasi

- Mana yang **otomatis** (SESSION_SECRET, ID spreadsheet/folder, kredensial darurat awal) dan **di mana melihatnya** (log setup → catat sandi darurat sekali).
- Mana yang **diisi pengguna** dan **lewat mana** (dashboard → Pengaturan/Konfigurasi), plus cadangan manual: Apps Script → ⚙️ Setelan Proyek → *Script Properties* → tambah/ubah.
- Langkah **rotasi** sandi darurat setelah login pertama.
- Peringatan: jangan bagikan spreadsheet database dan jangan menambah editor proyek Apps Script sembarangan.