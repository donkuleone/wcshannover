import type { LogoVariant } from '../hannover/Logo.tsx';

const CONTAINER_CLASSES: Record<LogoVariant, string> = {
  header:
    'w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#0F1A20] border border-wcsNavy-200 dark:border-slate-700 shadow-sm overflow-hidden shrink-0 flex items-center justify-center',
  hero:
    'w-48 h-48 sm:w-56 sm:h-56 rounded-3xl bg-[#0F1A20] shadow-xl dark:shadow-2xl ring-4 ring-wcsPink-500/25 dark:ring-wcsPink-500/35 border-2 border-wcsNavy-50 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center mx-auto sm:mx-0',
  footer:
    'w-11 h-11 rounded-xl bg-[#0F1A20] border border-wcsNavy-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center',
};

/**
 * Sugar Push Logo: Minimalistische Two-Dancer-Line-Art in A-Kompression mit
 * tiefer Handhaltung, Teal-Slot-Linie, Teal-Haar-Akzent und Wortmarke „sugar push.“
 */
export function SugarPushLogo({ variant }: { variant: LogoVariant }) {
  if (variant === 'hero') {
    return (
      <div class={CONTAINER_CLASSES.hero} data-logo-variant="hero" data-brand-logo="sugarpush">
        <svg
          class="w-full h-full p-3"
          viewBox="0 0 220 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="sugar push. – West Coast Swing Events & Socials in Europa"
        >
          <rect width="220" height="220" rx="22" fill="#0F1A20" />
          <text
            x="110"
            y="34"
            text-anchor="middle"
            fill="#86A4AD"
            font-family="Inter, sans-serif"
            font-weight="700"
            font-size="10.5"
            letter-spacing="2.2"
          >
            WEST COAST SWING
          </text>

          {/* Teal Slot-Linie unter den Tänzern */}
          <line
            x1="44"
            y1="156"
            x2="176"
            y2="156"
            stroke="#14B8A6"
            stroke-width="4"
            stroke-linecap="round"
          />

          {/* Leader (links, A-Kompression, tiefe Handhaltung) */}
          <circle cx="84" cy="76" r="10.5" stroke="#F7FAFA" stroke-width="4" />
          <path
            d="M84 87C87 108 82 128 73 150M84 114L96 150M85 97L108 112"
            stroke="#F7FAFA"
            stroke-width="4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M84 97L66 113"
            stroke="#F7FAFA"
            stroke-width="3.8"
            stroke-linecap="round"
          />

          {/* Follower (rechts, A-Kompression, Teal-Haar-Akzent) */}
          <circle cx="134" cy="79" r="10.5" stroke="#F7FAFA" stroke-width="4" />
          <path
            d="M123 73C131 62 148 64 153 76C155 82 149 87 143 85"
            stroke="#14B8A6"
            stroke-width="5.5"
            stroke-linecap="round"
          />
          <path
            d="M134 90C130 110 135 129 144 150M133 116L121 150M133 99L108 112"
            stroke="#F7FAFA"
            stroke-width="4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M133 99L151 114"
            stroke="#F7FAFA"
            stroke-width="3.8"
            stroke-linecap="round"
          />

          {/* Tiefer Kompressions-Kontaktpunkt */}
          <circle cx="108" cy="112" r="4" fill="#14B8A6" />

          {/* Wortmarke */}
          <text
            x="110"
            y="192"
            text-anchor="middle"
            fill="#F7FAFA"
            font-family="Plus Jakarta Sans, Inter, sans-serif"
            font-weight="800"
            font-size="22"
            letter-spacing="-0.4"
          >
            sugar push<tspan fill="#14B8A6">.</tspan>
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div class={CONTAINER_CLASSES[variant]} data-logo-variant={variant} data-brand-logo="sugarpush">
      <svg
        class="w-full h-full p-1"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="120" height="120" rx="18" fill="#0F1A20" />
        <line
          x1="22"
          y1="96"
          x2="98"
          y2="96"
          stroke="#14B8A6"
          stroke-width="4.5"
          stroke-linecap="round"
        />
        <circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8" />
        <path
          d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63"
          stroke="#F7FAFA"
          stroke-width="3.8"
          stroke-linecap="round"
        />
        <circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8" />
        <path
          d="M68 34C74 26 86 27 90 36"
          stroke="#14B8A6"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path
          d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63"
          stroke="#F7FAFA"
          stroke-width="3.8"
          stroke-linecap="round"
        />
        <circle cx="60" cy="63" r="3.2" fill="#14B8A6" />
      </svg>
    </div>
  );
}
