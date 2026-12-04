const path = require('path');
const dns = require('dns');

// Solusi anti-gagal untuk querySrv ECONNREFUSED MongoDB Atlas pada DNS lokal Windows
if (process.platform === 'win32' && !process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (e) {
    // Abaikan jika tidak diizinkan di runtime tertentu
  }
}

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
const LEVEL_NUMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// ==========================================
// MIDDLEWARE
// ==========================================
app.use(cors({ origin: '*' }));
app.use(express.json());

// Normalisasi multiple slashes pada path URL (mis. //api/login -> /api/login)
app.use((req, res, next) => {
  const qIndex = req.url.indexOf('?');
  const pathname = qIndex >= 0 ? req.url.slice(0, qIndex) : req.url;
  if (pathname.includes('//')) {
    const query = qIndex >= 0 ? req.url.slice(qIndex) : '';
    req.url = pathname.replace(/\/{2,}/g, '/') + query;
  }
  next();
});

// Sajikan file statis dari folder public (game Storyline & leaderboard)
app.use(express.static(path.join(__dirname, '../public')));

// Redirect root '/' ke halaman game Storyline
app.get('/', (req, res) => {
  res.redirect('/game/');
});

// ==========================================
// MONGODB GLOBAL CACHED CONNECTION (SERVERLESS READY)
// ==========================================
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function connectToDatabase() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('Please define the MONGODB_URI environment variable in .env');
    }

    cached.promise = mongoose.connect(mongoUri, opts).then((mongooseInstance) => {
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

// Middleware untuk memastikan koneksi database aktif pada setiap request API (/api/*)
app.use('/api', async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    console.error('Database connection error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal terhubung ke database MongoDB',
      error: error.message
    });
  }
});

// ==========================================
// MONGOOSE SCHEMA & MODEL
// ==========================================
const levelStarsSchemaFields = {};
for (const lvl of LEVEL_NUMS) {
  levelStarsSchemaFields[`level${lvl}Stars`] = {
    type: Number,
    default: 0
  };
}

const playerSchema = new mongoose.Schema(
  {
    absen: {
      type: Number,
      required: true,
      unique: true,
      index: true
    },
    nickname: {
      type: String,
      required: true,
      trim: true
    },
    unlockedLevel: {
      type: Number,
      default: 1
    },
    levelProgress: {
      type: Map,
      of: new mongoose.Schema(
        {
          score: { type: Number, default: 0 },
          stars: { type: Number, default: 0 }
        },
        { _id: false }
      ),
      default: {}
    },
    ...levelStarsSchemaFields,
    easyScore: {
      type: Number,
      default: 0
    },
    mediumScore: {
      type: Number,
      default: 0
    },
    hardScore: {
      type: Number,
      default: 0
    },
    totalScore: {
      type: Number,
      default: 0
    },
    totalStars: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true,
    collection: 'players'
  }
);

const Player = mongoose.models.Player || mongoose.model('Player', playerSchema);

// ==========================================
// HELPER: SINKRONISASI BINTANG LEVEL 1-10 & REKALKULASI SKOR
// ==========================================
function syncAndRecalculatePlayer(player) {
  if (!player.levelProgress) {
    player.levelProgress = new Map();
  }

  let easyScore = 0;
  let mediumScore = 0;
  let hardScore = 0;
  let totalStars = 0;

  for (const lvl of LEVEL_NUMS) {
    const key = String(lvl);
    const prog = player.levelProgress.get(key);
    const progScore = prog ? Number(prog.score) || 0 : 0;
    const progStars = prog ? Number(prog.stars) || 0 : 0;
    const fieldStars = Number(player[`level${lvl}Stars`]) || 0;
    const bestStars = Math.max(progStars, fieldStars);

    if (player[`level${lvl}Stars`] !== bestStars) {
      player[`level${lvl}Stars`] = bestStars;
    }

    if (prog && progStars !== bestStars) {
      player.levelProgress.set(key, { score: progScore, stars: bestStars });
    } else if (!prog && bestStars > 0) {
      player.levelProgress.set(key, { score: 0, stars: bestStars });
    }

    if (lvl <= 5) {
      easyScore += progScore;
    } else if (lvl <= 8) {
      mediumScore += progScore;
    } else {
      hardScore += progScore;
    }
    totalStars += bestStars;
  }

  if (player.easyScore !== easyScore) player.easyScore = easyScore;
  if (player.mediumScore !== mediumScore) player.mediumScore = mediumScore;
  if (player.hardScore !== hardScore) player.hardScore = hardScore;
  if (player.totalStars !== totalStars) player.totalStars = totalStars;

  const totalScore = easyScore + mediumScore + hardScore;
  if (player.totalScore !== totalScore) player.totalScore = totalScore;
}

function buildLevelStarsPayload(playerObj) {
  const individualFields = {};
  const levelStars = {};
  const unlockedLevel = Number(playerObj.unlockedLevel) || 1;
  const rawProgress = playerObj.levelProgress instanceof Map
    ? Object.fromEntries(playerObj.levelProgress)
    : (playerObj.levelProgress || {});

  for (const lvl of LEVEL_NUMS) {
    const key = String(lvl);
    const prog = rawProgress[key];
    const progStars = prog ? Number(prog.stars) || 0 : 0;
    const fieldStars = Number(playerObj[`level${lvl}Stars`]) || 0;
    const bestStars = Math.max(progStars, fieldStars);

    // Hanya tampilkan bintang untuk level yang sudah terlewati (< unlockedLevel)
    const visibleStars = lvl < unlockedLevel ? bestStars : 0;

    individualFields[`level${lvl}Stars`] = visibleStars;
    levelStars[key] = visibleStars;
  }

  return { individualFields, levelStars, rawProgress };
}

function formatPlayerResponse(player, classStats) {
  const { individualFields, levelStars, rawProgress } = buildLevelStarsPayload(player);

  return {
    absen: player.absen,
    nickname: player.nickname,
    unlockedLevel: player.unlockedLevel,
    ...individualFields,
    levelStars,
    levelProgress: rawProgress,
    easyScore: player.easyScore,
    mediumScore: player.mediumScore,
    hardScore: player.hardScore,
    totalScore: player.totalScore,
    totalStars: player.totalStars,
    classAverage: classStats.classAverage,
    diffPercent: classStats.diffPercent,
    comparisonText: classStats.comparisonText
  };
}

// ==========================================
// HELPER: CALCULATE CLASS STATS
// ==========================================
async function calculateClassStats(playerTotalScore = 0) {
  const stats = await Player.aggregate([
    {
      $group: {
        _id: null,
        avgTotal: { $avg: '$totalScore' }
      }
    }
  ]);

  const classAverage = stats.length > 0 && stats[0].avgTotal !== null
    ? Math.round(stats[0].avgTotal)
    : 0;

  let diffPercent = 0;
  if (classAverage > 0) {
    diffPercent = Math.round(((playerTotalScore - classAverage) / classAverage) * 100);
  }

  let comparisonText = 'Skor kamu tepat berada di rata-rata kelas!';
  if (diffPercent > 0) {
    comparisonText = `Skor kamu lebih tinggi ${diffPercent}% dari rata-rata kelas!`;
  } else if (diffPercent < 0) {
    comparisonText = `Skor kamu ${Math.abs(diffPercent)}% di bawah rata-rata kelas. Ayo tingkatkan!`;
  }

  return { classAverage, diffPercent, comparisonText };
}

// ==========================================
// ENDPOINT 1: POST /api/login
// ==========================================
app.post('/api/login', async (req, res) => {
  try {
    const { absen, nickname } = req.body;
    const absenNum = Number(absen);

    if (!absenNum || isNaN(absenNum) || absenNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Nomor absen harus berupa angka lebih dari 0'
      });
    }

    let player = await Player.findOne({ absen: absenNum });
    const trimmedNickname = typeof nickname === 'string' ? nickname.trim() : '';

    if (!player) {
      player = new Player({
        absen: absenNum,
        nickname: trimmedNickname || `Siswa-${absenNum}`,
        unlockedLevel: 1,
        levelProgress: {}
      });
      syncAndRecalculatePlayer(player);
      await player.save();
    } else {
      if (trimmedNickname && trimmedNickname !== player.nickname) {
        player.nickname = trimmedNickname;
      }
      syncAndRecalculatePlayer(player);
      if (player.isModified()) {
        await player.save();
      }
    }

    const classStats = await calculateClassStats(player.totalScore);

    return res.status(200).json({
      success: true,
      data: formatPlayerResponse(player, classStats)
    });
  } catch (error) {
    console.error('Error on POST /api/login:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server',
      error: error.message
    });
  }
});

// ==========================================
// ENDPOINT 2: POST /api/save
// ==========================================
app.post('/api/save', async (req, res) => {
  try {
    const { absen, level, score, stars } = req.body;
    const absenNum = Number(absen);
    const levelNum = Number(level);
    const scoreNum = Number(score) || 0;
    const starsNum = Number(stars) || 0;

    if (!absenNum || isNaN(absenNum) || absenNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Nomor absen harus berupa angka lebih dari 0'
      });
    }

    if (!levelNum || isNaN(levelNum) || levelNum < 1 || levelNum > 10) {
      return res.status(400).json({
        success: false,
        message: 'Level harus berupa angka antara 1 sampai 10'
      });
    }

    const player = await Player.findOne({ absen: absenNum });
    if (!player) {
      return res.status(404).json({
        success: false,
        message: 'Pemain tidak ditemukan'
      });
    }

    if (!player.levelProgress) {
      player.levelProgress = new Map();
    }

    // Logika Anti-Farming: Simpan skor dan bintang tertinggi untuk level ini
    const levelKey = String(levelNum);
    const currentProgress = player.levelProgress.get(levelKey);
    const currentBestScore = currentProgress ? Number(currentProgress.score) || 0 : 0;
    const currentBestStars = Math.max(
      currentProgress ? Number(currentProgress.stars) || 0 : 0,
      Number(player[`level${levelNum}Stars`]) || 0
    );

    const bestScore = Math.max(currentBestScore, scoreNum);
    const bestStars = Math.max(currentBestStars, starsNum);

    player.levelProgress.set(levelKey, { score: bestScore, stars: bestStars });
    player[`level${levelNum}Stars`] = bestStars;

    // Sinkronkan bintang level 1-10 & hitung ulang skor per mode + total
    syncAndRecalculatePlayer(player);

    // Logika Unlock Level
    if (levelNum >= player.unlockedLevel && player.unlockedLevel <= 10) {
      player.unlockedLevel = levelNum + 1;
    }

    await player.save();

    const classStats = await calculateClassStats(player.totalScore);

    return res.status(200).json({
      success: true,
      data: formatPlayerResponse(player, classStats)
    });
  } catch (error) {
    console.error('Error on POST /api/save:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server',
      error: error.message
    });
  }
});

// ==========================================
// ENDPOINT 3: GET /api/leaderboard
// ==========================================
app.get('/api/leaderboard', async (req, res) => {
  try {
    const levelSelectFields = LEVEL_NUMS.map((lvl) => `level${lvl}Stars`).join(' ');
    const players = await Player.find({})
      .sort({ totalScore: -1, updatedAt: 1 })
      .select(`absen nickname unlockedLevel levelProgress ${levelSelectFields} easyScore mediumScore hardScore totalScore totalStars updatedAt createdAt`)
      .lean();

    const totalPlayers = players.length;
    let classAverage = 0;
    let avgEasy = 0;
    let avgMedium = 0;
    let avgHard = 0;

    const formattedPlayers = players.map((p) => {
      const { individualFields, levelStars } = buildLevelStarsPayload(p);
      return {
        ...p,
        ...individualFields,
        levelStars
      };
    });

    if (totalPlayers > 0) {
      const sumTotal = formattedPlayers.reduce((sum, p) => sum + (p.totalScore || 0), 0);
      const sumEasy = formattedPlayers.reduce((sum, p) => sum + (p.easyScore || 0), 0);
      const sumMedium = formattedPlayers.reduce((sum, p) => sum + (p.mediumScore || 0), 0);
      const sumHard = formattedPlayers.reduce((sum, p) => sum + (p.hardScore || 0), 0);

      classAverage = Math.round(sumTotal / totalPlayers);
      avgEasy = Math.round(sumEasy / totalPlayers);
      avgMedium = Math.round(sumMedium / totalPlayers);
      avgHard = Math.round(sumHard / totalPlayers);
    }

    return res.status(200).json({
      success: true,
      stats: {
        classAverage,
        avgEasy,
        avgMedium,
        avgHard,
        totalPlayers
      },
      data: formattedPlayers
    });
  } catch (error) {
    console.error('Error on GET /api/leaderboard:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server',
      error: error.message
    });
  }
});

// ==========================================
// EXPORTS & LOCAL SERVER LISTENER
// ==========================================
module.exports = app;

if (process.env.NODE_ENV !== 'production' && require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server (indexnew.js) running locally on http://localhost:${PORT}`);
  });
}
