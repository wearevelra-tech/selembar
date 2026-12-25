using System;

/// <summary>Aturan waktu, tanpa jendela dan notifikasi, supaya bisa diuji sendiri.</summary>
static class Jadwal
{
    /// <summary>Nomor hari sejak 1 Januari 1970 menurut jam setempat.</summary>
    public static int Hari(DateTime kini)
    {
        return (kini.Date - new DateTime(1970, 1, 1)).Days;
    }

    static readonly int Mulai = Hari(new DateTime(2027, 1, 2));

    /// <summary>Lembar pertama Selembar. Hari sebelumnya bisa dibuka sampai sini.</summary>
    public static readonly DateTime Terbit = new DateTime(2026, 12, 25);

    /// <summary>Sama dengan indeks() di facts.js, jadi aplikasi dan situs menampilkan fakta yang sama.</summary>
    public static int Indeks(DateTime hari, int jumlah)
    {
        int selisih = Hari(hari) - Mulai;
        if (selisih < 0) jumlah = 60;
        return (selisih % jumlah + jumlah) % jumlah;
    }

    public static bool PerluKirim(DateTime kini, int jam, int hariTerkirim)
    {
        return kini.Hour >= jam && hariTerkirim != Hari(kini);
    }
}
