import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { PinPad } from '../../components/kit';
import { Button, Card, ErrorState, Loading, Notice, Screen, Txt } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { appleRevocationCode } from '../../lib/social';
import { useAsync } from '../../lib/useAsync';

/** Close the account for good. The PIN confirms it when one is set. */
export default function DeleteAccount() {
  const { tr } = useI18n();
  const { signOut, emailCodeMode } = useAuth();
  const me = useAsync(api.me);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!me.data && me.loading) return <Loading />;
  if (!me.data && me.error) return <ErrorState error={me.error} onRetry={me.reload} />;
  const { pinSet } = me.data!.account;

  async function remove(proof: { pin?: string; forgotPin?: boolean }) {
    const apple = await appleRevocationCode();
    const { appleRevoked } = await api.deleteAccount({ ...proof, appleCode: apple.code });
    if (apple.usesApple && !appleRevoked) {
      Alert.alert(
        tr('Your account is deleted', 'Votre compte est supprimé'),
        tr(
          'One step is left on your side: on your iPhone, open Settings → your name → Sign in with Apple, and remove Polis Pass.',
          'Il vous reste une étape : sur votre iPhone, ouvrez Réglages → votre nom → Se connecter avec Apple, puis retirez Polis Pass.',
        ),
      );
    }
    await signOut();
  }

  async function run(proof: { forgotPin?: boolean }) {
    setBusy(true);
    setError(undefined);
    try {
      await remove(proof);
    } catch (e) {
      setError(
        (e as { code?: string }).code === 'sign_in_again'
          ? tr('To delete without your PIN, sign out and sign in again, then come back here within 10 minutes.', 'Pour supprimer sans votre NIP, déconnectez-vous et reconnectez-vous, puis revenez ici dans les 10 minutes.')
          : (e as Error).message,
      );
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card>
        <Txt v="headline">{tr('This can’t be undone', 'Cette action est irréversible')}</Txt>
        <Txt v="callout" muted>
          {tr(
            'Your documents leave this app, and your messages, requests, appointments, saved cards and signatures are deleted. Payment receipts are kept, without your account. Your physical cards and any tickets you owe are not affected.',
            'Vos documents quittent l’application, et vos messages, demandes, rendez-vous, cartes enregistrées et signatures sont supprimés. Les reçus de paiement sont conservés, sans votre compte. Vos cartes physiques et vos contraventions impayées ne changent pas.',
          )}
        </Txt>
      </Card>
      {error && <Notice tone="danger">{error}</Notice>}
      {confirming && pinSet ? (
        <>
          <PinPad title={tr('Enter your PIN to delete your account', 'Entrez votre NIP pour supprimer votre compte')} onComplete={(pin) => remove({ pin })} />
          {emailCodeMode && <Button title={tr('I forgot my PIN', 'J’ai oublié mon NIP')} variant="ghost" size="md" loading={busy} onPress={() => void run({ forgotPin: true })} />}
        </>
      ) : (
        <Button
          title={confirming ? tr('Yes, delete my account', 'Oui, supprimer mon compte') : tr('Delete my account', 'Supprimer mon compte')}
          variant="danger"
          loading={busy}
          onPress={() => (confirming ? void run({}) : setConfirming(true))}
        />
      )}
      <Button title={tr('Keep my account', 'Garder mon compte')} variant="ghost" size="md" onPress={() => router.back()} />
    </Screen>
  );
}
