// Selembar untuk iPhone dan iPad, dijalankan di aplikasi gratis Scriptable.
// Ubah dua baris ini kalau perlu, lalu jalankan skripnya sekali.
const JAM = 7;           // jam notifikasi, 0 sampai 23
const NOTIFIKASI = true; // ganti menjadi false untuk mematikannya

const bawaan = __FAKTA__;
const SITUS = 'https://wearevelra-tech.github.io/selembar/';
const TINTA = new Color('#14181f');
const kini = new Date();
const hariKe = n => new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() + n);

let fakta = bawaan, berubah = false;

/** Daftar yang lebih pendek menggeser tanggal semua fakta, jadi daftarnya hanya boleh bertambah. */
function periksa(teks) {
  const d = JSON.parse(teks);
  const baik = d.length >= bawaan.length && d.every(f => f.judul && f.isi && ['Indonesia', 'Dunia'].includes(f.wilayah) && f.sumber.startsWith('https://') && /^[a-z0-9-]+$/.test(f.gambar));
  if (!baik) throw new Error('daftar fakta rusak');
  return d;
}

/** Daftar terbaru dari situs. Tanpa internet: yang terakhir tersimpan, atau daftar bawaan di atas. */
async function muatFakta() {
  const fm = FileManager.local(), berkas = fm.joinPath(fm.libraryDirectory(), 'selembar.json');
  let lama = '';
  try {
    lama = fm.readString(berkas);
    fakta = periksa(lama);
  } catch {} // belum pernah tersimpan
  try {
    const r = new Request(SITUS + 'fakta.json');
    r.timeoutInterval = 10;
    const teks = await r.loadString();
    if (teks === lama) return;
    fakta = periksa(teks);
    fm.writeString(berkas, teks);
    berubah = true;
  } catch (e) {
    console.log(e);
  }
}

/** Gambarnya diunduh sekali, lalu dibaca dari simpanan. Null kalau belum ada dan sedang tanpa internet. */
async function muatGambar(f) {
  const fm = FileManager.local(), berkas = fm.joinPath(fm.libraryDirectory(), `selembar-${f.gambar}.png`);
  try {
    if (fm.fileExists(berkas)) return fm.readImage(berkas);
    const r = new Request(`${SITUS}gambar/${f.gambar}.png`);
    r.timeoutInterval = 10;
    const g = await r.loadImage();
    fm.writeImage(berkas, g);
    return g;
  } catch (e) {
    console.log(e);
    return null;
  }
}

// Sama dengan facts.js, jadi widget dan situs menampilkan fakta yang sama.
const faktaUntuk = t => {
  const hari = (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(2027, 0, 2)) / 864e5, n = hari < 0 ? 60 : fakta.length;
  return fakta[(hari % n + n) % n];
};
const tulis = pola => kini.toLocaleDateString('id-ID', pola);

/** Huruf terbesar yang muat, tanpa membelah kata terpanjang. Lebar huruf ditaksir, karena Scriptable tidak bisa mengukurnya. */
function pas(teks, maks, lebar, tinggi) {
  const kata = teks.split(' ');
  for (let ukuran = maks; ; ukuran--) {
    const muat = Math.floor(lebar / (ukuran * .6));
    let baris = 1, isi = 0;
    for (const k of kata) {
      if (isi && isi + 1 + k.length > muat) { baris++; isi = 0; }
      isi += (isi ? 1 : 0) + k.length;
    }
    if (ukuran <= 10 || (Math.max(...kata.map(k => k.length)) <= muat && baris * ukuran * 1.2 <= tinggi)) return ukuran;
  }
}

/** Kertas putih dengan sisa lembar kemarin yang tersobek di tepi atasnya. */
function kertas(lebar, tinggi, warna) {
  const d = new DrawContext();
  d.size = new Size(lebar * 2, tinggi * 2);
  d.opaque = true;
  d.setFillColor(Color.white());
  d.fillRect(new Rect(0, 0, lebar * 2, tinggi * 2));
  const sobek = [6, 3, 4, 1, 3, 2, 6, 5, 9, 7, 8, 4, 5, 2, 4, 3, 7, 6, 10, 7, 5, 6, 2, 4, 3, 5, 8, 6];
  const p = new Path(), jumlah = Math.round(lebar / 9);
  p.move(new Point(0, 0));
  for (let i = 0; i <= jumlah; i++) p.addLine(new Point(i * lebar * 2 / jumlah, 24 + sobek[i % sobek.length]));
  p.addLine(new Point(lebar * 2, 0));
  p.closeSubpath();
  d.addPath(p);
  d.setFillColor(warna);
  d.fillPath();
  return d.getImage();
}

function teks(wadah, isi, huruf, warna = TINTA) {
  const t = wadah.addText(isi);
  t.font = huruf;
  t.textColor = warna;
  t.minimumScaleFactor = .7;
  return t;
}

/** Gambarnya 360 x 330 dan berdiri di tepi bawah widget. */
function taruh(wadah, gambar, lebar) {
  const g = wadah.addImage(gambar);
  g.imageSize = new Size(lebar, Math.round(lebar * 11 / 12));
  return g;
}

function widgetLayarUtama(f, ukuran, gambar) {
  // Ukuran terkecil di iPhone dengan iOS 17; di HP yang lebih besar isinya hanya lebih lega.
  const [lebar, tinggi] = { small: [148, 148], medium: [321, 148], extraLarge: [540, 260] }[ukuran] ?? [321, 324];
  const warna = new Color(f.wilayah === 'Dunia' ? '#1746a2' : '#c4161c');
  const w = new ListWidget();
  w.backgroundImage = kertas(lebar, tinggi, warna);
  const kecil = ukuran === 'small', samping = ukuran === 'medium' || ukuran === 'extraLarge';
  w.setPadding(24, 14, !gambar || kecil ? 12 : 0, 14);

  // Widget melebar: teks di kiri, gambar di kanan. Yang tinggi: gambar di bawah teks.
  let kolom = w, lebarTeks = lebar - 28;
  if (samping) {
    const lebarGambar = gambar ? (ukuran === 'medium' ? 122 : 236) : 0, baris = w.addStack();
    baris.bottomAlignContent();
    kolom = baris.addStack();
    kolom.layoutVertically();
    lebarTeks -= lebarGambar + 8;
    kolom.size = new Size(lebarTeks, tinggi - 28);
    baris.addSpacer();
    if (gambar) taruh(baris, gambar, lebarGambar);
  }

  if (ukuran === 'medium') {
    const atas = kolom.addStack();
    atas.centerAlignContent();
    teks(atas, tulis({ day: 'numeric' }), Font.blackSystemFont(32), warna).lineLimit = 1;
    atas.addSpacer(7);
    teks(atas, tulis({ weekday: 'long' }), Font.semiboldSystemFont(12)).lineLimit = 1;
    kolom.addSpacer(3);
    teks(kolom, f.judul, Font.blackSystemFont(pas(f.judul, 20, lebarTeks, tinggi - 78)));
    kolom.addSpacer();
    return w;
  }

  const atas = kolom.addStack();
  atas.centerAlignContent();
  teks(atas, tulis({ day: 'numeric' }), Font.blackSystemFont(kecil ? 30 : 50), warna).lineLimit = 1;
  atas.addSpacer(kecil ? 6 : 10);
  if (kecil && gambar) {
    atas.addSpacer();
    taruh(atas, gambar, 48); // menggantikan nama hari
  } else {
    const kanan = atas.addStack();
    kanan.layoutVertically();
    const huruf = Font.semiboldSystemFont(kecil ? 10 : 13);
    teks(kanan, tulis({ weekday: 'long' }), huruf).lineLimit = 1;
    teks(kanan, tulis(kecil ? { month: 'short' } : { month: 'long', year: 'numeric' }), huruf).lineLimit = 1;
  }
  kolom.addSpacer(kecil ? 4 : null);
  // Yang tersisa untuk judul setelah tanggal, isi, sumber, dan gambar.
  const ruang = tinggi - (kecil ? (gambar ? 86 : 78) : samping ? 190 : gambar ? 270 : 214);
  teks(kolom, f.judul, Font.blackSystemFont(pas(f.judul, kecil ? 17 : 27, lebarTeks, ruang)));
  kolom.addSpacer();
  if (!kecil) {
    teks(kolom, f.isi, Font.mediumSystemFont(gambar ? 13 : 14));
    kolom.addSpacer(gambar ? 3 : 6);
    teks(kolom, `Sumber: ${f.sumber.split('/')[2]}`, Font.regularSystemFont(11)).lineLimit = 1;
    if (samping) kolom.addSpacer(12);
  }
  if (gambar && !kecil && !samping) {
    const bawah = w.addStack();
    bawah.addSpacer();
    taruh(bawah, gambar, 128);
    bawah.addSpacer();
  }
  return w;
}

function widgetLayarKunci(f, ukuran) {
  const w = new ListWidget();
  if (ukuran === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    for (const [isi, huruf] of [[tulis({ day: 'numeric' }), Font.blackSystemFont(24)], [tulis({ weekday: 'short' }), Font.semiboldSystemFont(10)]]) {
      const t = w.addText(isi);
      t.font = huruf;
      t.centerAlignText();
    }
    return w;
  }
  const t = w.addText(f.judul);
  if (ukuran === 'accessoryRectangular') {
    t.font = Font.semiboldSystemFont(pas(f.judul, 16, 150, 62));
    t.minimumScaleFactor = .7;
  }
  return w;
}

/** iOS menyimpan paling banyak 64 jadwal per aplikasi, jadi dipasang 30 hari dan ditambah lagi setiap widget menyegarkan diri. */
async function jadwalkan() {
  let ada = (await Notification.allPending()).map(n => n.identifier).filter(i => i.startsWith('selembar-'));
  if (config.runsInApp || !NOTIFIKASI || berubah) {
    await Notification.removePending(ada);
    ada = [];
  }
  for (let i = 0; NOTIFIKASI && i < 30; i++) {
    const t = hariKe(i), id = `selembar-${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`;
    t.setHours(JAM);
    if (t <= kini || ada.includes(id)) continue;
    const f = faktaUntuk(t), n = new Notification();
    n.identifier = id;
    n.threadIdentifier = 'selembar';
    n.title = f.judul;
    n.body = f.isi;
    n.sound = 'default';
    n.openURL = f.sumber;
    n.setTriggerDate(t);
    await n.schedule();
  }
}

await muatFakta();
const ukuran = config.widgetFamily ?? 'large';
const kunci = ukuran.startsWith('accessory');
const widget = (kunci ? widgetLayarKunci : widgetLayarUtama)(faktaUntuk(kini), ukuran, kunci ? null : await muatGambar(faktaUntuk(kini)));
widget.url = SITUS;
widget.refreshAfterDate = hariKe(1);

try {
  await jadwalkan();
} catch (e) {
  console.error(e); // notifikasi ditolak: widget tetap tampil
}
if (!kunci) await muatGambar(faktaUntuk(hariKe(1))); // supaya besok pagi sudah ada, juga tanpa internet
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
