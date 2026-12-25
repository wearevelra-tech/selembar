// Merakit Selembar.exe dengan kompilator bawaan Windows: node windows/rakit.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fakta, indeks } from '../facts.js';

process.chdir(import.meta.dirname);
const win = process.env.SystemRoot, net = join(win, 'Microsoft.NET/Framework64/v4.0.30319');
const csc = (...a) => execFileSync(join(net, 'csc.exe'), ['/nologo', '/warnaserror', '/optimize', ...a], { stdio: 'inherit' });

rmSync('build', { recursive: true, force: true });
mkdirSync('build');

// Uji dulu: aturan jam, dan fakta di aplikasi harus sama dengan di situs.
const json = `/reference:${join(net, 'System.Web.Extensions.dll')}`;
csc('/out:build\\UjiJadwal.exe', json, 'src\\Jadwal.cs', 'src\\Daftar.cs', 'UjiJadwal.cs');
for (const jumlah of [fakta.length, fakta.length + 15]) {
  const hasil = execFileSync('build\\UjiJadwal.exe', [String(jumlah)], { encoding: 'utf8' }).trim().split(/\s+/);
  hasil.forEach((n, i) => {
    if (+n !== indeks(new Date(2026, 11, 25 + i), jumlah)) throw new Error(`${jumlah} fakta, hari ke-${i}: aplikasi dan situs berbeda`);
  });
  console.log(`Uji lulus: ${hasil.length} hari sama dengan situs untuk ${jumlah} fakta`);
}

writeFileSync('build/fakta.json', JSON.stringify(fakta));

// Berkas .ico boleh berisi satu PNG apa adanya, setelah kepala 22 byte.
const png = readFileSync('../icons/192.png'), kepala = Buffer.alloc(22);
kepala.set([0, 0, 1, 0, 1, 0, 192, 192, 0, 0, 1, 0, 32, 0]);
kepala.writeUInt32LE(png.length, 14);
kepala.writeUInt32LE(22, 18);
writeFileSync('build/ikon.ico', Buffer.concat([kepala, png]));

const pustaka = [
  ...['PresentationFramework', 'PresentationCore', 'WindowsBase'].map(n => join(net, 'WPF', `${n}.dll`)),
  ...['System.Xaml', 'System.Runtime', 'System.Runtime.WindowsRuntime', 'System.Runtime.InteropServices.WindowsRuntime'].map(n => join(net, `${n}.dll`)),
  ...['Foundation', 'UI', 'Data', 'Storage', 'System'].map(n => join(win, 'System32/WinMetadata', `Windows.${n}.winmd`)),
];
csc('/target:winexe', '/out:build\\Selembar.exe', '/win32icon:build\\ikon.ico', '/win32manifest:Selembar.manifest',
  json, '/resource:build\\fakta.json,fakta.json', '/resource:src\\Widget.xaml,Widget.xaml', '/resource:src\\LayarKunci.xaml,LayarKunci.xaml', '/resource:..\\icons\\192.png,ikon.png',
  ...fakta.map(f => `/resource:..\\gambar\\${f.gambar}.png,${f.gambar}.png`),
  ...pustaka.map(p => `/reference:${p}`), ...readdirSync('src').filter(f => f.endsWith('.cs')).map(f => `src\\${f}`));
console.log(`Jadi: windows/build/Selembar.exe (${Math.round(readFileSync('build/Selembar.exe').length / 1024)} KB)`);
