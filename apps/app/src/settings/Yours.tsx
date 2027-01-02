import { useState } from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, isolateName, settingsPageWords } from '@almodeer/i18n';
import { Act, Field, KeysOf, Row, Rows, useLook, Words } from '../kit';
import { DEPUTY_KEYS } from '../kit/frame/DeputyButton';
import { FOLD_KEYS, SEARCH_KEYS } from '../kit/frame/Sidebar';
import { Face } from '../drawings/marks';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Logo } from '../shell/Logo';
import { useShell } from '../shell/ShellContext';
import { useGuest } from '../shell/useFrameFacts';
import { useSession } from '../state/session';
import { useCoarsePointer } from '../theme/prefs';
import { useTheme } from '../theme/ThemeProvider';
import { useTurns } from '../theme/useTurns';
import { faceOf } from '../today/faces';
import { shortcutText } from '../ui/keys';
import { isWeb } from '../ui/web';
import { AppearancePicture } from './AppearancePicture';
import { PictureChoices } from './PictureChoices';
import { Elsewhere } from './Elsewhere';
import { Lock } from './Lock';
import { OwnSwitch } from './OwnSwitch';
import { Held, Section, Sections } from './Section';
import { useKeeping } from './useKeeping';
import { Vibration } from './Vibration';

/** A person's own settings, kept with their account: they follow them to every device. */
export function Yours() {
  // By what the device is worked with, not by the window's width: a computer's page made four times as large is as narrow as a phone's.
  const coarse = useCoarsePointer();
  return (
    <Sections>
      <You />
      <Language />
      <Appearance />
      {isWeb ? null : <Vibration />}
      {isWeb && !coarse ? <Keyboard /> : null}
      <About />
    </Sections>
  );
}

function You() {
  const { locale, c } = useLook();
  const { you: w } = settingsPageWords(locale);
  const { me } = useSession();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const { keep, under } = useKeeping<'name'>();
  const [typed, setTyped] = useState<string | null>(null);
  const was = me.user.name;
  const name = (typed ?? was).trim();
  // The person's name stands across the app: as the server has it, before the account and the pages that name them are read again.
  const set = async (to: string) => {
    await client.me.updateProfile.mutate({ name: to });
    qc.setQueryData(trpc.me.get.queryKey(), (me) => me && { ...me, user: { ...me.user, name: to } });
    await qc.invalidateQueries();
  };
  const leave = () => {
    if (name && name !== was) keep('name', w.name, () => set(name).then(() => setTyped((now) => (now?.trim() === name ? null : now))), () => set(was));
  };
  return (
    <Section name={w.title}>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ marginTop: 6 }}>
          <Face size="large" {...faceOf({ name: was, side: 'internal' }, was)} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field
            label={w.name}
            value={typed ?? was}
            onChange={(words) => setTyped(words.slice(0, 200))}
            onLeave={leave}
            onSubmit={leave}
            help={w.nameHelp}
            error={name ? null : interpolate(w.nameNeeded, { name: isolateName(locale, was) })}
          />
          {under('name')}
        </View>
      </View>
      <View style={{ marginTop: 16, borderTopWidth: 1, borderColor: c.hair }}>
        <Held value={me.user.email} note={w.signIn} end={<Lock />} />
      </View>
      <Elsewhere />
    </Section>
  );
}

const LANGUAGES = [
  { id: 'en', words: 'English', letters: 'Aa' },
  { id: 'ar', words: 'العربية', letters: 'أبجد' },
] as const;

function Language() {
  const { locale, c } = useLook();
  const { setLocale } = useTurns();
  const { language } = settingsPageWords(locale);
  return (
    <Section name={language}>
      <PictureChoices
        label={language}
        choices={LANGUAGES.map(({ id, words, letters }) => ({
          id,
          words,
          language: id,
          picture: (
            <View style={{ alignSelf: 'stretch', flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet }}>
              <Words as="title">{letters}</Words>
            </View>
          ),
        }))}
        chosen={locale}
        onChoose={setLocale}
      />
    </Section>
  );
}

function Appearance() {
  const { locale } = useLook();
  const { appearancePref } = useTheme();
  const { setAppearancePref } = useTurns();
  const { appearance: w } = settingsPageWords(locale);
  return (
    <Section name={w.title}>
      <PictureChoices label={w.title} choices={(['system', 'light', 'dark'] as const).map((id) => ({ id, words: w[id], picture: <AppearancePicture of={id} /> }))} chosen={appearancePref} onChoose={setAppearancePref} />
    </Section>
  );
}

/** The keys a person uses every day, and the way to the rest. */
function Keyboard() {
  const { locale, layout, m } = useLook();
  const { oneKeyShortcuts } = useSession().me.user;
  const { keyboard: w } = settingsPageWords(locale);
  const { openShortcuts } = useShell();
  // A client's or a vendor's representative has no Deputy in the frame.
  const guest = useGuest();
  const keys = [
    { words: w.search, of: SEARCH_KEYS },
    ...(guest ? [] : [{ words: w.deputy, of: DEPUTY_KEYS }]),
    ...(layout === 'desktop' ? [{ words: w.fold, of: FOLD_KEYS }] : []),
    { words: w.undo, of: 'Control+Z Meta+Z' },
  ];
  return (
    <Section name={w.title} list>
      <Rows label={w.title}>
        {keys.map(({ words, of }) => (
          <Row key={words} plain name={<>{words}</>} end={<KeysOf keys={[shortcutText(of)]} />} />
        ))}
        <Row plain name={<>{w.every}</>} end={oneKeyShortcuts ? <KeysOf keys={['?']} /> : undefined} open={{ onPress: openShortcuts }} />
      </Rows>
      <OwnSwitch of="oneKeyShortcuts" label={m.keys.oneKey} note={m.keys.oneKeyIs} />
    </Section>
  );
}

function About() {
  const { locale, m } = useLook();
  const { about: w } = settingsPageWords(locale);
  const { openAbout } = useShell();
  return (
    <Section name={w.title}>
      <View style={{ gap: 12, alignItems: 'flex-start' }}>
        <Logo width={locale === 'ar' ? 128 : 176} />
        <Words tone="mute" balance style={{ maxWidth: 460 }}>
          {w.is}
        </Words>
        <Act onPress={openAbout}>{w.deputy}</Act>
        <Words as="small" tone="mute">
          {interpolate(m.about.version, { version: Constants.expoConfig?.version ?? '' })}
        </Words>
      </View>
    </Section>
  );
}
