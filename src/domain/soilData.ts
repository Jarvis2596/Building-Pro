import { SoilRecommendation, SoilType } from './types';

export const SNI_DISCLAIMER =
  'Rekomendasi pondasi dan struktur beton oleh Building Pro by Adi Wahyudin merupakan panduan preskriptif awal untuk bangunan rumah tinggal 1–3 lantai (termasuk opsi basement) dengan bentang standar (< 4 meter). Untuk struktur 3 lantai, basement dengan muka air tanah tinggi, kontur lereng curam, atau bentang lebar, verifikasi perhitungan SAP2000/ETABS dan uji sondir/bor SPT oleh tenaga ahli sipil bersertifikat (SKA/STRA) tetap diwajibkan.';

export const SOIL_RECOMMENDATIONS: SoilRecommendation[] = [
  {
    id: 'keras',
    name: 'Tanah Keras / Tanah Batu',
    visualCue: 'Padat, sulit dicangkul, tidak tergenang air saat hujan lebat.',
    foundation1F: 'Batu Kali / Menerus Dangkal (lebar dasar 60–70 cm, kedalaman 60 cm).',
    foundation2F: 'Footplat (Tapak) Dangkal (80×80 cm) terikat Sloof Beton.',
    foundation3F: 'Footplat Beton Bertulang (120×120 cm, tebal 35 cm) + Sloof K-250 25×35 cm.',
    sniNote: 'Daya dukung optimal (> 2,0 kg/cm²). Paling efisien dan ekonomis.',
    bearingCapacity: '> 2,0 kg/cm²',
    depthMinCm: 60,
    depthMaxCm: 120,
    foundationCostFactor: 1.0,
    foundationType3D: 'batu_kali',
  },
  {
    id: 'sedang',
    name: 'Tanah Sedang / Lempung Padat',
    visualCue: 'Dapat dicangkul dengan tenaga sedang, jejak kaki tidak amblas saat diinjak.',
    foundation1F: 'Batu Kali Menerus dengan pengikatan Sloof Beton Bertulang (min. 15×20 cm).',
    foundation2F: 'Kombinasi Footplat (Tapak 100×100 cm) + Pondasi Batu Kali Menerus.',
    foundation3F: 'Footplat Gabungan / Bore Pile Ø30 cm (kedalaman 4–6 m) + Pile Cap 120×120 cm.',
    sniNote: 'Kedalaman galian wajib mencapai lapisan stabil (min. 80–120 cm untuk tapak).',
    bearingCapacity: '1,0 – 2,0 kg/cm²',
    depthMinCm: 80,
    depthMaxCm: 150,
    foundationCostFactor: 1.18,
    foundationType3D: 'footplat',
  },
  {
    id: 'lunak',
    name: 'Tanah Lunak / Sawah / Rawa',
    visualCue: 'Gembur, berlumpur, muka air tanah tinggi, kaki mudah amblas saat melangkah.',
    foundation1F: 'Cerucuk Bambu/Kayu Dolken (panjang 2–4 m) + Batu Kali / Strauss Pile mini.',
    foundation2F: 'Tiang Pancang Mini (Mini Pile 20×20 cm) atau Bore Pile dia. 30 cm + Footplat.',
    foundation3F: 'Tiang Pancang Beton 25×25 cm / Bore Pile Ø40 cm (kedalaman 8–12 m) + Tie Beam.',
    sniNote: 'Mencegah differential settlement (penurunan tidak seragam). Wajib perbaikan alas pondasi.',
    bearingCapacity: '< 0,8 kg/cm²',
    depthMinCm: 200,
    depthMaxCm: 400,
    foundationCostFactor: 1.55,
    foundationType3D: 'cerucuk',
  },
  {
    id: 'urugan',
    name: 'Tanah Urugan Baru',
    visualCue: 'Bekas timbunan lepas, belum terkompaksi secara alami (< 1 tahun).',
    foundation1F: 'Footplat / Strauss Pile dangkal yang menembus tanah asli di bawah urugan.',
    foundation2F: 'Bore Pile / Mini Pile berujung pada lapisan tanah asli padat.',
    foundation3F: 'Bore Pile Ø40 cm / Mini Pile menembus urugan hingga tanah keras (N-SPT > 30).',
    sniNote: 'Dilarang menumpu struktur langsung pada lapisan urugan baru karena risiko ambles tinggi.',
    bearingCapacity: 'Tidak stabil (< 0,5 kg/cm²)',
    depthMinCm: 150,
    depthMaxCm: 350,
    foundationCostFactor: 1.48,
    foundationType3D: 'bore_pile',
  },
];

export function getSoilRecommendation(soilType: SoilType): SoilRecommendation {
  return SOIL_RECOMMENDATIONS.find((s) => s.id === soilType) ?? SOIL_RECOMMENDATIONS[1];
}
