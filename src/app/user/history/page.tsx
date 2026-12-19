
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  History,
  LogOut,
  ShieldCheck,
  Search,
  FileSpreadsheet,
  FileDown,
  Eye,
  Clock3,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  CheckCircle2,
  XCircle,
  ClipboardList,
  RefreshCw,
  Filter,
  CalendarDays,
  Activity,
  UserRound,
  Truck,
  ArrowRight,
  CalendarRange,
} from "lucide-react";

const API = "/api";
const PAGE_SIZE = 10;

type User = {
  id: number;
  username: string;
  role: string;
};

type HistoryEntry = {
  inspection_id: number;
  vehicle_code: string;
  cro_username: string;
  changed_by_username: string | null;
  old_status: string;
  new_status: string;
  notes: string | null;
  changed_at: string;
};

type DateFilter =
  | "this-month"
  | "last-month"
  | "7d"
  | "all"
  | "custom";

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShortDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getActivityLabel(entry: HistoryEntry) {
  if (
    entry.old_status === "not_submitted" &&
    entry.new_status === "pending"
  ) {
    return "Checklist Diajukan";
  }

  if (entry.new_status === "approved") {
    return "Checklist Disetujui";
  }

  if (entry.new_status === "rejected") {
    return "Checklist Ditolak";
  }

  if (entry.new_status === "pending") {
    return "Checklist Diajukan Ulang";
  }

  return "Perubahan Status Checklist";
}

function getStatusInfo(status: string) {
  switch (status) {
    case "approved":
      return {
        label: "Disetujui",
        className: "bg-[#dae2fd] text-[#0037b0]",
        icon: CheckCircle2,
      };

    case "rejected":
      return {
        label: "Ditolak",
        className: "bg-[#ffdad6] text-[#93000a]",
        icon: XCircle,
      };

    case "pending":
      return {
        label: "Menunggu Approval",
        className: "bg-[#ffdbcf] text-[#7f2500]",
        icon: Clock3,
      };

    default:
      return {
        label: status || "-",
        className: "bg-slate-100 text-slate-600",
        icon: ClipboardList,
      };
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case "not_submitted":
      return "Belum Diajukan";
    case "pending":
      return "Menunggu Approval";
    case "approved":
      return "Disetujui";
    case "rejected":
      return "Ditolak";
    default:
      return status || "-";
  }
}

function SummaryCard({
  title,
  value,
  description,
  icon,
  iconClass,
}: {
  title: string;
  value: number;
  description: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e2e7ff] bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {title}
        </p>

        <p className="mt-2 text-3xl font-bold tracking-tight text-[#131b2e]">
          {value}
        </p>

        <p className="mt-1 text-[10px] text-slate-400">
          {description}
        </p>
      </div>

      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
      >
        {icon}
      </div>
    </div>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-[#e2e7ff] bg-white p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-1 break-words text-xs font-bold text-[#131b2e]">
        {value}
      </p>
    </div>
  );
}

export default function HistoryPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Default tampilan adalah bulan berjalan.
  const [dateFilter, setDateFilter] =
    useState<DateFilter>("this-month");

  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedEntry, setSelectedEntry] =
    useState<HistoryEntry | null>(null);

  const [error, setError] = useState("");

  // Waktu hanya diambil di browser setelah komponen dimuat.
  // Ini mencegah ketidaksesuaian pre-rendering Next.js.
  useEffect(() => {
    setCurrentDate(new Date());
  }, []);

  // Memeriksa sesi dan role pengguna.
  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch(`${API}/me`, {
          credentials: "include",
          cache: "no-store",
        });

        if (!response.ok) {
          router.replace("/");
          return;
        }

        const data = await response.json();

        if (!active) return;

        if (data.user?.role !== "USER") {
          router.replace("/cro");
          return;
        }

        setUser(data.user);
      } catch {
        if (active) {
          router.replace("/");
        }
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [router]);

  // Mengambil seluruh aktivitas audit dari backend.
  const loadHistory = useCallback(async () => {
    setRefreshing(true);
    setError("");

    try {
      const response = await fetch(`${API}/user/history`, {
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401) {
        router.replace("/");
        return;
      }

      if (response.status === 403) {
        router.replace("/cro");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Gagal mengambil data riwayat."
        );
      }

      setHistoryEntries(
        Array.isArray(data.history) ? data.history : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengambil riwayat."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    if (user) {
      void loadHistory();
    }
  }, [user, loadHistory]);

  // Logout.
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await fetch(`${API}/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  // Filter pencarian, status, dan tanggal.
  const filteredHistory = useMemo(() => {
    // Jangan memfilter berdasarkan tanggal sebelum waktu browser tersedia.
    if (!currentDate) return [];

    const now = currentDate;

    return historyEntries.filter((entry) => {
      const keyword = search.trim().toLowerCase();

      const matchesSearch =
        !keyword ||
        entry.vehicle_code?.toLowerCase().includes(keyword) ||
        entry.cro_username?.toLowerCase().includes(keyword) ||
        entry.changed_by_username?.toLowerCase().includes(keyword) ||
        String(entry.inspection_id).includes(keyword);

      const matchesStatus =
        statusFilter === "all" ||
        entry.new_status === statusFilter;

      const activityDate = new Date(entry.changed_at);

      if (Number.isNaN(activityDate.getTime())) {
        return false;
      }

      let matchesDate = true;

      if (dateFilter === "this-month") {
        matchesDate =
          activityDate.getMonth() === now.getMonth() &&
          activityDate.getFullYear() === now.getFullYear();
      }

      if (dateFilter === "last-month") {
        const start = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          1
        );

        const end = new Date(
          now.getFullYear(),
          now.getMonth(),
          0,
          23,
          59,
          59,
          999
        );

        matchesDate =
          activityDate >= start && activityDate <= end;
      }

      if (dateFilter === "7d") {
        const start = new Date(now);
        start.setDate(start.getDate() - 6);
        start.setHours(0, 0, 0, 0);

        matchesDate =
          activityDate >= start && activityDate <= now;
      }

      if (dateFilter === "custom") {
        if (customStartDate) {
          const start = new Date(`${customStartDate}T00:00:00`);

          matchesDate =
            matchesDate && activityDate >= start;
        }

        if (customEndDate) {
          const end = new Date(`${customEndDate}T23:59:59.999`);

          matchesDate =
            matchesDate && activityDate <= end;
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [
    historyEntries,
    search,
    statusFilter,
    dateFilter,
    customStartDate,
    customEndDate,
    currentDate,
  ]);

  // Urutkan aktivitas dari yang terbaru.
  const sortedHistory = useMemo(() => {
    return [...filteredHistory].sort(
      (a, b) =>
        new Date(b.changed_at).getTime() -
        new Date(a.changed_at).getTime()
    );
  }, [filteredHistory]);

  // Pagination.
  const totalPages = Math.max(
    1,
    Math.ceil(sortedHistory.length / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const paginatedHistory = sortedHistory.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // Ringkasan mengikuti hasil filter.
  const approvedCount = sortedHistory.filter(
    (entry) => entry.new_status === "approved"
  ).length;

  const rejectedCount = sortedHistory.filter(
    (entry) => entry.new_status === "rejected"
  ).length;

  const pendingCount = sortedHistory.filter(
    (entry) => entry.new_status === "pending"
  ).length;

  // Nama bulan untuk judul periode.
  const periodLabel = useMemo(() => {
    if (!currentDate) return "Memuat periode...";

    if (dateFilter === "this-month") {
      return currentDate.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });
    }

    if (dateFilter === "last-month") {
      const previousMonth = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() - 1,
        1
      );

      return previousMonth.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });
    }

    if (dateFilter === "7d") {
      return "7 Hari Terakhir";
    }

    if (dateFilter === "custom") {
      return "Rentang Tanggal Khusus";
    }

    return "Seluruh Periode";
  }, [currentDate, dateFilter]);

  // Reset halaman ketika filter berubah.
  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    statusFilter,
    dateFilter,
    customStartDate,
    customEndDate,
  ]);

  // Ekspor CSV sesuai hasil filter.
  function exportCSV() {
    if (sortedHistory.length === 0) {
      alert("Tidak ada aktivitas untuk diekspor.");
      return;
    }

    const headers = [
      "ID Inspeksi",
      "Unit Refueller",
      "Aktivitas",
      "Status Sebelumnya",
      "Status Terbaru",
      "CRO Inspektor",
      "Pelaku Aktivitas",
      "Waktu Aktivitas",
      "Catatan",
    ];

    const rows = sortedHistory.map((entry) => [
      `INS-${String(entry.inspection_id).padStart(5, "0")}`,
      entry.vehicle_code,
      getActivityLabel(entry),
      getStatusLabel(entry.old_status),
      getStatusLabel(entry.new_status),
      entry.cro_username || "-",
      entry.changed_by_username || "-",
      formatDate(entry.changed_at),
      entry.notes || "-",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `Audit-Refueller-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  // Cetak / simpan PDF dari browser.
  function exportPDF() {
    if (sortedHistory.length === 0) {
      alert("Tidak ada aktivitas untuk dicetak.");
      return;
    }

    window.print();
  }

  // Menunggu sesi login.
  if (!user || !currentDate) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8ff]">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#0037b0] border-t-transparent" />
          Memuat halaman riwayat...
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf8ff] text-[#131b2e]">

{/* NAVBAR */}
<header className="fixed left-0 right-0 top-0 z-40 border-b border-[#e2e7ff] bg-white/95 shadow-sm backdrop-blur-md print:hidden">
  <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-5 lg:px-8">

    {/* LOGO DAN NAVIGASI */}
    <div className="flex min-w-0 items-center gap-7">

      {/* LOGO */}
      <div className="flex shrink-0 items-center gap-3 border-r border-[#e2e7ff] pr-7">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0037b0] text-xl font-bold text-white">
          A
        </div>

        <div>
          <p className="text-base font-bold tracking-tight text-[#131b2e]">
            Apex Aviation
          </p>
          <p className="text-[10px] text-slate-500">
            Refueller Check
          </p>
        </div>
      </div>

      {/* NAVIGASI */}
      <nav className="hidden items-center gap-1 md:flex">
        <button
          type="button"
          onClick={() => router.push("/user")}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-[#f2f3ff] hover:text-[#0037b0]"
        >
          <ShieldCheck size={17} />
          Dashboard
        </button>

        <button
          type="button"
          onClick={() => router.push("/user/history")}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0037b0] px-4 py-2 text-sm font-semibold text-white shadow-sm"
        >
          <History size={17} />
          Riwayat Checklist
        </button>
      </nav>
    </div>

    {/* IDENTITAS DAN LOGOUT */}
    <div className="flex shrink-0 items-center gap-3">

      <div className="hidden items-center gap-2 sm:flex">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eaedff] text-[#0037b0]">
          <ShieldCheck size={21} />
        </div>

        <div className="text-right">
          <p className="max-w-[180px] truncate text-xs font-semibold text-[#131b2e]">
            {user.username}
          </p>

          <p className="text-[10px] text-slate-500">
            Kepala Regu
          </p>
        </div>
      </div>

      <div className="hidden h-8 w-px bg-slate-200 sm:block" />

      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="inline-flex items-center gap-2 rounded-lg bg-[#eaedff] px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
      >
        <LogOut size={16} />
        {loggingOut ? "Keluar..." : "Keluar"}
      </button>
    </div>

  </div>
</header>


      <main className="mx-auto min-h-screen w-full max-w-[1600px] px-5 pb-8 pt-20 lg:px-8 print:pt-4">
        {/* PAGE HEADER */}
        <section className="flex flex-col justify-between gap-5 py-6 lg:flex-row lg:items-end print:py-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-slate-500 print:hidden">
              <button
                onClick={() => router.push("/user")}
                className="inline-flex items-center gap-1 transition hover:text-[#0037b0]"
              >
                <LayoutDashboard size={15} />
                Dashboard
              </button>

              <span className="text-slate-300">/</span>

              <span className="font-bold text-[#0037b0]">
                Riwayat Checklist
              </span>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#0037b0]">
                Digital Inspection Archive
              </p>

              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                Riwayat & Arsip Digital Checklist Inspeksi
              </h1>

              <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
                Arsip aktivitas inspeksi armada refueller,
                pengajuan checklist, serta keputusan persetujuan
                Kepala Regu untuk kebutuhan penelusuran dan audit
                operasional.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-2 rounded-lg border border-[#e2e7ff] bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-[#f2f3ff]"
            >
              <FileSpreadsheet
                size={17}
                className="text-[#16834b]"
              />
              Export CSV
            </button>

            <button
              onClick={exportPDF}
              className="inline-flex items-center gap-2 rounded-lg border border-[#e2e7ff] bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-[#f2f3ff]"
            >
              <FileDown size={17} className="text-red-600" />
              Cetak / PDF
            </button>

            <button
              onClick={() => void loadHistory()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0037b0] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1d4ed8] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Muat Ulang
            </button>
          </div>
        </section>

        {/* ERROR */}
        {error && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <span>{error}</span>

            <button onClick={() => setError("")}>
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUMMARY */}
        <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            title="Total Aktivitas"
            value={sortedHistory.length}
            description="Sesuai periode terpilih"
            icon={<Activity size={22} />}
            iconClass="bg-[#eaedff] text-[#0037b0]"
          />

          <SummaryCard
            title="Disetujui"
            value={approvedCount}
            description="Aktivitas persetujuan"
            icon={<CheckCircle2 size={22} />}
            iconClass="bg-[#dae2fd] text-[#0037b0]"
          />

          <SummaryCard
            title="Ditolak"
            value={rejectedCount}
            description="Aktivitas penolakan"
            icon={<XCircle size={22} />}
            iconClass="bg-[#ffdad6] text-[#ba1a1a]"
          />

          <SummaryCard
            title="Menunggu Approval"
            value={pendingCount}
            description="Aktivitas pengajuan"
            icon={<Clock3 size={22} />}
            iconClass="bg-[#ffdbcf] text-[#7f2500]"
          />
        </section>

        {/* FILTER */}
        <section className="mb-5 rounded-xl border border-[#e2e7ff] bg-white p-4 shadow-sm md:p-5 print:hidden">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Filter size={17} className="text-[#0037b0]" />
              Pencarian & Filter Riwayat
            </div>

            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setDateFilter("this-month");
                setCustomStartDate("");
                setCustomEndDate("");
              }}
              className="text-xs font-semibold text-[#0037b0] hover:underline"
            >
              Reset Filter
            </button>
          </div>

          <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-2 xl:grid-cols-12">
            <div className="relative xl:col-span-6">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari unit, ID inspeksi, CRO, atau pelaku aktivitas..."
                className="w-full rounded-lg bg-[#f2f3ff] py-2.5 pl-10 pr-4 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#0037b0]/20"
              />
            </div>

            <div className="xl:col-span-3">
              <select
                value={dateFilter}
                onChange={(event) =>
                  setDateFilter(event.target.value as DateFilter)
                }
                className="w-full rounded-lg bg-[#f2f3ff] px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#0037b0]/20"
              >
                <option value="this-month">Bulan Ini</option>
                <option value="last-month">Bulan Lalu</option>
                <option value="7d">7 Hari Terakhir</option>
                <option value="all">Semua Tanggal</option>
                <option value="custom">Rentang Khusus</option>
              </select>
            </div>

            <div className="xl:col-span-3">
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className="w-full rounded-lg bg-[#f2f3ff] px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#0037b0]/20"
              >
                <option value="all">Semua Status</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
                <option value="pending">Menunggu Approval</option>
              </select>
            </div>
          </div>

          {dateFilter === "custom" && (
            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-[#f2f3ff] p-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600">
                <span className="mb-2 flex items-center gap-2">
                  <CalendarDays size={15} />
                  Dari Tanggal
                </span>

                <input
                  type="date"
                  value={customStartDate}
                  onChange={(event) =>
                    setCustomStartDate(event.target.value)
                  }
                  className="w-full rounded-lg border border-[#e2e7ff] bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0037b0]/20"
                />
              </label>

              <label className="text-xs font-semibold text-slate-600">
                <span className="mb-2 flex items-center gap-2">
                  <CalendarDays size={15} />
                  Sampai Tanggal
                </span>

                <input
                  type="date"
                  value={customEndDate}
                  min={customStartDate || undefined}
                  onChange={(event) =>
                    setCustomEndDate(event.target.value)
                  }
                  className="w-full rounded-lg border border-[#e2e7ff] bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0037b0]/20"
                />
              </label>
            </div>
          )}
        </section>

        {/* ACTIVITY TABLE */}
        <section className="mb-6 overflow-hidden rounded-xl border border-[#e2e7ff] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 bg-[#f2f3ff] px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <FileText size={19} className="text-[#0037b0]" />

                <h2 className="text-sm font-bold">
                  Log Aktivitas Inspeksi
                </h2>

                <span className="rounded-full bg-[#dae2fd] px-2.5 py-1 text-[10px] font-bold text-[#0037b0]">
                  {sortedHistory.length} Aktivitas
                </span>
              </div>

              <p className="mt-1 pl-7 text-[11px] text-slate-500">
                Periode: <span className="font-bold text-[#0037b0]">{periodLabel}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#0037b0]" />
                Disetujui: {approvedCount}
              </span>

              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-600" />
                Ditolak: {rejectedCount}
              </span>

              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Pending: {pendingCount}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1050px] border-collapse text-left">
              <thead className="bg-[#e2e7ff]/60 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-4">Dokumen / Waktu</th>
                  <th className="px-5 py-4">Unit</th>
                  <th className="px-5 py-4">Pelaku Aktivitas</th>
                  <th className="px-5 py-4">CRO Inspektor</th>
                  <th className="px-5 py-4">Aktivitas / Status</th>
                  <th className="px-5 py-4 text-right">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center">
                      <div className="inline-flex items-center gap-3 text-sm text-slate-500">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#0037b0] border-t-transparent" />
                        Memuat arsip aktivitas...
                      </div>
                    </td>
                  </tr>
                ) : paginatedHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f2f3ff] text-[#0037b0]">
                        <History size={23} />
                      </div>

                      <p className="mt-3 text-sm font-bold text-slate-700">
                        Tidak Ada Aktivitas
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Tidak ditemukan aktivitas pada periode{" "}
                        {periodLabel.toLowerCase()}.
                      </p>

                      {dateFilter === "this-month" && (
                        <button
                          onClick={() => setDateFilter("all")}
                          className="mt-4 text-xs font-bold text-[#0037b0] hover:underline"
                        >
                          Lihat seluruh riwayat
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedHistory.map((entry, index) => {
                    const status = getStatusInfo(entry.new_status);
                    const StatusIcon = status.icon;

                    return (
                      <tr
                        key={`${entry.inspection_id}-${entry.changed_at}-${index}`}
                        className={`transition-colors hover:bg-[#f2f3ff]/70 ${
                          entry.new_status === "rejected"
                            ? "bg-red-50/30"
                            : ""
                        }`}
                      >
                        <td className="px-5 py-4 align-top">
                          <p className="text-xs font-bold text-[#0037b0]">
                            INS-{String(entry.inspection_id).padStart(5, "0")}
                          </p>

                          <p className="mt-1 text-[11px] text-slate-500">
                            {formatShortDate(entry.changed_at)}
                          </p>

                          <p className="mt-0.5 text-[10px] text-slate-400">
                            {new Date(entry.changed_at).toLocaleTimeString(
                              "id-ID",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}{" "}
                            WIB
                          </p>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f2f3ff] text-[#0037b0]">
                              <Truck size={16} />
                            </div>

                            <span className="text-sm font-bold">
                              {entry.vehicle_code}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-2">
                            <UserRound
                              size={15}
                              className="text-slate-400"
                            />

                            <div>
                              <p className="text-xs font-semibold">
                                {entry.changed_by_username || "-"}
                              </p>

                              <p className="mt-1 text-[10px] text-slate-500">
                                Pelaku perubahan
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <p className="text-xs font-semibold">
                            {entry.cro_username || "-"}
                          </p>

                          <p className="mt-1 text-[10px] text-slate-500">
                            CRO Inspektor
                          </p>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <p className="mb-2 text-xs font-semibold">
                            {getActivityLabel(entry)}
                          </p>

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${status.className}`}
                          >
                            <StatusIcon size={13} />
                            {status.label}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right align-top">
                          <button
                            type="button"
                            title="Lihat detail aktivitas"
                            onClick={() => setSelectedEntry(entry)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#f2f3ff] text-[#0037b0] transition hover:bg-[#dae2fd]"
                          >
                            <Eye size={17} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#e2e7ff] bg-[#f2f3ff]/60 px-5 py-4 sm:flex-row print:hidden">
            <p className="text-xs text-slate-600">
              Menampilkan{" "}
              <span className="font-bold text-slate-900">
                {sortedHistory.length === 0
                  ? 0
                  : (safePage - 1) * PAGE_SIZE + 1}
                {" - "}
                {Math.min(
                  safePage * PAGE_SIZE,
                  sortedHistory.length
                )}
              </span>{" "}
              dari{" "}
              <span className="font-bold text-slate-900">
                {sortedHistory.length}
              </span>{" "}
              aktivitas
            </p>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() =>
                  setCurrentPage((page) => page - 1)
                }
                className="flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-slate-600 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
                Sebelumnya
              </button>

              <span className="rounded-lg bg-[#0037b0] px-3 py-2 text-xs font-bold text-white">
                {safePage} / {totalPages}
              </span>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((page) => page + 1)
                }
                className="flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-slate-600 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Selanjutnya
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </section>

        {/* COMPLIANCE */}
        <section className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-[#e2e7ff] bg-[#f2f3ff] p-5 md:flex-row md:items-center print:hidden">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#dae2fd] text-[#0037b0]">
              <ShieldCheck size={23} />
            </div>

            <div>
              <h3 className="text-sm font-bold">
                Integritas Arsip & Kepatuhan Standar Aviasi
              </h3>

              <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600">
                Setiap aktivitas inspeksi ditampilkan berdasarkan
                catatan perubahan status yang tersimpan di database.
                Informasi ini membantu proses penelusuran aktivitas,
                verifikasi persetujuan, dan audit operasional.
              </p>
            </div>
          </div>

          <span className="w-fit shrink-0 rounded-full bg-[#dae2fd] px-3 py-2 text-[10px] font-bold tracking-wide text-[#0037b0]">
            AUDIT TRAIL
          </span>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-[#f2f3ff] print:hidden">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-3 px-5 py-6 text-center sm:flex-row sm:text-left lg:px-8">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck size={18} className="text-[#0037b0]" />

            <span>
              © 2026 Apex Aviation Fuel Risk Monitoring System.
              All rights reserved.
            </span>
          </div>

          <span className="text-[11px] text-slate-500">
            SOP Ref: AV-REFUEL-REG-04
          </span>
        </div>
      </footer>

      {/* DETAIL MODAL */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#283044]/50 p-4 backdrop-blur-sm print:hidden"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-detail-title"
            className="w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#f2f3ff] px-5 py-4">
              <div>
                <h3
                  id="activity-detail-title"
                  className="font-bold"
                >
                  Detail Aktivitas Audit
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  INS-
                  {String(selectedEntry.inspection_id).padStart(5, "0")}
                </p>
              </div>

              <button
                onClick={() => setSelectedEntry(null)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-[#e2e7ff]"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-lg bg-[#f2f3ff] p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Jenis Aktivitas
                </p>

                <p className="mt-2 text-base font-bold text-[#0037b0]">
                  {getActivityLabel(selectedEntry)}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {formatDate(selectedEntry.changed_at)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DetailField
                  label="Unit Refueller"
                  value={selectedEntry.vehicle_code}
                />

                <DetailField
                  label="ID Inspeksi"
                  value={`INS-${String(
                    selectedEntry.inspection_id
                  ).padStart(5, "0")}`}
                />

                <DetailField
                  label="CRO Inspektor"
                  value={selectedEntry.cro_username || "-"}
                />

                <DetailField
                  label="Pelaku Aktivitas"
                  value={
                    selectedEntry.changed_by_username || "-"
                  }
                />

                <DetailField
                  label="Status Sebelumnya"
                  value={getStatusLabel(
                    selectedEntry.old_status
                  )}
                />

                <DetailField
                  label="Status Terbaru"
                  value={getStatusLabel(
                    selectedEntry.new_status
                  )}
                />
              </div>

              <div className="rounded-lg border border-[#e2e7ff] p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Catatan Aktivitas
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {selectedEntry.notes ||
                    "Tidak ada catatan aktivitas."}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-[#f2f3ff] p-3 text-[11px] leading-5 text-slate-600">
                <ShieldCheck
                  size={16}
                  className="mt-0.5 shrink-0 text-[#0037b0]"
                />

                <p>
                  Informasi aktivitas ini bersumber dari catatan
                  perubahan status inspeksi pada database.
                </p>
              </div>
            </div>

            <div className="flex justify-end bg-[#f2f3ff] px-5 py-4">
              <button
                onClick={() => setSelectedEntry(null)}
                className="rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-[#e2e7ff]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
