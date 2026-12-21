import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Screen } from '@/components/ui/Screen';
import { TextField, type TextFieldHandle } from '@/components/ui/TextField';
import { colors, font, spacing } from '@/constants/theme';
import { INACTIVE_MESSAGE, useSession } from '@/features/auth/session';
import { ApiError } from '@/lib/api';
import { config } from '@/lib/config';

type Errors = { email?: string; password?: string; general?: string };

export default function SignInScreen() {
  const { notice, clearNotice, signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<TextFieldHandle>(null);

  const submit = async () => {
    const local: Errors = {};
    if (!email.trim()) local.email = 'Informe o seu e-mail.';
    if (!password) local.password = 'Informe a sua senha.';
    setErrors(local);
    if (local.email || local.password) return;

    setSubmitting(true);
    clearNotice();
    try {
      await signIn(email, password);
      // Sucesso: o layout raiz troca para o app sozinho.
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors({
          // O erro de credencial vem no campo e-mail; mostramos como aviso geral para não indicar qual campo errou.
          general: error.code === 'user_inactive' ? INACTIVE_MESSAGE : error.message,
        });
      } else {
        setErrors({ general: 'Não foi possível entrar. Tente de novo.' });
      }
      setSubmitting(false);
    }
  };

  const forgotPassword = () => WebBrowser.openBrowserAsync(`${config.siteUrl}/forgot-password`);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={styles.hero}>
          <Logo size={80} />
          <Text accessibilityRole="header" style={styles.title}>
            ICPPD Agenda
          </Text>
          <Text style={styles.subtitle}>Entre com o e-mail e a senha cadastrados pela igreja</Text>
        </View>

        {!!notice && !errors.general && <Banner tone="info" message={notice} />}
        {!!errors.general && <Banner message={errors.general} />}

        <View style={styles.form}>
          <TextField
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
            editable={!submitting}
          />
          <TextField
            ref={passwordRef}
            label="Senha"
            secret
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            editable={!submitting}
          />
          <Button label="Entrar" loading={submitting} onPress={submit} />
          <Button label="Esqueci minha senha" variant="ghost" onPress={forgotPassword} />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  title: { fontSize: font.xxl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: font.md, color: colors.muted, textAlign: 'center' },
  form: { gap: spacing.md },
});
