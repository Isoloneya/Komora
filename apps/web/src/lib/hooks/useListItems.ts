'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  mapSupabaseError,
  OfflineMutationQueue,
  type ListItem,
  type Unit,
} from '@komora/shared';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase';

export interface ListItemPayload {
  name: string;
  quantity: number;
  unit: Unit;
  category: string;
}

export function useListItems(listId: string) {
  const [listName, setListName] = useState<string>('');
  const [items, setItems] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);

  const offlineQueue = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new OfflineMutationQueue(window.localStorage, `komora_list_queue_${listId}`);
  }, [listId]);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !listId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const supabase = getSupabaseClient();

    const [{ data: listData }, { data, error: queryError }] = await Promise.all([
      supabase.from('lists').select('name').eq('id', listId).maybeSingle(),
      supabase
        .from('list_items')
        .select('*')
        .eq('list_id', listId)
        .order('created_at', { ascending: true }),
    ]);

    if (listData?.name) {
      setListName(listData.name as string);
    }

    if (queryError) {
      setError(mapSupabaseError(queryError));
      setLoading(false);
      return;
    }

    setItems((data ?? []) as ListItem[]);
    setLoading(false);
  }, [listId]);

  const flushOfflineQueue = useCallback(async () => {
    if (!offlineQueue || !isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    const { remaining } = await offlineQueue.flush(async (mutation) => {
      if (mutation.type === 'toggle') {
        const { id, checked, userId } = mutation.payload as {
          id: string;
          checked: boolean;
          userId: string | null;
        };
        const { error: err } = await supabase
          .from('list_items')
          .update({ checked, checked_by: checked ? userId : null })
          .eq('id', id);
        if (err) throw err;
      } else if (mutation.type === 'add') {
        const payload = mutation.payload as ListItemPayload;
        const { error: err } = await supabase
          .from('list_items')
          .insert({ list_id: listId, ...payload });
        if (err) throw err;
      } else if (mutation.type === 'update') {
        const { id, patch } = mutation.payload as { id: string; patch: Partial<ListItemPayload> };
        const { error: err } = await supabase.from('list_items').update(patch).eq('id', id);
        if (err) throw err;
      }
    });
    setPendingOfflineCount(remaining);
    if (remaining === 0) {
      await load();
    }
  }, [offlineQueue, listId, load]);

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
    if (!isSupabaseConfigured || !listId) return;
    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`list_items:${listId}`)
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

  const addItem = useCallback(
    async (input: ListItemPayload): Promise<string | null> => {
      setError(null);

      if (typeof navigator !== 'undefined' && !navigator.onLine && offlineQueue) {
        await offlineQueue.enqueue('add', input);
        const queued = await offlineQueue.getAll();
        setPendingOfflineCount(queued.length);
        const tempItem: ListItem = {
          id: `offline-${Date.now()}`,
          list_id: listId,
          ...input,
          checked: false,
          checked_by: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setItems((prev) => [...prev, tempItem]);
        return null;
      }

      const supabase = getSupabaseClient();
      const { data, error: insertError } = await supabase
        .from('list_items')
        .insert({ list_id: listId, ...input })
        .select('*')
        .single();

      if (insertError) {
        const message = mapSupabaseError(insertError);
        setError(message);
        return message;
      }

      const created = data as ListItem;
      setItems((prev) => (prev.some((i) => i.id === created.id) ? prev : [...prev, created]));
      return null;
    },
    [listId, offlineQueue]
  );

  const updateItem = useCallback(
    async (itemId: string, patch: Partial<ListItemPayload>): Promise<string | null> => {
      setError(null);
      const previous = items;
      setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i)));

      if (typeof navigator !== 'undefined' && !navigator.onLine && offlineQueue) {
        await offlineQueue.enqueue('update', { id: itemId, patch });
        const queued = await offlineQueue.getAll();
        setPendingOfflineCount(queued.length);
        return null;
      }

      const supabase = getSupabaseClient();
      const { error: updateError } = await supabase
        .from('list_items')
        .update(patch)
        .eq('id', itemId);

      if (updateError) {
        setItems(previous);
        const message = mapSupabaseError(updateError);
        setError(message);
        await load();
        return message;
      }
      return null;
    },
    [items, offlineQueue, load]
  );

  const toggleItem = useCallback(
    async (item: ListItem): Promise<void> => {
      setError(null);
      const nextChecked = !item.checked;
      const previousItems = items;

      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, checked: nextChecked } : i))
      );

      const supabase = getSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (typeof navigator !== 'undefined' && !navigator.onLine && offlineQueue) {
        await offlineQueue.enqueue('toggle', {
          id: item.id,
          checked: nextChecked,
          userId: user?.id ?? null,
        });
        const queued = await offlineQueue.getAll();
        setPendingOfflineCount(queued.length);
        return;
      }

      const { error: updateError } = await supabase
        .from('list_items')
        .update({
          checked: nextChecked,
          checked_by: nextChecked ? user?.id ?? null : null,
        })
        .eq('id', item.id);

      if (updateError) {
        setItems(previousItems);
        setError(mapSupabaseError(updateError));
        await load();
      }
    },
    [items, offlineQueue, load]
  );

  const deleteItem = useCallback(
    async (itemId: string): Promise<string | null> => {
      const previous = items;
      setItems((prev) => prev.filter((i) => i.id !== itemId));

      const supabase = getSupabaseClient();
      const { error: delError } = await supabase.from('list_items').delete().eq('id', itemId);
      if (delError) {
        setItems(previous);
        const msg = mapSupabaseError(delError);
        setError(msg);
        return msg;
      }
      return null;
    },
    [items]
  );

  const moveToPantry = useCallback(
    async (itemId: string, expiresOn: string | null): Promise<string | null> => {
      const supabase = getSupabaseClient();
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
    listName,
    items,
    loading,
    error,
    pendingOfflineCount,
    reload: load,
    addItem,
    updateItem,
    toggleItem,
    deleteItem,
    moveToPantry,
  };
}
