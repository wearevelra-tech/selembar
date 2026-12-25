package io.github.wearevelra_tech.selembar;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.net.Network;
import android.os.Build;
import android.os.Handler;
import android.util.Log;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;

/** Sekali sehari mengambil daftar fakta dan gambar barunya dari situs. Android yang memilih waktunya, saat HP tersambung ke internet. */
public class Pembaruan extends JobService {
    private static final String SITUS = "https://wearevelra-tech.github.io/selembar/";

    static void jadwalkan(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j.getPendingJob(1) != null) return; // memasang ulang akan mengulang hitungan harinya
        j.schedule(new JobInfo.Builder(1, new ComponentName(c, Pembaruan.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(TimeUnit.DAYS.toMillis(1))
                .setPersisted(true)
                .build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            boolean dapat = perbarui(Build.VERSION.SDK_INT >= 28 ? p.getNetwork() : null);
            new Handler(getMainLooper()).post(() -> {
                if (dapat) Selembar.segarkan(this);
                jobFinished(p, !dapat);
            });
        }).start();
        return true;
    }

    private boolean perbarui(Network n) {
        try {
            String teks = new String(Files.readAllBytes(ambil(n, "fakta.json")), "UTF-8");
            // Daftarnya baru disimpan setelah semua gambarnya ada. Yang sudah terunduh tidak diunduh lagi.
            for (String g : Fakta.gambarBaru(this, teks)) {
                Files.move(ambil(n, "gambar/" + g + ".png"), Fakta.berkasGambar(this, g).toPath());
            }
            Fakta.simpan(this, teks);
            return true;
        } catch (IOException | JSONException e) {
            Log.w("Selembar", "Daftar fakta belum terambil", e);
            return false;
        }
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true; // jaringan putus di tengah jalan: coba lagi nanti
    }

    private Path ambil(Network n, String nama) throws IOException {
        URL u = new URL(SITUS + nama);
        HttpURLConnection h = (HttpURLConnection) (n == null ? u.openConnection() : n.openConnection(u));
        h.setConnectTimeout(15000);
        h.setReadTimeout(15000);
        h.setRequestProperty("User-Agent", "Selembar"); // bawaannya menyebut merek dan tipe HP
        try {
            Path sementara = getCacheDir().toPath().resolve("unduhan");
            Files.copy(h.getInputStream(), sementara, StandardCopyOption.REPLACE_EXISTING);
            return sementara;
        } finally {
            h.disconnect();
        }
    }
}
