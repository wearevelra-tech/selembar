// Merakit Selembar.apk tanpa Gradle: node android/rakit.mjs
// shortcut: hanya APK dan tanpa pustaka luar; pindah ke Gradle bila perlu AAB untuk Google Play.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fakta, indeks } from '../facts.js';

process.chdir(import.meta.dirname);
const alat = process.env.SELEMBAR_TOOLS ?? join(homedir(), 'selembar-tools');
const satu = d => join(alat, d, readdirSync(join(alat, d))[0]);
const jdk = join(satu('jdk'), 'bin'), bt = satu('build-tools'), androidJar = join(satu('platform'), 'android.jar');
const jalan = (exe, ...a) => execFileSync(exe, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const java = (...a) => jalan(join(jdk, 'java'), ...a);

rmSync('build', { recursive: true, force: true });
for (const d of ['assets', 'gen', 'uji', 'classes', 'dex']) mkdirSync(`build/${d}`, { recursive: true });

// Uji dulu: aturan jam, dan fakta di aplikasi harus sama dengan di situs.
jalan(join(jdk, 'javac'), '-d', 'build/uji', 'src/Jadwal.java', 'UjiJadwal.java');
for (const jumlah of [fakta.length, fakta.length + 15]) {
  const hasil = java('-ea', '-cp', 'build/uji', 'io.github.wearevelra_tech.selembar.UjiJadwal', String(jumlah)).trim().split(/\s+/);
  hasil.forEach((n, i) => {
    if (+n !== indeks(new Date(2026, 11, 25 + i), jumlah)) throw new Error(`${jumlah} fakta, hari ke-${i}: aplikasi dan situs berbeda`);
  });
  console.log(`Uji lulus: ${hasil.length} hari sama dengan situs untuk ${jumlah} fakta`);
}

writeFileSync('build/assets/fakta.json', JSON.stringify(fakta));
// Tanpa folder: aapt2 di Windows menulis assets/gambar\\x.png, yang tidak ditemukan Android.
for (const f of fakta) copyFileSync(`../gambar/${f.gambar}.png`, `build/assets/${f.gambar}.png`);
jalan(join(bt, 'aapt2'), 'compile', '--dir', 'res', '-o', 'build/res.zip');
jalan(join(bt, 'aapt2'), 'link', '-I', androidJar, '--manifest', 'AndroidManifest.xml', '-A', 'build/assets',
  '--java', 'build/gen', '-o', 'build/mentah.apk', 'build/res.zip');
const paket = 'build/gen/io/github/wearevelra_tech/selembar/R.java';
jalan(join(jdk, 'javac'), '--release', '11', '-Xlint:all,-options,-deprecation', '-cp', androidJar, '-d', 'build/classes',
  paket, ...readdirSync('src').map(f => `src/${f}`));
const kelas = readdirSync('build/classes', { recursive: true }).filter(f => f.endsWith('.class')).map(f => join('build/classes', f));
java('-cp', join(bt, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', androidJar, '--output', 'build/dex', ...kelas);
jalan(join(jdk, 'jar'), 'ufM', 'build/mentah.apk', '-C', 'build/dex', 'classes.dex');
jalan(join(bt, 'zipalign'), '-f', '-P', '16', '4', 'build/mentah.apk', 'build/rata.apk');

// Kunci di luar repo. Tanpa kunci yang sama, pembaruan aplikasi ditolak HP: cadangkan foldernya.
const kunci = join(alat, 'kunci'), ks = join(kunci, 'selembar.p12'), sandi = join(kunci, 'sandi.txt');
if (!existsSync(ks)) {
  mkdirSync(kunci, { recursive: true });
  writeFileSync(sandi, randomBytes(24).toString('hex'), { mode: 0o600 });
  jalan(join(jdk, 'keytool'), '-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-storepass:file', sandi,
    '-alias', 'selembar', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10950', '-dname', 'CN=Selembar');
}
const penanda = join(bt, 'lib/apksigner.jar');
java('-jar', penanda, 'sign', '--ks', ks, '--ks-pass', `file:${sandi}`, '--out', 'build/Selembar.apk', 'build/rata.apk');
java('-jar', penanda, 'verify', '--min-sdk-version', '26', 'build/Selembar.apk');
console.log(`Jadi: android/build/Selembar.apk (${Math.round(readFileSync('build/Selembar.apk').length / 1024)} KB)`);
