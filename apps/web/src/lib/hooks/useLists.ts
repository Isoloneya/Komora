'use client';

import { useCallback, useEffect, useState } from 'react';
import { mapSupabaseError, type ShoppingList } from '@komora/shared';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase';

export function useLists(householdId: string) {
  const [lists, setLists] = useState<ShoppingList[]>([]);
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
      .from('lists')
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true });

    if (queryError) {
      setError(mapSupabaseError(queryError));
      setLoading(false);
      return;
    }

    setLists((data ?? []) as ShoppingList[]);
    setLoading(false);
  }, [householdId]);

  useEffect(() => {
    void load();
  }, [load]);

  const createList = useCallback(
    async (name: string): Promise<{ list: ShoppingList | null; error: string | null }> => {
      const supabase = getSupabaseClient();
      const { data, error: insertError } = await supabase
        .from('lists')
        .insert({ household_id: householdId, name })
        .select('*')
        .single();

      if (insertError) {
        return { list: null, error: mapSupabaseError(insertError) };
      }

      const created = data as ShoppingList;
      setLists((prev) => [...prev, created]);
      return { list: created, error: null };
    },
    [householdId]
  );

  const renameList = useCallback(
    async (listId: string, name: string): Promise<string | null> => {
      const supabase = getSupabaseClient();
      const { data, error: updateError } = await supabase
        .from('lists')
        .update({ name })
        .eq('id', listId)
        .select('*')
        .single();

      if (updateError) {
        return mapSupabaseError(updateError);
      }

      const updated = data as ShoppingList;
      setLists((prev) => prev.map((l) => (l.id === listId ? updated : l)));
      return null;
    },
    []
  );

  const deleteList = useCallback(async (listId: string): Promise<string | null> => {
    const supabase = getSupabaseClient();
    const { error: deleteError } = await supabase.from('lists').delete().eq('id', listId);
    if (deleteError) {
      return mapSupabaseError(deleteError);
    }
    setLists((prev) => prev.filter((l) => l.id !== listId));
    return null;
  }, []);

  return { lists, loading, error, reload: load, createList, renameList, deleteList };
}
