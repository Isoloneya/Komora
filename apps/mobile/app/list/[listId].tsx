import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { quickAddListItemSchema, type ListItem } from '@komora/shared';
import { InStoreItemRow } from '../../components/InStoreItemRow';
import { useMobileListItems } from '../../lib/hooks/useMobileListItems';
import { useThemeColors } from '../../lib/theme';

/**
 * Режим «у магазині» з великими елементами відмітки, групуванням за категоріями
 * та миттєвою синхронізацією через Realtime (AC-02, AC-03).
 */
export default function InStoreListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const colors = useThemeColors();
  const { items, loading, error, pendingCount, reload, flushQueue, toggleItem, addQuickItem } =
    useMobileListItems(listId ?? '');

  const [quickName, setQuickName] = useState('');

  const { groupedActive, checkedItems } = useMemo(() => {
    const active = items.filter((i) => !i.checked);
    const checked = items.filter((i) => i.checked);
    const map = new Map<string, ListItem[]>();

    for (const item of active) {
      const cat = item.category || 'Інше';
      const bucket = map.get(cat) ?? [];
      bucket.push(item);
      map.set(cat, bucket);
    }

    return {
      groupedActive: Array.from(map.entries()),
      checkedItems: checked,
    };
  }, [items]);

  const handleQuickAdd = async () => {
    const parsed = quickAddListItemSchema.safeParse({ name: quickName });
    if (!parsed.success) return;
    const err = await addQuickItem(parsed.data.name);
    if (!err) setQuickName('');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.quickBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TextInput
          allowFontScaling
          value={quickName}
          onChangeText={setQuickName}
          onSubmitEditing={handleQuickAdd}
          returnKeyType="done"
          placeholder="Швидко додати товар..."
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
        />
        <Pressable
          onPress={handleQuickAdd}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Text allowFontScaling style={styles.addBtnText}>
            +
          </Text>
        </Pressable>
      </View>

      {pendingCount > 0 && (
        <Pressable
          onPress={flushQueue}
          style={[styles.banner, { backgroundColor: colors.warningSoft }]}
        >
          <Text allowFontScaling style={{ color: colors.warning, fontSize: 14, fontWeight: '600' }}>
            Офлайн-черга: {pendingCount}. Натисніть для синхронізації.
          </Text>
        </Pressable>
      )}

      {error && (
        <View style={[styles.banner, { backgroundColor: colors.dangerSoft }]}>
          <Text allowFontScaling style={{ color: colors.danger, fontSize: 14 }}>
            {error}
          </Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
      >
        {groupedActive.map(([category, catItems]) => (
          <View key={category} style={styles.section}>
            <Text allowFontScaling style={[styles.sectionTitle, { color: colors.textMuted }]}>
              {category.toUpperCase()} ({catItems.length})
            </Text>
            {catItems.map((item) => (
              <InStoreItemRow key={item.id} item={item} onToggle={toggleItem} />
            ))}
          </View>
        ))}

        {checkedItems.length > 0 && (
          <View style={styles.section}>
            <Text allowFontScaling style={[styles.sectionTitle, { color: colors.textMuted }]}>
              КУПЛЕНО ({checkedItems.length})
            </Text>
            {checkedItems.map((item) => (
              <InStoreItemRow key={item.id} item={item} onToggle={toggleItem} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  quickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    marginBottom: 8,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '700',
  },
  banner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 8,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
});
