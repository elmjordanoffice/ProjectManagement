import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Face } from '../drawings/marks';
import { heardAs } from '../kit/Heard';
import { Done, useTell } from '../kit/parts';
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
import { useTaskPage, type FoldId } from './useTask';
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
  const body = useRef<ComponentRef<typeof View>>(null);
  const stood = useRef(open);
  useEffect(() => {
    const opened = open && !stood.current;
    stood.current = open;
    const node = body.current as unknown as HTMLElement | null;
    if (!opened || !isWeb || !node) return;
    // As much of it as there is room for, with its name still over it.
    const wait = setTimeout(() => node.scrollIntoView({ block: node.offsetHeight > (node.closest('[role="dialog"], [role="complementary"]')?.clientHeight ?? 600) * 0.6 ? 'start' : 'nearest', behavior: 'auto' }), 30);
    return () => clearTimeout(wait);
  }, [open]);
  const large = scale >= LARGE;
  const heard = heardAs(open ? null : `${title}. ${note}`);
  return (
    <View ref={body} style={{ marginTop: first ? 26 : 0, borderTopWidth: 1, borderColor: c.hair }}>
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
      {open ? <View style={{ paddingBottom: 16 }}>{children}</View> : null}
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
      {open ? <View style={{ gap: 14, paddingTop: 6, paddingBottom: 18 }}>{children}</View> : null}
    </View>
  );
}

/** Clear of the panel's head, and of the fade over its foot. */
const CLEAR = web({ scrollMarginTop: 14, scrollMarginBottom: 34 });

/** What the last change made in this part did, or why it wasn't made. */
export function Said({ at }: { at: string }) {
  const { said, saidAt } = useTaskPage();
  const tell = useTell();
  const here = said && saidAt === at ? said : null;
  const node = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!here) return;
    if (here.tone === 'success') tell(here.words);
    // It is seen wherever it stands in the panel, once what was pressed has given way to it.
    const wait = setTimeout(() => {
      if (isWeb) (node.current as unknown as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
    }, 60);
    return () => clearTimeout(wait);
  }, [here, tell]);
  if (!here) return null;
  return here.tone !== 'error' ? (
    <View ref={node} style={[{ marginTop: 6 }, CLEAR]}>
      {here.tone === 'asked' ? <LastElsewhere words={here.words} undo={here.undo} /> : <Done words={here.words} undo={here.undo} landing={at} />}
      <Saving />
    </View>
  ) : (
    <View ref={node} role="alert" style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 }, CLEAR]}>
      <Warning beside="note" size={18} />
      <Words as="note" weight="600" style={{ flexShrink: 1 }}>
        {here.words}
      </Words>
    </View>
  );
}

export const FaceOf = ({ name, side, size = 'small' }: { name: string | null; side?: FaceSide; size?: 'small' | 'phone' | 'medium' }) => <Face initials={name ? initialsOf(name) : undefined} side={name ? side : undefined} size={size} />;
