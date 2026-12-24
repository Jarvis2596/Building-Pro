import { useRef, useState } from 'react';
import { FileUp, Loader2, X } from 'lucide-react';
import { FloorsCount, Opening, Room, WallSide } from '../domain/types';

interface ScanResult {
  summary: string;
  lotWidth: number;
  lotDepth: number;
  floors: FloorsCount;
  rooms: Room[];
  openings: Opening[];
}

interface ScanFloorplanModalProps {
  lotWidth: number;
  lotDepth: number;
  onApply: (scan: ScanResult) => void;
  onClose: () => void;
}

export function ScanFloorplanModal({
  lotWidth,
  lotDepth,
  onApply,
  onClose,
}: ScanFloorplanModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanOutput, setScanOutput] = useState<ScanResult | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setError(null);
    setScanOutput(null);
    if (f.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(f));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError('Pilih file foto, sketsa JPG/PNG, atau PDF denah terlebih dahulu.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ai/scan-floorplan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type,
          lotWidth,
          lotDepth,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal memindai gambar denah.');
      }

      const raw = data.result;
      const safeW = Math.min(25, Math.max(4, Number(raw.lotWidth) || lotWidth));
      const safeD = Math.min(35, Math.max(6, Number(raw.lotDepth) || lotDepth));
      const safeFloors: FloorsCount = raw.floors === 3 ? 3 : raw.floors === 2 ? 2 : 1;

      const rooms: Room[] = (Array.isArray(raw.rooms) ? raw.rooms : []).map(
        (r: Partial<Room>, idx: number) => ({
          id: `scan-r-${idx + 1}`,
          name: String(r.name || `Ruang ${idx + 1}`),
          kind: (r.kind || 'living') as Room['kind'],
          floor: r.floor === 3 && safeFloors >= 3 ? 3 : r.floor === 2 && safeFloors >= 2 ? 2 : 1,
          x: Math.max(0, Number(r.x) || 0),
          y: Math.max(0, Number(r.y) || 0),
          width: Math.max(1.2, Number(r.width) || 3),
          depth: Math.max(1.2, Number(r.depth) || 3),
        }),
      );

      if (rooms.length === 0) {
        throw new Error('Tidak ada ruang yang terdeteksi dari gambar. Pastikan garis dinding jelas.');
      }

      const openings: Opening[] = (Array.isArray(raw.openings) ? raw.openings : [])
        .filter((o: { roomIndex?: number }) => typeof o.roomIndex === 'number' && rooms[o.roomIndex])
        .map(
          (
            o: {
              roomIndex: number;
              wall?: WallSide;
              type?: Opening['type'];
              width?: number;
              offsetRatio?: number;
            },
            idx: number,
          ) => {
            const type = o.type === 'door' || o.type === 'double_door' ? o.type : 'window';
            return {
              id: `scan-o-${idx + 1}`,
              roomId: rooms[o.roomIndex].id,
              wall: (['north', 'south', 'east', 'west'].includes(o.wall ?? '') ? o.wall : 'south') as WallSide,
              type,
              width: Math.max(0.5, Math.min(2.2, Number(o.width) || (type === 'window' ? 1.2 : 0.9))),
              height: type === 'window' ? 1.2 : 2.1,
              sillHeight: type === 'window' ? 0.9 : 0,
              offsetRatio: Math.max(0.15, Math.min(0.85, Number(o.offsetRatio) || 0.5)),
            };
          },
        );

      setScanOutput({
        summary: String(raw.summary || `Terdeteksi ${rooms.length} ruang dari gambar denah.`),
        lotWidth: safeW,
        lotDepth: safeD,
        floors: safeFloors,
        rooms,
        openings,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menganalisis denah.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="scan-modal-title" className="text-sm font-semibold text-slate-900">
              Scan Denah Fisik / Upload Sketsa 2D
            </h2>
            <p className="text-xs text-slate-500">
              Konversi foto sketsa tangan, JPG, PNG, atau PDF menjadi model 2D &amp; 3D parametrik.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog unggah"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div
            className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center"
          >
            <FileUp className="h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-slate-800">
              {file ? file.name : 'Pilih file sketsa denah (JPG, PNG, WebP, atau PDF)'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Pastikan garis dinding dan label ruang terlihat jelas. Maks. 6 MB.
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              {file ? 'Ganti File' : 'Pilih File'}
            </button>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Pratinjau sketsa denah yang diunggah"
              className="max-h-44 w-full rounded border border-slate-200 object-contain bg-white"
            />
          )}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          {scanOutput && (
            <div className="rounded-md border border-teal-200 bg-teal-50/60 p-3 text-xs text-teal-950">
              <p className="font-semibold">Deteksi Berhasil</p>
              <p className="mt-1">{scanOutput.summary}</p>
              <p className="mt-1 font-mono text-[11px] tabular-nums">
                Tapak: {scanOutput.lotWidth}×{scanOutput.lotDepth} m · {scanOutput.floors} Lantai ·{' '}
                {scanOutput.rooms.length} Ruang · {scanOutput.openings.length} Bukaan
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>

          {!scanOutput ? (
            <button
              type="button"
              disabled={!file || loading}
              onClick={handleAnalyze}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:bg-slate-300"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {loading ? 'Menganalisis Denah...' : 'Konversi ke 2D & 3D'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onApply(scanOutput);
                onClose();
              }}
              className="rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Terapkan ke Studio Desain
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
