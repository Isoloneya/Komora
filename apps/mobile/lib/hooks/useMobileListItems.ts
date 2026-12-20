import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mapSupabaseError, OfflineMutationQueue, type ListItem, type Unit } from '@komora/shared';
import { isSupabaseConfigured, supabase } from '../supabase';

export function useMobileListItems(listId: string) {
  const [items, setItems] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const queue = useMemo(
    () => new OfflineMutationQueue(AsyncStorage, `komora_mobile_list_${listId}`),
    [listId]
  );

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !listId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('list_items')
      .select('*')
      .eq('list_id', listId)
      .order('created_at', { ascending: true });

    if (queryError) {
      setError(mapSupabaseError(queryError));
      setLoading(false);
      return;
    }

    setItems((data ?? []) as ListItem[]);
    setLoading(false);
  }, [listId]);

  const flushQueue = useCallback(async () => {
    const { remaining } = await queue.flush(async (m) => {
      if (m.type === 'toggle') {
        const { id, checked, userId } = m.payload as {
          id: string;
          checked: boolean;
          userId: string | null;
        };
        const { error: err } = await supabase
          .from('list_items')
          .update({ checked, checked_by: checked ? userId : null })
          .eq('id', id);
        if (err) throw err;
      }
    });
    setPendingCount(remaining);
    if (remaining === 0) {
      await load();
    }
  }, [queue, load]);

  useEffect(() => {
    void load();
    queue.getAll().then((all) => setPendingCount(all.length));
  }, [load, queue]);

  useEffect(() => {
    if (!isSupabaseConfigured || !listId) return;

    const channel = supabase
      .channel(`mobile_list_items:${listId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'list_items',
          filter: `list_id=eq.${listId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as ListItem;
            setItems((prev) =>
              prev.some((i) => i.id === incoming.id) ? prev : [...prev, incoming]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as ListItem;
            setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string }).id;
            if (deletedId) {
              setItems((prev) => prev.filter((i) => i.id !== deletedId));
            }
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [listId]);

  const toggleItem = useCallback(
    async (item: ListItem) => {
      setError(null);
      const nextChecked = !item.checked;
      const previous = items;

      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, checked: nextChecked } : i))
      );

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error: updateError } = await supabase
        .from('list_items')
        .update({
          checked: nextChecked,
          checked_by: nextChecked ? user?.id ?? null : null,
        })
        .eq('id', item.id);

      if (updateError) {
        const msg = (updateError.message ?? '').toLowerCase();
        if (msg.includes('network') || msg.includes('fetch')) {
          await queue.enqueue('toggle', {
            id: item.id,
            checked: nextChecked,
            userId: user?.id ?? null,
          });
          const all = await queue.getAll();
          setPendingCount(all.length);
          setError(mapSupabaseError(updateError));
          return;
        }
        setItems(previous);
        setError(mapSupabaseError(updateError));
        await load();
      }
    },
    [items, queue, load]
  );

  const addQuickItem = useCallback(
    async (name: string, unit: Unit = 'шт'): Promise<string | null> => {
      const { error: insertError } = await supabase.from('list_items').insert({
        list_id: listId,
        name,
        quantity: 1,
        unit,
        category: 'Інше',
      });
      if (insertError) {
        const msg = mapSupabaseError(insertError);
        setError(msg);
        return msg;
      }
      return null;
    },
    [listId]
  );

  const moveToPantry = useCallback(
    async (itemId: string, expiresOn: string | null): Promise<string | null> => {
      const { error: rpcError } = await supabase.rpc('move_to_pantry', {
        item_id: itemId,
        expires_on: expiresOn,
      });

      if (rpcError) {
        const msg = mapSupabaseError(rpcError);
        setError(msg);
        await load();
        return msg;
      }

      setItems((prev) => prev.filter((i) => i.id !== itemId));
      return null;
    },
    [load]
  );

  return {
    items,
    loading,
    error,
    pendingCount,
    reload: load,
    flushQueue,
    toggleItem,
    addQuickItem,
    moveToPantry,
  };
}
