import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type { AuthUser, RuntimePublicConfig } from '../utils/paystackClient';
import {
  getConfiguredPlanPriceLabel,
  type DisplaySubscriptionInfo,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';

export type ActiveTab = 'home' | 'calculator' | 'plans' | 'dashboard';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  plan: PlanId;
  subscriptionInfo?: DisplaySubscriptionInfo;
  authUser: AuthUser | null;
  currency: SupportedCurrency;
  runtimeConfig?: RuntimePublicConfig | null;
  isDark: boolean;
  onSetTheme: (dark: boolean) => void;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onOpenAuth: (mode?: 'login' | 'register', subtitle?: string) => void;
  onSelectPaidPlan: (planId: PaidPlanId) => void;
  onLogout: () => void;
}

type OpenDropdown = 'plans' | 'language' | 'theme' | 'account' | null;

export function Header({
  activeTab,
  onSelectTab,
  plan,
  subscriptionInfo,
  authUser,
  currency,
  runtimeConfig,
  isDark,
  onSetTheme,
  onCurrencyChange,
  onOpenAuth,
  onSelectPaidPlan,
  onLogout,
}: HeaderProps) {
  const { language, languageOption, options, setLanguage, t, fmt } = useI18n();
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const isPaidExpired = Boolean(subscriptionInfo?.isPaidExpired && subscriptionInfo.expiredPlan);
  const displayPlanName = isPaidExpired && subscriptionInfo?.expiredPlan
    ? fmt(t.dashboard.expiredPlanBadge, { plan: t.plans[subscriptionInfo.expiredPlan].name })
    : t.plans[plan].name;

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const toggleDropdown = (name: Exclude<OpenDropdown, null>) => {
    setOpenDropdown((prev) => (prev === name ? null : name));
  };

  const handleNavigate = (tab: ActiveTab) => {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    onSelectTab(tab);
  };

  const handlePlanChoice = (targetPlan: PlanId) => {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    if (targetPlan === 'free') {
      onSelectTab('calculator');
      return;
    }
    if (!authUser) {
      const priceLabel = getConfiguredPlanPriceLabel(
        targetPlan,
        currency,
        runtimeConfig?.plans
      );
      onOpenAuth(
        'login',
        fmt(t.notices.signInForPlan, {
          plan: t.plans[targetPlan].name,
          price: priceLabel,
        })
      );
      return;
    }
    onSelectPaidPlan(targetPlan);
  };

  const orderedPlans: PlanId[] = ['free', 'pro', 'business'];

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'home', label: t.nav.home },
    { id: 'calculator', label: t.nav.calculators },
    { id: 'plans', label: t.nav.pricing },
  ];
  if (authUser) {
    navItems.push({ id: 'dashboard', label: t.nav.dashboard });
  }

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full bg-slate-950/95 backdrop-blur-sm border-b border-slate-800/90 text-slate-100"
    >
      <div className="max-w-[1160px] mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand + compact single-line primary links (desktop) */}
        <div className="flex items-center gap-4 lg:gap-6 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full bg-blue-600 text-white inline-flex items-center justify-center text-xs font-extrabold tracking-tighter shrink-0"
            >
              N
            </span>
            <span>Numera</span>
          </button>

          <nav
            aria-label={t.nav.home}
            className="hidden lg:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? 'text-white bg-slate-800/90'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Required dark compact controls — UPGRADE TO PRO, SIGN IN, ENG, Theme */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* 1. UPGRADE TO PRO dropdown */}
          <div className="relative hidden md:block">
            <button
              type="button"
              aria-expanded={openDropdown === 'plans'}
              aria-haspopup="menu"
              onClick={() => toggleDropdown('plans')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-500/45 bg-blue-600/15 hover:bg-blue-600/25 text-[11px] font-bold tracking-wide text-blue-200 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span>{t.nav.upgradeToPro}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  openDropdown === 'plans' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openDropdown === 'plans' && (
              <div
                role="menu"
                aria-label={t.nav.plansDropdownTitle}
                className="absolute end-0 mt-2 w-[340px] rounded-xl bg-slate-900 border border-slate-700/90 shadow-2xl p-3.5 space-y-3 z-50 text-start"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <p className="text-xs font-bold text-white">
                      {t.nav.plansDropdownTitle}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {t.nav.monthlyOnlyNote}
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label={t.nav.currencyLabel}
                    className="inline-flex items-center rounded-md bg-slate-950 border border-slate-700 p-0.5 text-[10px] font-semibold shrink-0"
                  >
                    {(['NGN', 'USD'] as const).map((curr) => (
                      <button
                        key={curr}
                        type="button"
                        onClick={() => onCurrencyChange(curr)}
                        className={`px-2 py-0.5 rounded transition-colors ${
                          currency === curr
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {curr === 'NGN' ? '₦ NGN' : '$ USD'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {orderedPlans.map((planId) => {
                    const copy = t.plans[planId];
                    const priceLabel = getConfiguredPlanPriceLabel(
                      planId,
                      currency,
                      runtimeConfig?.plans
                    );
                    const isCurrent =
                      authUser !== null && !isPaidExpired && plan === planId;
                    const isExpiredThis =
                      authUser !== null &&
                      isPaidExpired &&
                      subscriptionInfo?.expiredPlan === planId;
                    const isFeatured = planId === 'pro';

                    return (
                      <div
                        key={planId}
                        className={`rounded-lg border p-2.5 space-y-2 ${
                          isFeatured
                            ? 'border-blue-500/60 bg-blue-950/30'
                            : 'border-slate-800 bg-slate-950/70'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white">
                                {copy.name}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-medium text-blue-300">
                                  · {t.nav.currentPlan}
                                </span>
                              )}
                              {isExpiredThis && (
                                <span className="text-[10px] font-semibold text-amber-300">
                                  · {t.dashboard.expired}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">
                              {copy.kicker}
                            </p>
                          </div>
                          <div className="font-mono text-xs font-bold tabular-nums text-white shrink-0">
                            {priceLabel}
                            <span className="font-sans font-normal text-[10px] text-slate-400">
                              {' '}
                              {t.plans.perMonth}
                            </span>
                          </div>
                        </div>

                        <ul className="space-y-1 text-[11px] text-slate-300">
                          {copy.benefits.map((benefit) => (
                            <li key={benefit} className="flex items-start gap-1.5">
                              <Check
                                className="w-3 h-3 text-blue-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{benefit}</span>
                            </li>
                          ))}
                        </ul>

                        <button
                          type="button"
                          onClick={() => handlePlanChoice(planId)}
                          className={`w-full py-1.5 px-3 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                            isFeatured
                              ? 'bg-blue-600 hover:bg-blue-500 text-white'
                              : planId === 'business'
                                ? 'bg-slate-100 hover:bg-white text-slate-900'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          {planId === 'free'
                            ? t.nav.startFree
                            : isExpiredThis
                              ? fmt(t.dashboard.renewPlanCta, { plan: copy.name })
                              : isCurrent
                                ? t.nav.dashboard
                                : fmt(t.nav.choosePlan, { plan: copy.name })}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {!authUser && (
                  <p className="text-[11px] text-slate-400 text-center pt-0.5">
                    {t.nav.signInToSubscribe}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => handleNavigate('plans')}
                  className="w-full py-1.5 text-[11px] font-semibold text-blue-300 hover:text-blue-200 border-t border-slate-800 pt-2.5 transition-colors"
                >
                  {t.nav.exploreAllPlans}
                </button>
              </div>
            )}
          </div>

          <span
            aria-hidden="true"
            className="hidden md:block h-4 w-px bg-slate-800"
          />

          {/* 2. SIGN IN or Signed-in Account menu */}
          {!authUser ? (
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setMobileMenuOpen(false);
                onOpenAuth('login');
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-950 text-[11px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {t.nav.signIn}
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'account'}
                aria-haspopup="menu"
                onClick={() => toggleDropdown('account')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <User className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {authUser.fullName || displayPlanName}
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-slate-400 transition-transform ${
                    openDropdown === 'account' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === 'account' && (
                <div
                  role="menu"
                  aria-label={t.nav.accountMenu}
                  className="absolute end-0 mt-2 w-56 rounded-xl bg-slate-900 border border-slate-700/90 shadow-2xl p-2 space-y-1 z-50 text-start"
                >
                  <div className="px-2.5 py-2 border-b border-slate-800 mb-1 space-y-0.5">
                    <p className="text-[11px] font-semibold text-white truncate">
                      {authUser.fullName || authUser.email}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {fmt(t.nav.signedInAs, { email: authUser.email })}
                    </p>
                    <p
                      className={`text-[10px] font-semibold pt-0.5 ${
                        isPaidExpired ? 'text-amber-300' : 'text-blue-300'
                      }`}
                    >
                      {fmt(t.home.accountPlanLabel, { plan: displayPlanName })}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('dashboard')}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>{t.home.myDashboard}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenDropdown(null);
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-950/50 flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.nav.signOut}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. Language selector — displays ONLY 3-letter abbreviation */}
          <div className="relative">
            <button
              type="button"
              aria-label={t.nav.languageMenuLabel}
              aria-expanded={openDropdown === 'language'}
              aria-haspopup="listbox"
              data-testid="language-selector-trigger"
              onClick={() => toggleDropdown('language')}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold tracking-wider text-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>{languageOption.abbr}</span>
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform ${
                  openDropdown === 'language' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openDropdown === 'language' && (
              <div
                role="listbox"
                aria-label={t.nav.languageMenuLabel}
                data-testid="language-selector-menu"
                className="absolute end-0 mt-2 w-56 rounded-xl bg-slate-900 border border-slate-700/90 shadow-2xl p-1.5 z-50 text-start"
              >
                {options.map((opt) => {
                  const selected = language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setLanguage(opt.code);
                        setOpenDropdown(null);
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-blue-600/20 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span aria-hidden="true" className="text-sm leading-none shrink-0">
                          {opt.flag}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-slate-400 shrink-0">
                          {opt.abbr}
                        </span>
                        <span className="truncate">
                          {opt.nativeName === opt.name
                            ? opt.name
                            : `${opt.name} (${opt.nativeName})`}
                        </span>
                      </span>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Theme selector dropdown */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              aria-label={t.nav.themeMenuLabel}
              aria-expanded={openDropdown === 'theme'}
              aria-haspopup="menu"
              data-testid="theme-selector-trigger"
              onClick={() => toggleDropdown('theme')}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {isDark ? (
                <Moon className="w-3.5 h-3.5 text-blue-300" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              )}
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform ${
                  openDropdown === 'theme' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openDropdown === 'theme' && (
              <div
                role="menu"
                aria-label={t.nav.themeMenuLabel}
                data-testid="theme-selector-menu"
                className="absolute end-0 mt-2 w-40 rounded-xl bg-slate-900 border border-slate-700/90 shadow-2xl p-1.5 z-50 text-start"
              >
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={!isDark}
                  onClick={() => {
                    onSetTheme(false);
                    setOpenDropdown(null);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                    !isDark
                      ? 'bg-blue-600/20 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Sun className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>{t.nav.lightMode}</span>
                  </span>
                  {!isDark && (
                    <Check className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={isDark}
                  onClick={() => {
                    onSetTheme(true);
                    setOpenDropdown(null);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                    isDark
                      ? 'bg-blue-600/20 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Moon className="w-3.5 h-3.5 text-blue-300" aria-hidden="true" />
                    <span>{t.nav.darkMode}</span>
                  </span>
                  {isDark && (
                    <Check className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              setOpenDropdown(null);
              setMobileMenuOpen((prev) => !prev);
            }}
            className="lg:hidden inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-slate-950 px-4 py-3 space-y-3">
          <nav aria-label={t.nav.home} className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium text-start transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => handleNavigate('plans')}
              className="px-3 py-2 rounded-lg border border-blue-500/45 bg-blue-600/15 text-[11px] font-bold tracking-wide text-blue-200 whitespace-nowrap"
            >
              {t.nav.upgradeToPro}
            </button>

            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onSetTheme(false)}
                className={`px-2 py-1 rounded-md inline-flex items-center gap-1 ${
                  !isDark ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                <Sun className="w-3 h-3" aria-hidden="true" />
                <span>{t.nav.lightMode}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetTheme(true)}
                className={`px-2 py-1 rounded-md inline-flex items-center gap-1 ${
                  isDark ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                <Moon className="w-3 h-3" aria-hidden="true" />
                <span>{t.nav.darkMode}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
