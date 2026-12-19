import { useCallback, useEffect, useState } from 'react';
import { mapSupabaseError, sortByExpiry, type PantryItem, type Unit } from '@komora/shared';
import { isSupabaseConfigured, supabase } from '../supabase';

export function useMobilePantry(householdId: string | null) {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !householdId) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('pantry_items')
      .select('*')
      .eq('household_id', householdId);

    if (queryError) {
      setError(mapSupabaseError(queryError));
      setLoading(false);
      return;
    }

    setItems(sortByExpiry((data ?? []) as PantryItem[]));
    setLoading(false);
  }, [householdId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!isSupabaseConfigured || !householdId) return;

    const channel = supabase
      .channel(`mobile_pantry:${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'pantry_items',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          void load();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId, load]);

  const addItem = useCallback(
    async (input: {
      name: string;
      quantity: number;
      unit: Unit;
      expires_on: string | null;
      min_quantity: number;
      barcode: string | null;
    }): Promise<string | null> => {
      if (!householdId) return 'Оберіть домогосподарство.';
      const { error: insertError } = await supabase
        .from('pantry_items')
        .insert({ household_id: householdId, ...input });

      if (insertError) {
        return mapSupabaseError(insertError);
      }
      await load();
      return null;
    },
    [householdId, load]
  );

  return { items, loading, error, reload: load, addItem };
}
