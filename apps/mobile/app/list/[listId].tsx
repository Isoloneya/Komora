import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { expiresOnSchema, quickAddListItemSchema, type ListItem } from '@komora/shared';
import { InStoreItemRow } from '../../components/InStoreItemRow';
import { useMobileListItems } from '../../lib/hooks/useMobileListItems';
import { useThemeColors } from '../../lib/theme';

export default function InStoreListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const colors = useThemeColors();
  const {
    items,
    loading,
    error,
    pendingCount,
    reload,
    flushQueue,
    toggleItem,
    addQuickItem,
    moveToPantry,
  } = useMobileListItems(listId ?? '');

  const [quickName, setQuickName] = useState('');
  const [moveTarget, setMoveTarget] = useState<ListItem | null>(null);
  const [moveExpiry, setMoveExpiry] = useState('');
  const [moveError, setMoveError] = useState<string | null>(null);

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

  const handleConfirmMove = async () => {
    if (!moveTarget) return;
    setMoveError(null);
    const parsed = expiresOnSchema.safeParse(moveExpiry);
    if (!parsed.success) {
      setMoveError(parsed.error.issues[0]?.message ?? 'Некоректна дата');
      return;
    }
    const err = await moveToPantry(moveTarget.id, parsed.data);
    if (err) {
      setMoveError(err);
      return;
    }
    setMoveTarget(null);
    setMoveExpiry('');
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
              <View key={item.id} style={styles.checkedGroup}>
                <InStoreItemRow item={item} onToggle={toggleItem} />
                <Pressable
                  onPress={() => {
                    setMoveTarget(item);
                    setMoveExpiry('');
                    setMoveError(null);
                  }}
                  style={[
                    styles.moveBtn,
                    { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                  ]}
                >
                  <Text
                    allowFontScaling
                    style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}
                  >
                    📦 Перенести в комору
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={moveTarget !== null} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text allowFontScaling style={[styles.modalTitle, { color: colors.text }]}>
              Перенести в комору
            </Text>
            <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 15 }}>
              {moveTarget?.name}
            </Text>
            <TextInput
              allowFontScaling
              value={moveExpiry}
              onChangeText={setMoveExpiry}
              placeholder="Строк придатності (РРРР-ММ-ДД)"
              placeholderTextColor={colors.textMuted}
              style={[styles.modalInput, { color: colors.text, borderColor: colors.border }]}
            />
            {moveError && (
              <Text allowFontScaling style={{ color: colors.danger, fontSize: 13 }}>
                {moveError}
              </Text>
            )}
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setMoveTarget(null)}
                style={[styles.modalBtn, { borderColor: colors.border, borderWidth: 1 }]}
              >
                <Text allowFontScaling style={{ color: colors.text, fontWeight: '600' }}>
                  Скасувати
                </Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmMove}
                style={[styles.modalBtn, { backgroundColor: colors.primary }]}
              >
                <Text allowFontScaling style={{ color: '#ffffff', fontWeight: '700' }}>
                  Перенести
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  checkedGroup: {
    marginBottom: 8,
  },
  moveBtn: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  modalBtn: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
