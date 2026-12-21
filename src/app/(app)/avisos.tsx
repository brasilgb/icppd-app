import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { colors, font, radius, spacing } from '@/constants/theme';
import { useApi } from '@/features/agenda/use-api';
import { useSession } from '@/features/auth/session';
import { useNotifications } from '@/features/notifications/notifications';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { InboxItem } from '@/lib/types';

const ICONS: Record<string, string> = {
  'appointment.assigned': '📅',
  'appointment.updated': '✏️',
  'appointment.removed': '➖',
  'appointment.cancelled': '🚫',
  'assignment.role_changed': '🔁',
  'assignment.unavailable': '⚠️',
  notice: '📢',
  'user.pending_appointments': '👤',
};

/** Avisos (spec §10): notificações e comunicados da administração. */
export default function AvisosScreen() {
  const { token } = useSession();
  const { unread, refreshUnread } = useNotifications();
  const inbox = useApi((t) => api.notifications(t), 'inbox');

  // Um push novo chegou: recarrega a lista sem piscar a tela.
  useEffect(() => {
    if (unread > (inbox.data?.meta.unread ?? 0)) inbox.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread]);

  const open = (item: InboxItem) => {
    if (token && !item.read_at) {
      inbox.setData((d) => d && { ...d, data: d.data.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n)), meta: { ...d.meta, unread: Math.max(0, d.meta.unread - 1) } });
      api.markRead(token, item.id).then(refreshUnread).catch(() => undefined);
    }
    if (item.appointment_id) router.push(`/compromisso/${item.appointment_id}` as Href);
  };

  const readAll = () => {
    if (!token) return;
    inbox.setData((d) => d && { ...d, data: d.data.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })), meta: { ...d.meta, unread: 0 } });
    api.markAllRead(token).then(refreshUnread).catch(() => inbox.reload());
  };

  const items = inbox.data?.data ?? [];

  return (
    <Screen title="Avisos" subtitle="Comunicados e notificações para você" refreshing={inbox.refreshing} onRefresh={() => { inbox.refresh(); refreshUnread(); }}>
      {inbox.error && <Banner message={inbox.error}><Button label="Tentar de novo" variant="secondary" onPress={inbox.refresh} /></Banner>}
      {(inbox.data?.meta.unread ?? 0) > 0 && <Button label="Marcar todos como lidos" variant="ghost" onPress={readAll} />}

      {inbox.loading ? (
        <View style={styles.list}><Skeleton height={76} /><Skeleton height={76} /><Skeleton height={76} /></View>
      ) : items.length === 0 ? (
        <Card><EmptyState title="Nenhum aviso" description="Os avisos da igreja e as notificações da sua agenda aparecerão aqui." /></Card>
      ) : (
        <View style={styles.list}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.read_at ? '' : 'Não lido. '}${item.title}. ${item.body}`}
              onPress={() => open(item)}
              style={({ pressed }) => [styles.item, !item.read_at && styles.unread, pressed && { opacity: 0.75 }]}>
              <Text style={styles.icon} importantForAccessibility="no">{ICONS[item.kind] ?? '🔔'}</Text>
              <View style={styles.body}>
                <View style={styles.row}>
                  <Text style={[styles.title, !item.read_at && styles.bold]} numberOfLines={2}>{item.title}</Text>
                  {!item.read_at && <View style={styles.dot} />}
                </View>
                <Text style={styles.text}>{item.body}</Text>
                <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  unread: { borderColor: colors.gold, backgroundColor: '#FFFBF0' },
  icon: { fontSize: 22 },
  body: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: font.lg, color: colors.text },
  bold: { fontWeight: '700' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold },
  text: { fontSize: font.md, color: colors.text, lineHeight: 21 },
  time: { fontSize: font.sm, color: colors.muted },
});
