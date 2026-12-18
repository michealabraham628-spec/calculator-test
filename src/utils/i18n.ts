export type LanguageCode = 'en' | 'sw' | 'fr' | 'es' | 'ar' | 'pt' | 'de';
export type LanguageAbbr = 'ENG' | 'SWA' | 'FRA' | 'ESP' | 'ARA' | 'POR' | 'DEU';

export interface LanguageOption {
  code: LanguageCode;
  abbr: LanguageAbbr;
  name: string;
  nativeName: string;
  flag: string;
  dir: 'ltr' | 'rtl';
}

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'en', abbr: 'ENG', name: 'English', nativeName: 'English', flag: '🇬🇧', dir: 'ltr' },
  { code: 'sw', abbr: 'SWA', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇰🇪', dir: 'ltr' },
  { code: 'fr', abbr: 'FRA', name: 'French', nativeName: 'Français', flag: '🇫🇷', dir: 'ltr' },
  { code: 'es', abbr: 'ESP', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', dir: 'ltr' },
  { code: 'ar', abbr: 'ARA', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', dir: 'rtl' },
  { code: 'pt', abbr: 'POR', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', dir: 'ltr' },
  { code: 'de', abbr: 'DEU', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
] as const;

export function isLanguageCode(value: unknown): value is LanguageCode {
  return (
    value === 'en' ||
    value === 'sw' ||
    value === 'fr' ||
    value === 'es' ||
    value === 'ar' ||
    value === 'pt' ||
    value === 'de'
  );
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGE_OPTIONS.find((item) => item.code === code) ?? LANGUAGE_OPTIONS[0];
}

export function resolveLanguage(raw: unknown): LanguageCode {
  if (typeof raw !== 'string') return DEFAULT_LANGUAGE;
  const cleaned = raw.trim().toLowerCase();
  if (isLanguageCode(cleaned)) return cleaned;
  const byAbbr = LANGUAGE_OPTIONS.find((item) => item.abbr.toLowerCase() === cleaned);
  return byAbbr ? byAbbr.code : DEFAULT_LANGUAGE;
}

export function formatMessage(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`
  );
}

export type ToolKey =
  | 'standard'
  | 'scientific'
  | 'graph'
  | 'length'
  | 'weight'
  | 'temperature'
  | 'compound_interest'
  | 'investment_return'
  | 'advanced_loan'
  | 'savings_goal'
  | 'profit_margin'
  | 'markup'
  | 'break_even'
  | 'business_profit'
  | 'product_pricing'
  | 'profit_and_loss'
  | 'business_expenses'
  | 'sales_revenue'
  | 'business_break_even'
  | 'business_discount'
  | 'smart_workspace';

export type InfoPageId = 'about' | 'contact' | 'privacy' | 'terms';

export interface PlanCopy {
  name: string;
  kicker: string;
  shortDesc: string;
  desc: string;
  benefits: readonly [string, string, string];
}

export interface TranslationDictionary {
  nav: {
    upgradeToPro: string;
    signIn: string;
    register: string;
    home: string;
    calculators: string;
    pricing: string;
    dashboard: string;
    signOut: string;
    lightMode: string;
    darkMode: string;
    themeMenuLabel: string;
    languageMenuLabel: string;
    plansDropdownTitle: string;
    monthlyOnlyNote: string;
    signInToSubscribe: string;
    exploreAllPlans: string;
    currentPlan: string;
    choosePlan: string;
    startFree: string;
    openMenu: string;
    closeMenu: string;
    accountMenu: string;
    signedInAs: string;
    currencyLabel: string;
  };
  plans: {
    free: PlanCopy;
    pro: PlanCopy;
    business: PlanCopy;
    mostPopular: string;
    recommended: string;
    active: string;
    perMonth: string;
    currentFreeTier: string;
    subscribeToPro: string;
    subscribeToBusiness: string;
    openFreeCalculator: string;
    currentPlanDashboard: string;
    compareAllPlans: string;
    monthlyTitle: string;
    monthlySubtitle: string;
    signInRequiredForPaid: string;
    billingCurrencyLabel: string;
    paystackNotConfigured: string;
    paystackTestMode: string;
    paystackLive: string;
    manageBilling: string;
    openingBilling: string;
    switchToCurrency: string;
    planUnavailable: string;
    connecting: string;
    chooseMonthlyPlan: string;
    signInOrRegister: string;
  };
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    description: string;
    searchPlaceholder: string;
    searchAriaLabel: string;
    searchSubmitLabel: string;
    suggestionsAriaLabel: string;
    openExpression: string;
    exploreCalculators: string;
    createAccount: string;
    goToDashboard: string;
    noSearchMatches: string;
  };
  home: {
    popularEyebrow: string;
    popularTitle: string;
    popularSubtitle: string;
    openWorkspace: string;
    categoriesEyebrow: string;
    categoriesTitle: string;
    categoriesSubtitle: string;
    whyEyebrow: string;
    whyTitle: string;
    whySubtitle: string;
    tryCalculatorFree: string;
    plansEyebrow: string;
    plansTitle: string;
    plansSubtitle: string;
    ctaEyebrow: string;
    ctaTitle: string;
    ctaSubtitle: string;
    openCalculator: string;
    signUpFree: string;
    viewDashboard: string;
    myDashboard: string;
    welcomeBack: string;
    currentPlanBadge: string;
    quickAccessTitle: string;
    quickAccessSubtitle: string;
    savedCalculationsTitle: string;
    savedCalculationsEmpty: string;
    openHistory: string;
    unlimitedSavedHint: string;
    visitorSignInCta: string;
    accountPlanLabel: string;
    includedFree: string;
    allPlansFree: string;
    proAndBusiness: string;
    businessOnly: string;
    benefits: {
      accurateTitle: string;
      accurateBody: string;
      historyTitle: string;
      historyBody: string;
      suiteTitle: string;
      suiteBody: string;
      reportsTitle: string;
      reportsBody: string;
    };
    catLabels: {
      math: string;
      mathDetail: string;
      scientific: string;
      scientificDetail: string;
      graphing: string;
      graphingDetail: string;
      finance: string;
      financeDetail: string;
      business: string;
      businessDetail: string;
      length: string;
      lengthDetail: string;
      weight: string;
      weightDetail: string;
      temperature: string;
      temperatureDetail: string;
    };
    toolCtas: {
      standard: string;
      scientific: string;
      graph: string;
      length: string;
      weight: string;
      temperature: string;
    };
  };
  tools: Record<ToolKey, { title: string; category: string; description: string }>;
  calculator: {
    title: string;
    graph: string;
    tabCalculator: string;
    tabFinancial: string;
    tabBusiness: string;
    clear: string;
    historyTitle: string;
    noCalculations: string;
    freeHistoryHint: string;
    recentResultsHint: string;
    savedCountSingle: string;
    savedCountMany: string;
    savedCountOf: string;
    savedCountOver: string;
    freeLimitTitle: string;
    freeLimitBody: string;
    resultNotSavedTitle: string;
    preservedLimitBody: string;
    upgradeToPro: string;
    deleteRecord: string;
    downloadPdf: string;
    freeBannerTitle: string;
    freeBannerSubtitle: string;
    chooseMonthlyPlan: string;
    workspaceNoticeVisitor: string;
    signInLink: string;
  };
  auth: {
    loginTitle: string;
    registerTitle: string;
    forgotTitle: string;
    resetTitle: string;
    loginDesc: string;
    registerDesc: string;
    forgotDesc: string;
    resetDesc: string;
    signInTab: string;
    createAccountTab: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    newPasswordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    forgotPassword: string;
    backToSignIn: string;
    cancel: string;
    close: string;
    pleaseWait: string;
    submitLogin: string;
    submitRegister: string;
    submitForgot: string;
    submitReset: string;
    showPassword: string;
    hidePassword: string;
    showConfirmPassword: string;
    hideConfirmPassword: string;
    errEmail: string;
    errPasswordLen: string;
    errPasswordMatch: string;
    errSignIn: string;
    errCreateAccount: string;
    errResetEmail: string;
    errUpdatePassword: string;
  };
  upgrade: {
    titleHistory: string;
    titleLimit: string;
    titleGraph: string;
    titleScientific: string;
    titleDefault: string;
    subHistory: string;
    subLimit: string;
    subGraph: string;
    subScientific: string;
    subDefault: string;
    currencyLabel: string;
    billingAccount: string;
    signInRequiredTitle: string;
    signInRequiredDesc: string;
    startPro: string;
    startBusiness: string;
    signInToSubscribe: string;
    connecting: string;
    cancel: string;
    close: string;
    useCurrency: string;
  };
  dashboard: {
    title: string;
    subtitleGuest: string;
    protectedTitle: string;
    protectedBody: string;
    signIn: string;
    createAccount: string;
    refresh: string;
    signOut: string;
    currentSubscription: string;
    currencyAndBilling: string;
    freeTier: string;
    activeAutoRenew: string;
    activeCancelled: string;
    attentionRequired: string;
    cancelled: string;
    expired: string;
    expiredPlanBadge: string;
    proExpiredNotice: string;
    businessExpiredNotice: string;
    previousPlanLabel: string;
    statusLabel: string;
    expirationDateLabel: string;
    renewPlanCta: string;
    chooseAnotherPlanCta: string;
    dataPreservedNote: string;
    activeStatusShort: string;
  };
  footer: {
    tagline: string;
    home: string;
    calculators: string;
    pricing: string;
    dashboard: string;
    about: string;
    contact: string;
    privacy: string;
    terms: string;
    rights: string;
    navigationAria: string;
    infoAria: string;
  };
  info: Record<InfoPageId, { title: string; subtitle: string; sections: readonly { heading: string; body: string }[] }>;
  notices: {
    signedOut: string;
    accountCreated: string;
    signedIn: string;
    paymentVerifying: string;
    dismiss: string;
    retry: string;
    sciRequired: string;
    signInForPlan: string;
    signInForVerify: string;
    newPasswordPrompt: string;
    resetSuccess: string;
    themeSwitchedDark: string;
    themeSwitchedLight: string;
    languageSwitched: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    nav: {
      upgradeToPro: 'UPGRADE TO PRO',
      signIn: 'SIGN IN',
      register: 'Create Account',
      home: 'Home',
      calculators: 'Calculators',
      pricing: 'Pricing',
      dashboard: 'Dashboard',
      signOut: 'Sign Out',
      lightMode: 'Light Mode',
      darkMode: 'Dark Mode',
      themeMenuLabel: 'Theme',
      languageMenuLabel: 'Select language',
      plansDropdownTitle: 'Numera Monthly Plans',
      monthlyOnlyNote: 'Monthly billing only in NGN (₦) or USD ($).',
      signInToSubscribe: 'Sign in or create an account to subscribe.',
      exploreAllPlans: 'Compare all plans',
      currentPlan: 'Current',
      choosePlan: 'Choose {plan}',
      startFree: 'Start Free',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      accountMenu: 'Account',
      signedInAs: 'Signed in as {email}',
      currencyLabel: 'Currency',
    },
    plans: {
      free: {
        name: 'Free',
        kicker: 'Everyday essentials',
        shortDesc: 'Basic calculators, up to 10 saved history records, and ad-supported access.',
        desc: 'Essential everyday calculation tools with standard explanations and ad-supported access.',
        benefits: [
          'Standard calculator & unit converters',
          'Up to 10 saved calculation history records',
          'Standard calculation explanations',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'For individuals & financial planning',
        shortDesc: 'Unlimited history, 7 financial calculators, PDF reports & ad-free.',
        desc: 'Ad-free calculations with unlimited history, advanced financial calculators, and PDF reports.',
        benefits: [
          'Unlimited saved history & ad-free access',
          'Scientific mode, graphing & 7 financial tools',
          'Detailed explanations & PDF reports',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'For businesses & pricing workflows',
        shortDesc: 'Business suite, financial reports, Smart Workspace & exports.',
        desc: 'Full business profit, pricing & financial reporting suite with Smart Workspace.',
        benefits: [
          'Everything in Pro plus 7 business calculators',
          'Smart Workspace & what-if price scenarios',
          'PDF & CSV business report exports',
        ],
      },
      mostPopular: 'Most Popular',
      recommended: 'Recommended',
      active: 'Active',
      perMonth: '/ month',
      currentFreeTier: 'Current Free Tier',
      subscribeToPro: 'Subscribe to Pro ({price}/mo)',
      subscribeToBusiness: 'Subscribe to Business ({price}/mo)',
      openFreeCalculator: 'Open Free Calculator',
      currentPlanDashboard: 'Current Plan · Dashboard',
      compareAllPlans: 'Compare All Plans',
      monthlyTitle: 'Monthly Subscription Plans',
      monthlySubtitle:
        'Compare Free ({free}/month), Pro ({pro}/month), and Business ({biz}/month). Monthly billing only in NGN (₦) or USD ($). No annual plans and no automatic FX conversion.',
      signInRequiredForPaid: 'Sign in required for paid plans',
      billingCurrencyLabel: 'Billing currency: {currency} ({symbol})',
      paystackNotConfigured: 'Paystack keys not yet configured on server',
      paystackTestMode: 'Paystack Test Mode',
      paystackLive: 'Paystack Live',
      manageBilling: 'Manage Billing',
      openingBilling: 'Opening...',
      switchToCurrency: 'Switch to {currency} ({symbol})',
      planUnavailable: '{currency} Plan Unavailable',
      connecting: 'Connecting...',
      chooseMonthlyPlan: 'Choose Monthly Plan',
      signInOrRegister: 'Sign In or Register',
    },
    hero: {
      eyebrow: 'Precision math, finance & business workspace',
      titleLine1: 'Built for exact numbers.',
      titleLine2: 'Ready for real decisions.',
      description:
        'Run everyday math, scientific graphs, unit conversions, loan schedules, profit margins, and business pricing scenarios with explicit formulas and clean exports.',
      searchPlaceholder: 'Search a tool or enter an expression (e.g. 2400 * 0.15)...',
      searchAriaLabel: 'Search a calculator or enter an expression',
      searchSubmitLabel: 'Search calculators',
      suggestionsAriaLabel: 'Calculator suggestions',
      openExpression: 'Open expression in Calculator',
      exploreCalculators: 'Explore Calculators',
      createAccount: 'Create Account',
      goToDashboard: 'Go to Dashboard',
      noSearchMatches: 'No calculators matched your search.',
    },
    home: {
      popularEyebrow: 'Ready to use right away',
      popularTitle: 'Popular Calculators',
      popularSubtitle:
        'Open the exact Numera tool you need—basic calculators and converters work immediately without signing in.',
      openWorkspace: 'Open Workspace',
      categoriesEyebrow: 'Organized by workflow',
      categoriesTitle: 'Calculator Categories',
      categoriesSubtitle:
        'Browse categories powered by real, implemented Numera calculation engines.',
      whyEyebrow: 'Why use Numera?',
      whyTitle: 'Accurate tools without clutter or guesswork',
      whySubtitle:
        'Every calculation runs on explicit mathematical formulas with clear breakdowns, currency awareness, and optional saved history.',
      tryCalculatorFree: 'Try Calculator Free',
      plansEyebrow: 'Transparent monthly pricing',
      plansTitle: 'Plans for every workload',
      plansSubtitle:
        'Start on Free, or unlock advanced financial calculators, business tools, ad-free access, and unlimited history with Pro and Business.',
      ctaEyebrow: 'Ready in seconds',
      ctaTitle: 'Start calculating with Numera today',
      ctaSubtitle:
        'Run instant calculations and unit conversions right in your browser, or create an account to save history and subscribe.',
      openCalculator: 'Open Calculator',
      signUpFree: 'Create Free Account',
      viewDashboard: 'View Dashboard',
      myDashboard: 'My Dashboard',
      welcomeBack: 'Welcome back, {name}',
      currentPlanBadge: '{plan} Plan',
      quickAccessTitle: 'Quick Access',
      quickAccessSubtitle: 'Resume your saved calculations or open your account dashboard.',
      savedCalculationsTitle: 'Recent Saved Calculations',
      savedCalculationsEmpty: 'No saved calculations yet. Run a calculation to see it here.',
      openHistory: 'Open History',
      unlimitedSavedHint: 'Unlimited saved history',
      visitorSignInCta: 'Sign In',
      accountPlanLabel: 'Plan: {plan}',
      includedFree: 'Included on Free',
      allPlansFree: 'All Plans · Free',
      proAndBusiness: 'Pro & Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'Accurate Formula-Based Results',
        accurateBody:
          'Standard arithmetic, scientific trigonometry, unit conversions, and financial models use deterministic mathematical formulas.',
        historyTitle: 'Calculation History & Recall',
        historyBody:
          'Keep up to 10 saved records on Free or unlock unlimited calculation history on Pro and Business plans.',
        suiteTitle: 'Advanced Pro & Business Tools',
        suiteBody:
          'Access 7 financial calculators on Pro plus 7 business calculators and what-if scenario comparisons on Business.',
        reportsTitle: 'Downloadable PDF & CSV Reports',
        reportsBody:
          'Export detailed calculation explanations as PDF on Pro, and business project reports as PDF or CSV on Business.',
      },
      catLabels: {
        math: 'Basic Math',
        mathDetail: 'Arithmetic & %',
        scientific: 'Scientific',
        scientificDetail: 'Trig & Logs',
        graphing: 'Graphing',
        graphingDetail: 'Plot f(x)',
        finance: 'Financial (Pro)',
        financeDetail: '7 Finance Tools',
        business: 'Business Suite',
        businessDetail: '7 Tools & Workspace',
        length: 'Length',
        lengthDetail: '8 Units',
        weight: 'Weight',
        weightDetail: '7 Units',
        temperature: 'Temperature',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'Launch Standard',
        scientific: 'Open Scientific',
        graph: 'Launch Grapher',
        length: 'Convert Length',
        weight: 'Convert Weight',
        temperature: 'Convert Temperature',
      },
    },
    tools: {
      standard: {
        title: 'Standard Calculator',
        category: 'Math',
        description: 'Fast everyday arithmetic, percentages, parentheses, and live preview.',
      },
      scientific: {
        title: 'Scientific Calculator',
        category: 'Scientific',
        description: 'Trigonometry (sin, cos, tan), logarithms (log, ln), exponents, and DEG/RAD.',
      },
      graph: {
        title: 'Function Grapher',
        category: 'Graphing',
        description: 'Plot f(x) equations interactively with zoom, pan, and coordinate tracing.',
      },
      length: {
        title: 'Length Converter',
        category: 'Length',
        description: 'Convert mm, cm, m, km, inches, feet, yards, and miles.',
      },
      weight: {
        title: 'Weight & Mass Converter',
        category: 'Weight',
        description: 'Convert mg, g, kg, metric tons, ounces, pounds, and stones.',
      },
      temperature: {
        title: 'Temperature Converter',
        category: 'Temperature',
        description: 'Convert Celsius (°C), Fahrenheit (°F), and Kelvin (K) with live formulas.',
      },
      compound_interest: {
        title: 'Compound Interest Calculator',
        category: 'Financial · Pro',
        description: 'Project compound balance, effective APY, and recurring deposit growth.',
      },
      investment_return: {
        title: 'Investment Return Calculator',
        category: 'Financial · Pro',
        description: 'Calculate total ROI, portfolio projection, and inflation-adjusted value.',
      },
      advanced_loan: {
        title: 'Advanced Loan Calculator',
        category: 'Financial · Pro',
        description: 'Monthly repayments, total interest, and extra-payment payoff savings.',
      },
      savings_goal: {
        title: 'Savings Goal Calculator',
        category: 'Financial · Pro',
        description: 'Compute monthly deposits needed to reach your savings target.',
      },
      profit_margin: {
        title: 'Profit Margin Calculator',
        category: 'Financial · Pro',
        description: 'Calculate gross margin %, net profit margin %, and profit per sale.',
      },
      markup: {
        title: 'Markup Calculator',
        category: 'Financial · Pro',
        description: 'Compute selling price from cost, markup percentage, and equivalent margin.',
      },
      break_even: {
        title: 'Break-Even Calculator',
        category: 'Financial · Pro',
        description: 'Find exact break-even unit volume and revenue threshold.',
      },
      business_profit: {
        title: 'Business Profit Calculator',
        category: 'Business Suite',
        description: 'Analyze gross profit, operating EBIT, taxes, and net profit margin.',
      },
      product_pricing: {
        title: 'Product Pricing Calculator',
        category: 'Business Suite',
        description: 'Set selling prices from unit cost, shipping, overhead, fees, and target margin.',
      },
      profit_and_loss: {
        title: 'Profit & Loss (P&L) Calculator',
        category: 'Business Suite',
        description: 'Build an itemized P&L summary from gross sales down to net income.',
      },
      business_expenses: {
        title: 'Business Expenses Calculator',
        category: 'Business Suite',
        description: 'Track monthly fixed/variable spend, annual burn rate, and expense ratio.',
      },
      sales_revenue: {
        title: 'Sales Revenue Calculator',
        category: 'Business Suite',
        description: 'Calculate gross revenue, discounts, returns, net sales, and VAT collected.',
      },
      business_break_even: {
        title: 'Business Break-Even Calculator',
        category: 'Business Suite',
        description: 'Find monthly break-even orders and order targets for desired monthly profit.',
      },
      business_discount: {
        title: 'Business Discount Calculator',
        category: 'Business Suite',
        description: 'Measure discounted unit price, total order profit, and margin safety.',
      },
      smart_workspace: {
        title: 'Smart Workspace & What-If Scenarios',
        category: 'Business Suite',
        description: 'Projects, revenue/profit reports, product comparisons, price scenarios, and PDF/CSV exports.',
      },
    },
    calculator: {
      title: 'Calculator',
      graph: 'Graph',
      tabCalculator: 'Calculator & Converter',
      tabFinancial: 'Financial (Pro)',
      tabBusiness: 'Business & Smart Workspace',
      clear: 'Clear',
      historyTitle: 'History',
      noCalculations: 'No calculations yet',
      freeHistoryHint: 'Free saves up to {limit} calculation history records.',
      recentResultsHint: 'Your recent results will appear here.',
      savedCountSingle: '1 saved calculation',
      savedCountMany: '{count} saved calculations',
      savedCountOf: '{count} of {limit} saved',
      savedCountOver: '{shown} shown ({count} saved · Free max {limit})',
      freeLimitTitle: 'Free history limit reached ({count}/{limit} slots)',
      freeLimitBody:
        'Free plans can save up to {limit} calculation history records. Basic calculators stay open, delete an old record below to make room, or upgrade to Pro for unlimited saved history.',
      resultNotSavedTitle: 'Result not saved — Free history limit reached ({count}/{limit})',
      preservedLimitBody:
        'You have {count} preserved records from earlier activity. Free plans save up to {limit} records—new calculations still run, or you can delete old records below to free a slot.',
      upgradeToPro: 'Upgrade to Pro',
      deleteRecord: 'Delete saved record',
      downloadPdf: 'Download PDF report',
      freeBannerTitle: 'Free saved history limit reached (10 of 10 records saved)',
      freeBannerSubtitle:
        'Basic calculators stay open. Delete an old saved record or upgrade to Pro ({price}/month) for unlimited history.',
      chooseMonthlyPlan: 'Choose Monthly Plan',
      workspaceNoticeVisitor: 'Browsing as a guest — basic calculators work right away.',
      signInLink: 'Sign in to sync history',
    },
    auth: {
      loginTitle: 'Sign in to Numera',
      registerTitle: 'Create your Numera account',
      forgotTitle: 'Reset your password',
      resetTitle: 'Choose a new password',
      loginDesc: 'Access your subscription, calculation history, and workspace.',
      registerDesc: 'Save calculations and manage monthly subscriptions with Paystack.',
      forgotDesc: 'Enter your email to receive a password recovery link.',
      resetDesc: 'Enter a new password for your Numera account.',
      signInTab: 'Sign In',
      createAccountTab: 'Create Account',
      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'Ada Lovelace',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'Password',
      newPasswordLabel: 'New password',
      passwordPlaceholder: 'Minimum 8 characters',
      confirmPasswordLabel: 'Confirm password',
      confirmPasswordPlaceholder: 'Re-enter password',
      forgotPassword: 'Forgot password?',
      backToSignIn: 'Back to sign in',
      cancel: 'Cancel',
      close: 'Close',
      pleaseWait: 'Please wait...',
      submitLogin: 'Sign In',
      submitRegister: 'Create Account',
      submitForgot: 'Send Reset Link',
      submitReset: 'Save New Password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      showConfirmPassword: 'Show confirm password',
      hideConfirmPassword: 'Hide confirm password',
      errEmail: 'Enter a valid email address.',
      errPasswordLen: 'Password must be at least 8 characters long.',
      errPasswordMatch: 'Passwords do not match.',
      errSignIn: 'Sign in failed.',
      errCreateAccount: 'Unable to create account.',
      errResetEmail: 'Unable to send reset email.',
      errUpdatePassword: 'Unable to update password.',
    },
    upgrade: {
      titleHistory: 'Unlock Unlimited Saved History',
      titleLimit: 'Free calculation limit reached',
      titleGraph: 'Unlock Live Function Graphing',
      titleScientific: 'Unlock Scientific Calculator',
      titleDefault: 'Choose a monthly plan',
      subHistory:
        'Your Free plan includes up to 10 saved calculation history records. Upgrade to Pro for unlimited history, ad-free calculations, and financial tools.',
      subLimit: 'Upgrade for unlimited saved history, ad-free experience, and advanced calculators.',
      subGraph: 'Visualize math functions alongside the scientific calculator on Pro and Business plans.',
      subScientific: 'Scientific functions (sin, cos, tan, log, ln, exponents) are available on Pro and Business plans.',
      subDefault: 'Select Pro ({pro}/mo) or Business ({biz}/mo).',
      currencyLabel: 'Currency',
      billingAccount: 'Billing account: {email}',
      signInRequiredTitle: 'Sign in required before checkout',
      signInRequiredDesc: 'Create or sign in to your Numera account so your subscription and usage stay synced.',
      startPro: 'Start Pro ({price}/mo)',
      startBusiness: 'Start Business ({price}/mo)',
      signInToSubscribe: 'Sign In to Subscribe',
      connecting: 'Connecting to Paystack...',
      cancel: 'Cancel',
      close: 'Close',
      useCurrency: 'Use {currency}',
    },
    dashboard: {
      title: 'Customer Dashboard',
      subtitleGuest: 'Sign in to manage your subscription, calculation usage, and payment history.',
      protectedTitle: 'Protected Customer Area',
      protectedBody:
        'Your subscription status, billing currency, and Paystack receipts are tied to your authenticated Numera account.',
      signIn: 'Sign In',
      createAccount: 'Create Account',
      refresh: 'Refresh',
      signOut: 'Sign Out',
      currentSubscription: 'Current Subscription',
      currencyAndBilling: 'Currency & Billing',
      freeTier: 'Free Tier',
      activeAutoRenew: 'Active · Auto-renew on',
      activeCancelled: 'Active · Auto-renew cancelled',
      attentionRequired: 'Payment attention required',
      cancelled: 'Cancelled',
      expired: 'Expired',
      expiredPlanBadge: '{plan} · Expired',
      proExpiredNotice:
        'Your Pro subscription has expired. Renew your subscription to regain access to Pro features.',
      businessExpiredNotice:
        'Your Business subscription has expired. Renew your subscription to regain access to Business tools and reports.',
      previousPlanLabel: 'Previous plan',
      statusLabel: 'Status',
      expirationDateLabel: 'Expiration date',
      renewPlanCta: 'Renew {plan}',
      chooseAnotherPlanCta: 'Choose Another Plan',
      dataPreservedNote:
        'Your saved calculations, history, generated reports, business projects, workspace data, and scenario comparisons are safely preserved.',
      activeStatusShort: 'Active',
    },
    footer: {
      tagline: 'Formula-accurate calculation & conversion platform',
      home: 'Home',
      calculators: 'Calculators',
      pricing: 'Pricing',
      dashboard: 'Dashboard',
      about: 'About Numera',
      contact: 'Contact',
      privacy: 'Privacy Policy',
      terms: 'Terms of Service',
      rights: '© {year} Numera. Monthly plans only in NGN and USD.',
      navigationAria: 'Footer navigation',
      infoAria: 'Information and legal links',
    },
    info: {
      about: {
        title: 'About Numera',
        subtitle: 'Built for accurate everyday, financial, and business calculations.',
        sections: [
          {
            heading: 'What Numera Does',
            body: 'Numera provides standard arithmetic, unit conversions (length, weight, temperature), scientific calculations, interactive function graphing, 7 Pro financial calculators, and a 7-tool Business Suite with Smart Workspace and scenario comparisons.',
          },
          {
            heading: 'Explicit Formulas & Dual Currency',
            body: 'All calculations use deterministic mathematical formulas rather than approximations or AI guesses. Financial and business calculators support NGN (₦) and USD ($) independently without silently mixing or auto-converting currencies.',
          },
          {
            heading: 'Simple Monthly Plans',
            body: 'Start on the Free plan with basic calculators and up to 10 saved records, or upgrade monthly via Paystack to Pro or Business for unlimited history, ad-free use, advanced calculators, and downloadable PDF/CSV reports.',
          },
        ],
      },
      contact: {
        title: 'Contact Numera',
        subtitle: 'Support and billing information for Numera users.',
        sections: [
          {
            heading: 'Account & Subscription Support',
            body: 'For subscription billing, Paystack payment references, or account questions, sign in to your Numera Dashboard to view your active plan status, currency, and transaction receipts before reaching out to your workspace administrator.',
          },
          {
            heading: 'Password Recovery',
            body: 'If you cannot access your account, open the Sign In dialog and choose "Forgot password?" to request a recovery link through the configured Supabase authentication service.',
          },
        ],
      },
      privacy: {
        title: 'Privacy Policy',
        subtitle: 'How Numera handles preferences, calculations, and account records.',
        sections: [
          {
            heading: 'Guest Preferences & Local Storage',
            body: 'When browsing without signing in, Numera stores only your UI theme, selected language, preferred display currency, and up to 10 guest calculation records locally in your browser.',
          },
          {
            heading: 'Authenticated Accounts & Security',
            body: 'Account authentication, saved calculation history, Business Smart Workspace projects, and verified subscription records are stored securely on the configured backend database (Supabase). Private records are never shown to signed-out visitors.',
          },
          {
            heading: 'Payment Processing',
            body: 'Monthly subscriptions are processed directly through Paystack. Numera never collects or stores your raw card details on its servers and only activates paid plans after server-side verification.',
          },
        ],
      },
      terms: {
        title: 'Terms of Service',
        subtitle: 'Usage terms for Numera calculators and monthly subscriptions.',
        sections: [
          {
            heading: 'Calculation Results',
            body: 'Numera calculators and reports use standard programmed mathematical and financial formulas for planning and informational purposes. Always double-check critical tax, legal, or investment filings with a qualified professional.',
          },
          {
            heading: 'Monthly Subscriptions & Access',
            body: 'Paid plans (Pro and Business) are billed monthly only in NGN (₦) or USD ($) where enabled on the connected Paystack account. Free accounts retain basic calculators and up to 10 saved history records; existing records above 10 are preserved without automatic deletion.',
          },
          {
            heading: 'Acceptable Use',
            body: 'Do not attempt to bypass subscription access controls, history caps, or backend verification checks. Violations may result in restricted access.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'Signed out cleanly.',
      accountCreated: 'Account created. Welcome to Numera.',
      signedIn: 'Signed in successfully.',
      paymentVerifying: 'Verifying your Paystack payment with our server...',
      dismiss: 'Dismiss notification',
      retry: 'Retry',
      sciRequired: 'Scientific functions require a Pro or Business plan.',
      signInForPlan: 'Sign in or register to subscribe to {plan} ({price}/mo).',
      signInForVerify: 'Sign in to finish verifying your Paystack payment.',
      newPasswordPrompt: 'Enter a new password for your Numera account.',
      resetSuccess: 'Password updated successfully.',
      themeSwitchedDark: 'Switched to Dark Mode',
      themeSwitchedLight: 'Switched to Light Mode',
      languageSwitched: 'Language switched to {language}',
    },
  },

  sw: {
    nav: {
      upgradeToPro: 'BORESHA HADI PRO',
      signIn: 'INGIA',
      register: 'Fungua Akaunti',
      home: 'Mwanzo',
      calculators: 'Vikokotoo',
      pricing: 'Bei',
      dashboard: 'Dashibodi',
      signOut: 'Toka',
      lightMode: 'Hali ya Mwanga',
      darkMode: 'Hali ya Giza',
      themeMenuLabel: 'Mandhari',
      languageMenuLabel: 'Chagua lugha',
      plansDropdownTitle: 'Mipango ya Kila Mwezi ya Numera',
      monthlyOnlyNote: 'Malipo ya kila mwezi pekee kwa NGN (₦) au USD ($).',
      signInToSubscribe: 'Ingia au fungua akaunti ili kujisajili.',
      exploreAllPlans: 'Linganisha mipango yote',
      currentPlan: 'Wa Sasa',
      choosePlan: 'Chagua {plan}',
      startFree: 'Anza Bure',
      openMenu: 'Fungua menyu ya urambazaji',
      closeMenu: 'Funga menyu ya urambazaji',
      accountMenu: 'Akaunti',
      signedInAs: 'Umeingia kama {email}',
      currencyLabel: 'Sarafu',
    },
    plans: {
      free: {
        name: 'Bure',
        kicker: 'Mahitaji ya kila siku',
        shortDesc: 'Vikokotoo vya msingi, hadi rekodi 10 za historia na matangazo.',
        desc: 'Zana muhimu za mahesabu ya kila siku zenye maelezo ya kawaida na matangazo.',
        benefits: [
          'Kikokotoo cha kawaida na vibadilishaji vipimo',
          'Hadi rekodi 10 zilizohifadhiwa za historia',
          'Maelezo ya kawaida ya mahesabu',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'Kwa watu binafsi na mipango ya kifedha',
        shortDesc: 'Historia isiyo na kikomo, vikokotoo 7 vya kifedha, ripoti za PDF na bila matangazo.',
        desc: 'Mahesabu bila matangazo, historia isiyo na kikomo, vikokotoo vya kifedha na ripoti za PDF.',
        benefits: [
          'Historia isiyo na kikomo na bila matangazo',
          'Hali ya kisayansi, grafu na zana 7 za kifedha',
          'Maelezo ya kina na ripoti za PDF',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'Kwa biashara na upangaji wa bei',
        shortDesc: 'Zana za biashara, ripoti za kifedha, Smart Workspace na usafirishaji.',
        desc: 'Zana kamili za faida, bei na ripoti za biashara zenye Smart Workspace.',
        benefits: [
          'Yote ya Pro pamoja na vikokotoo 7 vya biashara',
          'Smart Workspace na ulinganisho wa hali za bei',
          'Ripoti za biashara za PDF na CSV',
        ],
      },
      mostPopular: 'Maarufu Zaidi',
      recommended: 'Inapendekezwa',
      active: 'Inatumika',
      perMonth: '/ mwezi',
      currentFreeTier: 'Mpango wa Bure wa Sasa',
      subscribeToPro: 'Jisajili Pro ({price}/mwezi)',
      subscribeToBusiness: 'Jisajili Business ({price}/mwezi)',
      openFreeCalculator: 'Fungua Kikokotoo cha Bure',
      currentPlanDashboard: 'Mpango wa Sasa · Dashibodi',
      compareAllPlans: 'Linganisha Mipango Yote',
      monthlyTitle: 'Mipango ya Usajili ya Kila Mwezi',
      monthlySubtitle:
        'Linganisha Bure ({free}/mwezi), Pro ({pro}/mwezi), na Business ({biz}/mwezi). Malipo ya kila mwezi pekee kwa NGN (₦) au USD ($). Hakuna mipango ya mwaka wala ubadilishaji otomatiki wa sarafu.',
      signInRequiredForPaid: 'Unahitaji kuingia kwa mipango ya kulipia',
      billingCurrencyLabel: 'Sarafu ya malipo: {currency} ({symbol})',
      paystackNotConfigured: 'Funguo za Paystack bado hazijasanidiwa kwenye seva',
      paystackTestMode: 'Hali ya Majaribio ya Paystack',
      paystackLive: 'Paystack Halisi',
      manageBilling: 'Simamia Malipo',
      openingBilling: 'Inafungua...',
      switchToCurrency: 'Badili kwenda {currency} ({symbol})',
      planUnavailable: 'Mpango wa {currency} Haupatikani',
      connecting: 'Inaunganisha...',
      chooseMonthlyPlan: 'Chagua Mpango wa Mwezi',
      signInOrRegister: 'Ingia au Jisajili',
    },
    hero: {
      eyebrow: 'Nafasi sahihi ya hesabu, fedha na biashara',
      titleLine1: 'Imejengwa kwa usahihi.',
      titleLine2: 'Tayari kwa maamuzi sahihi.',
      description:
        'Fanya hesabu za kila siku, grafu za kisayansi, ubadilishaji wa vipimo, ratiba za mikopo, faida na bei za biashara kwa kanuni zilizo wazi na ripoti safi.',
      searchPlaceholder: 'Tafuta zana au andika hesabu (mf. 2400 * 0.15)...',
      searchAriaLabel: 'Tafuta kikokotoo au andika hesabu',
      searchSubmitLabel: 'Tafuta vikokotoo',
      suggestionsAriaLabel: 'Mapendekezo ya vikokotoo',
      openExpression: 'Fungua hesabu kwenye Kikokotoo',
      exploreCalculators: 'Chunguza Vikokotoo',
      createAccount: 'Fungua Akaunti',
      goToDashboard: 'Nenda Dashibodi',
      noSearchMatches: 'Hakuna vikokotoo vilivyolingana na utafutaji wako.',
    },
    home: {
      popularEyebrow: 'Tayari kutumika mara moja',
      popularTitle: 'Vikokotoo Maarufu',
      popularSubtitle:
        'Fungua zana ya Numera unayohitaji—vikokotoo vya msingi na vibadilishaji hufanya kazi mara moja bila kuingia.',
      openWorkspace: 'Fungua Nafasi ya Kazi',
      categoriesEyebrow: 'Vimepangwa kwa kazi',
      categoriesTitle: 'Makundi ya Vikokotoo',
      categoriesSubtitle:
        'Chagua kundi linalotumia zana halisi za Numera zilizotekelezwa.',
      whyEyebrow: 'Kwa nini utumie Numera?',
      whyTitle: 'Zana sahihi bila msongamano',
      whySubtitle:
        'Kila hesabu hutumia kanuni wazi za kihisabati zenye maelezo, usaidizi wa sarafu na historia ya hiari.',
      tryCalculatorFree: 'Jaribu Kikokotoo Bure',
      plansEyebrow: 'Bei wazi za kila mwezi',
      plansTitle: 'Mipango kwa kila hitaji',
      plansSubtitle:
        'Anza na Bure au fungua vikokotoo vya kifedha, zana za biashara, bila matangazo na historia isiyo na kikomo.',
      ctaEyebrow: 'Tayari kwa sekunde',
      ctaTitle: 'Anza kuhesabu na Numera leo',
      ctaSubtitle:
        'Fanya mahesabu na ubadilishaji wa vipimo moja kwa moja kwenye kivinjari au fungua akaunti kuhifadhi historia.',
      openCalculator: 'Fungua Kikokotoo',
      signUpFree: 'Fungua Akaunti Bure',
      viewDashboard: 'Tazama Dashibodi',
      myDashboard: 'Dashibodi Yangu',
      welcomeBack: 'Karibu tena, {name}',
      currentPlanBadge: 'Mpango wa {plan}',
      quickAccessTitle: 'Ufikiaji wa Haraka',
      quickAccessSubtitle: 'Endelea na mahesabu yako yaliyohifadhiwa au fungua dashibodi yako.',
      savedCalculationsTitle: 'Mahesabu Yaliyohifadhiwa Hivi Karibuni',
      savedCalculationsEmpty: 'Hakuna mahesabu yaliyohifadhiwa bado. Fanya hesabu ili ionekane hapa.',
      openHistory: 'Fungua Historia',
      unlimitedSavedHint: 'Historia isiyo na kikomo',
      visitorSignInCta: 'Ingia',
      accountPlanLabel: 'Mpango: {plan}',
      includedFree: 'Imo kwenye Bure',
      allPlansFree: 'Mipango Yote · Bure',
      proAndBusiness: 'Pro na Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'Matokeo Sahihi ya Kanuni',
        accurateBody:
          'Hesabu za msingi, trigonometria ya kisayansi, vipimo na modeli za kifedha hutumia kanuni sahihi za kihisabati.',
        historyTitle: 'Historia na Kurejesha Mahesabu',
        historyBody:
          'Hifadhi hadi rekodi 10 kwenye Bure au historia isiyo na kikomo kwenye Pro na Business.',
        suiteTitle: 'Zana za Juu za Pro na Business',
        suiteBody:
          'Pata vikokotoo 7 vya kifedha kwenye Pro pamoja na vikokotoo 7 vya biashara na ulinganisho wa hali kwenye Business.',
        reportsTitle: 'Ripoti za PDF na CSV',
        reportsBody:
          'Hamisha maelezo ya kina kama PDF kwenye Pro, na ripoti za miradi ya biashara kama PDF au CSV kwenye Business.',
      },
      catLabels: {
        math: 'Hesabu za Msingi',
        mathDetail: 'Hesabu na %',
        scientific: 'Kisayansi',
        scientificDetail: 'Trig na Log',
        graphing: 'Grafu',
        graphingDetail: 'Chora f(x)',
        finance: 'Kifedha (Pro)',
        financeDetail: 'Zana 7 za Fedha',
        business: 'Biashara',
        businessDetail: 'Zana 7 na Workspace',
        length: 'Urefu',
        lengthDetail: 'Vipimo 8',
        weight: 'Uzito',
        weightDetail: 'Vipimo 7',
        temperature: 'Joto',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'Fungua cha Kawaida',
        scientific: 'Fungua cha Kisayansi',
        graph: 'Fungua Grafu',
        length: 'Badili Urefu',
        weight: 'Badili Uzito',
        temperature: 'Badili Joto',
      },
    },
    tools: {
      standard: {
        title: 'Kikokotoo cha Kawaida',
        category: 'Hesabu',
        description: 'Hesabu za haraka za kila siku, asilimia, mabano na hakikisho la moja kwa moja.',
      },
      scientific: {
        title: 'Kikokotoo cha Kisayansi',
        category: 'Kisayansi',
        description: 'Trigonometria (sin, cos, tan), logaritmi (log, ln), vipeo na DEG/RAD.',
      },
      graph: {
        title: 'Mchoraji wa Grafu',
        category: 'Grafu',
        description: 'Chora milinganyo ya f(x) na kukuza, kusogeza na kufuatilia nukta.',
      },
      length: {
        title: 'Kibadilishaji cha Urefu',
        category: 'Urefu',
        description: 'Badilisha mm, cm, m, km, inchi, futi, yadi na maili.',
      },
      weight: {
        title: 'Kibadilishaji cha Uzito',
        category: 'Uzito',
        description: 'Badilisha mg, g, kg, tani, aunzi, pauni na stone.',
      },
      temperature: {
        title: 'Kibadilishaji cha Joto',
        category: 'Joto',
        description: 'Badilisha Selsiasi (°C), Farenheiti (°F) na Kelvin (K) na kanuni.',
      },
      compound_interest: {
        title: 'Kikokotoo cha Riba Mchanganyiko',
        category: 'Kifedha · Pro',
        description: 'Kadiria salio la riba mchanganyiko, APY na ukuaji wa amana za mara kwa mara.',
      },
      investment_return: {
        title: 'Kikokotoo cha Faida ya Uwekezaji',
        category: 'Kifedha · Pro',
        description: 'Hesabu ROI, makadirio ya uwekezaji na thamani baada ya mfumuko wa bei.',
      },
      advanced_loan: {
        title: 'Kikokotoo cha Mkopo',
        category: 'Kifedha · Pro',
        description: 'Malipo ya kila mwezi, jumla ya riba na akiba ya malipo ya ziada.',
      },
      savings_goal: {
        title: 'Kikokotoo cha Lengo la Akiba',
        category: 'Kifedha · Pro',
        description: 'Hesabu kiasi cha kuweka kila mwezi ili kufikia lengo lako la akiba.',
      },
      profit_margin: {
        title: 'Kikokotoo cha Kiwango cha Faida',
        category: 'Kifedha · Pro',
        description: 'Hesabu asilimia ya faida ghafi, faida halisi na faida kwa kila mauzo.',
      },
      markup: {
        title: 'Kikokotoo cha Markup',
        category: 'Kifedha · Pro',
        description: 'Hesabu bei ya kuuza kutokana na gharama, asilimia ya markup na margin.',
      },
      break_even: {
        title: 'Kikokotoo cha Break-Even',
        category: 'Kifedha · Pro',
        description: 'Tambua idadi ya bidhaa na mapato yanayohitajika kufikia usawa.',
      },
      business_profit: {
        title: 'Kikokotoo cha Faida ya Biashara',
        category: 'Biashara',
        description: 'Chambua faida ghafi, EBIT, kodi na faida halisi ya biashara.',
      },
      product_pricing: {
        title: 'Kikokotoo cha Bei ya Bidhaa',
        category: 'Biashara',
        description: 'Panga bei ya kuuza kutokana na gharama, usafirishaji, ada na lengo la faida.',
      },
      profit_and_loss: {
        title: 'Kikokotoo cha Faida na Hasara (P&L)',
        category: 'Biashara',
        description: 'Andaa muhtasari wa P&L kuanzia mauzo hadi mapato halisi.',
      },
      business_expenses: {
        title: 'Kikokotoo cha Gharama za Biashara',
        category: 'Biashara',
        description: 'Fuatilia matumizi ya kila mwezi, kiwango cha mwaka na uwiano wa gharama.',
      },
      sales_revenue: {
        title: 'Kikokotoo cha Mapato ya Mauzo',
        category: 'Biashara',
        description: 'Hesabu mapato ghafi, punguzo, marejesho, mauzo halisi na VAT.',
      },
      business_break_even: {
        title: 'Break-Even ya Biashara',
        category: 'Biashara',
        description: 'Tambua oda za kila mwezi zinazohitajika kufikia usawa au lengo la faida.',
      },
      business_discount: {
        title: 'Kikokotoo cha Punguzo la Biashara',
        category: 'Biashara',
        description: 'Pima bei baada ya punguzo, faida ya oda na usalama wa margin.',
      },
      smart_workspace: {
        title: 'Smart Workspace na Hali za Bei',
        category: 'Biashara',
        description: 'Miradi, ripoti za mapato/faida, ulinganisho wa bidhaa na usafirishaji PDF/CSV.',
      },
    },
    calculator: {
      title: 'Kikokotoo',
      graph: 'Grafu',
      tabCalculator: 'Kikokotoo na Vipimo',
      tabFinancial: 'Kifedha (Pro)',
      tabBusiness: 'Biashara na Smart Workspace',
      clear: 'Futa',
      historyTitle: 'Historia',
      noCalculations: 'Hakuna mahesabu bado',
      freeHistoryHint: 'Mpango wa Bure unahifadhi hadi rekodi {limit}.',
      recentResultsHint: 'Matokeo yako ya hivi karibuni yataonekana hapa.',
      savedCountSingle: 'Hesabu 1 imehifadhiwa',
      savedCountMany: 'Hesabu {count} zimehifadhiwa',
      savedCountOf: '{count} kati ya {limit} zimehifadhiwa',
      savedCountOver: '{shown} zinaonekana ({count} zimehifadhiwa · Bure max {limit})',
      freeLimitTitle: 'Kikomo cha historia ya Bure kimefikiwa ({count}/{limit})',
      freeLimitBody:
        'Mpango wa Bure unahifadhi hadi rekodi {limit}. Vikokotoo vya msingi vinaendelea kufanya kazi; futa rekodi ya zamani au boresha hadi Pro.',
      resultNotSavedTitle: 'Tokeo halikuhifadhiwa — kikomo cha Bure ({count}/{limit})',
      preservedLimitBody:
        'Una rekodi {count} zilizohifadhiwa awali. Futa rekodi za zamani chini ili kufungua nafasi mpya.',
      upgradeToPro: 'Boresha hadi Pro',
      deleteRecord: 'Futa rekodi iliyohifadhiwa',
      downloadPdf: 'Pakua ripoti ya PDF',
      freeBannerTitle: 'Kikomo cha historia ya Bure kimefikiwa (rekodi 10 kati ya 10)',
      freeBannerSubtitle:
        'Vikokotoo vya msingi bado viko wazi. Futa rekodi ya zamani au boresha hadi Pro ({price}/mwezi).',
      chooseMonthlyPlan: 'Chagua Mpango wa Mwezi',
      workspaceNoticeVisitor: 'Unatumia kama mgeni — vikokotoo vya msingi vinafanya kazi sasa.',
      signInLink: 'Ingia ili kusawazisha historia',
    },
    auth: {
      loginTitle: 'Ingia kwenye Numera',
      registerTitle: 'Fungua akaunti yako ya Numera',
      forgotTitle: 'Weka upya nenosiri lako',
      resetTitle: 'Chagua nenosiri jipya',
      loginDesc: 'Fikia usajili wako, historia ya mahesabu na nafasi yako ya kazi.',
      registerDesc: 'Hifadhi mahesabu na udhibiti usajili wa kila mwezi kupitia Paystack.',
      forgotDesc: 'Weka barua pepe yako kupokea kiungo cha kurejesha nenosiri.',
      resetDesc: 'Weka nenosiri jipya kwa akaunti yako ya Numera.',
      signInTab: 'Ingia',
      createAccountTab: 'Fungua Akaunti',
      fullNameLabel: 'Jina kamili',
      fullNamePlaceholder: 'Amina Hassan',
      emailLabel: 'Anwani ya barua pepe',
      emailPlaceholder: 'wewe@mfano.com',
      passwordLabel: 'Nenosiri',
      newPasswordLabel: 'Nenosiri jipya',
      passwordPlaceholder: 'Angalau herufi 8',
      confirmPasswordLabel: 'Thibitisha nenosiri',
      confirmPasswordPlaceholder: 'Andika tena nenosiri',
      forgotPassword: 'Umesahau nenosiri?',
      backToSignIn: 'Rudi kuingia',
      cancel: 'Ghairi',
      close: 'Funga',
      pleaseWait: 'Tafadhali subiri...',
      submitLogin: 'Ingia',
      submitRegister: 'Fungua Akaunti',
      submitForgot: 'Tuma Kiungo',
      submitReset: 'Hifadhi Nenosiri Jipya',
      showPassword: 'Onyesha nenosiri',
      hidePassword: 'Ficha nenosiri',
      showConfirmPassword: 'Onyesha uthibitisho wa nenosiri',
      hideConfirmPassword: 'Ficha uthibitisho wa nenosiri',
      errEmail: 'Weka barua pepe sahihi.',
      errPasswordLen: 'Nenosiri lazima liwe na angalau herufi 8.',
      errPasswordMatch: 'Manenosiri hayalingani.',
      errSignIn: 'Kuingia kumeshindikana.',
      errCreateAccount: 'Imeshindwa kufungua akaunti.',
      errResetEmail: 'Imeshindwa kutuma barua pepe ya kurejesha.',
      errUpdatePassword: 'Imeshindwa kusasisha nenosiri.',
    },
    upgrade: {
      titleHistory: 'Fungua Historia Isiyo na Kikomo',
      titleLimit: 'Kikomo cha mahesabu ya Bure kimefikiwa',
      titleGraph: 'Fungua Mchoraji wa Grafu',
      titleScientific: 'Fungua Kikokotoo cha Kisayansi',
      titleDefault: 'Chagua mpango wa kila mwezi',
      subHistory:
        'Mpango wako wa Bure unajumuisha hadi rekodi 10. Boresha hadi Pro kwa historia isiyo na kikomo, bila matangazo na zana za kifedha.',
      subLimit: 'Boresha kwa historia isiyo na kikomo, bila matangazo na vikokotoo vya juu.',
      subGraph: 'Chora milinganyo ya kihisabati pamoja na kikokotoo cha kisayansi kwenye Pro na Business.',
      subScientific: 'Vipengele vya kisayansi (sin, cos, tan, log, ln) vinapatikana kwenye Pro na Business.',
      subDefault: 'Chagua Pro ({pro}/mwezi) au Business ({biz}/mwezi).',
      currencyLabel: 'Sarafu',
      billingAccount: 'Akaunti ya malipo: {email}',
      signInRequiredTitle: 'Unahitaji kuingia kabla ya malipo',
      signInRequiredDesc: 'Fungua au ingia kwenye akaunti yako ya Numera ili usajili wako usawazishwe.',
      startPro: 'Anza Pro ({price}/mwezi)',
      startBusiness: 'Anza Business ({price}/mwezi)',
      signInToSubscribe: 'Ingia ili Kujisajili',
      connecting: 'Inaunganisha na Paystack...',
      cancel: 'Ghairi',
      close: 'Funga',
      useCurrency: 'Tumia {currency}',
    },
    dashboard: {
      title: 'Dashibodi ya Mteja',
      subtitleGuest: 'Ingia ili kudhibiti usajili wako, matumizi na historia ya malipo.',
      protectedTitle: 'Eneo la Mteja Lililolindwa',
      protectedBody:
        'Hali ya usajili wako, sarafu ya malipo na risiti za Paystack zimefungwa kwenye akaunti yako ya Numera.',
      signIn: 'Ingia',
      createAccount: 'Fungua Akaunti',
      refresh: 'Sasisha',
      signOut: 'Toka',
      currentSubscription: 'Usajili wa Sasa',
      currencyAndBilling: 'Sarafu na Malipo',
      freeTier: 'Mpango wa Bure',
      activeAutoRenew: 'Inatumika · Usasishaji otomatiki umewashwa',
      activeCancelled: 'Inatumika · Usasishaji umesitishwa',
      attentionRequired: 'Inahitaji umakini wa malipo',
      cancelled: 'Imeghairiwa',
      expired: 'Imeisha muda',
      expiredPlanBadge: '{plan} · Imeisha muda',
      proExpiredNotice:
        'Usajili wako wa Pro umeisha muda. Sasisha usajili wako ili kurejesha ufikiaji wa vipengele vya Pro.',
      businessExpiredNotice:
        'Usajili wako wa Business umeisha muda. Sasisha usajili wako ili kurejesha ufikiaji wa zana na ripoti za Business.',
      previousPlanLabel: 'Mpango uliopita',
      statusLabel: 'Hali',
      expirationDateLabel: 'Tarehe ya kuisha',
      renewPlanCta: 'Sasisha {plan}',
      chooseAnotherPlanCta: 'Chagua Mpango Mwingine',
      dataPreservedNote:
        'Mahesabu yako yaliyohifadhiwa, historia, ripoti, miradi ya biashara, data ya workspace na ulinganisho wa hali zimehifadhiwa kwa usalama.',
      activeStatusShort: 'Inatumika',
    },
    footer: {
      tagline: 'Jukwaa sahihi la mahesabu na ubadilishaji vipimo',
      home: 'Mwanzo',
      calculators: 'Vikokotoo',
      pricing: 'Bei',
      dashboard: 'Dashibodi',
      about: 'Kuhusu Numera',
      contact: 'Wasiliana',
      privacy: 'Sera ya Faragha',
      terms: 'Masharti ya Huduma',
      rights: '© {year} Numera. Mipango ya kila mwezi pekee kwa NGN na USD.',
      navigationAria: 'Urambazaji wa chini',
      infoAria: 'Viungo vya taarifa na sheria',
    },
    info: {
      about: {
        title: 'Kuhusu Numera',
        subtitle: 'Imejengwa kwa mahesabu sahihi ya kila siku, kifedha na biashara.',
        sections: [
          {
            heading: 'Kile Numera Inafanya',
            body: 'Numera inatoa hesabu za kawaida, ubadilishaji wa vipimo (urefu, uzito, joto), hesabu za kisayansi, grafu, vikokotoo 7 vya kifedha (Pro), na zana 7 za biashara zenye Smart Workspace.',
          },
          {
            heading: 'Kanuni Wazi na Sarafu Mbili',
            body: 'Kila hesabu hutumia kanuni sahihi za kihisabati. Vikokotoo vya fedha na biashara vinatumia NGN (₦) na USD ($) bila kuchanganya sarafu kwa siri.',
          },
          {
            heading: 'Mipango Rahisi ya Kila Mwezi',
            body: 'Anza na Bure au boresha kila mwezi kupitia Paystack kwenda Pro au Business kwa historia isiyo na kikomo na ripoti za PDF/CSV.',
          },
        ],
      },
      contact: {
        title: 'Wasiliana na Numera',
        subtitle: 'Taarifa za msaada na malipo kwa watumiaji wa Numera.',
        sections: [
          {
            heading: 'Msaada wa Akaunti na Usajili',
            body: 'Kwa masuala ya usajili au malipo ya Paystack, ingia kwenye Dashibodi ya Numera ili kuona hali ya mpango wako na risiti kabla ya kuwasiliana na msimamizi wa mfumo wako.',
          },
          {
            heading: 'Kurejesha Nenosiri',
            body: 'Ukishindwa kuingia, fungua kidirisha cha Ingia na uchague "Umesahau nenosiri?" kupokea kiungo cha kurejesha.',
          },
        ],
      },
      privacy: {
        title: 'Sera ya Faragha',
        subtitle: 'Jinsi Numera inavyoshughulikia mapendeleo, mahesabu na akaunti.',
        sections: [
          {
            heading: 'Mapendeleo ya Mgeni',
            body: 'Bila kuingia, Numera inahifadhi tu mandhari, lugha, sarafu na hadi rekodi 10 za mgeni kwenye kivinjari chako.',
          },
          {
            heading: 'Akaunti na Usalama',
            body: 'Uthibitishaji wa akaunti, historia iliyohifadhiwa na miradi ya biashara huhifadhiwa kwa usalama kwenye hifadhidata ya seva (Supabase). Data binafsi haionyeshwi kwa wageni.',
          },
          {
            heading: 'Malipo',
            body: 'Usajili wa kila mwezi huchakatwa moja kwa moja na Paystack. Numera haihifadhi taarifa za kadi yako.',
          },
        ],
      },
      terms: {
        title: 'Masharti ya Huduma',
        subtitle: 'Masharti ya matumizi ya vikokotoo na usajili wa Numera.',
        sections: [
          {
            heading: 'Matokeo ya Mahesabu',
            body: 'Vikokotoo na ripoti za Numera hutumia kanuni sahihi za kihisabati kwa madhumuni ya kupanga na taarifa. Thibitisha maamuzi muhimu ya kodi au uwekezaji na mtaalamu.',
          },
          {
            heading: 'Usajili wa Kila Mwezi',
            body: 'Mipango ya kulipia hutozwa kila mwezi pekee kwa NGN (₦) au USD ($) kupitia Paystack. Rekodi zilizopo za watumiaji wa Bure hazifutwi kiotomatiki.',
          },
          {
            heading: 'Matumizi Sahihi',
            body: 'Usijaribu kukwepa vizuizi vya usajili au uthibitishaji wa seva.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'Umetoka kwa usalama.',
      accountCreated: 'Akaunti imefunguliwa. Karibu Numera.',
      signedIn: 'Umeingia kwa mafanikio.',
      paymentVerifying: 'Inathibitisha malipo yako ya Paystack na seva yetu...',
      dismiss: 'Funga arifa',
      retry: 'Jaribu tena',
      sciRequired: 'Vipengele vya kisayansi vinahitaji mpango wa Pro au Business.',
      signInForPlan: 'Ingia au jisajili ili kujiunga na {plan} ({price}/mwezi).',
      signInForVerify: 'Ingia ili kukamilisha uthibitishaji wa malipo yako ya Paystack.',
      newPasswordPrompt: 'Weka nenosiri jipya kwa akaunti yako ya Numera.',
      resetSuccess: 'Nenosiri limesasishwa.',
      themeSwitchedDark: 'Umebadilisha kwenda Hali ya Giza',
      themeSwitchedLight: 'Umebadilisha kwenda Hali ya Mwanga',
      languageSwitched: 'Lugha imebadilishwa kuwa {language}',
    },
  },

  fr: {
    nav: {
      upgradeToPro: 'PASSER À PRO',
      signIn: 'CONNEXION',
      register: 'Créer un compte',
      home: 'Accueil',
      calculators: 'Calculatrices',
      pricing: 'Tarifs',
      dashboard: 'Tableau de bord',
      signOut: 'Déconnexion',
      lightMode: 'Mode clair',
      darkMode: 'Mode sombre',
      themeMenuLabel: 'Thème',
      languageMenuLabel: 'Choisir la langue',
      plansDropdownTitle: 'Forfaits mensuels Numera',
      monthlyOnlyNote: 'Facturation mensuelle uniquement en NGN (₦) ou USD ($).',
      signInToSubscribe: 'Connectez-vous ou créez un compte pour vous abonner.',
      exploreAllPlans: 'Comparer tous les forfaits',
      currentPlan: 'Actuel',
      choosePlan: 'Choisir {plan}',
      startFree: 'Commencer gratuitement',
      openMenu: 'Ouvrir le menu',
      closeMenu: 'Fermer le menu',
      accountMenu: 'Compte',
      signedInAs: 'Connecté en tant que {email}',
      currencyLabel: 'Devise',
    },
    plans: {
      free: {
        name: 'Gratuit',
        kicker: 'Essentiels du quotidien',
        shortDesc: 'Calculatrices de base, max 10 historiques enregistrés et publicités.',
        desc: 'Outils de calcul essentiels avec explications standard et accès financé par la publicité.',
        benefits: [
          'Calculatrice standard et convertisseurs',
          'Jusqu’à 10 calculs enregistrés',
          'Explications standard des calculs',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'Particuliers et finance personnelle',
        shortDesc: 'Historique illimité, 7 outils financiers, rapports PDF et sans publicité.',
        desc: 'Calculs sans publicité, historique illimité, outils financiers avancés et exports PDF.',
        benefits: [
          'Historique illimité et sans publicité',
          'Mode scientifique, graphiques et 7 outils financiers',
          'Explications détaillées et rapports PDF',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'Entreprises et tarification',
        shortDesc: 'Suite Business, rapports financiers, Smart Workspace et exports.',
        desc: 'Suite complète de rentabilité, prix et rapports financiers avec Smart Workspace.',
        benefits: [
          'Tout Pro plus 7 calculatrices Business',
          'Smart Workspace et scénarios de prix',
          'Exports de rapports PDF et CSV',
        ],
      },
      mostPopular: 'Le plus populaire',
      recommended: 'Recommandé',
      active: 'Actif',
      perMonth: '/ mois',
      currentFreeTier: 'Forfait gratuit actuel',
      subscribeToPro: 'S’abonner à Pro ({price}/mois)',
      subscribeToBusiness: 'S’abonner à Business ({price}/mois)',
      openFreeCalculator: 'Ouvrir la calculatrice gratuite',
      currentPlanDashboard: 'Forfait actuel · Tableau de bord',
      compareAllPlans: 'Comparer les forfaits',
      monthlyTitle: 'Forfaits mensuels',
      monthlySubtitle:
        'Comparez Gratuit ({free}/mois), Pro ({pro}/mois) et Business ({biz}/mois). Facturation mensuelle uniquement en NGN (₦) ou USD ($), sans forfait annuel ni conversion automatique.',
      signInRequiredForPaid: 'Connexion requise pour les forfaits payants',
      billingCurrencyLabel: 'Devise de facturation : {currency} ({symbol})',
      paystackNotConfigured: 'Clés Paystack non configurées sur le serveur',
      paystackTestMode: 'Mode test Paystack',
      paystackLive: 'Paystack Live',
      manageBilling: 'Gérer la facturation',
      openingBilling: 'Ouverture...',
      switchToCurrency: 'Passer en {currency} ({symbol})',
      planUnavailable: 'Forfait {currency} indisponible',
      connecting: 'Connexion...',
      chooseMonthlyPlan: 'Choisir un forfait mensuel',
      signInOrRegister: 'Se connecter ou s’inscrire',
    },
    hero: {
      eyebrow: 'Espace précis de calcul, finance et gestion',
      titleLine1: 'Conçu pour l’exactitude.',
      titleLine2: 'Pensé pour vos décisions.',
      description:
        'Calculs courants, graphiques scientifiques, conversions d’unités, tableaux d’emprunt, marges et scénarios tarifaires avec formules explicites et exports nets.',
      searchPlaceholder: 'Rechercher un outil ou saisir une expression (ex. 2400 * 0.15)...',
      searchAriaLabel: 'Rechercher une calculatrice ou saisir une expression',
      searchSubmitLabel: 'Rechercher',
      suggestionsAriaLabel: 'Suggestions de calculatrices',
      openExpression: 'Ouvrir l’expression dans la calculatrice',
      exploreCalculators: 'Explorer les calculatrices',
      createAccount: 'Créer un compte',
      goToDashboard: 'Aller au tableau de bord',
      noSearchMatches: 'Aucune calculatrice trouvée.',
    },
    home: {
      popularEyebrow: 'Prêt à l’emploi',
      popularTitle: 'Calculatrices populaires',
      popularSubtitle:
        'Ouvrez immédiatement l’outil souhaité — les calculatrices de base et convertisseurs fonctionnent sans compte.',
      openWorkspace: 'Ouvrir l’espace',
      categoriesEyebrow: 'Classées par usage',
      categoriesTitle: 'Catégories de calculatrices',
      categoriesSubtitle:
        'Parcourez uniquement les catégories réellement disponibles sur Numera.',
      whyEyebrow: 'Pourquoi utiliser Numera ?',
      whyTitle: 'Des outils précis, clairs et fiables',
      whySubtitle:
        'Chaque calcul repose sur des formules mathématiques explicites avec détails, gestion des devises et historique.',
      tryCalculatorFree: 'Essayer gratuitement',
      plansEyebrow: 'Tarification mensuelle transparente',
      plansTitle: 'Des forfaits pour chaque besoin',
      plansSubtitle:
        'Commencez gratuitement ou passez à Pro et Business pour l’historique illimité, sans publicité et les rapports.',
      ctaEyebrow: 'Prêt en quelques secondes',
      ctaTitle: 'Commencez à calculer avec Numera',
      ctaSubtitle:
        'Utilisez les calculatrices dans votre navigateur ou créez un compte pour sauvegarder votre historique.',
      openCalculator: 'Ouvrir la calculatrice',
      signUpFree: 'Créer un compte gratuit',
      viewDashboard: 'Voir le tableau de bord',
      myDashboard: 'Mon tableau de bord',
      welcomeBack: 'Bon retour, {name}',
      currentPlanBadge: 'Forfait {plan}',
      quickAccessTitle: 'Accès rapide',
      quickAccessSubtitle: 'Reprenez vos calculs enregistrés ou ouvrez votre tableau de bord.',
      savedCalculationsTitle: 'Calculs récents enregistrés',
      savedCalculationsEmpty: 'Aucun calcul enregistré pour le moment. Lancez un calcul pour le voir ici.',
      openHistory: 'Ouvrir l’historique',
      unlimitedSavedHint: 'Historique illimité',
      visitorSignInCta: 'Se connecter',
      accountPlanLabel: 'Forfait : {plan}',
      includedFree: 'Inclus en Gratuit',
      allPlansFree: 'Tous les forfaits · Gratuit',
      proAndBusiness: 'Pro et Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'Résultats basés sur des formules',
        accurateBody:
          'L’arithmétique, la trigonométrie, les conversions et les modèles financiers utilisent des formules déterministes.',
        historyTitle: 'Historique et rappel',
        historyBody:
          'Enregistrez jusqu’à 10 calculs gratuitement ou profitez d’un historique illimité avec Pro et Business.',
        suiteTitle: 'Outils avancés Pro et Business',
        suiteBody:
          'Accédez à 7 outils financiers sur Pro et 7 outils Business avec comparaison de scénarios sur Business.',
        reportsTitle: 'Exports PDF et CSV',
        reportsBody:
          'Téléchargez les explications détaillées en PDF (Pro) et les rapports de projets en PDF ou CSV (Business).',
      },
      catLabels: {
        math: 'Calculs de base',
        mathDetail: 'Arithmétique et %',
        scientific: 'Scientifique',
        scientificDetail: 'Trig et Log',
        graphing: 'Graphiques',
        graphingDetail: 'Tracer f(x)',
        finance: 'Finance (Pro)',
        financeDetail: '7 outils financiers',
        business: 'Suite Business',
        businessDetail: '7 outils et espace',
        length: 'Longueur',
        lengthDetail: '8 unités',
        weight: 'Poids',
        weightDetail: '7 unités',
        temperature: 'Température',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'Lancer Standard',
        scientific: 'Ouvrir Scientifique',
        graph: 'Ouvrir Graphique',
        length: 'Convertir longueur',
        weight: 'Convertir poids',
        temperature: 'Convertir température',
      },
    },
    tools: {
      standard: {
        title: 'Calculatrice standard',
        category: 'Maths',
        description: 'Arithmétique rapide, pourcentages, parenthèses et aperçu instantané.',
      },
      scientific: {
        title: 'Calculatrice scientifique',
        category: 'Scientifique',
        description: 'Trigonométrie (sin, cos, tan), logarithmes (log, ln), exposants et DEG/RAD.',
      },
      graph: {
        title: 'Grapheur de fonctions',
        category: 'Graphiques',
        description: 'Tracez f(x) avec zoom, déplacement et suivi des coordonnées.',
      },
      length: {
        title: 'Convertisseur de longueur',
        category: 'Longueur',
        description: 'Convertissez mm, cm, m, km, pouces, pieds, yards et miles.',
      },
      weight: {
        title: 'Convertisseur de poids',
        category: 'Poids',
        description: 'Convertissez mg, g, kg, tonnes, onces, livres et stones.',
      },
      temperature: {
        title: 'Convertisseur de température',
        category: 'Température',
        description: 'Convertissez Celsius (°C), Fahrenheit (°F) et Kelvin (K).',
      },
      compound_interest: {
        title: 'Intérêts composés',
        category: 'Finance · Pro',
        description: 'Projetez le capital composé, le rendement annuel effectif et les versements.',
      },
      investment_return: {
        title: 'Rendement d’investissement',
        category: 'Finance · Pro',
        description: 'Calculez le ROI total, la valeur future et l’effet de l’inflation.',
      },
      advanced_loan: {
        title: 'Calculateur de prêt avancé',
        category: 'Finance · Pro',
        description: 'Mensualités, intérêts totaux et économies liées aux paiements anticipés.',
      },
      savings_goal: {
        title: 'Objectif d’épargne',
        category: 'Finance · Pro',
        description: 'Calculez le dépôt mensuel requis pour atteindre votre objectif.',
      },
      profit_margin: {
        title: 'Marge bénéficiaire',
        category: 'Finance · Pro',
        description: 'Calculez la marge brute, la marge nette et le bénéfice par vente.',
      },
      markup: {
        title: 'Calculateur de majoration',
        category: 'Finance · Pro',
        description: 'Déterminez le prix de vente à partir du coût et du pourcentage de majoration.',
      },
      break_even: {
        title: 'Seuil de rentabilité',
        category: 'Finance · Pro',
        description: 'Trouvez le volume d’unités et le chiffre d’affaires d’équilibre.',
      },
      business_profit: {
        title: 'Bénéfice d’entreprise',
        category: 'Suite Business',
        description: 'Analysez marge brute, EBIT, impôts et marge nette.',
      },
      product_pricing: {
        title: 'Tarification produit',
        category: 'Suite Business',
        description: 'Fixez un prix de vente selon coût, livraison, frais et marge cible.',
      },
      profit_and_loss: {
        title: 'Compte de résultat (P&L)',
        category: 'Suite Business',
        description: 'Élaborez un résumé P&L des ventes brutes au résultat net.',
      },
      business_expenses: {
        title: 'Dépenses d’entreprise',
        category: 'Suite Business',
        description: 'Suivez les coûts fixes/variables mensuels et le ratio de dépenses.',
      },
      sales_revenue: {
        title: 'Chiffre d’affaires',
        category: 'Suite Business',
        description: 'Calculez ventes brutes, remises, retours, ventes nettes et TVA.',
      },
      business_break_even: {
        title: 'Rentabilité Business',
        category: 'Suite Business',
        description: 'Calculez les commandes mensuelles d’équilibre et l’objectif de bénéfice.',
      },
      business_discount: {
        title: 'Remise commerciale',
        category: 'Suite Business',
        description: 'Évaluez prix remisé, profit total et sécurité de marge.',
      },
      smart_workspace: {
        title: 'Smart Workspace et scénarios',
        category: 'Suite Business',
        description: 'Projets, rapports revenus/bénéfices, comparaisons et exports PDF/CSV.',
      },
    },
    calculator: {
      title: 'Calculatrice',
      graph: 'Graphique',
      tabCalculator: 'Calculatrice & Convertisseur',
      tabFinancial: 'Finance (Pro)',
      tabBusiness: 'Business & Smart Workspace',
      clear: 'Effacer',
      historyTitle: 'Historique',
      noCalculations: 'Aucun calcul pour le moment',
      freeHistoryHint: 'Le forfait gratuit enregistre jusqu’à {limit} calculs.',
      recentResultsHint: 'Vos résultats récents apparaîtront ici.',
      savedCountSingle: '1 calcul enregistré',
      savedCountMany: '{count} calculs enregistrés',
      savedCountOf: '{count} sur {limit} enregistrés',
      savedCountOver: '{shown} affichés ({count} enregistrés · max Gratuit {limit})',
      freeLimitTitle: 'Limite gratuite atteinte ({count}/{limit})',
      freeLimitBody:
        'Le forfait gratuit enregistre jusqu’à {limit} calculs. Les calculatrices de base restent ouvertes ; supprimez une entrée ou passez à Pro.',
      resultNotSavedTitle: 'Résultat non enregistré — limite atteinte ({count}/{limit})',
      preservedLimitBody:
        'Vous avez {count} enregistrements conservés. Supprimez-en ci-dessous pour libérer de l’espace.',
      upgradeToPro: 'Passer à Pro',
      deleteRecord: 'Supprimer cet enregistrement',
      downloadPdf: 'Télécharger le rapport PDF',
      freeBannerTitle: 'Limite gratuite atteinte (10 sur 10 enregistrés)',
      freeBannerSubtitle:
        'Les calculatrices de base restent accessibles. Supprimez un ancien calcul ou passez à Pro ({price}/mois).',
      chooseMonthlyPlan: 'Choisir un forfait',
      workspaceNoticeVisitor: 'Mode invité — les calculatrices de base fonctionnent immédiatement.',
      signInLink: 'Se connecter pour synchroniser',
    },
    auth: {
      loginTitle: 'Connexion à Numera',
      registerTitle: 'Créer votre compte Numera',
      forgotTitle: 'Réinitialiser votre mot de passe',
      resetTitle: 'Choisir un nouveau mot de passe',
      loginDesc: 'Accédez à votre abonnement, votre historique et votre espace.',
      registerDesc: 'Sauvegardez vos calculs et gérez vos abonnements mensuels via Paystack.',
      forgotDesc: 'Entrez votre e-mail pour recevoir un lien de récupération.',
      resetDesc: 'Saisissez un nouveau mot de passe pour votre compte Numera.',
      signInTab: 'Connexion',
      createAccountTab: 'Créer un compte',
      fullNameLabel: 'Nom complet',
      fullNamePlaceholder: 'Camille Laurent',
      emailLabel: 'Adresse e-mail',
      emailPlaceholder: 'vous@exemple.com',
      passwordLabel: 'Mot de passe',
      newPasswordLabel: 'Nouveau mot de passe',
      passwordPlaceholder: '8 caractères minimum',
      confirmPasswordLabel: 'Confirmer le mot de passe',
      confirmPasswordPlaceholder: 'Ressaisissez le mot de passe',
      forgotPassword: 'Mot de passe oublié ?',
      backToSignIn: 'Retour à la connexion',
      cancel: 'Annuler',
      close: 'Fermer',
      pleaseWait: 'Veuillez patienter...',
      submitLogin: 'Se connecter',
      submitRegister: 'Créer un compte',
      submitForgot: 'Envoyer le lien',
      submitReset: 'Enregistrer le mot de passe',
      showPassword: 'Afficher le mot de passe',
      hidePassword: 'Masquer le mot de passe',
      showConfirmPassword: 'Afficher la confirmation',
      hideConfirmPassword: 'Masquer la confirmation',
      errEmail: 'Entrez une adresse e-mail valide.',
      errPasswordLen: 'Le mot de passe doit contenir au moins 8 caractères.',
      errPasswordMatch: 'Les mots de passe ne correspondent pas.',
      errSignIn: 'Échec de la connexion.',
      errCreateAccount: 'Impossible de créer le compte.',
      errResetEmail: 'Impossible d’envoyer l’e-mail de réinitialisation.',
      errUpdatePassword: 'Impossible de mettre à jour le mot de passe.',
    },
    upgrade: {
      titleHistory: 'Débloquez l’historique illimité',
      titleLimit: 'Limite gratuite atteinte',
      titleGraph: 'Débloquez les graphiques en direct',
      titleScientific: 'Débloquez la calculatrice scientifique',
      titleDefault: 'Choisir un forfait mensuel',
      subHistory:
        'Votre forfait gratuit inclut jusqu’à 10 enregistrements. Passez à Pro pour un historique illimité et sans publicité.',
      subLimit: 'Passez à un forfait payant pour un historique illimité et des outils avancés.',
      subGraph: 'Visualisez vos fonctions avec Pro et Business.',
      subScientific: 'Les fonctions scientifiques (sin, cos, tan, log, ln) nécessitent Pro ou Business.',
      subDefault: 'Choisissez Pro ({pro}/mois) ou Business ({biz}/mois).',
      currencyLabel: 'Devise',
      billingAccount: 'Compte de facturation : {email}',
      signInRequiredTitle: 'Connexion requise avant le paiement',
      signInRequiredDesc: 'Créez ou ouvrez votre compte Numera pour synchroniser votre abonnement.',
      startPro: 'Démarrer Pro ({price}/mois)',
      startBusiness: 'Démarrer Business ({price}/mois)',
      signInToSubscribe: 'Se connecter pour s’abonner',
      connecting: 'Connexion à Paystack...',
      cancel: 'Annuler',
      close: 'Fermer',
      useCurrency: 'Utiliser {currency}',
    },
    dashboard: {
      title: 'Tableau de bord client',
      subtitleGuest: 'Connectez-vous pour gérer votre abonnement et vos paiements.',
      protectedTitle: 'Espace client protégé',
      protectedBody:
        'Votre statut d’abonnement, devise et reçus Paystack sont liés à votre compte Numera.',
      signIn: 'Se connecter',
      createAccount: 'Créer un compte',
      refresh: 'Actualiser',
      signOut: 'Déconnexion',
      currentSubscription: 'Abonnement actuel',
      currencyAndBilling: 'Devise et facturation',
      freeTier: 'Forfait Gratuit',
      activeAutoRenew: 'Actif · Renouvellement auto',
      activeCancelled: 'Actif · Renouvellement annulé',
      attentionRequired: 'Action de paiement requise',
      cancelled: 'Annulé',
      expired: 'Expiré',
      expiredPlanBadge: '{plan} · Expiré',
      proExpiredNotice:
        'Votre abonnement Pro a expiré. Renouvelez votre abonnement pour retrouver l’accès aux fonctionnalités Pro.',
      businessExpiredNotice:
        'Votre abonnement Business a expiré. Renouvelez votre abonnement pour retrouver l’accès aux outils et rapports Business.',
      previousPlanLabel: 'Forfait précédent',
      statusLabel: 'Statut',
      expirationDateLabel: 'Date d’expiration',
      renewPlanCta: 'Renouveler {plan}',
      chooseAnotherPlanCta: 'Choisir un autre forfait',
      dataPreservedNote:
        'Vos calculs enregistrés, votre historique, vos rapports, vos projets Business, votre espace de travail et vos comparaisons de scénarios sont conservés en sécurité.',
      activeStatusShort: 'Actif',
    },
    footer: {
      tagline: 'Plateforme de calcul et conversion précise',
      home: 'Accueil',
      calculators: 'Calculatrices',
      pricing: 'Tarifs',
      dashboard: 'Tableau de bord',
      about: 'À propos',
      contact: 'Contact',
      privacy: 'Confidentialité',
      terms: 'Conditions d’utilisation',
      rights: '© {year} Numera. Forfaits mensuels uniquement en NGN et USD.',
      navigationAria: 'Navigation pied de page',
      infoAria: 'Informations et mentions légales',
    },
    info: {
      about: {
        title: 'À propos de Numera',
        subtitle: 'Conçu pour des calculs quotidiens, financiers et professionnels fiables.',
        sections: [
          {
            heading: 'Ce que propose Numera',
            body: 'Calculs standard, convertisseurs d’unités, mode scientifique, grapheur de fonctions, 7 outils financiers Pro et une suite Business avec Smart Workspace.',
          },
          {
            heading: 'Formules explicites et double devise',
            body: 'Chaque calcul applique des formules mathématiques exactes. Les devises NGN (₦) et USD ($) restent séparées sans conversion automatique.',
          },
          {
            heading: 'Forfaits mensuels simples',
            body: 'Commencez gratuitement ou passez à Pro ou Business via Paystack pour un historique illimité et des exports PDF/CSV.',
          },
        ],
      },
      contact: {
        title: 'Contacter Numera',
        subtitle: 'Assistance compte et facturation.',
        sections: [
          {
            heading: 'Support et abonnements',
            body: 'Connectez-vous au tableau de bord pour consulter votre forfait actif, devise et reçus Paystack avant de contacter l’administrateur de votre espace.',
          },
          {
            heading: 'Récupération du mot de passe',
            body: 'Utilisez l’option « Mot de passe oublié ? » dans la fenêtre de connexion pour recevoir un lien de réinitialisation.',
          },
        ],
      },
      privacy: {
        title: 'Politique de confidentialité',
        subtitle: 'Gestion des préférences, calculs et comptes.',
        sections: [
          {
            heading: 'Navigation invitée',
            body: 'Sans compte, seuls votre thème, langue, devise et jusqu’à 10 calculs invités sont stockés dans votre navigateur.',
          },
          {
            heading: 'Comptes et sécurité',
            body: 'Les données de compte, historiques et projets Business sont stockés de façon sécurisée via Supabase et jamais exposés aux visiteurs non connectés.',
          },
          {
            heading: 'Paiements',
            body: 'Les paiements sont traités par Paystack. Numera ne stocke jamais les données de votre carte bancaire.',
          },
        ],
      },
      terms: {
        title: 'Conditions d’utilisation',
        subtitle: 'Règles d’utilisation de Numera.',
        sections: [
          {
            heading: 'Résultats de calcul',
            body: 'Les résultats reposent sur des formules programmées à titre informatif. Vérifiez les décisions fiscales ou juridiques auprès d’un professionnel.',
          },
          {
            heading: 'Abonnements mensuels',
            body: 'Les forfaits payants sont mensuels uniquement en NGN (₦) ou USD ($) via Paystack. Les historiques existants au-delà de 10 ne sont pas supprimés.',
          },
          {
            heading: 'Usage acceptable',
            body: 'Il est interdit de contourner les contrôles d’accès ou la vérification serveur.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'Déconnexion réussie.',
      accountCreated: 'Compte créé. Bienvenue sur Numera.',
      signedIn: 'Connexion réussie.',
      paymentVerifying: 'Vérification du paiement Paystack auprès du serveur...',
      dismiss: 'Fermer la notification',
      retry: 'Réessayer',
      sciRequired: 'Les fonctions scientifiques nécessitent Pro ou Business.',
      signInForPlan: 'Connectez-vous ou inscrivez-vous pour {plan} ({price}/mois).',
      signInForVerify: 'Connectez-vous pour terminer la vérification Paystack.',
      newPasswordPrompt: 'Entrez un nouveau mot de passe pour votre compte Numera.',
      resetSuccess: 'Mot de passe mis à jour.',
      themeSwitchedDark: 'Passé en mode sombre',
      themeSwitchedLight: 'Passé en mode clair',
      languageSwitched: 'Langue changée : {language}',
    },
  },

  es: {
    nav: {
      upgradeToPro: 'MEJORAR A PRO',
      signIn: 'INICIAR SESIÓN',
      register: 'Crear cuenta',
      home: 'Inicio',
      calculators: 'Calculadoras',
      pricing: 'Precios',
      dashboard: 'Panel',
      signOut: 'Cerrar sesión',
      lightMode: 'Modo claro',
      darkMode: 'Modo oscuro',
      themeMenuLabel: 'Tema',
      languageMenuLabel: 'Seleccionar idioma',
      plansDropdownTitle: 'Planes mensuales de Numera',
      monthlyOnlyNote: 'Solo facturación mensual en NGN (₦) o USD ($).',
      signInToSubscribe: 'Inicia sesión o crea una cuenta para suscribirte.',
      exploreAllPlans: 'Comparar todos los planes',
      currentPlan: 'Actual',
      choosePlan: 'Elegir {plan}',
      startFree: 'Empezar gratis',
      openMenu: 'Abrir menú',
      closeMenu: 'Cerrar menú',
      accountMenu: 'Cuenta',
      signedInAs: 'Sesión iniciada como {email}',
      currencyLabel: 'Moneda',
    },
    plans: {
      free: {
        name: 'Gratis',
        kicker: 'Esenciales diarios',
        shortDesc: 'Calculadoras básicas, máx. 10 registros y anuncios.',
        desc: 'Herramientas esenciales con explicaciones estándar y acceso con anuncios.',
        benefits: [
          'Calculadora estándar y conversores de unidades',
          'Hasta 10 registros guardados en el historial',
          'Explicaciones estándar de cálculo',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'Uso personal y financiero',
        shortDesc: 'Historial ilimitado, 7 calculadoras financieras, PDF y sin anuncios.',
        desc: 'Cálculos sin anuncios, historial ilimitado, herramientas financieras y reportes PDF.',
        benefits: [
          'Historial ilimitado y sin anuncios',
          'Modo científico, gráficos y 7 herramientas financieras',
          'Explicaciones detalladas y reportes PDF',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'Empresas y precios',
        shortDesc: 'Suite Business, reportes financieros, Smart Workspace y exportaciones.',
        desc: 'Suite completa de ganancias, precios y reportes financieros con Smart Workspace.',
        benefits: [
          'Todo Pro más 7 calculadoras Business',
          'Smart Workspace y escenarios de precios',
          'Exportación de reportes PDF y CSV',
        ],
      },
      mostPopular: 'Más popular',
      recommended: 'Recomendado',
      active: 'Activo',
      perMonth: '/ mes',
      currentFreeTier: 'Plan gratuito actual',
      subscribeToPro: 'Suscribirse a Pro ({price}/mes)',
      subscribeToBusiness: 'Suscribirse a Business ({price}/mes)',
      openFreeCalculator: 'Abrir calculadora gratis',
      currentPlanDashboard: 'Plan actual · Panel',
      compareAllPlans: 'Comparar todos los planes',
      monthlyTitle: 'Planes de suscripción mensual',
      monthlySubtitle:
        'Compara Gratis ({free}/mes), Pro ({pro}/mes) y Business ({biz}/mes). Solo facturación mensual en NGN (₦) o USD ($), sin planes anuales ni conversión automática.',
      signInRequiredForPaid: 'Inicia sesión para planes de pago',
      billingCurrencyLabel: 'Moneda de facturación: {currency} ({symbol})',
      paystackNotConfigured: 'Claves de Paystack aún no configuradas en el servidor',
      paystackTestMode: 'Modo de prueba Paystack',
      paystackLive: 'Paystack Live',
      manageBilling: 'Gestionar facturación',
      openingBilling: 'Abriendo...',
      switchToCurrency: 'Cambiar a {currency} ({symbol})',
      planUnavailable: 'Plan {currency} no disponible',
      connecting: 'Conectando...',
      chooseMonthlyPlan: 'Elegir plan mensual',
      signInOrRegister: 'Iniciar sesión o registrarse',
    },
    hero: {
      eyebrow: 'Entorno preciso de cálculo, finanzas y negocio',
      titleLine1: 'Hecho para datos exactos.',
      titleLine2: 'Listo para decidir mejor.',
      description:
        'Resuelve operaciones diarias, gráficos científicos, conversiones, tablas de préstamos, márgenes y precios de negocio con fórmulas explícitas y exportaciones limpias.',
      searchPlaceholder: 'Busca una herramienta o escribe una expresión (ej. 2400 * 0.15)...',
      searchAriaLabel: 'Buscar una calculadora o escribir una expresión',
      searchSubmitLabel: 'Buscar calculadoras',
      suggestionsAriaLabel: 'Sugerencias de calculadoras',
      openExpression: 'Abrir expresión en Calculadora',
      exploreCalculators: 'Explorar calculadoras',
      createAccount: 'Crear cuenta',
      goToDashboard: 'Ir al panel',
      noSearchMatches: 'No se encontraron calculadoras.',
    },
    home: {
      popularEyebrow: 'Listo para usar',
      popularTitle: 'Calculadoras populares',
      popularSubtitle:
        'Abre directamente la herramienta que necesitas: las calculadoras básicas y conversores funcionan sin registrarse.',
      openWorkspace: 'Abrir espacio',
      categoriesEyebrow: 'Organizado por flujo',
      categoriesTitle: 'Categorías de calculadoras',
      categoriesSubtitle:
        'Explora las categorías reales implementadas en Numera.',
      whyEyebrow: '¿Por qué usar Numera?',
      whyTitle: 'Precisión sin desorden',
      whySubtitle:
        'Cada resultado se calcula con fórmulas matemáticas explícitas, soporte de moneda e historial opcional.',
      tryCalculatorFree: 'Probar gratis',
      plansEyebrow: 'Precios mensuales transparentes',
      plansTitle: 'Planes para cada necesidad',
      plansSubtitle:
        'Empieza gratis o desbloquea finanzas, herramientas Business, sin anuncios e historial ilimitado.',
      ctaEyebrow: 'Listo en segundos',
      ctaTitle: 'Empieza a calcular con Numera hoy',
      ctaSubtitle:
        'Realiza cálculos y conversiones en tu navegador o crea una cuenta para guardar tu historial.',
      openCalculator: 'Abrir calculadora',
      signUpFree: 'Crear cuenta gratis',
      viewDashboard: 'Ver panel',
      myDashboard: 'Mi panel',
      welcomeBack: 'Bienvenido de nuevo, {name}',
      currentPlanBadge: 'Plan {plan}',
      quickAccessTitle: 'Acceso rápido',
      quickAccessSubtitle: 'Retoma tus cálculos guardados o abre tu panel de cuenta.',
      savedCalculationsTitle: 'Cálculos guardados recientes',
      savedCalculationsEmpty: 'Aún no hay cálculos guardados. Realiza un cálculo para verlo aquí.',
      openHistory: 'Abrir historial',
      unlimitedSavedHint: 'Historial ilimitado',
      visitorSignInCta: 'Iniciar sesión',
      accountPlanLabel: 'Plan: {plan}',
      includedFree: 'Incluido en Gratis',
      allPlansFree: 'Todos los planes · Gratis',
      proAndBusiness: 'Pro y Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'Resultados con fórmulas exactas',
        accurateBody:
          'Aritmética, trigonometría, conversiones y modelos financieros usan fórmulas deterministas.',
        historyTitle: 'Historial y recuperación',
        historyBody:
          'Guarda hasta 10 registros gratis o disfruta de historial ilimitado en Pro y Business.',
        suiteTitle: 'Herramientas Pro y Business',
        suiteBody:
          'Accede a 7 calculadoras financieras en Pro y 7 herramientas Business con escenarios comparativos.',
        reportsTitle: 'Reportes PDF y CSV',
        reportsBody:
          'Descarga explicaciones detalladas en PDF (Pro) y reportes de negocio en PDF o CSV (Business).',
      },
      catLabels: {
        math: 'Matemáticas',
        mathDetail: 'Aritmética y %',
        scientific: 'Científica',
        scientificDetail: 'Trig y Log',
        graphing: 'Gráficos',
        graphingDetail: 'Graficar f(x)',
        finance: 'Finanzas (Pro)',
        financeDetail: '7 herramientas',
        business: 'Suite Business',
        businessDetail: '7 herramientas y espacio',
        length: 'Longitud',
        lengthDetail: '8 unidades',
        weight: 'Peso',
        weightDetail: '7 unidades',
        temperature: 'Temperatura',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'Abrir estándar',
        scientific: 'Abrir científica',
        graph: 'Abrir gráficos',
        length: 'Convertir longitud',
        weight: 'Convertir peso',
        temperature: 'Convertir temperatura',
      },
    },
    tools: {
      standard: {
        title: 'Calculadora estándar',
        category: 'Matemáticas',
        description: 'Aritmética rápida, porcentajes, paréntesis y vista previa en vivo.',
      },
      scientific: {
        title: 'Calculadora científica',
        category: 'Científica',
        description: 'Trigonometría (sin, cos, tan), logaritmos (log, ln), exponentes y DEG/RAD.',
      },
      graph: {
        title: 'Graficador de funciones',
        category: 'Gráficos',
        description: 'Grafica f(x) con zoom, desplazamiento y seguimiento de puntos.',
      },
      length: {
        title: 'Conversor de longitud',
        category: 'Longitud',
        description: 'Convierte mm, cm, m, km, pulgadas, pies, yardas y millas.',
      },
      weight: {
        title: 'Conversor de peso',
        category: 'Peso',
        description: 'Convierte mg, g, kg, toneladas, onzas, libras y stones.',
      },
      temperature: {
        title: 'Conversor de temperatura',
        category: 'Temperatura',
        description: 'Convierte Celsius (°C), Fahrenheit (°F) y Kelvin (K) con fórmulas.',
      },
      compound_interest: {
        title: 'Interés compuesto',
        category: 'Finanzas · Pro',
        description: 'Proyecta saldo compuesto, APY efectivo y aportes periódicos.',
      },
      investment_return: {
        title: 'Retorno de inversión',
        category: 'Finanzas · Pro',
        description: 'Calcula ROI total, proyección y valor ajustado a la inflación.',
      },
      advanced_loan: {
        title: 'Préstamo avanzado',
        category: 'Finanzas · Pro',
        description: 'Pagos mensuales, interés total y ahorro con pagos extra.',
      },
      savings_goal: {
        title: 'Meta de ahorro',
        category: 'Finanzas · Pro',
        description: 'Calcula depósitos mensuales necesarios para tu objetivo.',
      },
      profit_margin: {
        title: 'Margen de ganancia',
        category: 'Finanzas · Pro',
        description: 'Calcula margen bruto, margen neto y ganancia por venta.',
      },
      markup: {
        title: 'Calculadora de markup',
        category: 'Finanzas · Pro',
        description: 'Calcula precio de venta según costo, porcentaje y margen equivalente.',
      },
      break_even: {
        title: 'Punto de equilibrio',
        category: 'Finanzas · Pro',
        description: 'Encuentra unidades e ingresos necesarios para equilibrar costos.',
      },
      business_profit: {
        title: 'Ganancia empresarial',
        category: 'Suite Business',
        description: 'Analiza utilidad bruta, EBIT, impuestos y margen neto.',
      },
      product_pricing: {
        title: 'Precios de producto',
        category: 'Suite Business',
        description: 'Fija precios según costo, envío, gastos, comisiones y margen.',
      },
      profit_and_loss: {
        title: 'Ganancias y pérdidas (P&L)',
        category: 'Suite Business',
        description: 'Construye un estado P&L desde ventas brutas hasta utilidad neta.',
      },
      business_expenses: {
        title: 'Gastos empresariales',
        category: 'Suite Business',
        description: 'Controla gastos fijos/variables mensuales y tasa anual.',
      },
      sales_revenue: {
        title: 'Ingresos por ventas',
        category: 'Suite Business',
        description: 'Calcula ventas brutas, descuentos, devoluciones, ventas netas e IVA.',
      },
      business_break_even: {
        title: 'Equilibrio de negocio',
        category: 'Suite Business',
        description: 'Determina pedidos mensuales para equilibrio o ganancia objetivo.',
      },
      business_discount: {
        title: 'Descuento comercial',
        category: 'Suite Business',
        description: 'Evalúa precio con descuento, ganancia total y margen seguro.',
      },
      smart_workspace: {
        title: 'Smart Workspace y escenarios',
        category: 'Suite Business',
        description: 'Proyectos, reportes de ingresos/ganancias, comparaciones y PDF/CSV.',
      },
    },
    calculator: {
      title: 'Calculadora',
      graph: 'Gráfico',
      tabCalculator: 'Calculadora y Conversor',
      tabFinancial: 'Finanzas (Pro)',
      tabBusiness: 'Business y Smart Workspace',
      clear: 'Limpiar',
      historyTitle: 'Historial',
      noCalculations: 'Aún no hay cálculos',
      freeHistoryHint: 'El plan Gratis guarda hasta {limit} registros.',
      recentResultsHint: 'Tus resultados recientes aparecerán aquí.',
      savedCountSingle: '1 cálculo guardado',
      savedCountMany: '{count} cálculos guardados',
      savedCountOf: '{count} de {limit} guardados',
      savedCountOver: '{shown} mostrados ({count} guardados · máx Gratis {limit})',
      freeLimitTitle: 'Límite gratuito alcanzado ({count}/{limit})',
      freeLimitBody:
        'El plan Gratis guarda hasta {limit} registros. Elimina un registro antiguo o mejora a Pro para historial ilimitado.',
      resultNotSavedTitle: 'No guardado — límite gratuito alcanzado ({count}/{limit})',
      preservedLimitBody:
        'Tienes {count} registros conservados. Elimina registros antiguos abajo para liberar espacio.',
      upgradeToPro: 'Mejorar a Pro',
      deleteRecord: 'Eliminar registro guardado',
      downloadPdf: 'Descargar reporte PDF',
      freeBannerTitle: 'Límite gratuito alcanzado (10 de 10 registros)',
      freeBannerSubtitle:
        'Las calculadoras básicas siguen disponibles. Elimina un registro o mejora a Pro ({price}/mes).',
      chooseMonthlyPlan: 'Elegir plan mensual',
      workspaceNoticeVisitor: 'Modo visitante — las calculadoras básicas funcionan de inmediato.',
      signInLink: 'Inicia sesión para sincronizar',
    },
    auth: {
      loginTitle: 'Inicia sesión en Numera',
      registerTitle: 'Crea tu cuenta en Numera',
      forgotTitle: 'Restablecer contraseña',
      resetTitle: 'Elige una nueva contraseña',
      loginDesc: 'Accede a tu suscripción, historial y espacio de trabajo.',
      registerDesc: 'Guarda cálculos y gestiona suscripciones mensuales con Paystack.',
      forgotDesc: 'Ingresa tu correo para recibir un enlace de recuperación.',
      resetDesc: 'Ingresa una nueva contraseña para tu cuenta Numera.',
      signInTab: 'Iniciar sesión',
      createAccountTab: 'Crear cuenta',
      fullNameLabel: 'Nombre completo',
      fullNamePlaceholder: 'Sofía Martínez',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'tu@ejemplo.com',
      passwordLabel: 'Contraseña',
      newPasswordLabel: 'Nueva contraseña',
      passwordPlaceholder: 'Mínimo 8 caracteres',
      confirmPasswordLabel: 'Confirmar contraseña',
      confirmPasswordPlaceholder: 'Vuelve a escribirla',
      forgotPassword: '¿Olvidaste tu contraseña?',
      backToSignIn: 'Volver a iniciar sesión',
      cancel: 'Cancelar',
      close: 'Cerrar',
      pleaseWait: 'Espera un momento...',
      submitLogin: 'Iniciar sesión',
      submitRegister: 'Crear cuenta',
      submitForgot: 'Enviar enlace',
      submitReset: 'Guardar nueva contraseña',
      showPassword: 'Mostrar contraseña',
      hidePassword: 'Ocultar contraseña',
      showConfirmPassword: 'Mostrar confirmación',
      hideConfirmPassword: 'Ocultar confirmación',
      errEmail: 'Introduce un correo válido.',
      errPasswordLen: 'La contraseña debe tener al menos 8 caracteres.',
      errPasswordMatch: 'Las contraseñas no coinciden.',
      errSignIn: 'Error al iniciar sesión.',
      errCreateAccount: 'No se pudo crear la cuenta.',
      errResetEmail: 'No se pudo enviar el correo.',
      errUpdatePassword: 'No se pudo actualizar la contraseña.',
    },
    upgrade: {
      titleHistory: 'Desbloquea historial ilimitado',
      titleLimit: 'Límite gratuito alcanzado',
      titleGraph: 'Desbloquea gráficos en vivo',
      titleScientific: 'Desbloquea calculadora científica',
      titleDefault: 'Elige un plan mensual',
      subHistory:
        'Tu plan Gratis incluye hasta 10 registros. Mejora a Pro para historial ilimitado y sin anuncios.',
      subLimit: 'Mejora para historial ilimitado, sin anuncios y calculadoras avanzadas.',
      subGraph: 'Visualiza funciones junto con la calculadora científica en Pro y Business.',
      subScientific: 'Las funciones científicas requieren Pro o Business.',
      subDefault: 'Selecciona Pro ({pro}/mes) o Business ({biz}/mes).',
      currencyLabel: 'Moneda',
      billingAccount: 'Cuenta de facturación: {email}',
      signInRequiredTitle: 'Inicio de sesión requerido',
      signInRequiredDesc: 'Crea o inicia sesión en Numera para sincronizar tu suscripción.',
      startPro: 'Iniciar Pro ({price}/mes)',
      startBusiness: 'Iniciar Business ({price}/mes)',
      signInToSubscribe: 'Iniciar sesión para suscribirse',
      connecting: 'Conectando con Paystack...',
      cancel: 'Cancelar',
      close: 'Cerrar',
      useCurrency: 'Usar {currency}',
    },
    dashboard: {
      title: 'Panel de cliente',
      subtitleGuest: 'Inicia sesión para gestionar tu suscripción, uso y pagos.',
      protectedTitle: 'Área protegida del cliente',
      protectedBody:
        'Tu suscripción, moneda y recibos de Paystack están vinculados a tu cuenta Numera.',
      signIn: 'Iniciar sesión',
      createAccount: 'Crear cuenta',
      refresh: 'Actualizar',
      signOut: 'Cerrar sesión',
      currentSubscription: 'Suscripción actual',
      currencyAndBilling: 'Moneda y facturación',
      freeTier: 'Plan Gratis',
      activeAutoRenew: 'Activo · Renovación automática',
      activeCancelled: 'Activo · Renovación cancelada',
      attentionRequired: 'Atención de pago requerida',
      cancelled: 'Cancelado',
      expired: 'Vencido',
      expiredPlanBadge: '{plan} · Vencido',
      proExpiredNotice:
        'Tu suscripción Pro ha vencido. Renuévala para recuperar el acceso a las funciones Pro.',
      businessExpiredNotice:
        'Tu suscripción Business ha vencido. Renuévala para recuperar el acceso a las herramientas e informes Business.',
      previousPlanLabel: 'Plan anterior',
      statusLabel: 'Estado',
      expirationDateLabel: 'Fecha de vencimiento',
      renewPlanCta: 'Renovar {plan}',
      chooseAnotherPlanCta: 'Elegir otro plan',
      dataPreservedNote:
        'Tus cálculos guardados, historial, informes generados, proyectos de negocio, espacio de trabajo y comparaciones de escenarios permanecen seguros.',
      activeStatusShort: 'Activo',
    },
    footer: {
      tagline: 'Plataforma precisa de cálculo y conversión',
      home: 'Inicio',
      calculators: 'Calculadoras',
      pricing: 'Precios',
      dashboard: 'Panel',
      about: 'Acerca de Numera',
      contact: 'Contacto',
      privacy: 'Política de privacidad',
      terms: 'Términos de servicio',
      rights: '© {year} Numera. Solo planes mensuales en NGN y USD.',
      navigationAria: 'Navegación del pie',
      infoAria: 'Enlaces legales e información',
    },
    info: {
      about: {
        title: 'Acerca de Numera',
        subtitle: 'Diseñado para cálculos precisos diarios, financieros y empresariales.',
        sections: [
          {
            heading: 'Qué ofrece Numera',
            body: 'Aritmética estándar, conversores de unidades, modo científico, gráficos, 7 calculadoras financieras Pro y Suite Business con Smart Workspace.',
          },
          {
            heading: 'Fórmulas claras y doble moneda',
            body: 'Todos los cálculos emplean fórmulas exactas. NGN (₦) y USD ($) se mantienen separados sin conversión automática.',
          },
          {
            heading: 'Planes mensuales simples',
            body: 'Comienza en Gratis o mejora mensualmente vía Paystack a Pro o Business.',
          },
        ],
      },
      contact: {
        title: 'Contacto',
        subtitle: 'Soporte de cuenta y facturación.',
        sections: [
          {
            heading: 'Soporte de suscripción',
            body: 'Inicia sesión en tu panel para consultar tu plan activo, moneda y recibos antes de contactar al administrador de tu espacio.',
          },
          {
            heading: 'Recuperación de contraseña',
            body: 'Usa «¿Olvidaste tu contraseña?» en la ventana de inicio de sesión.',
          },
        ],
      },
      privacy: {
        title: 'Política de privacidad',
        subtitle: 'Cómo tratamos preferencias, cálculos y cuentas.',
        sections: [
          {
            heading: 'Preferencias locales',
            body: 'Sin cuenta, solo el tema, idioma, moneda y hasta 10 cálculos invitados se guardan localmente.',
          },
          {
            heading: 'Cuentas y seguridad',
            body: 'Los registros de cuenta, historial y proyectos se almacenan de forma segura en Supabase.',
          },
          {
            heading: 'Pagos',
            body: 'Paystack procesa los pagos. Numera no almacena datos de tarjetas.',
          },
        ],
      },
      terms: {
        title: 'Términos de servicio',
        subtitle: 'Condiciones de uso de Numera.',
        sections: [
          {
            heading: 'Resultados de cálculo',
            body: 'Los resultados son informativos y basados en fórmulas programadas.',
          },
          {
            heading: 'Suscripciones mensuales',
            body: 'Facturación mensual únicamente en NGN (₦) o USD ($) mediante Paystack.',
          },
          {
            heading: 'Uso aceptable',
            body: 'No intentes eludir controles de acceso ni verificaciones del servidor.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'Sesión cerrada correctamente.',
      accountCreated: 'Cuenta creada. Bienvenido a Numera.',
      signedIn: 'Sesión iniciada correctamente.',
      paymentVerifying: 'Verificando tu pago de Paystack con el servidor...',
      dismiss: 'Cerrar notificación',
      retry: 'Reintentar',
      sciRequired: 'Las funciones científicas requieren Pro o Business.',
      signInForPlan: 'Inicia sesión o regístrate para {plan} ({price}/mes).',
      signInForVerify: 'Inicia sesión para completar la verificación de Paystack.',
      newPasswordPrompt: 'Introduce una nueva contraseña para tu cuenta Numera.',
      resetSuccess: 'Contraseña actualizada.',
      themeSwitchedDark: 'Cambiado al modo oscuro',
      themeSwitchedLight: 'Cambiado al modo claro',
      languageSwitched: 'Idioma cambiado a {language}',
    },
  },

  ar: {
    nav: {
      upgradeToPro: 'الترقية إلى PRO',
      signIn: 'تسجيل الدخول',
      register: 'إنشاء حساب',
      home: 'الرئيسية',
      calculators: 'الحاسبات',
      pricing: 'الأسعار',
      dashboard: 'لوحة التحكم',
      signOut: 'تسجيل الخروج',
      lightMode: 'الوضع الفاتح',
      darkMode: 'الوضع الداكن',
      themeMenuLabel: 'المظهر',
      languageMenuLabel: 'اختر اللغة',
      plansDropdownTitle: 'خطط Numera الشهرية',
      monthlyOnlyNote: 'فوترة شهرية فقط بعملة NGN (₦) أو USD ($).',
      signInToSubscribe: 'سجّل الدخول أو أنشئ حساباً للاشتراك.',
      exploreAllPlans: 'مقارنة جميع الخطط',
      currentPlan: 'الحالية',
      choosePlan: 'اختر {plan}',
      startFree: 'ابدأ مجاناً',
      openMenu: 'فتح القائمة',
      closeMenu: 'إغلاق القائمة',
      accountMenu: 'الحساب',
      signedInAs: 'تم الدخول باسم {email}',
      currencyLabel: 'العملة',
    },
    plans: {
      free: {
        name: 'مجاني',
        kicker: 'الأساسيات اليومية',
        shortDesc: 'حاسبات أساسية، حد أقصى 10 سجلات محفوظة وإعلانات.',
        desc: 'أدوات حساب أساسية يومية مع شروحات قياسية وإعلانات.',
        benefits: [
          'الحاسبة القياسية ومحولات الوحدات',
          'حتى 10 سجلات محفوظة في السجل',
          'شروحات قياسية للحسابات',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'للأفراد والتخطيط المالي',
        shortDesc: 'سجل غير محدود، 7 حاسبات مالية، تقارير PDF وبدون إعلانات.',
        desc: 'حسابات بدون إعلانات، سجل غير محدود، حاسبات مالية متقدمة وتقارير PDF.',
        benefits: [
          'سجل غير محدود وبدون إعلانات',
          'الوضع العلمي والرسوم و7 أدوات مالية',
          'شروحات مفصلة وتقارير PDF',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'للشركات والتسعير',
        shortDesc: 'أدوات الأعمال، تقارير مالية، Smart Workspace وتصدير الملفات.',
        desc: 'مجموعة كاملة للأرباح والتسعير والتقارير المالية مع Smart Workspace.',
        benefits: [
          'كل ميزات Pro إضافة إلى 7 حاسبات أعمال',
          'Smart Workspace ومقارنة سيناريوهات الأسعار',
          'تصدير تقارير الأعمال بصيغة PDF وCSV',
        ],
      },
      mostPopular: 'الأكثر طلباً',
      recommended: 'موصى به',
      active: 'نشط',
      perMonth: '/ شهر',
      currentFreeTier: 'الخطة المجانية الحالية',
      subscribeToPro: 'اشترك في Pro ({price}/شهر)',
      subscribeToBusiness: 'اشترك في Business ({price}/شهر)',
      openFreeCalculator: 'افتح الحاسبة المجانية',
      currentPlanDashboard: 'الخطة الحالية · لوحة التحكم',
      compareAllPlans: 'مقارنة جميع الخطط',
      monthlyTitle: 'خطط الاشتراك الشهرية',
      monthlySubtitle:
        'قارن بين المجاني ({free}/شهر) وPro ({pro}/شهر) وBusiness ({biz}/شهر). فوترة شهرية فقط بعملة NGN (₦) أو USD ($) دون خطط سنوية أو تحويل عملات تلقائي.',
      signInRequiredForPaid: 'يلزم تسجيل الدخول للخطط المدفوعة',
      billingCurrencyLabel: 'عملة الفوترة: {currency} ({symbol})',
      paystackNotConfigured: 'مفاتيح Paystack غير مُعدّة على الخادم بعد',
      paystackTestMode: 'وضع اختبار Paystack',
      paystackLive: 'Paystack مباشر',
      manageBilling: 'إدارة الفوترة',
      openingBilling: 'جارٍ الفتح...',
      switchToCurrency: 'التبديل إلى {currency} ({symbol})',
      planUnavailable: 'خطة {currency} غير متاحة',
      connecting: 'جارٍ الاتصال...',
      chooseMonthlyPlan: 'اختر خطة شهرية',
      signInOrRegister: 'تسجيل الدخول أو إنشاء حساب',
    },
    hero: {
      eyebrow: 'بيئة دقيقة للحسابات والتمويل والأعمال',
      titleLine1: 'مصممة للأرقام الدقيقة.',
      titleLine2: 'جاهزة لقراراتك الفعلية.',
      description:
        'نفّذ الحسابات اليومية والرسوم العلمية وتحويل الوحدات وجداول القروض وهوامش الربح وتسعير الأعمال بصيغ واضحة وتقارير جاهزة للتصدير.',
      searchPlaceholder: 'ابحث عن أداة أو اكتب عملية (مثال: 2400 * 0.15)...',
      searchAriaLabel: 'ابحث عن حاسبة أو اكتب عملية حسابية',
      searchSubmitLabel: 'بحث',
      suggestionsAriaLabel: 'اقتراحات الحاسبات',
      openExpression: 'فتح التعبير في الحاسبة',
      exploreCalculators: 'استكشف الحاسبات',
      createAccount: 'إنشاء حساب',
      goToDashboard: 'الذهاب إلى لوحة التحكم',
      noSearchMatches: 'لم يتم العثور على حاسبات مطابقة.',
    },
    home: {
      popularEyebrow: 'جاهزة للاستخدام فوراً',
      popularTitle: 'الحاسبات الشائعة',
      popularSubtitle:
        'افتح الأداة المطلوبة مباشرة — الحاسبات الأساسية ومحولات الوحدات تعمل فوراً دون تسجيل دخول.',
      openWorkspace: 'فتح مساحة العمل',
      categoriesEyebrow: 'منظمة حسب الاستخدام',
      categoriesTitle: 'فئات الحاسبات',
      categoriesSubtitle:
        'تصفّح الفئات المدعومة بمحركات حساب فعلية داخل Numera.',
      whyEyebrow: 'لماذا تستخدم Numera؟',
      whyTitle: 'أدوات دقيقة بدون فوضى',
      whySubtitle:
        'تعمل كل عملية على صيغ رياضية صريحة مع تفاصيل واضحة ودعم العملات وحفظ السجل اختيارياً.',
      tryCalculatorFree: 'جرّب الحاسبة مجاناً',
      plansEyebrow: 'أسعار شهرية شفافة',
      plansTitle: 'خطط تناسب كل احتياج',
      plansSubtitle:
        'ابدأ مجاناً أو فعّل الحاسبات المالية وأدوات الأعمال وتجربة بدون إعلانات مع Pro وBusiness.',
      ctaEyebrow: 'جاهز خلال ثوانٍ',
      ctaTitle: 'ابدأ الحساب مع Numera اليوم',
      ctaSubtitle:
        'استخدم الحاسبات والمحولات في متصفحك فوراً أو أنشئ حساباً لحفظ سجلك.',
      openCalculator: 'افتح الحاسبة',
      signUpFree: 'إنشاء حساب مجاني',
      viewDashboard: 'عرض لوحة التحكم',
      myDashboard: 'لوحة التحكم الخاصة بي',
      welcomeBack: 'مرحباً بعودتك، {name}',
      currentPlanBadge: 'خطة {plan}',
      quickAccessTitle: 'وصول سريع',
      quickAccessSubtitle: 'استأنف حساباتك المحفوظة أو افتح لوحة التحكم الخاصة بك.',
      savedCalculationsTitle: 'أحدث الحسابات المحفوظة',
      savedCalculationsEmpty: 'لا توجد حسابات محفوظة بعد. أجرِ عملية حسابية لتظهر هنا.',
      openHistory: 'فتح السجل',
      unlimitedSavedHint: 'سجل محفوظ غير محدود',
      visitorSignInCta: 'تسجيل الدخول',
      accountPlanLabel: 'الخطة: {plan}',
      includedFree: 'مشمول في المجانية',
      allPlansFree: 'كل الخطط · مجاناً',
      proAndBusiness: 'Pro و Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'نتائج دقيقة بصيغ رياضية',
        accurateBody:
          'تعتمد الحسابات القياسية والعلمية والتحويلات والنماذج المالية على معادلات رياضية محددة.',
        historyTitle: 'سجل الحسابات والاسترجاع',
        historyBody:
          'احفظ حتى 10 سجلات في الخطة المجانية أو سجل غير محدود في Pro وBusiness.',
        suiteTitle: 'أدوات Pro وBusiness المتقدمة',
        suiteBody:
          '7 حاسبات مالية في Pro إضافة إلى 7 حاسبات أعمال ومقارنة السيناريوهات في Business.',
        reportsTitle: 'تقارير PDF وCSV قابلة للتنزيل',
        reportsBody:
          'صدّر الشروحات التفصيلية بصيغة PDF في Pro وتقارير الأعمال بصيغتي PDF وCSV في Business.',
      },
      catLabels: {
        math: 'رياضيات أساسية',
        mathDetail: 'حسابات ونسب',
        scientific: 'علمية',
        scientificDetail: 'مثلثات ولوغاريتم',
        graphing: 'رسوم بيانية',
        graphingDetail: 'رسم f(x)',
        finance: 'مالية (Pro)',
        financeDetail: '7 أدوات مالية',
        business: 'مجموعة الأعمال',
        businessDetail: '7 أدوات ومساحة عمل',
        length: 'الطول',
        lengthDetail: '8 وحدات',
        weight: 'الوزن',
        weightDetail: '7 وحدات',
        temperature: 'الحرارة',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'تشغيل القياسية',
        scientific: 'فتح العلمية',
        graph: 'فتح الرسوم',
        length: 'تحويل الطول',
        weight: 'تحويل الوزن',
        temperature: 'تحويل الحرارة',
      },
    },
    tools: {
      standard: {
        title: 'الحاسبة القياسية',
        category: 'رياضيات',
        description: 'حسابات يومية سريعة ونسب مئوية وأقواس ومعاينة فورية.',
      },
      scientific: {
        title: 'الحاسبة العلمية',
        category: 'علمية',
        description: 'الدوال المثلثية (sin, cos, tan) واللوغاريتمات (log, ln) والأسس وDEG/RAD.',
      },
      graph: {
        title: 'راسم الدوال',
        category: 'رسوم بيانية',
        description: 'ارسم معادلات f(x) مع التكبير والتحريك وتتبع الإحداثيات.',
      },
      length: {
        title: 'محوّل الطول',
        category: 'الطول',
        description: 'تحويل مم، سم، م، كم، بوصة، قدم، ياردة وميل.',
      },
      weight: {
        title: 'محوّل الوزن والكتلة',
        category: 'الوزن',
        description: 'تحويل ملغ، غ، كغ، طن، أونصة، رطل وستون.',
      },
      temperature: {
        title: 'محوّل الحرارة',
        category: 'الحرارة',
        description: 'تحويل مئوية (°C) وفهرنهايت (°F) وكلفن (K).',
      },
      compound_interest: {
        title: 'حاسبة الفائدة المركبة',
        category: 'مالية · Pro',
        description: 'توقع الرصيد المركب والعائد السنوي الفعلي والودائع المتكررة.',
      },
      investment_return: {
        title: 'حاسبة عائد الاستثمار',
        category: 'مالية · Pro',
        description: 'احسب العائد الإجمالي ROI والقيمة المعدلة حسب التضخم.',
      },
      advanced_loan: {
        title: 'حاسبة القرض المتقدمة',
        category: 'مالية · Pro',
        description: 'الأقساط الشهرية وإجمالي الفوائد وتوفير السداد المبكر.',
      },
      savings_goal: {
        title: 'حاسبة هدف الادخار',
        category: 'مالية · Pro',
        description: 'احسب الإيداع الشهري المطلوب للوصول إلى هدفك.',
      },
      profit_margin: {
        title: 'حاسبة هامش الربح',
        category: 'مالية · Pro',
        description: 'احسب هامش الربح الإجمالي والصافي والربح لكل عملية بيع.',
      },
      markup: {
        title: 'حاسبة نسبة الإضافة',
        category: 'مالية · Pro',
        description: 'احسب سعر البيع من التكلفة ونسبة الزيادة والهامش المكافئ.',
      },
      break_even: {
        title: 'حاسبة نقطة التعادل',
        category: 'مالية · Pro',
        description: 'حدد حجم الوحدات والإيرادات اللازمة للتعادل.',
      },
      business_profit: {
        title: 'حاسبة أرباح الأعمال',
        category: 'مجموعة الأعمال',
        description: 'تحليل الربح الإجمالي وEBIT والضرائب وصافي الهامش.',
      },
      product_pricing: {
        title: 'حاسبة تسعير المنتجات',
        category: 'مجموعة الأعمال',
        description: 'تحديد سعر البيع من التكلفة والشحن والرسوم والهامش المستهدف.',
      },
      profit_and_loss: {
        title: 'قائمة الأرباح والخسائر',
        category: 'مجموعة الأعمال',
        description: 'إعداد ملخص P&L من المبيعات الإجمالية إلى صافي الدخل.',
      },
      business_expenses: {
        title: 'حاسبة مصاريف الأعمال',
        category: 'مجموعة الأعمال',
        description: 'تتبع المصاريف الشهرية الثابتة والمتغيرة ونسبة المصروفات.',
      },
      sales_revenue: {
        title: 'حاسبة إيرادات المبيعات',
        category: 'مجموعة الأعمال',
        description: 'حساب الإيرادات الإجمالية والخصومات والمرتجعات وصافي المبيعات والضريبة.',
      },
      business_break_even: {
        title: 'تعادل الأعمال',
        category: 'مجموعة الأعمال',
        description: 'معرفة الطلبات الشهرية اللازمة للتعادل أو الربح المستهدف.',
      },
      business_discount: {
        title: 'حاسبة الخصومات التجارية',
        category: 'مجموعة الأعمال',
        description: 'قياس السعر بعد الخصم وإجمالي الربح وسلامة الهامش.',
      },
      smart_workspace: {
        title: 'Smart Workspace والسيناريوهات',
        category: 'مجموعة الأعمال',
        description: 'مشاريع، تقارير الأرباح والإيرادات، مقارنة المنتجات وتصدير PDF/CSV.',
      },
    },
    calculator: {
      title: 'الحاسبة',
      graph: 'رسم بياني',
      tabCalculator: 'الحاسبة والمحوّل',
      tabFinancial: 'مالية (Pro)',
      tabBusiness: 'الأعمال و Smart Workspace',
      clear: 'مسح',
      historyTitle: 'السجل',
      noCalculations: 'لا توجد حسابات بعد',
      freeHistoryHint: 'تحفظ الخطة المجانية حتى {limit} سجلات.',
      recentResultsHint: 'ستظهر نتائجك الأخيرة هنا.',
      savedCountSingle: 'حساب واحد محفوظ',
      savedCountMany: '{count} حسابات محفوظة',
      savedCountOf: '{count} من {limit} محفوظة',
      savedCountOver: '{shown} معروضة ({count} محفوظة · حد المجانية {limit})',
      freeLimitTitle: 'تم بلوغ حد السجل المجاني ({count}/{limit})',
      freeLimitBody:
        'تحفظ الخطة المجانية حتى {limit} سجلات. احذف سجلاً قديماً أو قم بالترقية إلى Pro.',
      resultNotSavedTitle: 'لم يتم الحفظ — تم بلوغ الحد المجاني ({count}/{limit})',
      preservedLimitBody:
        'لديك {count} سجلات محفوظة مسبقاً. احذف سجلات قديمة لإتاحة مساحة.',
      upgradeToPro: 'الترقية إلى Pro',
      deleteRecord: 'حذف السجل المحفوظ',
      downloadPdf: 'تنزيل تقرير PDF',
      freeBannerTitle: 'تم بلوغ حد السجل المجاني (10 من 10)',
      freeBannerSubtitle:
        'الحاسبات الأساسية متاحة دائماً. احذف سجلاً قديماً أو قم بالترقية إلى Pro ({price}/شهر).',
      chooseMonthlyPlan: 'اختر خطة شهرية',
      workspaceNoticeVisitor: 'التصفح كضيف — الحاسبات الأساسية تعمل فوراً.',
      signInLink: 'سجّل الدخول لمزامنة السجل',
    },
    auth: {
      loginTitle: 'تسجيل الدخول إلى Numera',
      registerTitle: 'إنشاء حساب Numera',
      forgotTitle: 'إعادة تعيين كلمة المرور',
      resetTitle: 'اختيار كلمة مرور جديدة',
      loginDesc: 'الوصول إلى اشتراكك وسجل الحسابات ومساحة العمل.',
      registerDesc: 'احفظ حساباتك وأدر اشتراكاتك الشهرية عبر Paystack.',
      forgotDesc: 'أدخل بريدك الإلكتروني لاستلام رابط الاستعادة.',
      resetDesc: 'أدخل كلمة مرور جديدة لحسابك.',
      signInTab: 'تسجيل الدخول',
      createAccountTab: 'إنشاء حساب',
      fullNameLabel: 'الاسم الكامل',
      fullNamePlaceholder: 'طارق المنصور',
      emailLabel: 'البريد الإلكتروني',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'كلمة المرور',
      newPasswordLabel: 'كلمة المرور الجديدة',
      passwordPlaceholder: '8 أحرف على الأقل',
      confirmPasswordLabel: 'تأكيد كلمة المرور',
      confirmPasswordPlaceholder: 'أعد إدخال كلمة المرور',
      forgotPassword: 'نسيت كلمة المرور؟',
      backToSignIn: 'العودة لتسجيل الدخول',
      cancel: 'إلغاء',
      close: 'إغلاق',
      pleaseWait: 'يرجى الانتظار...',
      submitLogin: 'تسجيل الدخول',
      submitRegister: 'إنشاء حساب',
      submitForgot: 'إرسال الرابط',
      submitReset: 'حفظ كلمة المرور الجديدة',
      showPassword: 'إظهار كلمة المرور',
      hidePassword: 'إخفاء كلمة المرور',
      showConfirmPassword: 'إظهار التأكيد',
      hideConfirmPassword: 'إخفاء التأكيد',
      errEmail: 'أدخل بريداً إلكترونياً صالحاً.',
      errPasswordLen: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
      errPasswordMatch: 'كلمتا المرور غير متطابقتين.',
      errSignIn: 'فشل تسجيل الدخول.',
      errCreateAccount: 'تعذر إنشاء الحساب.',
      errResetEmail: 'تعذر إرسال رابط الاستعادة.',
      errUpdatePassword: 'تعذر تحديث كلمة المرور.',
    },
    upgrade: {
      titleHistory: 'افتح سجلاً غير محدود',
      titleLimit: 'تم بلوغ الحد المجاني',
      titleGraph: 'افتح الرسوم البيانية المباشرة',
      titleScientific: 'افتح الحاسبة العلمية',
      titleDefault: 'اختر خطة شهرية',
      subHistory: 'تشمل الخطة المجانية حتى 10 سجلات. قم بالترقية إلى Pro لسجل غير محدود.',
      subLimit: 'قم بالترقية للحصول على سجل غير محدود وبدون إعلانات.',
      subGraph: 'ارسم الدوال بجانب الحاسبة العلمية مع Pro وBusiness.',
      subScientific: 'الدوال العلمية متاحة في Pro وBusiness.',
      subDefault: 'اختر Pro ({pro}/شهر) أو Business ({biz}/شهر).',
      currencyLabel: 'العملة',
      billingAccount: 'حساب الفوترة: {email}',
      signInRequiredTitle: 'يلزم تسجيل الدخول قبل الدفع',
      signInRequiredDesc: 'سجّل الدخول أو أنشئ حساباً لمزامنة اشتراكك.',
      startPro: 'بدء Pro ({price}/شهر)',
      startBusiness: 'بدء Business ({price}/شهر)',
      signInToSubscribe: 'سجّل الدخول للاشتراك',
      connecting: 'جارٍ الاتصال بـ Paystack...',
      cancel: 'إلغاء',
      close: 'إغلاق',
      useCurrency: 'استخدم {currency}',
    },
    dashboard: {
      title: 'لوحة تحكم العميل',
      subtitleGuest: 'سجّل الدخول لإدارة اشتراكك واستخدامك وسجل الدفعات.',
      protectedTitle: 'منطقة العميل المحمية',
      protectedBody: 'ترتبط حالة اشتراكك وعملة الفوترة وإيصالات Paystack بحسابك.',
      signIn: 'تسجيل الدخول',
      createAccount: 'إنشاء حساب',
      refresh: 'تحديث',
      signOut: 'تسجيل الخروج',
      currentSubscription: 'الاشتراك الحالي',
      currencyAndBilling: 'العملة والفوترة',
      freeTier: 'الخطة المجانية',
      activeAutoRenew: 'نشط · تجديد تلقائي',
      activeCancelled: 'نشط · أُلغي التجديد التلقائي',
      attentionRequired: 'مطلوب مراجعة الدفع',
      cancelled: 'ملغى',
      expired: 'منتهي',
      expiredPlanBadge: '{plan} · منتهي',
      proExpiredNotice:
        'انتهى اشتراك Pro الخاص بك. جدّد اشتراكك لاستعادة الوصول إلى ميزات Pro.',
      businessExpiredNotice:
        'انتهى اشتراك Business الخاص بك. جدّد اشتراكك لاستعادة الوصول إلى أدوات وتقارير Business.',
      previousPlanLabel: 'الخطة السابقة',
      statusLabel: 'الحالة',
      expirationDateLabel: 'تاريخ الانتهاء',
      renewPlanCta: 'تجديد {plan}',
      chooseAnotherPlanCta: 'اختيار خطة أخرى',
      dataPreservedNote:
        'تم الاحتفاظ بحساباتك المحفوظة وسجلك والتقارير والمشاريع وبيانات مساحة العمل ومقارنات السيناريوهات بأمان.',
      activeStatusShort: 'نشط',
    },
    footer: {
      tagline: 'منصة حساب وتحويل دقيقة بالصيغ الرياضية',
      home: 'الرئيسية',
      calculators: 'الحاسبات',
      pricing: 'الأسعار',
      dashboard: 'لوحة التحكم',
      about: 'عن Numera',
      contact: 'اتصل بنا',
      privacy: 'سياسة الخصوصية',
      terms: 'شروط الخدمة',
      rights: '© {year} Numera. خطط شهرية فقط بعملة NGN وUSD.',
      navigationAria: 'روابط التذييل',
      infoAria: 'روابط المعلومات والسياسات',
    },
    info: {
      about: {
        title: 'عن Numera',
        subtitle: 'مصممة لحسابات يومية ومالية وتجارية دقيقة.',
        sections: [
          {
            heading: 'ماذا تقدم Numera',
            body: 'حاسبات قياسية ومحولات وحدات وحاسبة علمية وراسم دوال و7 أدوات مالية Pro ومجموعة الأعمال مع Smart Workspace.',
          },
          {
            heading: 'صيغ واضحة وعملتان مستقلتان',
            body: 'كل نتيجة تعتمد على صيغ رياضية دقيقة وتظل NGN (₦) وUSD ($) منفصلتين.',
          },
          {
            heading: 'خطط شهرية واضحة',
            body: 'ابدأ مجاناً أو قم بالترقية شهرياً عبر Paystack.',
          },
        ],
      },
      contact: {
        title: 'اتصل بنا',
        subtitle: 'معلومات الدعم والفوترة.',
        sections: [
          {
            heading: 'دعم الاشتراك',
            body: 'سجّل الدخول إلى لوحة التحكم لمراجعة خطتك وإيصالات Paystack قبل التواصل مع مسؤول مساحة العمل.',
          },
          {
            heading: 'استعادة كلمة المرور',
            body: 'استخدم خيار «نسيت كلمة المرور؟» داخل نافذة تسجيل الدخول.',
          },
        ],
      },
      privacy: {
        title: 'سياسة الخصوصية',
        subtitle: 'كيفية التعامل مع التفضيلات والحسابات.',
        sections: [
          {
            heading: 'بيانات الضيف',
            body: 'بدون تسجيل، تُحفظ التفضيلات وحتى 10 حسابات ضيف محلياً في متصفحك فقط.',
          },
          {
            heading: 'الحسابات والأمان',
            body: 'تُخزّن الحسابات والسجلات والمشاريع بشكل آمن في Supabase ولا تُعرض للزوار.',
          },
          {
            heading: 'الدفع',
            body: 'تُعالج المدفوعات عبر Paystack دون تخزين بيانات البطاقة.',
          },
        ],
      },
      terms: {
        title: 'شروط الخدمة',
        subtitle: 'شروط استخدام Numera.',
        sections: [
          {
            heading: 'نتائج الحسابات',
            body: 'النتائج لأغراض التخطيط والمعلومات باستخدام صيغ رياضية مبرمجة.',
          },
          {
            heading: 'الاشتراكات الشهرية',
            body: 'الفوترة شهرية فقط بعملة NGN (₦) أو USD ($) عبر Paystack.',
          },
          {
            heading: 'الاستخدام المقبول',
            body: 'يُمنع محاولة تجاوز صلاحيات الاشتراك أو التحقق على الخادم.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'تم تسجيل الخروج بنجاح.',
      accountCreated: 'تم إنشاء الحساب. مرحباً بك في Numera.',
      signedIn: 'تم تسجيل الدخول بنجاح.',
      paymentVerifying: 'جارٍ التحقق من دفع Paystack مع الخادم...',
      dismiss: 'إغلاق الإشعار',
      retry: 'إعادة المحاولة',
      sciRequired: 'تتطلب الدوال العلمية خطة Pro أو Business.',
      signInForPlan: 'سجّل الدخول أو أنشئ حساباً للاشتراك في {plan} ({price}/شهر).',
      signInForVerify: 'سجّل الدخول لإكمال التحقق من دفع Paystack.',
      newPasswordPrompt: 'أدخل كلمة مرور جديدة لحساب Numera.',
      resetSuccess: 'تم تحديث كلمة المرور.',
      themeSwitchedDark: 'تم التبديل إلى الوضع الداكن',
      themeSwitchedLight: 'تم التبديل إلى الوضع الفاتح',
      languageSwitched: 'تم تغيير اللغة إلى {language}',
    },
  },

  pt: {
    nav: {
      upgradeToPro: 'ATUALIZAR PARA PRO',
      signIn: 'ENTRAR',
      register: 'Criar conta',
      home: 'Início',
      calculators: 'Calculadoras',
      pricing: 'Preços',
      dashboard: 'Painel',
      signOut: 'Sair',
      lightMode: 'Modo claro',
      darkMode: 'Modo escuro',
      themeMenuLabel: 'Tema',
      languageMenuLabel: 'Selecionar idioma',
      plansDropdownTitle: 'Planos mensais Numera',
      monthlyOnlyNote: 'Apenas faturação mensal em NGN (₦) ou USD ($).',
      signInToSubscribe: 'Entre ou crie uma conta para subscrever.',
      exploreAllPlans: 'Comparar todos os planos',
      currentPlan: 'Atual',
      choosePlan: 'Escolher {plan}',
      startFree: 'Começar grátis',
      openMenu: 'Abrir menu',
      closeMenu: 'Fechar menu',
      accountMenu: 'Conta',
      signedInAs: 'Sessão iniciada como {email}',
      currencyLabel: 'Moeda',
    },
    plans: {
      free: {
        name: 'Grátis',
        kicker: 'Essenciais do dia a dia',
        shortDesc: 'Calculadoras básicas, máx. 10 registos guardados e anúncios.',
        desc: 'Ferramentas essenciais com explicações padrão e acesso com anúncios.',
        benefits: [
          'Calculadora padrão e conversores de unidades',
          'Até 10 registos guardados no histórico',
          'Explicações padrão de cálculo',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'Pessoas e planeamento financeiro',
        shortDesc: 'Histórico ilimitado, 7 ferramentas financeiras, PDF e sem anúncios.',
        desc: 'Cálculos sem anúncios, histórico ilimitado, ferramentas financeiras e relatórios PDF.',
        benefits: [
          'Histórico ilimitado e sem anúncios',
          'Modo científico, gráficos e 7 ferramentas financeiras',
          'Explicações detalhadas e relatórios PDF',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'Empresas e preços',
        shortDesc: 'Suite Business, relatórios financeiros, Smart Workspace e exportações.',
        desc: 'Suite completa de lucros, preços e relatórios financeiros com Smart Workspace.',
        benefits: [
          'Tudo Pro mais 7 calculadoras Business',
          'Smart Workspace e cenários de preços',
          'Exportação de relatórios PDF e CSV',
        ],
      },
      mostPopular: 'Mais popular',
      recommended: 'Recomendado',
      active: 'Ativo',
      perMonth: '/ mês',
      currentFreeTier: 'Plano gratuito atual',
      subscribeToPro: 'Subscrever Pro ({price}/mês)',
      subscribeToBusiness: 'Subscrever Business ({price}/mês)',
      openFreeCalculator: 'Abrir calculadora grátis',
      currentPlanDashboard: 'Plano atual · Painel',
      compareAllPlans: 'Comparar todos os planos',
      monthlyTitle: 'Planos de subscrição mensal',
      monthlySubtitle:
        'Compare Grátis ({free}/mês), Pro ({pro}/mês) e Business ({biz}/mês). Apenas faturação mensal em NGN (₦) ou USD ($), sem planos anuais.',
      signInRequiredForPaid: 'Início de sessão necessário para planos pagos',
      billingCurrencyLabel: 'Moeda de faturação: {currency} ({symbol})',
      paystackNotConfigured: 'Chaves Paystack ainda não configuradas no servidor',
      paystackTestMode: 'Modo de teste Paystack',
      paystackLive: 'Paystack Live',
      manageBilling: 'Gerir faturação',
      openingBilling: 'A abrir...',
      switchToCurrency: 'Mudar para {currency} ({symbol})',
      planUnavailable: 'Plano {currency} indisponível',
      connecting: 'A ligar...',
      chooseMonthlyPlan: 'Escolher plano mensal',
      signInOrRegister: 'Entrar ou registar',
    },
    hero: {
      eyebrow: 'Espaço rigoroso de cálculo, finanças e negócio',
      titleLine1: 'Feito para números exatos.',
      titleLine2: 'Pronto para decisões reais.',
      description:
        'Execute matemática diária, gráficos científicos, conversões, planos de crédito, margens e cenários de preço com fórmulas explícitas e relatórios prontos.',
      searchPlaceholder: 'Procure uma ferramenta ou escreva uma expressão (ex. 2400 * 0.15)...',
      searchAriaLabel: 'Procurar calculadora ou escrever expressão',
      searchSubmitLabel: 'Procurar',
      suggestionsAriaLabel: 'Sugestões de calculadoras',
      openExpression: 'Abrir expressão na Calculadora',
      exploreCalculators: 'Explorar calculadoras',
      createAccount: 'Criar conta',
      goToDashboard: 'Ir para o painel',
      noSearchMatches: 'Nenhuma calculadora encontrada.',
    },
    home: {
      popularEyebrow: 'Pronto a usar',
      popularTitle: 'Calculadoras populares',
      popularSubtitle:
        'Abra diretamente a ferramenta pretendida — calculadoras básicas e conversores funcionam sem registo.',
      openWorkspace: 'Abrir espaço',
      categoriesEyebrow: 'Organizado por fluxo',
      categoriesTitle: 'Categorias de calculadoras',
      categoriesSubtitle: 'Explore categorias reais implementadas na Numera.',
      whyEyebrow: 'Porquê usar a Numera?',
      whyTitle: 'Precisão sem ruído',
      whySubtitle:
        'Cada cálculo utiliza fórmulas matemáticas explícitas com suporte de moeda e histórico opcional.',
      tryCalculatorFree: 'Experimentar grátis',
      plansEyebrow: 'Preços mensais transparentes',
      plansTitle: 'Planos para cada necessidade',
      plansSubtitle:
        'Comece grátis ou desbloqueie finanças, ferramentas Business, sem anúncios e histórico ilimitado.',
      ctaEyebrow: 'Pronto em segundos',
      ctaTitle: 'Comece a calcular com a Numera hoje',
      ctaSubtitle:
        'Execute cálculos no browser ou crie uma conta para guardar o seu histórico.',
      openCalculator: 'Abrir calculadora',
      signUpFree: 'Criar conta grátis',
      viewDashboard: 'Ver painel',
      myDashboard: 'Meu painel',
      welcomeBack: 'Bem-vindo de volta, {name}',
      currentPlanBadge: 'Plano {plan}',
      quickAccessTitle: 'Acesso rápido',
      quickAccessSubtitle: 'Retome os seus cálculos guardados ou abra o seu painel.',
      savedCalculationsTitle: 'Cálculos guardados recentes',
      savedCalculationsEmpty: 'Ainda não tem cálculos guardados. Faça um cálculo para o ver aqui.',
      openHistory: 'Abrir histórico',
      unlimitedSavedHint: 'Histórico ilimitado',
      visitorSignInCta: 'Entrar',
      accountPlanLabel: 'Plano: {plan}',
      includedFree: 'Incluído no Grátis',
      allPlansFree: 'Todos os planos · Grátis',
      proAndBusiness: 'Pro e Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'Resultados com fórmulas exatas',
        accurateBody:
          'Aritmética, trigonometria, conversões e modelos financeiros usam fórmulas deterministas.',
        historyTitle: 'Histórico e recuperação',
        historyBody:
          'Guarde até 10 registos grátis ou tenha histórico ilimitado no Pro e Business.',
        suiteTitle: 'Ferramentas Pro e Business',
        suiteBody:
          'Aceda a 7 calculadoras financeiras no Pro e 7 ferramentas Business com cenários.',
        reportsTitle: 'Relatórios PDF e CSV',
        reportsBody:
          'Exporte explicações em PDF (Pro) e relatórios empresariais em PDF ou CSV (Business).',
      },
      catLabels: {
        math: 'Matemática básica',
        mathDetail: 'Aritmética e %',
        scientific: 'Científica',
        scientificDetail: 'Trig e Log',
        graphing: 'Gráficos',
        graphingDetail: 'Traçar f(x)',
        finance: 'Finanças (Pro)',
        financeDetail: '7 ferramentas',
        business: 'Suite Business',
        businessDetail: '7 ferramentas e espaço',
        length: 'Comprimento',
        lengthDetail: '8 unidades',
        weight: 'Peso',
        weightDetail: '7 unidades',
        temperature: 'Temperatura',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'Abrir Padrão',
        scientific: 'Abrir Científica',
        graph: 'Abrir Gráficos',
        length: 'Converter comprimento',
        weight: 'Converter peso',
        temperature: 'Converter temperatura',
      },
    },
    tools: {
      standard: {
        title: 'Calculadora padrão',
        category: 'Matemática',
        description: 'Aritmética rápida, percentagens, parênteses e pré-visualização.',
      },
      scientific: {
        title: 'Calculadora científica',
        category: 'Científica',
        description: 'Trigonometria (sin, cos, tan), logaritmos (log, ln), expoentes e DEG/RAD.',
      },
      graph: {
        title: 'Gráficos de funções',
        category: 'Gráficos',
        description: 'Trace f(x) com zoom, deslocamento e leitura de coordenadas.',
      },
      length: {
        title: 'Conversor de comprimento',
        category: 'Comprimento',
        description: 'Converta mm, cm, m, km, polegadas, pés, jardas e milhas.',
      },
      weight: {
        title: 'Conversor de peso',
        category: 'Peso',
        description: 'Converta mg, g, kg, toneladas, onças, libras e stones.',
      },
      temperature: {
        title: 'Conversor de temperatura',
        category: 'Temperatura',
        description: 'Converta Celsius (°C), Fahrenheit (°F) e Kelvin (K).',
      },
      compound_interest: {
        title: 'Juros compostos',
        category: 'Finanças · Pro',
        description: 'Projete saldo composto, APY efetivo e reforços periódicos.',
      },
      investment_return: {
        title: 'Retorno de investimento',
        category: 'Finanças · Pro',
        description: 'Calcule ROI total, projeção e valor ajustado pela inflação.',
      },
      advanced_loan: {
        title: 'Empréstimo avançado',
        category: 'Finanças · Pro',
        description: 'Prestações mensais, juros totais e poupança em amortizações.',
      },
      savings_goal: {
        title: 'Meta de poupança',
        category: 'Finanças · Pro',
        description: 'Calcule o depósito mensal necessário para atingir a meta.',
      },
      profit_margin: {
        title: 'Margem de lucro',
        category: 'Finanças · Pro',
        description: 'Calcule margem bruta, margem líquida e lucro por venda.',
      },
      markup: {
        title: 'Calculadora de markup',
        category: 'Finanças · Pro',
        description: 'Defina preço de venda com base no custo e percentagem.',
      },
      break_even: {
        title: 'Ponto de equilíbrio',
        category: 'Finanças · Pro',
        description: 'Encontre unidades e receita necessárias para equilíbrio.',
      },
      business_profit: {
        title: 'Lucro empresarial',
        category: 'Suite Business',
        description: 'Analise lucro bruto, EBIT, impostos e margem líquida.',
      },
      product_pricing: {
        title: 'Preço de produto',
        category: 'Suite Business',
        description: 'Calcule preço de venda com custo, envio, taxas e margem alvo.',
      },
      profit_and_loss: {
        title: 'Lucros e perdas (P&L)',
        category: 'Suite Business',
        description: 'Construa um resumo P&L das vendas brutas ao lucro líquido.',
      },
      business_expenses: {
        title: 'Despesas empresariais',
        category: 'Suite Business',
        description: 'Acompanhe gastos fixos/variáveis mensais e taxa anual.',
      },
      sales_revenue: {
        title: 'Receita de vendas',
        category: 'Suite Business',
        description: 'Calcule vendas brutas, descontos, devoluções, líquidas e IVA.',
      },
      business_break_even: {
        title: 'Equilíbrio do negócio',
        category: 'Suite Business',
        description: 'Determine encomendas mensais para equilíbrio ou lucro alvo.',
      },
      business_discount: {
        title: 'Desconto comercial',
        category: 'Suite Business',
        description: 'Avalie preço descontado, lucro total e segurança de margem.',
      },
      smart_workspace: {
        title: 'Smart Workspace e cenários',
        category: 'Suite Business',
        description: 'Projetos, relatórios, comparação de produtos e exportação PDF/CSV.',
      },
    },
    calculator: {
      title: 'Calculadora',
      graph: 'Gráfico',
      tabCalculator: 'Calculadora e Conversor',
      tabFinancial: 'Finanças (Pro)',
      tabBusiness: 'Business e Smart Workspace',
      clear: 'Limpar',
      historyTitle: 'Histórico',
      noCalculations: 'Ainda sem cálculos',
      freeHistoryHint: 'O plano Grátis guarda até {limit} registos.',
      recentResultsHint: 'Os seus resultados recentes aparecerão aqui.',
      savedCountSingle: '1 cálculo guardado',
      savedCountMany: '{count} cálculos guardados',
      savedCountOf: '{count} de {limit} guardados',
      savedCountOver: '{shown} mostrados ({count} guardados · máx Grátis {limit})',
      freeLimitTitle: 'Limite gratuito atingido ({count}/{limit})',
      freeLimitBody:
        'O plano Grátis guarda até {limit} registos. Elimine um registo antigo ou atualize para Pro.',
      resultNotSavedTitle: 'Não guardado — limite gratuito atingido ({count}/{limit})',
      preservedLimitBody: 'Tem {count} registos preservados. Elimine registos antigos abaixo.',
      upgradeToPro: 'Atualizar para Pro',
      deleteRecord: 'Eliminar registo guardado',
      downloadPdf: 'Descarregar relatório PDF',
      freeBannerTitle: 'Limite gratuito atingido (10 de 10 registos)',
      freeBannerSubtitle:
        'Calculadoras básicas continuam disponíveis. Elimine um registo ou mude para Pro ({price}/mês).',
      chooseMonthlyPlan: 'Escolher plano mensal',
      workspaceNoticeVisitor: 'Modo visitante — calculadoras básicas funcionam imediatamente.',
      signInLink: 'Entrar para sincronizar',
    },
    auth: {
      loginTitle: 'Entrar na Numera',
      registerTitle: 'Criar conta Numera',
      forgotTitle: 'Repor palavra-passe',
      resetTitle: 'Escolher nova palavra-passe',
      loginDesc: 'Aceda à sua subscrição, histórico e espaço de trabalho.',
      registerDesc: 'Guarde cálculos e gira subscrições mensais via Paystack.',
      forgotDesc: 'Introduza o e-mail para receber o link de recuperação.',
      resetDesc: 'Introduza uma nova palavra-passe para a sua conta.',
      signInTab: 'Entrar',
      createAccountTab: 'Criar conta',
      fullNameLabel: 'Nome completo',
      fullNamePlaceholder: 'Inês Costa',
      emailLabel: 'Endereço de e-mail',
      emailPlaceholder: 'voce@exemplo.com',
      passwordLabel: 'Palavra-passe',
      newPasswordLabel: 'Nova palavra-passe',
      passwordPlaceholder: 'Mínimo 8 caracteres',
      confirmPasswordLabel: 'Confirmar palavra-passe',
      confirmPasswordPlaceholder: 'Volte a escrever',
      forgotPassword: 'Esqueceu-se da palavra-passe?',
      backToSignIn: 'Voltar a entrar',
      cancel: 'Cancelar',
      close: 'Fechar',
      pleaseWait: 'Aguarde...',
      submitLogin: 'Entrar',
      submitRegister: 'Criar conta',
      submitForgot: 'Enviar link',
      submitReset: 'Guardar palavra-passe',
      showPassword: 'Mostrar palavra-passe',
      hidePassword: 'Ocultar palavra-passe',
      showConfirmPassword: 'Mostrar confirmação',
      hideConfirmPassword: 'Ocultar confirmação',
      errEmail: 'Introduza um e-mail válido.',
      errPasswordLen: 'A palavra-passe deve ter pelo menos 8 caracteres.',
      errPasswordMatch: 'As palavras-passe não coincidem.',
      errSignIn: 'Falha ao entrar.',
      errCreateAccount: 'Não foi possível criar a conta.',
      errResetEmail: 'Não foi possível enviar o e-mail.',
      errUpdatePassword: 'Não foi possível atualizar a palavra-passe.',
    },
    upgrade: {
      titleHistory: 'Desbloquear histórico ilimitado',
      titleLimit: 'Limite gratuito atingido',
      titleGraph: 'Desbloquear gráficos ao vivo',
      titleScientific: 'Desbloquear calculadora científica',
      titleDefault: 'Escolher plano mensal',
      subHistory: 'O plano Grátis inclui até 10 registos. Atualize para Pro.',
      subLimit: 'Atualize para histórico ilimitado e sem anúncios.',
      subGraph: 'Visualize funções junto com a calculadora científica.',
      subScientific: 'Funções científicas requerem Pro ou Business.',
      subDefault: 'Selecione Pro ({pro}/mês) ou Business ({biz}/mês).',
      currencyLabel: 'Moeda',
      billingAccount: 'Conta de faturação: {email}',
      signInRequiredTitle: 'Sessão necessária antes do pagamento',
      signInRequiredDesc: 'Entre ou crie uma conta para sincronizar a subscrição.',
      startPro: 'Iniciar Pro ({price}/mês)',
      startBusiness: 'Iniciar Business ({price}/mês)',
      signInToSubscribe: 'Entrar para subscrever',
      connecting: 'A ligar à Paystack...',
      cancel: 'Cancelar',
      close: 'Fechar',
      useCurrency: 'Usar {currency}',
    },
    dashboard: {
      title: 'Painel do cliente',
      subtitleGuest: 'Entre para gerir subscrição, utilização e pagamentos.',
      protectedTitle: 'Área protegida do cliente',
      protectedBody: 'A sua subscrição, moeda e recibos Paystack estão associados à conta.',
      signIn: 'Entrar',
      createAccount: 'Criar conta',
      refresh: 'Atualizar',
      signOut: 'Sair',
      currentSubscription: 'Subscrição atual',
      currencyAndBilling: 'Moeda e faturação',
      freeTier: 'Plano Grátis',
      activeAutoRenew: 'Ativo · Renovação automática',
      activeCancelled: 'Ativo · Renovação cancelada',
      attentionRequired: 'Atenção de pagamento necessária',
      cancelled: 'Cancelado',
      expired: 'Expirado',
      expiredPlanBadge: '{plan} · Expirado',
      proExpiredNotice:
        'A sua subscrição Pro expirou. Renove a subscrição para recuperar o acesso às funcionalidades Pro.',
      businessExpiredNotice:
        'A sua subscrição Business expirou. Renove a subscrição para recuperar o acesso às ferramentas e relatórios Business.',
      previousPlanLabel: 'Plano anterior',
      statusLabel: 'Estado',
      expirationDateLabel: 'Data de expiração',
      renewPlanCta: 'Renovar {plan}',
      chooseAnotherPlanCta: 'Escolher outro plano',
      dataPreservedNote:
        'Os seus cálculos guardados, histórico, relatórios, projetos empresariais, espaço de trabalho e comparações de cenários estão preservados em segurança.',
      activeStatusShort: 'Ativo',
    },
    footer: {
      tagline: 'Plataforma precisa de cálculo e conversão',
      home: 'Início',
      calculators: 'Calculadoras',
      pricing: 'Preços',
      dashboard: 'Painel',
      about: 'Sobre a Numera',
      contact: 'Contacto',
      privacy: 'Política de privacidade',
      terms: 'Termos de serviço',
      rights: '© {year} Numera. Apenas planos mensais em NGN e USD.',
      navigationAria: 'Navegação do rodapé',
      infoAria: 'Informações e links legais',
    },
    info: {
      about: {
        title: 'Sobre a Numera',
        subtitle: 'Feita para cálculos diários, financeiros e empresariais precisos.',
        sections: [
          {
            heading: 'O que a Numera oferece',
            body: 'Aritmética, conversores, científica, gráficos, 7 ferramentas financeiras Pro e Suite Business com Smart Workspace.',
          },
          {
            heading: 'Fórmulas claras e duas moedas',
            body: 'Todas as contas usam fórmulas matemáticas exatas com NGN (₦) e USD ($) separados.',
          },
          {
            heading: 'Planos mensais simples',
            body: 'Comece grátis ou atualize mensalmente via Paystack.',
          },
        ],
      },
      contact: {
        title: 'Contacto',
        subtitle: 'Apoio de conta e faturação.',
        sections: [
          {
            heading: 'Apoio à subscrição',
            body: 'Entre no painel para consultar plano, moeda e recibos Paystack antes de contactar o administrador.',
          },
          {
            heading: 'Recuperação de palavra-passe',
            body: 'Use «Esqueceu-se da palavra-passe?» na janela de início de sessão.',
          },
        ],
      },
      privacy: {
        title: 'Política de privacidade',
        subtitle: 'Tratamento de preferências, cálculos e contas.',
        sections: [
          {
            heading: 'Preferências locais',
            body: 'Sem conta, apenas tema, idioma, moeda e até 10 cálculos ficam no browser.',
          },
          {
            heading: 'Contas e segurança',
            body: 'Registos de conta, histórico e projetos são guardados com segurança no Supabase.',
          },
          {
            heading: 'Pagamentos',
            body: 'A Paystack processa pagamentos. A Numera nunca guarda dados de cartão.',
          },
        ],
      },
      terms: {
        title: 'Termos de serviço',
        subtitle: 'Regras de utilização da Numera.',
        sections: [
          {
            heading: 'Resultados de cálculo',
            body: 'Resultados baseados em fórmulas programadas para fins informativos.',
          },
          {
            heading: 'Subscrições mensais',
            body: 'Faturação mensal apenas em NGN (₦) ou USD ($) via Paystack.',
          },
          {
            heading: 'Uso aceitável',
            body: 'Não tente contornar controlos de acesso ou verificações no servidor.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'Sessão terminada com sucesso.',
      accountCreated: 'Conta criada. Bem-vindo à Numera.',
      signedIn: 'Sessão iniciada com sucesso.',
      paymentVerifying: 'A verificar pagamento Paystack no servidor...',
      dismiss: 'Fechar notificação',
      retry: 'Tentar novamente',
      sciRequired: 'Funções científicas requerem Pro ou Business.',
      signInForPlan: 'Entre ou registe-se para {plan} ({price}/mês).',
      signInForVerify: 'Entre para concluir a verificação Paystack.',
      newPasswordPrompt: 'Introduza uma nova palavra-passe.',
      resetSuccess: 'Palavra-passe atualizada.',
      themeSwitchedDark: 'Mudou para o modo escuro',
      themeSwitchedLight: 'Mudou para o modo claro',
      languageSwitched: 'Idioma alterado para {language}',
    },
  },

  de: {
    nav: {
      upgradeToPro: 'AUF PRO UPGRADEN',
      signIn: 'ANMELDEN',
      register: 'Konto erstellen',
      home: 'Start',
      calculators: 'Rechner',
      pricing: 'Preise',
      dashboard: 'Dashboard',
      signOut: 'Abmelden',
      lightMode: 'Heller Modus',
      darkMode: 'Dunkler Modus',
      themeMenuLabel: 'Design',
      languageMenuLabel: 'Sprache wählen',
      plansDropdownTitle: 'Monatliche Numera-Tarife',
      monthlyOnlyNote: 'Nur monatliche Abrechnung in NGN (₦) oder USD ($).',
      signInToSubscribe: 'Melden Sie sich an oder erstellen Sie ein Konto.',
      exploreAllPlans: 'Alle Tarife vergleichen',
      currentPlan: 'Aktiv',
      choosePlan: '{plan} wählen',
      startFree: 'Kostenlos starten',
      openMenu: 'Menü öffnen',
      closeMenu: 'Menü schließen',
      accountMenu: 'Konto',
      signedInAs: 'Angemeldet als {email}',
      currencyLabel: 'Währung',
    },
    plans: {
      free: {
        name: 'Free',
        kicker: 'Für den Alltag',
        shortDesc: 'Basisrechner, max. 10 gespeicherte Verläufe und Werbung.',
        desc: 'Wichtige Alltagsrechner mit Standarderklärungen und Werbeeinblendungen.',
        benefits: [
          'Standardrechner & Einheitenumrechner',
          'Bis zu 10 gespeicherte Verlaufseinträge',
          'Standarderklärungen zu Berechnungen',
        ],
      },
      pro: {
        name: 'Pro',
        kicker: 'Für Einzelpersonen & Finanzen',
        shortDesc: 'Unbegrenzter Verlauf, 7 Finanzrechner, PDF-Berichte & werbefrei.',
        desc: 'Werbefreies Rechnen, unbegrenzter Verlauf, Finanzrechner und PDF-Berichte.',
        benefits: [
          'Unbegrenzter Verlauf & werbefrei',
          'Wissenschaftlicher Modus, Graphen & 7 Finanztools',
          'Detaillierte Erklärungen & PDF-Berichte',
        ],
      },
      business: {
        name: 'Business',
        kicker: 'Für Unternehmen & Kalkulation',
        shortDesc: 'Business-Suite, Finanzberichte, Smart Workspace & Exporte.',
        desc: 'Komplette Gewinn-, Preis- und Berichtssuite mit Smart Workspace.',
        benefits: [
          'Alles aus Pro plus 7 Business-Rechner',
          'Smart Workspace & Preisszenarien',
          'PDF- und CSV-Berichtsexporte',
        ],
      },
      mostPopular: 'Beliebteste Wahl',
      recommended: 'Empfohlen',
      active: 'Aktiv',
      perMonth: '/ Monat',
      currentFreeTier: 'Aktueller Free-Tarif',
      subscribeToPro: 'Pro abonnieren ({price}/Mo.)',
      subscribeToBusiness: 'Business abonnieren ({price}/Mo.)',
      openFreeCalculator: 'Kostenlosen Rechner öffnen',
      currentPlanDashboard: 'Aktiver Tarif · Dashboard',
      compareAllPlans: 'Alle Tarife vergleichen',
      monthlyTitle: 'Monatliche Abonnements',
      monthlySubtitle:
        'Vergleichen Sie Free ({free}/Mo.), Pro ({pro}/Mo.) und Business ({biz}/Mo.). Nur monatliche Abrechnung in NGN (₦) oder USD ($), keine Jahrestarife.',
      signInRequiredForPaid: 'Anmeldung für bezahlte Tarife erforderlich',
      billingCurrencyLabel: 'Abrechnungswährung: {currency} ({symbol})',
      paystackNotConfigured: 'Paystack-Schlüssel sind auf dem Server noch nicht konfiguriert',
      paystackTestMode: 'Paystack-Testmodus',
      paystackLive: 'Paystack Live',
      manageBilling: 'Abrechnung verwalten',
      openingBilling: 'Wird geöffnet...',
      switchToCurrency: 'Zu {currency} ({symbol}) wechseln',
      planUnavailable: '{currency}-Tarif nicht verfügbar',
      connecting: 'Verbinde...',
      chooseMonthlyPlan: 'Monatstarif wählen',
      signInOrRegister: 'Anmelden oder registrieren',
    },
    hero: {
      eyebrow: 'Präziser Workspace für Mathe, Finanzen & Business',
      titleLine1: 'Gemacht für exakte Zahlen.',
      titleLine2: 'Bereit für echte Entscheidungen.',
      description:
        'Alltagsmathematik, wissenschaftliche Graphen, Umrechnungen, Kreditpläne, Margen und Preisszenarien mit klaren Formeln und sauberen Exporten.',
      searchPlaceholder: 'Werkzeug suchen oder Ausdruck eingeben (z. B. 2400 * 0.15)...',
      searchAriaLabel: 'Rechner suchen oder Ausdruck eingeben',
      searchSubmitLabel: 'Suchen',
      suggestionsAriaLabel: 'Rechnervorschläge',
      openExpression: 'Ausdruck im Rechner öffnen',
      exploreCalculators: 'Rechner entdecken',
      createAccount: 'Konto erstellen',
      goToDashboard: 'Zum Dashboard',
      noSearchMatches: 'Keine passenden Rechner gefunden.',
    },
    home: {
      popularEyebrow: 'Sofort einsatzbereit',
      popularTitle: 'Beliebte Rechner',
      popularSubtitle:
        'Öffnen Sie direkt das gewünschte Werkzeug — Basisrechner und Umrechner funktionieren sofort ohne Anmeldung.',
      openWorkspace: 'Workspace öffnen',
      categoriesEyebrow: 'Nach Workflow sortiert',
      categoriesTitle: 'Rechnerkategorien',
      categoriesSubtitle: 'Entdecken Sie echte, verfügbare Kategorien in Numera.',
      whyEyebrow: 'Warum Numera?',
      whyTitle: 'Präzise Werkzeuge ohne Ballast',
      whySubtitle:
        'Jede Berechnung basiert auf eindeutigen mathematischen Formeln mit Währungstrennung und optionalem Verlauf.',
      tryCalculatorFree: 'Kostenlos testen',
      plansEyebrow: 'Transparente Monatspreise',
      plansTitle: 'Tarife für jeden Bedarf',
      plansSubtitle:
        'Starten Sie kostenlos oder schalten Sie Finanz- und Business-Tools ohne Werbung frei.',
      ctaEyebrow: 'In Sekunden bereit',
      ctaTitle: 'Starten Sie heute mit Numera',
      ctaSubtitle:
        'Rechnen Sie direkt im Browser oder erstellen Sie ein Konto zum Speichern des Verlaufs.',
      openCalculator: 'Rechner öffnen',
      signUpFree: 'Kostenloses Konto erstellen',
      viewDashboard: 'Dashboard ansehen',
      myDashboard: 'Mein Dashboard',
      welcomeBack: 'Willkommen zurück, {name}',
      currentPlanBadge: '{plan}-Tarif',
      quickAccessTitle: 'Schnellzugriff',
      quickAccessSubtitle: 'Gespeicherte Berechnungen fortsetzen oder Mein Dashboard öffnen.',
      savedCalculationsTitle: 'Zuletzt gespeicherte Berechnungen',
      savedCalculationsEmpty: 'Noch keine gespeicherten Berechnungen. Starten Sie eine Berechnung.',
      openHistory: 'Verlauf öffnen',
      unlimitedSavedHint: 'Unbegrenzter Verlauf',
      visitorSignInCta: 'Anmelden',
      accountPlanLabel: 'Tarif: {plan}',
      includedFree: 'In Free enthalten',
      allPlansFree: 'Alle Tarife · Free',
      proAndBusiness: 'Pro & Business',
      businessOnly: 'Business',
      benefits: {
        accurateTitle: 'Exakte formelbasierte Ergebnisse',
        accurateBody:
          'Arithmetik, Trigonometrie, Umrechnungen und Finanzmodelle nutzen deterministische Formeln.',
        historyTitle: 'Verlauf & Schnellabruf',
        historyBody:
          'Speichern Sie bis zu 10 Einträge kostenlos oder unbegrenzt mit Pro und Business.',
        suiteTitle: 'Pro- & Business-Tools',
        suiteBody:
          '7 Finanzrechner in Pro sowie 7 Business-Rechner und Szenariovergleiche in Business.',
        reportsTitle: 'PDF- & CSV-Berichte',
        reportsBody:
          'Exportieren Sie Erklärungen als PDF (Pro) und Projektberichte als PDF oder CSV (Business).',
      },
      catLabels: {
        math: 'Grundrechnen',
        mathDetail: 'Arithmetik & %',
        scientific: 'Wissenschaftlich',
        scientificDetail: 'Trig & Log',
        graphing: 'Graphen',
        graphingDetail: 'f(x) plotten',
        finance: 'Finanzen (Pro)',
        financeDetail: '7 Finanztools',
        business: 'Business-Suite',
        businessDetail: '7 Tools & Workspace',
        length: 'Länge',
        lengthDetail: '8 Einheiten',
        weight: 'Gewicht',
        weightDetail: '7 Einheiten',
        temperature: 'Temperatur',
        temperatureDetail: '°C · °F · K',
      },
      toolCtas: {
        standard: 'Standard starten',
        scientific: 'Wissenschaftlich öffnen',
        graph: 'Graphen starten',
        length: 'Länge umrechnen',
        weight: 'Gewicht umrechnen',
        temperature: 'Temperatur umrechnen',
      },
    },
    tools: {
      standard: {
        title: 'Standardrechner',
        category: 'Mathe',
        description: 'Schnelle Grundrechenarten, Prozentrechnung, Klammern und Live-Vorschau.',
      },
      scientific: {
        title: 'Wissenschaftlicher Rechner',
        category: 'Wissenschaftlich',
        description: 'Trigonometrie (sin, cos, tan), Logarithmen (log, ln), Exponenten & DEG/RAD.',
      },
      graph: {
        title: 'Funktionsplotter',
        category: 'Graphen',
        description: 'Plotten Sie f(x)-Gleichungen mit Zoom, Verschieben und Koordinaten.',
      },
      length: {
        title: 'Längenumrechner',
        category: 'Länge',
        description: 'Rechnen Sie mm, cm, m, km, Zoll, Fuß, Yard und Meilen um.',
      },
      weight: {
        title: 'Gewichtsumrechner',
        category: 'Gewicht',
        description: 'Rechnen Sie mg, g, kg, Tonnen, Unzen, Pfund und Stone um.',
      },
      temperature: {
        title: 'Temperaturumrechner',
        category: 'Temperatur',
        description: 'Rechnen Sie Celsius (°C), Fahrenheit (°F) und Kelvin (K) um.',
      },
      compound_interest: {
        title: 'Zinseszinsrechner',
        category: 'Finanzen · Pro',
        description: 'Prognostizieren Sie Endguthaben, effektive Rendite und Sparraten.',
      },
      investment_return: {
        title: 'Renditerechner',
        category: 'Finanzen · Pro',
        description: 'Berechnen Sie Gesamt-ROI, Prognose und inflationsbereinigten Wert.',
      },
      advanced_loan: {
        title: 'Kreditrechner',
        category: 'Finanzen · Pro',
        description: 'Monatsraten, Gesamtzinsen und Ersparnis durch Sondertilgung.',
      },
      savings_goal: {
        title: 'Sparzielrechner',
        category: 'Finanzen · Pro',
        description: 'Berechnen Sie die benötigte monatliche Sparrate.',
      },
      profit_margin: {
        title: 'Gewinnmargenrechner',
        category: 'Finanzen · Pro',
        description: 'Berechnen Sie Brutto-, Nettomarge und Gewinn pro Verkauf.',
      },
      markup: {
        title: 'Aufschlagsrechner',
        category: 'Finanzen · Pro',
        description: 'Berechnen Sie den Verkaufspreis aus Kosten und Aufschlag.',
      },
      break_even: {
        title: 'Break-Even-Rechner',
        category: 'Finanzen · Pro',
        description: 'Finden Sie Gewinnschwelle bei Stückzahl und Umsatz.',
      },
      business_profit: {
        title: 'Unternehmensgewinn',
        category: 'Business-Suite',
        description: 'Analysieren Sie Rohertrag, EBIT, Steuern und Nettomarge.',
      },
      product_pricing: {
        title: 'Produktkalkulation',
        category: 'Business-Suite',
        description: 'Preisfindung aus Stückkosten, Versand, Gebühren und Zielmarge.',
      },
      profit_and_loss: {
        title: 'Gewinn- & Verlustrechnung (GuV)',
        category: 'Business-Suite',
        description: 'Erstellen Sie eine GuV-Übersicht vom Bruttoumsatz bis zum Nettogewinn.',
      },
      business_expenses: {
        title: 'Geschäftsausgaben',
        category: 'Business-Suite',
        description: 'Fixe/variable Monatskosten, Jahresrate und Kostenquote im Blick.',
      },
      sales_revenue: {
        title: 'Umsatzrechner',
        category: 'Business-Suite',
        description: 'Bruttoumsatz, Rabatte, Retouren, Nettoumsatz und MwSt. berechnen.',
      },
      business_break_even: {
        title: 'Business Break-Even',
        category: 'Business-Suite',
        description: 'Monatliche Bestellungen für Kostendeckung oder Zielgewinn.',
      },
      business_discount: {
        title: 'Rabattrechner',
        category: 'Business-Suite',
        description: 'Rabattierten Preis, Gesamtgewinn und Margensicherheit prüfen.',
      },
      smart_workspace: {
        title: 'Smart Workspace & Szenarien',
        category: 'Business-Suite',
        description: 'Projekte, Berichte, Produktvergleiche, Preisszenarien & PDF/CSV-Export.',
      },
    },
    calculator: {
      title: 'Rechner',
      graph: 'Graph',
      tabCalculator: 'Rechner & Umrechner',
      tabFinancial: 'Finanzen (Pro)',
      tabBusiness: 'Business & Smart Workspace',
      clear: 'Leeren',
      historyTitle: 'Verlauf',
      noCalculations: 'Noch keine Berechnungen',
      freeHistoryHint: 'Free speichert bis zu {limit} Einträge.',
      recentResultsHint: 'Ihre letzten Ergebnisse erscheinen hier.',
      savedCountSingle: '1 gespeicherte Berechnung',
      savedCountMany: '{count} gespeicherte Berechnungen',
      savedCountOf: '{count} von {limit} gespeichert',
      savedCountOver: '{shown} angezeigt ({count} gespeichert · Free max. {limit})',
      freeLimitTitle: 'Free-Verlaufslimit erreicht ({count}/{limit})',
      freeLimitBody:
        'Free speichert bis zu {limit} Einträge. Löschen Sie einen Eintrag oder wechseln Sie zu Pro.',
      resultNotSavedTitle: 'Nicht gespeichert — Free-Limit erreicht ({count}/{limit})',
      preservedLimitBody:
        'Sie haben {count} erhaltene Einträge. Löschen Sie ältere Einträge, um Platz zu schaffen.',
      upgradeToPro: 'Auf Pro upgraden',
      deleteRecord: 'Gespeicherten Eintrag löschen',
      downloadPdf: 'PDF-Bericht laden',
      freeBannerTitle: 'Free-Verlaufslimit erreicht (10 von 10)',
      freeBannerSubtitle:
        'Basisrechner bleiben offen. Eintrag löschen oder zu Pro wechseln ({price}/Mo.).',
      chooseMonthlyPlan: 'Monatstarif wählen',
      workspaceNoticeVisitor: 'Gastmodus — Basisrechner funktionieren sofort.',
      signInLink: 'Zum Synchronisieren anmelden',
    },
    auth: {
      loginTitle: 'Bei Numera anmelden',
      registerTitle: 'Numera-Konto erstellen',
      forgotTitle: 'Passwort zurücksetzen',
      resetTitle: 'Neues Passwort wählen',
      loginDesc: 'Zugriff auf Abo, Verlauf und Arbeitsbereich.',
      registerDesc: 'Berechnungen speichern und Monatsabos via Paystack verwalten.',
      forgotDesc: 'Geben Sie Ihre E-Mail für einen Wiederherstellungslink ein.',
      resetDesc: 'Geben Sie ein neues Passwort für Ihr Numera-Konto ein.',
      signInTab: 'Anmelden',
      createAccountTab: 'Konto erstellen',
      fullNameLabel: 'Vollständiger Name',
      fullNamePlaceholder: 'Hannah Weber',
      emailLabel: 'E-Mail-Adresse',
      emailPlaceholder: 'sie@beispiel.de',
      passwordLabel: 'Passwort',
      newPasswordLabel: 'Neues Passwort',
      passwordPlaceholder: 'Mindestens 8 Zeichen',
      confirmPasswordLabel: 'Passwort bestätigen',
      confirmPasswordPlaceholder: 'Passwort wiederholen',
      forgotPassword: 'Passwort vergessen?',
      backToSignIn: 'Zurück zur Anmeldung',
      cancel: 'Abbrechen',
      close: 'Schließen',
      pleaseWait: 'Bitte warten...',
      submitLogin: 'Anmelden',
      submitRegister: 'Konto erstellen',
      submitForgot: 'Link senden',
      submitReset: 'Passwort speichern',
      showPassword: 'Passwort anzeigen',
      hidePassword: 'Passwort verbergen',
      showConfirmPassword: 'Bestätigung anzeigen',
      hideConfirmPassword: 'Bestätigung verbergen',
      errEmail: 'Geben Sie eine gültige E-Mail-Adresse ein.',
      errPasswordLen: 'Das Passwort muss mindestens 8 Zeichen lang sein.',
      errPasswordMatch: 'Passwörter stimmen nicht überein.',
      errSignIn: 'Anmeldung fehlgeschlagen.',
      errCreateAccount: 'Konto konnte nicht erstellt werden.',
      errResetEmail: 'E-Mail konnte nicht gesendet werden.',
      errUpdatePassword: 'Passwort konnte nicht aktualisiert werden.',
    },
    upgrade: {
      titleHistory: 'Unbegrenzten Verlauf freischalten',
      titleLimit: 'Free-Limit erreicht',
      titleGraph: 'Live-Graphen freischalten',
      titleScientific: 'Wissenschaftlichen Rechner freischalten',
      titleDefault: 'Monatstarif wählen',
      subHistory: 'Free enthält bis zu 10 Einträge. Upgrade auf Pro für unbegrenzten Verlauf.',
      subLimit: 'Upgrade für unbegrenzten Verlauf und werbefreie Nutzung.',
      subGraph: 'Funktionen direkt neben dem wissenschaftlichen Rechner plotten.',
      subScientific: 'Wissenschaftliche Funktionen erfordern Pro oder Business.',
      subDefault: 'Wählen Sie Pro ({pro}/Mo.) oder Business ({biz}/Mo.).',
      currencyLabel: 'Währung',
      billingAccount: 'Abrechnungskonto: {email}',
      signInRequiredTitle: 'Anmeldung vor Zahlung erforderlich',
      signInRequiredDesc: 'Melden Sie sich an, um Ihr Abo zu synchronisieren.',
      startPro: 'Pro starten ({price}/Mo.)',
      startBusiness: 'Business starten ({price}/Mo.)',
      signInToSubscribe: 'Zum Abonnieren anmelden',
      connecting: 'Verbinde mit Paystack...',
      cancel: 'Abbrechen',
      close: 'Schließen',
      useCurrency: '{currency} nutzen',
    },
    dashboard: {
      title: 'Kunden-Dashboard',
      subtitleGuest: 'Melden Sie sich an, um Abo, Nutzung und Zahlungen zu verwalten.',
      protectedTitle: 'Geschützter Kundenbereich',
      protectedBody: 'Abo-Status, Währung und Paystack-Belege sind an Ihr Konto gebunden.',
      signIn: 'Anmelden',
      createAccount: 'Konto erstellen',
      refresh: 'Aktualisieren',
      signOut: 'Abmelden',
      currentSubscription: 'Aktuelles Abo',
      currencyAndBilling: 'Währung & Abrechnung',
      freeTier: 'Free-Tarif',
      activeAutoRenew: 'Aktiv · Auto-Verlängerung an',
      activeCancelled: 'Aktiv · Verlängerung beendet',
      attentionRequired: 'Zahlung prüfen',
      cancelled: 'Gekündigt',
      expired: 'Abgelaufen',
      expiredPlanBadge: '{plan} · Abgelaufen',
      proExpiredNotice:
        'Ihr Pro-Abonnement ist abgelaufen. Verlängern Sie Ihr Abo, um wieder Zugriff auf Pro-Funktionen zu erhalten.',
      businessExpiredNotice:
        'Ihr Business-Abonnement ist abgelaufen. Verlängern Sie Ihr Abo, um wieder Zugriff auf Business-Tools und Berichte zu erhalten.',
      previousPlanLabel: 'Vorheriger Tarif',
      statusLabel: 'Status',
      expirationDateLabel: 'Ablaufdatum',
      renewPlanCta: '{plan} verlängern',
      chooseAnotherPlanCta: 'Anderen Tarif wählen',
      dataPreservedNote:
        'Ihre gespeicherten Berechnungen, Verlauf, Berichte, Business-Projekte, Workspace-Daten und Szenariovergleiche bleiben sicher erhalten.',
      activeStatusShort: 'Aktiv',
    },
    footer: {
      tagline: 'Präzise Berechnungs- & Umrechnungsplattform',
      home: 'Start',
      calculators: 'Rechner',
      pricing: 'Preise',
      dashboard: 'Dashboard',
      about: 'Über Numera',
      contact: 'Kontakt',
      privacy: 'Datenschutz',
      terms: 'Nutzungsbedingungen',
      rights: '© {year} Numera. Nur Monatstarife in NGN und USD.',
      navigationAria: 'Fußzeilennavigation',
      infoAria: 'Informationen & Rechtliches',
    },
    info: {
      about: {
        title: 'Über Numera',
        subtitle: 'Für präzise Alltags-, Finanz- und Business-Berechnungen.',
        sections: [
          {
            heading: 'Was Numera bietet',
            body: 'Standardrechner, Einheitenumrechner, wissenschaftlicher Modus, Graphen, 7 Finanzrechner (Pro) und Business-Suite mit Smart Workspace.',
          },
          {
            heading: 'Klare Formeln & zwei Währungen',
            body: 'Deterministische Formeln mit getrennter Führung von NGN (₦) und USD ($).',
          },
          {
            heading: 'Einfache Monatstarife',
            body: 'Kostenlos starten oder monatlich via Paystack auf Pro oder Business wechseln.',
          },
        ],
      },
      contact: {
        title: 'Kontakt',
        subtitle: 'Support für Konto und Abrechnung.',
        sections: [
          {
            heading: 'Abo-Support',
            body: 'Prüfen Sie Ihren Tarifstatus und Ihre Paystack-Belege im Dashboard, bevor Sie Ihren Administrator kontaktieren.',
          },
          {
            heading: 'Passwort-Wiederherstellung',
            body: 'Nutzen Sie „Passwort vergessen?“ im Anmeldefenster.',
          },
        ],
      },
      privacy: {
        title: 'Datenschutz',
        subtitle: 'Umgang mit Einstellungen, Berechnungen und Konten.',
        sections: [
          {
            heading: 'Lokale Gastdaten',
            body: 'Ohne Konto werden nur Design, Sprache, Währung und bis zu 10 Einträge im Browser gespeichert.',
          },
          {
            heading: 'Konten & Sicherheit',
            body: 'Kontodaten, Verlauf und Projekte werden sicher in Supabase gespeichert.',
          },
          {
            heading: 'Zahlungen',
            body: 'Paystack verarbeitet Zahlungen. Numera speichert keine Kartendaten.',
          },
        ],
      },
      terms: {
        title: 'Nutzungsbedingungen',
        subtitle: 'Regeln für die Nutzung von Numera.',
        sections: [
          {
            heading: 'Ergebnisse',
            body: 'Ergebnisse basieren auf programmierten Formeln zu Informationszwecken.',
          },
          {
            heading: 'Monatliche Abos',
            body: 'Nur monatliche Abrechnung in NGN (₦) oder USD ($) über Paystack.',
          },
          {
            heading: 'Zulässige Nutzung',
            body: 'Zugriffskontrollen und Serverprüfungen dürfen nicht umgangen werden.',
          },
        ],
      },
    },
    notices: {
      signedOut: 'Erfolgreich abgemeldet.',
      accountCreated: 'Konto erstellt. Willkommen bei Numera.',
      signedIn: 'Erfolgreich angemeldet.',
      paymentVerifying: 'Paystack-Zahlung wird mit dem Server geprüft...',
      dismiss: 'Benachrichtigung schließen',
      retry: 'Erneut versuchen',
      sciRequired: 'Wissenschaftliche Funktionen erfordern Pro oder Business.',
      signInForPlan: 'Anmelden oder registrieren für {plan} ({price}/Mo.).',
      signInForVerify: 'Anmelden, um die Paystack-Prüfung abzuschließen.',
      newPasswordPrompt: 'Geben Sie ein neues Passwort ein.',
      resetSuccess: 'Passwort aktualisiert.',
      themeSwitchedDark: 'Zu dunklem Modus gewechselt',
      themeSwitchedLight: 'Zu hellem Modus gewechselt',
      languageSwitched: 'Sprache geändert: {language}',
    },
  },
};
