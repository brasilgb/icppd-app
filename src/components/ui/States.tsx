import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { colors, font, radius, spacing } from '@/constants/theme';

type EmptyProps = { title: string; description?: string; actionLabel?: string; onAction?: () => void };

export function EmptyState({ title, description, actionLabel, onAction }: EmptyProps) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!description && <Text style={styles.emptyText}>{description}</Text>}
      {!!actionLabel && onAction && <Button label={actionLabel} variant="secondary" onPress={onAction} />}
    </View>
  );
}

/** Bloco pulsante exibido enquanto os dados carregam. */
export function Skeleton({ height = 64 }: { height?: number }) {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.45, { duration: 700 }), -1, true);
  }, [opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View accessibilityLabel="Carregando" style={[styles.skeleton, { height }, animated]} />;
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg, paddingHorizontal: spacing.md },
  emptyTitle: { fontSize: font.lg, fontWeight: '600', color: colors.text, textAlign: 'center' },
  emptyText: { fontSize: font.md, color: colors.muted, textAlign: 'center', lineHeight: 21 },
  skeleton: { borderRadius: radius.md, backgroundColor: colors.skeleton },
});
