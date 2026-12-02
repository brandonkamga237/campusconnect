import * as SecureStore from 'expo-secure-store';

// Coffre du téléphone (Keychain sur iOS, Keystore sur Android) : les jetons y sont chiffrés.
const KEY = 'campusconnect.session';

export const loadSession = () => SecureStore.getItemAsync(KEY);
export const saveSession = (value: string) => SecureStore.setItemAsync(KEY, value);
export const deleteSession = () => SecureStore.deleteItemAsync(KEY);
