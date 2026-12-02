# Panduan Integrasi JavaScript: Articulate Storyline 3.20 ke Backend REST API

Dokumen ini berisi snippet JavaScript murni untuk dipasang pada trigger **Execute JavaScript** di Articulate Storyline 3.20.
Seluruh script sudah dilengkapi **deteksi host otomatis**:
- Jika dibuka di `localhost` / `127.0.0.1` -> otomatis mengarah ke `http://localhost:3000` (atau origin localhost port 3000).
- Jika dibuka di `https://jelita.alfareizhel.my.id` (atau preview `*.vercel.app`) -> otomatis memakai origin tersebut.
- Jika dibuka dari lokasi lain (mis. `file://` atau LMS) -> otomatis fallback ke host utama `https://jelita.alfareizhel.my.id`.

---

## 📋 Daftar Variabel Storyline

Pastikan Anda telah membuat variabel-variabel berikut di Storyline (**Project Variables**):

| Nama Variabel | Tipe Data | Nilai Awal | Keterangan |
| :--- | :--- | :--- | :--- |
| `InputAbsen` | Number | `0` | Nilai dari Numeric Entry di slide Login |
| `InputNama` | Text | `""` | Nilai dari Text Entry di slide Login |
| `LevelTertinggi` | Number | `1` | Pembuka gembok level 1–10 di peta petualangan |
| `LevelAktif` | Number | `1` | Level yang sedang dimainkan saat ini (1 s.d 10) |
| `SkorLevelIni` | Number | `0` | Skor yang diperoleh di akhir level saat ini |
| `BintangLevelIni` | Number | `0` | Jumlah bintang (1–3) di akhir level saat ini |
| `SkorEasy` | Number | `0` | Akumulasi skor khusus Mode Easy (Level 1–5) |
| `SkorMedium` | Number | `0` | Akumulasi skor khusus Mode Medium (Level 6–8) |
| `SkorHard` | Number | `0` | Akumulasi skor khusus Mode Hard (Level 9–10) |
| `TotalSkorGlobal` | Number | `0` | Penjumlahan skor keseluruhan (Easy + Med + Hard) |
| `TotalBintangGlobal` | Number | `0` | Total bintang yang dikumpulkan siswa |
| `RataRataKelas` | Number | `0` | Rata-rata total skor seluruh siswa di database |
| `PersenBanding` | Number | `0` | Selisih persentase skor siswa vs rata-rata kelas |
| `TeksPerbandingan` | Text | `""` | Kalimat perbandingan siap tampil |
| `StatusSinkron` | Number | `0` | Indikator API: `0` = Loading, `1` = Sukses, `2` = Gagal |

---

## 🏷️ Cara Menampilkan Variabel di Text Box Storyline

Untuk menampilkan nilai variabel secara dinamis di slide Storyline, cukup sisipkan nama variabel diapit tanda persen (`%...%`) di dalam Text Box:

| Teks di Text Box Storyline | Tampilan ke Siswa (Contoh) | Keterangan |
| :--- | :--- | :--- |
| `%InputNama% (Absen %InputAbsen%)` | `Budi Santoso (Absen 12)` | Nama & absen siswa |
| `%TeksPerbandingan%` | `Skor kamu lebih tinggi 25% dari rata-rata kelas!` | Kalimat perbandingan dinamis |
| `%TotalSkorGlobal% Poin` | `1450 Poin` | Akumulasi skor keseluruhan |
| `%RataRataKelas% Poin` | `1160 Poin` | Nilai rata-rata kelas |
| `%SkorEasy%` | `500` | Skor total Mode Easy (Lvl 1–5) |
| `%SkorMedium%` | `450` | Skor total Mode Medium (Lvl 6–8) |
| `%SkorHard%` | `500` | Skor total Mode Hard (Lvl 9–10) |
| `%TotalBintangGlobal% ⭐` | `28 ⭐` | Total perolehan bintang |

---

## 🚀 Snippet 1: Auto-Fill & Sinkronisasi Saat Slide Login Dimuat

### Pengaturan Trigger Storyline:
- **Action:** `Execute JavaScript`
- **When:** `Timeline starts`
- **On this slide:** `Slide Login`

```javascript
// Deteksi host otomatis: localhost vs jelita.alfareizhel.my.id
const API_BASE_URL = (function () {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return window.location.port === "3000"
      ? window.location.origin
      : "http://localhost:3000";
  }
  if (host === "jelita.alfareizhel.my.id" || host.endsWith(".vercel.app")) {
    return window.location.origin;
  }
  return "https://jelita.alfareizhel.my.id";
})();

(async function () {
  const player = GetPlayer();
  if (!player) return;

  // 1. Baca data login terakhir dari localStorage
  const savedAbsen = localStorage.getItem("savedAbsen");
  const savedNama = localStorage.getItem("savedNama");

  if (savedAbsen && Number(savedAbsen) > 0) {
    // Isi kotak input di slide agar siswa tidak perlu mengetik ulang
    player.SetVar("InputAbsen", Number(savedAbsen));
    if (savedNama) {
      player.SetVar("InputNama", savedNama);
    }

    // 2. Sinkronkan progres terbaru dari server di background
    try {
      player.SetVar("StatusSinkron", 0); // 0 = Loading

      const response = await fetch(`${API_BASE_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          absen: Number(savedAbsen),
          nickname: savedNama || ""
        })
      });

      if (!response.ok) throw new Error("Gagal mengambil data dari server (HTTP " + response.status + ")");

      const result = await response.json();
      if (result.success && result.data) {
        const d = result.data;
        player.SetVar("InputNama", d.nickname || savedNama || "");
        player.SetVar("LevelTertinggi", d.unlockedLevel || 1);
        player.SetVar("SkorEasy", d.easyScore || 0);
        player.SetVar("SkorMedium", d.mediumScore || 0);
        player.SetVar("SkorHard", d.hardScore || 0);
        player.SetVar("TotalSkorGlobal", d.totalScore || 0);
        player.SetVar("TotalBintangGlobal", d.totalStars || 0);
        player.SetVar("RataRataKelas", d.classAverage || 0);
        player.SetVar("PersenBanding", d.diffPercent || 0);
        player.SetVar("TeksPerbandingan", d.comparisonText || "");

        player.SetVar("StatusSinkron", 1); // 1 = Sukses
      }
    } catch (err) {
      console.warn("Auto-sync background gagal:", err.message);
      player.SetVar("StatusSinkron", 2); // 2 = Gagal/Offline
    }
  }
})();
```

---

## 🔑 Snippet 2: Tombol Masuk / Login

### Pengaturan Trigger Storyline:
- **Action:** `Execute JavaScript`
- **When:** `User clicks`
- **Object:** `Tombol Masuk / Login`
- *Tips Desain:* Tambahkan trigger Storyline kedua: `Jump to slide Menu Utama when StatusSinkron changes (if StatusSinkron == 1)`.

```javascript
// Deteksi host otomatis: localhost vs jelita.alfareizhel.my.id
const API_BASE_URL = (function () {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return window.location.port === "3000"
      ? window.location.origin
      : "http://localhost:3000";
  }
  if (host === "jelita.alfareizhel.my.id" || host.endsWith(".vercel.app")) {
    return window.location.origin;
  }
  return "https://jelita.alfareizhel.my.id";
})();

(async function () {
  const player = GetPlayer();
  if (!player) return;

  const absen = Number(player.GetVar("InputAbsen"));
  let nama = player.GetVar("InputNama");
  if (typeof nama === "string") nama = nama.trim();

  // Validasi Input Siswa
  if (!absen || isNaN(absen) || absen <= 0) {
    alert("Silakan masukkan Nomor Absen yang valid (angka > 0)!");
    player.SetVar("StatusSinkron", 2);
    return;
  }

  if (!nama || nama.length === 0) {
    nama = "Siswa-" + absen;
    player.SetVar("InputNama", nama);
  }

  player.SetVar("StatusSinkron", 0); // 0 = Loading

  try {
    const response = await fetch(`${API_BASE_URL}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        absen: absen,
        nickname: nama
      })
    });

    if (!response.ok) {
      let errMsg = "Gagal masuk ke server (HTTP " + response.status + ")";
      try {
        const errRes = await response.json();
        if (errRes && errRes.message) errMsg = errRes.message;
      } catch (_) {}
      throw new Error(errMsg);
    }

    const result = await response.json();
    if (result.success && result.data) {
      const d = result.data;

      // Simpan session siswa ke localStorage browser
      localStorage.setItem("savedAbsen", String(d.absen));
      localStorage.setItem("savedNama", d.nickname || nama);

      // Perbarui seluruh variabel Storyline
      player.SetVar("InputAbsen", d.absen);
      player.SetVar("InputNama", d.nickname || nama);
      player.SetVar("LevelTertinggi", d.unlockedLevel || 1);
      player.SetVar("SkorEasy", d.easyScore || 0);
      player.SetVar("SkorMedium", d.mediumScore || 0);
      player.SetVar("SkorHard", d.hardScore || 0);
      player.SetVar("TotalSkorGlobal", d.totalScore || 0);
      player.SetVar("TotalBintangGlobal", d.totalStars || 0);
      player.SetVar("RataRataKelas", d.classAverage || 0);
      player.SetVar("PersenBanding", d.diffPercent || 0);
      player.SetVar("TeksPerbandingan", d.comparisonText || "");

      player.SetVar("StatusSinkron", 1); // 1 = Sukses
    } else {
      throw new Error("Respon server tidak valid");
    }
  } catch (error) {
    console.error("Login gagal:", error);
    player.SetVar("StatusSinkron", 2); // 2 = Gagal
    alert("Koneksi gagal: " + error.message);
  }
})();
```

---

## 💾 Snippet 3: Simpan Progres di Akhir Level

### Pengaturan Trigger Storyline:
- **Action:** `Execute JavaScript`
- **When:** `Timeline starts`
- **On this layer:** `Layer Pop-up Selesai Level / Feedback Benar`

```javascript
// Deteksi host otomatis: localhost vs jelita.alfareizhel.my.id
const API_BASE_URL = (function () {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return window.location.port === "3000"
      ? window.location.origin
      : "http://localhost:3000";
  }
  if (host === "jelita.alfareizhel.my.id" || host.endsWith(".vercel.app")) {
    return window.location.origin;
  }
  return "https://jelita.alfareizhel.my.id";
})();

(async function () {
  const player = GetPlayer();
  if (!player) return;

  // Ambil nomor absen dari Storyline atau fallback ke localStorage
  let absen = Number(player.GetVar("InputAbsen"));
  if (!absen || isNaN(absen) || absen <= 0) {
    const saved = localStorage.getItem("savedAbsen");
    absen = saved ? Number(saved) : 0;
  }

  if (!absen || absen <= 0) {
    console.warn("Nomor absen tidak ditemukan. Progres level tidak dapat disimpan.");
    return;
  }

  const levelAktif = Number(player.GetVar("LevelAktif")) || 1;
  const skorLevelIni = Number(player.GetVar("SkorLevelIni")) || 0;
  const bintangLevelIni = Number(player.GetVar("BintangLevelIni")) || 0;

  player.SetVar("StatusSinkron", 0); // 0 = Loading

  try {
    const response = await fetch(`${API_BASE_URL}/api/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        absen: absen,
        level: levelAktif,
        score: skorLevelIni,
        stars: bintangLevelIni
      })
    });

    if (!response.ok) {
      let errMsg = "Gagal menyimpan skor level (HTTP " + response.status + ")";
      try {
        const errData = await response.json();
        if (errData && errData.message) errMsg = errData.message;
      } catch (_) {}
      throw new Error(errMsg);
    }

    const result = await response.json();
    if (result.success && result.data) {
      const d = result.data;

      // Update seluruh variabel Storyline dengan hasil kalkulasi terbaru dari server
      player.SetVar("LevelTertinggi", d.unlockedLevel || 1);
      player.SetVar("SkorEasy", d.easyScore || 0);
      player.SetVar("SkorMedium", d.mediumScore || 0);
      player.SetVar("SkorHard", d.hardScore || 0);
      player.SetVar("TotalSkorGlobal", d.totalScore || 0);
      player.SetVar("TotalBintangGlobal", d.totalStars || 0);
      player.SetVar("RataRataKelas", d.classAverage || 0);
      player.SetVar("PersenBanding", d.diffPercent || 0);
      player.SetVar("TeksPerbandingan", d.comparisonText || "");

      player.SetVar("StatusSinkron", 1); // 1 = Sukses
    } else {
      throw new Error("Respon server gagal diproses");
    }
  } catch (error) {
    console.error("Gagal simpan skor level:", error);
    player.SetVar("StatusSinkron", 2); // 2 = Gagal
  }
})();
```

---

## 🌐 Cara Menyematkan Halaman Leaderboard ke Storyline

1. Pada slide Storyline di mana Leaderboard ingin ditampilkan, pilih menu **Insert** > **Web Object**.
2. Masukkan alamat URL Web Object:
   ```text
   https://jelita.alfareizhel.my.id/leaderboard.html
   ```
   *(Catatan: Jika ingin mengetes lokal sebelum deploy, bisa arahkan sementara ke `http://localhost:3000/leaderboard.html` atau gunakan path relatif `/leaderboard.html` jika di-host di domain yang sama).*
3. Pilih opsi **Display in slide** agar halaman leaderboard tampil menyatu di dalam canvas slide game.
4. Karena halaman leaderboard membaca `savedAbsen` dari `localStorage`, data skor dan nama siswa akan otomatis tersorot (highlight) di podium atau tabel daftar ranking secara real-time!
