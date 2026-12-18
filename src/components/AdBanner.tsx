import { useEffect, useRef, useState } from 'react';
import {
  DESKTOP_AD_MIN_WIDTH,
  cleanupAdsterraBanner,
  getAdUnitForViewportWidth,
  mountAdsterraBanner,
  type AdsterraBannerUnit,
} from '../utils/adsterra';

export type AdPlacement = 'home' | 'calculator' | 'dashboard';

interface AdBannerProps {
  placement: AdPlacement;
  isEligible: boolean;
}

export function AdBanner({ placement, isEligible }: AdBannerProps) {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [unit, setUnit] = useState<AdsterraBannerUnit>(() =>
    getAdUnitForViewportWidth(
      typeof window !== 'undefined' ? window.innerWidth : 1024
    )
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncUnit = () => {
      const nextUnit = getAdUnitForViewportWidth(window.innerWidth);
      setUnit((prev) => (prev.key === nextUnit.key ? prev : nextUnit));
    };

    syncUnit();

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(`(min-width: ${DESKTOP_AD_MIN_WIDTH}px)`)
        : null;

    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', syncUnit);
        return () => mql.removeEventListener('change', syncUnit);
      }
      mql.addListener(syncUnit);
      return () => mql.removeListener(syncUnit);
    }

    window.addEventListener('resize', syncUnit);
    return () => window.removeEventListener('resize', syncUnit);
  }, []);

  useEffect(() => {
    const slotEl = slotRef.current;
    if (!isEligible || !slotEl) {
      cleanupAdsterraBanner(slotEl);
      return;
    }

    mountAdsterraBanner(slotEl, unit);

    return () => {
      cleanupAdsterraBanner(slotEl);
    };
  }, [isEligible, unit]);

  if (!isEligible) {
    return null;
  }

  const slotSizeClasses =
    unit.variant === 'desktop'
      ? 'w-[728px] max-w-full h-[90px]'
      : 'w-[320px] max-w-full h-[50px]';

  return (
    <aside
      aria-label="Advertisement"
      data-testid="adsterra-banner"
      data-ad-placement={placement}
      data-ad-variant={unit.variant}
      data-ad-key={unit.key}
      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 flex flex-col items-center"
    >
      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1 select-none">
        Advertisement
      </span>
      <div
        ref={slotRef}
        data-testid="adsterra-slot"
        className={`${slotSizeClasses} mx-auto flex items-center justify-center overflow-hidden rounded-lg bg-slate-50 dark:bg-slate-950/50`}
      />
    </aside>
  );
}
