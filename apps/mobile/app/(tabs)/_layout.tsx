import React, { useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { useHouseholdContext } from '../../lib/householdContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useThemeColors } from '../../lib/theme';

/**
 * Нижня навігація Mobile: «Списки», «Комора», «Дім» (AC-03)
 */
export default function TabsLayout() {
  const router = useRouter();
  const colors = useThemeColors();
  const { user, authLoading } = useHouseholdContext();

  useEffect(() => {
    if (!authLoading && isSupabaseConfigured && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingBottom: 8,
        },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Списки',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>🛒</Text>,
        }}
      />
      <Tabs.Screen
        name="pantry"
        options={{
          title: 'Комора',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>📦</Text>,
        }}
      />
      <Tabs.Screen
        name="home"
        options={{
          title: 'Дім',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>🏠</Text>,
        }}
      />
    </Tabs>
  );
}
