import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { listSchema, mapSupabaseError, type ShoppingList } from '@komora/shared';
import { useHouseholdContext } from '../../lib/householdContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useThemeColors } from '../../lib/theme';

export default function ListsTabScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { activeHousehold } = useHouseholdContext();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !activeHousehold) {
      setLists([]);
      return;
    }
    setRefreshing(true);
    const { data, error: queryError } = await supabase
      .from('lists')
      .select('*')
      .eq('household_id', activeHousehold.id)
      .order('created_at', { ascending: true });
    if (queryError) {
      setError(mapSupabaseError(queryError));
    } else {
      setLists((data ?? []) as ShoppingList[]);
    }
    setRefreshing(false);
  }, [activeHousehold]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateList = async () => {
    if (!activeHousehold) return;
    setError(null);
    const parsed = listSchema.safeParse({ name: newListName });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Введіть назву списку');
      return;
    }

    const { data, error: insertError } = await supabase
      .from('lists')
      .insert({ household_id: activeHousehold.id, name: parsed.data.name })
      .select('*')
      .single();

    if (insertError) {
      setError(mapSupabaseError(insertError));
      return;
    }
    setLists((prev) => [...prev, data as ShoppingList]);
    setNewListName('');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text allowFontScaling style={[styles.subtitle, { color: colors.textMuted }]}>
        {activeHousehold ? `Дім: ${activeHousehold.name}` : 'Оберіть домогосподарство у вкладці «Дім»'}
      </Text>

      {activeHousehold && (
        <View style={[styles.createBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TextInput
            allowFontScaling
            value={newListName}
            onChangeText={setNewListName}
            onSubmitEditing={handleCreateList}
            returnKeyType="done"
            placeholder="Новий список покупок"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text }]}
          />
          <Pressable
            onPress={handleCreateList}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Text allowFontScaling style={styles.addBtnText}>
              +
            </Text>
          </Pressable>
        </View>
      )}

      {error && (
        <Text allowFontScaling style={{ color: colors.danger, fontSize: 14, marginBottom: 8 }}>
          {error}
        </Text>
      )}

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
    marginBottom: 10,
  },
  createBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    marginBottom: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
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
