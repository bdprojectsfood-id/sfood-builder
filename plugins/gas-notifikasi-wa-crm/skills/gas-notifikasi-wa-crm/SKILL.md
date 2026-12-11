---
name: "gas-notifikasi-wa-crm"
description: "Modul notifikasi WA Fonnte + Email untuk app GAS: saklar on/off, matriks event, blast per batch 10/20/50, deteksi nomor WA, plus CRM kontak Nama-Email-WA."
---

# GAS Notifikasi WA (Fonnte) + Email + CRM Kontak

Modul siap-pasang untuk aplikasi web Google Apps Script (GAS) — baik pola **GAS REST API + frontend statis** (GitHub Pages / Vercel / Blogger, skill `gas-pro-api` / `gas-pro-api-2`) Pola ini terbukti di produksi pada SIM Asrama v6.1 STIS Al Wafa (66 uji backend + uji end-to-end Chromium lulus).

Semua komunikasi, komentar kode, label UI, dan panduan dalam **Bahasa Indonesia**.

## Kapan dipakai

User meminta salah satu dari:
- "modul notifikasi", "WA gateway", "Fonnte", "notifikasi email", "blast WA", "broadcast WhatsApp", "kirim WA massal", "cek nomor WA"
- "aktif/nonaktif notifikasi", "pilih notifikasi apa saja yang dikirim"
- "CRM", "data kontak", "monitoring pendaftar/siswa/mahasiswa/customer/member", "database nomor WA"

**Aturan wajib skill ini:** setiap kali modul notifikasi diminta, **CRM Kontak ikut dibangun** (Bagian 7), disesuaikan dengan entitas app (pendaftar, siswa, mahasiswa, customer, member, wali, jamaah, donatur, dst). Fokus CRM = **Nama · Email · WhatsApp**.

Padukan dengan: `gas-instant-ux-pro` (antrean + batch = respons instan), `gas-pro-api-2` (RBAC & envelope JSON), `gas-migrasi-database` (kontak dari app lama).

---

## 0. Langkah kerja (urutan WAJIB)

1. **Audit app target.** Baca `Config`/`Kode.gs` yang ada: daftar sheet, kolom nama/email/HP tiap entitas, role RBAC, fungsi yang menandai "kejadian penting" (daftar, verifikasi, tagihan, pembayaran, status, dsb). Jangan menebak nama kolom.
2. **Susun 2 registry** di Config (Bagian 2): `NOTIF_EVENTS` (kejadian → template) dan `SUMBER_KONTAK` (tabel → kolom nama/email/HP → segmen). Tunjukkan dulu ke user dalam bentuk tabel bila entitas/kejadian ambigu.
3. Tambah **4 sheet**: `AntrianNotif`, `BlastWA`, `CRM_Kontak`, `CRM_Interaksi` (Bagian 3) — aditif, naikkan `SCHEMA_VERSION`.
4. Tulis `Notifikasi.gs` (Bagian 4) + `CRM.gs` (Bagian 7) + route & RBAC (Bagian 5).
5. **Kaitkan hook** `kirimNotif_()` ke fungsi kejadian yang ada (Bagian 4.3) — satu baris per kejadian, tidak mengubah logika lama.
6. Frontend: menu **WhatsApp & Notifikasi** (3 tab) + menu **CRM Kontak** (Bagian 6 & 7.4).
7. Setup: pasang trigger 1 menit, scope `script.send_mail` + `script.external_request` di manifest.
8. Uji dengan mock (Bagian 9), lalu tulis panduan singkat untuk user (Bagian 10).

---

## 1. Prinsip arsitektur (jangan dilanggar)

| # | Prinsip | Alasan |
|---|---|---|
| 1 | **Antrean, bukan kirim langsung.** Aksi admin hanya menulis baris ke `AntrianNotif` (1× `setValues`). Trigger tiap 1 menit yang mengirim. | UrlFetch ke Fonnte 0,5–2 dtk; tombol admin harus tetap instan (gas-instant-ux). Gagal kirim tidak menggagalkan transaksi utama. |
| 2 | **Dua lapis saklar:** saklar utama per kanal (`NOTIF_WA_AKTIF`, `NOTIF_EMAIL_AKTIF`) + **matriks per event** (`NOTIF_MATRIKS` JSON: `{EVENT:{wa,email,pesan?,subjek?}}`). | User bisa mematikan semua sekaligus, atau hanya "tagihan via email". |
| 3 | **Token Fonnte di Script Properties**, bukan di sheet, tidak pernah dikirim ke browser (tampil ter-mask `ABCD••••xyz`). | Spreadsheet sering dibagikan ke banyak orang. |
| 4 | **Nomor dinormalisasi di 3 titik:** saat simpan (`hp08_` → `08…`), saat baca (Sheets menghapus 0 di depan), saat kirim (`hp62_` → `62…`). Kolom HP diformat teks `@` di setup. | Jebakan paling sering: `0812…` tersimpan sebagai angka `812…`. |
| 5 | **Blast = antrean dengan `BlastID`.** Tiap putaran trigger mengirim **1 batch** (10/20/50) per blast; tombol "Kirim batch berikutnya" memproses seketika. Jeda antarpesan diteruskan ke Fonnte (`delay`, boleh acak `3-8`). | Anti-banned WhatsApp; tetap jalan walau tab ditutup. |
| 6 | **1 request per batch** memakai parameter Fonnte `data` (pesan berbeda per nomor). Bila ditolak → **fallback otomatis** 1 request per pesan via `UrlFetchApp.fetchAll` (paralel). | Hemat kuota UrlFetch & waktu. |
| 7 | **Penunjuk antrean** (`ANTRIAN_MULAI` di Properties) + flag `ANTRIAN_ADA`. Trigger langsung keluar bila kosong; hanya membaca baris sejak penunjuk. | Antrean tumbuh ratusan ribu baris; kuota trigger 90 menit/hari (akun gratis). |
| 8 | **Deteksi nomor WA** via Fonnte `/validate` maks 50 nomor/panggilan; hasil disimpan ke kolom `StatusWA` (`Terdaftar`/`Tidak Terdaftar`) + `CekWAAt` di tabel sumber **dan** CRM. Pendaftar baru dicek otomatis tiap ±10 menit. | Hemat kuota blast; data kontak makin bersih. |
| 9 | **Opt-out dihormati.** Kontak `OptOut = YA` di CRM tidak pernah masuk blast (notifikasi transaksional tetap boleh). | Etika & mencegah laporan spam. |
| 10 | **RBAC server-side** + gender/unit scope bila app punya (mis. admin putra hanya melihat kontak putra). | Menyembunyikan menu bukan keamanan. |

---

## 2. Registry di Config.gs

### 2.1 `NOTIF_EVENTS` — daftar kejadian yang bisa diaktif/nonaktifkan

Sesuaikan dengan app. Satu entri per kejadian yang **benar-benar terjadi** di kode.

```javascript
/**
 * Placeholder: {nama} {institusi} {link} + variabel khusus tiap event.
 * wa/email = default kanal (bisa diubah admin di matriks).
 */
const NOTIF_EVENTS = {
  PENDAFTARAN_MASUK:    { label: 'Pendaftaran diterima sistem', wa: true, email: true,
    subjek: 'Pendaftaran Diterima Sistem',
    pesan: 'Assalamu\'alaikum {nama},\nPendaftaran Anda kami terima dengan kode *{kode}*. Cek status: {link}\n— {institusi}' },
  PENDAFTARAN_DITERIMA: { label: 'Pendaftar diterima', wa: true, email: true,
    subjek: 'Selamat, Anda Diterima',
    pesan: 'Selamat {nama}! 🎉\nLogin: {link}\nUsername: *{username}*\nSandi awal: *{sandi}*\n— {institusi}' },
  TAGIHAN_TERBIT:       { label: 'Tagihan terbit', wa: true, email: false,
    subjek: 'Tagihan {periode}',
    pesan: 'Assalamu\'alaikum {nama},\nTagihan *{periode}* sebesar *{jumlah}*, jatuh tempo {jatuhTempo}.\n— {institusi}' },
  PEMBAYARAN_VERIFIKASI:{ label: 'Pembayaran diverifikasi / ditolak', wa: true, email: true,
    subjek: 'Status Pembayaran', pesan: 'Pembayaran {periode}: *{status}*.\n{catatan}\n— {institusi}' }
  // … contoh lain per domain: PESANAN_DIKIRIM, JADWAL_UJIAN, NILAI_TERBIT, SURAT_SELESAI,
  //     DONASI_DITERIMA, KEHADIRAN_ALPA, PENGINGAT_JATUH_TEMPO, AKUN_DIBUAT, RESET_SANDI
};
```

Contoh pemetaan per jenis app (pilih yang relevan):

| Jenis app | Event yang biasanya ada |
|---|---|
| Pendaftaran / PMB / asrama | pendaftaran masuk, diterima, revisi/ditolak, penempatan, tagihan, pembayaran |
| Toko / UMKM / katalog | pesanan baru, pembayaran dikonfirmasi, pesanan dikirim (resi), pesanan selesai |
| Akademik / sekolah | akun dibuat, jadwal, nilai terbit, presensi alpa, pengumuman |
| Persuratan | pengajuan masuk, disetujui, ditolak, surat siap diunduh |
| Lembaga sosial / LAZ | donasi diterima + kuitansi, laporan penyaluran |
| Membership / kelas online | akses produk dibuka, kode akses, pengingat perpanjangan |

### 2.2 `SUMBER_KONTAK` — sumber data CRM

```javascript
/**
 * Tiap sumber = satu tabel entitas. CRM menyatukan semuanya menjadi 1 daftar kontak.
 * hp boleh lebih dari satu kolom (mis. wali): buat sumber terpisah dengan segmen berbeda.
 */
const SUMBER_KONTAK = {
  pendaftar: { tabel: 'Pendaftar', id: 'PendaftarID', nama: 'NamaLengkap', email: 'Email', hp: 'NoHP',
               segmen: 'Pendaftar', status: 'Status', gender: 'JenisKelamin', info: ['NIM', 'Prodi'] },
  penghuni:  { tabel: 'Penghuni', id: 'PenghuniID', nama: 'NamaLengkap', email: 'Email', hp: 'NoHP',
               segmen: 'Penghuni', status: 'Status', gender: 'JenisKelamin', info: ['NIM', 'KamarID'] },
  wali:      { tabel: 'Penghuni', id: 'PenghuniID', nama: 'NamaWali', email: '', hp: 'NoHPWali',
               segmen: 'Wali', status: 'Status', gender: 'JenisKelamin', info: ['NamaLengkap'] },
  staf:      { tabel: 'Users', id: 'UserID', nama: 'NamaLengkap', email: 'Email', hp: 'NoHP',
               segmen: 'Staf', status: 'Status', filter: function (r) { return r.Role !== 'PNG'; } }
};
```

Ganti label segmen sesuai istilah user: Customer, Member, Siswa, Mahasiswa, Alumni, Jamaah, Donatur, Mitra.

### 2.3 Seed Pengaturan (ditambah idempoten oleh `setup()`)

```javascript
['NOTIF_WA_AKTIF',      'TIDAK', 'YA/TIDAK — saklar utama WhatsApp (Fonnte)'],
['NOTIF_EMAIL_AKTIF',   'TIDAK', 'YA/TIDAK — saklar utama Email'],
['NOTIF_MATRIKS',       '',      'JSON matriks event × kanal (diatur dari menu)'],
['WA_BATCH_DEFAULT',    '20',    'Ukuran batch blast (10/20/50)'],
['WA_JEDA_DETIK',       '5',     'Jeda antarpesan, boleh acak "3-8"'],
['WA_DETEKSI_OTOMATIS', 'YA',    'Cek otomatis nomor kontak baru terdaftar WA'],
['EMAIL_NAMA_PENGIRIM', 'Nama App', 'Nama pengirim email'],
['APP_URL',             '',      'URL app untuk {link} — terisi otomatis saat admin login'],
['CRM_SYNC_MENIT',      '30',    'Interval sinkron otomatis CRM dari tabel sumber']
```

---

## 3. Skema sheet (tambahkan di AKHIR SCHEMA)

```javascript
AntrianNotif: { prefix: 'ANT', cols: ['AntrianID','Kanal','Tujuan','NamaPenerima','Subjek','Pesan','Event',
  'RefID','BlastID','Status','Percobaan','Respon','DibuatPada','DikirimPada'] },          // Status: Antri|Terkirim|Gagal|Batal
BlastWA:      { prefix: 'BLW', cols: ['BlastID','Judul','Pesan','Sasaran','Total','Terkirim','Gagal','UkuranBatch',
  'JedaDetik','Status','DibuatOleh','Tanggal','SelesaiPada'] },                            // Status: Berjalan|Selesai|Dihentikan
CRM_Kontak:   { prefix: 'KTK', cols: ['KontakID','Nama','Email','NoWA','Segmen','Sumber','RefID','Tag','StatusWA',
  'CekWAAt','EmailValid','OptOut','Catatan','JumlahPesan','TerakhirDihubungi','Info','DibuatPada','DiperbaruiPada'] },
CRM_Interaksi:{ prefix: 'INT', cols: ['InteraksiID','KontakID','Kanal','Arah','Ringkasan','RefID','Oleh','Tanggal'] }
```

Kolom tambahan di tabel sumber yang punya HP: `StatusWA`, `CekWAAt` (append di akhir). Kolom HP diformat `@` di setup. Prefix jangan bentrok dengan tabel lain (cek dulu).

---

## 4. Backend `Notifikasi.gs`

### 4.1 Helper wajib (letakkan di Kode.gs bila belum ada)

```javascript
function hp08_(v) {                       // tampilan & simpan: 08…
  let s = String(v == null ? '' : v).trim().replace(/\.0+$/, '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
  if (!s) return '';
  if (s.indexOf('62') === 0) s = '0' + s.substring(2); else if (s.indexOf('8') === 0) s = '0' + s;
  return s;
}
function hp62_(v) { const s = hp08_(v); return s ? (s[0] === '0' ? '62' + s.substring(1) : s) : ''; }
function hpValid_(v) { return /^08\d{8,12}$/.test(hp08_(v)); }
function emailValid_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '').trim()); }
function isiTemplate_(tpl, v) {
  return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? '' : String(v[k]); });
}
```

Bila app memakai `DB.all()` dengan normalisasi per kolom, pastikan kolom `NoHP/NoWA/NoHPWali` selalu lewat `hp08_` saat dibaca.

### 4.2 Konfigurasi & matriks

```javascript
const FONNTE_API = 'https://api.fonnte.com';
function waAktif_()    { return setting_('NOTIF_WA_AKTIF', 'TIDAK') === 'YA' && !!PROPS.getProperty('FONNTE_TOKEN'); }
function emailAktif_() { return setting_('NOTIF_EMAIL_AKTIF', 'TIDAK') === 'YA'; }

function matriksNotif_() {
  let simpan = {};
  try { simpan = JSON.parse(setting_('NOTIF_MATRIKS', '') || '{}') || {}; } catch (e) {}
  const out = {};
  Object.keys(NOTIF_EVENTS).forEach(function (k) {
    const d = NOTIF_EVENTS[k], s = simpan[k] || {};
    out[k] = { kode: k, label: d.label,
      wa: s.wa !== undefined ? !!s.wa : d.wa, email: s.email !== undefined ? !!s.email : d.email,
      subjek: s.subjek || d.subjek, pesan: s.pesan || d.pesan, subjekDefault: d.subjek, pesanDefault: d.pesan };
  });
  return out;
}
```

`notif.configSave` menerima `{waAktif, emailAktif, token, batchDefault(10|20|50), jeda(/^\d{1,3}(-\d{1,3})?$/), deteksiOtomatis, namaPengirim, appUrl, matriks}`:
- token `''` = tidak diubah, `'__HAPUS__'` = hapus → `PROPS.setProperty('FONNTE_TOKEN', …)`.
- Tolak `waAktif:true` bila token kosong.
- Matriks disimpan hanya selisih dari default (template yang sama dengan default tidak disimpan).
- Setelah simpan: `pasangTriggerAntrian_()` lalu kembalikan `svcNotifConfig()` (token hanya versi mask).

### 4.3 Antrean — satu-satunya pintu kirim notifikasi otomatis

```javascript
/** Dipanggil dari modul mana pun. Tidak pernah melempar error ke pemanggil. */
function kirimNotif_(event, penerima, vars, refId) {
  return kirimNotifBatch_(event, [{ penerima: penerima, vars: vars, refId: refId }]);
}

function kirimNotifBatch_(event, daftar) {
  try {
    const waOn = waAktif_(), emOn = emailAktif_();
    if (!waOn && !emOn) return 0;
    const m = matriksNotif_()[event];
    if (!m || (!m.wa && !m.email)) return 0;
    const dasar = { institusi: setting_('NAMA_INSTITUSI', ''), link: setting_('APP_URL', '') };
    const rows = [];
    daftar.forEach(function (d) {
      const p = d.penerima || {}, v = Object.assign({}, dasar, { nama: p.nama || 'Bapak/Ibu' }, d.vars || {});
      if (waOn && m.wa && hpValid_(p.hp))
        rows.push(barisAntrian_('WA', hp62_(p.hp), p.nama, '', isiTemplate_(m.pesan, v), event, d.refId, ''));
      if (emOn && m.email && emailValid_(p.email))
        rows.push(barisAntrian_('EMAIL', String(p.email).trim(), p.nama, isiTemplate_(m.subjek, v),
                                isiTemplate_(m.pesan, v), event, d.refId, ''));
    });
    if (!rows.length) return 0;
    const ids = reserveIds_('AntrianNotif', rows.length);
    rows.forEach(function (r, i) { r.AntrianID = ids[i]; });
    DB.appendBatch('AntrianNotif', rows);          // 1× setValues
    PROPS.setProperty('ANTRIAN_ADA', '1');
    return rows.length;
  } catch (e) { console.error('kirimNotif_ (tidak fatal): ' + e.message); return 0; }
}

function barisAntrian_(kanal, tujuan, nama, subjek, pesan, event, refId, blastId) {
  return { AntrianID: '', Kanal: kanal, Tujuan: tujuan, NamaPenerima: nama || '', Subjek: subjek || '',
    Pesan: pesan, Event: event || '', RefID: refId || '', BlastID: blastId || '', Status: 'Antri',
    Percobaan: 0, Respon: '', DibuatPada: nowIso_(), DikirimPada: '' };
}
```

Hook di fungsi lama — **1–3 baris**, setelah transaksi berhasil:

```javascript
// di svcRegVerify setelah akun dibuat
kirimNotif_('PENDAFTARAN_DITERIMA', { nama: row.NamaLengkap, hp: row.NoHP, email: row.Email },
            { username: username, sandi: sandi }, pngId);
// di penerbitan tagihan massal → pakai kirimNotifBatch_ (1 tulis untuk ratusan penerima)
```

Untuk proses massal (terbit 500 tagihan) **selalu** `kirimNotifBatch_`, jangan loop `kirimNotif_`.

### 4.4 Prosesor antrean (target trigger — nama TANPA garis bawah)

Alur `prosesAntrianNotif(opsi)`:
1. Bila `!opsi.paksa && ANTRIAN_ADA !== '1'` → jalankan `deteksiWAOtomatis_()` + sinkron CRM terjadwal, lalu keluar.
2. `LockService.tryLock(8000)`; gagal → `{info:'prosesor sedang berjalan'}`.
3. Baca baris dari `ANTRIAN_MULAI` s/d `getLastRow()` (1× `getValues`).
4. Kumpulkan: WA event (maks 30/putaran), Email (maks min(40, `MailApp.getRemainingDailyQuota()`)), dan per `BlastID` berstatus `Berjalan` ambil **UkuranBatch** baris `Antri` pertama. `opsi.blastId` = hanya blast itu; `opsi.hanyaBlast` = lewati event.
5. Kirim WA via `fonnteKirimBanyak_(pesan[], jeda)`; email via `MailApp.sendEmail({to, subject, body, htmlBody, name})`.
6. Tandai: sukses → `Terkirim`; gagal → `Percobaan+1`, `Gagal` bila ≥3, selain itu tetap `Antri` (dicoba lagi).
7. Tulis balik rentang baris yang tersentuh (1× `setValues`), update statistik `BlastWA` (Terkirim/Gagal, `Selesai` bila tak ada sisa), update CRM (`JumlahPesan`, `TerakhirDihubungi`) lewat `crmCatatKirim_(tujuanList)`.
8. Majukan `ANTRIAN_MULAI` ke baris `Antri` pertama; bila tak ada → `ANTRIAN_ADA = '0'`.

```javascript
function fonnte_(path, payload) {
  const token = PROPS.getProperty('FONNTE_TOKEN');
  if (!token) return { status: false, reason: 'Token Fonnte belum diisi.' };
  try {
    const r = UrlFetchApp.fetch(FONNTE_API + path, { method: 'post', headers: { Authorization: token },
      payload: payload || {}, muteHttpExceptions: true });
    try { return JSON.parse(r.getContentText()); } catch (e) { return { status: false, reason: r.getContentText().substring(0, 120) }; }
  } catch (e) { return { status: false, reason: 'Koneksi Fonnte gagal: ' + e.message }; }
}

/** 1 request per batch (param `data`); fallback 1 request/pesan paralel */
function fonnteKirimBanyak_(pesan, jeda) {
  if (!pesan.length) return [];
  const data = pesan.map(function (m) { return { target: m.target, message: m.message, delay: String(jeda || '2'), countryCode: '62' }; });
  const res = fonnte_('/send', { data: JSON.stringify(data) });
  if (res && res.status) return pesan.map(function (m, i) { return { ok: true, respon: 'OK ' + ([].concat(res.id || [])[i] || '') }; });
  const token = PROPS.getProperty('FONNTE_TOKEN');
  const resps = UrlFetchApp.fetchAll(pesan.map(function (m) {
    return { url: FONNTE_API + '/send', method: 'post', headers: { Authorization: token },
             payload: { target: m.target, message: m.message, countryCode: '62' }, muteHttpExceptions: true };
  }));
  return resps.map(function (r) {
    try { const j = JSON.parse(r.getContentText()); return { ok: !!j.status, respon: j.status ? 'OK' : (j.reason || 'Ditolak') }; }
    catch (e) { return { ok: false, respon: 'HTTP ' + r.getResponseCode() }; }
  });
}
```

Endpoint Fonnte yang dipakai (header `Authorization: <token>`, body form-urlencoded):

| Endpoint | Payload | Balasan penting |
|---|---|---|
| `POST /send` | `target`, `message`, `countryCode=62`, `delay` — atau `data` = JSON array `[{target,message,delay}]` | `{status, id[], detail}` / `{status:false, reason}` |
| `POST /validate` | `target` = nomor dipisah koma (≤50), `countryCode=62` | `{status, registered[], not_registered[]}` — tergantung paket |
| `POST /device` | — | `{device, device_status:'connect', package, quota, expired}` |

Email: bungkus pesan WA ke HTML sederhana (`*tebal*` → `<b>`, `\n` → `<br>`, header warna brand). Kuota Gmail biasa ±100/hari, Workspace ±1.500/hari — tampilkan sisa kuota di UI.

### 4.5 Deteksi nomor WA

- `wa.validate {nomor:[…]}` → maks 50 unik valid → `/validate` → peta `{'08…':'Terdaftar'|'Tidak Terdaftar'}` → `DB.updateBatch` kolom `StatusWA`,`CekWAAt` di **semua** sumber yang nomornya cocok **dan** `CRM_Kontak`.
- `deteksiWAOtomatis_()` di trigger: maks 50 kontak `StatusWA` kosong, paling sering tiap 10 menit (`DETEKSI_WA_TERAKHIR` di Properties).
- Paket Fonnte tanpa fitur validate → tampilkan pesan jelas, blast tetap bisa tanpa filter.
- Frontend memanggil `wa.validate` berulang per 50 nomor dengan progres (`Mengecek 50/320`).

### 4.6 Blast per batch

- `wa.audience {sumber, status, gender, segmen, tag, ...filter app}` → `{rows:[{id,nama,hp,statusWA,vars…,valid,ganda,optOut}], ringkas:{total,valid,tidakValid,ganda,terdaftarWA,tidakTerdaftarWA,optOut}}`. **Sumber default = CRM_Kontak** (sudah menyatukan semua entitas), plus opsi `manual` (tempel `0812…|Nama` per baris).
- `wa.blastCreate {judul, pesan, ukuranBatch:10|20|50, jeda, penerima[]}` → validasi, buang ganda & opt-out, maks 5.000 penerima/blast, tulis semua ke `AntrianNotif` (BlastID) + 1 baris `BlastWA` status `Berjalan`.
- `wa.blastProcess {blastId}` → `prosesAntrianNotif({paksa:true, blastId, hanyaBlast:true})` → kembalikan statistik blast terbaru.
- `wa.blastStop {blastId}` → baris `Antri` blast itu → `Batal`, blast → `Dihentikan`.
- `wa.blastList` → 100 terakhir + `persen`, `sisa`.

### 4.7 Pemantauan

`notif.queue {status,kanal,blastId}` → 300 baris terakhir dari `DB.tail('AntrianNotif', 3000)` + ringkasan. `notif.retry {ids?}` → `Gagal` → `Antri`, mundurkan `ANTRIAN_MULAI`. `notif.processNow` → proses seketika. `wa.device`, `wa.test {nomor}`, `email.test {email}`.

### 4.8 Trigger

```javascript
function pasangTriggerAntrian_() {
  if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'prosesAntrianNotif'; })) return true;
  ScriptApp.newTrigger('prosesAntrianNotif').timeBased().everyMinutes(1).create();
  return true;
}
function pasangTrigger() { Logger.log(pasangTriggerAntrian_() ? '✅ Trigger aktif' : '❌ Gagal'); }  // manual dari editor
```

Manifest wajib memuat scope: `script.external_request`, `script.send_mail`, `script.scriptapp`.

---

## 5. Route & RBAC

| Route | Role (contoh) | Keterangan |
|---|---|---|
| `notif.config`, `notif.configSave`, `wa.device`, `wa.test`, `email.test`, `notif.retry` | SA saja | Konfigurasi & token |
| `notif.queue`, `notif.processNow` | SA + admin operasional | Pantau antrean |
| `wa.validate`, `wa.audience`, `wa.blastCreate`, `wa.blastList`, `wa.blastProcess`, `wa.blastStop` | admin yang boleh broadcast | Terapkan scope unit/gender di server |
| `crm.list`, `crm.detail`, `crm.stats` | admin yang boleh melihat kontak | |
| `crm.sync`, `crm.save`, `crm.bulk`, `crm.import`, `crm.merge`, `crm.interaksi` | admin pengelola data | |
| `crm.export` | SA / pimpinan | Ekspor berisi data pribadi |

Aksi frekuensi tinggi (`wa.validate`, `wa.audience`, `wa.blastProcess`, `notif.processNow`, `crm.list`) **tidak** ditulis ke AuditLog; `configSave`, `blastCreate`, `blastStop`, `crm.bulk/merge/import/export` wajib diaudit.

---

## 6. Frontend — menu "WhatsApp & Notifikasi" (3 tab)

Gunakan design system app yang ada. Untuk Vue SPA: satu view `notifikasi-wa`; untuk vanilla: satu `<section>`.

**Tab 1 — 📣 Blast WhatsApp** (2 kolom)
- Kiri "1. Pilih Sasaran": sumber (CRM/segmen/manual), filter, **👥 Muat Penerima**, **📱 Deteksi Nomor WA** (loop per 50 dengan progres), chip ringkasan (total · valid · tidak valid · ganda · opt-out), centang "Kirim hanya ke nomor terdeteksi WhatsApp", tabel penerima (checkbox, nama, nomor, badge `✓ WA` / `✕ bukan WA` / `? belum dicek`; baris tidak valid/ganda redup).
- Kanan "2. Tulis Pesan": judul internal, tombol sisip variabel (`{nama}` dst), textarea, **pratinjau gelembung WA** (latar hijau muda) dengan data penerima pertama; "3. Ukuran Batch & Jeda": segmented **10 | 20 | 50**, input jeda (`5` / `3-8`), ringkasan "N penerima → M batch · ±X menit", tombol **🚀 Mulai Blast (N nomor)**.
- Kartu progres blast aktif: progress bar, terkirim/gagal/sisa, **▶ Kirim Batch Berikutnya Sekarang**, saklar **Otomatis** (hitung mundur `max(30, ukuran × rataJeda)` detik), **⏹ Hentikan**. Catatan: "server tetap mengirim 1 batch/menit walau halaman ditutup".
- Riwayat blast: judul, sasaran, batch·jeda, progress, status, tombol Pantau/Hentikan.

**Tab 2 — 📬 Antrean & Riwayat**: 4 KPI (Menunggu, Terkirim, Gagal, Dibatalkan), filter status/kanal, tombol Proses Sekarang & Ulangi yang Gagal, tabel (waktu, kanal badge, tujuan, event, potongan pesan, status + respon).

**Tab 3 — ⚙️ Konfigurasi** (SA)
- Kartu WhatsApp: saklar besar "Notifikasi WhatsApp AKTIF/NONAKTIF", token (input password, placeholder = versi mask), **📡 Cek Perangkat** (nomor · status · paket · kuota), Kirim Tes WA, batch default, jeda, saklar deteksi otomatis.
- Kartu Email: saklar, sisa kuota hari ini, nama pengirim, Kirim Tes Email, URL app, status trigger.
- **Matriks Notifikasi Otomatis**: tabel baris = event (label + kode), kolom = saklar WA & saklar Email (disabled bila saklar utama kanal mati), tombol ✎ Ubah → baris lipat berisi subjek, isi pesan, daftar variabel, pratinjau, "↺ Kembalikan bawaan". Tombol **💾 Simpan Konfigurasi**.

Komponen CSS: `.switch` (toggle hijau), `.seg-batch`, `.wa-badge.ya/.tidak/.belum`, `.wa-preview`. Template Vue tidak bisa memanggil `window.*` — bungkus lewat globalProperties.

---

## 7. Modul CRM Kontak (WAJIB ikut dibangun)

Tujuan: **satu layar untuk memonitor seluruh kontak** (Nama · Email · WhatsApp) dari semua entitas app — kualitas data, status WA, riwayat dihubungi, segmentasi — lalu langsung dipakai untuk blast.

### 7.1 Model

- `CRM_Kontak` = tabel hasil **sinkron** dari `SUMBER_KONTAK` (materialisasi), bukan pengganti tabel asli. Data milik CRM saja (Tag, OptOut, Catatan, JumlahPesan, TerakhirDihubungi) tidak pernah ditimpa sinkron.
- **Kunci sinkron:** `Sumber + RefID` (mis. `pendaftar:PDF0012`). Satu orang bisa punya >1 baris (pendaftar lalu jadi penghuni) — ditandai **duplikat** bila `NoWA` atau `Email` sama; admin bisa **Gabungkan**.
- `Info` = JSON kecil kolom tambahan dari `SUMBER_KONTAK.info` (NIM, kelas, kota) untuk tampilan & variabel blast.
- `CRM_Interaksi` = catatan manual (telepon, kunjungan, catatan follow-up) + otomatis (blast/notif terkirim, dicatat ringkas per kontak).

### 7.2 Backend `CRM.gs`

```javascript
/** Sinkron semua sumber → CRM_Kontak. Idempoten, batch (baca 1×, tulis ≤2×). */
function svcCrmSync(p, u) {
  const lama = DB.all('CRM_Kontak'), idx = {};
  lama.forEach(function (k, i) { idx[k.Sumber + ':' + k.RefID] = i; });
  const baru = [], ubah = [], now = nowIso_();
  Object.keys(SUMBER_KONTAK).forEach(function (kode) {
    const s = SUMBER_KONTAK[kode];
    DB.all(s.tabel).filter(function (r) { return !s.filter || s.filter(r); }).forEach(function (r) {
      const nama = r[s.nama], hp = hp08_(r[s.hp]), email = s.email ? String(r[s.email] || '').trim().toLowerCase() : '';
      if (!nama && !hp && !email) return;
      const info = {}; (s.info || []).forEach(function (f) { info[f] = r[f]; });
      if (s.status) info.Status = r[s.status];
      if (s.gender) info.JK = r[s.gender];
      const k = kode + ':' + r[s.id];
      const data = { Nama: nama, Email: email, NoWA: hp, Segmen: s.segmen, Sumber: kode, RefID: r[s.id],
                     EmailValid: email ? (emailValid_(email) ? 'YA' : 'TIDAK') : '',
                     StatusWA: r.StatusWA || '', Info: JSON.stringify(info), DiperbaruiPada: now };
      if (idx[k] === undefined) {
        baru.push(Object.assign({ KontakID: '', Tag: '', OptOut: 'TIDAK', Catatan: '', JumlahPesan: 0,
                                  TerakhirDihubungi: '', CekWAAt: r.CekWAAt || '', DibuatPada: now }, data));
      } else {
        const lamaK = lama[idx[k]];
        const berubah = ['Nama','Email','NoWA','Info'].some(function (f) { return String(lamaK[f]) !== String(data[f]); });
        if (berubah) {
          if (hp08_(lamaK.NoWA) !== hp) { data.StatusWA = ''; data.CekWAAt = ''; }   // nomor ganti → cek ulang
          else if (lamaK.StatusWA && !data.StatusWA) delete data.StatusWA;
          ubah.push(Object.assign({ KontakID: lamaK.KontakID }, data));
        }
      }
    });
  });
  if (baru.length) { const ids = reserveIds_('CRM_Kontak', baru.length); baru.forEach(function (b, i) { b.KontakID = ids[i]; }); DB.appendBatch('CRM_Kontak', baru); }
  if (ubah.length) DB.updateBatch('CRM_Kontak', 'KontakID', ubah);
  PROPS.setProperty('CRM_SYNC_TERAKHIR', String(Date.now()));
  return ok_({ ditambah: baru.length, diperbarui: ubah.length, total: lama.length + baru.length },
             'Sinkron CRM: +' + baru.length + ' baru, ' + ubah.length + ' diperbarui.');
}
```

Aturan lain:
- **Sinkron otomatis** di trigger antrean bila lewat `CRM_SYNC_MENIT` (default 30). Setelah transaksi penting (pendaftaran baru) boleh panggil `crmUpsertSatu_(kode, row)` agar kontak baru langsung muncul.
- `crm.list {cari, segmen, sumber, tag, statusWA, emailValid, optOut, duplikat, halaman, per:50}` → filter di server, **paginasi** (data bisa puluhan ribu), kembalikan `{rows, total, halaman, facet:{segmen:{…}, statusWA:{…}}}`. Terapkan scope gender/unit dari `Info.JK` bila role dibatasi.
- `crm.stats` → KPI: total kontak, punya WA valid, terdaftar WA, email valid, belum dicek WA, opt-out, duplikat (nomor/email sama), tidak bisa dihubungi (tanpa WA & email valid), kontak baru 7 hari, dihubungi 30 hari terakhir; + sebaran per segmen.
- `crm.detail {kontakId}` → kontak + tabel sumber asli (link ke halaman entitas) + timeline gabungan: `CRM_Interaksi` + 50 pesan terakhir dari `AntrianNotif` dengan `Tujuan` = `hp62_(NoWA)` atau email.
- `crm.save {kontak}` → ubah Tag/Catatan/OptOut/Nama/Email/NoWA. Perubahan Nama/Email/NoWA pada kontak bersumber tabel app **ditulis balik ke tabel sumber** (satu sumber kebenaran) lalu disinkron.
- `crm.bulk {ids[], aksi:'tag'|'untag'|'optout'|'optin'|'deteksiWA'|'hapusManual', nilai}` → `updateBatch`.
- `crm.interaksi {kontakId, kanal:'Telepon'|'WA Manual'|'Kunjungan'|'Catatan', ringkasan}`.
- `crm.import {rows:[{nama,email,wa,segmen,tag}]}` → Sumber `manual`, RefID = `hp` (dedupe), untuk kontak luar app (calon customer, peserta seminar, ekspor marketplace). Sediakan template CSV.
- `crm.merge {utama, gabung[]}` → gabungkan Tag, jumlah pesan, catatan; kontak `gabung` bertanda `Tag: merged→KTKxxxx` dan disembunyikan dari list.
- `crm.export {filter}` → baris siap-ekspor (dirakit jadi .xlsx di browser dengan SheetJS). **Audit wajib.**
- `crmCatatKirim_(tujuan[])` dipanggil prosesor antrean → naikkan `JumlahPesan`, set `TerakhirDihubungi` (1× updateBatch).

### 7.3 Opt-out

- Tombol per kontak & bulk. `wa.audience` dan `wa.blastCreate` membuang `OptOut = YA` (dilaporkan di ringkasan).
- Notifikasi transaksional (tagihan, status pendaftaran) **tetap** dikirim — jelaskan ke user; beri opsi matriks per event bila ingin ikut dihormati.
- Tambahkan kalimat penutup opsional di template blast: `Balas STOP untuk berhenti.` (pencatatan STOP tetap manual kecuali user menyiapkan webhook Fonnte).

### 7.4 Frontend — menu "CRM Kontak"

- **Baris KPI** (6 kartu): Total Kontak · WA Terverifikasi · Email Valid · Belum Dicek WA · Opt-out · Duplikat. Klik kartu = terapkan filter.
- **Chip segmen** dengan jumlah (Pendaftar 1.240 · Penghuni 980 · Wali 960 · Staf 18 …) + filter sumber/tag/status WA/email valid/opt-out, pencarian (debounce 350 ms, nama/email/nomor).
- **Tabel kontak** (paginasi 50): checkbox · avatar inisial + Nama + segmen chip · Email (ikon ✓/⚠) · WhatsApp (nomor mono + badge `✓ WA`/`✕`/`?` + tautan wa.me) · Tag · Terakhir dihubungi · Jumlah pesan · aksi (Detail). Baris bermasalah diberi penanda kuning (tanpa WA, email tidak valid, duplikat).
- **Aksi massal** (muncul saat ada yang dicentang): 📱 Deteksi WA · 🏷 Beri Tag · 📣 Blast ke Terpilih (lompat ke tab Blast dengan penerima terisi) · ⛔ Opt-out · ⬇ Ekspor.
- **Drawer detail**: identitas + tautan ke data asli, tombol WA / email / salin nomor, tag editor, catatan, saklar opt-out, **timeline interaksi** (notif & blast terkirim, catatan manual), form "Catat interaksi".
- Header: **↻ Sinkron Sekarang** (tampilkan waktu sinkron terakhir), **⬆ Import CSV** + unduh template, **⧉ Periksa Duplikat** (daftar grup nomor/email sama + tombol Gabungkan).
- UX instan: daftar & KPI via stale-while-revalidate (localStorage), aksi tag/opt-out optimistic dengan rollback.

---

## 8. Jebakan yang sudah terbukti (tangani semua)

| Jebakan | Penanganan |
|---|---|
| Sheets mengubah `0812…` jadi angka `812…` | Format kolom `@` di setup + `hp08_` saat baca & simpan |
| `"05:30"` / `"2026-09"` di Pengaturan & periode jadi tanggal | Normalisasi per kolom saat baca (tanggal 1899 → `HH:mm`, kolom Periode → `yyyy-MM`) |
| Token Fonnte bocor karena ditulis di sheet | Script Properties + mask di UI |
| Parameter `data` Fonnte ditolak di akun tertentu | Fallback otomatis 1 request/pesan (`fetchAll`) |
| `/validate` tidak ada di paket Fonnte | Pesan error jelas; blast tetap jalan |
| Trigger berjalan tiap menit = boros kuota | Flag `ANTRIAN_ADA` + penunjuk `ANTRIAN_MULAI` |
| Kuota email habis | Batasi per putaran dengan `getRemainingDailyQuota()`, tampilkan sisa kuota |
| Nomor ganda di satu blast | Dedupe di `wa.audience` dan lagi di server `wa.blastCreate` |
| Kontak ganda lintas sumber di CRM | Kunci `Sumber:RefID` + deteksi duplikat by NoWA/Email + merge |
| Prosesor bentrok dengan tombol manual | `LockService.tryLock` di prosesor |
| `{nama}` kosong di pesan | Default "Bapak/Ibu" |
| ID bernomor terpotong setelah 9.999 | Generator ID tanpa `slice(-4)`, high-water mark di Properties |
| Selector uji Playwright `text=Deteksi Nomor WA` ikut cocok dengan subjudul | Pakai `button:has-text(...)` |

---

## 9. Uji sebelum diserahkan

Mock GAS di Node (`vm` + SpreadsheetApp in-memory yang **meniru konversi angka/tanggal Sheets**, Properties, Cache, Lock, UrlFetchApp dengan respons Fonnte palsu, MailApp, ScriptApp). Kasus minimal:

- [ ] Saklar WA/Email mati → `kirimNotif_` tidak menulis antrean
- [ ] Aktifkan WA tanpa token → ditolak; token tidak muncul di `settings.list` & tidak tertulis di sheet
- [ ] Matriks: event dimatikan untuk email → hanya baris WA yang antre
- [ ] Prosesor: 1 request `/send` untuk banyak pesan; fallback per pesan saat `data` ditolak; penunjuk maju, `ANTRIAN_ADA` = 0
- [ ] Blast 27 penerima batch 10 → 3 putaran → `Selesai`; stop di tengah → sisa `Batal`
- [ ] Ukuran batch selain 10/20/50 ditolak; nomor tidak valid & ganda dibuang; opt-out dibuang
- [ ] `wa.validate` menyimpan StatusWA ke tabel sumber & CRM
- [ ] CRM sync idempoten (sinkron 2× = 0 baru); ganti nomor di sumber → StatusWA direset; Tag/OptOut tidak tertimpa
- [ ] CRM list paginasi & filter; scope gender/unit berlaku di server
- [ ] Uji e2e browser: toggle, blast, deteksi WA, CRM filter & aksi massal tanpa error JS

---

## 10. Serah terima ke user

Sertakan di panduan deployment:
1. **Setup Fonnte**: daftar di fonnte.com → Device → scan QR nomor WA kampus/usaha → salin token → menu Konfigurasi → Cek Perangkat (`connect`) → Kirim Tes WA → nyalakan saklar.
2. **Email**: saklar + Kirim Tes Email; sebutkan kuota harian.
3. **Matriks event**: tabel event → penerima → isi pesan.
4. **Blast**: langkah 1-2-3 + tips anti-banned (nomor "hangat", mulai batch 10, jeda acak ≥5 dtk, jangan kirim link sama ke ratusan orang dalam 1 jam).
5. **CRM**: sinkron, segmen, deteksi WA massal, opt-out, import CSV, gabung duplikat, ekspor.
6. Troubleshooting: antrean menumpuk (trigger/`pasangTrigger()`, token, perangkat putus), validate tidak tersedia, kuota email habis.
7. Batasan jujur: pengiriman bergantung status perangkat Fonnte; balasan WA masuk tidak tercatat kecuali webhook disiapkan; kuota UrlFetch ±20.000/hari (gratis) — cukup untuk ribuan pesan/hari.

Setelah selesai, tawarkan (satu kalimat) menyiapkan webhook Fonnte untuk mencatat balasan masuk & kata kunci STOP bila user membutuhkannya.