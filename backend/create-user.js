
require("dotenv").config();

const readline = require("node:readline/promises");
const { stdin: input, stdout: output } = require("node:process");
const bcrypt = require("bcrypt");
const pool = require("./db");

const rl = readline.createInterface({ input, output });

async function createUser() {
  try {
    const username = (await rl.question("Masukkan username: ")).trim();
    const password = await rl.question("Masukkan password: ");
    const roleInput = (
      await rl.question("Pilih role (CRO/USER): ")
    ).trim().toUpperCase();

    if (!username || !password) {
      throw new Error("Username dan password wajib diisi.");
    }

    if (!["CRO", "USER"].includes(roleInput)) {
      throw new Error("Role harus CRO atau USER.");
    }

    if (password.length < 8) {
      throw new Error("Password minimal 8 karakter.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (username, password_hash, role)
       VALUES ($1, $2, $3)
       RETURNING id, username, role, created_at`,
      [username, passwordHash, roleInput]
    );

    console.log("\nAkun berhasil dibuat!");
    console.table(result.rows);
  } catch (error) {
    if (error.code === "23505") {
      console.error("Username sudah digunakan. Pilih username lain.");
    } else {
      console.error("Gagal membuat akun:", error.message);
    }

    process.exitCode = 1;
  } finally {
    rl.close();
    await pool.end();
  }
}

createUser();