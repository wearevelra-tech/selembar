package io.github.wearevelra_tech.selembar;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.app.TimePickerDialog;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Locale;

public class LayarUtama extends Activity {
    private LocalDate hariIni;
    private int mundur; // hari yang lalu, 0 = hari ini
    private GestureDetector usapan;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.layar);

        // Android 15 ke atas menggambar sampai ke balik bilah sistem.
        View kepala = findViewById(R.id.kepala), badan = findViewById(R.id.badan);
        int tepi = kepala.getPaddingLeft(), atasKepala = kepala.getPaddingTop();
        int atasBadan = badan.getPaddingTop(), bawah = badan.getPaddingBottom();
        findViewById(R.id.lembar).setOnApplyWindowInsetsListener((v, i) -> {
            int kiri = tepi + i.getSystemWindowInsetLeft(), kanan = tepi + i.getSystemWindowInsetRight();
            kepala.setPadding(kiri, atasKepala + i.getSystemWindowInsetTop(), kanan, 0);
            badan.setPadding(kiri, atasBadan, kanan, bawah + i.getSystemWindowInsetBottom());
            return i;
        });

        findViewById(R.id.mundur).setOnClickListener(v -> geser(1));
        findViewById(R.id.maju).setOnClickListener(v -> geser(-1));
        findViewById(R.id.kini).setOnClickListener(v -> geser(-mundur));
        float jarak = 60 * getResources().getDisplayMetrics().density;
        // Geser ke kanan untuk hari sebelumnya, ke kiri untuk kembali.
        usapan = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onFling(MotionEvent dari, MotionEvent ke, float vx, float vy) {
                if (dari == null) return false;
                float x = ke.getX() - dari.getX(), y = ke.getY() - dari.getY();
                if (Math.abs(x) > jarak && Math.abs(x) > 2 * Math.abs(y)) geser(x > 0 ? 1 : -1);
                return false;
            }
        });

        findViewById(R.id.pasang).setOnClickListener(v -> pasangWidget());
        findViewById(R.id.jam).setOnClickListener(v -> pilihJam());
        findViewById(R.id.notifikasi).setOnClickListener(v -> ubahNotifikasi(((Switch) v).isChecked()));

        if (b == null && Build.VERSION.SDK_INT >= 33 && Selembar.nyala(this) && !diizinkan()) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 0);
        }
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        usapan.onTouchEvent(e);
        return super.dispatchTouchEvent(e);
    }

    /** Widget atau notifikasi diketuk: yang dicari lembar hari ini. */
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        mundur = 0;
    }

    private void geser(int n) {
        LocalDate tujuan = hariIni.minusDays(mundur + n);
        if (tujuan.isBefore(Jadwal.TERBIT) || tujuan.isAfter(hariIni)) return;
        mundur += n;
        tampilkan();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!LocalDate.now().equals(hariIni)) mundur = 0;
        hariIni = LocalDate.now();
        tampilkan();
        Selembar.segarkan(this);
    }

    private void tampilkan() {
        LocalDate lembar = hariIni.minusDays(mundur);
        Fakta f = Fakta.untuk(this, lembar);
        int kembali = mundur > 0 ? View.VISIBLE : View.INVISIBLE;
        findViewById(R.id.kini).setVisibility(kembali);
        findViewById(R.id.maju).setVisibility(kembali);
        findViewById(R.id.mundur).setVisibility(lembar.isAfter(Jadwal.TERBIT) ? View.VISIBLE : View.INVISIBLE);
        int aksen = getColor(f.aksen());
        findViewById(R.id.kepala).setBackgroundColor(aksen);
        getWindow().setStatusBarColor(aksen);
        boolean gelap = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        getWindow().setNavigationBarColor(getColor(R.color.layar_kertas));
        getWindow().getDecorView().setSystemUiVisibility(gelap ? 0 : View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        this.<ImageView>findViewById(R.id.sobek).setImageResource(f.sobek());
        TextView angka = findViewById(R.id.angka), hari = findViewById(R.id.hari);
        angka.setText(f.tanggal("d"));
        angka.setTextColor(getColor(f.angka()));
        hari.setText(f.tanggal("EEEE\nMMMM yyyy") + "\n" + f.wilayah());
        hari.setContentDescription(f.tanggal("EEEE, d MMMM yyyy") + ". " + f.wilayah());
        this.<TextView>findViewById(R.id.judul).setText(f.judul);
        this.<TextView>findViewById(R.id.isi).setText(f.isi);
        this.<ImageView>findViewById(R.id.gambar).setImageBitmap(f.gambar(this, 1));
        findViewById(R.id.bagikan).setOnClickListener(v -> buka(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                .setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, f.judul + "\n" + Pembaruan.SITUS + "f/" + f.gambar + ".html"), null)));
        findViewById(R.id.sumber).setOnClickListener(v -> buka(new Intent(Intent.ACTION_VIEW, Uri.parse(f.sumber))));

        boolean aktif = Selembar.nyala(this) && diizinkan();
        this.<Switch>findViewById(R.id.notifikasi).setChecked(aktif);
        Button jam = findViewById(R.id.jam);
        jam.setVisibility(aktif ? View.VISIBLE : View.GONE);
        LocalTime j = Selembar.jam(this);
        jam.setText(String.format(Locale.ROOT, "Sekitar pukul %02d.%02d", j.getHour(), j.getMinute()));
    }

    private boolean diizinkan() {
        return getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    private void ubahNotifikasi(boolean nyala) {
        Selembar.aturNyala(this, nyala);
        if (nyala && !diizinkan()) {
            buka(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
        }
        tampilkan();
    }

    private void pilihJam() {
        LocalTime j = Selembar.jam(this);
        new TimePickerDialog(this, android.R.style.Theme_DeviceDefault_Light_Dialog_Alert, (v, jam, menit) -> {
            Selembar.aturJam(this, LocalTime.of(jam, menit));
            tampilkan();
        }, j.getHour(), j.getMinute(), true).show();
    }

    private void pasangWidget() {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (m == null || !m.isRequestPinAppWidgetSupported()
                || !m.requestPinAppWidget(new ComponentName(this, Selembar.class), null, null)) {
            Toast.makeText(this, "Tekan lama layar utama, pilih Widget, lalu cari Selembar.", Toast.LENGTH_LONG).show();
        }
    }

    private void buka(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Tidak ada aplikasi untuk membukanya.", Toast.LENGTH_LONG).show();
        }
    }
}
