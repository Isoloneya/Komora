import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import {
  lookupBarcodeOpenFoodFacts,
  pantryItemSchema,
  UNITS,
  type Unit,
} from '@komora/shared';
import { useHouseholdContext } from '../lib/householdContext';
import { useMobilePantry } from '../lib/hooks/useMobilePantry';
import { useThemeColors } from '../lib/theme';

/**
 * Сканер штрихкоду з пошуком у Open Food Facts та ручним резервом (AC-01, AC-06, AC-11, AC-13)
 */
export default function ScannerScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [permission, requestPermission] = useCameraPermissions();
  const { activeHousehold } = useHouseholdContext();
  const { addItem } = useMobilePantry(activeHousehold?.id ?? null);

  const [scanned, setScanned] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<Unit>('шт');
  const [expiresOn, setExpiresOn] = useState('');
  const [minQuantity, setMinQuantity] = useState('0');
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleBarcodeScanned = async (result: BarcodeScanningResult) => {
    if (scanned) return;
    setScanned(true);
    setBarcode(result.data);
    setHint('Пошук продукту в Open Food Facts...');

    const lookup = await lookupBarcodeOpenFoodFacts(result.data);
    if (lookup.found && lookup.name) {
      setName(lookup.name);
      setHint('Назву підставлено автоматично (можна змінити).');
    } else if (lookup.rateLimited) {
      setHint('Забагато запитів. Введіть назву вручну.');
    } else {
      // Штрихкод не знайдено: форма відкривається порожньою для ручного введення (AC-13)
      setName('');
      setHint('Продукт не знайдено в базі — введіть назву вручну.');
    }
  };

  const handleSave = async () => {
    setError(null);
    const parsed = pantryItemSchema.safeParse({
      name,
      quantity,
      unit,
      expires_on: expiresOn,
      min_quantity: minQuantity,
      barcode,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Перевірте введені поля');
      return;
    }

    setSaving(true);
    const err = await addItem(parsed.data);
    setSaving(false);

    if (err) {
      setError(err);
      return;
    }
    router.back();
  };

  if (!permission) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text allowFontScaling style={[styles.permText, { color: colors.text }]}>
          Потрібен доступ до камери для сканування штрихкодів.
        </Text>
        <Pressable
          onPress={requestPermission}
          style={[styles.button, { backgroundColor: colors.primary }]}
        >
          <Text allowFontScaling style={styles.buttonText}>
            Надати доступ
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {!scanned ? (
        <View style={styles.cameraWrapper}>
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8'] }}
            onBarcodeScanned={handleBarcodeScanned}
          />
          <Text allowFontScaling style={[styles.cameraHint, { color: colors.textMuted }]}>
            Наведіть камеру на штрихкод (EAN-8 або EAN-13)
          </Text>
        </View>
      ) : (
        <View style={[styles.form, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text allowFontScaling style={[styles.title, { color: colors.text }]}>
            Штрихкод: {barcode}
          </Text>
          {hint && (
            <Text allowFontScaling style={{ color: colors.textMuted, fontSize: 14 }}>
              {hint}
            </Text>
          )}
          {error && (
            <Text allowFontScaling style={{ color: colors.danger, fontSize: 14 }}>
              {error}
            </Text>
          )}

          <TextInput
            allowFontScaling
            value={name}
            onChangeText={setName}
            placeholder="Назва продукту *"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />

          <TextInput
            allowFontScaling
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            placeholder="Кількість"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />

          <View style={styles.unitRow}>
            {UNITS.map((u) => (
              <Pressable
                key={u}
                onPress={() => setUnit(u)}
                style={[
                  styles.unitChip,
                  {
                    backgroundColor: unit === u ? colors.primary : colors.background,
                    borderColor: unit === u ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  allowFontScaling
                  style={{ color: unit === u ? '#ffffff' : colors.text, fontWeight: '600' }}
                >
                  {u}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            allowFontScaling
            value={expiresOn}
            onChangeText={setExpiresOn}
            placeholder="Строк придатності (РРРР-ММ-ДД)"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />

          <TextInput
            allowFontScaling
            value={minQuantity}
            onChangeText={setMinQuantity}
            keyboardType="decimal-pad"
            placeholder="Мінімальний запас (для автопоповнення)"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={[styles.button, { backgroundColor: colors.primary }]}
          >
            <Text allowFontScaling style={styles.buttonText}>
              {saving ? 'Збереження...' : 'Додати в комору'}
            </Text>
          </Pressable>

          <Pressable onPress={() => setScanned(false)} style={styles.rescan}>
            <Text allowFontScaling style={{ color: colors.primary, fontWeight: '600' }}>
              Сканувати інший штрихкод
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  permText: { fontSize: 16, textAlign: 'center' },
  cameraWrapper: { gap: 12 },
  camera: { width: '100%', height: 360, borderRadius: 20, overflow: 'hidden' },
  cameraHint: { textAlign: 'center', fontSize: 15 },
  form: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  button: {
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  rescan: { alignItems: 'center', paddingVertical: 8 },
});
