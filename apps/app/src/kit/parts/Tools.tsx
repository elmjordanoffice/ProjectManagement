import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon } from '../../ui/icons';
import { Tooltip } from '../../ui/Tooltip';
import { domProps, OFF_PAPER, web } from '../../ui/web';
import { edge, lined, OWN_INKS } from '../edge';
import { Grown } from '../frame/Grown';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { pressedIn } from './Buttons';
import type { DropProps, EitherProps, FootBarProps, ToolProps } from './contract';
import { usePlace } from './landing';

/** From here on words that keep to one line may break. */
const TALL = 1.6;

/** A tool of one shape, 40 to a pointer and 44 to a finger, whatever the window's width. Pointed at or reached by a key, it says its name and its keys. */
export function Tool({ icon, label, onPress, directional = false, off = false, on, keys, opens, landing }: ToolProps) {
  const { c, touch } = useLook();
  const place = usePlace<TargetNode>(landing);
  const size = touch ? 44 : 40;
  return (
    <Target
      ref={place}
      {...OFF_PAPER}
      to={{ onPress: off ? () => undefined : onPress }}
      off={off}
      aria-label={label}
      aria-expanded={opens?.open}
      {...domProps({ title: off ? label : undefined, 'aria-haspopup': opens ? 'menu' : undefined, 'aria-keyshortcuts': keys })}
      {...(on === undefined ? null : pressedIn(on))}
      style={({ hovered }) => ({ width: size, height: size, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: on ? c.fill : hovered && !off ? c.hover : undefined })}
    >
      {({ named }) => (
        <>
          <Icon icon={icon} weight="bold" directional={directional} size={18} color={off ? c.planned : c.ink} />
          <Tooltip label={label} shortcut={keys} show={named && !off && !opens?.open} />
        </>
      )}
    </Target>
  );
}

/** Words that open a menu under themselves. Where the largest text has no room for them on one line, they take the lines they need. A name takes two and is cut then, and what says that there are more stands beside it all the same. */
export function Drop({ children, record, icon, label, said, opens, onPress }: DropProps) {
  const { c, touch, scale } = useLook();
  const tall = scale >= TALL;
  return (
    <Target
      to={{ onPress }}
      aria-label={said ?? (label ? `${label}: ${children}` : undefined)}
      aria-expanded={opens.open}
      {...domProps({ 'aria-haspopup': 'menu' })}
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        minHeight: touch ? 44 : 36,
        maxWidth: '100%',
        paddingHorizontal: 12,
        borderRadius: corners.field,
        backgroundColor: hovered || opens.open ? c.hover : undefined,
      })}
    >
      {icon ? <Icon icon={icon} size={16} color={c.mute} /> : null}
      <Words as="note" weight="500" record={record} piece={!record && !tall} style={{ flexShrink: 1 }}>
        {children}
      </Words>
      <Icon icon={CaretDownIcon} weight="bold" size={12} color={c.mute} />
    </Target>
  );
}

/** Two readings of one drawing in one frame. The one that is on is ink. Where the largest text has no room for them, their words take two lines. */
export function Either<Id extends string>({ label, ways, chosen, onChoose }: EitherProps<Id>) {
  const { c, touch, focusRing, scale } = useLook();
  const tall = scale >= TALL;
  return (
    <View role="group" aria-label={label} style={[{ flexDirection: 'row', flexWrap: tall ? 'wrap' : 'nowrap', borderRadius: corners.field, overflow: 'hidden', flexShrink: tall ? 1 : 0 }, edge(c.control)]}>
      {ways.map(({ id, words }, i) => {
        const on = id === chosen;
        return (
          <Target
            key={id}
            to={{ onPress: () => onChoose(id) }}
            ring="inside"
            {...pressedIn(on)}
            style={({ hovered, focused }) => [
              { minHeight: touch ? 44 : 36, justifyContent: 'center', paddingHorizontal: 14, flexShrink: tall ? 1 : 0 },
              // Large words that don't fit beside each other stand under each other, and none is broken inside itself.
              tall ? [{ flexGrow: 1 }, web({ minWidth: 'min-content' })] : null,
              i ? null : { borderTopStartRadius: corners.field, borderBottomStartRadius: corners.field },
              i === ways.length - 1 ? { borderTopEndRadius: corners.field, borderBottomEndRadius: corners.field } : null,
              on ? [{ backgroundColor: c.ink }, OWN_INKS] : hovered ? { backgroundColor: c.hover } : null,
              // The ring's blue is too close to ink's white in the dark, so a line of the page parts them.
              on && focused ? edge(c.paper, focusRing + 1.5) : null,
            ]}
          >
            <Words as="note" weight="600" piece={!tall} align="center" tone={on ? 'paper' : 'ink'}>
              {words}
            </Words>
          </Target>
        );
      })}
    </View>
  );
}

/** The least width that a bar's words keep beside its actions once the text is larger. */
const WORDS_WIDE = 360;
/** In a window narrower than this for its text a bar's long words have no room beside three actions. */
const NARROW = 1280;

/** One bar in one place, over the end of the tool it is about. It comes up into its place and leaves it as a message does. With larger text, or long words in a narrow window, its actions go under its words where they have no room beside them. */
export function FootBar({ children, acts, tight = false, wordy = false, place = 'foot' }: FootBarProps) {
  const { c, float, layout, scale, window } = useLook();
  const phone = layout === 'phone';
  const loose = !phone && (scale >= 1.25 || (wordy && window.width < NARROW * scale));
  const columnGap = tight ? 6 : 20;
  return (
    <Grown
      how="message"
      solid
      place={place}
      style={{
        minHeight: 64,
        flexDirection: 'row',
        flexWrap: phone || loose ? 'wrap' : 'nowrap',
        // One line of a bar that may wrap stands in its middle.
        alignContent: 'center',
        alignItems: 'center',
        columnGap,
        rowGap: 4,
        paddingVertical: 8,
        paddingStart: tight ? 20 : 22,
        paddingEnd: tight ? 8 : 12,
        borderRadius: corners.card,
        backgroundColor: c.raised,
        boxShadow: `0 0 0 1px ${c.hair}, ${float}`,
        ...lined(1),
      }}
    >
      {loose && acts ? <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: WORDS_WIDE, flexDirection: 'row', alignItems: 'center', columnGap }}>{children}</View> : children}
      {acts ? <View style={{ marginStart: 'auto', flexDirection: 'row', flexWrap: loose ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 20, rowGap: 8, flexShrink: loose ? 1 : 0 }}>{acts}</View> : null}
    </Grown>
  );
}
