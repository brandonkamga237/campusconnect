import Constants from 'expo-constants';

/**
 * Adresse de la gateway vue du téléphone. En développement, c'est la machine qui sert l'application
 * (celle du QR code). EXPO_PUBLIC_GATEWAY_URL permet d'en imposer une autre.
 */
function resolveGateway(): string {
  const configured = process.env.EXPO_PUBLIC_GATEWAY_URL;
  if (configured) return configured.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:8080`;
}

export const GATEWAY_URL = resolveGateway();
