import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusPill } from '@/components/agenda/StatusPill';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { colors, font, radius, spacing } from '@/constants/theme';
import { useApi } from '@/features/agenda/use-api';
import { useSession } from '@/features/auth/session';
import { api, ApiError } from '@/lib/api';
import { formatRange, relativeDay } from '@/lib/format';
import type { MyAssignment } from '@/lib/types';

/** Minha Escala (spec §8.3): data, horário, congregação, local, a própria função, instruções e a confirmação. */
export default function EscalaScreen() {
  const { token } = useSession();
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const schedule = useApi((t) => api.mySchedule(t, when), when);
  const [declining, setDeclining] = useState<MyAssignment | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const respond = async (item: MyAssignment, status: 'confirmed' | 'unavailable', note?: string) => {
    if (!token) return;
    setBusyId(item.id);
    setError(null);
    // Otimista: a tela muda na hora e volta atrás se o servidor recusar.
    const previous = schedule.data;
    schedule.setData((list) => (list ?? []).map((a) => (a.id === item.id ? { ...a, confirmation_status: { value: status, label: status === 'confirmed' ? 'Confirmada' : 'Indisponível' }, response_note: note ?? null } : a)));
    try {
      const updated = await api.respond(token, item.id, status, note);
      schedule.setData((list) => (list ?? []).map((a) => (a.id === item.id ? updated : a)));
    } catch (e) {
      schedule.setData(() => previous);
      setError(e instanceof ApiError ? e.message : 'Não foi possível enviar a resposta.');
    } finally {
      setBusyId(null);
    }
  };

  const pending = (schedule.data ?? []).filter((a) => a.can_respond && a.confirmation_status.value === 'pending').length;

  return (
    <Screen title="Minha Escala" subtitle={pending ? `${pending} aguardando sua confirmação` : 'Suas designações e confirmações de presença'} refreshing={schedule.refreshing} onRefresh={schedule.refresh}>
      <Segmented label="Período" value={when} onChange={setWhen} options={[{ value: 'upcoming', label: 'Próximas' }, { value: 'past', label: 'Anteriores' }]} />
      {error && <Banner message={error} />}
      {schedule.error && <Banner message={schedule.error}><Button label="Tentar de novo" variant="secondary" onPress={schedule.refresh} /></Banner>}

      {schedule.loading ? (
        <View style={styles.list}><Skeleton height={140} /><Skeleton height={140} /></View>
      ) : (schedule.data ?? []).length === 0 ? (
        <Card><EmptyState title={when === 'upcoming' ? 'Nenhuma designação' : 'Sem histórico'} description={when === 'upcoming' ? 'Quando você for escalado, a função e a data aparecerão aqui.' : 'Suas designações anteriores aparecerão aqui.'} /></Card>
      ) : (
        <View style={styles.list}>
          {schedule.data!.map((item) => (
            <AssignmentCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onConfirm={() => respond(item, 'confirmed')}
              onDecline={() => setDeclining(item)}
            />
          ))}
        </View>
      )}

      <DeclineModal
        item={declining}
        onClose={() => setDeclining(null)}
        onSubmit={(note) => {
          const item = declining!;
          setDeclining(null);
          respond(item, 'unavailable', note);
        }}
      />
    </Screen>
  );
}

function AssignmentCard({ item, busy, onConfirm, onDecline }: { item: MyAssignment; busy: boolean; onConfirm: () => void; onDecline: () => void }) {
  const a = item.appointment;
  const cancelled = a.status.value === 'cancelled' || item.confirmation_status.value === 'cancelled';
  const status = item.confirmation_status.value;

  return (
    <Card style={[styles.card, cancelled && { opacity: 0.6 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${a.title}`} onPress={() => router.push(`/compromisso/${a.id}` as Href)} style={styles.header}>
        <Text style={styles.role}>{item.role?.name ?? 'Participante'}</Text>
        <StatusPill status={cancelled ? 'cancelled' : status} label={cancelled ? 'Cancelada' : item.confirmation_status.label} />
      </Pressable>
      <Text style={styles.title}>{a.title}</Text>
      <Text style={styles.when}>{relativeDay(a.starts_at)} · {formatRange(a.starts_at, a.ends_at)}</Text>
      <Text style={styles.meta}>{[a.location, a.city].filter(Boolean).join(' · ')} — {a.church}</Text>
      {!!a.address && <Text style={styles.meta}>{a.address}</Text>}
      {!!item.instructions && (
        <View style={styles.instructions}>
          <Text style={styles.instructionsLabel}>Instruções</Text>
          <Text style={styles.instructionsText}>{item.instructions}</Text>
        </View>
      )}
      {!!item.response_note && <Text style={styles.meta}>Sua observação: “{item.response_note}”</Text>}
      {item.can_respond && !cancelled && (
        <View style={styles.actions}>
          {status !== 'confirmed' && <View style={styles.action}><Button label="Confirmar presença" loading={busy} onPress={onConfirm} /></View>}
          {status !== 'unavailable' && <View style={styles.action}><Button label="Não poderei" variant="danger" disabled={busy} onPress={onDecline} /></View>}
        </View>
      )}
    </Card>
  );
}

function DeclineModal({ item, onClose, onSubmit }: { item: MyAssignment | null; onClose: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState('');

  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose} onShow={() => setNote('')}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text accessibilityRole="header" style={styles.sheetTitle}>Informar indisponibilidade</Text>
          <Text style={styles.meta}>{item?.role?.name} — {item?.appointment.title}. A administração será avisada para providenciar substituição.</Text>
          <TextField label="Motivo (opcional)" value={note} onChangeText={setNote} maxLength={500} multiline placeholder="Ex.: viagem, saúde, trabalho" />
          <Button label="Enviar" variant="danger" onPress={() => onSubmit(note.trim())} />
          <Button label="Voltar" variant="ghost" onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  card: { gap: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  role: { fontSize: font.sm, fontWeight: '800', color: colors.goldDark, textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  when: { fontSize: font.md, fontWeight: '600', color: colors.text },
  meta: { fontSize: font.sm, color: colors.muted, lineHeight: 19 },
  instructions: { backgroundColor: colors.background, borderRadius: radius.sm, padding: spacing.sm, marginTop: spacing.xs },
  instructionsLabel: { fontSize: font.sm, fontWeight: '700', color: colors.muted },
  instructionsText: { fontSize: font.md, color: colors.text },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  sheetTitle: { fontSize: font.xl, fontWeight: '700', color: colors.text },
});
