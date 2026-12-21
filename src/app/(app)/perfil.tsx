import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { colors, font, spacing } from '@/constants/theme';
import { authorizedChurches, useSession } from '@/features/auth/session';
import { useNotifications } from '@/features/notifications/notifications';
import { installedVersionCode, useAppUpdate } from '@/features/updates/use-app-update';
import { api, ApiError } from '@/lib/api';
import { config } from '@/lib/config';

type Health = 'idle' | 'checking' | 'ok' | string;

/** Meu Perfil + Configurações (spec §11.3). */
export default function ProfileScreen() {
  const { user, signOut } = useSession();
  const [health, setHealth] = useState<Health>('idle');
  const { pushStatus, enablePush } = useNotifications();
  const update = useAppUpdate();

  if (!user) return null;

  const churches = authorizedChurches(user);

  const checkConnection = async () => {
    setHealth('checking');
    try {
      await api.health();
      setHealth('ok');
    } catch (error) {
      setHealth(error instanceof ApiError ? error.message : 'Falha ao conectar.');
    }
  };

  const confirmSignOut = () =>
    Alert.alert('Sair do aplicativo?', 'Você precisará informar e-mail e senha para entrar de novo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => signOut() },
    ]);

  return (
    <Screen title="Meu Perfil">
      <Card>
        <Text style={styles.name}>{user.name}</Text>
        {!!user.ministerial_title && <Text style={styles.muted}>{user.ministerial_title.name}</Text>}
        <View style={styles.fields}>
          <Field label="E-mail" value={user.email} />
          <Field label="Telefone" value={user.phone ?? 'Não informado'} />
          <Field label="Situação" value={user.status.label} />
          {user.is_super_admin && <Field label="Acesso" value="Administrador geral" />}
        </View>
        <Text style={styles.hint}>Para corrigir seus dados, procure a administração da igreja.</Text>
      </Card>

      <Section title="Congregações">
        <Card>
          {user.is_super_admin ? (
            <Field label="Acesso" value="Todas as congregações" />
          ) : (
            <>
              <Field label="Principal" value={user.primary_church?.label ?? 'Não definida'} />
              {churches.length > 1 && (
                <Field
                  label="Também atua em"
                  value={churches
                    .filter((c) => c.id !== user.primary_church?.id)
                    .map((c) => c.label)
                    .join(', ')}
                />
              )}
            </>
          )}
        </Card>
      </Section>

      <Section title="Notificações">
        <Card>
          <Field
            label="Notificações no celular"
            value={
              pushStatus === 'enabled'
                ? 'Ativadas'
                : pushStatus === 'denied'
                  ? 'Bloqueadas nas configurações do Android'
                  : pushStatus === 'unavailable'
                    ? 'Indisponíveis neste aparelho (os avisos continuam na aba Avisos)'
                    : 'Verificando…'
            }
          />
          {pushStatus === 'denied' && <Button label="Abrir configurações do Android" variant="secondary" onPress={() => Linking.openSettings()} />}
          {pushStatus === 'unavailable' && <Button label="Tentar ativar de novo" variant="secondary" onPress={enablePush} />}
          <Text style={styles.hint}>Para receber lembretes com o app fechado, permita notificações e não force a parada do aplicativo.</Text>
        </Card>
      </Section>

      <Section title="Atualização">
        <Card>
          <Field label="Versão instalada" value={`${Constants.expoConfig?.version ?? '—'} (${installedVersionCode()})`} />
          {update.info && (
            <Field label="Última versão publicada" value={`${update.info.version_name} (${update.info.version_code})`} />
          )}
          {update.available && update.info ? (
            <>
              {!!update.info.notes && <Text style={styles.hint}>{update.info.notes}</Text>}
              <Button label="Baixar atualização" onPress={() => Linking.openURL(update.info!.download_url)} />
              <Text style={styles.hint}>Depois do download, toque no arquivo e em Atualizar. Seus dados são mantidos.</Text>
            </>
          ) : (
            <Button label={update.info ? 'Você está na versão mais recente' : 'Procurar atualização'} variant="secondary" loading={update.checking} disabled={!!update.info && !update.available} onPress={update.check} />
          )}
        </Card>
      </Section>

      <Section title="Configurações">
        <Card>
          <Field label="Servidor" value={config.apiUrl} />
          {health === 'ok' && <Text style={styles.ok}>Conectado ao servidor</Text>}
          {health !== 'ok' && health !== 'idle' && health !== 'checking' && <Banner message={health} />}
          <Button label="Verificar conexão" variant="secondary" loading={health === 'checking'} onPress={checkConnection} />
        </Card>
      </Section>

      <Button label="Sair" variant="danger" onPress={confirmSignOut} />
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: font.xl, fontWeight: '700', color: colors.text },
  muted: { fontSize: font.md, color: colors.muted },
  fields: { gap: spacing.sm, marginTop: spacing.sm },
  field: { gap: 2 },
  fieldLabel: { fontSize: font.sm, color: colors.muted },
  fieldValue: { fontSize: font.lg, color: colors.text },
  hint: { fontSize: font.sm, color: colors.muted, marginTop: spacing.sm },
  ok: { fontSize: font.md, fontWeight: '600', color: colors.success },
});
