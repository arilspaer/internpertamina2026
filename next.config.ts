import type { NextConfig } from "next";

// Alamat backend Express. Dipanggil oleh server Next.js (bukan oleh browser),
// jadi "localhost" di sini selalu berarti laptop yang menjalankan project.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,

  // Mode dev memblokir akses dari hostname selain localhost kecuali didaftarkan.
  // "*" = tepat satu bagian hostname, "**" = satu bagian atau lebih.
  allowedDevOrigins: [
    "192.168.*.*", // WiFi rumah/kantor (umum)
    "10.*.*.*", // jaringan 10.x.x.x
    "172.*.*.*", // jaringan 172.16-31.x.x (termasuk hotspot HP)
    "**.devtunnels.ms", // VS Code / Visual Studio Dev Tunnels
  ],

  // Semua request /api/* dari browser diteruskan oleh Next.js ke backend.
  // Efeknya: frontend dan API satu origin (satu port), jadi cookie login
  // jalan di perangkat mana pun dan cukup port 3000 yang perlu dibuka/di-forward.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
