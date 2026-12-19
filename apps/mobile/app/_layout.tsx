import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { HouseholdProvider } from '../lib/householdContext';
import { useThemeColors } from '../lib/theme';

export default function RootLayout() {
  const colors = useThemeColors();

  return (
    <HouseholdProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Вхід у Komora', headerShown: false }} />
        <Stack.Screen name="list/[listId]" options={{ title: 'У магазині' }} />
        <Stack.Screen name="scanner" options={{ title: 'Сканер штрихкоду' }} />
        <Stack.Screen name="notifications" options={{ title: 'Сповіщення' }} />
      </Stack>
    </HouseholdProvider>
  );
}
