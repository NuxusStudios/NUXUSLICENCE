import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

/** Public pages. The App Store listing uses the same addresses. */
const page = (name: string) => (lang: 'en' | 'fr') => `https://polispass.com/${name}${lang === 'fr' ? '-fr' : ''}.html`;
export const PAGES = { privacy: page('privacy'), terms: page('terms'), support: page('support') };

export function openPage(url: string) {
  if (Platform.OS === 'web') return void Linking.openURL(url);
  void WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
}
