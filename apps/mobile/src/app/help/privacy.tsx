import { Button, Card, Screen, Txt } from '../../components/ui';
import { DEMO_MODE } from '../../lib/config';
import { useI18n } from '../../lib/i18n';
import { PAGES, openPage } from '../../lib/links';
import { space } from '../../lib/theme';

/** Short version of apps/web/privacy.html. Keep the two saying the same thing. */
export default function Privacy() {
  const { tr, lang } = useI18n();
  const stored: [string, string] = DEMO_MODE
    ? [tr('What is stored', 'Ce qui est conservé'), tr('Nothing leaves this phone. This demo version runs without a server, and what you enter is forgotten when the app closes.', 'Rien ne quitte ce téléphone. Cette version de démonstration fonctionne sans serveur, et ce que vous entrez est oublié à la fermeture de l’application.')]
    : [tr('What is stored', 'Ce qui est conservé'), tr('Your email address, to sign you in. What you do with the sample documents: requests, bookings, practice payments, messages, preferences, a signature if you draw one, and a log of who checked a document. A notification address for your phone, if you allow notifications. Your PIN, scrambled so we can’t read it. Technical records such as your IP address.', 'Votre courriel, pour vous connecter. Ce que vous faites avec les documents fictifs : demandes, rendez-vous, paiements d’essai, messages, préférences, signature si vous en dessinez une, et journal des vérifications. Une adresse de notification, si vous les acceptez. Votre NIP, brouillé pour que nous ne puissions pas le lire. Des données techniques comme votre adresse IP.')];
  const sections: [string, string][] = [
    [tr('Please don’t enter real documents', 'N’entrez pas de vrais documents'), tr('This is a test version with made-up documents for a made-up person. Don’t enter your own licence, health card or other ID.', 'Ceci est une version d’essai avec les documents fictifs d’une personne fictive. N’entrez pas votre permis, votre carte Santé ni aucune autre pièce d’identité.')],
    stored,
    [tr('Practice steps', 'Étapes simulées'), tr('The scan and selfie are simulated: no photo is taken or sent. Payments are simulated too: no card is charged.', 'La numérisation et l’égoportrait sont simulés : aucune photo n’est prise ni envoyée. Les paiements aussi : aucune carte n’est débitée.')],
    [tr('Permissions', 'Autorisations'), tr('Camera: only to scan a QR code you want to check. Notifications: to tell you a message is waiting. Face ID or fingerprint: optional app lock. The app works without any of them.', 'Appareil photo : seulement pour lire un code QR à vérifier. Notifications : pour signaler un nouveau message. Face ID ou empreinte : verrouillage facultatif. L’application fonctionne sans ces autorisations.')],
    [tr('Sharing', 'Partage'), tr('A QR code shows only what you picked, and every check is listed in “Who verified my ID”. We don’t sell data, show ads or track you.', 'Un code QR ne montre que ce que vous avez choisi, et chaque vérification figure dans le journal. Nous ne vendons pas de données, n’affichons pas de publicité et ne vous suivons pas.')],
    [tr('Deleting it', 'Suppression'), tr('Account → Delete account removes your sign-in and your records right away.', 'Compte → Supprimer le compte retire votre connexion et vos données immédiatement.')],
  ];
  return (
    <Screen>
      {sections.map(([h, b]) => (
        <Card key={h} style={{ gap: space.xs }}>
          <Txt v="headline">{h}</Txt>
          <Txt v="callout" muted>
            {b}
          </Txt>
        </Card>
      ))}
      <Button title={tr('Read the full policy', 'Lire la politique complète')} variant="secondary" icon="open-outline" onPress={() => openPage(PAGES.privacy(lang))} />
      <Button title={tr('Terms of use', 'Conditions d’utilisation')} variant="ghost" size="md" onPress={() => openPage(PAGES.terms(lang))} />
    </Screen>
  );
}
