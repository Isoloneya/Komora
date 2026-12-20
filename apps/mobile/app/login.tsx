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
import {
  loginSchema,
  mapSupabaseError,
  registerSchema,
  resetPasswordSchema,
} from '@komora/shared';
import { supabase } from '../lib/supabase';
import { useThemeColors } from '../lib/theme';

type AuthMode = 'login' | 'register' | 'reset';

export default function MobileLoginScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setInfo(null);

    if (mode === 'login') {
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
      return;
    }

    if (mode === 'register') {
      const parsed = registerSchema.safeParse({ fullName, email, password, confirmPassword });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Перевірте введені дані');
        return;
      }

      setSubmitting(true);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { data: { full_name: parsed.data.fullName } },
      });
      setSubmitting(false);

      if (signUpError) {
        setError(mapSupabaseError(signUpError));
        return;
      }

      if (data.session) {
        router.replace('/(tabs)');
      } else {
        setInfo('Реєстрація успішна. Підтвердіть електронну пошту за посиланням із листа.');
      }
      return;
    }

    const parsed = resetPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Введіть коректну пошту');
      return;
    }

    setSubmitting(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(parsed.data.email);
    setSubmitting(false);

    if (resetError) {
      setError(mapSupabaseError(resetError));
      return;
    }
    setInfo('Інструкцію для скидання пароля надіслано на пошту.');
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

        <View style={styles.modeRow}>
          {(
            [
              ['login', 'Вхід'],
              ['register', 'Реєстрація'],
              ['reset', 'Пароль'],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              onPress={() => {
                setMode(key);
                setError(null);
                setInfo(null);
              }}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: mode === key ? colors.primarySoft : 'transparent',
                  borderColor: mode === key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                allowFontScaling
                style={{
                  color: mode === key ? colors.primary : colors.textMuted,
                  fontWeight: '600',
                  fontSize: 13,
                }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {error && (
          <View style={[styles.messageBox, { backgroundColor: colors.dangerSoft }]}>
            <Text allowFontScaling style={{ color: colors.danger, fontSize: 14 }}>
              {error}
            </Text>
          </View>
        )}

        {info && (
          <View style={[styles.messageBox, { backgroundColor: colors.primarySoft }]}>
            <Text allowFontScaling style={{ color: colors.primary, fontSize: 14 }}>
              {info}
            </Text>
          </View>
        )}

        {mode === 'register' && (
          <TextInput
            allowFontScaling
            value={fullName}
            onChangeText={setFullName}
            placeholder="Імʼя"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          />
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

        {mode !== 'reset' && (
          <TextInput
            allowFontScaling
            value={password}
            onChangeText={setPassword}
            placeholder="Пароль"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          />
        )}

        {mode === 'register' && (
          <TextInput
            allowFontScaling
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Підтвердження пароля"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          />
        )}

        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          style={[styles.button, { backgroundColor: colors.primary, opacity: submitting ? 0.6 : 1 }]}
        >
          <Text allowFontScaling style={styles.buttonText}>
            {submitting
              ? 'Обробка...'
              : mode === 'login'
                ? 'Увійти'
                : mode === 'register'
                  ? 'Зареєструватися'
                  : 'Надіслати лист'}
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
    gap: 12,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4,
  },
  modeBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  messageBox: {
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
