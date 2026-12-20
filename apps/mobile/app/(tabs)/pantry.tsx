import React, { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  findExpiredItems,
  findExpiringItems,
  formatExpiryLabel,
  formatQuantity,
  getExpiryStatus,
} from '@komora/shared';
import { useHouseholdContext } from '../../lib/householdContext';
import { useMobilePantry } from '../../lib/hooks/useMobilePantry';
import { useThemeColors } from '../../lib/theme';

export default function PantryTabScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { activeHousehold } = useHouseholdContext();
  const { items, loading, reload } = useMobilePantry(activeHousehold?.id ?? null);

  const { expiredCount, expiringSoonCount } = useMemo(
    () => ({
      expiredCount: findExpiredItems(items).length,
      expiringSoonCount: findExpiringItems(items).length,
    }),
    [items]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Pressable
        onPress={() => router.push('/scanner')}
        style={[styles.scanButton, { backgroundColor: colors.primary }]}
      >
        <Text allowFontScaling style={styles.scanButtonText}>
          📷 Сканувати штрихкод у комору
        </Text>
      </Pressable>

      {(expiredCount > 0 || expiringSoonCount > 0) && (
        <View style={[styles.alertBanner, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
          <Text allowFontScaling style={{ color: colors.warning, fontWeight: '700', fontSize: 14 }}>
            {expiredCount > 0 ? `Прострочено: ${expiredCount}. ` : ''}
            {expiringSoonCount > 0 ? `Спливає протягом 3 днів: ${expiringSoonCount}.` : ''}
          </Text>
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={
          <View style={[styles.empty, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 16 }}>
              У коморі ще немає запасів
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const status = getExpiryStatus(item.expires_on);
          const bg =
            status === 'expired'
              ? colors.dangerSoft
              : status === 'expiring_soon'
                ? colors.warningSoft
                : colors.surface;
          const badgeColor =
            status === 'expired'
              ? colors.danger
              : status === 'expiring_soon'
                ? colors.warning
                : colors.textMuted;

          return (
            <View style={[styles.card, { backgroundColor: bg, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Text allowFontScaling style={[styles.name, { color: colors.text }]}>
                  {item.name}
                </Text>
                <Text allowFontScaling style={[styles.qty, { color: colors.primary }]}>
                  {formatQuantity(Number(item.quantity), item.unit)}
                </Text>
              </View>
              <Text allowFontScaling style={[styles.expiry, { color: badgeColor }]}>
                {formatExpiryLabel(item.expires_on)}
              </Text>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  scanButton: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  scanButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
  alertBanner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 17,
    fontWeight: '600',
    flex: 1,
  },
  qty: {
    fontSize: 16,
    fontWeight: '700',
  },
  expiry: {
    fontSize: 14,
    fontWeight: '500',
  },
  empty: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 32,
    alignItems: 'center',
  },
});
