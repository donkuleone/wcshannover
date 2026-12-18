import { HANNOVER_BRAND_CONFIG } from './hannover/config.ts';
import { SUGARPUSH_BRAND_CONFIG } from './sugarpush/config.ts';
import type { BrandConfig, BrandId } from './types.ts';

export type { BrandConfig, BrandFeatures, BrandId, BrandSeoConfig } from './types.ts';
export { HANNOVER_BRAND_CONFIG } from './hannover/config.ts';
export { SUGARPUSH_BRAND_CONFIG } from './sugarpush/config.ts';

export const BRAND_CONFIGS: Record<BrandId, BrandConfig> = {
  hannover: HANNOVER_BRAND_CONFIG,
  sugarpush: SUGARPUSH_BRAND_CONFIG,
};

export function resolveBrandId(raw?: string): BrandId {
  const normalized = String(raw || '').trim().toLowerCase();
  if (normalized === 'sugarpush' || normalized === 'hub') {
    return 'sugarpush';
  }
  return 'hannover';
}

export function getBrandConfig(brandId?: BrandId | string): BrandConfig {
  if (brandId) {
    return BRAND_CONFIGS[resolveBrandId(brandId)];
  }
  const viteBrand =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_BRAND
      : undefined;
  const nodeBrand = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env?.VITE_BRAND;
  return BRAND_CONFIGS[resolveBrandId(viteBrand ?? nodeBrand)];
}

export const ACTIVE_BRAND: BrandConfig = getBrandConfig();
