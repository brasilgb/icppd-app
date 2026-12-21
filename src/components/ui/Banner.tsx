import { StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, spacing } from '@/constants/theme';

type Props = { message: string; tone?: 'error' | 'info'; children?: React.ReactNode };

/** Aviso em destaque, lido pelo leitor de tela assim que aparece. */
export function Banner({ message, tone = 'error', children }: Props) {
  const palette = tone === 'error' ? { bg: colors.dangerSurface, fg: colors.danger } : { bg: colors.infoSurface, fg: colors.info };

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.box, { backgroundColor: palette.bg, borderLeftColor: palette.fg }]}>
      <Text style={[styles.text, { color: palette.fg }]}>{message}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderLeftWidth: 4, borderRadius: radius.sm, padding: spacing.md, gap: spacing.sm },
  text: { fontSize: font.md, lineHeight: 21 },
});
