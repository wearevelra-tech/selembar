using System;

/// <summary>Aturan waktu, tanpa jendela dan notifikasi, supaya bisa diuji sendiri.</summary>
static class Jadwal
{
    /// <summary>Nomor hari sejak 1 Januari 1970 menurut jam setempat, sama dengan facts.js.</summary>
    public static int Hari(DateTime kini)
    {
        return (kini.Date - new DateTime(1970, 1, 1)).Days;
    }

    public static bool PerluKirim(DateTime kini, int jam, int hariTerkirim)
    {
        return kini.Hour >= jam && hariTerkirim != Hari(kini);
    }
}
