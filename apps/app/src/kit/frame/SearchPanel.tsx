import { useEffect, useId, useRef, useState, type ComponentRef } from 'react';
import { Modal, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corners } from '@almodeer/tokens';
import { asksSomething, frameWords, interpolate } from '@almodeer/i18n';
import { Face, Stone } from '../../drawings/marks';
import { DeputyStone } from '../../ui/DeputyStone';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon, ListBulletsIcon, MagnifyingGlassIcon, XIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import { useFollow } from '../follow';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Act, Acts, WayOut } from '../parts/Buttons';
import { Layer } from '../parts/Layer';
import { useWayBack } from '../parts/wayBack';
import { Target } from '../Target';
import { Words } from '../Words';
import type { Found, SearchPanelProps } from './contract';
import { Glass } from './Glass';
import { Grown } from './Grown';
import { Marked, MarkedNote } from './Marked';
import { useWindowGoes } from './useWindowGoes';

const WIDTH = 680;
const TOP = 72;
/** The slot before a name, which holds a face, a stone or an icon. */
const MARK = 32;

/** A row that can be opened, whatever it is, in the order the arrows go through them. */
type Row = { key: string; open: Press } & ({ found: Found } | { more: string } | { ask: string });

/**
 * Search, over a dimmed page, and the whole screen of a phone. One field for a name and for a question: a name comes to
 * what was found, with asking Deputy last; a question comes to asking Deputy, first and chosen.
 */
export function SearchPanel(props: SearchPanelProps) {
  const { onClose } = props;
  const { c, layout, dir, m, window } = useLook();
  const insets = useSafeAreaInsets();
  const phone = layout === 'phone';
  const dims = { colour: c.scrim, onPress: onClose };
  const goes = useWindowGoes();
  useWayBack(phone && !isWeb, onClose);
  const shown = phone ? (
    <Grown how="menu" place="search" corner={dir === 'rtl' ? '25% 5%' : '75% 5%'} dims={dims} style={{ position: 'absolute', inset: 0 }}>
      <Glass kind="panel" radius={0} stands="whole" style={{ flex: 1 }} inner={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <Inside {...props} />
      </Glass>
    </Grown>
  ) : (
    <Grown how="menu" place="search" corner="center top" dims={dims} style={{ marginTop: TOP, width: WIDTH, maxWidth: window.width - 48 }}>
      <Glass kind="panel" radius={corners.card} style={{ maxHeight: window.height - TOP - 16 }}>
        <Inside {...props} />
      </Glass>
    </Grown>
  );
  // In a browser it is one of the layers over the page: what opens in it, an answer's menu or its mark, stands over it, and Escape closes that alone.
  if (isWeb)
    return (
      <Layer modal onClose={onClose}>
        <View role="dialog" aria-modal aria-label={m.nav.search} style={[{ position: 'absolute', inset: 0, zIndex: 40, direction: dir, alignItems: 'center' }, web({ position: 'fixed' })]}>
          {shown}
        </View>
      </Layer>
    );
  return (
    <Modal visible transparent {...goes} onRequestClose={onClose}>
      <View onAccessibilityEscape={onClose} style={{ flex: 1, direction: dir, alignItems: 'center' }}>
        {shown}
      </View>
    </Modal>
  );
}

function Inside({ onClose, words, onWords, where, groups, onAsk, status, answer, under, foot }: SearchPanelProps) {
  const { c, layout, locale, m, touch } = useLook();
  const follow = useFollow();
  const base = useId();
  const phone = layout === 'phone';
  const typed = words.trim();
  const asks = !!typed && asksSomething(typed);
  const ask: Row | null = onAsk && typed && !answer ? { key: 'ask', open: { onPress: onAsk }, ask: interpolate(m.ask.askAbout, { question: typed }) } : null;
  const inGroups = groups.map((group) => ({
    ...group,
    rows: [
      ...group.found.map((found): Row => ({ key: found.id, open: found.open, found })),
      ...(group.more ? [{ key: `${group.id}-more`, open: group.more, more: group.more.words } satisfies Row] : []),
    ],
  }));
  const rows: Row[] = [...(ask && asks ? [ask] : []), ...inGroups.flatMap((g) => g.rows), ...(ask && !asks ? [ask] : [])];

  // Where the arrows have come to. New words start again from the first.
  const [chosen, setChosen] = useState({ of: words, at: 0, moved: false });
  const now = chosen.of === words ? chosen : { of: words, at: 0, moved: false };
  const at = Math.min(now.at, rows.length - 1);
  // With words typed the first stands chosen, for Enter. An empty field only offers, so there nothing is chosen until the arrows
  // are used; nor for a finger, which opens what it touches.
  const shown = (typed && !touch && !phone && !answer) || now.moved ? rows[at] : undefined;
  const idOf = (row: Row) => ('found' in row ? row.found.id : `${base}-${row.key}`);
  const id = shown ? idOf(shown) : undefined;
  useEffect(() => {
    if (isWeb && id) document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
  }, [id]);

  // From nothing chosen, down leads to the first and up to the last.
  const move = (by: 1 | -1) => setChosen({ of: words, at: rows.length ? ((shown ? at : by === 1 ? -1 : 0) + by + rows.length) % rows.length : 0, moved: true });
  const enter = () => {
    const row = shown ?? (asks ? rows.find((r) => 'ask' in r) : undefined);
    if (!row) return;
    if (isWeb && row.open.href !== undefined) document.getElementById(idOf(row))?.click();
    else follow(row.open);
  };
  const row = (r: Row) => <Result key={r.key} id={idOf(r)} row={r} words={typed} on={r === shown} onPoint={() => (touch ? undefined : setChosen({ of: words, at: rows.indexOf(r), moved: now.moved }))} />;

  // What can be done about it stands straight under it, but after asking Deputy where nothing else is listed.
  const ways = status?.ways?.length ? (
    <View style={{ paddingHorizontal: 12, paddingVertical: 4 }}>
      <Acts>
        {status.ways.map((way) => (
          <WayOut key={way.words} way={way} small />
        ))}
      </Acts>
    </View>
  ) : null;

  return (
    <>
      <Field words={words} onWords={onWords} onClose={onClose} onMove={move} onEnter={enter} list={rows.length ? `${base}-list` : undefined} active={id} long={!!answer} />
      {where ? (
        <View role="group" aria-label={m.ask.scopeLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 7, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair }}>
          <Scope words={where.project ?? frameWords(locale).search.here} record={!!where.project} chosen={where.id === 'here'} onPress={() => where.onChange('here')} />
          <Scope words={m.ask.scopes.all} chosen={where.id === 'everywhere'} onPress={() => where.onChange('everywhere')} />
        </View>
      ) : (
        <View style={{ height: 1, backgroundColor: c.hair }} />
      )}
      <ScrollView keyboardShouldPersistTaps="handled" style={[phone ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }, web({ overscrollBehavior: 'contain' })]} contentContainerStyle={phone ? { paddingHorizontal: 8, paddingVertical: 4 } : { padding: 8, paddingBottom: 14 }}>
        {answer}
        <View role="status">
          {status ? (
            <View style={{ paddingTop: 14, paddingHorizontal: 12, paddingBottom: 4 }}>
              <Words weight="600">{status.words}</Words>
              {status.why ? (
                <Words as="note" tone="mute">
                  {status.why}
                </Words>
              ) : null}
            </View>
          ) : null}
        </View>
        {groups.length ? ways : null}
        {rows.length ? (
          <View {...domProps({ id: `${base}-list`, role: 'listbox' })} aria-label={frameWords(locale).search.results}>
            {ask && asks ? row(ask) : null}
            {inGroups.map((group) =>
              group.rows.length ? (
                <View key={group.id} role="group" aria-label={group.title}>
                  <View aria-hidden style={{ paddingTop: 12, paddingHorizontal: 12, paddingBottom: 4 }}>
                    <Words as="note" weight="600">
                      {group.title}
                    </Words>
                  </View>
                  {group.rows.map(row)}
                </View>
              ) : null,
            )}
            {ask && !asks ? <View style={{ marginTop: groups.length ? 8 : 0 }}>{row(ask)}</View> : null}
          </View>
        ) : null}
        {groups.length ? null : ways}
        {under ? <View style={{ paddingHorizontal: 12 }}>{under}</View> : null}
      </ScrollView>
      <Foot words={foot} rows={rows.length > 0} />
    </>
  );
}

function Field({ words, onWords, onClose, onMove, onEnter, list, active, long }: Pick<SearchPanelProps, 'words' | 'onWords' | 'onClose'> & {
  onMove: (by: 1 | -1) => void;
  onEnter: () => void;
  list: string | undefined;
  active: string | undefined;
  /** A question being answered is read whole, so its field grows to hold it. */
  long: boolean;
}) {
  const { c, dir, layout, letters, locale, rtl, scale } = useLook();
  const w = frameWords(locale).search;
  const phone = layout === 'phone';
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [size, line] = phone ? [18, 24] : [20, 28];
  const k = isWeb ? scale : 1;
  const script = /[\u0590-\u08FF]/.test(words) || (!words && locale === 'ar') ? 'ar' : 'en';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingTop: phone ? 4 : 0, paddingStart: 20, paddingEnd: phone ? 12 : 20 }}>
      {phone ? null : <Icon icon={MagnifyingGlassIcon} size={22} color={c.mute} />}
      <TextInput
        key={long ? 'question' : 'words'}
        ref={input}
        autoFocus
        value={words}
        onChangeText={onWords}
        multiline={long}
        maxLength={500}
        role={long ? undefined : 'combobox'}
        aria-label={w.placeholder}
        placeholder={w.placeholder}
        placeholderTextColor={c.mute}
        autoCorrect={false}
        enterKeyHint="search"
        aria-expanded={long ? undefined : !!list}
        // Empty, it takes the interface's direction, so an Arabic hint starts at its own side.
        {...domProps({ dir: words ? 'auto' : dir, ...(long ? {} : { 'aria-controls': list, 'aria-activedescendant': active, 'aria-autocomplete': 'list', autoComplete: 'off' }) })}
        {...(isWeb && long ? ({ rows: 1 } as object) : null)}
        onKeyPress={(e) => {
          const { key } = e.nativeEvent;
          const hold = () => (e as unknown as { preventDefault: () => void }).preventDefault?.();
          if (key === 'Escape') onClose();
          else if (!isWeb) return;
          else if (key === 'ArrowDown' || key === 'ArrowUp') {
            if (long) return;
            hold();
            onMove(key === 'ArrowDown' ? 1 : -1);
          } else if (key === 'Enter') {
            // The page is not left, and the field keeps the keyboard, while a word is still being put together.
            if ((e.nativeEvent as unknown as { isComposing?: boolean }).isComposing) return;
            hold();
            onEnter();
          }
        }}
        onSubmitEditing={isWeb ? undefined : onEnter}
        style={[
          { flex: 1, minWidth: 0, minHeight: 56, paddingVertical: 14, paddingHorizontal: 0, fontFamily: letters('body', { script }).fontFamily, fontSize: size * k, lineHeight: line * k, color: c.ink, textAlign: rtl ? 'right' : 'left', textAlignVertical: 'center' },
          web({ outlineStyle: 'none', resize: 'none', fieldSizing: long ? 'content' : undefined }),
        ]}
      />
      {words && !phone ? (
        <Target
          to={{
            onPress: () => {
              onWords('');
              input.current?.focus();
            },
          }}
          aria-label={w.clear}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon icon={XIcon} weight="bold" size={16} color={c.ink} />
        </Target>
      ) : null}
      {phone ? (
        <View style={{ paddingHorizontal: 8 }}>
          <Act small onPress={onClose}>
            {w.shut}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

/** One of the two places to look. */
function Scope({ words, record = false, chosen, onPress }: { words: string; record?: boolean; chosen: boolean; onPress: () => void }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} ring="inside" aria-pressed={chosen} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, flexShrink: 1 }}>
      <View style={[{ marginBottom: -8 }, chosen ? { paddingBottom: 6, borderBottomWidth: 2, borderColor: c.ink } : { paddingBottom: 8 }]}>
        <Words as="note" weight={chosen ? '600' : '500'} tone={chosen ? 'ink' : 'mute'} record={record}>
          {words}
        </Words>
      </View>
    </Target>
  );
}

function Result({ id, row, words, on, onPoint }: { id: string; row: Row; words: string; on: boolean; onPoint: () => void }) {
  const { c, layout, letters } = useLook();
  const phone = layout === 'phone';
  const found = 'found' in row ? row.found : null;
  return (
    <Target
      to={row.open}
      ring="none"
      role="option"
      tabIndex={-1}
      aria-selected={on}
      onHoverIn={onPoint}
      {...domProps({ id })}
      style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 14, minHeight: 48, paddingVertical: 10, paddingHorizontal: 12, borderRadius: corners.choice, backgroundColor: on ? c.here : hovered ? c.hover : undefined })}
    >
      <View style={{ width: MARK, minHeight: letters('body').fontSize * 1.5, alignItems: 'center', justifyContent: 'center' }}>
        <Mark of={'ask' in row ? 'deputy' : 'more' in row ? 'more' : row.found.mark} />
      </View>
      <View style={{ flex: 1 }}>
        {found ? <Marked text={found.name} words={words} quote={found.quote} /> : <Words weight="500" style={{ lineHeight: letters('body').fontSize * 1.5 }}>{'ask' in row ? row.ask : 'more' in row ? row.more : null}</Words>}
        {found?.note ? (
          <Words as="note" tone="mute">
            {typeof found.note === 'string' ? <MarkedNote text={found.note} words={words} /> : found.note}
          </Words>
        ) : null}
      </View>
      {'ask' in row ? (
        <View style={{ alignSelf: 'center' }}>{phone ? <Icon icon={CaretRightIcon} directional weight="bold" size={14} color={c.mute} /> : <Key>↵</Key>}</View>
      ) : null}
    </Target>
  );
}

function Mark({ of }: { of: Found['mark'] | 'more' }) {
  const { c } = useLook();
  if (!of) return null;
  if (of === 'deputy') return <DeputyStone size={18} />;
  if (of === 'more') return <Icon icon={ListBulletsIcon} color={c.mute} />;
  if ('state' in of) return <Stone state={of.state} />;
  if ('person' in of) return <Face initials={of.person.initials} side={of.person.side} photo={of.person.photo} size="small" />;
  return <Icon icon={of.icon} color={c.mute} />;
}

/** A key as it is printed, where there is a keyboard. */
function Key({ children }: { children: string }) {
  const { touch } = useLook();
  return touch ? null : (
    <Words as="small" weight="500" tone="mute" hidden style={web({ unicodeBidi: 'isolate', direction: 'ltr' })}>
      {children}
    </Words>
  );
}

/** The keys that work here, those of the rows only where there are any, or what an answer rests on. A phone has no line for the keys it doesn't have. */
function Foot({ words, rows }: { words: string | undefined; rows: boolean }) {
  const { c, layout, locale, touch } = useLook();
  const w = frameWords(locale).search;
  const phone = layout === 'phone';
  if (!words && (phone || touch)) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 4, paddingVertical: 12, paddingHorizontal: 20, paddingBottom: phone ? 20 : 12, borderTopWidth: 1, borderColor: c.hair }}>
      {words ? (
        <Words as="small" weight="500" tone="mute">
          {words}
        </Words>
      ) : (
        (
          [...(rows ? ([['↑ ↓', w.move], ['↵', w.open]] as const) : []), ['esc', w.close]] as const
        ).map(([key, what]) => (
          <View key={key} aria-hidden style={{ flexDirection: 'row', gap: 4 }}>
            <Key>{key}</Key>
            <Words as="small" weight="500" tone="mute">
              {what}
            </Words>
          </View>
        ))
      )}
    </View>
  );
}
