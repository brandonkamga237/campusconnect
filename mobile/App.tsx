import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { restoreSession } from './src/api/session';
import { Navigation } from './src/navigation/Navigation';
import { colors } from './src/theme';
import { ToastProvider } from './src/ui';

export default function App() {
  const [fontsLoaded, fontsError] = useFonts({
    BricolageGrotesque_700Bold, InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold,
  });
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    void restoreSession().finally(() => setRestored(true));
  }, []);

  if (!restored || !(fontsLoaded || fontsError)) return <View style={{ flex: 1, backgroundColor: colors.night }} />;
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <StatusBar style="light" />
        <Navigation />
      </ToastProvider>
    </SafeAreaProvider>
  );
}
