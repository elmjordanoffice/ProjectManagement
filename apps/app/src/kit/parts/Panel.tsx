import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated as Pulled, KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { estimateTextWidth } from '@almodeer/charts';
import { formatNumber, partsWords } from '@almodeer/i18n';
import { corners, growthOf, styleOf } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { CaretLeftIcon, DotsThreeIcon, XIcon } from '../../ui/icons';
import { Icon } from '../../ui/Icon';
import { domProps, isWeb, web } from '../../ui/web';
import { useAside } from '../frame/useAside';
import { VERY_LARGE } from '../frame/fold';
import { Glass } from '../frame/Glass';
import { Grown } from '../frame/Grown';
import { MovedContext } from '../frame/openers';
import { useKeysRoom } from '../frame/useKeysRoom';
import { acted, stands, type PanelNow } from '../../lib/fromPanel';
import { InPanel } from '../inPanel';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words, type TextNode } from '../Words';
import { Round } from './Choosing';
import type { ListPanelProps, PanelProps } from './contract';
import { Field } from './Fields';
import { useFold } from './Fold';
import { useFound } from './found';
import { putOn } from './landing';
import { Layer } from './Layer';
import { Menu } from './Menu';
import { Row, Rows } from './Rows';
import { usePull, type Pull } from './usePull';
import { useWayBack } from './wayBack';

const WIDTH = { desktop: 420, tablet: 460 } as const;
/** Between the panel and the window's edges, off a phone. */
const IN = 12;
const PAD = 20;
/** Of its close button's 44, what the title's line gives it: the rest reaches into the air round it. */
const SHUT = 32;
/** So the shadow or the focus ring of the first thing in it isn't cut. */
const AIR = 8;
/** Of a phone's height, for a sheet that is read and for one that is filled in: its foot never stands on the field being asked for. */
const READ = 0.78;
const FILLED = 0.88;
/** A name that can be pressed stands over the handle, which reaches down into its line. */
const OVER_HANDLE = { zIndex: 2 } as const;
/** A finger here moves the sheet, not the page behind it, and a pointer selects no words on the way. */
const PULLED = web({ touchAction: 'none', userSelect: 'none' });
/** Between the foot of a sheet and the keys under it, and round the field that is written in. */
const CLEAR = 8;
/** The words fade out before the foot, so no line is cut through. */
const FADE = 28;
const FADED = `linear-gradient(#000 calc(100% - ${FADE}px), transparent)`;

/** The one that is open. Another takes its place. */
let current: (() => void) | null = null;

/**
 * What opens over the page: Deputy, a drafted message, a drawing as a list. Whoever holds it takes it away when it is closed,
 * by `open` or by leaving it out: it goes the way it came by itself.
 */
export function Panel({ open, ...rest }: PanelProps) {
  return open ? <Opened {...rest} /> : null;
}

/**
 * The panel while it is open. `inFrame` is Deputy's, which may stand open from one page to the next: on a desktop it has
 * its own place in the frame beside the page, and one left open the last time takes the keyboard from nobody.
 */
export function Opened({ onClose: leave, title, named = false, about = title, onTitle, sub, mark, back, more: groups, step, foot, fills = false, inFrame = false, shut, children }: Omit<PanelProps, 'open'> & {
  inFrame?: boolean;
  /** What its close button says where "Close" isn't enough. */
  shut?: string;
}) {
  const { c, dir, rtl, layout, locale, window, scale } = useLook();
  // For what is pressed in it: a change that fails once somebody has closed it is told by its name.
  const [own] = useState<PanelNow>(() => ({ about, gone: null }));
  useLayoutEffect(() => stands(own, about), [own, about]);
  const goes = (taken?: boolean) => {
    acted();
    leave(taken);
  };
  const onClose = () => goes();
  const insets = useContext(SafeAreaInsetsContext);
  const heading = useRef<TextNode>(null);
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  const phone = layout === 'phone';
  // Beside a page on a wide window, which stays bright and in use; over everything on a smaller one.
  const over = layout !== 'desktop';
  const here = inFrame && !over;
  const moved = useContext(MovedContext);
  // As it opened: a window that changes its size later moves nothing.
  const writes = useRef(!over);
  // Very large letters would leave a held foot most of the panel, so there it follows what is over it.
  const held = foot && scale < VERY_LARGE ? foot : null;
  const last = foot && !held ? foot : null;
  const share = fills ? FILLED : READ;
  const keys = useKeysRoom(phone);
  // While something is written in it, it has all of the window that the keys leave.
  const pull = usePull(keys.open ? 1 : share, onClose, body);
  useEffect(() => {
    if (keys.open && isWeb && holds(body.current)) document.activeElement?.scrollIntoView({ block: 'nearest' });
  }, [keys.open, window.height]);
  useWayBack(phone && !!back, () => back?.onPress());
  // A title's first line, with the room its close button takes. What stands beside the title keeps to the middle of it.
  const letters = styleOf('name', locale, layout).line * growthOf('name', scale);
  const line = Math.max(SHUT, letters);

  const taken = useRef(goes);
  useLayoutEffect(() => {
    taken.current = goes;
  });
  // Before anything of it is drawn, so that one that takes another's place is never seen beside it.
  useLayoutEffect(() => {
    const own = () => taken.current(true);
    current?.();
    current = own;
    return () => {
      if (current === own) current = null;
    };
  }, []);
  useEffect(() => {
    // It opens on what it is, not in its first field. Opened to write in, on a desktop, it opens in the field that asked for the keyboard.
    if (heading.current && (!here || moved.current) && !(writes.current && holds(body.current))) putOn(heading.current);
  }, [here, moved]);

  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    body.current?.scrollTo({ y: 0, animated: false });
    // A field to fill in, or what a press led to, may have the keyboard already.
    if (heading.current && !holds(body.current)) putOn(heading.current);
  }, [step]);

  // Words alone, longer than the panel, are scrolled by the keyboard once it can stand on them.
  const [stop, setStop] = useState(false);
  const measured = () => setStop(isWeb && longWords(body.current?.getScrollableNode() as HTMLElement | null | undefined));

  // Once something has gone under its head, the head has an edge, so the words below it aren't read as its own.
  const [gone, setGone] = useState(false);

  const under = keys.open ? CLEAR : PAD + (phone ? (insets?.bottom ?? 0) : 0);
  // The frame keeps clear of the screen's own edges by itself.
  const edges = here ? { top: IN, bottom: IN } : { top: IN + (insets?.top ?? 0), bottom: IN + (insets?.bottom ?? 0) };
  const titled = (
    <Words as="name" heading={2} landing ref={heading} record={named ? 'whole' : undefined} style={{ paddingVertical: (line - letters) / 2 }}>
      {title}
    </Words>
  );
  const wide = Math.min(WIDTH[layout === 'tablet' ? 'tablet' : 'desktop'] * Math.min(scale, 1.5), window.width - IN * 2);
  useAside(over ? null : wide + IN);
  const more = groups?.some((group) => group.length) ? groups : null;
  // What stands beside the title keeps a line of its own where a word of it would break otherwise, and very large letters more than one line.
  const room = (phone ? window.width : wide) - PAD * 2 - (back ? 36 : mark ? line + 10 : 0) - (more ? 86 : 42);
  const broad = (words: string) => estimateTextWidth(words, styleOf('name', locale, layout).size * growthOf('name', scale));
  const apart = broad(title) > room && (scale >= VERY_LARGE || title.split(/\s+/).some((word) => broad(word) > room));
  const before = back ? (
    <View style={{ height: line, justifyContent: 'center', marginStart: -12, marginEnd: -6 }}>
      <Round icon={CaretLeftIcon} label={back.words} onPress={back.onPress} size={18} directional />
    </View>
  ) : mark ? (
    <View style={{ height: line, justifyContent: 'center' }}>{mark}</View>
  ) : null;
  const ways = (
    <View style={{ height: line, flexDirection: 'row', alignItems: 'center', marginHorizontal: -6 }}>
      {more ? (
        <View>
          <Menu label={partsWords(locale).ways} groups={more} button={(way) => <More {...way} />} />
        </View>
      ) : null}
      <Round icon={XIcon} label={shut ?? partsWords(locale).close} onPress={onClose} size={18} />
    </View>
  );
  return (
    <Layer modal={over} here={here} onClose={onClose}>
      <KeyboardAvoidingView behavior={isWeb ? undefined : 'padding'} pointerEvents="box-none" style={[{ position: 'absolute', inset: 0, zIndex: 30, direction: dir }, here ? null : web({ position: 'fixed' }), keys.behind ? { paddingBottom: keys.behind } : null]}>
        <Grown
          how={phone ? 'sheet' : 'panel'}
          place="panel"
          middle={phone ? undefined : { x: rtl ? IN + wide / 2 : window.width - IN - wide / 2, y: window.height / 2 }}
          tall={phone ? pull.part : undefined}
          thrown={pull.thrown}
          dims={over ? { colour: c.scrim, onPress: onClose } : undefined}
          style={phone ? { marginTop: 'auto', maxHeight: '100%' } : { position: 'absolute', ...edges, end: IN, width: wide }}
        >
          <Pulled.View style={phone ? [{ flexShrink: 1 }, pull.style] : { flex: 1 }}>
            <Glass
              kind="panel"
              radius={phone ? corners.sheet : corners.card}
              stands={phone ? 'foot' : undefined}
              role={here ? 'complementary' : 'dialog'}
              aria-modal={over || undefined}
              aria-label={title}
              style={{ flex: 1 }}
              inner={{ gap: 14, paddingTop: phone ? PAD + 6 : PAD }}
            >
              <InPanel.Provider value={own}>
                {phone ? <Handle pull={pull} /> : null}
                <View {...(phone ? pull.handlers : null)} style={[{ paddingHorizontal: PAD }, apart ? null : { flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, phone ? PULLED : null, phone && onTitle ? OVER_HANDLE : null]}>
                  {apart ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      {before ?? <View />}
                      {ways}
                    </View>
                  ) : (
                    before
                  )}
                  <View style={apart ? null : { flex: 1, minWidth: 0 }}>
                    {onTitle ? (
                      <Target to={{ onPress: onTitle.onPress }} aria-label={onTitle.words} style={({ hovered }) => ({ marginHorizontal: -6, paddingHorizontal: 6, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
                        {titled}
                      </Target>
                    ) : (
                      titled
                    )}
                    {/* Its title alone while something is written: the field needs the room. */}
                    {keys.open ? null : typeof sub === 'string' ? (
                      <Words as="note" tone="mute">
                        {sub}
                      </Words>
                    ) : (
                      sub
                    )}
                  </View>
                  {apart ? null : ways}
                </View>
                {/* With no foot under them its words run on to the panel's own edge. */}
                <Pulled.View style={[{ flex: 1, minHeight: 0, overflow: 'hidden', marginTop: -AIR }, held ? web({ maskImage: FADED, WebkitMaskImage: FADED }) : null, phone ? (pull.body as object) : null]}>
                  <ScrollView ref={body} onScroll={(e) => setGone(e.nativeEvent.contentOffset.y > 1)} scrollEventThrottle={16} tabIndex={stop ? 0 : undefined} onLayout={measured} onContentSizeChange={measured} keyboardShouldPersistTaps="handled" style={web({ overscrollBehavior: 'contain', scrollPaddingTop: AIR + CLEAR, scrollPaddingBottom: FADE + CLEAR })} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: AIR, paddingBottom: held ? FADE : under }}>
                    {children}
                    {last ? <View style={{ gap: 8, marginTop: 26 }}>{last}</View> : null}
                  </ScrollView>
                  {gone ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: 1, backgroundColor: c.hair }} /> : null}
                </Pulled.View>
                {held ? <Pulled.View style={[{ gap: 8, paddingHorizontal: PAD, paddingBottom: under, marginTop: -14 }, phone ? pull.foot : null]}>{held}</Pulled.View> : null}
              </InPanel.Provider>
            </Glass>
          </Pulled.View>
        </Grown>
      </KeyboardAvoidingView>
    </Layer>
  );
}

function More({ opens, onPress }: { opens: { menu: true; open: boolean }; onPress: () => void }) {
  const { c, locale } = useLook();
  return (
    <Target
      to={{ onPress }}
      aria-label={partsWords(locale).ways}
      aria-expanded={opens.open}
      {...domProps({ 'aria-haspopup': 'menu' })}
      style={({ hovered }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered || opens.open ? c.hover : undefined })}
    >
      <Icon icon={DotsThreeIcon} weight="bold" size={22} color={c.ink} />
    </Target>
  );
}

/** It is longer than its place and holds nothing the keyboard could go to. */
const longWords = (part: HTMLElement | null | undefined) => !!part && part.scrollHeight > part.clientHeight + 1 && !part.querySelector('a[href], button, input, textarea, [tabindex="0"]');

/** The keyboard is somewhere in this part of the page. */
const holds = (part: unknown) => isWeb && (part as HTMLElement | null)?.contains(document.activeElement) === true;

/** The short line at the top of a phone's sheet: it can be pulled, or pressed for the same. */
function Handle({ pull }: { pull: Pull }) {
  const { c, locale } = useLook();
  const w = partsWords(locale);
  return (
    <View {...pull.handlers} style={[{ position: 'absolute', top: 0, start: 0, end: 0, alignItems: 'center', zIndex: 1 }, PULLED]} pointerEvents="box-none">
      <Target to={{ onPress: pull.turn }} aria-label={pull.whole ? w.shorter : w.taller} ring="inside" style={{ width: 88, height: 44, alignItems: 'center', paddingTop: 8, borderRadius: corners.field }}>
        <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: c.control }} />
      </Target>
    </View>
  );
}

/** Past this many names in all, the list can be searched. */
const SEARCHED = 20;

/** A drawing as a list: the same names and dates, all of them, in the drawing's order. */
export function ListPanel({ open, onClose, title, foot, note, groups }: ListPanelProps) {
  return (
    <Panel open={open} onClose={onClose} title={title} foot={foot}>
      <Listed note={note} groups={groups} />
    </Panel>
  );
}

const plain = (words: string) => words.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '');

/** What `ListPanel` shows, for a panel that has a step of its own for it. */
export function Listed({ note, groups }: Pick<ListPanelProps, 'note' | 'groups'>) {
  const { locale } = useLook();
  const w = partsWords(locale);
  const [query, setQuery] = useState('');
  const asked = plain(query.trim());
  const found = groups.map((group) => ({ ...group, items: asked ? group.items.filter((item) => plain(item.name).includes(asked)) : group.items })).filter((group) => group.items.length);
  const count = found.reduce((sum, group) => sum + group.items.length, 0);
  useFound(asked, w.found(count));
  return (
    <>
      {note ? (
        <Words as="note" tone="mute" style={{ marginBottom: 12 }}>
          {note}
        </Words>
      ) : null}
      {groups.reduce((sum, group) => sum + group.items.length, 0) > SEARCHED ? (
        <View style={{ marginBottom: 14 }}>
          <Field label={w.find} placeholder={w.find} unlabelled kind="search" value={query} onChange={setQuery} />
        </View>
      ) : null}
      {found.map((group, i) => (
        <ListGroup key={group.id} {...group} first={i === 0} all={asked !== ''} />
      ))}
      {found.length || !asked ? null : (
        <Words tone="mute" style={{ marginTop: 12 }}>
          {w.nothingFound(query.trim())}
        </Words>
      )}
    </>
  );
}

function ListGroup({ title, counted = false, items, first, all }: ListPanelProps['groups'][number] & { first: boolean; all: boolean }) {
  const { locale } = useLook();
  const own = useId();
  const keyOf = (id: string) => `${own}${id}`;
  const { shown, more } = useFold(items, all, keyOf);
  return (
    <View style={{ marginTop: first ? 0 : 26 }}>
      {title ? (
        <Words as="note" weight="600" heading={3} balance={false}>
          {title}
          {items.length > 1 && !counted ? <Words weight="400" tone="mute">{` ${formatNumber(locale, items.length)}`}</Words> : null}
        </Words>
      ) : null}
      <Rows label={title}>
        {shown.map((item) => (
          <Row
            key={item.id}
            mark={item.state ? <Stone state={item.state} /> : undefined}
            name={item.name}
            plain
            note={item.note}
            end={typeof item.end === 'string' ? <Words as="note" weight="600" align="end">{item.end}</Words> : item.end}
            open={item.open}
            landing={keyOf(item.id)}
          />
        ))}
      </Rows>
      {more}
    </View>
  );
}

