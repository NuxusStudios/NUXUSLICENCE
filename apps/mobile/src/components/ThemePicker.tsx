import { useI18n } from '../lib/i18n';
import { setThemePreference, useThemePreference, type ThemePreference } from '../lib/theme';
import { Segmented } from './ui';

/** Follow the device, or force the light or dark theme. */
export function ThemePicker() {
  const { tr } = useI18n();
  return (
    <Segmented<ThemePreference>
      value={useThemePreference()}
      onChange={setThemePreference}
      options={[
        { value: 'system', label: tr('System', 'Système') },
        { value: 'light', label: tr('Light', 'Clair') },
        { value: 'dark', label: tr('Dark', 'Sombre') },
      ]}
    />
  );
}
