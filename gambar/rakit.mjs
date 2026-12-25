// Mengubah gambar.mjs menjadi PNG dengan browser Edge bawaan Windows: node gambar/rakit.mjs
// Hasilnya gambar/*.png yang tembus pandang, dan kartu pratinjau f/*.png untuk tautan yang dibagikan.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import { fakta } from '../facts.js';
import { gambar } from './gambar.mjs';

const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].map(d => join(d, 'Microsoft/Edge/Application/msedge.exe')).find(existsSync);
const huruf = readFileSync(new URL('../font.woff2', import.meta.url)).toString('base64');
// Hurufnya disematkan: SVG yang digambar ke kanvas tidak bisa membaca huruf dari halaman.
const svg = (isi, w, h, bidang) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bidang}" width="${w}" height="${h}"><style>@font-face{font-family:H;src:url(data:font/woff2;base64,${huruf});font-weight:100 900}text{font-family:H;font-weight:850;letter-spacing:-.02em}</style>${isi}</svg>`;
/** Judulnya dipecah sendiri, karena SVG tidak membungkus teks. Lebar huruf ditaksir dari Inter Tight tebal. */
function kartu({ wilayah, judul, gambar: g }) {
  const warna = wilayah === 'Dunia' ? '#1746a2' : '#c4161c';
  let u = 78, baris;
  for (; ; u -= 2) {
    baris = [''];
    for (const k of judul.split(' ')) {
      const calon = baris.at(-1) ? `${baris.at(-1)} ${k}` : k;
      if (calon.length * u * .535 <= 570 || !baris.at(-1)) baris[baris.length - 1] = calon; else baris.push(k);
    }
    if (baris.length * u * 1.12 <= 400 && baris.every(b => b.length * u * .535 <= 570)) break;
  }
  const sobek = Array.from({ length: 61 }, (_, i) => `L${i * 20} ${88 + [9, 3, 6, 1, 5, 2, 10, 7, 13, 9, 11, 4, 7][i * 7 % 13]}`).join('');
  const atas = 358 - baris.length * u * 1.12 / 2 + u * .8;
  return `<rect width="1200" height="630" fill="#fff"/><path d="M0 0V88${sobek}V0Z" fill="${warna}"/><text x="60" y="58" font-size="36" fill="#fff">Selembar</text>`
    + baris.map((b, i) => `<text x="60" y="${(atas + i * u * 1.12).toFixed(1)}" font-size="${u}" fill="#14181f">${b.replaceAll('&', '&amp;')}</text>`).join('')
    + `<svg x="660" y="153" width="520" height="477" viewBox="0 0 360 330">${gambar[g]}</svg>`;
}
const berkas = [
  ...Object.entries(gambar).map(([n, s]) => [`gambar/${n}`, svg(s, 720, 660, '0 0 360 330'), 720, 660]),
  ...[...fakta, { wilayah: 'Indonesia', judul: 'Satu pengetahuan baru setiap hari.', gambar: 'gurita', nama: 'selembar' }].map(f => [`f/${f.nama ?? f.gambar}`, svg(kartu(f), 1200, 630, '0 0 1200 630'), 1200, 630]),
];
mkdirSync(new URL('../f/', import.meta.url), { recursive: true });
const halaman = `<!DOCTYPE html><meta charset="utf-8"><pre></pre><script>(async () => {
  for (const [nama, isi, W, H] of ${JSON.stringify(berkas).replaceAll('</', '<\\/')}) {
    const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(isi); try { await i.decode(); } catch { document.querySelector('pre').append(nama + ' SVG rusak\\n'); continue; }
    const k = document.createElement('canvas'); k.width = W; k.height = H;
    const x = k.getContext('2d'); x.drawImage(i, 0, 0);
    // Palet: warna tersering lebih dulu, sisanya (tepi yang dihaluskan) ikut warna terdekat.
    const titik = new Uint32Array(x.getImageData(0, 0, W, H).data.buffer), hitung = new Map(), ember = new Map(), palet = [];
    for (const w of titik) hitung.set(w, (hitung.get(w) ?? 0) + 1);
    const jarak = (a, b) => [0, 8, 16, 24].reduce((n, g) => n + ((a >>> g & 255) - (b >>> g & 255)) ** 2, 0);
    for (const [w] of [...hitung].sort((a, b) => b[1] - a[1])) {
      const e = w & 0xf8f8f8f8;
      if (!ember.has(e)) ember.set(e, palet.length < 256 ? palet.push(w) - 1 : palet.reduce((n, p, j) => jarak(w, p) < jarak(w, palet[n]) ? j : n, 0));
    }
    const isiBaris = new Uint8Array((W + 1) * H);
    titik.forEach((w, j) => { isiBaris[j + (j / W | 0) + 1] = ember.get(w & 0xf8f8f8f8); });
    const padat = new Uint8Array(await new Response(new Blob([isiBaris]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    document.querySelector('pre').append([nama, new Uint8Array(new Uint32Array(palet).buffer).toBase64(), padat.toBase64()].join(' ') + '\\n');
  }
  document.title = 'selesai';
})()</script>`;

const potong = (jenis, isi) => {
  const b = Buffer.concat([Buffer.alloc(4), Buffer.from(jenis), isi, Buffer.alloc(4)]);
  b.writeUInt32BE(isi.length, 0);
  b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
  return b;
};
const tempat = mkdtempSync(join(tmpdir(), 'selembar-gambar-'));
try {
  const alamat = join(tempat, 'gambar.html');
  writeFileSync(alamat, halaman);
  const hasil = execFileSync(edge, ['--headless=new', '--disable-gpu', `--user-data-dir=${join(tempat, 'edge')}`, '--virtual-time-budget=60000', '--dump-dom', pathToFileURL(alamat).href], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const rusak = [...hasil.matchAll(/([a-z0-9/-]+) SVG rusak/g)].map(m => m[1]);
  if (rusak.length) throw new Error(`SVG rusak: ${rusak.join(', ')}`);
  const baris = [...hasil.matchAll(/^(?:.*<pre>)?([a-z0-9/-]+) ([A-Za-z0-9+/=]+) ([A-Za-z0-9+/=]{500,})$/gm)];
  if (baris.length !== berkas.length) throw new Error(`Hanya ${baris.length} dari ${berkas.length} gambar jadi`);
  let total = 0;
  for (const [, nama, palet, data] of baris) {
    const rgba = Buffer.from(palet, 'base64'), warna = rgba.length / 4, kepala = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 3, 0, 0, 0]); // 8 bit, berpalet
    const [, , W, H] = berkas.find(b => b[0] === nama);
    kepala.writeUInt32BE(W, 0);
    kepala.writeUInt32BE(H, 4);
    const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), potong('IHDR', kepala), potong('PLTE', Buffer.from(Array.from({ length: warna * 3 }, (_, i) => rgba[(i / 3 | 0) * 4 + i % 3]))),
      potong('tRNS', Buffer.from(Array.from({ length: warna }, (_, i) => rgba[i * 4 + 3]))), potong('IDAT', Buffer.from(data, 'base64')), potong('IEND', Buffer.alloc(0))]);
    total += png.length;
    writeFileSync(new URL(`../${nama}.png`, import.meta.url), png);
  }
  console.log(`Jadi: ${baris.length} gambar, ${Math.round(total / 1024)} KB`);
} finally {
  rmSync(tempat, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
