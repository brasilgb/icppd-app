import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppointmentCard } from '@/components/agenda/AppointmentCard';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { colors, font, minTouchSize, radius, spacing } from '@/constants/theme';
import { useApi } from '@/features/agenda/use-api';
import { useSession } from '@/features/auth/session';
import { api } from '@/lib/api';
import { addDays, dateKey, endOfMonth, formatMonth, formatShortDate, formatWeekday, startOfDay, startOfMonth, startOfWeek } from '@/lib/format';
import type { Appointment } from '@/lib/types';

type View_ = 'list' | 'day' | 'week' | 'month';

const VIEWS: { value: View_; label: string }[] = [
  { value: 'list', label: 'Lista' },
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
];

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function rangeFor(view: View_, date: Date): [Date, Date] {
  switch (view) {
    case 'day':
      return [startOfDay(date), startOfDay(date)];
    case 'week':
      return [startOfWeek(date), addDays(startOfWeek(date), 6)];
    case 'month':
      return [startOfWeek(startOfMonth(date)), addDays(startOfWeek(endOfMonth(date)), 6)];
    default:
      return [startOfDay(date), addDays(startOfDay(date), 30)];
  }
}

/** Minha Agenda (spec §6): visão diária, semanal, mensal e lista de próximos. O admin alterna para a agenda de todos. */
export default function AgendaScreen() {
  const { user } = useSession();
  const canSeeAll = !!user && (user.is_super_admin || ['appointments.manage', 'schedules.manage', 'reports.view'].some((p) => user.permissions.includes(p)));
  const [view, setView] = useState<View_>('list');
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [from, to] = rangeFor(view, date);

  const agenda = useApi((token) => api.agenda(token, { from: dateKey(from), to: dateKey(to), scope }), `${dateKey(from)}|${dateKey(to)}|${scope}`);

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of agenda.data ?? []) {
      const key = dateKey(a.starts_at);
      map.set(key, [...(map.get(key) ?? []), a]);
    }
    return map;
  }, [agenda.data]);

  const step = (direction: 1 | -1) => {
    if (view === 'month') setDate(new Date(date.getFullYear(), date.getMonth() + direction, 1));
    else setDate(addDays(date, direction * (view === 'day' ? 1 : view === 'week' ? 7 : 30)));
  };

  const title =
    view === 'month' ? formatMonth(date) : view === 'day' ? formatWeekday(date) : view === 'week' ? `${formatShortDate(from)} a ${formatShortDate(to)}` : 'Próximos 30 dias';

  return (
    <Screen title={scope === 'all' ? 'Agenda geral' : 'Minha Agenda'} subtitle={scope === 'all' ? 'Todas as pessoas das suas congregações' : 'Seus compromissos e designações'} refreshing={agenda.refreshing} onRefresh={agenda.refresh}>
      {canSeeAll && (
        <Segmented label="Agenda" value={scope} onChange={setScope} options={[{ value: 'mine', label: 'Minha' }, { value: 'all', label: 'Todas' }]} />
      )}
      <Segmented label="Visualização" value={view} onChange={(v) => { setView(v); if (v === 'list') setDate(startOfDay(new Date())); }} options={VIEWS} />

      <View style={styles.nav}>
        <NavButton label="‹" accessibilityLabel="Anterior" onPress={() => step(-1)} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}. Toque para voltar a hoje`} onPress={() => setDate(startOfDay(new Date()))} style={styles.navTitle}>
          <Text style={styles.navText}>{title}</Text>
          <Text style={styles.navHint}>Hoje</Text>
        </Pressable>
        <NavButton label="›" accessibilityLabel="Próximo" onPress={() => step(1)} />
      </View>

      {agenda.error && <Banner message={agenda.error}><Button label="Tentar de novo" variant="secondary" onPress={agenda.refresh} /></Banner>}

      {view === 'month' && (
        <MonthGrid month={date} from={from} byDay={byDay} selected={date} onSelect={(d) => setDate(d)} />
      )}

      {agenda.loading ? (
        <View style={styles.list}><Skeleton height={88} /><Skeleton height={88} /><Skeleton height={88} /></View>
      ) : view === 'month' ? (
        <DayList date={date} list={byDay.get(dateKey(date)) ?? []} showParticipants={scope === 'all'} />
      ) : view === 'day' ? (
        <DayList date={date} list={byDay.get(dateKey(date)) ?? []} showParticipants={scope === 'all'} hideTitle />
      ) : byDay.size === 0 ? (
        <Card><EmptyState title="Nenhum compromisso" description={view === 'week' ? 'Nada nesta semana.' : 'Nada nos próximos 30 dias.'} /></Card>
      ) : (
        [...byDay.entries()].map(([key, list]) => (
          <View key={key} style={styles.list}>
            <Text accessibilityRole="header" style={[styles.dayTitle, key === dateKey(new Date()) && styles.today]}>
              {key === dateKey(new Date()) ? 'Hoje · ' : ''}{formatWeekday(list[0].starts_at)}
            </Text>
            {list.map((a) => <AppointmentCard key={a.id} appointment={a} showParticipants={scope === 'all'} />)}
          </View>
        ))
      )}

      <Button label="+ Compromisso pessoal" variant="secondary" onPress={() => router.push(`/novo-compromisso?data=${dateKey(date)}` as Href)} />
    </Screen>
  );
}

function DayList({ date, list, showParticipants, hideTitle = false }: { date: Date; list: Appointment[]; showParticipants: boolean; hideTitle?: boolean }) {
  return (
    <View style={styles.list}>
      {!hideTitle && <Text accessibilityRole="header" style={styles.dayTitle}>{formatWeekday(date)}</Text>}
      {list.length === 0 ? <Card><EmptyState title="Dia livre" description="Nenhum compromisso neste dia." /></Card> : list.map((a) => <AppointmentCard key={a.id} appointment={a} showParticipants={showParticipants} />)}
    </View>
  );
}

function MonthGrid({ month, from, byDay, selected, onSelect }: { month: Date; from: Date; byDay: Map<string, Appointment[]>; selected: Date; onSelect: (d: Date) => void }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i)).filter((d, i) => i < 35 || d.getMonth() === month.getMonth());
  const today = dateKey(new Date());

  return (
    <View style={styles.month}>
      <View style={styles.weekRow}>
        {WEEKDAYS.map((w, i) => <Text key={i} style={styles.weekday}>{w}</Text>)}
      </View>
      <View style={styles.daysGrid}>
        {days.map((d) => {
          const key = dateKey(d);
          const count = byDay.get(key)?.length ?? 0;
          const isSelected = key === dateKey(selected);
          const outside = d.getMonth() !== month.getMonth();
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${formatWeekday(d)}, ${count} compromisso(s)`}
              onPress={() => onSelect(d)}
              style={[styles.dayCell, isSelected && styles.daySelected]}>
              <Text style={[styles.dayNumber, outside && styles.outside, key === today && styles.todayNumber, isSelected && styles.selectedText]}>{d.getDate()}</Text>
              <View style={styles.dots}>
                {Array.from({ length: Math.min(count, 3) }).map((_, i) => <View key={i} style={[styles.dot, isSelected && { backgroundColor: colors.primaryText }]} />)}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function NavButton({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [styles.navButton, pressed && { opacity: 0.6 }]}>
      <Text style={styles.navArrow}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  navButton: { width: minTouchSize, height: minTouchSize, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  navArrow: { fontSize: 28, color: colors.text, marginTop: -3 },
  navTitle: { flex: 1, alignItems: 'center', minHeight: minTouchSize, justifyContent: 'center' },
  navText: { fontSize: font.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  navHint: { fontSize: font.sm, color: colors.goldDark },
  list: { gap: spacing.sm },
  dayTitle: { fontSize: font.md, fontWeight: '700', color: colors.muted },
  today: { color: colors.goldDark },
  month: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.sm },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: font.sm, fontWeight: '700', color: colors.muted, paddingVertical: spacing.xs },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, minHeight: minTouchSize, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, paddingVertical: 4 },
  daySelected: { backgroundColor: colors.primary },
  dayNumber: { fontSize: font.md, color: colors.text, fontWeight: '600' },
  outside: { color: colors.border },
  todayNumber: { color: colors.goldDark, fontWeight: '800' },
  selectedText: { color: colors.primaryText },
  dots: { flexDirection: 'row', gap: 2, height: 6, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold },
});
