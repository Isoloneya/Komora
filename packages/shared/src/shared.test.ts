import { describe, expect, it } from 'vitest';
import {
  barcodeSchema,
  expiresOnSchema,
  listItemSchema,
  pantryItemSchema,
  quickAddListItemSchema,
} from './schemas/index.js';
import { BarcodeRateLimiter, lookupBarcodeOpenFoodFacts } from './barcode.js';
import { OfflineMutationQueue, type QueueStorage } from './offlineQueue.js';
import { mapSupabaseError } from './errors.js';

describe('schemas validation (AC-05)', () => {
  it('validates list item name length, quantity precision, and unit', () => {
    expect(
      listItemSchema.safeParse({
        name: 'Молоко',
        quantity: 1.5,
        unit: 'л',
        category: 'Молочне',
      }).success
    ).toBe(true);

    expect(
      listItemSchema.safeParse({
        name: '',
        quantity: 1,
        unit: 'шт',
        category: 'Інше',
      }).success
    ).toBe(false);

    expect(
      listItemSchema.safeParse({
        name: 'A'.repeat(81),
        quantity: 1,
        unit: 'шт',
        category: 'Інше',
      }).success
    ).toBe(false);

    expect(
      listItemSchema.safeParse({
        name: 'Цукор',
        quantity: 0.1234,
        unit: 'кг',
        category: 'Бакалія',
      }).success
    ).toBe(false);
  });

  it('supports quick add with only name', () => {
    const parsed = quickAddListItemSchema.parse({ name: 'Хліб' });
    expect(parsed).toEqual({
      name: 'Хліб',
      quantity: 1,
      unit: 'шт',
      category: 'Інше',
    });
  });

  it('validates expiry date >= 2000-01-01 and barcode 8 or 13 digits', () => {
    expect(expiresOnSchema.safeParse('1999-12-31').success).toBe(false);
    expect(expiresOnSchema.safeParse('2026-12-31').success).toBe(true);
    expect(expiresOnSchema.parse('')).toBeNull();

    expect(barcodeSchema.safeParse('12345678').success).toBe(true);
    expect(barcodeSchema.safeParse('4820024700016').success).toBe(true);
    expect(barcodeSchema.safeParse('12345').success).toBe(false);
    expect(barcodeSchema.safeParse('482002470001a').success).toBe(false);

    expect(
      pantryItemSchema.safeParse({
        name: 'Кефір',
        quantity: 2,
        unit: 'шт',
        expires_on: '2026-12-25',
        min_quantity: 1,
        barcode: '4820024700016',
      }).success
    ).toBe(true);
  });
});

describe('barcode lookup & rate limiting (AC-06, AC-11, AC-13)', () => {
  it('enforces client-side rate limiting and returns product name', async () => {
    const limiter = new BarcodeRateLimiter({ minIntervalMs: 1000, maxRequestsPerMinute: 2 });
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          status: 1,
          product: { product_name_uk: 'Молоко Селянське 2.5%', brands: 'Люстдорф' },
        }),
        { status: 200 }
      );

    const first = await lookupBarcodeOpenFoodFacts('4820024700016', {
      fetchImpl: mockFetch,
      limiter,
      now: 1000,
    });
    expect(first.found).toBe(true);
    expect(first.name).toBe('Молоко Селянське 2.5%');

    const tooFast = await lookupBarcodeOpenFoodFacts('4820024700016', {
      fetchImpl: mockFetch,
      limiter,
      now: 1500,
    });
    expect(tooFast.rateLimited).toBe(true);
  });
});

describe('offline mutation queue & error mapping (AC-06, AC-13)', () => {
  it('queues and flushes mutations in order', async () => {
    const store = new Map<string, string>();
    const storage: QueueStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
    };
    const queue = new OfflineMutationQueue(storage);
    await queue.enqueue('toggle_item', { id: '1', checked: true });
    await queue.enqueue('toggle_item', { id: '2', checked: false });

    const executed: string[] = [];
    const result = await queue.flush(async (m) => {
      executed.push((m.payload as { id: string }).id);
    });

    expect(result).toEqual({ processed: 2, remaining: 0 });
    expect(executed).toEqual(['1', '2']);
  });

  it('maps Supabase errors to Ukrainian messages', () => {
    expect(mapSupabaseError({ code: '42501' })).toContain('Недостатньо прав');
    expect(mapSupabaseError({ message: 'invite_expired' })).toContain('Запрошення недійсне');
    expect(mapSupabaseError({ message: 'Failed to fetch' })).toContain('Відсутнє зʼєднання');
  });
});
