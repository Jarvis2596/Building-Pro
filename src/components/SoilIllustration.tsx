import { FloorsCount, SoilType } from '../domain/types';

interface SoilIllustrationProps {
  type: SoilType;
  floors: FloorsCount;
  hasBasement?: boolean;
}

export function SoilIllustration({ type, floors, hasBasement = false }: SoilIllustrationProps) {
  const isDeep = floors === 3;
  return (
    <svg
      viewBox="0 0 180 76"
      className="h-16 w-full rounded border border-slate-200 bg-slate-50"
      aria-hidden="true"
    >
      {/* Sky */}
      <rect x="0" y="0" width="180" height="22" fill="#F1F5F9" />
      {/* Ground surface line */}
      <line x1="0" y1="22" x2="180" y2="22" stroke="#64748B" strokeWidth="1.5" />

      {type === 'keras' && (
        <>
          <rect x="0" y="22" width="180" height="54" fill="#CBD5E1" />
          <path d="M0,40 Q45,34 90,42 T180,38 L180,76 L0,76 Z" fill="#94A3B8" />
          <polygon points="30,52 46,48 56,58 38,62" fill="#64748B" opacity="0.6" />
          <polygon points="118,50 142,46 150,60 124,64" fill="#64748B" opacity="0.6" />
          {floors === 1 ? (
            <polygon points="74,22 106,22 114,44 66,44" fill="#475569" />
          ) : isDeep ? (
            <>
              <rect x="84" y="14" width="12" height="34" fill="#334155" />
              <rect x="60" y="46" width="60" height="12" fill="#1E293B" />
            </>
          ) : (
            <>
              <rect x="85" y="14" width="10" height="28" fill="#475569" />
              <rect x="68" y="38" width="44" height="10" fill="#334155" />
            </>
          )}
        </>
      )}

      {type === 'sedang' && (
        <>
          <rect x="0" y="22" width="180" height="22" fill="#D6C7B2" />
          <rect x="0" y="44" width="180" height="32" fill="#B59F84" />
          <line x1="0" y1="44" x2="180" y2="44" stroke="#8C765C" strokeWidth="1" strokeDasharray="4 3" />
          {floors === 1 ? (
            <>
              <rect x="82" y="16" width="16" height="8" fill="#334155" />
              <polygon points="72,24 108,24 116,50 64,50" fill="#475569" />
            </>
          ) : isDeep ? (
            <>
              <rect x="66" y="44" width="7" height="28" fill="#1E293B" />
              <rect x="107" y="44" width="7" height="28" fill="#1E293B" />
              <rect x="60" y="36" width="60" height="10" fill="#334155" />
              <rect x="84" y="14" width="12" height="24" fill="#475569" />
            </>
          ) : (
            <>
              <rect x="85" y="14" width="10" height="34" fill="#475569" />
              <rect x="64" y="44" width="52" height="10" fill="#334155" />
            </>
          )}
        </>
      )}

      {type === 'lunak' && (
        <>
          <rect x="0" y="22" width="180" height="34" fill="#CBD5CC" />
          {/* Water table line */}
          <line x1="0" y1="30" x2="180" y2="30" stroke="#0284C7" strokeWidth="1.2" strokeDasharray="5 3" />
          <rect x="0" y="56" width="180" height="20" fill="#94A3B8" />
          {/* Piles */}
          <rect x="68" y="34" width={isDeep ? 6 : 5} height={isDeep ? 39 : 32} fill={floors === 1 ? '#78716C' : '#1E293B'} />
          <rect x="87" y="34" width={isDeep ? 6 : 5} height={isDeep ? 39 : 32} fill={floors === 1 ? '#78716C' : '#1E293B'} />
          <rect x="106" y="34" width={isDeep ? 6 : 5} height={isDeep ? 39 : 32} fill={floors === 1 ? '#78716C' : '#1E293B'} />
          <rect x="62" y="24" width="56" height="10" fill="#475569" />
          <rect x="85" y="14" width="10" height="12" fill="#334155" />
        </>
      )}

      {type === 'urugan' && (
        <>
          <rect x="0" y="22" width="180" height="28" fill="#E2D4C0" />
          <circle cx="28" cy="34" r="3" fill="#A89278" />
          <circle cx="52" cy="40" r="2.5" fill="#A89278" />
          <circle cx="136" cy="33" r="3" fill="#A89278" />
          <circle cx="158" cy="42" r="2.5" fill="#A89278" />
          {/* Original firm soil */}
          <rect x="0" y="50" width="180" height="26" fill="#9CA3AF" />
          <line x1="0" y1="50" x2="180" y2="50" stroke="#475569" strokeWidth="1" strokeDasharray="4 2" />
          {/* Deep footing reaching original soil */}
          <rect x="84" y="14" width="12" height="44" fill="#475569" />
          <rect x="64" y={isDeep ? 56 : 54} width="52" height={isDeep ? 12 : 9} fill="#1E293B" />
        </>
      )}

      {/* Optional basement retaining wall box cutout */}
      {hasBasement && (
        <g>
          <rect x="62" y="22" width="56" height="18" fill="#F8FAFC" stroke="#0F766E" strokeWidth="2" />
          <text
            x="90"
            y="34"
            textAnchor="middle"
            fontSize="6.5"
            fontWeight="700"
            fill="#0F766E"
            fontFamily="IBM Plex Mono, monospace"
          >
            BSM -2.8m
          </text>
        </g>
      )}

      {/* Simple house wall stub above ground */}
      <rect x="76" y={floors === 3 ? 1 : floors === 2 ? 4 : 8} width="28" height={floors === 3 ? 21 : floors === 2 ? 18 : 14} fill="#E2E8F0" stroke="#64748B" strokeWidth="1" />
      {floors >= 2 && <line x1="76" y1={floors === 3 ? 15 : 13} x2="104" y2={floors === 3 ? 15 : 13} stroke="#64748B" strokeWidth="0.9" />}
      {floors === 3 && <line x1="76" y1="8" x2="104" y2="8" stroke="#64748B" strokeWidth="0.9" />}
    </svg>
  );
}
