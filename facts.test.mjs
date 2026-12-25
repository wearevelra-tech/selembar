// Jalankan setiap kali daftarnya berubah: node facts.test.mjs
// Kalau lulus, fakta.json ditulis ulang. Aplikasi yang sudah terpasang mengambil berkas itu dari situs.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fakta, faktaUntuk, indeks } from './facts.js';

process.env.TZ = 'Asia/Jakarta';
const hari = (n, jam = 12, menit = 0) => faktaUntuk(new Date(2026, 11, 25 + n, jam, menit));

assert.equal(hari(0, 0, 0), hari(0, 23, 59), 'fakta tetap sama sepanjang hari');
assert.notEqual(hari(0, 23, 59), hari(1, 0, 0), 'fakta berganti tepat tengah malam');
assert.equal(new Set(fakta.map((_, n) => hari(n))).size, fakta.length, 'tidak ada yang berulang sebelum daftar habis');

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
writeFileSync(new URL('fakta.json', import.meta.url), JSON.stringify(fakta));
console.log(`Lulus: ${fakta.length} fakta. fakta.json ditulis.`);
