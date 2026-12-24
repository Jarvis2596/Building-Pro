import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia pada server. Periksa panel Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleGeminiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi layanan AI.';
  const status = /403|PERMISSION_DENIED/i.test(message)
    ? 403
    : /401|API_KEY_INVALID/i.test(message)
      ? 400
      : /429|RESOURCE_EXHAUSTED/i.test(message)
        ? 429
        : 500;
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/scan-floorplan', async (req, res) => {
    try {
      const { imageBase64, mimeType, lotWidth, lotDepth } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'File gambar atau sketsa denah wajib diunggah.' });
        return;
      }
      if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIME.has(mimeType)) {
        res.status(400).json({ error: 'Format file tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.' });
        return;
      }
      if (imageBase64.length > 9_000_000) {
        res.status(413).json({ error: 'Ukuran file terlalu besar. Maksimal sekitar 6 MB.' });
        return;
      }

      const targetW = Math.min(25, Math.max(4, Number(lotWidth) || 8));
      const targetD = Math.min(35, Math.max(6, Number(lotDepth) || 12));

      const ai = getGeminiClient();
      const inputBlock =
        mimeType === 'application/pdf'
          ? { type: 'document' as const, mime_type: mimeType, data: imageBase64 }
          : { type: 'image' as const, mime_type: mimeType, data: imageBase64 };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Anda adalah arsitek Indonesia ahli konversi denah 2D menjadi model parametrik. Analisis sketsa/foto/PDF denah rumah yang diberikan dan keluarkan JSON terstruktur berisi ukuran tapak (meter), jumlah lantai (1 atau 2), daftar ruang dengan koordinat x,y (meter dari pojok kiri-atas tapak) serta width,depth yang saling rapi dan muat di dalam tapak. Gunakan label ruang dalam Bahasa Indonesia.',
        input: [
          inputBlock,
          {
            type: 'text',
            text: `Konversikan gambar denah ini ke koordinat ruang parametrik untuk tapak sekitar ${targetW}m x ${targetD}m. Pastikan seluruh ruang tidak keluar batas tapak, rasio ukuran realistis untuk rumah tinggal Indonesia, dan sertakan bukaan pintu/jendela utama.`,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              lotWidth: { type: 'number' },
              lotDepth: { type: 'number' },
              floors: { type: 'integer' },
              rooms: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    kind: {
                      type: 'string',
                      enum: [
                        'living',
                        'bedroom',
                        'kitchen',
                        'bathroom',
                        'dining',
                        'terrace',
                        'carport',
                        'corridor',
                        'balcony',
                        'stair',
                      ],
                    },
                    floor: { type: 'integer' },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    width: { type: 'number' },
                    depth: { type: 'number' },
                  },
                  required: ['name', 'kind', 'floor', 'x', 'y', 'width', 'depth'],
                },
              },
              openings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    roomIndex: { type: 'integer' },
                    wall: { type: 'string', enum: ['north', 'south', 'east', 'west'] },
                    type: { type: 'string', enum: ['door', 'window', 'double_door'] },
                    width: { type: 'number' },
                    offsetRatio: { type: 'number' },
                  },
                  required: ['roomIndex', 'wall', 'type', 'width', 'offsetRatio'],
                },
              },
            },
            required: ['summary', 'lotWidth', 'lotDepth', 'floors', 'rooms'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model tidak mengembalikan hasil deteksi denah. Coba foto yang lebih jelas.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ result: parsed });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  app.post('/api/ai/consult', async (req, res) => {
    try {
      const { question, projectSummary } = req.body ?? {};
      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
        return;
      }
      if (question.length > 1000) {
        res.status(400).json({ error: 'Pertanyaan terlalu panjang (maks. 1.000 karakter).' });
        return;
      }

      const ai = getGeminiClient();
      const contextStr = JSON.stringify(projectSummary ?? {}).slice(0, 4000);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Anda adalah Asisten Desain Rumah AI berbasis standar Indonesia (SNI 2847 beton bertulang, SNI 1726 ketahanan gempa, dan prinsip AHSP). Jawab dalam Bahasa Indonesia yang ringkas, praktis, mudah dipahami pemilik rumah awam maupun kontraktor pemula. Hindari jargon berlebihan dan jangan mengarang hasil uji tanah laboratorium.',
        input: `Data proyek saat ini: ${contextStr}\n\nPertanyaan pengguna: ${question.trim()}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Tidak ada jawaban dari asisten AI.' });
        return;
      }
      res.json({ answer });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`ArsiSNI server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
