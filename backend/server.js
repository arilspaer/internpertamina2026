
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const cors = require("cors");
const bcrypt = require("bcrypt");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3001;

// Pastikan session secret tersedia
if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET belum diatur di file .env");
}

// ==========================================
// MIDDLEWARE
// ==========================================

// Konfigurasi CORS
app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  })
);

// Membaca request JSON
app.use(express.json());

// Konfigurasi session
app.use(
  session({
    name: "refueller.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 8,
    },
  })
);

// ==========================================
// 1. TES KONEKSI DATABASE
// ==========================================

app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database"
    );

    return res.json({
      status: "success",
      message: "Backend terhubung ke PostgreSQL",
      database: result.rows[0].database,
    });
  } catch (error) {
    console.error("Database error:", error.message);

    return res.status(500).json({
      message: "Koneksi database gagal",
    });
  }
});

// ==========================================
// 2. LOGIN
// ==========================================

app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Username dan password wajib diisi.",
      });
    }

    const result = await pool.query(
      `SELECT id, username, password_hash, role
       FROM public.users
       WHERE username = $1`,
      [username.trim()]
    );

    const user = result.rows[0];

    if (
      !user ||
      !(await bcrypt.compare(password, user.password_hash))
    ) {
      return res.status(401).json({
        message: "Username atau password salah.",
      });
    }

    // Membuat session baru setelah login berhasil
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
    };

    return res.json({
      message: "Login berhasil.",
      user: req.session.user,
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Terjadi kesalahan pada server.",
    });
  }
});

// ==========================================
// 3. MENGAMBIL DATA SESSION PENGGUNA
// ==========================================

app.get("/api/me", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Belum login.",
    });
  }

  return res.json({
    user: req.session.user,
  });
});

// ==========================================
// 4. MENGAMBIL DAFTAR KENDARAAN
// ==========================================

app.get("/api/vehicles", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, vehicle_code, created_at
       FROM public.vehicles
       ORDER BY vehicle_code ASC`
    );

    return res.json({
      message: "Data kendaraan berhasil diambil.",
      vehicles: result.rows,
    });
  } catch (error) {
    console.error("Get vehicles error:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil data kendaraan.",
    });
  }
});

// ==========================================
// 5. MENGAMBIL STATUS INSPEKSI KENDARAAN
// Khusus pengguna dengan role CRO
// ==========================================

app.get("/api/vehicles/status", async (req, res) => {
  // Periksa session login
  if (!req.session.user) {
    return res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
  }

  // Batasi endpoint ini untuk CRO
  if (req.session.user.role !== "CRO") {
    return res.status(403).json({
      message: "Akses hanya untuk CRO.",
    });
  }

  try {
    const result = await pool.query(`
      SELECT
        v.id,
        v.vehicle_code,

        i.id AS inspection_id,
        i.status AS inspection_status,
        i.inspection_date,
        i.general_notes,

        cro.username AS cro_username,

        reviewer.username AS reviewer_username,
        review.decision AS review_decision,
        review.review_notes,
        review.reviewed_at,

        CASE
          WHEN i.id IS NULL THEN 'checklist'
          WHEN i.status = 'pending' THEN 'pending'
          WHEN i.status = 'rejected' THEN 'rejected'
          WHEN i.status = 'approved' THEN 'ready'
          ELSE 'checklist'
        END AS dashboard_status

      FROM public.vehicles v

      LEFT JOIN LATERAL (
        SELECT *
        FROM public.inspections
        WHERE vehicle_id = v.id
          AND inspection_date >= CURRENT_DATE
          AND inspection_date < CURRENT_DATE + INTERVAL '1 day'
        ORDER BY inspection_date DESC, id DESC
        LIMIT 1
      ) i ON TRUE

      LEFT JOIN public.users cro
        ON cro.id = i.cro_user_id

      LEFT JOIN LATERAL (
        SELECT *
        FROM public.inspection_reviews
        WHERE inspection_id = i.id
        ORDER BY reviewed_at DESC NULLS LAST, id DESC
        LIMIT 1
      ) review ON TRUE

      LEFT JOIN public.users reviewer
        ON reviewer.id = review.reviewer_user_id

      ORDER BY v.vehicle_code ASC
    `);

    return res.json({
      message: "Status inspeksi kendaraan berhasil diambil.",
      vehicles: result.rows,
    });
  } catch (error) {
    console.error(
      "Get vehicle status error:",
      error.message
    );

    return res.status(500).json({
      message: "Gagal mengambil status inspeksi kendaraan.",
    });
  }
});


/* ==========================================
   6. MENGIRIM CHECKLIST INSPEKSI
   Khusus pengguna dengan role CRO
========================================== */

app.post("/api/inspections", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
  }

  if (req.session.user.role !== "CRO") {
    return res.status(403).json({
      message: "Hanya CRO yang dapat mengirim checklist.",
    });
  }

  const { unit, items, generalNotes } = req.body || {};

  if (
    typeof unit !== "string" ||
    !unit.trim() ||
    !Array.isArray(items) ||
    items.length !== 53 ||
    typeof generalNotes !== "string"
  ) {
    return res.status(400).json({
      message: "Data checklist tidak lengkap atau tidak valid.",
    });
  }

  const itemCodes = new Set();

  for (const item of items) {
    if (
      !item ||
      typeof item.itemCode !== "string" ||
      !item.itemCode.trim() ||
      typeof item.itemName !== "string" ||
      !item.itemName.trim() ||
      !["S", "COMMENT", "NA"].includes(item.status) ||
      typeof item.comment !== "string"
    ) {
      return res.status(400).json({
        message: "Terdapat data item checklist yang tidak valid.",
      });
    }

    if (itemCodes.has(item.itemCode)) {
      return res.status(400).json({
        message: "Terdapat kode item checklist yang duplikat.",
      });
    }

    itemCodes.add(item.itemCode);

    if (
      item.status === "COMMENT" &&
      !item.comment.trim()
    ) {
      return res.status(400).json({
        message: `Catatan wajib diisi untuk item ${item.itemCode}.`,
      });
    }
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Pastikan kendaraan memang terdaftar dan kunci barisnya
    // selama transaksi berlangsung.
    const vehicleResult = await client.query(
      `SELECT id, vehicle_code
       FROM public.vehicles
       WHERE vehicle_code = $1
       FOR UPDATE`,
      [unit.trim()]
    );

    if (vehicleResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Kendaraan tidak ditemukan.",
      });
    }

    const vehicle = vehicleResult.rows[0];

    // Periksa inspeksi terbaru untuk kendaraan ini hari ini.
    const previousResult = await client.query(
      `SELECT id, status
       FROM public.inspections
       WHERE vehicle_id = $1
         AND inspection_date >= CURRENT_DATE
         AND inspection_date < CURRENT_DATE + INTERVAL '1 day'
       ORDER BY inspection_date DESC, id DESC
       LIMIT 1`,
      [vehicle.id]
    );

    const previousInspection = previousResult.rows[0];

    // Inspeksi yang masih menunggu atau sudah disetujui
    // tidak boleh diajukan ulang pada hari yang sama.
    if (
      previousInspection &&
      ["pending", "approved"].includes(previousInspection.status)
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message:
          previousInspection.status === "pending"
            ? "Checklist kendaraan ini masih menunggu persetujuan Kepala Regu."
            : "Checklist kendaraan ini sudah disetujui hari ini.",
      });
    }

    // Buat catatan inspeksi baru.
    const inspectionResult = await client.query(
      `INSERT INTO public.inspections
         (vehicle_id, cro_user_id, status, general_notes)
       VALUES ($1, $2, 'pending', $3)
       RETURNING id, vehicle_id, cro_user_id,
                 inspection_date, status, general_notes`,
      [
        vehicle.id,
        req.session.user.id,
        generalNotes.trim(),
      ]
    );

    const inspection = inspectionResult.rows[0];

    // Simpan semua jawaban checklist.
    for (const item of items) {
      // Skema database saat ini hanya menerima
      // result = satisfaction atau na.
      // Status COMMENT disimpan sebagai satisfaction
      // dengan detail temuan pada kolom comment.
      const result =
        item.status === "NA" ? "na" : "satisfaction";

      const comment =
        item.status === "COMMENT" ? item.comment.trim() : null;

      await client.query(
        `INSERT INTO public.inspection_items
           (inspection_id, item_code, item_name, result, comment)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          inspection.id,
          item.itemCode,
          item.itemName.trim(),
          result,
          comment,
        ]
      );
    }

    // Catat perubahan status untuk riwayat inspeksi.
    await client.query(
      `INSERT INTO public.inspection_history
         (inspection_id, changed_by, old_status, new_status, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        inspection.id,
        req.session.user.id,
        "not_submitted",
        "pending",
        "Checklist diajukan oleh CRO untuk ditinjau Kepala Regu.",
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      message: "Checklist berhasil dikirim kepada Kepala Regu.",
      inspection: {
        id: inspection.id,
        vehicleCode: vehicle.vehicle_code,
        status: inspection.status,
        inspectionDate: inspection.inspection_date,
        croUsername: req.session.user.username,
      },
    });
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError.message);
      }
    }

    console.error("Submit inspection error:", error.message);

    return res.status(500).json({
      message: "Gagal menyimpan checklist ke database.",
    });
  } finally {
    client.release();
  }
});

/* ==========================================
   7. ENDPOINT KEPALA REGU (USER)
========================================== */

// ------------------------------------------
// Helper: memastikan pengguna adalah USER
// ------------------------------------------
function requireUserRole(req, res) {
  if (!req.session.user) {
    res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
    return false;
  }

  if (req.session.user.role !== "USER") {
    res.status(403).json({
      message: "Akses hanya untuk Kepala Regu.",
    });
    return false;
  }

  return true;
}


/* ------------------------------------------
   7A. DAFTAR ARMADA UNTUK KEPALA REGU
   GET /api/user/inspections

   Selalu menampilkan seluruh kendaraan.
   Status inspeksi diambil khusus untuk hari ini.
------------------------------------------ */

app.get("/api/user/inspections", async (req, res) => {
  if (!requireUserRole(req, res)) return;

  try {
    const result = await pool.query(`
      SELECT
        v.id AS vehicle_id,
        v.vehicle_code,

        i.id AS inspection_id,
        i.status,
        i.inspection_date,
        i.general_notes,

        cro.username AS cro_username,

        reviewer.username AS reviewer_username,
        review.decision AS review_decision,
        review.review_notes,
        review.reviewed_at,

        COUNT(ii.id)::int AS total_items,

        COUNT(ii.id) FILTER (
          WHERE ii.result = 'satisfaction'
        )::int AS satisfaction_count,

        COUNT(ii.id) FILTER (
          WHERE ii.result = 'na'
        )::int AS na_count

      FROM public.vehicles v

      LEFT JOIN LATERAL (
        SELECT *
        FROM public.inspections
        WHERE vehicle_id = v.id
          AND inspection_date >= CURRENT_DATE
          AND inspection_date < CURRENT_DATE + INTERVAL '1 day'
        ORDER BY inspection_date DESC, id DESC
        LIMIT 1
      ) i ON TRUE

      LEFT JOIN public.users cro
        ON cro.id = i.cro_user_id

      LEFT JOIN public.inspection_items ii
        ON ii.inspection_id = i.id

      LEFT JOIN LATERAL (
        SELECT
          ir.reviewer_user_id,
          ir.decision,
          ir.review_notes,
          ir.reviewed_at
        FROM public.inspection_reviews ir
        WHERE ir.inspection_id = i.id
        ORDER BY ir.reviewed_at DESC NULLS LAST, ir.id DESC
        LIMIT 1
      ) review ON TRUE

      LEFT JOIN public.users reviewer
        ON reviewer.id = review.reviewer_user_id

      GROUP BY
        v.id,
        v.vehicle_code,
        i.id,
        i.status,
        i.inspection_date,
        i.general_notes,
        cro.username,
        reviewer.username,
        review.decision,
        review.review_notes,
        review.reviewed_at

      ORDER BY v.vehicle_code ASC
    `);

    return res.json({
      message: "Data armada dan status inspeksi berhasil diambil.",
      inspections: result.rows,
    });
  } catch (error) {
    console.error(
      "Get USER inspections error:",
      error.message
    );

    return res.status(500).json({
      message: "Gagal mengambil data armada dan inspeksi.",
    });
  }
});


// ------------------------------------------
// 7B. DETAIL CHECKLIST
// GET /api/user/inspections/:id
// ------------------------------------------
app.get("/api/user/inspections/:id", async (req, res) => {
  if (!requireUserRole(req, res)) return;

  const inspectionId = req.params.id;

  if (!/^\d+$/.test(inspectionId)) {
    return res.status(400).json({
      message: "ID inspeksi tidak valid.",
    });
  }

  try {
    const inspectionResult = await pool.query(
      `SELECT
         i.id AS inspection_id,
         i.vehicle_id,
         v.vehicle_code,
         i.cro_user_id,
         cro.username AS cro_username,
         i.inspection_date,
         i.status,
         i.general_notes,
         i.created_at,
         i.updated_at
       FROM public.inspections i
       JOIN public.vehicles v
         ON v.id = i.vehicle_id
       JOIN public.users cro
         ON cro.id = i.cro_user_id
       WHERE i.id = $1`,
      [inspectionId]
    );

    if (inspectionResult.rows.length === 0) {
      return res.status(404).json({
        message: "Data inspeksi tidak ditemukan.",
      });
    }

    const itemsResult = await pool.query(
      `SELECT
         id,
         item_code,
         item_name,
         result,
         comment,
         created_at,
         updated_at
       FROM public.inspection_items
       WHERE inspection_id = $1
       ORDER BY item_code ASC`,
      [inspectionId]
    );

    const reviewResult = await pool.query(
      `SELECT
         ir.id,
         ir.reviewer_user_id,
         u.username AS reviewer_username,
         ir.decision,
         ir.review_notes,
         ir.reviewed_at,
         ir.created_at
       FROM public.inspection_reviews ir
       JOIN public.users u
         ON u.id = ir.reviewer_user_id
       WHERE ir.inspection_id = $1
       ORDER BY ir.id DESC`,
      [inspectionId]
    );

    return res.json({
      message: "Detail checklist berhasil diambil.",
      inspection: inspectionResult.rows[0],
      items: itemsResult.rows,
      reviews: reviewResult.rows,
    });
  } catch (error) {
    console.error("Get inspection detail error:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil detail checklist.",
    });
  }
});

// ------------------------------------------
// 7C. APPROVE CHECKLIST
// POST /api/user/inspections/:id/approve
// ------------------------------------------
app.post("/api/user/inspections/:id/approve", async (req, res) => {
  if (!requireUserRole(req, res)) return;

  const inspectionId = req.params.id;
  const reviewNotes =
    typeof req.body?.reviewNotes === "string"
      ? req.body.reviewNotes.trim()
      : "";

  if (!/^\d+$/.test(inspectionId)) {
    return res.status(400).json({
      message: "ID inspeksi tidak valid.",
    });
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const inspectionResult = await client.query(
      `SELECT id, status
       FROM public.inspections
       WHERE id = $1
       FOR UPDATE`,
      [inspectionId]
    );

    if (inspectionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Data inspeksi tidak ditemukan.",
      });
    }

    const inspection = inspectionResult.rows[0];

    if (inspection.status !== "pending") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: "Checklist ini sudah ditinjau atau tidak lagi menunggu approval.",
      });
    }

    const itemCountResult = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM public.inspection_items
       WHERE inspection_id = $1`,
      [inspectionId]
    );

    if (itemCountResult.rows[0].total !== 53) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message:
          "Checklist belum lengkap. Approval membutuhkan tepat 53 item.",
      });
    }

    await client.query(
      `INSERT INTO public.inspection_reviews
         (inspection_id, reviewer_user_id, decision,
          review_notes, reviewed_at)
       VALUES ($1, $2, 'approved', $3, NOW())`,
      [
        inspectionId,
        req.session.user.id,
        reviewNotes || null,
      ]
    );

    await client.query(
      `UPDATE public.inspections
       SET status = 'approved',
           updated_at = NOW()
       WHERE id = $1`,
      [inspectionId]
    );

    await client.query(
      `INSERT INTO public.inspection_history
         (inspection_id, changed_by, old_status, new_status, notes)
       VALUES ($1, $2, 'pending', 'approved', $3)`,
      [
        inspectionId,
        req.session.user.id,
        reviewNotes || "Checklist disetujui oleh Kepala Regu.",
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      message: "Checklist berhasil disetujui.",
      inspectionId,
      status: "approved",
      reviewerUsername: req.session.user.username,
    });
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Approve rollback error:", rollbackError.message);
      }
    }

    console.error("Approve inspection error:", error.message);

    return res.status(500).json({
      message: "Gagal menyetujui checklist.",
    });
  } finally {
    client.release();
  }
});

// ------------------------------------------
// 7D. REJECT CHECKLIST
// POST /api/user/inspections/:id/reject
// ------------------------------------------
app.post("/api/user/inspections/:id/reject", async (req, res) => {
  if (!requireUserRole(req, res)) return;

  const inspectionId = req.params.id;
  const reviewNotes =
    typeof req.body?.reviewNotes === "string"
      ? req.body.reviewNotes.trim()
      : "";

  if (!/^\d+$/.test(inspectionId)) {
    return res.status(400).json({
      message: "ID inspeksi tidak valid.",
    });
  }

  if (!reviewNotes) {
    return res.status(400).json({
      message: "Alasan penolakan wajib diisi.",
    });
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const inspectionResult = await client.query(
      `SELECT id, status
       FROM public.inspections
       WHERE id = $1
       FOR UPDATE`,
      [inspectionId]
    );

    if (inspectionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Data inspeksi tidak ditemukan.",
      });
    }

    const inspection = inspectionResult.rows[0];

    if (inspection.status !== "pending") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: "Checklist ini sudah ditinjau atau tidak lagi menunggu approval.",
      });
    }

    await client.query(
      `INSERT INTO public.inspection_reviews
         (inspection_id, reviewer_user_id, decision,
          review_notes, reviewed_at)
       VALUES ($1, $2, 'rejected', $3, NOW())`,
      [
        inspectionId,
        req.session.user.id,
        reviewNotes,
      ]
    );

    await client.query(
      `UPDATE public.inspections
       SET status = 'rejected',
           updated_at = NOW()
       WHERE id = $1`,
      [inspectionId]
    );

    await client.query(
      `INSERT INTO public.inspection_history
         (inspection_id, changed_by, old_status, new_status, notes)
       VALUES ($1, $2, 'pending', 'rejected', $3)`,
      [
        inspectionId,
        req.session.user.id,
        reviewNotes,
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      message: "Checklist berhasil ditolak.",
      inspectionId,
      status: "rejected",
      reviewerUsername: req.session.user.username,
      reviewNotes,
    });
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Reject rollback error:", rollbackError.message);
      }
    }

    console.error("Reject inspection error:", error.message);

    return res.status(500).json({
      message: "Gagal menolak checklist.",
    });
  } finally {
    client.release();
  }
});

//tambahan


/* ==========================================
   7E. RIWAYAT INSPEKSI KEPALA REGU
   GET /api/user/history
========================================== */

app.get("/api/user/history", async (req, res) => {
  if (!requireUserRole(req, res)) return;

  try {
    const result = await pool.query(`
      SELECT
        h.inspection_id,
        h.changed_by,
        h.old_status,
        h.new_status,
        h.notes,
        h.changed_at,

        v.vehicle_code,
        cro.username AS cro_username,
        actor.username AS changed_by_username

      FROM public.inspection_history h

      JOIN public.inspections i
        ON i.id = h.inspection_id

      JOIN public.vehicles v
        ON v.id = i.vehicle_id

      JOIN public.users cro
        ON cro.id = i.cro_user_id

      LEFT JOIN public.users actor
        ON actor.id = h.changed_by

      ORDER BY h.changed_at DESC
    `);

    return res.json({
      message: "Riwayat inspeksi berhasil diambil.",
      history: result.rows,
    });
  } catch (error) {
    console.error("Get inspection history error:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil riwayat inspeksi.",
    });
  }
});


// ==========================================
// 8. LOGOUT
// ==========================================

app.post("/api/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout error:", error.message);

      return res.status(500).json({
        message: "Gagal logout.",
      });
    }

    res.clearCookie("refueller.sid", {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    });

    return res.json({
      message: "Logout berhasil.",
    });
  });
});

// ==========================================
// 9. MENJALANKAN SERVER
// ==========================================

app.listen(PORT, () => {
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
