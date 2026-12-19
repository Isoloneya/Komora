import { barcodeSchema } from './schemas/index.js';

export interface BarcodeLookupResult {
  barcode: string;
  name: string | null;
  brand?: string | null;
  quantityText?: string | null;
  found: boolean;
  rateLimited?: boolean;
}

export interface RateLimiterOptions {
  minIntervalMs?: number;
  maxRequestsPerMinute?: number;
}

/**
 * Обмеження частоти запитів до зовнішнього API штрихкодів на боці клієнта (AC-11)
 */
export class BarcodeRateLimiter {
  private readonly minIntervalMs: number;
  private readonly maxRequestsPerMinute: number;
  private timestamps: number[] = [];

  constructor(options: RateLimiterOptions = {}) {
    this.minIntervalMs = options.minIntervalMs ?? 1000;
    this.maxRequestsPerMinute = options.maxRequestsPerMinute ?? 20;
  }

  canRequest(now: number = Date.now()): boolean {
    this.prune(now);
    const last = this.timestamps[this.timestamps.length - 1];
    if (last !== undefined && now - last < this.minIntervalMs) {
      return false;
    }
    return this.timestamps.length < this.maxRequestsPerMinute;
  }

  recordRequest(now: number = Date.now()): void {
    this.prune(now);
    this.timestamps.push(now);
  }

  private prune(now: number): void {
    const windowStart = now - 60_000;
    this.timestamps = this.timestamps.filter((t) => t > windowStart);
  }
}

const defaultLimiter = new BarcodeRateLimiter();

/**
 * Пошук назви продукту за штрихкодом у відкритій базі Open Food Facts (AC-06, AC-11, AC-13).
 * Результат є підказкою; якщо не знайдено — повертає found: false (форма відкривається порожньою).
 */
export async function lookupBarcodeOpenFoodFacts(
  rawBarcode: string,
  options?: {
    fetchImpl?: typeof fetch;
    limiter?: BarcodeRateLimiter;
    now?: number;
  }
): Promise<BarcodeLookupResult> {
  const parsed = barcodeSchema.safeParse(rawBarcode);
  if (!parsed.success || !parsed.data) {
    return { barcode: rawBarcode, name: null, found: false };
  }

  const barcode = parsed.data;
  const limiter = options?.limiter ?? defaultLimiter;
  const now = options?.now ?? Date.now();

  if (!limiter.canRequest(now)) {
    return { barcode, name: null, found: false, rateLimited: true };
  }
  limiter.recordRequest(now);

  const fetchFn = options?.fetchImpl ?? fetch;
  try {
    const response = await fetchFn(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,product_name_uk,brands,quantity`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'KomoraApp/1.0 (https://komora.app)',
        },
      }
    );

    if (!response.ok) {
      return { barcode, name: null, found: false };
    }

    const data = (await response.json()) as {
      status?: number;
      product?: {
        product_name_uk?: string;
        product_name?: string;
        brands?: string;
        quantity?: string;
      };
    };

    if (data.status !== 1 || !data.product) {
      return { barcode, name: null, found: false };
    }

    const name = (data.product.product_name_uk || data.product.product_name || '').trim();
    if (!name) {
      return { barcode, name: null, found: false };
    }

    return {
      barcode,
      name: name.slice(0, 80),
      brand: data.product.brands ?? null,
      quantityText: data.product.quantity ?? null,
      found: true,
    };
  } catch {
    return { barcode, name: null, found: false };
  }
}
