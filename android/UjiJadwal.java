package io.github.wearevelra_tech.selembar;

import java.time.*;

/** Dijalankan oleh rakit.mjs. Mencetak indeks fakta untuk 400 hari, dibandingkan dengan facts.js di sana. */
class UjiJadwal {
    public static void main(String[] a) {
        ZoneId wib = ZoneId.of("Asia/Jakarta");
        LocalDate hari = LocalDate.of(2026, 12, 25);
        LocalTime tujuh = LocalTime.of(7, 0);

        assert !Jadwal.perluKirim(hari.atTime(6, 59), tujuh, -1) : "belum jamnya";
        assert Jadwal.perluKirim(hari.atTime(7, 0), tujuh, hari.toEpochDay() - 1) : "tepat jamnya";
        assert !Jadwal.perluKirim(hari.atTime(9, 0), tujuh, hari.toEpochDay()) : "sekali sehari";
        assert Jadwal.perluKirim(hari.atTime(15, 0), tujuh, hari.toEpochDay() - 1) : "susulan kalau HP mati paginya";

        assert Jadwal.berikutnya(hari.atTime(0, 0).atZone(wib), tujuh).equals(hari.atTime(7, 0).atZone(wib));
        assert Jadwal.berikutnya(hari.atTime(7, 0).atZone(wib), tujuh).equals(hari.plusDays(1).atStartOfDay(wib));
        assert Jadwal.berikutnya(hari.atTime(23, 59).atZone(wib), LocalTime.MIDNIGHT).equals(hari.plusDays(1).atStartOfDay(wib));

        for (int i = 0; i < 400; i++) System.out.println(Jadwal.indeks(hari.plusDays(i), Integer.parseInt(a[0])));
    }
}
