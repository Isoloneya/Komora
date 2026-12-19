'use client';

import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export function ConfigWarning() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <div>
        <p className="font-semibold">Supabase не налаштовано</p>
        <p className="mt-1 text-amber-800">
          Заповніть <code>NEXT_PUBLIC_SUPABASE_URL</code> та{' '}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> у файлі <code>.env</code> (див.{' '}
          <code>.env.example</code>) і перезапустіть сервер.
        </p>
      </div>
    </div>
  );
}
