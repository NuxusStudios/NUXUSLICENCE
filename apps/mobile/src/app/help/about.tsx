import { Screen, Txt } from '../../components/ui';
import { APP_NAME } from '../../lib/config';
import { useI18n } from '../../lib/i18n';

export default function About() {
  const { tr } = useI18n();
  return (
    <Screen>
      <Txt v="title">{APP_NAME}</Txt>
      <Txt v="body">
        {tr(
          'One sign-in for your digital documents and government services: carry your driver’s licence, vehicle permits and health card; see camera and parking tickets linked to your plates; apply, pay, book visits, sign documents and track every request.',
          'Une seule connexion pour vos documents numériques et services gouvernementaux : vos permis, certificats d’immatriculation et carte santé; les contraventions de caméra et de stationnement liées à vos plaques; demandes, paiements, rendez-vous, signatures et suivi de chaque demande.',
        )}
      </Txt>
      <Txt v="caption" faint>
        {tr('Prototype. Not a government app; documents shown are specimens.', 'Prototype. Ce n’est pas une application gouvernementale; les documents affichés sont des spécimens.')}
      </Txt>
    </Screen>
  );
}
