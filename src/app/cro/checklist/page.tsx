"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, CheckCircle2, MessageSquare, Minus,
  ClipboardCheck, Home, Save, Send, ShieldCheck,
} from "lucide-react";

type Status = "S" | "COMMENT" | "NA";

const groups = [
  {
    title: "Cleanliness (Kebersihan Unit)",
    items: ["General Cabin & Exterior Cleanliness"],
  },
  {
    title: "Truck Condition (Kondisi Truk / Chassis & Mesin)",
    items: [
      "Fuel Level & Quality", "Radiator Condition / Water",
      "Lubricant Condition", "Battery Condition", "Brake System",
      "General Engine Condition", "Horn / Klakson", "Wiper & Washer",
      "Head & Tail Lamps Condition", "Sign Lamps / Hazard",
      "Beacon Light (Strobe / Rotary)", "Fuelling Lamps",
      "PTO / Hydraulic Pump", "Air Compressor System",
      "Mirrors (Kaca Spion Lengkap)", "Tires Condition",
      "General Condition of Transmission", "Hydraulic Ladder / Platform",
      "Rearward Gear Warning Buzzer",
    ],
  },
  {
    title: "Tank Condition (Kondisi Tangki)",
    items: [
      "Step Condition", "Jet Level Sensor Condition",
      "Pressure Vacuum Valve / Free Vent", "Water Drain Line Tank",
    ],
  },
  {
    title: "Safety Equipments (Peralatan Keselamatan)",
    items: [
      "Flame Trap Condition", "Grounding and/or Bonding",
      "Interlock System", "Seal Override Interlock System",
      "Seal Override Deadman",
      "Fire Extinguishers - APAR (2 x 9kg DCP + CO2)",
      'Product & Safety Decals ("Dilarang Merokok" / Hazard Class 3)',
      "Safety Traffic Cones",
    ],
  },
  {
    title: "Refuelling Equipments (Peralatan Penyaluran Bahan Bakar)",
    items: [
      "Underwing Hoses & Hose Reel Condition",
      "Platform Deck Hoses Condition",
      "Condition of Flowmeter & Calibration",
      "Deadman Control Condition", "Input Coupler Condition",
      "Date of Last Filter Change", "PCV & Pressure Regulator",
      "Nitrogen Pressure Indicator", "Inlet Pressure Indicator",
      "PCV Monitor Indicator", "PCV Air Reference Indicator",
      "PDG Indicator (Pressure Differential Gauge)",
    ],
  },
  {
    title: "Others (Lain-lain & Aksesoris Pendukung)",
    items: [
      "Operating Hours Record", "Rubber Blocks (Wheel Chocks)",
      "Oil Absorbent / Spill Kit", "Sight Glass / Visijar Condition",
      "Ladder Wellness & Hooks", "Fuel Leaks Inspection",
      "Dust Cap Input Coupler & Underwing Coupling",
      "Sampling Bucket with Bonding Wire",
      "Filter & Tank Sumps Drain Valve",
    ],
  },
];

function ChecklistContent() {
  const router = useRouter();
  const params = useSearchParams();
  const unit = params.get("unit") || "SRI-16";

  const [answers, setAnswers] = useState<Record<string, Status>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allItems = useMemo(
    () =>
      groups.flatMap((group, groupIndex) =>
        group.items.map((name, itemIndex) => ({
          id: `${groupIndex + 1}.${itemIndex + 1}`,
          name,
          groupIndex,
        })),
      ),
    [],
  );

  const total = allItems.length;
  const checked = Object.keys(answers).length;
  const satisfactory = Object.values(answers).filter((v) => v === "S").length;
  const commentCount = Object.values(answers).filter((v) => v === "COMMENT").length;
  const naCount = Object.values(answers).filter((v) => v === "NA").length;
  const progress = Math.round((checked / total) * 100);

  function choose(id: string, status: Status) {
    setAnswers((previous) => ({ ...previous, [id]: status }));
    setMessage("");
  }


async function submitChecklist() {
  if (isSubmitting) return;

  if (checked < total) {
    setMessage(`Masih ada ${total - checked} item yang belum diperiksa.`);
    return;
  }

  const hasCommentWithoutNote = allItems.some(
    (item) =>
      answers[item.id] === "COMMENT" &&
      !comments[item.id]?.trim(),
  );

  if (hasCommentWithoutNote) {
    setMessage("Lengkapi catatan pada setiap item yang berstatus Comment.");
    return;
  }

  setIsSubmitting(true);
  setMessage("");

  try {
    const response = await fetch(
      "/api/inspections",
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          unit,
          generalNotes: notes,
          items: allItems.map((item) => ({
            itemCode: item.id,
            itemName: item.name,
            status: answers[item.id],
            comment: comments[item.id] || "",
          })),
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Gagal mengirim checklist.",
      );
    }

    setMessage(
      `Berhasil! Checklist ${unit} sudah dikirim kepada Kepala Regu dan menunggu persetujuan.`,
    );
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat mengirim checklist.";

    setMessage(errorMessage);
  } finally {
    setIsSubmitting(false);
  }
}


  return (
    <div className="min-h-screen bg-[#faf8ff] text-[#131b2e]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#e2e7ff] bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0037b0] text-lg font-bold text-white">
              A
            </div>
            <div>
              <div className="font-bold tracking-tight">Apex Aviation</div>
              <div className="text-xs text-slate-500">
                Aviation Fuel Risk Monitoring
              </div>
            </div>
            <span className="hidden rounded-full bg-[#f2f3ff] px-3 py-1 text-xs font-semibold text-[#0037b0] sm:inline">
              CRO Ops
            </span>
          </div>

          <button
            onClick={() => router.push("/cro")}
            className="flex items-center gap-2 rounded-lg bg-[#f2f3ff] px-3 py-2 text-sm font-semibold hover:bg-[#e2e7ff]"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Kembali</span>
          </button>
        </div>
      </header>

      <main>
        {/* Breadcrumb and title */}
        <section className="border-b border-[#dae2fd] bg-[#f2f3ff] px-4 py-6 md:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <Home size={15} />
              <button onClick={() => router.push("/cro")} className="hover:text-[#0037b0]">
                Dashboard
              </button>
              <span>/</span>
              <span className="font-semibold text-slate-700">{unit}</span>
              <span>/</span>
              <span>Formulir Inspeksi Harian</span>
            </div>

            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#dae2fd] px-3 py-1.5 text-xs font-semibold text-[#0037b0]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#1d4ed8]" />
                  Sedang Berlangsung (In Progress)
                </div>
                <h1 className="flex items-start gap-3 text-2xl font-bold tracking-tight md:text-3xl">
                  <span className="rounded-lg bg-[#0037b0] p-2 text-white">
                    <ClipboardCheck size={25} />
                  </span>
                  Formulir Pemeriksaan & Checklist Harian Refueller
                </h1>
                <p className="mt-3 text-sm text-slate-500">
                  Periksa setiap item dan catat temuan sebelum diajukan kepada Kepala Regu.
                </p>
              </div>

              <div className="rounded-xl border border-[#e2e7ff] bg-white p-4 md:min-w-56">
                <div className="text-xs text-slate-500">Unit yang diperiksa</div>
                <div className="mt-1 text-xl font-bold">{unit}</div>
                <div className="text-sm text-slate-500">Refueller</div>
              </div>
            </div>
          </div>
        </section>

        {/* Checklist groups */}
        <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-7 md:px-8">
          {groups.map((group, groupIndex) => {
            const groupItems = allItems.filter(
              (item) => item.groupIndex === groupIndex,
            );
            const groupComments = groupItems.filter(
              (item) => answers[item.id] === "COMMENT",
            ).length;

            return (
              <section
                key={group.title}
                className="overflow-hidden rounded-xl border border-[#e2e7ff] bg-white shadow-sm"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[#e2e7ff] bg-[#f2f3ff] px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0037b0] font-bold text-white">
                      {groupIndex + 1}
                    </span>
                    <h2 className="font-bold">{group.title}</h2>
                  </div>
                  <span className="shrink-0 rounded bg-[#e2e7ff] px-2.5 py-1 text-xs font-semibold text-[#0037b0]">
                    {groupComments} Comment
                  </span>
                </div>

                <div className="space-y-3 p-4 md:p-6">
                  {groupItems.map((item) => {
                    const selected = answers[item.id];

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#f7f8ff] p-4 transition hover:bg-[#f2f3ff]"
                      >
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                          <div className="flex items-start gap-3">
                            <span className="rounded bg-[#e2e7ff] px-2 py-1 font-mono text-xs font-bold text-slate-600">
                              {item.id}
                            </span>
                            <div className="pt-0.5 font-semibold leading-6">
                              {item.name}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                            <button
                              type="button"
                              onClick={() => choose(item.id, "S")}
                              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                                selected === "S"
                                  ? "border-[#0037b0] bg-[#1d4ed8] text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-[#0037b0]"
                              }`}
                            >
                              <CheckCircle2 size={16} /> [S]
                            </button>

                            <button
                              type="button"
                              onClick={() => choose(item.id, "COMMENT")}
                              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                                selected === "COMMENT"
                                  ? "border-[#a73400] bg-[#7f2500] text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-[#a73400]"
                              }`}
                            >
                              <MessageSquare size={16} /> Comment
                            </button>

                            <button
                              type="button"
                              onClick={() => choose(item.id, "NA")}
                              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                                selected === "NA"
                                  ? "border-slate-400 bg-[#dae2fd] text-slate-800"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                              }`}
                            >
                              <Minus size={16} /> [N/A]
                            </button>
                          </div>
                        </div>

                        {selected === "COMMENT" && (
                          <div className="mt-4 border-t border-[#e2e7ff] pt-4">
                            <label className="mb-2 block text-sm font-semibold text-[#7f2500]">
                              Catatan / Temuan — {item.id}
                            </label>
                            <textarea
                              value={comments[item.id] || ""}
                              onChange={(e) =>
                                setComments((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              rows={2}
                              placeholder="Jelaskan kondisi atau temuan pada item ini..."
                              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none transition focus:border-[#0037b0]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Progress */}
          <section className="rounded-xl border border-[#e2e7ff] bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-48">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-[#0037b0]">
                    {checked}
                  </span>
                  <span className="text-sm text-slate-500">/ {total} Item Diperiksa</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Progress Penyelesaian
                </div>
              </div>

              <div className="flex-1">
                <div className="h-2.5 overflow-hidden rounded-full bg-[#f2f3ff]">
                  <div
                    className="h-full rounded-full bg-[#0037b0] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span><b className="text-slate-800">{satisfactory}</b> Satisfactory</span>
                  <span><b className="text-slate-800">{commentCount}</b> Comment</span>
                  <span><b className="text-slate-800">{naCount}</b> N/A</span>
                  <span className="rounded-full bg-[#dce1ff] px-2.5 py-1 font-bold text-[#0037b0]">
                    {progress}% Lengkap
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* General notes */}
          <section className="rounded-xl border border-[#e2e7ff] bg-white p-5 shadow-sm md:p-7">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-lg bg-[#e2e7ff] p-2 text-[#0037b0]">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h2 className="text-xl font-bold">
                  Catatan Umum & Pengesahan Inspeksi
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Lengkapi kesimpulan operasional sebelum pengajuan kepada Kepala Regu.
                </p>
              </div>
            </div>

            <label className="mb-2 block text-sm font-semibold">
              Catatan Umum Pemeriksa (General Operational Notes)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={5}
              placeholder="Masukkan catatan umum atau temuan selama pemeriksaan shift ini..."
              className="w-full rounded-lg border border-slate-200 bg-[#f7f8ff] p-3.5 text-sm outline-none transition focus:border-[#0037b0] focus:bg-white"
            />

            <div className="mt-3 flex items-start gap-2 text-sm text-slate-500">
              <ClipboardCheck size={17} className="mt-0.5 shrink-0 text-[#0037b0]" />
              <span>
                Status rekomendasi:{" "}
                <b className="text-slate-800">
                  {checked === total
                    ? "PENGISIAN CHECKLIST LENGKAP"
                    : "MENUNGGU PENGISIAN LENGKAP"}
                </b>
              </span>
            </div>

            {message && (
              <div className="mt-4 rounded-lg border border-[#c4c5d7] bg-[#f2f3ff] p-3 text-sm text-slate-700">
                {message}
              </div>
            )}

            <div className="mt-6 flex flex-col justify-between gap-3 border-t border-[#e2e7ff] pt-5 sm:flex-row sm:items-center">
              <button
                onClick={() => router.push("/cro")}
                className="rounded-lg bg-[#f2f3ff] px-5 py-3 text-sm font-semibold hover:bg-[#e2e7ff]"
              >
                Batalkan
              </button>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => {
                    sessionStorage.setItem(
                      `draft-${unit}`,
                      JSON.stringify({ answers, comments, notes }),
                    );
                    setMessage("Draft tersimpan sementara di browser ini.");
                  }}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#e2e7ff] px-5 py-3 text-sm font-semibold text-[#0037b0] hover:bg-[#dce1ff]"
                >
                  <Save size={17} /> Simpan Draft
                </button>


<button
  type="button"
  onClick={submitChecklist}
  disabled={isSubmitting}
  className="flex items-center justify-center gap-2 rounded-lg bg-[#0037b0] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-60"
>
  <Send size={17} />
  {isSubmitting
    ? "Mengirim Checklist..."
    : "Kirim ke Kepala Regu (Submit)"}
</button>

              </div>
            </div>
          </section>
        </section>
      </main>

      <footer className="border-t border-[#e2e7ff] bg-white px-4 py-5 text-center text-xs text-slate-500">
        Refueller Check · Formulir Inspeksi Harian
      </footer>
    </div>
  );
}

export default function ChecklistPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-slate-500">
          Memuat formulir checklist...
        </div>
      }
    >
      <ChecklistContent />
    </Suspense>
  );
}