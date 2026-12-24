import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Send, Wrench, X } from 'lucide-react';
import { ProjectState, StructuralSummary, ValidationIssue } from '../domain/types';

interface AiAssistantSidebarProps {
  project: ProjectState;
  summary: StructuralSummary;
  issues: ValidationIssue[];
  onApplyFix: (issue: ValidationIssue) => void;
  onClose: () => void;
}

export function AiAssistantSidebar({
  project,
  summary,
  issues,
  onApplyFix,
  onClose,
}: AiAssistantSidebarProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatLog, setChatLog] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const actionableIssues = issues.filter((i) => i.severity !== 'pass');
  const passIssues = issues.filter((i) => i.severity === 'pass');

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || loading) return;

    setErrorMsg(null);
    setChatLog((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setLoading(true);

    try {
      const resp = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          projectSummary: {
            nama: project.name,
            lahan: `${project.lotWidth}x${project.lotDepth} m`,
            lantai: project.floors,
            tanah: project.soilType,
            luasBangunan: `${summary.enclosedFloorAreaM2} m²`,
            bentangMaks: `${summary.maxSpanM} m`,
            kolomUtama: summary.mainColumnSize,
            sloof: summary.sloofSize,
            ringBalk: summary.ringBalkSize,
            material: project.materials,
            peringatanSNI: actionableIssues.map((i) => i.title),
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal mendapatkan jawaban asisten.');
      }
      setChatLog((prev) => [...prev, { role: 'ai', text: data.answer }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Layanan AI sementara tidak dapat diakses.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside
      aria-label="Asisten Desain AI dan Peringatan SNI"
      className="flex h-full w-full shrink-0 flex-col border-l border-slate-200 bg-white lg:w-[300px]"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold text-slate-900">Asisten Desain AI</h2>
          <p className="text-[11px] text-slate-500">Pemantauan SNI real-time</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup asisten desain"
          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {/* Live SNI Alerts */}
        <div className="space-y-2.5">
          {actionableIssues.map((issue) => {
            const isError = issue.severity === 'error';
            const isInfo = issue.severity === 'info';
            return (
              <div
                key={issue.id}
                className={`rounded-md border p-3 text-xs ${
                  isError
                    ? 'border-red-200 bg-red-50/70 text-red-950'
                    : isInfo
                      ? 'border-slate-200 bg-slate-50 text-slate-800'
                      : 'border-amber-200 bg-amber-50/70 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  {isInfo ? (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  ) : (
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${isError ? 'text-red-700' : 'text-amber-700'}`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{issue.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed opacity-90">{issue.message}</p>
                    <p className="mt-1 font-mono text-[10px] opacity-75">{issue.sniRef}</p>

                    {issue.fixAction && issue.fixLabel && (
                      <button
                        type="button"
                        onClick={() => onApplyFix(issue)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 transition-colors hover:border-teal-600 hover:text-teal-800"
                      >
                        <Wrench className="h-3 w-3" aria-hidden="true" />
                        {issue.fixLabel}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {passIssues.map((issue) => (
            <div
              key={issue.id}
              className="rounded-md border border-teal-200/80 bg-teal-50/40 p-2.5 text-xs text-teal-950"
            >
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{issue.title}</p>
                  <p className="mt-0.5 text-[11px] opacity-85">{issue.message}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* AI Consultation Transcript */}
        {chatLog.length > 0 && (
          <div className="space-y-2 border-t border-slate-200 pt-3">
            <p className="text-[11px] font-semibold text-slate-500">Diskusi Desain</p>
            {chatLog.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-md p-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-4 bg-slate-900 text-white'
                    : 'mr-2 border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {msg.text}
              </div>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="rounded border border-red-200 bg-red-50 p-2 text-[11px] text-red-800">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Ask AI form */}
      <form onSubmit={handleAsk} className="border-t border-slate-200 p-3">
        <label htmlFor="ai-consult-input" className="sr-only">
          Tanyakan saran struktur atau tata ruang
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id="ai-consult-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Tanya saran SNI atau material..."
            className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            aria-label="Kirim pertanyaan"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal-700 text-white transition-colors hover:bg-teal-800 disabled:bg-slate-300"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        {loading && <p className="mt-1.5 text-[11px] text-slate-500">Menganalisis konfigurasi proyek...</p>}
      </form>
    </aside>
  );
}
