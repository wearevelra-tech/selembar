const CACHE = 'selembar-6';
const FILES = ['./', 'arsip.html', 'tema.js', 'aturan.html', 'iphone.html', 'halaman.css', 'facts.js', 'font.woff2', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Hanya hapus cache milik aplikasi ini; domain bisa dipakai bersama aplikasi lain.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('selembar-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Tampilkan dari cache, lalu perbarui di latar: fakta baru muncul saat dibuka berikutnya.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Aplikasi selalu dari jaringan, supaya yang terunduh versi terbaru.
  if (e.request.method !== 'GET' || url.origin !== location.origin || /\.(apk|exe|scriptable)$/.test(url.pathname)) return;
  url.search = ''; // tautan ber-parameter memakai salinan yang sama
  const jaringan = fetch(e.request).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(url.href, res.clone());
    return res;
  });
  e.waitUntil(jaringan.catch(() => {}));
  e.respondWith(caches.match(url.href).then(hit => hit || jaringan));
});

// Notifikasi harian tanpa server. index.html menitipkan jadwal 30 hari di cache ini, yang tidak ikut terhapus di atas.
async function ingatkan() {
  const c = await caches.open('jadwal-selembar'), kini = new Date(), hari = kini.toDateString();
  const f = (await (await c.match('jadwal'))?.json())?.[hari];
  if (!f || kini.getHours() < 6 || await (await c.match('terkirim'))?.text() === hari) return;
  await self.registration.showNotification(f.judul, { body: f.isi, icon: 'icons/192.png', tag: 'harian', lang: 'id' });
  await c.put('terkirim', new Response(hari));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'harian') e.waitUntil(ingatkan()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].focus() : self.clients.openWindow('./')));
});
