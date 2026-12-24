import { Printer } from 'lucide-react';
import { WorkflowStep } from '../domain/types';

interface TopBarProps {
  activeStep: WorkflowStep;
  onSelectStep: (step: WorkflowStep) => void;
  onExportPdf: () => void;
  warningCount: number;
}

const STEPS: Array<{ id: WorkflowStep; label: string; shortLabel: string }> = [
  { id: 'setup', label: '1. Setup Proyek', shortLabel: 'Setup' },
  { id: 'studio', label: '2. Studio Desain', shortLabel: 'Studio' },
  { id: 'validation', label: '3. Validasi SNI', shortLabel: 'SNI' },
  { id: 'rab', label: '4. Estimasi RAB', shortLabel: 'RAB' },
  { id: 'output', label: '5. Output Teknis', shortLabel: 'Output' },
];

export function TopBar({ activeStep, onSelectStep, onExportPdf, warningCount }: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 lg:gap-8 lg:px-6">
      {/* Zone 1: Brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectStep('setup')}
        className="flex shrink-0 flex-col items-start whitespace-nowrap leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        <span className="text-base font-bold tracking-tight text-slate-900 lg:text-[17px]">
          Building Pro
        </span>
        <span className="mt-0.5 hidden text-[9.5px] font-medium tracking-wide text-teal-800 sm:block">
          by Adi Wahyudin
        </span>
      </button>

      {/* Zone 2: 5 Workflow step links */}
      <nav
        aria-label="Tahapan perancangan"
        className="flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-2 lg:gap-5"
      >
        {STEPS.map((step) => {
          const isActive = activeStep === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectStep(step.id)}
              aria-current={isActive ? 'step' : undefined}
              className={`relative shrink-0 whitespace-nowrap border-b-2 px-1.5 py-4 text-xs font-medium transition-colors lg:px-1 lg:text-[13px] ${
                isActive
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="hidden md:inline">{step.label}</span>
              <span className="md:hidden">{step.shortLabel}</span>
              {step.id === 'validation' && warningCount > 0 ? (
                <span className="ml-1 font-mono text-[10px] font-semibold text-amber-700 tabular-nums lg:ml-1.5 lg:text-[11px]">
                  ({warningCount})
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Primary action */}
      <button
        type="button"
        onClick={onExportPdf}
        className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Ekspor PDF</span>
        <span className="sm:hidden">PDF</span>
      </button>
    </header>
  );
}
