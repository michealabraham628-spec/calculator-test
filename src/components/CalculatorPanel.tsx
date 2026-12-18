import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeftRight, Check, Copy, FileDown, HelpCircle, Lock } from 'lucide-react';
import type { AngleUnit } from '../utils/calculator';
import type { CalculationExplanation } from '../utils/explanations';
import {
  CONVERSION_CATEGORIES,
  UNITS_BY_CATEGORY,
  convertUnitValue,
  formatConvertedValue,
  formatPlainConvertedNumber,
  getConversionSummary,
  getUnitDefinition,
  parseConversionInput,
  type ConversionCategory,
  type UnitId,
} from '../utils/unitConverter';

export interface CalculatorLaunchPreset {
  id: number;
  panelMode?: 'calculator' | 'convert';
  convCategory?: ConversionCategory;
}

interface CalculatorPanelProps {
  expression: string;
  resultDisplay: string;
  preview: string | null;
  errorMessage: string | null;
  isBlocked: boolean;
  canUseScientific: boolean;
  isScientific: boolean;
  angleUnit: AngleUnit;
  launchPreset?: CalculatorLaunchPreset | null;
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
  onUseConvertedValue?: (value: string) => void;
  explanation?: CalculationExplanation | null;
  canExportPdf?: boolean;
  onDownloadPdf?: () => void;
}

type KeyVariant = 'utility' | 'operator' | 'number' | 'equals' | 'scientific';

interface KeyConfig {
  label: string;
  variant: KeyVariant;
  ariaLabel?: string;
  title?: string;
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
  launchPreset,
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
  onUseConvertedValue,
  explanation,
  canExportPdf = false,
  onDownloadPdf,
}: CalculatorPanelProps) {
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [panelMode, setPanelMode] = useState<'calculator' | 'convert'>(
    () => launchPreset?.panelMode ?? 'calculator'
  );
  const [convCategory, setConvCategory] = useState<ConversionCategory>(
    () => launchPreset?.convCategory ?? 'length'
  );
  const [convInput, setConvInput] = useState('1');
  const [fromUnit, setFromUnit] = useState<UnitId>(() => {
    const meta = CONVERSION_CATEGORIES.find(
      (cat) => cat.id === (launchPreset?.convCategory ?? 'length')
    );
    return meta?.defaultFrom ?? 'm';
  });
  const [toUnit, setToUnit] = useState<UnitId>(() => {
    const meta = CONVERSION_CATEGORIES.find(
      (cat) => cat.id === (launchPreset?.convCategory ?? 'length')
    );
    return meta?.defaultTo ?? 'ft';
  });

  useEffect(() => {
    if (!launchPreset) return;
    if (launchPreset.panelMode) {
      setPanelMode(launchPreset.panelMode);
    }
    if (launchPreset.convCategory) {
      const meta = CONVERSION_CATEGORIES.find(
        (cat) => cat.id === launchPreset.convCategory
      );
      setConvCategory(launchPreset.convCategory);
      if (meta) {
        setFromUnit(meta.defaultFrom);
        setToUnit(meta.defaultTo);
      }
    }
  }, [launchPreset]);

  const isConvertMode = panelMode === 'convert';
  const showScientificPad = !isConvertMode && canUseScientific && isScientific;

  const parsedConv = parseConversionInput(convInput);
  const convertedNumeric = parsedConv.ok
    ? convertUnitValue({
        category: convCategory,
        value: parsedConv.value,
        from: fromUnit,
        to: toUnit,
      })
    : null;
  const convertedFormatted =
    convertedNumeric !== null ? formatConvertedValue(convertedNumeric) : '—';
  const convertedPlain =
    convertedNumeric !== null ? formatPlainConvertedNumber(convertedNumeric) : null;
  const fromUnitDef = getUnitDefinition(convCategory, fromUnit);
  const toUnitDef = getUnitDefinition(convCategory, toUnit);
  const convSummary = getConversionSummary({
    category: convCategory,
    from: fromUnit,
    to: toUnit,
  });
  const categoryUnits = UNITS_BY_CATEGORY[convCategory];

  const handleCategoryChange = (nextCategory: ConversionCategory) => {
    const meta = CONVERSION_CATEGORIES.find((cat) => cat.id === nextCategory);
    setConvCategory(nextCategory);
    if (meta) {
      setFromUnit(meta.defaultFrom);
      setToUnit(meta.defaultTo);
    }
  };

  const handleSwapUnits = () => {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
  };

  const handleCopy = async () => {
    const textToCopy = isConvertMode
      ? convertedPlain ?? (convInput.trim() || '0')
      : resultDisplay !== '0'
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
    if (!isConvertMode) {
      onEvaluate();
    }
  };

  const scientificKeys: KeyConfig[] = [
    {
      label: 'sin',
      variant: 'scientific',
      ariaLabel: 'Sine (sin)',
      title: 'Sine — e.g. sin(30) = 0.5',
      onPress: () => onScientificFunction('sin'),
    },
    {
      label: 'cos',
      variant: 'scientific',
      ariaLabel: 'Cosine (cos)',
      title: 'Cosine — e.g. cos(60) = 0.5',
      onPress: () => onScientificFunction('cos'),
    },
    {
      label: 'tan',
      variant: 'scientific',
      ariaLabel: 'Tangent (tan)',
      title: 'Tangent — e.g. tan(45) = 1',
      onPress: () => onScientificFunction('tan'),
    },
    {
      label: 'log',
      variant: 'scientific',
      ariaLabel: 'Logarithm base 10 (log)',
      title: 'Logarithm base 10 — e.g. log(100) = 2',
      onPress: () => onScientificFunction('log'),
    },
    {
      label: 'ln',
      variant: 'scientific',
      ariaLabel: 'Natural logarithm (ln)',
      title: 'Natural log base e — e.g. ln(e) = 1',
      onPress: () => onScientificFunction('ln'),
    },
    {
      label: '√',
      variant: 'scientific',
      ariaLabel: 'Square root',
      title: 'Square root — e.g. √(16) = 4',
      onPress: () => onScientificFunction('sqrt'),
    },
    {
      label: '(',
      variant: 'scientific',
      ariaLabel: 'Left parenthesis',
      title: 'Open bracket (',
      onPress: () => onParenthesis('('),
    },
    {
      label: ')',
      variant: 'scientific',
      ariaLabel: 'Right parenthesis',
      title: 'Close bracket )',
      onPress: () => onParenthesis(')'),
    },
    {
      label: 'xʸ',
      variant: 'scientific',
      ariaLabel: 'Power exponent (^)',
      title: 'Power — tap 2, xʸ, 3, = for 8',
      onPress: () => onExponent('^'),
    },
    {
      label: 'x²',
      variant: 'scientific',
      ariaLabel: 'Square (^2)',
      title: 'Square — tap 5, x², = for 25',
      onPress: () => onExponent('^2'),
    },
    {
      label: 'π',
      variant: 'scientific',
      ariaLabel: 'Pi constant',
      title: 'Pi (3.14159...)',
      onPress: () => onScientificConstant('π'),
    },
    {
      label: 'e',
      variant: 'scientific',
      ariaLabel: "Euler's number (e)",
      title: "Euler's number e (2.71828...)",
      onPress: () => onScientificConstant('e'),
    },
  ];

  const keys: KeyConfig[] = [
    {
      label: 'Clear',
      variant: 'utility',
      ariaLabel: 'Clear all',
      title: 'Clear expression and result',
      onPress: onClear,
    },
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
    <div dir="ltr" className="lg:col-span-7 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 space-y-2.5 sm:space-y-3">
      <div className="bg-slate-900 dark:bg-slate-950 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div
              role="group"
              aria-label="Calculator mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-800/80 border border-slate-700/80"
            >
              <button
                type="button"
                aria-pressed={!isConvertMode && !showScientificPad}
                onClick={() => {
                  setPanelMode('calculator');
                  setShowGuide(false);
                  onToggleScientific(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  !isConvertMode && !showScientificPad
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
                  setPanelMode('calculator');
                  onToggleScientific(isConvertMode ? true : !isScientific);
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
              <button
                type="button"
                aria-pressed={isConvertMode}
                onClick={() => {
                  setPanelMode('convert');
                  setShowGuide(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isConvertMode
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Convert
              </button>
            </div>

            {showScientificPad && (
              <>
                <button
                  type="button"
                  onClick={onToggleAngleUnit}
                  aria-label={`Angle unit ${angleUnit === 'deg' ? 'Degrees' : 'Radians'}`}
                  title={
                    angleUnit === 'deg'
                      ? 'Degrees mode (e.g. sin(30) = 0.5). Click for Radians.'
                      : 'Radians mode (e.g. sin(π/2) = 1). Click for Degrees.'
                  }
                  className="px-2 py-1 rounded-md text-[11px] font-mono font-medium uppercase bg-slate-800/80 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {angleUnit === 'deg' ? 'DEG' : 'RAD'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide((prev) => !prev)}
                  aria-expanded={showGuide}
                  aria-label="Scientific calculator guide"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    showGuide
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <HelpCircle className="w-3 h-3" aria-hidden="true" />
                  <span>Guide</span>
                </button>
              </>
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

        {isConvertMode ? (
          <>
            <form
              onSubmit={handleSubmit}
              className="border-b border-slate-800 pb-1.5 flex items-baseline justify-between gap-2"
            >
              <label htmlFor="converter-input" className="sr-only">
                Value to convert
              </label>
              <input
                id="converter-input"
                type="text"
                inputMode="decimal"
                value={convInput}
                onChange={(e) => setConvInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setConvInput('');
                  }
                }}
                placeholder="Enter value..."
                autoComplete="off"
                spellCheck={false}
                className="w-full min-w-0 bg-transparent text-right font-mono text-base sm:text-lg text-slate-300 placeholder:text-slate-600 focus:outline-none tabular-nums"
              />
              <span className="font-mono text-xs sm:text-sm text-slate-400 whitespace-nowrap shrink-0">
                {fromUnitDef?.symbol}
              </span>
            </form>

            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-3 pt-0.5 min-h-[34px]">
              <div className="text-xs font-mono tabular-nums truncate max-w-full">
                {!parsedConv.ok && convInput.trim() !== '' ? (
                  <span className="text-rose-400">{parsedConv.error}</span>
                ) : (
                  <span className="text-slate-400">{convSummary}</span>
                )}
              </div>
              <div
                data-testid="converter-result"
                className="self-end sm:self-auto max-w-full font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight truncate"
              >
                {convertedFormatted}
                {convertedNumeric !== null && toUnitDef ? (
                  <span className="text-sm sm:text-base font-medium text-slate-400 ml-1.5">
                    {toUnitDef.symbol}
                  </span>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="border-b border-slate-800 pb-1.5">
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
                      ? 'Try: sin(30) or 2^3'
                      : 'Type or tap numbers...'
                }
                readOnly={isBlocked}
                autoComplete="off"
                spellCheck={false}
                className="w-full bg-transparent text-right font-mono text-base sm:text-lg text-slate-300 placeholder:text-slate-600 focus:outline-none tabular-nums"
              />
            </form>

            <div className="flex items-baseline justify-between gap-3 pt-0.5 min-h-[34px]">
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
                className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight truncate"
              >
                {resultDisplay}
              </div>
            </div>
          </>
        )}
      </div>

      {isConvertMode ? (
        <div data-testid="unit-converter-panel" className="space-y-3 pt-0.5">
          <div
            role="group"
            aria-label="Conversion category"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            {CONVERSION_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={convCategory === category.id}
                onClick={() => handleCategoryChange(category.id)}
                className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  convCategory === category.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 items-end">
            <div className="space-y-1 min-w-0">
              <label
                htmlFor="converter-from-unit"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
              >
                From
              </label>
              <select
                id="converter-from-unit"
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value as UnitId)}
                className="w-full h-10 px-2.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {categoryUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.label} ({unit.symbol})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwapUnits}
              aria-label="Swap units"
              title="Swap From and To units"
              className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="space-y-1 min-w-0">
              <label
                htmlFor="converter-to-unit"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
              >
                To
              </label>
              <select
                id="converter-to-unit"
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value as UnitId)}
                className="w-full h-10 px-2.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {categoryUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.label} ({unit.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConvInput('')}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 whitespace-nowrap"
              >
                Clear
              </button>
              {resultDisplay !== '0' && (
                <button
                  type="button"
                  onClick={() => setConvInput(resultDisplay.replace(/,/g, ''))}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Use Calc Result
                </button>
              )}
            </div>

            {onUseConvertedValue && convertedPlain !== null && !isBlocked && (
              <button
                type="button"
                onClick={() => {
                  onUseConvertedValue(convertedPlain);
                  setPanelMode('calculator');
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Send to Calc
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              All {CONVERSION_CATEGORIES.find((c) => c.id === convCategory)?.label.toLowerCase()} equivalents
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2">
              {categoryUnits
                .filter((unit) => unit.id !== fromUnit)
                .map((unit) => {
                  const val = parsedConv.ok
                    ? formatConvertedValue(
                        convertUnitValue({
                          category: convCategory,
                          value: parsedConv.value,
                          from: fromUnit,
                          to: unit.id,
                        })
                      )
                    : '—';
                  const isSelected = unit.id === toUnit;
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => setToUnit(unit.id)}
                      className={`text-left px-2.5 py-2 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {unit.label}
                      </div>
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums truncate mt-0.5">
                        {val} {unit.symbol}
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      ) : (
        <>
          {showScientificPad && showGuide && (
            <div
              data-testid="scientific-guide"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300 space-y-1"
            >
              <p>
                <span className="font-semibold text-slate-900 dark:text-white">Trig &amp; Logs:</span>{' '}
                Tap <span className="font-mono">sin</span>, type <span className="font-mono">30</span>, then tap <span className="font-mono">=</span> (brackets close automatically).
              </p>
              <p>
                <span className="font-semibold text-slate-900 dark:text-white">Powers &amp; Roots:</span>{' '}
                Tap <span className="font-mono">2 → xʸ → 3 → =</span> for <span className="font-mono">8</span>, or <span className="font-mono">√ → 16 → =</span> for <span className="font-mono">4</span>.
              </p>
              <p>
                <span className="font-semibold text-slate-900 dark:text-white">Mode &amp; Reset:</span>{' '}
                Use <span className="font-mono">DEG</span> for degrees, <span className="font-mono">RAD</span> for radians, and <span className="font-mono">Clear</span> to start fresh.
              </p>
            </div>
          )}

          {showScientificPad && (
            <div
              data-testid="scientific-keypad"
              className="grid grid-cols-6 gap-1.5 sm:gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800"
            >
              {scientificKeys.map((key) => (
                <button
                  key={key.label}
                  type="button"
                  onClick={key.onPress}
                  aria-label={key.ariaLabel}
                  title={key.title}
                  className={`h-9 sm:h-10 w-full min-w-0 rounded-lg sm:rounded-xl border font-mono text-xs sm:text-sm tabular-nums active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${KEY_VARIANT_CLASSES[key.variant]}`}
                >
                  {key.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {keys.map((key) => (
              <button
                key={key.label}
                type="button"
                onClick={key.onPress}
                aria-label={key.ariaLabel}
                title={key.title}
                className={`h-10 sm:h-11 w-full min-w-0 rounded-lg sm:rounded-xl border font-mono tabular-nums active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${
                  key.label === 'Clear'
                    ? 'text-xs sm:text-sm font-semibold'
                    : 'text-sm sm:text-base'
                } ${KEY_VARIANT_CLASSES[key.variant]}`}
              >
                {key.label}
              </button>
            ))}
          </div>

          {explanation && (
            <div
              data-testid="calculation-explanation"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {explanation.level === 'detailed'
                    ? 'Detailed Formula Explanation'
                    : 'Standard Calculation Explanation'}
                </span>

                {canExportPdf && onDownloadPdf ? (
                  <button
                    type="button"
                    onClick={onDownloadPdf}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium hover:bg-slate-800 dark:hover:bg-slate-100 whitespace-nowrap"
                  >
                    <FileDown className="w-3 h-3" aria-hidden="true" />
                    <span>PDF Report</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onRequestScientificUpgrade}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>Detailed steps &amp; PDF (Pro)</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {explanation.summary}
              </p>

              {explanation.level === 'detailed' && explanation.formulaNote && (
                <div className="space-y-0.5">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Formula Used
                  </p>
                  <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                    {explanation.formulaNote}
                  </p>
                </div>
              )}

              {explanation.level === 'detailed' &&
                explanation.steps &&
                explanation.steps.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Calculation Breakdown
                    </p>
                    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                      {explanation.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
