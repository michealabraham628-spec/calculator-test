import test from 'node:test';
import assert from 'node:assert/strict';
import { expressionUsesVariableX } from './calculator';
import {
  DEFAULT_GRAPH_VIEWPORT,
  computeNiceTicks,
  evaluateGraphPoint,
  formatTickLabel,
  normalizeGraphInput,
  panViewport,
  sampleFunctionForSvg,
  segmentsToSvgPaths,
  zoomViewport,
} from './graphing';

test('normalizes optional y= and f(x)= prefixes and detects variable x', () => {
  assert.equal(normalizeGraphInput('f(x) = sin(x) + 1'), 'sin(x) + 1');
  assert.equal(normalizeGraphInput('y = 2x^2 - 3'), '2x^2 - 3');
  assert.equal(normalizeGraphInput('ln(x)'), 'ln(x)');

  assert.equal(expressionUsesVariableX('sin(x)'), true);
  assert.equal(expressionUsesVariableX('2x^2 - 4'), true);
  assert.equal(expressionUsesVariableX('sin(30)'), false);
  assert.equal(expressionUsesVariableX('2 * pi'), false);
});

test('evaluates graph expressions with implicit multiplication and trig modes', () => {
  const linear = evaluateGraphPoint('2x + 1', 3);
  assert.equal(linear.ok, true);
  if (linear.ok) assert.equal(linear.value, 7);

  const factored = evaluateGraphPoint('(x + 1)(x - 1)', 4);
  assert.equal(factored.ok, true);
  if (factored.ok) assert.equal(factored.value, 15);

  const trigRad = evaluateGraphPoint('3sin(x)', Math.PI / 2, 'rad');
  assert.equal(trigRad.ok, true);
  if (trigRad.ok) assert.equal(trigRad.value, 3);

  const trigDeg = evaluateGraphPoint('sin(x)', 30, 'deg');
  assert.equal(trigDeg.ok, true);
  if (trigDeg.ok) assert.equal(trigDeg.value, 0.5);

  const expFn = evaluateGraphPoint('2^x', -2);
  assert.equal(expFn.ok, true);
  if (expFn.ok) assert.equal(expFn.value, 0.25);
});

test('samples SVG segments with asymptote splitting, domain gaps, and syntax handling', () => {
  const sine = sampleFunctionForSvg('sin(x)', DEFAULT_GRAPH_VIEWPORT, 460, 270, 'rad', 120);
  assert.equal(sine.ok, true);
  if (sine.ok) {
    assert.equal(sine.hasAnyValidPoint, true);
    assert.equal(sine.segments.length, 1);
    const paths = segmentsToSvgPaths(sine.segments);
    assert.equal(paths.length, 1);
    assert.match(paths[0], /^M /);
  }

  // tan(x) across [-10, 10] rad crosses multiple vertical asymptotes -> splits into multiple segments
  const tangent = sampleFunctionForSvg('tan(x)', DEFAULT_GRAPH_VIEWPORT, 460, 270, 'rad', 240);
  assert.equal(tangent.ok, true);
  if (tangent.ok) {
    assert.equal(tangent.hasAnyValidPoint, true);
    assert.ok(tangent.segments.length > 2);
  }

  // ln(x) is undefined for x <= 0
  const natLog = sampleFunctionForSvg('ln(x)', DEFAULT_GRAPH_VIEWPORT, 460, 270, 'rad', 120);
  assert.equal(natLog.ok, true);
  if (natLog.ok) {
    assert.equal(natLog.hasAnyValidPoint, true);
    assert.ok(natLog.segments[0].every((pt) => pt.x > 0));
  }

  // Incomplete typing suppresses hard errors
  const incomplete = sampleFunctionForSvg('sin(', DEFAULT_GRAPH_VIEWPORT, 460, 270, 'rad');
  assert.equal(incomplete.ok, false);
  if (!incomplete.ok) {
    assert.equal(incomplete.isIncomplete, true);
  }

  // Invalid variable reports error cleanly
  const badVar = sampleFunctionForSvg('foo(x)', DEFAULT_GRAPH_VIEWPORT, 460, 270, 'rad');
  assert.equal(badVar.ok, false);
  if (!badVar.ok) {
    assert.equal(badVar.isIncomplete, false);
    assert.match(badVar.error, /Unknown variable/);
  }
});

test('computes nice axis ticks, zoom, and pan transformations accurately', () => {
  const ticks = computeNiceTicks(-10, 10, 5);
  assert.ok(ticks.includes(0));
  assert.ok(ticks.includes(-10));
  assert.ok(ticks.includes(10));
  assert.equal(formatTickLabel(0), '0');
  assert.equal(formatTickLabel(2.5), '2.5');

  const zoomedIn = zoomViewport(DEFAULT_GRAPH_VIEWPORT, 0.5);
  assert.equal(zoomedIn.xMin, -5);
  assert.equal(zoomedIn.xMax, 5);
  assert.equal(zoomedIn.yMin, -3);
  assert.equal(zoomedIn.yMax, 3);

  const panned = panViewport(DEFAULT_GRAPH_VIEWPORT, 0.1, -0.5);
  assert.equal(panned.xMin, -8);
  assert.equal(panned.xMax, 12);
  assert.equal(panned.yMin, -12);
  assert.equal(panned.yMax, 0);
});
