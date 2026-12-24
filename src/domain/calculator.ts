import {
  getFloorMaterial,
  getFrameMaterial,
  getRegionIndex,
  getRoofCover,
  getRoofStructure,
  getWallMaterial,
} from './materials';
import { getSoilRecommendation } from './soilData';
import { computeStructuralSummary, isEnclosedRoom, isFloorActive } from './sniEngine';
import {
  BoqItem,
  DivisionSummary,
  MaterialSummaryItem,
  ProjectState,
  RabResult,
  RebarBendItem,
  RebarShapeType,
  ShoppingItem,
} from './types';

export const WORK_DIVISIONS: Array<{
  division: number;
  name: string;
  weekStart: number;
  weekEnd: number;
  tasks: string[];
}> = [
  {
    division: 1,
    name: 'Pekerjaan Persiapan',
    weekStart: 1,
    weekEnd: 2,
    tasks: [
      'Pembersihan area lahan dari vegetasi, bebatuan, dan puing.',
      'Pengukuran dan pemasangan patok serta papan duga (bouwplank) siku 90°.',
      'Pembuatan bedeng/gudang semen kedap air, pagar pengaman proyek, dan mobilisasi alat.',
    ],
  },
  {
    division: 2,
    name: 'Pekerjaan Tanah, Pondasi & Basement',
    weekStart: 2,
    weekEnd: 5,
    tasks: [
      'Penggalian jalur pondasi batu kali / titik footplat (serta galian basement -2,80 m jika aktif).',
      'Penghamparan pasir urug bawah pondasi setebal 5–10 cm dan pemadatan.',
      'Pemasangan batu kosong tanpa adukan (aanstamping) sebagai drainase.',
      'Pemasangan pondasi sesuai rekomendasi tanah (Batu Kali / Footplat / Mini Pile / Bore Pile).',
      'Pengecoran retaining wall beton K-300 & waterproofing (khusus basement) serta urugan kembali.',
    ],
  },
  {
    division: 3,
    name: 'Pekerjaan Struktur Bawah (Sub-Structure)',
    weekStart: 4,
    weekEnd: 6,
    tasks: [
      'Perakitan tulangan sloof beton bertulang (D10/D12/D13, sengkang Ø8-150 mm) sesuai jadwal BBS.',
      'Pemasangan bekisting sloof kayu atau papan multiplex kedap air.',
      'Pengecoran sloof beton mutu K-225/K-250 dan perawatan (curing).',
    ],
  },
  {
    division: 4,
    name: 'Pekerjaan Struktur Atas (Super-Structure)',
    weekStart: 5,
    weekEnd: 10,
    tasks: [
      'Perakitan & pengecoran kolom struktur utama dan kolom praktis pengikat dinding.',
      'Pekerjaan balok lantai, pelat beton 12–13 cm & tangga beton (untuk 2–3 lantai).',
      'Pengecoran ring balk penutup atas sebagai tumpuan rangka atap.',
    ],
  },
  {
    division: 5,
    name: 'Pekerjaan Dinding & Kusen',
    weekStart: 9,
    weekEnd: 13,
    tasks: [
      'Pemasangan pasangan dinding (bata ringan / bata merah / batako) rapi dan lot.',
      'Pekerjaan plesteran ketebalan 1,5 cm pada kedua sisi dinding & balok latei bukaan.',
      'Pelapisan acian semen instan pada seluruh permukaan plesteran.',
      'Pemasangan kusen pintu dan jendela presisi.',
    ],
  },
  {
    division: 6,
    name: 'Pekerjaan Atap & Plafon',
    weekStart: 12,
    weekEnd: 15,
    tasks: [
      'Perakitan kuda-kuda dan reng (baja ringan C75 / kayu kelas II) berstandar SNI.',
      'Pemasangan lisplang GRC/kayu serta talang air horizontal/vertikal.',
      'Pemasangan penutup atap, nok, jurai, dan insulasi peredam panas.',
      'Pemasangan rangka plafon hollow galvanis & lembaran gipsum/PVC ruang basah.',
    ],
  },
  {
    division: 7,
    name: 'Pekerjaan Mekanikal, Elektrikal, & Plumbing (MEP)',
    weekStart: 13,
    weekEnd: 16,
    tasks: [
      'Pemasangan jalur pipa air bersih PVC/PPR tipe AW dari tandon/pompa.',
      'Instalasi pipa air kotor, buangan padat ke bio septic tank & bak control.',
      'Penarikan kabel NYM dalam conduit, titik saklar, stop kontak, lampu, panel MCB & grounding.',
    ],
  },
  {
    division: 8,
    name: 'Pekerjaan Finishing Arsitektural',
    weekStart: 15,
    weekEnd: 19,
    tasks: [
      'Pemasangan keramik/granite tile lantai, plin dinding & dinding kamar mandi anti-selip.',
      'Pengecoran meja dapur beton lengkap dengan sink cuci piring.',
      'Pengecatan dinding interior (acrylic) & eksterior (weather-shield).',
      'Pemasangan daun pintu, jendela kaca, engsel, handle kunci, & sanitair.',
    ],
  },
  {
    division: 9,
    name: 'Pekerjaan Eksterior & Serah Terima',
    weekStart: 18,
    weekEnd: 20,
    tasks: [
      'Pengecoran rabat beton / pemasangan paving block area carport dan teras.',
      'Pemasangan pagar depan, pintu gerbang, dan saluran drainase U-ditch ke parit.',
      'Pembersihan puing terukur per m², uji fungsi MEP per titik, dan dokumen as-built.',
    ],
  },
];

/** Nominal steel weight (kg/m) per SNI 2052: 0.006165 * d^2 */
function steelUnitWeightKgM(diameterMm: number): number {
  return Number((0.006165 * diameterMm * diameterMm).toFixed(3));
}

function makeBbsRow(
  id: string,
  markCode: string,
  element: string,
  steelGrade: 'BJTS 420B (Ulir)' | 'BJTP 280 (Polos)',
  diameterMm: number,
  shape: RebarShapeType,
  dimA: number,
  dimB: number,
  hookCm: number,
  cutLengthCm: number,
  count: number,
): RebarBendItem {
  const unitWeightKgM = steelUnitWeightKgM(diameterMm);
  const totalLengthM = Number(((cutLengthCm / 100) * count).toFixed(1));
  const totalWeightKg = Number((totalLengthM * unitWeightKgM).toFixed(1));
  const rawBars = totalLengthM / 12;
  const bars12m = Math.max(1, Math.ceil(rawBars * 1.05));
  const boughtLen = bars12m * 12;
  const wastePct = boughtLen > 0 ? Number((((boughtLen - totalLengthM) / boughtLen) * 100).toFixed(1)) : 0;

  return {
    id,
    markCode,
    element,
    steelGrade,
    diameterMm,
    shape,
    dimA,
    dimB,
    hookCm,
    cutLengthCm,
    count,
    totalLengthM,
    unitWeightKgM,
    totalWeightKg,
    bars12m,
    wastePct,
  };
}

export function calculateRab(project: ProjectState): RabResult {
  const region = getRegionIndex(project.regionId);
  const idx = region.multiplier;
  const soil = getSoilRecommendation(project.soilType);
  const struct = computeStructuralSummary(project);

  const wallMat = getWallMaterial(project.materials.wall);
  const frameMat = getFrameMaterial(project.materials.frame);
  const roofStruct = getRoofStructure(project.materials.roofStructure);
  const roofCover = getRoofCover(project.materials.roofCover);
  const floorMat = getFloorMaterial(project.materials.floor);

  const activeRooms = project.rooms.filter((r) => isFloorActive(r.floor, project));
  const f1Rooms = activeRooms.filter((r) => r.floor === 1);
  const enclosedArea = Math.max(12, struct.enclosedFloorAreaM2);
  const footprintArea = Math.max(12, struct.buildingFootprintM2);
  const upperEnclosedArea = Math.max(12, enclosedArea - struct.basementAreaM2);
  const exteriorArea = Math.max(
    8,
    f1Rooms
      .filter((r) => r.kind === 'terrace' || r.kind === 'carport')
      .reduce((sum, r) => sum + r.width * r.depth, 0),
  );
  const lotArea = Number((project.lotWidth * project.lotDepth).toFixed(1));
  const lotPerimeter = Number((2 * (project.lotWidth + project.lotDepth)).toFixed(1));

  const isMultiFloor = project.floors >= 2;
  const isThreeFloor = project.floors === 3;
  const floorCountFactor = project.floors === 3 ? 1.55 : project.floors === 2 ? 1.3 : 1.0;

  // Roof sloped area from footprint + overhang + pitch cosine
  const pitchRad = (project.params.roofPitchDeg * Math.PI) / 180;
  const projRoofWidth = Math.sqrt(footprintArea) + project.params.overhang * 2;
  const roofSlopeArea = Number(((projRoofWidth * projRoofWidth) / Math.max(0.55, Math.cos(pitchRad))).toFixed(1));
  const ridgeLengthM = Number((projRoofWidth * 1.45).toFixed(1));
  const fasciaLengthM = Number((projRoofWidth * 4).toFixed(1));

  // Foundation, excavation & basement calculations
  const foundationLengthM = Number((Math.sqrt(footprintArea) * 5.2).toFixed(1));
  const excavationVol = Number(
    (foundationLengthM * 0.75 * (soil.depthMinCm / 100) * floorCountFactor).toFixed(1),
  );
  const sandBeddingVol = Number((foundationLengthM * 0.75 * 0.1).toFixed(1));
  const aanstampingVol = Number((foundationLengthM * 0.7 * 0.2).toFixed(1));
  const foundationVol = Number(
    (foundationLengthM * 0.42 * floorCountFactor * soil.foundationCostFactor).toFixed(1),
  );
  const backfillVol = Number((excavationVol * 0.42).toFixed(1));

  // Basement geometry (-2.80 m)
  const basementDepthM = 2.8;
  const basementArea = struct.basementAreaM2;
  const basementPerim = project.hasBasement
    ? Number((Math.sqrt(Math.max(4, basementArea)) * 4.2).toFixed(1))
    : 0;
  const basementExcVol = project.hasBasement
    ? Number(((basementArea * 1.15) * basementDepthM).toFixed(1))
    : 0;
  const retainingWallVol = project.hasBasement
    ? Number((basementPerim * basementDepthM * 0.22).toFixed(1))
    : 0;
  const basementWaterproofM2 = project.hasBasement
    ? Number((basementPerim * basementDepthM + basementArea).toFixed(1))
    : 0;

  // Sub & Super structure concrete volumes
  const sloofAreaSection = isThreeFloor ? 0.25 * 0.35 : isMultiFloor ? 0.2 * 0.3 : 0.15 * 0.2;
  const sloofVol = Number((foundationLengthM * sloofAreaSection).toFixed(2));
  const sloofFormworkM2 = Number((foundationLengthM * (isThreeFloor ? 0.7 : isMultiFloor ? 0.6 : 0.4)).toFixed(1));

  const mainCols = struct.columns.filter((c) => c.kind === 'utama');
  const pracCols = struct.columns.filter((c) => c.kind === 'praktis');
  const colHeight = project.params.wallHeight;
  const columnVol = Number(
    struct.columns
      .reduce((sum, c) => sum + (c.widthCm / 100) * (c.depthCm / 100) * colHeight, 0)
      .toFixed(2),
  );
  const columnFormworkM2 = Number(
    struct.columns
      .reduce((sum, c) => sum + (2 * (c.widthCm + c.depthCm) / 100) * colHeight, 0)
      .toFixed(1),
  );

  const upperSlabArea = activeRooms
    .filter((r) => r.floor >= 2 && isEnclosedRoom(r))
    .reduce((s, r) => s + r.width * r.depth, 0);
  const slabThickM = isThreeFloor ? 0.13 : isMultiFloor ? 0.12 : project.hasBasement ? 0.12 : 0;
  const bsmSlabArea = project.hasBasement ? basementArea : 0;
  const totalSlabArea = Number((upperSlabArea + bsmSlabArea).toFixed(1));
  const beamLengthM = Number((foundationLengthM * project.floors * 0.85).toFixed(1));
  const beamSection = isThreeFloor ? 0.2 * 0.45 : isMultiFloor ? 0.2 * 0.4 : 0.15 * 0.25;
  const stairFlights = Math.max(0, project.floors - 1) + (project.hasBasement ? 1 : 0);
  const stairConcreteVol = stairFlights * 1.45;
  const slabAndBeamVol = Number(
    (totalSlabArea * slabThickM + beamLengthM * beamSection + stairConcreteVol).toFixed(2),
  );
  const slabAndBeamFormworkM2 = Number(
    (upperSlabArea * 1.05 + beamLengthM * 0.8 + stairFlights * 9.5).toFixed(1),
  );
  const totalConcreteVol = sloofVol + columnVol + slabAndBeamVol + retainingWallVol;

  // === Cut & Bend Schedule (Bar Bending Schedule / BBS) ===
  const mainDia = isThreeFloor ? 13 : isMultiFloor ? 12 : 10;
  const mainBarsPerCol = isThreeFloor ? 6 : 4;
  const mainColCount = Math.max(4, mainCols.length);
  const pracColCount = Math.max(2, pracCols.length);
  const colLapCm = mainDia * 4;
  const k1CutCm = Math.round(colHeight * 100 + colLapCm + 15);
  const k1StirrupA = isThreeFloor ? 20 : isMultiFloor ? 15 : 12;
  const k1StirrupB = isThreeFloor ? 20 : 15;
  const k1StirrupCount = Math.ceil((colHeight * 100) / 14) * mainColCount;
  const kpCutCm = Math.round(colHeight * 100 + 35);
  const kpStirrupCount = Math.ceil((colHeight * 100) / 15) * pracColCount;

  const sloofBars = isThreeFloor ? 6 : 4;
  const sloofSegments = Math.max(1, Math.ceil(foundationLengthM / 3.8));
  const sloofCutCm = Math.round((foundationLengthM / sloofSegments) * 100 + 60);
  const sloofStirrupCount = Math.ceil((foundationLengthM * 100) / 15);
  const s1StirrupA = isThreeFloor ? 20 : isMultiFloor ? 15 : 10;
  const s1StirrupB = isThreeFloor ? 30 : isMultiFloor ? 25 : 15;

  const footingCount = Math.max(4, struct.footingPoints.length);
  const footDimCm = isThreeFloor ? 120 : isMultiFloor ? 100 : 80;
  const rbSegments = Math.max(1, Math.ceil(foundationLengthM / 3.6));

  const rebarSchedule: RebarBendItem[] = [
    makeBbsRow(
      'bbs-k1u',
      'K1-U',
      `Kolom Utama (${mainColCount} ttk) — Tul. Pokok`,
      'BJTS 420B (Ulir)',
      mainDia,
      'straight_90',
      Math.round(colHeight * 100),
      0,
      colLapCm + 15,
      k1CutCm,
      mainColCount * mainBarsPerCol,
    ),
    makeBbsRow(
      'bbs-k1s',
      'K1-S',
      `Kolom Utama — Sengkang Gempa @140 mm`,
      'BJTP 280 (Polos)',
      8,
      'stirrup_135',
      k1StirrupA,
      k1StirrupB,
      16,
      (k1StirrupA + k1StirrupB) * 2 + 16,
      k1StirrupCount,
    ),
    makeBbsRow(
      'bbs-kpu',
      'KP-U',
      `Kolom Praktis (${pracColCount} ttk) — Tul. Pokok`,
      'BJTP 280 (Polos)',
      8,
      'l_dowel',
      Math.round(colHeight * 100),
      20,
      15,
      kpCutCm,
      pracColCount * 4,
    ),
    makeBbsRow(
      'bbs-kps',
      'KP-S',
      `Kolom Praktis — Sengkang @150 mm`,
      'BJTP 280 (Polos)',
      6,
      'stirrup_135',
      9,
      9,
      12,
      48,
      kpStirrupCount,
    ),
    makeBbsRow(
      'bbs-s1u',
      'S1-U',
      `Sloof (${struct.sloofSize}) — Tul. Memanjang`,
      'BJTS 420B (Ulir)',
      mainDia,
      'straight_90',
      Math.round((foundationLengthM / sloofSegments) * 100),
      0,
      60,
      sloofCutCm,
      sloofSegments * sloofBars,
    ),
    makeBbsRow(
      'bbs-s1s',
      'S1-S',
      `Sloof (${struct.sloofSize}) — Sengkang @150 mm`,
      'BJTP 280 (Polos)',
      8,
      'stirrup_135',
      s1StirrupA,
      s1StirrupB,
      16,
      (s1StirrupA + s1StirrupB) * 2 + 16,
      sloofStirrupCount,
    ),
    makeBbsRow(
      'bbs-rbu',
      'RB-U',
      `Ring Balk (${struct.ringBalkSize}) — Tul. Pokok`,
      'BJTS 420B (Ulir)',
      10,
      'straight_90',
      Math.round((foundationLengthM / rbSegments) * 100),
      0,
      40,
      Math.round((foundationLengthM / rbSegments) * 100) + 40,
      rbSegments * 4,
    ),
    makeBbsRow(
      'bbs-fp',
      'FP-1',
      `Pondasi Tapak (${footingCount} ttk) — Anyaman U`,
      'BJTS 420B (Ulir)',
      isThreeFloor ? 13 : 12,
      'u_footing',
      footDimCm - 10,
      25,
      10,
      footDimCm - 10 + 50,
      footingCount * 14,
    ),
  ];

  if (isMultiFloor) {
    const b1Bars = isThreeFloor ? 6 : 5;
    const b1Seg = Math.max(2, Math.ceil((beamLengthM * 0.65) / 4.0));
    rebarSchedule.push(
      makeBbsRow(
        'bbs-b1u',
        'B1-U',
        `Balok Lantai (${struct.beamSize}) — Tul. Utama`,
        'BJTS 420B (Ulir)',
        isThreeFloor ? 13 : 12,
        'straight_90',
        400,
        0,
        55,
        455,
        b1Seg * b1Bars,
      ),
      makeBbsRow(
        'bbs-b1s',
        'B1-S',
        `Balok Lantai — Sengkang @150 mm`,
        'BJTP 280 (Polos)',
        8,
        'stirrup_135',
        15,
        isThreeFloor ? 40 : 35,
        16,
        (15 + (isThreeFloor ? 40 : 35)) * 2 + 16,
        Math.ceil((beamLengthM * 0.65 * 100) / 15),
      ),
    );
  }

  if (totalSlabArea > 0) {
    const meshCount = Math.ceil(totalSlabArea * 2.4);
    rebarSchedule.push(
      makeBbsRow(
        'bbs-plt',
        'PLT-1',
        `Pelat Lantai (${struct.slabThicknessCm} cm) — 2 Lapis @150`,
        'BJTS 420B (Ulir)',
        10,
        'slab_mesh',
        360,
        0,
        30,
        390,
        meshCount,
      ),
    );
  }

  if (project.hasBasement) {
    rebarSchedule.push(
      makeBbsRow(
        'bbs-dwb',
        'DW-B',
        `Retaining Wall Basement (K-300) — Vertikal @150`,
        'BJTS 420B (Ulir)',
        13,
        'l_dowel',
        290,
        45,
        15,
        350,
        Math.ceil((basementPerim / 0.15) * 2),
      ),
    );
  }

  const totalRebarKg = Number(
    rebarSchedule.reduce((sum, r) => sum + r.totalWeightKg, 0).toFixed(1),
  );
  const totalRebarBars12m = rebarSchedule.reduce((sum, r) => sum + r.bars12m, 0);

  const sloofRebarKg = Number(
    rebarSchedule
      .filter((r) => r.markCode.startsWith('S1'))
      .reduce((s, r) => s + r.totalWeightKg, 0)
      .toFixed(1),
  );
  const colRebarKg = Number(
    rebarSchedule
      .filter((r) => r.markCode.startsWith('K1') || r.markCode.startsWith('KP'))
      .reduce((s, r) => s + r.totalWeightKg, 0)
      .toFixed(1),
  );
  const upperRebarKg = Number(
    Math.max(40, totalRebarKg - sloofRebarKg - colRebarKg).toFixed(1),
  );

  // Openings & MEP quantities
  const doorCount = Math.max(2, project.openings.filter((o) => o.type === 'door' || o.type === 'double_door').length);
  const windowCount = Math.max(2, project.openings.filter((o) => o.type === 'window').length);
  const totalOpeningUnits = doorCount + windowCount;
  const lintelLengthM = Number(
    project.openings.reduce((s, o) => s + o.width + 0.5, 0).toFixed(1),
  );
  const bathCount = Math.max(1, activeRooms.filter((r) => r.kind === 'bathroom').length);
  const kitchenRooms = Math.max(1, activeRooms.filter((r) => r.kind === 'kitchen').length);
  const kitchenLenM = Number((kitchenRooms * 2.4).toFixed(1));
  const cleanPipeM = Number((bathCount * 16 + kitchenRooms * 10 + project.floors * 8).toFixed(1));
  const wastePipeM = Number((bathCount * 18 + kitchenRooms * 8 + project.floors * 9).toFixed(1));
  const electricPoints = Math.round(enclosedArea * 0.36) + 6;
  const bathWallTileM2 = Number((bathCount * 14.5).toFixed(1));
  const skirtingLengthM = Number((foundationLengthM * project.floors * 0.95).toFixed(1));
  const fenceLengthM = Number((project.lotWidth + 1.2).toFixed(1));
  const drainageLengthM = Number((project.lotWidth + 4.0).toFixed(1));

  const roundPrice = (p: number) => Math.round((p * idx) / 1000) * 1000;

  // === 100% MEASURED BoQ — ZERO LUMP SUM ('ls') ITEMS ===
  const rawItems: Array<Omit<BoqItem, 'subtotal' | 'divisionName'>> = [
    // Div 1 — Persiapan (NO LS)
    {
      id: 'd1-1',
      code: '1.1',
      division: 1,
      description: 'Pembersihan lahan dari vegetasi, akar & puing',
      unit: 'm²',
      volume: lotArea,
      unitPrice: roundPrice(24000),
      basisNote: 'Luas kavling',
    },
    {
      id: 'd1-2',
      code: '1.2',
      division: 1,
      description: 'Pengukuran & pemasangan papan duga (bouwplank) siku 90°',
      unit: "m'",
      volume: lotPerimeter,
      unitPrice: roundPrice(88000),
      basisNote: 'Keliling batas lahan',
    },
    {
      id: 'd1-3',
      code: '1.3',
      division: 1,
      description: 'Pembuatan bedeng/gudang semen kedap air & area kerja',
      unit: 'm²',
      volume: 12.0,
      unitPrice: roundPrice(325000),
      basisNote: 'Standar 3×4 m',
    },
    {
      id: 'd1-4',
      code: '1.4',
      division: 1,
      description: 'Mobilisasi & demobilisasi peralatan kerja tukang',
      unit: 'ttk',
      volume: project.hasBasement ? 3 : isThreeFloor ? 3 : 2,
      unitPrice: roundPrice(950000),
      basisNote: 'Trip angkutan alat',
    },
    // Div 2 — Tanah, Pondasi & Basement
    {
      id: 'd2-1',
      code: '2.1',
      division: 2,
      description: `Galian tanah jalur pondasi (dalam ${soil.depthMinCm}–${soil.depthMaxCm} cm)`,
      unit: 'm³',
      volume: excavationVol,
      unitPrice: roundPrice(115000),
      basisNote: soil.name,
    },
    {
      id: 'd2-2',
      code: '2.2',
      division: 2,
      description: 'Urugan pasir bawah pondasi tebal 10 cm + pemadatan',
      unit: 'm³',
      volume: sandBeddingVol,
      unitPrice: roundPrice(365000),
      basisNote: 'Pasir urug padat',
    },
    {
      id: 'd2-3',
      code: '2.3',
      division: 2,
      description: 'Pasangan batu kosong tanpa adukan (aanstamping) 20 cm',
      unit: 'm³',
      volume: aanstampingVol,
      unitPrice: roundPrice(645000),
      basisNote: 'Drainase bawah pondasi',
    },
    {
      id: 'd2-4',
      code: '2.4',
      division: 2,
      description: `Konstruksi pondasi (${project.floors} Lt: ${soil.foundationType3D.replace('_', ' ')})`,
      unit: 'm³',
      volume: foundationVol,
      unitPrice: roundPrice(1180000),
      basisNote: `Faktor tanah ${soil.foundationCostFactor.toFixed(2)}×`,
    },
    {
      id: 'd2-5',
      code: '2.5',
      division: 2,
      description: 'Urugan kembali sisa galian & pemadatan bawah lantai',
      unit: 'm³',
      volume: backfillVol,
      unitPrice: roundPrice(72000),
      basisNote: 'Pemadatan per 20 cm',
    },
    // Optional Basement lines
    ...(project.hasBasement
      ? [
          {
            id: 'd2-6',
            code: '2.6',
            division: 2,
            description: 'Galian tanah area Basement (-2,80 m) & buang tanah keluar',
            unit: 'm³',
            volume: basementExcVol,
            unitPrice: roundPrice(148000),
            basisNote: `Luas ${basementArea.toFixed(1)} m²`,
          },
          {
            id: 'd2-7',
            code: '2.7',
            division: 2,
            description: 'Dinding penahan tanah (Retaining Wall) beton K-300 t=22 cm',
            unit: 'm³',
            volume: retainingWallVol,
            unitPrice: roundPrice(2450000),
            basisNote: 'Beton kedap air + bekisting',
          },
          {
            id: 'd2-8',
            code: '2.8',
            division: 2,
            description: 'Waterproofing integral & membran bakar dinding/lantai basement',
            unit: 'm²',
            volume: basementWaterproofM2,
            unitPrice: roundPrice(165000),
            basisNote: 'Anti rembes air tanah',
          },
        ]
      : []),
    // Div 3 — Sub-Structure (Broken down)
    {
      id: 'd3-1',
      code: '3.1',
      division: 3,
      description: `Bekisting sloof multiplex 9 mm (${struct.sloofSize})`,
      unit: 'm²',
      volume: sloofFormworkM2,
      unitPrice: roundPrice(155000),
      basisNote: '2 sisi + kaso pengaku',
    },
    {
      id: 'd3-2',
      code: '3.2',
      division: 3,
      description: 'Pembesian sloof (tul. ulir + sengkang Ø8-150) sesuai BBS',
      unit: 'kg',
      volume: sloofRebarKg,
      unitPrice: roundPrice(18500),
      basisNote: 'Kode S1-U & S1-S',
    },
    {
      id: 'd3-3',
      code: '3.3',
      division: 3,
      description: `Pengecoran beton sloof K-225/K-250 (${struct.sloofSize}) + curing`,
      unit: 'm³',
      volume: sloofVol,
      unitPrice: roundPrice(1380000),
      basisNote: 'Ready-mix / site-mix SNI',
    },
    // Div 4 — Super-Structure (Broken down)
    {
      id: 'd4-1',
      code: '4.1',
      division: 4,
      description: `Bekisting kolom utama (${struct.mainColumnCount} ttk) & praktis (${struct.practicalColumnCount} ttk)`,
      unit: 'm²',
      volume: columnFormworkM2,
      unitPrice: roundPrice(175000),
      basisNote: `${struct.mainColumnSize} / ${struct.practicalColumnSize}`,
    },
    {
      id: 'd4-2',
      code: '4.2',
      division: 4,
      description: 'Pembesian kolom utama & praktis sesuai BBS',
      unit: 'kg',
      volume: colRebarKg,
      unitPrice: roundPrice(18500),
      basisNote: 'Kode K1 & KP',
    },
    {
      id: 'd4-3',
      code: '4.3',
      division: 4,
      description: 'Pengecoran beton kolom struktur K-250 + vibrator',
      unit: 'm³',
      volume: columnVol,
      unitPrice: roundPrice(1420000),
      basisNote: 'SNI 2847:2019',
    },
    {
      id: 'd4-4',
      code: '4.4',
      division: 4,
      description: `Bekisting balok (${struct.beamSize}), pelat & tangga beton`,
      unit: 'm²',
      volume: slabAndBeamFormworkM2,
      unitPrice: roundPrice(195000),
      basisNote: 'Termasuk perancah scaffolding',
    },
    {
      id: 'd4-5',
      code: '4.5',
      division: 4,
      description: 'Pembesian balok, pelat, ring balk, footplat & tangga sesuai BBS',
      unit: 'kg',
      volume: upperRebarKg,
      unitPrice: roundPrice(18500),
      basisNote: 'Kode B1, RB, FP, PLT, DW',
    },
    {
      id: 'd4-6',
      code: '4.6',
      division: 4,
      description:
        isMultiFloor
          ? `Pengecoran beton balok, pelat t=${struct.slabThicknessCm} cm, tangga & ring balk`
          : `Pengecoran beton ring balk (${struct.ringBalkSize}) & balok pengikat`,
      unit: 'm³',
      volume: slabAndBeamVol,
      unitPrice: roundPrice(1420000),
      basisNote: `Struktur ${project.floors} lantai`,
    },
    // Div 5 — Dinding & Kusen
    {
      id: 'd5-1',
      code: '5.1',
      division: 5,
      description: `Pasangan dinding ${wallMat.label}`,
      unit: 'm²',
      volume: struct.totalWallAreaM2,
      unitPrice: roundPrice(wallMat.unitPrice),
      basisNote: wallMat.spec,
    },
    {
      id: 'd5-2',
      code: '5.2',
      division: 5,
      description: 'Plesteran 1,5 cm & acian 2 sisi dinding',
      unit: 'm²',
      volume: Number((struct.totalWallAreaM2 * 2).toFixed(1)),
      unitPrice: roundPrice(92000),
      basisNote: '2 sisi dinding',
    },
    {
      id: 'd5-3',
      code: '5.3',
      division: 5,
      description: 'Balok latei beton bertulang 10×15 cm di atas bukaan',
      unit: "m'",
      volume: lintelLengthM,
      unitPrice: roundPrice(135000),
      basisNote: `${totalOpeningUnits} titik bukaan`,
    },
    {
      id: 'd5-4',
      code: '5.4',
      division: 5,
      description: `Kusen pintu & jendela (${frameMat.label})`,
      unit: 'unit',
      volume: totalOpeningUnits,
      unitPrice: roundPrice(frameMat.unitPrice),
      basisNote: `${doorCount} pintu · ${windowCount} jendela`,
    },
    // Div 6 — Atap & Plafon
    {
      id: 'd6-1',
      code: '6.1',
      division: 6,
      description: `Rangka atap ${roofStruct.label}`,
      unit: 'm²',
      volume: roofSlopeArea,
      unitPrice: roundPrice(roofStruct.unitPrice),
      basisNote: `Sudut ${project.params.roofPitchDeg}°`,
    },
    {
      id: 'd6-2',
      code: '6.2',
      division: 6,
      description: `Penutup atap ${roofCover.label}`,
      unit: 'm²',
      volume: roofSlopeArea,
      unitPrice: roundPrice(roofCover.unitPrice),
      basisNote: `Overstek ${project.params.overhang.toFixed(1)} m`,
    },
    {
      id: 'd6-3',
      code: '6.3',
      division: 6,
      description: 'Nok bubungan, jurai & flashing kedap air',
      unit: "m'",
      volume: ridgeLengthM,
      unitPrice: roundPrice(128000),
      basisNote: 'Panjang punggung & jurai',
    },
    {
      id: 'd6-4',
      code: '6.4',
      division: 6,
      description: 'Lisplang GRC plank 20 cm & talang air keliling atap',
      unit: "m'",
      volume: fasciaLengthM,
      unitPrice: roundPrice(115000),
      basisNote: 'Keliling cucuran atap',
    },
    {
      id: 'd6-5',
      code: '6.5',
      division: 6,
      description: 'Plafon hollow galvanis + gipsum 9 mm / PVC ruang basah',
      unit: 'm²',
      volume: enclosedArea,
      unitPrice: roundPrice(165000),
      basisNote: 'Luas ruang tertutup',
    },
    // Div 7 — MEP
    {
      id: 'd7-1',
      code: '7.1',
      division: 7,
      description: 'Pipa air bersih PVC/PPR tipe AW ¾" & ½" + fitting',
      unit: "m'",
      volume: cleanPipeM,
      unitPrice: roundPrice(62000),
      basisNote: 'Tekanan uji 8 bar',
    },
    {
      id: 'd7-2',
      code: '7.2',
      division: 7,
      description: 'Pipa air kotor & buangan PVC D Ø3"–Ø4" + slope',
      unit: "m'",
      volume: wastePipeM,
      unitPrice: roundPrice(88000),
      basisNote: `${bathCount} KM & ${kitchenRooms} dapur`,
    },
    {
      id: 'd7-3',
      code: '7.3',
      division: 7,
      description: 'Bio septic tank 1.500 L & bak kontrol pasangan bata',
      unit: 'unit',
      volume: bathCount > 2 ? 2 : 1,
      unitPrice: roundPrice(4850000),
      basisNote: 'Sistem resapan standar SNI',
    },
    {
      id: 'd7-4',
      code: '7.4',
      division: 7,
      description: 'Instalasi titik listrik NYM dalam conduit + saklar/lampu',
      unit: 'ttk',
      volume: electricPoints,
      unitPrice: roundPrice(295000),
      basisNote: 'Standar PUIL 2020',
    },
    {
      id: 'd7-5',
      code: '7.5',
      division: 7,
      description: 'Box panel MCB, pembagi grup & sistem grounding tembaga',
      unit: 'unit',
      volume: project.floors,
      unitPrice: roundPrice(1650000),
      basisNote: '1 panel per lantai',
    },
    // Div 8 — Finishing Arsitektural
    {
      id: 'd8-1',
      code: '8.1',
      division: 8,
      description: `Penutup lantai ${floorMat.label}`,
      unit: 'm²',
      volume: enclosedArea,
      unitPrice: roundPrice(floorMat.unitPrice),
      basisNote: floorMat.spec,
    },
    {
      id: 'd8-2',
      code: '8.2',
      division: 8,
      description: 'Plin / skirting lantai tinggi 10 cm keliling ruang',
      unit: "m'",
      volume: skirtingLengthM,
      unitPrice: roundPrice(48000),
      basisNote: 'Nat senada warna lantai',
    },
    {
      id: 'd8-3',
      code: '8.3',
      division: 8,
      description: 'Keramik dinding kamar mandi (t = 2,4 m) + waterproofing',
      unit: 'm²',
      volume: bathWallTileM2,
      unitPrice: roundPrice(215000),
      basisNote: `${bathCount} kamar mandi`,
    },
    {
      id: 'd8-4',
      code: '8.4',
      division: 8,
      description: 'Pengecatan interior (acrylic) & eksterior (weather-shield)',
      unit: 'm²',
      volume: Number((struct.totalWallAreaM2 * 2).toFixed(1)),
      unitPrice: roundPrice(44000),
      basisNote: '2 lapis cat dasar + akhir',
    },
    {
      id: 'd8-5',
      code: '8.5',
      division: 8,
      description: 'Meja dapur beton lapis granit + kitchen sink stainless',
      unit: "m'",
      volume: kitchenLenM,
      unitPrice: roundPrice(2150000),
      basisNote: `${kitchenRooms} area dapur`,
    },
    {
      id: 'd8-6',
      code: '8.6',
      division: 8,
      description: 'Sanitair (kloset duduk, shower set, wastafel, floor drain)',
      unit: 'set',
      volume: bathCount,
      unitPrice: roundPrice(4650000),
      basisNote: 'Grade standar A',
    },
    // Div 9 — Eksterior & Serah Terima (NO LS)
    {
      id: 'd9-1',
      code: '9.1',
      division: 9,
      description: 'Paving block K-300 area carport/teras + pasir alas',
      unit: 'm²',
      volume: Number(exteriorArea.toFixed(1)),
      unitPrice: roundPrice(195000),
      basisNote: 'Eksterior & carport',
    },
    {
      id: 'd9-2',
      code: '9.2',
      division: 9,
      description: 'Pagar depan minimalis & pintu gerbang besi hollow',
      unit: "m'",
      volume: fenceLengthM,
      unitPrice: roundPrice(920000),
      basisNote: 'Lebar muka lahan',
    },
    {
      id: 'd9-3',
      code: '9.3',
      division: 9,
      description: 'Saluran drainase U-ditch beton precast menuju parit',
      unit: "m'",
      volume: drainageLengthM,
      unitPrice: roundPrice(265000),
      basisNote: 'U-ditch 30×30 cm',
    },
    {
      id: 'd9-4',
      code: '9.4',
      division: 9,
      description: 'Pembersihan akhir sisa puing & poles lantai siap huni',
      unit: 'm²',
      volume: upperEnclosedArea,
      unitPrice: roundPrice(18000),
      basisNote: 'Luas ruang dibersihkan',
    },
    {
      id: 'd9-5',
      code: '9.5',
      division: 9,
      description: 'Uji fungsi tekanan pipa, beban listrik & dokumentasi as-built',
      unit: 'ttk',
      volume: bathCount + project.floors + 2,
      unitPrice: roundPrice(310000),
      basisNote: 'Komisioning terukur',
    },
  ];

  const items: BoqItem[] = rawItems.map((it) => {
    const divMeta = WORK_DIVISIONS.find((d) => d.division === it.division)!;
    return {
      ...it,
      divisionName: divMeta.name,
      subtotal: Math.round(it.volume * it.unitPrice),
    };
  });

  const totalDirectCost = items.reduce((s, it) => s + it.subtotal, 0);
  const contingencyCost = Math.round(totalDirectCost * 0.1);
  const grandTotal = totalDirectCost + contingencyCost;
  const costPerM2 = Math.round(grandTotal / enclosedArea);

  const scaleDuration = project.floors === 3 ? 1.55 : project.floors === 2 ? 1.3 : project.hasBasement ? 1.2 : 1.0;
  const divisions: DivisionSummary[] = WORK_DIVISIONS.map((d) => {
    const subtotal = items
      .filter((it) => it.division === d.division)
      .reduce((s, it) => s + it.subtotal, 0);
    return {
      division: d.division,
      name: d.name,
      subtotal,
      sharePercent: totalDirectCost > 0 ? Number(((subtotal / totalDirectCost) * 100).toFixed(1)) : 0,
      weekStart: Math.round(d.weekStart * scaleDuration),
      weekEnd: Math.round(d.weekEnd * scaleDuration),
      tasks: d.tasks,
    };
  });

  // === Comprehensive Material Shopping List (Anti-Waste with rounded commercial units) ===
  const cementNet = totalConcreteVol * 6.8 + struct.totalWallAreaM2 * 0.42 + foundationVol * 2.5;
  const sandNet = totalConcreteVol * 0.56 + struct.totalWallAreaM2 * 0.05 + foundationVol * 0.52 + sandBeddingVol;
  const splitNet = totalConcreteVol * 0.78;
  const riverStoneNet = foundationVol * 0.85 + aanstampingVol;
  const brickNet =
    project.materials.wall === 'bata_merah'
      ? struct.totalWallAreaM2 * 70
      : project.materials.wall === 'hebel'
        ? struct.totalWallAreaM2 * 8.4
        : struct.totalWallAreaM2 * 12.5;
  const roofNet =
    project.materials.roofCover === 'genteng_beton'
      ? roofSlopeArea * 10
      : project.materials.roofCover === 'genteng_keramik'
        ? roofSlopeArea * 14
        : roofSlopeArea;
  const plywoodNet = (sloofFormworkM2 + columnFormworkM2 + slabAndBeamFormworkM2) / 2.97 * 0.45;
  const gypsumNet = enclosedArea / 2.88;
  const hollowNet = enclosedArea * 1.15;
  const tileNet = enclosedArea + bathWallTileM2;
  const paintNet = (struct.totalWallAreaM2 * 2) / 65;

  const makeShop = (
    id: string,
    division: number,
    category: string,
    name: string,
    spec: string,
    netVolume: number,
    wastePct: number,
    unit: string,
    estUnitPrice: number,
  ): ShoppingItem => {
    const net = Number(netVolume.toFixed(1));
    const buyQuantity = Math.max(1, Math.ceil(netVolume * (1 + wastePct / 100)));
    const price = roundPrice(estUnitPrice);
    return {
      id,
      division,
      category,
      name,
      spec,
      netVolume: net,
      wastePct,
      buyQuantity,
      unit,
      estUnitPrice: price,
      estSubtotal: buyQuantity * price,
    };
  };

  const shoppingList: ShoppingItem[] = [
    makeShop('s1', 2, 'Pondasi & Beton', 'Semen Portland PCC (50 kg)', 'Tipe I / PCC SNI 2049', cementNet, 5, 'zak', 68000),
    makeShop('s2', 2, 'Pondasi & Beton', 'Pasir Pasang & Beton', 'Pasir bersih lolos uji lumpur', sandNet, 7, 'm³', 340000),
    makeShop('s3', 2, 'Pondasi & Beton', 'Batu Split / Kerikil 2/3', 'Agregat kasar beton bertulang', splitNet, 6, 'm³', 390000),
    makeShop('s4', 2, 'Pondasi & Beton', 'Batu Kali / Belah', 'Pondasi menerus & aanstamping', riverStoneNet, 8, 'm³', 330000),
    makeShop(
      's5',
      4,
      'Pembesian (BBS)',
      'Besi Ulir BJTS 420B (D10–D13)',
      'Batang standar 12 m sesuai jadwal BBS',
      rebarSchedule.filter((r) => r.steelGrade.includes('Ulir')).reduce((s, r) => s + r.bars12m, 0),
      0,
      'btg (12 m)',
      128000,
    ),
    makeShop(
      's6',
      4,
      'Pembesian (BBS)',
      'Besi Polos BJTP 280 (Ø6–Ø8)',
      'Sengkang & kolom praktis 12 m',
      rebarSchedule.filter((r) => r.steelGrade.includes('Polos')).reduce((s, r) => s + r.bars12m, 0),
      0,
      'btg (12 m)',
      64000,
    ),
    makeShop('s7', 4, 'Pembesian (BBS)', 'Kawat Bendrat Pengikat', 'Roll 20 kg ikat tulangan', totalRebarKg * 0.015, 5, 'kg', 26000),
    makeShop('s8', 4, 'Bekisting', 'Multipleks / Phenolic 9 mm', 'Lembar 122×244 cm', plywoodNet, 10, 'lembar', 155000),
    makeShop(
      's9',
      5,
      'Dinding',
      wallMat.label,
      wallMat.spec,
      brickNet,
      5,
      project.materials.wall === 'hebel' ? 'bh (10×20×60)' : 'bh',
      project.materials.wall === 'hebel' ? 9200 : project.materials.wall === 'bata_merah' ? 950 : 4800,
    ),
    makeShop('s10', 5, 'Dinding', 'Mortar Instan Acian / Thinbed', 'Sak 40 kg SNI', struct.totalWallAreaM2 * 0.28, 5, 'zak (40 kg)', 98000),
    makeShop('s11', 5, 'Kusen & Pintu', `Kusen ${frameMat.label}`, `${doorCount} pintu & ${windowCount} jendela`, totalOpeningUnits, 0, 'unit', frameMat.unitPrice),
    makeShop('s12', 6, 'Atap & Plafon', `Rangka Atap ${roofStruct.label}`, `Sudut ${project.params.roofPitchDeg}°`, roofSlopeArea * 0.36, 6, 'btg (6 m)', 96000),
    makeShop(
      's13',
      6,
      'Atap & Plafon',
      roofCover.label,
      roofCover.spec,
      roofNet,
      6,
      project.materials.roofCover === 'spandek_pasir' || project.materials.roofCover === 'genteng_metal' ? 'm²' : 'bh',
      project.materials.roofCover === 'genteng_beton' ? 9500 : project.materials.roofCover === 'genteng_keramik' ? 12500 : 88000,
    ),
    makeShop('s14', 6, 'Atap & Plafon', 'Papan Gipsum 9 mm (120×240)', 'Plafon kering + skrup drywall', gypsumNet, 8, 'lembar', 78000),
    makeShop('s15', 6, 'Atap & Plafon', 'Hollow Galvanis 40×40 & 20×40', 'Panjang 4 m rangka plafon', hollowNet, 7, 'btg (4 m)', 34000),
    makeShop('s16', 7, 'MEP & Plumbing', 'Pipa PVC AW ¾" & D Ø3"/4"', 'Batang standar 4 m', (cleanPipeM + wastePipeM) / 4, 8, 'btg (4 m)', 82000),
    makeShop('s17', 7, 'MEP & Plumbing', 'Kabel NYM 3×2.5 & 2×1.5 mm²', 'Roll 50 m ber-SNI', (electricPoints * 9) / 50, 10, 'roll (50 m)', 415000),
    makeShop('s18', 8, 'Finishing', `${floorMat.label} & Dinding KM`, 'Termasuk cadangan potong 8%', tileNet, 8, 'dus', project.materials.floor === 'granit_60' ? 185000 : 98000),
    makeShop('s19', 8, 'Finishing', 'Cat Interior & Eksterior (20 L)', '2 lapis + alkali sealer', paintNet, 5, 'pail (20 L)', 1350000),
    makeShop('s20', 9, 'Eksterior', 'Paving Block K-300 (6 cm)', '44 bh/m² carport & teras', exteriorArea * 44, 5, 'bh', 2400),
    ...(project.hasBasement
      ? [
          makeShop('s21', 2, 'Basement', 'Membran Bakar Waterproofing', 'Roll 1×10 m tebal 3 mm', basementWaterproofM2 / 9, 10, 'roll', 620000),
        ]
      : []),
  ];

  const totalShoppingEst = shoppingList.reduce((sum, s) => sum + s.estSubtotal, 0);

  // Backwards-compatible summary list
  const materials: MaterialSummaryItem[] = shoppingList.slice(0, 8).map((s, i) => ({
    id: `m${i + 1}`,
    name: s.name,
    quantity: s.buyQuantity,
    unit: s.unit,
    spec: s.spec,
  }));

  return {
    regionName: region.name,
    priceIndex: region.multiplier,
    items,
    divisions,
    materials,
    shoppingList,
    rebarSchedule,
    totalRebarKg,
    totalRebarBars12m,
    totalShoppingEst,
    totalDirectCost,
    contingencyCost,
    grandTotal,
    costPerM2,
    estimatedWeeks: Math.round(18 * scaleDuration),
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function exportRabToCsv(rab: RabResult, projectName: string): string {
  const header = ['Kode', 'Divisi', 'Uraian Pekerjaan', 'Volume', 'Satuan', 'Harga Satuan (IDR)', 'Subtotal (IDR)', 'Catatan'];
  const rows = rab.items.map((it) => [
    it.code,
    `"${it.divisionName}"`,
    `"${it.description}"`,
    it.volume.toString(),
    it.unit,
    it.unitPrice.toString(),
    it.subtotal.toString(),
    `"${it.basisNote}"`,
  ]);
  rows.push(['', '', `"Total Biaya Langsung (${projectName} - ${rab.regionName})"`, '', '', '', rab.totalDirectCost.toString(), '']);
  rows.push(['', '', '"Biaya Tak Terduga (10%)"', '', '', '', rab.contingencyCost.toString(), '']);
  rows.push(['', '', '"Estimasi Total RAB"', '', '', '', rab.grandTotal.toString(), '']);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportShoppingCsv(rab: RabResult, projectName: string): string {
  const header = [
    'Kategori',
    'Material',
    'Spesifikasi',
    'Volume Bersih',
    'Waste (%)',
    'Qty Beli (Bulat)',
    'Satuan',
    'Est. Harga Satuan (IDR)',
    'Est. Subtotal (IDR)',
  ];
  const rows = rab.shoppingList.map((s) => [
    `"${s.category}"`,
    `"${s.name}"`,
    `"${s.spec}"`,
    s.netVolume.toString(),
    s.wastePct.toString(),
    s.buyQuantity.toString(),
    `"${s.unit}"`,
    s.estUnitPrice.toString(),
    s.estSubtotal.toString(),
  ]);
  rows.push(['', `"Total Estimasi Belanja Material (${projectName})"`, '', '', '', '', '', '', rab.totalShoppingEst.toString()]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportBbsCsv(rab: RabResult, projectName: string): string {
  const header = [
    'Kode Mark',
    'Elemen Struktur',
    'Mutu Baja',
    'Diameter (mm)',
    'Bentuk',
    'Dim A (cm)',
    'Dim B (cm)',
    'Kait (cm)',
    'Panjang Potong (cm)',
    'Jumlah (bh)',
    'Total Panjang (m)',
    'Berat (kg/m)',
    'Total Berat (kg)',
    'Batang 12m',
    'Waste (%)',
  ];
  const rows = rab.rebarSchedule.map((r) => [
    r.markCode,
    `"${r.element}"`,
    `"${r.steelGrade}"`,
    r.diameterMm.toString(),
    r.shape,
    r.dimA.toString(),
    r.dimB.toString(),
    r.hookCm.toString(),
    r.cutLengthCm.toString(),
    r.count.toString(),
    r.totalLengthM.toString(),
    r.unitWeightKgM.toString(),
    r.totalWeightKg.toString(),
    r.bars12m.toString(),
    r.wastePct.toString(),
  ]);
  rows.push([
    'TOTAL',
    `"Jadwal Besi Cut & Bend (${projectName})"`,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    rab.totalRebarKg.toString(),
    rab.totalRebarBars12m.toString(),
    '',
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
