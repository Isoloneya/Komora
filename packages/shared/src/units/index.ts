import { UNITS, type Unit } from '../schemas/index.js';

const UNIT_GROUPS: Record<Unit, { group: 'count' | 'mass' | 'volume' | 'pack'; factor: number }> = {
  шт: { group: 'count', factor: 1 },
  г: { group: 'mass', factor: 1 },
  кг: { group: 'mass', factor: 1000 },
  мл: { group: 'volume', factor: 1 },
  л: { group: 'volume', factor: 1000 },
  пачка: { group: 'pack', factor: 1 },
};

export function isValidUnit(value: string): value is Unit {
  return (UNITS as readonly string[]).includes(value);
}

export function normalizeQuantity(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 1000) / 1000;
}

export function formatQuantity(quantity: number, unit: Unit): string {
  const normalized = normalizeQuantity(quantity);
  const formatted = Number.isInteger(normalized)
    ? String(normalized)
    : normalized.toFixed(3).replace(/\.?0+$/, '');
  return `${formatted} ${unit}`;
}

export function canConvertUnits(from: Unit, to: Unit): boolean {
  return UNIT_GROUPS[from].group === UNIT_GROUPS[to].group;
}

export function convertUnit(quantity: number, from: Unit, to: Unit): number {
  if (!canConvertUnits(from, to)) {
    throw new Error(`Неможливо конвертувати "${from}" у "${to}"`);
  }
  const base = quantity * UNIT_GROUPS[from].factor;
  return normalizeQuantity(base / UNIT_GROUPS[to].factor);
}

export function addQuantities(
  a: { quantity: number; unit: Unit },
  b: { quantity: number; unit: Unit }
): { quantity: number; unit: Unit } | null {
  if (!canConvertUnits(b.unit, a.unit)) {
    return null;
  }
  const convertedB = convertUnit(b.quantity, b.unit, a.unit);
  return {
    quantity: normalizeQuantity(a.quantity + convertedB),
    unit: a.unit,
  };
}

export function isBelowMinQuantity(quantity: number, minQuantity: number): boolean {
  if (minQuantity <= 0) return false;
  return normalizeQuantity(quantity) <= normalizeQuantity(minQuantity);
}
