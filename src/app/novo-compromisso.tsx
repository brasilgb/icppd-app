import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { colors, font, minTouchSize, radius, spacing } from '@/constants/theme';
import { useApi } from '@/features/agenda/use-api';
import { authorizedChurches, useSession } from '@/features/auth/session';
import { api, ApiError } from '@/lib/api';
import { formatTime, formatWeekday, toApiDateTime } from '@/lib/format';
import type { Appointment, Church, Lookups } from '@/lib/types';

type PickerTarget = 'date' | 'start' | 'end' | null;

function at(base: Date, hours: number, minutes: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes);
}

/**
 * Compromisso pessoal: qualquer pessoa registra os próprios compromissos. O servidor força o próprio usuário
 * como único participante e aplica a trava de intervalos (30 min / 1 h).
 */
export default function NewAppointment() {
  const params = useLocalSearchParams<{ data?: string; id?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const { user } = useSession();
  const lookups = useApi((t) => api.lookups(t), 'lookups');
  const existing = useApi((t) => (editingId ? api.appointment(t, editingId) : Promise.resolve(null)), `edit-${editingId ?? 'new'}`);

  if (!user || lookups.loading || existing.loading) {
    return <Screen><Skeleton height={200} /><Skeleton height={200} /></Screen>;
  }

  if (!lookups.data || (editingId && !existing.data)) {
    return (
      <Screen>
        <Banner message={lookups.error ?? existing.error ?? 'Não foi possível carregar.'}>
          <Button label="Tentar de novo" variant="secondary" onPress={() => { lookups.refresh(); existing.refresh(); }} />
        </Banner>
      </Screen>
    );
  }

  const churches = user.is_super_admin ? lookups.data.churches : authorizedChurches(user);

  return (
    <AppointmentForm
      lookups={lookups.data}
      churches={churches}
      existing={existing.data}
      initialDay={params.data ? new Date(`${params.data}T12:00:00`) : new Date()}
      defaultChurch={user.primary_church ?? churches[0] ?? null}
    />
  );
}

type FormProps = { lookups: Lookups; churches: Church[]; existing: Appointment | null; initialDay: Date; defaultChurch: Church | null };

function AppointmentForm({ lookups, churches, existing, initialDay, defaultChurch }: FormProps) {
  const { token } = useSession();
  const editingId = existing?.id ?? null;
  const types = lookups.appointment_types;
  const defaultType = types.find((t) => t.name === 'Compromisso pessoal') ?? types[0];
  const startsAt = existing ? new Date(existing.starts_at) : at(initialDay, 19, 0);

  const [day, setDay] = useState(startsAt);
  const [start, setStart] = useState(startsAt);
  const [end, setEnd] = useState(existing ? new Date(existing.ends_at) : at(initialDay, 20, 0));
  const [typeId, setTypeId] = useState<number | null>(existing?.type.id ?? defaultType?.id ?? null);
  const [churchId, setChurchId] = useState<number | null>(existing?.church.id ?? defaultChurch?.id ?? null);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [location, setLocation] = useState(existing?.location ?? '');
  const [city, setCity] = useState(existing?.city ?? defaultChurch?.city ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [isPrivate, setIsPrivate] = useState(existing?.is_private ?? defaultType?.is_sensitive ?? true);
  const [reminders, setReminders] = useState<number[]>(existing ? existing.reminders.map((r) => r.minutes_before) : [60]);
  const [picker, setPicker] = useState<PickerTarget>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const chooseChurch = (id: number) => {
    const previous = churches.find((c) => c.id === churchId);
    const next = churches.find((c) => c.id === id);
    setChurchId(id);
    if (!city || city === previous?.city) setCity(next?.city ?? '');
  };

  const save = async () => {
    if (!token || !typeId || !churchId) return;
    const startsAt = at(day, start.getHours(), start.getMinutes());
    let endsAt = at(day, end.getHours(), end.getMinutes());
    if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 24 * 3600 * 1000); // termina depois da meia-noite

    setSaving(true);
    setError(null);
    const body = {
      church_id: churchId,
      appointment_type_id: typeId,
      title: title.trim(),
      location: location.trim() || null,
      city: city.trim() || null,
      starts_at: toApiDateTime(startsAt),
      ends_at: toApiDateTime(endsAt),
      notes: notes.trim() || null,
      is_private: isPrivate,
      reminders,
    };
    try {
      const saved = editingId ? await api.updateAppointment(token, editingId, body) : await api.createAppointment(token, body);
      router.dismiss();
      if (!editingId) router.push(`/compromisso/${saved.id}` as Href);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError('Não foi possível salvar.', 0));
    } finally {
      setSaving(false);
    }
  };

  const conflicts = error?.fieldErrors.conflicts ?? [];

  return (
    <Screen>
      <Stack.Screen options={{ title: editingId ? 'Editar compromisso' : 'Compromisso pessoal' }} />

      {error && conflicts.length === 0 && <Banner message={error.message} />}
      {conflicts.length > 0 && (
        <Banner message={conflicts.join('\n\n')} />
      )}

      <Section title="Quando">
        <Card>
          <PickerRow label="Data" value={formatWeekday(day)} onPress={() => setPicker('date')} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}><PickerRow label="Início" value={formatTime(start)} onPress={() => setPicker('start')} /></View>
            <View style={{ flex: 1 }}><PickerRow label="Término" value={formatTime(end)} onPress={() => setPicker('end')} /></View>
          </View>
          {!!error?.field('ends_at') && <Text style={styles.error}>{error.field('ends_at')}</Text>}
        </Card>
      </Section>

      <Section title="O quê">
        <Card>
          <TextField label="Título" value={title} onChangeText={setTitle} maxLength={150} error={error?.field('title')} placeholder="Ex.: Consulta médica" />
          <Text style={styles.label}>Tipo</Text>
          <View style={styles.chips}>
            {types.map((t) => <Chip key={t.id} label={t.name} selected={typeId === t.id} onPress={() => { setTypeId(t.id); setIsPrivate(t.is_sensitive); }} />)}
          </View>
          {!!error?.field('appointment_type_id') && <Text style={styles.error}>{error.field('appointment_type_id')}</Text>}
        </Card>
      </Section>

      <Section title="Onde">
        <Card>
          {churches.length > 1 && (
            <>
              <Text style={styles.label}>Congregação</Text>
              <View style={styles.chips}>
                {churches.map((c) => <Chip key={c.id} label={c.city} selected={churchId === c.id} onPress={() => chooseChurch(c.id)} />)}
              </View>
            </>
          )}
          <TextField label="Local" value={location} onChangeText={setLocation} maxLength={150} error={error?.field('location')} placeholder="Ex.: Hospital, casa, templo" />
          <TextField label="Cidade" value={city} onChangeText={setCity} maxLength={100} error={error?.field('city')} />
          <Text style={styles.hint}>A cidade define o intervalo mínimo: 30 min na mesma cidade, 1 h entre cidades.</Text>
        </Card>
      </Section>

      <Section title="Lembretes e privacidade">
        <Card>
          <View style={styles.chips}>
            {lookups.reminder_options.map((o) => (
              <Chip key={o.minutes} label={o.label} selected={reminders.includes(o.minutes)} onPress={() => setReminders((r) => (r.includes(o.minutes) ? r.filter((m) => m !== o.minutes) : [...r, o.minutes]))} />
            ))}
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Reservado (só você vê as observações)</Text>
            <Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{ true: colors.gold }} accessibilityLabel="Reservado" />
          </View>
          <TextField label="Observações" value={notes} onChangeText={setNotes} multiline maxLength={5000} />
        </Card>
      </Section>

      <Button label={editingId ? 'Salvar alterações' : 'Salvar compromisso'} loading={saving} disabled={!title.trim() || !typeId || !churchId} onPress={save} />

      {picker && (
        <DateTimePicker
          value={picker === 'date' ? day : picker === 'start' ? start : end}
          mode={picker === 'date' ? 'date' : 'time'}
          is24Hour
          presentation="dialog"
          positiveButton={{ label: 'OK' }}
          negativeButton={{ label: 'Cancelar' }}
          onValueChange={(_event, value) => {
            if (picker === 'date') setDay(value);
            else if (picker === 'start') {
              const duration = end.getTime() - start.getTime();
              setStart(value);
              setEnd(new Date(value.getTime() + Math.max(duration, 30 * 60000)));
            } else setEnd(value);
            setPicker(null);
          }}
          onDismiss={() => setPicker(null)}
        />
      )}
    </Screen>
  );
}

function PickerRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Toque para alterar`} onPress={onPress} style={styles.picker}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.pickerValue}>{value}</Text>
    </Pressable>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  label: { fontSize: font.md, fontWeight: '600', color: colors.text },
  hint: { fontSize: font.sm, color: colors.muted },
  error: { fontSize: font.sm, color: colors.danger },
  picker: { minHeight: minTouchSize + 8, justifyContent: 'center', gap: 2, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  pickerValue: { fontSize: font.lg, color: colors.text, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, justifyContent: 'center' },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: font.md, color: colors.text },
  chipTextSelected: { color: colors.primaryText, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, minHeight: minTouchSize },
  switchLabel: { flex: 1, fontSize: font.md, color: colors.text },
});
