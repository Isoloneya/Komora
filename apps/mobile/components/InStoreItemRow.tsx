import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatQuantity, type ListItem } from '@komora/shared';
import { useThemeColors } from '../lib/theme';

interface InStoreItemRowProps {
  item: ListItem;
  onToggle: (item: ListItem) => void;
}

/**
 * Великий елемент відмітки для режиму «у магазині» (AC-03).
 * Підтримує темну тему та системне масштабування шрифтів (allowFontScaling).
 */
export function InStoreItemRow({ item, onToggle }: InStoreItemRowProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={() => onToggle(item)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: item.checked }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: item.checked ? colors.border : colors.primary,
          opacity: pressed ? 0.75 : item.checked ? 0.65 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.checkbox,
          {
            borderColor: item.checked ? colors.primary : colors.textMuted,
            backgroundColor: item.checked ? colors.primary : 'transparent',
          },
        ]}
      >
        {item.checked && (
          <Text style={styles.checkmark} allowFontScaling>
            ✓
          </Text>
        )}
      </View>

      <View style={styles.content}>
        <Text
          allowFontScaling
          style={[
            styles.name,
            {
              color: item.checked ? colors.textMuted : colors.text,
              textDecorationLine: item.checked ? 'line-through' : 'none',
            },
          ]}
        >
          {item.name}
        </Text>
        <Text allowFontScaling style={[styles.meta, { color: colors.textMuted }]}>
          {formatQuantity(Number(item.quantity), item.unit)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    marginBottom: 10,
    gap: 14,
  },
  checkbox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
  },
  meta: {
    marginTop: 2,
    fontSize: 14,
  },
});
