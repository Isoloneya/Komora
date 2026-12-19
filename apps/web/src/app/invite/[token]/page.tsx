'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { mapSupabaseError } from '@komora/shared';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/hooks/useAuth';
import { getSupabaseClient } from '@/lib/supabase';

export default function InviteAcceptPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<'idle' | 'joining' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const token = params?.token ?? '';

  useEffect(() => {
    if (authLoading || !user || !token || status !== 'idle') return;

    const join = async () => {
      setStatus('joining');
      const supabase = getSupabaseClient();
      const { data: householdId, error } = await supabase.rpc('accept_invite', {
        token,
      });

      if (error || !householdId) {
        setStatus('error');
        setErrorMessage(
          error
            ? mapSupabaseError(error)
            : 'Запрошення недійсне або його строк дії закінчився.'
        );
        return;
      }

      setStatus('success');
      setTimeout(() => {
        router.replace(`/households/${householdId}/lists`);
      }, 1000);
    };

    void join();
  }, [authLoading, user, token, status, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {authLoading || status === 'joining' ? (
          <>
            <Loader2 className="mx-auto mb-3 h-10 w-10 animate-spin text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900">Приєднання до домогосподарства...</h1>
            <p className="mt-1 text-sm text-slate-500">Перевіряємо токен запрошення</p>
          </>
        ) : !user ? (
          <>
            <h1 className="text-xl font-bold text-slate-900">Запрошення до Komora</h1>
            <p className="mt-2 text-sm text-slate-600">
              Щоб прийняти запрошення та приєднатися до домогосподарства, увійдіть або
              зареєструйтеся.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link
                href="/login"
                className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Увійти
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Зареєструватися
              </Link>
            </div>
          </>
        ) : status === 'success' ? (
          <>
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900">Ви приєдналися!</h1>
            <p className="mt-1 text-sm text-slate-500">Переходимо до списків покупок...</p>
          </>
        ) : (
          /* Недійсне запрошення: сторінка з поясненням (AC-13) */
          <>
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-500" />
            <h1 className="text-xl font-bold text-slate-900">Недійсне запрошення</h1>
            <p className="mt-2 text-sm text-slate-600">
              {errorMessage ??
                'Посилання-запрошення пошкоджене, відкликане власником або його строк дії минув.'}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Попросіть власника домогосподарства згенерувати нове посилання на сторінці «Учасники».
            </p>
            <Link
              href="/households"
              className="mt-6 inline-block rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              До моїх домогосподарств
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
