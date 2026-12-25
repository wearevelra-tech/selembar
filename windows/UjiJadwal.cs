using System;

/// <summary>Dijalankan oleh rakit.mjs. Mencetak indeks fakta untuk 400 hari, dibandingkan dengan facts.js di sana.</summary>
static class UjiJadwal
{
    static void Main(string[] a)
    {
        var hari = new DateTime(2026, 12, 25);
        int ini = Jadwal.Hari(hari);

        Pastikan(!Jadwal.PerluKirim(hari.AddHours(6).AddMinutes(59), 7, -1), "belum jamnya");
        Pastikan(Jadwal.PerluKirim(hari.AddHours(7), 7, ini - 1), "tepat jamnya");
        Pastikan(!Jadwal.PerluKirim(hari.AddHours(9), 7, ini), "sekali sehari");
        Pastikan(Jadwal.PerluKirim(hari.AddHours(15), 7, ini - 1), "susulan kalau komputer mati paginya");
        Pastikan(Jadwal.PerluKirim(hari, 0, ini - 1), "jam 00.00");

        const string F = "{\"wilayah\":\"Dunia\",\"judul\":\"J\",\"isi\":\"I\",\"sumber\":\"https://s\",\"gambar\":\"g-1\"}";
        Pastikan(Daftar.Baca("[" + F + "," + F + "]", 2)[1][1] == "J", "daftar yang baik");
        foreach (string rusak in new[] { "", "null", "<!DOCTYPE html>", "[" + F + "]", "[" + F + "," + F, "[" + F + ",{}]", "[" + F + ",null]",
            "[" + F + "," + F.Replace("https", "file") + "]", "[" + F + "," + F.Replace("Dunia", "Mars") + "]", "[" + F + "," + F.Replace("\"J\"", "null") + "]", "[" + F + "," + F.Replace("g-1", "../g") + "]", "[" + F + "," + F.Replace("g-1", "g\\n") + "]" })
        {
            bool ditolak = false;
            try { Daftar.Baca(rusak, 2); }
            catch (Exception) { ditolak = true; }
            Pastikan(ditolak, "daftar rusak ditolak: " + rusak);
        }

        for (int i = 0; i < 400; i++) Console.WriteLine(Jadwal.Indeks(hari.AddDays(i).AddMinutes(1439), int.Parse(a[0])));
    }

    static void Pastikan(bool benar, string apa)
    {
        if (!benar) throw new Exception("Gagal: " + apa);
    }
}
