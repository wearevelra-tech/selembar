// Tampilan gelap mengikuti perangkat, kecuali pengguna memilih sendiri lewat tombol #tema.
(() => {
  const gelap = matchMedia('(prefers-color-scheme: dark)'), PILIHAN = ['otomatis', 'terang', 'gelap'];
  let pilihan = 'otomatis';
  try { pilihan = localStorage.getItem('tema') ?? pilihan; } catch {} // penyimpanan diblokir browser
  const terapkan = () => {
    document.documentElement.toggleAttribute('data-gelap', pilihan === 'gelap' || (pilihan === 'otomatis' && gelap.matches));
    const tombol = document.getElementById('tema');
    if (tombol) tombol.textContent = `Tampilan: ${pilihan}`;
  };
  terapkan(); // sebelum halamannya digambar, supaya tidak berkedip putih
  gelap.addEventListener('change', terapkan);
  addEventListener('DOMContentLoaded', () => {
    terapkan();
    document.getElementById('tema')?.addEventListener('click', () => {
      pilihan = PILIHAN[(PILIHAN.indexOf(pilihan) + 1) % PILIHAN.length];
      try { localStorage.setItem('tema', pilihan); } catch {}
      terapkan();
    });
  });
})();
