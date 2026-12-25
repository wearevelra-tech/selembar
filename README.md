# Selembar

Satu pengetahuan umum Indonesia atau dunia setiap hari, lengkap dengan gambar dan sumbernya.

**Buka: https://wearevelra-tech.github.io/selembar/**

Gratis, tanpa akun, tanpa iklan, dan tanpa pelacak. Tersedia sebagai situs, aplikasi Android, aplikasi Windows, dan widget iPhone. Lihat [aturan dan privasinya](https://wearevelra-tech.github.io/selembar/aturan.html).

## Isi folder

| Bagian | Isi |
|---|---|
| `facts.js` | Daftar fakta. Fakta baru selalu ditambahkan di akhir. |
| `gambar/` | Gambar penjelas tiap fakta, dan pembuatnya. |
| `index.html`, `arsip.html`, `sw.js` | Situsnya. |
| `f/`, `fakta.json`, `selembar.ics` | Dibuat otomatis: halaman bagikan, data untuk aplikasi, dan kalender. |
| `android/`, `windows/`, `iphone/` | Kode aplikasinya. |

## Menambah fakta

1. Tambahkan fakta di akhir `facts.js`, dengan halaman sumber yang benar-benar memuat klaimnya.
2. Tambahkan gambarnya di `gambar/gambar.mjs`.
3. Jalankan ini di Windows, dengan Node.js 24 atau lebih baru:

```
node gambar/rakit.mjs
node rakit.mjs
node facts.test.mjs
```

Aplikasi yang sudah terpasang mengambil fakta dan gambar barunya sendiri dari situs, sekitar sekali sehari.

## Melaporkan kesalahan

Fakta yang keliru atau aplikasi yang bermasalah bisa dilaporkan di [Issues](https://github.com/wearevelra-tech/selembar/issues).
