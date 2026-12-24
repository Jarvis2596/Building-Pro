import { AlertTriangle, ArrowRight, CheckCircle2, Info, Wrench } from 'lucide-react';
import {
  FLOOR_MATERIALS,
  FRAME_MATERIALS,
  ROOF_COVERS,
  ROOF_STRUCTURES,
  WALL_MATERIALS,
} from '../domain/materials';
import { getSoilRecommendation, SNI_DISCLAIMER } from '../domain/soilData';
import {
  MaterialSpec,
  ProjectState,
  StructuralSummary,
  ValidationIssue,
} from '../domain/types';

interface ValidationMaterialsViewProps {
  project: ProjectState;
  summary: StructuralSummary;
  issues: ValidationIssue[];
  onUpdateMaterials: (patch: Partial<MaterialSpec>) => void;
  onApplyFix: (issue: ValidationIssue) => void;
  onNextStep: () => void;
}

export function ValidationMaterialsView({
  project,
  summary,
  issues,
  onUpdateMaterials,
  onApplyFix,
  onNextStep,
}: ValidationMaterialsViewProps) {
  const soil = getSoilRecommendation(project.soilType);
  const warnings = issues.filter((i) => i.severity === 'warning' || i.severity === 'error').length;

  return (
    <main className="mx-auto w-full max-w-[1220px] px-4 py-6 lg:px-8 lg:py-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-teal-800">
            Tahap 3 dari 5 · Validasi Struktur &amp; Spesifikasi Material
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 lg:text-[30px] [text-wrap:balance]">
            Audit kaidah struktur SNI dan tentukan material bangunan
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Perubahan pilihan material di bawah langsung memperbarui tampilan 3D serta kalkulasi
            volume dan biaya pada tahap estimasi RAB.
          </p>
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Lihat Estimasi RAB
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Structural summary strip */}
      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Ringkasan dimensi struktur">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Kolom Utama &amp; Praktis</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {summary.mainColumnCount} / {summary.practicalColumnCount} ttk
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            {summary.mainColumnSize} · {summary.practicalColumnSize}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Sloof &amp; Ring Balk</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {summary.sloofSize}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">Ring balk {summary.ringBalkSize}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Bentang Terpanjang</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {summary.maxSpanM.toFixed(1)} m
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            {summary.maxSpanM > 4.0 ? 'Balok min. 20×40 cm' : 'Standar aman < 4,0 m'}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Status Audit SNI</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {warnings === 0 ? 'Aman' : `${warnings} Catatan`}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">{soil.name}</p>
        </div>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Material Specification Palette */}
        <section className="space-y-6 lg:col-span-7" aria-labelledby="material-palette-heading">
          <div>
            <h2 id="material-palette-heading" className="text-base font-semibold text-slate-900">
              Palet Spesifikasi Bahan Bangunan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih material sesuai ketersediaan lokal dan anggaran proyek Anda.
            </p>
          </div>

          {/* Wall Material */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold text-slate-800">1. Material Dinding</h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {WALL_MATERIALS.map((mat) => {
                const active = project.materials.wall === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateMaterials({ wall: mat.id })}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-slate-300"
                        style={{ backgroundColor: mat.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-slate-900">{mat.label}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-600">{mat.pros}</p>
                    <p className="mt-2 font-mono text-[11px] font-medium text-teal-800 tabular-nums">
                      Rp {mat.unitPrice.toLocaleString('id-ID')}/{mat.unit}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Roof Structure */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold text-slate-800">2. Struktur Rangka Atap</h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ROOF_STRUCTURES.map((mat) => {
                const active = project.materials.roofStructure === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateMaterials({ roofStructure: mat.id })}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-slate-300"
                        style={{ backgroundColor: mat.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-slate-900">{mat.label}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{mat.spec}</p>
                    <p className="mt-1.5 font-mono text-[11px] font-medium text-teal-800 tabular-nums">
                      Rp {mat.unitPrice.toLocaleString('id-ID')}/{mat.unit}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Roof Cover */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold text-slate-800">3. Penutup Atap</h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ROOF_COVERS.map((mat) => {
                const active = project.materials.roofCover === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateMaterials({ roofCover: mat.id })}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-slate-300"
                        style={{ backgroundColor: mat.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-slate-900">{mat.label}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{mat.pros}</p>
                    <p className="mt-1.5 font-mono text-[11px] font-medium text-teal-800 tabular-nums">
                      Rp {mat.unitPrice.toLocaleString('id-ID')}/{mat.unit}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frames & Flooring */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold text-slate-800">4. Kusen Pintu &amp; Jendela</h3>
              <div className="mt-2.5 space-y-2">
                {FRAME_MATERIALS.map((mat) => {
                  const active = project.materials.frame === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateMaterials({ frame: mat.id })}
                      className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-xs ${
                        active ? 'border-teal-700 bg-teal-50/50 font-semibold' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-slate-900">
                        <span
                          className="h-3 w-3 rounded-sm border border-slate-300"
                          style={{ backgroundColor: mat.colorHex }}
                          aria-hidden="true"
                        />
                        {mat.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {(mat.unitPrice / 1_000_000).toFixed(2)} jt
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold text-slate-800">5. Penutup Lantai</h3>
              <div className="mt-2.5 space-y-2">
                {FLOOR_MATERIALS.map((mat) => {
                  const active = project.materials.floor === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateMaterials({ floor: mat.id })}
                      className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-xs ${
                        active ? 'border-teal-700 bg-teal-50/50 font-semibold' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-slate-900">
                        <span
                          className="h-3 w-3 rounded-sm border border-slate-300"
                          style={{ backgroundColor: mat.colorHex }}
                          aria-hidden="true"
                        />
                        {mat.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {mat.unitPrice.toLocaleString('id-ID')}/m²
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Right: SNI Compliance Audit Table */}
        <section className="lg:col-span-5" aria-labelledby="audit-heading">
          <h2 id="audit-heading" className="text-base font-semibold text-slate-900">
            Hasil Validasi Kaidah SNI
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Pemeriksaan otomatis bentang kolom, bidang dinding, pencahayaan, dan tanah.
          </p>

          <div className="mt-4 space-y-2.5">
            {issues.map((issue) => {
              const isPass = issue.severity === 'pass';
              const isErr = issue.severity === 'error';
              const isInfo = issue.severity === 'info';
              return (
                <div
                  key={issue.id}
                  className={`rounded-lg border p-3.5 text-xs ${
                    isPass
                      ? 'border-teal-200 bg-teal-50/40 text-teal-950'
                      : isErr
                        ? 'border-red-200 bg-red-50/60 text-red-950'
                        : isInfo
                          ? 'border-slate-200 bg-white text-slate-800'
                          : 'border-amber-200 bg-amber-50/60 text-amber-950'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isPass ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    ) : isInfo ? (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    ) : (
                      <AlertTriangle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${isErr ? 'text-red-700' : 'text-amber-700'}`}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{issue.title}</p>
                      <p className="mt-1 leading-relaxed opacity-90">{issue.message}</p>
                      <p className="mt-1.5 font-mono text-[11px] opacity-75">{issue.sniRef}</p>
                      {issue.fixAction && issue.fixLabel && (
                        <button
                          type="button"
                          onClick={() => onApplyFix(issue)}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800"
                        >
                          <Wrench className="h-3 w-3" aria-hidden="true" />
                          {issue.fixLabel}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-800">Rujukan Pondasi: </strong>
            {summary.foundationSpec}. {SNI_DISCLAIMER}
          </div>
        </section>
      </div>
    </main>
  );
}
