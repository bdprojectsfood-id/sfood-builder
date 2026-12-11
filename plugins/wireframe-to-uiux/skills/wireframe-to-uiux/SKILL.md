---
name: wireframe-to-uiux
description: "Gunakan skill ini setiap kali pengguna ingin mengubah wireframe (yang sudah disetujui atau baru selesai dibuat) menjadi prompt desain UI/UX visual lengkap dan siap pakai untuk Google Stitch, Figma AI, atau tools desain berbasis AI lainnya. Aktif saat pengguna menyebut: \"buat UI dari wireframe\", \"prompt UI/UX\", \"wireframe to UI\", \"ubah wireframe jadi desain\", \"/wireframe-to-uiux\", \"buat desain visual dari wireframe\", atau setelah selesai menggunakan skill prd-to-wireframe dan ingin lanjut ke tahap visual. Skill ini menghasilkan prompt desain UI/UX profesional dalam bahasa Inggris yang mencakup palet warna, tipografi, komponen, dan semua halaman aplikasi — siap copy-paste ke Google Stitch.\n"
sources:
- chat
---

# Skill: Wireframe to UI/UX Design Prompt Generator

Skill ini mengubah wireframe (baik berupa deskripsi teks, gambar yang diupload, maupun hasil dari
skill `prd-to-wireframe`) menjadi **prompt desain UI/UX visual lengkap** untuk dimasukkan ke
Google Stitch AI atau tools desain berbasis AI lainnya.

---

## Cara Kerja Skill Ini

### Langkah 1 — Kumpulkan Informasi Desain

Sebelum menulis prompt, kumpulkan tiga hal berikut:

#### A. Sumber Wireframe
Cek apakah tersedia salah satu dari:
- Deskripsi wireframe dari percakapan (hasil skill `prd-to-wireframe`)
- File gambar wireframe yang diupload pengguna
- PRD + daftar halaman (jika wireframe belum ada, tanyakan atau tawarkan untuk buat dulu)

#### B. Preferensi Visual
Tanyakan (jika belum diketahui dari percakapan):

> "Sebelum saya buat prompt desainnya, ada beberapa hal yang perlu saya ketahui:
> 1. **Gaya desain** yang diinginkan? (Modern & clean / Formal akademis / Colorful & dynamic /
>    Minimal & corporate — atau ada referensi website yang disukai?)
> 2. **Warna utama** kampus/institusi? (jika ada warna branding resmi)
> 3. **Nama institusi** untuk ditampilkan di UI?
> Jika belum ada preferensi, saya akan gunakan palet profesional yang sesuai dengan konteks aplikasinya."

#### C. Konteks Aplikasi
Ambil dari percakapan atau PRD:
- Jenis aplikasi (akademik, bisnis, pemerintahan, dll)
- Target pengguna utama
- Apakah ada dua "wajah" (publik + admin)?

---

### Langkah 2 — Tentukan Palet Desain

Berdasarkan jenis aplikasi, pilih atau sesuaikan palet warna yang tepat:

#### Palet untuk Aplikasi Akademik/Kampus
```
Primary:    Deep Navy Blue  #1E3A5F  — kepercayaan, akademis, otoritas
Secondary:  White           #FFFFFF  — bersih, terbuka
Surface:    Light Gray      #F5F7FA  — latar konten
Accent:     Gold/Amber      #F5A623  — kehangatan, prestis akademis
Text:       Dark            #1A1A2E
Border:     Subtle          #E2E8F0
```

#### Palet untuk Aplikasi Bisnis/SaaS
```
Primary:    Indigo          #4F46E5
Secondary:  White           #FFFFFF
Surface:    Cool Gray       #F8FAFC
Accent:     Emerald         #10B981
Text:       Slate           #1E293B
```

#### Palet untuk Aplikasi Pemerintahan/Institusi
```
Primary:    Deep Green      #1B4332
Secondary:  White           #FFFFFF
Surface:    Warm Gray       #F9FAFB
Accent:     Gold            #D4A017
Text:       Dark            #111827
```

#### Palet untuk Aplikasi Perpustakaan/Repository
```
Primary:    Navy            #1E3A5F
Secondary:  White           #FFFFFF
Surface:    Cream/Gray      #F5F7FA
Accent:     Amber           #F5A623
Badge tipe: Blue (Skripsi), Green (Jurnal), Purple (Pengabdian), Orange (Buku)
```

Jika pengguna punya warna branding sendiri, sesuaikan palet di atas dengan warna tersebut.

---

### Langkah 3 — Susun Prompt UI/UX

Tulis prompt dalam **bahasa Inggris** dengan struktur berikut:

#### Bagian 1: Project Overview & Design Identity
```
Design a complete UI/UX for [NAMA APLIKASI].
[Deskripsi singkat aplikasi dan fungsinya — 2-3 kalimat]

## Design Identity
- Style: [Clean & modern / Formal academic / Corporate minimal / dll]
- Aesthetic: [Deskripsi nuansa — card-based, whitespace, shadows, radius, dll]
- Color Palette:
  Primary: [Nama warna] [HEX] — [alasan/makna]
  Background: [HEX]
  Surface: [HEX]
  Accent: [Nama warna] [HEX] — [alasan/makna]
  Text primary: [HEX]
  Border/divider: [HEX]
- Typography: [Font family] — [alasan pilihan]
- Icons: [Icon style — line icons, filled, dll] — [referensi library]
- Visual language: Inspired by [referensi 2-3 platform yang relevan]
- Corner radius: [px] for cards, [px] for buttons, [px] for inputs
- Shadow: Subtle elevation shadows (not harsh drop shadows)
- Spacing: Generous whitespace — [N]px base grid

## Application Overview
The app has [N] main sections:
[Daftar section dengan satu kalimat deskripsi masing-masing]
```

#### Bagian 2: Halaman-Halaman (Detail Visual)
Untuk **setiap halaman**, tulis dengan format:

```
### [N]. [NAMA HALAMAN]
[Deskripsi layout umum — 1 kalimat]
- [Komponen utama 1]: [deskripsi visual detail + warna/ukuran/style spesifik]
- [Komponen utama 2]: [deskripsi visual detail]
- [dst. — lebih detail dari wireframe, sudah menyebut warna, tipografi, state]
```

Hal-hal yang WAJIB disebutkan per halaman (berbeda dari wireframe):
- Warna tombol (primary/secondary/danger)
- Warna status badge (Published=green, Pending=amber, dll)
- Style card (shadow, radius, hover state)
- Empty state design (friendly illustration + message)
- Loading state (skeleton loader)
- Typography hierarchy (H1/H2/body/caption ukuran dan weight)

#### Bagian 3: Global Design Requirements
Selalu akhiri dengan blok ini:
```
## Global Design Requirements
- Fully responsive design: show desktop primary, indicate tablet/mobile adaptation
- Skeleton loading states for all data tables and content grids
- Toast notifications: success (green), error (red), info (blue), warning (amber)
- Empty states: friendly minimal illustration + helpful message + CTA button
- Hover states: subtle background shift or shadow elevation on interactive elements
- Focus states: visible keyboard focus ring for accessibility
- Form validation: inline error messages in red below fields
- The overall feel: [1-2 kalimat yang menggambarkan kesan akhir yang diinginkan]
```

---

### Langkah 4 — Sajikan Output

Setelah prompt selesai, sajikan dengan:

1. **Ringkasan palet desain** yang dipilih (tabel warna + alasan)
2. **Prompt utama** dalam blok kode agar mudah di-copy
3. **Daftar halaman** yang dicakup dalam tabel
4. **Tips penggunaan** di Google Stitch
5. **Langkah selanjutnya**: setelah desain jadi, upload hasilnya ke percakapan untuk dibedah dan dijadikan panduan implementasi ke GAS

---

## Panduan Visual Per Komponen

### Navigation & Header
```
Top navbar: [Background: primary color] height 64px, sticky
Logo: left-aligned, white version on dark navbar
Menu items: white text, hover = semi-transparent white bg
CTA button (e.g., Member Area): accent color, rounded-full, bold
Mobile: hamburger menu icon, slide-in drawer
```

### Cards (Collection/Content)
```
Background: white
Border-radius: 12px
Shadow: 0 2px 8px rgba(0,0,0,0.08)
Hover: shadow elevation to 0 4px 16px rgba(0,0,0,0.12), slight translateY(-2px)
Cover image: aspect-ratio 3:4 or 16:9, object-fit cover, rounded-top
Type badge: colored pill in top-right of cover (color per type)
Title: 600 weight, 2-line clamp with ellipsis
Author: muted gray, small
CTA button: full-width, outline style, primary color
```

### Status Badges
```
Published  / Aktif      : bg #DCFCE7, text #166534  (green)
Pending    / Menunggu   : bg #FEF9C3, text #854D0E  (amber)
Rejected   / Ditolak    : bg #FEE2E2, text #991B1B  (red)
Draft                   : bg #F1F5F9, text #475569  (slate)
Dipinjam                : bg #DBEAFE, text #1D4ED8  (blue)
```

### Data Tables (Admin)
```
Header row: bg surface color, text uppercase 11px tracking-wider, 500 weight
Body rows: white bg, hover = #F8FAFC
Borders: 1px #E2E8F0 between rows
Actions column: icon buttons (eye, edit, delete) — visible on hover
Checkbox: custom styled, primary color when checked
Pagination: pill-style page numbers, current = primary color filled
```

### Forms
```
Labels: 14px, 500 weight, dark text, above the input
Inputs: border 1px #D1D5DB, radius 8px, height 40px, focus = primary color border + light ring
Textarea: min-height 120px, resize vertical
Dropzone: dashed border 2px #D1D5DB, bg #F9FAFB, hover = primary color dashed border
Error state: red border, red message below, red exclamation icon
Success state: green check icon right inside input
Required fields: asterisk (*) in red after label
Section headers: H3 style, border-bottom, margin spacing above
```

### Sidebar (Admin Panel)
```
Width: 220px fixed, full height
Background: primary dark color (deep navy)
Logo area: 64px height, border-bottom subtle
Nav items: icon (20px) + label, 40px height, 16px horizontal padding
  - Default: text white/70
  - Active: bg white/10, text white, left border 3px accent color
  - Hover: bg white/5
Badge (notification): accent color filled pill, right-aligned
Logout: bottom of sidebar, red-tinted hover
```

### Buttons
```
Primary:   bg accent/primary, text white, hover = darker shade
Secondary: border 1px primary, text primary, bg transparent, hover = light primary bg
Danger:    bg red-600, text white, hover = red-700
Ghost:     no border/bg, text primary, hover = light bg
Disabled:  opacity 0.5, cursor not-allowed
Size: default 36-40px height, padding 12-20px horizontal, rounded-lg (8px)
Full-width: available variant for auth pages and CTAs
```

---

## Checklist Kelengkapan Prompt

Sebelum menyajikan prompt ke pengguna, pastikan:

- [ ] Palet warna lengkap (primary, bg, surface, accent, text, border) sudah ditentukan
- [ ] Font family sudah disebutkan dengan alasan
- [ ] Semua halaman dari wireframe sudah masuk ke prompt UI/UX
- [ ] Setiap halaman sudah mencakup detail visual (warna, shadow, state)
- [ ] Status badge colors sudah didefinisikan
- [ ] Global requirements (responsive, skeleton, toast, empty state) sudah ada
- [ ] Referensi inspirasi visual disebutkan (Google Scholar, Notion, dll — sesuaikan konteks)
- [ ] Prompt ditulis dalam bahasa Inggris

---

## Catatan Penting

- **Bahasa prompt:** Selalu bahasa Inggris — Google Stitch dan tools AI desain lebih responsif
  dengan prompt berbahasa Inggris
- **Spesifisitas warna:** Selalu sertakan kode HEX — jangan hanya menyebut "blue" atau "green"
- **Referensi inspirasi:** Sebutkan 2-3 platform nyata sebagai referensi gaya
  (Google Scholar, Notion, Linear, Vercel, Stripe, dll — pilih yang sesuai konteks)
- **Jangan terlalu panjang per halaman:** Fokus pada keputusan visual kunci, bukan semua detail
  pixel. Stitch butuh arah yang jelas, bukan instruksi milimeter
- **Setelah desain jadi:** Minta pengguna download hasil Stitch, upload ke percakapan, dan
  gunakan sebagai panduan implementasi saat masuk ke tahap coding GAS (`gas-pro-api` untuk app publik, `gas-pro-api-2` untuk app ber-login)
- **Iterasi:** Jika hasil Stitch belum sesuai, tanyakan apa yang kurang dan bantu refine prompt
  pada bagian yang spesifik saja (jangan tulis ulang seluruh prompt)
