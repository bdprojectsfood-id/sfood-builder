---
name: prd-to-wireframe
description: "Gunakan skill ini setiap kali pengguna ingin mengubah dokumen PRD (Product Requirements Document) menjadi prompt wireframe siap pakai untuk Google Stitch, Figma, atau tools desain lainnya. Aktif saat pengguna menyebut: \"buat wireframe dari PRD\", \"prompt wireframe\", \"ubah PRD jadi wireframe\", \"PRD to wireframe\", \"/prd-to-wireframe\", atau meminta struktur tata letak halaman dari dokumen spesifikasi aplikasi apapun. Skill ini menghasilkan prompt wireframe profesional dalam bahasa Inggris (karena Google Stitch lebih responsif dengan bahasa Inggris) yang mencakup semua halaman aplikasi berdasarkan PRD — baik portal publik maupun panel admin.\n"
sources:
- chat
---

# Skill: PRD to Wireframe Prompt Generator

Skill ini mengubah dokumen PRD aplikasi web (terutama berbasis GAS/Google Apps Script, namun
berlaku untuk aplikasi web apapun) menjadi **prompt wireframe lengkap dan siap pakai** untuk
dimasukkan ke Google Stitch AI atau tools prototyping lainnya.

---

## Cara Kerja Skill Ini

### Langkah 1 — Baca & Ekstrak PRD

Sebelum menulis prompt, ekstrak informasi berikut dari PRD yang tersedia (baik dari percakapan,
file yang diupload, atau memory):

- **Nama & tujuan aplikasi** — apa fungsi utamanya?
- **Daftar role pengguna** — siapa saja yang pakai? (public, member, admin, dll)
- **Daftar halaman/modul** — semua halaman yang disebutkan (publik + admin/operator)
- **Fitur kunci per halaman** — komponen, form, tabel, tombol utama
- **Alur navigasi** — halaman mana terhubung ke mana?
- **Apakah ada dua wajah aplikasi?** — Publik vs Admin Panel (sangat umum)

Jika PRD belum tersedia atau tidak lengkap, tanyakan dulu sebelum lanjut:
> "Apakah ada dokumen PRD atau deskripsi fitur yang bisa saya gunakan sebagai dasar?
> Atau ingin saya bantu buat PRD-nya dulu (skill `prd-for-gas`)?"

---

### Langkah 2 — Susun Prompt Wireframe

Tulis prompt dalam **bahasa Inggris** dengan struktur berikut:

#### Bagian 1: Context & Style Header
```
Create detailed wireframes for [NAMA APLIKASI].
Use grayscale/black-and-white wireframe style only — no colors, no images,
just layout structure, placeholder boxes, labels, and navigation flow.

## Application Context
[Deskripsi singkat aplikasi dan tujuannya — 2-3 kalimat]
Has [N] main sections: [daftar section utama]

## Wireframe Pages Required
```

#### Bagian 2: Halaman-Halaman (per section)
Untuk **setiap halaman**, tulis dengan format berikut:
```
--- PAGE W-[XX]: [NAMA HALAMAN] ---
Layout: [deskripsi layout utama — sidebar/navbar/columns]
- [Komponen 1]: [deskripsi detail elemen dan labelnya]
- [Komponen 2]: [deskripsi detail]
- [dst...]
```

Urutan halaman yang disarankan:
1. Halaman publik (dari yang paling umum dikunjungi)
2. Halaman autentikasi (login, register, lupa password)
3. Halaman member/user (dashboard, profil, fitur user)
4. Halaman admin (dashboard admin, CRUD, laporan)
5. Halaman pengaturan (khusus super admin)

#### Bagian 3: Wireframe Style Notes
Selalu akhiri dengan blok ini (sesuaikan jika perlu):
```
## Wireframe Style Notes
- Use only grayscale: white, light gray (#EEEEEE), medium gray (#AAAAAA),
  dark gray (#333333), black
- Text placeholders: Use actual representative labels, not "Lorem Ipsum"
- Buttons: Show shape and label clearly — primary buttons filled dark, secondary outlined
- Images/covers: Show as plain box with X through it (standard wireframe placeholder)
- Charts: Show as empty chart frames with axis labels and chart type label inside
- Icons: Show as simple labeled squares [icon: name]
- Number badges: Show on nav items where relevant (pending counts, notifications)
- Show mobile breakpoint for at least the HOME page as additional frame
- Add flow arrows between key pages (Login → Dashboard, Upload → Pending → Admin Review → Published)
```

---

### Langkah 3 — Sajikan Output

Setelah prompt selesai, sajikan dengan:

1. **Prompt utama** dalam blok kode (``` ```) agar mudah di-copy
2. **Ringkasan halaman** yang dicakup dalam tabel
3. **Tips penggunaan** singkat (berapa halaman yang dihasilkan, cara pakai di Stitch)
4. **Penawaran lanjut**: apakah ingin dilanjutkan ke Skill `wireframe-to-uiux` setelah wireframe disetujui

---

## Panduan Komponen Per Tipe Halaman

### Homepage / Landing Page
```
Layout: Fixed top navbar | Hero section | [Feature sections] | Footer
- Navbar: [Logo] ........ [Menu items] [CTA Button]
- Hero: [H1 headline placeholder] [Subtitle] [Primary search bar / CTA button]
- Stats row: [N] equal-width cards: [icon + number + label]
- Feature grid: [N]-column card grid
- Footer: [N]-column layout with quick links
```

### Data Table / List Page (Admin)
```
Layout: Sidebar + top bar + main content area
- Page header: [H2: Judul Halaman] [+ Tambah btn - right aligned]
- Filter bar: [Search input] [Dropdown filter 1] [Dropdown filter 2]
- Data table:
  Columns: [□ checkbox] | [Col 1] | [Col 2] | [Col 3] | [Status badge] | [Aksi]
  Row: show representative example data
  Status badges: shown as pill shapes with label
- Bottom: Pagination [< 1 2 3 ... N >] + "Showing X of Y results"
```

### Form Page (Add/Edit)
```
Layout: Sidebar + top bar + wide scrollable form
- Page header: [← Kembali link] [H2: Nama Form]
- Form sections (stacked, each with section title):
  [SECTION: Nama Section]
  [Field Label] [Input field type] — [full-width or 2-column]
  ...
- Sticky bottom action bar: [Batal btn] ......... [Simpan Draft btn] [Submit/Publish btn]
```

### Login / Auth Page
```
Layout: Centered single card on neutral background
- Card: [Logo/App name top] [H2: Page title]
  [Field: Label + Input] x N
  [Forgot password link]
  [Primary CTA btn - full width]
  [Divider]
  [Secondary action link/btn]
```

### Dashboard (Admin)
```
Layout: Fixed left sidebar (220px) + top bar + scrollable main
- Sidebar: [Logo] [Nav items with icons and badges] [Logout bottom]
- Top bar: [Page title] ........... [Notif bell] [Avatar + Name]
- Main: 
  [Row 1: N stat cards]
  [Row 2: Chart(s) placeholder]
  [Row 3: Mini table(s) — latest N items with quick actions]
```

### Approval / Review Page (Split Layout)
```
Layout: Full-width horizontal split (no sidebar scroll needed)
- Left panel (55%): [Preview area — PDF/content embed]
- Right panel (45%):
  [Status + metadata display]
  [APPROVE btn - full width]
  [REJECT btn - full width, outline]
- Rejection modal: [Textarea for notes] [Confirm btn]
```

### Profile / Card Print Page
```
Layout: Centered content + printable card preview
- Card preview (portrait/landscape):
  [Logo top] [Title] [Photo placeholder] [Name] [ID] [Badge] [QR Code box] [Footer]
- Below card: [Print btn] [Download PDF btn]
```

---

## Checklist Kelengkapan Prompt

Sebelum menyajikan prompt ke pengguna, pastikan:

- [ ] Semua halaman dari PRD sudah masuk (tidak ada yang terlewat)
- [ ] Setiap halaman punya deskripsi layout yang jelas
- [ ] Komponen penting (form fields, tabel, tombol, status badge) sudah disebutkan
- [ ] Alur navigasi antar halaman sudah ada (flow arrows)
- [ ] Mobile breakpoint minimal satu halaman sudah disertakan
- [ ] Style notes sudah ada di bagian akhir
- [ ] Prompt ditulis dalam bahasa Inggris

---

## Catatan Penting

- **Bahasa prompt:** Selalu bahasa Inggris — Google Stitch dan tools AI desain lain lebih
  responsif dan akurat dengan prompt berbahasa Inggris
- **Level detail:** Cukup deskriptif untuk menggambarkan struktur, tidak perlu sampai pixel-perfect
  karena wireframe adalah tahap eksplorasi struktur
- **Jumlah halaman:** Idealnya 8–15 halaman per prompt. Jika aplikasi sangat besar (>15 halaman),
  split menjadi 2 prompt: (1) Portal Publik + Auth, (2) Admin Panel
- **Setelah wireframe disetujui:** Arahkan pengguna ke skill `wireframe-to-uiux` untuk
  menghasilkan prompt desain visual (berwarna, tipografi, komponen lengkap)
