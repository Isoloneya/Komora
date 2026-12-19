'use client';

import { useState } from 'react';
import { expiresOnSchema, type ListItem } from '@komora/shared';
import { PackagePlus, X } from 'lucide-react';

interface MoveToPantryModalProps {
  item: ListItem | null;
  onClose: () => void;
  onConfirm: (itemId: string, expiresOn: string | null) => Promise<string | null>;
}

export function MoveToPantryModal({ item, onClose, onConfirm }: MoveToPantryModalProps) {
  const [expiresOn, setExpiresOn] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    const parsed = expiresOnSchema.safeParse(expiresOn);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Некоректна дата');
      return;
    }

    setSubmitting(true);
    const err = await onConfirm(item.id, parsed.data);
    setSubmitting(false);

    if (err) {
      setFieldError(err);
      return;
    }

    setExpiresOn('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <PackagePlus className="h-5 w-5 text-emerald-600" />
            Перенести в комору
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-sm text-slate-600">
          Товар <span className="font-semibold text-slate-900">{item.name}</span> ({item.quantity}{' '}
          {item.unit}) буде перенесено зі списку покупок до комори однією транзакцією.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="move-expires-on"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Строк придатності (необовʼязково)
            </label>
            <input
              id="move-expires-on"
              type="date"
              min="2000-01-01"
              value={expiresOn}
              onChange={(e) => setExpiresOn(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
            {fieldError && <p className="mt-1 text-xs text-red-600">{fieldError}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Перенесення...' : 'Перенести'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
