import { useState } from 'react';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { CACHE_VERSION, PERSIST_MAX_AGE, persister, queryClient, refreshKept, shouldPersist } from '../src/lib/query';
import { TRPCProvider, createClient } from '../src/lib/trpc';
import { LookProvider } from '../src/kit/look';
import { Launch } from '../src/shell/Launch';
import { Whole } from '../src/shell/Missing';
import { lookFonts } from '../src/theme/fonts';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { ToastProvider } from '../src/ui/Toast';

function Root({ ready }: { ready: boolean }) {
  const t = useTheme();
  return (
    <ToastProvider>
      <StatusBar style={t.appearance === 'dark' ? 'light' : 'dark'} />
      {ready ? (
        <Whole>
          <Slot />
        </Whole>
      ) : (
        <Launch />
      )}
    </ToastProvider>
  );
}

export default function RootLayout() {
  // The new look's letters, and the two bold weights that the older pages still use.
  const [fontsLoaded, fontError] = useFonts({ ...lookFonts, IBMPlexSansArabic_700Bold, Inter_700Bold });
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
        <LookProvider>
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
        </LookProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
