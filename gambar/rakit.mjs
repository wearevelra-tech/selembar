// Mengubah gambar.mjs menjadi PNG tembus pandang dengan browser Edge bawaan Windows: node gambar/rakit.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import { gambar } from './gambar.mjs';

const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].map(d => join(d, 'Microsoft/Edge/Application/msedge.exe')).find(existsSync);
const huruf = readFileSync(new URL('../font.woff2', import.meta.url)).toString('base64');
// Hurufnya disematkan: SVG yang digambar ke kanvas tidak bisa membaca huruf dari halaman.
const svg = isi => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 330" width="720" height="660"><style>@font-face{font-family:H;src:url(data:font/woff2;base64,${huruf});font-weight:100 900}text{font-family:H;font-weight:850;letter-spacing:-.02em}</style>${isi}</svg>`;
const halaman = `<!DOCTYPE html><meta charset="utf-8"><pre></pre><script>(async () => {
  for (const [nama, isi] of Object.entries(${JSON.stringify(Object.fromEntries(Object.entries(gambar).map(([n, s]) => [n, svg(s)]))).replaceAll('</', '<\\/')})) {
    const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(isi); try { await i.decode(); } catch { document.querySelector('pre').append(nama + ' SVG rusak\\n'); continue; }
    const k = document.createElement('canvas'); k.width = 720; k.height = 660;
    const x = k.getContext('2d'); x.drawImage(i, 0, 0);
    // Palet: warna tersering lebih dulu, sisanya (tepi yang dihaluskan) ikut warna terdekat.
    const titik = new Uint32Array(x.getImageData(0, 0, 720, 660).data.buffer), hitung = new Map(), ember = new Map(), palet = [];
    for (const w of titik) hitung.set(w, (hitung.get(w) ?? 0) + 1);
    const jarak = (a, b) => [0, 8, 16, 24].reduce((n, g) => n + ((a >>> g & 255) - (b >>> g & 255)) ** 2, 0);
    for (const [w] of [...hitung].sort((a, b) => b[1] - a[1])) {
      const e = w & 0xf8f8f8f8;
      if (!ember.has(e)) ember.set(e, palet.length < 256 ? palet.push(w) - 1 : palet.reduce((n, p, j) => jarak(w, p) < jarak(w, palet[n]) ? j : n, 0));
    }
    const isiBaris = new Uint8Array(721 * 660);
    titik.forEach((w, j) => { isiBaris[j + (j / 720 | 0) + 1] = ember.get(w & 0xf8f8f8f8); });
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
  const berkas = join(tempat, 'gambar.html');
  writeFileSync(berkas, halaman);
  const hasil = execFileSync(edge, ['--headless=new', '--disable-gpu', `--user-data-dir=${join(tempat, 'edge')}`, '--virtual-time-budget=60000', '--dump-dom', pathToFileURL(berkas).href], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const rusak = [...hasil.matchAll(/([a-z0-9-]+) SVG rusak/g)].map(m => m[1]);
  if (rusak.length) throw new Error(`SVG rusak: ${rusak.join(', ')}`);
  const baris = [...hasil.matchAll(/^(?:.*<pre>)?([a-z0-9-]+) ([A-Za-z0-9+/=]+) ([A-Za-z0-9+/=]{500,})$/gm)];
  if (baris.length !== Object.keys(gambar).length) throw new Error(`Hanya ${baris.length} dari ${Object.keys(gambar).length} gambar jadi`);
  let total = 0;
  for (const [, nama, palet, data] of baris) {
    const rgba = Buffer.from(palet, 'base64'), warna = rgba.length / 4, kepala = Buffer.from([0, 0, 2, 208, 0, 0, 2, 148, 8, 3, 0, 0, 0]); // 720 x 660, 8 bit, berpalet
    const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), potong('IHDR', kepala), potong('PLTE', Buffer.from(Array.from({ length: warna * 3 }, (_, i) => rgba[(i / 3 | 0) * 4 + i % 3]))),
      potong('tRNS', Buffer.from(Array.from({ length: warna }, (_, i) => rgba[i * 4 + 3]))), potong('IDAT', Buffer.from(data, 'base64')), potong('IEND', Buffer.alloc(0))]);
    total += png.length;
    writeFileSync(new URL(`${nama}.png`, import.meta.url), png);
  }
  console.log(`Jadi: ${baris.length} gambar, ${Math.round(total / 1024)} KB`);
} finally {
  rmSync(tempat, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
