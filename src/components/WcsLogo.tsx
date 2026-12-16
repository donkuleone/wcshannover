import { useState } from 'preact/hooks';
import { LOGO_URL_CANDIDATES } from '../lib/config';

type LogoVariant = 'header' | 'header-subpage' | 'hero' | 'footer';

interface WcsLogoProps {
  variant: LogoVariant;
}

const CONTAINER_CLASSES: Record<LogoVariant, string> = {
  header:
    'w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white border border-wcsNavy-200 dark:border-slate-700 shadow-sm overflow-hidden shrink-0 flex items-center justify-center',
  'header-subpage':
    'w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white border border-wcsNavy-50 dark:border-white ring-[3px] ring-wcsPink-500/30 dark:ring-wcsPink-500/40 group-hover:ring-wcsPink-500/45 dark:group-hover:ring-wcsPink-500/55 shadow-sm dark:shadow-md transition-shadow overflow-hidden shrink-0 flex items-center justify-center',
  hero:
    'w-48 h-48 sm:w-56 sm:h-56 rounded-3xl bg-white shadow-xl dark:shadow-2xl ring-4 ring-wcsPink-500/25 dark:ring-wcsPink-500/35 border-2 border-wcsNavy-50 dark:border-white overflow-hidden shrink-0 flex items-center justify-center mx-auto sm:mx-0',
  footer:
    'w-11 h-11 rounded-xl bg-white border border-wcsNavy-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center',
};

const IMG_CLASSES: Record<LogoVariant, string> = {
  header: 'w-full h-full object-cover object-center scale-110',
  'header-subpage': 'w-full h-full object-cover object-center scale-110',
  hero: 'w-full h-full object-cover object-center scale-[1.08]',
  footer: 'w-full h-full object-cover object-center scale-110',
};

export function WcsLogo({ variant }: WcsLogoProps) {
  const [candidateIdx, setCandidateIdx] = useState(0);
  const useSvgFallback = candidateIdx >= LOGO_URL_CANDIDATES.length;

  return (
    <div class={CONTAINER_CLASSES[variant]} data-logo-variant={variant}>
      {!useSvgFallback ? (
        <img
          src={LOGO_URL_CANDIDATES[candidateIdx]}
          alt={
            variant === 'hero'
              ? 'West Coast Swing Hannover & Region – learn global. share local.'
              : 'Logo West Coast Swing Hannover'
          }
          class={IMG_CLASSES[variant]}
          onError={() => setCandidateIdx((prev) => prev + 1)}
        />
      ) : variant === 'hero' ? (
        <svg
          class="w-full h-full p-3"
          viewBox="0 0 220 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect width="220" height="220" rx="20" fill="#FFFFFF" />
          <text
            x="110"
            y="34"
            text-anchor="middle"
            fill="#161E31"
            font-family="Inter, sans-serif"
            font-weight="800"
            font-size="16"
            letter-spacing="1"
          >
            WEST COAST SWING
          </text>
          <text
            x="110"
            y="52"
            text-anchor="middle"
            fill="#161E31"
            font-family="Inter, sans-serif"
            font-weight="500"
            font-size="11"
          >
            learn global. share local.
          </text>
          <circle cx="82" cy="84" r="11" stroke="#161E31" stroke-width="4" />
          <path
            d="M82 95C82 119 74 138 65 162M82 124L96 162M82 105L110 115M82 105L62 122"
            stroke="#161E31"
            stroke-width="4"
            stroke-linecap="round"
          />
          <circle cx="136" cy="87" r="11" stroke="#161E31" stroke-width="4" />
          <path
            d="M124 82C132 71 150 72 156 84C159 90 153 96 147 93"
            stroke="#E83E8C"
            stroke-width="6"
            stroke-linecap="round"
          />
          <path
            d="M136 98C133 121 141 140 151 162M134 127L119 162M136 107L110 115M136 107L158 118"
            stroke="#161E31"
            stroke-width="4"
            stroke-linecap="round"
          />
          <text
            x="110"
            y="196"
            text-anchor="middle"
            fill="#161E31"
            font-family="Inter, sans-serif"
            font-weight="700"
            font-size="13"
            letter-spacing="0.8"
          >
            HANNOVER &amp; REGION
          </text>
        </svg>
      ) : (
        <svg
          class="w-full h-full p-1"
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect width="120" height="120" rx="16" fill="#FFFFFF" />
          <circle cx="44" cy="38" r="7" stroke="#161E31" stroke-width="3.5" />
          <path
            d="M44 45C44 62 39 74 33 92M44 66L54 92M44 52L62 59"
            stroke="#161E31"
            stroke-width="3.5"
            stroke-linecap="round"
          />
          <circle cx="76" cy="40" r="7" stroke="#161E31" stroke-width="3.5" />
          <path
            d="M68 37C73 29 86 30 90 39"
            stroke="#E83E8C"
            stroke-width="5"
            stroke-linecap="round"
          />
          <path
            d="M76 47C74 63 79 75 86 92M75 67L64 92M76 53L62 59"
            stroke="#161E31"
            stroke-width="3.5"
            stroke-linecap="round"
          />
        </svg>
      )}
    </div>
  );
}
