
"use client";

import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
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
  Eye,
  RefreshCw,
  X,
  CircleAlert,
  Check,
  XCircle,
  MessageSquare,
  Download,
} from "lucide-react";

type User = {
  id: number;
  username: string;
  role: string;
};


type InspectionStatus = "approved" | "pending" | "rejected";

type Inspection = {
  inspection_id: number | null;
  vehicle_id: number;
  vehicle_code: string;
  status: InspectionStatus | null;
  inspection_date: string | null;
  general_notes: string | null;
  cro_username: string | null;
  reviewer_username: string | null;
  review_decision: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  total_items: number;
  satisfaction_count: number;
  na_count: number;
};


type ChecklistItem = {
  id: number;
  item_code: string;
  item_name: string;
  result: string;
  comment: string | null;
};

type Review = {
  id: number;
  reviewer_user_id: number;
  reviewer_username: string;
  decision: string;
  review_notes: string | null;
  reviewed_at: string | null;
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

type InspectionDetail = {
  inspection: {
    inspection_id: number;
    vehicle_id: number;
    vehicle_code: string;
    cro_user_id: number;
    cro_username: string;
    inspection_date: string;
    status: InspectionStatus;
    general_notes: string | null;
  };
  items: ChecklistItem[];
  reviews: Review[];
};

const API = "/api";


const statusConfig: Record<
  InspectionStatus | "not_inspected",
  { label: string; className: string; dotClass: string }
> = {
  approved: {
    label: "Disetujui",
    className: "bg-[#dae2fd] text-[#0037b0]",
    dotClass: "bg-[#0037b0]",
  },
  pending: {
    label: "Menunggu Approval",
    className: "bg-[#ffdbcf] text-[#7f2500]",
    dotClass: "bg-[#a73400]",
  },
  rejected: {
    label: "Ditolak",
    className: "bg-[#ffdad6] text-[#93000a]",
    dotClass: "bg-[#ba1a1a]",
  },
  not_inspected: {
    label: "Belum Diinspeksi",
    className: "bg-slate-100 text-slate-600",
    dotClass: "bg-slate-400",
  },
};


function formatDate(value: string | null | undefined) {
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

export default function UserPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState<"success" | "error">("success");

  const [selectedInspection, setSelectedInspection] =
    useState<Inspection | null>(null);
  const [detail, setDetail] = useState<InspectionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");


  const [reviewNotes, setReviewNotes] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const loadInspections = useCallback(async () => {
    setRefreshing(true);

    try {
      const response = await fetch(`${API}/user/inspections`, {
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
        throw new Error(data.message || "Gagal mengambil daftar inspeksi.");
      }

      // Backend mengirim data dalam properti "inspections".
      setInspections(
        Array.isArray(data.inspections) ? data.inspections : []
      );
    } catch (error) {
      setNoticeType("error");
      setNotice(
        error instanceof Error
          ? error.message
          : "Tidak dapat terhubung ke backend."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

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
        router.replace("/");
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (user) void loadInspections();
  }, [user, loadInspections]);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await fetch(`${API}/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Gagal logout:", error);
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  async function openDetail(inspection: Inspection) {
    setSelectedInspection(inspection);
    setDetail(null);
    setReviewNotes("");
    setDetailLoading(true);
    setNotice("");

    try {
      const response = await fetch(
        `${API}/user/inspections/${inspection.inspection_id}`,
        {
          credentials: "include",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Gagal mengambil detail checklist.");
      }

      setDetail(data);
    } catch (error) {
      setNoticeType("error");
      setNotice(
        error instanceof Error
          ? error.message
          : "Gagal mengambil detail checklist."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  //fungsi pdf
  
  

function downloadChecklistPDF() {
  if (!detail) {
    alert("Detail checklist belum tersedia.");
    return;
  }

  const { inspection, items, reviews } = detail;

  if (inspection.status !== "approved") {
    alert("PDF hanya dapat diunduh untuk checklist yang sudah disetujui.");
    return;
  }

  const pdf = new jsPDF();

  pdf.setFontSize(16);
  pdf.text("APEX AVIATION", 14, 18);

  pdf.setFontSize(12);
  pdf.text("HASIL PEMERIKSAAN CHECKLIST REFUELLER", 14, 28);

  pdf.setFontSize(10);
  pdf.text(`Unit: ${inspection.vehicle_code}`, 14, 40);
  pdf.text(`CRO: ${inspection.cro_username}`, 14, 47);
  pdf.text(
    `Tanggal inspeksi: ${formatDate(inspection.inspection_date)}`,
    14,
    54
  );
  pdf.text("Status: DISETUJUI", 14, 61);

  autoTable(pdf, {
    startY: 69,
    head: [["No.", "Item Checklist", "Hasil", "Komentar"]],
    body: items.map((item, index) => [
      index + 1,
      item.item_name,
      item.result === "na" ? "N/A" : "Satisfaction",
      item.comment || "-",
    ]),
    styles: {
      fontSize: 8,
      cellPadding: 2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [0, 55, 176],
    },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 75 },
      2: { cellWidth: 28 },
      3: { cellWidth: "auto" },
    },
    margin: { left: 14, right: 14 },
  });

  const reviewer = reviews?.find(
    (review) => review.decision === "approved"
  );

  const reviewerName = reviewer?.reviewer_username || "-";
  const reviewNotes = reviewer?.review_notes || "-";

  const finalY =
    ((pdf as any).lastAutoTable?.finalY ?? 69) + 10;

  // Tambahkan halaman jika ruang untuk tanda persetujuan tidak cukup.
  let signatureY = finalY;

  if (signatureY > 250) {
    pdf.addPage();
    signatureY = 20;
  }

  pdf.setFontSize(9);
  pdf.text(`Kepala Regu: ${reviewerName}`, 14, signatureY);

  const noteLines = pdf.splitTextToSize(
    `Catatan persetujuan: ${reviewNotes}`,
    180
  );

  if (signatureY + 7 + noteLines.length * 5 > 280) {
    pdf.addPage();
    signatureY = 20;
  }

  pdf.text(
    `Catatan persetujuan: ${reviewNotes}`,
    14,
    signatureY + 7,
    { maxWidth: 180 }
  );

  pdf.save(
    `Checklist-${inspection.vehicle_code}-${inspection.inspection_date.slice(0, 10)}.pdf`
  );
}


//

  async function openHistory() {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(`${API}/user/history`, {
        credentials: "include",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Gagal mengambil riwayat.");
      }

      setHistoryEntries(
        Array.isArray(data.history) ? data.history : []
      );
    } catch (error) {
      setHistoryError(
        error instanceof Error
          ? error.message
          : "Tidak dapat mengambil riwayat inspeksi."
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  async function submitDecision(decision: "approve" | "reject") {
    if (!selectedInspection || decisionLoading) return;

    if (
      decision === "reject" &&
      !reviewNotes.trim()
    ) {
      setNoticeType("error");
      setNotice("Alasan penolakan wajib diisi.");
      return;
    }

    const confirmation =
      decision === "approve"
        ? `Setujui checklist ${selectedInspection.vehicle_code}?`
        : `Tolak checklist ${selectedInspection.vehicle_code}?`;

    if (!window.confirm(confirmation)) return;

    setDecisionLoading(true);
    setNotice("");

    try {
      const response = await fetch(
        `${API}/user/inspections/${selectedInspection.inspection_id}/${decision}`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reviewNotes: reviewNotes.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Keputusan gagal disimpan.");
      }

      setNoticeType("success");
      setNotice(data.message || "Keputusan berhasil disimpan.");

      setSelectedInspection(null);
      setDetail(null);
      setReviewNotes("");

      await loadInspections();
    } catch (error) {
      setNoticeType("error");
      setNotice(
        error instanceof Error
          ? error.message
          : "Tidak dapat menyimpan keputusan."
      );
    } finally {
      setDecisionLoading(false);
    }
  }

  const pendingCount = inspections.filter(
    (item) => item.status === "pending"
  ).length;

  const approvedCount = inspections.filter(
    (item) => item.status === "approved"
  ).length;

  const waitingChecklistCount = inspections.filter(
    (item) => item.status === null
  ).length;

  if (checkingSession || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8ff]">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#0037b0] border-t-transparent" />
          Memeriksa sesi login...
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf8ff] text-[#131b2e]">
      
<header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-md">
  <div className="mx-auto flex min-h-[72px] max-w-[1600px] items-center justify-between gap-4 px-5 lg:px-12">

    {/* LOGO DAN NAVIGASI */}
    <div className="flex min-w-0 items-center gap-5 lg:gap-10">

      {/* Logo */}
      <Link href="/user" className="flex shrink-0 items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0037b0] text-xl font-bold text-white">
          A
        </div>

        <div>
          <p className="text-[15px] font-bold text-[#131b2e]">
            Apex Aviation
          </p>
          <p className="text-[10px] text-slate-500">
            Refueller Check
          </p>
        </div>
      </Link>

      {/* Navigasi */}
      <nav className="flex items-center gap-1 border-l border-slate-200 pl-4 lg:pl-7">
        <Link
          href="/user"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0037b0] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#002b8a] sm:px-4"
        >
          <ShieldCheck size={16} />
          Dashboard
        </Link>

        <Link
          href="/user/history"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-[#eaedff] hover:text-[#0037b0] sm:px-4"
        >
          <History size={16} />
          <span className="hidden sm:inline">
            Riwayat Checklist
          </span>
        </Link>
      </nav>
    </div>

    {/* IDENTITAS PENGGUNA DAN LOGOUT */}
    <div className="flex shrink-0 items-center gap-3">

      <div className="hidden items-center gap-2 sm:flex">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eaedff] text-[#0037b0]">
          <ShieldCheck size={20} />
        </div>

        <div className="max-w-[150px] text-right">
          <p className="truncate text-xs font-semibold text-[#131b2e]">
            {user.username}
          </p>
          <p className="text-[10px] text-slate-500">
            Kepala Regu
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#eaedff] px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
      >
        <LogOut size={16} />
        <span className="hidden sm:inline">
          {loggingOut ? "Keluar..." : "Keluar"}
        </span>
      </button>

    </div>
  </div>
</header>


      <main className="mx-auto min-h-screen w-full max-w-[1600px] px-5 lg:px-12">
        <div className="flex flex-col gap-8 py-8">
          <section className="rounded-xl border border-[#c4c5d7]/40 bg-[#f2f3ff] p-6 shadow-sm md:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaedff] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
              <ShieldCheck size={13} className="text-[#0037b0]" />
              Supervisor Approval Hub
            </span>

            <h1 className="mt-3 text-2xl font-bold tracking-tight md:text-[32px]">
              Selamat Datang, {user.username}
            </h1>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Tinjau hasil inspeksi harian armada refueller yang diajukan
              oleh CRO. Periksa item checklist dan catat keputusan
              berdasarkan hasil pemeriksaan.
            </p>
          </section>

          {notice && (
            <div
              role="status"
              className={`flex items-start justify-between gap-3 rounded-lg border p-4 text-sm ${
                noticeType === "success"
                  ? "border-green-200 bg-green-50 text-green-900"
                  : "border-red-200 bg-red-50 text-red-900"
              }`}
            >
              <span>{notice}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setNotice("")}
              >
                <X size={17} />
              </button>
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="TOTAL ARMADA REFUELLER"
              value={inspections.length}
              icon={<Truck size={25} />}
              iconClass="bg-[#eaedff] text-[#0037b0]"
              valueClass="text-[#131b2e]"
            />
            <SummaryCard
              title="DISETUJUI"
              value={approvedCount}
              icon={<CheckCircle2 size={25} />}
              iconClass="bg-[#eaedff] text-[#0037b0]"
              valueClass="text-[#0037b0]"
            />
            <SummaryCard
              title="MENUNGGU CHECKLIST"
              value={waitingChecklistCount}
              icon={<AlertTriangle size={25} />}
              iconClass="bg-[#ffdad6] text-[#ba1a1a]"
              valueClass="text-[#ba1a1a]"
            />
            <SummaryCard
              title="MENUNGGU APPROVAL"
              value={pendingCount}
              icon={<ClipboardCheck size={25} />}
              iconClass="border border-amber-200 bg-amber-50 text-amber-700"
              valueClass="text-amber-700"
              extra={pendingCount > 0 ? "Perlu tindakan Anda" : undefined}
            />
          </section>

          <section className="flex flex-col gap-5">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
              <div>
                <div className="mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#0037b0]">
                  <ShieldCheck size={16} />
                  Validasi Kepala Regu
                </div>
                <h2 className="text-xl font-bold tracking-tight md:text-2xl">
                  Daftar Pengajuan Checklist
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Buka detail untuk memeriksa checklist dan memberikan
                  keputusan persetujuan atau penolakan.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadInspections()}
                disabled={refreshing}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 hover:bg-[#f2f3ff] disabled:opacity-60"
              >
                <RefreshCw
                  size={16}
                  className={refreshing ? "animate-spin" : ""}
                />
                Muat Ulang
              </button>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-sm md:p-6">
              {loading ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Memuat data inspeksi...
                </p>
              ) : inspections.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Belum ada pengajuan checklist dari CRO.
                </p>
              ) : (
                <div className="-mx-5 overflow-x-auto px-5 md:-mx-6 md:px-6">
                  <table className="w-full min-w-[950px] border-collapse text-left">
                    <thead>
                      <tr className="bg-[#f2f3ff] text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        <th className="rounded-l-lg px-4 py-3">Unit</th>
                        <th className="px-4 py-3">Kepala Regu</th>
                        <th className="px-4 py-3">CRO Inspektor</th>
                        <th className="px-4 py-3">Waktu Inspeksi</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Catatan</th>
                        <th className="rounded-r-lg px-4 py-3 text-right">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {inspections.map((inspection) => {
                        const config = inspection.status
                        ? statusConfig[inspection.status]
                        : statusConfig.not_inspected;

                        return (
                          <tr
                            key={inspection.vehicle_id}
                            className="border-b border-slate-100 hover:bg-[#f2f3ff]/60"
                          >
                            <td className="px-4 py-4">
                              <span className="rounded-lg bg-[#0037b0] px-3 py-2 text-xs font-bold text-white">
                                {inspection.vehicle_code}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-xs">
                              {inspection.reviewer_username || "-"}
                            </td>
                            <td className="px-4 py-4 text-xs font-semibold">
                              {inspection.cro_username || "-"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-4 text-xs">
                              {formatDate(inspection.inspection_date)}
                            </td>
                            <td className="px-4 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${config.className}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${config.dotClass}`}
                                />
                                {config.label}
                              </span>
                            </td>
                            <td className="max-w-[240px] px-4 py-4 text-xs leading-5 text-slate-600">
                              <p className="line-clamp-3">
                                {inspection.review_notes ||
                                  inspection.general_notes ||
                                  "-"}
                              </p>
                            </td>
                            <td className="px-4 py-4 text-right">
                              {inspection.inspection_id !== null ? (
                                <button
                                type="button"
                                onClick={() => void openDetail(inspection)}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0037b0] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                                >
                                  <Eye size={15} />
                                  Lihat Detail
                                  </button>
                                  ) : (
                                  <span className="text-xs text-slate-400">
                                    Belum Ada Checklist
                                    </span>
                                  )}

                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="mb-5 flex flex-col items-start justify-between gap-5 rounded-xl bg-white p-6 shadow-sm md:flex-row md:items-center md:p-7">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0037b0] text-white">
                <History size={28} />
              </div>
              <div>
                <h3 className="text-lg font-bold">
                  Riwayat & Arsip Checklist
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                  Riwayat keputusan tersimpan di database. Endpoint untuk
                  menampilkan arsip lengkap perlu ditambahkan.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void openHistory()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#e2e7ff] px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-[#d5e3fc]"
            >
              <History size={18} />
              Informasi Riwayat
            </button>
          </section>
        </div>
      </main>

      <footer className="bg-[#f2f3ff]">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-3 px-5 py-6 text-center sm:flex-row sm:text-left lg:px-12">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck size={18} className="text-[#0037b0]" />
            <span>
              © {new Date().getFullYear()} Apex Aviation Fuel Risk Monitoring
              System.
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            SOP Ref: AV-REFUEL-REG-04
          </span>
        </div>
      </footer>

      {selectedInspection && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#283044]/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!decisionLoading) {
              setSelectedInspection(null);
              setDetail(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 bg-[#f2f3ff] px-5 py-4">
              <div>
                <h3 id="detail-title" className="font-bold">
                  Detail Checklist: {selectedInspection.vehicle_code}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  CRO: {selectedInspection.cro_username} ·{" "}
                  {formatDate(selectedInspection.inspection_date)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail"
                disabled={decisionLoading}
                onClick={() => {
                  setSelectedInspection(null);
                  setDetail(null);
                }}
                className="rounded-lg p-2 text-slate-500 hover:bg-[#e2e7ff] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5 md:p-6">
              {detailLoading ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Memuat detail checklist...
                </p>
              ) : detail ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#f2f3ff] p-4">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        Status inspeksi
                      </p>
                      <p className="mt-1 text-sm font-bold">
                        {statusConfig[detail.inspection.status]?.label ||
                          detail.inspection.status}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600">
                      {detail.items.length} item checklist
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#f2f3ff] p-4">
                    <p className="text-xs font-semibold text-slate-500">
                      Catatan Umum CRO
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                      {detail.inspection.general_notes || "Tidak ada catatan."}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">Satisfaction</p>
                      <p className="mt-1 text-xl font-bold text-[#0037b0]">
                        {
                          detail.items.filter(
                            (item) => item.result === "satisfaction"
                          ).length
                        }
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">N/A</p>
                      <p className="mt-1 text-xl font-bold text-slate-700">
                        {
                          detail.items.filter((item) => item.result === "na")
                            .length
                        }
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-bold">
                      Item Checklist ({detail.items.length})
                    </h4>

                    {detail.items.length === 0 ? (
                      <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                        Tidak ada item checklist pada respons server.
                      </p>
                    ) : (
                      detail.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-slate-100 p-3"
                        >
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                            <div>
                              <p className="text-sm font-medium">
                                {item.item_name}
                              </p>
                              <p className="mt-1 text-[10px] text-slate-400">
                                Kode: {item.item_code}
                              </p>
                            </div>
                            <span
                              className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                                item.result === "satisfaction"
                                  ? "bg-[#dae2fd] text-[#0037b0]"
                                  : item.result === "na"
                                    ? "bg-slate-100 text-slate-600"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.result === "satisfaction"
                                ? "Satisfaction"
                                : item.result === "na"
                                  ? "N/A"
                                  : item.result}
                            </span>
                          </div>

                          {item.comment && (
                            <p className="mt-2 whitespace-pre-wrap rounded-md bg-amber-50 p-2 text-xs leading-5 text-amber-900">
                              <span className="font-semibold">
                                Catatan CRO:
                              </span>{" "}
                              {item.comment}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {detail.reviews?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold">
                        Riwayat Peninjauan
                      </h4>
                      {detail.reviews.map((review) => (
                        <div
                          key={review.id}
                          className="rounded-lg border border-slate-200 p-4"
                        >
                          <div className="flex flex-wrap justify-between gap-2">
                            <p className="text-sm font-semibold">
                              {review.reviewer_username}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatDate(review.reviewed_at)}
                            </p>
                          </div>
                          <p className="mt-2 text-xs font-semibold">
                            Keputusan:{" "}
                            {review.decision === "approved"
                              ? "Disetujui"
                              : "Ditolak"}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                            {review.review_notes || "Tidak ada catatan."}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}


                  {detail.inspection.status === "pending" && (
                    <div className="space-y-3 rounded-xl border border-[#c4c5d7]/60 p-4">
                      <div>
                        <h4 className="flex items-center gap-2 text-sm font-bold">
                          <MessageSquare size={17} />
                          Catatan Peninjauan
                        </h4>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          Isi catatan jika diperlukan. Alasan wajib diisi
                          apabila checklist ditolak.
                        </p>
                      </div>

                      <textarea
                        value={reviewNotes}
                        onChange={(event) =>
                          setReviewNotes(event.target.value)
                        }
                        rows={3}
                        maxLength={2000}
                        placeholder="Tulis catatan untuk CRO..."
                        disabled={decisionLoading}
                        className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/10 disabled:bg-slate-50"
                      />

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => void submitDecision("approve")}
                          disabled={decisionLoading || detail.items.length !== 53}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0037b0] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Check size={17} />
                          {decisionLoading
                            ? "Menyimpan..."
                            : "Approve Checklist"}
                        </button>

                        <button
                          type="button"
                          onClick={() => void submitDecision("reject")}
                          disabled={decisionLoading}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <XCircle size={17} />
                          {decisionLoading
                            ? "Menyimpan..."
                            : "Reject Checklist"}
                        </button>
                      </div>

                      {detail.items.length !== 53 && (
                        <p className="flex items-start gap-2 text-xs leading-5 text-amber-800">
                          <CircleAlert
                            size={15}
                            className="mt-0.5 shrink-0"
                          />
                          Jumlah item belum 53. Periksa data checklist
                          sebelum memberikan persetujuan.
                        </p>
                      )}
                    </div>
                  )}

                  {detail.inspection.status !== "pending" && (
                    <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                      Checklist ini sudah ditinjau. Keputusan baru tidak dapat
                      diberikan melalui halaman ini.
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                  Detail checklist belum dapat dimuat. Periksa koneksi backend
                  dan endpoint GET /api/user/inspections/:id.
                </div>
              )}
            </div>


            <div className="flex items-center justify-end gap-3 bg-[#f2f3ff] px-5 py-4">
              {detail?.inspection.status === "approved" && (
                <button
                type="button"
                onClick={downloadChecklistPDF}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0037b0] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#002b8a]"
                >
                  <Download size={18} />
                  Download PDF
                  </button>
                )}
                
                <button
                type="button"
                disabled={decisionLoading}
                onClick={() => {
                  setSelectedInspection(null);
                  setDetail(null);
                }}
                className="rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#e2e7ff] disabled:opacity-50"
                >
                  Tutup
                  </button>
              </div>
          </div>
        </div>
      )}


{historyOpen && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#283044]/50 p-4 backdrop-blur-sm"
    onClick={() => setHistoryOpen(false)}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-title"
      className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 bg-[#f2f3ff] px-5 py-4">
        <div className="flex items-center gap-3">
          <History size={24} className="text-[#0037b0]" />
          <div>
            <h3 id="history-title" className="font-bold">
              Riwayat Checklist
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Catatan pengajuan, persetujuan, dan penolakan.
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Tutup riwayat"
          onClick={() => setHistoryOpen(false)}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
        >
          <X size={18} />
        </button>
      </div>

      <div className="space-y-3 overflow-y-auto p-5">
        {historyLoading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Memuat riwayat inspeksi...
          </p>
        ) : historyError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {historyError}
          </div>
        ) : historyEntries.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Belum ada riwayat inspeksi.
          </p>
        ) : (
          historyEntries.map((entry, index) => (
            <article
              key={`${entry.inspection_id}-${entry.changed_at}-${index}`}
              className="rounded-lg border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-md bg-[#0037b0] px-2.5 py-1 text-xs font-bold text-white">
                    {entry.vehicle_code}
                  </span>

                  <p className="mt-3 text-sm font-semibold">
                    {entry.old_status === "not_submitted"
                      ? "Checklist diajukan"
                      : `${entry.old_status} → ${entry.new_status}`}
                  </p>
                </div>

                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    entry.new_status === "approved"
                      ? "bg-[#dae2fd] text-[#0037b0]"
                      : entry.new_status === "rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {entry.new_status === "approved"
                    ? "Disetujui"
                    : entry.new_status === "rejected"
                      ? "Ditolak"
                      : entry.new_status === "pending"
                        ? "Menunggu Approval"
                        : entry.new_status}
                </span>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-600">
                <p>
                  <span className="font-semibold">CRO:</span>{" "}
                  {entry.cro_username}
                </p>
                <p>
                  <span className="font-semibold">Diubah oleh:</span>{" "}
                  {entry.changed_by_username || "-"}
                </p>
                <p>
                  <span className="font-semibold">Waktu:</span>{" "}
                  {formatDate(entry.changed_at)}
                </p>
              </div>

              {entry.notes && (
                <div className="mt-3 rounded-md bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Catatan
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-slate-700">
                    {entry.notes}
                  </p>
                </div>
              )}
            </article>
          ))
        )}
      </div>


      <div className="flex items-center justify-end gap-3 bg-[#f2f3ff] px-5 py-4">
        <button
          type="button"
          onClick={() => router.push("/user/history")}
          className="rounded-lg bg-[#0037b0] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#002b8a]"
        >
          Riwayat Keseluruhan
        </button>

        <button
          type="button"
          onClick={() => setHistoryOpen(false)}
          className="rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#e2e7ff]"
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

type SummaryCardProps = {
  title: string;
  value: number;
  icon: React.ReactNode;
  iconClass: string;
  valueClass: string;
  extra?: string;
};

function SummaryCard({
  title,
  value,
  icon,
  iconClass,
  valueClass,
  extra,
}: SummaryCardProps) {
  return (
    <article className="flex min-h-[100px] items-center justify-between gap-3 rounded-xl border border-[#c4c5d7]/40 bg-white p-5 shadow-sm">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </p>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className={`text-3xl font-bold leading-none ${valueClass}`}>
            {value}
          </span>
          <span className="text-xs font-medium text-slate-500">Data</span>
        </div>
        {extra && (
          <p className="mt-1.5 text-[10px] font-semibold text-amber-700">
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
