import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { authClient, devSignIn, fetchServerConfig, settleSignOut } from '../src/lib/auth';
import { clearLocalData } from '../src/lib/query';
import { Logo } from '../src/shell/Logo';
import { markJustSignedIn } from '../src/state/session';
import { useTheme } from '../src/theme/ThemeProvider';
import { Avatar, Button, Canvas, Card, Divider, ErrorState, ListRow, Segmented, Spinner, Text, TextField, useDocumentTitle, web } from '../src/ui';
import { ArrowRightIcon } from '../src/ui/icons';
import { Icon } from '../src/ui/Icon';

type Provider = 'google' | 'microsoft' | 'oidc';

/** Only paths inside the app are accepted as a destination after sign-in. */
function safeNext(next: string | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export default function SignIn() {
  const t = useTheme();
  const router = useRouter();
  // A sign-in with a provider that fails or is cancelled comes back here with an error code.
  const params = useLocalSearchParams<{ next?: string; error?: string }>();
  const next = safeNext(params.next);
  const config = useQuery({
    queryKey: ['serverConfig'],
    queryFn: fetchServerConfig,
    staleTime: 60_000,
  });
  // Already signed in: go straight on. The session check answers "no session" without an error, and a sign-out that is still owed is finished before it.
  const session = useQuery({
    queryKey: ['session'],
    queryFn: () => settleSignOut().then(() => authClient.getSession()),
    retry: false,
    gcTime: 0,
  });
  const [otherEmail, setOtherEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [returnedError, setReturnedError] = useState(params.error ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  useDocumentTitle(t.m.signIn.title);

  if (session.data?.data?.user) return <Redirect href={next as Href} />;
  // account_not_linked: the address already has an account opened with another sign-in, and the
  // server joins the two only when both the new provider and the existing account confirmed the
  // address (apps/server/src/auth.ts). Signing in the earlier way works in either case.
  // not_invited and email_not_confirmed: the server's own rule on who may open an account here.
  const returnedNotice: Record<string, string> = {
    access_denied: t.m.signIn.cancelled,
    account_not_linked: t.m.signIn.notLinked,
    not_invited: t.m.signIn.notInvited,
    email_not_confirmed: t.m.signIn.notConfirmed,
  };
  const shownNotice = notice ?? (returnedError ? (returnedNotice[returnedError] ?? t.m.signIn.failed) : null);

  // Only the ways this copy has are offered, so no button leads nowhere.
  const has = config.data?.providers;
  const ways: { provider: Provider; label: string }[] = [
    ...(has?.google ? [{ provider: 'google' as const, label: t.m.signIn.google }] : []),
    ...(has?.microsoft ? [{ provider: 'microsoft' as const, label: t.m.signIn.microsoft }] : []),
    ...(has?.oidc ? [{ provider: 'oidc' as const, label: interpolate(t.m.signIn.other, { provider: has.oidc }) }] : []),
  ];

  const social = async (provider: Provider) => {
    setBusy(provider);
    setNotice(null);
    setReturnedError(null);
    try {
      await settleSignOut();
    } catch {
      setNotice(t.m.signIn.failed);
      setBusy(null);
      return;
    }
    // Whatever this device kept is forgotten before the sign-in starts, so it can never be shown
    // to whoever signs in next.
    await clearLocalData();
    markJustSignedIn();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const result = await authClient.signIn.social({
      provider,
      callbackURL: `${origin}${next}`,
      errorCallbackURL: `${origin}/sign-in?next=${encodeURIComponent(next)}`,
    });
    if (result.error) {
      setBusy(null);
      setNotice(t.m.signIn.failed);
    }
  };

  const asDemoUser = async (email: string) => {
    setBusy(email);
    try {
      await settleSignOut();
      await devSignIn(email);
      await clearLocalData();
      markJustSignedIn();
      router.replace(next as Href);
    } catch {
      setNotice(t.m.signIn.failed);
      setBusy(null);
    }
  };

  const phone = t.layout === 'phone';
  const wide = t.layout === 'desktop';
  return (
    <View style={{ flex: 1, backgroundColor: t.c.canvas }}>
      <Canvas />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: phone ? space[4] : space[8],
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: space[4],
            end: space[4],
            zIndex: 1,
          }}
        >
          <Segmented
            label={t.m.account.language}
            value={t.locale}
            onChange={t.setLocale}
            segments={[
              { value: 'en', label: 'English', lang: 'en' },
              { value: 'ar', label: 'العربية', lang: 'ar' },
            ]}
          />
        </View>
        <View
          role="main"
          style={{
            width: '100%',
            maxWidth: wide ? 1040 : 440,
            flexDirection: wide ? 'row' : 'column',
            alignItems: wide ? 'flex-start' : 'stretch',
            gap: wide ? space[16] : space[6],
            marginTop: space[12],
          }}
        >
          <View
            style={[
              {
                flex: wide ? 1 : undefined,
                alignItems: wide ? 'flex-start' : 'center',
                gap: space[5],
                paddingTop: wide ? space[16] : 0,
              },
              // The brand stays in view while the development list scrolls past it.
              wide ? web({ position: 'sticky', top: 0 }) : null,
            ]}
          >
            <Logo width={t.locale === 'ar' ? 150 : 220} />
            <Text
              variant="display"
              align={wide ? 'auto' : 'center'}
              style={
                wide ? { fontSize: 56, lineHeight: t.locale === 'ar' ? 84 : 62 } : { fontSize: 30, lineHeight: t.locale === 'ar' ? 48 : 36 }
              }
            >
              {t.m.common.tagline}
            </Text>
            {wide ? (
              <Text variant="headline" weight="400" tone="muted" style={{ maxWidth: 460 }}>
                {t.m.about.body}
              </Text>
            ) : null}
          </View>
          <View style={{ width: wide ? 440 : '100%', gap: space[4] }}>
            <Card padding={phone ? space[5] : space[8]}>
              <View style={{ gap: space[4] }}>
                <View style={{ gap: space[1] }}>
                  <Text variant="title2" level={1} display>
                    {t.m.signIn.title}
                  </Text>
                  <Text variant="body" tone="muted">
                    {next.startsWith('/invite/') ? t.m.signIn.invited : t.m.signIn.body}
                  </Text>
                </View>
                {ways.map(({ provider, label }) => (
                  <Button key={provider} label={label} size="large" block onPress={() => void social(provider)} loading={busy === provider} />
                ))}
                {config.isPending ? <Spinner /> : null}
                {config.data && !ways.length ? <Text variant="body">{t.m.signIn.notConfigured}</Text> : null}
                {config.isError ? <ErrorState onRetry={() => void config.refetch()} detail={config.error.message} /> : null}
                {shownNotice ? (
                  <Text variant="footnote" tone="danger" role="alert">
                    {shownNotice}
                  </Text>
                ) : null}
              </View>
            </Card>
            {config.data?.devSignIn ? (
              <Card padding={0}>
                <View style={{ padding: space[5], gap: space[1] }}>
                  <Text variant="headline" level={2}>
                    {t.m.signIn.devTitle}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {t.m.signIn.devBody}
                  </Text>
                </View>
                <Divider />
                <View style={{ padding: space[2] }}>
                  {config.data.devUsers.map((u) => (
                    <ListRow
                      key={u.email}
                      leading={<Avatar name={u.name} />}
                      title={u.name}
                      subtitle={u.projectRole ? t.m.projectRoles[u.projectRole] : t.m.orgRoles[u.orgRole]}
                      onPress={() => void asDemoUser(u.email)}
                      trailing={busy === u.email ? <Spinner /> : <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />}
                    />
                  ))}
                </View>
                <Divider />
                <View style={{ padding: space[5], gap: space[3] }}>
                  <TextField
                    label={t.m.signIn.devOther}
                    help={t.m.signIn.devOtherHelp}
                    value={otherEmail}
                    onChangeText={setOtherEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    inputMode="email"
                    onSubmitEditing={() => otherEmail.includes('@') && void asDemoUser(otherEmail.trim())}
                  />
                  <Button
                    label={t.m.signIn.devGo}
                    disabled={!otherEmail.includes('@')}
                    loading={busy === otherEmail.trim()}
                    onPress={() => void asDemoUser(otherEmail.trim())}
                  />
                </View>
              </Card>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
