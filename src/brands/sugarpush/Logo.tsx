import type { LogoVariant } from '../hannover/Logo.tsx';

const CONTAINER_CLASSES: Record<LogoVariant, string> = {
  header:
    'w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white border border-wcsNavy-200 dark:border-slate-700 shadow-sm overflow-hidden shrink-0 flex items-center justify-center',
  hero:
    'w-48 h-48 sm:w-56 sm:h-56 rounded-3xl bg-white shadow-xl dark:shadow-2xl ring-4 ring-wcsPink-500/25 dark:ring-wcsPink-500/35 border-2 border-wcsNavy-50 dark:border-white overflow-hidden shrink-0 flex items-center justify-center mx-auto sm:mx-0',
  footer:
    'w-11 h-11 rounded-xl bg-white border border-wcsNavy-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center',
};

/**
 * Sugar Push Logo (nach dem gemeinsamen Entwurf):
 * Weiße Kachel mit Two-Dancer-Line-Art in Sugar-Push-Compression,
 * Teal-Slot-Linie, Teal-Haar-Akzent, Wortmarke „sugar push.“ & „WEST COAST SWING EUROPE“.
 */
export function SugarPushLogo({ variant }: { variant: LogoVariant }) {
  if (variant === 'hero') {
    return (
      <div class={CONTAINER_CLASSES.hero} data-logo-variant="hero" data-brand-logo="sugarpush">
        <svg
          class="w-full h-full p-2.5"
          viewBox="0 0 240 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="sugar push. – West Coast Swing Europe"
        >
          <rect width="240" height="240" rx="22" fill="#FFFFFF" />

          {/* Teal Slot-Linie */}
          <line
            x1="54"
            y1="158"
            x2="186"
            y2="158"
            stroke="#0D9488"
            stroke-width="3.2"
            stroke-linecap="round"
          />

          {/* Leader (links, Sugar-Push-Compression, nach rechts gewandt) */}
          <g
            stroke="#0F1A20"
            stroke-width="2.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            {/* Kopf */}
            <path d="M97 38C103 34 111 36 112 43C113 49 109 55 103 57C98 58 94 53 94 46C94 42 95 39 97 38Z" />
            {/* Rücken, Hüfte & hinteres Bein */}
            <path d="M96 55C88 64 81 79 79 92C77 103 74 110 78 119C82 128 84 139 81 153L76 156L92 156C93 145 94 133 93 121" />
            {/* Vorderes Bein */}
            <path d="M95 113C99 124 98 138 94 152L94 156L108 156C106 152 103 151 101 151C103 138 106 125 104 112" />
            {/* Brust & Arme in Compression nach vorne */}
            <path d="M103 57C106 64 106 74 103 84" />
            <path d="M96 67C93 79 93 90 95 97C99 101 109 102 117 101" />
            <path d="M102 82C105 90 110 95 119 96" />
          </g>

          {/* Follower (rechts, Compression, Teal-Haar-Akzent) */}
          <g
            stroke="#0F1A20"
            stroke-width="2.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            {/* Gesicht / Kopf */}
            <path d="M126 52C125 58 128 63 133 64C138 64 142 60 142 54" />
            {/* Oberkörper & Rücken */}
            <path d="M139 63C144 72 145 83 144 92C146 99 154 104 153 114C152 122 148 128 148 135C149 142 153 149 155 154L141 156L156 156" />
            {/* Vorderes gestrecktes Bein (Pointe auf Slot-Linie) */}
            <path d="M140 114C133 125 127 139 119 153L114 156L122 156C130 146 138 135 144 123" />
            {/* Brust & Arme zur Handverbindung */}
            <path d="M133 65C130 74 129 82 133 88" />
            <path d="M139 74C136 86 129 94 118 98" />
            <path d="M133 88C128 94 123 96 117 97" />
          </g>

          {/* Follower-Haar in Nordic Teal */}
          <path
            d="M126 52C125 44 132 40 139 42C146 44 149 52 151 58C153 63 155 66 153 69C150 71 146 66 143 62C140 57 135 53 129 53"
            stroke="#0D9488"
            stroke-width="2.9"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          {/* Wortmarke: sugar push. */}
          <text
            x="120"
            y="188"
            text-anchor="middle"
            fill="#0F1A20"
            font-family="Plus Jakarta Sans, Inter, sans-serif"
            font-weight="800"
            font-size="25"
            letter-spacing="-0.6"
          >
            sugar push<tspan fill="#0D9488">.</tspan>
          </text>

          {/* Unterzeile */}
          <text
            x="120"
            y="206"
            text-anchor="middle"
            fill="#45626B"
            font-family="Inter, sans-serif"
            font-weight="600"
            font-size="8.2"
            letter-spacing="1.8"
          >
            WEST COAST SWING EUROPE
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
        <rect width="120" height="120" rx="16" fill="#FFFFFF" />
        <line
          x1="18"
          y1="100"
          x2="102"
          y2="100"
          stroke="#0D9488"
          stroke-width="3"
          stroke-linecap="round"
        />
        {/* Leader */}
        <g stroke="#0F1A20" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M44 20C49 17 55 19 56 24C57 29 53 33 48 35C44 35 41 31 41 26C41 23 42 21 44 20Z" />
          <path d="M43 34C37 41 32 52 30 61C29 69 27 74 30 81C33 87 34 92 32 99L29 100L40 100C41 93 41 85 40 78" />
          <path d="M42 74C45 81 44 90 41 99L51 99C49 96 47 95 46 95C48 87 50 79 48 72" />
          <path d="M43 42C41 51 41 58 43 63C46 66 53 67 59 66" />
          <path d="M48 53C50 58 54 61 60 62" />
        </g>
        {/* Follower */}
        <g stroke="#0F1A20" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M66 31C65 36 68 40 72 40C76 40 78 37 78 32" />
          <path d="M76 40C80 46 81 54 80 61C82 66 87 70 86 77C85 83 82 87 82 91C83 95 86 98 88 100L77 100L88 100" />
          <path d="M77 75C72 82 67 91 61 99L58 100L64 100C69 94 75 86 79 79" />
          <path d="M76 47C74 56 69 61 60 64" />
          <path d="M71 57C68 61 64 63 59 64" />
        </g>
        {/* Teal-Haar-Akzent */}
        <path
          d="M66 31C65 25 71 22 76 23C81 25 84 31 85 35C87 39 88 41 87 43C84 45 81 41 79 38C77 34 73 32 68 32"
          stroke="#0D9488"
          stroke-width="2.7"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>
  );
}
