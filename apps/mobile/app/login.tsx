import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { loginSchema, mapSupabaseError } from '@komora/shared';
import { supabase } from '../lib/supabase';
import { useThemeColors } from '../lib/theme';

export default function MobileLoginScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Перевірте введені дані');
      return;
    }

    setSubmitting(true);
    const { error: authError } = await supabase.auth.signInWithPassword(parsed.data);
    setSubmitting(false);

    if (authError) {
      setError(mapSupabaseError(authError));
      return;
    }

    router.replace('/(tabs)');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text allowFontScaling style={[styles.brand, { color: colors.primary }]}>
          Komora
        </Text>
        <Text allowFontScaling style={[styles.subtitle, { color: colors.textMuted }]}>
          Спільні списки покупок і комора
        </Text>

        {error && (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
            <Text allowFontScaling style={{ color: colors.danger, fontSize: 14 }}>
              {error}
            </Text>
          </View>
        )}

        <TextInput
          allowFontScaling
          value={email}
          onChangeText={setEmail}
          placeholder="Електронна пошта"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
          ]}
        />

        <TextInput
          allowFontScaling
          value={password}
          onChangeText={setPassword}
          placeholder="Пароль"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
          ]}
        />

        <Pressable
          onPress={handleLogin}
          disabled={submitting}
          style={[styles.button, { backgroundColor: colors.primary, opacity: submitting ? 0.6 : 1 }]}
        >
          <Text allowFontScaling style={styles.buttonText}>
            {submitting ? 'Вхід...' : 'Увійти'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 14,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 8,
  },
  errorBox: {
    padding: 12,
    borderRadius: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
  },
  button: {
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
});
