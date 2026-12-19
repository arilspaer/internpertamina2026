
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  History,
  LogOut,
  ShieldCheck,
  Truck,
  CheckCircle2,
  AlertTriangle,
  ClipboardCheck,
  ClipboardList,
  Eye,
  ClipboardPenLine,
  RotateCcw,
  Clock3,
  X,
  MapPin,
  FileCheck2,
  Activity,
  RefreshCw,
} from "lucide-react";

type User = {
  id: number;
  username: string;
  role: string;
};

type FleetStatus = "ready" | "checklist" | "pending" | "rejected";

type FleetItem = {
  id: string;
  status: FleetStatus;
  time: string;
  officer: string;
  description: string;
  inspectionId: string | null;
  reviewer: string;
  reviewDecision: string;
  reviewNotes: string;
  reviewedAt: string;
};

type VehicleStatusApi = {
  id: string;
  vehicle_code: string;
  inspection_id: string | null;
  inspection_status: string | null;
  inspection_date: string | null;
  general_notes: string | null;
  cro_username: string | null;
  reviewer_username: string | null;
  review_decision: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  dashboard_status: FleetStatus;
};

const API_URL = "";

const statusInfo: Record<
  FleetStatus,
  { label: string; detail: string; color: string; dot: string }
> = {
  ready: {
    label: "Disetujui",
    detail: "Inspeksi telah disetujui",
    color: "bg-blue-50 text-blue-700",
    dot: "bg-blue-600",
  },
  checklist: {
    label: "Perlu Checklist",
    detail: "Belum ada inspeksi hari ini",
    color: "bg-orange-50 text-orange-700",
    dot: "bg-orange-500",
  },
  pending: {
    label: "Menunggu Approval",
    detail: "Menunggu tinjauan Kepala Regu",
    color: "bg-amber-50 text-amber-700",
    dot: "bg-amber-500",
  },
  rejected: {
    label: "Ditolak",
    detail: "Perlu inspeksi ulang",
    color: "bg-red-50 text-red-700",
    dot: "bg-red-500",
  },
};

function formatDate(value: string | null): string {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CROPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const [fleet, setFleet] = useState<FleetItem[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [vehicleError, setVehicleError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedItem, setSelectedItem] = useState<FleetItem | null>(null);

  // Memeriksa sesi login dan memastikan akun memiliki role CRO.
  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch(`${API_URL}/api/me`, {
          credentials: "include",
          cache: "no-store",
        });

        if (!response.ok) {
          router.replace("/");
          return;
        }

        const data = await response.json();

        if (!active) return;

        if (data.user?.role !== "CRO") {
          router.replace("/user");
          return;
        }

        setUser(data.user);
      } catch (error) {
        console.error("Gagal memeriksa sesi:", error);
        router.replace("/");
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [router]);

  // Mengambil status kendaraan aktual dari PostgreSQL melalui backend.
  const loadVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    setVehicleError("");

    try {
      const response = await fetch(`${API_URL}/api/vehicles/status`, {
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401) {
        router.replace("/");
        return;
      }

      if (response.status === 403) {
        router.replace("/user");
        return;
      }

      if (!response.ok) {
        throw new Error("Gagal mengambil status inspeksi kendaraan.");
      }

      const data: {
        message: string;
        vehicles: VehicleStatusApi[];
      } = await response.json();

      const validStatuses: FleetStatus[] = [
        "ready",
        "checklist",
        "pending",
        "rejected",
      ];

      const mappedVehicles: FleetItem[] = data.vehicles.map((vehicle) => {
        const status = validStatuses.includes(vehicle.dashboard_status)
          ? vehicle.dashboard_status
          : "checklist";

        let description = "Belum ada inspeksi yang tercatat untuk hari ini.";

        if (vehicle.inspection_id) {
          description =
            vehicle.general_notes?.trim() ||
            "Inspeksi telah tercatat. Tidak ada catatan umum.";
        }

        if (status === "pending") {
          description =
            "Checklist telah dikirim dan sedang menunggu tinjauan Kepala Regu.";
        }

        if (status === "rejected") {
          description =
            vehicle.review_notes?.trim() ||
            vehicle.general_notes?.trim() ||
            "Inspeksi ditolak. Kendaraan perlu menjalani inspeksi ulang.";
        }

        if (status === "ready") {
          description =
            vehicle.general_notes?.trim() ||
            "Inspeksi telah disetujui oleh Kepala Regu.";
        }

        return {
          id: vehicle.vehicle_code,
          status,
          time: formatDate(vehicle.inspection_date),
          officer: vehicle.cro_username || "-",
          description,
          inspectionId: vehicle.inspection_id,
          reviewer: vehicle.reviewer_username || "-",
          reviewDecision: vehicle.review_decision || "-",
          reviewNotes: vehicle.review_notes || "",
          reviewedAt: formatDate(vehicle.reviewed_at),
        };
      });

      setFleet(mappedVehicles);
    } catch (error) {
      console.error("Gagal mengambil status kendaraan:", error);

      setVehicleError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengambil data kendaraan."
      );
    } finally {
      setLoadingVehicles(false);
    }
  }, [router]);

  useEffect(() => {
    if (!user || user.role !== "CRO") return;

    loadVehicles();
  }, [user, loadVehicles, refreshKey]);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      const response = await fetch(`${API_URL}/api/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        console.error("Server tidak berhasil memproses logout.");
      }
    } catch (error) {
      console.error("Gagal menghubungi server logout:", error);
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  function handleVehicleAction(item: FleetItem) {
    if (item.status === "checklist" || item.status === "rejected") {
      router.push(`/cro/checklist?unit=${encodeURIComponent(item.id)}`);
      return;
    }

    setSelectedItem(item);
  }

  const readyCount = fleet.filter((item) => item.status === "ready").length;
  const checklistCount = fleet.filter(
    (item) => item.status === "checklist"
  ).length;
  const pendingCount = fleet.filter(
    (item) => item.status === "pending"
  ).length;
  const rejectedCount = fleet.filter(
    (item) => item.status === "rejected"
  ).length;

  if (checkingSession || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8ff]">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
          Memeriksa sesi login...
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#131b2e]">
      {/* NAVBAR */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-slate-100 bg-white/95 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 lg:px-12">
          <div className="flex min-w-0 items-center gap-5 xl:gap-6">
            <div className="flex shrink-0 items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0037b0] text-xl font-bold text-white shadow-sm">
                A
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap text-[15px] font-bold tracking-tight">
                    Apex Aviation
                  </span>
                  <span className="rounded-full bg-[#f2f3ff] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#0037b0]">
                    CRO Ops
                  </span>
                </div>
                <span className="whitespace-nowrap text-[10px] text-slate-500">
                  Aviation Fuel Risk Monitoring
                </span>
              </div>
            </div>

            <nav className="hidden items-center gap-1 border-l border-slate-200 pl-5 md:flex">
              <a
                href="#dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0037b0] px-3 py-2 text-xs font-semibold text-white shadow-sm"
              >
                Dashboard
              </a>
              <a
                href="#history"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-[#f2f3ff] hover:text-[#0037b0]"
              >
                <History size={16} />
                Riwayat Checklist
              </a>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eaedff] text-[#0037b0]">
                <ShieldCheck size={20} />
              </div>
              <div className="hidden max-w-[180px] flex-col text-right sm:flex">
                <span className="truncate text-xs font-semibold">
                  {user.username}
                </span>
                <span className="text-[10px] text-slate-500">
                  Chief Risk Officer (CRO)
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#eaedff] px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
            >
              <LogOut size={15} />
              <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* KONTEN UTAMA */}
      <main
        id="dashboard"
        className="mx-auto max-w-7xl px-5 pb-10 pt-24 lg:px-12"
      >
        <div className="flex flex-col gap-8">
          {/* BANNER SAMBUTAN */}
          <section className="flex flex-col items-start justify-between gap-5 rounded-xl border border-[#c4c5d7]/40 bg-[#f2f3ff] p-6 shadow-sm md:flex-row md:items-center md:p-8">
            <div className="flex flex-col gap-2">
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#eaedff] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                <MapPin size={12} />
                AFT SAM RATULANGI
              </div>

              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#131b2e] md:text-[30px]">
                Selamat Datang, {user.username}
              </h1>

              <p className="max-w-2xl text-sm leading-6 text-slate-600">
                Pantau dan verifikasi kepatuhan keselamatan armada refueller
                sebelum penyaluran bahan bakar avtur ke pesawat udara.
              </p>
            </div>

            <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white text-[#0037b0] shadow-sm md:flex">
              <Activity size={30} />
            </div>
          </section>

          {/* RINGKASAN STATUS DARI DATABASE */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="TOTAL ARMADA REFUELLER"
              value={fleet.length}
              unit="Unit"
              icon={<Truck size={25} />}
              iconClass="bg-[#eaedff] text-[#0037b0]"
              valueClass="text-[#131b2e]"
            />
            <SummaryCard
              title="DISETUJUI"
              value={readyCount}
              unit="Unit"
              icon={<CheckCircle2 size={25} />}
              iconClass="bg-[#eaedff] text-[#0037b0]"
              valueClass="text-[#0037b0]"
            />
            <SummaryCard
              title="MENUNGGU CHECKLIST"
              value={checklistCount + rejectedCount}
              unit="Unit"
              icon={<AlertTriangle size={25} />}
              iconClass="bg-orange-100 text-orange-700"
              valueClass="text-orange-700"
              extra={`${rejectedCount} perlu inspeksi ulang`}
            />
            <SummaryCard
              title="MENUNGGU APPROVAL"
              value={pendingCount}
              unit="Unit"
              icon={<ClipboardCheck size={25} />}
              iconClass="border border-amber-200 bg-amber-50 text-amber-700"
              valueClass="text-amber-700"
            />
          </section>

          {/* DAFTAR ARMADA */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardList size={24} className="text-[#0037b0]" />
                  <h2 className="text-xl font-bold tracking-tight">
                    Refueller Inspection &amp; Checklist
                  </h2>
                </div>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                  Status pemeriksaan harian berdasarkan data inspeksi kendaraan.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setRefreshKey((value) => value + 1)}
                disabled={loadingVehicles}
                className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 md:self-auto"
              >
                <RefreshCw
                  size={14}
                  className={loadingVehicles ? "animate-spin" : ""}
                />
                Muat Ulang
              </button>
            </div>

            {loadingVehicles && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                <span className="inline-flex items-center gap-2">
                  <RefreshCw size={16} className="animate-spin" />
                  Memuat status kendaraan dari PostgreSQL...
                </span>
              </div>
            )}

            {!loadingVehicles && vehicleError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-5"
              >
                <p className="font-semibold text-red-700">
                  Gagal memuat status kendaraan
                </p>
                <p className="mt-1 text-sm text-red-600">{vehicleError}</p>
                <button
                  type="button"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            {!loadingVehicles && !vehicleError && fleet.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada kendaraan yang terdaftar.
              </div>
            )}

            {!loadingVehicles && !vehicleError && fleet.length > 0 && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {fleet.map((item) => {
                  const status = statusInfo[item.status];

                  return (
                    <article
                      key={item.id}
                      className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                        item.status === "checklist"
                          ? "border-2 border-[#0037b0]/40"
                          : item.status === "pending"
                            ? "border-amber-300"
                            : item.status === "rejected"
                              ? "border-red-300"
                              : "border-[#c4c5d7]/50"
                      }`}
                    >
                      <div className="flex flex-col gap-4 p-5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded px-2.5 py-1 text-sm font-bold ${
                              item.status === "checklist"
                                ? "bg-[#0037b0] text-white"
                                : "bg-[#eaedff] text-slate-800"
                            }`}
                          >
                            {item.id}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.color}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${status.dot} ${
                                item.status === "pending" ||
                                item.status === "checklist"
                                  ? "animate-pulse"
                                  : ""
                              }`}
                            />
                            {status.label}
                          </span>
                        </div>

                        <div className="flex flex-col gap-3 text-xs text-slate-500">
                          {item.status === "checklist" ? (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <span>Status Pemeriksaan:</span>
                                <span className="text-right font-semibold text-orange-700">
                                  Belum Diperiksa
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span>Petugas:</span>
                                <span className="font-semibold text-slate-800">
                                  -
                                </span>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <span>Waktu Inspeksi:</span>
                                <span className="text-right font-semibold text-slate-800">
                                  {item.time}
                                </span>
                              </div>
                              <div className="flex items-start justify-between gap-2">
                                <span>Petugas CRO:</span>
                                <span className="text-right font-semibold text-slate-800">
                                  {item.officer}
                                </span>
                              </div>

                              {item.status === "pending" && (
                                <div className="font-medium text-amber-700">
                                  Menunggu tinjauan Kepala Regu
                                </div>
                              )}

                              {item.status === "rejected" && (
                                <div className="font-medium text-red-600">
                                  Perlu inspeksi ulang
                                </div>
                              )}

                              {item.status === "ready" && (
                                <div className="font-medium text-blue-700">
                                  Telah disetujui
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 border-t border-slate-100 bg-[#f2f3ff]/70 p-4">
                        <button
                          type="button"
                          onClick={() => handleVehicleAction(item)}
                          className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition ${
                            item.status === "rejected"
                              ? "bg-red-600 hover:bg-red-700"
                              : "bg-[#0037b0] hover:bg-[#1d4ed8]"
                          }`}
                        >
                          {item.status === "ready" && <Eye size={16} />}
                          {item.status === "checklist" && (
                            <ClipboardPenLine size={16} />
                          )}
                          {item.status === "pending" && (
                            <FileCheck2 size={16} />
                          )}
                          {item.status === "rejected" && (
                            <RotateCcw size={16} />
                          )}

                          {item.status === "ready" && "Lihat Status"}
                          {item.status === "checklist" && "Inspeksi Sekarang"}
                          {item.status === "pending" && "Lihat Detail Approval"}
                          {item.status === "rejected" && "Inspeksi Ulang"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIWAYAT CHECKLIST */}
          <section
            id="history"
            className="scroll-mt-24 flex flex-col items-start justify-between gap-5 rounded-xl border border-[#c4c5d7]/40 bg-white p-6 shadow-sm md:flex-row md:items-center"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#eaedff] text-[#0037b0]">
                <History size={27} />
              </div>
              <div>
                <h3 className="text-base font-bold">
                  Riwayat Pemeriksaan (History Log)
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                  Akses arsip digital checklist harian dan catatan pemeriksaan
                  keselamatan terdahulu.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => router.push("/cro#history")}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-[#eaedff] px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-[#d5e3fc] md:w-auto"
            >
              <Clock3 size={16} />
              Buka Log History
            </button>
          </section>

          <p className="text-center text-[11px] text-slate-400">
            Status armada ditampilkan berdasarkan data inspeksi dari server.
          </p>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-100 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 text-center text-[10px] text-slate-500 sm:flex-row sm:text-left lg:px-12">
          <span>
            © {new Date().getFullYear()} Apex Aviation Fuel Risk Monitoring
            System.
          </span>
          <span>SOP Ref AV-REFUEL-REG-04</span>
        </div>
      </footer>

      {/* MODAL DETAIL ARMADA */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
          onClick={() => setSelectedItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="fleet-modal-title"
            className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0037b0]">
                  Detail Armada Refueller
                </p>
                <h3
                  id="fleet-modal-title"
                  className="mt-1 text-xl font-bold"
                >
                  {selectedItem.id}
                </h3>
              </div>

              <button
                type="button"
                aria-label="Tutup detail"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">Status saat ini</span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    statusInfo[selectedItem.status].color
                  }`}
                >
                  {statusInfo[selectedItem.status].label}
                </span>
              </div>

              <div className="rounded-lg bg-[#f2f3ff] p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Informasi pemeriksaan
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {selectedItem.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <span className="text-[11px] text-slate-500">
                    Waktu inspeksi
                  </span>
                  <p className="mt-1 text-sm font-semibold">
                    {selectedItem.time}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <span className="text-[11px] text-slate-500">
                    Petugas CRO
                  </span>
                  <p className="mt-1 break-words text-sm font-semibold">
                    {selectedItem.officer}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <span className="text-[11px] text-slate-500">
                    Ditinjau oleh Kepala Regu
                  </span>
                  <p className="mt-1 break-words text-sm font-semibold">
                    {selectedItem.reviewer}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <span className="text-[11px] text-slate-500">
                    Waktu peninjauan
                  </span>
                  <p className="mt-1 text-sm font-semibold">
                    {selectedItem.reviewedAt}
                  </p>
                </div>
              </div>

              {selectedItem.reviewNotes.trim() && (
                <div className="rounded-lg border border-slate-200 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Catatan peninjauan
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {selectedItem.reviewNotes}
                  </p>
                </div>
              )}

              {selectedItem.status === "pending" && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  Checklist unit ini menunggu persetujuan Kepala Regu. Proses
                  approval dilakukan melalui akun USER/Kepala Regu.
                </div>
              )}

              {selectedItem.status === "ready" && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                  Inspeksi telah disetujui. Status ini menunjukkan persetujuan
                  checklist dan bukan pengganti pemeriksaan teknis kendaraan.
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="w-full rounded-lg bg-[#0037b0] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1d4ed8]"
              >
                Tutup Detail
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type SummaryCardProps = {
  title: string;
  value: number;
  unit: string;
  icon: React.ReactNode;
  iconClass: string;
  valueClass: string;
  extra?: string;
};

function SummaryCard({
  title,
  value,
  unit,
  icon,
  iconClass,
  valueClass,
  extra,
}: SummaryCardProps) {
  return (
    <article className="flex min-h-[112px] items-center justify-between gap-3 rounded-xl border border-[#c4c5d7]/40 bg-white p-5 shadow-sm">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {title}
        </p>

        <div className="mt-2 flex items-baseline gap-1.5">
          <span className={`text-3xl font-bold leading-none ${valueClass}`}>
            {value}
          </span>
          <span className="text-xs font-medium text-slate-500">{unit}</span>
        </div>

        {extra && (
          <p className="mt-1.5 text-[10px] font-semibold text-slate-500">
            {extra}
          </p>
        )}
      </div>

      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
      >
        {icon}
      </div>
    </article>
  );
}
