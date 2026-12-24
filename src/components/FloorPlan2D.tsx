import React, { useMemo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { getFloorLabel, isEnclosedRoom, snapValue } from '../domain/sniEngine';
import { FloorNumber, FurnitureItem, Opening, ProjectState, Room, StructuralColumn } from '../domain/types';

interface FloorPlan2DProps {
  project: ProjectState;
  columns: StructuralColumn[];
  selectedRoomId: string | null;
  onSelectRoom: (id: string | null) => void;
  onUpdateRoom: (id: string, patch: Partial<Room>, recordHistory?: boolean) => void;
  onBeginInteraction?: () => void;
  onDropComponent?: (componentKind: string, x: number, y: number) => void;
  showColumns?: boolean;
  showDimensions?: boolean;
  showFloor1Underlay?: boolean;
  showGridAxes?: boolean;
  readonly?: boolean;
}

const ROOM_FILL: Record<Room['kind'], string> = {
  living: '#F0F9F7',
  bedroom: '#F5F7FA',
  kitchen: '#FEF9EE',
  bathroom: '#ECF6FA',
  dining: '#F8F7F4',
  terrace: '#F3F4F6',
  carport: '#ECEEF1',
  corridor: '#F8FAFC',
  balcony: '#F1F5F9',
  stair: '#F1F0ED',
};

const ROOM_STROKE: Record<Room['kind'], string> = {
  living: '#0F766E',
  bedroom: '#475569',
  kitchen: '#B45309',
  bathroom: '#0369A1',
  dining: '#64748B',
  terrace: '#94A3B8',
  carport: '#94A3B8',
  corridor: '#94A3B8',
  balcony: '#64748B',
  stair: '#78716C',
};

function renderOpening(op: Opening, room: Room, scale: number) {
  const wPx = op.width * scale;
  const rx = room.x * scale;
  const ry = room.y * scale;
  const rw = room.width * scale;
  const rd = room.depth * scale;
  const isDoor = op.type === 'door' || op.type === 'double_door';

  let cx = rx;
  let cy = ry;
  let isHorizontal = true;
  if (op.wall === 'north') {
    cx = rx + op.offsetRatio * rw;
    cy = ry;
    isHorizontal = true;
  } else if (op.wall === 'south') {
    cx = rx + op.offsetRatio * rw;
    cy = ry + rd;
    isHorizontal = true;
  } else if (op.wall === 'west') {
    cx = rx;
    cy = ry + op.offsetRatio * rd;
    isHorizontal = false;
  } else {
    cx = rx + rw;
    cy = ry + op.offsetRatio * rd;
    isHorizontal = false;
  }

  if (!isDoor) {
    return (
      <g key={op.id}>
        {isHorizontal ? (
          <>
            <line
              x1={cx - wPx / 2}
              y1={cy}
              x2={cx + wPx / 2}
              y2={cy}
              stroke="#FFFFFF"
              strokeWidth={7}
            />
            <line
              x1={cx - wPx / 2}
              y1={cy - 2}
              x2={cx + wPx / 2}
              y2={cy - 2}
              stroke="#0284C7"
              strokeWidth={1.6}
            />
            <line
              x1={cx - wPx / 2}
              y1={cy + 2}
              x2={cx + wPx / 2}
              y2={cy + 2}
              stroke="#0284C7"
              strokeWidth={1.6}
            />
          </>
        ) : (
          <>
            <line
              x1={cx}
              y1={cy - wPx / 2}
              x2={cx}
              y2={cy + wPx / 2}
              stroke="#FFFFFF"
              strokeWidth={7}
            />
            <line
              x1={cx - 2}
              y1={cy - wPx / 2}
              x2={cx - 2}
              y2={cy + wPx / 2}
              stroke="#0284C7"
              strokeWidth={1.6}
            />
            <line
              x1={cx + 2}
              y1={cy - wPx / 2}
              x2={cx + 2}
              y2={cy + wPx / 2}
              stroke="#0284C7"
              strokeWidth={1.6}
            />
          </>
        )}
      </g>
    );
  }

  // Door swing symbol
  const r = Math.min(wPx, 36);
  return (
    <g key={op.id}>
      {isHorizontal ? (
        <>
          <line
            x1={cx - wPx / 2}
            y1={cy}
            x2={cx + wPx / 2}
            y2={cy}
            stroke="#FFFFFF"
            strokeWidth={7}
          />
          <line
            x1={cx - wPx / 2}
            y1={cy}
            x2={cx - wPx / 2}
            y2={cy - r}
            stroke="#B45309"
            strokeWidth={1.8}
          />
          <path
            d={`M ${cx - wPx / 2} ${cy - r} A ${r} ${r} 0 0 1 ${cx - wPx / 2 + r} ${cy}`}
            fill="none"
            stroke="#B45309"
            strokeWidth={1}
            strokeDasharray="3 2"
          />
        </>
      ) : (
        <>
          <line
            x1={cx}
            y1={cy - wPx / 2}
            x2={cx}
            y2={cy + wPx / 2}
            stroke="#FFFFFF"
            strokeWidth={7}
          />
          <line
            x1={cx}
            y1={cy - wPx / 2}
            x2={cx + r}
            y2={cy - wPx / 2}
            stroke="#B45309"
            strokeWidth={1.8}
          />
          <path
            d={`M ${cx + r} ${cy - wPx / 2} A ${r} ${r} 0 0 1 ${cx} ${cy - wPx / 2 + r}`}
            fill="none"
            stroke="#B45309"
            strokeWidth={1}
            strokeDasharray="3 2"
          />
        </>
      )}
    </g>
  );
}

function renderFurniture(item: FurnitureItem, room: Room, scale: number) {
  const cx = (room.x + room.width / 2 + item.dx) * scale;
  const cy = (room.y + room.depth / 2 + item.dz) * scale;
  const rot = `rotate(${item.rotationDeg} ${cx} ${cy})`;

  switch (item.type) {
    case 'bed_double':
      return (
        <g key={item.id} transform={rot} opacity={0.75}>
          <rect x={cx - 0.8 * scale} y={cy - 0.95 * scale} width={1.6 * scale} height={1.9 * scale} rx={2} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1} />
          <rect x={cx - 0.65 * scale} y={cy - 0.85 * scale} width={0.55 * scale} height={0.32 * scale} rx={1.5} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.8} />
          <rect x={cx + 0.1 * scale} y={cy - 0.85 * scale} width={0.55 * scale} height={0.32 * scale} rx={1.5} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.8} />
        </g>
      );
    case 'bed_single':
      return (
        <g key={item.id} transform={rot} opacity={0.75}>
          <rect x={cx - 0.5 * scale} y={cy - 0.95 * scale} width={1.0 * scale} height={1.9 * scale} rx={2} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1} />
          <rect x={cx - 0.35 * scale} y={cy - 0.85 * scale} width={0.7 * scale} height={0.3 * scale} rx={1.5} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.8} />
        </g>
      );
    case 'sofa':
      return (
        <g key={item.id} transform={rot} opacity={0.8}>
          <rect x={cx - 0.9 * scale} y={cy - 0.38 * scale} width={1.8 * scale} height={0.76 * scale} rx={3} fill="#CBD5E1" stroke="#64748B" strokeWidth={1} />
          <line x1={cx - 0.8 * scale} y1={cy - 0.18 * scale} x2={cx + 0.8 * scale} y2={cy - 0.18 * scale} stroke="#64748B" strokeWidth={0.8} />
        </g>
      );
    case 'dining_table':
      return (
        <g key={item.id} transform={rot} opacity={0.78}>
          <rect x={cx - 0.65 * scale} y={cy - 0.4 * scale} width={1.3 * scale} height={0.8 * scale} rx={2} fill="#E5E7EB" stroke="#94A3B8" strokeWidth={1} />
        </g>
      );
    case 'kitchen_set':
      return (
        <g key={item.id} transform={rot} opacity={0.8}>
          <rect x={cx - 0.95 * scale} y={cy - 0.28 * scale} width={1.9 * scale} height={0.56 * scale} fill="#E2E8F0" stroke="#64748B" strokeWidth={1} />
          <circle cx={cx - 0.35 * scale} cy={cy} r={0.14 * scale} fill="none" stroke="#64748B" strokeWidth={0.9} />
          <circle cx={cx + 0.35 * scale} cy={cy} r={0.12 * scale} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.9} />
        </g>
      );
    case 'toilet':
      return (
        <g key={item.id} transform={rot} opacity={0.82}>
          <rect x={cx - 0.2 * scale} y={cy - 0.3 * scale} width={0.4 * scale} height={0.2 * scale} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.8} />
          <ellipse cx={cx} cy={cy + 0.08 * scale} rx={0.18 * scale} ry={0.24 * scale} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.8} />
        </g>
      );
    case 'car':
      return (
        <g key={item.id} transform={rot} opacity={0.45}>
          <rect x={cx - 0.78 * scale} y={cy - 1.48 * scale} width={1.56 * scale} height={2.96 * scale} rx={7} fill="#CBD5E1" stroke="#475569" strokeWidth={1.2} />
          <rect x={cx - 0.6 * scale} y={cy - 0.68 * scale} width={1.2 * scale} height={1.32 * scale} rx={4} fill="#E2E8F0" stroke="#64748B" strokeWidth={0.9} />
        </g>
      );
  }
}

export function FloorPlan2D({
  project,
  columns,
  selectedRoomId,
  onSelectRoom,
  onUpdateRoom,
  onBeginInteraction,
  onDropComponent,
  showColumns = true,
  showDimensions = true,
  showFloor1Underlay = true,
  showGridAxes = false,
  readonly = false,
}: FloorPlan2DProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const didSnapshotRef = useRef(false);
  const scale = 38; // px per meter inside viewBox
  const pad = showGridAxes ? 68 : 54;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panDrag, setPanDrag] = useState<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const [dragState, setDragState] = useState<{
    mode: 'move' | 'resize';
    roomId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origD: number;
  } | null>(null);

  const baseW = project.lotWidth * scale + pad * 2;
  const baseH = project.lotDepth * scale + pad * 2;
  const vbW = baseW / zoom;
  const vbH = baseH / zoom;
  const vbX = (baseW - vbW) / 2 - pan.x;
  const vbY = (baseH - vbH) / 2 - pan.y;

  const visibleRooms = useMemo(
    () => project.rooms.filter((r) => r.floor === project.activeFloorEdit),
    [project.rooms, project.activeFloorEdit],
  );
  const visibleCols = useMemo(
    () => columns.filter((c) => c.floor === project.activeFloorEdit),
    [columns, project.activeFloorEdit],
  );

  // Determine underlay reference floor (Lt.3 -> Lt.2, Lt.2 -> Lt.1, Lt.1 -> Basement if active)
  const underlayFloor: FloorNumber | null =
    project.activeFloorEdit === 3
      ? 2
      : project.activeFloorEdit === 2
        ? 1
        : project.activeFloorEdit === 1 && project.hasBasement
          ? 0
          : null;
  const showUnderlay = Boolean(showFloor1Underlay && underlayFloor !== null);
  const underlayRooms = useMemo(
    () => (showUnderlay && underlayFloor !== null ? project.rooms.filter((r) => r.floor === underlayFloor) : []),
    [project.rooms, showUnderlay, underlayFloor],
  );
  const underlayCols = useMemo(
    () => (showUnderlay && underlayFloor !== null ? columns.filter((c) => c.floor === underlayFloor) : []),
    [columns, showUnderlay, underlayFloor],
  );

  // Architectural grid axis lines derived from unique room/column edges
  const gridAxesX = useMemo(() => {
    if (!showGridAxes) return [] as number[];
    const set = new Set<number>([0, Number(project.lotWidth.toFixed(1))]);
    for (const r of visibleRooms) {
      set.add(Number(r.x.toFixed(1)));
      set.add(Number((r.x + r.width).toFixed(1)));
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [showGridAxes, visibleRooms, project.lotWidth]);

  const gridAxesY = useMemo(() => {
    if (!showGridAxes) return [] as number[];
    const set = new Set<number>([0, Number(project.lotDepth.toFixed(1))]);
    for (const r of visibleRooms) {
      set.add(Number(r.y.toFixed(1)));
      set.add(Number((r.y + r.depth).toFixed(1)));
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [showGridAxes, visibleRooms, project.lotDepth]);

  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const transformed = pt.matrixTransform(ctm.inverse());
    return {
      x: (transformed.x - pad) / scale,
      y: (transformed.y - pad) / scale,
    };
  };

  const handleZoomBy = (delta: number) => {
    setZoom((z) => Math.max(0.5, Math.min(3.0, Number((z + delta).toFixed(2)))));
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (readonly) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 0.15 : -0.15;
    handleZoomBy(factor);
  };

  const handlePointerDownBg = (e: React.PointerEvent<SVGSVGElement>) => {
    if (readonly || dragState) return;
    const target = e.target as Element;
    if (target === svgRef.current || target.getAttribute('data-bg') === 'true') {
      setPanDrag({
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (panDrag && !dragState) {
      const svg = svgRef.current;
      const rect = svg?.getBoundingClientRect();
      const ratio = rect && rect.width > 0 ? vbW / rect.width : 1;
      const dx = (e.clientX - panDrag.startClientX) * ratio;
      const dy = (e.clientY - panDrag.startClientY) * ratio;
      setPan({ x: panDrag.origPanX + dx, y: panDrag.origPanY + dy });
      return;
    }
    if (!dragState || readonly) return;
    const cur = getSvgCoords(e.clientX, e.clientY);
    const dx = cur.x - dragState.startX;
    const dy = cur.y - dragState.startY;
    if (Math.hypot(dx, dy) < 0.03) return;
    if (!didSnapshotRef.current) {
      didSnapshotRef.current = true;
      onBeginInteraction?.();
    }
    const snap = project.params.gridSnap;

    if (dragState.mode === 'move') {
      const nextX = snapValue(Math.max(0, Math.min(project.lotWidth - dragState.origW, dragState.origX + dx)), snap);
      const nextY = snapValue(Math.max(0, Math.min(project.lotDepth - dragState.origD, dragState.origY + dy)), snap);
      onUpdateRoom(dragState.roomId, { x: Number(nextX.toFixed(2)), y: Number(nextY.toFixed(2)) }, false);
    } else {
      const nextW = snapValue(Math.max(1.2, Math.min(project.lotWidth - dragState.origX, dragState.origW + dx)), snap);
      const nextD = snapValue(Math.max(1.2, Math.min(project.lotDepth - dragState.origY, dragState.origD + dy)), snap);
      onUpdateRoom(dragState.roomId, { width: Number(nextW.toFixed(2)), depth: Number(nextD.toFixed(2)) }, false);
    }
  };

  const handlePointerUp = () => {
    didSnapshotRef.current = false;
    if (dragState) setDragState(null);
    if (panDrag) setPanDrag(null);
  };

  const handleDragOver = (e: React.DragEvent<SVGSVGElement>) => {
    if (readonly) return;
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>) => {
    if (readonly || !onDropComponent) return;
    e.preventDefault();
    const kind = e.dataTransfer.getData('text/plain');
    if (!kind) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    const sx = snapValue(Math.max(0, Math.min(project.lotWidth - 2, pt.x)), project.params.gridSnap);
    const sy = snapValue(Math.max(0, Math.min(project.lotDepth - 2, pt.y)), project.params.gridSnap);
    onDropComponent(kind, Number(sx.toFixed(2)), Number(sy.toFixed(2)));
  };

  // Grid lines every 0.5m (bold every 1m)
  const vLines: number[] = [];
  for (let gx = 0; gx <= project.lotWidth + 0.001; gx += 0.5) vLines.push(Number(gx.toFixed(1)));
  const hLines: number[] = [];
  for (let gy = 0; gy <= project.lotDepth + 0.001; gy += 0.5) hLines.push(Number(gy.toFixed(1)));

  const floorLabel = getFloorLabel(project.activeFloorEdit);
  const underlayLabel = underlayFloor !== null ? getFloorLabel(underlayFloor) : '';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#FAFBFC]">
      <svg
        ref={svgRef}
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className={`h-full w-full select-none bg-[#FAFBFC] ${panDrag ? 'cursor-grabbing' : !readonly ? 'cursor-grab' : ''}`}
        role="img"
        aria-label={`Denah ${floorLabel} interaktif 2D`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDownBg}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={(e) => {
          if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
            onSelectRoom(null);
          }
        }}
      >
        {/* Background canvas */}
        <rect x={vbX - 400} y={vbY - 400} width={vbW + 800} height={vbH + 800} fill="#FAFBFC" data-bg="true" />

      <g transform={`translate(${pad}, ${pad})`}>
        {/* Lot grass background */}
        <rect
          x={0}
          y={0}
          width={project.lotWidth * scale}
          height={project.lotDepth * scale}
          fill="#F4F7F4"
          stroke="#475569"
          strokeWidth={1.5}
          strokeDasharray="6 4"
          data-bg="true"
        />

        {/* Grid overlay */}
        {vLines.map((gx) => (
          <line
            key={`gv-${gx}`}
            x1={gx * scale}
            y1={0}
            x2={gx * scale}
            y2={project.lotDepth * scale}
            stroke={Number.isInteger(gx) ? '#D8E0E7' : '#EBF0F4'}
            strokeWidth={Number.isInteger(gx) ? 0.9 : 0.6}
            pointerEvents="none"
          />
        ))}
        {hLines.map((gy) => (
          <line
            key={`gh-${gy}`}
            x1={0}
            y1={gy * scale}
            x2={project.lotWidth * scale}
            y2={gy * scale}
            stroke={Number.isInteger(gy) ? '#D8E0E7' : '#EBF0F4'}
            strokeWidth={Number.isInteger(gy) ? 0.9 : 0.6}
            pointerEvents="none"
          />
        ))}

        {/* Street label at front */}
        <line
          x1={-16}
          y1={project.lotDepth * scale + 12}
          x2={project.lotWidth * scale + 16}
          y2={project.lotDepth * scale + 12}
          stroke="#CBD5E1"
          strokeWidth={1}
        />
        <text
          x={(project.lotWidth * scale) / 2}
          y={project.lotDepth * scale + 28}
          textAnchor="middle"
          fontSize={10}
          fill="#64748B"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontWeight={600}
        >
          ARAH JALAN DEPAN
        </text>

        {/* Outer lot dimensions */}
        {showDimensions && (
          <>
            <line x1={0} y1={-18} x2={project.lotWidth * scale} y2={-18} stroke="#64748B" strokeWidth={1} />
            <line x1={0} y1={-24} x2={0} y2={-12} stroke="#64748B" strokeWidth={1} />
            <line
              x1={project.lotWidth * scale}
              y1={-24}
              x2={project.lotWidth * scale}
              y2={-12}
              stroke="#64748B"
              strokeWidth={1}
            />
            <text
              x={(project.lotWidth * scale) / 2}
              y={-24}
              textAnchor="middle"
              fontSize={10.5}
              fill="#334155"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight={500}
            >
              {project.lotWidth.toFixed(1)} m
            </text>

            <line x1={-20} y1={0} x2={-20} y2={project.lotDepth * scale} stroke="#64748B" strokeWidth={1} />
            <line x1={-26} y1={0} x2={-14} y2={0} stroke="#64748B" strokeWidth={1} />
            <line
              x1={-26}
              y1={project.lotDepth * scale}
              x2={-14}
              y2={project.lotDepth * scale}
              stroke="#64748B"
              strokeWidth={1}
            />
            <text
              x={-28}
              y={(project.lotDepth * scale) / 2}
              textAnchor="middle"
              fontSize={10.5}
              fill="#334155"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight={500}
              transform={`rotate(-90 -28 ${(project.lotDepth * scale) / 2})`}
            >
              {project.lotDepth.toFixed(1)} m
            </text>
          </>
        )}

        {/* Architectural Grid Axis Lines & Bubbles */}
        {showGridAxes && (
          <g pointerEvents="none" opacity={0.9}>
            {gridAxesX.map((gx, i) => {
              const px = gx * scale;
              const letter = String.fromCharCode(65 + (i % 26));
              return (
                <g key={`ax-${gx}`}>
                  <line x1={px} y1={-36} x2={px} y2={project.lotDepth * scale + 10} stroke="#0F766E" strokeOpacity={0.35} strokeWidth={0.75} strokeDasharray="6 3 1.5 3" />
                  <circle cx={px} cy={-44} r={8} fill="#FFFFFF" stroke="#0F766E" strokeWidth={1.2} />
                  <text x={px} y={-41} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                    {letter}
                  </text>
                </g>
              );
            })}
            {gridAxesY.map((gy, i) => {
              const py = gy * scale;
              return (
                <g key={`ay-${gy}`}>
                  <line x1={-38} y1={py} x2={project.lotWidth * scale + 10} y2={py} stroke="#0F766E" strokeOpacity={0.35} strokeWidth={0.75} strokeDasharray="6 3 1.5 3" />
                  <circle cx={-48} cy={py} r={8} fill="#FFFFFF" stroke="#0F766E" strokeWidth={1.2} />
                  <text x={-48} y={py + 3} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                    {i + 1}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* Reference Floor Ghost Underlay (Lt.3 -> Lt.2, Lt.2 -> Lt.1, Lt.1 -> Basement) */}
        {showUnderlay && (
          <g pointerEvents="none" data-testid="floor1-underlay">
            <defs>
              {underlayRooms.map((r) => (
                <clipPath key={`clip-${r.id}`} id={`ghost-clip-${r.id}`}>
                  <rect x={r.x * scale + 2} y={r.y * scale + 1} width={Math.max(0, r.width * scale - 4)} height={Math.max(0, r.depth * scale - 2)} />
                </clipPath>
              ))}
            </defs>
            {underlayRooms.map((r) => {
              const rx = r.x * scale;
              const ry = r.y * scale;
              const rw = r.width * scale;
              const rd = r.depth * scale;
              const enclosed = isEnclosedRoom(r);
              const shortPrefix = underlayFloor === 0 ? 'Bsm' : underlayLabel;
              const maxChars = Math.max(4, Math.floor((rw - 10) / 4.8));
              const rawText = `${shortPrefix}: ${r.name}`;
              const displayLabel = rawText.length > maxChars ? `${rawText.slice(0, maxChars - 1)}…` : rawText;
              return (
                <g key={`ghost-${r.id}`}>
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rd}
                    fill={enclosed ? '#0F766E' : '#64748B'}
                    fillOpacity={enclosed ? 0.055 : 0.04}
                    stroke="#0F766E"
                    strokeOpacity={enclosed ? 0.42 : 0.25}
                    strokeWidth={enclosed ? 1.8 : 1.1}
                    strokeDasharray={enclosed ? '7 4' : '3 4'}
                  />
                  {r.kind === 'stair' && (
                    <g opacity={0.45}>
                      {Array.from({ length: 7 }).map((_, idx) => {
                        const stepY = ry + (idx + 1) * (rd / 8);
                        return (
                          <line
                            key={idx}
                            x1={rx + 4}
                            y1={stepY}
                            x2={rx + rw - 4}
                            y2={stepY}
                            stroke="#0F766E"
                            strokeWidth={1}
                            strokeDasharray="3 2"
                          />
                        );
                      })}
                    </g>
                  )}
                  {rw >= 46 && (
                    <text
                      x={rx + 5}
                      y={ry + 11}
                      fontSize={7.2}
                      fontWeight={600}
                      fill="#0F766E"
                      fillOpacity={0.58}
                      fontFamily="IBM Plex Mono, monospace"
                      clipPath={`url(#ghost-clip-${r.id})`}
                    >
                      {displayLabel}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Foundation Column Anchor Rings from reference floor below */}
            {underlayCols.map((c) => {
              const isMain = c.kind === 'utama';
              const cx = c.x * scale;
              const cy = c.y * scale;
              return (
                <g key={`ghost-col-${c.id}`} opacity={isMain ? 0.85 : 0.48}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isMain ? 8.5 : 5.5}
                    fill={isMain ? '#CCFBF1' : '#FEF3C7'}
                    fillOpacity={0.45}
                    stroke={isMain ? '#0F766E' : '#B45309'}
                    strokeWidth={isMain ? 1.5 : 1}
                    strokeDasharray="2.5 2"
                  />
                  <line x1={cx - 3.5} y1={cy} x2={cx + 3.5} y2={cy} stroke={isMain ? '#0F766E' : '#B45309'} strokeWidth={0.9} />
                  <line x1={cx} y1={cy - 3.5} x2={cx} y2={cy + 3.5} stroke={isMain ? '#0F766E' : '#B45309'} strokeWidth={0.9} />
                </g>
              );
            })}
          </g>
        )}

        {/* Rooms */}
        {visibleRooms.map((room) => {
          const isSelected = selectedRoomId === room.id;
          const enclosed = isEnclosedRoom(room);
          const x = room.x * scale;
          const y = room.y * scale;
          const w = room.width * scale;
          const d = room.depth * scale;
          const outOfBounds =
            room.x < -0.01 ||
            room.y < -0.01 ||
            room.x + room.width > project.lotWidth + 0.01 ||
            room.y + room.depth > project.lotDepth + 0.01;

          return (
            <g key={room.id}>
              <rect
                x={x}
                y={y}
                width={w}
                height={d}
                fill={ROOM_FILL[room.kind]}
                stroke={outOfBounds ? '#DC2626' : isSelected ? '#0F766E' : ROOM_STROKE[room.kind]}
                strokeWidth={enclosed ? (isSelected ? 4 : 3.2) : 1.4}
                strokeDasharray={enclosed ? undefined : '5 3'}
                style={{ cursor: readonly ? 'default' : 'move' }}
                onPointerDown={(e) => {
                  if (readonly) return;
                  e.stopPropagation();
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                  didSnapshotRef.current = false;
                  onSelectRoom(room.id);
                  const pt = getSvgCoords(e.clientX, e.clientY);
                  setDragState({
                    mode: 'move',
                    roomId: room.id,
                    startX: pt.x,
                    startY: pt.y,
                    origX: room.x,
                    origY: room.y,
                    origW: room.width,
                    origD: room.depth,
                  });
                }}
              />

              {/* Stair hatching with directional UP arrow */}
              {room.kind === 'stair' && (
                <g pointerEvents="none">
                  {Array.from({ length: 9 }).map((_, idx) => {
                    const stepY = y + (idx + 1) * (d / 10);
                    return (
                      <line
                        key={idx}
                        x1={x + 4}
                        y1={stepY}
                        x2={x + w - 4}
                        y2={stepY}
                        stroke="#78716C"
                        strokeWidth={1.1}
                      />
                    );
                  })}
                  {/* Handrail center line & arrow pointing north (up) */}
                  <line
                    x1={x + w / 2}
                    y1={y + d - 10}
                    x2={x + w / 2}
                    y2={y + 10}
                    stroke="#0F766E"
                    strokeWidth={1.5}
                  />
                  <polyline
                    points={`${x + w / 2 - 5},${y + 17} ${x + w / 2},${y + 9} ${x + w / 2 + 5},${y + 17}`}
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}

              {/* Furniture */}
              <g pointerEvents="none">
                {project.furniture
                  .filter((f) => f.roomId === room.id)
                  .map((item) => renderFurniture(item, room, scale))}
              </g>

              {/* Resize handle on selected room */}
              {!readonly && isSelected && (
                <g>
                  <rect
                    x={x + w - 8}
                    y={y + d - 8}
                    width={14}
                    height={14}
                    rx={2}
                    fill="#0F766E"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    style={{ cursor: 'nwse-resize' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget as Element).setPointerCapture(e.pointerId);
                      didSnapshotRef.current = false;
                      const pt = getSvgCoords(e.clientX, e.clientY);
                      setDragState({
                        mode: 'resize',
                        roomId: room.id,
                        startX: pt.x,
                        startY: pt.y,
                        origX: room.x,
                        origY: room.y,
                        origW: room.width,
                        origD: room.depth,
                      });
                    }}
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* Openings (Doors & Windows) */}
        <g pointerEvents="none">
          {project.openings.map((op) => {
            const room = visibleRooms.find((r) => r.id === op.roomId);
            if (!room) return null;
            return renderOpening(op, room, scale);
          })}
        </g>

        {/* Structural Columns overlay */}
        {showColumns && (
          <g pointerEvents="none">
            {visibleCols.map((c) => {
              const sizePx = c.kind === 'utama' ? 9 : 6.5;
              return (
                <rect
                  key={c.id}
                  x={c.x * scale - sizePx / 2}
                  y={c.y * scale - sizePx / 2}
                  width={sizePx}
                  height={sizePx}
                  fill={c.kind === 'utama' ? '#0F172A' : '#B45309'}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                />
              );
            })}
          </g>
        )}

        {/* Room Labels rendered above doors/windows/furniture so lines never cut across text */}
        <g pointerEvents="none">
          {visibleRooms.map((room) => {
            const x = room.x * scale;
            const y = room.y * scale;
            const w = room.width * scale;
            const d = room.depth * scale;
            const area = (room.width * room.depth).toFixed(1);
            const isNarrow = w < 90;
            const nameWords = room.name.trim().split(/\s+/);
            const shouldWrap = isNarrow && d >= 48 && nameWords.length === 2;
            const nameFontSize = Math.max(7.2, Math.min(11.2, w / (shouldWrap ? 6.8 : 9)));
            const dimFontSize = isNarrow ? 7 : 9;
            const dimLabel = isNarrow
              ? `${room.width.toFixed(1)}×${room.depth.toFixed(1)}m`
              : `${room.width.toFixed(1)}×${room.depth.toFixed(1)}m · ${area}m²`;
            const haloW = isNarrow ? 3.2 : 3.4;

            return (
              <g key={`label-${room.id}`}>
                {shouldWrap ? (
                  <text
                    x={x + w / 2}
                    y={y + d / 2 - 10}
                    textAnchor="middle"
                    fontSize={nameFontSize}
                    fontWeight={600}
                    fill="#0F172A"
                    stroke="#FFFFFF"
                    strokeWidth={haloW}
                    style={{ paintOrder: 'stroke' }}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    <tspan x={x + w / 2} dy="0">
                      {nameWords[0]}
                    </tspan>
                    <tspan x={x + w / 2} dy={nameFontSize + 1.2}>
                      {nameWords[1]}
                    </tspan>
                  </text>
                ) : (
                  <text
                    x={x + w / 2}
                    y={y + d / 2 - 4}
                    textAnchor="middle"
                    fontSize={nameFontSize}
                    fontWeight={600}
                    fill="#0F172A"
                    stroke="#FFFFFF"
                    strokeWidth={haloW}
                    style={{ paintOrder: 'stroke' }}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {room.name}
                  </text>
                )}
                <text
                  x={x + w / 2}
                  y={y + d / 2 + (shouldWrap ? 11.5 : 10)}
                  textAnchor="middle"
                  fontSize={dimFontSize}
                  fill="#475569"
                  stroke="#FFFFFF"
                  strokeWidth={isNarrow ? 2.8 : 3}
                  style={{ paintOrder: 'stroke' }}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {dimLabel}
                </text>
              </g>
            );
          })}
        </g>
      </g>
    </svg>

    {/* Zoom & Pan Floating Controls (2D Canvas) */}
    {!readonly && (
      <div
        className="absolute bottom-2.5 right-2.5 flex items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 p-0.5 shadow-sm"
        role="group"
        aria-label="Kontrol zoom denah 2D"
      >
        <button
          type="button"
          onClick={() => handleZoomBy(-0.2)}
          aria-label="Zoom out denah 2D"
          title="Perkecil (Zoom Out)"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-700 hover:bg-slate-100"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <span className="min-w-[40px] text-center font-mono text-[10.5px] font-semibold text-slate-700 tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => handleZoomBy(0.2)}
          aria-label="Zoom in denah 2D"
          title="Perbesar (Zoom In)"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleResetZoom}
          aria-label="Reset zoom denah 2D"
          title="Reset tampilan (100%)"
          className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded border-l border-slate-200 pl-0.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    )}
  </div>
  );
}
