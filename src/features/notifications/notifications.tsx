import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { createContext, use, useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { useSession } from '@/features/auth/session';
import { api } from '@/lib/api';
import { secureStorage } from '@/lib/secure-storage';

/** Mostra o aviso mesmo com o app aberto. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export type PushStatus = 'unknown' | 'enabled' | 'denied' | 'unavailable';

type Value = {
  unread: number;
  refreshUnread: () => void;
  pushStatus: PushStatus;
  enablePush: () => Promise<void>;
};

const NotificationsContext = createContext<Value | null>(null);

export function useNotifications(): Value {
  const value = use(NotificationsContext);
  if (!value) throw new Error('useNotifications deve ser usado dentro de <NotificationsProvider>.');
  return value;
}

/** Abre a tela certa ao tocar numa notificação: o compromisso, ou a caixa de avisos. */
function openFromNotification(data: Record<string, unknown> | undefined) {
  const appointmentId = Number(data?.appointment_id);
  if (appointmentId > 0) {
    router.push(`/compromisso/${appointmentId}` as Href);
  } else {
    router.navigate('/avisos');
  }
}

/**
 * Push (spec §10, Etapa 8): registra o token FCM do aparelho no servidor, mantém o contador de avisos
 * não lidos e trata o toque nas notificações. Sem permissão ou sem Firebase configurado,
 * os avisos continuam na aba Avisos.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { token } = useSession();
  const [unread, setUnread] = useState(0);
  const [pushStatus, setPushStatus] = useState<PushStatus>('unknown');
  const registered = useRef<string | null>(null);

  const refreshUnread = useCallback(() => {
    if (!token) return;
    api.unreadCount(token).then((count) => setUnread(count)).catch(() => undefined);
  }, [token]);

  const register = useCallback(
    async (askPermission: boolean) => {
      // Emulador sem Google Play ou sem sessão: nada a registrar (o status exibido já é "indisponível").
      if (!token || !Device.isDevice) return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Agenda e avisos',
          importance: AndroidImportance.HIGH,
          lightColor: '#C99A3D',
        }).catch(() => undefined);
      }

      let { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted' && askPermission) {
        status = (await Notifications.requestPermissionsAsync()).status;
      }
      if (status !== 'granted') {
        setPushStatus('denied');
        return;
      }

      try {
        // Token nativo do FCM: o servidor envia direto pelo Firebase, sem intermediários.
        const device = await Notifications.getDevicePushTokenAsync();
        const pushToken = String(device.data);
        if (registered.current !== `${token}|${pushToken}`) {
          await api.registerDevice(token, {
            token: pushToken,
            platform: Platform.OS,
            device_name: [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 100) || 'Celular',
            app_version: Constants.expoConfig?.version ?? '',
          });
          registered.current = `${token}|${pushToken}`;
          await secureStorage.setPushToken(pushToken);
        }
        setPushStatus('enabled');
      } catch {
        // Firebase ainda não configurado no APK (google-services.json) ou sem internet.
        setPushStatus('unavailable');
      }
    },
    [token],
  );

  // Nova sessão: registra o aparelho e busca o contador de avisos.
  const onSession = useEffectEvent(() => {
    register(true);
    refreshUnread();
  });

  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(onSession, 0);
    return () => clearTimeout(timer);
  }, [token]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() => refreshUnread());
    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      openFromNotification(event.notification.request.content.data as Record<string, unknown>);
      refreshUnread();
    });
    const tokenChange = Notifications.addPushTokenListener(() => {
      registered.current = null;
      register(false);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshUnread();
    });

    // App aberto por uma notificação quando estava fechado.
    Notifications.getLastNotificationResponseAsync()
      .then((last) => {
        if (last) {
          openFromNotification(last.notification.request.content.data as Record<string, unknown>);
          Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
        }
      })
      .catch(() => undefined);

    return () => {
      received.remove();
      response.remove();
      tokenChange.remove();
      appState.remove();
    };
  }, [refreshUnread, register]);

  return (
    <NotificationsContext value={{ unread: token ? unread : 0, refreshUnread, pushStatus: Device.isDevice ? pushStatus : 'unavailable', enablePush: () => register(true) }}>
      {children}
    </NotificationsContext>
  );
}
