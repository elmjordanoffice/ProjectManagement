import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, type Href } from 'expo-router';
import { headlines, signInWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { PageGround } from '../kit/PageGround';
import { Act, Acts } from '../kit/parts/Buttons';
import { LargeThing } from '../kit/parts/LargeThing';
import { Loading, NotLoaded } from '../kit/parts/States';
import { useTiled } from '../kit/tiles/look';
import { ToolTile } from '../kit/tiles/Tile';
import { Words } from '../kit/Words';
import { Logo } from '../shell/Logo';
import { useTurns } from '../theme/useTurns';
import { domProps, useDocumentTitle, web } from '../ui/web';
import { Development } from './Development';
import { Example } from './Example';
import { useSignIn } from './useSignIn';
import { WaysIn } from './WaysIn';
import { WhatWentWrong } from './WhatWentWrong';

/** The example's tile stands beside the words' from this width, in the reader's own size of letters, and under it below that. */
const BESIDE = 900;
/** The two tiles together, and what each keeps round its words. */
const MOST = 1120;
const PAD = 48;
/** The words' tile is at least this tall, so an error doesn't make it larger. It stands a little over the middle of a wide window, and nothing on it ever moves it. */
const LEAST = 408;
const OVER = 96;

/**
 * Sign-in: what the app is for in one line, and the ways in. The large thing has one place in every state: what went wrong
 * and the list for development stand under the ways in, and push nothing up. Where that list is the only way in, it is open.
 */
export function SignInPage() {
  const { dir, layout, locale, scale, window } = useLook();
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
  const side = phone ? 12 : beside ? 48 : 40;
  const across = Math.min(MOST, window.width - side * 2);
  const words = (
    <View role="main" {...domProps({ id: 'main' })} style={{ maxWidth: 560 * scale }}>
      <LargeThing says={headlines.signIn.always({ locale })} />
      {says ? (
        <Words tone="mute" style={{ marginTop: phone ? 8 : 10 }}>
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
  );
  const example = (
    <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center' }}>
      <Example />
      <Words as="small" weight="400" tone="mute" align="center" style={{ marginTop: phone ? 12 : 36 }}>
        {w.example.name}
      </Words>
    </View>
  );
  return (
    <PageGround>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, direction: dir, paddingTop: top + (phone ? 12 : 24), paddingBottom: bottom + (phone ? 12 : 40), paddingHorizontal: side }}>
        <Top />
        <View style={{ width: '100%', maxWidth: MOST, alignSelf: 'center', marginTop: phone ? 12 : beside ? Math.max(20, Math.round((window.height - LEAST) / 2) - OVER) : 28 }}>
          <Tiles across={across} beside={beside} words={words} example={example} />
        </View>
      </ScrollView>
    </PageGround>
  );
}

/** What is said and the ways in on one tile, and what the app keeps in view on the other. */
function Tiles({ across, beside, words, example }: { across: number; beside: boolean; words: ReactNode; example: ReactNode }) {
  const { layout } = useLook();
  const { space } = useTiled();
  const pad = layout === 'phone' ? space.pad : PAD;
  const width = (beside ? (across - space.gap) / 2 : across) - pad * 2;
  const tile = [{ borderRadius: space.radius, paddingVertical: pad }, beside ? { flex: 1, minWidth: 0, minHeight: LEAST } : null];
  return (
    <View style={{ flexDirection: beside ? 'row' : 'column', alignItems: beside ? 'flex-start' : 'stretch', gap: space.gap }}>
      <ToolTile width={width} pad={pad} style={tile}>
        {words}
      </ToolTile>
      {/* The list for development may be longer than the window. The example stays where it is. */}
      <ToolTile width={width} pad={pad} style={[tile, beside ? [{ justifyContent: 'center' }, web({ position: 'sticky', top: 24 })] : null]}>
        {example}
      </ToolTile>
    </View>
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
  const { setLocale } = useTurns();
  const other = locale === 'ar' ? 'en' : 'ar';
  return (
    <View role="banner" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20, minHeight: 44, paddingHorizontal: layout === 'phone' ? 8 : 0 }}>
      <Logo width={(locale === 'ar' ? 112 : 176) * (layout === 'phone' ? 0.8 : 1)} />
      <View {...domProps({ lang: other })}>
        <Act small ends onPress={() => setLocale(other)}>
          {other === 'ar' ? 'العربية' : 'English'}
        </Act>
      </View>
    </View>
  );
}
