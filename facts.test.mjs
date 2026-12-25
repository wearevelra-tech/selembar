// Jalankan: node facts.test.mjs
import assert from 'node:assert/strict';
import { fakta, faktaUntuk } from './facts.js';

process.env.TZ = 'Asia/Jakarta';
const hari = (n, jam = 12, menit = 0) => faktaUntuk(new Date(2026, 11, 25 + n, jam, menit));

assert.equal(hari(0, 0, 0), hari(0, 23, 59), 'fakta tetap sama sepanjang hari');
assert.notEqual(hari(0, 23, 59), hari(1, 0, 0), 'fakta berganti tepat tengah malam');
assert.equal(new Set(fakta.map((_, n) => hari(n))).size, fakta.length, 'tidak ada yang berulang sebelum daftar habis');

fakta.forEach((f, n) => {
  assert.ok(f.judul && f.isi, `fakta ${n} lengkap`);
  assert.ok(['Indonesia', 'Dunia'].includes(f.wilayah), `wilayah fakta ${n}`);
  assert.equal(f.wilayah, n % 2 ? 'Dunia' : 'Indonesia', `fakta ${n} selang-seling`);
  assert.equal(new URL(f.sumber).protocol, 'https:', `sumber fakta ${n}`);
});
assert.equal(new Set(fakta.map(f => f.judul)).size, fakta.length, 'judul unik');
console.log(`Lulus: ${fakta.length} fakta`);
