import { describe, expect, it } from 'vitest';
import {
  addQuantities,
  canConvertUnits,
  convertUnit,
  formatQuantity,
  isBelowMinQuantity,
  isValidUnit,
  normalizeQuantity,
} from './index.js';

describe('units rules', () => {
  it('validates allowed units', () => {
    expect(isValidUnit('шт')).toBe(true);
    expect(isValidUnit('кг')).toBe(true);
    expect(isValidUnit('г')).toBe(true);
    expect(isValidUnit('л')).toBe(true);
    expect(isValidUnit('мл')).toBe(true);
    expect(isValidUnit('пачка')).toBe(true);
    expect(isValidUnit('тонна')).toBe(false);
  });

  it('normalizes quantities up to 3 decimals and clamps negatives to 0', () => {
    expect(normalizeQuantity(1.23456)).toBe(1.235);
    expect(normalizeQuantity(-5)).toBe(0);
    expect(normalizeQuantity(Number.NaN)).toBe(0);
  });

  it('formats quantities cleanly without trailing zeros', () => {
    expect(formatQuantity(2, 'шт')).toBe('2 шт');
    expect(formatQuantity(1.5, 'л')).toBe('1.5 л');
    expect(formatQuantity(0.125, 'кг')).toBe('0.125 кг');
    expect(formatQuantity(2.1, 'пачка')).toBe('2.1 пачка');
  });

  it('checks unit convertibility and converts compatible units', () => {
    expect(canConvertUnits('г', 'кг')).toBe(true);
    expect(canConvertUnits('мл', 'л')).toBe(true);
    expect(canConvertUnits('кг', 'л')).toBe(false);
    expect(canConvertUnits('шт', 'пачка')).toBe(false);

    expect(convertUnit(500, 'г', 'кг')).toBe(0.5);
    expect(convertUnit(1.25, 'л', 'мл')).toBe(1250);
    expect(() => convertUnit(1, 'кг', 'л')).toThrow();
  });

  it('adds compatible quantities and returns null for incompatible ones', () => {
    expect(addQuantities({ quantity: 1, unit: 'кг' }, { quantity: 250, unit: 'г' })).toEqual({
      quantity: 1.25,
      unit: 'кг',
    });
    expect(addQuantities({ quantity: 1, unit: 'шт' }, { quantity: 200, unit: 'мл' })).toBeNull();
  });

  it('detects when stock drops to or below min_quantity', () => {
    expect(isBelowMinQuantity(1, 1)).toBe(true);
    expect(isBelowMinQuantity(0.5, 1)).toBe(true);
    expect(isBelowMinQuantity(2, 1)).toBe(false);
    expect(isBelowMinQuantity(0, 0)).toBe(false);
  });
});
