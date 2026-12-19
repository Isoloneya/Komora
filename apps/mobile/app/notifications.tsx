import React, { useState } from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useHouseholdContext } from '../lib/householdContext';
import { supabase } from '../lib/supabase';
import { useThemeColors } from '../lib/theme';

/**
 * Екран налаштувань push-сповіщень про товари, строк яких спливає за 3 дні (AC-01, AC-03)
 */
export default function NotificationsScreen() {
  const colors = useThemeColors();
  const { user } = useHouseholdContext();
  const [enabled, setEnabled] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleToggle = async (nextValue: boolean) => {
    setEnabled(nextValue);
    setStatusMessage(null);

    if (!user) {
      setStatusMessage('Увійдіть в акаунт для збереження налаштувань.');
      return;
    }

    if (nextValue) {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        setEnabled(false);
        setStatusMessage('Дозвіл на сповіщення не надано.');
        return;
      }

      try {
        const tokenData = await Notifications.getExpoPushTokenAsync();
        await supabase.from('push_tokens').upsert(
          {
            user_id: user.id,
            token: tokenData.data,
            platform: Platform.OS === 'ios' ? 'ios' : 'android',
            notifications_enabled: true,
          },
          { onConflict: 'user_id,token' }
        );
        setStatusMessage('Сповіщення увімкнено. Щоденна перевірка активна.');
      } catch {
        setStatusMessage('Токен push доступний на фізичному пристрої (Expo EAS).');
      }
    } else {
      await supabase
        .from('push_tokens')
        .update({ notifications_enabled: false })
        .eq('user_id', user.id);
      setStatusMessage('Сповіщення вимкнено.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <View style={styles.textBlock}>
            <Text allowFontScaling style={[styles.title, { color: colors.text }]}>
              Сповіщення про строки
            </Text>
            <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 14 }}>
              Щоденне нагадування про продукти, строк придатності яких спливає протягом 3 днів.
            </Text>
          </View>
          <Switch value={enabled} onValueChange={handleToggle} />
        </View>

        {statusMessage && (
          <Text allowFontScaling style={{ color: colors.primary, fontSize: 14, marginTop: 12 }}>
            {statusMessage}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  card: { borderRadius: 16, borderWidth: 1, padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  textBlock: { flex: 1, gap: 4 },
  title: { fontSize: 17, fontWeight: '600' },
});
