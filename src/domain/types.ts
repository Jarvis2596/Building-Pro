export type WorkflowStep = 'setup' | 'studio' | 'validation' | 'rab' | 'output';

export type SoilType = 'keras' | 'sedang' | 'lunak' | 'urugan';

export type FloorNumber = 0 | 1 | 2 | 3; // 0 = Basement
export type FloorsCount = 1 | 2 | 3;
export type ArchStyleId = 'tropis' | 'amerika' | 'klasik';

export type RoomKind =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'dining'
  | 'terrace'
  | 'carport'
  | 'corridor'
  | 'balcony'
  | 'stair';

export type WallMaterialId = 'bata_merah' | 'hebel' | 'batako';
export type FrameMaterialId = 'aluminium' | 'upvc' | 'kayu_solid';
export type RoofStructureId = 'baja_ringan' | 'kayu_kelas_2';
export type RoofCoverId = 'genteng_beton' | 'genteng_keramik' | 'spandek_pasir' | 'genteng_metal';
export type FloorMaterialId = 'keramik_40' | 'granit_60';

export type RegionId =
  | 'jabodetabek'
  | 'jawa_barat'
  | 'jawa_tengah'
  | 'jawa_timur'
  | 'bali'
  | 'sumatera'
  | 'kalimantan'
  | 'sulawesi';

export type OpeningType = 'door' | 'window' | 'double_door';
export type WallSide = 'north' | 'south' | 'east' | 'west';

export type FurnitureType =
  | 'bed_double'
  | 'bed_single'
  | 'sofa'
  | 'dining_table'
  | 'kitchen_set'
  | 'toilet'
  | 'car';

export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  floor: FloorNumber;
  /** Left edge in meters from lot origin (0,0 = top-left / back-left) */
  x: number;
  /** Top edge in meters from lot origin */
  y: number;
  width: number;
  depth: number;
}

export interface Opening {
  id: string;
  roomId: string;
  wall: WallSide;
  /** Position along the wall from start (0..1 fraction of wall length) */
  offsetRatio: number;
  width: number;
  height: number;
  sillHeight: number;
  type: OpeningType;
}

export interface FurnitureItem {
  id: string;
  roomId: string;
  type: FurnitureType;
  /** Local offset from room center in meters */
  dx: number;
  dz: number;
  rotationDeg: number;
}

export interface DesignParams {
  wallHeight: number; // default 3.2 m
  floorElevation: number; // default 0.45 m (peil +0.00 relative to road)
  roofPitchDeg: number; // default 30 deg
  overhang: number; // default 0.8 m
  gridSnap: 0.1 | 0.5;
}

export interface MaterialSpec {
  wall: WallMaterialId;
  frame: FrameMaterialId;
  roofStructure: RoofStructureId;
  roofCover: RoofCoverId;
  floor: FloorMaterialId;
}

export interface StructuralColumn {
  id: string;
  floor: FloorNumber;
  x: number;
  y: number;
  kind: 'utama' | 'praktis';
  widthCm: number;
  depthCm: number;
  isManual?: boolean;
}

export interface ProjectState {
  name: string;
  lotWidth: number; // X axis in meters (frontage)
  lotDepth: number; // Y/Z axis in meters (front-to-back)
  targetArea: number;
  floors: FloorsCount;
  hasBasement: boolean;
  archStyle: ArchStyleId;
  soilType: SoilType;
  activeFloorEdit: FloorNumber;
  templateId: string;
  regionId: RegionId;
  params: DesignParams;
  materials: MaterialSpec;
  rooms: Room[];
  openings: Opening[];
  furniture: FurnitureItem[];
  manualColumns: StructuralColumn[];
  checklistDone: Record<string, boolean>;
  updatedAt: string;
}

export interface SoilRecommendation {
  id: SoilType;
  name: string;
  visualCue: string;
  foundation1F: string;
  foundation2F: string;
  foundation3F: string;
  sniNote: string;
  bearingCapacity: string;
  depthMinCm: number;
  depthMaxCm: number;
  foundationCostFactor: number;
  foundationType3D: 'batu_kali' | 'footplat' | 'cerucuk' | 'bore_pile';
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info' | 'pass';
  category: 'struktur' | 'pencahayaan' | 'lahan' | 'ruang';
  title: string;
  message: string;
  sniRef: string;
  roomId?: string;
  fixAction?:
    | { type: 'add_practical_column'; x: number; y: number; floor: FloorNumber }
    | { type: 'add_window'; roomId: string; wall: WallSide }
    | { type: 'clamp_lot' };
  fixLabel?: string;
}

export interface StructuralSummary {
  columns: StructuralColumn[];
  mainColumnCount: number;
  practicalColumnCount: number;
  mainColumnSize: string;
  practicalColumnSize: string;
  sloofSize: string;
  beamSize: string;
  ringBalkSize: string;
  slabThicknessCm: number;
  maxSpanM: number;
  footingPoints: Array<{ x: number; y: number }>;
  foundationSpec: string;
  totalWallAreaM2: number;
  enclosedFloorAreaM2: number;
  buildingFootprintM2: number;
  kdbPercent: number;
  basementAreaM2: number;
}

export interface BoqItem {
  id: string;
  code: string;
  division: number;
  divisionName: string;
  description: string;
  unit: string;
  volume: number;
  unitPrice: number;
  subtotal: number;
  basisNote: string;
}

export interface MaterialSummaryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  spec: string;
}

export interface ShoppingItem {
  id: string;
  division: number;
  category: string;
  name: string;
  spec: string;
  netVolume: number;
  wastePct: number;
  buyQuantity: number;
  unit: string;
  estUnitPrice: number;
  estSubtotal: number;
}

export type RebarShapeType = 'straight_90' | 'stirrup_135' | 'l_dowel' | 'u_footing' | 'slab_mesh';

export interface RebarBendItem {
  id: string;
  markCode: string;
  element: string;
  steelGrade: 'BJTS 420B (Ulir)' | 'BJTP 280 (Polos)';
  diameterMm: number;
  shape: RebarShapeType;
  dimA: number; // cm
  dimB: number; // cm
  hookCm: number; // cm
  cutLengthCm: number;
  count: number;
  totalLengthM: number;
  unitWeightKgM: number;
  totalWeightKg: number;
  bars12m: number;
  wastePct: number;
}

export interface DivisionSummary {
  division: number;
  name: string;
  subtotal: number;
  sharePercent: number;
  weekStart: number;
  weekEnd: number;
  tasks: string[];
}

export interface RabResult {
  regionName: string;
  priceIndex: number;
  items: BoqItem[];
  divisions: DivisionSummary[];
  materials: MaterialSummaryItem[];
  shoppingList: ShoppingItem[];
  rebarSchedule: RebarBendItem[];
  totalRebarKg: number;
  totalRebarBars12m: number;
  totalShoppingEst: number;
  totalDirectCost: number;
  contingencyCost: number; // 10% tak terduga
  grandTotal: number;
  costPerM2: number;
  estimatedWeeks: number;
}

export interface ArchStyleInfo {
  id: ArchStyleId;
  name: string;
  subtitle: string;
  description: string;
  highlights: string[];
  recommendedTemplateId: string;
  wallColorHex: string;
  accentHex: string;
  roofColorHex: string;
  defaultPitchDeg: number;
  defaultOverhang: number;
  defaultWallHeight: number;
  defaultRoofCover: RoofCoverId;
  defaultFrame: FrameMaterialId;
  defaultFloor: FloorMaterialId;
}

export interface HouseTemplate {
  id: string;
  label: string;
  subtitle: string;
  lotWidth: number;
  lotDepth: number;
  floors: FloorsCount;
  hasBasement?: boolean;
  archStyle?: ArchStyleId;
  targetArea: number;
  rooms: Room[];
  openings: Opening[];
  furniture: FurnitureItem[];
}
