import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetAnalyticsForTests,
  buildInlineReadEngagementScript,
  buildUmamiScriptTag,
  derivePageEngagementArea,
  flushUmamiQueue,
  initReadEngagementTracking,
  isUmamiEnabledForBuild,
  READ_ENGAGEMENT_EVENT_NAME,
  READ_ENGAGEMENT_SCROLL_MIN_MS,
  READ_ENGAGEMENT_VISIBLE_MS,
  trackUmamiEvent,
} from './analytics.ts';

function createMockWindow(pathname = '/') {
  const listeners = new Map<string, Set<EventListener>>();
  const docListeners = new Map<string, Set<EventListener>>();
  let visibilityState: DocumentVisibilityState = 'visible';

  const mockWindow = {
    location: { pathname },
    innerHeight: 800,
    scrollY: 0,
    umami: undefined as { track: ReturnType<typeof vi.fn> } | undefined,
    addEventListener(type: string, fn: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: EventListener) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type: string) {
      for (const fn of listeners.get(type) ?? []) {
        fn(new Event(type));
      }
    },
  };

  const mockDocument = {
    get visibilityState() {
      return visibilityState;
    },
    setVisibility(state: DocumentVisibilityState) {
      visibilityState = state;
      for (const fn of docListeners.get('visibilitychange') ?? []) {
        fn(new Event('visibilitychange'));
      }
    },
    documentElement: {
      scrollHeight: 2000,
      scrollTop: 0,
    },
    addEventListener(type: string, fn: EventListener) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: EventListener) {
      docListeners.get(type)?.delete(fn);
    },
  };

  return { mockWindow, mockDocument };
}

describe('buildUmamiScriptTag', () => {
  it('renders centralized Umami tag with exclude-hash and performance enabled by default', () => {
    const tag = buildUmamiScriptTag({
      websiteId: 'test-id',
      domains: 'www.wcs-hannover.de,wcs-hannover.de',
    });

    expect(tag).toBe(
      '<script defer src="https://cloud.umami.is/script.js" data-website-id="test-id" data-domains="www.wcs-hannover.de,wcs-hannover.de" data-exclude-hash="true" data-performance="true"></script>',
    );
  });

  it('returns empty string when websiteId is blank', () => {
    expect(buildUmamiScriptTag({ websiteId: '   ', domains: 'example.com' })).toBe('');
  });

  it('allows disabling excludeHash and performance explicitly', () => {
    const tag = buildUmamiScriptTag({
      websiteId: 'id-1',
      domains: 'sugarpush.dance',
      excludeHash: false,
      performance: false,
    });
    expect(tag).not.toContain('data-exclude-hash');
    expect(tag).not.toContain('data-performance');
  });
});

describe('buildInlineReadEngagementScript', () => {
  it('includes event name, area label, and visibility guard', () => {
    const script = buildInlineReadEngagementScript('Detailseite');
    expect(script).toContain(READ_ENGAGEMENT_EVENT_NAME);
    expect(script).toContain('"Detailseite"');
    expect(script).toContain('zeit_15s');
    expect(script).toContain('scroll_50');
    expect(script).toContain('visibilitychange');
  });
});

describe('isUmamiEnabledForBuild', () => {
  const getEnv = () =>
    (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
  let originalBranch: string | undefined;

  beforeEach(() => {
    originalBranch = getEnv().CF_PAGES_BRANCH;
  });

  afterEach(() => {
    if (originalBranch === undefined) {
      delete getEnv().CF_PAGES_BRANCH;
    } else {
      getEnv().CF_PAGES_BRANCH = originalBranch;
    }
  });

  it('enables Umami when CF_PAGES_BRANCH is unset or main', () => {
    expect(isUmamiEnabledForBuild({})).toBe(true);
    expect(isUmamiEnabledForBuild({ CF_PAGES_BRANCH: '' })).toBe(true);
    expect(isUmamiEnabledForBuild({ CF_PAGES_BRANCH: 'main' })).toBe(true);
  });

  it('disables Umami and omits generated scripts on preview branches', () => {
    expect(isUmamiEnabledForBuild({ CF_PAGES_BRANCH: 'feat/preview-test' })).toBe(false);

    getEnv().CF_PAGES_BRANCH = 'feat/preview-test';
    expect(
      buildUmamiScriptTag({
        websiteId: 'test-id',
        domains: 'www.wcs-hannover.de,wcs-hannover.de',
      }),
    ).toBe('');
    expect(buildInlineReadEngagementScript('Detailseite')).toBe('');
  });
});

describe('derivePageEngagementArea', () => {
  it('maps DE and EN routes to consistent German area labels', () => {
    expect(derivePageEngagementArea('/')).toBe('Startseite');
    expect(derivePageEngagementArea('/en/')).toBe('Startseite');
    expect(derivePageEngagementArea('/de/events/')).toBe('Event-Liste');
    expect(derivePageEngagementArea('/en/planner/')).toBe('Planer');
    expect(derivePageEngagementArea('/kalender/')).toBe('Kalender');
    expect(derivePageEngagementArea('/en/map/')).toBe('Karte');
    expect(derivePageEngagementArea('/wsdc/')).toBe('WSDC');
    expect(derivePageEngagementArea('/pros/')).toBe('Pros');
    expect(derivePageEngagementArea('/insights/')).toBe('Insights');
    expect(derivePageEngagementArea('/de/insights/wsdc-progression/')).toBe('Insights');
    expect(derivePageEngagementArea('/fr/insights/wsdc-progression/')).toBe('Insights');
    expect(derivePageEngagementArea('/pl/insights/')).toBe('Insights');
    expect(derivePageEngagementArea('/bpm/')).toBe('BPM');
    expect(derivePageEngagementArea('/melden/')).toBe('Melden');
    expect(derivePageEngagementArea('/en/submit/')).toBe('Melden');
    expect(derivePageEngagementArea('/world-map/')).toBe('Weltkarte');
    expect(derivePageEngagementArea('/de/weltkarte/')).toBe('Weltkarte');
    expect(derivePageEngagementArea('/fr/')).toBe('Startseite');
    expect(derivePageEngagementArea('/pl/')).toBe('Startseite');
    expect(derivePageEngagementArea('/fr/pros/')).toBe('Pros');
    expect(derivePageEngagementArea('/pl/pros/benji-schwimmer/')).toBe('Pros');
    expect(derivePageEngagementArea('/fr/evenements/')).toBe('Event-Liste');
    expect(derivePageEngagementArea('/pl/wydarzenia/')).toBe('Event-Liste');
    expect(derivePageEngagementArea('/fr/carte-du-monde/')).toBe('Weltkarte');
    expect(derivePageEngagementArea('/pl/mapa-swiata/')).toBe('Weltkarte');
  });
});

describe('trackUmamiEvent queue & flush', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    _resetAnalyticsForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    _resetAnalyticsForTests();
  });

  it('buffers early events until window.umami.track becomes available', () => {
    const { mockWindow, mockDocument } = createMockWindow('/');
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);

    trackUmamiEvent('Early Event', { pos: 'hero' });
    trackUmamiEvent('Second Event');

    const track = vi.fn();
    mockWindow.umami = { track };

    vi.advanceTimersByTime(300);

    expect(track).toHaveBeenCalledTimes(2);
    expect(track).toHaveBeenNthCalledWith(1, 'Early Event', { pos: 'hero' });
    expect(track).toHaveBeenNthCalledWith(2, 'Second Event');
  });

  it('discards queue cleanly after max retry window when tracker is blocked', () => {
    const { mockWindow, mockDocument } = createMockWindow('/');
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);

    trackUmamiEvent('Blocked Event');
    vi.advanceTimersByTime(11_000);

    const track = vi.fn();
    mockWindow.umami = { track };
    expect(flushUmamiQueue()).toBe(0);
    expect(track).not.toHaveBeenCalled();
  });
});

describe('initReadEngagementTracking', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    _resetAnalyticsForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    _resetAnalyticsForTests();
  });

  it('fires once with zeit_15s after 15 seconds of visible reading', () => {
    const { mockWindow, mockDocument } = createMockWindow('/events/');
    const track = vi.fn();
    mockWindow.umami = { track };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);

    const cleanup = initReadEngagementTracking();
    vi.advanceTimersByTime(READ_ENGAGEMENT_VISIBLE_MS - 1);
    expect(track).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(READ_ENGAGEMENT_EVENT_NAME, {
      bereich: 'Event-Liste',
      trigger: 'zeit_15s',
    });

    // Does not fire again on scroll
    mockWindow.scrollY = 1000;
    mockWindow.dispatch('scroll');
    expect(track).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('pauses timer while tab is hidden and resumes when visible again', () => {
    const { mockWindow, mockDocument } = createMockWindow('/karte/');
    const track = vi.fn();
    mockWindow.umami = { track };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);

    const cleanup = initReadEngagementTracking();
    vi.advanceTimersByTime(8_000);
    mockDocument.setVisibility('hidden');
    vi.advanceTimersByTime(30_000);
    expect(track).not.toHaveBeenCalled();

    mockDocument.setVisibility('visible');
    vi.advanceTimersByTime(6_999);
    expect(track).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(READ_ENGAGEMENT_EVENT_NAME, {
      bereich: 'Karte',
      trigger: 'zeit_15s',
    });
    cleanup();
  });

  it('fires once with scroll_50 when scrolling past 50% after 5s visible', () => {
    const { mockWindow, mockDocument } = createMockWindow('/wsdc/');
    const track = vi.fn();
    mockWindow.umami = { track };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);

    const cleanup = initReadEngagementTracking();
    // Too early to count
    mockWindow.scrollY = 700;
    mockWindow.dispatch('scroll');
    expect(track).not.toHaveBeenCalled();

    vi.advanceTimersByTime(READ_ENGAGEMENT_SCROLL_MIN_MS);
    mockWindow.dispatch('scroll');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(READ_ENGAGEMENT_EVENT_NAME, {
      bereich: 'WSDC',
      trigger: 'scroll_50',
    });

    vi.advanceTimersByTime(30_000);
    expect(track).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('skips tracking on /admin/ routes', () => {
    const { mockWindow, mockDocument } = createMockWindow('/admin/');
    const track = vi.fn();
    mockWindow.umami = { track };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);

    const cleanup = initReadEngagementTracking();
    vi.advanceTimersByTime(30_000);
    expect(track).not.toHaveBeenCalled();
    cleanup();
  });
});
