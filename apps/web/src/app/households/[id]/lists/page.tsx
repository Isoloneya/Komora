'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { listSchema } from '@komora/shared';
import { ArrowRight, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { HouseholdShell } from '@/components/HouseholdShell';
import { useLists } from '@/lib/hooks/useLists';
import { useMembers } from '@/lib/hooks/useMembers';

export default function HouseholdListsPage() {
  const params = useParams<{ id: string }>();
  const householdId = params?.id ?? '';

  const { lists, loading, error, createList, deleteList } = useLists(householdId);
  const { isOwner } = useMembers(householdId);

  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setActionError(null);

    const parsed = listSchema.safeParse({ name });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Введіть назву списку');
      return;
    }

    setSubmitting(true);
    const { error: createErr } = await createList(parsed.data.name);
    setSubmitting(false);

    if (createErr) {
      setActionError(createErr);
      return;
    }
    setName('');
  };

  const handleDelete = async (listId: string, listName: string) => {
    if (!window.confirm(`Видалити список «${listName}» разом з усіма його товарами?`)) return;
    setActionError(null);
    const err = await deleteList(listId);
    if (err) setActionError(err);
  };

  return (
    <HouseholdShell householdId={householdId}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Списки покупок</h1>
        <p className="mt-1 text-sm text-slate-500">
          Списки оновлюються у всіх учасників домогосподарства в реальному часі.
        </p>
      </div>

      {/* Форма створення списку (AC-03) */}
      <form
        onSubmit={handleCreate}
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <label htmlFor="list-name" className="mb-2 block text-sm font-semibold text-slate-800">
          Новий список покупок
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <input
              id="list-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Наприклад: Тижнева закупка, Аптека..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
            {fieldError && <p className="mt-1 text-xs text-red-600">{fieldError}</p>}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {submitting ? 'Додавання...' : 'Створити список'}
          </button>
        </div>
      </form>

      {(error || actionError) && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error || actionError}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : lists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-medium text-slate-700">Списків покупок ще немає</p>
          <p className="mt-1 text-sm text-slate-500">Створіть перший список вище.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {lists.map((list) => (
            <div
              key={list.id}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300"
            >
              <Link
                href={`/households/${householdId}/lists/${list.id}`}
                className="group flex flex-1 items-center justify-between pr-3"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900 group-hover:text-emerald-700">
                    {list.name}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Відкрити товари списку
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-600" />
              </Link>

              {/* Видалення списків доступне лише owner (AC-12) */}
              {isOwner && (
                <button
                  type="button"
                  onClick={() => handleDelete(list.id, list.name)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Видалити список"
                  aria-label={`Видалити список ${list.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </HouseholdShell>
  );
}
