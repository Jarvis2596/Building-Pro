import {
  FloorMaterialId,
  FrameMaterialId,
  RegionId,
  RoofCoverId,
  RoofStructureId,
  WallMaterialId,
} from './types';

export interface MaterialOption<T extends string> {
  id: T;
  label: string;
  spec: string;
  unitPrice: number; // IDR per m² base
  unit: string;
  colorHex: string;
  roughness: number;
  metalness: number;
  weightFactor: number;
  pros: string;
}

export const WALL_MATERIALS: MaterialOption<WallMaterialId>[] = [
  {
    id: 'hebel',
    label: 'Bata Ringan (Hebel)',
    spec: 'AAC 10×20×60 cm + thin-bed mortar',
    unitPrice: 175000,
    unit: 'm²',
    colorHex: '#E9ECEF',
    roughness: 0.9,
    metalness: 0.0,
    weightFactor: 0.65,
    pros: 'Pemasangan cepat, beban struktur ringan, insulasi panas baik.',
  },
  {
    id: 'bata_merah',
    label: 'Bata Merah Tebal',
    spec: 'Bata merah bakar adukan 1:5 + plester 1,5 cm',
    unitPrice: 205000,
    unit: 'm²',
    colorHex: '#EFE8E1',
    roughness: 0.92,
    metalness: 0.0,
    weightFactor: 1.0,
    pros: 'Kuat terhadap benturan, kedap suara baik, mudah didapat lokal.',
  },
  {
    id: 'batako',
    label: 'Batako Press Semen',
    spec: 'Batako semen 10×20×40 cm adukan 1:5',
    unitPrice: 145000,
    unit: 'm²',
    colorHex: '#DCE1E5',
    roughness: 0.95,
    metalness: 0.0,
    weightFactor: 0.85,
    pros: 'Biaya paling ekonomis untuk anggaran terbatas.',
  },
];

export const FRAME_MATERIALS: MaterialOption<FrameMaterialId>[] = [
  {
    id: 'aluminium',
    label: 'Aluminium Composite',
    spec: 'Profil 3–4 inch powder coating',
    unitPrice: 1450000,
    unit: 'unit',
    colorHex: '#334155',
    roughness: 0.35,
    metalness: 0.72,
    weightFactor: 0.8,
    pros: 'Anti rayap, tahan cuaca lembap, tampilan modern minimalis.',
  },
  {
    id: 'upvc',
    label: 'UPVC Kedap Suara',
    spec: 'Profil UPVC rangka baja galvanis',
    unitPrice: 1850000,
    unit: 'unit',
    colorHex: '#F1F5F9',
    roughness: 0.42,
    metalness: 0.08,
    weightFactor: 0.85,
    pros: 'Kedap suara & bocor, isolasi termal sangat baik.',
  },
  {
    id: 'kayu_solid',
    label: 'Kayu Solid (Kamper/Jati)',
    spec: 'Kusen 6×12 cm finishing politur',
    unitPrice: 2100000,
    unit: 'unit',
    colorHex: '#6F4E37',
    roughness: 0.72,
    metalness: 0.0,
    weightFactor: 1.0,
    pros: 'Kesan hangat natural, mudah dibentuk dan diperbaiki.',
  },
];

export const ROOF_STRUCTURES: MaterialOption<RoofStructureId>[] = [
  {
    id: 'baja_ringan',
    label: 'Baja Ringan Kanal C75',
    spec: 'Cold-formed steel C75.75 + reng R30.45 ber-SNI',
    unitPrice: 185000,
    unit: 'm²',
    colorHex: '#94A3B8',
    roughness: 0.32,
    metalness: 0.82,
    weightFactor: 0.4,
    pros: 'Anti karat & rayap, beban ringan, presisi pabrikan.',
  },
  {
    id: 'kayu_kelas_2',
    label: 'Kayu Kelas Kuat II',
    spec: 'Kuda-kuda kayu balok 6/12 & 8/12',
    unitPrice: 265000,
    unit: 'm²',
    colorHex: '#8B5A2B',
    roughness: 0.8,
    metalness: 0.0,
    weightFactor: 1.0,
    pros: 'Kuat untuk bentang tradisional dan estetika ekspos.',
  },
];

export const ROOF_COVERS: MaterialOption<RoofCoverId>[] = [
  {
    id: 'genteng_beton',
    label: 'Genteng Beton Flat',
    spec: 'Flat slate grey, ±10 bh/m²',
    unitPrice: 135000,
    unit: 'm²',
    colorHex: '#475569',
    roughness: 0.82,
    metalness: 0.06,
    weightFactor: 1.0,
    pros: 'Garis atap modern tegas, kokoh terhadap angin kencang.',
  },
  {
    id: 'genteng_keramik',
    label: 'Genteng Keramik Glasur',
    spec: 'Keramik bakar natural, ±14 bh/m²',
    unitPrice: 165000,
    unit: 'm²',
    colorHex: '#9A4B34',
    roughness: 0.45,
    metalness: 0.05,
    weightFactor: 0.95,
    pros: 'Meredam panas matahari tropis, warna tahan puluhan tahun.',
  },
  {
    id: 'spandek_pasir',
    label: 'Seng Spandek Berpasir',
    spec: 'Galvalume 0,35 mm lapis pasir peredam',
    unitPrice: 105000,
    unit: 'm²',
    colorHex: '#374151',
    roughness: 0.78,
    metalness: 0.35,
    weightFactor: 0.3,
    pros: 'Ringan, cepat dipasang, minim sambungan risiko bocor.',
  },
  {
    id: 'genteng_metal',
    label: 'Genteng Metal Berpasir',
    spec: 'Panel metal 2×4 susun lapis pasir',
    unitPrice: 120000,
    unit: 'm²',
    colorHex: '#334155',
    roughness: 0.7,
    metalness: 0.42,
    weightFactor: 0.35,
    pros: 'Tampilan klasik genteng dengan bobot sangat ringan.',
  },
];

export const FLOOR_MATERIALS: MaterialOption<FloorMaterialId>[] = [
  {
    id: 'keramik_40',
    label: 'Keramik Standar 40×40',
    spec: 'Keramik glaze matte/glossy + nat anti-air',
    unitPrice: 185000,
    unit: 'm²',
    colorHex: '#E5E7EB',
    roughness: 0.45,
    metalness: 0.0,
    weightFactor: 1.0,
    pros: 'Ekonomis dan mudah perawatannya.',
  },
  {
    id: 'granit_60',
    label: 'Granite Tile 60×60',
    spec: 'Homogeneous tile polished / matte',
    unitPrice: 315000,
    unit: 'm²',
    colorHex: '#F1F0EC',
    roughness: 0.22,
    metalness: 0.05,
    weightFactor: 1.15,
    pros: 'Nat sangat tipis, tampilan lapang dan elegan.',
  },
];

export interface RegionIndex {
  id: RegionId;
  name: string;
  multiplier: number;
  note: string;
}

export const REGION_INDICES: RegionIndex[] = [
  { id: 'jabodetabek', name: 'Jakarta / Bodetabek', multiplier: 1.0, note: 'Indeks acuan AHSP 1,00' },
  { id: 'jawa_barat', name: 'Jawa Barat (Bandung dsk.)', multiplier: 0.92, note: 'Upah & material moderat' },
  { id: 'jawa_tengah', name: 'Jawa Tengah / DIY', multiplier: 0.84, note: 'Biaya tukang paling kompetitif' },
  { id: 'jawa_timur', name: 'Jawa Timur (Surabaya dsk.)', multiplier: 0.9, note: 'Distribusi material lancar' },
  { id: 'bali', name: 'Bali', multiplier: 1.08, note: 'Biaya logistik & upah tinggi' },
  { id: 'sumatera', name: 'Sumatera (Medan/Palembang)', multiplier: 0.98, note: 'Biaya angkut regional' },
  { id: 'kalimantan', name: 'Kalimantan', multiplier: 1.16, note: 'Logistik lintas pulau' },
  { id: 'sulawesi', name: 'Sulawesi (Makassar dsk.)', multiplier: 1.05, note: 'Distribusi regional timur' },
];

export function getWallMaterial(id: WallMaterialId) {
  return WALL_MATERIALS.find((m) => m.id === id) ?? WALL_MATERIALS[0];
}
export function getFrameMaterial(id: FrameMaterialId) {
  return FRAME_MATERIALS.find((m) => m.id === id) ?? FRAME_MATERIALS[0];
}
export function getRoofStructure(id: RoofStructureId) {
  return ROOF_STRUCTURES.find((m) => m.id === id) ?? ROOF_STRUCTURES[0];
}
export function getRoofCover(id: RoofCoverId) {
  return ROOF_COVERS.find((m) => m.id === id) ?? ROOF_COVERS[0];
}
export function getFloorMaterial(id: FloorMaterialId) {
  return FLOOR_MATERIALS.find((m) => m.id === id) ?? FLOOR_MATERIALS[0];
}
export function getRegionIndex(id: RegionId) {
  return REGION_INDICES.find((r) => r.id === id) ?? REGION_INDICES[0];
}
