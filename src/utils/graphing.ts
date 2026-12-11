import {
  cleanPrecision,
  evaluateExpression,
  type AngleUnit,
  type EvalResult,
} from './calculator';

export interface GraphViewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface GraphPoint {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

export type GraphSampleResult =
  | {
      ok: true;
      segments: GraphPoint[][];
      hasAnyValidPoint: boolean;
    }
  | {
      ok: false;
      error: string;
      isIncomplete: boolean;
    };

export const DEFAULT_GRAPH_VIEWPORT: GraphViewport = {
  xMin: -10,
  xMax: 10,
  yMin: -6,
  yMax: 6,
};

export const TRIG_DEG_VIEWPORT: GraphViewport = {
  xMin: -360,
  xMax: 360,
  yMin: -2.5,
  yMax: 2.5,
};

export const GRAPH_PRESETS: Array<{ label: string; expression: string }> = [
  { label: 'sin(x)', expression: 'sin(x)' },
  { label: 'cos(x)', expression: 'cos(x)' },
  { label: 'x² - 2', expression: 'x^2 - 2' },
  { label: 'ln(x)', expression: 'ln(x)' },
  { label: '2^x', expression: '2^x' },
];

export function normalizeGraphInput(rawInput: string): string {
  return rawInput
    .trim()
    .replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '')
    .trim();
}

export function evaluateGraphPoint(
  rawInput: string,
  x: number,
  angleUnit: AngleUnit = 'rad'
): EvalResult {
  const expr = normalizeGraphInput(rawInput);
  if (!expr) {
    return { ok: false, error: 'Enter a function of x' };
  }
  return evaluateExpression(expr, {
    allowScientific: true,
    angleUnit,
    variables: { x },
    allowImplicitMultiplication: true,
  });
}

const DOMAIN_ERRORS = new Set([
  'Division by zero',
  'Tangent is undefined at this angle',
  'Logarithm requires a positive number',
  'Natural log requires a positive number',
  'Square root requires a non-negative number',
  'Result out of range',
]);

export function sampleFunctionForSvg(
  rawInput: string,
  viewport: GraphViewport,
  width: number,
  height: number,
  angleUnit: AngleUnit = 'rad',
  steps = 260
): GraphSampleResult {
  const expr = normalizeGraphInput(rawInput);
  if (!expr) {
    return { ok: false, error: 'Enter a function of x', isIncomplete: true };
  }

  // Avoid flashing syntax error while user is mid-expression (e.g., "sin(" or "x +")
  if (/[+\-*/^(]$/.test(expr)) {
    return { ok: false, error: 'Incomplete expression', isIncomplete: true };
  }

  // Probe syntax before sweeping across domain
  const probe = evaluateGraphPoint(expr, 1, angleUnit);
  if (!probe.ok && !DOMAIN_ERRORS.has(probe.error)) {
    const isIncomplete =
      probe.error === 'Missing closing parenthesis' ||
      probe.error === 'Incomplete expression';
    return { ok: false, error: probe.error, isIncomplete };
  }

  const xSpan = viewport.xMax - viewport.xMin;
  const ySpan = viewport.yMax - viewport.yMin;
  if (xSpan <= 0 || ySpan <= 0 || width <= 0 || height <= 0) {
    return { ok: false, error: 'Invalid viewport', isIncomplete: false };
  }

  const segments: GraphPoint[][] = [];
  let currentSegment: GraphPoint[] = [];
  let hasAnyValidPoint = false;
  let prevPoint: GraphPoint | null = null;

  const clampSy = (sy: number): number => {
    const minSy = -height * 2;
    const maxSy = height * 3;
    return Math.max(minSy, Math.min(maxSy, sy));
  };

  for (let i = 0; i <= steps; i++) {
    const x = viewport.xMin + (i / steps) * xSpan;
    const res = evaluateGraphPoint(expr, x, angleUnit);
    if (!res.ok || !Number.isFinite(res.value)) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
        currentSegment = [];
      }
      prevPoint = null;
      continue;
    }

    const y = res.value;
    const sx = ((x - viewport.xMin) / xSpan) * width;
    const rawSy = height - ((y - viewport.yMin) / ySpan) * height;
    const point: GraphPoint = { x, y, sx, sy: clampSy(rawSy) };
    hasAnyValidPoint = true;

    if (prevPoint) {
      const dy = Math.abs(y - prevPoint.y);
      const crossedExtreme =
        (prevPoint.y > viewport.yMax && y < viewport.yMin) ||
        (prevPoint.y < viewport.yMin && y > viewport.yMax);
      if (dy > ySpan * 3.5 || (crossedExtreme && dy > ySpan * 1.5)) {
        if (currentSegment.length > 0) {
          segments.push(currentSegment);
          currentSegment = [];
        }
      }
    }

    currentSegment.push(point);
    prevPoint = point;
  }

  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  return {
    ok: true,
    segments,
    hasAnyValidPoint,
  };
}

export function segmentsToSvgPaths(segments: GraphPoint[][]): string[] {
  const paths: string[] = [];
  for (const seg of segments) {
    if (seg.length === 0) continue;
    if (seg.length === 1) {
      const p = seg[0];
      paths.push(`M ${p.sx.toFixed(2)} ${p.sy.toFixed(2)} l 0.5 0`);
      continue;
    }
    const commands = seg.map(
      (p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.sx.toFixed(2)} ${p.sy.toFixed(2)}`
    );
    paths.push(commands.join(' '));
  }
  return paths;
}

export function computeNiceTicks(min: number, max: number, targetCount = 6): number[] {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return [];

  const roughStep = span / Math.max(2, targetCount);
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;

  let stepMultiplier = 1;
  if (normalized >= 5) stepMultiplier = 5;
  else if (normalized >= 2) stepMultiplier = 2;

  const step = stepMultiplier * magnitude;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];

  for (let val = start; val <= max + step * 1e-9; val += step) {
    const cleaned = cleanPrecision(val);
    ticks.push(Math.abs(cleaned) < step * 1e-6 ? 0 : cleaned);
    if (ticks.length > 40) break;
  }
  return ticks;
}

export function formatTickLabel(value: number): string {
  if (Math.abs(value) < 1e-12) return '0';
  const cleaned = cleanPrecision(value);
  if (Math.abs(cleaned) >= 10000 || (Math.abs(cleaned) > 0 && Math.abs(cleaned) < 0.001)) {
    return cleaned.toExponential(1).replace(/\.0e/, 'e');
  }
  return Number(cleaned.toFixed(4)).toString();
}

export function zoomViewport(viewport: GraphViewport, factor: number): GraphViewport {
  const xCenter = (viewport.xMin + viewport.xMax) / 2;
  const yCenter = (viewport.yMin + viewport.yMax) / 2;
  const nextXHalf = ((viewport.xMax - viewport.xMin) / 2) * factor;
  const nextYHalf = ((viewport.yMax - viewport.yMin) / 2) * factor;

  const minHalf = 0.05;
  const maxHalf = 5000;
  const clampedXHalf = Math.max(minHalf, Math.min(maxHalf, nextXHalf));
  const clampedYHalf = Math.max(minHalf, Math.min(maxHalf, nextYHalf));

  return {
    xMin: cleanPrecision(xCenter - clampedXHalf),
    xMax: cleanPrecision(xCenter + clampedXHalf),
    yMin: cleanPrecision(yCenter - clampedYHalf),
    yMax: cleanPrecision(yCenter + clampedYHalf),
  };
}

export function panViewport(
  viewport: GraphViewport,
  dxFraction: number,
  dyFraction: number
): GraphViewport {
  const xSpan = viewport.xMax - viewport.xMin;
  const ySpan = viewport.yMax - viewport.yMin;
  const dx = dxFraction * xSpan;
  const dy = dyFraction * ySpan;
  return {
    xMin: cleanPrecision(viewport.xMin + dx),
    xMax: cleanPrecision(viewport.xMax + dx),
    yMin: cleanPrecision(viewport.yMin + dy),
    yMax: cleanPrecision(viewport.yMax + dy),
  };
}
