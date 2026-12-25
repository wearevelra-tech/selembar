using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Security;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
using Microsoft.Win32;
using Windows.Storage;
using Windows.System.UserProfile;
using Windows.UI.Notifications;
using Path = System.IO.Path;
using XmlDocument = Windows.Data.Xml.Dom.XmlDocument;

[assembly: AssemblyTitle("Selembar")]
[assembly: AssemblyProduct("Selembar")]
[assembly: AssemblyDescription("Satu pengetahuan umum setiap hari")]
[assembly: AssemblyVersion("1.5.0.0")]
// Tanpa ini WPF memakai aturan lama dan widget buram di monitor kedua.
[assembly: TargetFramework(".NETFramework,Version=v4.8")]

/// <summary>Widget, notifikasi, dan setelannya. Semua pemicu melewati Segarkan().</summary>
// shortcut: satu .exe tanpa pemasang dan tanpa tanda tangan; kemas sebagai MSIX bila masuk Microsoft Store.
class Aplikasi : Application
{
    const string Simpanan = @"HKEY_CURRENT_USER\Software\Selembar";
    const string Mulai = @"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run";
    const string Diam = "/diam"; // dibuka oleh Windows saat menyala
    const string IdNotifikasi = "Selembar.Harian";
    static readonly string Map = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Selembar");
    const string Situs = "https://wearevelra-tech.github.io/selembar/";
    static readonly string Unduhan = Path.Combine(Map, "fakta.json");
    static readonly CultureInfo Indonesia = new CultureInfo("id-ID", false);

    static readonly string[][] bawaan = Daftar.Baca(Teks("fakta.json"), 1);
    protected string[][] fakta = Tersimpan();
    Window widget;
    WindowInteropHelper pegangan;
    int tampil = -1, hariKunci = -1;
    int mundur; // hari yang lalu di widget, 0 = hari ini

    [STAThread]
    static void Main(string[] perintah)
    {
        // Membuka Selembar lagi (atau versi barunya) menggantikan yang sedang berjalan.
        var satu = new Mutex(false, @"Local\Selembar");
        var tutup = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Selembar.Tutup");
        if (!Ambil(satu, 0))
        {
            tutup.Set();
            if (!Ambil(satu, 10000)) return;
        }
        tutup.Reset();
        // Dibuka sendiri oleh pengguna: tampilkan lagi widget yang disembunyikan.
        if (!perintah.Contains(Diam)) Simpan("Widget", 1);

        var app = new Aplikasi { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        ThreadPool.RegisterWaitForSingleObject(tutup, (s, habis) => app.Dispatcher.BeginInvoke(new Action(app.Shutdown)), null, -1, true);
        app.Startup += (s, e) => app.Mulailah();
        app.Run();
        GC.KeepAlive(satu);
    }

    static bool Ambil(Mutex m, int tunggu)
    {
        try { return m.WaitOne(tunggu); }
        catch (AbandonedMutexException) { return true; }
    }

    void Mulailah()
    {
        bool pertama = Registry.GetValue(Simpanan, "Notifikasi", null) == null;
        if (pertama) Simpan("Notifikasi", 1);
        // Berkasnya bisa saja sudah dipindah sejak terakhir dibuka.
        if (pertama || BukaOtomatis) BukaOtomatis = true;
        DaftarkanNotifikasi();

        SystemEvents.DisplaySettingsChanged += (s, e) => { if (WidgetTampak && widget != null) Letakkan(); };
        // Cukup untuk ganti hari, jam yang diubah, dan komputer yang baru bangun dari tidur.
        var detak = new DispatcherTimer { Interval = TimeSpan.FromSeconds(30) };
        detak.Tick += (s, e) => Segarkan(DateTime.Now);
        detak.Start();
        Segarkan(DateTime.Now);

        // Sekali sehari. Kalau gagal, misalnya belum tersambung ke internet, dicoba lagi sejam kemudian.
        var jam = new DispatcherTimer { Interval = TimeSpan.FromHours(1) };
        jam.Tick += (s, e) => AmbilFakta();
        jam.Start();
        AmbilFakta();
    }

    protected void Segarkan(DateTime kini)
    {
        int hari = Jadwal.Hari(kini);
        string[] f = Untuk(kini);
        if (widget == null) BuatWidget();
        Tempelkan();
        if (WidgetTampak && tampil != hari)
        {
            tampil = hari;
            mundur = 0;
            Lembar(kini);
        }
        if (LayarKunci && hariKunci != hari)
        {
            hariKunci = hari;
            Coba(() => GantiLayarKunci(GambarLayarKunci(f, kini)));
        }
        if (Notifikasi && Jadwal.PerluKirim(kini, Angka("Jam", 7), Angka("Terkirim", -1)) && Kirim(f)) Simpan("Terkirim", hari);
    }

    /// <summary>Hanya widget yang bisa mundur. Layar kunci dan notifikasi selalu hari ini.</summary>
    protected void Geser(int n, DateTime kini)
    {
        DateTime tujuan = kini.Date.AddDays(-mundur - n);
        if (tujuan < Jadwal.Terbit || tujuan > kini.Date) return;
        mundur += n;
        Lembar(kini);
    }

    void Lembar(DateTime kini)
    {
        DateTime hari = kini.Date.AddDays(-mundur);
        ((UIElement)widget.FindName("TombolMundur")).Visibility = hari > Jadwal.Terbit ? Visibility.Visible : Visibility.Hidden;
        ((UIElement)widget.FindName("TombolMaju")).Visibility = mundur > 0 ? Visibility.Visible : Visibility.Hidden;
        ((UIElement)widget.FindName("MenuHariIni")).Visibility = mundur > 0 ? Visibility.Visible : Visibility.Collapsed;
        Isi(widget, Untuk(hari), hari, 27);
    }

    protected string[] Untuk(DateTime hari)
    {
        return fakta[Jadwal.Indeks(hari, fakta.Length)];
    }

    // ---- Daftar fakta ----

    /// <summary>Daftar terakhir dari situs. Kalau belum ada atau rusak: daftar bawaan.</summary>
    static string[][] Tersimpan()
    {
        try { return Daftar.Baca(File.ReadAllText(Unduhan), bawaan.Length); }
        catch (Exception e)
        {
            Trace.WriteLine(e);
            return bawaan;
        }
    }

    void AmbilFakta()
    {
        if (File.GetLastWriteTime(Unduhan).Date == DateTime.Today) return;
        ThreadPool.QueueUserWorkItem(_ =>
        {
            try
            {
                string teks;
                string[][] baru;
                using (var w = new WebClient { Encoding = Encoding.UTF8 }) 
                {
                    teks = w.DownloadString(Situs + "fakta.json");
                    baru = Daftar.Baca(teks, bawaan.Length);
                    // Daftarnya baru dipakai setelah semua gambarnya ada. Yang sudah terunduh tidak diunduh lagi.
                    foreach (string g in baru.Select(b => b[4]).Where(g => BerkasGambar(g) == null))
                        File.WriteAllBytes(TempatGambar(g), w.DownloadData(Situs + "gambar/" + g + ".png"));
                }
                File.WriteAllText(Unduhan, teks);
                Dispatcher.BeginInvoke(new Action(() => Pakai(baru, DateTime.Now)));
            }
            catch (Exception e) { Trace.WriteLine(e); } // galat di utas ini akan menutup aplikasi
        });
    }

    protected void Pakai(string[][] baru, DateTime kini)
    {
        string[] lama = Untuk(kini);
        fakta = baru;
        if (!Untuk(kini).SequenceEqual(lama)) tampil = hariKunci = -1;
        Segarkan(kini);
    }

    static string TempatGambar(string nama)
    {
        return Path.Combine(Directory.CreateDirectory(Path.Combine(Map, "gambar")).FullName, nama + ".png");
    }

    /// <summary>Gambar yang sudah diunduh, atau yang ada di dalam .exe. Null kalau belum ada.</summary>
    static string BerkasGambar(string nama)
    {
        string berkas = TempatGambar(nama);
        if (File.Exists(berkas)) return berkas;
        using (Stream dari = Berkas(nama + ".png"))
        {
            if (dari == null) return null;
            using (Stream ke = File.Create(berkas)) dari.CopyTo(ke);
        }
        return berkas;
    }

    static ImageSource Gambar(string nama)
    {
        try
        {
            using (Stream s = File.OpenRead(BerkasGambar(nama)))
                return BitmapFrame.Create(s, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
        }
        catch (Exception e) // berkasnya rusak: lembarnya tetap tampil tanpa gambar
        {
            Trace.WriteLine(e);
            return null;
        }
    }

    // ---- Widget ----

    void BuatWidget()
    {
        Window w = widget = (Window)Muat("Widget.xaml");
        tampil = -1;

        pegangan = new WindowInteropHelper(w);
        Tempelkan();
        w.SourceInitialized += (s, e) =>
        {
            SetWindowLong(pegangan.Handle, GWL_EXSTYLE, GetWindowLong(pegangan.Handle, GWL_EXSTYLE) | WS_EX_TOOLWINDOW);
            HwndSource.FromHwnd(pegangan.Handle).AddHook(TetapDiBelakang);
        };
        // Alt+F4 menutup aplikasi. Kalau Windows yang menghapus jendelanya, widget dibuat lagi di detak berikutnya.
        w.Closing += (s, e) => Shutdown();
        w.Closed += (s, e) => widget = null;
        w.MouseLeftButtonDown += (s, e) =>
        {
            if (Mouse.LeftButton != MouseButtonState.Pressed) return; // klik cepat: DragMove akan gagal
            w.DragMove();
            Simpan("Kiri", (int)w.Left);
            Simpan("Atas", (int)w.Top);
        };
        PasangMenu(w);
        if (!WidgetTampak) return; // layar kunci dan notifikasi tetap jalan
        w.Show();
        Letakkan();
    }

    /// <summary>Dimiliki desktop: selalu di belakang jendela lain, tetapi tetap terlihat saat Win+D.</summary>
    void Tempelkan()
    {
        // Setelah Explorer dimulai ulang, desktopnya jendela baru.
        IntPtr desktop = FindWindow("Progman", null);
        if (pegangan.Owner != desktop) pegangan.Owner = desktop;
    }

    protected static FrameworkElement Muat(string nama)
    {
        using (Stream s = Berkas(nama)) return (FrameworkElement)XamlReader.Load(s);
    }

    /// <summary>Mengisi widget atau gambar layar kunci: nama bagiannya sama.</summary>
    protected static void Isi(FrameworkElement w, string[] f, DateTime hari, double ukuran)
    {
        // Satu warna per lembar: merah dan biru yang berdampingan melelahkan mata.
        var aksen = new SolidColorBrush(f[0] == "Dunia" ? Color.FromRgb(0x17, 0x46, 0xA2) : Color.FromRgb(0xC4, 0x16, 0x1C));
        var angka = (TextBlock)w.FindName("Angka");
        ((Border)w.FindName("Kepala")).Background = ((Shape)w.FindName("Kertas")).Fill = angka.Foreground = aksen;

        angka.Text = hari.Day.ToString();
        ((TextBlock)w.FindName("Tanggal")).Text = hari.ToString("dddd\nMMMM yyyy", Indonesia);
        ((TextBlock)w.FindName("Isi")).Text = f[2];
        ((Image)w.FindName("Gambar")).Source = Gambar(f[4]);
        ((Run)w.FindName("NamaSumber")).Text = "Sumber: " + new Uri(f[3]).Host;
        ((Hyperlink)w.FindName("Sumber")).NavigateUri = new Uri(f[3]);

        string teks = f[1].Replace(" \u00B0C", "\u00A0\u00B0\u2060C"); // WPF membelah baris di antara derajat dan C
        // Huruf terbesar yang muat, tanpa membelah kata terpanjang.
        var judul = (TextBlock)w.FindName("Judul");
        judul.Text = "";
        w.UpdateLayout();
        double lebar = ((FrameworkElement)judul.Parent).ActualWidth - judul.Margin.Left - judul.Margin.Right;
        double tinggi = ((RowDefinition)w.FindName("BarisJudul")).ActualHeight;
        var huruf = new Typeface(judul.FontFamily, FontStyles.Normal, judul.FontWeight, FontStretches.Normal);
        double baris;
        for (; ; ukuran--)
        {
            baris = ukuran * 1.15;
            var t = new FormattedText(teks, Indonesia, FlowDirection.LeftToRight, huruf, ukuran, Brushes.White,
                VisualTreeHelper.GetDpi(w).PixelsPerDip) { LineHeight = baris };
            if (ukuran <= 12) break;
            if (t.MinWidth > lebar) continue;
            t.MaxTextWidth = lebar;
            if (t.Height <= tinggi) break;
        }
        judul.FontSize = ukuran;
        judul.LineHeight = baris;
        judul.Text = teks;
    }

    void Letakkan()
    {
        Rect kerja = SystemParameters.WorkArea;
        double kanan = kerja.Right - widget.Width - 24, atas = kerja.Top + 24;
        widget.Left = Angka("Kiri", (int)kanan);
        widget.Top = Angka("Atas", (int)atas);
        // Monitor tempat widget disimpan sudah dicabut.
        if (MonitorFromWindow(new WindowInteropHelper(widget).Handle, 0) == IntPtr.Zero)
        {
            widget.Left = kanan;
            widget.Top = atas;
        }
    }

    void PasangMenu(Window w)
    {
        var menu = (ContextMenu)w.FindName("Menu");
        var notifikasi = (MenuItem)w.FindName("MenuNotifikasi");
        var pilihJam = (MenuItem)w.FindName("MenuJam");
        var mulai = (MenuItem)w.FindName("MenuMulai");
        var kunci = (MenuItem)w.FindName("MenuKunci");
        for (int i = 0; i < 24; i++)
        {
            int jam = i;
            var m = new MenuItem { Header = jam.ToString("00") + ".00" };
            m.Click += (s, e) => AturJam(jam, DateTime.Now);
            pilihJam.Items.Add(m);
        }
        menu.Opened += (s, e) =>
        {
            notifikasi.IsChecked = pilihJam.IsEnabled = Notifikasi;
            mulai.IsChecked = BukaOtomatis;
            kunci.IsChecked = LayarKunci;
            for (int i = 0; i < 24; i++) ((MenuItem)pilihJam.Items[i]).IsChecked = i == Angka("Jam", 7);
        };
        // Bukan Click: pembaca layar mengubah centang tanpa mengeklik.
        RoutedEventHandler ubah = (s, e) => { Simpan("Notifikasi", notifikasi.IsChecked ? 1 : 0); Segarkan(DateTime.Now); };
        notifikasi.Checked += ubah;
        notifikasi.Unchecked += ubah;
        mulai.Checked += (s, e) => BukaOtomatis = true;
        mulai.Unchecked += (s, e) => BukaOtomatis = false;
        kunci.Checked += (s, e) => { if (!LayarKunci) NyalakanLayarKunci(); };
        kunci.Unchecked += (s, e) => { if (LayarKunci) KembalikanLayarKunci(); };
        ((Button)w.FindName("TombolMundur")).Click += (s, e) => Geser(1, DateTime.Now);
        ((Button)w.FindName("TombolMaju")).Click += (s, e) => Geser(-1, DateTime.Now);
        ((MenuItem)w.FindName("MenuHariIni")).Click += (s, e) => Geser(-mundur, DateTime.Now);
        ((MenuItem)w.FindName("MenuBagikan")).Click += (s, e) => Salin(Tautan(Untuk(DateTime.Today.AddDays(-mundur))));
        ((MenuItem)w.FindName("MenuSembunyi")).Click += (s, e) => { Simpan("Widget", 0); w.Hide(); };
        ((MenuItem)w.FindName("MenuTutup")).Click += (s, e) => Shutdown();

        var tombol = (Button)w.FindName("TombolMenu");
        tombol.Click += (s, e) => { menu.PlacementTarget = tombol; menu.IsOpen = true; };
        ((Hyperlink)w.FindName("Sumber")).RequestNavigate += (s, e) => Process.Start(e.Uri.AbsoluteUri);
    }

    protected static string Tautan(string[] f)
    {
        return f[1] + "\n" + Situs + "f/" + f[4] + ".html";
    }

    static void Salin(string teks)
    {
        try { Clipboard.SetDataObject(teks, true); }
        catch (ExternalException e) { Trace.WriteLine(e); } // papan klip sedang dipakai aplikasi lain
    }

    // ---- Setelan ----

    static int Angka(string nama, int bawaan)
    {
        return Registry.GetValue(Simpanan, nama, null) as int? ?? bawaan;
    }

    static void Simpan(string nama, int nilai)
    {
        Registry.SetValue(Simpanan, nama, nilai);
    }

    static bool WidgetTampak { get { return Angka("Widget", 1) == 1; } }

    static bool Notifikasi { get { return Angka("Notifikasi", 1) == 1; } }

    void AturJam(int jam, DateTime kini)
    {
        Simpan("Jam", jam);
        // Jam baru masih akan tiba hari ini: kirim lagi pada jam itu. Sudah lewat: mulai besok.
        Simpan("Terkirim", kini.Hour >= jam ? Jadwal.Hari(kini) : -1);
    }

    static bool BukaOtomatis
    {
        get { return Registry.GetValue(Mulai, "Selembar", null) != null; }
        set
        {
            if (value) Registry.SetValue(Mulai, "Selembar", "\"" + Assembly.GetExecutingAssembly().Location + "\" " + Diam);
            else using (RegistryKey k = Registry.CurrentUser.OpenSubKey(Mulai.Substring(Mulai.IndexOf('\\') + 1), true))
                k.DeleteValue("Selembar", false);
        }
    }

    // ---- Layar kunci ----
    // Gambar, bukan notifikasi: mode Jangan Ganggu bisa menyala saat komputer dikunci dan menahan notifikasi.

    static bool LayarKunci { get { return Angka("LayarKunci", 0) == 1; } }

    void NyalakanLayarKunci()
    {
        // shortcut: Spotlight dan slide show tidak punya berkas asal; saat dimatikan, kembalinya ke gambar bawaan Windows.
        Uri asal = LockScreen.OriginalImageFile;
        Registry.SetValue(Simpanan, "GambarAsal", asal != null && asal.IsFile ? asal.LocalPath : "");
        Simpan("LayarKunci", 1);
        hariKunci = -1;
        Segarkan(DateTime.Now);
    }

    void KembalikanLayarKunci()
    {
        Simpan("LayarKunci", 0);
        var asal = Registry.GetValue(Simpanan, "GambarAsal", "") as string;
        if (!File.Exists(asal)) asal = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), @"Web\Screen\img100.jpg");
        Coba(() => GantiLayarKunci(asal));
    }

    void GantiLayarKunci(string gambar)
    {
        // Tanpa await: kompilator bawaan Windows tidak mengenalinya untuk API ini.
        StorageFile.GetFileFromPathAsync(gambar).Completed = (buka, s1) => Coba(() =>
            LockScreen.SetImageFileAsync(buka.GetResults()).Completed = (pasang, s2) => Coba(pasang.GetResults));
    }

    /// <summary>Windows belum siap atau berkasnya terkunci: dicoba lagi di detak berikutnya.</summary>
    void Coba(Action kerja)
    {
        try { kerja(); }
        catch (Exception e)
        {
            Trace.WriteLine(e);
            hariKunci = -1;
        }
    }

    protected string GambarLayarKunci(string[] f, DateTime hari)
    {
        double skala = VisualTreeHelper.GetDpi(widget).DpiScaleX;
        int lebar = (int)Math.Round(SystemParameters.PrimaryScreenWidth * skala), tinggi = (int)Math.Round(SystemParameters.PrimaryScreenHeight * skala);

        // Digambar setinggi 1080, lalu dibesarkan ke ukuran layar.
        FrameworkElement k = Muat("LayarKunci.xaml");
        var ukuran = new Size(1080.0 * lebar / tinggi, 1080);
        ((System.Windows.Shapes.Path)k.FindName("Kertas")).Data = ((System.Windows.Shapes.Path)widget.FindName("Kertas")).Data;
        k.Measure(ukuran);
        k.Arrange(new Rect(ukuran));
        Isi(k, f, hari, 84);
        k.UpdateLayout();

        var gambar = new RenderTargetBitmap(lebar, tinggi, 96.0 * tinggi / 1080, 96.0 * tinggi / 1080, PixelFormats.Pbgra32);
        gambar.Render(k);
        var png = new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(gambar));
        string berkas = Path.Combine(Map, "layar-kunci.png");
        using (Stream s = File.Create(berkas)) png.Save(s);
        return berkas;
    }

    // ---- Notifikasi ----

    /// <summary>Windows butuh nama dan ikon pengirim sebelum mau menampilkan notifikasi.</summary>
    static void DaftarkanNotifikasi()
    {
        string ikon = Path.Combine(Map, "ikon.png");
        Directory.CreateDirectory(Map);
        using (Stream dari = Berkas("ikon.png"))
        using (Stream ke = File.Create(ikon)) dari.CopyTo(ke);

        const string kunci = @"HKEY_CURRENT_USER\Software\Classes\AppUserModelId\" + IdNotifikasi;
        Registry.SetValue(kunci, "DisplayName", "Selembar");
        Registry.SetValue(kunci, "IconUri", ikon);
    }

    static bool Kirim(string[] f)
    {
        try
        {
            var x = new XmlDocument();
            x.LoadXml("<toast activationType='protocol' launch='" + SecurityElement.Escape(f[3]) + "'>"
                + "<visual><binding template='ToastGeneric'><text hint-maxLines='2'>" + SecurityElement.Escape(f[1])
                + "</text><text>" + SecurityElement.Escape(f[2]) + "</text></binding></visual></toast>");
            ToastNotificationManager.CreateToastNotifier(IdNotifikasi).Show(
                new ToastNotification(x) { Tag = "harian", ExpirationTime = DateTime.Today.AddDays(1) });
            return true;
        }
        catch (Exception e) // layanan notifikasi mati: widget tetap jalan, dicoba lagi di detak berikutnya
        {
            Trace.WriteLine(e);
            return false;
        }
    }

    // ---- Berkas di dalam .exe dan Windows ----

    static Stream Berkas(string nama)
    {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream(nama);
    }

    static string Teks(string nama)
    {
        using (var r = new StreamReader(Berkas(nama))) return r.ReadToEnd();
    }

    static IntPtr TetapDiBelakang(IntPtr h, int pesan, IntPtr w, IntPtr l, ref bool selesai)
    {
        if (pesan == WM_WINDOWPOSCHANGING)
        {
            var p = (WINDOWPOS)Marshal.PtrToStructure(l, typeof(WINDOWPOS));
            p.setelah = HWND_BOTTOM;
            p.tanda = p.tanda & ~SWP_NOZORDER | SWP_NOOWNERZORDER;
            Marshal.StructureToPtr(p, l, false);
        }
        return IntPtr.Zero;
    }

    const int GWL_EXSTYLE = -20, WS_EX_TOOLWINDOW = 0x80, WM_WINDOWPOSCHANGING = 0x46;
    const uint SWP_NOZORDER = 4, SWP_NOOWNERZORDER = 0x200;
    static readonly IntPtr HWND_BOTTOM = new IntPtr(1);

    [StructLayout(LayoutKind.Sequential)]
    struct WINDOWPOS { public IntPtr jendela, setelah; public int x, y, lebar, tinggi; public uint tanda; }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string kelas, string judul);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int nilai);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint kalauTidakAda);
}
