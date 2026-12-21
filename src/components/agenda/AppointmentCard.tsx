import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, minTouchSize, radius, spacing } from '@/constants/theme';
import { formatRange, formatShortDate } from '@/lib/format';
import type { Appointment } from '@/lib/types';

import { StatusPill } from './StatusPill';

/** Linha da agenda: horário, título, local e a própria designação/confirmação. */
export function AppointmentCard({ appointment, showDate = false, showParticipants = false }: { appointment: Appointment; showDate?: boolean; showParticipants?: boolean }) {
  const cancelled = appointment.status.value === 'cancelled';
  const mine = appointment.my_assignments[0];
  const role = appointment.my_assignments.map((a) => a.role?.name).filter(Boolean).join(', ');
  const place = [appointment.location, appointment.city].filter(Boolean).join(' · ');
  const label = [
    showDate ? formatShortDate(appointment.starts_at) : null,
    formatRange(appointment.starts_at, appointment.ends_at),
    appointment.title,
    place,
    cancelled ? 'cancelado' : null,
  ].filter(Boolean).join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(`/compromisso/${appointment.id}` as Href)}
      style={({ pressed }) => [styles.card, cancelled && styles.cancelled, pressed && { opacity: 0.75 }]}>
      <View style={styles.time}>
        {showDate && <Text style={styles.date}>{formatShortDate(appointment.starts_at)}</Text>}
        <Text style={styles.hour}>{formatRange(appointment.starts_at, appointment.ends_at).split(' – ')[0]}</Text>
        <Text style={styles.until}>até {formatRange(appointment.starts_at, appointment.ends_at).split(' – ')[1]}</Text>
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, cancelled && styles.strike]} numberOfLines={2}>
          {appointment.is_private ? '🔒 ' : ''}
          {appointment.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>{place || appointment.church.city}</Text>
        {!!role && <Text style={styles.role}>{role}</Text>}
        {showParticipants && appointment.participants && (
          <Text style={styles.meta} numberOfLines={1}>{appointment.participants.map((p) => p.user.name).join(', ')}</Text>
        )}
        <View style={styles.pills}>
          {cancelled && <StatusPill status="cancelled" label="Cancelado" />}
          {!cancelled && mine && mine.role && <StatusPill status={mine.confirmation_status.value} label={mine.confirmation_status.label} />}
          {appointment.is_schedule && !mine && <StatusPill status="info" label="Escala" />}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: minTouchSize + 24,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.gold,
  },
  cancelled: { borderLeftColor: colors.muted, opacity: 0.7 },
  time: { width: 60, alignItems: 'flex-start' },
  date: { fontSize: font.sm, fontWeight: '700', color: colors.goldDark },
  hour: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  until: { fontSize: font.sm, color: colors.muted },
  body: { flex: 1, gap: 2 },
  title: { fontSize: font.lg, fontWeight: '600', color: colors.text },
  strike: { textDecorationLine: 'line-through' },
  meta: { fontSize: font.sm, color: colors.muted },
  role: { fontSize: font.md, fontWeight: '600', color: colors.goldDark },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 2 },
});
