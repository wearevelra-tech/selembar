// Merakit Selembar.scriptable, file pemasang untuk aplikasi Scriptable: node iphone/rakit.mjs
// Sebelum dirakit, skripnya dijalankan dulu dengan tiruan Scriptable.
// Tiruan ini melempar galat kalau skrip memakai nama yang tidak ada di https://scriptable.app/docs/reference/
import assert from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { fakta, faktaUntuk, indeks } from '../facts.js';

const kode = readFileSync(new URL('Selembar.js', import.meta.url), 'utf8').replace('__FAKTA__', () => JSON.stringify(fakta));
const AsyncFunction = (async () => {}).constructor;

/** Objek yang hanya mengenal properti dan metode yang terdokumentasi. */
function tiruan(jenis, properti, metode, awal = {}) {
  const o = { jenis, ...awal };
  for (const [n, f] of Object.entries(metode)) o[n] = (...a) => f.apply(o, a);
  return new Proxy(o, {
    set(t, n, v) { assert(properti.includes(n), `${jenis}.${n} tidak ada di dokumentasi`); t[n] = v; return true; },
    get(t, n) { assert(typeof n === 'symbol' || n in t || properti.includes(n) || n === 'then', `${jenis}.${n} tidak ada di dokumentasi`); return t[n]; },
  });
}

const wadah = (jenis, properti, metode = {}) => {
  const isi = [];
  const tambah = x => (isi.push(x), x);
  return tiruan(jenis, properti, {
    addText: s => (assert.equal(typeof s, 'string'), tambah(tiruan('WidgetText', ['text', 'textColor', 'font', 'textOpacity', 'lineLimit', 'minimumScaleFactor', 'shadowColor', 'shadowRadius', 'shadowOffset', 'url'], { centerAlignText() { this.tengah = true; }, leftAlignText() {}, rightAlignText() {} }, { text: s, tengah: false }))),
    addImage: g => (assert(g?.png, 'bukan gambar'), tambah(tiruan('WidgetImage', ['image', 'imageSize', 'resizable', 'imageOpacity', 'cornerRadius', 'borderWidth', 'borderColor', 'tintColor', 'url', 'containerRelativeShape'], { applyFillingContentMode() {}, applyFittingContentMode() {}, centerAlignImage() {}, leftAlignImage() {}, rightAlignImage() {} }, { image: g }))),
    addSpacer: p => tambah({ jenis: 'Spacer', panjang: p ?? null }),
    addStack: () => tambah(wadah('WidgetStack', ['backgroundColor', 'backgroundImage', 'backgroundGradient', 'spacing', 'size', 'cornerRadius', 'borderWidth', 'borderColor', 'url'],
      { layoutVertically() { this.arah = 'tegak'; }, layoutHorizontally() {}, centerAlignContent() { this.rata = 'tengah'; }, topAlignContent() {}, bottomAlignContent() { this.rata = 'bawah'; } })),
    setPadding(...p) { assert.equal(p.length, 4); this.jarak = p; },
    ...metode,
  }, { isi, arah: null, rata: null, jarak: null });
};

/** `situs` adalah isi fakta.json di situs, atau null kalau sedang tanpa internet. `berkas` adalah penyimpanan HP. */
export async function jalankan(kini, ukuran, { tertunda = [], ubah = s => s, gagal = false, situs = null, berkas = new Map(), gambar = situs !== null } = {}) {
  const hasil = { widget: null, pratinjau: null, tertunda: new Map(tertunda.map(n => [n.identifier, n])), galat: [], selesai: false, diunduh: [] };
  class Tanggal extends Date { constructor(...a) { super(...(a.length ? a : [kini])); } }
  class Notification {
    constructor() {
      return tiruan('Notification', ['identifier', 'threadIdentifier', 'title', 'subtitle', 'body', 'sound', 'openURL', 'userInfo', 'badge', 'scriptName'], {
        setTriggerDate(t) { this.pada = t; },
        async schedule() { if (gagal) throw new Error('ditolak'); hasil.tertunda.set(this.identifier, this); },
      }, { pada: null });
    }
    static async allPending() { return [...hasil.tertunda.values()]; }
    static async removePending(id) { id.forEach(i => hasil.tertunda.delete(i)); }
  }
  const lingkungan = {
    Date: Tanggal, Notification,
    config: { runsInApp: !ukuran, runsInWidget: !!ukuran, widgetFamily: ukuran ?? null },
    Script: { setWidget: w => { hasil.widget = w; }, complete: () => { hasil.selesai = true; } },
    console: { error: e => hasil.galat.push(e), log() {} },
    FileManager: { local: () => tiruan('FileManager', [], {
      libraryDirectory: () => '/library', joinPath: (a, b) => `${a}/${b}`,
      readString(b) { if (!berkas.has(b)) throw new Error('berkas tidak ada'); return berkas.get(b); }, writeString(b, isi) { berkas.set(b, isi); },
      fileExists: b => berkas.has(b), readImage: b => berkas.get(b), writeImage(b, g) { assert(g.png); berkas.set(b, g); },
    }) },
    Request: function (url) {
      const jalur = url.replace('https://wearevelra-tech.github.io/selembar/', '');
      return tiruan('Request', ['url', 'method', 'headers', 'body', 'timeoutInterval', 'response'], {
        async loadString() { assert.equal(jalur, 'fakta.json'); if (situs === null) throw new Error('tanpa internet'); return situs; },
        async loadImage() { assert.match(jalur, /^gambar\/[a-z0-9-]+\.png$/); hasil.diunduh.push(jalur); if (!gambar) throw new Error('tanpa internet'); return { png: jalur }; },
      });
    },
    Color: Object.assign(class { constructor(hex) { assert.match(hex, /^#[0-9a-f]{6}$/); this.hex = hex; } }, { white: () => ({ hex: '#ffffff' }) }),
    Font: Object.fromEntries(['black', 'semibold', 'medium', 'regular'].map(b => [`${b}SystemFont`, u => (assert(u >= 10 && u < 60), { tebal: b, ukuran: u })])),
    Size: class { constructor(w, h) { this.w = w; this.h = h; } }, Point: class { constructor(x, y) { assert(Number.isFinite(x + y)); this.x = x; this.y = y; } },
    Rect: class { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } },
    Path: class { titik = []; move(p) { this.titik.push(p); } addLine(p) { this.titik.push(p); } closeSubpath() {} },
    DrawContext: function () {
      return tiruan('DrawContext', ['size', 'respectScreenScale', 'opaque'], {
        setFillColor(c) { this.warna = c; }, fillRect() {}, addPath(p) { this.jalur = p; }, fillPath() { this.warnaJalur = this.warna; },
        getImage() { return { size: this.size, jalur: this.jalur.titik, warna: this.warnaJalur.hex }; },
      }, { warna: null, jalur: null, warnaJalur: null });
    },
    ListWidget: function () {
      return wadah('ListWidget', ['addAccessoryWidgetBackground', 'backgroundColor', 'backgroundGradient', 'backgroundImage', 'refreshAfterDate', 'spacing', 'url'],
        { async presentLarge() { hasil.pratinjau = this; } });
    },
  };
  await new AsyncFunction(...Object.keys(lingkungan), ubah(kode))(...Object.values(lingkungan));
  assert(hasil.selesai);
  return hasil;
}

const semuaGambar = o => o.jenis === 'WidgetImage' ? [o.image.png] : o.jenis === 'WidgetText' ? [] : (o.isi ?? []).flatMap(semuaGambar);
const semuaTeks = o => o.jenis === 'WidgetText' ? [o.text] : o.jenis === 'WidgetImage' ? [] : (o.isi ?? []).flatMap(semuaTeks);

if (process.argv[1]?.endsWith('rakit.mjs')) {
  const UKURAN = ['small', 'medium', 'large', 'extraLarge', 'extraLargePortrait', 'accessoryRectangular', 'accessoryInline', 'accessoryCircular'];
  for (let i = 0; i < 400; i++) {
    const kini = new Date(2026, 11, 25 + i, 23, 59), u = UKURAN[i % UKURAN.length], f = faktaUntuk(kini);
    const { widget, galat, tertunda } = await jalankan(kini, u);
    assert.deepEqual(galat, []);
    const t = semuaTeks(widget);
    assert(u === 'accessoryCircular' ? t[0] === String(kini.getDate()) : t.includes(f.judul), `${u}: ${t}`);
    assert.equal(+widget.refreshAfterDate, +new Date(2026, 11, 26 + i), 'segarkan lagi tengah malam');
    for (const n of tertunda.values()) assert.equal(n.title, faktaUntuk(n.pada).judul);
  }

  // Fakta baru dari situs dipakai saat itu juga, lalu tetap dipakai saat tanpa internet.
  const panjang = [...fakta, ...Array.from({ length: 15 }, (_, i) => ({ ...fakta[i], judul: `Tambahan ${i}`, gambar: `tambahan-${i}` }))], baru = JSON.stringify(panjang);
  const berkas = new Map();
  for (let i = 0; i < 400; i++) {
    const kini = new Date(2026, 11, 25 + i, 23, 59);
    const u = ['small', 'medium', 'large', 'extraLarge'][i % 4], { widget, galat, diunduh } = await jalankan(kini, u, { berkas, situs: i % 2 ? null : baru });
    assert.deepEqual(galat, []);
    // Hari ganjil tanpa internet: gambarnya sudah diunduh sehari sebelumnya.
    assert.deepEqual(semuaGambar(widget), [`gambar/${panjang[indeks(kini, panjang.length)].gambar}.png`], `gambar hari ke-${i}`);
    if (i >= 8 + panjang.length) assert.deepEqual(diunduh, [], 'gambar tidak diunduh dua kali'); // 8 hari sebelum 2 Januari, lalu satu putaran penuh
    assert(semuaTeks(widget).includes(panjang[indeks(kini, panjang.length)].judul), `${panjang.length} fakta, hari ke-${i}`);
  }

  // Data rusak ditolak: yang tampil tetap daftar tersimpan atau bawaan, dan simpanannya tidak tertimpa.
  // Hari pertama sesudah daftar bawaannya habis.
  const habis = new Date(2027, 0, 2 + fakta.length, 12), pertama = JSON.stringify(fakta[0]);
  for (const rusak of ['', 'null', '"teks"', '<!DOCTYPE html>', '[]', baru.slice(0, -1), JSON.stringify(fakta.slice(1)), baru.replace(pertama, 'null'), baru.replace(pertama, '{}'),
    baru.replace('https:', 'file:'), baru.replace('"Indonesia"', '"Mars"'), baru.replace('"borobudur"', '"../borobudur"'), baru.replace(JSON.stringify(fakta[0].judul), '""')]) {
    for (const [awal, judul] of [[[], fakta[0].judul], [[['/library/selembar.json', baru]], 'Tambahan 0'], [[['/library/selembar.json', rusak]], fakta[0].judul]]) {
      const simpanan = new Map(awal), { widget, galat } = await jalankan(habis, 'small', { berkas: simpanan, situs: rusak, gambar: false });
      assert.deepEqual(galat, []);
      assert(semuaTeks(widget).includes(judul), `data rusak: ${rusak.slice(0, 40)}`);
      assert.deepEqual([...simpanan], awal);
    }
  }

  // Notifikasi yang sudah terjadwal ikut diganti saat daftarnya bertambah.
  const menjelang = new Date(2027, 0, fakta.length - 9, 12), sebelum = await jalankan(menjelang);
  const judulNanti = h => h.tertunda.get(`selembar-${habis.getFullYear()}-${habis.getMonth() + 1}-${habis.getDate()}`).title;
  assert.equal(judulNanti(sebelum), fakta[0].judul);
  const sesudah = await jalankan(menjelang, 'small', { situs: baru, tertunda: [...sebelum.tertunda.values(), { identifier: 'skrip-lain' }] });
  assert.equal(judulNanti(sesudah), 'Tambahan 0');
  assert.equal(sesudah.tertunda.size, sebelum.tertunda.size + 1);

  const pagi = new Date(2026, 11, 26, 6, 0), app = await jalankan(pagi);
  assert.equal(app.tertunda.size, 30, '30 hari, mulai hari ini karena belum pukul 7');
  assert(app.pratinjau && [...app.tertunda.values()].every(n => n.pada > pagi && n.pada.getHours() === 7));
  assert.equal((await jalankan(new Date(2026, 11, 26, 7, 0))).tertunda.size, 29, 'pukul 7 tepat: mulai besok');

  const lain = { identifier: 'skrip-lain' }, lama = [...app.tertunda.values(), lain];
  const besok = await jalankan(new Date(2026, 11, 27, 8, 0), 'small', { tertunda: lama });
  assert.equal(besok.tertunda.size, 32, 'widget hanya menambah hari yang belum ada');
  const mati = await jalankan(pagi, undefined, { tertunda: lama, ubah: s => s.replace('NOTIFIKASI = true', 'NOTIFIKASI = false') });
  assert.deepEqual([...mati.tertunda.keys()], ['skrip-lain'], 'jadwal skrip lain tidak disentuh');
  const ditolak = await jalankan(pagi, 'medium', { gagal: true });
  assert(ditolak.widget && ditolak.galat.length === 1, 'notifikasi ditolak: widget tetap tampil');
  console.log(`Uji lulus: 400 hari sama dengan situs, ${UKURAN.length} ukuran widget, jadwal notifikasi, dan fakta baru dari situs`);

  const pemasang = new URL('../Selembar.scriptable', import.meta.url);
  writeFileSync(pemasang, JSON.stringify({ always_run_in_app: false, icon: { color: 'red', glyph: 'calendar-alt' }, name: 'Selembar', script: kode, share_sheet_inputs: [] }));
  console.log(`Jadi: Selembar.scriptable (${Math.round(readFileSync(pemasang).length / 1024)} KB)`);
}
