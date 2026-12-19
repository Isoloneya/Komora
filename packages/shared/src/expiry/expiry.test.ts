import { describe, expect, it } from 'vitest';
import {
  findExpiredItems,
  findExpiringItems,
  formatExpiryLabel,
  getDaysUntilExpiry,
  getExpiryStatus,
  sortByExpiry,
} from './index.js';

describe('expiry rules', () => {
  const ref = new Date('2026-12-19T12:00:00Z');

  it('calculates days until expiry accurately', () => {
    expect(getDaysUntilExpiry('2026-12-19', ref)).toBe(0);
    expect(getDaysUntilExpiry('2026-12-22', ref)).toBe(3);
    expect(getDaysUntilExpiry('2026-12-17', ref)).toBe(-2);
    expect(getDaysUntilExpiry(null, ref)).toBeNull();
    expect(getDaysUntilExpiry('invalid', ref)).toBeNull();
  });

  it('classifies expiry status with 3-day threshold', () => {
    expect(getExpiryStatus('2026-12-18', ref)).toBe('expired');
    expect(getExpiryStatus('2026-12-19', ref)).toBe('expiring_soon');
    expect(getExpiryStatus('2026-12-22', ref)).toBe('expiring_soon');
    expect(getExpiryStatus('2026-12-23', ref)).toBe('fresh');
    expect(getExpiryStatus(null, ref)).toBe('none');
  });

  it('filters expiring and expired items', () => {
    const items = [
      { id: '1', name: 'Молоко', expires_on: '2026-12-18' },
      { id: '2', name: 'Йогурт', expires_on: '2026-12-21' },
      { id: '3', name: 'Гречка', expires_on: '2027-06-01' },
      { id: '4', name: 'Сіль', expires_on: null },
    ];

    expect(findExpiredItems(items, ref).map((i) => i.id)).toEqual(['1']);
    expect(findExpiringItems(items, ref).map((i) => i.id)).toEqual(['2']);
  });

  it('sorts items by expiry date with null dates at the end', () => {
    const items = [
      { name: 'Сіль', expires_on: null },
      { name: 'Гречка', expires_on: '2027-06-01' },
      { name: 'Молоко', expires_on: '2026-12-18' },
      { name: 'Йогурт', expires_on: '2026-12-21' },
    ];
    expect(sortByExpiry(items).map((i) => i.name)).toEqual([
      'Молоко',
      'Йогурт',
      'Гречка',
      'Сіль',
    ]);
  });

  it('formats Ukrainian expiry labels', () => {
    expect(formatExpiryLabel('2026-12-17', ref)).toBe('Прострочено 2 дн. тому');
    expect(formatExpiryLabel('2026-12-18', ref)).toBe('Прострочено вчора');
    expect(formatExpiryLabel('2026-12-19', ref)).toBe('Спливає сьогодні');
    expect(formatExpiryLabel('2026-12-20', ref)).toBe('Спливає завтра');
    expect(formatExpiryLabel('2026-12-22', ref)).toBe('Залишилось 3 дн.');
    expect(formatExpiryLabel('2026-12-30', ref)).toBe('До 2026-12-30');
    expect(formatExpiryLabel(null, ref)).toBe('Без строку');
  });
});
