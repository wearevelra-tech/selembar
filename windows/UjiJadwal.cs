using System;

/// <summary>Dijalankan oleh rakit.mjs. Mencetak nomor hari untuk 400 hari, dibandingkan dengan facts.js di sana.</summary>
static class UjiJadwal
{
    static void Main()
    {
        var hari = new DateTime(2026, 12, 25);
        int ini = Jadwal.Hari(hari);

        Pastikan(!Jadwal.PerluKirim(hari.AddHours(6).AddMinutes(59), 7, -1), "belum jamnya");
        Pastikan(Jadwal.PerluKirim(hari.AddHours(7), 7, ini - 1), "tepat jamnya");
        Pastikan(!Jadwal.PerluKirim(hari.AddHours(9), 7, ini), "sekali sehari");
        Pastikan(Jadwal.PerluKirim(hari.AddHours(15), 7, ini - 1), "susulan kalau komputer mati paginya");
        Pastikan(Jadwal.PerluKirim(hari, 0, ini - 1), "jam 00.00");

        for (int i = 0; i < 400; i++) Console.WriteLine(Jadwal.Hari(hari.AddDays(i).AddMinutes(1439)));
    }

    static void Pastikan(bool benar, string apa)
    {
        if (!benar) throw new Exception("Gagal: " + apa);
    }
}
