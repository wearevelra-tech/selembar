// Setelah fakta atau gambarnya berubah: node gambar/rakit.mjs, lalu node rakit.mjs
// Menulis fakta.json untuk aplikasi, halaman bagikan f/*.html, dan kalender langganan selembar.ics.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fakta } from './facts.js';

const SITUS = 'https://wearevelra-tech.github.io/selembar/';
const tulis = (nama, isi) => writeFileSync(new URL(nama, import.meta.url), isi);
const aman = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);

tulis('fakta.json', JSON.stringify(fakta));

/** Halaman yang dibuka penerima tautan. Isinya sudah tertulis di HTML, karena WhatsApp tidak menjalankan JavaScript saat membuat pratinjau. */
const halaman = f => `<!DOCTYPE html>
<html lang="id" data-wilayah="${f.wilayah}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${aman(f.judul)} | Selembar</title>
<meta name="description" content="${aman(f.isi)}">
<meta name="theme-color" content="${f.wilayah === 'Dunia' ? '#1746a2' : '#c4161c'}">
<meta property="og:site_name" content="Selembar">
<meta property="og:locale" content="id_ID">
<meta property="og:type" content="article">
<meta property="og:title" content="${aman(f.judul)}">
<meta property="og:description" content="${aman(f.isi)}">
<meta property="og:url" content="${SITUS}f/${f.gambar}.html">
<meta property="og:image" content="${SITUS}f/${f.gambar}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITUS}f/${f.gambar}.html">
<script src="../tema.js"></script>
<link rel="icon" href="../icons/192.png">
<link rel="stylesheet" href="../halaman.css">
</head>
<body>
<header><a href="../">Selembar</a></header>
<main>
<h1>${aman(f.judul)}</h1>
<p>${aman(f.isi)}</p>
<p><a href="${aman(f.sumber)}">Sumber: ${new URL(f.sumber).hostname.replace(/^www\./, '')}</a></p>
<img class="gambar" src="../gambar/${f.gambar}.png" alt="" width="720" height="660">
<p><a class="tombol" href="../">Buka fakta hari ini</a></p>
<p>Selembar: satu pengetahuan umum setiap hari, gratis dan tanpa iklan.</p>
</main>
</body>
</html>
`;
mkdirSync(new URL('f/', import.meta.url), { recursive: true });
for (const f of fakta) tulis(`f/${f.gambar}.html`, halaman(f));

/** Baris iCalendar paling panjang 75 byte, dilipat tanpa membelah huruf. */
function lipat(baris) {
  let hasil = '', panjang = 0;
  for (const h of baris) {
    const n = Buffer.byteLength(h);
    if (panjang + n > 74) { hasil += '\r\n '; panjang = 1; }
    hasil += h;
    panjang += n;
  }
  return hasil;
}
const kal = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
const tanggal = n => new Date(Date.UTC(2027, 0, 2 + n)).toISOString().slice(0, 10).replaceAll('-', '');
// Jamnya tanpa zona waktu: pukul 07.00 di mana pun pemakainya berada.
const acara = (f, n) => ['BEGIN:VEVENT', `UID:${tanggal(n)}@selembar`, 'DTSTAMP:20261226T000000Z', `DTSTART:${tanggal(n)}T070000`, `DTEND:${tanggal(n)}T071500`,
  `SUMMARY:${kal(f.judul)}`, `DESCRIPTION:${kal(`${f.isi}\n\n${SITUS}f/${f.gambar}.html`)}`, `URL:${SITUS}f/${f.gambar}.html`, 'TRANSP:TRANSPARENT',
  'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${kal(f.judul)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
// Sebelum 2 Januari 2027 yang tampil adalah delapan fakta terakhir dari 60 fakta pertama.
const lembar = [...fakta.slice(52, 60).map((f, i) => acara(f, i - 8)), ...fakta.map(acara)];
tulis('selembar.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Selembar//Fakta harian//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Selembar', 'X-WR-CALDESC:Satu pengetahuan umum setiap hari',
  'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D', ...lembar.flat(), 'END:VCALENDAR'].map(lipat).join('\r\n') + '\r\n');

console.log(`Jadi: fakta.json, ${fakta.length} halaman bagikan, dan kalender sampai ${tanggal(fakta.length - 1)}`);
