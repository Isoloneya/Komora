import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { ShoppingList } from '@komora/shared';
import { useHouseholdContext } from '../../lib/householdContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useThemeColors } from '../../lib/theme';

export default function ListsTabScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { activeHousehold } = useHouseholdContext();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !activeHousehold) {
      setLists([]);
      return;
    }
    setRefreshing(true);
    const { data } = await supabase
      .from('lists')
      .select('*')
      .eq('household_id', activeHousehold.id)
      .order('created_at', { ascending: true });
    setLists((data ?? []) as ShoppingList[]);
    setRefreshing(false);
  }, [activeHousehold]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text allowFontScaling style={[styles.subtitle, { color: colors.textMuted }]}>
        {activeHousehold ? `Дім: ${activeHousehold.name}` : 'Оберіть домогосподарство у вкладці «Дім»'}
      </Text>

      <FlatList
        data={lists}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={
          <View style={[styles.empty, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 16 }}>
              Списків покупок ще немає
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/list/${item.id}`)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text allowFontScaling style={[styles.cardTitle, { color: colors.text }]}>
              {item.name}
            </Text>
            <Text allowFontScaling style={{ color: colors.primary, fontSize: 15, fontWeight: '600' }}>
              Режим «У магазині» →
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    marginBottom: 12,
    gap: 6,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  empty: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 32,
    alignItems: 'center',
  },
});
