---
name: gas-pro-api
description: "Skill untuk membangun aplikasi web publik dengan arsitektur modern: Frontend (pure HTML/CSS/JS vanilla) di-deploy ke Blogger, Vercel, Netlify, GitHub Pages, atau WordPress — sementara Google Apps Script bertindak sebagai pure REST API backend (JSON via doGet/doPost). Mengikuti kerangka 5-tahap GAS-PRO namun dengan paradigma pemisahan frontend-backend penuh. Tidak menggunakan google.script.run, iframe, atau HtmlService — semua komunikasi via fetch() + ContentService JSON. Gunakan skill ini setiap kali user ingin: membangun web app GAS tanpa iframe, deploy frontend ke luar GAS, integrasi GAS dengan Blogger/Vercel/Netlify/GitHub Pages/WordPress, membuat landing page + Google Sheets backend, atau menyebut \"GAS sebagai API\", \"GAS REST\", \"fetch ke GAS\", \"gas-pro-api\", atau \"frontend di Blogger native\". Untuk app yang butuh login, akun, atau peran (admin/member), pakai gas-pro-api-2.\n"
---

# GAS-PRO-API: Frontend Terpisah + GAS sebagai Pure REST API
## Vanilla JS • Multi-Platform • No iFrame • No Auth

Bangun aplikasi web publik modern dengan frontend di platform pilihan dan GAS sebagai backend JSON API.
Tidak ada iframe, tidak ada google.script.run, tidak ada HtmlService.

Semua komunikasi, komentar kode, dan penjelasan dalam **Bahasa Indonesia** kecuali user request otherwise.

**Skill terkait:** app butuh login atau peran → `gas-pro-api-2`. Rahasia (token, sandi) → `gas-rahasia-script-properties`. PRD → `prd-for-gas`. Deploy ke GitHub Pages dan kontrak ZIP → `github-pages-deploy-guide`. App lambat → `gas-instant-ux-pro`.

---

## 🏗️ Arsitektur Sistem

```
┌─────────────────────────────────────────────────────┐
│  FRONTEND (Platform Pilihan)                        │
│  Blogger / Vercel / Netlify / GitHub Pages / WP     │
│                                                     │
│  index.html  →  style.css  →  app.js               │
│  (3 file terpisah atau inline dalam 1 file)         │
│                                                     │
│  fetch(GAS_URL, { method, body })                   │
│       ↓ HTTP Request (JSON)                         │
└─────────────────────────────────────────────────────┘
                      ↕ CORS-safe fetch
┌─────────────────────────────────────────────────────┐
│  BACKEND: Google Apps Script                        │
│  Kode.gs (pure REST API)                           │
│                                                     │
│  doGet(e)  → return JSON (data publik)             │
│  doPost(e) → terima JSON → proses → return JSON    │
│                                                     │
│  Google Sheets / Drive / Gmail / CacheService       │
└─────────────────────────────────────────────────────┘
```

**Perbedaan utama vs GAS-PRO (iframe):**

| Aspek | GAS-PRO (iFrame) | GAS-PRO-API (Ini) |
|-------|-----------------|-------------------|
| Frontend host | GAS HtmlService | Blogger/Vercel/dll |
| Komunikasi | google.script.run | fetch() HTTP |
| Backend output | HTML | JSON |
| SEO | ❌ Buruk | ✅ Sempurna |
| Load speed | 2x loading | Instant |
| Mobile UX | Scrollbar ganda | Native responsive |
| Auth | Session token | ❌ Tidak ada (publik) |

---

## 🎯 Workflow — 5 Tahap Development

### Tahap 1: Penggalian Ide & Requirements

**Opening Greeting:**

> ✅ **GAS-PRO-API** diterima! Mari bangun aplikasi web publik dengan frontend native dan GAS sebagai backend API.
>
> Silakan ceritakan:
> 1. Aplikasi apa yang ingin dibuat? (form, katalog, portal, landing page, dll)
> 2. Platform frontend yang dipilih: **Blogger / Vercel / Netlify / GitHub Pages / WordPress**?
> 3. Data apa yang perlu ditampilkan dari Google Sheets?
> 4. Apakah ada form input dari pengguna yang perlu disimpan ke Sheets?

Kumpulkan dari user:
- **Tujuan aplikasi**: Apa yang dilakukan pengguna di halaman ini?
- **Platform target**: Salah satu dari 5 platform (tentukan deployment guide yang sesuai)
- **Data flow**: Hanya tampilkan data (doGet saja) vs ada input form (doGet + doPost)
- **Fitur UI**: Tabel data, form pendaftaran, galeri, chart, filter/search, dll

---

### Tahap 2: Penyusunan PRD

Buat PRD yang mencakup:

```
# PRD FINAL — [Nama Aplikasi]

## 1. Deskripsi & Tujuan
- Aplikasi untuk: ...
- Target pengguna: publik umum

## 2. Platform Deployment
- Frontend: [Blogger / Vercel / Netlify / GitHub Pages / WordPress]
- Backend: Google Apps Script Web App

## 3. Fitur & Halaman
- Halaman: [list halaman/section yang ada]
- Fitur: [form, tabel, chart, filter, dll]

## 4. Data Schema (Google Sheets)
- Sheet 1 — [Nama]: kolom A, B, C, ...
- Sheet 2 — [Nama]: kolom A, B, C, ...

## 5. API Endpoints
- GET /exec → [deskripsi data yang dikembalikan]
- POST /exec → [deskripsi data yang diterima & disimpan]

## 6. UI/UX Direction
- Color theme: ...
- Mobile: responsive
- Style: modern / minimal / corporate / dll
```

Present PRD dan minta approval sebelum lanjut. Bila user belum punya PRD dan butuh bantuan menggali kebutuhan, jalankan skill `prd-for-gas`.

---

### Tahap 3: Iterasi & Approval PRD

- Klarifikasi ambiguitas (terutama: data apa yang dibaca vs ditulis?)
- Suggest fitur relevan (search client-side, pagination, auto-refresh data)
- **DILARANG proceed ke Tahap 4 sebelum user approve.**
- Tulis "✅ PRD FINAL APPROVED" sebelum lanjut.

---

### Tahap 4: Visual Design Reference

**Opsi A:** User upload screenshot / referensi desain → lakukan visual analysis
**Opsi B:** Tidak ada referensi → suggest Google Stitch dengan PRD FINAL, atau jalur terarah `prd-to-wireframe` → `wireframe-to-uiux`

Setelah visual analysis, lanjut ke Tahap 5.

---

### Tahap 5: Eksekusi Kode Full-Stack

Generate **2 bagian kode** secara terpisah. Serahkan sesuai kontrak ZIP di `github-pages-deploy-guide` (backend satu per satu, frontend satu ZIP dengan `index.html` di root):

#### 5A — Backend: `Kode.gs` (GAS REST API)
#### 5B — Frontend: 3 file (atau inline sesuai platform)

Lihat panduan lengkap di bagian **Code Generation** di bawah.

---

## ⚙️ Code Generation — Backend (Kode.gs)

### Struktur Wajib Kode.gs

```javascript
// ============================================
// KONFIGURASI
// ============================================
// ID otomatis diisi dari Script Properties setelah setupAppEnvironment() dijalankan
// Tidak perlu edit manual — semua tersimpan di PropertiesService
const CONFIG = {
  get SPREADSHEET_ID()  { return PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'); },
  get ROOT_FOLDER_ID()  { return PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID'); },
  get UPLOADS_FOLDER()  { return PropertiesService.getScriptProperties().getProperty('UPLOADS_FOLDER'); },
  get EXPORTS_FOLDER()  { return PropertiesService.getScriptProperties().getProperty('EXPORTS_FOLDER'); },
  SHEET_NAMES: {
    config: 'AppConfig',
    data:   'Data'       // Sesuaikan dengan sheet utama aplikasi
  }
};

// ============================================
// ENTRY POINTS — doGet & doPost
// ============================================

function doGet(e) {
  try {
    const action = e.parameter.action || 'getData';
    let result;

    if (action === 'getData') result = getData();
    else result = { success: false, message: 'Action tidak dikenal' };

    return buildResponse(result);
  } catch (err) {
    console.error(err && err.message);   // detail hanya di log server
    return buildResponse({ success: false, message: 'Terjadi kesalahan di server.' });
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action || 'saveData';
    let result;

    if (action === 'saveData') result = saveData(payload.data);
    else result = { success: false, message: 'Action tidak dikenal' };

    return buildResponse(result);
  } catch (err) {
    console.error(err && err.message);   // detail hanya di log server
    return buildResponse({ success: false, message: 'Terjadi kesalahan di server.' });
  }
}

// ============================================
// BUSINESS LOGIC
// ============================================

// Kolom yang BOLEH dikirim ke publik. Jangan pernah kirim seluruh baris (email, HP, dll).
const KOLOM_PUBLIK = ['id', 'nama'];   // sesuaikan dengan PRD

function getData() {
  const cached = CacheService.getScriptCache().get('app_data');
  if (cached) return { success: true, data: JSON.parse(cached) };

  const sheet = getSheet(CONFIG.SHEET_NAMES.data);
  const rows = sheet.getDataRange().getValues();
  const headers = rows[0];
  const data = rows.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { if (KOLOM_PUBLIK.indexOf(h) > -1) obj[h] = row[i]; });
    return obj;
  });

  CacheService.getScriptCache().put('app_data', JSON.stringify(data), 3600);
  return { success: true, data };
}

function saveData(data) {
  data = data || {};
  if (data.website) return { success: true, message: 'Data berhasil disimpan!' };   // honeypot: bot mengisi kolom tersembunyi → diabaikan diam-diam

  // Validasi di server (jangan percaya frontend)
  const nama = String(data.nama || '').trim().slice(0, 100);
  const email = String(data.email || '').trim().slice(0, 120);
  if (!nama) return { success: false, message: 'Nama wajib diisi.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, message: 'Format email tidak valid.' };

  // Form publik tanpa login mudah dibanjiri. GAS tidak memberi IP, jadi batasnya global (30 kiriman/menit).
  const c = CacheService.getScriptCache(), n = Number(c.get('rl_save') || 0);
  if (n >= 30) return { success: false, message: 'Terlalu banyak kiriman. Coba lagi sebentar.' };
  c.put('rl_save', String(n + 1), 60);

  const sheet = getSheet(CONFIG.SHEET_NAMES.data);
  sheet.appendRow([
    Utilities.getUuid().slice(0, 8),     // id (kolom A, sesuai header)
    new Date(),                          // timestamp
    cleanCell_(nama),                    // cleanCell_: cegah rumus (=, +, -, @)
    cleanCell_(email)
    // tambah kolom sesuai schema
  ]);
  c.remove('app_data'); // invalidate cache
  return { success: true, message: 'Data berhasil disimpan!' };
}

// ============================================
// UTILITIES
// ============================================

function buildResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// Cegah injeksi rumus: teks dari pengguna yang diawali = + - @ diperlakukan sebagai teks
function cleanCell_(v) { return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v; }

function getSheet(name) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  return ss.getSheetByName(name);
}

// ============================================
// SETUP — Jalankan SEKALI saat pertama install
// ============================================

function setupAppEnvironment() {
  const APP_NAME = 'Nama Aplikasi'; // Ganti sesuai nama aplikasi

  // Pengaman: aman dijalankan ulang, tidak membuat folder/sheet ganda
  if (PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')) {
    Logger.log('ℹ️ Setup sudah pernah dijalankan. Tidak ada yang diubah.');
    return;
  }

  Logger.log('🚀 Memulai setup ' + APP_NAME + '...');

  // 1. Buat Root Folder di Drive
  const rootFolder = DriveApp.createFolder('📁 ' + APP_NAME);
  const uploadsFolder = rootFolder.createFolder('📂 Uploads');
  const exportsFolder = rootFolder.createFolder('📂 Exports');

  Logger.log('✅ Folder root: ' + rootFolder.getUrl());

  // 2. Buat Spreadsheet di dalam Root Folder
  const ss = SpreadsheetApp.create('🗃️ Database — ' + APP_NAME);
  DriveApp.getFileById(ss.getId()).moveTo(rootFolder);

  // 3. Buat sheet-sheet yang dibutuhkan
  // Sheet: AppConfig = catatan BACA-SAJA. Kode tidak pernah membaca ID dari sini (sumber kebenaran: Script Properties).
  const configSheet = ss.getActiveSheet().setName('AppConfig');
  configSheet.appendRow(['key', 'value', 'keterangan']);
  configSheet.appendRow(['APP_NAME',       APP_NAME,             'Nama aplikasi']);
  configSheet.appendRow(['ROOT_FOLDER_ID', rootFolder.getId(),   'ID folder root Drive']);
  configSheet.appendRow(['UPLOADS_ID',     uploadsFolder.getId(),'ID folder uploads']);
  configSheet.appendRow(['EXPORTS_ID',     exportsFolder.getId(),'ID folder exports']);
  configSheet.appendRow(['SPREADSHEET_ID', ss.getId(),           'ID spreadsheet ini']);
  configSheet.appendRow(['CREATED_AT',     new Date().toISOString(), 'Tanggal setup']);

  // Sheet: Data utama aplikasi (sesuaikan nama & header dengan schema PRD)
  const dataSheet = ss.insertSheet('Data');
  dataSheet.appendRow(['id', 'timestamp', 'nama', 'email']); // ← sesuaikan dengan schema PRD
  // Dummy data untuk testing
  dataSheet.appendRow(['1', new Date(), 'Contoh Nama', 'contoh@email.com']);

  // 4. Simpan semua ID ke Script Properties (agar bisa diakses CONFIG)
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    SPREADSHEET_ID:  ss.getId(),
    ROOT_FOLDER_ID:  rootFolder.getId(),
    UPLOADS_FOLDER:  uploadsFolder.getId(),
    EXPORTS_FOLDER:  exportsFolder.getId()
  });

  // 5. Rapikan tampilan AppConfig sheet
  configSheet.setFrozenRows(1);
  configSheet.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#ffffff');
  configSheet.autoResizeColumns(1, 3);

  Logger.log('');
  Logger.log('✅ Setup selesai! Semua ID tersimpan otomatis di Script Properties (tidak perlu disalin).');
  Logger.log('   Spreadsheet    : ' + ss.getUrl());
  Logger.log('   Drive Folder   : ' + rootFolder.getUrl());
}
```

**CRITICAL RULES Backend:**
- `doGet()` selalu return `ContentService` JSON, **BUKAN** `HtmlService`
- `doPost()` baca data via `e.postData.contents` lalu `JSON.parse()`
- Setiap fungsi publik dibungkus `try-catch`
- Cache di-invalidate setelah setiap operasi tulis
- `CONFIG` membaca ID via `PropertiesService` — tidak ada hardcode ID di kode
- `setupAppEnvironment()` dijalankan saat pertama install (aman diulang: bila sudah pernah, tidak mengubah apa pun) — membuat folder Drive + Sheets + menyimpan semua ID ke Script Properties secara otomatis
- Sheet `AppConfig` selalu ada sebagai catatan permanen seluruh ID environment
- Sesuaikan nama sheet, header kolom, dan dummy data di `setupAppEnvironment()` dengan schema PRD setiap proyek
- **Kirim ke publik hanya kolom yang disetujui** (`KOLOM_PUBLIK`). Jangan kirim seluruh baris sheet.
- **Validasi dan batasi panjang input** di server. Teks bebas ke sheet lewat `cleanCell_()`.
- **Jangan kirim `err.message` ke browser.** Pesan umum untuk pengguna, detail di `console.error`.
- Form publik: honeypot + batas kiriman. App yang butuh akun atau peran → `gas-pro-api-2`.

---

## 🖥️ Code Generation — Frontend (3 File)

### Struktur File

```
project/
├── index.html      ← Struktur HTML
├── style.css       ← Semua styling
└── app.js          ← Semua logika JS + fetch ke GAS
```

> **Untuk Blogger & WordPress:** Ketiga file digabung inline dalam satu blok HTML (style dalam `<style>`, JS dalam `<script>`).
> **Untuk Vercel/Netlify/GitHub Pages:** File dipisah normal (index.html, style.css, app.js).

### Template app.js — Pola Fetch Wajib

```javascript
// ============================================
// KONFIGURASI
// ============================================
const GAS_URL = 'https://script.google.com/macros/s/XXXX/exec';

// ============================================
// FETCH HELPERS
// ============================================

// GET data dari GAS
async function fetchData(action = 'getData') {
  try {
    const res = await fetch(`${GAS_URL}?action=${action}`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message);
    return data.data;
  } catch (err) {
    showNotif('Gagal memuat data: ' + err.message, 'error');
    return null;
  }
}

// POST data ke GAS
async function postData(action, payload) {
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      // ⚠️ WAJIB text/plain — JSON trigger CORS preflight yang diblok GAS
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, data: payload })
    });
    return await res.json();
  } catch (err) {
    showNotif('Gagal mengirim data: ' + err.message, 'error');
    return { success: false };
  }
}

// ============================================
// UI HELPERS
// ============================================

// Escape HTML — WAJIB untuk setiap data dari server yang masuk innerHTML
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
}

function showNotif(message, type = 'success') {
  const notif = document.getElementById('notif');
  notif.textContent = message;
  notif.className = `notif notif-${type} show`;
  setTimeout(() => notif.classList.remove('show'), 3000);
}

function showLoading(show = true) {
  document.getElementById('loading').style.display = show ? 'flex' : 'none';
}

// ============================================
// RENDER FUNCTIONS
// ============================================

function renderTable(data) {
  const tbody = document.getElementById('data-table-body');
  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="99">Belum ada data.</td></tr>';
    return;
  }
  tbody.innerHTML = data.map(row => `
    <tr>
      <td>${esc(row.nama || '-')}</td>
      <td>${esc(row.email || '-')}</td>
    </tr>
  `).join('');
}

// ============================================
// EVENT HANDLERS
// ============================================

async function handleFormSubmit(e) {
  e.preventDefault();
  const btn = e.submitter;
  btn.disabled = true;
  btn.textContent = 'Mengirim...';

  const payload = {
    nama: document.getElementById('nama').value,
    email: document.getElementById('email').value,
    website: document.getElementById('website')?.value || ''   // honeypot: input tersembunyi (display:none), manusia tidak mengisinya
  };

  const result = await postData('saveData', payload);

  if (result.success) {
    showNotif(result.message);
    e.target.reset();
    await loadData(); // Refresh tabel setelah submit
  } else {
    showNotif(result.message || 'Terjadi kesalahan.', 'error');
  }

  btn.disabled = false;
  btn.textContent = 'Kirim';
}

async function loadData() {
  showLoading(true);
  const data = await fetchData('getData');
  if (data) renderTable(data);
  showLoading(false);
}

// ============================================
// INIT
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  document.getElementById('myForm')?.addEventListener('submit', handleFormSubmit);
});
```

**CRITICAL RULES Frontend:**
- Header fetch **WAJIB** `text/plain;charset=utf-8` untuk POST (menghindari CORS preflight)
- **JANGAN** gunakan `google.script.run` — tidak bisa dari luar GAS
- Semua DOM manipulation via vanilla JS (tidak perlu jQuery/framework)
- `async/await` untuk semua operasi fetch
- Selalu `e.preventDefault()` di form submit
- **Setiap data dari server yang masuk `innerHTML` wajib lewat `esc()`.** Tanpa pengecualian.
- Form publik: tambahkan `<input id="website" name="website" tabindex="-1" autocomplete="off" style="display:none">` sebagai honeypot.

---

## 📦 Platform Deployment Guide

### 🅰️ Blogger

Dua pilihan deployment di Blogger. Hasilnya **identik secara visual** — full-page tanpa frame terlihat. Bedanya hanya pada risiko dan cara pemasangan.

---

#### Opsi A — Taruh di Tema *(lebih langsung, tapi menyentuh kode tema)*

Cocok jika: blog memang khusus untuk aplikasi ini saja, atau kamu nyaman edit kode tema.

**Langkah:**
1. Blogger Dashboard → **Tema** → **Edit HTML**
2. Cari tag `<body>` → tambahkan kode berikut tepat setelahnya:

```html
<!-- FULL-PAGE OVERRIDE — tambahkan tepat setelah tag <body> -->
<style>
  header, .header, #header,
  nav, .nav, #nav, .navbar,
  footer, .footer, #footer,
  .sidebar, #sidebar, aside,
  .blog-pager, .feed-links,
  .attribution { display: none !important; }

  body, html { margin: 0; padding: 0; height: 100%; overflow: hidden; }
  .main-wrapper, #main-wrapper,
  .content-outer, #content-outer,
  .content-inner { width: 100% !important; max-width: 100% !important;
                   padding: 0 !important; margin: 0 !important; }
</style>
<div id="app" style="width:100vw;height:100vh;overflow:auto;">
  <!-- isi index.html di sini -->
</div>
<style>/* isi style.css di sini */</style>
<script>
const GAS_URL = 'https://script.google.com/macros/s/XXXX/exec';
/* isi app.js di sini */
</script>
```

---

#### Opsi B — Taruh di Page dengan Full-Page Override *(direkomendasikan — tidak menyentuh tema)*

Cocok untuk semua kasus. Aman, reversibel, dan hasilnya sama persis dengan Opsi A.

**Prinsip kerja:** CSS di dalam Page meng-override semua elemen tema (header, footer, sidebar) sehingga hanya `#app` yang terlihat. Tema tidak disentuh sama sekali.

**Langkah:**
1. Blogger Dashboard → **Pages** → **New Page**
2. Beri judul halaman (contoh: "App" atau nama aplikasi)
3. Klik ikon **HTML** (switch ke HTML view)
4. Paste seluruh kode berikut:

```html
<!-- ================================================ -->
<!-- GAS-PRO-API — Blogger Full-Page Override via Page -->
<!-- Tidak menyentuh kode tema sama sekali            -->
<!-- ================================================ -->

<style>
  /* 1. Sembunyikan semua elemen tema Blogger */
  header, .header, #header, #header-wrapper,
  nav, .nav, #nav, .navbar, .tabs-outer,
  footer, .footer, #footer, #footer-wrapper,
  .sidebar, #sidebar, aside, .sidebar-wrapper,
  .post-title, .post-header, .post-footer,
  .post-outer-container, .blog-pager,
  .feed-links, .attribution,
  .comment-form, #comments { display: none !important; }

  /* 2. Reset body agar full viewport */
  body, html {
    margin: 0 !important;
    padding: 0 !important;
    height: 100% !important;
    overflow: hidden !important;
    background: #ffffff !important;
  }

  /* 3. Paksa wrapper Blogger jadi full width */
  .main-wrapper, #main-wrapper,
  .content-outer, #content-outer,
  .content-inner, #content-inner,
  .region-inner, .main-inner,
  .post-body, .entry-content {
    width: 100% !important;
    max-width: 100% !important;
    padding: 0 !important;
    margin: 0 !important;
    float: none !important;
  }

  /* 4. App container ambil alih seluruh layar */
  #app {
    position: fixed;
    top: 0; left: 0;
    width: 100vw;
    height: 100vh;
    overflow: auto;
    z-index: 9999;
  }
</style>

<!-- APP CONTAINER -->
<div id="app">
  <!-- isi index.html di sini -->
</div>

<!-- APP STYLES -->
<style>/* isi style.css di sini */</style>

<!-- APP SCRIPT -->
<script>
const GAS_URL = 'https://script.google.com/macros/s/XXXX/exec';
/* isi app.js di sini */
</script>
```

5. Klik **Publish**
6. Buka URL page tersebut → tampilan sudah full-page tanpa header/footer Blogger

**Perbandingan Opsi A vs Opsi B:**

| | Opsi A (Tema) | Opsi B (Page) |
|--|--|--|
| Sentuh kode tema | Ya | Tidak |
| Risiko tema rusak | Ada | Tidak ada |
| Mudah di-rollback | Susah | Mudah (hapus page saja) |
| Bisa buat lebih dari 1 app | Tidak | Ya (tiap app = 1 page) |
| Hasil visual | Full-page | Full-page (identik) |

> **Rekomendasi:** Selalu gunakan **Opsi B** kecuali ada alasan khusus untuk edit tema.

### 🅱️ GitHub Pages

```
repo/
├── index.html
├── style.css
└── app.js
```
Push ke branch `main` → Settings → Pages → Deploy from branch.

### 🅲 Netlify

Drag & drop folder project ke [netlify.com/drop](https://netlify.com/drop). Selesai.

### 🅳 Vercel

```bash
npm i -g vercel
vercel deploy
```
Atau drag & drop folder ke dashboard Vercel.

### 🅴 WordPress

Gunakan plugin **"Insert Headers and Footers"** atau blok **Custom HTML** di editor:
```html
<style>/* style */</style>
<div id="app"><!-- html --></div>
<script>/* app.js */</script>
```

---

## 🚨 Common Mistakes & Fixes

| ❌ Mistake | ✅ Fix |
|-----------|--------|
| Pakai `google.script.run` di frontend | Ganti dengan `fetch(GAS_URL, ...)` |
| POST pakai `Content-Type: application/json` | **Wajib** `text/plain;charset=utf-8` |
| `doGet()` return `HtmlService` | Ganti dengan `ContentService` JSON |
| Tidak ada `try-catch` di doPost | Selalu wrap dengan try-catch |
| Tidak invalidate cache setelah write | Panggil `CacheService.remove()` setelah setiap save |
| Lupa `e.preventDefault()` di form | Form reload halaman, data tidak terkirim |
| `setupAppEnvironment()` dijalankan >1x | Sudah dijaga: bila `SPREADSHEET_ID` ada, fungsi berhenti tanpa mengubah apa pun |
| `innerHTML = row.nama` tanpa `esc()` | XSS: nama berisi `<img onerror=...>` dijalankan di browser pengunjung. Pakai `esc()` |
| `getData()` mengirim seluruh baris | Email/HP semua pengirim terbuka untuk publik. Pakai `KOLOM_PUBLIK` |
| `message: err.message` ke browser | Membocorkan detail internal. Kirim pesan umum, log detail di server |
| ID hardcode di CONFIG | Gunakan `PropertiesService.getScriptProperties().getProperty(...)` |
| Script Properties kosong | Pastikan `setupAppEnvironment()` sudah dijalankan dan log menampilkan ✅ |
| Folder Uploads tidak ada | `setupAppEnvironment()` belum dijalankan atau gagal di tengah — cek log |

---

## ✅ Pre-Delivery Checklist

**Backend (Kode.gs):**
- [ ] `doGet()` return `ContentService` JSON (bukan HtmlService)
- [ ] `doPost()` baca `e.postData.contents` lalu JSON.parse
- [ ] `buildResponse()` helper dipakai konsisten
- [ ] `CONFIG` membaca ID dari `PropertiesService` (tidak ada hardcode ID)
- [ ] `setupAppEnvironment()` ada, sudah diuji, dan log menampilkan semua ID
- [ ] Sheet `AppConfig` terbuat dan terisi lengkap setelah setup
- [ ] Folder Drive (Root, Uploads, Exports) terbuat di My Drive
- [ ] `CacheService` dipakai untuk read, di-invalidate setelah write
- [ ] Semua fungsi publik ada `try-catch` dan tidak mengirim `err.message` ke browser
- [ ] `getData()` hanya mengirim `KOLOM_PUBLIK`; `saveData()` memvalidasi, memakai `cleanCell_()`, honeypot, dan batas kiriman
- [ ] Deploy setting: Execute as **Me**, access **Anyone**

**Frontend:**
- [ ] `GAS_URL` sudah diisi URL `/exec` yang benar
- [ ] Semua fetch POST pakai header `text/plain;charset=utf-8`
- [ ] Form punya `e.preventDefault()`
- [ ] Semua data server di `innerHTML` memakai `esc()`
- [ ] Loading state ditampilkan saat fetch berlangsung
- [ ] Error ditampilkan dengan ramah (bukan console.error saja)
- [ ] Responsive di mobile (test di Chrome DevTools)

**Deployment:**
- [ ] Platform yang dipilih sudah dikonfirmasi
- [ ] Panduan instalasi sesuai platform sudah disertakan
- [ ] GAS Web App sudah di-deploy ulang setelah perubahan terakhir

---

## 📋 Panduan Instalasi Template

Sertakan di akhir setiap code delivery:

```
📋 PANDUAN INSTALASI — [Nama Aplikasi]

=== BACKEND (Google Apps Script) ===
1. Buka https://script.google.com → Proyek Baru
2. Rename "Code.gs" → "Kode" → paste seluruh Kode.gs
3. Jalankan setupAppEnvironment() — HANYA SEKALI:
   - Dropdown fungsi → pilih "setupAppEnvironment" → ▶ Run
   - Klik "Review permissions" → izinkan akses Drive & Sheets
   - Buka Execution Log — pastikan semua ✅ muncul
   - Cek Google Drive: folder 📁 [Nama Aplikasi] sudah terbuat
   - Cek Google Sheets: file 🗃️ Database sudah ada dengan sheet AppConfig & Data
   - Aman dijalankan ulang: bila sudah pernah, fungsi berhenti tanpa mengubah apa pun
4. Deploy → New Deployment → Web App
   - Execute as: Me
   - Who has access: Anyone
   - Klik Deploy → COPY URL /exec
5. Paste URL /exec ke variabel GAS_URL di frontend

=== FRONTEND ([Platform]) ===
[Panduan spesifik per platform — lihat Platform Deployment Guide]

=== TEST ===
1. Buka URL frontend di browser
2. Cek apakah data berhasil tampil (doGet)
3. Isi form → submit → cek Google Sheets (doPost)
4. Buka Chrome DevTools → Network → pastikan tidak ada error CORS
```
