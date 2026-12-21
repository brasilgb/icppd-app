import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, font, minTouchSize, radius, spacing } from '@/constants/theme';

/** Instância do campo (ex.: para focar com ref.current?.focus()). */
export type TextFieldHandle = ComponentRef<typeof TextInput>;

type Props = TextInputProps & {
  label: string;
  error?: string;
  /** Campo de senha com botão Mostrar/Ocultar. */
  secret?: boolean;
  ref?: Ref<TextFieldHandle>;
};

export function TextField({ label, error, secret = false, ...props }: Props) {
  const [hidden, setHidden] = useState(secret);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused, !!error && styles.boxError]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          style={styles.input}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          {...props}
        />
        {secret && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}
            onPress={() => setHidden((v) => !v)}
            hitSlop={8}
            style={styles.toggle}>
            <Text style={styles.toggleText}>{hidden ? 'Mostrar' : 'Ocultar'}</Text>
          </Pressable>
        )}
      </View>
      {!!error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { fontSize: font.md, fontWeight: '600', color: colors.text },
  box: {
    minHeight: minTouchSize + 4,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  boxFocused: { borderColor: colors.gold },
  boxError: { borderColor: colors.danger },
  input: { flex: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: font.lg, color: colors.text },
  toggle: { minHeight: minTouchSize, justifyContent: 'center', paddingHorizontal: spacing.md },
  toggleText: { fontSize: font.md, fontWeight: '600', color: colors.goldDark },
  error: { fontSize: font.sm, color: colors.danger },
});
