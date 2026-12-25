package io.github.wearevelra_tech.selembar;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZonedDateTime;

/** Aturan waktu, tanpa Android, supaya bisa diuji di komputer. */
final class Jadwal {
    private static final LocalDate MULAI = LocalDate.of(2027, 1, 2);
    /** Lembar pertama Selembar. Hari sebelumnya bisa dibuka sampai sini. */
    static final LocalDate TERBIT = LocalDate.of(2026, 12, 25);

    /** Sama dengan indeks() di facts.js, jadi aplikasi dan situs menampilkan fakta yang sama. */
    static int indeks(LocalDate hari, int jumlah) {
        long selisih = hari.toEpochDay() - MULAI.toEpochDay();
        return (int) Math.floorMod(selisih, selisih < 0 ? 60L : jumlah);
    }

    static boolean perluKirim(LocalDateTime kini, LocalTime jam, long hariTerkirim) {
        return !kini.toLocalTime().isBefore(jam) && hariTerkirim != kini.toLocalDate().toEpochDay();
    }

    /** Yang lebih dulu: tengah malam (ganti lembar) atau jam notifikasi berikutnya. */
    static ZonedDateTime berikutnya(ZonedDateTime kini, LocalTime jam) {
        ZonedDateTime tengahMalam = kini.toLocalDate().plusDays(1).atStartOfDay(kini.getZone());
        ZonedDateTime notifikasi = kini.toLocalDate().atTime(jam).atZone(kini.getZone());
        return notifikasi.isAfter(kini) ? notifikasi : tengahMalam;
    }
}
