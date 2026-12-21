import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/constants/theme';
import { SessionProvider, useSession } from '@/features/auth/session';
import { NotificationsProvider } from '@/features/notifications/notifications';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SessionProvider>
      <SplashScreenController />
      <StatusBar style="dark" />
      <RootNavigator />
    </SessionProvider>
  );
}

/** Mantém a splash até a sessão guardada ser lida, para não piscar a tela de login. */
function SplashScreenController() {
  const { isLoading } = useSession();
  if (!isLoading) {
    SplashScreen.hide();
  }
  return null;
}

/**
 * Fluxo: entrar → app. A agenda é única para todas as congregações (cada compromisso traz local e cidade).
 * As telas só existem quando a condição é verdadeira: não há como abrir o app sem sessão,
 * nem voltar ao login com sessão ativa.
 */
function RootNavigator() {
  const { isLoading, token } = useSession();

  if (isLoading) {
    return null;
  }

  const stack = (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!!token}>
        <Stack.Screen name="(app)" />
        <Stack.Screen
          name="compromisso/[id]"
          options={{ headerShown: true, title: 'Compromisso', headerTintColor: colors.text, headerStyle: { backgroundColor: colors.background } }}
        />
        <Stack.Screen
          name="novo-compromisso"
          options={{ headerShown: true, title: 'Compromisso pessoal', presentation: 'modal', headerTintColor: colors.text, headerStyle: { backgroundColor: colors.background } }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!token}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );

  // Push e contador de avisos (sem sessão, o provider não faz nada).
  return <NotificationsProvider>{stack}</NotificationsProvider>;
}
