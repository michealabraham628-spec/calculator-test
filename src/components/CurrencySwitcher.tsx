import type { SupportedCurrency } from '../utils/plans';

interface CurrencySwitcherProps {
  currency: SupportedCurrency;
  onChange: (currency: SupportedCurrency) => void;
  disabled?: boolean;
}

export function CurrencySwitcher({
  currency,
  onChange,
  disabled = false,
}: CurrencySwitcherProps) {
  const options: Array<{ code: SupportedCurrency; label: string }> = [
    { code: 'NGN', label: 'NGN (₦)' },
    { code: 'USD', label: 'USD ($)' },
  ];

  return (
    <div
      role="group"
      aria-label="Billing currency"
      className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shrink-0"
    >
      {options.map((opt) => {
        const active = currency === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(opt.code)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${
              active
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
