import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Columns2,
  DoorOpen,
  FileUp,
  Grid,
  Maximize2,
  PanelRightOpen,
  Plus,
  Redo2,
  Rows2,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import { HOUSE_TEMPLATES, JABODETABEK_STYLES } from '../domain/templates';
import {
  ArchStyleId,
  DesignParams,
  FloorNumber,
  FloorsCount,
  Opening,
  ProjectState,
  Room,
  StructuralSummary,
  ValidationIssue,
} from '../domain/types';
import { AiAssistantSidebar } from './AiAssistantSidebar';
import { ErrorBoundary } from './ErrorBoundary';
import { FloorPlan2D } from './FloorPlan2D';
import { ScanFloorplanModal } from './ScanFloorplanModal';
import { Viewport3D } from './Viewport3D';

type ViewMode = 'split' | '2d' | '3d';
type SplitDir = 'horizontal' | 'vertical';

interface StudioWorkspaceProps {
  project: ProjectState;
  summary: StructuralSummary;
  issues: ValidationIssue[];
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCommitSnapshot: () => void;
  onUpdateProject: (patch: Partial<ProjectState>, recordHistory?: boolean) => void;
  onUpdateParams: (patch: Partial<DesignParams>, recordHistory?: boolean) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectStyle: (styleId: ArchStyleId) => void;
  onUpdateRoom: (id: string, patch: Partial<Room>, recordHistory?: boolean) => void;
  onAddRoom: (kind: Room['kind'], name: string, x?: number, y?: number) => void;
  onDeleteRoom: (id: string) => void;
  onAddOpening: (roomId: string, type: Opening['type']) => void;
  onApplyFix: (issue: ValidationIssue) => void;
  onApplyScan: (scan: {
    summary: string;
    lotWidth: number;
    lotDepth: number;
    floors: FloorsCount;
    rooms: Room[];
    openings: Opening[];
  }) => void;
  onNextStep: () => void;
}

const QUICK_COMPONENTS: Array<{ kind: Room['kind']; label: string }> = [
  { kind: 'bedroom', label: 'Kamar Tidur' },
  { kind: 'living', label: 'Ruang Keluarga' },
  { kind: 'kitchen', label: 'Dapur' },
  { kind: 'bathroom', label: 'Kamar Mandi' },
  { kind: 'terrace', label: 'Teras' },
  { kind: 'carport', label: 'Carport' },
  { kind: 'stair', label: 'Tangga' },
];

function DimensionInput({
  id,
  label,
  value,
  min,
  max,
  step = 0.1,
  unit = 'm',
  onCommit,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(() => value.toFixed(1));

  useEffect(() => {
    setDraft(Number.isInteger(value) ? value.toFixed(1) : String(Number(value.toFixed(2))));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setDraft(value.toFixed(1));
      return;
    }
    const clamped = Math.max(min, Math.min(max, Number(parsed.toFixed(2))));
    if (Math.abs(clamped - value) > 0.001) {
      onCommit(clamped);
    } else {
      setDraft(Number.isInteger(clamped) ? clamped.toFixed(1) : String(clamped));
    }
  };

  return (
    <label htmlFor={id} className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-600">
      <span className="font-medium text-slate-700">{label}</span>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
      />
      <span className="text-[10px] text-slate-500">{unit}</span>
    </label>
  );
}

export function StudioWorkspace({
  project,
  summary,
  issues,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onCommitSnapshot,
  onUpdateProject,
  onUpdateParams,
  onSelectTemplate,
  onSelectStyle,
  onUpdateRoom,
  onAddRoom,
  onDeleteRoom,
  onAddOpening,
  onApplyFix,
  onApplyScan,
  onNextStep,
}: StudioWorkspaceProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [splitDir, setSplitDir] = useState<SplitDir>('horizontal');
  const [splitRatio, setSplitRatio] = useState(50);
  const [xray, setXray] = useState(false);
  const [showFloor1Underlay, setShowFloor1Underlay] = useState(true);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [paramsOpen, setParamsOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const selectedRoom = project.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const warningCount = issues.filter((i) => i.severity === 'warning' || i.severity === 'error').length;

  const availableFloors: FloorNumber[] = [
    ...(project.hasBasement ? ([0] as FloorNumber[]) : []),
    1,
    ...(project.floors >= 2 ? ([2] as FloorNumber[]) : []),
    ...(project.floors >= 3 ? ([3] as FloorNumber[]) : []),
  ];
  const underlayFloor: FloorNumber | null =
    project.activeFloorEdit === 3
      ? 2
      : project.activeFloorEdit === 2
        ? 1
        : project.activeFloorEdit === 1 && project.hasBasement
          ? 0
          : null;
  const underlayLabel =
    underlayFloor === 0 ? 'Bsm' : underlayFloor !== null ? `Lt.${underlayFloor}` : '';

  return (
    <main className="flex h-[calc(100vh-56px)] min-h-[600px] w-full flex-col overflow-hidden bg-[#F6F8F9]">
      {/* Studio Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 lg:px-4">
        {/* Left: Templates & Scan 2D */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <label htmlFor="template-select" className="sr-only">
            Pilih template denah
          </label>
          <select
            id="template-select"
            value={project.templateId}
            onChange={(e) => onSelectTemplate(e.target.value)}
            className="max-w-[180px] truncate rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none xl:max-w-[210px]"
          >
            {HOUSE_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label} — {tpl.subtitle}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setScanOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <FileUp className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span className="hidden 2xl:inline">Scan Denah 2D</span>
            <span className="2xl:hidden">Scan</span>
          </button>

          <div className="mx-0.5 h-4 w-px shrink-0 bg-slate-200" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Riwayat perubahan">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Urungkan (Ctrl+Z)"
              aria-label="Undo"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Ulangi (Ctrl+Y)"
              aria-label="Redo"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <label htmlFor="style-select" className="sr-only">
            Gaya arsitektur Jabodetabek
          </label>
          <select
            id="style-select"
            value={project.archStyle}
            onChange={(e) => onSelectStyle(e.target.value as ArchStyleId)}
            title="Ubah gaya fasad 3D Jabodetabek"
            className="hidden max-w-[132px] truncate rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-teal-900 focus:border-teal-600 focus:outline-none sm:block"
          >
            {JABODETABEK_STYLES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          {availableFloors.length > 1 && (
            <div className="ml-0.5 flex shrink-0 items-center rounded-md bg-slate-100 p-0.5">
              {availableFloors.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onUpdateProject({ activeFloorEdit: f })}
                  className={`whitespace-nowrap rounded px-2 py-1 text-[11px] font-semibold ${
                    project.activeFloorEdit === f
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 0 ? 'Bsm' : `Lt.${f}`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Center: View mode & split direction */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-md bg-slate-100 p-0.5" role="group" aria-label="Mode tampilan workspace">
            {(
              [
                { id: '2d', label: '2D' },
                { id: 'split', label: 'Split View' },
                { id: '3d', label: '3D' },
              ] as Array<{ id: ViewMode; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  viewMode === m.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {viewMode === 'split' && (
            <button
              type="button"
              onClick={() => setSplitDir((d) => (d === 'horizontal' ? 'vertical' : 'horizontal'))}
              title={splitDir === 'horizontal' ? 'Ubah ke pembagian atas-bawah' : 'Ubah ke pembagian kiri-kanan'}
              aria-label="Ubah orientasi pembagian layar"
              className="hidden rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 sm:inline-flex"
            >
              {splitDir === 'horizontal' ? (
                <Rows2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Right: Parameters, AI Assistant toggle, Next */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setParamsOpen((v) => !v)}
            aria-expanded={paramsOpen}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1.5 text-xs font-medium ${
              paramsOpen
                ? 'border-teal-700 bg-teal-50 text-teal-900'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Parameter</span>
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen((v) => !v)}
            aria-expanded={assistantOpen}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1.5 text-xs font-medium ${
              assistantOpen
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI</span>
            {warningCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums">({warningCount})</span>
            )}
          </button>

          <button
            type="button"
            onClick={onNextStep}
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 xl:inline-flex"
          >
            Validasi SNI
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable Parameter Slider Bar */}
      {paramsOpen && (
        <div className="no-print grid grid-cols-2 gap-4 border-b border-slate-200 bg-slate-50 px-4 py-3 md:grid-cols-5">
          <div>
            <div className="flex justify-between text-[11px]">
              <label htmlFor="param-wall-h" className="font-medium text-slate-700">Tinggi Plafon</label>
              <span className="font-mono font-semibold tabular-nums">{project.params.wallHeight.toFixed(1)} m</span>
            </div>
            <input
              id="param-wall-h"
              type="range"
              min={2.6}
              max={4.5}
              step={0.1}
              value={project.params.wallHeight}
              onPointerDown={onCommitSnapshot}
              onChange={(e) => onUpdateParams({ wallHeight: Number(e.target.value) }, false)}
              className="mt-1 h-1.5 w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <label htmlFor="param-peil" className="font-medium text-slate-700">Elevasi Lantai (Peil)</label>
              <span className="font-mono font-semibold tabular-nums">+{project.params.floorElevation.toFixed(2)} m</span>
            </div>
            <input
              id="param-peil"
              type="range"
              min={0.15}
              max={1.2}
              step={0.05}
              value={project.params.floorElevation}
              onPointerDown={onCommitSnapshot}
              onChange={(e) => onUpdateParams({ floorElevation: Number(e.target.value) }, false)}
              className="mt-1 h-1.5 w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <label htmlFor="param-roof-pitch" className="font-medium text-slate-700">Kemiringan Atap</label>
              <span className="font-mono font-semibold tabular-nums">{project.params.roofPitchDeg}°</span>
            </div>
            <input
              id="param-roof-pitch"
              type="range"
              min={15}
              max={40}
              step={1}
              value={project.params.roofPitchDeg}
              onPointerDown={onCommitSnapshot}
              onChange={(e) => onUpdateParams({ roofPitchDeg: Number(e.target.value) }, false)}
              className="mt-1 h-1.5 w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px]">
              <label htmlFor="param-overhang" className="font-medium text-slate-700">Overstek Atap</label>
              <span className="font-mono font-semibold tabular-nums">{project.params.overhang.toFixed(1)} m</span>
            </div>
            <input
              id="param-overhang"
              type="range"
              min={0.4}
              max={1.5}
              step={0.1}
              value={project.params.overhang}
              onPointerDown={onCommitSnapshot}
              onChange={(e) => onUpdateParams({ overhang: Number(e.target.value) }, false)}
              className="mt-1 h-1.5 w-full accent-teal-700"
            />
          </div>

          <div>
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-700">
              <Grid className="h-3 w-3" aria-hidden="true" />
              Grid Snapping
            </span>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded bg-white p-0.5 border border-slate-200">
              {([0.1, 0.5] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdateParams({ gridSnap: g })}
                  className={`rounded py-0.5 font-mono text-[11px] font-semibold ${
                    project.params.gridSnap === g ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  {g === 0.1 ? '10 cm' : '50 cm'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Split Workspace + Optional AI Sidebar */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* 2D + 3D Split Pane */}
        <div
          className={`flex min-h-0 min-w-0 flex-1 ${
            splitDir === 'vertical' ? 'flex-col' : 'flex-col lg:flex-row'
          }`}
        >
          {/* 2D Canvas Panel */}
          {viewMode !== '3d' && (
            <div
              className="relative flex min-h-[280px] min-w-0 flex-col border-b border-slate-200 bg-white lg:border-b-0 lg:border-r"
              style={
                viewMode === 'split'
                  ? splitDir === 'horizontal'
                    ? { flex: `0 0 ${splitRatio}%` }
                    : { flex: `0 0 ${splitRatio}%` }
                  : { flex: '1 1 100%' }
              }
            >
              {/* Component Drag/Click Palette */}
              <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-2.5 py-1.5">
                <span className="mr-0.5 shrink-0 text-[10px] font-medium text-slate-500">
                  + Ruang:
                </span>
                {QUICK_COMPONENTS.map((comp) => (
                  <button
                    key={comp.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', `${comp.kind}|${comp.label}`)}
                    onClick={() => onAddRoom(comp.kind, comp.label)}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-[10.5px] font-medium ${
                      comp.kind === 'stair'
                        ? 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500 hover:bg-amber-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-teal-600 hover:text-teal-800'
                    }`}
                  >
                    <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                    {comp.label
                      .replace('Kamar Tidur', 'Kamar')
                      .replace('Ruang Keluarga', 'Keluarga')
                      .replace('Kamar Mandi', 'KM')}
                  </button>
                ))}
              </div>

              {/* 2D Interactive SVG Canvas */}
              <div className="relative min-h-0 flex-1 overflow-hidden">
                <FloorPlan2D
                  project={project}
                  columns={summary.columns}
                  selectedRoomId={selectedRoomId}
                  onSelectRoom={setSelectedRoomId}
                  onUpdateRoom={onUpdateRoom}
                  onBeginInteraction={onCommitSnapshot}
                  showFloor1Underlay={showFloor1Underlay}
                  onDropComponent={(payload, x, y) => {
                    const [kind, label] = payload.split('|');
                    onAddRoom((kind || 'bedroom') as Room['kind'], label || 'Ruang Baru', x, y);
                  }}
                />

                {/* Reference Floor Underlay Toggle (top-left of 2D canvas) */}
                {underlayFloor !== null && (
                  <button
                    type="button"
                    onClick={() => setShowFloor1Underlay((v) => !v)}
                    aria-pressed={showFloor1Underlay}
                    className={`absolute left-3 top-2 inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[10.5px] font-semibold shadow-sm transition-colors ${
                      showFloor1Underlay
                        ? 'border-teal-700 bg-teal-50 text-teal-900 hover:bg-teal-100'
                        : 'border-slate-300 bg-white/95 text-slate-600 hover:bg-slate-100'
                    }`}
                    title={`Tampilkan atau sembunyikan bayangan tipis denah dan kolom ${underlayLabel}`}
                  >
                    Bayangan {underlayLabel}
                  </button>
                )}

                {/* Legend */}
                <div className="pointer-events-none absolute right-3 top-2.5 flex flex-wrap items-center justify-end gap-2.5 text-[10px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block h-2 w-2 bg-slate-900" aria-hidden="true" />
                    Kolom Utama
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block h-2 w-2 bg-amber-700" aria-hidden="true" />
                    Praktis
                  </span>
                  {underlayFloor !== null && showFloor1Underlay && (
                    <span className="inline-flex items-center gap-1 text-teal-800">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-teal-700 bg-teal-50/70"
                        aria-hidden="true"
                      />
                      Titik Kolom {underlayLabel}
                    </span>
                  )}
                </div>
              </div>

              {/* Manual Dimension Input Bar (Docked cleanly below 2D canvas) */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2"
                data-testid="manual-dim-bar"
              >
                {selectedRoom ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800">
                        <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="max-w-[110px] truncate">{selectedRoom.name}</span>
                      </span>

                      <DimensionInput
                        id="room-width-input"
                        label="Lebar"
                        value={selectedRoom.width}
                        min={1.0}
                        max={project.lotWidth}
                        onCommit={(width) =>
                          onUpdateRoom(selectedRoom.id, {
                            width,
                            x: Math.min(selectedRoom.x, Math.max(0, project.lotWidth - width)),
                          })
                        }
                      />

                      <DimensionInput
                        id="room-depth-input"
                        label="Panjang/Tinggi"
                        value={selectedRoom.depth}
                        min={1.0}
                        max={project.lotDepth}
                        onCommit={(depth) =>
                          onUpdateRoom(selectedRoom.id, {
                            depth,
                            y: Math.min(selectedRoom.y, Math.max(0, project.lotDepth - depth)),
                          })
                        }
                      />

                      <DimensionInput
                        id="room-wall-h-input"
                        label="Plafon"
                        value={project.params.wallHeight}
                        min={2.6}
                        max={4.5}
                        onCommit={(wallHeight) => onUpdateParams({ wallHeight })}
                      />
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onAddOpening(selectedRoom.id, 'window')}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                        + Jendela
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddOpening(selectedRoom.id, 'door')}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <DoorOpen className="h-3 w-3" aria-hidden="true" />
                        + Pintu
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRoom(selectedRoom.id);
                          setSelectedRoomId(null);
                        }}
                        aria-label={`Hapus ${selectedRoom.name}`}
                        className="inline-flex items-center rounded border border-red-200 bg-red-50 p-1 text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                        <Ruler className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        Ukuran Lahan
                      </span>

                      <DimensionInput
                        id="lot-width-input"
                        label="Lebar"
                        value={project.lotWidth}
                        min={5}
                        max={25}
                        step={0.5}
                        onCommit={(lotWidth) => onUpdateProject({ lotWidth })}
                      />

                      <DimensionInput
                        id="lot-depth-input"
                        label="Panjang/Tinggi"
                        value={project.lotDepth}
                        min={6}
                        max={30}
                        step={0.5}
                        onCommit={(lotDepth) => onUpdateProject({ lotDepth })}
                      />

                      <DimensionInput
                        id="lot-wall-h-input"
                        label="Plafon"
                        value={project.params.wallHeight}
                        min={2.6}
                        max={4.5}
                        onCommit={(wallHeight) => onUpdateParams({ wallHeight })}
                      />
                    </div>
                    <span className="hidden text-[10.5px] text-slate-500 xl:inline">
                      Klik ruang di denah untuk atur ukuran ruang
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Resizable ratio slider (desktop split) */}
          {viewMode === 'split' && (
            <div
              className={`hidden items-center justify-center bg-slate-100 lg:flex ${
                splitDir === 'horizontal' ? 'w-2 cursor-col-resize flex-col' : 'h-2 cursor-row-resize'
              }`}
              title="Sesuaikan rasio 2D dan 3D"
            >
              <input
                type="range"
                aria-label="Rasio pembagian layar 2D dan 3D"
                min={30}
                max={70}
                value={splitRatio}
                onChange={(e) => setSplitRatio(Number(e.target.value))}
                className={
                  splitDir === 'horizontal'
                    ? 'h-24 w-2 cursor-col-resize appearance-none bg-transparent accent-teal-700 [writing-mode:vertical-lr]'
                    : 'h-2 w-24 cursor-row-resize accent-teal-700'
                }
              />
            </div>
          )}

          {/* 3D Viewport Panel */}
          {viewMode !== '2d' && (
            <div className="relative min-h-[280px] min-w-0 flex-1">
              <ErrorBoundary fallbackTitle="Visualisasi 3D mengalami kendala">
                <Viewport3D
                  project={project}
                  summary={summary}
                  xray={xray}
                  onToggleXray={() => setXray((v) => !v)}
                />
              </ErrorBoundary>
            </div>
          )}
        </div>

        {/* AI Assistant Sidebar (Proactive SNI alerts) */}
        {assistantOpen && (
          <div className="hidden h-full lg:flex">
            <AiAssistantSidebar
              project={project}
              summary={summary}
              issues={issues}
              onApplyFix={onApplyFix}
              onClose={() => setAssistantOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Mobile Assistant Drawer */}
      {assistantOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 lg:hidden">
          <div className="h-full w-full max-w-xs bg-white shadow-xl">
            <AiAssistantSidebar
              project={project}
              summary={summary}
              issues={issues}
              onApplyFix={onApplyFix}
              onClose={() => setAssistantOpen(false)}
            />
          </div>
        </div>
      )}

      {scanOpen && (
        <ScanFloorplanModal
          lotWidth={project.lotWidth}
          lotDepth={project.lotDepth}
          onApply={onApplyScan}
          onClose={() => setScanOpen(false)}
        />
      )}
    </main>
  );
}
