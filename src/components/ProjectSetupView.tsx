import { AlertTriangle, ArrowRight, Check, Layers, Maximize2, ShieldCheck } from 'lucide-react';
import { getSoilRecommendation, SNI_DISCLAIMER, SOIL_RECOMMENDATIONS } from '../domain/soilData';
import { HOUSE_TEMPLATES, JABODETABEK_STYLES } from '../domain/templates';
import { ArchStyleId, FloorsCount, ProjectState, SoilType } from '../domain/types';
import { SoilIllustration } from './SoilIllustration';

interface ProjectSetupViewProps {
  project: ProjectState;
  onUpdate: (patch: Partial<ProjectState>) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectStyle: (styleId: ArchStyleId) => void;
  onProceed: () => void;
}

function StylePreviewSvg({ styleId }: { styleId: ArchStyleId }) {
  if (styleId === 'tropis') {
    return (
      <svg viewBox="0 0 180 88" className="h-20 w-full rounded border border-slate-200 bg-sky-50" aria-hidden="true">
        <rect x="0" y="68" width="180" height="20" fill="#D9E4D5" />
        {/* Wide tropical roof */}
        <polygon points="18,34 90,10 162,34" fill="#475569" />
        <rect x="14" y="32" width="152" height="4" fill="#334155" />
        {/* Off-white stucco body */}
        <rect x="34" y="36" width="112" height="32" fill="#F4F1EA" stroke="#CBD5E1" strokeWidth="1" />
        {/* Wood louver screen */}
        <rect x="42" y="40" width="24" height="28" fill="#8C5B35" />
        {[45, 49, 53, 57, 61].map((x) => (
          <line key={x} x1={x} y1="40" x2={x} y2="68" stroke="#5C3A1E" strokeWidth="1.2" />
        ))}
        {/* Wide glass windows */}
        <rect x="74" y="43" width="32" height="19" fill="#93C5FD" stroke="#334155" strokeWidth="1.4" />
        <line x1="90" y1="43" x2="90" y2="62" stroke="#334155" strokeWidth="1" />
        <rect x="114" y="44" width="18" height="24" fill="#7C4D2B" />
        {/* Palm / foliage */}
        <circle cx="22" cy="58" r="10" fill="#4D7C5A" />
        <circle cx="158" cy="56" r="11" fill="#3F6E4E" />
      </svg>
    );
  }
  if (styleId === 'amerika') {
    return (
      <svg viewBox="0 0 180 88" className="h-20 w-full rounded border border-slate-200 bg-sky-50" aria-hidden="true">
        <rect x="0" y="68" width="180" height="20" fill="#DCE5D7" />
        {/* Steep dark gable */}
        <polygon points="30,36 90,6 150,36" fill="#272F38" />
        <rect x="40" y="36" width="100" height="32" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
        {/* Horizontal siding lines */}
        {[42, 48, 54, 60].map((y) => (
          <line key={y} x1="40" y1={y} x2="140" y2={y} stroke="#E2E8F0" strokeWidth="0.9" />
        ))}
        {/* Gable attic window */}
        <rect x="82" y="19" width="16" height="12" fill="#93C5FD" stroke="#1E293B" strokeWidth="1.2" />
        {/* Front porch pediment */}
        <polygon points="68,48 90,38 112,48" fill="#1E293B" />
        <rect x="81" y="50" width="18" height="18" fill="#1E293B" />
        {/* Symmetrical dark-framed grid windows */}
        <rect x="48" y="45" width="16" height="18" fill="#93C5FD" stroke="#1E293B" strokeWidth="1.4" />
        <line x1="56" y1="45" x2="56" y2="63" stroke="#1E293B" strokeWidth="1" />
        <line x1="48" y1="54" x2="64" y2="54" stroke="#1E293B" strokeWidth="1" />
        <rect x="116" y="45" width="16" height="18" fill="#93C5FD" stroke="#1E293B" strokeWidth="1.4" />
        <line x1="124" y1="45" x2="124" y2="63" stroke="#1E293B" strokeWidth="1" />
        <line x1="116" y1="54" x2="132" y2="54" stroke="#1E293B" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 88" className="h-20 w-full rounded border border-slate-200 bg-sky-50" aria-hidden="true">
      <rect x="0" y="68" width="180" height="20" fill="#DDE3D8" />
      {/* Classical hip roof */}
      <polygon points="28,28 54,10 126,10 152,28" fill="#5A4A42" />
      {/* Cornice molding */}
      <rect x="26" y="27" width="128" height="4" fill="#D4C29E" />
      <rect x="34" y="31" width="112" height="37" fill="#F6EFE2" stroke="#D4C29E" strokeWidth="1" />
      <rect x="31" y="48" width="118" height="3" fill="#D4C29E" />
      {/* Tall classic portico columns */}
      {[46, 70, 110, 134].map((x) => (
        <g key={x}>
          <rect x={x - 3} y="31" width="6" height="37" fill="#FFFFFF" stroke="#C5A87A" strokeWidth="0.9" />
          <rect x={x - 4.5} y="31" width="9" height="3" fill="#C5A87A" />
          <rect x={x - 4.5} y="65" width="9" height="3" fill="#C5A87A" />
        </g>
      ))}
      {/* Pediment & balcony */}
      <polygon points="62,31 90,16 118,31" fill="#F6EFE2" stroke="#C5A87A" strokeWidth="1.2" />
      <rect x="81" y="51" width="18" height="17" fill="#6D4C32" />
      <rect x="81" y="34" width="18" height="14" fill="#93C5FD" stroke="#C5A87A" strokeWidth="1.2" />
    </svg>
  );
}

export function ProjectSetupView({
  project,
  onUpdate,
  onSelectTemplate,
  onSelectStyle,
  onProceed,
}: ProjectSetupViewProps) {
  const selectedSoil = getSoilRecommendation(project.soilType);
  const lotArea = project.lotWidth * project.lotDepth;
  const kdbEstimate = Math.min(
    100,
    Math.round((project.targetArea / project.floors / Math.max(1, lotArea)) * 100),
  );

  const handleSoilSelect = (soilType: SoilType) => {
    onUpdate({ soilType });
  };

  const getFoundationText = (soil: typeof selectedSoil) => {
    if (project.floors === 3) return soil.foundation3F;
    if (project.floors === 2) return soil.foundation2F;
    return soil.foundation1F;
  };

  return (
    <main className="mx-auto w-full max-w-[1260px] px-4 py-6 lg:px-8 lg:py-8">
      {/* Intro & Heading */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-teal-800">
            Tahap 1 dari 5 · Setup Proyek, Tipologi &amp; Profil Tanah
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 lg:text-[32px] lg:leading-tight [text-wrap:balance]">
            Tentukan lahan, jumlah lantai, gaya rumah &amp; kondisi tanah
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Mendukung konfigurasi rumah 1–3 lantai dengan opsi basement (-2,80 m), katalog model populer
            Jabodetabek, serta penguncian rekomendasi pondasi SNI 2847 &amp; SNI 8460 secara otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={onProceed}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          Lanjut ke Studio Desain
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Main 2-column grid */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left column: Project & Lot specs */}
        <section className="lg:col-span-5" aria-labelledby="setup-params-heading">
          <h2 id="setup-params-heading" className="text-base font-semibold text-slate-900">
            Identitas Proyek &amp; Dimensi Tapak
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Atur ukuran lahan, jumlah lantai (1–3 Lt), opsi basement, atau pilih template awal.
          </p>

          <div className="mt-5 space-y-5 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <label htmlFor="project-name" className="block text-xs font-medium text-slate-700">
                Nama Proyek
              </label>
              <input
                id="project-name"
                type="text"
                value={project.name}
                onChange={(e) => onUpdate({ name: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                placeholder="Contoh: Rumah Keluarga Pratama"
              />
            </div>

            {/* Lot Dimensions */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="lot-width" className="block text-xs font-medium text-slate-700">
                  Lebar Lahan (m)
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="lot-width"
                    type="number"
                    min={4}
                    max={25}
                    step={0.5}
                    value={project.lotWidth}
                    onChange={(e) => {
                      const val = Math.min(25, Math.max(4, Number(e.target.value) || 6));
                      onUpdate({ lotWidth: val });
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="lot-depth" className="block text-xs font-medium text-slate-700">
                  Panjang Lahan (m)
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="lot-depth"
                    type="number"
                    min={6}
                    max={35}
                    step={0.5}
                    value={project.lotDepth}
                    onChange={(e) => {
                      const val = Math.min(35, Math.max(6, Number(e.target.value) || 12));
                      onUpdate({ lotDepth: val });
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>
              </div>
            </div>

            {/* Floors selector (1, 2, 3 Lantai) */}
            <div>
              <span className="block text-xs font-medium text-slate-700">Jumlah Lantai</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-md bg-slate-100 p-1">
                {([1, 2, 3] as FloorsCount[]).map((f) => {
                  const active = project.floors === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() =>
                        onUpdate({
                          floors: f,
                          activeFloorEdit:
                            project.activeFloorEdit > f ? f : project.activeFloorEdit,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-white text-teal-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      {f} Lantai
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Basement toggle */}
            <label
              htmlFor="basement-toggle"
              className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3 transition-colors ${
                project.hasBasement
                  ? 'border-teal-700 bg-teal-50/50'
                  : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  Tambahkan Basement (-2,80 m)
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  Otomatis menyertakan Retaining Wall beton K-300 (t=22 cm), waterproofing membran bakar,
                  serta perhitungan galian &amp; pembesian basement.
                </p>
              </div>
              <input
                id="basement-toggle"
                type="checkbox"
                checked={project.hasBasement}
                onChange={(e) => {
                  const next = e.target.checked;
                  onUpdate({
                    hasBasement: next,
                    activeFloorEdit: !next && project.activeFloorEdit === 0 ? 1 : project.activeFloorEdit,
                  });
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700"
              />
            </label>

            {/* Target building area */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="target-area" className="font-medium text-slate-700">
                  Target Luas Bangunan
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {project.targetArea} m²
                </span>
              </div>
              <input
                id="target-area"
                type="range"
                min={24}
                max={350}
                step={4}
                value={project.targetArea}
                onChange={(e) => onUpdate({ targetArea: Number(e.target.value) })}
                className="mt-2 h-1.5 w-full accent-teal-700"
              />
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Maximize2 className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  Luas Lahan:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">{lotArea.toFixed(0)} m²</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Estimasi KDB:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">{kdbEstimate}%</strong>
                </span>
              </div>
            </div>

            {/* Quick template starter */}
            <div className="border-t border-slate-100 pt-4">
              <span className="block text-xs font-medium text-slate-700">
                Pilih Template Denah Awal
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {HOUSE_TEMPLATES.map((tpl) => {
                  const active = project.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onSelectTemplate(tpl.id)}
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Right column: 4 Soil typology cards + foundation summary */}
        <section className="lg:col-span-7" aria-labelledby="soil-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="soil-heading" className="text-base font-semibold text-slate-900">
                Pilih Profil Kondisi Tanah Lokasi
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Pilih kategori yang paling sesuai dengan ciri visual tanah di lapangan.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              Rekomendasi aktif:{' '}
              <strong className="text-slate-800">
                {project.floors} Lantai{project.hasBasement ? ' + Basement' : ''}
              </strong>
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {SOIL_RECOMMENDATIONS.map((soil) => {
              const isSelected = project.soilType === soil.id;
              return (
                <button
                  key={soil.id}
                  type="button"
                  onClick={() => handleSoilSelect(soil.id)}
                  aria-pressed={isSelected}
                  className={`flex flex-col rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{soil.name}</span>
                    {isSelected ? (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    ) : (
                      <span
                        className="h-5 w-5 shrink-0 rounded-full border border-slate-300"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="mt-2.5 w-full">
                    <SoilIllustration
                      type={soil.id}
                      floors={project.floors}
                      hasBasement={project.hasBasement}
                    />
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{soil.visualCue}</p>

                  <div className="mt-3 w-full border-t border-slate-200/80 pt-2.5 text-xs">
                    <span className="font-medium text-slate-500">
                      Pondasi {project.floors} Lantai:
                    </span>
                    <p className="mt-0.5 font-medium text-slate-900">{getFoundationText(soil)}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active foundation baseline lock summary */}
          <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Baseline Struktur Bawah Terkunci: {selectedSoil.name}
              </span>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                Daya dukung {selectedSoil.bearingCapacity} · Galian {selectedSoil.depthMinCm}–
                {selectedSoil.depthMaxCm} cm
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{selectedSoil.sniNote}</p>
          </div>
        </section>
      </div>

      {/* Katalog Rekomendasi Model Rumah Populer Jabodetabek */}
      <section className="mt-8 border-t border-slate-200 pt-6" aria-labelledby="jabodetabek-catalog">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="jabodetabek-catalog" className="text-base font-semibold text-slate-900">
              Katalog Rekomendasi Model Rumah Populer Jabodetabek
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih gaya arsitektur untuk otomatis menyesuaikan fasad 3D, kemiringan atap, material, atau muat denah contoh siap pakai.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {JABODETABEK_STYLES.map((style) => {
            const isSelected = project.archStyle === style.id;
            return (
              <div
                key={style.id}
                className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                  isSelected
                    ? 'border-teal-700 bg-teal-50/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{style.name}</h3>
                      <p className="text-[11px] font-medium text-teal-800">{style.subtitle}</p>
                    </div>
                    {isSelected && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5">
                    <StylePreviewSvg styleId={style.id} />
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    {style.description}
                  </p>

                  <ul className="mt-2.5 space-y-1 text-[11px] text-slate-700">
                    {style.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-teal-700" aria-hidden="true" />
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onSelectStyle(style.id)}
                    className={`flex-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isSelected ? 'Gaya Aktif' : 'Terapkan Gaya'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(style.recommendedTemplateId)}
                    className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                  >
                    Muat Denah
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mandatory Legal Disclaimer Banner from PRD */}
      <div
        role="note"
        className="mt-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-950"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <div>
          <strong className="font-semibold">Catatan Kepatuhan Struktur: </strong>
          {SNI_DISCLAIMER}
        </div>
      </div>
    </main>
  );
}
