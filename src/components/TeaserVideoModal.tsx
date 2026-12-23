import { useEffect, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import type { TeaserVideoConfig } from '../brands/types.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getCurrentLocale } from '../lib/i18n.ts';

interface TeaserVideoModalProps {
  open: boolean;
  video: TeaserVideoConfig | undefined;
  onClose: () => void;
  onOpenSubmitModal?: () => void;
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iP(hone|od|ad)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Cookie-freies HTML5-Video-Modal für die Kurz-Tour auf wcs-hannover.de
 * (Medien über Cloudflare R2; <video> wird erst beim Öffnen gemountet -> 0 KB beim Seitenaufruf).
 */
export function TeaserVideoModal({
  open,
  video,
  onClose,
  onOpenSubmitModal,
}: TeaserVideoModalProps) {
  const locale = getCurrentLocale();
  const isEn = locale === 'en';
  const isIos = isIosDevice();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playTrackedRef = useRef(false);
  const [playbackError, setPlaybackError] = useState<{
    code?: number;
    message?: string;
    networkState?: number;
    readyState?: number;
  } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      playTrackedRef.current = false;
      setPlaybackError(null);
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
  }, [open, video?.src]);

  if (!open || !video) return null;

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
                {isEn
                  ? `${video.badgeEn ?? 'Quick Tour'} · ${video.durationStamp} min`
                  : `${video.badgeDe ?? 'Kurz-Tour'} · ${video.durationStamp} Min`}
              </span>
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200/80 dark:border-slate-700">
                {isEn ? '100% cookie-free · HTML5' : '100 % cookie-frei · HTML5'}
              </span>
              {video.subtitlesEn && (
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/12 text-sky-700 dark:text-sky-300">
                  CC: DE / EN
                </span>
              )}
            </div>
            <h3
              id="teaser-video-modal-title"
              class="text-base sm:text-xl font-extrabold text-wcsNavy-900 dark:text-white leading-snug"
            >
              {isEn
                ? (video.titleEn ??
                  (ACTIVE_BRAND.id === 'sugarpush'
                    ? `How ${ACTIVE_BRAND.title} works`
                    : 'How West Coast Swing Hannover works'))
                : (video.titleDe ??
                  (ACTIVE_BRAND.id === 'sugarpush'
                    ? `So funktioniert ${ACTIVE_BRAND.title}`
                    : 'So funktioniert West Coast Swing Hannover'))}
            </h3>
          </div>

          <button
            type="button"
            id="close-teaser-video-modal"
            onClick={handleClose}
            aria-label={isEn ? 'Close video' : 'Video schließen'}
            class="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-600 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* HTML5-Video-Player (auf iOS Direkt-Play-Link statt eingebettetem <video>, da WKWebView nach dem ersten Schließen stumm bleibt) */}
        <div class="p-4 sm:p-6 space-y-4">
          <div class="relative rounded-2xl overflow-hidden bg-slate-950 shadow-lg ring-1 ring-black/10 dark:ring-white/10">
            {isIos ? (
              <a
                id="teaser-video-player"
                href={video.src}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (!playTrackedRef.current) {
                    playTrackedRef.current = true;
                    trackUmamiEvent('Teaser-Video abgespielt', {
                      sprache: locale,
                      ...(video.trackLabel ? { video: video.trackLabel } : {}),
                    });
                  }
                }}
                aria-label={
                  isEn
                    ? `Play video in iOS player (${video.durationStamp} min)`
                    : `Video im iOS-Player abspielen (${video.durationStamp} Min)`
                }
                class="group relative block w-full aspect-video bg-slate-950 overflow-hidden"
              >
                <img
                  src={video.poster}
                  alt={
                    isEn
                      ? `Video preview: ${ACTIVE_BRAND.title}`
                      : `Video-Vorschau: ${ACTIVE_BRAND.title}`
                  }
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
                    {isEn ? 'Play in iOS player ↗' : 'Im iOS-Player abspielen ↗'}
                  </span>
                </span>
                <span class="absolute right-2.5 bottom-2.5 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
                  {video.durationStamp}
                </span>
              </a>
            ) : (
              <>
                <video
                  ref={videoRef}
                  id="teaser-video-player"
                  key={video.src}
                  controls
                  preload="metadata"
                  playsInline
                  crossOrigin={isEn && video.subtitlesEn ? 'anonymous' : undefined}
                  poster={video.poster}
                  onPlay={() => {
                    setPlaybackError(null);
                    if (!playTrackedRef.current) {
                      playTrackedRef.current = true;
                      trackUmamiEvent('Teaser-Video abgespielt', {
                        sprache: locale,
                        ...(video.trackLabel ? { video: video.trackLabel } : {}),
                      });
                    }
                  }}
                  onError={(e) => {
                    const el = e.currentTarget;
                    const err = el.error;
                    // Code 1 (MEDIA_ERR_ABORTED) tritt z. B. beim Schließen/Wechseln auf -> kein Fehlerbild zeigen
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
                  <source src={video.src} type="video/mp4" />
                  {video.subtitlesEn && (
                    <track
                      kind="subtitles"
                      src={video.subtitlesEn}
                      srcLang="en"
                      label="English"
                      default={isEn}
                    />
                  )}
                </video>
                {playbackError && (
                  <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 bg-slate-950/90 text-center text-white">
                    <p class="text-sm font-semibold">
                      {isEn
                        ? 'Video could not be played in this modal.'
                        : 'Das Video konnte in diesem Fenster nicht abgespielt werden.'}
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
                        {isEn ? 'Retry' : 'Erneut versuchen'}
                      </button>
                      <a
                        href={video.src}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                      >
                        {isEn ? 'Open video directly ↗' : 'Video direkt öffnen ↗'}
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
                {isEn
                  ? (video.descriptionEn ??
                    'Local scene, Europe & worldwide, overlap planner, flyer upload & DE/EN in under 2 minutes.')
                  : (video.descriptionDe ??
                    'Lokale Szene, Europa & weltweit, Konfliktplanung, Flyer-Upload & DE/EN in unter 2 Minuten.')}
              </p>
              {!isIos && (
                <a
                  href={video.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  {isEn ? 'Playback issue? Open video directly ↗' : 'Spielt nicht ab? Video direkt öffnen ↗'}
                </a>
              )}
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleJumpToEvents}
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
              >
                <span>{isEn ? 'Browse events ↓' : 'Zu den Terminen ↓'}</span>
              </button>
              {onOpenSubmitModal && (
                <button
                  type="button"
                  onClick={handleOpenSubmit}
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <span>{isEn ? '+ Submit event' : '+ Veranstaltung melden'}</span>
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
 * Zweit-Anker direkt über #geschichte („Was ist West Coast Swing?“):
 * Mit secondaryVideo als ruhiges 2er-Grid („Kurz erklärt – in unter 2 Minuten“),
 * Play-Button bewusst unten links, damit Thumbnail-Texte komplett lesbar bleiben.
 */
export function TeaserVideoBanner({
  video,
  onOpenModal,
  secondaryVideo,
  onOpenSecondaryModal,
}: TeaserVideoBannerProps) {
  const locale = getCurrentLocale();
  const isEn = locale === 'en';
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
              {isEn ? 'Video tours & tips' : 'Video-Touren & Tipps'}
            </p>
            <h2
              id="kurz-tour-heading"
              class="text-lg sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-snug"
            >
              {isEn ? 'Explained in under 2 minutes' : 'Kurz erklärt – in unter 2 Minuten'}
            </h2>
          </div>
          <span class="self-start sm:self-auto inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
            {isEn ? '100% cookie-free · EN subtitles' : '100 % cookie-frei · DE / EN-UT'}
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* Karte 1: Plattform-Kurz-Tour */}
          <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/95 border border-wcsPink-500/25 dark:border-wcsPink-500/30 shadow-sm overflow-hidden flex flex-col">
            <button
              type="button"
              id="open-teaser-video-banner-thumb"
              onClick={handleOpen}
              aria-label={
                isEn
                  ? `Play Quick Tour video (${video.durationStamp} min)`
                  : `Kurz-Tour-Video abspielen (${video.durationStamp} Min)`
              }
              class="group relative w-full aspect-video bg-slate-950 overflow-hidden cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wcsPink-500"
            >
              <img
                src={video.poster}
                alt={
                  isEn
                    ? `Video preview: ${ACTIVE_BRAND.title} Quick Tour`
                    : `Video-Vorschau: ${ACTIVE_BRAND.title} Kurz-Tour`
                }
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
                <span>{isEn ? 'Play' : 'Abspielen'}</span>
              </span>
              <span class="absolute right-3 bottom-3 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
                {video.durationStamp}
              </span>
            </button>
            <div class="p-4 sm:p-5 space-y-1.5 flex-1">
              <p class="text-[11px] font-extrabold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                {isEn ? 'Platform Overview' : 'Plattform-Überblick'}
              </p>
              <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                <button
                  type="button"
                  id="open-teaser-video-banner-btn"
                  onClick={handleOpen}
                  class="text-left hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                >
                  {isEn
                    ? `${ACTIVE_BRAND.title} Quick Tour`
                    : ACTIVE_BRAND.id === 'sugarpush'
                      ? `${ACTIVE_BRAND.title} Kurz-Tour`
                      : 'WCS Hannover & Region Kurz-Tour'}
                </button>
              </h3>
              <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? 'Local socials & classes, Pro Events, WSDC festivals, conflict planner & flyer upload.'
                  : 'Event-Liste, Karte, Kalender-Abo, Pro- & WSDC-Festivals sowie Flyer-Upload.'}
              </p>
            </div>
          </article>

          {/* Karte 2: WhatsApp-Text in 10 Sekunden */}
          <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/95 border border-emerald-500/40 dark:border-emerald-500/45 shadow-sm overflow-hidden flex flex-col">
            <button
              type="button"
              id="open-whatsapp-video-banner-thumb"
              onClick={handleOpenSecondary}
              aria-label={
                isEn
                  ? `Play WhatsApp digest video (${secondaryVideo.durationStamp} min)`
                  : `WhatsApp-Erklärvideo abspielen (${secondaryVideo.durationStamp} Min)`
              }
              class="group relative w-full aspect-video bg-slate-950 overflow-hidden cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <img
                src={secondaryVideo.poster}
                alt={
                  isEn
                    ? 'Video preview: Share WhatsApp event digests in 10 seconds'
                    : 'Video-Vorschau: WhatsApp-Text in 10 Sekunden teilen'
                }
                loading="lazy"
                decoding="async"
                class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span class="absolute right-3 top-3 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                {isEn ? 'New' : 'Neu'}
              </span>
              <span
                aria-hidden="true"
                class="absolute left-3 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600/95 group-hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg border border-white/80 transition-colors"
              >
                <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5.14v14l11-7-11-7Z" />
                </svg>
                <span>{isEn ? 'Play' : 'Abspielen'}</span>
              </span>
              <span class="absolute right-3 bottom-3 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[11px] font-extrabold tabular-nums">
                {secondaryVideo.durationStamp}
              </span>
            </button>
            <div class="p-4 sm:p-5 space-y-1.5 flex-1">
              <p class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {isEn
                  ? (secondaryVideo.badgeEn ?? 'Sharing & Community')
                  : (secondaryVideo.badgeDe ?? 'Teilen & Community')}
              </p>
              <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                <button
                  type="button"
                  id="open-whatsapp-video-banner-btn"
                  onClick={handleOpenSecondary}
                  class="text-left hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {isEn
                    ? (secondaryVideo.titleEn ?? 'Share WhatsApp event digests in 10 seconds')
                    : (secondaryVideo.titleDe ?? 'WhatsApp-Text in 10 Sekunden teilen')}
                </button>
              </h3>
              <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? 'Location & radius (e.g. Bielefeld), individual links for email & favorites bonus.'
                  : 'Standort & Umkreis (z. B. Bielefeld), Einzel-Links für E-Mail & Favoriten-Bonus.'}
              </p>
            </div>
          </article>
        </div>
      </section>
    );
  }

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
          aria-label={
            isEn
              ? `Play Quick Tour video (${video.durationStamp} min)`
              : `Kurz-Tour-Video abspielen (${video.durationStamp} Min)`
          }
          class="group relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-950 shadow-md ring-1 ring-black/10 dark:ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wcsPink-500 cursor-pointer text-left"
        >
          <img
            src={video.poster}
            alt={
              isEn
                ? `Video preview: ${ACTIVE_BRAND.title} Quick Tour`
                : `Video-Vorschau: ${ACTIVE_BRAND.title} Kurz-Tour`
            }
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
            {video.durationStamp}
          </span>
        </button>

        {/* Text & Play-CTA */}
        <div class="space-y-2.5 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400">
              {isEn ? 'New here? · Video Quick Tour' : 'Neu hier? · Video-Kurz-Tour'}
            </span>
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
              {isEn ? '100% cookie-free · EN subtitles' : '100 % cookie-frei · HTML5'}
            </span>
          </div>

          <h2
            id="kurz-tour-heading"
            class="text-lg sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-snug"
          >
            {isEn
              ? `${ACTIVE_BRAND.title} in under 2 minutes`
              : `${ACTIVE_BRAND.title} in unter 2 Minuten`}
          </h2>

          <p class="text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
            {isEn
              ? 'Discover local socials & classes, add Pro Events and WSDC festivals across Europe or worldwide, spot date overlaps instantly, and submit events via flyer drag & drop – free and ad-free.'
              : 'Entdecke lokale Socials & Kurse, schalte Pro-Events und WSDC-Festivals in Europa oder weltweit dazu, erkenne Termin-Konflikte sofort und melde eigene Events per Flyer-Upload – kostenlos & werbefrei.'}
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
              <span>{isEn ? 'Play Quick Tour' : 'Kurz-Tour abspielen'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
