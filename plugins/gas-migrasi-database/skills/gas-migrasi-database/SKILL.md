---
name: "gas-migrasi-database"
description: "Migrasi data app Google Apps Script lama ke app baru/upgrade (Sheets → Sheets) lewat modul Import yang aman diulang, dry-run, dan delta sync. Pakai saat user minta migrasi database, upgrade app GAS, atau pindah data member ke versi baru."
---

# GAS Migrasi Database — Upgrade App Tanpa Menyentuh App Lama

Pola ini sudah terbukti di produksi: 448 member, 483 akses, 4.829 log dipindah dari app v2 ke v3 dalam satu klik, tanpa data dobel dan tanpa mengubah app lama.

Semua komunikasi, komentar kode, dan penjelasan dalam **Bahasa Indonesia**.

## Kapan dipakai

- User meng-upgrade app GAS yang **sudah dipakai banyak user** dan ingin data lama ikut pindah.
- User menyebut: "migrasi database", "import data lama", "upgrade app", "pindahkan member", "data lama bisa dinikmati di app baru".
- Bisa dipadukan dengan `gas-pro-api` / `gas-pro-api-2` (app baru) dan `gas-instant-ux-pro` (batch processing).

## Prinsip Wajib (jangan dilanggar)

1. **App lama TIDAK disentuh.** Bangun proyek GAS + spreadsheet BARU. Sumber hanya DIBACA (`SpreadsheetApp.openById`), tidak pernah ditulis.
2. **Akun Google yang sama.** Proyek baru dibuat di akun pemilik app lama, sehingga semua ID file Drive lama (thumbnail, dokumen, bukti transfer, logo) tetap valid. **Salin ID-nya saja, jangan salin filenya.**
3. **Baca berdasarkan NAMA header, bukan indeks kolom.** Skema lama dan baru boleh beda urutan atau punya kolom tambahan.
4. **Idempoten (aman diulang).** Upsert berdasarkan kunci alami. Menjalankan import 2× hasilnya sama, tanpa baris dobel.
5. **Dry-run dulu.** Tombol "Pindai" menghitung ditambah / diperbarui / dilewati tanpa menulis apa pun.
6. **Delta sync.** Import yang sama dijalankan ulang tepat sebelum cutover untuk menangkap data baru yang masuk ke app lama selama transisi.
7. **Batch.** Target dibaca 1× (`getDataRange().getValues()`), digabung di memori, lalu ditulis 1× (`setValues`). Tidak ada `appendRow` di dalam loop.
8. **Keputusan di app baru tidak ditimpa.** Contoh: member yang diblokir di app baru tidak di-unblock oleh data lama. Tentukan field mana yang boleh diperbarui (`updatable`) per sheet.

## Tahap Kerja

### 1. Audit skema lama (WAJIB sebelum menulis kode)

- Minta user melampirkan `Kode.gs` lama. Baca konstanta `HEADERS` / fungsi setup untuk mengetahui skema yang **benar-benar berjalan**. PRD sering sudah tidak sinkron dengan kode.
- Catat per sheet: kunci alami, kolom yang berubah arti, nilai enum yang diganti (mis. kategori `Video Series` → `Kelas`), dan perilaku khusus (mis. kode akses boleh dipakai berkali-kali).
- Catat sheet yang **tidak** perlu diimpor (sesi, cache) dan akun yang tidak boleh ikut (mis. Admin lama bila login admin berganti ke OAuth).

### 2. Rancang peta import per sheet

| Sheet | Kunci alami | Transformasi | Field boleh diperbarui |
|---|---|---|---|
| Users | email (lowercase) | lewati Role=Admin, normalisasi email/WA, `Source='Import'` | biasanya `[]` |
| Products | Product_ID | rename kategori, isi kolom baru (mis. link grup dari setting lama) | hanya bila opsi "timpa" |
| Relasi akses | email + product_id | lowercase email | `[]` (dedupe pasangan) |
| Kode akses | kode (uppercase) | — | counter pakai **maks(lama, baru)** |
| Pesanan | Order_ID | lowercase email | status & verifikasi, **hanya bila target masih Pending** |
| Helpdesk / konten | ID | buat master kategori dari nilai distinct | hanya bila opsi "timpa" |
| Log | Log_ID | — | `[]`, lalu **urutkan ulang by Timestamp** |
| Settings (1 baris) | — | salin field hanya bila nilai target masih default/seed | — |

### 3. Implementasi backend (template)

```javascript
function openSource(idOrUrl) {
  const m = String(idOrUrl).match(/\/d\/([A-Za-z0-9_-]{20,})/);
  const id = m ? m[1] : String(idOrUrl).trim();
  if (id === getSpreadsheet().getId()) throw new Error('Itu spreadsheet app baru. Tempel spreadsheet app LAMA.');
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw new Error('Spreadsheet tidak bisa dibuka. Pastikan ID benar & milik akun yang sama.'); }
}

function readSource(ss, name) {          // null = sheet tidak ada
  const sh = ss.getSheetByName(name); if (!sh) return null;
  const v = sh.getDataRange().getValues(); if (v.length <= 1) return [];
  const h = v[0].map(String);
  return v.slice(1).filter(r => r.join('') !== '')
    .map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = r[i]; }); return o; });
}

/** plan = { target, key(o), rows[], updatable[], maxFields?[], onlyIfPending?, sortBy? } */
function upsertPlan(plan, dryRun) {
  const sh = getSheet(plan.target), values = sh.getDataRange().getValues(), h = values[0].map(String);
  const index = {};
  for (let r = 1; r < values.length; r++) { const o = {}; h.forEach((k, i) => o[k] = values[r][i]); const k = plan.key(o); if (k) index[k] = r; }
  const res = { inserted: 0, updated: 0, skipped: 0 }, newRows = [], seen = {};
  plan.rows.forEach(src => {
    const k = plan.key(src);
    if (!k || seen[k]) { res.skipped++; return; } seen[k] = true;          // dedupe di sumber
    if (index[k] !== undefined) {
      const row = values[index[k]];
      if (plan.onlyIfPending && row[h.indexOf('Status')] !== 'Pending') { res.skipped++; return; }
      let changed = false;
      (plan.updatable || []).forEach(f => {
        const i = h.indexOf(f); if (i === -1 || src[f] === undefined || src[f] === '') return;
        let v = src[f];
        if ((plan.maxFields || []).indexOf(f) > -1) v = Math.max(Number(row[i]) || 0, Number(v) || 0);
        if (String(row[i]) !== String(v)) { row[i] = v; changed = true; }
      });
      changed ? res.updated++ : res.skipped++;
    } else { newRows.push(h.map(f => src[f] !== undefined ? src[f] : '')); res.inserted++; }
  });
  if (!dryRun && (res.updated || newRows.length)) {
    let all = values.concat(newRows);
    if (plan.sortBy && newRows.length) {
      const si = h.indexOf(plan.sortBy);
      all = [values[0]].concat(all.slice(1).sort((a, b) => new Date(a[si]) - new Date(b[si])));
    }
    sh.getRange(1, 1, all.length, h.length).setValues(all);           // 1× tulis
  }
  return res;
}
```

Endpoint `importData({source, sheets[], dryRun, overwrite, ...opsi})`:

- Jalankan sheet **berurutan: master dulu (Users, Products), baru relasinya**.
- Bungkus run nyata dengan `LockService` (dry-run tidak perlu).
- Kembalikan `{ source:{name,id}, dryRun, report:{Sheet:{source,inserted,updated,skipped}}, warnings[] }`.
- Peringatan wajib: akun yang sengaja dilewati, email ganda di sumber, relasi ke produk yang sudah tidak ada (yatim), dan nilai setting lama yang ikut diterapkan.
- Setelah run nyata: invalidasi semua cache (`CacheService`), lalu tulis log `IMPORT_RUN`.

### 4. Jebakan yang sudah terbukti (tangani semua)

- **Angka 0 di depan hilang.** Sheets mengubah `"081234567890"` menjadi angka `81234567890`. Solusi ganda:
  1. Saat setup, `setNumberFormat('@')` pada kolom WA/kode.
  2. **Selalu normalisasi saat membaca**, misal fungsi `waOf(v)` yang menambah `0` bila nilai diawali `8`, dan mengubah `62`/`+62` → `0`.
- **Setting default menghalangi import.** Setup mengisi nilai seed (nama app, deskripsi, email owner), sehingga import mengira setting "sudah diisi". Bandingkan dengan konstanta seed dan anggap nilai seed = kosong.
- **Email beda huruf besar/kecil.** Lowercase + trim di SEMUA kunci email, di sumber maupun target.
- **Kategori/enum berganti nama.** Normalisasi saat import DAN saat membaca (fungsi `normCategory`) supaya data sisa tetap tampil benar.
- **Link Drive "berbagi" bukan URL gambar.** Normalisasi `drive.google.com/file/d/ID/...` → `https://drive.google.com/thumbnail?id=ID&sz=w1000`.
- **Log diimpor setelah log baru.** Urutkan ulang by Timestamp, supaya fitur yang membaca "baris terbawah = terbaru" tetap benar.
- **Batas 6 menit.** Untuk > ±20 ribu baris per sheet, pecah per sheet (checkbox pilihan sheet di UI) dan jalankan bertahap.
- **Sesi lama tidak dimigrasi.** User cukup login ulang. Beri tahu user sejak awal.

### 5. UI modul Import (panel admin)

1. Input URL/ID spreadsheet lama, dengan catatan "hanya dibaca".
2. Checkbox per sheet (log default OFF) + opsi transformasi (mis. "terapkan link grup lama") + opsi "timpa data yang sudah ada" (default OFF).
3. Tombol **Pindai (Dry-run)** dan **Jalankan Import** (dengan konfirmasi).
4. Tabel hasil: Data | Di app lama | Ditambah | Diperbarui | Dilewati, lalu daftar peringatan.
5. Opsional: **Import CSV** (email, nama, WA, produk dipisah `;`) + tombol unduh template, untuk data dari luar (mis. ekspor marketplace).

### 6. Uji sebelum diserahkan

- Buat mock layanan GAS di Node (SpreadsheetApp in-memory yang **meniru konversi angka Sheets**, Properties/Cache, Lock), lalu jalankan `Kode.gs` via `vm`.
- Kasus minimal:
  - dry-run tidak menulis;
  - jumlah import sesuai;
  - import ulang = 0 ditambah;
  - delta sync memperbarui pesanan Pending;
  - admin & email ganda dilewati + ada peringatan;
  - enum di-rename;
  - ID thumbnail lama utuh;
  - WA tetap diawali 0;
  - setting lama tersalin walau target berisi seed.

### 7. Checklist cutover untuk user

1. Pasang app baru → login admin → **Pindai** → **Jalankan Import**.
2. Cek CRM/member, produk, thumbnail, dan setting. Uji dengan 1 akun member.
3. Tepat sebelum pindah: **Jalankan Import sekali lagi** (delta).
4. Umumkan alamat baru (popup + blast WA). Arsipkan deployment lama (data lama tetap aman).

## Format Serah Terima

- Kode backend (`Kode.gs`) sebagai berkas terpisah. Frontend mengikuti kontrak `github-pages-deploy-guide` bila memakai hosting statis.
- Panduan instalasi menyertakan bagian **"Import Data dari App Lama"** dan **"Cutover"**.
- Sebutkan batasan secara jujur: sesi tidak ikut pindah, akun admin lama tidak diimpor, dan harus memakai akun Google yang sama agar file Drive terbaca.