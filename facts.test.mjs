// Jalankan sebelum terbit: node facts.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakta, faktaUntuk, indeks } from './facts.js';

process.env.TZ = 'Asia/Jakarta';
const hari = (n, jam = 12, menit = 0) => faktaUntuk(new Date(2026, 11, 25 + n, jam, menit));

assert.equal(hari(0, 0, 0), hari(0, 23, 59), 'fakta tetap sama sepanjang hari');
assert.notEqual(hari(0, 23, 59), hari(1, 0, 0), 'fakta berganti tepat tengah malam');
assert.equal(new Set(fakta.map((_, n) => hari(n + 8))).size, fakta.length, 'sejak 2 Januari 2027 tidak ada yang berulang sebelum daftar habis');

for (let jumlah = 60; jumlah <= 400; jumlah++) {
  for (let n = 0; n < jumlah; n++) assert.equal(indeks(new Date(2027, 0, 2 + n), jumlah), n, `${jumlah} fakta: fakta ${n} tetap di tanggalnya`);
}
for (const jumlah of [60, 75, 400]) assert.equal(indeks(new Date(2026, 11, 25), jumlah), 52, 'hari sebelum tanggal mulai tidak ikut bergeser');
// Tiga tanggal ini tampil di video iklan.
for (const [tanggal, kata] of [[3, 'Gurita'], [12, 'Pontianak'], [27, 'Wombat']]) assert.match(faktaUntuk(new Date(2027, 0, tanggal)).judul, new RegExp(kata));

fakta.forEach((f, n) => {
  assert.ok(f.judul && f.isi, `fakta ${n} lengkap`);
  assert.ok(['Indonesia', 'Dunia'].includes(f.wilayah), `wilayah fakta ${n}`);
  assert.equal(f.wilayah, n % 2 ? 'Dunia' : 'Indonesia', `fakta ${n} selang-seling`);
  assert.equal(new URL(f.sumber).protocol, 'https:', `sumber fakta ${n}`);
  // Panjang terbesar yang sudah terbukti muat di semua widget. Fakta baru langsung tampil di aplikasi terpasang.
  assert.ok(f.judul.length <= 88 && f.isi.length <= 135, `fakta ${n} terlalu panjang`);
  assert.ok(f.judul.split(' ').every(k => k.length <= 14), `kata di judul fakta ${n} terlalu panjang`);
});
// Aplikasi memakai namanya sebagai nama berkas, jadi hurufnya dibatasi.
for (const f of fakta) {
  assert.match(f.gambar, /^[a-z0-9-]+$/, f.judul);
  assert.equal(readFileSync(new URL(`gambar/${f.gambar}.png`, import.meta.url)).toString('latin1', 1, 4), 'PNG', f.judul);
}
assert.equal(new Set(fakta.map(f => f.gambar)).size, fakta.length, 'gambar unik');
assert.equal(new Set(fakta.map(f => f.judul)).size, fakta.length, 'judul unik');

// Hasil rakit.mjs harus sesuai dengan daftarnya.
const baca = nama => readFileSync(new URL(nama, import.meta.url), 'utf8'), ulangi = 'jalankan node rakit.mjs';
assert.equal(baca('fakta.json'), JSON.stringify(fakta), ulangi);
const kalender = baca('selembar.ics').replaceAll('\r\n ', '');
assert.ok(baca('selembar.ics').split('\r\n').every(b => Buffer.byteLength(b) <= 75), 'baris kalender paling panjang 75 byte');
for (let n = -8; n < fakta.length; n++) {
  const t = new Date(2027, 0, 2 + n), f = faktaUntuk(t), hari = [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(a => String(a).padStart(2, '0')).join('');
  assert.ok(kalender.includes(`DTSTART:${hari}T070000\r\nDTEND:${hari}T071500\r\nSUMMARY:${f.judul.replace(/[\\;,]/g, '\\$&')}\r\n`), `kalender ${hari}, ${ulangi}`);
}
for (const f of fakta) {
  assert.ok(baca(`f/${f.gambar}.html`).includes(`f/${f.gambar}.png`), ulangi);
  assert.equal(readFileSync(new URL(`f/${f.gambar}.png`, import.meta.url)).toString('latin1', 1, 4), 'PNG', 'jalankan node gambar/rakit.mjs');
}
console.log(`Lulus: ${fakta.length} fakta`);
