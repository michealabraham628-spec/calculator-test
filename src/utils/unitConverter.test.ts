import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertUnitValue,
  formatConvertedValue,
  formatPlainConvertedNumber,
  getConversionSummary,
  parseConversionInput,
} from './unitConverter.ts';

test('converts length units accurately across metric and imperial', () => {
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'length', value: 1, from: 'm', to: 'cm' })
    ),
    '100'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'length', value: 1, from: 'in', to: 'cm' })
    ),
    '2.54'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'length', value: 1, from: 'mi', to: 'km' })
    ),
    '1.609344'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'length', value: 12, from: 'in', to: 'ft' })
    ),
    '1'
  );
});

test('converts weight units accurately across metric and imperial', () => {
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'weight', value: 1, from: 'kg', to: 'g' })
    ),
    '1000'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'weight', value: 1, from: 'lb', to: 'oz' })
    ),
    '16'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'weight', value: 100, from: 'kg', to: 'lb' })
    ),
    '220.4622622'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'weight', value: 14, from: 'lb', to: 'st' })
    ),
    '1'
  );
});

test('converts temperature units accurately including negative values and Kelvin', () => {
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'temperature', value: 0, from: 'c', to: 'f' })
    ),
    '32'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'temperature', value: 100, from: 'c', to: 'f' })
    ),
    '212'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'temperature', value: -40, from: 'c', to: 'f' })
    ),
    '-40'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'temperature', value: 0, from: 'c', to: 'k' })
    ),
    '273.15'
  );
  assert.equal(
    formatPlainConvertedNumber(
      convertUnitValue({ category: 'temperature', value: 300, from: 'k', to: 'f' })
    ),
    '80.33'
  );
});

test('parses numeric conversion inputs and formats formulas cleanly', () => {
  assert.deepEqual(parseConversionInput(' -12.5 '), { ok: true, value: -12.5 });
  assert.deepEqual(parseConversionInput('1,250.5'), { ok: true, value: 1250.5 });
  assert.equal(parseConversionInput('').ok, false);
  assert.equal(parseConversionInput('abc').ok, false);

  assert.equal(formatConvertedValue(-0), '0');
  assert.equal(
    getConversionSummary({ category: 'temperature', from: 'c', to: 'f' }),
    '°F = (°C × 9/5) + 32'
  );
  assert.equal(
    getConversionSummary({ category: 'length', from: 'm', to: 'cm' }),
    '1 m = 100 cm'
  );
});
