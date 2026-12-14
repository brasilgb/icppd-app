import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';
import { config } from '@/lib/config';

export default function Home() {
  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'ICPPD Agenda' }} />
      <Text style={styles.title}>ICPPD Agenda</Text>
      <Text style={styles.subtitle}>Ambiente preparado — Etapa 1</Text>
      <Text style={styles.meta}>API: {config.apiUrl}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 16, color: colors.muted },
  meta: { fontSize: 12, color: colors.muted, marginTop: spacing.md },
});
