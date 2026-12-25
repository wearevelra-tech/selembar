// Selembar untuk iPhone dan iPad, dijalankan di aplikasi gratis Scriptable.
// Ubah dua baris ini kalau perlu, lalu jalankan skripnya sekali.
const JAM = 7;           // jam notifikasi, 0 sampai 23
const NOTIFIKASI = true; // ganti menjadi false untuk mematikannya

const fakta = __FAKTA__;
const SITUS = 'https://wearevelra-tech.github.io/selembar/';
const TINTA = new Color('#14181f');
const kini = new Date();
const hariKe = n => new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() + n);

// Sama dengan facts.js, jadi widget dan situs menampilkan fakta yang sama.
const faktaUntuk = t => fakta[Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5 % fakta.length];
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

function widgetLayarUtama(f, ukuran) {
  // Ukuran terkecil di iPhone dengan iOS 17; di HP yang lebih besar isinya hanya lebih lega.
  const [lebar, tinggi] = { small: [148, 148], medium: [321, 148], extraLarge: [540, 260] }[ukuran] ?? [321, 324];
  const warna = new Color(f.wilayah === 'Dunia' ? '#1746a2' : '#c4161c');
  const w = new ListWidget();
  w.backgroundImage = kertas(lebar, tinggi, warna);
  w.setPadding(24, 14, 12, 14);

  if (ukuran === 'medium') {
    const baris = w.addStack();
    baris.centerAlignContent();
    const kiri = baris.addStack();
    kiri.layoutVertically();
    kiri.size = new Size(66, 0);
    teks(kiri, tulis({ day: 'numeric' }), Font.blackSystemFont(46), warna).lineLimit = 1;
    teks(kiri, tulis({ weekday: 'long' }), Font.semiboldSystemFont(12)).lineLimit = 1;
    baris.addSpacer(10);
    teks(baris, f.judul, Font.blackSystemFont(pas(f.judul, 22, lebar - 104, tinggi - 40)));
    return w;
  }

  const kecil = ukuran === 'small';
  const atas = w.addStack();
  atas.centerAlignContent();
  teks(atas, tulis({ day: 'numeric' }), Font.blackSystemFont(kecil ? 30 : 50), warna).lineLimit = 1;
  atas.addSpacer(kecil ? 6 : 10);
  const kanan = atas.addStack();
  kanan.layoutVertically();
  const huruf = Font.semiboldSystemFont(kecil ? 10 : 13);
  teks(kanan, tulis({ weekday: 'long' }), huruf).lineLimit = 1;
  teks(kanan, tulis(kecil ? { month: 'short' } : { month: 'long', year: 'numeric' }), huruf).lineLimit = 1;
  w.addSpacer(kecil ? 4 : null);
  const ruang = kecil ? tinggi - 78 : tinggi - (ukuran === 'extraLarge' ? 158 : 214);
  teks(w, f.judul, Font.blackSystemFont(pas(f.judul, kecil ? 17 : 27, lebar - 28, ruang)));
  w.addSpacer();
  if (!kecil) {
    teks(w, f.isi, Font.mediumSystemFont(14));
    w.addSpacer(6);
    teks(w, `Sumber: ${f.sumber.split('/')[2]}`, Font.regularSystemFont(11)).lineLimit = 1;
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
  if (config.runsInApp || !NOTIFIKASI) {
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

const ukuran = config.widgetFamily ?? 'large';
const widget = (ukuran.startsWith('accessory') ? widgetLayarKunci : widgetLayarUtama)(faktaUntuk(kini), ukuran);
widget.url = SITUS;
widget.refreshAfterDate = hariKe(1);

try {
  await jadwalkan();
} catch (e) {
  console.error(e); // notifikasi ditolak: widget tetap tampil
}
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
