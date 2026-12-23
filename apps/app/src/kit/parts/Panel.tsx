import { useContext, useEffect, useId, useRef, useState } from 'react';
import { Animated as Pulled, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { formatNumber, partsWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { XIcon } from '../../ui/icons';
import { web } from '../../ui/web';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words, type TextNode } from '../Words';
import { InPanel } from './Buttons';
import { Round } from './Choosing';
import type { ListPanelProps, PanelProps } from './contract';
import { Field } from './Fields';
import { useFold } from './Fold';
import { putOn } from './landing';
import { Layer } from './Layer';
import { useComing } from './motion';
import { Row, Rows } from './Rows';
import { useTell } from './tell';
import { usePull, type Pull } from './usePull';

const WIDTH = 420;
/** Between the panel and the window's edges, off a phone. */
const IN = 12;
const PAD = 20;
/** So the shadow or the focus ring of the first thing in it isn't cut. */
const AIR = 8;
/** Of a phone's height, for a sheet that is read and for one that is filled in: its foot never stands on the field being asked for. */
const READ = 0.78;
const FILLED = 0.88;
/** A finger here moves the sheet, not the page behind it, and a pointer selects no words on the way. */
const PULLED = web({ touchAction: 'none', userSelect: 'none' });
/** The words fade into the foot, so no line is cut through. */
const FADE = 28;

/** The one that is open. Another takes its place. */
let current: (() => void) | null = null;

/** What opens over the page: Deputy, a drafted message, a drawing as a list. */
export function Panel({ open, ...rest }: PanelProps) {
  return open ? <Opened {...rest} /> : null;
}

function Opened({ onClose, title, mark, foot, fills = false, children }: Omit<PanelProps, 'open'>) {
  const { c, dir, rtl, layout, locale, float, window, scale } = useLook();
  const insets = useContext(SafeAreaInsetsContext);
  const heading = useRef<TextNode>(null);
  const phone = layout === 'phone';
  // Beside a page on a wide window, which stays bright and in use; over everything on a smaller one.
  const over = layout !== 'desktop';
  const share = fills ? FILLED : READ;
  const pull = usePull(share, onClose);
  const coming = useComing(phone ? { transform: [{ translateY: window.height * share }] } : { opacity: 0, transform: [{ scale: 0.3 }] });

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const own = () => close.current();
    current?.();
    current = own;
    // It opens on what it is, not in its first field.
    if (heading.current) putOn(heading.current);
    return () => {
      if (current === own) current = null;
    };
  }, []);

  const under = PAD + (phone ? (insets?.bottom ?? 0) : 0);
  const round = phone ? { borderTopStartRadius: corners.sheet, borderTopEndRadius: corners.sheet } : { borderRadius: corners.card };
  return (
    <Layer modal={over} onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none" style={[{ position: 'absolute', inset: 0, zIndex: 30, direction: dir }, web({ position: 'fixed' })]}>
        {over ? <Pressable aria-hidden tabIndex={-1} accessible={false} onPress={onClose} style={[{ position: 'absolute', inset: 0, backgroundColor: c.scrim }, web({ cursor: 'default' })]} /> : null}
        <Animated.View
          style={[
            phone ? { marginTop: 'auto', maxHeight: '100%' } : { position: 'absolute', top: IN + (insets?.top ?? 0), bottom: IN + (insets?.bottom ?? 0), end: IN, width: Math.min(WIDTH * Math.min(scale, 1.5), window.width - IN * 2) },
            // From Deputy's button, at the foot of the page's reading side.
            { transformOrigin: phone ? '50% 100%' : rtl ? '100% 100%' : '0% 100%' },
            coming,
          ]}
        >
          <Pulled.View style={phone ? [{ flexShrink: 1 }, pull.style] : { flex: 1 }}>
            <Ground
              of="raised"
              role="dialog"
              aria-modal={over || undefined}
              aria-label={title}
              style={[{ flex: 1, gap: 14, paddingTop: phone ? PAD + 6 : PAD, boxShadow: `0px 0px 0px 1px ${c.glassEdge}, ${float}` }, round]}
            >
              <InPanel.Provider value>
                {phone ? <Handle pull={pull} /> : null}
                <View {...(phone ? pull.handlers : null)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: PAD }, phone ? PULLED : null]}>
                  {mark}
                  <Words as="name" heading={2} landing ref={heading} style={{ flex: 1 }}>
                    {title}
                  </Words>
                  <View style={{ margin: -6 }}>
                    <Round icon={XIcon} label={partsWords(locale).close} onPress={onClose} size={18} />
                  </View>
                </View>
                {/* With no foot under them its words run on to the panel's own edge. */}
                <View style={[{ flex: 1, minHeight: 0, overflow: 'hidden', marginTop: -AIR }, foot || phone ? null : { borderBottomStartRadius: corners.card, borderBottomEndRadius: corners.card }]}>
                  <ScrollView keyboardShouldPersistTaps="handled" style={web({ overscrollBehavior: 'contain' })} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: AIR, paddingBottom: foot ? FADE : under }}>
                    {children}
                  </ScrollView>
                  {foot ? <View pointerEvents="none" style={{ position: 'absolute', start: 0, end: 0, bottom: 0, height: FADE, backgroundImage: `linear-gradient(transparent, ${c.raised})` }} /> : null}
                </View>
                {foot ? <View style={{ gap: 8, paddingHorizontal: PAD, paddingBottom: under, marginTop: -14 }}>{foot}</View> : null}
              </InPanel.Provider>
            </Ground>
          </Pulled.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Layer>
  );
}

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
export function ListPanel({ open, onClose, title, note, groups }: ListPanelProps) {
  return (
    <Panel open={open} onClose={onClose} title={title}>
      <Listed note={note} groups={groups} />
    </Panel>
  );
}

const plain = (words: string) => words.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '');

function Listed({ note, groups }: Pick<ListPanelProps, 'note' | 'groups'>) {
  const { locale } = useLook();
  const w = partsWords(locale);
  const tell = useTell();
  const [query, setQuery] = useState('');
  const asked = plain(query.trim());
  const found = groups.map((group) => ({ ...group, items: asked ? group.items.filter((item) => plain(item.name).includes(asked)) : group.items })).filter((group) => group.items.length);
  const count = found.reduce((sum, group) => sum + group.items.length, 0);
  // How many are left is seen under the field; someone who can't see it hears it once they stop typing.
  useEffect(() => {
    if (!asked) return;
    const settled = setTimeout(() => tell(w.found(count)), 500);
    return () => clearTimeout(settled);
  }, [asked, count, tell, w]);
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
      {found.length ? null : (
        <Words tone="mute" style={{ marginTop: 12 }}>
          {w.nothingFound(query.trim())}
        </Words>
      )}
    </>
  );
}

function ListGroup({ title, counted = false, items, first, all }: ListPanelProps['groups'][number] & { first: boolean; all: boolean }) {
  const { locale, scale } = useLook();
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
            mark={item.state ? <View style={{ width: 16 * scale }}><Stone state={item.state} /></View> : undefined}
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

