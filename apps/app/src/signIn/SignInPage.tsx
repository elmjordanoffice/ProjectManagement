import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, type Href } from 'expo-router';
import { headlines, signInWords } from '@almodeer/i18n';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts } from '../kit/parts/Buttons';
import { LargeThing } from '../kit/parts/LargeThing';
import { Loading, NotLoaded } from '../kit/parts/States';
import { Words } from '../kit/Words';
import { Logo } from '../shell/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { domProps, useDocumentTitle, web } from '../ui/web';
import { Development } from './Development';
import { Example } from './Example';
import { useSignIn } from './useSignIn';
import { WaysIn } from './WaysIn';
import { WhatWentWrong } from './WhatWentWrong';

/** The example stands beside the words from this width, in the reader's own size of letters, and under them below it. */
const BESIDE = 1000;
/** The large thing starts this far down, so that nothing under it ever moves it. */
const AIR = 0.18;

/**
 * Sign-in: what the app is for in one line, and the ways in. The large thing has one place in every state: what went wrong
 * and the list for development stand under the ways in, and push nothing up. Where that list is the only way in, it is open.
 */
export function SignInPage() {
  const { c, dir, layout, locale, scale, window } = useLook();
  const { top, bottom } = useSafeAreaInsets();
  const w = signInWords(locale);
  const { next, ended, config, signedIn, wrong, going, withAccount, asPerson } = useSignIn();
  useDocumentTitle(w.title);
  const accountWrong = wrong && wrong.why !== 'dev' ? wrong.why : null;
  const noAccount = !!config.data && !Object.values(config.data.providers).some(Boolean);
  const demo = !!config.data?.devSignIn;
  const says = next.startsWith('/invite/') ? w.invited : ended && next !== '/' ? w.ended : !noAccount ? w.work : demo ? w.noWay.demo : null;
  if (signedIn) return <Redirect href={next as Href} />;

  const phone = layout === 'phone';
  const beside = window.width / scale >= BESIDE;
  const side = phone ? 20 : beside ? 64 : 80;
  const widest = beside ? undefined : { width: '100%' as const, maxWidth: 720, alignSelf: 'center' as const };
  const words = (
    <View style={[{ paddingTop: top + (phone ? 20 : 40), paddingHorizontal: side, paddingBottom: phone ? 20 : 40 }, beside ? { width: '50%' } : null]}>
      <View style={widest}>
        <Top />
        <View role="main" {...domProps({ id: 'main' })} style={{ maxWidth: 560 * scale, marginTop: phone ? 28 : Math.max(48, Math.round(window.height * AIR)) }}>
          <LargeThing says={headlines.signIn.always({ locale })} />
          {says ? (
            <Words tone="mute" style={{ marginTop: phone ? 10 : 14 }}>
              {says}
            </Words>
          ) : null}
          {noAccount && demo && !accountWrong ? null : (
            <View style={{ marginTop: phone ? 24 : 28, gap: 16, maxWidth: 440 * scale }}>
              {config.isPending ? (
                <Loading blocks={[{ kind: 'drawing', height: 52 }, { kind: 'drawing', height: 52 }]} />
              ) : config.isError ? (
                <NotLoaded error={config.error} onRetry={() => void config.refetch()} />
              ) : !noAccount ? (
                <WaysIn has={config.data.providers} going={going} onChoose={(way) => void withAccount(way)} />
              ) : demo ? null : (
                <NoWayIn asking={config.isFetching} onAgain={() => void config.refetch()} />
              )}
              {accountWrong ? <WhatWentWrong why={accountWrong} /> : null}
            </View>
          )}
          {config.data?.devSignIn ? (
            <View style={{ marginTop: noAccount ? (phone ? 16 : 20) : phone ? 12 : 40 }}>
              <Development people={config.data.devUsers} only={noAccount} going={going} wrong={wrong} onChoose={(email) => void asPerson(email)} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
  const example = (
    <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center' }}>
      <Example />
      <Words as="small" weight="400" tone="mute" align="center" style={{ marginTop: phone ? 12 : 40 }}>
        {w.example.name}
      </Words>
    </View>
  );
  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ flexGrow: 1, direction: dir, flexDirection: beside ? 'row' : 'column' }}>
      {words}
      <Ground of="quiet" style={beside ? { width: '50%' } : { flexGrow: 1, justifyContent: 'center', paddingVertical: phone ? 24 : 48, paddingHorizontal: side, paddingBottom: bottom + (phone ? 20 : 48) }}>
        {/* The list for development may be longer than the window. The example stays where it is. */}
        {beside ? <View style={[{ height: window.height, justifyContent: 'center', paddingHorizontal: side }, web({ position: 'sticky', top: 0 })]}>{example}</View> : example}
      </Ground>
    </ScrollView>
  );
}

/** Nobody can come in yet, and who can change that. It stands where the ways in would. */
function NoWayIn({ asking, onAgain }: { asking: boolean; onAgain: () => void }) {
  const { locale } = useLook();
  const { title, body, again } = signInWords(locale).noWay;
  return (
    <View>
      <Words weight="600">{title}</Words>
      <Words as="note" tone="mute">
        {body}
      </Words>
      <Acts>
        <Act waiting={asking} onPress={onAgain}>
          {again}
        </Act>
      </Acts>
    </View>
  );
}

/** Whose page it is, and the other language: nobody who isn't in yet has settings to change it in. */
function Top() {
  const { layout, locale } = useLook();
  const { setLocale } = useTheme();
  const other = locale === 'ar' ? 'en' : 'ar';
  return (
    <View role="banner" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20, minHeight: 44 }}>
      <Logo width={(locale === 'ar' ? 112 : 176) * (layout === 'phone' ? 0.8 : 1)} />
      <View {...domProps({ lang: other })}>
        <Act small ends onPress={() => setLocale(other)}>
          {other === 'ar' ? 'العربية' : 'English'}
        </Act>
      </View>
    </View>
  );
}
