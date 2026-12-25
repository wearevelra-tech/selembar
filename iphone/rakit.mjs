// Merakit Selembar.scriptable, file pemasang untuk aplikasi Scriptable: node iphone/rakit.mjs
// Sebelum dirakit, skripnya dijalankan dulu dengan tiruan Scriptable.
// Tiruan ini melempar galat kalau skrip memakai nama yang tidak ada di https://scriptable.app/docs/reference/
import assert from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { fakta, faktaUntuk } from '../facts.js';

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
    addSpacer: p => tambah({ jenis: 'Spacer', panjang: p ?? null }),
    addStack: () => tambah(wadah('WidgetStack', ['backgroundColor', 'backgroundImage', 'backgroundGradient', 'spacing', 'size', 'cornerRadius', 'borderWidth', 'borderColor', 'url'],
      { layoutVertically() { this.arah = 'tegak'; }, layoutHorizontally() {}, centerAlignContent() { this.rata = 'tengah'; }, topAlignContent() {}, bottomAlignContent() {} })),
    setPadding(...p) { assert.equal(p.length, 4); this.jarak = p; },
    ...metode,
  }, { isi, arah: null, rata: null, jarak: null });
};

export async function jalankan(kini, ukuran, { tertunda = [], ubah = s => s, gagal = false } = {}) {
  const hasil = { widget: null, pratinjau: null, tertunda: new Map(tertunda.map(n => [n.identifier, n])), galat: [], selesai: false };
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
    console: { error: e => hasil.galat.push(e) },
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

const semuaTeks = o => o.jenis === 'WidgetText' ? [o.text] : (o.isi ?? []).flatMap(semuaTeks);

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
  console.log(`Uji lulus: 400 hari sama dengan situs, ${UKURAN.length} ukuran widget, dan jadwal notifikasi`);

  const berkas = new URL('../Selembar.scriptable', import.meta.url);
  writeFileSync(berkas, JSON.stringify({ always_run_in_app: false, icon: { color: 'red', glyph: 'calendar-alt' }, name: 'Selembar', script: kode, share_sheet_inputs: [] }));
  console.log(`Jadi: Selembar.scriptable (${Math.round(readFileSync(berkas).length / 1024)} KB)`);
}
