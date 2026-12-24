import { ScrollView, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { frameWords } from '@almodeer/i18n';
import { Tooltip } from '../../ui';
import { Icon, type IconComponent } from '../../ui/Icon';
import { MagnifyingGlassIcon, SidebarSimpleIcon } from '../../ui/icons';
import { domProps, web } from '../../ui/web';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { headSaid } from './around';
import type { RailProps } from './contract';
import { DeputyButton } from './DeputyButton';
import { Glass } from './Glass';
import { Heard } from '../Heard';
import { useOpener } from './openers';
import { useSamePlace } from './samePlace';
import { BAR_RADIUS, FOLD_KEYS, MyFace, SEARCH_KEYS } from './Sidebar';
import { Tab } from './Tabs';
import { Tile } from './Tile';

/** How wide the rail is. */
export const RAIL = 92;

/** A place on it, and the most it grows to with its name. */
const PLACE = 86;
const WIDEST = RAIL - 2;
const NAME_LINE = 17;
/** The rail is narrow, and its longest name, Organisation, has to stay inside its place. */
const RAIL_GROWS = 1.1;

/** The rail: all a tablet has, and what the sidebar folds to. It shows no forecast, and no project's name while one project is open. */
export function Rail({ facts, opened, onOpen, onUnfold, shared = false, lit = false }: RailProps) {
  const { m, locale } = useLook();
  const { around, spaces, others, here, needs, deputy, me, invited } = facts;
  const [projects, search, account] = [useOpener('projects'), useOpener('search'), useOpener('account')];
  const bar = useSamePlace();
  const and = locale === 'ar' ? '، ' : ', ';
  return (
    <Glass ref={bar} role="navigation" aria-label={m.nav.mainNavigation} kind="side" stands={lit ? undefined : 'beside'} radius={BAR_RADIUS} style={{ position: 'absolute', zIndex: 20, top: 12, bottom: 12, start: 12, width: RAIL }}>
      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', gap: 4, paddingVertical: 10 }}>
        <Target
          ref={projects}
          to={{ onPress: () => onOpen(opened === 'projects' ? null : 'projects') }}
          off={!around}
          aria-label={around ? `${around.kind === 'project' ? around.initials + and : ''}${headSaid(around, locale, m, !shared)}` : m.shell.switcher}
          aria-expanded={opened === 'projects'}
          {...domProps({ 'aria-haspopup': 'menu' })}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Tile around={around} />
        </Target>
        {onUnfold ? <Tool icon={SidebarSimpleIcon} directional label={m.shell.expandSidebar} keys={FOLD_KEYS} expanded={false} onPress={onUnfold} /> : null}
        <Tool ref={search} icon={MagnifyingGlassIcon} label={m.nav.search} keys={SEARCH_KEYS} popup="dialog" expanded={opened === 'search'} onPress={() => onOpen('search')} />
        {spaces.map((space, i) => {
          const on = here.space === space.id;
          return (
            <View key={space.id}>
              {i === 1 && around?.kind === 'projects' && around.open ? <Whose name={around.open} said={frameWords(locale).openProject} /> : null}
              <Place to={space.href} words={space.words} icon={space.icon} on={on} current={on ? (here.page || here.inside ? 'true' : 'page') : undefined} count={space.id === 'today' ? needs : 0} />
            </View>
          );
        })}
        {others.map((place) => {
          const on = here.space === place.id;
          return <Place key={place.id} to={place.href} words={place.words} icon={place.icon} on={on} current={on ? (here.inside ? 'true' : 'page') : undefined} />;
        })}
        <View style={{ marginTop: 'auto', paddingTop: 10, alignItems: 'center', gap: 10 }}>
          {deputy ? <DeputyButton form="rail" waiting={deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
          <Target
            ref={account}
            to={{ onPress: () => onOpen(opened === 'account' ? null : 'account') }}
            aria-label={[me.initials, me.name, ...(invited ? [invited] : [])].join(and)}
            aria-expanded={opened === 'account'}
            {...domProps({ 'aria-haspopup': 'menu' })}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <MyFace me={me} invited={invited} />
          </Target>
        </View>
      </ScrollView>
    </Glass>
  );
}

function Place({ to, ...rest }: { to: string; words: string; icon: IconComponent; on: boolean; current: 'page' | 'true' | undefined; count?: number }) {
  const { c, scale } = useLook();
  const width = Math.min(Math.max(PLACE, Math.round(PLACE * scale)), WIDEST);
  return <Tab {...rest} to={{ href: to }} close line={NAME_LINE} grows={RAIL_GROWS} countTop={5} ring="inside" bar="side" style={(hovered) => ({ width, minHeight: 58, gap: 3, borderRadius: 22, backgroundColor: hovered ? c.hover : undefined })} />;
}

function Tool({ icon, label, keys, directional, popup, expanded, onPress, ref }: { icon: IconComponent; label: string; keys: string; directional?: boolean; popup?: 'dialog'; expanded: boolean; onPress: () => void; ref?: ReturnType<typeof useOpener> }) {
  const { c } = useLook();
  return (
    <Target
      ref={ref}
      to={{ onPress }}
      aria-label={label}
      aria-expanded={expanded}
      {...domProps({ 'aria-haspopup': popup, 'aria-keyshortcuts': keys })}
      style={({ hovered }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
    >
      {({ hovered, focused }) => (
        <>
          <Icon icon={icon} size={22} directional={directional} color={c.ink} />
          <Tooltip label={label} shortcut={keys} show={hovered || focused} />
        </>
      )}
    </Target>
  );
}

/** Under Today, while it is every project's: the project that Plan, Run and Report still open. */
function Whose({ name, said }: { name: string; said: string }) {
  const { c } = useLook();
  return (
    <View style={{ width: PLACE, marginTop: 6, marginBottom: 4, paddingTop: 8, borderTopWidth: 1, borderColor: c.hair }}>
      <Heard>{said}</Heard>
      <Words record as="small" tone="mute" align="center" grows={RAIL_GROWS} style={web({ hyphens: 'auto' })}>
        {name}
      </Words>
    </View>
  );
}
