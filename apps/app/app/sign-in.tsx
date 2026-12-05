import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { authClient, devSignIn, fetchServerConfig } from '../src/lib/auth';
import { clearLocalData } from '../src/lib/query';
import { Logo } from '../src/shell/Logo';
import { markJustSignedIn } from '../src/state/session';
import { useTheme } from '../src/theme/ThemeProvider';
import { Avatar, Button, Card, Divider, ListRow, Segmented, Spinner, Text, TextField } from '../src/ui';
import { ArrowRightIcon } from '../src/ui/icons';
import { Icon } from '../src/ui/Icon';

type Provider = 'google' | 'microsoft';

/** Only paths inside the app are accepted as a destination after sign-in. */
function safeNext(next: string | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export default function SignIn() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeNext(params.next);
  const config = useQuery({ queryKey: ['serverConfig'], queryFn: fetchServerConfig, staleTime: 60_000 });
  // Already signed in: go straight on. The session check answers "no session" without an error.
  const session = useQuery({ queryKey: ['session'], queryFn: () => authClient.getSession(), retry: false, gcTime: 0 });
  const [otherEmail, setOtherEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (session.data?.data?.user) return <Redirect href={next as Href} />;

  const social = async (provider: Provider) => {
    const name = provider === 'google' ? 'Google' : 'Microsoft';
    if (!config.data?.providers[provider]) {
      setNotice(interpolate(t.m.signIn.notConfigured, { provider: name }));
      return;
    }
    setBusy(provider);
    markJustSignedIn();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const result = await authClient.signIn.social({ provider, callbackURL: `${origin}${next}` });
    if (result.error) {
      setBusy(null);
      setNotice(t.m.signIn.failed);
    }
  };

  const asDemoUser = async (email: string) => {
    setBusy(email);
    try {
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
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.c.surface }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: phone ? space[4] : space[8] }}>
      <View style={{ position: 'absolute', top: space[4], end: space[4] }}>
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
      <View role="main" style={{ width: '100%', maxWidth: 440, gap: space[6], marginTop: space[12] }}>
        <View style={{ alignItems: 'center', gap: space[4] }}>
          <Logo width={t.locale === 'ar' ? 150 : 220} />
          <Text variant="body" tone="muted" align="center">
            {t.m.common.tagline}
          </Text>
        </View>
        <Card padding={phone ? space[5] : space[8]} style={{ borderRadius: radius.l }}>
          <View style={{ gap: space[4] }}>
            <View style={{ gap: space[1] }}>
              <Text variant="title2" level={1} display>
                {t.m.signIn.title}
              </Text>
              <Text variant="body" tone="muted">
                {next.startsWith('/invite/') ? t.m.signIn.invited : t.m.signIn.body}
              </Text>
            </View>
            <Button label={t.m.signIn.google} block onPress={() => void social('google')} loading={busy === 'google'} />
            <Button label={t.m.signIn.microsoft} block onPress={() => void social('microsoft')} loading={busy === 'microsoft'} />
            {notice ? (
              <Text variant="footnote" tone="danger" role="alert">
                {notice}
              </Text>
            ) : null}
          </View>
        </Card>
        {config.isPending ? (
          <Spinner />
        ) : config.data?.devSignIn ? (
          <Card padding={0} style={{ borderRadius: radius.l, overflow: 'hidden' }}>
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
                  label={`${t.m.signIn.devTitle}: ${u.name}`}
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
    </ScrollView>
  );
}
