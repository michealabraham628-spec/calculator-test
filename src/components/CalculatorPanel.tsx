import { useState, type FormEvent } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import type { AngleUnit } from '../utils/calculator';

interface CalculatorPanelProps {
  expression: string;
  resultDisplay: string;
  preview: string | null;
  errorMessage: string | null;
  isBlocked: boolean;
  canUseScientific: boolean;
  isScientific: boolean;
  angleUnit: AngleUnit;
  onToggleScientific: (enabled: boolean) => void;
  onToggleAngleUnit: () => void;
  onRequestScientificUpgrade: () => void;
  onExpressionChange: (value: string) => void;
  onDigitOrDot: (char: string) => void;
  onOperator: (op: '÷' | '×' | '−' | '+') => void;
  onPercent: () => void;
  onToggleSign: () => void;
  onScientificFunction: (fn: 'sin' | 'cos' | 'tan' | 'log' | 'ln' | 'sqrt') => void;
  onScientificConstant: (constant: 'π' | 'e') => void;
  onExponent: (suffix: '^' | '^2') => void;
  onParenthesis: (paren: '(' | ')') => void;
  onBackspace: () => void;
  onClear: () => void;
  onEvaluate: () => void;
}

type KeyVariant = 'utility' | 'operator' | 'number' | 'equals' | 'scientific';

interface KeyConfig {
  label: string;
  variant: KeyVariant;
  ariaLabel?: string;
  onPress: () => void;
}

const KEY_VARIANT_CLASSES: Record<KeyVariant, string> = {
  utility:
    'bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 font-medium',
  scientific:
    'bg-slate-50 dark:bg-slate-800/75 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 font-medium',
  operator:
    'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 font-semibold',
  number:
    'bg-white dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 font-medium',
  equals:
    'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 font-semibold',
};

export function CalculatorPanel({
  expression,
  resultDisplay,
  preview,
  errorMessage,
  isBlocked,
  canUseScientific,
  isScientific,
  angleUnit,
  onToggleScientific,
  onToggleAngleUnit,
  onRequestScientificUpgrade,
  onExpressionChange,
  onDigitOrDot,
  onOperator,
  onPercent,
  onToggleSign,
  onScientificFunction,
  onScientificConstant,
  onExponent,
  onParenthesis,
  onBackspace,
  onClear,
  onEvaluate,
}: CalculatorPanelProps) {
  const [copied, setCopied] = useState(false);
  const showScientificPad = canUseScientific && isScientific;

  const handleCopy = async () => {
    const textToCopy =
      resultDisplay !== '0'
        ? resultDisplay.replace(/,/g, '')
        : expression.trim() || '0';
    try {
      await navigator.clipboard?.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onEvaluate();
  };

  const scientificKeys: KeyConfig[] = [
    {
      label: 'sin',
      variant: 'scientific',
      ariaLabel: 'Sine (sin)',
      onPress: () => onScientificFunction('sin'),
    },
    {
      label: 'cos',
      variant: 'scientific',
      ariaLabel: 'Cosine (cos)',
      onPress: () => onScientificFunction('cos'),
    },
    {
      label: 'tan',
      variant: 'scientific',
      ariaLabel: 'Tangent (tan)',
      onPress: () => onScientificFunction('tan'),
    },
    {
      label: '√',
      variant: 'scientific',
      ariaLabel: 'Square root',
      onPress: () => onScientificFunction('sqrt'),
    },
    {
      label: 'log',
      variant: 'scientific',
      ariaLabel: 'Logarithm base 10 (log)',
      onPress: () => onScientificFunction('log'),
    },
    {
      label: 'ln',
      variant: 'scientific',
      ariaLabel: 'Natural logarithm (ln)',
      onPress: () => onScientificFunction('ln'),
    },
    {
      label: 'xʸ',
      variant: 'scientific',
      ariaLabel: 'Power exponent (^)',
      onPress: () => onExponent('^'),
    },
    {
      label: 'x²',
      variant: 'scientific',
      ariaLabel: 'Square (^2)',
      onPress: () => onExponent('^2'),
    },
    {
      label: '(',
      variant: 'scientific',
      ariaLabel: 'Left parenthesis',
      onPress: () => onParenthesis('('),
    },
    {
      label: ')',
      variant: 'scientific',
      ariaLabel: 'Right parenthesis',
      onPress: () => onParenthesis(')'),
    },
    {
      label: 'π',
      variant: 'scientific',
      ariaLabel: 'Pi constant',
      onPress: () => onScientificConstant('π'),
    },
    {
      label: 'e',
      variant: 'scientific',
      ariaLabel: "Euler's number (e)",
      onPress: () => onScientificConstant('e'),
    },
  ];

  const keys: KeyConfig[] = [
    { label: 'C', variant: 'utility', onPress: onClear },
    { label: '⌫', variant: 'utility', ariaLabel: 'Backspace', onPress: onBackspace },
    { label: '%', variant: 'utility', onPress: onPercent },
    { label: '÷', variant: 'operator', onPress: () => onOperator('÷') },

    { label: '7', variant: 'number', onPress: () => onDigitOrDot('7') },
    { label: '8', variant: 'number', onPress: () => onDigitOrDot('8') },
    { label: '9', variant: 'number', onPress: () => onDigitOrDot('9') },
    { label: '×', variant: 'operator', onPress: () => onOperator('×') },

    { label: '4', variant: 'number', onPress: () => onDigitOrDot('4') },
    { label: '5', variant: 'number', onPress: () => onDigitOrDot('5') },
    { label: '6', variant: 'number', onPress: () => onDigitOrDot('6') },
    { label: '−', variant: 'operator', onPress: () => onOperator('−') },

    { label: '1', variant: 'number', onPress: () => onDigitOrDot('1') },
    { label: '2', variant: 'number', onPress: () => onDigitOrDot('2') },
    { label: '3', variant: 'number', onPress: () => onDigitOrDot('3') },
    { label: '+', variant: 'operator', onPress: () => onOperator('+') },

    { label: '±', variant: 'number', ariaLabel: 'Toggle sign', onPress: onToggleSign },
    { label: '0', variant: 'number', onPress: () => onDigitOrDot('0') },
    { label: '.', variant: 'number', onPress: () => onDigitOrDot('.') },
    { label: '=', variant: 'equals', ariaLabel: 'Equals', onPress: onEvaluate },
  ];

  const isPreviewGraphHint =
    preview !== null && preview.startsWith('Graphing:');
  const isPreviewError =
    preview !== null && !preview.startsWith('= ') && !isPreviewGraphHint;

  return (
    <div className="lg:col-span-7 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="bg-slate-900 dark:bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <div
              role="group"
              aria-label="Calculator mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-800/80 border border-slate-700/80"
            >
              <button
                type="button"
                aria-pressed={!showScientificPad}
                onClick={() => onToggleScientific(false)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  !showScientificPad
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                aria-pressed={showScientificPad}
                onClick={() => {
                  if (!canUseScientific) {
                    onRequestScientificUpgrade();
                    return;
                  }
                  onToggleScientific(!isScientific);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  showScientificPad
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {!canUseScientific && (
                  <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                )}
                <span>Scientific</span>
              </button>
            </div>

            {showScientificPad && (
              <button
                type="button"
                onClick={onToggleAngleUnit}
                aria-label={`Angle unit ${angleUnit === 'deg' ? 'Degrees' : 'Radians'}`}
                className="px-2 py-1 rounded-md text-[11px] font-mono font-medium uppercase bg-slate-800/80 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {angleUnit === 'deg' ? 'DEG' : 'RAD'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="border-b border-slate-800 pb-2.5">
          <label htmlFor="expression-input" className="sr-only">
            Expression
          </label>
          <input
            id="expression-input"
            type="text"
            inputMode={showScientificPad ? 'text' : 'decimal'}
            value={expression}
            onChange={(e) => onExpressionChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClear();
              }
            }}
            placeholder={
              isBlocked
                ? 'Upgrade plan to continue...'
                : showScientificPad
                  ? 'e.g. sin(30) + 2^3'
                  : 'Type or tap numbers...'
            }
            readOnly={isBlocked}
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-right font-mono text-lg text-slate-300 placeholder:text-slate-600 focus:outline-none tabular-nums"
          />
        </form>

        <div className="flex items-baseline justify-between gap-3 pt-1 min-h-[40px]">
          <div className="text-xs font-mono tabular-nums truncate">
            {errorMessage ? (
              <span className="text-rose-400">{errorMessage}</span>
            ) : preview ? (
              <span
                className={
                  isPreviewGraphHint
                    ? 'text-blue-400'
                    : isPreviewError
                      ? 'text-rose-400'
                      : 'text-slate-400'
                }
              >
                {preview}
              </span>
            ) : (
              <span>&nbsp;</span>
            )}
          </div>
          <div
            data-testid="calculator-result"
            className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums tracking-tight truncate"
          >
            {resultDisplay}
          </div>
        </div>
      </div>

      {showScientificPad && (
        <div
          data-testid="scientific-keypad"
          className="grid grid-cols-4 gap-2 sm:gap-2.5 pb-1 border-b border-slate-100 dark:border-slate-800"
        >
          {scientificKeys.map((key) => (
            <button
              key={key.label}
              type="button"
              onClick={key.onPress}
              aria-label={key.ariaLabel}
              className={`h-10 sm:h-11 w-full min-w-0 rounded-xl border font-mono text-sm sm:text-base tabular-nums active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${KEY_VARIANT_CLASSES[key.variant]}`}
            >
              {key.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
        {keys.map((key) => (
          <button
            key={key.label}
            type="button"
            onClick={key.onPress}
            aria-label={key.ariaLabel}
            className={`h-12 sm:h-14 w-full min-w-0 rounded-xl border font-mono text-base sm:text-lg tabular-nums active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${KEY_VARIANT_CLASSES[key.variant]}`}
          >
            {key.label}
          </button>
        ))}
      </div>
    </div>
  );
}
