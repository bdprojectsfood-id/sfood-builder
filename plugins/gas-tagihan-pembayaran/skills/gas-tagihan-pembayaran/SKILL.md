---
name: "gas-tagihan-pembayaran"
description: "Modul tagihan & pembayaran untuk app web GAS (Sheets/Supabase) — bulanan multi-bulan, sekali bayar, 1 bukti banyak tagihan, verifikasi, batal, potongan, reminder, kwitansi PDF."
---

# GAS Tagihan & Pembayaran — Bulanan · Sekali Bayar · 1 Bukti untuk Banyak Tagihan · Kwitansi

Modul siap-pasang untuk app web Google Apps Script pola **REST API + frontend statis** (GitHub Pages / Vercel; skill `gas-pro-api-2`) dengan database **Google Sheets** atau **Supabase**. Diturunkan dari modul Tagihan **SIM Asrama STIS Al Wafa v7.1–v7.2** (produksi; 23 uji tagihan + 17 uji v7.2 + 56 langkah uji Chromium lulus), lalu digeneralisasi dan diuji ulang: modul `Tagihan.gs` (23 uji), utilitas frontend (11 uji Chromium), SQL Supabase (dijalankan 2×, idempoten), hapus massal Sheets (300 uji acak).

Semua komentar kode, label UI, pesan, dan panduan dalam **Bahasa Indonesia sederhana**. Pengguna biasanya awam: tulis langkah bernomor dengan letak menu yang persis.

## Kapan dipakai
- "modul tagihan", "pembayaran", "SPP", "iuran", "biaya asrama/kos", "uang pangkal", "biaya event", "invoice", "tunggakan", "bukti transfer", "verifikasi pembayaran", "kwitansi", "beasiswa/potongan", "reminder jatuh tempo", "batal terbitkan tagihan", "rekap keuangan".
- Menambah/merapikan modul tagihan di app GAS yang sudah berjalan (SIM Asrama, SIM ORMAWA, SIM Event, SIAKAD, dsb.).

Padukan dengan: `gas-pro-api-2` (RBAC, envelope `{ok,data,error|message,code}`), `gas-notifikasi-wa-crm` (`kirimNotifBatch_` untuk WA/Email), `gas-instant-ux-pro` mode Retrofit (cache rute baca), `migrasi-to-supabase` (skill terpisah, tidak ada di set ini; hanya bila memakai Supabase: RLS & baca langsung), `gas-instant-ux-pro` (optimistic UI).

---

## 0. Langkah kerja (urutan WAJIB, catat di task list)
1. **Audit app target** — baca Config/SCHEMA, lapisan data (`DB.*`), router (`execute_`), `PERMISSIONS`, peran, tabel subjek (mahasiswa/anggota/peserta), sumber harga (paket/tarif), modul notifikasi, Turbo/cache, dan apakah sudah ada tabel `Tagihan`/`Pembayaran`. **Jangan menebak nama kolom.**
2. **Isi konfigurasi `TG`** (Bagian 2). Bila subjek/harga/peran ambigu, tunjukkan tabel pemetaan ke user dulu.
3. **Skema** (Bagian 3): 4 tabel aditif + pengaturan; Sheets → format teks; Supabase → SQL idempoten + RLS.
4. **Kontrak data** (Bagian 4): pastikan `DB.*`, `reserveIds_`, dst. ada; tambah `hapusBanyak_` versi Sheets/Supabase.
5. **`Tagihan.gs`** (Bagian 5) + route, izin, Turbo, audit (Bagian 6).
6. **Frontend** (Bagian 7): `tagihan-ui.js` + `.css`, layar admin, layar subjek, riwayat di detail subjek, halaman verifikasi kwitansi.
7. **Reminder & trigger** (Bagian 8).
8. **Uji** (Bagian 9) — semua skenario wajib + uji lama app tetap lulus.
9. **Panduan pasang** untuk user (Bagian 10). Untuk app lama: isi kolom baru dari data lama (Bagian 3.5).

---

## 1. Prinsip (jangan dilanggar)
| # | Prinsip | Alasan |
|---|---|---|
| 1 | **1 baris Tagihan = 1 subjek × 1 kode.** Bulanan: `KodeTagihan = Periode` (`yyyy-MM`). Sekali bayar: kode bebas (`UP-2026`, `EVT0003`). Kunci unik `Subjek|KodeTagihan`. | Terbit ulang tidak dobel; tiap bulan punya jatuh tempo sendiri → reminder per bulan otomatis. |
| 2 | **Terbit banyak bulan sekali klik ≠ tagihan gabungan.** Admin mencentang bulan apa saja (lintas tahun); sistem tetap membuat baris per bulan. | Mahasiswa bebas bayar per bulan atau sekaligus; laporan per bulan tetap benar. |
| 3 | **1 bukti → banyak baris `Pembayaran`** berbagi `BuktiID` + `GrupBayar` (= `PembayaranID` pertama bila >1 tagihan; `''` bila 1 → kompatibel data lama). | Satu transfer untuk 5 bulan cukup 1 unggahan; jejak per tagihan tetap ada. |
| 4 | **Verifikasi per bukti, semua-atau-tidak.** ID anggota mana pun memproses seluruh grup. Tolak → semua kembali *Belum Bayar*. | Bendahara 1 klik; tidak ada grup setengah lunas. |
| 5 | **Kelebihan transfer** dicatat di baris tagihan dengan jatuh tempo terakhir (`Keterangan`). | Total uang = total baris. |
| 6 | **Status:** Belum Bayar → Menunggu Verifikasi → Lunas · Terlambat (otomatis harian bila lewat jatuh tempo) · Gratis (Rp 0). Reminder **hanya** Belum Bayar/Terlambat. | Yang sudah bayar tidak diganggu. |
| 7 | **Batal terbitkan = hapus**, hanya Belum Bayar/Terlambat/Gratis yang **tidak** punya pembayaran Menunggu/Terverifikasi; dicatat Audit Log; subjek dapat notifikasi in-app. | Uang yang sudah masuk tidak pernah hilang jejaknya; bulan bisa diterbitkan ulang. |
| 8 | **Potongan/beasiswa diterapkan saat terbit** (`JumlahAsal`, `Potongan`, `Jumlah`, `AlasanPotongan`). Aturan baru tidak mengubah tagihan yang sudah terbit; koreksi susulan lewat `billing.ubahNominal`. | Riwayat nominal jelas & bisa diaudit. |
| 9 | **Kwitansi:** nomor urut per tahun saat diverifikasi (1 nomor per bukti); PDF dibuat di **browser** (jsPDF, tanpa kuota Drive); QR → verifikasi publik ber-HMAC, nama disamarkan. | Cepat, gratis, anti-pemalsuan. |
| 10 | **Notifikasi dikonsolidasi:** 1 notifikasi + 1 WA per subjek per aksi (bukan per bulan). Tagihan Gratis tidak dinotifikasi. | Anti-spam & hemat kuota WA. |
| 11 | **Keamanan server-side:** RBAC, kepemilikan (subjek hanya membayar/melihat miliknya), cek status & nominal, batas gender (Admin Putra/Putri). Supabase: browser hanya membaca (RLS), menulis lewat Apps Script. | Menyembunyikan tombol bukan keamanan. |
| 12 | **Bukti dilihat di popup**, tidak pernah membuka tab baru; popup dipasang di `<body>`/akar view (bukan di dalam modal). | Permintaan user; `transform`/`backdrop-filter` pada modal memerangkap `position:fixed`. |
| 13 | **"Menunggu Verifikasi" dihitung per bukti** (distinct `GrupBayar || PembayaranID`). | 1 transfer 5 bulan = 1 transaksi untuk kasir. |

---

## 2. Konfigurasi `TG` — satu-satunya bagian yang berubah per app
Isi objek `TG` di awal `Tagihan.gs` (Bagian 5). Contoh pemetaan:

| App | `subjek.tabel` / `id` | Harga bulanan (`hargaBulanan`) | Sekali bayar | `peranKelola` |
|---|---|---|---|---|
| SIM Asrama | `Penghuni` / `PenghuniID` | `Paket.Harga` dari `PaketID` | uang pangkal, denda | `SA`,`KEU` |
| SIM ORMAWA | `Anggota` / `AnggotaID` | iuran tetap: `toNumber_(setting_('IURAN_BULANAN','20000'))` | iuran kegiatan | `SA`,`BENDAHARA` |
| SIM Event | `Peserta` / `PesertaID` | — (tidak dipakai) | biaya event per `EventID` (kode = EventID) | `SA`,`PANITIA` |
| SPP kampus | `Mahasiswa` / `MahasiswaID` | tarif per prodi/angkatan | uang pangkal, wisuda | `SA`,`KEU` |

Aturan: `peranSubjek` = peran login milik subjek (mis. `PNG`, `MHS`, `ANGGOTA`); tabel subjek wajib punya kolom `UserID` agar subjek bisa login & membayar sendiri. Bila app memakai nama peran lain untuk pimpinan/admin gender, sesuaikan `peranLihat` dan `scopeGender_`.

---

## 3. Skema data

### 3.1 Tabel (tambahkan ke `SCHEMA`; ganti `PenghuniID` dengan kolom subjek app)
```
Tagihan        (prefix TGH): TagihanID, PenghuniID, Jenis, Periode, KodeTagihan, NamaTagihan, JumlahAsal, Potongan, Jumlah,
                             AlasanPotongan, Status, TanggalTerbit, JatuhTempo, TanggalLunas, DiterbitkanOleh, Keterangan
Pembayaran     (prefix PBY): PembayaranID, TagihanID, PenghuniID, Jumlah, Metode, NoReferensi, BuktiID, Status, TanggalBayar,
                             VerifiedBy, VerifiedAt, Catatan, GrupBayar, NoKwitansi
PotonganTagihan(prefix POT): PotonganID, PenghuniID, Tipe, Nilai, Berlaku, Mulai, Sampai, Alasan, Aktif, DibuatOleh, DibuatPada
ReminderLog    (prefix RML): ReminderID, Kunci, Jenis, PenghuniID, TagihanID, Nama, Jumlah, JatuhTempo, Mode, Status, Oleh, Tanggal
Notifikasi (sudah ada di app): NotifID, UserID, Judul, Pesan, Tipe, Link, Dibaca, Tanggal   ← sesuaikan tgNotifApp_ bila kolomnya lain
```
Nilai: `Jenis` = `Bulanan|Sekali` · `Tagihan.Status` = `Belum Bayar|Menunggu Verifikasi|Lunas|Gratis|Terlambat` · `Pembayaran.Status` = `Menunggu|Terverifikasi|Ditolak` · `PotonganTagihan.Tipe` = `Persen|Nominal|Gratis`, `Berlaku` = `Semua|Bulanan|Sekali|KODE:<kode>`, `Mulai/Sampai` = `yyyy-MM` (boleh kosong). Naikkan `SCHEMA_VERSION`.

### 3.2 Pengaturan (tabel `Pengaturan`, seed tanpa menimpa)
`JATUH_TEMPO_TANGGAL` (10) · `REKENING_BANK` · `NAMA_INSTITUSI` · `ALAMAT_INSTITUSI` · `APP_URL` (untuk QR kwitansi) · `NAMA_BENDAHARA` · `KWITANSI_PREFIX` (KW) · `REMINDER_OTOMATIS` (TIDAK) · `REMINDER_JAM` (08:00) · `REMINDER_H3` (YA) · `REMINDER_H0` (YA). Rahasia HMAC kwitansi memakai Script Property `QR_SECRET` (fallback `TOKEN_SECRET`) — **jangan** di sheet/browser.

### 3.3 Google Sheets
- Di `setup()`: buat sheet + header, lalu **format teks `@`** untuk `Periode, KodeTagihan, JatuhTempo, TanggalTerbit, TanggalLunas, TanggalBayar, NoReferensi, NoKwitansi, Mulai, Sampai` (Sheets mengubah `2026-10` menjadi tanggal, `0812…` jadi angka).
- Normalisasi baca (`normalizeCell_`): bila `Periode/Mulai/Sampai` terbaca `Date` → `Utilities.formatDate(v, tz, 'yyyy-MM')`; tanggal → `yyyy-MM-dd`.
- Semua tulis lewat `appendBatch`/`updateBatch` (1× `setValues`) + `LockService` di jalur terbit/batal.

### 3.4 Supabase (SQL idempoten — tempel di SQL Editor, aman diulang)
Pola keamanan SIM Asrama (`migrasi-to-supabase`, skill terpisah, hanya bila memakai Supabase): baca dari browser dengan token app (`app_role()`, `app_png_ids()`), tulis hanya Apps Script (`gas_sah()`). Bila app memakai Supabase Auth, ganti `TO anon` pada policy baca menjadi `TO authenticated` dan fungsi peran milik app. **File ini mengganti semua policy di 4 tabel tersebut.** Tambahkan juga `PotonganTagihan` (POT) & `ReminderLog` (RML) ke peta ID/sequence app (`_peta_id` + `CREATE SEQUENCE`, atau tambah ke `SCHEMA` lalu jalankan ulang generator SQL) agar `reserveIds_` mengenalnya.
```sql
-- ============================================================================
-- MODUL TAGIHAN & PEMBAYARAN — tambahan Supabase (idempoten, aman diulang, tidak menghapus data)
-- Ganti "PenghuniID" dengan kolom subjek app Anda; ganti daftar peran sesuai PERMISSIONS.
-- Membutuhkan fungsi keamanan app (pola migrasi-to-supabase): app_role(), app_png_ids(), gas_sah().
-- ============================================================================
SET client_min_messages = warning;   -- sembunyikan NOTICE "already exists, skipping"
-- Tabel & kolom (aditif). Awalan # = numeric, selain itu text DEFAULT ''.
DO $$ DECLARE t text; c text;
  pk jsonb := '{"Tagihan":"TagihanID","Pembayaran":"PembayaranID","PotonganTagihan":"PotonganID","ReminderLog":"ReminderID"}';
  d  jsonb := '{
    "Tagihan": ["PenghuniID","Jenis","Periode","KodeTagihan","NamaTagihan","#JumlahAsal","#Potongan","#Jumlah","AlasanPotongan",
                "Status","TanggalTerbit","JatuhTempo","TanggalLunas","DiterbitkanOleh","Keterangan"],
    "Pembayaran": ["TagihanID","PenghuniID","#Jumlah","Metode","NoReferensi","BuktiID","Status","TanggalBayar","VerifiedBy",
                   "VerifiedAt","Catatan","GrupBayar","NoKwitansi"],
    "PotonganTagihan": ["PenghuniID","Tipe","#Nilai","Berlaku","Mulai","Sampai","Alasan","Aktif","DibuatOleh","DibuatPada"],
    "ReminderLog": ["Kunci","Jenis","PenghuniID","TagihanID","Nama","#Jumlah","JatuhTempo","Mode","Status","Oleh","Tanggal"] }';
BEGIN
  FOR t IN SELECT jsonb_object_keys(d) LOOP
    EXECUTE format('CREATE TABLE IF NOT EXISTS public.%I (%I text PRIMARY KEY)', t, pk ->> t);
    FOR c IN SELECT jsonb_array_elements_text(d -> t) LOOP
      IF left(c, 1) = '#' THEN EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS %I numeric', t, substr(c, 2));
      ELSE EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS %I text DEFAULT %L', t, c, ''); END IF;
    END LOOP;
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS ix_tagihan_subjek   ON public."Tagihan" ("PenghuniID");
CREATE INDEX IF NOT EXISTS ix_tagihan_jt       ON public."Tagihan" ("JatuhTempo");
CREATE INDEX IF NOT EXISTS ix_bayar_tagihan    ON public."Pembayaran" ("TagihanID");
CREATE INDEX IF NOT EXISTS ix_bayar_grup       ON public."Pembayaran" ("GrupBayar");
CREATE INDEX IF NOT EXISTS ix_bayar_kwitansi   ON public."Pembayaran" ("NoKwitansi");
CREATE INDEX IF NOT EXISTS ix_reminder_kunci   ON public."ReminderLog" ("Kunci");
-- Kunci unik subjek+kode: pengaman terakhir dari tagihan dobel (dibuat setelah data lama diisi KodeTagihan)
DO $$ BEGIN
  CREATE UNIQUE INDEX IF NOT EXISTS uq_tagihan_subjek_kode ON public."Tagihan" ("PenghuniID", "KodeTagihan") WHERE "KodeTagihan" <> '';
EXCEPTION WHEN unique_violation THEN
  RAISE NOTICE '⚠️ Ada tagihan ganda (subjek + kode sama). Rapikan dulu, lalu jalankan ulang file ini.';
END $$;

-- RLS: browser hanya MEMBACA (staf sesuai peran, subjek miliknya); menulis hanya Apps Script (gas_sah)
DO $$ DECLARE t text; p record; BEGIN
  FOREACH t IN ARRAY ARRAY['Tagihan','Pembayaran','PotonganTagihan','ReminderLog'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, t);
    END LOOP;
    EXECUTE format('REVOKE ALL ON public.%I FROM authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('CREATE POLICY gas_penuh ON public.%I FOR ALL TO anon USING ((SELECT public.gas_sah())) WITH CHECK ((SELECT public.gas_sah()))', t);
  END LOOP;
END $$;
CREATE POLICY baca_app ON public."Tagihan" FOR SELECT TO anon USING (
  (SELECT public.app_role()) = ANY (ARRAY['SA','KEU','PA','PI','PIM']) OR "PenghuniID" = ANY ((SELECT public.app_png_ids())::text[]));
CREATE POLICY baca_app ON public."Pembayaran" FOR SELECT TO anon USING (
  (SELECT public.app_role()) = ANY (ARRAY['SA','KEU','PIM']) OR "PenghuniID" = ANY ((SELECT public.app_png_ids())::text[]));
CREATE POLICY baca_app ON public."PotonganTagihan" FOR SELECT TO anon USING (
  (SELECT public.app_role()) = ANY (ARRAY['SA','KEU','PIM']) OR "PenghuniID" = ANY ((SELECT public.app_png_ids())::text[]));
CREATE POLICY baca_app ON public."ReminderLog" FOR SELECT TO anon USING ((SELECT public.app_role()) = ANY (ARRAY['SA','KEU']));
NOTIFY pgrst, 'reload schema';
SELECT '✅ Modul Tagihan siap' AS status,
       (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Tagihan') AS kolom_tagihan,
       (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('Tagihan','Pembayaran','PotonganTagihan','ReminderLog')) AS jumlah_policy;
```
Bila app membaca langsung dari browser (`supabase-baca.js`), **generate ulang** file baca setelah fungsi baca (`svcTgList`, `svcTgPending`, `svcTgEligible`) berubah, lalu uji paritas baca-langsung vs Apps Script.

### 3.5 App yang sudah punya tabel Tagihan (mis. SIM Asrama ≤ v7.2)
Pertahankan nama kolom lama, tambah kolom baru (aditif), lalu jalankan sekali dari editor:
```javascript
function tgIsiKolomBaru_() {   // isi Jenis/KodeTagihan/NamaTagihan/JumlahAsal/Potongan dari data lama
  const rows = DB.all('Tagihan').filter(function (t) { return !t.KodeTagihan; });
  DB.updateBatch('Tagihan', 'TagihanID', rows.map(function (t) {
    const asal = toNumber_(t.JumlahAsal || t.Jumlah);
    return { TagihanID: t.TagihanID, Jenis: t.Jenis || 'Bulanan', KodeTagihan: t.Periode, NamaTagihan: t.NamaTagihan || TG.namaBulanan(t.Periode),
             JumlahAsal: asal, Potongan: Math.max(0, asal - toNumber_(t.Jumlah)) };
  }));
  return rows.length + ' tagihan diisi';
}
```
Sebelum itu cek tagihan ganda (Supabase: `SELECT "PenghuniID","Periode",count(*) FROM "Tagihan" GROUP BY 1,2 HAVING count(*)>1;`) — indeks unik akan menolak pengisian bila ada ganda. Kode lama yang membaca `Periode` tetap jalan.

---

## 4. Kontrak data (yang dipakai modul dari app)
| Fungsi app | Kegunaan | Catatan |
|---|---|---|
| `DB.all(t)`, `DB.find(t,kol,nilai)`, `DB.filter(t,fn)` | baca (memo per eksekusi) | baris = objek `{Kolom: nilai}` |
| `DB.appendBatch(t, rows)`, `DB.updateBatch(t, kolomId, patches)`, `DB.invalidate(t)` | tulis massal | `updateBatch` menerima kolom berbeda per baris |
| `hapusBanyak_(t, kolomId, ids)` | hapus massal (batal terbitkan, hapus potongan) | **tambahkan** — versi di bawah |
| `reserveIds_(t, n)` | ID berurutan `TGH0001` | Supabase: RPC `reserve_ids`; Sheets: high-water mark |
| `ok_`, `err_`, `toNumber_`, `today_`, `nowIso_`, `periodeNow_`, `jamNow_`, `setting_` | helper umum | `today_()` = `yyyy-MM-dd` zona waktu app |
| `simpanBerkas_(berkas, nama, folder)`, `fileUrl_`, `thumbUrl_` | bukti di Drive | berkas WAJIB `ANYONE_WITH_LINK` + `VIEW` (popup & link Excel) |
| `scopeGender_(u)` *(opsional)*, `writeAudit_(u, aksi, data)` *(opsional)*, `kirimNotifBatch_(event, daftar)` *(opsional, skill notifikasi)* | dicek dengan `typeof` | tanpa modul notifikasi → hanya notifikasi in-app |
| `LockService`, `PROPS` (= Script Properties), `CONFIG.TIMEZONE`, `CONFIG.BUKTI_FOLDER` | | |

`hapusBanyak_` — pilih sesuai database:
```javascript
/* Google Sheets — hapus dari bawah, baris berurutan digabung (sedikit panggilan deleteRows) */
function hapusBanyak_(name, idField, ids) {
  const sh = DB.sheet(name), c = DB.headers(name).indexOf(idField) + 1, last = sh.getLastRow();
  if (last < 2 || c < 1) return 0;
  const set = {}; ids.forEach(function (id) { set[String(id)] = 1; });
  const baris = [];
  sh.getRange(2, c, last - 1, 1).getValues().forEach(function (r, i) { if (set[String(r[0])]) baris.push(i + 2); });
  for (let i = baris.length - 1; i >= 0;) {
    let j = i;
    while (j > 0 && baris[j - 1] === baris[j] - 1) j--;
    sh.deleteRows(baris[j], i - j + 1);
    i = j - 1;
  }
  DB.invalidate(name);
  return baris.length;
}

/* Supabase — DELETE … in.(…) per 100 ID. Bangun filter sendiri: jangan andalkan `v instanceof Array`
   di sbFilter_ (array beda realm/konteks bisa gagal dikenali → filter rusak "Operator tidak didukung"). */
function hapusBanyak_(name, idField, ids) {
  const t = sbVirtual_(name).tabel;
  for (let i = 0; i < ids.length; i += 100) {
    SUPA.req('delete', encodeURIComponent(t) + '?' + idField + '=in.' + encodeURIComponent(sbInList_(ids.slice(i, i + 100))));
  }
  DB.invalidate(name);
  return ids.length;
}
```

---

## 5. `Tagihan.gs` — kode lengkap (teruji)
Salin utuh sebagai berkas baru di Apps Script; ubah hanya objek `TG`. Nama fungsi berawalan `svcTg`/`tg` agar tidak bentrok dengan kode app.
```javascript
/**
 * ============================================================================
 * Tagihan.gs — MODUL TAGIHAN & PEMBAYARAN (skill gas-tagihan-pembayaran)
 * Pola terbukti di SIM Asrama STIS Al Wafa v7.1–v7.2 (Sheets & Supabase).
 * Bergantung pada kontrak data app (DB.*, reserveIds_, ok_/err_, dst — lihat SKILL Bagian 4).
 * ============================================================================
 */

/* ---------------------------------------------------------------------------
 * 1. KONFIGURASI — SATU-SATUNYA BAGIAN YANG DISESUAIKAN PER APP
 * ------------------------------------------------------------------------- */
var TG = {
  subjek: {                                   // entitas yang ditagih (mahasiswa/anggota/peserta/siswa)
    tabel: 'Penghuni', id: 'PenghuniID', nama: 'NamaLengkap', nomor: 'NIM',
    hp: 'NoHP', email: 'Email', userId: 'UserID', gender: 'JenisKelamin',
    aktif: function (r) { return r.Status === 'Aktif'; }
  },
  label: 'Mahasiswa',
  hargaBulanan: function (s) {                // nominal tagihan BULANAN sebelum potongan
    var pk = DB.find('Paket', 'PaketID', s.PaketID) || {};
    return toNumber_(pk.Harga);
  },
  namaBulanan: function (periode) { return 'Biaya Asrama ' + tgLabel_(periode); },
  peranKelola: ['SA', 'KEU'],                 // terbitkan, verifikasi, batal, potongan, ubah nominal
  peranLihat: ['SA', 'KEU', 'PA', 'PI', 'PIM'],
  peranSubjek: 'PNG',                         // peran login milik subjek (bayar sendiri)
  folderBukti: function () { return CONFIG.BUKTI_FOLDER; },
  maksBulan: 24
};
var TG_SID = TG.subjek.id;                    // kolom kunci subjek di Tagihan/Pembayaran/PotonganTagihan
var TG_BELUM = { 'Belum Bayar': 1, 'Terlambat': 1 };
var TG_TANPA_REMINDER = { 'Lunas': 1, 'Gratis': 1, 'Menunggu Verifikasi': 1 };
var TG_BISA_BATAL = { 'Belum Bayar': 1, 'Terlambat': 1, 'Gratis': 1 };
var TG_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/* ---------------------------------------------------------------------------
 * 2. HELPER
 * ------------------------------------------------------------------------- */
function tgLabel_(per) {
  var m = String(per || '').match(/^(\d{4})-(\d{2})/);
  return m ? TG_BULAN[parseInt(m[2], 10) - 1] + ' ' + m[1] : String(per || '');
}
function tgRp_(n) { return 'Rp ' + toNumber_(n).toLocaleString('id-ID'); }
/** periodeList hasil centang bulan (atau periode tunggal lama) → unik, urut, valid, maks 24 */
function tgDaftarPeriode_(p) {
  var a = [].concat(p.periodeList || []);
  if (!a.length) a = [p.periode || periodeNow_()];
  var set = {};
  a.forEach(function (x) {
    var s = String(x === null || x === undefined ? '' : x).trim().substring(0, 7);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) set[s] = 1;
  });
  return Object.keys(set).sort().slice(0, TG.maksBulan);
}
function tgIds_(x, maks) {
  var out = [];
  [].concat(x || []).forEach(function (v) {
    var s = String(v === null || v === undefined ? '' : v).trim();
    if (s && out.indexOf(s) === -1) out.push(s);
  });
  return out.slice(0, maks || 3000);
}
function tgPetaSubjek_() {
  var m = {};
  DB.all(TG.subjek.tabel).forEach(function (r) { m[r[TG_SID]] = r; });
  return m;
}
/** batas gender (Admin Putra/Putri) bila app punya scopeGender_ */
function tgGender_(u) { return typeof scopeGender_ === 'function' ? scopeGender_(u) : null; }
function tgAudit_(u, aksi, data) { if (typeof writeAudit_ === 'function') writeAudit_(u, aksi, data); }
function tgWA_(event, daftar) { return typeof kirimNotifBatch_ === 'function' ? kirimNotifBatch_(event, daftar) : 0; }
/** notifikasi in-app sekaligus (1 tulis). rows: [{UserID, Judul, Pesan, Tipe}] */
function tgNotifApp_(rows) {
  rows = rows.filter(function (n) { return n.UserID; });
  if (!rows.length) return;
  var id = reserveIds_('Notifikasi', rows.length);
  DB.appendBatch('Notifikasi', rows.map(function (n, i) {
    return { NotifID: id[i], UserID: n.UserID, Judul: n.Judul, Pesan: n.Pesan, Tipe: n.Tipe || 'info',
             Link: 'tagihan', Dibaca: false, Tanggal: nowIso_() };
  }));
}
/** potongan/beasiswa yang berlaku untuk 1 tagihan */
function tgPotongan_(daftar, sid, jenis, kode, periode, harga) {
  var pot = 0, alasan = [];
  daftar.forEach(function (p) {
    if (p[TG_SID] !== sid || String(p.Aktif).toUpperCase() !== 'YA') return;
    var b = String(p.Berlaku || 'Semua');
    if (!(b === 'Semua' || b === jenis || b === 'KODE:' + kode)) return;
    if (jenis === 'Bulanan' && ((p.Mulai && periode < p.Mulai) || (p.Sampai && periode > p.Sampai))) return;
    pot += p.Tipe === 'Gratis' ? harga : p.Tipe === 'Persen' ? Math.round(harga * toNumber_(p.Nilai) / 100) : toNumber_(p.Nilai);
    if (p.Alasan) alasan.push(p.Alasan);
  });
  pot = Math.max(0, Math.min(pot, harga));
  return { potongan: pot, jumlah: harga - pot, alasan: alasan.join('; ') };
}
function tgBarisTagihan_(id, s, jenis, kode, nama, periode, harga, pot, jatuhTempo, u) {
  var gratis = pot.jumlah === 0;
  var o = { TagihanID: id, Jenis: jenis, Periode: periode, KodeTagihan: kode, NamaTagihan: nama,
            JumlahAsal: harga, Potongan: pot.potongan, Jumlah: pot.jumlah, AlasanPotongan: pot.alasan,
            Status: gratis ? 'Gratis' : 'Belum Bayar', TanggalTerbit: today_(), JatuhTempo: jatuhTempo,
            TanggalLunas: gratis ? today_() : '', DiterbitkanOleh: u.UserID, Keterangan: '' };
  o[TG_SID] = s[TG_SID];
  return o;
}

/* ---------------------------------------------------------------------------
 * 3. DAFTAR & RINGKASAN
 * ------------------------------------------------------------------------- */
function svcTgList(p, u) {
  var subjek = tgPetaSubjek_();
  var rows = DB.all('Tagihan');
  var g = tgGender_(u);
  if (g) rows = rows.filter(function (t) { return (subjek[t[TG_SID]] || {})[TG.subjek.gender] === g; });
  if (p.periode) rows = rows.filter(function (t) { return String(t.Periode) === p.periode; });
  if (p.jenis)   rows = rows.filter(function (t) { return t.Jenis === p.jenis; });
  if (p.status)  rows = rows.filter(function (t) { return t.Status === p.status; });
  var hasil = rows.map(function (t) {
    var s = subjek[t[TG_SID]] || {};
    return Object.assign({}, t, { Nama: s[TG.subjek.nama] || '-', Nomor: s[TG.subjek.nomor] || '' });
  });
  if (p.cari) {
    var q = String(p.cari).toLowerCase();
    hasil = hasil.filter(function (t) {
      return String(t.Nama).toLowerCase().indexOf(q) > -1 || String(t.Nomor).indexOf(q) > -1 ||
             String(t.TagihanID).toLowerCase().indexOf(q) > -1 || String(t.NamaTagihan).toLowerCase().indexOf(q) > -1;
    });
  }
  if (p.denganBukti) hasil = tgTambahBukti_(hasil);       // ekspor rekap + link bukti
  var jumlah = function (st) { return hasil.filter(function (t) { return st[t.Status]; }).reduce(function (s, t) { return s + toNumber_(t.Jumlah); }, 0); };
  var menunggu = {};
  DB.filter('Pembayaran', function (b) { return b.Status === 'Menunggu'; })
    .forEach(function (b) { menunggu[b.GrupBayar || b.PembayaranID] = 1; });   // 1 bukti = 1 transaksi
  return ok_({
    rows: hasil.sort(function (a, b) { return String(b.TanggalTerbit).localeCompare(String(a.TanggalTerbit)); }),
    ringkasan: {
      totalTagihan: hasil.reduce(function (s, t) { return s + toNumber_(t.Jumlah); }, 0),
      terkumpul: jumlah({ 'Lunas': 1 }), tunggakan: jumlah(TG_BELUM),
      totalPotongan: hasil.reduce(function (s, t) { return s + toNumber_(t.Potongan); }, 0),
      jumlahLunas: hasil.filter(function (t) { return t.Status === 'Lunas'; }).length,
      jumlahGratis: hasil.filter(function (t) { return t.Status === 'Gratis'; }).length,
      jumlahBelum: hasil.filter(function (t) { return TG_BELUM[t.Status]; }).length,
      menungguVerifikasi: Object.keys(menunggu).length
    }
  });
}

function svcTgMine(u) {
  var s = DB.find(TG.subjek.tabel, TG.subjek.userId, u.UserID);
  if (!s) return err_('Data ' + TG.label.toLowerCase() + ' tidak ditemukan.', 404);
  var tagihan = DB.filter('Tagihan', function (t) { return t[TG_SID] === s[TG_SID]; })
    .sort(function (a, b) { return String(b.JatuhTempo).localeCompare(String(a.JatuhTempo)); });
  var bayar = DB.filter('Pembayaran', function (b) { return b[TG_SID] === s[TG_SID]; });
  return ok_({
    tagihan: tagihan.map(function (t) {
      return Object.assign({}, t, { pembayaran: bayar.filter(function (b) { return b.TagihanID === t.TagihanID; }) });
    }),
    transaksi: tgRiwayat_(s[TG_SID]).transaksi,          // untuk tombol unduh kwitansi
    rekening: setting_('REKENING_BANK', ''),
    totalTunggakan: tagihan.filter(function (t) { return TG_BELUM[t.Status]; }).reduce(function (x, t) { return x + toNumber_(t.Jumlah); }, 0)
  });
}

/* ---------------------------------------------------------------------------
 * 4. PENERBITAN — BULANAN (bulan apa saja, beberapa sekaligus) & SEKALI BAYAR
 * ------------------------------------------------------------------------- */
/** calon penerima: bulanan → { periodeList } ; sekali → { jenis:'Sekali', kode, nominal } */
function svcTgEligible(p, u) {
  var sekali = p.jenis === 'Sekali';
  var daftar = sekali ? [] : tgDaftarPeriode_(p);
  var kode = sekali ? String(p.kode || '').trim().toUpperCase() : '';
  var ada = {};
  DB.all('Tagihan').forEach(function (t) { ada[t[TG_SID] + '|' + t.KodeTagihan] = 1; });
  var potongan = DB.all('PotonganTagihan');
  var rows = DB.all(TG.subjek.tabel).filter(TG.subjek.aktif).map(function (s) {
    var sid = s[TG_SID], kodeBaru = sekali ? (kode && !ada[sid + '|' + kode] ? [kode] : [])
                                           : daftar.filter(function (per) { return !ada[sid + '|' + per]; });
    var harga = sekali ? toNumber_(p.nominal) : TG.hargaBulanan(s);
    var total = 0, pot = 0;
    kodeBaru.forEach(function (k) {
      var x = tgPotongan_(potongan, sid, sekali ? 'Sekali' : 'Bulanan', k, sekali ? '' : k, harga);
      total += x.jumlah; pot += x.potongan;
    });
    return { SubjekID: sid, Nama: s[TG.subjek.nama], Nomor: s[TG.subjek.nomor], Harga: harga,
             kodeBaru: kodeBaru, Potongan: pot, Total: total };
  }).filter(function (r) { return r.kodeBaru.length > 0; });
  return ok_({ jenis: sekali ? 'Sekali' : 'Bulanan', periodeList: daftar, kode: kode, rows: rows,
               estimasi: rows.reduce(function (s, r) { return s + r.Total; }, 0) });
}

/** payload bulanan: { periodeList, subjekIds? } · sekali: { jenis:'Sekali', kode, nama, nominal, jatuhTempo, subjekIds? } */
function svcTgTerbit(p, u, semua) {
  var sekali = p.jenis === 'Sekali';
  var daftar = sekali ? [] : tgDaftarPeriode_(p);
  var kode = sekali ? String(p.kode || '').trim().toUpperCase() : '';
  if (sekali) {
    if (!/^[A-Z0-9][A-Z0-9-]{1,30}$/.test(kode)) return err_('Kode tagihan wajib (huruf/angka/tanda -, mis. UP-2026).');
    if (!String(p.nama || '').trim()) return err_('Nama tagihan wajib diisi.');
    if (!(toNumber_(p.nominal) >= 0) || String(p.nominal) === '') return err_('Nominal tagihan wajib diisi.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.jatuhTempo || ''))) return err_('Tanggal jatuh tempo wajib (yyyy-MM-dd).');
  } else if (!daftar.length) return err_('Pilih minimal satu bulan tagihan.');
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var ada = {};
    DB.all('Tagihan').forEach(function (t) { ada[t[TG_SID] + '|' + t.KodeTagihan] = 1; });
    var target = DB.all(TG.subjek.tabel).filter(TG.subjek.aktif);
    if (!semua) { var ids = tgIds_(p.subjekIds); target = target.filter(function (s) { return ids.indexOf(s[TG_SID]) > -1; }); }
    var baru = [];
    target.forEach(function (s) {
      (sekali ? [kode] : daftar).forEach(function (k) { if (!ada[s[TG_SID] + '|' + k]) baru.push({ s: s, k: k }); });
    });
    if (!baru.length) return ok_({ dibuat: 0 }, 'Tidak ada tagihan baru — semua sudah diterbitkan.');
    var tgl = ('0' + (parseInt(setting_('JATUH_TEMPO_TANGGAL', '10'), 10) || 10)).slice(-2);
    var potongan = DB.all('PotonganTagihan');
    var idBaru = reserveIds_('Tagihan', baru.length);
    var rows = baru.map(function (x, i) {
      var harga = sekali ? toNumber_(p.nominal) : TG.hargaBulanan(x.s);
      var pot = tgPotongan_(potongan, x.s[TG_SID], sekali ? 'Sekali' : 'Bulanan', x.k, sekali ? '' : x.k, harga);
      return sekali ? tgBarisTagihan_(idBaru[i], x.s, 'Sekali', x.k, String(p.nama).trim(), '', harga, pot, p.jatuhTempo, u)
                    : tgBarisTagihan_(idBaru[i], x.s, 'Bulanan', x.k, TG.namaBulanan(x.k), x.k, harga, pot, x.k + '-' + tgl, u);
    });
    DB.appendBatch('Tagihan', rows);

    // 1 notifikasi + 1 WA per subjek (bukan per bulan); yang Gratis tidak diberi tahu
    var subjek = tgPetaSubjek_(), per = {}, urut = [];
    rows.filter(function (t) { return t.Status !== 'Gratis'; }).forEach(function (t) {
      if (!per[t[TG_SID]]) { per[t[TG_SID]] = []; urut.push(t[TG_SID]); }
      per[t[TG_SID]].push(t);
    });
    var rek = setting_('REKENING_BANK', ''), isi = urut.map(function (sid) {
      var s = subjek[sid] || {}, ts = per[sid];
      var total = ts.reduce(function (a, t) { return a + toNumber_(t.Jumlah); }, 0);
      var label = ts.map(function (t) { return t.Jenis === 'Bulanan' ? tgLabel_(t.Periode) : t.NamaTagihan; }).join(', ');
      return { s: s, judul: ts.length === 1 ? 'Tagihan Baru: ' + label : 'Tagihan Baru ' + ts.length + ' Bulan',
               pesan: 'Tagihan ' + label + ' sebesar ' + tgRp_(total) + ' telah terbit.' +
                      (ts.length > 1 ? ' Bisa dibayar sekaligus atau per bulan.' : ''),
               vars: { periode: label, jumlah: tgRp_(total), rekening: rek, nim: s[TG.subjek.nomor] || '',
                       jatuhTempo: ts[0].JatuhTempo + (ts.length > 1 ? ' (bulan pertama; berikutnya tiap tanggal ' + tgl + ')' : '') },
               refId: ts[0].TagihanID };
    });
    tgNotifApp_(isi.map(function (x) { return { UserID: x.s[TG.subjek.userId], Judul: x.judul, Pesan: x.pesan }; }));
    tgWA_('TAGIHAN_TERBIT', isi.map(function (x) {
      return { penerima: { nama: x.s[TG.subjek.nama], hp: x.s[TG.subjek.hp], email: x.s[TG.subjek.email] }, vars: x.vars, refId: x.refId };
    }));
    var nSubjek = Object.keys(rows.reduce(function (o, t) { o[t[TG_SID]] = 1; return o; }, {})).length;
    return ok_({ dibuat: rows.length, subjek: nSubjek, periodeList: daftar, kode: kode },
      rows.length + ' tagihan diterbitkan untuk ' + nSubjek + ' ' + TG.label.toLowerCase() +
      (sekali ? ' (' + String(p.nama).trim() + ').' : ' (' + daftar.length + ' bulan).'));
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

/* ---------------------------------------------------------------------------
 * 5. BAYAR — 1 BUKTI UNTUK 1 ATAU BEBERAPA TAGIHAN
 * ------------------------------------------------------------------------- */
function svcTgSubmit(p, u) {
  var ids = tgIds_(p.tagihanIds && p.tagihanIds.length ? p.tagihanIds : [p.tagihanId], TG.maksBulan + 1);
  if (!ids.length) return err_('Pilih minimal satu tagihan.');
  if (ids.length > TG.maksBulan) return err_('Maksimal ' + TG.maksBulan + ' tagihan dalam satu pembayaran.');
  var tagihan = ids.map(function (id) { return DB.find('Tagihan', 'TagihanID', id); });
  if (tagihan.some(function (t) { return !t; })) return err_('Tagihan tidak ditemukan.', 404);
  if (u.Role === TG.peranSubjek) {                         // hanya boleh membayar tagihan miliknya
    var milik = DB.filter(TG.subjek.tabel, function (r) { return r[TG.subjek.userId] === u.UserID; }).map(function (r) { return r[TG_SID]; });
    if (tagihan.some(function (t) { return milik.indexOf(t[TG_SID]) === -1; })) return err_('Tagihan ini bukan milik Anda.', 403);
  }
  if (tagihan.some(function (t) { return t[TG_SID] !== tagihan[0][TG_SID]; })) return err_('Satu bukti transfer hanya untuk tagihan satu ' + TG.label.toLowerCase() + '.');
  var salah = tagihan.filter(function (t) { return !TG_BELUM[t.Status]; })[0];
  if (salah) return err_('Tagihan ' + (salah.NamaTagihan || salah.TagihanID) + ' berstatus ' + salah.Status + ' — tidak perlu dibayar lagi.');
  tagihan.sort(function (a, b) { return String(a.JatuhTempo).localeCompare(String(b.JatuhTempo)); });
  var total = tagihan.reduce(function (s, t) { return s + toNumber_(t.Jumlah); }, 0), jumlah = toNumber_(p.jumlah);
  if (jumlah < total) return err_('Nominal transfer ' + tgRp_(jumlah) + ' kurang dari total ' + tgRp_(total) + '.');
  var buktiId = simpanBerkas_(p.bukti, tagihan[0].TagihanID + (tagihan.length > 1 ? '_' + tagihan.length + 'tagihan' : '') + '_bukti', TG.folderBukti()).id;
  if (!buktiId) return err_('Unggah bukti transfer terlebih dahulu.');
  var pid = reserveIds_('Pembayaran', tagihan.length), grup = tagihan.length > 1 ? pid[0] : '', akhir = tagihan.length - 1;
  DB.appendBatch('Pembayaran', tagihan.map(function (t, i) {
    var o = { PembayaranID: pid[i], TagihanID: t.TagihanID, Jumlah: toNumber_(t.Jumlah) + (i === akhir ? jumlah - total : 0),
              Metode: p.metode || 'Transfer', NoReferensi: p.noReferensi || '', BuktiID: buktiId, Status: 'Menunggu',
              TanggalBayar: p.tanggalBayar || today_(), VerifiedBy: '', VerifiedAt: '', Catatan: p.catatan || '',
              GrupBayar: grup, NoKwitansi: '' };
    o[TG_SID] = t[TG_SID];
    return o;
  }));
  DB.updateBatch('Tagihan', 'TagihanID', tagihan.map(function (t) { return { TagihanID: t.TagihanID, Status: 'Menunggu Verifikasi' }; }));
  return ok_({ PembayaranID: pid[0], GrupBayar: grup, jumlahTagihan: tagihan.length, total: jumlah },
    'Bukti pembayaran ' + (tagihan.length > 1 ? tagihan.length + ' tagihan ' : '') + 'terkirim, menunggu verifikasi bendahara.');
}

/* ---------------------------------------------------------------------------
 * 6. VERIFIKASI — 1 KLIK UNTUK SEMUA TAGIHAN DALAM 1 BUKTI
 * ------------------------------------------------------------------------- */
function svcTgVerify(p, u) {
  var bayar = DB.find('Pembayaran', 'PembayaranID', p.pembayaranId);
  if (!bayar) return err_('Pembayaran tidak ditemukan.', 404);
  var anggota = bayar.GrupBayar
    ? DB.filter('Pembayaran', function (b) { return b.GrupBayar === bayar.GrupBayar && b.Status === 'Menunggu'; })
    : (bayar.Status === 'Menunggu' ? [bayar] : []);
  if (!anggota.length) return err_('Pembayaran ini sudah diverifikasi sebelumnya.');
  if (p.aksi === 'tolak' && !String(p.catatan || '').trim()) return err_('Alasan penolakan wajib diisi.');
  var tg = {};
  anggota.forEach(function (b) { tg[b.TagihanID] = DB.find('Tagihan', 'TagihanID', b.TagihanID); });
  if (anggota.some(function (b) { return !tg[b.TagihanID]; })) return err_('Tagihan terkait tidak ditemukan.', 404);
  var label = anggota.map(function (b) { var t = tg[b.TagihanID]; return t.Jenis === 'Bulanan' ? tgLabel_(t.Periode) : t.NamaTagihan; }).join(', ');
  var s = DB.find(TG.subjek.tabel, TG_SID, bayar[TG_SID]) || {}, waktu = nowIso_(), ref = bayar.GrupBayar || bayar.PembayaranID;
  var penerima = { nama: s[TG.subjek.nama], hp: s[TG.subjek.hp], email: s[TG.subjek.email] };

  if (p.aksi === 'tolak') {
    DB.updateBatch('Pembayaran', 'PembayaranID', anggota.map(function (b) {
      return { PembayaranID: b.PembayaranID, Status: 'Ditolak', VerifiedBy: u.UserID, VerifiedAt: waktu, Catatan: p.catatan };
    }));
    DB.updateBatch('Tagihan', 'TagihanID', anggota.map(function (b) { return { TagihanID: b.TagihanID, Status: 'Belum Bayar' }; }));
    tgNotifApp_([{ UserID: s[TG.subjek.userId], Judul: 'Bukti Pembayaran Ditolak', Pesan: p.catatan + ' (' + label + ')', Tipe: 'danger' }]);
    tgWA_('PEMBAYARAN_VERIFIKASI', [{ penerima: penerima, vars: { periode: label, status: 'DITOLAK', catatan: 'Alasan: ' + p.catatan }, refId: ref }]);
    return ok_({ jumlahTagihan: anggota.length }, 'Pembayaran ' + (anggota.length > 1 ? anggota.length + ' tagihan ' : '') + 'ditolak.');
  }

  var noKw = tgNoKwitansi_();                              // 1 kwitansi per transaksi (bukti)
  DB.updateBatch('Pembayaran', 'PembayaranID', anggota.map(function (b) {
    return { PembayaranID: b.PembayaranID, Status: 'Terverifikasi', VerifiedBy: u.UserID, VerifiedAt: waktu, NoKwitansi: noKw };
  }));
  var terbayar = {};
  DB.filter('Pembayaran', function (b) { return tg[b.TagihanID] && b.Status === 'Terverifikasi'; })
    .forEach(function (b) { terbayar[b.TagihanID] = (terbayar[b.TagihanID] || 0) + toNumber_(b.Jumlah); });
  var semuaLunas = true;
  DB.updateBatch('Tagihan', 'TagihanID', anggota.map(function (b) {
    var t = tg[b.TagihanID], dibayar = terbayar[b.TagihanID] || 0, patch = { TagihanID: t.TagihanID };
    if (dibayar >= toNumber_(t.Jumlah)) { patch.Status = 'Lunas'; patch.TanggalLunas = today_(); } else semuaLunas = false;
    if (dibayar > toNumber_(t.Jumlah)) patch.Keterangan = 'Kelebihan bayar ' + tgRp_(dibayar - toNumber_(t.Jumlah));
    return patch;
  }));
  tgNotifApp_([{ UserID: s[TG.subjek.userId], Judul: 'Pembayaran Terverifikasi',
                 Pesan: 'Tagihan ' + label + ' telah ' + (semuaLunas ? 'Lunas' : 'diperbarui') + '. Kwitansi ' + noKw + ' bisa diunduh.', Tipe: 'success' }]);
  tgWA_('PEMBAYARAN_VERIFIKASI', [{ penerima: penerima, vars: { periode: label, status: semuaLunas ? 'LUNAS ✅' : 'Terverifikasi',
         catatan: 'No. kwitansi ' + noKw + '. Terima kasih, pembayaran Anda telah kami terima.' }, refId: ref }]);
  return ok_({ statusTagihan: semuaLunas ? 'Lunas' : 'Terverifikasi', jumlahTagihan: anggota.length, noKwitansi: noKw },
    (anggota.length > 1 ? anggota.length + ' tagihan' : 'Pembayaran') + ' diverifikasi · kwitansi ' + noKw + '.');
}

function svcTgPending(p, u) {
  var subjek = tgPetaSubjek_(), g = tgGender_(u);
  var rows = DB.filter('Pembayaran', function (b) { return b.Status === 'Menunggu'; });
  if (g) rows = rows.filter(function (b) { return (subjek[b[TG_SID]] || {})[TG.subjek.gender] === g; });
  return ok_(rows.map(function (b) {
    var s = subjek[b[TG_SID]] || {}, t = DB.find('Tagihan', 'TagihanID', b.TagihanID) || {};
    return Object.assign({}, b, { Nama: s[TG.subjek.nama] || '-', Nomor: s[TG.subjek.nomor] || '', Periode: t.Periode || '',
      NamaTagihan: t.NamaTagihan || '', NominalTagihan: toNumber_(t.Jumlah), BuktiURL: fileUrl_(b.BuktiID), BuktiThumb: thumbUrl_(b.BuktiID, 480) });
  }));
}

/* ---------------------------------------------------------------------------
 * 7. BATAL TERBITKAN & UBAH NOMINAL (potongan manual)
 * ------------------------------------------------------------------------- */
function svcTgCancel(p, u) {
  var ids = tgIds_(p.tagihanIds);
  if (!ids.length) return err_('Pilih minimal satu tagihan yang akan dibatalkan.');
  var lock = LockService.getScriptLock(), hasil = null, audit = null;
  try {
    lock.waitLock(20000);
    var set = {};
    ids.forEach(function (id) { set[id] = 1; });
    var tagihan = DB.all('Tagihan').filter(function (t) { return set[t.TagihanID]; });
    if (!tagihan.length) return err_('Tagihan tidak ditemukan (mungkin sudah dibatalkan).', 404);
    var adaBayar = {};
    DB.all('Pembayaran').forEach(function (b) {
      if (set[b.TagihanID] && (b.Status === 'Menunggu' || b.Status === 'Terverifikasi')) adaBayar[b.TagihanID] = b.Status;
    });
    var subjek = tgPetaSubjek_(), hapus = [], lewati = [];
    tagihan.forEach(function (t) {
      var info = { TagihanID: t.TagihanID, Nama: (subjek[t[TG_SID]] || {})[TG.subjek.nama] || '-', NamaTagihan: t.NamaTagihan, Status: t.Status };
      if (!TG_BISA_BATAL[t.Status]) { info.alasan = 'Sudah ' + t.Status; lewati.push(info); return; }
      if (adaBayar[t.TagihanID]) { info.alasan = adaBayar[t.TagihanID] === 'Menunggu' ? 'Ada bukti menunggu verifikasi' : 'Sudah ada pembayaran terverifikasi'; lewati.push(info); return; }
      hapus.push(t);
    });
    if (!hapus.length) return err_('Tidak ada tagihan yang bisa dibatalkan — ' + lewati.length + ' tagihan sudah dibayar / menunggu verifikasi.');
    hapusBanyak_('Tagihan', 'TagihanID', hapus.map(function (t) { return t.TagihanID; }));
    var per = {}, urut = [];
    hapus.filter(function (t) { return t.Status !== 'Gratis'; }).forEach(function (t) {
      if (!per[t[TG_SID]]) { per[t[TG_SID]] = []; urut.push(t[TG_SID]); }
      per[t[TG_SID]].push(t);
    });
    tgNotifApp_(urut.map(function (sid) {
      var ts = per[sid], total = ts.reduce(function (a, t) { return a + toNumber_(t.Jumlah); }, 0);
      return { UserID: (subjek[sid] || {})[TG.subjek.userId], Judul: 'Tagihan Dibatalkan', Tipe: 'warning',
               Pesan: 'Tagihan ' + ts.map(function (t) { return t.NamaTagihan; }).join(', ') + ' (' + tgRp_(total) + ') dibatalkan bendahara. Tidak perlu dibayar.' };
    }));
    var nSubjek = Object.keys(hapus.reduce(function (o, t) { o[t[TG_SID]] = 1; return o; }, {})).length;
    audit = { dibatalkan: hapus.length, subjek: nSubjek, dilewati: lewati.length, ids: hapus.map(function (t) { return t.TagihanID; }).join(',') };
    hasil = ok_({ dibatalkan: hapus.length, subjek: nSubjek, dilewati: lewati },
      hapus.length + ' tagihan dibatalkan (' + nSubjek + ' ' + TG.label.toLowerCase() + ').' +
      (lewati.length ? ' ' + lewati.length + ' dilewati karena sudah dibayar / menunggu verifikasi.' : ''));
  } finally { try { lock.releaseLock(); } catch (e) {} }
  if (audit) tgAudit_(u, 'billing.cancel', audit);       // setelah kunci dilepas
  return hasil;
}

/** ubah nominal 1 tagihan yang belum dibayar (potongan/beasiswa susulan): { tagihanId, jumlahBaru, alasan } */
function svcTgUbahNominal(p, u) {
  var t = DB.find('Tagihan', 'TagihanID', p.tagihanId);
  if (!t) return err_('Tagihan tidak ditemukan.', 404);
  if (!TG_BELUM[t.Status] && t.Status !== 'Gratis') return err_('Hanya tagihan yang belum dibayar yang bisa diubah (status ' + t.Status + ').');
  var asal = toNumber_(t.JumlahAsal || t.Jumlah), baru = toNumber_(p.jumlahBaru);
  if (String(p.jumlahBaru) === '' || baru < 0 || baru > asal) return err_('Nominal baru harus 0 s.d. ' + tgRp_(asal) + '.');
  if (!String(p.alasan || '').trim()) return err_('Alasan perubahan wajib diisi.');
  var patch = { TagihanID: t.TagihanID, Jumlah: baru, JumlahAsal: asal, Potongan: asal - baru, AlasanPotongan: String(p.alasan).trim(),
                Status: baru === 0 ? 'Gratis' : (TG_BELUM[t.Status] ? t.Status : 'Belum Bayar'), TanggalLunas: baru === 0 ? today_() : '' };
  DB.updateBatch('Tagihan', 'TagihanID', [patch]);
  tgAudit_(u, 'billing.ubahNominal', { id: t.TagihanID, dari: toNumber_(t.Jumlah), ke: baru, alasan: patch.AlasanPotongan });
  var s = DB.find(TG.subjek.tabel, TG_SID, t[TG_SID]) || {};
  tgNotifApp_([{ UserID: s[TG.subjek.userId], Judul: 'Nominal Tagihan Diperbarui',
                 Pesan: t.NamaTagihan + ': ' + tgRp_(t.Jumlah) + ' → ' + tgRp_(baru) + ' (' + patch.AlasanPotongan + ').' }]);
  return ok_(patch, 'Nominal tagihan diperbarui menjadi ' + tgRp_(baru) + '.');
}

/* ---------------------------------------------------------------------------
 * 8. POTONGAN / BEASISWA (aturan per subjek, dipakai otomatis saat terbit)
 * ------------------------------------------------------------------------- */
function svcTgDiscountList(p, u) {
  var subjek = tgPetaSubjek_();
  return ok_(DB.all('PotonganTagihan').map(function (r) {
    return Object.assign({}, r, { Nama: (subjek[r[TG_SID]] || {})[TG.subjek.nama] || '-' });
  }));
}
/** { data: { PotonganID?, <SubjekID>, Tipe: Persen|Nominal|Gratis, Nilai, Berlaku: Semua|Bulanan|Sekali|KODE:xxx, Mulai, Sampai, Alasan, Aktif } } */
function svcTgDiscountSave(p, u) {
  var d = p.data || {};
  if (!DB.find(TG.subjek.tabel, TG_SID, d[TG_SID])) return err_(TG.label + ' tidak ditemukan.');
  if (['Persen', 'Nominal', 'Gratis'].indexOf(d.Tipe) === -1) return err_('Tipe potongan: Persen, Nominal, atau Gratis.');
  var nilai = d.Tipe === 'Gratis' ? 100 : toNumber_(d.Nilai);
  if (!(nilai > 0) || (d.Tipe === 'Persen' && nilai > 100)) return err_('Nilai potongan tidak valid.');
  var berlaku = String(d.Berlaku || 'Semua');
  if (!/^(Semua|Bulanan|Sekali|KODE:[A-Z0-9-]+)$/.test(berlaku)) return err_('Berlaku: Semua, Bulanan, Sekali, atau KODE:<kode>.');
  var rx = /^(\d{4}-(0[1-9]|1[0-2]))?$/;
  if (!rx.test(d.Mulai || '') || !rx.test(d.Sampai || '')) return err_('Mulai/Sampai berformat yyyy-MM (boleh kosong).');
  if (!String(d.Alasan || '').trim()) return err_('Alasan potongan wajib (mis. Beasiswa Tahfidz).');
  var row = { Tipe: d.Tipe, Nilai: nilai, Berlaku: berlaku, Mulai: d.Mulai || '', Sampai: d.Sampai || '',
              Alasan: String(d.Alasan).trim(), Aktif: String(d.Aktif || 'YA').toUpperCase() === 'TIDAK' ? 'TIDAK' : 'YA' };
  row[TG_SID] = d[TG_SID];
  if (d.PotonganID && DB.find('PotonganTagihan', 'PotonganID', d.PotonganID)) {
    row.PotonganID = d.PotonganID;
    DB.updateBatch('PotonganTagihan', 'PotonganID', [row]);
    return ok_(row, 'Potongan diperbarui. Berlaku untuk tagihan yang diterbitkan berikutnya.');
  }
  row.PotonganID = reserveIds_('PotonganTagihan', 1)[0]; row.DibuatOleh = u.UserID; row.DibuatPada = nowIso_();
  DB.appendBatch('PotonganTagihan', [row]);
  return ok_(row, 'Potongan disimpan. Berlaku untuk tagihan yang diterbitkan berikutnya.');
}
function svcTgDiscountDelete(p, u) {
  if (!DB.find('PotonganTagihan', 'PotonganID', p.potonganId)) return err_('Potongan tidak ditemukan.', 404);
  hapusBanyak_('PotonganTagihan', 'PotonganID', [p.potonganId]);
  return ok_(null, 'Potongan dihapus (tagihan yang sudah terbit tidak berubah).');
}

/* ---------------------------------------------------------------------------
 * 9. RIWAYAT PEMBAYARAN (Detail Subjek) & EKSPOR DENGAN LINK BUKTI
 * ------------------------------------------------------------------------- */
function tgRiwayat_(sid) {
  var tagihan = DB.filter('Tagihan', function (t) { return t[TG_SID] === sid; })
    .sort(function (a, b) { return String(b.JatuhTempo).localeCompare(String(a.JatuhTempo)); });
  var tg = {};
  tagihan.forEach(function (t) { tg[t.TagihanID] = t; });
  var peta = {}, urut = [];
  DB.filter('Pembayaran', function (b) { return b[TG_SID] === sid; }).forEach(function (b) {
    var k = b.GrupBayar || b.PembayaranID;
    if (!peta[k]) {
      peta[k] = { PembayaranID: b.PembayaranID, GrupBayar: b.GrupBayar || '', TanggalBayar: b.TanggalBayar, Metode: b.Metode,
                  NoReferensi: b.NoReferensi, Status: b.Status, Catatan: b.Catatan, VerifiedAt: b.VerifiedAt, NoKwitansi: b.NoKwitansi || '',
                  BuktiID: b.BuktiID, BuktiURL: fileUrl_(b.BuktiID), BuktiThumb: thumbUrl_(b.BuktiID, 480), Jumlah: 0, item: [] };
      urut.push(k);
    }
    var t = tg[b.TagihanID];
    peta[k].Jumlah += toNumber_(b.Jumlah);
    peta[k].item.push({ TagihanID: b.TagihanID, NamaTagihan: t ? t.NamaTagihan : '(tagihan dibatalkan)', Nominal: t ? toNumber_(t.Jumlah) : 0, Dibatalkan: !t });
  });
  var transaksi = urut.map(function (k) { return peta[k]; }).sort(function (a, b) {
    return String(b.TanggalBayar).localeCompare(String(a.TanggalBayar)) || String(b.PembayaranID).length - String(a.PembayaranID).length ||
           String(b.PembayaranID).localeCompare(String(a.PembayaranID));
  });
  var nilai = function (st) { return tagihan.filter(function (t) { return st[t.Status]; }).reduce(function (s, t) { return s + toNumber_(t.Jumlah); }, 0); };
  var hitung = function (st) { return tagihan.filter(function (t) { return st[t.Status]; }).length; };
  return { tagihan: tagihan, transaksi: transaksi, ringkasan: {
    lunas: nilai({ 'Lunas': 1 }), tunggakan: nilai(TG_BELUM), menunggu: nilai({ 'Menunggu Verifikasi': 1 }),
    potongan: tagihan.reduce(function (s, t) { return s + toNumber_(t.Potongan); }, 0),
    nLunas: hitung({ 'Lunas': 1 }), nBelum: hitung(TG_BELUM), nMenunggu: hitung({ 'Menunggu Verifikasi': 1 }), nGratis: hitung({ 'Gratis': 1 }) } };
}
/** route sendiri ATAU tempel ke aksi detail subjek yang sudah ada (lihat SKILL Bagian 6) */
function svcTgHistory(p, u) {
  var s = DB.find(TG.subjek.tabel, TG_SID, p.subjekId);
  if (!s) return err_(TG.label + ' tidak ditemukan.', 404);
  var g = tgGender_(u);
  if (g && s[TG.subjek.gender] !== g) return err_('Di luar kewenangan Anda.', 403);
  return ok_(tgRiwayat_(s[TG_SID]));
}
/** pembayaran paling relevan per tagihan: Terverifikasi › Menunggu › Ditolak, lalu terbaru */
function tgTambahBukti_(rows) {
  var prio = { 'Terverifikasi': 3, 'Menunggu': 2, 'Ditolak': 1 };
  var kunci = function (b) { return (prio[b.Status] || 0) + '|' + String(b.TanggalBayar) + '|' + ('0000000000' + String(b.PembayaranID).replace(/\D/g, '')).slice(-10); };
  var pilih = {}, perGrup = {};
  DB.all('Pembayaran').forEach(function (b) {
    if (b.GrupBayar) perGrup[b.GrupBayar] = (perGrup[b.GrupBayar] || 0) + 1;
    if (!pilih[b.TagihanID] || kunci(b) > kunci(pilih[b.TagihanID])) pilih[b.TagihanID] = b;
  });
  return rows.map(function (t) {
    var b = pilih[t.TagihanID];
    return Object.assign({}, t, b ? { TanggalBayar: b.TanggalBayar, JumlahBayar: toNumber_(b.Jumlah), MetodeBayar: b.Metode,
      NoReferensi: b.NoReferensi, StatusBayar: b.Status, NoKwitansi: b.NoKwitansi || '', BuktiURL: fileUrl_(b.BuktiID),
      BuktiUntuk: b.GrupBayar ? perGrup[b.GrupBayar] : 1 }
      : { TanggalBayar: '', JumlahBayar: '', MetodeBayar: '', NoReferensi: '', StatusBayar: '', NoKwitansi: '', BuktiURL: '', BuktiUntuk: 0 });
  });
}

/* ---------------------------------------------------------------------------
 * 10. KWITANSI (nomor saat diverifikasi, PDF dibuat di browser, QR verifikasi publik)
 * ------------------------------------------------------------------------- */
function tgNoKwitansi_() {
  var th = today_().substring(0, 4), k = 'SEQ_KWITANSI_' + th, lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var n = (parseInt(PROPS.getProperty(k) || '0', 10) || 0) + 1;
    PROPS.setProperty(k, String(n));
    return setting_('KWITANSI_PREFIX', 'KW') + '-' + th + '-' + ('00000' + n).slice(-6);
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
function tgKodeKwitansi_(no) {
  var rahasia = PROPS.getProperty('QR_SECRET') || PROPS.getProperty('TOKEN_SECRET') || 'ganti-rahasia';
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(no), rahasia)).replace(/[^A-Za-z0-9]/g, '').substring(0, 10);
}
function tgTerbilang_(n) {
  n = Math.floor(Math.abs(toNumber_(n)));
  var s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  var f = function (x) {
    if (x < 12) return s[x];
    if (x < 20) return f(x - 10) + ' belas';
    if (x < 100) return f(Math.floor(x / 10)) + ' puluh ' + f(x % 10);
    if (x < 200) return 'seratus ' + f(x - 100);
    if (x < 1000) return f(Math.floor(x / 100)) + ' ratus ' + f(x % 100);
    if (x < 2000) return 'seribu ' + f(x - 1000);
    if (x < 1e6) return f(Math.floor(x / 1000)) + ' ribu ' + f(x % 1000);
    if (x < 1e9) return f(Math.floor(x / 1e6)) + ' juta ' + f(x % 1e6);
    if (x < 1e12) return f(Math.floor(x / 1e9)) + ' miliar ' + f(x % 1e9);
    return f(Math.floor(x / 1e12)) + ' triliun ' + f(x % 1e12);
  };
  var hasil = n === 0 ? 'nol' : f(n).replace(/\s+/g, ' ').trim();
  return hasil.charAt(0).toUpperCase() + hasil.slice(1) + ' rupiah';
}
/** data kwitansi untuk PDF: { pembayaranId } — pemilik atau peranLihat */
function svcTgReceipt(p, u) {
  var b = DB.find('Pembayaran', 'PembayaranID', p.pembayaranId);
  if (!b || b.Status !== 'Terverifikasi' || !b.NoKwitansi) return err_('Kwitansi belum tersedia (pembayaran belum diverifikasi).', 404);
  var s = DB.find(TG.subjek.tabel, TG_SID, b[TG_SID]) || {};
  if (u.Role === TG.peranSubjek && s[TG.subjek.userId] !== u.UserID) return err_('Kwitansi ini bukan milik Anda.', 403);
  var g = tgGender_(u);
  if (g && s[TG.subjek.gender] !== g) return err_('Di luar kewenangan Anda.', 403);
  var anggota = b.GrupBayar ? DB.filter('Pembayaran', function (x) { return x.GrupBayar === b.GrupBayar && x.Status === 'Terverifikasi'; }) : [b];
  var item = anggota.map(function (x) {
    var t = DB.find('Tagihan', 'TagihanID', x.TagihanID) || {};
    return { TagihanID: x.TagihanID, NamaTagihan: t.NamaTagihan || x.TagihanID, Jumlah: toNumber_(x.Jumlah) };
  });
  var total = item.reduce(function (a, x) { return a + x.Jumlah; }, 0);
  var verif = DB.find('Users', 'UserID', b.VerifiedBy) || {};
  var kode = tgKodeKwitansi_(b.NoKwitansi);
  return ok_({ noKwitansi: b.NoKwitansi, tanggal: String(b.VerifiedAt).substring(0, 10), tanggalBayar: b.TanggalBayar,
    nama: s[TG.subjek.nama] || '-', nomor: s[TG.subjek.nomor] || '', item: item, total: total, terbilang: tgTerbilang_(total),
    metode: b.Metode, noReferensi: b.NoReferensi, diverifikasiOleh: verif.NamaLengkap || setting_('NAMA_BENDAHARA', 'Bendahara'),
    institusi: setting_('NAMA_INSTITUSI', ''), alamat: setting_('ALAMAT_INSTITUSI', ''), kodeVerifikasi: kode,
    urlVerifikasi: setting_('APP_URL', '') + '#kwitansi=' + encodeURIComponent(b.NoKwitansi + '.' + kode) });
}
/** PUBLIK (tanpa login): { kode: 'KW-2026-000001.AbC123xyZ9' } → keaslian kwitansi, nama disamarkan */
function svcTgVerifyReceipt(p) {
  var x = String(p.kode || ''), titik = x.lastIndexOf('.');
  var no = titik > 0 ? x.substring(0, titik) : '', kode = titik > 0 ? x.substring(titik + 1) : '';
  if (!no || kode !== tgKodeKwitansi_(no)) return ok_({ valid: false }, 'Kwitansi tidak dikenal / kode tidak cocok.');
  var rows = DB.filter('Pembayaran', function (b) { return b.NoKwitansi === no && b.Status === 'Terverifikasi'; });
  if (!rows.length) return ok_({ valid: false }, 'Kwitansi tidak ditemukan atau sudah dibatalkan.');
  var s = DB.find(TG.subjek.tabel, TG_SID, rows[0][TG_SID]) || {};
  var samar = String(s[TG.subjek.nama] || '').split(/\s+/).map(function (w) { return w ? w.charAt(0) + '***' : ''; }).join(' ');
  return ok_({ valid: true, noKwitansi: no, nama: samar, total: rows.reduce(function (a, b) { return a + toNumber_(b.Jumlah); }, 0),
               tanggal: String(rows[0].VerifiedAt).substring(0, 10), jumlahTagihan: rows.length }, 'Kwitansi asli.');
}

/* ---------------------------------------------------------------------------
 * 11. REMINDER H-3 / H-0 (per tagihan, hanya yang belum bayar) + TANDAI TERLAMBAT
 * ------------------------------------------------------------------------- */
function tgTambahHari_(ymd, n) { var d = new Date(ymd + 'T12:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd'); }
function tgHitungReminder_(jenis, tanggal, u) {
  tanggal = tanggal || today_();
  var jt = jenis === 'H3' ? tgTambahHari_(tanggal, 3) : tanggal, g = u ? tgGender_(u) : null;
  var subjek = tgPetaSubjek_(), sudah = {}, kirim = [], lewati = [];
  DB.all('ReminderLog').forEach(function (r) { if (r.Status !== 'Gagal') sudah[r.Kunci] = r.Tanggal; });
  DB.all('Tagihan').filter(function (t) { return String(t.JatuhTempo).substring(0, 10) === jt; }).forEach(function (t) {
    var s = subjek[t[TG_SID]];
    if (!s || (g && s[TG.subjek.gender] !== g)) return;
    var kunci = jenis + '|' + t.TagihanID;
    var x = { kunci: kunci, SubjekID: t[TG_SID], TagihanID: t.TagihanID, Nama: s[TG.subjek.nama], Nomor: s[TG.subjek.nomor],
              HP: s[TG.subjek.hp], Email: s[TG.subjek.email], NamaTagihan: t.NamaTagihan, Jumlah: toNumber_(t.Jumlah), JatuhTempo: jt, Status: t.Status };
    if (TG_TANPA_REMINDER[t.Status]) { x.alasan = 'Sudah ' + t.Status; lewati.push(x); return; }
    if (!TG.subjek.aktif(s)) { x.alasan = TG.label + ' tidak aktif'; lewati.push(x); return; }
    if (sudah[kunci]) { x.alasan = 'Sudah diingatkan'; x.sudah = true; lewati.push(x); return; }
    kirim.push(x);
  });
  return { jenis: jenis, tanggal: tanggal, jatuhTempo: jt, kirim: kirim, lewati: lewati };
}
function tgJalankanReminder_(jenis, tanggal, opsi, u) {
  opsi = opsi || {};
  var h = tgHitungReminder_(jenis, tanggal, u), sasaran = h.kirim;
  if (opsi.ulang) sasaran = sasaran.concat(h.lewati.filter(function (x) { return x.sudah; }));
  if (opsi.ids && opsi.ids.length) sasaran = sasaran.filter(function (x) { return opsi.ids.indexOf(x.SubjekID) > -1; });
  if (!sasaran.length) return { jenis: jenis, jatuhTempo: h.jatuhTempo, penerima: 0, diantrekan: 0, lewati: h.lewati.length };
  var rek = setting_('REKENING_BANK', '');
  var n = tgWA_(jenis === 'H3' ? 'TAGIHAN_REMINDER_H3' : 'TAGIHAN_REMINDER_H0', sasaran.map(function (x) {
    return { penerima: { nama: x.Nama, hp: x.HP, email: x.Email }, refId: x.TagihanID,
             vars: { periode: x.NamaTagihan, jumlah: tgRp_(x.Jumlah), jatuhTempo: x.JatuhTempo, rekening: rek, nim: x.Nomor,
                     hari: jenis === 'H3' ? '3 hari lagi' : 'hari ini' } };
  }));
  var ids = reserveIds_('ReminderLog', sasaran.length), now = nowIso_();
  DB.appendBatch('ReminderLog', sasaran.map(function (x, i) {
    var o = { ReminderID: ids[i], Kunci: x.kunci, Jenis: jenis, TagihanID: x.TagihanID, Nama: x.Nama, Jumlah: x.Jumlah,
              JatuhTempo: x.JatuhTempo, Mode: opsi.mode || 'Manual', Status: n ? 'Diantrekan' : 'Gagal', Oleh: u ? u.NamaLengkap : 'Sistem', Tanggal: now };
    o[TG_SID] = x.SubjekID;
    return o;
  }));
  return { jenis: jenis, jatuhTempo: h.jatuhTempo, penerima: sasaran.length, diantrekan: n, lewati: h.lewati.length };
}
function svcTgReminderPreview(p, u) {
  var tgl = /^\d{4}-\d{2}-\d{2}$/.test(String(p.tanggal || '')) ? p.tanggal : today_();
  return ok_({ tanggal: tgl, H3: tgHitungReminder_('H3', tgl, u), H0: tgHitungReminder_('H0', tgl, u) });
}
function svcTgReminderRun(p, u) {
  var tgl = /^\d{4}-\d{2}-\d{2}$/.test(String(p.tanggal || '')) ? p.tanggal : today_();
  var r = tgJalankanReminder_(p.jenis === 'H0' ? 'H0' : 'H3', tgl, { ulang: !!p.ulang, ids: p.ids || [] }, u);
  return ok_(r, r.penerima ? 'Pengingat diantrekan untuk ' + r.penerima + ' ' + TG.label.toLowerCase() + '.' : 'Tidak ada penerima (semua lunas / sudah diingatkan).');
}
/** panggil dari trigger 1 menit/1 jam yang sudah ada — sekali per hari setelah REMINDER_JAM */
function tgReminderOtomatis_() {
  if (setting_('REMINDER_OTOMATIS', 'TIDAK') !== 'YA') return;
  var hari = today_();
  if (PROPS.getProperty('TG_REMINDER_TERAKHIR') === hari || jamNow_() < setting_('REMINDER_JAM', '08:00')) return;
  PROPS.setProperty('TG_REMINDER_TERAKHIR', hari);            // tandai dulu → tidak dobel walau error
  tgTandaiTerlambat_();
  if (setting_('REMINDER_H3', 'YA') === 'YA') tgJalankanReminder_('H3', hari, { mode: 'Otomatis' }, null);
  if (setting_('REMINDER_H0', 'YA') === 'YA') tgJalankanReminder_('H0', hari, { mode: 'Otomatis' }, null);
}
function tgTandaiTerlambat_() {
  var hari = today_();
  var lewat = DB.all('Tagihan').filter(function (t) { return t.Status === 'Belum Bayar' && t.JatuhTempo && String(t.JatuhTempo).substring(0, 10) < hari; });
  if (lewat.length) DB.updateBatch('Tagihan', 'TagihanID', lewat.map(function (t) { return { TagihanID: t.TagihanID, Status: 'Terlambat' }; }));
  return lewat.length;
}
```

---

## 6. Route, izin, Turbo, audit
```javascript
// execute_(action, p, u) — tambahkan:
case 'billing.list':          return svcTgList(p, u);              // + {denganBukti:true} untuk ekspor
case 'billing.mine':          return svcTgMine(u);
case 'billing.eligible':      return svcTgEligible(p, u);
case 'billing.genBatch':      return svcTgTerbit(p, u, true);      // bulanan {periodeList} · sekali {jenis:'Sekali',kode,nama,nominal,jatuhTempo}
case 'billing.genForSelected':return svcTgTerbit(p, u, false);     // + subjekIds
case 'billing.submitProof':   return svcTgSubmit(p, u);            // {tagihanIds:[…]} atau {tagihanId} lama
case 'billing.verifyPayment': return svcTgVerify(p, u);            // {pembayaranId, aksi:'terima'|'tolak', catatan}
case 'billing.pending':       return svcTgPending(p, u);
case 'billing.cancel':        return svcTgCancel(p, u);            // {tagihanIds}
case 'billing.ubahNominal':   return svcTgUbahNominal(p, u);       // {tagihanId, jumlahBaru, alasan}
case 'billing.history':       return svcTgHistory(p, u);           // {subjekId}
case 'billing.receipt':       return svcTgReceipt(p, u);           // {pembayaranId}
case 'kwitansi.verify':       return svcTgVerifyReceipt(p);        // PUBLIK
case 'discount.list':         return svcTgDiscountList(p, u);
case 'discount.save':         return svcTgDiscountSave(p, u);
case 'discount.delete':       return svcTgDiscountDelete(p, u);
case 'reminder.preview':      return svcTgReminderPreview(p, u);
case 'reminder.run':          return svcTgReminderRun(p, u);

// PERMISSIONS
'billing.list': ['SA','KEU','PA','PI','PIM'], 'billing.mine': ['PNG'], 'billing.eligible': ['SA','KEU'],
'billing.genBatch': ['SA','KEU'], 'billing.genForSelected': ['SA','KEU'], 'billing.submitProof': ['PNG','SA','KEU'],
'billing.verifyPayment': ['SA','KEU'], 'billing.pending': ['SA','KEU','PIM','PA','PI'], 'billing.cancel': ['SA','KEU'],
'billing.ubahNominal': ['SA','KEU'], 'billing.history': ['SA','KEU','PA','PI','PIM'], 'billing.receipt': ['PNG','SA','KEU','PA','PI','PIM'],
'kwitansi.verify': '*', 'discount.list': ['SA','KEU','PIM'], 'discount.save': ['SA','KEU'], 'discount.delete': ['SA','KEU'],
'reminder.preview': ['SA','KEU'], 'reminder.run': ['SA','KEU'],
```
- **Turbo/cache (`gas-instant-ux-pro`, mode Retrofit)**: daftarkan aksi BACA (`billing.list, billing.mine, billing.eligible, billing.pending, billing.history, billing.receipt, discount.list, reminder.preview`) di `TURBO_CACHE` (lingkup `adm`; `billing.mine` & `billing.receipt` juga di `TURBO_PER_USER`) dan `kwitansi.verify` di `TURBO_BACA_LAIN`. **Aksi yang tidak terdaftar dianggap TULIS**: tiap dibuka menaikkan versi cache (semua cache basi) dan masuk idempotensi.
- **Audit**: router biasanya mengaudit aksi yang namanya cocok regex `isWriteAction_` (`gen|submit|verify|save|run|…`). `cancel` dan `ubahNominal` sering **tidak** cocok → modul menulis audit sendiri (`tgAudit_`) **setelah** kunci dilepas (kunci GAS bisa reentrant; `antreAudit_` yang melepas kunci akan melepas kunci milik pemanggil). Jangan memberi nama aksi yang cocok regex sekaligus memanggil `tgAudit_` (audit dobel).
- Detail subjek yang sudah ada (mis. `residents.profile`): boleh tempelkan `hasil.riwayatBayar = tgRiwayat_(id)` **hanya bila** `p.subjekId` ada dan peran ∈ `TG.peranLihat` — tambahkan kuncinya hanya saat diizinkan agar bentuk respons lama untuk peran lain tidak berubah.

---

## 7. Frontend

### 7.1 `tagihan-ui.js` (vanilla JS — bisa dipanggil dari Vue/React/HTML biasa)
```javascript
/* ============================================================================
 * tagihan-ui.js — utilitas frontend modul Tagihan (vanilla JS, bisa dipakai di Vue/React/HTML biasa)
 *   bukaBuktiPopup · pemilihBulan · unduhExcelTautan · cetakKwitansi · tgPeriodeLabel
 * Pustaka CDN (lazy): SheetJS 0.18.5 (ekspor), jsPDF 2.5.1 + qrcode-generator 1.4.4 (kwitansi)
 * ========================================================================== */
var TG_BULAN_UI = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tgPeriodeLabel(p) { var x = String(p || '').split('-'); return x.length < 2 ? String(p || '') : TG_BULAN_UI[+x[1] - 1] + ' ' + x[0]; }
function rupiahTg(n) { return 'Rp ' + (Number(n) || 0).toLocaleString('id-ID'); }
function muatSkripTg(url, cek) {
  return new Promise(function (ok, gagal) {
    if (cek()) return ok();
    var s = document.createElement('script'); s.src = url; s.onload = function () { cek() ? ok() : gagal(new Error('Pustaka gagal dimuat: ' + url)); };
    s.onerror = function () { gagal(new Error('Pustaka gagal dimuat: ' + url)); }; document.head.appendChild(s);
  });
}

/* ---- 1. POPUP BUKTI TRANSFER — tidak pernah membuka tab/jendela baru ---------------------------
 * o: { id (Drive file ID) | url, judul, sub }. Gambar = thumbnail Drive w1600; PDF/gagal → iframe /preview.
 * Berkas bukti WAJIB dibagikan "siapa saja yang memiliki link" (saveFile_ → setSharing ANYONE_WITH_LINK VIEW).
 *
 * ⚠️ CATATAN KEAMANAN: bukti transfer berisi data keuangan pribadi. Siapa pun yang memegang link bisa membukanya.
 *   - ID berkas acak dan tidak bisa ditebak, tetapi link yang bocor = berkas terbuka.
 *   - Link hanya boleh keluar dari API ke peran yang berhak (cek peran + kepemilikan di server). Jangan tampil di URL halaman, log, atau pesan WA/email.
 *   - Beri tahu pemilik app risikonya. Alternatif yang lebih ketat (lebih lambat): jangan bagikan berkas; sediakan rute server yang mengecek peran lalu
 *     mengembalikan gambar sebagai base64 (batasi ukuran), dan tampilkan di popup tanpa link Drive. */
function bukaBuktiPopup(o) {
  var m = String(o.url || '').match(/\/d\/([\w-]+)|[?&]id=([\w-]+)/), id = o.id || (m ? m[1] || m[2] : '');
  var lama = document.querySelector('.tgb-overlay'); if (lama) lama.remove();
  var ov = document.createElement('div'); ov.className = 'tgb-overlay';
  ov.innerHTML = '<div class="tgb-pop" role="dialog" aria-modal="true"><div class="tgb-head"><div class="tgb-t"><b></b><small></small></div>' +
    '<div class="tgb-tools"><button type="button" data-a="putar">⟳ Putar</button><button type="button" data-a="zoom">🔍 Perbesar</button>' +
    '<button type="button" data-a="mode">📄 Mode dokumen</button><button type="button" data-a="tutup" aria-label="Tutup">✕</button></div></div>' +
    '<div class="tgb-body"><div class="tgb-muat">Memuat bukti transfer…</div></div><div class="tgb-foot">Esc / klik di luar untuk menutup</div></div>';
  ov.querySelector('.tgb-t b').textContent = '🧾 ' + (o.judul || 'Bukti Transfer');
  ov.querySelector('.tgb-t small').textContent = o.sub || '';
  var body = ov.querySelector('.tgb-body'), putar = 0, zoom = false, mode = 'gambar';
  function tutup() { document.removeEventListener('keydown', esc, true); ov.remove(); }
  function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); tutup(); } }
  function tampil() {
    body.className = 'tgb-body' + (zoom ? ' zoom' : '') + (mode === 'dokumen' ? ' dok' : '');
    ov.querySelectorAll('[data-a=putar],[data-a=zoom]').forEach(function (b) { b.style.display = mode === 'gambar' ? '' : 'none'; });
    ov.querySelector('[data-a=mode]').textContent = mode === 'gambar' ? '📄 Mode dokumen' : '🖼 Mode gambar';
    ov.querySelector('[data-a=zoom]').textContent = zoom ? '⤡ Pas layar' : '🔍 Perbesar';
    if (!id) { body.innerHTML = '<div class="tgb-muat">Bukti tidak tersedia.</div>'; return; }
    if (mode === 'dokumen') { body.innerHTML = ''; var f = document.createElement('iframe'); f.src = 'https://drive.google.com/file/d/' + id + '/preview'; f.title = 'Pratinjau bukti'; body.appendChild(f); return; }
    var img = body.querySelector('img');
    if (!img) {
      body.innerHTML = '<div class="tgb-muat">Memuat bukti transfer…</div>';
      img = new Image(); img.alt = 'Bukti transfer'; img.referrerPolicy = 'no-referrer'; img.style.display = 'none';
      img.onload = function () { var m = body.querySelector('.tgb-muat'); if (m) m.remove(); img.style.display = ''; };
      img.onerror = function () { mode = 'dokumen'; tampil(); };
      img.onclick = function () { zoom = !zoom; tampil(); };
      img.src = 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600';
      body.appendChild(img);
    }
    img.style.transform = 'rotate(' + putar + 'deg)';
  }
  ov.addEventListener('click', function (e) {
    if (e.target === ov) return tutup();
    var a = e.target.getAttribute && e.target.getAttribute('data-a');
    if (a === 'tutup') tutup();
    if (a === 'putar') { putar = (putar + 90) % 360; tampil(); }
    if (a === 'zoom') { zoom = !zoom; tampil(); }
    if (a === 'mode') { mode = mode === 'gambar' ? 'dokumen' : 'gambar'; zoom = false; body.innerHTML = ''; tampil(); }
  });
  document.addEventListener('keydown', esc, true);
  document.body.appendChild(ov);                 // di <body>, BUKAN di dalam modal (transform/backdrop-filter memerangkap position:fixed)
  tampil();
  return tutup;
}

/* ---- 2. PEMILIH BULAN — centang bulan apa saja, lintas tahun -------------------------------------
 * pemilihBulan(el, { awal: ['2026-10'], onChange: function (periodeList) {} }) → { ambil(), set(list) } */
function pemilihBulan(el, opsi) {
  opsi = opsi || {};
  var kini = new Date(), tahun = kini.getFullYear(), dipilih = (opsi.awal || []).slice();
  var kode = function (th, b) { return th + '-' + ('0' + b).slice(-2); };
  function berurutan(n) {
    var out = []; for (var i = 0; i < n; i++) { var x = new Date(kini.getFullYear(), kini.getMonth() + i, 1); out.push(kode(x.getFullYear(), x.getMonth() + 1)); }
    return out;
  }
  function ubah(list) { dipilih = list.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(); gambar(); if (opsi.onChange) opsi.onChange(dipilih.slice()); }
  function gambar() {
    var h = '<div class="tgm-bar"><span class="tgm-th"><button type="button" data-th="-1" title="Tahun sebelumnya">‹</button><b>' + tahun +
      '</b><button type="button" data-th="1" title="Tahun berikutnya">›</button></span>' +
      '<button type="button" data-n="1">Bulan ini</button><button type="button" data-n="5">5 bulan ke depan</button>' +
      '<button type="button" data-n="6">6 bulan</button><button type="button" data-n="0">Kosongkan</button></div><div class="tgm-grid">';
    for (var b = 1; b <= 12; b++) {
      var k = kode(tahun, b), on = dipilih.indexOf(k) > -1;
      h += '<button type="button" class="tgm-chip' + (on ? ' on' : '') + '" data-k="' + k + '" aria-pressed="' + on + '">' + (on ? '✓ ' : '') + TG_BULAN_UI[b - 1] + '</button>';
    }
    el.innerHTML = h + '</div><p class="tgm-ket">' + (dipilih.length ? '<b>' + dipilih.length + ' bulan dipilih:</b> ' + dipilih.map(tgPeriodeLabel).join(', ') : 'Belum ada bulan dipilih.') + '</p>';
  }
  el.onclick = function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.th) { tahun += +t.dataset.th; gambar(); return; }
    if (t.dataset.n !== undefined) { ubah(+t.dataset.n ? berurutan(+t.dataset.n) : []); return; }
    if (t.dataset.k) { var i = dipilih.indexOf(t.dataset.k); ubah(i > -1 ? dipilih.filter(function (x) { return x !== t.dataset.k; }) : dipilih.concat([t.dataset.k])); }
  };
  gambar();
  return { ambil: function () { return dipilih.slice(); }, set: function (l) { ubah(l || []); } };
}

/* ---- 3. EKSPOR EXCEL DENGAN LINK YANG BISA DIKLIK -------------------------------------------------- */
async function unduhExcelTautan(rows, namaFile, namaSheet, kolomLink) {
  if (!rows || !rows.length) throw new Error('Tidak ada data untuk diekspor.');
  await muatSkripTg('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', function () { return window.XLSX; });
  var ws = XLSX.utils.json_to_sheet(rows), kolom = Object.keys(rows[0]), c = kolom.indexOf(kolomLink), n = 0;
  if (c > -1) rows.forEach(function (r, i) {
    var ref = XLSX.utils.encode_cell({ r: i + 1, c: c });
    if (r[kolomLink] && ws[ref]) { ws[ref].l = { Target: String(r[kolomLink]), Tooltip: 'Buka bukti transfer' }; n++; }
  });
  ws['!cols'] = kolom.map(function (k) { return { wch: k === kolomLink ? 58 : Math.min(30, Math.max(10, k.length + 3)) }; });
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, String(namaSheet || 'Data').substring(0, 30));
  XLSX.writeFile(wb, (namaFile || 'ekspor') + '.xlsx');
  return n;                                       // jumlah link yang dipasang
}

/* ---- 4. KWITANSI PDF (dibuat di browser dari data billing.receipt) --------------------------------- */
async function cetakKwitansi(d) {
  await muatSkripTg('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', function () { return window.jspdf; });
  await muatSkripTg('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', function () { return window.qrcode; });
  var banyak = d.item.length > 7;                // >7 baris → A4 tegak agar tidak menabrak QR
  var doc = new jspdf.jsPDF({ unit: 'mm', format: banyak ? 'a4' : 'a5', orientation: banyak ? 'portrait' : 'landscape' });
  var W = 210, H = banyak ? 297 : 148, y = 16;
  doc.setFillColor(15, 42, 74); doc.rect(0, 0, W, 8, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(15, 42, 74); doc.text('KWITANSI PEMBAYARAN', 12, y);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(90);
  doc.text(String(d.institusi || ''), 12, y + 5); if (d.alamat) doc.text(String(d.alamat), 12, y + 9);
  doc.setFont('helvetica', 'bold'); doc.setTextColor(0); doc.text('No. ' + d.noKwitansi, W - 12, y, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.text('Tanggal: ' + d.tanggal, W - 12, y + 5, { align: 'right' });
  y += 17; doc.setDrawColor(220); doc.line(12, y, W - 12, y); y += 7;
  var baris = function (k, v) { doc.setTextColor(110); doc.text(k, 12, y); doc.setTextColor(0); doc.text(String(v || '-'), 52, y); y += 6; };
  baris('Telah terima dari', d.nama + (d.nomor ? '  (' + d.nomor + ')' : ''));
  baris('Metode / Ref.', (d.metode || '-') + (d.noReferensi ? ' / ' + d.noReferensi : '') + ' / dibayar ' + d.tanggalBayar);   // font bawaan jsPDF hanya Latin-1: hindari "·", "–", emoji
  y += 2; doc.setFillColor(242, 245, 249); doc.rect(12, y - 4, W - 24, 6, 'F'); doc.setFont('helvetica', 'bold');
  doc.text('Untuk pembayaran', 14, y); doc.text('Jumlah', W - 14, y, { align: 'right' }); doc.setFont('helvetica', 'normal'); y += 6;
  d.item.forEach(function (it) { doc.text(String(it.NamaTagihan), 14, y); doc.text(rupiahTg(it.Jumlah), W - 14, y, { align: 'right' }); y += 5.5; });
  doc.line(12, y - 2, W - 12, y - 2); y += 3; doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text('TOTAL', 14, y); doc.text(rupiahTg(d.total), W - 14, y, { align: 'right' }); y += 6;
  doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.text('Terbilang: ' + d.terbilang, 14, y, { maxWidth: W - 70 });
  var qr = qrcode(0, 'M'); qr.addData(d.urlVerifikasi || d.noKwitansi); qr.make();
  var qy = Math.max(y + 8, H - 40);
  doc.addImage(qr.createDataURL(4, 0), 'GIF', 14, qy, 28, 28);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(110);
  doc.text(['Pindai untuk cek keaslian', 'Kode: ' + d.kodeVerifikasi], 45, qy + 10);
  doc.setFontSize(9); doc.setTextColor(0); doc.text('Diverifikasi oleh,', W - 50, qy + 4); doc.setFont('helvetica', 'bold');
  doc.text(String(d.diverifikasiOleh || 'Bendahara'), W - 50, qy + 24);
  doc.save('Kwitansi_' + String(d.noKwitansi).replace(/[^\w-]/g, '_') + '.pdf');
}
```
### 7.2 `tagihan-ui.css`
```css
/* tagihan-ui.css — gaya popup bukti & pemilih bulan (pakai token warna app bila ada) */
.tgb-overlay{position:fixed;inset:0;z-index:9999;background:rgba(6,18,36,.72);display:flex;align-items:center;justify-content:center;padding:16px}
.tgb-pop{background:var(--surface,#fff);border-radius:14px;width:min(980px,100%);max-height:94vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.tgb-head{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--border,#e2e8f0)}
.tgb-t{flex:1;min-width:180px;display:flex;flex-direction:column;gap:2px}.tgb-t small{color:var(--text-3,#64748b);font-size:12px}
.tgb-tools{display:flex;gap:6px;flex-wrap:wrap}
.tgb-tools button{border:1px solid var(--border,#e2e8f0);background:var(--surface-2,#f8fafc);border-radius:8px;padding:6px 10px;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.tgb-body{flex:1;min-height:240px;overflow:auto;display:flex;align-items:center;justify-content:center;padding:12px;background:var(--surface-2,#f1f5f9)}
.tgb-body img{max-width:100%;max-height:calc(94vh - 150px);object-fit:contain;cursor:zoom-in;transition:transform .2s;border-radius:6px;background:#fff}
.tgb-body.zoom{align-items:flex-start;justify-content:flex-start}.tgb-body.zoom img{max-width:none;max-height:none;cursor:zoom-out}
.tgb-body.dok{padding:0}.tgb-body iframe{width:100%;height:calc(94vh - 120px);border:0;background:#fff}
.tgb-muat{color:var(--text-3,#64748b);font-size:13px}
.tgb-foot{padding:8px 16px;border-top:1px solid var(--border,#e2e8f0);font-size:11.5px;color:var(--text-3,#64748b)}
.tgm-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}
.tgm-bar button{border:1px solid var(--border,#e2e8f0);background:var(--surface,#fff);border-radius:8px;padding:6px 10px;cursor:pointer;font-family:inherit;font-size:12.5px}
.tgm-th{display:inline-flex;align-items:center;gap:6px;background:var(--surface-2,#f1f5f9);border-radius:999px;padding:2px}
.tgm-th button{border:0;background:transparent}.tgm-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
.tgm-chip{border:1px solid var(--border,#e2e8f0);background:var(--surface-2,#f8fafc);border-radius:999px;padding:7px 6px;cursor:pointer;font-family:inherit;font-size:12.5px}
.tgm-chip.on{background:var(--sky,#dbeafe);border-color:var(--blue,#2563eb);color:#1e3a8a;font-weight:600}
.tgm-ket{font-size:12px;color:var(--text-2,#475569);margin:8px 0 0}
@media (max-width:640px){.tgm-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
```

### 7.3 Layar yang dibangun
**Admin — menu "Tagihan & Pembayaran"** (KPI: Total, Lunas, Menunggu Verifikasi *per bukti*, Tunggakan, Total Potongan)
1. **Daftar Tagihan** — filter jenis/status/periode/cari; tombol **⬇ Ekspor Rekap Keuangan** → `billing.list {…filter, denganBukti:true}` → `unduhExcelTautan(rows, nama, 'Tagihan', 'Link Bukti Transfer')`. Kolom lama dulu, lalu `Tanggal Bayar, Nominal Dibayar, Metode, No Referensi, Status Verifikasi, No Kwitansi, Keterangan Bukti ("1 bukti untuk N tagihan"), Link Bukti Transfer`. Ingatkan user: link bisa dibuka siapa saja yang memegangnya → bagikan rekap hanya internal.
2. **Verifikasi Bukti** — kelompokkan `billing.pending` per bukti (kode di 7.4); baris grup bertanda "N tagihan · 1 bukti"; thumbnail → `bukaBuktiPopup`; tombol **Periksa** → modal daftar tagihan dalam bukti + total + **✔ Verifikasi N Tagihan & Tandai Lunas** / **⛔ Tolak** (alasan wajib). Setelah terima tampilkan nomor kwitansi.
3. **Penerbitan** — segmen **＋ Bulanan** | **＋ Sekali Bayar** | **✕ Batal Terbitkan**:
   - Bulanan: `pemilihBulan` (12 chip, ‹ tahun ›, cepat *Bulan ini/5 bulan/6 bulan/Kosongkan*) → `billing.eligible {periodeList}` (debounce 350 ms) → tabel subjek: bulan baru, potongan, total → *Terbitkan Terpilih* / *Terbitkan Semua* (konfirmasi menyebut jumlah tagihan, subjek, total).
   - Sekali: form Kode (huruf besar/angka/-), Nama tagihan, Nominal, Jatuh tempo → eligible `{jenis:'Sekali',kode,nominal}` → terbitkan.
   - Batal: pemilih bulan/kode → muat `billing.list {}` → saring di browser → baris Lunas/Menunggu terkunci 🔒 → *Batalkan Terpilih* / *Batalkan Semua yang Bisa* → `billing.cancel` → tampilkan pesan (termasuk jumlah yang dilewati).
4. **Potongan & Beasiswa** — daftar aturan + form (subjek, Tipe, Nilai, Berlaku, Mulai, Sampai, Alasan, Aktif); tombol **Ubah nominal** per tagihan Belum Bayar (`billing.ubahNominal`).
5. **Pengingat** — pratinjau H-3/H-0 per tanggal (kirim vs dilewati + alasan), *Kirim sekarang*, saklar otomatis & jam.

**Detail subjek** (menu data mahasiswa/anggota) → bagian **Riwayat Pembayaran** (`billing.history` atau `riwayatBayar` pada aksi detail): 4 ringkasan (lunas, menunggu, belum, bukti), chip status per tagihan, tabel transaksi (tanggal, tagihan yang dibayar / "(tagihan dibatalkan)", nominal `white-space:nowrap`, metode/ref, status + alasan tolak, thumbnail → popup, No. kwitansi → unduh). Tampil hanya untuk `TG.peranLihat`.

**Subjek — "Tagihan Saya"**: checkbox per tagihan Belum Bayar/Terlambat + pilih semua; tombol **💳 Bayar N Tagihan Terpilih · Rp total**; modal: daftar tagihan + total + rekening + 1 input berkas ("Cukup 1 bukti transfer untuk semua tagihan di atas") → `billing.submitProof {tagihanIds}`; tombol *Unggah Bukti* per baris tetap ada. Daftar transaksi terverifikasi dengan tombol **⬇ Kwitansi** → `billing.receipt` → `cetakKwitansi(data)`.

**Publik** — rute `#kwitansi=KODE` (tanpa login) → `kwitansi.verify {kode}` → kartu "✅ Kwitansi asli · KW-2026-000123 · A*** F*** · Rp …" atau "❌ tidak dikenal".

### 7.4 Kelompokkan antrean verifikasi per bukti
```javascript
function kelompokPerBukti(pending) {
  var peta = {}, urut = [];
  pending.forEach(function (b) {
    var k = b.GrupBayar || b.PembayaranID;
    if (!peta[k]) { peta[k] = Object.assign({}, b, { anggota: [], Jumlah: 0, NominalTagihan: 0 }); urut.push(k); }
    peta[k].anggota.push(b); peta[k].Jumlah += Number(b.Jumlah) || 0; peta[k].NominalTagihan += Number(b.NominalTagihan) || 0;
  });
  return urut.map(function (k) { var g = peta[k]; g.PembayaranID = g.anggota[0].PembayaranID; return g; });   // kirim ID ini saat verifikasi
}
```

### 7.5 Catatan Vue 3 (pola SIM Asrama)
Komponen lokal (`components: {…}`) ikut diuji kompilasi template · jangan memakai nama data berawalan `_`/`$` · panggil `bersihkanCache()` setelah setiap aksi tulis · naikkan `?v=` di `index.html` agar browser memuat JS baru · fungsi template dari global (`BULAN_ID`) dibungkus method — template hanya melihat `globalProperties`.

---

## 8. Reminder & trigger
- Panggil `tgReminderOtomatis_()` dari trigger yang sudah ada (1 menit/1 jam). Fungsi ini sekali sehari setelah `REMINDER_JAM`: tandai Terlambat, lalu antrekan H-3 dan H-0. Kunci log `H3|TagihanID` → tidak pernah dobel; tagihan sekali bayar ikut diingatkan.
- Template event (registry `NOTIF_EVENTS` skill `gas-notifikasi-wa-crm`), variabel `{nama} {periode} {jumlah} {jatuhTempo} {rekening} {hari} {status} {catatan} {institusi} {link}`:
  - `TAGIHAN_TERBIT` — "Tagihan *{periode}* sebesar *{jumlah}* telah terbit. Jatuh tempo {jatuhTempo}. Bayar ke: {rekening}" (untuk banyak bulan `{periode}` sudah berisi daftar bulan + "boleh dibayar sekaligus atau per bulan").
  - `TAGIHAN_REMINDER_H3` / `_H0` — "Pengingat: *{periode}* sebesar *{jumlah}* jatuh tempo *{jatuhTempo}* ({hari}). Abaikan bila sudah membayar."
  - `PEMBAYARAN_VERIFIKASI` — "Pembayaran {periode}: *{status}*. {catatan}"
- Tanpa modul notifikasi: `tgWA_` mengembalikan 0, log reminder berstatus *Gagal*, notifikasi in-app tetap jalan — sarankan memasang `gas-notifikasi-wa-crm`.

---

## 9. Uji wajib sebelum serah
Buat uji otomatis dengan DB tiruan sesuai kontrak (Sheets: emulator Apps Script; Supabase: Postgres lokal + PostgREST tiruan) dan jalankan **semua uji lama app** juga.
1. **Potongan**: validasi tipe/nilai/berlaku/alasan; persen dalam rentang Mulai–Sampai; `KODE:` khusus tagihan sekali; Gratis → status Gratis + `TanggalLunas`.
2. **Terbit bulanan**: periodeList diurutkan/dibersihkan (`2026-13` dibuang); subjek non-aktif tidak ikut; terbit ulang = 0; jatuh tempo per bulan; 1 notifikasi + 1 WA per subjek; Gratis tidak dinotifikasi; payload lama `{periode}` tetap jalan.
3. **Sekali bayar**: validasi kode/nama/nominal/tanggal; kode di-uppercase; idempotent per kode.
4. **Bayar**: 1 bukti → N baris, `BuktiID` & `GrupBayar` sama, urut jatuh tempo, kelebihan di baris terakhir; tolak bila: milik orang lain (403), status bukan Belum Bayar/Terlambat, campur 2 subjek, nominal kurang, tanpa berkas, tagihan Gratis. Terlambat tetap bisa dibayar.
5. **Verifikasi**: tolak lewat ID anggota ke-2 → semua Ditolak + tagihan Belum Bayar; alasan wajib; grup tidak bisa diproses 2×; terima → semua Lunas, 1 nomor kwitansi, nomor berikutnya urut; bayar tunggal tanpa `GrupBayar`.
6. **Kwitansi**: item/total/terbilang benar; subjek lain 403; admin beda gender 403; pembayaran ditolak tanpa kwitansi; verifikasi publik: asli / kode salah / nomor salah; nama disamarkan.
7. **Riwayat & ekspor**: transaksi bergrup (ditolak + diterima); `denganBukti` memilih Terverifikasi › Menunggu › Ditolak; tanpa flag bentuk respons lama; filter & batas gender berlaku; berkas `.xlsx` berisi hyperlink (cek dengan openpyxl).
8. **Batal & ubah nominal**: Lunas/Menunggu dilewati; Gratis ikut terhapus tanpa notifikasi; tanpa WA; Audit Log berisi daftar ID; bisa diterbitkan ulang; hanya-Lunas → ditolak; ubah nominal 0..JumlahAsal, alasan wajib, 0 → Gratis, pesan memuat nominal lama.
9. **Reminder**: H-0 melewati Lunas/Gratis/Menunggu; tidak dobel; H-3 tagihan sekali bayar; otomatis hanya setelah jam & sekali sehari; Terlambat ditandai.
10. **Supabase**: SQL dijalankan 2× tanpa error; browser tidak bisa INSERT/UPDATE (cek data tidak berubah — PATCH yang disaring RLS bisa membalas 204); paritas baca langsung = Apps Script.
11. **Browser (Chromium/Playwright)**: popup bukti tanpa tab baru (hitung event `page` **setelah** halaman utama dibuat), Putar/Perbesar/Mode dokumen, Esc & klik luar; pemilih bulan lintas tahun; bayar N tagihan + 1 berkas; verifikasi 1 klik; unduh Excel nyata; kwitansi PDF terunduh; batal terbitkan; HP 390 px (grid 3 kolom, popup tidak luber); **0 error JavaScript**.
Jebakan uji: array dari `vm` beda realm → `deepStrictEqual` gagal (bandingkan `JSON.stringify`); `npm i --no-save` menghapus paket lain yang juga `--no-save` (pasang sekaligus).

---

## 10. Panduan pasang untuk user (sesuaikan nama berkas)
1. **Supabase saja**: SQL Editor → jalankan SQL Bagian 3.4 **lebih dulu** → hasil `✅ Modul Tagihan siap`.
2. **Apps Script**: tambah berkas `Tagihan.gs`; timpa berkas yang berubah (Config/Kode/Setup); **Sheets**: jalankan `setup()` (sheet + format teks). Isi Script Property `QR_SECRET` bila belum ada.
3. App lama: jalankan `tgIsiKolomBaru_` sekali (Bagian 3.5).
4. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy** (URL `/exec` tetap).
5. **Frontend**: unggah `tagihan-ui.js`, `tagihan-ui.css`, berkas view yang berubah, `index.html` (`?v=` dinaikkan). **Jangan menimpa `config.js`** milik user → Ctrl+Shift+R.
6. Checklist uji singkat untuk user: terbit 3 bulan untuk 1 subjek uji → bayar 2 bulan dengan 1 foto → verifikasi 1 klik → unduh kwitansi → pindai QR → ekspor Excel & klik link → batal 1 bulan yang belum dibayar → pratinjau reminder.

---

## 11. Jebakan dari produksi
- **Sheets** mengubah `2026-10` → tanggal dan membuang `0` di depan nomor HP: format kolom teks + normalisasi baca.
- **Drive**: bukti harus `ANYONE_WITH_LINK/VIEW`; gambar besar `https://drive.google.com/thumbnail?id=ID&sz=w1600`; PDF/gagal → iframe `https://drive.google.com/file/d/ID/preview`.
- **Popup** di dalam modal yang punya `transform`/`backdrop-filter` → `position:fixed` ikut terperangkap: pasang di `<body>`/akar view; Esc ditangkap fase capture agar modal di bawahnya tidak ikut tertutup.
- **jsPDF** font bawaan hanya Latin-1: hindari `·`, `–`, emoji dalam teks PDF (muncul "Â·"). >7 baris item → A4 tegak.
- **SheetJS 0.18.5**: hyperlink via `ws[sel].l = {Target, Tooltip}`; isi sel = URL itu sendiri (tetap terbaca bila hyperlink hilang).
- **Turbo**: aksi baca baru yang lupa didaftarkan dianggap tulis → semua cache basi tiap dibuka.
- **Kunci & audit**: tulis audit setelah `releaseLock()`.
- **Supabase**: kolom baru wajib ada sebelum Apps Script baru dipasang (PostgREST menolak kolom tak dikenal) — urutan pasang: SQL → Apps Script → frontend (pesan error `Could not find the 'X' column` = SQL belum dijalankan).
- **Nominal**: selalu `toNumber_` (teks "Rp 400.000" dari impor); bandingkan `jumlah < total` di server, bukan hanya di browser.
- **Respons kompatibel**: tambahkan kunci baru hanya bila diminta (`denganBukti`, peran tertentu) agar uji beda/paritas versi lama tetap identik.