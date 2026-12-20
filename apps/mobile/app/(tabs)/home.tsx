import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { householdSchema, mapSupabaseError } from '@komora/shared';
import { useHouseholdContext } from '../../lib/householdContext';
import { supabase } from '../../lib/supabase';
import { useThemeColors } from '../../lib/theme';

export default function HomeTabScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { user, households, activeHousehold, setActiveHouseholdId, reloadHouseholds, signOut } =
    useHouseholdContext();

  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreateHousehold = async () => {
    setError(null);
    const parsed = householdSchema.safeParse({ name: newName });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Введіть назву');
      return;
    }

    setCreating(true);
    const { data, error: rpcError } = await supabase.rpc('create_household', {
      p_name: parsed.data.name,
    });
    setCreating(false);

    if (rpcError) {
      setError(mapSupabaseError(rpcError));
      return;
    }

    setNewName('');
    await reloadHouseholds();
    if (data && typeof data === 'object' && 'id' in data) {
      setActiveHouseholdId(String((data as { id: string }).id));
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text allowFontScaling style={[styles.sectionTitle, { color: colors.textMuted }]}>
        ДОМОГОСПОДАРСТВА
      </Text>

      <View style={[styles.createBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TextInput
          allowFontScaling
          value={newName}
          onChangeText={setNewName}
          placeholder="Нове домогосподарство"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
        />
        <Pressable
          onPress={handleCreateHousehold}
          disabled={creating}
          style={[styles.createBtn, { backgroundColor: colors.primary, opacity: creating ? 0.6 : 1 }]}
        >
          <Text allowFontScaling style={styles.createBtnText}>
            +
          </Text>
        </Pressable>
      </View>

      {error && (
        <Text allowFontScaling style={{ color: colors.danger, fontSize: 14 }}>
          {error}
        </Text>
      )}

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
  createBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 8,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  createBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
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
