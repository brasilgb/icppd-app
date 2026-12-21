import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppointmentCard } from '@/components/agenda/AppointmentCard';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card, ListRow, Section } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { colors, font, minTouchSize, radius, spacing } from '@/constants/theme';
import { useApi } from '@/features/agenda/use-api';
import { useSession } from '@/features/auth/session';
import { useNotifications } from '@/features/notifications/notifications';
import { useAppUpdate } from '@/features/updates/use-app-update';
import { api } from '@/lib/api';
import { addDays, dateKey, relativeDay } from '@/lib/format';

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
}

/** Tela inicial: painel do administrador (§11.2) ou menu do pastor/obreiro (§11.3). */
export default function HomeScreen() {
  const { user, refresh } = useSession();
  const canSeeAll = !!user && (user.is_super_admin || ['appointments.manage', 'schedules.manage', 'reports.view'].some((p) => user.permissions.includes(p)));
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const update = useAppUpdate();
  const { refreshUnread } = useNotifications();

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    refreshUnread();
    setReloadKey((k) => k + 1);
    setRefreshing(false);
  };

  if (!user) return null;

  return (
    <Screen title={`${greeting()}, ${user.name.split(' ')[0]}`} subtitle={user.ministerial_title?.name} refreshing={refreshing} onRefresh={onRefresh}>
      {update.available && update.info && (
        <Banner tone="info" message={`Nova versão ${update.info.version_name} disponível.${update.info.is_mandatory ? ' Atualização obrigatória.' : ''}`}>
          <Button label="Baixar atualização" variant="secondary" onPress={() => Linking.openURL(update.info!.download_url)} />
        </Banner>
      )}
      {canSeeAll ? <AdminHome key={`a${reloadKey}`} /> : <MemberHome key={`m${reloadKey}`} />}
    </Screen>
  );
}

function MemberHome() {
  const today = new Date();
  const agenda = useApi((token) => api.agenda(token, { from: dateKey(today), to: dateKey(addDays(today, 14)) }), dateKey(today));
  const go = (href: Href) => () => router.navigate(href);

  const upcoming = (agenda.data ?? []).filter((a) => new Date(a.ends_at) > new Date() && a.status.value === 'scheduled');
  const pending = upcoming.filter((a) => a.my_assignments.some((m) => m.role && m.confirmation_status.value === 'pending'));
  const todays = upcoming.filter((a) => dateKey(a.starts_at) === dateKey(today));
  const next = upcoming.filter((a) => dateKey(a.starts_at) !== dateKey(today)).slice(0, 3);

  return (
    <>
      {pending.length > 0 && (
        <Pressable accessibilityRole="button" onPress={go('/escala')} style={styles.alert}>
          <Text style={styles.alertTitle}>{pending.length === 1 ? '1 designação aguarda sua confirmação' : `${pending.length} designações aguardam sua confirmação`}</Text>
          <Text style={styles.alertText}>Toque para confirmar presença ou informar indisponibilidade.</Text>
        </Pressable>
      )}

      <Section title="Hoje">
        {agenda.loading ? <Skeleton height={88} /> : agenda.error ? (
          <Banner message={agenda.error}><Button label="Tentar de novo" variant="secondary" onPress={agenda.refresh} /></Banner>
        ) : todays.length === 0 ? (
          <Card><EmptyState title="Nenhum compromisso hoje" description="Aproveite o dia!" /></Card>
        ) : (
          todays.map((a) => <AppointmentCard key={a.id} appointment={a} />)
        )}
      </Section>

      {next.length > 0 && (
        <Section title="Próximos">
          {next.map((a) => (
            <View key={a.id} style={styles.gap}>
              <Text style={styles.day}>{relativeDay(a.starts_at)}</Text>
              <AppointmentCard appointment={a} />
            </View>
          ))}
        </Section>
      )}

      <Section title="Menu">
        <View style={styles.menu}>
          <ListRow title="Minha Agenda" subtitle="Seus compromissos" onPress={go('/agenda')} />
          <ListRow title="Minha Escala" subtitle="Suas designações e confirmações" onPress={go('/escala')} />
          <ListRow title="Avisos" subtitle="Comunicados para você" onPress={go('/avisos')} />
          <ListRow title="Meu Perfil" subtitle="Seus dados e configurações" onPress={go('/perfil')} />
        </View>
      </Section>
    </>
  );
}

function AdminHome() {
  const lookups = useApi((token) => api.lookups(token), 'lookups');
  const churches = lookups.data?.churches ?? [];
  const [churchId, setChurchId] = useState<number | undefined>(undefined);
  const summary = useApi((token) => api.adminSummary(token, churchId), `summary-${churchId ?? 'all'}`);
  const counts = summary.data?.counts;
  const go = (href: Href) => () => router.navigate(href);

  return (
    <>
      {churches.length > 1 && (
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Filtrar por congregação">
          <Chip label="Todas" selected={churchId === undefined} onPress={() => setChurchId(undefined)} />
          {churches.map((c) => (
            <Chip key={c.id} label={c.city} selected={churchId === c.id} onPress={() => setChurchId(c.id)} />
          ))}
        </View>
      )}

      {summary.error && <Banner message={summary.error}><Button label="Tentar de novo" variant="secondary" onPress={summary.refresh} /></Banner>}

      <View style={styles.grid}>
        <Stat label="Compromissos hoje" value={counts?.today} onPress={go('/agenda')} />
        <Stat label="Próximos 7 dias" value={counts?.upcoming_week} onPress={go('/agenda')} />
        <Stat label="Confirmações pendentes" value={counts?.pending_confirmations} tone="warn" />
        <Stat label="Indisponibilidades" value={counts?.unavailable} tone="danger" />
        <Stat label="Conflitos" value={counts?.conflicts} tone="danger" />
        <Stat label="Inativos com compromissos" value={counts?.inactive_with_future} tone="danger" />
        <Stat label="Usuários ativos" value={counts?.users_active} />
        <Stat label="Usuários inativos" value={counts?.users_inactive} />
      </View>

      <Section title="Próximas atividades">
        {summary.loading ? <Skeleton height={88} /> : (summary.data?.upcoming ?? []).length === 0 ? (
          <Card><EmptyState title="Nada agendado" description="Os próximos compromissos e escalas aparecerão aqui." /></Card>
        ) : (
          summary.data!.upcoming.map((a) => <AppointmentCard key={a.id} appointment={a} showDate showParticipants />)
        )}
      </Section>

      <Section title="Administração">
        <Card>
          <Text style={styles.note}>Cadastro de pessoas, escalas, avisos e relatórios ficam no painel web (menu Agenda pastoral). Aqui você acompanha o resumo e a sua própria agenda.</Text>
        </Card>
      </Section>
    </>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ label, value, tone, onPress }: { label: string; value: number | undefined; tone?: 'warn' | 'danger'; onPress?: () => void }) {
  const highlight = !!value && tone;
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${label}: ${value ?? 'carregando'}`}
      style={[styles.stat, highlight === 'warn' && styles.statWarn, highlight === 'danger' && styles.statDanger]}>
      {value === undefined ? <Skeleton height={28} /> : <Text style={styles.statValue}>{value}</Text>}
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: { gap: spacing.sm },
  gap: { gap: spacing.xs },
  day: { fontSize: font.sm, fontWeight: '700', color: colors.muted },
  alert: { backgroundColor: '#FEF3C7', borderRadius: radius.md, padding: spacing.md, borderLeftWidth: 4, borderLeftColor: '#D97706', gap: 2, minHeight: minTouchSize },
  alertTitle: { fontSize: font.lg, fontWeight: '700', color: '#92400E' },
  alertText: { fontSize: font.md, color: '#92400E' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: { flexBasis: '47%', flexGrow: 1, minHeight: 88, justifyContent: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
  statWarn: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  statDanger: { backgroundColor: colors.dangerSurface, borderColor: '#FCA5A5' },
  statValue: { fontSize: font.xl, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: font.sm, color: colors.muted },
  note: { fontSize: font.md, color: colors.muted, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, justifyContent: 'center' },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: font.md, color: colors.text, fontWeight: '600' },
  chipTextSelected: { color: colors.primaryText },
});
