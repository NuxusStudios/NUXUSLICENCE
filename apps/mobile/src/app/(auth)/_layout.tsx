import { Stack } from 'expo-router';
import { APP_NAME } from '../../lib/config';
import { useI18n } from '../../lib/i18n';
import { fonts, useTheme } from '../../lib/theme';

export default function AuthLayout() {
  const { t, tr } = useI18n();
  const c = useTheme();
  return (
    <Stack
      // Same header as the signed-in screens (src/app/_layout.tsx).
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerShadowVisible: false,
        headerTintColor: c.text,
        headerTitleStyle: { color: c.text, fontFamily: fonts.semibold, fontSize: 17 },
        contentStyle: { backgroundColor: c.bg },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="welcome" options={{ headerShown: false, title: APP_NAME }} />
      <Stack.Screen name="sign-in" options={{ title: t('signIn') }} />
      <Stack.Screen name="register" options={{ title: t('getStarted') }} />
      <Stack.Screen name="forgot" options={{ title: tr('Forgot password', 'Mot de passe oublié') }} />
    </Stack>
  );
}
