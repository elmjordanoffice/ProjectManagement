import { View } from 'react-native';
import { BAR_GROWS } from '@almodeer/tokens';
import { frameWords, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretLeftIcon, MagnifyingGlassIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { headOf, headSaid } from './around';
import type { ByPath, FrameFacts, GoLiveDrawings, PageBarProps } from './contract';
import { barForm } from './fold';
import { heardAs } from './Heard';
import { useOpener } from './openers';
import { MyFace, SEARCH_KEYS } from './Sidebar';

/** What stands under the name at the head of a phone: go-live's words, or how many projects there are and which is open. Null where there is nothing to say. */
export function useHeadLine(facts: FrameFacts, goLive: GoLiveDrawings | null, page: ByPath | null) {
  const { locale } = useLook();
  const { around } = facts;
  const w = frameWords(locale);
  if (!around) return null;
  // Read beside someone else, a page says no forecast.
  if (around.kind === 'project') return around.goLive && goLive && !page?.shared ? <goLive.Words {...around.goLive} /> : null;
  if (around.count === null) return null;
  const projects = pluralise(locale, w.projects, around.count);
  const words = around.kind === 'projects' && around.open ? interpolate(w.isOpen, { projects, name: isolate(around.open) }) : projects;
  return (
    <Words as="small" tone="mute">
      {words}
    </Words>
  );
}

/** The bar at the head of a phone: the way back, the project with one line on go-live, search and the person. It takes the ground of what is under it, so no line stands between them. */
export function PageBar({ facts, goLive = null, page, opened, onOpen }: PageBarProps) {
  const { c, locale, m, window, scale } = useLook();
  const { around, me, invited } = facts;
  const [projects, search, account] = [useOpener('projects'), useOpener('search'), useOpener('account')];
  const line = useHeadLine(facts, goLive, page);
  const head = around ? headOf(around, m) : null;
  const heard = heardAs(around ? headSaid(around, locale, m, !!goLive && !page?.shared) : null);
  const slim = barForm({ width: window.width, scale }) === 'name';
  const back = page?.back;
  const square = { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <Ground of={page?.quiet ? 'quiet' : 'paper'} role="banner" style={{ zIndex: 15, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingVertical: 4, paddingStart: 20, paddingEnd: 10 }}>
      {back ? (
        <Target to={{ href: back.href }} aria-label={interpolate(m.nav.back, { page: back.words })} style={[square, { marginStart: -14 }]}>
          <Icon icon={CaretLeftIcon} weight="bold" directional color={c.ink} />
        </Target>
      ) : null}
      {around && head ? (
        <Target
          ref={projects}
          to={{ onPress: () => onOpen(opened === 'projects' ? null : 'projects') }}
          aria-label={heard.label}
          aria-expanded={opened === 'projects'}
          {...domProps({ 'aria-haspopup': 'menu' })}
          style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }}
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
        <View aria-hidden style={{ flex: 1 }}>
          <View style={{ width: 150, height: 16, borderRadius: 6, backgroundColor: c.fill }} />
        </View>
      )}
      <Target ref={search} to={{ onPress: () => onOpen('search') }} aria-label={m.nav.search} aria-expanded={opened === 'search'} {...domProps({ 'aria-haspopup': 'dialog', 'aria-keyshortcuts': SEARCH_KEYS })} style={square}>
        <Icon icon={MagnifyingGlassIcon} size={22} color={c.ink} />
      </Target>
      <Target
        ref={account}
        to={{ onPress: () => onOpen(opened === 'account' ? null : 'account') }}
        aria-label={[me.initials, me.name, ...(invited ? [invited] : [])].join(locale === 'ar' ? '، ' : ', ')}
        aria-expanded={opened === 'account'}
        {...domProps({ 'aria-haspopup': 'menu' })}
        style={square}
      >
        <MyFace me={me} invited={invited} />
      </Target>
    </Ground>
  );
}
