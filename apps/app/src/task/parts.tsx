import { useEffect, useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Face } from '../drawings/marks';
import { afterPress } from '../kit/afterPress';
import { heardAs } from '../kit/Heard';
import { Act, Done, Unfolds, useTell } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Warning } from '../kit/parts/Warning';
import { useLook } from '../kit/look';
import { Target, type TargetNode } from '../kit/Target';
import { Words, type TextNode, type Tone } from '../kit/Words';
import { LastElsewhere, Saving } from '../state/historyParts';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { isWeb, web } from '../ui/web';
import { giveRoom } from './hand';
import { useTaskPage, type FoldId, type TaskSaid } from './useTask';
import type { FaceSide } from './view';

/** Letters this large take a row's end under its name. */
export const LARGE = 1.6;

/** A part of the panel that isn't folded, a little apart from the one before it. */
export function Block({ children, gap = 24 }: { children: ReactNode; gap?: number }) {
  return <View style={{ marginTop: gap }}>{children}</View>;
}

/** The words over a short list. */
export function Heading({ children, landing }: { children: ReactNode; landing?: string }) {
  const node = usePlace<TextNode>(landing);
  return (
    <Words ref={node} landing={landing !== undefined} as="note" weight="600" heading={3} balance={false}>
      {children}
    </Words>
  );
}

/** A part that stays folded until it is pressed: its name, what it says at a glance, a caret. What opens is brought into sight. */
export function Fold({ id, title, note, first = false, children }: { id: FoldId; title: string; note: string; first?: boolean; children: ReactNode }) {
  const { c, scale } = useLook();
  const page = useTaskPage();
  const open = page.open.has(id);
  const large = scale >= LARGE;
  const heard = heardAs(open || !note ? null : `${title}. ${note}`);
  return (
    <View style={{ marginTop: first ? 26 : 0, borderTopWidth: 1, borderColor: c.hair }}>
      <View role="heading" aria-level={3}>
        <Target to={{ onPress: () => page.toggle(id) }} ring="inside" aria-expanded={open} aria-label={heard.label} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          {({ hovered }) => (
            <>
              {heard.words}
              <View aria-hidden={heard.hidden} style={large ? { flex: 1 } : { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
                <Words weight="500" style={[{ flexShrink: 0 }, hovered ? { textDecorationLine: 'underline' } : null]}>
                  {title}
                </Words>
                {open ? null : (
                  <Words as="note" tone="mute" align={large ? undefined : 'end'} style={large ? null : { flex: 1, minWidth: 0 }}>
                    {note}
                  </Words>
                )}
              </View>
              <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={14} color={c.mute} />
            </>
          )}
        </Target>
      </View>
      <Unfolds bring open={open} style={{ paddingBottom: 16 }}>
        {children}
      </Unfolds>
    </View>
  );
}

/** One fact, its name before it. Where it can be changed it is pressed, and what changes it opens right under it. */
export function Fact({ name, value, tone, first = false, said, open = false, onPress, landing, children }: { name: string; value: ReactNode; tone?: Tone; first?: boolean; /** What a screen reader hears of the press. */ said?: string; open?: boolean; onPress?: (() => void) | undefined; landing?: string; children?: ReactNode }) {
  const { c, scale } = useLook();
  const node = usePlace<TargetNode>(landing);
  const large = scale >= LARGE;
  const heard = heardAs(said ?? null);
  const inside = (hovered: boolean) => (
    <>
      {heard.words}
      <Words as="note" tone="mute" hidden={heard.hidden} style={large ? null : { flexShrink: 0, maxWidth: '55%' }}>
        {name}
      </Words>
      <View aria-hidden={heard.hidden} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, large ? null : { flex: 1, justifyContent: 'flex-end' }]}>
        <Words weight="500" tone={tone} align={large ? undefined : 'end'} style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
          {value}
        </Words>
        {onPress ? <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={c.mute} /> : null}
      </View>
    </>
  );
  const shape = { minHeight: 44, paddingVertical: 8, flexDirection: large ? ('column' as const) : ('row' as const), alignItems: large ? ('flex-start' as const) : ('center' as const), gap: large ? 0 : 14 };
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
      {onPress ? (
        <Target ref={node} to={{ onPress }} ring="inside" aria-expanded={open} aria-label={heard.label} style={shape}>
          {({ hovered }) => inside(hovered)}
        </Target>
      ) : (
        <View style={shape}>{inside(false)}</View>
      )}
      <Unfolds open={open} style={{ gap: 14, paddingTop: 6, paddingBottom: 18 }}>
        {children}
      </Unfolds>
    </View>
  );
}

/** Clear of the panel's head, and of the fade over its foot. */
const CLEAR = web({ scrollMarginTop: 14, scrollMarginBottom: 34 });

/** What a day just given would do, with its Save: it comes in sight, and not under the panel's foot. */
export function Comes({ children }: { children: ReactNode }) {
  const node = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    if (isWeb) (node.current as unknown as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <View ref={node} style={[{ gap: 14 }, CLEAR]}>
      {children}
    </View>
  );
}

/**
 * What the last change made in this part did, or why it wasn't made: one line, or one for each of several comments that were
 * removed. Whoever has gone on to something else meanwhile stays there: nothing moves under their hand for what they did
 * before, unless it wasn't made. Each line goes by when it was itself asked for.
 */
export function Said({ at }: { at: string }) {
  const { saids, saidAt } = useTaskPage();
  if (saidAt !== at) return null;
  return (
    <>
      {saids.map((said, i) => (
        <SaidOnce key={said.of ? `${said.of} ${said.words}` : i} at={at} said={said} />
      ))}
      {saids.some((said) => said.tone !== 'error') ? <Saving /> : null}
    </>
  );
}

function SaidOnce({ at, said: here }: { at: string; said: TaskSaid }) {
  const { w, goneOn } = useTaskPage();
  const tell = useTell();
  const node = useRef<ComponentRef<typeof View>>(null);
  const stays = useRef(false);
  useLayoutEffect(() => {
    const gone = goneOn(here.askedAt);
    stays.current = here.tone !== 'error' && gone;
    if (gone && node.current && isWeb) giveRoom(node.current as unknown as HTMLElement);
  }, [here]);
  useEffect(() => {
    if (here.tone === 'success') tell(here.words);
    if (stays.current) return;
    // It is seen wherever it stands in the panel, once what was pressed has given way to it, and never in the middle of another press.
    const wait = setTimeout(() => {
      if (isWeb) afterPress(() => (node.current as unknown as HTMLElement | null)?.scrollIntoView({ block: 'nearest' }));
    }, 60);
    return () => clearTimeout(wait);
  }, [here, tell]);
  return here.tone !== 'error' ? (
    <View ref={node} style={[{ marginTop: 6 }, CLEAR]}>
      {here.tone === 'asked' ? <LastElsewhere words={here.words} undo={here.undo} /> : <Done words={here.words} undo={here.undo} landing={at} />}
    </View>
  ) : (
    <View ref={node} style={CLEAR}>
      <WhyNot words={here.words}>
        {here.undo ? (
          <View style={{ marginVertical: -10 }}>
            <Act small onPress={here.undo}>
              {w.schedule.undo}
            </Act>
          </View>
        ) : null}
      </WhyNot>
    </View>
  );
}

/** Why what was asked for wasn't done, and what can be done about it. */
export function WhyNot({ words, children }: { words: string; children?: ReactNode }) {
  return (
    <View role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 }}>
      <Warning beside="note" size={18} />
      <Words as="note" weight="600" style={{ flexShrink: 1 }}>
        {words}
      </Words>
      {children}
    </View>
  );
}

export const FaceOf = ({ name, side, size = 'small' }: { name: string | null; side?: FaceSide; size?: 'small' | 'phone' | 'medium' }) => <Face initials={name ? initialsOf(name) : undefined} side={name ? side : undefined} size={size} />;
