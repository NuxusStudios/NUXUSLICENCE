import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Field, Notice, Screen, Txt } from '../../components/ui';
import { LegalNote } from '../../components/LegalNote';
import { SocialSignIn } from '../../components/SocialSignIn';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { DEMO_MODE } from '../../lib/config';
import { space, useTheme } from '../../lib/theme';

export default function SignIn() {
  const { emailCodeMode } = useAuth();
  return emailCodeMode ? <EmailCodeSignIn /> : <PasswordSignIn />;
}

/** Supabase email one-time-code sign-in. */
function EmailCodeSignIn() {
  const c = useTheme();
  const { sendEmailCode, verifyEmailCode } = useAuth();
  const { tr } = useI18n();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setError(undefined);
    try {
      await sendEmailCode(email);
      setStep('code');
      setCode('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(undefined);
    try {
      await verifyEmailCode(email, code);
      // On success the app switches to the signed-in stack automatically.
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (step === 'email') {
    return (
      <Screen>
        <Txt v="body" muted>
          {tr('Enter your email and we’ll send you a one-time sign-in code.', 'Entrez votre courriel et nous vous enverrons un code de connexion à usage unique.')}
        </Txt>
        <Field
          label={tr('Email', 'Courriel')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          onSubmitEditing={send}
        />
        {error && <Notice tone="danger">{error}</Notice>}
        <Button title={tr('Email me a code', 'M’envoyer un code')} onPress={send} loading={busy} disabled={!email.includes('@')} />
        <SocialSignIn disabled={busy} onError={setError} />
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="shield-checkmark-outline" size={14} color={c.textFaint} />
          <Txt v="caption" faint>
            {tr('No password needed', 'Aucun mot de passe requis')}
          </Txt>
        </View>
        <LegalNote />
      </Screen>
    );
  }

  return (
    <Screen>
      <Txt v="body" muted>
        {tr('We sent a 6-digit code to', 'Nous avons envoyé un code à 6 chiffres à')} <Txt v="strong">{email}</Txt>.
      </Txt>
      <Field
        label={tr('6-digit code', 'Code à 6 chiffres')}
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        onSubmitEditing={verify}
      />
      {error && <Notice tone="danger">{error}</Notice>}
      <Button title={tr('Verify & sign in', 'Vérifier et se connecter')} onPress={verify} loading={busy} disabled={code.length < 6} />
      <Button title={tr('Resend code', 'Renvoyer le code')} variant="ghost" size="md" onPress={send} disabled={busy} />
      <Button title={tr('Use a different email', 'Utiliser un autre courriel')} variant="ghost" size="md" onPress={() => { setStep('email'); setError(undefined); }} disabled={busy} />
    </Screen>
  );
}

/** Built-in password sign-in (default when Supabase auth is off). */
function PasswordSignIn() {
  const c = useTheme();
  const { signIn } = useAuth();
  const { t, tr } = useI18n();
  const [email, setEmail] = useState(DEMO_MODE ? 'demo@polispass.com' : '');
  const [password, setPassword] = useState(DEMO_MODE ? 'Demo1234!' : '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(undefined);
    try {
      await signIn(email, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Txt v="body" muted>
        {t('signInSubtitle')}
      </Txt>
      <Field label={tr('Email or licence number', 'Courriel ou numéro de permis')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="username" keyboardType="email-address" textContentType="username" />
      <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
      {error && <Notice tone="danger">{error}</Notice>}
      <Button title={t('signIn')} onPress={submit} loading={busy} disabled={!email || !password} />
      <Button title={tr('Forgot password?', 'Mot de passe oublié?')} variant="ghost" size="md" onPress={() => router.push('/forgot')} />
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="key-outline" size={14} color={c.textFaint} />
        <Txt v="caption" faint>
          {t('demoHint')}
        </Txt>
      </View>
      <LegalNote />
    </Screen>
  );
}
