---
name: "gas-doc-engine"
description: "Modul generate dokumen berbasis template untuk web app Google Apps Script: pindai placeholder di Docs/Sheets/Slides, form otomatis, TTD multi-pejabat + QR eTTD + PIN, Verifikasi Pusat, keluaran PDF/DOCX/XLSX/PNG, generate massal."
---

# GAS Doc Engine

Satu mesin dokumen yang bisa dipasang ke aplikasi Google Apps Script mana pun. Admin mendesain template sendiri di Google Docs, Sheets, atau Slides. Sistem memindai placeholder `{{...}}`, membangun form isian dari hasil pindai, meminta persetujuan pejabat penanda tangan, lalu menerbitkan dokumen ber-QR yang bisa dicek di satu domain verifikasi pusat.

Konsep ini diangkat dari modul template e-SURAT (STIS Al-Wafa) yang sudah berjalan. Bahasa kode, komentar, dan UI: Bahasa Indonesia. Format respons API: `{ success, data, message }`.

## Prinsip yang menjaga modul tetap berguna di banyak aplikasi

1. **Template = skema.** Placeholder adalah kontrak data antara desainer dokumen dan aplikasi. Kode tidak boleh tahu isi surat; kode hanya membaca kontrak. Karena itu kolom baru cukup ditambah di template lalu dipindai ulang — tanpa ubah kode.
2. **Master tidak pernah disentuh.** Selalu `makeCopy` dulu, isi salinannya. Satu kesalahan tulis ke master merusak semua dokumen berikutnya.
3. **Gaya ikut penanda.** Teks pengganti mewarisi huruf, ukuran, tebal, miring, garis bawah dari placeholder. Admin mengatur tampilan di template, bukan di aplikasi.
4. **TERBIT = beku.** Setelah terbit, data isian, versi template, nomor, hash, dan penanda tangan disimpan dan tidak diubah. Perbaikan lewat tarik kembali → salin jadi draf baru.
5. **Server yang memutuskan.** Nomor, tanggal terbit, kode verifikasi, status, dan hash diisi server; kolom itu dibuang bila datang dari klien.
6. **Aditif.** Pasang ke aplikasi yang sudah punya data: hanya tambah sheet `DE_*`, aksi router baru, dan berkas baru. Jangan ubah sheet, kolom, atau data milik aplikasi induk.

## Alur kerja saat skill ini dipakai

1. **Tanyakan dulu** (pakai AskUserQuestion bila tersedia): jenis dokumen apa saja; engine per jenis (Docs untuk naskah, Sheets untuk tabel/Excel, Slides untuk sertifikat desain bebas); format keluaran; jumlah penanda tangan per jenis; perlu persetujuan pejabat di sistem atau cukup operator; perlu generate massal; arsitektur aplikasi induk (lihat Mode integrasi).
2. **Pelajari aplikasi induk.** Baca router, auth/session, RBAC, sheet penomoran, folder Drive, dan helper yang sudah ada (mis. `bacaSheet_`, `cacheAmbil_`, `writeLog`). Pakai ulang — jangan menggandakan.
3. **Pasang aditif**: sheet `DE_*` lewat fungsi migrasi idempoten, berkas `.gs` baru, aksi baru di router, halaman/komponen baru di frontend.
4. **Tempel kode inti** dari bagian di bawah, sesuaikan nama helper dan aksi dengan aplikasi induk.
5. **Uji** (bagian Pengujian), lalu serahkan panduan admin singkat: cara membuat template, menulis placeholder, mengatur slot TTD, dan PIN pejabat.

### Mode integrasi

| Mode | Arsitektur induk | Pemanggil | Catatan |
| --- | --- | --- | --- |
| Pemula | GAS all-in-one (HtmlService, 4 berkas) | `google.script.run.deAksi(nama, data)` | form di `JavaScript.html` |
| Menengah | frontend statis (GitHub Pages) + GAS REST API | `fetch` POST `text/plain` ke `/exec` | aksi baru di router `doPost` |
| Lanjutan | Vercel + domain kustom + login Google OAuth | sama seperti menengah | pejabat login Google + PIN |

Kode inti (`DE_Template.gs`, `DE_Render.gs`, `DE_Ttd.gs`) sama untuk ketiganya; yang berbeda hanya lapisan pemanggil.

## Spesifikasi placeholder

Pola: `{{ KUNCI }}`, `{{KUNCI|pengubah}}`, `{{#BLOK}}`, `{{?SYARAT}}…{{/SYARAT}}`. Tidak peka huruf besar-kecil; spasi di dalam kurung diabaikan. Kunci: huruf, angka, `_`, dan `.` (untuk kolom blok berulang, mis. `PESERTA.NAMA`).

### Kategori — dari mana nilainya berasal

| Kategori | Contoh | Diisi oleh | Tampil di form |
| --- | --- | --- | --- |
| sistem | `NOMOR` `TANGGAL` `TAHUN` `BULAN_ROMAWI` | server saat terbit | tidak |
| institusi | `INSTITUSI_NAMA` `INSTITUSI_ALAMAT` `LOGO` | AppConfig induk | tidak |
| baku | `PERIHAL` `TUJUAN` `ISI` `LAMPIRAN` `TEMBUSAN` | operator, label bawaan | ya |
| pejabat | `NAMA_PEJABAT_n` `JABATAN_n` `NIP_n` `TTD_n` `QR_n` | slot TTD + DE_Pejabat | hanya pilihan pejabat |
| verifikasi | `QR` `KODE_VERIFIKASI` `URL_VERIFIKASI` | server | tidak |
| kustom | apa pun selain di atas | operator | ya, tipe ditebak dari nama |

Akhiran `_1`, `_2`, … menandai slot penanda tangan. Tanpa akhiran (`{{TTD}}`) = slot 1, agar template lama tetap jalan.

### Tipe kolom (ditebak dari nama, bisa diubah admin)

| Tipe | Tebakan | Form | Di dokumen |
| --- | --- | --- | --- |
| teks | bawaan | input | teks |
| area | mengandung `ALAMAT`, `KETERANGAN`, `CATATAN` | textarea | baris baru dipertahankan |
| naskah | `ISI`, `MENIMBANG`, `MENGINGAT`, `MEMUTUSKAN`, `MENETAPKAN` | editor kaya | paragraf rata kanan-kiri, daftar |
| tanggal | awalan `TGL_`/`TANGGAL_` | date | "28 September 2026" |
| angka | `JUMLAH`, `NOMINAL`, `TOTAL`, `BIAYA` | number | "1.500.000" |
| pilihan | diset admin | select | teks pilihan |
| gambar | awalan `FOTO_`/`GAMBAR_` | unggah | gambar pada kotak penanda |

### Pengubah

`kapital` (NAMA LENGKAP), `judul` (Nama Lengkap), `kecil`, `rupiah` (Rp1.500.000), `terbilang` (satu juta lima ratus ribu rupiah), `tanggal:dd/MM/yyyy`, `bawaan:teks` (cadangan bila kosong). Pengubah hanya mengubah tampilan; data yang disimpan tetap mentah.

### Blok

- `{{#PESERTA}}` di sebuah baris tabel (Docs/Sheets) → baris itu digandakan per item; kolom memakai `{{PESERTA.NAMA}}`. Form menampilkan tabel isian yang bisa ditambah barisnya. Skema menyimpan `{kunci:'PESERTA', tipe:'daftar', kolom:[...]}`.
- `{{?TEMBUSAN}} … {{/TEMBUSAN}}` → seluruh isi di antaranya dihapus bila `TEMBUSAN` kosong (Docs: hapus paragraf dari penanda buka sampai tutup).
- Mail merge: sertifikat massal memakai kunci yang sama dengan judul kolom sheet sumber; satu baris = satu dokumen.

## Model data (tambahan, tidak mengubah sheet induk)

| Sheet | Kolom |
| --- | --- |
| `DE_Template` | id, kode, nama, modul, engine, fileId, bidang, slotTtd, keluaran, qrPerPenandatangan, versi, aktif, diperbarui |
| `DE_Template_Versi` | templateId, versi, fileIdSalinan, bidang, slotTtd, dibuat, oleh |
| `DE_Pejabat` | id, nama, gelar, nip, jabatan, email, pinHash, pinSalt, spesimenId, stempelId, mulai, selesai, aktif |
| `DE_Dokumen` | id, templateId, versi, nomor, status, dataIsian, penandatangan, kodeVerifikasi, hashPdf, berkas, dibuat, terbit, oleh |
| `DE_Persetujuan` | dokumenId, slot, pejabatId, status, catatan, metode, waktu |
| `DE_Antrean` | jobId, jenis, templateId, sumber, baris, status, berkasId, galat, percobaan |
| `DE_Nomor` | kode, format, tahun, urut (lewati bila induk sudah punya penomoran) |

Kolom JSON (`bidang`, `slotTtd`, `dataIsian`, `penandatangan`, `berkas`) disimpan sebagai string JSON supaya skema bisa berkembang tanpa migrasi kolom. Status dokumen: `DRAF → MENUNGGU_TTD → TERBIT → DITARIK`.

```js
// DE_Setup.gs — migrasi idempoten, hanya MENAMBAH
var DE_SKEMA = {
  DE_Template: ['id','kode','nama','modul','engine','fileId','bidang','slotTtd','keluaran','qrPerPenandatangan','versi','aktif','diperbarui'],
  DE_Template_Versi: ['templateId','versi','fileIdSalinan','bidang','slotTtd','dibuat','oleh'],
  DE_Pejabat: ['id','nama','gelar','nip','jabatan','email','pinHash','pinSalt','spesimenId','stempelId','mulai','selesai','aktif'],
  DE_Dokumen: ['id','templateId','versi','nomor','status','dataIsian','penandatangan','kodeVerifikasi','hashPdf','berkas','dibuat','terbit','oleh'],
  DE_Persetujuan: ['dokumenId','slot','pejabatId','status','catatan','metode','waktu'],
  DE_Antrean: ['jobId','jenis','templateId','sumber','baris','status','berkasId','galat','percobaan'],
  DE_Nomor: ['kode','format','tahun','urut']
};

function DE_MIGRASI() {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  var log = [];
  Object.keys(DE_SKEMA).forEach(function (nama) {
    var kolom = DE_SKEMA[nama], sh = ss.getSheetByName(nama);
    if (!sh) {
      sh = ss.insertSheet(nama);
      sh.getRange(1, 1, 1, kolom.length).setValues([kolom]).setFontWeight('bold');
      sh.setFrozenRows(1);
      log.push('+ sheet ' + nama);
      return;
    }
    var ada = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
    var kurang = kolom.filter(function (k) { return ada.indexOf(k) < 0; });
    if (kurang.length) {
      sh.getRange(1, ada.filter(String).length + 1, 1, kurang.length).setValues([kurang]).setFontWeight('bold');
      log.push('+ kolom ' + nama + ': ' + kurang.join(', '));
    }
  });
  Logger.log(log.length ? log.join('\n') : 'Skema DE sudah lengkap.');
  return log;
}
```

## Kode inti — pemindai dan skema (`DE_Template.gs`)

```js
var DE_POLA = /\{\{\s*([#?\/]?)\s*([A-Za-z][A-Za-z0-9_.]*)\s*(?:\|\s*([^}]*?))?\s*\}\}/g;
var DE_SISTEM = ['NOMOR','TANGGAL','TAHUN','BULAN','BULAN_ROMAWI','HARI'];
var DE_INSTITUSI = /^(INSTITUSI_[A-Z_]+|LOGO|KOP)$/;
var DE_VERIF = ['QR','KODE_VERIFIKASI','URL_VERIFIKASI'];
var DE_SLOT = /^(NAMA_PEJABAT|JABATAN|NIP|NIDN|TTD|QR|PANGKAT)(?:_(\d+))?$/;
var DE_BAKU = { PERIHAL:'Perihal', TUJUAN:'Tujuan / Kepada', ISI:'Isi Surat', LAMPIRAN:'Lampiran',
                TEMBUSAN:'Tembusan', SIFAT:'Sifat', TENTANG:'Tentang', MENIMBANG:'Menimbang',
                MENGINGAT:'Mengingat', MEMUTUSKAN:'Memutuskan', MENETAPKAN:'Menetapkan' };

/** Ambil semua penanda dari teks mentah → [{kunci, jenis:'#|?|/|', pengubah, mentah}] */
function dePindaiTeks(teks) {
  var hasil = [], m;
  DE_POLA.lastIndex = 0;
  while ((m = DE_POLA.exec(String(teks || '')))) {
    hasil.push({ jenis: m[1] || '', kunci: m[2].toUpperCase(), pengubah: (m[3] || '').trim(), mentah: m[0] });
  }
  return hasil;
}

function deKategori(kunci) {
  if (DE_SISTEM.indexOf(kunci) >= 0) return 'sistem';
  if (DE_INSTITUSI.test(kunci)) return 'institusi';
  if (DE_VERIF.indexOf(kunci) >= 0) return 'verifikasi';
  if (DE_SLOT.test(kunci)) return 'pejabat';
  if (DE_BAKU[kunci]) return 'baku';
  return 'kustom';
}

function deTebakTipe(kunci) {
  if (/^(ISI|MENIMBANG|MENGINGAT|MEMUTUSKAN|MENETAPKAN)$/.test(kunci) || /_NASKAH$/.test(kunci)) return 'naskah';
  if (/^(TGL|TANGGAL)_/.test(kunci)) return 'tanggal';
  if (/^(FOTO|GAMBAR)_/.test(kunci)) return 'gambar';
  if (/(JUMLAH|NOMINAL|TOTAL|BIAYA|HARGA)/.test(kunci)) return 'angka';
  if (/(ALAMAT|KETERANGAN|CATATAN|TEMBUSAN)/.test(kunci)) return 'area';
  return 'teks';
}

function deLabel(kunci) {
  if (DE_BAKU[kunci]) return DE_BAKU[kunci];
  return kunci.replace(/^(TGL|TANGGAL)_/, 'Tanggal ').replace(/_/g, ' ').toLowerCase()
    .replace(/\b\w/g, function (h) { return h.toUpperCase(); });
}

/** Ubah daftar penanda → { bidang:[...], slot:[...] }. Gabungkan dengan setelan admin lama. */
function deSusunSkema(penanda, lama) {
  lama = lama || { bidang: [], slot: [] };
  var petaLama = {};
  (lama.bidang || []).forEach(function (b) { petaLama[b.kunci] = b; });
  var bidang = [], slotPeta = {}, lihat = {}, blokAktif = null;

  penanda.forEach(function (p) {
    if (p.jenis === '#') {                          // blok berulang
      blokAktif = p.kunci;
      if (!lihat[p.kunci]) {
        lihat[p.kunci] = true;
        bidang.push(petaLama[p.kunci] || { kunci: p.kunci, label: deLabel(p.kunci), tipe: 'daftar', kolom: [], wajib: false });
      }
      return;
    }
    if (p.jenis === '/' ) { blokAktif = null; return; }
    if (p.jenis === '?') {                          // syarat: tampil sebagai kolom biasa
      p = { kunci: p.kunci, pengubah: '' };
    }
    var titik = p.kunci.indexOf('.');
    if (titik > 0) {                                // kolom milik blok: PESERTA.NAMA
      var induk = p.kunci.slice(0, titik), sub = p.kunci.slice(titik + 1);
      var bk = bidang.filter(function (b) { return b.kunci === induk; })[0];
      if (!bk) { bk = { kunci: induk, label: deLabel(induk), tipe: 'daftar', kolom: [], wajib: false }; bidang.push(bk); lihat[induk] = true; }
      if (!bk.kolom.some(function (k) { return k.kunci === sub; })) bk.kolom.push({ kunci: sub, label: deLabel(sub), tipe: deTebakTipe(sub) });
      return;
    }
    var kat = deKategori(p.kunci);
    if (kat === 'pejabat') {
      var s = DE_SLOT.exec(p.kunci), no = Number(s[2] || 1);
      slotPeta[no] = slotPeta[no] || { slot: no, penanda: [] };
      if (slotPeta[no].penanda.indexOf(s[1]) < 0) slotPeta[no].penanda.push(s[1]);
      return;
    }
    if (kat !== 'baku' && kat !== 'kustom') return;
    if (lihat[p.kunci]) return;
    lihat[p.kunci] = true;
    var l = petaLama[p.kunci];
    bidang.push(l ? l : { kunci: p.kunci, label: deLabel(p.kunci), tipe: deTebakTipe(p.kunci),
                          wajib: kat === 'baku', bantu: '', opsi: [], kategori: kat });
  });

  // Urutan: pakai urutan admin bila ada, kunci baru di belakang
  var urutLama = (lama.bidang || []).map(function (b) { return b.kunci; });
  bidang.sort(function (a, b) {
    var ia = urutLama.indexOf(a.kunci), ib = urutLama.indexOf(b.kunci);
    return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib);
  });
  var hilang = urutLama.filter(function (k) { return !lihat[k]; });

  var slotLama = {};
  (lama.slot || []).forEach(function (s) { slotLama[s.slot] = s; });
  var slot = Object.keys(slotPeta).map(Number).sort().map(function (no) {
    var l = slotLama[no] || {};
    return { slot: no, penanda: slotPeta[no].penanda, label: l.label || (no === 1 ? 'Penanda Tangan' : 'Penanda Tangan ' + no),
             cara: l.cara || 'pilih', pejabatId: l.pejabatId || '', jabatan: l.jabatan || '',
             tanda: l.tanda || 'spesimen', urutan: l.urutan || no, wajibSetuju: l.wajibSetuju !== false };
  });
  return { bidang: bidang, slot: slot, hilang: hilang };
}

/** Kumpulkan teks mentah dari file template sesuai engine. */
function deTeksTemplate(fileId) {
  var f = DriveApp.getFileById(fileId), mime = f.getMimeType(), bagian = [];
  if (mime === MimeType.GOOGLE_DOCS) {
    var d = DocumentApp.openById(fileId);
    bagian.push(d.getBody().getText());
    if (d.getHeader()) bagian.push(d.getHeader().getText());
    if (d.getFooter()) bagian.push(d.getFooter().getText());
    return { engine: 'docs', teks: bagian.join('\n') };
  }
  if (mime === MimeType.GOOGLE_SHEETS) {
    SpreadsheetApp.openById(fileId).getSheets().forEach(function (sh) {
      var r = sh.getDataRange();
      bagian.push(r.getDisplayValues().map(function (b) { return b.join('\t'); }).join('\n'));
      bagian.push(r.getFormulas().map(function (b) { return b.join('\t'); }).join('\n'));
    });
    return { engine: 'sheets', teks: bagian.join('\n') };
  }
  if (mime === MimeType.GOOGLE_SLIDES) {
    SlidesApp.openById(fileId).getSlides().forEach(function (sl) {
      sl.getPageElements().forEach(function (pe) { deTeksElemenSlide_(pe, bagian); });
    });
    return { engine: 'slides', teks: bagian.join('\n') };
  }
  throw new Error('Format belum didukung (' + mime + '). Buka berkasnya lalu File → Simpan sebagai Google Docs/Sheets/Slides.');
}

function deTeksElemenSlide_(pe, bagian) {
  var t = pe.getPageElementType();
  if (t === SlidesApp.PageElementType.SHAPE) bagian.push(pe.asShape().getText().asString());
  else if (t === SlidesApp.PageElementType.TABLE) {
    var tb = pe.asTable();
    for (var r = 0; r < tb.getNumRows(); r++)
      for (var c = 0; c < tb.getNumColumns(); c++) bagian.push(tb.getCell(r, c).getText().asString());
  } else if (t === SlidesApp.PageElementType.GROUP) {
    pe.asGroup().getChildren().forEach(function (ch) { deTeksElemenSlide_(ch, bagian); });
  }
}

/** Aksi admin: tempel URL → pindai → simpan skema (gabung dengan setelan lama) → naikkan versi. */
function dePindaiTemplate(user, kode, url) {
  requireRole_(user, ['SUPER_ADMIN', 'ADMIN']);            // pakai helper RBAC induk
  var id = (String(url).match(/[-\w]{25,}/) || [])[0];
  if (!id) return { success: false, message: 'URL template tidak valid.' };
  var hasil = deTeksTemplate(id);
  var penanda = dePindaiTeks(hasil.teks);
  if (!penanda.length) return { success: false, message: 'Tidak ada placeholder {{...}} di template ini.' };
  var rec = deCariTemplate_(kode);                          // baris DE_Template atau null
  var lama = rec ? { bidang: JSON.parse(rec.bidang || '[]'), slot: JSON.parse(rec.slotTtd || '[]') } : null;
  var skema = deSusunSkema(penanda, lama);
  // simpan: fileId, engine, bidang, slotTtd, versi+1, diperbarui; salin ke DE_Template_Versi
  return { success: true, data: { engine: hasil.engine, skema: skema, jumlahPenanda: penanda.length } };
}
```

`deCariTemplate_` dan penyimpanan baris ditulis memakai helper sheet milik aplikasi induk (mis. `cariRecord_`, `tulisBaris_`). Tampilkan `skema.hilang` ke admin sebagai peringatan "kolom ini tidak lagi ada di template".

## Kode inti — nilai dan pengubah (`DE_Render.gs`)

```js
var DE_BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

function deTanggalId(v) {
  var d = v instanceof Date ? v : new Date(String(v).length === 10 ? v + 'T00:00:00' : v);
  if (isNaN(d)) return String(v || '');
  return d.getDate() + ' ' + DE_BULAN[d.getMonth()] + ' ' + d.getFullYear();
}

function deRibuan(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

function deTerbilang(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  var s = ['','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'];
  function t(x) {
    if (x < 12) return s[x];
    if (x < 20) return t(x - 10) + ' belas';
    if (x < 100) return t(Math.floor(x / 10)) + ' puluh ' + t(x % 10);
    if (x < 200) return 'seratus ' + t(x - 100);
    if (x < 1000) return t(Math.floor(x / 100)) + ' ratus ' + t(x % 100);
    if (x < 2000) return 'seribu ' + t(x - 1000);
    if (x < 1e6) return t(Math.floor(x / 1000)) + ' ribu ' + t(x % 1000);
    if (x < 1e9) return t(Math.floor(x / 1e6)) + ' juta ' + t(x % 1e6);
    if (x < 1e12) return t(Math.floor(x / 1e9)) + ' miliar ' + t(x % 1e9);
    return t(Math.floor(x / 1e12)) + ' triliun ' + t(x % 1e12);
  }
  return n === 0 ? 'nol' : t(n).replace(/\s+/g, ' ').trim();
}

function dePengubah(nilai, pengubah) {
  var v = nilai === undefined || nilai === null ? '' : nilai;
  String(pengubah || '').split('|').forEach(function (p) {
    p = p.trim(); if (!p) return;
    var nama = p.split(':')[0].toLowerCase(), arg = p.slice(nama.length + 1);
    if (nama === 'bawaan' && String(v) === '') v = arg;
    else if (nama === 'kapital') v = String(v).toUpperCase();
    else if (nama === 'kecil') v = String(v).toLowerCase();
    else if (nama === 'judul') v = String(v).toLowerCase().replace(/\b\w/g, function (h) { return h.toUpperCase(); });
    else if (nama === 'rupiah') v = 'Rp' + deRibuan(v);
    else if (nama === 'ribuan') v = deRibuan(v);
    else if (nama === 'terbilang') v = deTerbilang(v) + (arg === 'rupiah' ? ' rupiah' : '');
    else if (nama === 'tanggal') v = arg ? Utilities.formatDate(new Date(v), Session.getScriptTimeZone(), arg) : deTanggalId(v);
  });
  return String(v);
}

/** Susun peta KUNCI → nilai dari isian + sistem + institusi + pejabat. */
function deDataLengkap(dok, isian, cfg, pejabatSlot) {
  var kini = new Date(dok.terbit || new Date());
  var d = {
    NOMOR: dok.nomor || '(nomor otomatis)', TANGGAL: deTanggalId(kini), TAHUN: String(kini.getFullYear()),
    BULAN: DE_BULAN[kini.getMonth()], BULAN_ROMAWI: ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][kini.getMonth()],
    KODE_VERIFIKASI: dok.kodeVerifikasi || '', URL_VERIFIKASI: dok.urlVerifikasi || ''
  };
  Object.keys(cfg || {}).forEach(function (k) { if (/^INSTITUSI_/.test(k)) d[k] = cfg[k]; });
  (pejabatSlot || []).forEach(function (p) {
    var sfx = '_' + p.slot;
    d['NAMA_PEJABAT' + sfx] = [p.nama, p.gelar].filter(String).join(', ');
    d['JABATAN' + sfx] = p.jabatan; d['NIP' + sfx] = p.nip; d['NIDN' + sfx] = p.nip;
    if (p.slot === 1) { d.NAMA_PEJABAT = d.NAMA_PEJABAT_1; d.JABATAN = d.JABATAN_1; d.NIP = d.NIP_1; }
  });
  Object.keys(isian || {}).forEach(function (k) { d[k.toUpperCase()] = isian[k]; });
  return d;
}
```

## Renderer Google Docs

Selalu `findText` → `deleteText` → `insertText` lalu terapkan kembali atribut penanda. Jangan `replaceText` untuk nilai isian: argumen penggantinya diperlakukan sebagai pola regex, sehingga `$` atau `\` di isian user bisa merusak hasil.

```js
function deReDocs_(kunci) {       // RE2: (?i) didukung, \s didukung
  return '(?i)\\{\\{\\s*[#?/]?\\s*' + kunci.replace(/\./g, '\\.') + '\\s*(\\|[^}]*)?\\}\\}';
}

function deWilayahDocs_(doc) {
  return [doc.getBody(), doc.getHeader(), doc.getFooter()].filter(function (x) { return x; });
}

/** Atribut huruf penanda tanpa nilai null (null = "tidak diatur", jangan ikut ditulis). */
function deGaya_(teksEl, offset) {
  var a = teksEl.getAttributes(offset), o = {};
  Object.keys(a).forEach(function (k) { if (a[k] !== null && a[k] !== undefined) o[k] = a[k]; });
  return o;
}

/**
 * Ganti SEMUA penanda yang tersisa di satu wilayah (Body/Header/Footer/TableRow) dengan nilai literal.
 * Panggil paling akhir: blok, naskah, dan gambar sudah diproses lebih dulu, jadi penanda yang
 * tersisa aman diganti teks (penanda blok atau gambar yang tak punya nilai menjadi kosong).
 * Setiap putaran menghapus satu penanda, lalu mencari ulang dari awal — pasti berhenti.
 */
function deGantiDocs_(wilayah, data) {
  var POLA = '\\{\\{[^}]+\\}\\}', r, guard = 0;
  while ((r = wilayah.findText(POLA)) && guard++ < 5000) {
    var el = r.getElement().asText(), a = r.getStartOffset(), b = r.getEndOffsetInclusive();
    var p = dePindaiTeks(el.getText().slice(a, b + 1))[0];
    var nilai = (!p || p.jenis) ? '' : dePengubah(data[p.kunci], p.pengubah);
    var gaya = deGaya_(el, a);
    el.deleteText(a, b);
    if (nilai) {
      el.insertText(a, nilai);
      el.setAttributes(a, a + nilai.length - 1, gaya);
    }
  }
}
```

Isian bertipe `naskah` dikirim sebagai HTML dari editor kaya. Sisipkan per blok, bukan sebagai teks:

```js
/** HTML sederhana → [{tipe:'p'|'ul'|'ol', runs:[{t,b,i,u}]}]. Abaikan pembungkus tempel Google Docs. */
function deUraiHtml(html) {
  var blok = [], cur = null, gaya = { b: 0, i: 0, u: 0 }, tumpuk = [], daftar = null;
  var bersih = String(html || '').replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '');
  var token = bersih.match(/<[^>]+>|[^<]+/g) || [];
  function baru(tipe) { cur = { tipe: tipe, runs: [] }; blok.push(cur); }
  function teks(t) {
    t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    if (!t.replace(/\s/g, '') && !cur) return;
    if (!cur) baru(daftar || 'p');
    cur.runs.push({ t: t.replace(/\s+/g, ' '), b: gaya.b > 0, i: gaya.i > 0, u: gaya.u > 0 });
  }
  token.forEach(function (tk) {
    if (tk.charAt(0) !== '<') { teks(tk); return; }
    var tutup = tk.charAt(1) === '/', nama = (tk.match(/^<\/?\s*([a-z0-9]+)/i) || [])[1];
    nama = (nama || '').toLowerCase();
    var efek = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u' }[nama];
    if (efek) {
      if (!tutup) {
        var netral = /font-weight\s*:\s*(normal|400)/i.test(tk) || /docs-internal-guid/i.test(tk);
        var k = netral && efek === 'b' ? null : efek;
        tumpuk.push(k); if (k) gaya[k]++;
      } else { var kk = tumpuk.pop(); if (kk) gaya[kk]--; }
      return;
    }
    if (nama === 'ul' || nama === 'ol') { daftar = tutup ? null : nama; cur = null; return; }
    if (nama === 'li') { if (!tutup) baru(daftar || 'ul'); else cur = null; return; }
    if (nama === 'p' || nama === 'div' || /^h[1-6]$/.test(nama)) { if (!tutup) baru('p'); else cur = null; return; }
    if (nama === 'br') { cur = null; }
  });
  return blok.filter(function (b) { return b.runs.some(function (r) { return r.t.trim(); }); })
    .map(function (b) { b.runs[0].t = b.runs[0].t.replace(/^\s+/, ''); var z = b.runs[b.runs.length - 1]; z.t = z.t.replace(/\s+$/, ''); return b; });
}

/** Ganti paragraf berisi {{KUNCI}} dengan blok naskah: rata kanan-kiri, baris pertama tidak menjorok. */
function deSisipNaskahDocs_(body, kunci, html) {
  var r = body.findText(deReDocs_(kunci));
  if (!r) return;
  var gaya = deGaya_(r.getElement().asText(), r.getStartOffset());
  var par = r.getElement();
  while (par.getType() !== DocumentApp.ElementType.PARAGRAPH && par.getType() !== DocumentApp.ElementType.LIST_ITEM) par = par.getParent();
  var wadah = par.getParent(), idx = wadah.getChildIndex(par), n = 0, itemPertama = {};
  deUraiHtml(html).forEach(function (bk) {
    var el = bk.tipe === 'p' ? wadah.insertParagraph(idx + 1 + n, '') : wadah.insertListItem(idx + 1 + n, '');
    n++;
    bk.runs.forEach(function (run) {
      if (!run.t) return;
      var t = el.appendText(run.t);
      t.setAttributes(gaya);
      t.setBold(!!(gaya[DocumentApp.Attribute.BOLD]) || run.b);   // tebal dari penanda ATAU dari editor
      t.setItalic(!!(gaya[DocumentApp.Attribute.ITALIC]) || run.i);
      t.setUnderline(!!(gaya[DocumentApp.Attribute.UNDERLINE]) || run.u);
    });
    el.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
    if (bk.tipe === 'p') el.setIndentFirstLine(0).setIndentStart(par.getIndentStart() || 0);
    else {
      el.setGlyphType(bk.tipe === 'ol' ? DocumentApp.GlyphType.NUMBER : DocumentApp.GlyphType.BULLET);
      if (itemPertama[bk.tipe]) el.setListId(itemPertama[bk.tipe]); else itemPertama[bk.tipe] = el;
    }
  });
  if (n) wadah.removeChild(par);
  else r.getElement().asText().deleteText(r.getStartOffset(), r.getEndOffsetInclusive());
}

/** Kotak {{TTD_n}} / {{QR}} / {{FOTO_x}} → gambar, lebar mengikuti ukuran huruf penanda × faktor. */
function deSisipGambarDocs_(wilayah, kunci, blob, lebarPt) {
  var r;
  while ((r = wilayah.findText(deReDocs_(kunci)))) {
    var el = r.getElement().asText(), a = r.getStartOffset();
    el.deleteText(a, r.getEndOffsetInclusive());
    var par = el.getParent();
    while (par.getType() !== DocumentApp.ElementType.PARAGRAPH && par.getType() !== DocumentApp.ElementType.LIST_ITEM) par = par.getParent();
    var img = par.insertInlineImage(par.getChildIndex(el) + (a > 0 ? 1 : 0), blob);
    var w = lebarPt || 72, rasio = img.getHeight() / img.getWidth();
    img.setWidth(w).setHeight(Math.round(w * rasio));
  }
}

/** Baris tabel berisi {{#BLOK}} digandakan per item; penanda umum di baris itu ikut terisi. */
function deBarisBerulangDocs_(body, kunci, daftar, dataUmum) {
  var r = body.findText(deReDocs_(kunci));
  if (!r) return;
  var row = r.getElement();
  while (row && row.getType() !== DocumentApp.ElementType.TABLE_ROW) row = row.getParent();
  if (!row) return;
  var tabel = row.getParent(), idx = tabel.getChildIndex(row);
  (daftar || []).forEach(function (item, i) {
    var salin = tabel.insertTableRow(idx + 1 + i, row.copy());
    var data = Object.assign({}, dataUmum);
    Object.keys(item).forEach(function (k) { data[kunci + '.' + k.toUpperCase()] = item[k]; });
    data.NO = String(i + 1);
    data[kunci] = '';
    deGantiDocs_(salin, data);
  });
  tabel.removeRow(idx);
}

/** Render penuh satu dokumen Docs dari template. */
function deRenderDocs(templateId, folder, namaBerkas, data, skema, gambar) {
  var salinan = DriveApp.getFileById(templateId).makeCopy(namaBerkas, folder);
  var doc = DocumentApp.openById(salinan.getId()), body = doc.getBody();
  (skema.bidang || []).forEach(function (b) {
    if (b.tipe === 'daftar') deBarisBerulangDocs_(body, b.kunci, data[b.kunci] || [], data);
    if (b.tipe === 'naskah') deSisipNaskahDocs_(body, b.kunci, data[b.kunci] || '');
  });
  deWilayahDocs_(doc).forEach(function (w) {
    Object.keys(gambar || {}).forEach(function (k) { deSisipGambarDocs_(w, k, gambar[k].blob, gambar[k].lebar); });
    deGantiDocs_(w, data);
  });
  doc.saveAndClose();
  return salinan;
}
```

`gambar` = `{ TTD_1: {blob, lebar}, QR: {...}, FOTO_PESERTA: {...} }`. Untuk template lama tanpa akhiran, isi juga kunci `TTD` / `QR` dengan gambar slot 1. Letakkan penanda gambar sendirian di paragrafnya (biasanya memang begitu di blok tanda tangan) — gambar disisipkan di depan/belakang elemen teks, bukan di tengah kalimat.

Blok bersyarat `{{?X}}…{{/X}}` di Docs: bila `X` kosong, hapus semua elemen dari paragraf penanda buka sampai paragraf penanda tutup; bila terisi, hapus penanda buka/tutupnya saja. Jalankan sebelum `deGantiDocs_`.

## Renderer Google Sheets (keluaran XLSX)

Baca semua nilai dan rumus sekali, ganti di memori, tulis sekali. Sel yang isinya *persis* satu penanda diisi nilai bertipe (angka/tanggal) agar rumus `SUM` dan format angka tetap bekerja.

```js
function deRenderSheets(templateId, folder, namaBerkas, data, skema) {
  var salinan = DriveApp.getFileById(templateId).makeCopy(namaBerkas, folder);
  var ss = SpreadsheetApp.openById(salinan.getId());
  ss.getSheets().forEach(function (sh) {
    (skema.bidang || []).filter(function (b) { return b.tipe === 'daftar'; })
      .forEach(function (b) { deBarisBerulangSheets_(sh, b.kunci, data[b.kunci] || []); });
    var rg = sh.getDataRange(), nilai = rg.getValues(), rumus = rg.getFormulas(), ubah = false;
    var hasil = nilai.map(function (baris, r) {
      return baris.map(function (v, c) {
        var sumber = rumus[r][c] || v;
        if (typeof sumber !== 'string' || sumber.indexOf('{{') < 0) return rumus[r][c] || v;
        ubah = true;
        var p = dePindaiTeks(sumber);
        if (!rumus[r][c] && p.length === 1 && p[0].mentah === sumber.trim() && !p[0].pengubah) {
          var mentah = data[p[0].kunci];
          if (typeof mentah === 'number') return mentah;
          if (/^\d{4}-\d{2}-\d{2}$/.test(String(mentah))) return new Date(mentah + 'T00:00:00');
        }
        return sumber.replace(DE_POLA, function (m, j, k, peng) { return j ? '' : dePengubah(data[k.toUpperCase()], peng); });
      });
    });
    if (ubah) rg.setValues(hasil);
  });
  SpreadsheetApp.flush();
  return salinan;
}

function deBarisBerulangSheets_(sh, kunci, daftar) {
  var tf = sh.createTextFinder('{{#' + kunci).matchCase(false).findNext();
  if (!tf) return;
  var r0 = tf.getRow(), kolom = sh.getLastColumn();
  if (daftar.length > 1) sh.insertRowsAfter(r0, daftar.length - 1);
  var pola = sh.getRange(r0, 1, 1, kolom);
  var isi = pola.getFormulas()[0].map(function (f, c) { return f || pola.getValues()[0][c]; });
  var keluaran = daftar.map(function (item, i) {
    return isi.map(function (sel) {
      if (typeof sel !== 'string') return sel;
      return sel.replace(DE_POLA, function (m, j, k, peng) {
        k = k.toUpperCase();
        if (j) return '';
        if (k === 'NO') return String(i + 1);
        var sub = k.indexOf(kunci + '.') === 0 ? k.slice(kunci.length + 1) : null;
        return sub ? dePengubah(item[sub] !== undefined ? item[sub] : item[sub.toLowerCase()], peng) : m;
      });
    });
  });
  if (daftar.length > 1) pola.copyTo(sh.getRange(r0 + 1, 1, daftar.length - 1, kolom), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  if (keluaran.length) sh.getRange(r0, 1, keluaran.length, kolom).setValues(keluaran);
  else sh.deleteRow(r0);
}
```

## Renderer Google Slides (sertifikat, piagam, ID card)

```js
function deRenderSlides(templateId, folder, namaBerkas, data, gambar) {
  var salinan = DriveApp.getFileById(templateId).makeCopy(namaBerkas, folder);
  var pres = SlidesApp.openById(salinan.getId());
  var mentahSemua = {};
  pres.getSlides().forEach(function (sl) {
    sl.getShapes().forEach(function (sp) {
      var t = sp.getText().asString().trim(), p = dePindaiTeks(t);
      if (p.length === 1 && p[0].mentah === t && gambar && gambar[p[0].kunci]) {
        sp.replaceWithImage(gambar[p[0].kunci].blob);                     // kotak {{QR}} / {{FOTO_PESERTA}}
        return;
      }
      p.forEach(function (x) { mentahSemua[x.mentah] = x; });
    });
  });
  Object.keys(mentahSemua).forEach(function (m) {                        // replaceAllText = literal
    var x = mentahSemua[m];
    pres.replaceAllText(m, dePengubah(data[x.kunci], x.pengubah));
  });
  pres.saveAndClose();
  return salinan;
}
```

Placeholder di tabel Slides ikut terganti oleh `replaceAllText`. Placeholder yang dipakai sebagai kotak gambar harus berdiri sendiri di satu shape.

## Ekspor

```js
function deEkspor(fileId, format, opsi) {
  var f = DriveApp.getFileById(fileId), mime = f.getMimeType(), url;
  if (format === 'pdf' && mime !== MimeType.GOOGLE_SHEETS) return f.getAs(MimeType.PDF);
  if (mime === MimeType.GOOGLE_DOCS) url = 'https://docs.google.com/document/d/' + fileId + '/export?format=' + format;
  else if (mime === MimeType.GOOGLE_SHEETS) {
    url = 'https://docs.google.com/spreadsheets/d/' + fileId + '/export?format=' + format +
      (format === 'pdf' ? '&size=' + ((opsi && opsi.kertas) || 'A4') + '&portrait=' + !(opsi && opsi.lanskap) +
       '&fitw=true&gridlines=false&printtitle=false&sheetnames=false' : '');
  } else if (mime === MimeType.GOOGLE_SLIDES) {
    url = format === 'png'
      ? 'https://docs.google.com/presentation/d/' + fileId + '/export/png?pageid=' + SlidesApp.openById(fileId).getSlides()[0].getObjectId()
      : 'https://docs.google.com/presentation/d/' + fileId + '/export/' + format;
  }
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Ekspor ' + format + ' gagal (' + res.getResponseCode() + ').');
  return res.getBlob();
}
```

Satu dokumen boleh punya beberapa keluaran (mis. PDF untuk arsip + XLSX untuk diolah); simpan semua ID berkas di kolom `berkas` sebagai JSON. Sheets dan Docs ekspor butuh scope Drive — sudah didapat karena memakai `DriveApp`.

## Penandatangan, PIN, dan QR eTTD (`DE_Ttd.gs`)

### Setelan slot per template (disimpan di `slotTtd`)

| Setelan | Nilai | Arti |
| --- | --- | --- |
| label | "Mengetahui", "Menyetujui", … | tampil di form & antrean |
| cara | `tetap` / `pilih` / `jabatan` | `jabatan` = pejabat aktif pada jabatan itu di tanggal surat (aman saat pergantian pimpinan) |
| tanda | `qr` / `spesimen` / `qr+spesimen` / `kosong` | `kosong` = TTD basah setelah dicetak |
| urutan | angka | persetujuan berurutan; slot sama = paralel |
| wajibSetuju | true / false | false = operator menerbitkan atas nama pejabat (tercatat) |

Di tingkat template ada saklar **`qrPerPenandatangan`** (bawaan: mati). Bila dicentang, tiap slot mendapat QR sendiri yang **menggantikan TTD asli** di `{{TTD_n}}`. Bila tidak, `{{TTD_n}}` memakai spesimen atau dikosongkan, dan satu `{{QR}}` dokumen dipakai untuk verifikasi.

### Aturan persetujuan

- Pejabat menyetujui dengan **login Google** (surel harus sama dengan `DE_Pejabat.email` slot itu) **dan PIN 6 digit**.
- PIN disimpan sebagai `SHA-256(salt + pin)`; salah 5 kali → terkunci 15 menit (CacheService).
- **SUPER_ADMIN boleh bypass** tanpa PIN pejabat, wajib mengisi alasan; metode `BYPASS` tercatat di `DE_Persetujuan`, log, dan tampil di halaman verifikasi.
- Setelah slot terakhir setuju → server menerbitkan (nomor dikunci, render, ekspor, arsip, lapor ke Verifikasi Pusat).

```js
function deHashPin_(pin, salt) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pin, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function deAturPin(user, pinBaru) {
  if (!/^\d{6}$/.test(String(pinBaru))) return { success: false, message: 'PIN harus 6 angka.' };
  var pj = deCariPejabatByEmail_(user.email);
  if (!pj) return { success: false, message: 'Akun Anda tidak terdaftar sebagai pejabat.' };
  var salt = Utilities.getUuid();
  deSimpanPejabat_(pj.id, { pinSalt: salt, pinHash: deHashPin_(pinBaru, salt) });
  return { success: true, message: 'PIN tersimpan.' };
}

function deSetujui(user, dokumenId, slot, pin, catatan, bypass) {
  var dok = deCariDokumen_(dokumenId);
  if (!dok || dok.status !== 'MENUNGGU_TTD') return { success: false, message: 'Dokumen tidak menunggu tanda tangan.' };
  var ttd = JSON.parse(dok.penandatangan || '[]'), s = ttd.filter(function (x) { return x.slot === Number(slot); })[0];
  if (!s) return { success: false, message: 'Slot tidak ditemukan.' };
  var metode;
  if (bypass) {
    requireRole_(user, ['SUPER_ADMIN']);
    if (String(catatan || '').trim().length < 5) return { success: false, message: 'Alasan bypass wajib diisi.' };
    metode = 'BYPASS';
  } else {
    var pj = deCariPejabat_(s.pejabatId);
    if (!pj || String(pj.email).toLowerCase() !== String(user.email).toLowerCase())
      return { success: false, message: 'Hanya pejabat pada slot ini yang dapat menyetujui.' };
    var kunciGagal = 'de_pin_' + pj.id, gagal = Number(CacheService.getScriptCache().get(kunciGagal) || 0);
    if (gagal >= 5) return { success: false, message: 'PIN terkunci 15 menit karena 5 kali salah.' };
    if (!pj.pinHash) return { success: false, message: 'Atur PIN Anda terlebih dahulu.' };
    if (deHashPin_(String(pin), pj.pinSalt) !== pj.pinHash) {
      CacheService.getScriptCache().put(kunciGagal, String(gagal + 1), 900);
      return { success: false, message: 'PIN salah. Sisa ' + (4 - gagal) + ' percobaan.' };
    }
    CacheService.getScriptCache().remove(kunciGagal);
    metode = 'GOOGLE+PIN';
  }
  var sisa, lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    s.status = 'SETUJU'; s.waktu = new Date().toISOString(); s.metode = metode; s.oleh = user.email;
    deTambahPersetujuan_({ dokumenId: dokumenId, slot: s.slot, pejabatId: s.pejabatId, status: 'SETUJU', catatan: catatan || '', metode: metode, waktu: s.waktu });
    deSimpanDokumen_(dokumenId, { penandatangan: JSON.stringify(ttd) });
    sisa = ttd.filter(function (x) { return x.status !== 'SETUJU'; });
  } finally { lock.releaseLock(); }         // lepas dulu: deTerbitkan_ mengambil kunci nomor sendiri
  if (!sisa.length) return deTerbitkan_(dokumenId);            // render final + nomor + arsip + lapor pusat
  return { success: true, message: 'Disetujui. Menunggu ' + sisa.length + ' penanda tangan lagi.' };
}
```

Fungsi `deCari*_`, `deSimpan*_`, `deTambahPersetujuan_` ditulis dengan helper sheet induk. Untuk slot berurutan, tolak persetujuan bila ada slot dengan `urutan` lebih kecil yang belum `SETUJU`.

### QR

- Kode verifikasi: 20 karakter acak dari `Utilities.getUuid()` (bukan ID baris). Per penanda tangan: `<kode>-<slot>`.
- Isi QR: `https://<domain-pusat>/v/<KODEAPP>-<kode>` — tanpa data pribadi.
- Pembuat QR di server: tempel pustaka **qrcode-generator** (MIT, JS murni) sebagai berkas `DE_QrLib.gs`, lalu:

```js
function deQrBlob(teks, ukuranModul) {
  var qr = qrcode(0, 'M'); qr.addData(teks); qr.make();
  var dataUrl = qr.createDataURL(ukuranModul || 6, 8);           // data:image/gif;base64,...
  return Utilities.newBlob(Utilities.base64Decode(dataUrl.split(',')[1]), 'image/gif', 'qr.gif');
}
```

Uji sekali di editor setelah menempel pustaka. Bila gagal di lingkungan tertentu, buat QR di peramban (pustaka yang sama) dan kirim base64-nya bersama permintaan terbit; jangan bergantung pada layanan QR pihak ketiga untuk dokumen resmi.

### Hash dan integritas

Setelah PDF final dibuat: `hashPdf = hex(SHA-256(pdfBlob.getBytes()))`. Halaman verifikasi boleh menerima unggahan PDF, menghitung hash di peramban (`crypto.subtle.digest`), dan membandingkannya — dokumen yang diedit setelah diunduh akan ketahuan.

## Verifikasi Pusat (satu domain untuk semua aplikasi)

Semua aplikasi melaporkan ringkasan dokumen terbit/ditarik ke satu layanan pusat. QR selalu menunjuk domain pusat dan tetap bisa dicek walau aplikasi asal sedang mati. Isi lengkap surat dan data pribadi tetap di aplikasi asal.

**Di aplikasi (pengirim)** — Script Properties: `VP_URL` (URL `/exec` pusat), `VP_KODE_APP` (mis. `ESRT`), `VP_KUNCI` (rahasia dari pusat).

```js
function deLaporPusat(ringkasan) {            // ringkasan: {kode, nomor, perihal, tanggal, penandatangan:[{nama,jabatan,metode,waktu}], status, hashPdf}
  var P = PropertiesService.getScriptProperties();
  var isi = JSON.stringify({ kodeApp: P.getProperty('VP_KODE_APP'), ts: Date.now(), data: ringkasan });
  var sig = Utilities.computeHmacSha256Signature(isi, P.getProperty('VP_KUNCI'))
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  try {
    var res = UrlFetchApp.fetch(P.getProperty('VP_URL'), { method: 'post', contentType: 'text/plain',
      payload: JSON.stringify({ action: 'lapor', isi: isi, sig: sig }), muteHttpExceptions: true });
    var j = JSON.parse(res.getContentText() || '{}');
    if (!j.success) throw new Error(j.message || 'Pusat menolak laporan.');
    return true;
  } catch (e) {
    deAntreUlang_('lapor_pusat', { isi: isi, sig: sig });   // DE_Antrean; pemicu mencoba ulang tiap 10 menit
    return false;
  }
}
```

**Di pusat (GAS terpisah + halaman statis di domain pusat)** — sheet `VP_Aplikasi` (kodeApp, nama, aktif) dan `VP_Dokumen` (kodeApp, kode, ringkasan, hashPdf, status, diperbarui). Kunci rahasia tiap aplikasi disimpan di Script Properties pusat sebagai `VP_KUNCI_<KODEAPP>` (HMAC butuh kunci asli, bukan hash-nya).

```js
function vpLapor_(body) {
  var isi = JSON.parse(body.isi), kunci = PropertiesService.getScriptProperties().getProperty('VP_KUNCI_' + isi.kodeApp);
  if (!kunci) return { success: false, message: 'Aplikasi tidak terdaftar.' };
  var sig = Utilities.computeHmacSha256Signature(body.isi, kunci)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  if (sig !== body.sig) return { success: false, message: 'Tanda tangan laporan tidak cocok.' };
  if (Math.abs(Date.now() - Number(isi.ts)) > 10 * 60 * 1000) return { success: false, message: 'Laporan kedaluwarsa.' };
  // upsert baris VP_Dokumen berdasarkan kodeApp + data.kode (status DITARIK menimpa TERBIT)
  return { success: true };
}

function vpCek_(k) {                          // GET ?action=cek&k=ESRT-xxxx
  // cari kodeApp + kode (buang akhiran -<slot> bila ada), kembalikan ringkasan + status; tanpa data pribadi
}
```

Halaman `/v/<kode>` di domain pusat (Vercel/GitHub Pages) memanggil `vpCek_` dan menampilkan: status SAH / DITARIK, nomor, perihal, tanggal, instansi, daftar penanda tangan + metode (Google+PIN / BYPASS) + waktu, serta formulir cek hash PDF. Batasi percobaan kode gagal lewat CacheService (GAS tidak memberi IP pengunjung; panjang kode yang membuat tebakan tidak praktis).

## Penomoran

Pakai penomoran aplikasi induk bila ada. Bila tidak, `DE_Nomor` dengan `LockService` dan **kembalikan nomor bila penerbitan gagal** agar tidak ada nomor bolong:

```js
function deAmbilNomor(kode) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var r = deCariNomor_(kode), th = new Date().getFullYear();
    var urut = (Number(r.tahun) === th ? Number(r.urut) : 0) + 1;
    deSimpanNomor_(kode, { tahun: th, urut: urut });
    var bln = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][new Date().getMonth()];
    var nomor = String(r.format || '{URUT}/{KODE}/{BULAN}/{TAHUN}')
      .replace('{URUT}', ('000' + urut).slice(-3)).replace('{KODE}', kode).replace('{BULAN}', bln).replace('{TAHUN}', th);
    return { nomor: nomor, urut: urut, kode: kode, tahun: th };
  } finally { lock.releaseLock(); }
}

function deKembalikanNomor(ambil) {       // panggil di catch penerbitan
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var r = deCariNomor_(ambil.kode);
    if (Number(r.urut) === ambil.urut && Number(r.tahun) === ambil.tahun) deSimpanNomor_(ambil.kode, { urut: ambil.urut - 1 });
  } finally { lock.releaseLock(); }
}
```

## Generate massal (mail merge)

Satu eksekusi GAS dibatasi ±6 menit, jadi massal selalu lewat antrean:

1. Admin memilih template + sheet sumber (judul kolom = kunci placeholder) → server menulis satu baris `DE_Antrean` per baris data (`status: MENUNGGU`).
2. Pemicu waktu `deProsesAntrean` tiap 1–5 menit mengambil maksimal N baris (25 untuk Docs/Slides, 50 untuk Sheets), berhenti sendiri bila waktu berjalan > 4,5 menit (`Date.now() - mulai`).
3. Tiap baris: render → ekspor → simpan berkasId → status `SELESAI`, atau `GAGAL` + pesan galat; `percobaan` maksimal 3.
4. Selesai semua → hapus pemicu, kirim ringkasan ke admin; opsi gabung PDF, kemas ZIP (`Utilities.zip`), atau kirim surel per peserta (perhatikan kuota harian surel akun).
5. Tampilkan progres di UI dari hitungan status antrean — jangan menunggu satu panggilan panjang.

## Frontend — form dari skema

```js
/** Bangun HTML form dari skema bidang. esc() = fungsi escape HTML milik induk. */
function deFormHtml(bidang, nilai) {
  nilai = nilai || {};
  return bidang.map(function (b) {
    var id = 'de_' + b.kunci, v = nilai[b.kunci] == null ? '' : nilai[b.kunci];
    var label = '<label for="' + id + '">' + esc(b.label) + (b.wajib ? ' <span class="wajib">*</span>' : '') + '</label>';
    var bantu = b.bantu ? '<div class="bantu">' + esc(b.bantu) + '</div>' : '';
    var input;
    if (b.tipe === 'area') input = '<textarea id="' + id + '" rows="3">' + esc(v) + '</textarea>';
    else if (b.tipe === 'naskah') input = '<div class="editor-isi" id="' + id + '" contenteditable="true">' + bersihNaskah_(v || '') + '</div>';
    else if (b.tipe === 'pilihan') input = '<select id="' + id + '">' + (b.opsi || []).map(function (o) {
        return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    else if (b.tipe === 'daftar') input = deTabelDaftarHtml(b, v || []);
    else if (b.tipe === 'gambar') input = '<input type="file" id="' + id + '" accept="image/*">';
    else input = '<input id="' + id + '" type="' + ({ tanggal: 'date', angka: 'number' }[b.tipe] || 'text') + '" value="' + esc(v) + '">';
    return '<div class="bidang" data-kunci="' + esc(b.kunci) + '">' + label + input + bantu + '</div>';
  }).join('');
}

/** Bersihkan HTML naskah: hanya tag dasar, SEMUA atribut dibuang (on*, style, href, src). Dipakai saat render DAN saat kumpul. */
function bersihNaskah_(html) {
  var OK = { P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, UL: 1, OL: 1, LI: 1, DIV: 1, H1: 1, H2: 1, H3: 1, TABLE: 1, TBODY: 1, THEAD: 1, TR: 1, TD: 1, TH: 1 };
  var BUANG = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|SVG|MATH|TEMPLATE|NOSCRIPT)$/;
  var doc = new DOMParser().parseFromString('<!doctype html><body>' + String(html || '') + '</body>', 'text/html');
  (function jalan(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (c) {
      if (c.nodeType === 3) return;                                    // teks biasa: aman
      if (c.nodeType !== 1) { c.remove(); return; }                    // komentar dll.
      if (BUANG.test(c.tagName)) { c.remove(); return; }               // berbahaya: buang beserta isinya
      if (!OK[c.tagName]) {                                            // tag lain: buang tag-nya, simpan isinya
        jalan(c);
        while (c.firstChild) node.insertBefore(c.firstChild, c);
        c.remove(); return;
      }
      Array.prototype.slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
      jalan(c);
    });
  })(doc.body);
  return doc.body.innerHTML;
}

function deKumpulkan(bidang) {
  var o = {};
  bidang.forEach(function (b) {
    var el = document.getElementById('de_' + b.kunci);
    if (!el) return;
    if (b.tipe === 'naskah') o[b.kunci] = bersihNaskah_(el.innerHTML);
    else if (b.tipe === 'angka') o[b.kunci] = el.value === '' ? '' : Number(el.value);
    else if (b.tipe === 'daftar') o[b.kunci] = deBacaTabelDaftar(b);
    else if (b.tipe !== 'gambar') o[b.kunci] = el.value.trim();
  });
  return o;
}
```

Tambahkan: validasi `wajib`; editor naskah yang membersihkan tempelan (`onpaste` → ambil `text/html`, buang `style`, `class`, `span`, dan pembungkus `docs-internal-guid`); draf otomatis di `localStorage` per jenis dokumen; tombol Pratinjau (render ke folder sementara tanpa mengunci nomor, hapus salinan setelah 1 jam) dan Terbitkan. Layar admin template: tabel "Atur Kolom" (label, tipe, wajib, urutan, bantu, opsi) dan "Atur Penanda Tangan" (per slot + saklar `qrPerPenandatangan`).

## Keamanan — daftar periksa

- Escape semua isian sebelum masuk HTML/surel.
- Isian naskah **wajib** lewat `bersihNaskah_()` (daftar putih tag, **semua atribut dibuang**) saat dirender ke editor dan saat dikumpulkan. Ini menutup XSS tersimpan lewat naskah yang berisi `<script>`, `onerror=`, atau `javascript:`. Fungsi ini sudah diuji dengan payload XSS umum (script, onerror, svg, iframe, noscript, template, komentar).
- Template hanya boleh dari folder aplikasi (cek induk berkas); tolak URL berkas di luar folder.
- Buang kolom sistem (`nomor`, `status`, `kodeVerifikasi`, `hashPdf`, `terbit`, `penandatangan`) dari data kiriman klien.
- Dokumen `TERBIT` tidak bisa disimpan ulang; hanya `deTarikKembali` (wajib alasan, lapor pusat status DITARIK).
- Spesimen TTD, stempel, dan berkas lampiran pemohon privat; hanya server yang menyisipkannya.
- Token sesi hanya di badan POST; aksi admin lewat GET ditolak.
- Kunci `VP_KUNCI` hanya di Script Properties, tidak pernah dikirim ke peramban.

## Jebakan yang sudah terbukti (dari e-SURAT)

| Gejala | Penyebab | Penanganan |
| --- | --- | --- |
| Isi surat jadi tebal semua | HTML tempelan Docs dibungkus `<b style="font-weight:normal" id="docs-internal-guid…">` | `deUraiHtml` menganggap `<b>` dengan `font-weight:normal`/`docs-internal-guid` netral |
| Paragraf naskah menjorok | indent baris pertama ikut template/tab tempelan | `setIndentFirstLine(0)` + `JUSTIFY` pada semua blok naskah |
| Gaya hasil beda dari template | teks disisipkan tanpa atribut | ambil `getAttributes(offset)` penanda, terapkan ke teks baru |
| Penanda di tabel/kop tidak terganti | hanya memproses paragraf badan | `findText` pada Body + Header + Footer (tabel ikut di Body) |
| Daftar bernomor mulai dari 1 lagi | tiap item daftar baru | `setListId(itemPertama)` |
| `asText is not a function` | tipe elemen salah | naik ke `PARAGRAPH`/`LIST_ITEM` dulu |
| Isian berisi `$1` atau `\` rusak | `replaceText` memperlakukan pengganti sebagai regex | `findText` → `deleteText` → `insertText` |
| Nomor surat bolong | terbit gagal setelah nomor diambil | `deKembalikanNomor` di `catch` |
| Pindai ulang menghapus setelan kolom | skema lama ditimpa | `deSusunSkema(penanda, lama)` menggabungkan |
| Template .docx tidak terbaca | berkas Word | minta admin "Simpan sebagai Google Docs" atau aktifkan Drive API lanjutan untuk konversi |
| Rumus SUM di Sheets jadi 0 | angka ditulis sebagai teks | sel yang persis satu penanda diisi `Number`/`Date` |

## Pengujian sebelum diserahkan

1. `node --check` untuk semua berkas `.gs`/`.js` (salin ke `.js` dulu).
2. Uji fungsi murni di Node: `dePindaiTeks`, `deSusunSkema` (termasuk penggabungan skema lama dan slot `_1/_2`), `deUraiHtml` (pembungkus docs-guid tidak tebal, `<b>` di dalamnya tetap tebal, daftar), `dePengubah`, `deTerbilang`.
3. Di editor GAS: jalankan `DE_MIGRASI`, pindai tiga template contoh (surat Docs, rekap Sheets dengan `{{#ITEM}}`, sertifikat Slides dengan `{{QR}}`), render, ekspor PDF/DOCX/XLSX/PNG, buka hasilnya.
4. Alur TTD: dua slot berurutan, PIN salah 5 kali (terkunci), bypass SUPER_ADMIN (alasan wajib), cek halaman Verifikasi Pusat untuk TERBIT lalu DITARIK.
5. Massal: 60 baris data → antrean selesai lewat beberapa pemicu tanpa galat batas waktu.

## Aspek hukum (sampaikan ke user, bukan nasihat hukum)

UU ITE mengakui tanda tangan elektronik; PP 71/2019 membedakan TTE **tersertifikasi** (lewat PSrE berinduk Komdigi) dan **tidak tersertifikasi**. QR + Google + PIN di modul ini termasuk tidak tersertifikasi: cukup untuk surat internal, surat keterangan, dan sertifikat kegiatan karena keasliannya bisa dicek. Untuk dokumen yang menuntut kekuatan hukum penuh, siapkan titik integrasi PSrE (tahap lanjutan): pilih dari daftar resmi di tte.komdigi.go.id yang punya REST API + sandbox, pendaftaran sertifikat pejabat online (e-KYC), dan harga per transaksi — lalu panggil lewat `UrlFetchApp` setelah PDF final dibuat, sebelum dilaporkan ke pusat.

## Tahapan pengembangan yang disarankan

1. **Inti**: pindai Docs + form, satu slot TTD, QR + Verifikasi Pusat, PDF, arsip + log.
2. **Resmi**: multi-slot + Google+PIN + bypass, versi template, pengubah, masa jabatan, hash PDF.
3. **Format**: Sheets (XLSX), Slides (sertifikat PNG), baris berulang, generate massal, kirim surel/WA.
4. **Integrasi**: API PSrE, cek unggah PDF di halaman pusat, API dokumen untuk aplikasi luar.

Kerjakan tahap berikutnya hanya bila tahap sebelumnya sudah dipakai sungguhan — kebanyakan aplikasi cukup sampai tahap 2 atau 3.