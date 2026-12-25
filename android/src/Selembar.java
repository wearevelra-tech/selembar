package io.github.wearevelra_tech.selembar;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZonedDateTime;

/** Widget, notifikasi, dan alarmnya. Semua pemicu melewati segarkan(). */
public class Selembar extends AppWidgetProvider {
    private static final String SALURAN = "harian";

    @Override
    public void onReceive(Context c, Intent i) {
        // Alarm, HP menyala, jam diubah, widget dipasang atau diubah ukurannya: jawabannya sama.
        segarkan(c);
    }

    static void segarkan(Context c) {
        LocalDateTime kini = LocalDateTime.now();
        Fakta f = Fakta.untuk(c, kini.toLocalDate());
        gambarWidget(c, f);

        SharedPreferences p = simpanan(c);
        NotificationManager n = c.getSystemService(NotificationManager.class);
        if (nyala(c) && n.areNotificationsEnabled()
                && Jadwal.perluKirim(kini, jam(c), p.getLong("terkirim", -1))) {
            kirim(c, n, f);
            p.edit().putLong("terkirim", kini.toLocalDate().toEpochDay()).apply();
        }

        PendingIntent alarm = PendingIntent.getBroadcast(c, 0, new Intent(c, Selembar.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        // Tidak tepat menit, tetapi tidak butuh izin alarm khusus dan tetap jalan saat HP tidur.
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
                Jadwal.berikutnya(ZonedDateTime.now(), jam(c)).toInstant().toEpochMilli(), alarm);
        Pembaruan.jadwalkan(c);
    }

    private static void gambarWidget(Context c, Fakta f) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return; // HP tanpa dukungan widget
        for (int id : m.getAppWidgetIds(new ComponentName(c, Selembar.class))) {
            Bundle ukuran = m.getAppWidgetOptions(id);
            int lebar = ukuran.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
            int tinggi = ukuran.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);

            RemoteViews v = lembar(c, f, lebar, tinggi);
            v.setOnClickPendingIntent(android.R.id.background, bukaAplikasi(c));
            m.updateAppWidget(id, v);
        }
    }

    /** Isi widget untuk satu ukuran, dalam dp. */
    static RemoteViews lembar(Context c, Fakta f, int lebar, int tinggi) {
        boolean datar = lebar >= 230 && tinggi < 250, besar = lebar >= 230 && tinggi >= 370;
        Bitmap g = f.gambar(c, besar ? 1 : 2);
        // 134 = gambar dan jarak kanannya, 91 = kepala, baris tanggal, dan jarak bawah.
        boolean samping = datar && g != null && muat(f.judul, 12, lebar - 134 - 32, tinggi - 91);
        RemoteViews v = new RemoteViews(c.getPackageName(),
                samping ? R.layout.widget_gambar : datar ? R.layout.widget_datar : R.layout.widget);
        v.setInt(R.id.kepala, "setBackgroundResource",
                f.dunia ? R.drawable.kepala_biru : R.drawable.kepala_merah);
        v.setImageViewResource(R.id.sobek, f.sobek());
        v.setTextViewText(R.id.angka, f.tanggal("d"));
        v.setTextColor(R.id.angka, c.getColor(f.aksen()));
        v.setTextViewText(R.id.hari, f.tanggal(datar ? "EEEE" : lebar >= 230 ? "EEEE\nMMMM yyyy" : "EEEE\nMMM"));
        RemoteViews judul = new RemoteViews(c.getPackageName(), ukuranJudul(f.judul, samping ? lebar - 134 : datar ? lebar - 84 : lebar));
        judul.setTextViewText(R.id.judul, f.judul);
        v.removeAllViews(R.id.tempat_judul);
        v.addView(R.id.tempat_judul, judul);
        if (samping || besar) {
            v.setImageViewBitmap(R.id.gambar, g);
            v.setViewVisibility(R.id.gambar, g == null ? View.GONE : View.VISIBLE);
        }
        if (!datar) {
            // Widget sempit: gambarnya lebih kecil dan menggantikan nama hari.
            int tempat = lebar >= 230 ? R.id.gambar_sedang : R.id.gambar_kecil;
            v.setViewVisibility(R.id.gambar_sedang, View.GONE);
            if (!besar && g != null && lebar >= 150) {
                v.setImageViewBitmap(tempat, g);
                v.setViewVisibility(tempat, View.VISIBLE);
                v.setViewVisibility(R.id.hari, lebar >= 230 ? View.VISIBLE : View.INVISIBLE);
            }
            // 114 = kepala, baris tanggal, dan jarak bawah. Kalau tidak cukup, judulnya yang didahulukan.
            boolean baris = tinggi >= 170 && (lebar >= 230 || muat(f.judul, 10, lebar - 32, tinggi - 114));
            v.setViewVisibility(R.id.baris_tanggal, baris ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.isi, f.isi);
            v.setViewVisibility(R.id.isi, lebar >= 230 ? View.VISIBLE : View.GONE);
        }
        return v;
    }

    private static TextPaint hurufJudul(float ukuran) {
        TextPaint p = new TextPaint();
        p.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        p.setTextSize(ukuran);
        return p;
    }

    /** Apakah judulnya muat utuh dengan ukuran huruf ini. Semuanya dalam dp. */
    private static boolean muat(String judul, int huruf, int lebar, int tinggi) {
        return lebar > 0 && StaticLayout.Builder.obtain(judul, 0, judul.length(), hurufJudul(huruf), lebar)
                .build().getHeight() <= tinggi;
    }

    /** Android mengecilkan huruf menurut tinggi saja, jadi batasnya dipilih agar kata terpanjang tidak terbelah. */
    private static int ukuranJudul(String judul, int lebar) {
        TextPaint p = hurufJudul(100);
        float kata = 0;
        for (String s : judul.split("\\s+")) kata = Math.max(kata, p.measureText(s) / 100);
        float muat = (lebar - 32) / kata; // 32 = jarak tepi kiri dan kanan
        return muat >= 30 ? R.layout.judul_30 : muat >= 22 ? R.layout.judul_22
                : muat >= 16 ? R.layout.judul_16 : muat >= 14 ? R.layout.judul_14 : muat >= 12 ? R.layout.judul_12 : R.layout.judul_10;
    }

    private static void kirim(Context c, NotificationManager n, Fakta f) {
        n.createNotificationChannel(new NotificationChannel(
                SALURAN, "Pengetahuan harian", NotificationManager.IMPORTANCE_DEFAULT));

        RemoteViews kecil = new RemoteViews(c.getPackageName(), R.layout.notif);
        kecil.setTextViewText(R.id.judul, f.judul);
        RemoteViews besar = new RemoteViews(c.getPackageName(), R.layout.notif_besar);
        besar.setTextViewText(R.id.judul, f.judul);
        besar.setTextViewText(R.id.isi, f.isi);
        Bitmap g = f.gambar(c, 2);
        besar.setImageViewBitmap(R.id.gambar, g);
        besar.setViewVisibility(R.id.gambar, g == null ? View.GONE : View.VISIBLE);

        n.notify(1, new Notification.Builder(c, SALURAN)
                .setSmallIcon(R.drawable.ikon_notif)
                .setColor(c.getColor(f.aksen()))
                .setSubText(f.wilayah())
                .setContentTitle(f.judul)
                .setContentText(f.isi)
                .setStyle(new Notification.DecoratedCustomViewStyle())
                .setCustomContentView(kecil)
                .setCustomBigContentView(besar)
                .setContentIntent(bukaAplikasi(c))
                // Isinya pengetahuan umum, jadi boleh terbaca tanpa membuka kunci.
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .build());
    }

    private static PendingIntent bukaAplikasi(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, LayarUtama.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static SharedPreferences simpanan(Context c) {
        return c.getSharedPreferences("selembar", Context.MODE_PRIVATE);
    }

    static boolean nyala(Context c) {
        return simpanan(c).getBoolean("nyala", true);
    }

    static void aturNyala(Context c, boolean nyala) {
        simpanan(c).edit().putBoolean("nyala", nyala).apply();
        segarkan(c);
    }

    static LocalTime jam(Context c) {
        return LocalTime.ofSecondOfDay(simpanan(c).getInt("menit", 7 * 60) * 60L);
    }

    static void aturJam(Context c, LocalTime jam) {
        // Jam baru masih akan tiba hari ini: kirim lagi pada jam itu. Sudah lewat: mulai besok.
        boolean lewat = !jam.isAfter(LocalTime.now());
        simpanan(c).edit()
                .putInt("menit", jam.toSecondOfDay() / 60)
                .putLong("terkirim", lewat ? LocalDate.now().toEpochDay() : -1)
                .apply();
        segarkan(c);
    }
}
