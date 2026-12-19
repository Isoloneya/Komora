'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { householdSchema } from '@komora/shared';
import { ArrowRight, Home, LogOut, Plus, Shield } from 'lucide-react';
import { useAuth } from '@/lib/hooks/useAuth';
import { useHouseholds } from '@/lib/hooks/useHouseholds';
import { ConfigWarning } from '@/components/ConfigWarning';

function HouseholdsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const denied = searchParams.get('denied') === '1';

  const { user, loading: authLoading, signOut, isConfigured } = useAuth();
  const { households, loading, error, createHousehold } = useHouseholds();

  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!authLoading && isConfigured && !user) {
      router.replace('/login');
    }
  }, [authLoading, isConfigured, user, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    const parsed = householdSchema.safeParse({ name });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Некоректна назва');
      return;
    }

    setCreating(true);
    const { household, error: createErr } = await createHousehold(parsed.data.name);
    setCreating(false);

    if (createErr) {
      setFieldError(createErr);
      return;
    }

    setName('');
    if (household) {
      router.push(`/households/${household.id}/lists`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2 text-lg font-bold text-emerald-700">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              K
            </span>
            Komora
          </div>
          <div className="flex items-center gap-3">
            {user && <span className="hidden text-sm text-slate-500 sm:inline">{user.email}</span>}
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.replace('/login');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              Вийти
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <ConfigWarning />

        {denied && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            У вас немає доступу до обраного домогосподарства. Оберіть одне зі своїх нижче.
          </div>
        )}

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Мої домогосподарства</h1>
            <p className="mt-1 text-sm text-slate-500">
              Оберіть дім для керування списками покупок і коморою або створіть новий.
            </p>
          </div>
        </div>

        {/* Форма створення домогосподарства */}
        <form
          onSubmit={handleCreate}
          className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <label htmlFor="hh-name" className="mb-2 block text-sm font-semibold text-slate-800">
            Нове домогосподарство
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <input
                id="hh-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Наприклад: Квартира на Подолі"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
              {fieldError && <p className="mt-1 text-xs text-red-600">{fieldError}</p>}
            </div>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {creating ? 'Створення...' : 'Створити'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : households.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Home className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="font-medium text-slate-700">У вас ще немає домогосподарств</p>
            <p className="mt-1 text-sm text-slate-500">
              Створіть перше вище або перейдіть за посиланням-запрошенням від співмешканців.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {households.map((hh) => (
              <Link
                key={hh.id}
                href={`/households/${hh.id}/lists`}
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 hover:shadow"
              >
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 group-hover:text-emerald-700">
                    {hh.name}
                  </h2>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    <Shield className="h-3 w-3" />
                    {hh.role === 'owner' ? 'Власник' : 'Учасник'}
                  </span>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-600" />
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function HouseholdsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Завантаження...</div>}>
      <HouseholdsContent />
    </Suspense>
  );
}
