using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

/// <summary>Isi fakta.json, tanpa jendela dan jaringan, supaya bisa diuji sendiri.</summary>
static class Daftar
{
    /// <summary>Tiap baris: wilayah, judul, isi, sumber, gambar. Daftar yang rusak menimbulkan galat.</summary>
    /// <param name="paling">Daftarnya hanya boleh bertambah: daftar yang lebih pendek menggeser tanggal semua fakta.</param>
    public static string[][] Baca(string teks, int paling)
    {
        var semua = new JavaScriptSerializer().Deserialize<Dictionary<string, string>[]>(teks);
        if (semua == null || semua.Length < paling) throw new InvalidDataException("Daftar fakta terlalu pendek");
        string[][] f = semua.Select(o => new[] { o["wilayah"], o["judul"], o["isi"], o["sumber"], o["gambar"] }).ToArray();
        if (f.Any(b => b.Any(string.IsNullOrEmpty) || !(b[0] == "Indonesia" || b[0] == "Dunia") || !b[3].StartsWith("https://", StringComparison.Ordinal)
            || !Regex.IsMatch(b[4], @"\A[a-z0-9-]+\z"))) // dipakai sebagai nama berkas
            throw new InvalidDataException("Ada fakta yang rusak");
        return f;
    }
}
