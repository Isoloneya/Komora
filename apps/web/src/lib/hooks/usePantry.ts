'use client';

import { useCallback, useEffect, useState } from 'react';
import { mapSupabaseError, sortByExpiry, type PantryItem, type Unit } from '@komora/shared';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase';

export interface PantryMutationInput {
  name: string;
  quantity: number;
  unit: Unit;
  expires_on: string | null;
  min_quantity: number;
  barcode: string | null;
}

export function usePantry(householdId: string) {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !householdId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const supabase = getSupabaseClient();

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

  // Realtime підписка на зміни комори (AC-02, AC-14)
  useEffect(() => {
    if (!isSupabaseConfigured || !householdId) return;
    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`pantry_items:${householdId}`)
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
    async (input: PantryMutationInput): Promise<string | null> => {
      const supabase = getSupabaseClient();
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

  const updateItem = useCallback(
    async (id: string, patch: Partial<PantryMutationInput>): Promise<string | null> => {
      const supabase = getSupabaseClient();
      const { error: updateError } = await supabase
        .from('pantry_items')
        .update(patch)
        .eq('id', id);

      if (updateError) {
        return mapSupabaseError(updateError);
      }
      await load();
      return null;
    },
    [load]
  );

  const deleteItem = useCallback(
    async (id: string): Promise<string | null> => {
      const supabase = getSupabaseClient();
      const { error: delError } = await supabase.from('pantry_items').delete().eq('id', id);
      if (delError) {
        return mapSupabaseError(delError);
      }
      setItems((prev) => prev.filter((i) => i.id !== id));
      return null;
    },
    []
  );

  return { items, loading, error, reload: load, addItem, updateItem, deleteItem };
}
