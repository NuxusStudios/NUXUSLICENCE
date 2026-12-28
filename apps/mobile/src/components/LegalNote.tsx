import { Txt } from './ui';
import { useI18n } from '../lib/i18n';
import { PAGES, openPage } from '../lib/links';
import { useTheme } from '../lib/theme';

/** Terms and privacy, shown wherever someone signs in or creates an account. */
export function LegalNote() {
  const c = useTheme();
  const { tr, lang } = useI18n();
  return (
    <Txt v="caption" muted style={{ textAlign: 'center' }}>
      {tr('By continuing, you accept the ', 'En continuant, vous acceptez les ')}
      <Txt v="caption" color={c.accent} accessibilityRole="link" onPress={() => openPage(PAGES.terms(lang))} style={{ textDecorationLine: 'underline' }}>
        {tr('terms of use', 'conditions d’utilisation')}
      </Txt>
      {tr(' and the ', ' et la ')}
      <Txt v="caption" color={c.accent} accessibilityRole="link" onPress={() => openPage(PAGES.privacy(lang))} style={{ textDecorationLine: 'underline' }}>
        {tr('privacy policy', 'politique de confidentialité')}
      </Txt>
      .
    </Txt>
  );
}
