import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Stone } from '../../drawings';
import { Target, Unfolds, useLook, usePage, Words, type TargetNode } from '../../kit';
import { usePlace } from '../../kit/parts/landing';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretUpIcon } from '../../ui/icons';

/** The column its stone stands in, and the space after it. */
export const STONE = 18;
export const AFTER = 14;
/** In large letters a narrow window has no room for a long word between its stone and its arrow: they stand over it. */
export const isApart = (width: number, scale: number) => width / scale < 200;

/**
 * One thing the room asks about. Closed it is a line that says when it bites, or how it was answered; open, its words are a
 * heading and all of it stands under them. The stone says whether it has an answer.
 */
export function ItemRow({ name, note, answered, first, open, onToggle, landing, children }: { name: string; note: ReactNode; answered: boolean; /** Nothing stands over it to be parted from. */ first: boolean; open: boolean; onToggle: () => void; landing: string; children?: ReactNode }) {
  const { c, layout, scale } = useLook();
  const node = usePlace<TargetNode>(landing);
  const phone = layout === 'phone';
  const apart = isApart(usePage().width, scale);
  const stone = (
    <View style={{ width: STONE * scale, alignItems: 'center' }}>
      <Stone state={answered ? 'done' : 'open'} size={open && !phone ? 1.25 : 1} />
    </View>
  );
  const arrow = <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={16 * Math.min(scale, 1.6)} color={c.mute} />;
  return (
    <View role="listitem" style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
      <View role="heading" aria-level={2}>
        <Target ref={node} to={{ onPress: onToggle }} aria-expanded={open} style={{ flexDirection: 'row', alignItems: open ? 'flex-start' : 'center', gap: phone ? 10 : AFTER, minHeight: 68, paddingTop: open ? (first ? 0 : phone ? 14 : 22) : 12, paddingBottom: open ? 4 : 12 }}>
          {({ hovered }) => {
            const words = (
              <View style={apart ? null : { flex: 1, minWidth: 0 }}>
                <Words as={open ? 'title' : 'name'} record="whole" balance style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                  {name}
                </Words>
                {open ? null : (
                  <Words as="note" tone="mute" balance>
                    {note}
                  </Words>
                )}
              </View>
            );
            return apart ? (
              <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  {stone}
                  {arrow}
                </View>
                {words}
              </View>
            ) : (
              <>
                <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: AFTER }}>
                  {stone}
                  {words}
                </View>
                <View style={{ marginTop: open ? 9 : 0 }}>{arrow}</View>
              </>
            );
          }}
        </Target>
      </View>
      <Unfolds open={open} style={{ paddingBottom: 36, paddingStart: phone ? 0 : STONE * scale + AFTER }}>
        {children}
      </Unfolds>
    </View>
  );
}
