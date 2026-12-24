import { useMemo } from 'react';
import { View } from 'react-native';
import { BAR_GROWS } from '@almodeer/tokens';
import { frameWords, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { GoLiveWords } from '../../drawings/slip/GoLive';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretLeftIcon, MagnifyingGlassIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { headOf, headSaid } from './around';
import type { ByPath, FrameFacts, PageBarProps } from './contract';
import { barForm } from './fold';
import { heardAs } from '../Heard';
import { useOpener } from './openers';
import { MyFace, SEARCH_KEYS } from './Sidebar';
import { PIECE, TopBar } from './TopBar';

/** From this width the way back leaves the whole of go-live's line its room. */
const BESIDE_BACK = 390;

/** What stands under the name at the head of a phone: go-live's words, or how many projects there are and which is open. Null where there is nothing to say. */
export function useHeadLine(facts: FrameFacts, page: ByPath | null) {
  const { locale, window } = useLook();
  const { around } = facts;
  const shared = !!page?.shared;
  const brief = !!page?.back && window.width < BESIDE_BACK;
  // The same element for as long as it says the same: the page is told of it, and would be drawn again each time the bars fold.
  return useMemo(() => {
    if (!around) return null;
    // Read beside someone else, a page says no forecast.
    if (around.kind === 'project') return around.goLive && !shared ? <GoLiveWords {...around.goLive} brief={brief} /> : null;
    if (around.count === null) return null;
    const w = frameWords(locale);
    const words = around.kind === 'projects' && around.open ? interpolate(w.isOpen, { name: isolate(around.open) }) : pluralise(locale, w.projects, around.count);
    return (
      <Words as="small" tone="mute">
        {words}
      </Words>
    );
  }, [around, shared, brief, locale]);
}

/** The bar at the head of a phone: the way back, the project with one line on go-live, and search with the person. */
export function PageBar({ facts, page, opened, onOpen, height, onHeight, small }: PageBarProps) {
  const { c, locale, m, window, scale } = useLook();
  const { around, me, invited } = facts;
  const [projects, search, account] = [useOpener('projects'), useOpener('search'), useOpener('account')];
  const line = useHeadLine(facts, page);
  const head = around ? headOf(around, m) : null;
  const heard = heardAs(around ? headSaid(around, locale, m, !page?.shared) : null);
  const slim = barForm({ width: window.width, scale }) === 'name';
  const back = page?.back;
  const square = { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <TopBar
      height={height}
      onHeight={onHeight}
      small={small}
      back={
        back ? (
          <Target to={{ href: back.href, back: true }} aria-label={interpolate(m.nav.back, { page: back.words })} style={[square, { marginStart: -8 }]}>
            <Icon icon={CaretLeftIcon} weight="bold" directional color={c.ink} />
          </Target>
        ) : null
      }
      head={
        around && head ? (
          <Target
            ref={projects}
            to={{ onPress: () => onOpen(opened === 'projects' ? null : 'projects') }}
            ring="inside"
            aria-label={heard.label}
            aria-expanded={opened === 'projects'}
            {...domProps({ 'aria-haspopup': 'menu' })}
            style={{ minHeight: PIECE, justifyContent: 'center', paddingVertical: 4, paddingHorizontal: back ? 12 : 18, borderRadius: PIECE / 2 }}
          >
            {heard.words}
            <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ flexShrink: 1 }}>
                <Words record={head.record} tight weight="600" grows={slim ? BAR_GROWS : undefined}>
                  {head.words}
                </Words>
              </View>
              <Icon icon={CaretDownIcon} weight="bold" size={12} color={c.ink} />
            </View>
            {slim ? null : <View aria-hidden>{line}</View>}
          </Target>
        ) : (
          <View aria-hidden style={{ width: 150, height: 16, marginHorizontal: 18, borderRadius: 6, backgroundColor: c.fill }} />
        )
      }
      end={
        <>
          <Target ref={search} to={{ onPress: () => onOpen('search') }} ring="inside" aria-label={m.nav.search} aria-expanded={opened === 'search'} {...domProps({ 'aria-haspopup': 'dialog', 'aria-keyshortcuts': SEARCH_KEYS })} style={[square, { borderRadius: 22 }]}>
            <Icon icon={MagnifyingGlassIcon} size={22} color={c.ink} />
          </Target>
          <Target
            ref={account}
            to={{ onPress: () => onOpen(opened === 'account' ? null : 'account') }}
            ring="inside"
            aria-label={[me.initials, me.name, ...(invited ? [invited] : [])].join(locale === 'ar' ? '، ' : ', ')}
            aria-expanded={opened === 'account'}
            {...domProps({ 'aria-haspopup': 'menu' })}
            style={[square, { borderRadius: 22 }]}
          >
            <MyFace me={me} invited={invited} />
          </Target>
        </>
      }
    />
  );
}
