import { Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { colors, font, minTouchSize, radius, spacing } from '@/constants/theme';

export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

type SectionProps = { title: string; children: React.ReactNode; action?: React.ReactNode };

/** Bloco com título, usado nas telas iniciais e no perfil. */
export function Section({ title, children, action }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

type RowProps = { title: string; subtitle?: string; onPress?: () => void; right?: string; selected?: boolean };

/** Linha tocável de lista (menu, congregações). */
export function ListRow({ title, subtitle, onPress, right, selected }: RowProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected !== undefined ? { selected } : undefined}
      accessibilityLabel={[title, subtitle, right].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, selected && styles.rowSelected, pressed && { opacity: 0.7 }]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.rowSubtitle}>{subtitle}</Text>}
      </View>
      {!!right && <Text style={styles.rowRight}>{right}</Text>}
      {onPress && !right && <Text style={styles.chevron}>›</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: font.sm, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  row: {
    minHeight: minTouchSize + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  rowSelected: { borderColor: colors.gold, backgroundColor: '#FFFBF0' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: font.lg, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: font.sm, color: colors.muted },
  rowRight: { fontSize: font.md, fontWeight: '600', color: colors.goldDark },
  chevron: { fontSize: 26, color: colors.muted, marginTop: -2 },
});
