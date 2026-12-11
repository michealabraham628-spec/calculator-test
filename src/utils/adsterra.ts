import type { PlanId } from './plans';

export type AdVariant = 'desktop' | 'mobile';
export type EntitlementStatus = 'loading' | 'verified' | 'error';

export interface AdsterraBannerUnit {
  variant: AdVariant;
  key: string;
  format: 'iframe';
  width: number;
  height: number;
  src: string;
}

export interface AdsterraWindowOptions {
  key: string;
  format: 'iframe';
  height: number;
  width: number;
  params: Record<string, unknown>;
}

export interface AdVisibilityInput {
  entitlementStatus: EntitlementStatus;
  adEligible: boolean;
  plan: PlanId;
  hasPendingPaymentVerification: boolean;
  requireDashboardVerification?: boolean;
  dashboardLoading?: boolean;
  dashboardLoaded?: boolean;
  dashboardPlan?: PlanId | null;
}

export const DESKTOP_AD_MIN_WIDTH = 820;

export const ADSTERRA_UNITS: Record<AdVariant, AdsterraBannerUnit> = {
  desktop: {
    variant: 'desktop',
    key: 'c69fdc66786e49addf9dc3759d96de8b',
    format: 'iframe',
    width: 728,
    height: 90,
    src: 'https://bauval.org/22/c69fdc66786e49addf9dc3759d96de8b',
  },
  mobile: {
    variant: 'mobile',
    key: '364edb20df21bdc440166f357d96de8b',
    format: 'iframe',
    width: 320,
    height: 50,
    src: 'https://bauval.org/22/364edb20df21bdc440166f357d96de8b',
  },
};

export function getAdUnitForViewportWidth(width: number): AdsterraBannerUnit {
  if (Number.isFinite(width) && width >= DESKTOP_AD_MIN_WIDTH) {
    return ADSTERRA_UNITS.desktop;
  }
  return ADSTERRA_UNITS.mobile;
}

export function shouldDisplayAds(input: AdVisibilityInput): boolean {
  if (input.entitlementStatus !== 'verified') return false;
  if (!input.adEligible) return false;
  if (input.plan !== 'free') return false;
  if (input.hasPendingPaymentVerification) return false;

  if (input.requireDashboardVerification) {
    if (input.dashboardLoading) return false;
    if (!input.dashboardLoaded) return false;
    if (input.dashboardPlan !== 'free') return false;
  }

  return true;
}

type WindowWithAtOptions = {
  atOptions?: AdsterraWindowOptions;
};

export function mountAdsterraBanner(
  container: HTMLElement,
  unit: AdsterraBannerUnit,
  doc: Document = document,
  win: WindowWithAtOptions = window as unknown as WindowWithAtOptions
): boolean {
  if (
    container.dataset.adsterraKey === unit.key &&
    container.querySelector(`script[data-adsterra-key="${unit.key}"]`)
  ) {
    return false;
  }

  const existingScripts = doc.querySelectorAll('script[data-adsterra-key]');
  existingScripts.forEach((node) => {
    if (node.parentNode) {
      node.parentNode.removeChild(node);
    }
  });

  container.innerHTML = '';
  container.dataset.adsterraKey = unit.key;

  win.atOptions = {
    key: unit.key,
    format: unit.format,
    height: unit.height,
    width: unit.width,
    params: {},
  };

  const script = doc.createElement('script');
  script.setAttribute('data-cfasync', 'false');
  script.setAttribute('data-adsterra-key', unit.key);
  script.setAttribute('data-adsterra-variant', unit.variant);
  script.async = false;
  script.src = unit.src;

  container.appendChild(script);
  return true;
}

export function cleanupAdsterraBanner(
  container: HTMLElement | null,
  doc: Document = document,
  win: WindowWithAtOptions = window as unknown as WindowWithAtOptions
): void {
  if (container) {
    container.innerHTML = '';
    delete container.dataset.adsterraKey;
  }

  const existingScripts = doc.querySelectorAll('script[data-adsterra-key]');
  existingScripts.forEach((node) => {
    if (node.parentNode) {
      node.parentNode.removeChild(node);
    }
  });

  if ('atOptions' in win) {
    delete win.atOptions;
  }
}
