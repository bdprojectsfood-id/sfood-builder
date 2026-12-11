# Mode Retrofit — Mempercepat App GAS Produksi yang Sudah Lambat

Berkas ini melengkapi `SKILL.md` (Prinsip 0–10). Dulu bernama skill `gas-scale-turbo`. Polanya terbukti mempercepat **Digital Product Hub v3.2 → v3.3** (500+ member aktif):

- Buka panel admin: 8 → 4 eksekusi server
- Buka ulang panel: 5 → 1 eksekusi
- Aksi simpan tidak lagi menunggu email/WA
- Blast tidak mengunci server
- Tulis Sheets per putaran blast: ±44.000 → ±150 sel
- **Tanpa satu pun sheet, kolom, atau baris diubah**

Pakai berkas ini untuk app yang **sudah produksi** dan mulai lambat. Untuk app baru, cukup terapkan Prinsip 0–10.

Semua komunikasi dan komentar kode dalam **Bahasa Indonesia**.

---

## 0. Aturan Emas (wajib, sebelum menyentuh kode)

1. **Data suci.** Jangan tambah, hapus, atau ubah sheet, kolom, atau baris kecuali user memerintahkan. Optimasi mengubah *cara kerja*, bukan *isi*.
2. **Endpoint dan URL tetap.** Nama aksi, bentuk respons, URL `/exec`, dan `config.js` tidak berubah. Field baru di respons boleh (mis. `ms`, `nq`, `v`, `cached`). Field lama jangan dihapus.
3. **Kompatibel silang.** Frontend baru harus jalan dengan backend lama, dan sebaliknya. Tulis matriks kompatibilitas di panduan.
4. **Sesi lama tetap berlaku.** Member tidak boleh dipaksa login ulang karena update.
5. **Ukur dulu, lalu buktikan.** Setiap klaim "lebih cepat" harus berupa angka (jumlah eksekusi, baca/tulis Sheets) dari pengujian, bukan tebakan.
6. **Fungsi setup sekali jalan** (mis. `setupVxx()`) hanya menyiapkan kunci, trigger, dan cache. Fungsi ini tidak pernah menulis ke spreadsheet dan aman dijalankan ulang.
7. **Keamanan tidak boleh turun.** Optimasi tidak boleh melonggarkan cek token, peran, atau kunci. Hasil yang di-cache hanya dilayani **setelah** cek akses lolos.

---

## 1. Alur kerja

1. **Pahami app.** Baca `Kode.gs` dan semua JS frontend. Petakan: rute (aksi → fungsi → sheet yang dibaca/ditulis), pemakaian lock, cache, trigger, notifikasi, sesi.
2. **Audit.** Pakai tabel gejala di Bagian 2. Hasilkan daftar temuan bernomor dan dampaknya. Minta persetujuan sebelum eksekusi bila user belum meminta langsung. Format laporan ada di "Alur Audit" pada `SKILL.md`.
3. **Backend.** Terapkan pola Bagian 3 lewat **skrip patch** (penggantian teks yang wajib cocok tepat 1×), bukan menulis ulang berkas. Tambahan besar diletakkan di satu bagian baru di akhir berkas.
4. **Frontend.** Terapkan pola Bagian 4.
5. **Uji.** Bagian 5 (simulator, regresi, browser).
6. **Panduan dan paket.** Bagian 6.

---

## 2. Tabel gejala (penyebab lambat paling umum)

| # | Gejala di kode | Dampak saat data besar | Perbaikan |
|---|---|---|---|
| A | Email/WA/UrlFetch dikirim **di dalam** request atau **sambil memegang lock** | User menunggu 1–3 dtk per notifikasi; aksi user lain antre/gagal | 3.3 |
| B | Blast atau batch panjang memegang `LockService` berdurasi menit | Semua aksi simpan macet selama blast | 3.4 |
| C | Setiap aksi tulis menghanguskan cache **global** (semua user) | Server terus membangun ulang cache ratusan member | 3.1 |
| D | Nilai cache > 100 KB (indeks akses, katalog besar) → `put` gagal diam-diam | Cache tidak pernah terisi, Sheets dibaca setiap request | `CacheX` (P4) |
| E | Menu admin (dashboard, CRM, pesanan) membaca Sheets setiap dibuka | Superadmin lambat, makin lambat seiring data | 3.2 |
| F | Status sistem (Drive/kuota/ukuran DB) dihitung ulang setiap buka dashboard | +2–5 dtk tiap buka | 3.2 |
| G | Sesi disimpan per login di Script Properties (batas 500 KB) | Lama-lama penuh → semua orang logout | 3.6 |
| H | Update beberapa sel dengan menulis ulang **seluruh** sheet | Puluhan ribu sel per operasi | P7 |
| I | Frontend memanggil beberapa aksi baca berurutan atau dobel | Banyak eksekusi + cold start | 4.1–4.3 |
| J | Polling tetap (tiap 10–20 dtk) walau admin tidak di depan layar | Beban server sia-sia | 4.6 |
| K | Tabel DataTables dibangun ulang tiap render/filter | UI tersendat pada ratusan baris | `upsertTable` (P2) |
| L | Tidak ada pengukuran waktu server | Tidak tahu bagian mana yang lambat | P0 |

---

## 3. Pola backend (Kode.gs)

Pola yang sudah ada di `SKILL.md` tidak diulang di sini: pengukur `ms` (P0), `CacheX` dan `ver/bump` dasar (P4), tulis di luar jalur baca (P5), idempotensi dan `ctx.after` (P6), tulis blok (P7), token HMAC (P10 → `gas-rahasia-script-properties`).

### 3.1 Invalidasi selektif (bukan global)

Jangan menghapus kunci satu per satu, dan jangan menaikkan versi global untuk setiap tulis. **Naikkan versi lingkup yang terdampak saja.**

```javascript
function vers_(scopes) { /* getAll 'ver_<scope>', buat bila belum ada (TTL 6 jam) */ }
function bump(scope) { CacheService.getScriptCache().put('ver_' + scope, String(Date.now()) + Math.floor(Math.random() * 1000), 21600); }
function bumpUser_(email) { if (email) bump('u_' + email.toLowerCase()); }

// kunci cache beranda member = versi global + versi user
function bootKey_(email) { const v = vers_(['global', 'u_' + email]); return 'boot_' + v[0] + '_' + v[1] + '_' + email; }
```

Petakan setiap aksi tulis ke lingkup yang benar-benar terdampak:

```javascript
const ADMIN_SCOPES = {
  saveLead: [], generateKey: [], createBlast: [],          // tidak mengubah tampilan member
  verifyOrder: [], grantBulk: [], updateMember: [],        // per-member → bumpUser_() di fungsinya
  saveProduct: ['global', 'prod'], saveSettings: ['global']
};  // aksi yang tidak terdaftar → ['global'] (default aman = perilaku lama)
```

### 3.2 Cache hasil menu admin (versi `adm`)

```javascript
const ADMIN_CACHE = { dashboard: 1, crm: 1, ordersAdmin: 1, productsAdmin: 1 /* ...rute baca tanpa parameter */ };
function runRoute_(action, route, ctx, data) {              // dipanggil SETELAH cek peran lolos
  if (!ADMIN_CACHE[action]) return route.fn(ctx, data);
  const key = 'ac_' + action + '_' + vers_(['adm'])[0];
  if (!(data && data._fresh)) { const hit = CacheX.get(key); if (hit && hit.success) { hit.cached = true; return hit; } }
  const res = route.fn(ctx, data);
  if (res && res.success) CacheX.put(key, res, 600);
  return res;
}
// di router, setelah aksi TULIS sukses (dari admin, member, maupun publik):
function afterWrite_(action, ctx, d) { if (!NO_ADM_BUMP[action]) bump('adm'); /* + lingkup lain */ }
```

- **Hanya** rute yang hasilnya tidak bergantung pada parameter atau pengguna boleh masuk `ADMIN_CACHE`.
- Cache hanya dilayani **setelah** router memeriksa peran. Jangan memindahkan pembacaan cache ke sebelum cek akses.
- `_fresh: true` dari tombol **Segarkan** = baca ulang Sheets (untuk edit langsung di spreadsheet).
- Aksi yang mengubah isi kartu status sistem → hapus cache status sistem.

### 3.3 Antrean notifikasi (email/WA keluar dari jalur respons)

Kerangka berikut perlu disesuaikan dengan app (nama variabel dan fungsi notifikasi).

```javascript
let _IN_WEB = false; const _NQ = [];
function notifGate_(fnName, args) {       // panggil di awal setiap fungsi notify*
  if (_NOTIF_DIRECT) return false;          // sedang dikirim pekerja
  if (_IN_WEB) { _NQ.push({ f: fnName, a: args }); return true; }
  if (_LOCK_DEPTH > 0) { _AFTER.push(() => callNotif_(fnName, args)); return true; }  // trigger: setelah lock
  return false;
}
// akhir doPost: simpan _NQ ke cache (lock singkat); gagal → kirim langsung (perilaku lama)
// bila aksi GAGAL di tengah → _NQ dikosongkan (notifikasi batal, sama seperti dulu)
// respons membawa res.nq = jumlah antrean → frontend memanggil rute publik 'drain'
// cadangan: trigger keepWarm (1 mnt) & blastWorker (5 mnt) ikut drain
```

Aturan rute `drain` (publik, jadi harus ketat):
- Antrean berisi pekerjaan yang **dibuat server sendiri**. `drain` tidak menerima isi pesan atau penerima dari klien.
- Cek antrean kosong → langsung kembali **tanpa lock**.
- Ambil maks. 15 pekerjaan di bawah lock singkat. Kirim di luar lock. Kembalikan sisa bila waktu habis.
- Respons hanya jumlah (`left`), tanpa isi antrean.

### 3.4 Lock pendek, kerja berat di luar lock

- Lock hanya untuk baca-ubah-tulis sheet. Pakai `tryLock`/`waitLock` dengan batas waktu. Notifikasi dan UrlFetch **setelah** lock dilepas.
- Proses panjang (blast) memakai **lease** di cache (satu pengirim aktif), bukan memegang script lock:

```javascript
function acquireBlastLease_(sec) {  // di bawah lock singkat: cek 'blast_lease', set dengan TTL sec
}
// kirim per penerima TANPA lock → lalu tulis hasil sekali di lock singkat
```

### 3.5 Batch endpoint yang ikut cache

`apiBatch` (P3) memanggil rute lewat `runRoute_` agar hasil menu admin ikut cache. Maks. 10 aksi **baca**, cek peran per aksi.

### 3.6 Migrasi sesi lama ke token HMAC

Kode token ada di `gas-rahasia-script-properties`. Untuk app yang masih menyimpan sesi per login di Properties:
- Token lama (tanpa awalan versi) tetap divalidasi cara lama sampai kedaluwarsa.
- Logout: tandai tanda tangan di cache (`rvt_<sig>`). Token admin berumur panjang juga dicatat di Properties.
- Blokir atau ganti email: `REV_<ID> = now`. Token dengan `issuedAt < REV` ditolak. Bersihkan otomatis setelah masa sesi terlama.
- Belum ada secret (setup belum dijalankan) → fallback ke sesi lama, app tetap jalan.

### 3.7 Sistem warmup 3 lapis

```javascript
// (1) doGet ?w=pub|admin → warmCaches_(scope) — TIDAK mengembalikan data, dibatasi 1×/60 dtk per lingkup
// (2) trigger keepWarm tiap 1 menit: warmCaches_('tick') + drain antrean bila ada
// (3) blastWorker 5 menit: warmCaches_('worker') — data admin ikut dipanaskan bila 'adm_active' (admin aktif 30 mnt terakhir)
function warmCaches_(scope) {
  const c = CacheService.getScriptCache(), flag = 'warm_' + scope;
  if (scope !== 'setup' && c.get(flag)) return 'skip';
  c.put(flag, '1', scope === 'tick' ? 50 : scope === 'worker' ? 240 : 60);
  // step: settings, katalog, bootstrap publik, indeks akses, helpdesk, pengumuman
  // + bila admin: runRoute_ untuk menu inti & systemStatus
  c.put('warm_last', JSON.stringify({ at: new Date().toISOString(), scope: scope }), 21600);
}
```

Sediakan fungsi editor:
- `setupVxx()`: secret, trigger, bersihkan cache, warm, log. **Tanpa tulis sheet.**
- `matikanKeepWarm()` (set `KEEP_WARM=off`) dan `nyalakanKeepWarm()`.
- `cekPerforma()`: status cache HANGAT/dingin, antrean, trigger, ukuran Script Properties.
- `installTriggers()` menghormati `KEEP_WARM=off`.

**Kuota:** trigger runtime ±90 mnt/hari (@gmail) atau ±6 jam (Workspace). `keepWarm` memakai ±10–20 mnt/hari. Selalu sebutkan ini di panduan.

---

## 4. Pola frontend

### 4.1 Dedupe baca in-flight + epoch tulis

```javascript
const _inflight = {}; let _writeEpoch = 0;
async function api(action, data, opts) {
  if (!READ_ACTIONS.test(action)) { _writeEpoch++; return apiRun(action, data, opts, false); }
  const k = _writeEpoch + '|' + action + '|' + token + '|' + JSON.stringify(data || {});
  if (_inflight[k]) return _inflight[k];            // permintaan identik menumpang
  const p = apiRun(action, data, opts, true); _inflight[k] = p;
  p.then(() => delete _inflight[k], () => delete _inflight[k]);
  return p;
}
```
Epoch mencegah baca **sesudah** simpan menumpang baca lama (data basi).

### 4.2 Penggabung batch otomatis

```javascript
const Batcher = { q: null,
  add(action, data) { return new Promise(res => { if (!this.q) { this.q = []; setTimeout(() => this.flush(), 0); } this.q.push({ action, data: data || {}, res }); }); },
  flush() { /* gabung identik; aksi sama + data beda → panggilan terpisah; ≤10 per batch;
              1 aksi → api(action); >1 → api('batch', {calls}); bagikan hasil per aksi */ }
};
function apiQ(action, data) { return Batcher.add(action, data); }
```
Semua `Admin.fetch()` lewat `apiQ` → `fetch('orders'); fetch('dashboard')` otomatis jadi 1 eksekusi. Sediakan `fetchMany(actions, payload)`.

### 4.3 Pembuka panel dalam 1 batch

Bila halaman menunggu pustaka (DataTables/Chart), **tunggu pustaka yang sama sebelum prefetch** agar permintaan halaman + menu inti jatuh di tik yang sama. Tampilan tetap instan dari cache lokal (SWR). Menu sekunder diprefetch saat `requestIdleCallback`.

### 4.4 Kesegaran per jenis data

Pola SWR ada di P2. Atur batas kesegarannya per jenis data:
- Admin: 30 dtk.
- Data publik untuk user login: 10 mnt.
- Status sistem: 5 mnt.
- Tombol **Segarkan** mengirim `_fresh: true`. Menu lain ditandai `stale` dan diambil segar saat dibuka.

### 4.5 Antrean notifikasi dan warmup dari browser

- Respons berisi `nq > 0` → `scheduleDrain()` (debounce 400 ms, POST `drain`, ulang maks. 3× bila `left > 0`).
- `warmUpServer('pub'|'admin')` = GET `?w=...` mode `no-cors`, maks. 1×/4 mnt per lingkup (sessionStorage). Panggil saat: tamu membuka situs, form login dibuka, tab Superadmin dipilih. Tidak perlu untuk user login (panggilan datanya sudah memanaskan).

### 4.6 Polling adaptif

```javascript
const Activity = { at: Date.now(), last: {},
  init() { ['pointerdown','keydown','wheel','touchstart','focus'].forEach(ev => addEventListener(ev, () => this.at = Date.now(), { passive: true })); },
  idle() { return Date.now() - this.at > 120000; },
  due(key, activeMs, idleMs) {
    if (document.visibilityState !== 'visible') return false;
    if (Date.now() - (this.last[key] || 0) < (this.idle() ? idleMs : activeMs) - 500) return false;
    this.last[key] = Date.now(); return true;
  } };
// setInterval pendek + gate: if (Activity.due('live', 15000, 60000)) tick();
```
Polling progres (blast) cepat hanya bila ada proses berjalan. Cegah tumpukan request dengan flag `busy`.

### 4.7 Cache-busting

Naikkan `?v=x.y` semua aset lokal di `index.html`. Modul yang dimuat dinamis mewarisi query dari `core.js`.

---

## 5. Pengujian (wajib sebelum menyerahkan)

1. **Simulator GAS di Node** (`vm`): SpreadsheetApp, CacheService (batas 100 KB/nilai), Properties (batas 500 KB), Lock **non-reentrant** (bocor atau bersarang = error), UrlFetch/Gmail tiruan yang mencatat pengiriman dan apakah terjadi saat lock dipegang. Setiap eksekusi = konteks VM baru (global direset seperti GAS). Contoh simulator: `gas-pro-api-2/references/uji/mock.js`.
2. **Seed data realistis besar** (mis. 500 user, 2.500 akses, 5.000 antrean, 600 sesi lama).
3. **Uji perilaku** versi lama vs baru: token lama diterima, setup tidak menulis sheet dan idempoten, blokir mencabut token, notifikasi tidak dikirim saat lock, jumlah baca/tulis turun. Cetak tabel perbandingan.
4. **Uji regresi**: skenario panjang identik di versi lama dan baru. Bandingkan SEMUA sheet (normalisasi tanggal/uuid/ID acak), hasil tiap langkah, dan jumlah email/WA. Target: **0 perbedaan**.
5. **Uji keamanan**: hasil cache tidak dilayani tanpa token valid. Peran yang salah tetap `FORBIDDEN` walau hasilnya ada di cache. `drain` tidak bisa dipakai mengirim pesan buatan klien.
6. **Uji browser (Playwright + Chromium)**: server lokal yang menjalankan `Kode.gs` lewat simulator di `/exec`, rute CDN ke `node_modules`, sesi admin disuntik ke localStorage. Hitung eksekusi per skenario (buka panel, buka ulang, pindah menu, aksi simpan, Segarkan). Cek tidak ada error JS. Ulangi dengan **frontend baru + backend lama** untuk bukti kompatibilitas.
7. Bangun ulang `Kode.gs` dari pipeline (asli → patch → bagian baru) dan pastikan identik dengan berkas yang diuji.

---

## 6. Panduan dan paket untuk user

Paket zip: `PANDUAN-UPDATE-vX.md`, `backend/Kode.gs`, `frontend/<folder>/` (struktur utuh, `config.js` tidak diubah), `catatan-teknis/*.diff`. Simpan salinannya ke Project (folder `Versi X/`). Untuk deploy frontend, ikuti kontrak ZIP di `github-pages-deploy-guide`.

Isi panduan (bahasa awam):

1. Jaminan data aman dan apa yang TIDAK berubah.
2. Tabel sebelum/sesudah (angka hasil uji; sebut bahwa diukur di simulator).
3. Penjelasan warmup 3 lapis. Jujur: menjamin cache, bukan menjamin mesin selalu hangat.
4. Urutan update dan matriks kompatibilitas (backend dulu disarankan).
5. Backend: cadangkan kode → tempel → Simpan → jalankan `setupVxx` sekali (beri contoh log) → **Deploy → Manage deployments → ✏️ Edit → New version** (jangan New deployment) → cek `/exec?w=admin` dan menu Triggers.
6. Frontend: salin berkas ke folder repo (jangan upload lewat web GitHub) → `git status` → `git add .` → `git commit -m "..."` → `git push` → tunggu Vercel/Pages → Ctrl+Shift+R.
7. Cek setelah update: kartu status, `Perf.table()`, uji satu aksi.
8. Perilaku baru: data basi ≤10 mnt untuk edit langsung di Sheets (+ tombol Segarkan); notifikasi terkirim beberapa detik kemudian; jangan hapus `SESSION_SECRET`.
9. Kuota trigger dan `matikanKeepWarm`.
10. Rollback: matikan keepWarm dulu, kosongkan antrean, tempel kode lama, deploy versi baru. User yang login setelah update perlu login ulang sekali.
11. Tabel kendala umum.
12. Ringkasan hasil uji.

---

## 7. Jebakan yang pernah terjadi

- Cache hasil admin **tidak boleh** untuk rute yang bergantung parameter (kunci tidak memuat data).
- Halaman yang menunggu pustaka membuat fetch-nya jatuh di tik berbeda → dobel. Solusi: tunggu pustaka sebelum prefetch dan cek `pending` di `load()`.
- Dedupe tanpa epoch tulis → data basi setelah simpan.
- Setelah simpan pengaturan publik, paksa segarkan data publik (abaikan kesegaran).
- Cache status sistem harus dibuang saat token WA, trigger, atau blast berubah.
- `keepWarm` yang sengaja dimatikan jangan ditampilkan sebagai error.
- Trigger menjalankan kode TERSIMPAN (bukan versi deployment). Ini penting saat rollback.
