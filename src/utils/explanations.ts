import { evaluateExpression, type AngleUnit } from './calculator.ts';

export type ExplanationLevel = 'standard' | 'detailed';

export interface CalculationExplanation {
  level: ExplanationLevel;
  summary: string;
  formulaNote?: string;
  steps?: string[];
}

function splitTopLevelTerms(expr: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (depth === 0 && (ch === '+' || ch === '-' || ch === '−') && current.trim().length > 0) {
      parts.push(current.trim());
      current = ch === '-' || ch === '−' ? '- ' : '+ ';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function describeOperations(expr: string): string[] {
  const ops: string[] = [];
  if (/[()]/.test(expr)) ops.push('grouped parentheses');
  if (/\b(sin|cos|tan)\s*\(/i.test(expr)) ops.push('trigonometric functions');
  if (/\b(log|ln)\s*\(/i.test(expr)) ops.push('logarithms');
  if (/(√|sqrt\s*\()/i.test(expr)) ops.push('square roots');
  if (/\^/.test(expr)) ops.push('exponents');
  if (/%/.test(expr)) ops.push('percentages');
  if (/[×*/÷]/.test(expr)) ops.push('multiplication/division');
  if (/[+\-−]/.test(expr)) ops.push('addition/subtraction');
  return ops;
}

const SAVED_TOOL_FORMULAS: Record<string, string> = {
  'Compound Interest Calculator': 'A = P(1 + r/n)^(nt) + PMT × [((1 + r_m)^m - 1) / r_m]',
  'Investment Return Calculator': 'FV = P(1 + r)^t + PMT × [((1 + r_m)^m - 1) / r_m], Real FV = FV / (1 + i)^t',
  'Advanced Loan Calculator': 'M = P × [i(1 + i)^n] / [(1 + i)^n - 1]',
  'Savings Goal Calculator': 'PMT = [Target - Current(1 + i)^n] × i / [(1 + i)^n - 1]',
  'Profit Margin Calculator': 'Gross Margin = (Revenue - Cost) / Revenue × 100',
  'Markup Calculator': 'Selling Price = Cost × (1 + Markup% / 100)',
  'Profit Margin & Markup Calculator': 'Margin = (Price - Cost) / Price × 100 | Markup = (Price - Cost) / Cost × 100',
  'Break-Even Calculator': 'BEP (Units) = Fixed Costs / (Selling Price - Variable Cost)',
  'Business Profit Calculator': 'Net Profit = (Revenue - COGS - Operating Expenses) × (1 - Tax Rate)',
  'Product Pricing Calculator': 'Price = Landed Cost / (1 - Target Margin % - Fee %)',
  'Profit & Loss (P&L) Calculator': 'Net Income = (Gross Sales - Returns - COGS) - Operating Expenses - Taxes',
  'Business Expenses Calculator': 'Total Monthly Spend = Fixed Costs + Variable Costs',
  'Sales Revenue Calculator': 'Net Sales = (Units × Price) × (1 - Discount%) × (1 - Refund%)',
  'Business Break-Even Calculator': 'Target Units = (Fixed Overhead + Target Profit) / (Avg Price - Avg Variable Cost)',
  'Business Discount Calculator': 'Sale Price = Original × (1 - Discount%)',
};

export function buildCalculationExplanation(params: {
  expression: string;
  resultFormatted: string;
  angleUnit?: AngleUnit;
  detailLevel: ExplanationLevel;
}): CalculationExplanation {
  const expr = params.expression.trim();
  const toolMatch = expr.match(/^([A-Za-z0-9 &()/-]+Calculator)\s*\(([^)]+)\)$/);
  if (toolMatch) {
    const toolName = toolMatch[1].trim();
    const metricName = toolMatch[2].trim();
    const summary = `Saved ${toolName} result (${metricName}): ${params.resultFormatted}.`;
    if (params.detailLevel === 'standard') {
      return {
        level: 'standard',
        summary,
      };
    }
    return {
      level: 'detailed',
      summary,
      formulaNote:
        SAVED_TOOL_FORMULAS[toolName] ??
        `Formula applied by Numera ${toolName}.`,
      steps: [
        `1. Calculator tool: ${toolName}.`,
        `2. Evaluated output metric: ${metricName}.`,
        `3. Final computed result: ${params.resultFormatted}.`,
      ],
    };
  }

  const angleUnit = params.angleUnit ?? 'deg';
  const ops = describeOperations(expr);
  const opsText =
    ops.length > 0
      ? ops.join(', ')
      : 'direct numeric evaluation';

  const summary = `Evaluated "${expr}" using ${opsText} to get ${params.resultFormatted}.`;

  if (params.detailLevel === 'standard') {
    return {
      level: 'standard',
      summary,
    };
  }

  const steps: string[] = [];
  steps.push(`1. Input expression: ${expr}`);

  const pctMatches = Array.from(expr.matchAll(/(\d+(?:\.\d+)?)\s*%/g));
  if (pctMatches.length > 0) {
    const pctDesc = pctMatches
      .slice(0, 4)
      .map((m) => `${m[1]}% = ${Number(m[1]) / 100}`)
      .join(', ');
    steps.push(`2. Convert percentage values to decimal form: ${pctDesc}.`);
  }

  const fnMatches = Array.from(
    expr.matchAll(/\b(sin|cos|tan|log|ln|sqrt)\s*\(([^()]+)\)|√\s*\(([^()]+)\)/gi)
  );
  if (fnMatches.length > 0) {
    const subResults: string[] = [];
    for (const match of fnMatches.slice(0, 4)) {
      const subExpr = match[0];
      const evaluated = evaluateExpression(subExpr, {
        allowScientific: true,
        angleUnit,
      });
      if (evaluated.ok) {
        subResults.push(`${subExpr} = ${evaluated.formatted}`);
      }
    }
    if (subResults.length > 0) {
      const angleNote = /\b(sin|cos|tan)\b/i.test(expr)
        ? ` (${angleUnit === 'deg' ? 'Degrees mode' : 'Radians mode'})`
        : '';
      steps.push(
        `${steps.length + 1}. Evaluate functions${angleNote}: ${subResults.join('; ')}.`
      );
    }
  }

  if (/\^/.test(expr)) {
    const powMatches = Array.from(
      expr.matchAll(/(-?\d+(?:\.\d+)?|\([^()]+\))\s*\^\s*(-?\d+(?:\.\d+)?)/g)
    );
    const powResults: string[] = [];
    for (const match of powMatches.slice(0, 3)) {
      const evaluated = evaluateExpression(match[0], {
        allowScientific: true,
        angleUnit,
      });
      if (evaluated.ok) {
        powResults.push(`${match[0]} = ${evaluated.formatted}`);
      }
    }
    if (powResults.length > 0) {
      steps.push(`${steps.length + 1}. Resolve powers right-to-left: ${powResults.join('; ')}.`);
    } else {
      steps.push(`${steps.length + 1}. Resolve exponentiation before multiplication/division.`);
    }
  }

  const parenMatches = Array.from(expr.matchAll(/\(([^()]+)\)/g));
  if (parenMatches.length > 0 && fnMatches.length === 0) {
    const parenResults: string[] = [];
    for (const match of parenMatches.slice(0, 3)) {
      const evaluated = evaluateExpression(match[1], {
        allowScientific: true,
        angleUnit,
      });
      if (evaluated.ok) {
        parenResults.push(`(${match[1]}) = ${evaluated.formatted}`);
      }
    }
    if (parenResults.length > 0) {
      steps.push(`${steps.length + 1}. Evaluate grouped parentheses first: ${parenResults.join('; ')}.`);
    }
  }

  const topTerms = splitTopLevelTerms(expr);
  if (topTerms.length > 1) {
    const evaluatedTerms: string[] = [];
    for (const term of topTerms.slice(0, 4)) {
      const cleanTerm = term.replace(/^\+\s*/, '');
      const evaluated = evaluateExpression(cleanTerm, {
        allowScientific: true,
        angleUnit,
      });
      if (evaluated.ok) {
        evaluatedTerms.push(`${cleanTerm} = ${evaluated.formatted}`);
      }
    }
    if (evaluatedTerms.length > 1) {
      steps.push(
        `${steps.length + 1}. Evaluate multiplication/division terms before combining: ${evaluatedTerms.join(' | ')}.`
      );
    }
  }

  steps.push(`${steps.length + 1}. Final computed result: ${params.resultFormatted}.`);

  const formulaNote =
    ops.includes('trigonometric functions') || ops.includes('logarithms') || ops.includes('exponents')
      ? `Standard PEMDAS/BODMAS precedence applied (${angleUnit === 'deg' ? 'angles in degrees' : 'angles in radians'}).`
      : 'Standard PEMDAS/BODMAS order of operations (Parentheses, Multiplication/Division, Addition/Subtraction).';

  return {
    level: 'detailed',
    summary,
    formulaNote,
    steps,
  };
}
