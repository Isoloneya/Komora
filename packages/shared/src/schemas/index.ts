import { z } from 'zod';

/**
 * Фіксований перелік одиниць виміру (AC-04, AC-05)
 */
export const UNITS = ['шт', 'кг', 'г', 'л', 'мл', 'пачка'] as const;
export type Unit = (typeof UNITS)[number];

/**
 * Категорії товарів у списку покупок (AC-03)
 */
export const CATEGORIES = [
  'Овочі та фрукти',
  'Молочне',
  'Мʼясо та риба',
  'Хліб та випічка',
  'Бакалія',
  'Напої',
  'Побутова хімія',
  'Інше',
] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * Ролі учасників домогосподарства (AC-04, AC-12)
 */
export const ROLES = ['owner', 'member'] as const;
export type Role = (typeof ROLES)[number];

const hasAtMostThreeDecimals = (val: number): boolean => {
  const scaled = Math.round(val * 1000);
  return Math.abs(val * 1000 - scaled) < 1e-6;
};

const isDateOnOrAfter2000 = (val: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Перевірка, що дата не «перетекла» (наприклад, 2024-02-31)
  if (parsed.toISOString().slice(0, 10) !== val) return false;
  return val >= '2000-01-01';
};

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Назва повинна містити щонайменше 1 символ')
  .max(80, 'Назва не може перевищувати 80 символів');

export const positiveQuantitySchema = z
  .coerce.number({ invalid_type_error: 'Введіть коректне число' })
  .refine((v) => Number.isFinite(v), 'Введіть коректне число')
  .refine((v) => v > 0, 'Кількість має бути більшою за нуль')
  .refine(hasAtMostThreeDecimals, 'Допускається не більше трьох знаків після коми');

export const nonNegativeQuantitySchema = z
  .coerce.number({ invalid_type_error: 'Введіть коректне число' })
  .refine((v) => Number.isFinite(v), 'Введіть коректне число')
  .refine((v) => v >= 0, 'Кількість не може бути меншою за нуль')
  .refine(hasAtMostThreeDecimals, 'Допускається не більше трьох знаків після коми');

export const unitSchema = z.enum(UNITS, {
  errorMap: () => ({ message: 'Оберіть одиницю виміру зі списку' }),
});

export const categorySchema = z.string().trim().min(1).max(40).default('Інше');

export const expiresOnSchema = z
  .union([
    z.literal(''),
    z.null(),
    z.undefined(),
    z.string().refine(isDateOnOrAfter2000, 'Дата придатності має бути не раніше 2000 року'),
  ])
  .transform((v) => (v && v.length > 0 ? v : null));

export const barcodeSchema = z
  .union([
    z.literal(''),
    z.null(),
    z.undefined(),
    z.string().trim().regex(/^(?:\d{8}|\d{13})$/, 'Штрихкод повинен містити 8 або 13 цифр'),
  ])
  .transform((v) => (v && v.length > 0 ? v : null));

/**
 * Схеми форм (AC-03, AC-05)
 */
export const householdSchema = z.object({
  name: nameSchema,
});

export const listSchema = z.object({
  name: nameSchema,
});

export const listItemSchema = z.object({
  name: nameSchema,
  quantity: positiveQuantitySchema.default(1),
  unit: unitSchema.default('шт'),
  category: categorySchema,
});

/**
 * Швидке додавання товару в списку (Enter без заповнення всіх полів, AC-05)
 */
export const quickAddListItemSchema = z.object({
  name: nameSchema,
  quantity: positiveQuantitySchema.optional().default(1),
  unit: unitSchema.optional().default('шт'),
  category: categorySchema.optional().default('Інше'),
});

export const pantryItemSchema = z.object({
  name: nameSchema,
  quantity: nonNegativeQuantitySchema,
  unit: unitSchema.default('шт'),
  expires_on: expiresOnSchema,
  min_quantity: nonNegativeQuantitySchema.default(0),
  barcode: barcodeSchema,
});

export const moveToPantrySchema = z.object({
  item_id: z.string().uuid('Некоректний ідентифікатор товару'),
  expires_on: expiresOnSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email('Введіть коректну електронну пошту'),
  password: z.string().min(6, 'Пароль має містити щонайменше 6 символів'),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Введіть імʼя').max(80, 'Імʼя занадто довге'),
    email: z.string().trim().email('Введіть коректну електронну пошту'),
    password: z.string().min(6, 'Пароль має містити щонайменше 6 символів'),
    confirmPassword: z.string().min(6, 'Підтвердіть пароль'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Паролі не співпадають',
    path: ['confirmPassword'],
  });

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Введіть коректну електронну пошту'),
});

/**
 * Типи сутностей бази даних (AC-04)
 */
export interface Household {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
}

export interface HouseholdMember {
  household_id: string;
  user_id: string;
  role: Role;
  joined_at: string;
  profile?: {
    email: string | null;
    full_name: string | null;
  } | null;
}

export interface Invite {
  id: string;
  token: string;
  household_id: string;
  created_by: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface ShoppingList {
  id: string;
  household_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ListItem {
  id: string;
  list_id: string;
  name: string;
  quantity: number;
  unit: Unit;
  category: string;
  checked: boolean;
  checked_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PantryItem {
  id: string;
  household_id: string;
  name: string;
  quantity: number;
  unit: Unit;
  expires_on: string | null;
  min_quantity: number;
  barcode: string | null;
  created_at: string;
  updated_at: string;
}

export type ListItemInput = z.input<typeof listItemSchema>;
export type PantryItemInput = z.input<typeof pantryItemSchema>;
