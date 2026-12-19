'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import {
  formatExpiryLabel,
  formatQuantity,
  getExpiryStatus,
  isBelowMinQuantity,
  lookupBarcodeOpenFoodFacts,
  pantryItemSchema,
  UNITS,
  type Unit,
} from '@komora/shared';
import {
  AlertCircle,
  Barcode,
  Clock,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { HouseholdShell } from '@/components/HouseholdShell';
import { usePantry } from '@/lib/hooks/usePantry';

export default function PantryPage() {
  const params = useParams<{ id: string }>();
  const householdId = params?.id ?? '';

  const { items, loading, error, addItem, updateItem, deleteItem } = usePantry(householdId);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<Unit>('шт');
  const [expiresOn, setExpiresOn] = useState('');
  const [minQuantity, setMinQuantity] = useState('0');
  const [barcode, setBarcode] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lookupHint, setLookupHint] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleBarcodeLookup = async () => {
    setLookupHint(null);
    if (!barcode.trim()) return;

    setLookingUp(true);
    const result = await lookupBarcodeOpenFoodFacts(barcode.trim());
    setLookingUp(false);

    if (result.rateLimited) {
      setLookupHint('Забагато запитів. Зачекайте секунду і спробуйте ще раз.');
      return;
    }

    if (result.found && result.name) {
      setName(result.name);
      setLookupHint(`Знайдено в Open Food Facts: «${result.name}» (можна відредагувати).`);
    } else {
      // Штрихкод не знайдено: форма залишається порожньою для ручного введення (AC-13)
      setLookupHint('Штрихкод не знайдено в базі — введіть назву вручну.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const parsed = pantryItemSchema.safeParse({
      name,
      quantity,
      unit,
      expires_on: expiresOn,
      min_quantity: minQuantity,
      barcode,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'name');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting(true);
    const err = await addItem(parsed.data);
    setSubmitting(false);

    if (!err) {
      setName('');
      setQuantity('1');
      setExpiresOn('');
      setMinQuantity('0');
      setBarcode('');
      setLookupHint(null);
    }
  };

  const handleAdjustQuantity = async (id: string, current: number, delta: number) => {
    const next = Math.max(0, Math.round((current + delta) * 1000) / 1000);
    await updateItem(id, { quantity: next });
  };

  return (
    <HouseholdShell householdId={householdId}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Комора: запаси та строки</h1>
        <p className="mt-1 text-sm text-slate-500">
          Товари зі строком до 3 днів підсвічуються жовтим, прострочені — червоним. Коли кількість
          падає до мінімуму, товар автоматично додається в список покупок.
        </p>
      </div>

      {/* Форма додавання запасу в комору (AC-03, AC-05, AC-06) */}
      <form
        onSubmit={handleSubmit}
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="mb-4 text-sm font-semibold text-slate-800">Додати запас у комору</h2>

        <div className="mb-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Barcode className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Штрихкод (8 або 13 цифр, необовʼязково)"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
            />
            {fieldErrors.barcode && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.barcode}</p>
            )}
          </div>
          <button
            type="button"
            onClick={handleBarcodeLookup}
            disabled={lookingUp || !barcode.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            {lookingUp ? 'Пошук...' : 'Знайти назву'}
          </button>
        </div>

        {lookupHint && (
          <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {lookupHint}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Назва *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Молоко 2.5%"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Кількість *</label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            {fieldErrors.quantity && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.quantity}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Одиниця</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Мін. запас
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={minQuantity}
              onChange={(e) => setMinQuantity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            {fieldErrors.min_quantity && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.min_quantity}</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col items-end justify-between gap-3 sm:flex-row">
          <div className="w-full sm:w-56">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Строк придатності
            </label>
            <input
              type="date"
              min="2000-01-01"
              value={expiresOn}
              onChange={(e) => setExpiresOn(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            {fieldErrors.expires_on && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.expires_on}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {submitting ? 'Збереження...' : 'Додати в комору'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-medium text-slate-700">Комора порожня</p>
          <p className="mt-1 text-sm text-slate-500">
            Додайте запаси вручну або перенесіть куплені товари зі списку покупок.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const status = getExpiryStatus(item.expires_on);
            const lowStock = isBelowMinQuantity(Number(item.quantity), Number(item.min_quantity));

            const cardBorder =
              status === 'expired'
                ? 'border-red-300 bg-red-50/50'
                : status === 'expiring_soon'
                  ? 'border-amber-300 bg-amber-50/50'
                  : 'border-slate-200 bg-white';

            const badgeStyle =
              status === 'expired'
                ? 'bg-red-100 text-red-800'
                : status === 'expiring_soon'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600';

            return (
              <li
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-sm ${cardBorder}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{item.name}</h3>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}>
                      <Clock className="h-3 w-3" />
                      {formatExpiryLabel(item.expires_on)}
                    </span>
                    {lowStock && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800">
                        <AlertCircle className="h-3 w-3" />
                        Мін. запас (додано в список)
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Мінімум: {formatQuantity(Number(item.min_quantity), item.unit)}
                    {item.barcode ? ` · Штрихкод: ${item.barcode}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdjustQuantity(item.id, Number(item.quantity), -1)}
                    className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                    aria-label="Зменшити кількість"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[4.5rem] text-center text-sm font-semibold text-slate-900">
                    {formatQuantity(Number(item.quantity), item.unit)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdjustQuantity(item.id, Number(item.quantity), 1)}
                    className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                    aria-label="Збільшити кількість"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteItem(item.id)}
                    className="ml-2 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label={`Видалити ${item.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </HouseholdShell>
  );
}
