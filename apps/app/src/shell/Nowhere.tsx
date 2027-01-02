import { View } from 'react-native';
import { headlines } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Act, Brief, edge, LargeThing, Row, Rows, Target, useInFrame, useLook, Words } from '../kit';
import { spoken } from '../kit/parts/LargeThing';
import { Icon } from '../ui/Icon';
import { MagnifyingGlassIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import { useShell } from './ShellContext';
import { useLastPages } from './useLastPages';

/** As wide as the field on a page that has one. */
const FIELD = 480;

/** An address that is no page of Almodeer: what looks for it, and the last pages this person had open. */
export function Nowhere() {
  const { locale, m, scale } = useLook();
  const { openSearch } = useShell();
  const last = useLastPages();
  const w = m.unknownPage;
  const says = headlines.states.nowhere({ locale });
  useInFrame({ name: spoken(says) });
  return (
    <Brief
      top={<LargeThing says={says} />}
      first={
        <View style={{ gap: 32 }}>
          <View style={{ maxWidth: FIELD * scale }}>
            <LooksLikeSearch onPress={openSearch}>{w.search}</LooksLikeSearch>
          </View>
          {last.length ? (
            <View>
              <Words as="note" tone="mute" heading={2}>
                {w.were}
              </Words>
              <Rows label={w.were}>
                {last.map((page) => (
                  <Row key={page.key} name={<Words weight="500">{page.label(m)}</Words>} open={{ href: page.href }} caret />
                ))}
              </Rows>
            </View>
          ) : (
            <Act href="/today">{w.today}</Act>
          )}
        </View>
      }
    />
  );
}

/** Looks like the field that it opens: search, with the cursor in its own. */
function LooksLikeSearch({ onPress, children }: { onPress: () => void; children: string }) {
  const { c, scale } = useLook();
  return (
    <Target
      to={{ onPress }}
      {...domProps({ 'aria-haspopup': 'dialog' })}
      style={({ hovered }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 8, paddingHorizontal: 14, borderRadius: corners.field, backgroundColor: c.field }, edge(hovered ? c.ink : c.control)]}
    >
      <Icon icon={MagnifyingGlassIcon} size={20 * Math.min(scale, 1.6)} color={c.mute} />
      <Words tone="mute" style={{ flex: 1 }}>
        {children}
      </Words>
    </Target>
  );
}
