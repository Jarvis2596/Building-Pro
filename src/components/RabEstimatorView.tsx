import { useState } from 'react';
import { ArrowRight, CheckCircle2, Download, PackageCheck, Scissors, Table2 } from 'lucide-react';
import {
  exportBbsCsv,
  exportRabToCsv,
  exportShoppingCsv,
  formatRupiah,
} from '../domain/calculator';
import { REGION_INDICES } from '../domain/materials';
import {
  ProjectState,
  RabResult,
  RebarBendItem,
  RegionId,
  StructuralSummary,
} from '../domain/types';

type RabTab = 'boq' | 'shopping' | 'bbs';

interface RabEstimatorViewProps {
  project: ProjectState;
  summary: StructuralSummary;
  rab: RabResult;
  onChangeRegion: (regionId: RegionId) => void;
  onNextStep: () => void;
}

export function RebarShapeSvg({ item }: { item: RebarBendItem }) {
  const { shape, dimA, dimB, hookCm } = item;
  return (
    <svg viewBox="0 0 112 42" className="h-9 w-[104px] shrink-0" aria-hidden="true">
      {shape === 'straight_90' && (
        <g fill="none" stroke="#0F766E" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="12,12 12,26 100,26 100,12" />
          <text x="56" y="21" textAnchor="middle" fill="#0F172A" stroke="none" fontSize="8" fontFamily="IBM Plex Mono, monospace">
            {dimA} cm
          </text>
          <text x="12" y="9" textAnchor="middle" fill="#64748B" stroke="none" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
            {Math.round(hookCm / 2)}
          </text>
          <text x="100" y="9" textAnchor="middle" fill="#64748B" stroke="none" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
            {Math.round(hookCm / 2)}
          </text>
        </g>
      )}
      {shape === 'stirrup_135' && (
        <g fill="none" stroke="#B45309" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect x="28" y="8" width="56" height="24" rx="4" />
          {/* 135° seismic hooks */}
          <line x1="28" y1="10" x2="36" y2="17" />
          <line x1="31" y1="8" x2="39" y2="15" />
          <text x="56" y="40" textAnchor="middle" fill="#0F172A" stroke="none" fontSize="7.5" fontFamily="IBM Plex Mono, monospace">
            {dimA}×{dimB}
          </text>
        </g>
      )}
      {shape === 'l_dowel' && (
        <g fill="none" stroke="#0F766E" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20,10 20,30 96,30" />
          <text x="58" y="25" textAnchor="middle" fill="#0F172A" stroke="none" fontSize="8" fontFamily="IBM Plex Mono, monospace">
            A={dimA}
          </text>
          <text x="34" y="14" fill="#64748B" stroke="none" fontSize="7" fontFamily="IBM Plex Mono, monospace">
            B={dimB}
          </text>
        </g>
      )}
      {shape === 'u_footing' && (
        <g fill="none" stroke="#0F766E" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="14,10 22,29 90,29 98,10" />
          <text x="56" y="24" textAnchor="middle" fill="#0F172A" stroke="none" fontSize="8" fontFamily="IBM Plex Mono, monospace">
            {dimA} cm
          </text>
          <text x="14" y="38" textAnchor="middle" fill="#64748B" stroke="none" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
            {dimB}
          </text>
          <text x="98" y="38" textAnchor="middle" fill="#64748B" stroke="none" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
            {dimB}
          </text>
        </g>
      )}
      {shape === 'slab_mesh' && (
        <g fill="none" stroke="#334155" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <line x1="10" y1="22" x2="102" y2="22" />
          <polyline points="10,22 10,13" />
          <polyline points="102,22 102,13" />
          <line x1="28" y1="18" x2="28" y2="26" stroke="#0F766E" strokeWidth={1.2} />
          <line x1="56" y1="18" x2="56" y2="26" stroke="#0F766E" strokeWidth={1.2} />
          <line x1="84" y1="18" x2="84" y2="26" stroke="#0F766E" strokeWidth={1.2} />
          <text x="56" y="36" textAnchor="middle" fill="#0F172A" stroke="none" fontSize="7.5" fontFamily="IBM Plex Mono, monospace">
            {dimA} cm @150
          </text>
        </g>
      )}
    </svg>
  );
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function RabEstimatorView({
  project,
  summary,
  rab,
  onChangeRegion,
  onNextStep,
}: RabEstimatorViewProps) {
  const [tab, setTab] = useState<RabTab>('boq');
  const slug = project.name.toLowerCase().replace(/\s+/g, '-');

  const lumpSumCount = rab.items.filter(
    (it) => it.unit.trim().toLowerCase() === 'ls',
  ).length;

  return (
    <main className="mx-auto w-full max-w-[1260px] px-4 py-6 lg:px-8 lg:py-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium text-teal-800">
              Tahap 4 dari 5 · BoQ Terukur, Daftar Belanja &amp; Cut &amp; Bend Schedule
            </p>
            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {lumpSumCount === 0 ? '100% Item Terukur — Tanpa Lump Sum' : `${lumpSumCount} Item LS`}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 lg:text-[30px] [text-wrap:balance]">
            Estimasi RAB &amp; BoQ Komprehensif (Anti-Waste Lapangan)
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Seluruh pekerjaan dari Divisi 1–9 diurai menjadi volume fisik terukur tanpa Lump Sum,
            dilengkapi daftar belanja material bulat beserta persentase waste serta jadwal potongan
            dan tekukan besi (BBS) sesuai SNI 2052 &amp; SNI 2847.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => downloadCsv(exportRabToCsv(rab, project.name), `BoQ-RAB-${slug}.csv`)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            BoQ CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(exportShoppingCsv(rab, project.name), `Daftar-Belanja-${slug}.csv`)
            }
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Belanja CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCsv(exportBbsCsv(rab, project.name), `BBS-CutBend-${slug}.csv`)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            BBS CSV
          </button>
          <button
            type="button"
            onClick={onNextStep}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Output Teknis
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Region Index Selector & KPI Row */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-3">
          <label htmlFor="region-select" className="block text-xs font-semibold text-slate-800">
            Indeks Harga Regional (AHSP)
          </label>
          <select
            id="region-select"
            value={project.regionId}
            onChange={(e) => onChangeRegion(e.target.value as RegionId)}
            className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            {REGION_INDICES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (×{r.multiplier.toFixed(2)})
              </option>
            ))}
          </select>
          <p className="mt-2 text-[11px] text-slate-500">
            Durasi ±<strong className="font-mono text-slate-800 tabular-nums">{rab.estimatedWeeks} mgg</strong> ·{' '}
            {rab.items.length} item terukur
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-9">
          <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-4">
            <p className="text-xs text-teal-900">Estimasi Total RAB (Incl. 10%)</p>
            <p className="mt-1 font-mono text-lg font-bold text-teal-950 tabular-nums xl:text-xl">
              {formatRupiah(rab.grandTotal)}
            </p>
            <p className="mt-0.5 text-[11px] text-teal-800">
              {formatRupiah(rab.costPerM2)}/m² · {summary.enclosedFloorAreaM2} m² ({project.floors} Lt
              {project.hasBasement ? ' + Bsm' : ''})
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Estimasi Total Belanja Material</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums xl:text-xl">
              {formatRupiah(rab.totalShoppingEst)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {rab.shoppingList.length} SKU siap pesan (sudah incl. cadangan waste)
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Kebutuhan Besi (Cut &amp; Bend)</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums xl:text-xl">
              {rab.totalRebarKg.toLocaleString('id-ID')} kg
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              <strong className="font-mono text-slate-800">{rab.totalRebarBars12m}</strong> batang standar 12 m
            </p>
          </div>
        </div>
      </div>

      {/* Primary View Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setTab('boq')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
            tab === 'boq' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
          Rincian BoQ ({rab.items.length} Item)
        </button>
        <button
          type="button"
          onClick={() => setTab('shopping')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
            tab === 'shopping' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Daftar Belanja Material ({rab.shoppingList.length} SKU)
        </button>
        <button
          type="button"
          onClick={() => setTab('bbs')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
            tab === 'bbs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          Jadwal Besi Cut &amp; Bend ({rab.rebarSchedule.length} Kode)
        </button>
      </div>

      {/* TAB 1: BoQ & Distribution */}
      {tab === 'boq' && (
        <div className="mt-5 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Distribusi Anggaran per Divisi Pekerjaan
            </h2>
            <div className="mt-4 space-y-2.5">
              {rab.divisions.map((d) => (
                <div key={d.division} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-5 truncate font-medium text-slate-700 sm:col-span-4">
                    {d.division}. {d.name.replace('Pekerjaan ', '')}
                  </span>
                  <div className="col-span-4 h-2.5 overflow-hidden rounded-sm bg-slate-100 sm:col-span-5">
                    <div
                      className="h-full bg-teal-700"
                      style={{ width: `${Math.max(2, d.sharePercent)}%` }}
                    />
                  </div>
                  <span className="col-span-3 text-right font-mono text-[11px] text-slate-800 tabular-nums">
                    {formatRupiah(d.subtotal)}{' '}
                    <span className="hidden text-slate-400 sm:inline">({d.sharePercent}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Uraian Pekerjaan Terukur</th>
                  <th className="px-3 py-2.5 text-right">Volume</th>
                  <th className="px-3 py-2.5">Sat.</th>
                  <th className="px-3 py-2.5 text-right">Harga Satuan</th>
                  <th className="px-3 py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rab.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">{item.code}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium text-slate-900">{item.description}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.divisionName} · {item.basisNote}
                      </p>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-800 tabular-nums">
                      {item.volume.toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] font-semibold text-teal-800">
                      {item.unit}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                      {formatRupiah(item.unitPrice)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <tr>
                  <td colSpan={5} className="px-3 py-2.5 text-right text-xs">
                    Subtotal Biaya Konstruksi Langsung
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(rab.totalDirectCost)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-xs font-normal text-slate-600">
                    Biaya Tak Terduga / Kontinjensi (10%)
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-normal text-slate-700 tabular-nums">
                    {formatRupiah(rab.contingencyCost)}
                  </td>
                </tr>
                <tr className="border-t border-slate-300 bg-teal-50/70 text-teal-950">
                  <td colSpan={5} className="px-3 py-3 text-right text-sm font-bold">
                    Estimasi Total RAB
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-sm font-bold tabular-nums">
                    {formatRupiah(rab.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>
        </div>
      )}

      {/* TAB 2: Daftar Belanja Material Presisi (Anti-Waste) */}
      {tab === 'shopping' && (
        <section className="mt-5 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <strong className="text-slate-900">Panduan Pembelian Anti-Waste:</strong> Kolom{' '}
            <em>Qty Beli (Bulat)</em> sudah menambahkan cadangan potong/pecah (waste 5–10%) dan
            dibulatkan ke satuan dagang toko bangunan agar tukang tidak kekurangan atau kelebihan stok.
          </div>
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="px-3 py-2.5">Kategori</th>
                <th className="px-3 py-2.5">Nama Material &amp; Spesifikasi</th>
                <th className="px-3 py-2.5 text-right">Vol. Bersih</th>
                <th className="px-3 py-2.5 text-right">Waste</th>
                <th className="px-3 py-2.5 text-right">Qty Beli (Bulat)</th>
                <th className="px-3 py-2.5">Satuan Dagang</th>
                <th className="px-3 py-2.5 text-right">Est. Harga</th>
                <th className="px-3 py-2.5 text-right">Est. Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rab.shoppingList.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 font-medium text-teal-800">{s.category}</td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-[11px] text-slate-500">{s.spec}</p>
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                    {s.netVolume.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-amber-700 tabular-nums">
                    +{s.wastePct}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {s.buyQuantity.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{s.unit}</td>
                  <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                    {formatRupiah(s.estUnitPrice)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(s.estSubtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-300 bg-teal-50/70 font-bold text-teal-950">
              <tr>
                <td colSpan={7} className="px-3 py-3 text-right text-sm">
                  Total Estimasi Belanja Material
                </td>
                <td className="px-3 py-3 text-right font-mono text-sm tabular-nums">
                  {formatRupiah(rab.totalShoppingEst)}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>
      )}

      {/* TAB 3: Cut & Bend Schedule (Bar Bending Schedule / BBS) */}
      {tab === 'bbs' && (
        <section className="mt-5 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              <strong className="text-slate-900">Jadwal Potong &amp; Tekuk Besi (SNI 2052):</strong>{' '}
              Berat nominal = <code className="font-mono">0,006165 × d²</code> kg/m · Panjang batang komersial = 12 m.
            </span>
            <span className="font-mono font-semibold text-teal-900 tabular-nums">
              Total: {rab.totalRebarKg.toLocaleString('id-ID')} kg · {rab.totalRebarBars12m} btg (12 m)
            </span>
          </div>
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="px-3 py-2.5">Mark</th>
                <th className="px-3 py-2.5">Elemen Struktur &amp; Mutu</th>
                <th className="px-3 py-2.5">Dia.</th>
                <th className="px-3 py-2.5">Skema Tekukan</th>
                <th className="px-3 py-2.5 text-right">P. Potong</th>
                <th className="px-3 py-2.5 text-right">Jml (bh)</th>
                <th className="px-3 py-2.5 text-right">Total (m)</th>
                <th className="px-3 py-2.5 text-right">Berat (kg)</th>
                <th className="px-3 py-2.5 text-right">Btg 12 m</th>
                <th className="px-3 py-2.5 text-right">Waste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rab.rebarSchedule.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 font-mono font-bold text-teal-800">{r.markCode}</td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-slate-900">{r.element}</p>
                    <p className="text-[11px] text-slate-500">{r.steelGrade}</p>
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                    {r.steelGrade.includes('Ulir') ? `D${r.diameterMm}` : `Ø${r.diameterMm}`}
                  </td>
                  <td className="px-2 py-1">
                    <RebarShapeSvg item={r} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-800 tabular-nums">
                    {r.cutLengthCm} cm
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-800 tabular-nums">
                    {r.count.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                    {r.totalLengthM.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {r.totalWeightKg.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-teal-900 tabular-nums">
                    {r.bars12m}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-amber-700 tabular-nums">
                    {r.wastePct}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-300 bg-teal-50/70 font-bold text-teal-950">
              <tr>
                <td colSpan={7} className="px-3 py-3 text-right text-sm">
                  Total Kebutuhan Besi Tulangan
                </td>
                <td className="px-3 py-3 text-right font-mono text-sm tabular-nums">
                  {rab.totalRebarKg.toLocaleString('id-ID')} kg
                </td>
                <td className="px-3 py-3 text-right font-mono text-sm tabular-nums">
                  {rab.totalRebarBars12m} btg
                </td>
                <td className="px-3 py-3 text-right font-mono text-[11px] font-normal text-slate-600">
                  SNI 2052
                </td>
              </tr>
            </tfoot>
          </table>
        </section>
      )}
    </main>
  );
}
