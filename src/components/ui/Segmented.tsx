import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, minTouchSize, radius } from '@/constants/theme';

type Props<T extends string> = { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string };

/** Seletor de opções lado a lado (abas internas), com área de toque de 48dp. */
export function Segmented<T extends string>({ value, options, onChange, label }: Props<T>) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.wrap}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.item, selected && styles.selected]}>
            <Text style={[styles.text, selected && styles.selectedText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 3 },
  item: { flex: 1, minHeight: minTouchSize - 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  selected: { backgroundColor: colors.primary },
  text: { fontSize: font.md, fontWeight: '600', color: colors.text },
  selectedText: { color: colors.primaryText },
});
