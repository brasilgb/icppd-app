import { StyleSheet, Text, View } from 'react-native';

import { colors, font, spacing } from '@/constants/theme';
import type { ConfirmationStatus } from '@/lib/types';

const PALETTE: Record<ConfirmationStatus | 'info', { bg: string; fg: string }> = {
  pending: { bg: '#FEF3C7', fg: '#92400E' },
  confirmed: { bg: '#DCFCE7', fg: '#166534' },
  unavailable: { bg: colors.dangerSurface, fg: colors.danger },
  cancelled: { bg: '#F1F0EE', fg: colors.muted },
  info: { bg: colors.goldLight, fg: colors.goldDark },
};

export function StatusPill({ status, label }: { status: ConfirmationStatus | 'info'; label: string }) {
  const palette = PALETTE[status];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  text: { fontSize: font.sm, fontWeight: '600' },
});
