export type ConversionCategory = 'length' | 'weight' | 'temperature';

export type LengthUnitId = 'mm' | 'cm' | 'm' | 'km' | 'in' | 'ft' | 'yd' | 'mi';
export type WeightUnitId = 'mg' | 'g' | 'kg' | 't' | 'oz' | 'lb' | 'st';
export type TemperatureUnitId = 'c' | 'f' | 'k';
export type UnitId = LengthUnitId | WeightUnitId | TemperatureUnitId;

export interface UnitDefinition<T extends UnitId = UnitId> {
  id: T;
  label: string;
  symbol: string;
  toBaseFactor?: number;
}

export const CONVERSION_CATEGORIES: readonly {
  id: ConversionCategory;
  label: string;
  defaultFrom: UnitId;
  defaultTo: UnitId;
}[] = [
  { id: 'length', label: 'Length', defaultFrom: 'm', defaultTo: 'ft' },
  { id: 'weight', label: 'Weight', defaultFrom: 'kg', defaultTo: 'lb' },
  { id: 'temperature', label: 'Temperature', defaultFrom: 'c', defaultTo: 'f' },
];

export const UNITS_BY_CATEGORY: Record<ConversionCategory, readonly UnitDefinition[]> = {
  length: [
    { id: 'mm', label: 'Millimeter', symbol: 'mm', toBaseFactor: 0.001 },
    { id: 'cm', label: 'Centimeter', symbol: 'cm', toBaseFactor: 0.01 },
    { id: 'm', label: 'Meter', symbol: 'm', toBaseFactor: 1 },
    { id: 'km', label: 'Kilometer', symbol: 'km', toBaseFactor: 1000 },
    { id: 'in', label: 'Inch', symbol: 'in', toBaseFactor: 0.0254 },
    { id: 'ft', label: 'Foot', symbol: 'ft', toBaseFactor: 0.3048 },
    { id: 'yd', label: 'Yard', symbol: 'yd', toBaseFactor: 0.9144 },
    { id: 'mi', label: 'Mile', symbol: 'mi', toBaseFactor: 1609.344 },
  ],
  weight: [
    { id: 'mg', label: 'Milligram', symbol: 'mg', toBaseFactor: 0.000001 },
    { id: 'g', label: 'Gram', symbol: 'g', toBaseFactor: 0.001 },
    { id: 'kg', label: 'Kilogram', symbol: 'kg', toBaseFactor: 1 },
    { id: 't', label: 'Metric ton', symbol: 't', toBaseFactor: 1000 },
    { id: 'oz', label: 'Ounce', symbol: 'oz', toBaseFactor: 0.028349523125 },
    { id: 'lb', label: 'Pound', symbol: 'lb', toBaseFactor: 0.45359237 },
    { id: 'st', label: 'Stone', symbol: 'st', toBaseFactor: 6.35029318 },
  ],
  temperature: [
    { id: 'c', label: 'Celsius', symbol: '°C' },
    { id: 'f', label: 'Fahrenheit', symbol: '°F' },
    { id: 'k', label: 'Kelvin', symbol: 'K' },
  ],
};

export function getUnitDefinition(
  category: ConversionCategory,
  unitId: UnitId
): UnitDefinition | undefined {
  return UNITS_BY_CATEGORY[category].find((unit) => unit.id === unitId);
}

export function parseConversionInput(raw: string): {
  ok: true;
  value: number;
} | {
  ok: false;
  error: string;
} {
  const trimmed = raw.trim().replace(/,/g, '');
  if (!trimmed) {
    return { ok: false, error: 'Enter a number to convert.' };
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
    return { ok: false, error: 'Enter a valid numeric value.' };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { ok: false, error: 'Number is outside supported range.' };
  }
  return { ok: true, value: Object.is(num, -0) ? 0 : num };
}

function convertTemperature(
  value: number,
  from: TemperatureUnitId,
  to: TemperatureUnitId
): number {
  if (from === to) return value;

  let celsius: number;
  if (from === 'c') {
    celsius = value;
  } else if (from === 'f') {
    celsius = ((value - 32) * 5) / 9;
  } else {
    celsius = value - 273.15;
  }

  if (to === 'c') return celsius;
  if (to === 'f') return (celsius * 9) / 5 + 32;
  return celsius + 273.15;
}

export function convertUnitValue(params: {
  category: ConversionCategory;
  value: number;
  from: UnitId;
  to: UnitId;
}): number {
  const { category, value, from, to } = params;
  if (!Number.isFinite(value)) {
    throw new Error('Conversion value must be finite.');
  }

  if (category === 'temperature') {
    const fromDef = getUnitDefinition('temperature', from);
    const toDef = getUnitDefinition('temperature', to);
    if (!fromDef || !toDef) {
      throw new Error('Unsupported temperature unit.');
    }
    const raw = convertTemperature(
      value,
      from as TemperatureUnitId,
      to as TemperatureUnitId
    );
    return Object.is(raw, -0) ? 0 : raw;
  }

  const fromDef = getUnitDefinition(category, from);
  const toDef = getUnitDefinition(category, to);
  if (!fromDef?.toBaseFactor || !toDef?.toBaseFactor) {
    throw new Error(`Unsupported unit for ${category}.`);
  }
  if (from === to) return Object.is(value, -0) ? 0 : value;

  const baseValue = value * fromDef.toBaseFactor;
  const converted = baseValue / toDef.toBaseFactor;
  return Object.is(converted, -0) ? 0 : converted;
}

export function formatConvertedValue(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const normalized = Object.is(value, -0) ? 0 : value;
  const abs = Math.abs(normalized);

  if (abs === 0) return '0';
  if (abs >= 1e12 || abs < 1e-7) {
    return normalized
      .toExponential(6)
      .replace(/(\.\d*?[1-9])0+(e)/, '$1$2')
      .replace(/\.0+(e)/, '$1');
  }

  const rounded = Number(normalized.toPrecision(10));
  const fixed = rounded.toString();
  if (!fixed.includes('e') && !fixed.includes('E')) {
    return rounded.toLocaleString('en-US', {
      maximumFractionDigits: 8,
    });
  }
  return rounded.toFixed(8).replace(/\.?0+$/, '');
}

export function formatPlainConvertedNumber(value: number): string {
  return formatConvertedValue(value).replace(/,/g, '');
}

export function getConversionSummary(params: {
  category: ConversionCategory;
  from: UnitId;
  to: UnitId;
}): string {
  const { category, from, to } = params;
  const fromDef = getUnitDefinition(category, from);
  const toDef = getUnitDefinition(category, to);
  if (!fromDef || !toDef) return '';

  if (category === 'temperature') {
    if (from === to) return `1 ${fromDef.symbol} = 1 ${toDef.symbol}`;
    if (from === 'c' && to === 'f') return '°F = (°C × 9/5) + 32';
    if (from === 'f' && to === 'c') return '°C = (°F − 32) × 5/9';
    if (from === 'c' && to === 'k') return 'K = °C + 273.15';
    if (from === 'k' && to === 'c') return '°C = K − 273.15';
    if (from === 'f' && to === 'k') return 'K = (°F − 32) × 5/9 + 273.15';
    if (from === 'k' && to === 'f') return '°F = (K − 273.15) × 9/5 + 32';
  }

  const oneUnit = convertUnitValue({ category, value: 1, from, to });
  return `1 ${fromDef.symbol} = ${formatConvertedValue(oneUnit)} ${toDef.symbol}`;
}
