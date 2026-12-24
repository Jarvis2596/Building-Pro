import { useState } from 'react';
import { CheckSquare, Download, Printer, Square } from 'lucide-react';
import { generateFloorPlanDxf } from '../domain/dxfExport';
import { getSoilRecommendation, SNI_DISCLAIMER } from '../domain/soilData';
import { getArchStyleInfo } from '../domain/templates';
import { ProjectState, RabResult, StructuralSummary } from '../domain/types';
import { FloorPlan2D } from './FloorPlan2D';
import { RebarShapeSvg } from './RabEstimatorView';

type SheetId = 'denah' | 'tampak' | 'potongan' | 'pondasi' | 'penulangan' | 'bbs';

interface TechnicalOutputViewProps {
  project: ProjectState;
  summary: StructuralSummary;
  rab: RabResult;
  onToggleChecklist: (key: string) => void;
}

export function TechnicalOutputView({
  project,
  summary,
  rab,
  onToggleChecklist,
}: TechnicalOutputViewProps) {
  const [sheet, setSheet] = useState<SheetId>('denah');
  const soil = getSoilRecommendation(project.soilType);
  const styleInfo = getArchStyleInfo(project.archStyle);

  const handleDownloadDxf = () => {
    const dxf = generateFloorPlanDxf(project);
    const blob = new Blob([dxf], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Denah-${project.name.toLowerCase().replace(/\s+/g, '-')}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Checklist completion metrics
  const allTaskKeys: string[] = [];
  rab.divisions.forEach((d) => {
    d.tasks.forEach((_, idx) => allTaskKeys.push(`d${d.division}-t${idx}`));
  });
  const doneCount = allTaskKeys.filter((k) => project.checklistDone[k]).length;
  const progressPct = allTaskKeys.length > 0 ? Math.round((doneCount / allTaskKeys.length) * 100) : 0;

  const sheetMeta: Record<SheetId, { code: string; title: string; scale: string }> = {
    denah: {
      code: 'AR-01',
      title: `Denah & Grid As (${project.activeFloorEdit === 0 ? 'Basement' : `Lt.${project.activeFloorEdit}`})`,
      scale: '1 : 100',
    },
    tampak: {
      code: 'AR-02',
      title: `Tampak Depan & Samping (${styleInfo.name})`,
      scale: '1 : 100',
    },
    potongan: {
      code: 'AR-03',
      title: `Potongan Melintang & Elevasi (${project.floors} Lt${project.hasBasement ? ' + Bsm' : ''})`,
      scale: '1 : 100',
    },
    pondasi: {
      code: 'ST-01',
      title: project.hasBasement
        ? 'Rencana Pondasi, Retaining Wall Basement & Kolom'
        : 'Rencana Pondasi, Sloof & Titik Kolom',
      scale: '1 : 100',
    },
    penulangan: {
      code: 'ST-02',
      title: 'Detail Penulangan Beton & Sengkang Gempa SNI',
      scale: '1 : 20',
    },
    bbs: {
      code: 'ST-03',
      title: 'Jadwal Potong & Tekuk Besi (Cut & Bend) + Rekap',
      scale: 'NTS',
    },
  };

  // Dynamic elevation geometry helpers for AR-02 & AR-03
  const floors = project.floors;
  const flHpx = floors === 3 ? 46 : floors === 2 ? 58 : 74;
  const groundY = project.hasBasement ? 245 : 275;
  const plinthH = 12;
  const roofBaseY = groundY - plinthH - floors * flHpx;
  const roofPeakY = Math.max(
    18,
    roofBaseY - Math.tan((project.params.roofPitchDeg * Math.PI) / 180) * 115,
  );
  const bsmH = 54;

  return (
    <main className="mx-auto w-full max-w-[1260px] px-4 py-6 lg:px-8 lg:py-8">
      <div className="no-print flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-teal-800">
            Tahap 5 dari 5 · Output Gambar Kerja Teknis &amp; Panduan Lapangan
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 lg:text-[30px] [text-wrap:balance]">
            Bundel 6 Lembar Gambar Kerja Terukur (A3/A4)
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Lengkap dengan grid as kolom, tampak sesuai gaya {styleInfo.name}, potongan elevasi
            multi-lantai/basement, detail sengkang gempa SNI, dan jadwal besi lapangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadDxf}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh DXF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* 6 Sheet selector tabs */}
      <div className="no-print mt-6 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'denah', label: 'AR-01 · Denah & As' },
            { id: 'tampak', label: 'AR-02 · Tampak' },
            { id: 'potongan', label: 'AR-03 · Potongan' },
            { id: 'pondasi', label: 'ST-01 · Pondasi & RW' },
            { id: 'penulangan', label: 'ST-02 · Penulangan' },
            { id: 'bbs', label: 'ST-03 · Cut & Bend' },
          ] as Array<{ id: SheetId; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSheet(tab.id)}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              sheet === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Engineering Drawing Sheet (Printable A3 Frame) */}
      <section className="print-sheet mt-4 overflow-hidden rounded-lg border-2 border-slate-800 bg-white">
        <div className="min-h-[390px] p-4 sm:p-6">
          {/* AR-01: Denah Berdimensi + Grid Axes */}
          {sheet === 'denah' && (
            <div className="mx-auto h-[440px] max-w-3xl">
              <FloorPlan2D
                project={project}
                columns={summary.columns}
                selectedRoomId={null}
                onSelectRoom={() => {}}
                onUpdateRoom={() => {}}
                readonly
                showColumns
                showDimensions
                showGridAxes
              />
            </div>
          )}

          {/* AR-02: Tampak Depan & Samping (Style-adapted) */}
          {sheet === 'tampak' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Front Elevation */}
              <div className="rounded border border-slate-200 p-3">
                <p className="mb-1 text-center font-mono text-[11px] font-bold text-slate-700">
                  TAMPAK DEPAN — GAYA {styleInfo.name.toUpperCase()}
                </p>
                <svg viewBox="0 0 380 310" className="h-[290px] w-full">
                  <line x1={18} y1={groundY} x2={362} y2={groundY} stroke="#0F172A" strokeWidth={2} />
                  <rect x={18} y={groundY} width={344} height={18} fill="#F1F5F9" />
                  {/* Building body */}
                  <rect
                    x={74}
                    y={roofBaseY}
                    width={232}
                    height={floors * flHpx + plinthH}
                    fill={styleInfo.wallColorHex}
                    stroke="#334155"
                    strokeWidth={1.6}
                  />
                  {/* Cornice molding lines for Klasik or floor bands */}
                  {Array.from({ length: floors }).map((_, idx) => {
                    const floorBottomY = groundY - plinthH - idx * flHpx;
                    const winY = floorBottomY - flHpx + 12;
                    return (
                      <g key={idx}>
                        {/* Floor band / cornice */}
                        {idx > 0 && (
                          <rect
                            x={project.archStyle === 'klasik' ? 68 : 74}
                            y={floorBottomY - 3}
                            width={project.archStyle === 'klasik' ? 244 : 232}
                            height={5}
                            fill={project.archStyle === 'klasik' ? '#C5A87A' : '#CBD5E1'}
                          />
                        )}
                        {/* Symmetrical windows & door on Lt.1 */}
                        <rect x={96} y={winY} width={38} height={flHpx - 22} fill="#BFDBFE" stroke={styleInfo.accentHex} strokeWidth={1.4} />
                        <line x1={115} y1={winY} x2={115} y2={winY + flHpx - 22} stroke={styleInfo.accentHex} strokeWidth={1} />
                        {idx === 0 ? (
                          <rect x={170} y={floorBottomY - (flHpx - 10)} width={40} height={flHpx - 10} fill="#7C4D2B" stroke="#334155" strokeWidth={1.2} />
                        ) : (
                          <rect x={162} y={winY} width={56} height={flHpx - 22} fill="#BFDBFE" stroke={styleInfo.accentHex} strokeWidth={1.4} />
                        )}
                        {project.archStyle === 'tropis' && idx === 0 ? (
                          <g>
                            <rect x={242} y={floorBottomY - flHpx + 4} width={44} height={flHpx - 4} fill="#8C5B35" />
                            {[248, 254, 260, 266, 272, 278].map((lx) => (
                              <line key={lx} x1={lx} y1={floorBottomY - flHpx + 4} x2={lx} y2={floorBottomY} stroke="#5C3A1E" strokeWidth={1.2} />
                            ))}
                          </g>
                        ) : (
                          <rect x={246} y={winY} width={38} height={flHpx - 22} fill="#BFDBFE" stroke={styleInfo.accentHex} strokeWidth={1.4} />
                        )}
                        {/* American horizontal siding */}
                        {project.archStyle === 'amerika' &&
                          Array.from({ length: 4 }).map((__, sIdx) => (
                            <line
                              key={sIdx}
                              x1={74}
                              y1={floorBottomY - 10 - sIdx * 9}
                              x2={306}
                              y2={floorBottomY - 10 - sIdx * 9}
                              stroke="#CBD5E1"
                              strokeWidth={0.6}
                            />
                          ))}
                        {/* Elevation marker */}
                        <text x={316} y={floorBottomY + 3} fontSize={8} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                          +{(project.params.floorElevation + idx * project.params.wallHeight).toFixed(2)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Klasik Portico Columns */}
                  {project.archStyle === 'klasik' &&
                    [88, 148, 232, 292].map((cx) => (
                      <rect
                        key={cx}
                        x={cx - 4}
                        y={roofBaseY}
                        width={8}
                        height={floors * flHpx + plinthH}
                        fill="#FFFFFF"
                        stroke="#C5A87A"
                        strokeWidth={1.1}
                      />
                    ))}

                  {/* Roof */}
                  <polygon
                    points={`${54},${roofBaseY} 190,${roofPeakY} ${326},${roofBaseY}`}
                    fill={styleInfo.roofColorHex}
                    stroke="#1E293B"
                    strokeWidth={1.6}
                  />
                  {/* Dimension line height */}
                  <line x1={42} y1={roofPeakY} x2={42} y2={groundY} stroke="#0F766E" strokeWidth={1.1} />
                  <text
                    x={36}
                    y={(roofPeakY + groundY) / 2}
                    textAnchor="middle"
                    fontSize={8}
                    fill="#0F766E"
                    fontFamily="IBM Plex Mono, monospace"
                    transform={`rotate(-90 36 ${(roofPeakY + groundY) / 2})`}
                  >
                    T.Total ±{(project.params.floorElevation + floors * project.params.wallHeight + Math.tan((project.params.roofPitchDeg * Math.PI) / 180) * (project.lotWidth / 2)).toFixed(1)} m
                  </text>
                  <text x={190} y={groundY + 13} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono, monospace">
                    Lebar Tapak {project.lotWidth.toFixed(1)} m
                  </text>
                </svg>
              </div>

              {/* Side Elevation */}
              <div className="rounded border border-slate-200 p-3">
                <p className="mb-1 text-center font-mono text-[11px] font-bold text-slate-700">
                  TAMPAK SAMPING KANAN
                </p>
                <svg viewBox="0 0 380 310" className="h-[290px] w-full">
                  <line x1={18} y1={groundY} x2={362} y2={groundY} stroke="#0F172A" strokeWidth={2} />
                  <rect x={18} y={groundY} width={344} height={18} fill="#F1F5F9" />
                  <rect
                    x={58}
                    y={roofBaseY}
                    width={264}
                    height={floors * flHpx + plinthH}
                    fill={styleInfo.wallColorHex}
                    stroke="#334155"
                    strokeWidth={1.6}
                  />
                  {Array.from({ length: floors }).map((_, idx) => {
                    const fy = groundY - plinthH - idx * flHpx;
                    return (
                      <g key={idx}>
                        <rect x={86} y={fy - flHpx + 12} width={36} height={flHpx - 26} fill="#BFDBFE" stroke={styleInfo.accentHex} strokeWidth={1.2} />
                        <rect x={172} y={fy - flHpx + 12} width={36} height={flHpx - 26} fill="#BFDBFE" stroke={styleInfo.accentHex} strokeWidth={1.2} />
                        <rect x={258} y={fy - flHpx + 12} width={36} height={flHpx - 26} fill="#BFDBFE" stroke={styleInfo.accentHex} strokeWidth={1.2} />
                      </g>
                    );
                  })}
                  <polygon
                    points={`42,${roofBaseY} 92,${roofPeakY} 288,${roofPeakY} 338,${roofBaseY}`}
                    fill={styleInfo.roofColorHex}
                    stroke="#1E293B"
                    strokeWidth={1.6}
                  />
                  <text x={190} y={groundY + 13} textAnchor="middle" fontSize={8.5} fill="#475569" fontFamily="IBM Plex Mono, monospace">
                    Panjang Kavling {project.lotDepth.toFixed(1)} m · Pitch {project.params.roofPitchDeg}°
                  </text>
                </svg>
              </div>
            </div>
          )}

          {/* AR-03: Potongan & Elevasi Lengkap (incl. Basement -2.80 / Lt.2 / Lt.3) */}
          {sheet === 'potongan' && (
            <div className="mx-auto max-w-4xl">
              <svg viewBox="0 0 780 370" className="h-[390px] w-full">
                {/* Ground line */}
                <line x1={32} y1={groundY} x2={748} y2={groundY} stroke="#0F172A" strokeWidth={2.2} />
                <text x={42} y={groundY - 7} fontSize={9.5} fill="#0F172A" fontWeight={700} fontFamily="IBM Plex Mono, monospace">
                  Muka Tanah ±0.00
                </text>
                {/* Soil hatching */}
                <rect x={32} y={groundY} width={716} height={110} fill="#F1F5F9" />

                {/* Optional Basement Box */}
                {project.hasBasement && (
                  <g>
                    <rect
                      x={190}
                      y={groundY}
                      width={380}
                      height={bsmH}
                      fill="#FFFFFF"
                      stroke="#0F766E"
                      strokeWidth={6}
                    />
                    <text x={380} y={groundY + 32} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                      RUANG BASEMENT (RETAINING WALL K-300 t=22 cm)
                    </text>
                    <text x={586} y={groundY + bsmH} fontSize={9.5} fontWeight={700} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                      Bsm -2.80 m
                    </text>
                  </g>
                )}

                {/* Foundation footings */}
                {[210, 380, 550].map((fx) => {
                  const baseF = project.hasBasement ? groundY + bsmH + 6 : groundY;
                  return (
                    <g key={fx}>
                      <polygon
                        points={`${fx - 26},${baseF + 38} ${fx + 26},${baseF + 38} ${fx + 14},${baseF} ${fx - 14},${baseF}`}
                        fill="#64748B"
                      />
                      <rect
                        x={fx - 6}
                        y={roofBaseY}
                        width={12}
                        height={groundY - roofBaseY}
                        fill="#CBD5E1"
                        stroke="#334155"
                        strokeWidth={1.2}
                      />
                    </g>
                  );
                })}

                {/* Floor slabs & Elevations */}
                {Array.from({ length: floors }).map((_, idx) => {
                  const ySlab = groundY - plinthH - idx * flHpx;
                  const elev = (project.params.floorElevation + idx * project.params.wallHeight).toFixed(2);
                  return (
                    <g key={idx}>
                      <rect x={190} y={ySlab} width={380} height={idx === 0 ? plinthH : 9} fill={idx === 0 ? '#94A3B8' : '#475569'} stroke="#334155" />
                      <text x={586} y={ySlab + 9} fontSize={9.5} fontWeight={600} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                        Lt.{idx + 1} +{elev} m
                      </text>
                    </g>
                  );
                })}

                {/* Ring Balk */}
                <rect x={190} y={roofBaseY} width={380} height={8} fill="#0F766E" />
                <text x={586} y={roofBaseY + 7} fontSize={9.5} fill="#334155" fontFamily="IBM Plex Mono, monospace">
                  Ring Balk {summary.ringBalkSize}
                </text>

                {/* Roof truss */}
                <g>
                  <polygon
                    points={`156,${roofBaseY} 380,${roofPeakY} 604,${roofBaseY}`}
                    fill="none"
                    stroke="#334155"
                    strokeWidth={3}
                  />
                  <line x1={380} y1={roofPeakY} x2={380} y2={roofBaseY} stroke="#64748B" strokeWidth={1.4} />
                  <line x1={268} y1={(roofBaseY + roofPeakY) / 2} x2={380} y2={roofBaseY} stroke="#64748B" strokeWidth={1.2} />
                  <line x1={492} y1={(roofBaseY + roofPeakY) / 2} x2={380} y2={roofBaseY} stroke="#64748B" strokeWidth={1.2} />
                  <text x={380} y={roofPeakY - 6} textAnchor="middle" fontSize={9.5} fill="#334155" fontFamily="IBM Plex Mono, monospace">
                    Pitch {project.params.roofPitchDeg}° · Overstek {project.params.overhang.toFixed(1)} m
                  </text>
                </g>

                {/* Dimension callout for wall height per floor */}
                <line x1={142} y1={groundY - plinthH - flHpx} x2={142} y2={groundY - plinthH} stroke="#0F766E" strokeWidth={1.3} />
                <text x={54} y={groundY - plinthH - flHpx / 2 + 4} fontSize={9.5} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                  T/Lt = {project.params.wallHeight.toFixed(1)} m
                </text>
              </svg>
            </div>
          )}

          {/* ST-01: Rencana Pondasi, Retaining Wall & Kolom */}
          {sheet === 'pondasi' && (
            <div className="mx-auto max-w-3xl">
              <svg viewBox={`0 0 ${project.lotWidth * 44 + 100} ${project.lotDepth * 44 + 90}`} className="h-[400px] w-full">
                <g transform="translate(50, 45)">
                  <rect
                    x={0}
                    y={0}
                    width={project.lotWidth * 44}
                    height={project.lotDepth * 44}
                    fill="#FFFFFF"
                    stroke="#94A3B8"
                    strokeDasharray="6 4"
                  />
                  {/* Sloof tie lines */}
                  {project.rooms
                    .filter((r) => r.floor === 1 && r.kind !== 'carport' && r.kind !== 'terrace')
                    .map((r) => (
                      <rect
                        key={r.id}
                        x={r.x * 44}
                        y={r.y * 44}
                        width={r.width * 44}
                        height={r.depth * 44}
                        fill="none"
                        stroke={project.hasBasement ? '#0F766E' : '#475569'}
                        strokeWidth={project.hasBasement ? 8 : 6}
                      />
                    ))}
                  {/* Footings & Columns */}
                  {summary.columns
                    .filter((c) => c.floor === 1)
                    .map((c) => (
                      <g key={c.id}>
                        {c.kind === 'utama' && (
                          <rect
                            x={c.x * 44 - 16}
                            y={c.y * 44 - 16}
                            width={32}
                            height={32}
                            fill="#F1F5F9"
                            stroke="#0F766E"
                            strokeWidth={1.6}
                          />
                        )}
                        <rect
                          x={c.x * 44 - 5}
                          y={c.y * 44 - 5}
                          width={10}
                          height={10}
                          fill={c.kind === 'utama' ? '#0F172A' : '#B45309'}
                        />
                        <text
                          x={c.x * 44 + 8}
                          y={c.y * 44 - 8}
                          fontSize={9}
                          fill="#334155"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {c.kind === 'utama' ? 'K1' : 'KP'}
                        </text>
                      </g>
                    ))}
                </g>
              </svg>
              <div className="mt-2 flex flex-wrap gap-5 border-t border-slate-200 pt-3 text-xs text-slate-700">
                <span><strong>K1 (Kolom Utama):</strong> {summary.mainColumnSize}</span>
                <span><strong>KP (Praktis):</strong> {summary.practicalColumnSize}</span>
                <span><strong>Sloof:</strong> {summary.sloofSize}</span>
                <span><strong>Balok:</strong> {summary.beamSize}</span>
                <span><strong>Pondasi:</strong> {summary.foundationSpec}</span>
                {project.hasBasement && (
                  <span className="font-semibold text-teal-800">
                    Retaining Wall: K-300 t=22 cm + Waterproofing
                  </span>
                )}
              </div>
            </div>
          )}

          {/* ST-02: Detail Penulangan Beton & Sengkang Gempa SNI */}
          {sheet === 'penulangan' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {/* Sloof */}
              <div className="rounded border border-slate-300 p-4 text-center">
                <svg viewBox="0 0 180 180" className="mx-auto h-40 w-40">
                  <rect x={45} y={26} width={90} height={124} fill="#F1F5F9" stroke="#0F172A" strokeWidth={2} />
                  <rect x={57} y={38} width={66} height={100} rx={4} fill="none" stroke="#B45309" strokeWidth={2} />
                  <circle cx={64} cy={45} r={4.5} fill="#0F172A" />
                  <circle cx={116} cy={45} r={4.5} fill="#0F172A" />
                  <circle cx={64} cy={131} r={4.5} fill="#0F172A" />
                  <circle cx={116} cy={131} r={4.5} fill="#0F172A" />
                  {project.floors === 3 && (
                    <>
                      <circle cx={90} cy={45} r={4} fill="#0F172A" />
                      <circle cx={90} cy={131} r={4} fill="#0F172A" />
                    </>
                  )}
                  <text x={90} y={168} textAnchor="middle" fontSize={11} fontFamily="IBM Plex Mono, monospace">
                    Sloof {summary.sloofSize}
                  </text>
                </svg>
                <p className="mt-2 text-xs font-semibold text-slate-900">Sloof Beton Bertulang</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  {project.floors === 3 ? '6D13' : project.floors === 2 ? '4D12' : '4D10'} · Sengkang Ø8–150 mm · K-250
                </p>
              </div>

              {/* Column */}
              <div className="rounded border border-slate-300 p-4 text-center">
                <svg viewBox="0 0 180 180" className="mx-auto h-40 w-40">
                  <rect x={42} y={42} width={96} height={96} fill="#F1F5F9" stroke="#0F172A" strokeWidth={2} />
                  <rect x={54} y={54} width={72} height={72} rx={4} fill="none" stroke="#0F766E" strokeWidth={2} />
                  {/* 135 deg hook */}
                  <line x1={54} y1={58} x2={64} y2={68} stroke="#0F766E" strokeWidth={2} />
                  <circle cx={61} cy={61} r={4.5} fill="#0F172A" />
                  <circle cx={119} cy={61} r={4.5} fill="#0F172A" />
                  <circle cx={61} cy={119} r={4.5} fill="#0F172A" />
                  <circle cx={119} cy={119} r={4.5} fill="#0F172A" />
                  {project.floors >= 2 && (
                    <>
                      <circle cx={90} cy={61} r={4} fill="#0F172A" />
                      <circle cx={90} cy={119} r={4} fill="#0F172A" />
                    </>
                  )}
                  <text x={90} y={160} textAnchor="middle" fontSize={11} fontFamily="IBM Plex Mono, monospace">
                    K1 {summary.mainColumnSize}
                  </text>
                </svg>
                <p className="mt-2 text-xs font-semibold text-slate-900">Kolom Struktur Utama</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  {project.floors === 3 ? '6D13' : project.floors === 2 ? '6D12' : '4D10'} · Kait Gempa 135° Ø8–140 mm
                </p>
              </div>

              {/* Practical column / retaining wall */}
              <div className="rounded border border-slate-300 p-4 text-center">
                <svg viewBox="0 0 180 180" className="mx-auto h-40 w-40">
                  <rect x={55} y={55} width={70} height={70} fill="#F1F5F9" stroke="#0F172A" strokeWidth={2} />
                  <rect x={66} y={66} width={48} height={48} rx={3} fill="none" stroke="#B45309" strokeWidth={2} />
                  <circle cx={72} cy={72} r={3.5} fill="#0F172A" />
                  <circle cx={108} cy={72} r={3.5} fill="#0F172A" />
                  <circle cx={72} cy={108} r={3.5} fill="#0F172A" />
                  <circle cx={108} cy={108} r={3.5} fill="#0F172A" />
                  <text x={90} y={152} textAnchor="middle" fontSize={11} fontFamily="IBM Plex Mono, monospace">
                    KP {summary.practicalColumnSize}
                  </text>
                </svg>
                <p className="mt-2 text-xs font-semibold text-slate-900">Kolom Praktis &amp; Ring Balk</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  4Ø8 · Sengkang Ø6–150 mm · Selimut beton 2,5 cm
                </p>
              </div>
            </div>
          )}

          {/* ST-03: Jadwal Besi Cut & Bend + Rekap Material */}
          {sheet === 'bbs' && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b-2 border-slate-700 bg-slate-50 font-semibold text-slate-700">
                      <th className="px-2 py-1.5">Mark</th>
                      <th className="px-2 py-1.5">Elemen</th>
                      <th className="px-2 py-1.5">Dia.</th>
                      <th className="px-2 py-1.5">Bentuk Tekukan</th>
                      <th className="px-2 py-1.5 text-right">Potong</th>
                      <th className="px-2 py-1.5 text-right">Jml</th>
                      <th className="px-2 py-1.5 text-right">Berat</th>
                      <th className="px-2 py-1.5 text-right">Btg 12 m</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {rab.rebarSchedule.map((r) => (
                      <tr key={r.id}>
                        <td className="px-2 py-1 font-mono font-bold text-teal-800">{r.markCode}</td>
                        <td className="px-2 py-1 text-slate-800">{r.element}</td>
                        <td className="px-2 py-1 font-mono">
                          {r.steelGrade.includes('Ulir') ? `D${r.diameterMm}` : `Ø${r.diameterMm}`}
                        </td>
                        <td className="px-1 py-0.5"><RebarShapeSvg item={r} /></td>
                        <td className="px-2 py-1 text-right font-mono">{r.cutLengthCm} cm</td>
                        <td className="px-2 py-1 text-right font-mono">{r.count}</td>
                        <td className="px-2 py-1 text-right font-mono font-semibold">{r.totalWeightKg} kg</td>
                        <td className="px-2 py-1 text-right font-mono font-bold text-teal-900">{r.bars12m}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap justify-between gap-2 border-t border-slate-300 pt-2 text-xs font-semibold text-slate-800">
                <span>Total Besi: {rab.totalRebarKg.toLocaleString('id-ID')} kg ({rab.totalRebarBars12m} btg 12 m)</span>
                <span>Total SKU Belanja Material: {rab.shoppingList.length} item</span>
              </div>
            </div>
          )}
        </div>

        {/* Standard Indonesian Drawing Title Block (Kop Gambar) — Building Pro by Adi Wahyudin */}
        <div className="grid grid-cols-1 border-t-2 border-slate-800 bg-slate-50 text-xs sm:grid-cols-12">
          <div className="border-b border-slate-300 p-3 sm:col-span-4 sm:border-b-0 sm:border-r">
            <p className="text-[10px] font-medium text-slate-500">PROYEK</p>
            <p className="font-bold text-slate-900">{project.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              {project.lotWidth}×{project.lotDepth} m · {project.floors} Lt
              {project.hasBasement ? ' + Bsm' : ''} · {soil.name}
            </p>
          </div>
          <div className="border-b border-slate-300 p-3 sm:col-span-4 sm:border-b-0 sm:border-r">
            <p className="text-[10px] font-medium text-slate-500">JUDUL GAMBAR</p>
            <p className="font-semibold text-slate-900">{sheetMeta[sheet].title}</p>
            <p className="mt-0.5 text-[10px] text-slate-500">SNI 2847 · SNI 1726:2019 · SNI 2052</p>
          </div>
          <div className="grid grid-cols-3 p-3 sm:col-span-4">
            <div>
              <p className="text-[10px] font-medium text-slate-500">SISTEM</p>
              <p className="font-bold leading-tight text-teal-900">Building Pro</p>
              <p className="text-[9.5px] text-slate-600">by Adi Wahyudin</p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-slate-500">SKALA</p>
              <p className="font-mono font-semibold text-slate-900">{sheetMeta[sheet].scale}</p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-slate-500">LEMBAR</p>
              <p className="font-mono font-bold text-teal-800">{sheetMeta[sheet].code}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Simple Schedule / S-Curve Bar Overview */}
      <section className="no-print mt-8 rounded-lg border border-slate-200 bg-white p-5" aria-labelledby="schedule-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="schedule-heading" className="text-base font-semibold text-slate-900">
            Estimasi Jadwal Pelaksanaan (Kurva S Ringkas)
          </h2>
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            Total durasi ±{rab.estimatedWeeks} minggu
          </span>
        </div>
        <div className="mt-4 space-y-2">
          {rab.divisions.map((d) => {
            const leftPct = ((d.weekStart - 1) / rab.estimatedWeeks) * 100;
            const widthPct = Math.max(6, ((d.weekEnd - d.weekStart + 1) / rab.estimatedWeeks) * 100);
            return (
              <div key={d.division} className="grid grid-cols-12 items-center gap-2 text-xs">
                <span className="col-span-4 truncate text-slate-700">
                  {d.division}. {d.name.replace('Pekerjaan ', '')}
                </span>
                <div className="relative col-span-6 h-3 rounded-sm bg-slate-100">
                  <div
                    className="absolute top-0 bottom-0 rounded-sm bg-slate-800"
                    style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                  />
                </div>
                <span className="col-span-2 text-right font-mono text-[11px] text-slate-600 tabular-nums">
                  M{d.weekStart}–M{d.weekEnd}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive 9-Division Field Checklist */}
      <section className="no-print mt-8" aria-labelledby="checklist-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="checklist-heading" className="text-base font-semibold text-slate-900">
              Checklist Tahapan Kerja Lapangan (9 Divisi)
            </h2>
            <p className="text-xs text-slate-500">
              Centang instruksi yang sudah selesai dilaksanakan oleh tukang atau mandor.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums">
            Progres: {doneCount}/{allTaskKeys.length} ({progressPct}%)
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rab.divisions.map((div) => (
            <div key={div.division} className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold text-slate-900">
                {div.division}. {div.name}
              </h3>
              <ul className="mt-2.5 space-y-2">
                {div.tasks.map((task, idx) => {
                  const key = `d${div.division}-t${idx}`;
                  const checked = Boolean(project.checklistDone[key]);
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => onToggleChecklist(key)}
                        className="flex w-full items-start gap-2 text-left text-[11px] leading-relaxed text-slate-700 hover:text-slate-950"
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                        ) : (
                          <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        )}
                        <span className={checked ? 'line-through text-slate-400' : ''}>{task}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-6 text-[11px] text-slate-500">{SNI_DISCLAIMER}</p>
    </main>
  );
}
