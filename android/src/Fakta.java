package io.github.wearevelra_tech.selembar;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Scanner;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class Fakta {
    final String judul, isi, sumber, gambar;
    final boolean dunia;
    private final LocalDate hari;

    private Fakta(JSONObject o, LocalDate hari) throws JSONException {
        judul = o.getString("judul");
        isi = o.getString("isi");
        sumber = o.getString("sumber");
        gambar = o.getString("gambar");
        dunia = o.getString("wilayah").equals("Dunia");
        this.hari = hari;
    }

    static Fakta untuk(Context c, LocalDate hari) {
        try {
            JSONArray semua = daftar(c);
            return new Fakta(semua.getJSONObject(Jadwal.indeks(hari, semua.length())), hari);
        } catch (IOException | JSONException e) {
            throw new IllegalStateException("fakta.json di dalam APK rusak", e);
        }
    }

    /** Daftar terakhir dari situs. Kalau belum ada atau rusak: daftar bawaan APK. */
    private static JSONArray daftar(Context c) throws IOException, JSONException {
        JSONArray bawaan = new JSONArray(baca(c.getAssets().open("fakta.json")));
        try {
            return periksa(baca(Files.newInputStream(simpanan(c).toPath())), bawaan.length());
        } catch (IOException | JSONException e) {
            return bawaan;
        }
    }

    /** Dipanggil dengan isi fakta.json dari situs. Yang rusak ditolak, jadi yang tersimpan selalu bisa dipakai. */
    static void simpan(Context c, String teks) throws IOException, JSONException {
        periksa(teks, new JSONArray(baca(c.getAssets().open("fakta.json"))).length());
        Files.write(simpanan(c).toPath(), teks.getBytes("UTF-8"));
    }

    /** Daftarnya hanya boleh bertambah: daftar yang lebih pendek menggeser tanggal semua fakta. */
    private static JSONArray periksa(String teks, int paling) throws JSONException {
        JSONArray semua = new JSONArray(teks);
        if (semua.length() < paling) throw new JSONException("Hanya " + semua.length() + " fakta");
        for (int i = 0; i < semua.length(); i++) {
            JSONObject o = semua.getJSONObject(i);
            if (o.getString("judul").isEmpty() || o.getString("isi").isEmpty()
                    || !o.getString("sumber").startsWith("https://")
                    || !o.getString("wilayah").matches("Indonesia|Dunia")
                    || !o.getString("gambar").matches("[a-z0-9-]+")) // dipakai sebagai nama berkas
                throw new JSONException("Fakta " + i + " rusak");
        }
        return semua;
    }

    static String baca(InputStream dari) {
        try (Scanner s = new Scanner(dari, "UTF-8").useDelimiter("\\A")) {
            return s.hasNext() ? s.next() : "";
        }
    }

    private static File simpanan(Context c) {
        return new File(c.getFilesDir(), "fakta.json");
    }

    /** Gambar yang belum ada di APK maupun di simpanan. */
    static Set<String> gambarBaru(Context c, String teks) throws IOException, JSONException {
        Set<String> nama = new LinkedHashSet<>();
        JSONArray semua = periksa(teks, 1);
        for (int i = 0; i < semua.length(); i++) nama.add(semua.getJSONObject(i).getString("gambar"));
        for (String s : c.getAssets().list("")) nama.remove(s.replace(".png", ""));
        nama.removeIf(s -> berkasGambar(c, s).exists());
        return nama;
    }

    static File berkasGambar(Context c, String nama) {
        return new File(c.getFilesDir(), nama + ".png");
    }

    /** Null kalau gambarnya tidak terbaca: lembarnya tetap tampil. `bagi` 2 berarti setengah ukuran asli. */
    Bitmap gambar(Context c, int bagi) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inSampleSize = bagi;
        File b = berkasGambar(c, gambar);
        try (InputStream s = b.exists() ? Files.newInputStream(b.toPath()) : c.getAssets().open(gambar + ".png")) {
            return BitmapFactory.decodeStream(s, null, o);
        } catch (IOException e) {
            return null;
        }
    }

    String tanggal(String pola) {
        return hari.format(DateTimeFormatter.ofPattern(pola, new Locale("id", "ID")));
    }

    String wilayah() {
        return dunia ? "Pengetahuan dunia" : "Pengetahuan Indonesia";
    }

    /** Satu warna per lembar: merah dan biru yang berdampingan melelahkan mata. */
    int aksen() { return dunia ? R.color.biru : R.color.merah; }
    /** Warna angka di layar aplikasi, lebih terang saat tampilannya gelap. */
    int angka() { return dunia ? R.color.layar_biru : R.color.layar_merah; }
    int sobek() { return dunia ? R.drawable.sobek_biru : R.drawable.sobek_merah; }
}
