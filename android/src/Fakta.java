package io.github.wearevelra_tech.selembar;

import android.content.Context;
import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Scanner;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class Fakta {
    final String judul, isi, sumber;
    final boolean dunia;
    private final LocalDate hari;

    private Fakta(JSONObject o, LocalDate hari) throws JSONException {
        judul = o.getString("judul");
        isi = o.getString("isi");
        sumber = o.getString("sumber");
        dunia = o.getString("wilayah").equals("Dunia");
        this.hari = hari;
    }

    static Fakta untuk(Context c, LocalDate hari) {
        try (Scanner s = new Scanner(c.getAssets().open("fakta.json"), "UTF-8")) {
            JSONArray semua = new JSONArray(s.useDelimiter("\\A").next());
            return new Fakta(semua.getJSONObject(Jadwal.indeks(hari, semua.length())), hari);
        } catch (IOException | JSONException e) {
            throw new IllegalStateException("fakta.json di dalam APK rusak", e);
        }
    }

    String tanggal(String pola) {
        return hari.format(DateTimeFormatter.ofPattern(pola, new Locale("id", "ID")));
    }

    String wilayah() {
        return dunia ? "Pengetahuan dunia" : "Pengetahuan Indonesia";
    }

    /** Warna lembar hari ini, dan warna sisa lembar kemarin di atasnya. */
    int badan() { return dunia ? R.color.biru : R.color.merah; }
    int kepala() { return dunia ? R.color.merah : R.color.biru; }
    int sobek() { return dunia ? R.drawable.sobek_merah : R.drawable.sobek_biru; }
}
