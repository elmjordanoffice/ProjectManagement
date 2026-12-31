import { useState } from 'react';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { CACHE_VERSION, PERSIST_MAX_AGE, persister, queryClient, refreshKept, shouldPersist } from '../src/lib/query';
import { usePathname } from '../src/lib/here';
import { TRPCProvider, createClient } from '../src/lib/trpc';
import { LettersHere, opensPaper } from '../src/links/useOpenOnce';
import { LookProvider } from '../src/kit/look';
import { OnPhone } from '../src/phone/OnPhone';
import { Launch } from '../src/shell/Launch';
import { Whole } from '../src/shell/Missing';
import { useLetters } from '../src/theme/faces';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { ToastProvider } from '../src/ui/Toast';

function Root() {
  const t = useTheme();
  const ready = useLetters(t.locale);
  // Whoever opens a link sees the sheet it leads to at once, and not the app's own picture.
  const paper = opensPaper(usePathname());
  return (
    <ToastProvider>
      <StatusBar style={t.appearance === 'dark' ? 'light' : 'dark'} />
      {ready || paper ? (
        <Whole>
          <OnPhone>
            <LettersHere.Provider value={ready}>
              <Slot />
            </LettersHere.Provider>
          </OnPhone>
        </Whole>
      ) : (
        <Launch />
      )}
    </ToastProvider>
  );
}

export default function RootLayout() {
  const [trpcClient] = useState(createClient);
  const inner = (
    <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
      <Root />
    </TRPCProvider>
  );
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LookProvider>
          {persister ? (
            <PersistQueryClientProvider
              client={queryClient}
              persistOptions={{ persister, maxAge: PERSIST_MAX_AGE, buster: CACHE_VERSION, dehydrateOptions: { shouldDehydrateQuery: shouldPersist, shouldDehydrateMutation: () => false } }}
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
