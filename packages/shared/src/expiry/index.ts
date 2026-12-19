import type { PantryItem } from '../schemas/index.js';

export type ExpiryStatus = 'expired' | 'expiring_soon' | 'fresh' | 'none';

export const DEFAULT_EXPIRING_SOON_DAYS = 3;

function toUtcDateOnly(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function parseIsoDate(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function getDaysUntilExpiry(
  expiresOn: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!expiresOn) return null;
  const target = parseIsoDate(expiresOn);
  if (!target) return null;
  const today = toUtcDateOnly(referenceDate);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (24 * 60 * 60 * 1000));
}

export function getExpiryStatus(
  expiresOn: string | null | undefined,
  referenceDate: Date = new Date(),
  thresholdDays: number = DEFAULT_EXPIRING_SOON_DAYS
): ExpiryStatus {
  const days = getDaysUntilExpiry(expiresOn, referenceDate);
  if (days === null) return 'none';
  if (days < 0) return 'expired';
  if (days <= thresholdDays) return 'expiring_soon';
  return 'fresh';
}

export function findExpiringItems<T extends Pick<PantryItem, 'expires_on'>>(
  items: readonly T[],
  referenceDate: Date = new Date(),
  thresholdDays: number = DEFAULT_EXPIRING_SOON_DAYS
): T[] {
  return items.filter(
    (item) => getExpiryStatus(item.expires_on, referenceDate, thresholdDays) === 'expiring_soon'
  );
}

export function findExpiredItems<T extends Pick<PantryItem, 'expires_on'>>(
  items: readonly T[],
  referenceDate: Date = new Date()
): T[] {
  return items.filter((item) => getExpiryStatus(item.expires_on, referenceDate) === 'expired');
}

export function sortByExpiry<T extends Pick<PantryItem, 'expires_on' | 'name'>>(
  items: readonly T[]
): T[] {
  return [...items].sort((a, b) => {
    if (!a.expires_on && !b.expires_on) return a.name.localeCompare(b.name, 'uk');
    if (!a.expires_on) return 1;
    if (!b.expires_on) return -1;
    const cmp = a.expires_on.localeCompare(b.expires_on);
    return cmp !== 0 ? cmp : a.name.localeCompare(b.name, 'uk');
  });
}

export function formatExpiryLabel(
  expiresOn: string | null | undefined,
  referenceDate: Date = new Date()
): string {
  const days = getDaysUntilExpiry(expiresOn, referenceDate);
  if (days === null) return 'Без строку';
  if (days < -1) return `Прострочено ${Math.abs(days)} дн. тому`;
  if (days === -1) return 'Прострочено вчора';
  if (days === 0) return 'Спливає сьогодні';
  if (days === 1) return 'Спливає завтра';
  if (days <= 3) return `Залишилось ${days} дн.`;
  return `До ${expiresOn}`;
}
