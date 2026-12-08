import { useState } from 'react';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { CACHE_VERSION, PERSIST_MAX_AGE, persister, queryClient, refreshKept, shouldPersist } from '../src/lib/query';
import { TRPCProvider, createClient } from '../src/lib/trpc';
import { Launch } from '../src/shell/Launch';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { ToastProvider } from '../src/ui';

function Root({ ready }: { ready: boolean }) {
  const t = useTheme();
  return (
    <ToastProvider>
      <StatusBar style={t.appearance === 'dark' ? 'light' : 'dark'} />
      {ready ? <Slot /> : <Launch />}
    </ToastProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [trpcClient] = useState(createClient);
  // A font that fails to load falls back to the system face rather than blocking the app.
  const ready = fontsLoaded || fontError !== null;
  const inner = (
    <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
      <Root ready={ready} />
    </TRPCProvider>
  );
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {persister ? (
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{ persister, maxAge: PERSIST_MAX_AGE, buster: CACHE_VERSION, dehydrateOptions: { shouldDehydrateQuery: shouldPersist } }}
            onSuccess={refreshKept}
          >
            {inner}
          </PersistQueryClientProvider>
        ) : (
          <QueryClientProvider client={queryClient}>{inner}</QueryClientProvider>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
