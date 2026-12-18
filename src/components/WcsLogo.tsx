import { ACTIVE_BRAND } from '../lib/config.ts';
import { HannoverLogo, type LogoVariant } from '../brands/hannover/Logo.tsx';
import { SugarPushLogo } from '../brands/sugarpush/Logo.tsx';

interface WcsLogoProps {
  variant: LogoVariant;
}

export function WcsLogo({ variant }: WcsLogoProps) {
  if (ACTIVE_BRAND.id === 'sugarpush') {
    return <SugarPushLogo variant={variant} />;
  }
  return <HannoverLogo variant={variant} />;
}
