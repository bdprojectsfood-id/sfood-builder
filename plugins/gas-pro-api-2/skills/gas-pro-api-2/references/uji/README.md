# Uji gas-pro-api-2

Menguji logika `Kode.gs` dan `api.js` di Node.js (tanpa Google). Layanan Apps Script ditiru oleh `mock.js`.

## Cara menjalankan

Syarat: Node.js 18 atau lebih baru.

```bash
node run.js        # backend: login, peran, token, kunci, idempotensi, audit, akses darurat
node fe_test.js    # frontend: api.js, esc(), sesi, retry
```

Hasil yang diharapkan: `HASIL: 104 lulus, 0 gagal` dan `FRONTEND: 13 lulus, 0 gagal`.

## Berkas

| Berkas | Isi |
|---|---|
| `Kode.gs` | Salinan backend yang diuji (sama dengan yang ada di `SKILL.md`) |
| `rahasia_core.gs` | Salinan helper dari `gas-rahasia-script-properties` (blok 1, 2, 3, 7, 8). Hanya untuk uji |
| `api.js` | Salinan frontend yang diuji |
| `mock.js` | Tiruan `Utilities`, `CacheService`, `PropertiesService`, `LockService`, `SpreadsheetApp`, `ContentService` |
| `tests.js`, `run.js`, `fe_test.js` | Uji dan penjalannya |

## Memakai untuk app yang sudah ditambah rute

1. Salin `Kode.gs` app ke folder ini (timpa).
2. Jalankan `node run.js`. Uji inti (auth, peran, kunci) harus tetap lulus.
3. Tambahkan uji untuk rute baru di `tests.js`, mengikuti pola `call('rute', data, token, reqId)`.

## Batas uji ini

Mock tidak meniru kuota, waktu eksekusi 6 menit, atau perilaku sebenarnya `SpreadsheetApp`. Uji ini membuktikan **logika** (siapa boleh apa, rahasia tidak bocor, penguncian, idempotensi). Uji manual di app yang sudah di-deploy tetap wajib.
