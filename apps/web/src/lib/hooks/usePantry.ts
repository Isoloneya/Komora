'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  mapSupabaseError,
  OfflineMutationQueue,
  sortByExpiry,
  type PantryItem,
  type Unit,
} from '@komora/shared';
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
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);

  const offlineQueue = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new OfflineMutationQueue(window.localStorage, `komora_pantry_queue_${householdId}`);
  }, [householdId]);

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

  const flushOfflineQueue = useCallback(async () => {
    if (!offlineQueue || !isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    const { remaining } = await offlineQueue.flush(async (mutation) => {
      if (mutation.type === 'add') {
        const input = mutation.payload as PantryMutationInput;
        const { error: err } = await supabase
          .from('pantry_items')
          .insert({ household_id: householdId, ...input });
        if (err) throw err;
      } else if (mutation.type === 'update') {
        const { id, patch } = mutation.payload as {
          id: string;
          patch: Partial<PantryMutationInput>;
        };
        const { error: err } = await supabase.from('pantry_items').update(patch).eq('id', id);
        if (err) throw err;
      }
    });
    setPendingOfflineCount(remaining);
    if (remaining === 0) {
      await load();
    }
  }, [offlineQueue, householdId, load]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!offlineQueue) return;
    offlineQueue.getAll().then((all) => setPendingOfflineCount(all.length));

    const handleOnline = () => {
      void flushOfflineQueue();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [offlineQueue, flushOfflineQueue]);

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
      if (typeof navigator !== 'undefined' && !navigator.onLine && offlineQueue) {
        await offlineQueue.enqueue('add', input);
        const queued = await offlineQueue.getAll();
        setPendingOfflineCount(queued.length);
        const tempItem: PantryItem = {
          id: `offline-${Date.now()}`,
          household_id: householdId,
          ...input,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setItems((prev) => sortByExpiry([...prev, tempItem]));
        return null;
      }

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
    [householdId, offlineQueue, load]
  );

  const updateItem = useCallback(
    async (id: string, patch: Partial<PantryMutationInput>): Promise<string | null> => {
      setItems((prev) =>
        sortByExpiry(prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
      );

      if (typeof navigator !== 'undefined' && !navigator.onLine && offlineQueue) {
        await offlineQueue.enqueue('update', { id, patch });
        const queued = await offlineQueue.getAll();
        setPendingOfflineCount(queued.length);
        return null;
      }

      const supabase = getSupabaseClient();
      const { error: updateError } = await supabase
        .from('pantry_items')
        .update(patch)
        .eq('id', id);

      if (updateError) {
        await load();
        return mapSupabaseError(updateError);
      }
      await load();
      return null;
    },
    [offlineQueue, load]
  );

  const deleteItem = useCallback(async (id: string): Promise<string | null> => {
    const supabase = getSupabaseClient();
    const { error: delError } = await supabase.from('pantry_items').delete().eq('id', id);
    if (delError) {
      return mapSupabaseError(delError);
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
    return null;
  }, []);

  return {
    items,
    loading,
    error,
    pendingOfflineCount,
    reload: load,
    addItem,
    updateItem,
    deleteItem,
  };
}
