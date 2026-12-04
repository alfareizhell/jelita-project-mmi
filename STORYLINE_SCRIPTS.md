# Panduan Integrasi JavaScript (Bintang Per Level 1–10): Articulate Storyline 3.20

Dokumen ini adalah panduan untuk backend [`api/indexnew.js`](api/indexnew.js) yang dirancang khusus dan efektif untuk **menampilkan perolehan bintang (1–3) pada level yang sudah terlewati (Level 1 hingga Level 10)** di peta Storyline, tanpa mengubah rancangan awal (`api/index.js` dan `STORYLINE_SCRIPTS.md`).

Seluruh script sudah dilengkapi **deteksi host otomatis**:
- Jika dibuka di `localhost` / `127.0.0.1` -> otomatis mengarah ke `http://localhost:3000` (atau origin localhost port 3000).
- Jika dibuka di `https://jelita.alfareizhel.my.id` (atau preview `*.vercel.app`) -> otomatis memakai origin tersebut.
- Jika dibuka dari lokasi lain (mis. `file://` atau LMS) -> otomatis fallback ke host utama `https://jelita.alfareizhel.my.id`.

---

## 🗄️ Cara Kerja Sistem Bintang di `api/indexnew.js`

1. **Penyimpanan di MongoDB (`players`):**
   - Menyimpan field `level1Stars` s.d `level10Stars` (`Number`, default `0`) yang otomatis tersinkronisasi dengan `levelProgress` (`{ score, stars }`).
   - Tetap menjaga logika **anti-farming**: jika siswa mengulang level yang sudah dilewati, bintang & skor yang disimpan hanya diambil nilai tertingginya.
2. **Hanya untuk Level yang Telah Terlewati:**
   - Server dan script Storyline otomatis mengirim/mengisi nilai bintang (`1`, `2`, atau `3`) **hanya untuk level yang sudah terlewati** (`level < unlockedLevel`).
   - Level yang belum terlewati akan bernilai `0`, sehingga ikon bintang pada peta tetap tersembunyi/kosong sampai siswa menamatkan level tersebut.
3. **Kompatibel dengan Data Lama:**
   - Pemain yang datanya sudah tersimpan lewat `api/index.js` sebelumnya akan otomatis di-sinkronkan `level1Stars`–`level10Stars`-nya dari `levelProgress` saat login berikutnya.

---

## 📋 Daftar Variabel Storyline

Pastikan Anda membuat variabel berikut di Storyline (**Project Variables**):

### A. Variabel Utama (Rancangan Awal)
| Nama Variabel | Tipe Data | Nilai Awal | Keterangan |
| :--- | :--- | :--- | :--- |
| `InputAbsen` | Number | `0` | Nilai dari Numeric Entry di slide Login |
| `InputNama` | Text | `""` | Nilai dari Text Entry di slide Login |
| `LevelTertinggi` | Number | `1` | Pembuka gembok level 1–10 (`11` = semua tamat) |
| `LevelAktif` | Number | `1` | Level yang sedang dimainkan saat ini (1 s.d 10) |
| `SkorLevelIni` | Number | `0` | Skor yang diperoleh di akhir level saat ini |
| `BintangLevelIni` | Number | `0` | Bintang (`1`/`2`/`3`) yang diperoleh di akhir level saat ini |
| `SkorEasy` | Number | `0` | Akumulasi skor Mode Easy (Level 1–5) |
| `SkorMedium` | Number | `0` | Akumulasi skor Mode Medium (Level 6–8) |
| `SkorHard` | Number | `0` | Akumulasi skor Mode Hard (Level 9–10) |
| `TotalSkorGlobal` | Number | `0` | Penjumlahan skor keseluruhan |
| `TotalBintangGlobal` | Number | `0` | Total bintang keseluruhan |
| `RataRataKelas` | Number | `0` | Rata-rata total skor seluruh siswa |
| `PersenBanding` | Number | `0` | Selisih persentase skor siswa vs rata-rata kelas |
| `TeksPerbandingan` | Text | `""` | Kalimat perbandingan siap tampil |
| `StatusSinkron` | Number | `0` | Indikator API: `0` = Loading, `1` = Sukses, `2` = Gagal |

### B. Variabel Bintang Per Level (Level 1–10)
| Nama Variabel | Tipe Data | Nilai Awal | Keterangan |
| :--- | :--- | :--- | :--- |
| `BintangLevel1` | Number | `0` | Bintang Level 1 (`0` = belum lewat, `1`/`2`/`3` = sudah lewat) |
| `BintangLevel2` | Number | `0` | Bintang Level 2 (`0`–`3`) |
| `BintangLevel3` | Number | `0` | Bintang Level 3 (`0`–`3`) |
| `BintangLevel4` | Number | `0` | Bintang Level 4 (`0`–`3`) |
| `BintangLevel5` | Number | `0` | Bintang Level 5 (`0`–`3`) |
| `BintangLevel6` | Number | `0` | Bintang Level 6 (`0`–`3`) |
| `BintangLevel7` | Number | `0` | Bintang Level 7 (`0`–`3`) |
| `BintangLevel8` | Number | `0` | Bintang Level 8 (`0`–`3`) |
| `BintangLevel9` | Number | `0` | Bintang Level 9 (`0`–`3`) |
| `BintangLevel10` | Number | `0` | Bintang Level 10 (`0`–`3`) |

---

## ⭐ Cara Menampilkan Bintang di Peta Level Storyline

Pada slide **Peta / Pilih Level** di Storyline, cukup atur **States** pada objek gambar bintang di setiap level (misal `BadgeBintangLv1` dengan state: `Hidden` / `Normal`, `1Bintang`, `2Bintang`, `3Bintang`), lalu tambahkan trigger **When timeline starts on this slide**:
- `Change state of BadgeBintangLv1 to "1Bintang" if BintangLevel1 == 1`
- `Change state of BadgeBintangLv1 to "2Bintang" if BintangLevel1 == 2`
- `Change state of BadgeBintangLv1 to "3Bintang" if BintangLevel1 == 3`
*(Jika `BintangLevel1 == 0`, state tetap `Hidden` / kosong — sehingga bintang otomatis hanya tampil pada level yang sudah terlewati!)*

Untuk menampilkan nilai teks di Text Box lain, tetap gunakan `%...%` seperti biasa:
`%InputNama%`, `%TotalSkorGlobal%`, `%TotalBintangGlobal%`, `%SkorEasy%`, `%SkorMedium%`, `%SkorHard%`, `%TeksPerbandingan%`.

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

  const savedAbsen = localStorage.getItem("savedAbsen");
  const savedNama = localStorage.getItem("savedNama");

  if (savedAbsen && Number(savedAbsen) > 0) {
    player.SetVar("InputAbsen", Number(savedAbsen));
    if (savedNama) {
      player.SetVar("InputNama", savedNama);
    }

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
        const unlocked = d.unlockedLevel || 1;

        player.SetVar("InputNama", d.nickname || savedNama || "");
        player.SetVar("LevelTertinggi", unlocked);
        player.SetVar("SkorEasy", d.easyScore || 0);
        player.SetVar("SkorMedium", d.mediumScore || 0);
        player.SetVar("SkorHard", d.hardScore || 0);
        player.SetVar("TotalSkorGlobal", d.totalScore || 0);
        player.SetVar("TotalBintangGlobal", d.totalStars || 0);
        player.SetVar("RataRataKelas", d.classAverage || 0);
        player.SetVar("PersenBanding", d.diffPercent || 0);
        player.SetVar("TeksPerbandingan", d.comparisonText || "");

        // Isi bintang hanya untuk level yang telah terlewati (lvl < unlockedLevel)
        for (let lvl = 1; lvl <= 10; lvl++) {
          const stars = lvl < unlocked ? (d["level" + lvl + "Stars"] || 0) : 0;
          player.SetVar("BintangLevel" + lvl, stars);
        }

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
      const unlocked = d.unlockedLevel || 1;

      localStorage.setItem("savedAbsen", String(d.absen));
      localStorage.setItem("savedNama", d.nickname || nama);

      player.SetVar("InputAbsen", d.absen);
      player.SetVar("InputNama", d.nickname || nama);
      player.SetVar("LevelTertinggi", unlocked);
      player.SetVar("SkorEasy", d.easyScore || 0);
      player.SetVar("SkorMedium", d.mediumScore || 0);
      player.SetVar("SkorHard", d.hardScore || 0);
      player.SetVar("TotalSkorGlobal", d.totalScore || 0);
      player.SetVar("TotalBintangGlobal", d.totalStars || 0);
      player.SetVar("RataRataKelas", d.classAverage || 0);
      player.SetVar("PersenBanding", d.diffPercent || 0);
      player.SetVar("TeksPerbandingan", d.comparisonText || "");

      // Isi bintang hanya untuk level yang telah terlewati (lvl < unlockedLevel)
      for (let lvl = 1; lvl <= 10; lvl++) {
        const stars = lvl < unlocked ? (d["level" + lvl + "Stars"] || 0) : 0;
        player.SetVar("BintangLevel" + lvl, stars);
      }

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
- Pastikan `LevelAktif` (`1`–`10`), `SkorLevelIni`, dan `BintangLevelIni` (`1`/`2`/`3`) sudah terisi sebelum trigger ini dijalankan.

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
      const unlocked = d.unlockedLevel || 1;

      player.SetVar("LevelTertinggi", unlocked);
      player.SetVar("SkorEasy", d.easyScore || 0);
      player.SetVar("SkorMedium", d.mediumScore || 0);
      player.SetVar("SkorHard", d.hardScore || 0);
      player.SetVar("TotalSkorGlobal", d.totalScore || 0);
      player.SetVar("TotalBintangGlobal", d.totalStars || 0);
      player.SetVar("RataRataKelas", d.classAverage || 0);
      player.SetVar("PersenBanding", d.diffPercent || 0);
      player.SetVar("TeksPerbandingan", d.comparisonText || "");

      // Perbarui bintang untuk level yang telah terlewati (lvl < unlockedLevel)
      for (let lvl = 1; lvl <= 10; lvl++) {
        const stars = lvl < unlocked ? (d["level" + lvl + "Stars"] || 0) : 0;
        player.SetVar("BintangLevel" + lvl, stars);
      }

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

## ⚙️ Cara Menjalankan & Mengaktifkan `api/indexnew.js`

Karena rancangan awal (`api/index.js`) tetap dipertahankan:
1. **Uji Coba Lokal:**
   ```bash
   node api/indexnew.js
   ```
2. **Mengaktifkan di Vercel:**
   Ubah tujuan rewrite di `vercel.json` dari `"/api/index.js"` menjadi `"/api/indexnew.js"` saat Anda siap menggunakan sistem bintang per level ini di production.
