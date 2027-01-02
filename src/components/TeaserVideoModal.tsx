import { useEffect, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import type { TeaserVideoConfig, TeaserVideoVariant } from '../brands/types.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getCurrentLocale, getCurrentPublicLocale, pickPublic, type PublicLocale } from '../lib/i18n.ts';

const SUBTITLE_LABELS: Record<'de' | 'en' | 'fr' | 'pl', string> = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  pl: 'Polski',
};

/**
 * Baut die YouTube-nocookie-Embed-URL mit passender Player-Sprache (`hl`).
 * Für FR/PL (Original-Audio EN) werden passende Untertitel automatisch aktiviert.
 */
export function buildYouTubeEmbedUrl(videoId: string, pubLocale: PublicLocale): string {
  const params = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    hl: pubLocale,
  });
  if (pubLocale === 'fr' || pubLocale === 'pl') {
    params.set('cc_load_policy', '1');
    params.set('cc_lang_pref', pubLocale);
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

function resolveTeaserVariant(
  video: TeaserVideoConfig,
  pubLocale: PublicLocale,
  preferredAudio?: 'de' | 'en',
): {
  audioLang: 'de' | 'en';
  src: string;
  poster: string;
  durationStamp: string;
  subtitles: Partial<Record<'de' | 'en' | 'fr' | 'pl', string>>;
  hasAudioSwitch: boolean;
  youtubeId?: string;
} {
  const hasDe = Boolean(video.variants?.de);
  const hasEn = Boolean(video.variants?.en);
  const defaultAudio: 'de' | 'en' =
    preferredAudio && video.variants?.[preferredAudio]
      ? preferredAudio
      : pubLocale === 'de' && hasDe
        ? 'de'
        : hasEn
          ? 'en'
          : 'de';
  const variant: TeaserVideoVariant | undefined = video.variants?.[defaultAudio];
  return {
    audioLang: defaultAudio,
    src: variant?.src ?? video.src,
    poster: variant?.poster ?? video.poster,
    durationStamp: variant?.durationStamp ?? video.durationStamp,
    subtitles: variant?.subtitles ?? (video.subtitlesEn ? { en: video.subtitlesEn } : {}),
    hasAudioSwitch: hasDe && hasEn,
    youtubeId: variant?.youtubeId,
  };
}

interface TeaserVideoModalProps {
  open: boolean;
  video: TeaserVideoConfig | undefined;
  onClose: () => void;
  onOpenSubmitModal?: () => void;
}

function isIphoneDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iP(hone|od)/.test(navigator.userAgent);
}

/**
 * Cookie-freies HTML5-Video-Modal für Kurz-Tour & Data Stories
 * (Medien über Cloudflare R2; <video> wird erst beim Öffnen gemountet -> 0 KB beim Seitenaufruf).
 */
export function TeaserVideoModal({
  open,
  video,
  onClose,
  onOpenSubmitModal,
}: TeaserVideoModalProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const isEn = locale === 'en';
  const isIphone = isIphoneDevice();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playTrackedRef = useRef(false);
  const [audioOverride, setAudioOverride] = useState<'de' | 'en' | undefined>(undefined);
  const [playbackError, setPlaybackError] = useState<{
    code?: number;
    message?: string;
    networkState?: number;
    readyState?: number;
  } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const resolved = video ? resolveTeaserVariant(video, pubLocale, audioOverride) : null;

  useEffect(() => {
    if (!open) {
      playTrackedRef.current = false;
      setPlaybackError(null);
      setAudioOverride(undefined);
      return;
    }
    setPlaybackError(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        videoRef.current?.pause();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      videoRef.current?.pause();
    };
  }, [open, resolved?.src]);

  if (!open || !video || !resolved) return null;

  const handleClose = () => {
    videoRef.current?.pause();
    onClose();
  };

  const handleJumpToEvents = () => {
    handleClose();
    const target = document.getElementById('veranstaltungen');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenSubmit = () => {
    handleClose();
    trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Teaser-Video-Modal' });
    onOpenSubmitModal?.();
  };

  return (
    <div
      id="teaser-video-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teaser-video-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 sm:backdrop-blur-sm"
    >
      <div class="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl">
        {/* Kopfzeile */}
        <div class="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-wcsNavy-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-wcsNavy-900/60 rounded-t-3xl">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400">
                {pickPublic(
                  {
                    de: `${video.badgeDe ?? 'Kurz-Tour'} · ${resolved.durationStamp} Min`,
                    en: `${video.badgeEn ?? 'Quick Tour'} · ${resolved.durationStamp} min`,
                    fr: `${video.badgeEn ?? 'Visite rapide'} · ${resolved.durationStamp} min`,
                    pl: `${video.badgeEn ?? 'Krótki przewodnik'} · ${resolved.durationStamp} min`,
                  },
                  pubLocale,
                )}
              </span>
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200/80 dark:border-slate-700">
                {resolved.youtubeId
                  ? pickPublic(
                      {
                        de: 'YouTube · ohne Cookies vor Klick',
                        en: 'YouTube · no cookies before click',
                        fr: 'YouTube · sans cookies avant clic',
                        pl: 'YouTube · bez ciasteczek przed kliknięciem',
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: '100 % cookie-frei · HTML5',
                        en: '100% cookie-free · HTML5',
                        fr: '100 % sans cookies · HTML5',
                        pl: '100% bez ciasteczek · HTML5',
                      },
                      pubLocale,
                    )}
              </span>
              {Object.keys(resolved.subtitles).length > 0 && (
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/12 text-sky-700 dark:text-sky-300">
                  {Object.keys(resolved.subtitles).length >= 4 ? 'CC: EN / DE / FR / PL' : 'CC: DE / EN'}
                </span>
              )}
              {resolved.hasAudioSwitch && (
                <div
                  role="group"
                  aria-label={pickPublic(
                    {
                      de: 'Tonspur wählen',
                      en: 'Choose audio language',
                      fr: 'Choisir la langue audio',
                      pl: 'Wybierz język audio',
                    },
                    pubLocale,
                  )}
                  class="inline-flex items-center p-0.5 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-[10px] font-extrabold"
                >
                  {(['en', 'de'] as const).map((lang) => {
                    const active = resolved.audioLang === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => {
                          videoRef.current?.pause();
                          setAudioOverride(lang);
                        }}
                        aria-pressed={active}
                        class={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900'
                            : 'text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500'
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <h3
              id="teaser-video-modal-title"
              class="text-base sm:text-xl font-extrabold text-wcsNavy-900 dark:text-white leading-snug"
            >
              {pickPublic(
                {
                  de:
                    video.titleDe ??
                    (ACTIVE_BRAND.id === 'sugarpush'
                      ? `So funktioniert ${ACTIVE_BRAND.title}`
                      : 'So funktioniert West Coast Swing Hannover'),
                  en:
                    video.titleEn ??
                    (ACTIVE_BRAND.id === 'sugarpush'
                      ? `How ${ACTIVE_BRAND.title} works`
                      : 'How West Coast Swing Hannover works'),
                  fr: `Comment fonctionne ${ACTIVE_BRAND.title}`,
                  pl: `Jak działa ${ACTIVE_BRAND.title}`,
                },
                pubLocale,
              )}
            </h3>
          </div>

          <button
            type="button"
            id="close-teaser-video-modal"
            onClick={handleClose}
            aria-label={pickPublic(
              {
                de: 'Video schließen',
                en: 'Close video',
                fr: 'Fermer la vidéo',
                pl: 'Zamknij wideo',
              },
              pubLocale,
            )}
            class="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-600 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* HTML5-Video-Player (auf iPhone Direkt-Play-Link statt eingebettetem <video>) */}
        <div class="p-4 sm:p-6 space-y-4">
          <div class="relative rounded-2xl overflow-hidden bg-slate-950 shadow-lg ring-1 ring-black/10 dark:ring-white/10">
            {resolved.youtubeId ? (
              <div
                class="relative w-full aspect-video bg-slate-950"
                data-youtube-two-click="loaded"
              >
                <iframe
                  id="teaser-video-player"
                  key={resolved.youtubeId}
                  class="w-full h-full border-0"
                  src={buildYouTubeEmbedUrl(resolved.youtubeId, pubLocale)}
                  title={video.titleEn ?? ACTIVE_BRAND.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : isIphone ? (
              <a
                id="teaser-video-player"
                href={resolved.src}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (!playTrackedRef.current) {
                    playTrackedRef.current = true;
                    trackUmamiEvent('Teaser-Video abgespielt', {
                      sprache: resolved.audioLang,
                      ...(video.trackLabel ? { video: video.trackLabel } : {}),
                    });
                  }
                }}
                aria-label={pickPublic(
                  {
                    de: `Video im iPhone-Player abspielen (${resolved.durationStamp} Min)`,
                    en: `Play video in iPhone player (${resolved.durationStamp} min)`,
                    fr: `Lire la vidéo dans le lecteur iPhone (${resolved.durationStamp} min)`,
                    pl: `Odtwórz wideo w odtwarzaczu iPhone (${resolved.durationStamp} min)`,
                  },
                  pubLocale,
                )}
                class="group relative block w-full aspect-video bg-slate-950 overflow-hidden"
              >
                <img
                  src={resolved.poster}
                  alt={pickPublic(
                    {
                      de: `Video-Vorschau: ${ACTIVE_BRAND.title}`,
                      en: `Video preview: ${ACTIVE_BRAND.title}`,
                      fr: `Aperçu vidéo : ${ACTIVE_BRAND.title}`,
                      pl: `Podgląd wideo: ${ACTIVE_BRAND.title}`,
                    },
                    pubLocale,
                  )}
                  class="w-full h-full object-cover"
                />
                <span
                  aria-hidden="true"
                  class="absolute inset-0 bg-slate-950/25 flex flex-col items-center justify-center gap-3 p-4"
                >
                  <span class="w-16 h-16 rounded-full bg-wcsPink-500/95 group-active:scale-95 transition-transform border-[3px] border-white shadow-xl flex items-center justify-center text-white pl-1">
                    <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5.14v14l11-7-11-7Z" />
                    </svg>
                  </span>
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/80 text-white text-xs font-bold backdrop-blur-xs">
                    {pickPublic(
                      {
                        de: 'Im iPhone-Player abspielen ↗',
                        en: 'Play in iPhone player ↗',
                        fr: 'Lire dans le lecteur iPhone ↗',
                        pl: 'Odtwórz w odtwarzaczu iPhone ↗',
                      },
                      pubLocale,
                    )}
                  </span>
                </span>
                <span class="absolute right-2.5 bottom-2.5 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
                  {resolved.durationStamp}
                </span>
              </a>
            ) : (
              <>
                <video
                  ref={videoRef}
                  id="teaser-video-player"
                  key={resolved.src}
                  controls
                  preload="metadata"
                  playsInline
                  crossOrigin={
                    Object.keys(resolved.subtitles).length > 0 ? 'anonymous' : undefined
                  }
                  poster={resolved.poster}
                  onPlay={() => {
                    setPlaybackError(null);
                    if (!playTrackedRef.current) {
                      playTrackedRef.current = true;
                      trackUmamiEvent('Teaser-Video abgespielt', {
                        sprache: resolved.audioLang,
                        ...(video.trackLabel ? { video: video.trackLabel } : {}),
                      });
                    }
                  }}
                  onError={(e) => {
                    const el = e.currentTarget;
                    const err = el.error;
                    if (err?.code === 1) return;
                    setPlaybackError({
                      code: err?.code,
                      message: err?.message,
                      networkState: el.networkState,
                      readyState: el.readyState,
                    });
                  }}
                  class="w-full aspect-video block bg-slate-950"
                >
                  <source src={resolved.src} type="video/mp4" />
                  {(['en', 'de', 'fr', 'pl'] as const).map((lang) => {
                    const trackSrc = resolved.subtitles[lang];
                    if (!trackSrc) return null;
                    const isDefault =
                      (pubLocale === 'fr' && lang === 'fr') ||
                      (pubLocale === 'pl' && lang === 'pl') ||
                      (pubLocale === 'en' && resolved.audioLang === 'de' && lang === 'en') ||
                      (pubLocale === 'de' && resolved.audioLang === 'en' && lang === 'de') ||
                      (isEn && !video.variants && lang === 'en');
                    return (
                      <track
                        key={`${resolved.src}-${lang}`}
                        kind="subtitles"
                        src={trackSrc}
                        srcLang={lang}
                        label={SUBTITLE_LABELS[lang]}
                        default={isDefault}
                      />
                    );
                  })}
                </video>
                {playbackError && (
                  <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 bg-slate-950/90 text-center text-white">
                    <p class="text-sm font-semibold">
                      {pickPublic(
                        {
                          de: 'Das Video konnte in diesem Fenster nicht abgespielt werden.',
                          en: 'Video could not be played in this modal.',
                          fr: 'La vidéo n’a pas pu être lue dans cette fenêtre.',
                          pl: 'Nie udało się odtworzyć wideo w tym oknie.',
                        },
                        pubLocale,
                      )}
                    </p>
                    <p class="text-[11px] font-mono text-slate-300/90">
                      {`err=${playbackError.code ?? '?'} · net=${playbackError.networkState ?? '?'} · ready=${playbackError.readyState ?? '?'}${playbackError.message ? ` · ${playbackError.message}` : ''}`}
                    </p>
                    <div class="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPlaybackError(null);
                          videoRef.current?.load();
                        }}
                        class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                      >
                        {pickPublic(
                          { de: 'Erneut versuchen', en: 'Retry', fr: 'Réessayer', pl: 'Spróbuj ponownie' },
                          pubLocale,
                        )}
                      </button>
                      <a
                        href={resolved.src}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                      >
                        {pickPublic(
                          {
                            de: 'Video direkt öffnen ↗',
                            en: 'Open video directly ↗',
                            fr: 'Ouvrir la vidéo directement ↗',
                            pl: 'Otwórz wideo bezpośrednio ↗',
                          },
                          pubLocale,
                        )}
                      </a>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Fußzeile mit Kurzbeschreibung & Direkt-CTAs */}
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
            <div class="space-y-1">
              <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic(
                  {
                    de:
                      video.descriptionDe ??
                      'Lokale Szene, Europa & weltweit, Konfliktplanung, Flyer-Upload & DE/EN in unter 2 Minuten.',
                    en:
                      video.descriptionEn ??
                      'Local scene, Europe & worldwide, overlap planner, flyer upload & DE/EN in under 2 minutes.',
                    fr: 'Scène locale, Europe & monde, planification sans conflits et ajout par flyer en moins de 2 minutes.',
                    pl: 'Lokalna scena, Europa i świat, planer bez kolizji i dodawanie przez ulotkę w mniej niż 2 minuty.',
                  },
                  pubLocale,
                )}
              </p>
              {!isIphone && (
                <a
                  href={video.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  {pickPublic(
                    {
                      de: 'Spielt nicht ab? Video direkt öffnen ↗',
                      en: 'Playback issue? Open video directly ↗',
                      fr: 'Problème de lecture ? Ouvrir la vidéo ↗',
                      pl: 'Problem z odtwarzaniem? Otwórz wideo ↗',
                    },
                    pubLocale,
                  )}
                </a>
              )}
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleJumpToEvents}
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
              >
                <span>
                  {pickPublic(
                    {
                      de: 'Zu den Terminen ↓',
                      en: 'Browse events ↓',
                      fr: 'Voir les événements ↓',
                      pl: 'Przeglądaj wydarzenia ↓',
                    },
                    pubLocale,
                  )}
                </span>
              </button>
              {onOpenSubmitModal && (
                <button
                  type="button"
                  onClick={handleOpenSubmit}
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <span>
                    {pickPublic(
                      {
                        de: '+ Veranstaltung melden',
                        en: '+ Submit event',
                        fr: '+ Ajouter un événement',
                        pl: '+ Dodaj wydarzenie',
                      },
                      pubLocale,
                    )}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TeaserVideoBannerProps {
  video: TeaserVideoConfig | undefined;
  onOpenModal: () => void;
  secondaryVideo?: TeaserVideoConfig;
  onOpenSecondaryModal?: () => void;
}

/**
 * Zweit-Anker direkt über #geschichte („Was ist West Coast Swing?“).
 */
export function TeaserVideoBanner({
  video,
  onOpenModal,
  secondaryVideo,
  onOpenSecondaryModal,
}: TeaserVideoBannerProps) {
  const pubLocale = getCurrentPublicLocale();
  if (!video) return null;

  const handleOpen = () => {
    trackUmamiEvent('Teaser-Video öffnen', { position: 'Geschichte' });
    onOpenModal();
  };

  if (secondaryVideo && onOpenSecondaryModal) {
    const handleOpenSecondary = () => {
      trackUmamiEvent('Teaser-Video öffnen', { position: 'Geschichte-WhatsApp' });
      onOpenSecondaryModal();
    };

    return (
      <section
        id="kurz-tour"
        aria-labelledby="kurz-tour-heading"
        class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-2"
      >
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <p class="text-[11px] font-extrabold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
              {pickPublic(
                {
                  de: 'Video-Touren & Tipps',
                  en: 'Video tours & tips',
                  fr: 'Vidéos & astuces',
                  pl: 'Wideo i wskazówki',
                },
                pubLocale,
              )}
            </p>
            <h2
              id="kurz-tour-heading"
              class="text-lg sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-snug"
            >
              {pickPublic(
                {
                  de: 'Kurz erklärt – in unter 2 Minuten',
                  en: 'Explained in under 2 minutes',
                  fr: 'Expliqué en moins de 2 minutes',
                  pl: 'Wyjaśnione w mniej niż 2 minuty',
                },
                pubLocale,
              )}
            </h2>
          </div>
          <span class="self-start sm:self-auto inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
            {pickPublic(
              {
                de: '100 % cookie-frei · DE / EN-UT',
                en: '100% cookie-free · EN subtitles',
                fr: '100 % sans cookies · sous-titres EN',
                pl: '100% bez ciasteczek · napisy EN',
              },
              pubLocale,
            )}
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* Karte 1: Plattform-Kurz-Tour */}
          <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/95 border border-wcsPink-500/25 dark:border-wcsPink-500/30 shadow-sm overflow-hidden flex flex-col">
            <button
              type="button"
              id="open-teaser-video-banner-thumb"
              onClick={handleOpen}
              aria-label={pickPublic(
                {
                  de: `Kurz-Tour-Video abspielen (${video.durationStamp} Min)`,
                  en: `Play Quick Tour video (${video.durationStamp} min)`,
                  fr: `Lire la visite rapide (${video.durationStamp} min)`,
                  pl: `Odtwórz krótki przewodnik (${video.durationStamp} min)`,
                },
                pubLocale,
              )}
              class="group relative w-full aspect-video bg-slate-950 overflow-hidden cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wcsPink-500"
            >
              <img
                src={video.poster}
                alt={pickPublic(
                  {
                    de: `Video-Vorschau: ${ACTIVE_BRAND.title} Kurz-Tour`,
                    en: `Video preview: ${ACTIVE_BRAND.title} Quick Tour`,
                    fr: `Aperçu vidéo : ${ACTIVE_BRAND.title}`,
                    pl: `Podgląd wideo: ${ACTIVE_BRAND.title}`,
                  },
                  pubLocale,
                )}
                loading="lazy"
                decoding="async"
                class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span
                aria-hidden="true"
                class="absolute left-3 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-wcsPink-500/95 group-hover:bg-wcsPink-600 text-white text-xs font-extrabold shadow-lg border border-white/80 transition-colors"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5.14v14l11-7-11-7Z" />
                </svg>
                <span>
                  {pickPublic({ de: 'Abspielen', en: 'Play', fr: 'Lire', pl: 'Odtwórz' }, pubLocale)}
                </span>
              </span>
              <span class="absolute right-3 bottom-3 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
                {video.durationStamp}
              </span>
            </button>
            <div class="p-4 sm:p-5 space-y-1.5 flex-1">
              <p class="text-[11px] font-extrabold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                {pickPublic(
                  {
                    de: 'Plattform-Überblick',
                    en: 'Platform Overview',
                    fr: 'Aperçu de la plateforme',
                    pl: 'Przegląd platformy',
                  },
                  pubLocale,
                )}
              </p>
              <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                <button
                  type="button"
                  id="open-teaser-video-banner-btn"
                  onClick={handleOpen}
                  class="text-left hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                >
                  {pickPublic(
                    {
                      de:
                        ACTIVE_BRAND.id === 'sugarpush'
                          ? `${ACTIVE_BRAND.title} Kurz-Tour`
                          : 'WCS Hannover & Region Kurz-Tour',
                      en: `${ACTIVE_BRAND.title} Quick Tour`,
                      fr: `${ACTIVE_BRAND.title} – Visite rapide`,
                      pl: `${ACTIVE_BRAND.title} – Krótki przewodnik`,
                    },
                    pubLocale,
                  )}
                </button>
              </h3>
              <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic(
                  {
                    de: 'Event-Liste, Karte, Kalender-Abo, Pro- & WSDC-Festivals sowie Flyer-Upload.',
                    en: 'Local socials & classes, Pro Events, WSDC festivals, conflict planner & flyer upload.',
                    fr: 'Soirées locales & cours, événements Pro, festivals WSDC, planificateur & import de flyer.',
                    pl: 'Lokalne imprezy i kursy, wydarzenia Pro, festiwale WSDC, planer i przesyłanie ulotek.',
                  },
                  pubLocale,
                )}
              </p>
            </div>
          </article>

          {/* Karte 2: WhatsApp-Text in 10 Sekunden */}
          <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/95 border border-emerald-500/40 dark:border-emerald-500/45 shadow-sm overflow-hidden flex flex-col">
            <button
              type="button"
              id="open-whatsapp-video-banner-thumb"
              onClick={handleOpenSecondary}
              aria-label={pickPublic(
                {
                  de: `WhatsApp-Erklärvideo abspielen (${secondaryVideo.durationStamp} Min)`,
                  en: `Play WhatsApp digest video (${secondaryVideo.durationStamp} min)`,
                  fr: `Lire la vidéo WhatsApp (${secondaryVideo.durationStamp} min)`,
                  pl: `Odtwórz wideo o WhatsApp (${secondaryVideo.durationStamp} min)`,
                },
                pubLocale,
              )}
              class="group relative w-full aspect-video bg-slate-950 overflow-hidden cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <img
                src={secondaryVideo.poster}
                alt={pickPublic(
                  {
                    de: 'Video-Vorschau: WhatsApp-Text in 10 Sekunden teilen',
                    en: 'Video preview: Share WhatsApp event digests in 10 seconds',
                    fr: 'Aperçu vidéo : partager sur WhatsApp en 10 secondes',
                    pl: 'Podgląd wideo: udostępnianie na WhatsApp w 10 sekund',
                  },
                  pubLocale,
                )}
                loading="lazy"
                decoding="async"
                class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span class="absolute right-3 top-3 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                {pickPublic({ de: 'Neu', en: 'New', fr: 'Nouveau', pl: 'Nowe' }, pubLocale)}
              </span>
              <span
                aria-hidden="true"
                class="absolute left-3 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600/95 group-hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg border border-white/80 transition-colors"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5.14v14l11-7-11-7Z" />
                </svg>
                <span>
                  {pickPublic({ de: 'Abspielen', en: 'Play', fr: 'Lire', pl: 'Odtwórz' }, pubLocale)}
                </span>
              </span>
              <span class="absolute right-3 bottom-3 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
                {secondaryVideo.durationStamp}
              </span>
            </button>
            <div class="p-4 sm:p-5 space-y-1.5 flex-1">
              <p class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {pickPublic(
                  {
                    de: secondaryVideo.badgeDe ?? 'Teilen & Community',
                    en: secondaryVideo.badgeEn ?? 'Sharing & Community',
                    fr: 'Partage & Communauté',
                    pl: 'Udostępnianie i społeczność',
                  },
                  pubLocale,
                )}
              </p>
              <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                <button
                  type="button"
                  id="open-whatsapp-video-banner-btn"
                  onClick={handleOpenSecondary}
                  class="text-left hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {pickPublic(
                    {
                      de: secondaryVideo.titleDe ?? 'WhatsApp-Text in 10 Sekunden teilen',
                      en: secondaryVideo.titleEn ?? 'Share WhatsApp event digests in 10 seconds',
                      fr: 'Partager un résumé WhatsApp en 10 secondes',
                      pl: 'Udostępnij podsumowanie na WhatsApp w 10 sekund',
                    },
                    pubLocale,
                  )}
                </button>
              </h3>
              <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic(
                  {
                    de: 'Standort & Umkreis (z. B. Bielefeld), Einzel-Links für E-Mail & Favoriten-Bonus.',
                    en: 'Location & radius (e.g. Bielefeld), individual links for email & favorites bonus.',
                    fr: 'Lieu & rayon, liens individuels pour e-mail et favoris.',
                    pl: 'Miasto i promień, osobne linki do e-maila oraz ulubione.',
                  },
                  pubLocale,
                )}
              </p>
            </div>
          </article>
        </div>
      </section>
    );
  }

  const bannerVariant = resolveTeaserVariant(video, pubLocale);

  return (
    <section
      id="kurz-tour"
      aria-labelledby="kurz-tour-heading"
      class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-2"
    >
      <div class="rounded-3xl bg-gradient-to-br from-white via-wcsNavy-50/90 to-wcsPink-50/70 dark:from-wcsNavy-800/95 dark:via-wcsNavy-800/90 dark:to-wcsNavy-900 border border-wcsPink-500/30 dark:border-wcsPink-500/35 shadow-sm p-4 sm:p-6 grid grid-cols-1 md:grid-cols-[20rem_minmax(0,1fr)] lg:grid-cols-[22rem_minmax(0,1fr)] gap-5 sm:gap-6 items-center">
        {/* Klickbare 16:9-Poster-Vorschau */}
        <button
          type="button"
          id="open-teaser-video-banner-thumb"
          onClick={handleOpen}
          aria-label={pickPublic(
            {
              de: `Kurz-Tour-Video abspielen (${bannerVariant.durationStamp} Min)`,
              en: `Play Quick Tour video (${bannerVariant.durationStamp} min)`,
              fr: `Lire la visite rapide (${bannerVariant.durationStamp} min)`,
              pl: `Odtwórz krótki przewodnik (${bannerVariant.durationStamp} min)`,
            },
            pubLocale,
          )}
          class="group relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-950 shadow-md ring-1 ring-black/10 dark:ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wcsPink-500 cursor-pointer text-left"
        >
          <img
            src={bannerVariant.poster}
            alt={pickPublic(
              {
                de: `Video-Vorschau: ${ACTIVE_BRAND.title} Kurz-Tour`,
                en: `Video preview: ${ACTIVE_BRAND.title} Quick Tour`,
                fr: `Aperçu vidéo : ${ACTIVE_BRAND.title}`,
                pl: `Podgląd wideo: ${ACTIVE_BRAND.title}`,
              },
              pubLocale,
            )}
            loading="lazy"
            decoding="async"
            class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <span
            aria-hidden="true"
            class="absolute inset-0 bg-slate-950/20 group-hover:bg-slate-950/10 transition-colors flex items-center justify-center"
          >
            <span class="w-14 h-14 rounded-full bg-wcsPink-500/95 group-hover:bg-wcsPink-600 group-hover:scale-105 transition-all border-[3px] border-white shadow-lg flex items-center justify-center text-white pl-1">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.14v14l11-7-11-7Z" />
              </svg>
            </span>
          </span>
          <span class="absolute right-2.5 bottom-2.5 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
            {bannerVariant.durationStamp}
          </span>
        </button>

        {/* Text & Play-CTA */}
        <div class="space-y-2.5 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400">
              {pickPublic(
                {
                  de: 'Neu hier? · Video-Kurz-Tour',
                  en: 'New here? · Video Quick Tour',
                  fr: 'Nouveau ici ? · Visite vidéo',
                  pl: 'Nowy tutaj? · Przewodnik wideo',
                },
                pubLocale,
              )}
            </span>
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
              {pickPublic(
                {
                  de: '100 % cookie-frei · HTML5',
                  en: '100% cookie-free · EN subtitles',
                  fr: '100 % sans cookies · sous-titres EN',
                  pl: '100% bez ciasteczek · napisy EN',
                },
                pubLocale,
              )}
            </span>
          </div>

          <h2
            id="kurz-tour-heading"
            class="text-lg sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-snug"
          >
            {pickPublic(
              {
                de: `${ACTIVE_BRAND.title} in unter 2 Minuten`,
                en: `${ACTIVE_BRAND.title} in under 2 minutes`,
                fr: `${ACTIVE_BRAND.title} en moins de 2 minutes`,
                pl: `${ACTIVE_BRAND.title} w mniej niż 2 minuty`,
              },
              pubLocale,
            )}
          </h2>

          <p class="text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
            {pickPublic(
              {
                de: 'Entdecke lokale Socials & Kurse, schalte Pro-Events und WSDC-Festivals in Europa oder weltweit dazu, erkenne Termin-Konflikte sofort und melde eigene Events per Flyer-Upload – kostenlos & werbefrei.',
                en: 'Discover local socials & classes, add Pro Events and WSDC festivals across Europe or worldwide, spot date overlaps instantly, and submit events via flyer drag & drop – free and ad-free.',
                fr: 'Découvrez les soirées & cours locaux, les événements Pro et festivals WSDC en Europe ou dans le monde, repérez les chevauchements et ajoutez vos événements par flyer – gratuit et sans pub.',
                pl: 'Odkryj lokalne imprezy i kursy, wydarzenia Pro i festiwale WSDC w Europie i na świecie, wykrywaj kolizje terminów i dodawaj wydarzenia przez ulotkę – za darmo i bez reklam.',
              },
              pubLocale,
            )}
          </p>

          <div class="pt-1">
            <button
              type="button"
              id="open-teaser-video-banner-btn"
              onClick={handleOpen}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors cursor-pointer"
            >
              <svg class="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.14v14l11-7-11-7Z" />
              </svg>
              <span>
                {pickPublic(
                  {
                    de: 'Kurz-Tour abspielen',
                    en: 'Play Quick Tour',
                    fr: 'Lancer la visite rapide',
                    pl: 'Odtwórz krótki przewodnik',
                  },
                  pubLocale,
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
