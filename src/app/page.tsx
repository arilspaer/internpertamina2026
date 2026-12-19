
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  Terminal,
  LockKeyhole,
  UserRound,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export default function Home() {
  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            username: username.trim(),
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          data.message || "Username atau kata sandi salah."
        );
        return;
      }

      if (data.user?.role === "CRO") {
        router.replace("/cro");
      } else if (data.user?.role === "USER") {
        router.replace("/user");
      } else {
        setMessage(
          "Role akun tidak dikenali. Hubungi administrator."
        );
      }
    } catch (error) {
      console.error("Login error:", error);

      setMessage(
        "Tidak dapat terhubung ke server. Pastikan backend sedang berjalan."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleForgotPassword() {
    setMessage(
      "Silakan hubungi administrator untuk mendapatkan bantuan reset kata sandi."
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#faf8ff] text-[#131b2e]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0037b0] text-white">
            <Terminal size={20} />
          </div>

          <span className="text-lg font-bold tracking-tight">
            Refueller Check
          </span>
        </div>

        <div className="flex items-center gap-2 text-sm text-[#515f74]">
          <span className="h-2 w-2 rounded-full bg-[#1d4ed8]" />
          <span>Secure Portal</span>
        </div>
      </header>

      {/* Login Section */}
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-5 py-10">
        {/* Background decorations */}
        <div className="pointer-events-none absolute -top-20 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#b7c4ff]/35 blur-3xl" />

        <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-[#d5e3fc]/60 blur-3xl" />

        {/* Login Card */}
        <section className="relative z-10 w-full max-w-[460px] rounded-xl bg-white px-6 py-9 shadow-[0_15px_50px_rgba(19,27,46,0.08)] sm:px-10 sm:py-10">
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[#eaedff] text-[#0037b0]">
              <LockKeyhole size={27} strokeWidth={1.8} />
            </div>

            <h1 className="text-2xl font-bold tracking-tight">
              Masuk ke Akun Anda
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#515f74]">
              Masukkan kredensial Anda untuk melanjutkan
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="mb-2 flex items-center justify-between text-sm font-semibold"
              >
                <span>Nama Pengguna</span>

                <span className="text-xs font-medium text-[#747686]">
                  Wajib
                </span>
              </label>

              <div className="relative">
                <UserRound
                  size={19}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#747686]"
                />

                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Masukkan username Anda"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="h-12 w-full rounded-lg border border-[#e2e7ff] bg-white pl-10 pr-4 text-sm outline-none transition placeholder:text-[#9298aa] focus:border-[#1d4ed8] focus:ring-2 focus:ring-[#1d4ed8]/10"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 flex items-center justify-between text-sm font-semibold"
              >
                <span>Kata Sandi</span>

                <span className="text-xs font-medium text-[#747686]">
                  Wajib
                </span>
              </label>

              <div className="relative">
                <KeyRound
                  size={19}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#747686]"
                />

                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-12 w-full rounded-lg border border-[#e2e7ff] bg-white pl-10 pr-12 text-sm outline-none transition placeholder:text-[#9298aa] focus:border-[#1d4ed8] focus:ring-2 focus:ring-[#1d4ed8]/10"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((previous) => !previous)
                  }
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#747686] hover:bg-[#eaedff] hover:text-[#0037b0]"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[#515f74]">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={rememberMe}
                  onChange={(e) =>
                    setRememberMe(e.target.checked)
                  }
                  className="h-4 w-4 accent-[#1d4ed8]"
                />

                Ingat saya
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-right text-sm font-semibold text-[#1d4ed8] hover:underline"
              >
                Lupa kata sandi?
              </button>
            </div>

            {/* Feedback Message */}
            {message && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-lg bg-[#eaedff] p-3 text-sm leading-5 text-[#0037b0]"
              >
                {message}
              </p>
            )}

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1d4ed8] text-sm font-semibold text-white shadow-md transition hover:bg-[#0037b0] disabled:cursor-wait disabled:opacity-70"
            >
              {loading ? "Memproses..." : "Masuk"}

              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Security Notice */}
          <div className="mt-8 border-t border-[#eaedff] pt-6">
            <div className="flex items-center justify-center gap-2 text-xs text-[#747686]">
              <ShieldCheck
                size={16}
                aria-hidden="true"
                className="shrink-0 text-[#1d4ed8]"
              />

              <span>
                Portal akses terbatas untuk petugas berwenang
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="flex flex-col items-center justify-between gap-2 px-6 py-5 text-center text-xs text-[#747686] sm:flex-row sm:px-10">
        <span>© 2026 Refueller Check</span>
        <span>Refuelling Checklist Management System</span>
      </footer>
    </div>
  );
}