import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { marks } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Face, Stones } from '../marks';
import { Measured } from '../../ui/Measured';
import type { StepsProps } from './contract';

/** The width of a step that needs no more room than its words, at the usual text size. */
const LYING = 560;
/** Past this many a count is its number, because nobody counts more stones. */
const MOST = 20;

/** From one stone to the next. */
const STONE = 21;

/** So many stones, in rows of so many. */
function Rows({ count, across }: { count: number; across: number }) {
  return (
    <View style={{ gap: 5 }}>
      {Array.from({ length: Math.ceil(count / across) }, (_, i) => (
        <Stones key={i} of={Array.from({ length: Math.min(across, count - i * across) }, () => 'open' as const)} />
      ))}
    </View>
  );
}

/** A thin line between two faces. */
function Wire({ upright = false }: { upright?: boolean }) {
  const { c } = useLook();
  const width = marks.line.contract;
  return <View aria-hidden style={upright ? { width, flexGrow: 1, minHeight: 10, backgroundColor: c.planned, marginVertical: 4 } : { height: width, flex: 1, backgroundColor: c.planned, marginHorizontal: 10 }} />;
}

const Said = ({ name, note }: { name: string; note: ReactNode }) => (
  <>
    <Words record="longer" tight weight="600">
      {name}
    </Words>
    {note}
  </>
);

/**
 * What work goes through, step by step: a face, what it is, and a stone for each thing that follows. Side by side along
 * one line where there is room for it, and one under the other on a phone.
 */
export function Steps({ steps, after }: StepsProps) {
  const { scale } = useLook();
  const [width, setWidth] = useState(0);
  const lying = width / scale >= LYING;
  const count = after && after.count <= MOST ? after.count : 0;
  if (!steps.length && !after) return null;
  return (
    <Measured onSize={(size) => setWidth(size.width)}>
      {width === 0 ? null : lying ? (
        <View role="list" style={{ flexDirection: 'row' }}>
          {steps.map(({ id, who, name, note, wide = 1 }, i) => (
            <View key={id} role="listitem" style={{ flex: wide, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', height: 48 }}>
                <Face initials={who.initials} side={who.side} photo={who.photo} size="medium" />
                {i + 1 < steps.length || after ? <Wire /> : null}
              </View>
              <View style={{ paddingTop: 10, paddingEnd: 28 }}>
                <Said name={name} note={note} />
              </View>
            </View>
          ))}
          {after ? (
            <View role="listitem" style={{ width: 148 * scale }}>
              <View style={{ minHeight: 48, justifyContent: 'center' }}>{count ? <Rows count={count} across={count % 5 === 1 ? 6 : 5} /> : null}</View>
              <View style={{ paddingTop: 10 }}>
                <Words tight weight="600">
                  {after.words}
                </Words>
                <Words as="note" tone="mute" balance>
                  {after.rest}
                </Words>
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <View role="list">
          {steps.map(({ id, who, name, note }, i) => (
            <View key={id} role="listitem" style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center' }}>
                <Face initials={who.initials} side={who.side} photo={who.photo} size="phone" />
                {i + 1 < steps.length || after ? <Wire upright /> : null}
              </View>
              <View style={{ flex: 1, minWidth: 0, paddingBottom: 18 }}>
                <Said name={name} note={note} />
              </View>
            </View>
          ))}
          {after ? (
            <View role="listitem" style={{ gap: 6, marginTop: 4 }}>
              {count ? <Rows count={count} across={Math.max(5, Math.floor(width / (STONE * scale)))} /> : null}
              <Words as="note" tone="mute">
                <Words weight="600" tone="ink">
                  {after.words}
                </Words>
                {` ${after.rest}`}
              </Words>
            </View>
          ) : null}
        </View>
      )}
    </Measured>
  );
}
