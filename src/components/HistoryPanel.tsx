import { AlertCircle, FileDown, Trash2 } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type { HistoryItem } from '../utils/plans';

interface HistoryPanelProps {
  items: HistoryItem[];
  historyLimit: number | null;
  totalSaved?: number | null;
  historyLimitReached?: boolean;
  historySaveBlocked?: boolean;
  deletingId?: string | null;
  canDownloadPdf?: boolean;
  onRecall: (item: HistoryItem) => void;
  onDeleteItem?: (id: string) => void;
  onDownloadItemPdf?: (item: HistoryItem) => void;
  onClear: () => void;
  onUpgradeToPro?: () => void;
}

export function HistoryPanel({
  items,
  historyLimit,
  totalSaved = null,
  historyLimitReached = false,
  historySaveBlocked = false,
  deletingId = null,
  canDownloadPdf = false,
  onRecall,
  onDeleteItem,
  onDownloadItemPdf,
  onClear,
  onUpgradeToPro,
}: HistoryPanelProps) {
  const { t, fmt } = useI18n();
  const effectiveCount =
    typeof totalSaved === 'number' ? totalSaved : items.length;
  const isAtOrOverLimit =
    historyLimit !== null &&
    (historyLimitReached || effectiveCount >= historyLimit);

  const countLabel =
    historyLimit !== null
      ? effectiveCount > historyLimit
        ? fmt(t.calculator.savedCountOver, {
            shown: items.length,
            count: effectiveCount,
            limit: historyLimit,
          })
        : fmt(t.calculator.savedCountOf, {
            count: effectiveCount,
            limit: historyLimit,
          })
      : effectiveCount === 1
        ? t.calculator.savedCountSingle
        : fmt(t.calculator.savedCountMany, { count: effectiveCount });

  return (
    <div className="lg:col-span-5 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-4 text-start">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.calculator.historyTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {countLabel}
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            {t.calculator.clear}
          </button>
        )}
      </div>

      {isAtOrOverLimit && historyLimit !== null && (
        <div
          role="status"
          data-testid="free-history-limit-notice"
          className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {historySaveBlocked
                  ? fmt(t.calculator.resultNotSavedTitle, {
                      count: Math.min(effectiveCount, historyLimit),
                      limit: historyLimit,
                    })
                  : fmt(t.calculator.freeLimitTitle, {
                      count: Math.min(effectiveCount, historyLimit),
                      limit: historyLimit,
                    })}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {effectiveCount > historyLimit
                  ? fmt(t.calculator.preservedLimitBody, {
                      count: effectiveCount,
                      limit: historyLimit,
                    })
                  : fmt(t.calculator.freeLimitBody, { limit: historyLimit })}
              </p>
            </div>
          </div>
          {onUpgradeToPro && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={onUpgradeToPro}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {t.calculator.upgradeToPro}
              </button>
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg space-y-1">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {t.calculator.noCalculations}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {historyLimit !== null
              ? fmt(t.calculator.freeHistoryHint, { limit: historyLimit })
              : t.calculator.recentResultsHint}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[400px] overflow-y-auto">
          {items.map((item) => {
            const isDeleting = deletingId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 rounded transition-colors min-w-0"
              >
                <button
                  type="button"
                  onClick={() => onRecall(item)}
                  className="flex-1 py-3 flex items-center justify-between gap-3 text-start min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      dir="ltr"
                      className="font-mono text-xs text-slate-600 dark:text-slate-300 truncate text-start"
                    >
                      {item.expression}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                      {item.timestamp}
                    </div>
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white shrink-0"
                  >
                    = {item.result}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {canDownloadPdf && onDownloadItemPdf && (
                    <button
                      type="button"
                      onClick={() => onDownloadItemPdf(item)}
                      aria-label={`${t.calculator.downloadPdf}: ${item.expression}`}
                      title={t.calculator.downloadPdf}
                      className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {onDeleteItem && (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`${t.calculator.deleteRecord}: ${item.expression}`}
                      title={t.calculator.deleteRecord}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
