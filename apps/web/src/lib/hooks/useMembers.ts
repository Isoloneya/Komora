'use client';

import { useCallback, useEffect, useState } from 'react';
import { mapSupabaseError, type HouseholdMember, type Invite, type Role } from '@komora/shared';
import { getSupabaseClient, isSupabaseConfigured } from '../supabase';

export function useMembers(householdId: string) {
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [myRole, setMyRole] = useState<Role | null>(null);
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

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: memberRows, error: membersError } = await supabase
      .from('household_members')
      .select('household_id, user_id, role, joined_at, profiles (email, full_name)')
      .eq('household_id', householdId)
      .order('joined_at', { ascending: true });

    if (membersError) {
      setError(mapSupabaseError(membersError));
      setLoading(false);
      return;
    }

    const mapped: HouseholdMember[] = (memberRows ?? []).map((row) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        household_id: row.household_id as string,
        user_id: row.user_id as string,
        role: row.role as Role,
        joined_at: row.joined_at as string,
        profile: (prof as { email: string | null; full_name: string | null } | null) ?? null,
      };
    });

    setMembers(mapped);

    const mine = mapped.find((m) => m.user_id === user?.id);
    const role = mine?.role ?? null;
    setMyRole(role);

    if (role === 'owner') {
      const { data: inviteRows } = await supabase
        .from('invites')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false });
      setInvites((inviteRows ?? []) as Invite[]);
    } else {
      setInvites([]);
    }

    setLoading(false);
  }, [householdId]);

  useEffect(() => {
    void load();
  }, [load]);

  const createInvite = useCallback(async (): Promise<{ invite: Invite | null; error: string | null }> => {
    const supabase = getSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { invite: null, error: 'Необхідно увійти в акаунт.' };

    const { data, error: insertError } = await supabase
      .from('invites')
      .insert({
        household_id: householdId,
        created_by: user.id,
      })
      .select('*')
      .single();

    if (insertError) {
      return { invite: null, error: mapSupabaseError(insertError) };
    }

    const created = data as Invite;
    setInvites((prev) => [created, ...prev]);
    return { invite: created, error: null };
  }, [householdId]);

  const removeMember = useCallback(
    async (userId: string): Promise<string | null> => {
      const supabase = getSupabaseClient();
      const { error: delError } = await supabase
        .from('household_members')
        .delete()
        .eq('household_id', householdId)
        .eq('user_id', userId);

      if (delError) {
        return mapSupabaseError(delError);
      }
      setMembers((prev) => prev.filter((m) => m.user_id !== userId));
      return null;
    },
    [householdId]
  );

  const revokeInvite = useCallback(async (inviteId: string): Promise<string | null> => {
    const supabase = getSupabaseClient();
    const { error: delError } = await supabase.from('invites').delete().eq('id', inviteId);
    if (delError) return mapSupabaseError(delError);
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    return null;
  }, []);

  return {
    members,
    invites,
    myRole,
    isOwner: myRole === 'owner',
    loading,
    error,
    reload: load,
    createInvite,
    removeMember,
    revokeInvite,
  };
}
