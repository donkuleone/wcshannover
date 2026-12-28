import { ACTIVE_BRAND } from '../lib/config.ts';
import type { PlannerFilterState } from '../lib/plannerFilter.ts';
import type { ThemeMode } from '../lib/theme.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';
import { HannoverHeroNextUp } from './HannoverHeroNextUp.tsx';
import { SugarPushHeroAB } from './SugarPushHeroAB.tsx';

interface HeroSectionProps {
  events: readonly WcsEvent[];
  loading: boolean;
  theme: ThemeMode;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onOpenWhatsAppModal?: () => void;
  onOpenBpmModal?: () => void;
  onOpenSubscribeModal?: () => void;
  onOpenTeaserVideoModal?: () => void;
  onShowLocalEvents?: (cityLabel?: string, radiusKm?: number) => void;
  activeCityKey?: string;
  activeCountry?: string;
  onApplyFilterPatch?: (
    patch: Partial<PlannerFilterState>,
    opts?: { scroll?: boolean; saveHomeCity?: string; viewMode?: 'list' | 'timeline' },
  ) => void;
  onResetHeroFilter?: () => void;
}

export function HeroSection(props: HeroSectionProps) {
  if (ACTIVE_BRAND.id === 'sugarpush') {
    return (
      <SugarPushHeroAB
        events={props.events}
        loading={props.loading}
        theme={props.theme}
        activeCityKey={props.activeCityKey}
        activeCountry={props.activeCountry}
        onApplyFilterPatch={props.onApplyFilterPatch}
        onResetHeroFilter={props.onResetHeroFilter}
        onOpenBpmModal={props.onOpenBpmModal}
        onOpenSubscribeModal={props.onOpenSubscribeModal}
        onOpenTeaserVideoModal={props.onOpenTeaserVideoModal}
        onShowLocalEvents={props.onShowLocalEvents}
      />
    );
  }
  return (
    <HannoverHeroNextUp
      events={props.events}
      loading={props.loading}
      theme={props.theme}
      onOpenCalendarMenu={props.onOpenCalendarMenu}
      onOpenWhatsAppModal={props.onOpenWhatsAppModal}
      onOpenBpmModal={props.onOpenBpmModal}
      onOpenSubscribeModal={props.onOpenSubscribeModal}
      onOpenTeaserVideoModal={props.onOpenTeaserVideoModal}
      onApplyFilterPatch={props.onApplyFilterPatch}
    />
  );
}
