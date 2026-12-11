import { useId, useMemo, useRef, useState, type PointerEvent } from 'react';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { AngleUnit } from '../utils/calculator';
import {
  DEFAULT_GRAPH_VIEWPORT,
  GRAPH_PRESETS,
  TRIG_DEG_VIEWPORT,
  computeNiceTicks,
  evaluateGraphPoint,
  formatTickLabel,
  normalizeGraphInput,
  panViewport,
  sampleFunctionForSvg,
  segmentsToSvgPaths,
  zoomViewport,
  type GraphViewport,
} from '../utils/graphing';

interface GraphPanelProps {
  expression: string;
  onExpressionChange: (value: string) => void;
  angleUnit: AngleUnit;
  onAngleUnitChange: (unit: AngleUnit) => void;
  syncedFromCalculator?: boolean;
  onClose?: () => void;
}

const SVG_WIDTH = 460;
const SVG_HEIGHT = 270;

export function GraphPanel({
  expression,
  onExpressionChange,
  angleUnit,
  onAngleUnitChange,
  syncedFromCalculator = false,
  onClose,
}: GraphPanelProps) {
  const clipId = useId();
  const [viewport, setViewport] = useState<GraphViewport>(DEFAULT_GRAPH_VIEWPORT);
  const [hoverPoint, setHoverPoint] = useState<{
    x: number;
    y: number | null;
    sx: number;
    sy: number | null;
  } | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startViewport: GraphViewport;
    moved: boolean;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const normalizedExpr = normalizeGraphInput(expression);

  const sampleResult = useMemo(
    () =>
      sampleFunctionForSvg(
        expression,
        viewport,
        SVG_WIDTH,
        SVG_HEIGHT,
        angleUnit,
        280
      ),
    [expression, viewport, angleUnit]
  );

  const svgPaths = useMemo(
    () => (sampleResult.ok ? segmentsToSvgPaths(sampleResult.segments) : []),
    [sampleResult]
  );

  const xTicks = useMemo(
    () => computeNiceTicks(viewport.xMin, viewport.xMax, 7),
    [viewport.xMin, viewport.xMax]
  );
  const yTicks = useMemo(
    () => computeNiceTicks(viewport.yMin, viewport.yMax, 5),
    [viewport.yMin, viewport.yMax]
  );

  const xSpan = viewport.xMax - viewport.xMin;
  const ySpan = viewport.yMax - viewport.yMin;

  const toSvgX = (x: number) => ((x - viewport.xMin) / xSpan) * SVG_WIDTH;
  const toSvgY = (y: number) => SVG_HEIGHT - ((y - viewport.yMin) / ySpan) * SVG_HEIGHT;

  const zeroX = toSvgX(0);
  const zeroY = toSvgY(0);
  const clampedAxisY = Math.max(12, Math.min(SVG_HEIGHT - 12, zeroY));
  const clampedAxisX = Math.max(24, Math.min(SVG_WIDTH - 12, zeroX));

  const updateTraceFromClient = (
    svgEl: SVGSVGElement,
    clientX: number
  ) => {
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const sx = relX * SVG_WIDTH;
    const x = viewport.xMin + relX * xSpan;
    const evalRes = evaluateGraphPoint(expression, x, angleUnit);
    if (evalRes.ok && Number.isFinite(evalRes.value)) {
      const sy = toSvgY(evalRes.value);
      setHoverPoint({
        x,
        y: evalRes.value,
        sx,
        sy: sy >= -20 && sy <= SVG_HEIGHT + 20 ? sy : null,
      });
    } else {
      setHoverPoint({ x, y: null, sx, sy: null });
    }
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startViewport: viewport,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    const rect = e.currentTarget.getBoundingClientRect();
    if (drag && drag.pointerId === e.pointerId && rect.width > 0 && rect.height > 0) {
      const dxPx = e.clientX - drag.startClientX;
      const dyPx = e.clientY - drag.startClientY;
      if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) {
        drag.moved = true;
      }
      if (drag.moved) {
        const dxFraction = -dxPx / rect.width;
        const dyFraction = dyPx / rect.height;
        setViewport(panViewport(drag.startViewport, dxFraction, dyFraction));
        setHoverPoint(null);
        return;
      }
    }
    updateTraceFromClient(e.currentTarget, e.clientX);
  };

  const handlePointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      if (!drag.moved) {
        updateTraceFromClient(e.currentTarget, e.clientX);
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      dragStateRef.current = null;
      setIsDragging(false);
    }
  };

  const handleResetView = (targetUnit: AngleUnit = angleUnit) => {
    const usesTrig = /\b(sin|cos|tan)\b/i.test(normalizedExpr);
    if (targetUnit === 'deg' && usesTrig) {
      setViewport(TRIG_DEG_VIEWPORT);
    } else {
      setViewport(DEFAULT_GRAPH_VIEWPORT);
    }
    setHoverPoint(null);
  };

  const handleToggleAngleUnit = () => {
    const nextUnit: AngleUnit = angleUnit === 'deg' ? 'rad' : 'deg';
    onAngleUnitChange(nextUnit);
    const usesTrig = /\b(sin|cos|tan)\b/i.test(normalizedExpr);
    if (usesTrig) {
      setViewport(nextUnit === 'deg' ? TRIG_DEG_VIEWPORT : DEFAULT_GRAPH_VIEWPORT);
      setHoverPoint(null);
    }
  };

  const handlePresetClick = (presetExpr: string) => {
    onExpressionChange(presetExpr);
    if (angleUnit === 'deg' && /\b(sin|cos|tan)\b/i.test(presetExpr)) {
      setViewport(TRIG_DEG_VIEWPORT);
    } else if (
      viewport.xMin === TRIG_DEG_VIEWPORT.xMin &&
      viewport.xMax === TRIG_DEG_VIEWPORT.xMax
    ) {
      setViewport(DEFAULT_GRAPH_VIEWPORT);
    }
    setHoverPoint(null);
  };

  return (
    <section
      aria-label="Live expression graph"
      data-testid="graph-panel"
      className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Function Graph
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
            {angleUnit.toUpperCase()} · x ∈ [{formatTickLabel(viewport.xMin)},{' '}
            {formatTickLabel(viewport.xMax)}]
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleAngleUnit}
            aria-label={`Graph angle unit ${angleUnit === 'deg' ? 'Degrees' : 'Radians'}`}
            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {angleUnit === 'deg' ? 'DEG' : 'RAD'}
          </button>
          <button
            type="button"
            onClick={() => setViewport((prev) => zoomViewport(prev, 1.4))}
            aria-label="Zoom out graph"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewport((prev) => zoomViewport(prev, 0.7))}
            aria-label="Zoom in graph"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleResetView()}
            aria-label="Reset graph view"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Hide function graph"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 focus-within:border-blue-600 dark:focus-within:border-blue-500">
          <span
            aria-hidden="true"
            className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0 select-none"
          >
            f(x) =
          </span>
          <label htmlFor="graph-expression-input" className="sr-only">
            Function expression f of x
          </label>
          <input
            id="graph-expression-input"
            type="text"
            value={expression}
            onChange={(e) => onExpressionChange(e.target.value)}
            placeholder="sin(x), x^2 - 2, ln(x)"
            autoComplete="off"
            spellCheck={false}
            className="w-full min-w-0 bg-transparent font-mono text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none"
          />
          {expression && (
            <button
              type="button"
              onClick={() => {
                onExpressionChange('');
                setHoverPoint(null);
              }}
              aria-label="Clear graph expression"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sample functions">
            {GRAPH_PRESETS.map((preset) => {
              const isActive = normalizedExpr === preset.expression;
              return (
                <button
                  key={preset.expression}
                  type="button"
                  onClick={() => handlePresetClick(preset.expression)}
                  className={`px-2 py-1 rounded-md border font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          {syncedFromCalculator && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Synced from calculator
            </span>
          )}
        </div>
      </div>

      <div className="relative rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 overflow-hidden">
        <svg
          data-testid="graph-canvas"
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          role="img"
          aria-label={
            normalizedExpr
              ? `Plot of f(x) = ${normalizedExpr}`
              : 'Empty function graph'
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (!isDragging) setHoverPoint(null);
          }}
          className={`block w-full h-[190px] sm:h-[205px] touch-none select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-crosshair'
          }`}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width={SVG_WIDTH} height={SVG_HEIGHT} />
            </clipPath>
          </defs>

          {/* Vertical Gridlines */}
          {xTicks.map((tick) => {
            const sx = toSvgX(tick);
            if (sx < 0 || sx > SVG_WIDTH) return null;
            const isZero = Math.abs(tick) < 1e-9;
            return (
              <line
                key={`xg-${tick}`}
                x1={sx}
                y1={0}
                x2={sx}
                y2={SVG_HEIGHT}
                className={
                  isZero
                    ? 'stroke-slate-400 dark:stroke-slate-600'
                    : 'stroke-slate-200/90 dark:stroke-slate-800/90'
                }
                strokeWidth={isZero ? 1.25 : 1}
              />
            );
          })}

          {/* Horizontal Gridlines */}
          {yTicks.map((tick) => {
            const sy = toSvgY(tick);
            if (sy < 0 || sy > SVG_HEIGHT) return null;
            const isZero = Math.abs(tick) < 1e-9;
            return (
              <line
                key={`yg-${tick}`}
                x1={0}
                y1={sy}
                x2={SVG_WIDTH}
                y2={sy}
                className={
                  isZero
                    ? 'stroke-slate-400 dark:stroke-slate-600'
                    : 'stroke-slate-200/90 dark:stroke-slate-800/90'
                }
                strokeWidth={isZero ? 1.25 : 1}
              />
            );
          })}

          {/* X Axis Tick Labels */}
          {xTicks.map((tick) => {
            const sx = toSvgX(tick);
            if (sx < 18 || sx > SVG_WIDTH - 18 || Math.abs(tick) < 1e-9) return null;
            const labelY = clampedAxisY + 12 > SVG_HEIGHT - 4 ? clampedAxisY - 5 : clampedAxisY + 12;
            return (
              <text
                key={`xl-${tick}`}
                x={sx}
                y={labelY}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
              >
                {formatTickLabel(tick)}
              </text>
            );
          })}

          {/* Y Axis Tick Labels */}
          {yTicks.map((tick) => {
            const sy = toSvgY(tick);
            if (sy < 12 || sy > SVG_HEIGHT - 12 || Math.abs(tick) < 1e-9) return null;
            const alignRight = clampedAxisX - 6 < 20;
            return (
              <text
                key={`yl-${tick}`}
                x={alignRight ? clampedAxisX + 6 : clampedAxisX - 6}
                y={sy + 3}
                textAnchor={alignRight ? 'start' : 'end'}
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
              >
                {formatTickLabel(tick)}
              </text>
            );
          })}

          {/* Plotted Function Curve */}
          <g clipPath={`url(#${clipId})`}>
            {svgPaths.map((d, idx) => (
              <path
                key={idx}
                d={d}
                data-testid="graph-curve"
                fill="none"
                className="stroke-blue-600 dark:stroke-blue-400"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Interactive Crosshair & Point Marker */}
          {hoverPoint && (
            <g>
              <line
                x1={hoverPoint.sx}
                y1={0}
                x2={hoverPoint.sx}
                y2={SVG_HEIGHT}
                className="stroke-slate-400/70 dark:stroke-slate-500/70"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              {hoverPoint.sy !== null && (
                <>
                  <line
                    x1={0}
                    y1={hoverPoint.sy}
                    x2={SVG_WIDTH}
                    y2={hoverPoint.sy}
                    className="stroke-slate-400/70 dark:stroke-slate-500/70"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={hoverPoint.sx}
                    cy={hoverPoint.sy}
                    r={4}
                    className="fill-blue-600 dark:fill-blue-400 stroke-white dark:stroke-slate-950"
                    strokeWidth={1.75}
                  />
                </>
              )}
            </g>
          )}
        </svg>

        {!normalizedExpr && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter an expression of <span className="font-mono font-semibold">x</span> above to plot live
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 min-h-[20px] text-xs">
        {!sampleResult.ok && !sampleResult.isIncomplete ? (
          <span role="status" className="font-mono text-rose-600 dark:text-rose-400 truncate">
            {sampleResult.error}
          </span>
        ) : sampleResult.ok && !sampleResult.hasAnyValidPoint ? (
          <span className="text-amber-700 dark:text-amber-300 truncate">
            No real values in current x range — drag or zoom out
          </span>
        ) : hoverPoint ? (
          <span
            data-testid="graph-readout"
            className="font-mono tabular-nums text-slate-700 dark:text-slate-200 truncate"
          >
            x = {hoverPoint.x.toFixed(2)} · f(x) ={' '}
            {hoverPoint.y !== null ? Number(hoverPoint.y.toFixed(4)).toString() : 'undefined'}
          </span>
        ) : (
          <span
            data-testid="graph-readout"
            className="text-slate-500 dark:text-slate-400 truncate"
          >
            Drag to pan · Hover curve to trace values
          </span>
        )}
      </div>
    </section>
  );
}
