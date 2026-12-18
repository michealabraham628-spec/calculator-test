import { jsPDF } from 'jspdf';
import type { CalculationExplanation } from './explanations';
import {
  formatToolCurrency,
  formatToolPercent,
  type SmartWorkspaceData,
  type ToolEvaluationResult,
  type WorkspaceAnalytics,
} from './financialTools';
import type { SupportedCurrency } from './plans';

function sanitizePdfText(raw: string): string {
  // Replace non-Latin1 currency symbols like Naira (₦) cleanly for standard Helvetica PDF fonts
  return raw
    .replaceAll('₦', 'NGN ')
    .replaceAll('−', '-')
    .replaceAll('×', 'x')
    .replaceAll('÷', '/')
    .replaceAll('√', 'sqrt')
    .replaceAll('π', 'pi')
    .replace(/[^\x20-\x7E\r\n]/g, ' ');
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function writeWrappedLines(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight = 5.5
): number {
  const lines = doc.splitTextToSize(sanitizePdfText(text), maxWidth) as string[];
  let cursor = y;
  for (const line of lines) {
    if (cursor > 274) {
      doc.addPage();
      cursor = 20;
    }
    doc.text(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

export function downloadCalculationPdfReport(params: {
  title: string;
  expression: string;
  result: string;
  explanation?: CalculationExplanation | null;
  accountEmail?: string | null;
  planName: string;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const nowStr = new Date().toLocaleString('en-US');

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Numera Calculation Report', 15, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    sanitizePdfText(
      `Date: ${nowStr} | Plan: ${params.planName}${params.accountEmail ? ` | ${params.accountEmail}` : ''}`
    ),
    15,
    21
  );

  let y = 40;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  y = writeWrappedLines(doc, params.title, 15, y, 180, 6);

  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, y, 180, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("User's Entered Values / Expression", 20, y + 6.5);
  doc.setTextColor(15, 23, 42);
  doc.setFont('courier', 'normal');
  doc.setFontSize(11);
  doc.text(sanitizePdfText(params.expression).slice(0, 82), 20, y + 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(37, 99, 235);
  doc.text(sanitizePdfText(`Final Result: ${params.result}`), 20, y + 21.5);

  y += 35;
  if (params.explanation) {
    if (params.explanation.formulaNote) {
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Formula Used', 15, y);
      y += 6;

      doc.setFont('courier', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(37, 99, 235);
      y = writeWrappedLines(doc, params.explanation.formulaNote, 15, y, 180, 5);
      y += 4;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Calculation Breakdown & Explanation', 15, y);
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    y = writeWrappedLines(doc, params.explanation.summary, 15, y, 180, 5.5);

    if (params.explanation.steps && params.explanation.steps.length > 0) {
      y += 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Step-by-step evaluation', 15, y);
      y += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      for (const step of params.explanation.steps) {
        y = writeWrappedLines(doc, step, 17, y, 176, 5.2);
        y += 1.5;
      }
    }
  }

  doc.save(`numera-calculation-${Date.now()}.pdf`);
}

export function downloadToolPdfReport(params: {
  result: Extract<ToolEvaluationResult, { ok: true }>;
  accountEmail?: string | null;
  planName: string;
}): void {
  const { result } = params;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const nowStr = new Date().toLocaleString('en-US');

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(sanitizePdfText(`Numera ${result.title}`), 15, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    sanitizePdfText(
      `Date: ${nowStr} | Currency: ${result.currency} | Plan: ${params.planName}${params.accountEmail ? ` | ${params.accountEmail}` : ''}`
    ),
    15,
    21
  );

  let y = 38;
  const primaryMetric = result.metrics[0];
  if (primaryMetric) {
    doc.setDrawColor(191, 219, 254);
    doc.setFillColor(239, 246, 255);
    doc.roundedRect(15, y, 180, 15, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(`Final Result (${primaryMetric.label})`), 19, y + 6);
    doc.setFontSize(13);
    doc.setTextColor(37, 99, 235);
    doc.text(sanitizePdfText(primaryMetric.value), 191, y + 10, { align: 'right' });
    y += 20;
  }

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y = writeWrappedLines(doc, result.summary, 15, y, 180, 5.5);

  if (result.enteredValues && result.enteredValues.length > 0) {
    y += 4;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text("User's Entered Values", 15, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const inputRow of result.enteredValues) {
      if (y > 272) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(71, 85, 105);
      doc.text(sanitizePdfText(inputRow.label), 16, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(sanitizePdfText(inputRow.value), 193, y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      y += 5.5;
    }
  }

  y += 4;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Final Result & Key Outputs', 15, y);
  y += 6;

  for (const metric of result.metrics) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(metric.highlight ? 239 : 248, metric.highlight ? 246 : 250, metric.highlight ? 255 : 252);
    doc.roundedRect(15, y, 180, 10, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(metric.label), 19, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(metric.highlight ? 37 : 15, metric.highlight ? 99 : 23, metric.highlight ? 235 : 42);
    doc.text(sanitizePdfText(metric.value), 191, y + 6.5, { align: 'right' });
    y += 12;
  }

  y += 3;
  if (y > 258) {
    doc.addPage();
    y = 20;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Formula Used', 15, y);
  y += 6;

  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  y = writeWrappedLines(doc, result.formula, 15, y, 180, 5);

  y += 4;
  if (y > 255) {
    doc.addPage();
    y = 20;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Calculation Breakdown & Explanation', 15, y);
  y += 6;

  if (result.breakdown.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const row of result.breakdown) {
      if (y > 272) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(51, 65, 85);
      doc.text(
        sanitizePdfText(row.note ? `${row.label} (${row.note})` : row.label),
        16,
        y
      );
      doc.setFont('helvetica', 'bold');
      doc.text(sanitizePdfText(row.value), 193, y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      y += 5.5;
    }
    y += 2;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  for (const step of result.explanationSteps) {
    y = writeWrappedLines(doc, step, 17, y, 176, 5.2);
    y += 1.5;
  }

  doc.save(`numera-${result.toolId}-${Date.now()}.pdf`);
}

export function downloadBusinessWorkspacePdfReport(params: {
  workspace: SmartWorkspaceData;
  analytics: WorkspaceAnalytics;
  currency: SupportedCurrency;
  accountEmail?: string | null;
  projectName?: string;
}): void {
  const { workspace, analytics, currency } = params;
  const activeProject =
    workspace.projects?.find((p) => p.id === workspace.activeProjectId) ?? workspace.projects?.[0];
  const reportCurrency: SupportedCurrency =
    activeProject?.currency === 'USD' || activeProject?.currency === 'NGN'
      ? activeProject.currency
      : currency;
  const money = (n: number) => formatToolCurrency(n, reportCurrency);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const nowStr = new Date().toLocaleString('en-US');
  const projectLabel = params.projectName || activeProject?.name || workspace.businessName || 'Numera Business';

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(
    sanitizePdfText(`${workspace.businessName || 'Numera Business'} — Business Financial Report`),
    15,
    12
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    sanitizePdfText(
      `Project: ${projectLabel} | Reporting Period: ${analytics.reportingPeriodLabel}`
    ),
    15,
    19
  );
  doc.text(
    sanitizePdfText(
      `Date: ${nowStr} | Project Currency: ${reportCurrency} (${reportCurrency === 'NGN' ? 'NGN' : '$'}) | No auto FX conversion${params.accountEmail ? ` | ${params.accountEmail}` : ''}`
    ),
    15,
    25
  );

  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    sanitizePdfText(`1. Financial Summary (${analytics.reportingPeriodLabel})`),
    15,
    y
  );
  y += 7;

  const summaryRows: Array<[string, string]> = [
    ['Selected Reporting Period Revenue', money(analytics.summary.periodRevenue)],
    ['Selected Reporting Period Expenses', money(analytics.summary.periodExpenses)],
    [
      'Selected Period Gross Profit & Margin',
      `${money(analytics.summary.periodGrossProfit)} (${formatToolPercent(analytics.summary.grossMarginPct)})`,
    ],
    [
      'Selected Period Net Profit After Tax & Margin',
      `${money(analytics.summary.periodNetProfitAfterTax)} (${formatToolPercent(analytics.summary.netMarginPct)})`,
    ],
    ['Monthly Revenue Baseline', money(analytics.summary.totalMonthlyRevenue)],
    ['Monthly COGS + Overhead Baseline', money(analytics.summary.totalMonthlyExpenses)],
  ];

  doc.setFontSize(9.5);
  for (const [label, val] of summaryRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(label), 16, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(val), 193, y, { align: 'right' });
    y += 6;
  }

  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Product Performance & Margin Analysis', 15, y);
  y += 7;

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Product', 16, y);
  doc.text('Units/mo', 88, y, { align: 'right' });
  doc.text('Revenue', 120, y, { align: 'right' });
  doc.text('Margin %', 150, y, { align: 'right' });
  doc.text('Net Profit', 193, y, { align: 'right' });
  y += 4;
  doc.line(15, y, 195, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  for (const prod of analytics.productPerformance) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(sanitizePdfText(prod.name).slice(0, 32), 16, y);
    doc.text(String(prod.monthlyUnits), 88, y, { align: 'right' });
    doc.text(sanitizePdfText(money(prod.monthlyRevenue)), 120, y, { align: 'right' });
    doc.text(sanitizePdfText(formatToolPercent(prod.grossMarginPct)), 150, y, { align: 'right' });
    doc.text(sanitizePdfText(money(prod.monthlyNetProfit)), 193, y, { align: 'right' });
    y += 6;
  }

  if (analytics.priceOptionComparisons.length > 0) {
    y += 5;
    if (y > 235) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('3. Price Option What-If Comparisons', 15, y);
    y += 7;

    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Option', 16, y);
    doc.text('Unit Price', 72, y, { align: 'right' });
    doc.text('Revenue', 110, y, { align: 'right' });
    doc.text('Expenses', 148, y, { align: 'right' });
    doc.text('Net Profit', 193, y, { align: 'right' });
    y += 4;
    doc.line(15, y, 195, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    for (const opt of analytics.priceOptionComparisons) {
      if (y > 272) {
        doc.addPage();
        y = 20;
      }
      doc.text(sanitizePdfText(opt.label).slice(0, 22), 16, y);
      doc.text(sanitizePdfText(money(opt.sellingPrice)), 72, y, { align: 'right' });
      doc.text(sanitizePdfText(money(opt.revenue)), 110, y, { align: 'right' });
      doc.text(sanitizePdfText(money(opt.totalExpenses)), 148, y, { align: 'right' });
      doc.text(sanitizePdfText(money(opt.netProfitAfterTax)), 193, y, { align: 'right' });
      y += 6;
    }
  }

  y += 5;
  if (y > 235) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('4. Portfolio What-If Scenario Comparisons', 15, y);
  y += 7;

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Scenario', 16, y);
  doc.text('Revenue', 105, y, { align: 'right' });
  doc.text('Net Profit', 142, y, { align: 'right' });
  doc.text('Margin %', 166, y, { align: 'right' });
  doc.text('Delta', 193, y, { align: 'right' });
  y += 4;
  doc.line(15, y, 195, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  for (const scen of analytics.scenarioComparisons) {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    doc.text(sanitizePdfText(scen.name).slice(0, 34), 16, y);
    doc.text(sanitizePdfText(money(scen.monthlyRevenue)), 105, y, { align: 'right' });
    doc.text(sanitizePdfText(money(scen.netProfitAfterTax)), 142, y, { align: 'right' });
    doc.text(sanitizePdfText(formatToolPercent(scen.netMarginPct)), 166, y, { align: 'right' });
    const deltaText = scen.isBaseline
      ? 'Baseline'
      : `${scen.profitDelta >= 0 ? '+' : ''}${money(scen.profitDelta)}`;
    doc.text(sanitizePdfText(deltaText), 193, y, { align: 'right' });
    y += 6;
  }

  const savedCalcs = workspace.savedCalculations ?? [];
  const mixedSavedCalcs = savedCalcs.filter((item) => item.currency !== reportCurrency);
  if (savedCalcs.length > 0) {
    y += 5;
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('5. Summary of Saved Project Calculations', 15, y);
    y += 6;

    if (mixedSavedCalcs.length > 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(180, 83, 9);
      y = writeWrappedLines(
        doc,
        `Note: ${mixedSavedCalcs.length} saved calculation(s) use a different currency than this project (${reportCurrency}). Values are listed separately in their original currency and are never summed together or auto-converted.`,
        16,
        y,
        176,
        4.2
      );
      y += 2;
    }

    doc.setFontSize(9);
    for (const item of savedCalcs) {
      if (y > 268) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(sanitizePdfText(`[${item.currency}] ${item.name}`).slice(0, 56), 16, y);
      doc.setTextColor(37, 99, 235);
      doc.text(sanitizePdfText(`${item.primaryMetricLabel}: ${item.primaryMetricValue}`), 193, y, {
        align: 'right',
      });
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      y = writeWrappedLines(doc, item.summary, 16, y, 176, 4.5);
      y += 1.5;
    }
  }

  y += 4;
  if (y > 274) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  writeWrappedLines(
    doc,
    'Compiled strictly from manually entered business figures and saved Numera calculations (no external bank connection).',
    15,
    y,
    180,
    4
  );

  doc.save(`numera-business-report-${Date.now()}.pdf`);
}

export function downloadBusinessWorkspaceCsv(params: {
  workspace: SmartWorkspaceData;
  analytics: WorkspaceAnalytics;
  currency: SupportedCurrency;
}): void {
  const { workspace, analytics, currency } = params;
  const activeProject =
    workspace.projects?.find((p) => p.id === workspace.activeProjectId) ?? workspace.projects?.[0];
  const reportCurrency: SupportedCurrency =
    activeProject?.currency === 'USD' || activeProject?.currency === 'NGN'
      ? activeProject.currency
      : currency;
  const lines: string[] = [];
  lines.push(
    [
      escapeCsvCell('Numera Business Report'),
      escapeCsvCell(workspace.businessName),
      escapeCsvCell(`Project: ${activeProject?.name ?? workspace.businessName}`),
      escapeCsvCell(`Period: ${analytics.reportingPeriodLabel}`),
      escapeCsvCell(`Project Currency: ${reportCurrency} (No auto FX conversion)`),
    ].join(',')
  );
  lines.push('');
  lines.push(['Section', 'Metric', 'Value'].map(escapeCsvCell).join(','));
  lines.push(['Summary', `Period Revenue (${analytics.reportingPeriodLabel})`, analytics.summary.periodRevenue.toFixed(2)].map(escapeCsvCell).join(','));
  lines.push(['Summary', `Period Expenses (${analytics.reportingPeriodLabel})`, analytics.summary.periodExpenses.toFixed(2)].map(escapeCsvCell).join(','));
  lines.push(['Summary', 'Period Gross Profit', analytics.summary.periodGrossProfit.toFixed(2)].map(escapeCsvCell).join(','));
  lines.push(['Summary', 'Period Net Profit After Tax', analytics.summary.periodNetProfitAfterTax.toFixed(2)].map(escapeCsvCell).join(','));
  lines.push(['Summary', 'Gross Margin %', analytics.summary.grossMarginPct.toFixed(2)].map(escapeCsvCell).join(','));
  lines.push(['Summary', 'Net Margin %', analytics.summary.netMarginPct.toFixed(2)].map(escapeCsvCell).join(','));
  lines.push('');
  lines.push(['Product', 'Unit Cost', 'Selling Price', 'Monthly Units', 'Revenue', 'Gross Margin %', 'Markup %', 'Net Profit'].map(escapeCsvCell).join(','));
  for (const prod of analytics.productPerformance) {
    lines.push(
      [
        prod.name,
        prod.unitCost.toFixed(2),
        prod.sellingPrice.toFixed(2),
        prod.monthlyUnits,
        prod.monthlyRevenue.toFixed(2),
        prod.grossMarginPct.toFixed(2),
        prod.markupPct.toFixed(2),
        prod.monthlyNetProfit.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  lines.push('');
  lines.push(['Price Option', 'Selling Price', 'Unit Cost', 'Expected Units', 'Revenue', 'Expenses', 'Gross Profit', 'Net Profit After Tax', 'Net Margin %'].map(escapeCsvCell).join(','));
  for (const opt of analytics.priceOptionComparisons) {
    lines.push(
      [
        opt.label,
        opt.sellingPrice.toFixed(2),
        opt.unitCost.toFixed(2),
        opt.expectedUnits,
        opt.revenue.toFixed(2),
        opt.totalExpenses.toFixed(2),
        opt.grossProfit.toFixed(2),
        opt.netProfitAfterTax.toFixed(2),
        opt.netMarginPct.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  lines.push('');
  lines.push(['Scenario', 'Monthly Revenue', 'Monthly Expenses', 'Net Profit After Tax', 'Net Margin %', 'Profit Delta'].map(escapeCsvCell).join(','));
  for (const scen of analytics.scenarioComparisons) {
    lines.push(
      [
        scen.name,
        scen.monthlyRevenue.toFixed(2),
        scen.monthlyExpenses.toFixed(2),
        scen.netProfitAfterTax.toFixed(2),
        scen.netMarginPct.toFixed(2),
        scen.profitDelta.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  if (workspace.savedCalculations && workspace.savedCalculations.length > 0) {
    const mixedSavedCalcs = workspace.savedCalculations.filter(
      (item) => item.currency !== reportCurrency
    );
    lines.push('');
    if (mixedSavedCalcs.length > 0) {
      lines.push(
        escapeCsvCell(
          `Note: ${mixedSavedCalcs.length} saved calculation(s) use a different currency than project currency ${reportCurrency}. Listed separately without FX conversion or combining totals.`
        )
      );
    }
    lines.push(
      ['Saved Calculation', 'Tool', 'Currency', 'Result Label', 'Result Value', 'Summary']
        .map(escapeCsvCell)
        .join(',')
    );
    for (const item of workspace.savedCalculations) {
      lines.push(
        [
          item.name,
          item.toolId,
          item.currency,
          item.primaryMetricLabel,
          item.primaryMetricValue,
          item.summary,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `numera-business-report-${Date.now()}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
