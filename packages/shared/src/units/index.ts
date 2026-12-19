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

/**
 * Округлює кількість до 3 знаків після коми
 */
export function normalizeQuantity(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 1000) / 1000;
}

/**
 * Форматує кількість і одиницю виміру для відображення (без зайвих нулів)
 */
export function formatQuantity(quantity: number, unit: Unit): string {
  const normalized = normalizeQuantity(quantity);
  const formatted = Number.isInteger(normalized)
    ? String(normalized)
    : normalized.toFixed(3).replace(/\.?0+$/, '');
  return `${formatted} ${unit}`;
}

/**
 * Перевіряє, чи можна конвертувати між двома одиницями (наприклад, г <-> кг, мл <-> л)
 */
export function canConvertUnits(from: Unit, to: Unit): boolean {
  return UNIT_GROUPS[from].group === UNIT_GROUPS[to].group;
}

/**
 * Конвертує кількість між сумісними одиницями виміру
 */
export function convertUnit(quantity: number, from: Unit, to: Unit): number {
  if (!canConvertUnits(from, to)) {
    throw new Error(`Неможливо конвертувати "${from}" у "${to}"`);
  }
  const base = quantity * UNIT_GROUPS[from].factor;
  return normalizeQuantity(base / UNIT_GROUPS[to].factor);
}

/**
 * Додає дві кількості, конвертуючи другу до одиниці першої (якщо сумісні)
 */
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

/**
 * Перевіряє, чи впав запас до мінімального порогу для автопоповнення (AC-01)
 */
export function isBelowMinQuantity(quantity: number, minQuantity: number): boolean {
  if (minQuantity <= 0) return false;
  return normalizeQuantity(quantity) <= normalizeQuantity(minQuantity);
}
