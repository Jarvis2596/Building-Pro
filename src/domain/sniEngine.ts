import { getSoilRecommendation } from './soilData';
import {
  FloorNumber,
  ProjectState,
  Room,
  StructuralColumn,
  StructuralSummary,
  ValidationIssue,
  WallSide,
} from './types';

export function isEnclosedRoom(room: Room): boolean {
  return room.kind !== 'terrace' && room.kind !== 'carport' && room.kind !== 'balcony';
}

export function isFloorActive(floor: FloorNumber, project: ProjectState): boolean {
  if (floor === 0) return project.hasBasement;
  return floor >= 1 && floor <= project.floors;
}

export function getFloorLabel(floor: FloorNumber): string {
  if (floor === 0) return 'Basement';
  return `Lt.${floor}`;
}

export function getFloorLongLabel(floor: FloorNumber): string {
  if (floor === 0) return 'Basement (-2.80 m)';
  return `Lantai ${floor}`;
}

export function snapValue(value: number, grid: number): number {
  if (grid <= 0) return value;
  return Math.round(value / grid) * grid;
}

/** Deduplicate corner coordinates within tolerance (0.30m) */
function addUniquePoint(
  list: Array<{ x: number; y: number; kind: 'utama' | 'praktis'; floor: FloorNumber; isManual?: boolean }>,
  pt: { x: number; y: number; kind: 'utama' | 'praktis'; floor: FloorNumber; isManual?: boolean },
) {
  const existing = list.find(
    (p) => p.floor === pt.floor && Math.hypot(p.x - pt.x, p.y - pt.y) < 0.3,
  );
  if (existing) {
    if (pt.kind === 'utama') existing.kind = 'utama';
    return;
  }
  list.push(pt);
}

export function getRoomWallLength(room: Room, side: WallSide): number {
  return side === 'north' || side === 'south' ? room.width : room.depth;
}

export function getWallMidpoint(
  room: Room,
  side: WallSide,
): { x: number; y: number } {
  switch (side) {
    case 'north':
      return { x: room.x + room.width / 2, y: room.y };
    case 'south':
      return { x: room.x + room.width / 2, y: room.y + room.depth };
    case 'west':
      return { x: room.x, y: room.y + room.depth / 2 };
    case 'east':
      return { x: room.x + room.width, y: room.y + room.depth / 2 };
  }
}

export function computeWallPerimeterLength(rooms: Room[]): number {
  // Count shared interior edges once and exterior edges once using quantized segments
  const edgeLengths = new Map<string, number>();
  const q = (v: number) => Math.round(v * 20) / 20;

  for (const r of rooms) {
    if (!isEnclosedRoom(r)) continue;
    const x1 = q(r.x);
    const y1 = q(r.y);
    const x2 = q(r.x + r.width);
    const y2 = q(r.y + r.depth);

    const edges: Array<[string, number]> = [
      [`h:${y1}:${Math.min(x1, x2)}:${Math.max(x1, x2)}`, r.width],
      [`h:${y2}:${Math.min(x1, x2)}:${Math.max(x1, x2)}`, r.width],
      [`v:${x1}:${Math.min(y1, y2)}:${Math.max(y1, y2)}`, r.depth],
      [`v:${x2}:${Math.min(y1, y2)}:${Math.max(y1, y2)}`, r.depth],
    ];
    for (const [key, len] of edges) {
      if (!edgeLengths.has(key)) edgeLengths.set(key, len);
    }
  }

  let total = 0;
  for (const len of edgeLengths.values()) total += len;
  // Slightly discount partial overlaps between adjacent rooms of different widths
  return total * 0.92;
}

export function computeStructuralSummary(project: ProjectState): StructuralSummary {
  const soil = getSoilRecommendation(project.soilType);
  const isTwoFloor = project.floors >= 2;
  const isThreeFloor = project.floors === 3;
  const colPts: Array<{
    x: number;
    y: number;
    kind: 'utama' | 'praktis';
    floor: FloorNumber;
    isManual?: boolean;
  }> = [];

  let maxSpanM = 0;
  const activeRooms = project.rooms.filter((r) => isFloorActive(r.floor, project));

  for (const room of activeRooms) {
    // Allow basement garage/storage walls to carry structural columns too
    const isStructuralBox = isEnclosedRoom(room) || (room.floor === 0 && room.kind === 'carport');
    if (!isStructuralBox) continue;
    const corners: Array<[number, number]> = [
      [room.x, room.y],
      [room.x + room.width, room.y],
      [room.x, room.y + room.depth],
      [room.x + room.width, room.y + room.depth],
    ];
    for (const [cx, cy] of corners) {
      addUniquePoint(colPts, { x: cx, y: cy, kind: 'utama', floor: room.floor });
    }

    maxSpanM = Math.max(maxSpanM, room.width, room.depth);

    // Auto-place intermediate practical column if edge > 3.5m
    const autoMidThreshold = 3.55;
    if (room.width > autoMidThreshold) {
      const mx = room.x + room.width / 2;
      addUniquePoint(colPts, { x: mx, y: room.y, kind: 'praktis', floor: room.floor });
      addUniquePoint(colPts, {
        x: mx,
        y: room.y + room.depth,
        kind: 'praktis',
        floor: room.floor,
      });
    }
    if (room.depth > autoMidThreshold) {
      const my = room.y + room.depth / 2;
      addUniquePoint(colPts, { x: room.x, y: my, kind: 'praktis', floor: room.floor });
      addUniquePoint(colPts, {
        x: room.x + room.width,
        y: my,
        kind: 'praktis',
        floor: room.floor,
      });
    }
  }

  for (const mc of project.manualColumns) {
    if (!isFloorActive(mc.floor, project)) continue;
    addUniquePoint(colPts, {
      x: mc.x,
      y: mc.y,
      kind: mc.kind,
      floor: mc.floor,
      isManual: true,
    });
  }

  const mainW = isThreeFloor ? 25 : isTwoFloor ? 20 : 15;
  const mainD = isThreeFloor ? 25 : isTwoFloor ? 20 : 20;
  const pracSize = isTwoFloor ? 15 : 11;

  const columns: StructuralColumn[] = colPts.map((p, idx) => ({
    id: `col-${p.floor}-${idx}`,
    floor: p.floor,
    x: Number(p.x.toFixed(2)),
    y: Number(p.y.toFixed(2)),
    kind: p.kind,
    widthCm: p.kind === 'utama' ? mainW : pracSize,
    depthCm: p.kind === 'utama' ? mainD : pracSize,
    isManual: p.isManual,
  }));

  const mainColsF1 = columns.filter((c) => c.floor === 1 && c.kind === 'utama');
  const mainColsBsm = columns.filter((c) => c.floor === 0 && c.kind === 'utama');
  const footingSource = mainColsF1.length > 0 ? mainColsF1 : mainColsBsm;

  const enclosedRooms = activeRooms.filter((r) => isEnclosedRoom(r));
  const basementRooms = project.hasBasement ? activeRooms.filter((r) => r.floor === 0) : [];
  const allF1 = activeRooms.filter((r) => r.floor === 1);

  const upperEnclosedArea = enclosedRooms
    .filter((r) => r.floor >= 1)
    .reduce((acc, r) => acc + r.width * r.depth, 0);
  const basementAreaM2 = basementRooms.reduce((acc, r) => acc + r.width * r.depth, 0);

  // Approximate building footprint bounding coverage on lot
  const footprintArea = Math.min(
    project.lotWidth * project.lotDepth,
    allF1
      .filter((r) => r.kind !== 'carport')
      .reduce((acc, r) => acc + r.width * r.depth, 0),
  );
  const lotArea = Math.max(1, project.lotWidth * project.lotDepth);

  // Wall area minus openings across active above-ground floors (basement wall is RC retaining wall)
  const totalOpeningsArea = project.openings.reduce((sum, op) => {
    const room = activeRooms.find((r) => r.id === op.roomId);
    if (!room || room.floor === 0) return sum;
    return sum + op.width * op.height;
  }, 0);

  let grossWallUpper = 0;
  for (const fl of [1, 2, 3] as FloorNumber[]) {
    if (!isFloorActive(fl, project)) continue;
    const flRooms = enclosedRooms.filter((r) => r.floor === fl);
    grossWallUpper += computeWallPerimeterLength(flRooms) * project.params.wallHeight;
  }
  // Add basement interior partition wall allowance (excluding perimeter RC retaining wall)
  const basementPartitionArea = project.hasBasement
    ? computeWallPerimeterLength(basementRooms.filter((r) => isEnclosedRoom(r))) * 2.7 * 0.35
    : 0;
  const totalWallAreaM2 = Math.max(10, grossWallUpper + basementPartitionArea - totalOpeningsArea);

  const heavyBeam = maxSpanM > 4.0 || isTwoFloor;
  const foundationSpec = isThreeFloor
    ? soil.foundation3F
    : isTwoFloor
      ? soil.foundation2F
      : soil.foundation1F;

  return {
    columns,
    mainColumnCount: columns.filter((c) => c.kind === 'utama').length,
    practicalColumnCount: columns.filter((c) => c.kind === 'praktis').length,
    mainColumnSize: `${mainW}×${mainD} cm`,
    practicalColumnSize: `${pracSize}×${pracSize} cm`,
    sloofSize: isThreeFloor ? '25×35 cm' : isTwoFloor ? '20×30 cm' : '15×20 cm',
    beamSize: isThreeFloor ? '20×45 cm' : heavyBeam ? '20×40 cm' : '15×25 cm',
    ringBalkSize: isTwoFloor ? '15×20 cm' : '15×15 cm',
    slabThicknessCm: isThreeFloor ? 13 : isTwoFloor ? 12 : project.hasBasement ? 12 : 0,
    maxSpanM: Number(maxSpanM.toFixed(2)),
    footingPoints: footingSource.map((c) => ({ x: c.x, y: c.y })),
    foundationSpec,
    totalWallAreaM2: Number(totalWallAreaM2.toFixed(1)),
    enclosedFloorAreaM2: Number((upperEnclosedArea + basementAreaM2).toFixed(1)),
    buildingFootprintM2: Number(footprintArea.toFixed(1)),
    kdbPercent: Math.round((footprintArea / lotArea) * 100),
    basementAreaM2: Number(basementAreaM2.toFixed(1)),
  };
}

export function validateProjectSNI(project: ProjectState): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const activeRooms = project.rooms.filter((r) => isFloorActive(r.floor, project));
  const summary = computeStructuralSummary(project);

  // 1. Check lot boundaries
  let overflowCount = 0;
  for (const r of activeRooms) {
    if (
      r.x < -0.01 ||
      r.y < -0.01 ||
      r.x + r.width > project.lotWidth + 0.01 ||
      r.y + r.depth > project.lotDepth + 0.01
    ) {
      overflowCount++;
    }
  }
  if (overflowCount > 0) {
    issues.push({
      id: 'lot-overflow',
      severity: 'error',
      category: 'lahan',
      title: `${overflowCount} ruang melewati batas tapak lahan`,
      message: `Sesuaikan ukuran atau geser ruang agar berada di dalam kavling ${project.lotWidth}×${project.lotDepth} m.`,
      sniRef: 'Regulasi Garis Sempadan & Batas Kavling',
      fixAction: { type: 'clamp_lot' },
      fixLabel: 'Rapikan ke Dalam Lahan',
    });
  } else {
    issues.push({
      id: 'lot-ok',
      severity: 'pass',
      category: 'lahan',
      title: 'Batas tapak lahan aman',
      message: `Seluruh massa bangunan berada di dalam lahan ${project.lotWidth}×${project.lotDepth} m (KDB ${summary.kdbPercent}%).`,
      sniRef: 'Tata Ruang Lahan',
    });
  }

  // 2. Check KDB > 75%
  if (summary.kdbPercent > 75) {
    issues.push({
      id: 'kdb-high',
      severity: 'warning',
      category: 'lahan',
      title: `KDB tinggi (${summary.kdbPercent}%)`,
      message:
        'Koefisien Dasar Bangunan melebihi 75%. Disarankan menyisakan area resapan air hujan dan pencahayaan alami di sisi belakang atau samping.',
      sniRef: 'Prinsip Drainase & Tata Bangunan',
    });
  }

  // 3. Structural span check (> 4.0m beam warning, > 3.5m practical column check)
  for (const r of activeRooms) {
    if (!isEnclosedRoom(r)) continue;
    const span = Math.max(r.width, r.depth);
    const hasLongWidth = r.width >= r.depth;
    const wallSide: WallSide = hasLongWidth ? 'north' : 'west';
    const mid = getWallMidpoint(r, wallSide);

    const hasManualSupport = project.manualColumns.some(
      (c) => c.floor === r.floor && Math.hypot(c.x - mid.x, c.y - mid.y) < 0.8,
    );

    if (span > 4.0) {
      issues.push({
        id: `span-${r.id}`,
        severity: 'warning',
        category: 'struktur',
        title: `Bentang balok ${r.name} (${getFloorLabel(r.floor)}) mencapai ${span.toFixed(1)} m`,
        message: `Peringatan SNI: Bentang balok antar kolom pada ${r.name} mencapai ${span.toFixed(1)} meter (> 4,0 m). Disarankan penambahan kolom praktis di tengah atau memperbesar dimensi balok menjadi minimal ${summary.beamSize}.`,
        sniRef: 'SNI 2847:2019',
        roomId: r.id,
        fixAction: hasManualSupport
          ? undefined
          : {
              type: 'add_practical_column',
              x: Number(mid.x.toFixed(2)),
              y: Number(mid.y.toFixed(2)),
              floor: r.floor,
            },
        fixLabel: hasManualSupport ? undefined : 'Tambah Kolom Praktis',
      });
    }

    // Wall panel > 12 m² rule
    const wallArea = span * project.params.wallHeight;
    if (wallArea > 12 && span <= 4.0 && span > 3.5 && r.floor >= 1) {
      issues.push({
        id: `wall-area-${r.id}`,
        severity: 'info',
        category: 'struktur',
        title: `Bidang dinding ${r.name} luas (${wallArea.toFixed(1)} m²)`,
        message: `Luas bidang dinding melebihi batas praktis 12 m². Sistem telah menempatkan kolom praktis tambahan otomatis pada as bentang ${span.toFixed(1)} m.`,
        sniRef: 'SNI 2847 & SNI 1726:2019',
        roomId: r.id,
      });
    }
  }

  // 4. Natural ventilation & lighting ratio (>= 10% floor area for habitable above-ground rooms)
  for (const r of activeRooms) {
    if (r.floor === 0) continue;
    if (r.kind !== 'bedroom' && r.kind !== 'living' && r.kind !== 'kitchen') continue;
    const floorArea = r.width * r.depth;
    const winArea = project.openings
      .filter((op) => op.roomId === r.id && op.type === 'window')
      .reduce((sum, op) => sum + op.width * op.height, 0);
    const ratio = floorArea > 0 ? (winArea / floorArea) * 100 : 0;

    if (ratio < 10) {
      const targetWall: WallSide = r.x <= 0.2 ? 'west' : r.y <= 3.0 ? 'north' : 'south';
      issues.push({
        id: `vent-${r.id}`,
        severity: 'warning',
        category: 'pencahayaan',
        title: `Bukaan jendela ${r.name} (${ratio.toFixed(1)}%) < 10%`,
        message: `Rasio bukaan ventilasi dan pencahayaan alami pada ${r.name} (${winArea.toFixed(2)} m²) di bawah 10% dari luas lantai (${floorArea.toFixed(1)} m²).`,
        sniRef: 'SNI 03-6572 Pencahayaan & Penghawaan',
        roomId: r.id,
        fixAction: { type: 'add_window', roomId: r.id, wall: targetWall },
        fixLabel: 'Tambah Jendela Standar',
      });
    }
  }

  // 5. Basement retaining wall & waterproofing check
  if (project.hasBasement) {
    issues.push({
      id: 'basement-rw',
      severity: 'info',
      category: 'struktur',
      title: 'Dinding penahan tanah (Retaining Wall) Basement aktif',
      message: `Elevasi basement -2,80 m memerlukan dinding beton bertulang K-300 tebal min. 20 cm, waterproofing integral + membran bakar, sump pit pompa air tanah, serta ventilasi exhaust mekanis.`,
      sniRef: 'SNI 8460:2017 & SNI 2847:2019',
    });
  }

  // 6. 3-floor mandatory soil test reminder
  if (project.floors === 3) {
    issues.push({
      id: 'three-floor-spt',
      severity: 'warning',
      category: 'struktur',
      title: 'Bangunan 3 lantai wajib verifikasi Sondir / SPT',
      message: `Untuk rumah tinggal 3 lantai, beban aksial kolom meningkat signifikan. Wajib melakukan pengujian tanah (CPT/SPT) dan perhitungan analisis gempa 3D sebelum pelaksanaan pengecoran.`,
      sniRef: 'SNI 1726:2019 & SNI 8460:2017',
    });
  }

  // 7. Soil specific alert
  if (project.soilType === 'lunak' || project.soilType === 'urugan') {
    issues.push({
      id: 'soil-alert',
      severity: 'warning',
      category: 'struktur',
      title:
        project.soilType === 'lunak'
          ? 'Tanah lunak membutuhkan pondasi dalam / perbaikan tanah'
          : 'Tanah urugan baru tidak boleh langsung menumpu pondasi',
      message: getSoilRecommendation(project.soilType).sniNote,
      sniRef: 'SNI 8460 & SNI 2847',
    });
  }

  // 8. Ceiling height check
  if (project.params.wallHeight < 2.8) {
    issues.push({
      id: 'ceiling-low',
      severity: 'warning',
      category: 'ruang',
      title: `Tinggi plafon rendah (${project.params.wallHeight.toFixed(1)} m)`,
      message: 'Kenyamanan termal iklim tropis Indonesia menyarankan tinggi plafon minimal 2,8–3,2 meter.',
      sniRef: 'Standar Ergonomi Rumah Tropis',
    });
  }

  // Always show a structural summary pass if no structural errors
  if (!issues.some((i) => i.severity === 'error' && i.category === 'struktur')) {
    issues.push({
      id: 'sni-rebar-pass',
      severity: 'pass',
      category: 'struktur',
      title: 'Konfigurasi pembesian dasar terkunci',
      message: `Kolom utama ${summary.mainColumnSize}, kolom praktis ${summary.practicalColumnSize}, sloof ${summary.sloofSize}, balok ${summary.beamSize}, dan ring balk ${summary.ringBalkSize} mengacu prinsip beton bertulang SNI 2847.`,
      sniRef: 'SNI 2847:2019',
    });
  }

  return issues;
}
