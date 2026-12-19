'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CATEGORIES,
  formatQuantity,
  listItemSchema,
  quickAddListItemSchema,
  UNITS,
  type ListItem,
  type Unit,
} from '@komora/shared';
import {
  ArrowLeft,
  Check,
  PackagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { HouseholdShell } from '@/components/HouseholdShell';
import { MoveToPantryModal } from '@/components/MoveToPantryModal';
import { useListItems } from '@/lib/hooks/useListItems';

export default function ListDetailPage() {
  const params = useParams<{ id: string; listId: string }>();
  const householdId = params?.id ?? '';
  const listId = params?.listId ?? '';

  const {
    items,
    loading,
    error,
    pendingOfflineCount,
    addItem,
    toggleItem,
    deleteItem,
    moveToPantry,
  } = useListItems(listId);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<Unit>('шт');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [showDetails, setShowDetails] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [moveTarget, setMoveTarget] = useState<ListItem | null>(null);

  // Групування за категоріями для некуплених, куплені — внизу і закреслені (AC-03)
  const { groupedActive, checkedItems } = useMemo(() => {
    const active = items.filter((i) => !i.checked);
    const checked = items.filter((i) => i.checked);
    const map = new Map<string, ListItem[]>();

    for (const item of active) {
      const cat = item.category || 'Інше';
      const bucket = map.get(cat) ?? [];
      bucket.push(item);
      map.set(cat, bucket);
    }

    return {
      groupedActive: Array.from(map.entries()),
      checkedItems: checked,
    };
  }, [items]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    // Швидке додавання підтримує Enter і не вимагає заповнення всіх полів (AC-05)
    const parsed = showDetails
      ? listItemSchema.safeParse({ name, quantity, unit, category })
      : quickAddListItemSchema.safeParse({
          name,
          quantity: quantity || undefined,
          unit,
          category: showDetails ? category : 'Інше',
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

    const err = await addItem(parsed.data);
    if (!err) {
      setName('');
      setQuantity('1');
    }
  };

  return (
    <HouseholdShell householdId={householdId}>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link
            href={`/households/${householdId}/lists`}
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Усі списки
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Товари списку</h1>
        </div>
        {pendingOfflineCount > 0 && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
            У черзі офлайн: {pendingOfflineCount}
          </span>
        )}
      </div>

      {/* Форма швидкого та детального додавання товару (AC-03, AC-05) */}
      <form
        onSubmit={handleSubmit}
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Додати товар (натисніть Enter для швидкого додавання)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {showDetails ? 'Сховати поля' : 'Кількість / категорія'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Додати
            </button>
          </div>
        </div>

        {showDetails && (
          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Кількість</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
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
              {fieldErrors.unit && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.unit}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Категорія</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </form>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-14 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Список порожній. Додайте перший товар вище.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Некуплені товари, згруповані за категоріями */}
          {groupedActive.map(([cat, catItems]) => (
            <section key={cat}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {cat} ({catItems.length})
              </h2>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
                {catItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-slate-300 transition hover:border-emerald-500" />
                      <span className="font-medium text-slate-900">{item.name}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {formatQuantity(Number(item.quantity), item.unit)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Видалити ${item.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {/* Куплені товари — опускаються вниз і закреслюються (AC-03) */}
          {checkedItems.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Куплено ({checkedItems.length})
              </h2>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/80">
                {checkedItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-white">
                        <Check className="h-4 w-4" />
                      </span>
                      <span className="text-slate-400 line-through">{item.name}</span>
                      <span className="text-xs text-slate-400">
                        {formatQuantity(Number(item.quantity), item.unit)}
                      </span>
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMoveTarget(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        У комору
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Видалити ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <MoveToPantryModal
        item={moveTarget}
        onClose={() => setMoveTarget(null)}
        onConfirm={moveToPantry}
      />
    </HouseholdShell>
  );
}
