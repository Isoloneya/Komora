import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useHouseholdContext } from '../../lib/householdContext';
import { useThemeColors } from '../../lib/theme';

export default function HomeTabScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { user, households, activeHousehold, setActiveHouseholdId, signOut } =
    useHouseholdContext();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text allowFontScaling style={[styles.sectionTitle, { color: colors.textMuted }]}>
        ДОМОГОСПОДАРСТВА
      </Text>

      {households.map((hh) => {
        const selected = hh.id === activeHousehold?.id;
        return (
          <Pressable
            key={hh.id}
            onPress={() => setActiveHouseholdId(hh.id)}
            style={[
              styles.card,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}
          >
            <Text allowFontScaling style={[styles.cardTitle, { color: colors.text }]}>
              {hh.name}
            </Text>
            <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 14 }}>
              {hh.role === 'owner' ? 'Власник' : 'Учасник'} {selected ? '· Активне' : ''}
            </Text>
          </Pressable>
        );
      })}

      <Text allowFontScaling style={[styles.sectionTitle, { color: colors.textMuted, marginTop: 16 }]}>
        НАЛАШТУВАННЯ
      </Text>

      <Pressable
        onPress={() => router.push('/notifications')}
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Text allowFontScaling style={[styles.cardTitle, { color: colors.text }]}>
          🔔 Сповіщення про строки придатності
        </Text>
        <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 14 }}>
          Нагадування за 3 дні до закінчення строку
        </Text>
      </Pressable>

      {user && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 14 }}>
            Акаунт: {user.email}
          </Text>
        </View>
      )}

      <Pressable
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
        style={[styles.logoutButton, { borderColor: colors.danger }]}
      >
        <Text allowFontScaling style={{ color: colors.danger, fontSize: 16, fontWeight: '700' }}>
          Вийти з акаунту
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 10 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
    gap: 4,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  logoutButton: {
    marginTop: 16,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
});
