/**
 * The person's own Settings, from the account menu (UX-59): their profile, the language and
 * appearance (saved to their account, so they follow them to other devices), the keyboard
 * shortcuts, when a phone vibrates, and what Almodeer and Deputy are.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { httpStatus, useTRPC } from '../lib/trpc';
import { useShell } from '../shell/ShellContext';
import { useSession } from '../state/session';
import { useTheme, type AppearancePref } from '../theme/ThemeProvider';
import { Avatar, Button, Kbd, PageHeader, Segmented, Text, TextField, isWeb, useToast } from '../ui';
import { KeyboardIcon } from '../ui/icons';
import { Fact, SETTINGS_WIDTH, SettingsCard } from './parts';
import { Vibration } from './Vibration';

function Profile() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const { me } = useSession();
  const s = t.m.settings;
  const [name, setName] = useState(me.user.name);
  const [error, setError] = useState<string | null>(null);
  // A name saved on another device, or just now, becomes the field's starting point.
  useEffect(() => setName(me.user.name), [me.user.name]);
  const save = useMutation(
    trpc.me.updateProfile.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async () => {
        await qc.invalidateQueries(trpc.me.get.queryFilter());
        toast.success(s.nameSaved);
      },
      // Only a name the server will not take is the name's fault.
      onError: (e) => (httpStatus(e) === 400 ? setError(s.nameRefused) : undefined),
    }),
  );
  const changed = name.trim() !== me.user.name;
  const submit = () => {
    if (!name.trim()) {
      setError(s.nameNeeded);
      return;
    }
    setError(null);
    if (changed) save.mutate({ name: name.trim() });
  };
  return (
    <SettingsCard title={s.profile} body={s.profileBody} leading={<Avatar name={me.user.name} size={32} />}>
      <TextField
        label={s.name}
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError(null);
        }}
        onSubmitEditing={submit}
        autoComplete="name"
        maxLength={200}
        error={error}
      />
      <Fact label={s.email} value={me.user.email} lang="en" help={s.emailHelp} />
      {save.error && httpStatus(save.error) !== 400 && !save.isPending ? (
        <View role="alert">
          <Text variant="footnote" tone="danger">
            {saveErrorText(t, save.error)}
          </Text>
        </View>
      ) : null}
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={s.saveName} variant="primary" disabled={!changed} loading={save.isPending} onPress={submit} />
      </View>
    </SettingsCard>
  );
}

function Look() {
  const t = useTheme();
  const s = t.m.settings;
  return (
    <SettingsCard title={s.look} body={s.lookBody}>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.account.language}
        </Text>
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
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.account.appearance}
        </Text>
        <Segmented<AppearancePref>
          label={t.m.account.appearance}
          value={t.appearancePref}
          onChange={t.setAppearancePref}
          segments={[
            { value: 'system', label: t.m.account.system },
            { value: 'light', label: t.m.account.light },
            { value: 'dark', label: t.m.account.dark },
          ]}
        />
      </View>
    </SettingsCard>
  );
}

function Shortcuts() {
  const t = useTheme();
  const shell = useShell();
  const s = t.m.settings;
  return (
    <SettingsCard title={s.shortcuts} body={s.shortcutsBody}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Button label={s.showShortcuts} icon={KeyboardIcon} onPress={shell.openShortcuts} />
        <Kbd>?</Kbd>
      </View>
    </SettingsCard>
  );
}

function About() {
  const { m } = useTheme();
  const shell = useShell();
  return (
    <SettingsCard title={m.about.title} body={m.settings.aboutBody}>
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={m.account.about} onPress={shell.openAbout} />
      </View>
    </SettingsCard>
  );
}

export function AccountSettings() {
  const t = useTheme();
  // Shortcuts are for a keyboard: a phone has none to list, as in the account menu.
  const keys = isWeb && t.layout !== 'phone';
  return (
    <View style={{ width: '100%', maxWidth: SETTINGS_WIDTH }}>
      <PageHeader title={t.m.settings.title} subtitle={keys ? t.m.settings.taglineKeys : t.m.settings.tagline} />
      <View style={{ gap: space[5] }}>
        <Profile />
        <Look />
        {isWeb ? null : <Vibration />}
        {keys ? <Shortcuts /> : null}
        <About />
      </View>
    </View>
  );
}
