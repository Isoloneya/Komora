import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Household, Role } from '@komora/shared';
import { isSupabaseConfigured, supabase } from './supabase';

export interface MobileHousehold extends Household {
  role: Role;
}

interface HouseholdContextValue {
  user: User | null;
  session: Session | null;
  authLoading: boolean;
  households: MobileHousehold[];
  activeHousehold: MobileHousehold | null;
  setActiveHouseholdId: (id: string) => void;
  reloadHouseholds: () => Promise<void>;
  signOut: () => Promise<void>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [households, setHouseholds] = useState<MobileHousehold[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const reloadHouseholds = useCallback(async () => {
    if (!isSupabaseConfigured || !session?.user) {
      setHouseholds([]);
      return;
    }

    const { data } = await supabase
      .from('household_members')
      .select('role, households (id, name, created_by, created_at)')
      .eq('user_id', session.user.id)
      .order('joined_at', { ascending: true });

    const mapped: MobileHousehold[] = (data ?? [])
      .map((row) => {
        const hh = Array.isArray(row.households) ? row.households[0] : row.households;
        if (!hh) return null;
        return { ...(hh as Household), role: row.role as Role };
      })
      .filter((x): x is MobileHousehold => x !== null);

    setHouseholds(mapped);
    if (mapped.length > 0 && (!activeId || !mapped.some((h) => h.id === activeId))) {
      setActiveId(mapped[0].id);
    }
  }, [session?.user, activeId]);

  useEffect(() => {
    void reloadHouseholds();
  }, [reloadHouseholds]);

  const activeHousehold = households.find((h) => h.id === activeId) ?? households[0] ?? null;

  const signOut = async () => {
    await supabase.auth.signOut();
    setHouseholds([]);
    setActiveId(null);
  };

  return (
    <HouseholdContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        authLoading,
        households,
        activeHousehold,
        setActiveHouseholdId: setActiveId,
        reloadHouseholds,
        signOut,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHouseholdContext(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext);
  if (!ctx) {
    throw new Error('useHouseholdContext must be used inside HouseholdProvider');
  }
  return ctx;
}
