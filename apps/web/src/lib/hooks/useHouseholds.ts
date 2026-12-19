'use client';

import { useCallback, useEffect, useState } from 'react';
import { mapSupabaseError, type Household, type Role } from '@komora/shared';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase';

export interface HouseholdWithRole extends Household {
  role: Role;
}

export function useHouseholds() {
  const [households, setHouseholds] = useState<HouseholdWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const supabase = getSupabaseClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setHouseholds([]);
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('household_members')
      .select('role, households (id, name, created_by, created_at)')
      .eq('user_id', user.id)
      .order('joined_at', { ascending: true });

    if (queryError) {
      setError(mapSupabaseError(queryError));
      setLoading(false);
      return;
    }

    const mapped: HouseholdWithRole[] = (data ?? [])
      .map((row) => {
        const hh = Array.isArray(row.households) ? row.households[0] : row.households;
        if (!hh) return null;
        return {
          ...(hh as Household),
          role: row.role as Role,
        };
      })
      .filter((item): item is HouseholdWithRole => item !== null);

    setHouseholds(mapped);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createHousehold = useCallback(
    async (name: string): Promise<{ household: Household | null; error: string | null }> => {
      const supabase = getSupabaseClient();
      const { data, error: rpcError } = await supabase.rpc('create_household', {
        p_name: name,
      });

      if (rpcError) {
        return { household: null, error: mapSupabaseError(rpcError) };
      }

      await load();
      return { household: data as Household, error: null };
    },
    [load]
  );

  return { households, loading, error, reload: load, createHousehold };
}
