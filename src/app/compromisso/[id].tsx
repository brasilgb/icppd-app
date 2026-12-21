import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { StatusPill } from '@/components/agenda/StatusPill';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/States';
import { colors, font, spacing } from '@/constants/theme';
import { useApi } from '@/features/agenda/use-api';
import { useSession } from '@/features/auth/session';
import { api, ApiError } from '@/lib/api';
import { formatRange, formatWeekday } from '@/lib/format';

/**
 * Detalhe do compromisso. Quem não administra vê só a própria designação (spec §8.3); se for reservado,
 * sem descrição e observações (spec §9). O servidor já entrega os dados filtrados.
 */
export default function AppointmentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useSession();
  const detail = useApi((t) => api.appointment(t, Number(id)), `appointment-${id}`);
  const [busy, setBusy] = useState(false);
  const a = detail.data;

  const openMap = () => {
    if (!a) return;
    const query = encodeURIComponent([a.address, a.location, a.city].filter(Boolean).join(', '));
    Linking.openURL(Platform.OS === 'ios' ? `maps:0,0?q=${query}` : `geo:0,0?q=${query}`).catch(() =>
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`),
    );
  };

  const personal = a && a.can.edit && !a.can.administer;

  const cancel = () =>
    Alert.alert('Cancelar compromisso?', 'Ele continua no histórico, marcado como cancelado.', [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Cancelar compromisso',
        style: 'destructive',
        onPress: async () => {
          if (!token || !a) return;
          setBusy(true);
          try {
            await api.cancelAppointment(token, a.id);
            detail.reload();
          } catch (e) {
            Alert.alert('Não foi possível cancelar', e instanceof ApiError ? e.message : 'Tente de novo.');
            detail.reload();
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  if (detail.loading) {
    return (
      <Screen>
        <Skeleton height={120} />
        <Skeleton height={160} />
      </Screen>
    );
  }

  if (!a) {
    return (
      <Screen>
        <Banner message={detail.error ?? 'Compromisso não encontrado.'}>
          <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
        </Banner>
      </Screen>
    );
  }

  const cancelled = a.status.value === 'cancelled';

  return (
    <Screen refreshing={detail.refreshing} onRefresh={detail.refresh}>
      <Stack.Screen options={{ title: a.is_schedule ? 'Escala' : a.type.name }} />
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, cancelled && styles.strike]}>{a.is_private ? '🔒 ' : ''}{a.title}</Text>
        <Text style={styles.type}>{a.type.name} · {a.church.short_name} — {a.church.city}</Text>
        {cancelled && <StatusPill status="cancelled" label="Cancelado" />}
      </View>

      <Card>
        <Field label="Quando" value={`${formatWeekday(a.starts_at)}\n${formatRange(a.starts_at, a.ends_at)}`} />
        <Field label="Onde" value={[a.location, a.address, a.city].filter(Boolean).join('\n')} />
        {(a.address || a.location) && <Button label="Abrir no mapa" variant="ghost" onPress={openMap} />}
      </Card>

      {a.my_assignments.length > 0 && (
        <Section title="Sua participação">
          {a.my_assignments.map((m) => (
            <Card key={m.id}>
              <Text style={styles.role}>{m.role?.name ?? (a.is_responsible ? 'Responsável' : 'Participante')}</Text>
              {m.role && <StatusPill status={m.confirmation_status.value} label={m.confirmation_status.label} />}
              {!!m.instructions && <Field label="Instruções" value={m.instructions} />}
              {m.role && !cancelled && <Button label="Responder na Minha Escala" variant="secondary" onPress={() => router.navigate('/escala' as Href)} />}
            </Card>
          ))}
        </Section>
      )}

      {(a.description || a.notes) && (
        <Section title="Detalhes">
          <Card>
            {!!a.description && <Field label="Descrição" value={a.description} />}
            {!!a.notes && <Field label="Observações" value={a.notes} />}
          </Card>
        </Section>
      )}
      {a.is_private && !a.description && !a.notes && <Text style={styles.hint}>Compromisso reservado: os detalhes ficam com o responsável.</Text>}

      {a.reminders.length > 0 && (
        <Section title="Lembretes">
          <Card><Text style={styles.value}>{a.reminders.map((r) => r.label).join(' · ')}</Text></Card>
        </Section>
      )}

      {a.participants && (
        <Section title={a.is_schedule ? 'Escala completa' : 'Participantes'}>
          <Card>
            {a.participants.map((p) => (
              <View key={p.id} style={styles.participant}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.value}>{p.user.name}{p.user.status === 'inactive' ? ' (inativo)' : ''}</Text>
                  {p.role && <Text style={styles.hint}>{p.role.name}</Text>}
                </View>
                {p.role && <StatusPill status={p.confirmation_status.value} label={p.confirmation_status.label} />}
              </View>
            ))}
            <Text style={styles.hint}>Para substituir pessoas, use o painel web.</Text>
          </Card>
        </Section>
      )}

      {personal && !cancelled && (
        <View style={styles.actions}>
          <Button label="Editar" variant="secondary" onPress={() => router.push(`/novo-compromisso?id=${a.id}` as Href)} />
          <Button label="Cancelar compromisso" variant="danger" loading={busy} onPress={cancel} />
        </View>
      )}
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} selectable>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  title: { fontSize: font.xxl, fontWeight: '700', color: colors.text },
  strike: { textDecorationLine: 'line-through' },
  type: { fontSize: font.md, color: colors.muted },
  role: { fontSize: font.lg, fontWeight: '700', color: colors.goldDark },
  field: { gap: 2 },
  label: { fontSize: font.sm, color: colors.muted },
  value: { fontSize: font.lg, color: colors.text, lineHeight: 23 },
  hint: { fontSize: font.sm, color: colors.muted },
  participant: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  actions: { gap: spacing.sm },
});
