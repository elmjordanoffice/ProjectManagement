/**
 * One point of the second opinion beside the words it is about: what is wrong in a line, the words that would settle it,
 * and the ways to answer. Its reasons are a press away. Once it is answered it says what was done, and how to take it back.
 */
import { useId, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { TextInput, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { interpolate, joinList, personName, planPageWords, pluralise, slipDay } from '@almodeer/i18n';
import { clauseSource } from '../contract/clauses';
import { Brought } from '../drafts/Brought';
import { useDraft } from '../drafts/useDraft';
import { Act, Acts, Done, Field, NotSaved, Second, SourceLink, Unfolds, useLook, Words, type TextNode } from '../kit';
import { Speaks } from '../kit/look';
import { useSheet } from '../kit/Paper';
import { usePlace } from '../kit/parts/landing';
import { registerHref } from '../registers/registerHref';
import { useWrittenOver } from '../registers/Stands';
import { PAGE_HREF } from '../shell/nav';
import { useSession } from '../state/session';
import { DeputyStone } from '../ui/DeputyStone';
import { domProps, web } from '../ui/web';
import { isRegisterPlan, LIMITS, PLAN_REGISTER } from '@almodeer/domain';
import { sectionWordsIn } from './parts';
import { filledIn, hasEntry, roundBlank, theNumber, type PointCard } from './points';
import type { Desk } from './usePlan';
import type { Points } from './usePoints';

export interface PointNoteProps {
  card: PointCard;
  desk: Desk;
  points: Points;
  /** It has the page's one way to the register that the plan is written in. */
  leads: boolean;
  why: (error: unknown) => string;
  /** Goes to the words it is about, to change them there. */
  onChange: (card: PointCard) => void;
  /** Opens the gaps it names, to be filled in one after the other. */
  onFill: (card: PointCard) => void;
}

const REASON = 1000;
/** The most a person fills a gap with. */
const GIVEN = 24;

export function PointNote(props: PointNoteProps) {
  return props.card.open ? <Open {...props} /> : <Answered {...props} />;
}

/** A line of words that belongs to the plan, in the plan's language. */
function InPlan({ language, children }: { language: 'en' | 'ar'; children: ReactNode }) {
  return (
    <Speaks language={language}>
      <View {...domProps({ lang: language, dir: language === 'ar' ? 'rtl' : 'ltr' })} style={{ direction: language === 'ar' ? 'rtl' : 'ltr' }}>
        {children}
      </View>
    </Speaks>
  );
}

function useTitle({ card, desk }: PointNoteProps): string {
  const { locale, m } = useLook();
  const w = planPageWords(locale).point.number;
  const [first] = card.points;
  if (!first) return '';
  if (card.asks === 'number') {
    const number = theNumber(first.subject ?? '');
    const ats = first.refs.flatMap((r) => desk.clausesOf(r.id));
    const clauses = [...new Set(entryClauses(card, desk).map((at) => clauseSource(locale, at)?.label).filter((x): x is string => !!x))];
    if (!number) return w.unknown;
    if (clauses.length === 1 && ats.length <= 1) return interpolate(w.one, { clause: clauses[0]!, number });
    return interpolate(clauses.length ? w.many : w.none, { number });
  }
  if (first.weakness) return first.weakness.replace(/\.$/, '');
  if (first.code && first.code !== 'number_not_in_sources') return pluralise(locale, m.secondOpinion.groups[first.code], card.open || card.points.length);
  return '';
}

/** The clauses that the line it is about names. */
function entryClauses(card: PointCard, desk: Desk) {
  const value = desk.version.content.sections[card.section];
  const refs = value?.block === 'text' ? value.refs : value ? ((value.block === 'list' ? value.items : value.rows).find((e) => e.id === card.entryId)?.refs ?? []) : [];
  return refs.flatMap((r) => desk.clausesOf(r.id));
}

/** What a note is about, in a line that the way through what waits leads to. */
export function NoteName({ id, children }: { id: string; children: string }) {
  const node = usePlace<TextNode>(`note:${id}`);
  const { scale } = useLook();
  return (
    <View style={{ flexDirection: 'row', columnGap: 8 }}>
      <View style={{ paddingTop: 5 * scale }}>
        <DeputyStone size={14 * Math.min(scale, 1.6)} />
      </View>
      <Words as="note" weight="600" heading={3} landing ref={node} record="whole" balance={false} style={{ flexShrink: 1 }}>
        {children}
      </Words>
    </View>
  );
}

/** The answers, a little under what they answer. */
export const Ways = ({ children }: { children: ReactNode }) => (
  <View style={{ marginTop: 6 }}>
    <Acts close>{children}</Acts>
  </View>
);

/** From this width, in the reader's own size of text, a strip has its answers at its end. */
const ACROSS = 520;

/** A point and its answers: under each other on a card, and beside each other in a strip that is wide enough. */
function Asked({ ways, help, children }: { ways: ReactNode; help?: ReactNode; children: ReactNode }) {
  const { scale } = useLook();
  const { gap, words } = useSheet();
  if (gap !== null || words / scale < ACROSS) {
    return (
      <>
        {children}
        <Ways>{ways}</Ways>
        {help}
      </>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 24 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {children}
        {help}
      </View>
      <Acts close>{ways}</Acts>
    </View>
  );
}

/** `ofPlan`: it is written in the plan's language, in its own letters and direction, and starts at the reading side as the point's name does. */
const Quiet = ({ ofPlan, children }: { ofPlan?: boolean; children: ReactNode }) => (
  <Words as="note" balance={false} record={ofPlan ? 'whole' : undefined} style={{ marginTop: 4 }}>
    {children}
  </Words>
);

function Open(props: PointNoteProps) {
  const { card, desk, points, leads, why, onChange, onFill } = props;
  const { locale } = useLook();
  const w = planPageWords(locale).point;
  const title = useTitle(props);
  const [form, setForm] = useState<'no' | 'write' | null>(null);
  const [reasons, setReasons] = useState(false);
  const [first] = card.points;
  const busy = points.busy === card.id;
  const failed = points.failed?.card === card.id ? points.failed.error : null;
  // Where somebody else wrote in the same section, the page says that and has the way on.
  const notSaved = failed && !desk.written.meanwhile ? <NotSaved error={failed} why={why(failed)} /> : null;
  const { kind } = desk.page;
  const entry = hasEntry(kind, card) ? card.entryId : null;
  const { language } = desk.content;
  const no = (
    <Act small onPress={() => setForm('no')} landing={`no:${card.id}`}>
      {card.asks === 'date' ? w.leave : w.no}
    </Act>
  );
  if (!first) return null;
  const about = `${kind} ${card.id}`;
  if (form === 'no') return <Refuse card={card} about={about} title={title} points={points} busy={busy} notSaved={notSaved} onBack={() => setForm(null)} />;
  if (form === 'write') return <Write card={card} about={about} title={title} desk={desk} points={points} busy={busy} notSaved={notSaved} onBack={() => setForm(null)} />;

  const { why: reason, usually, fix, unverified, words } = first;
  const more = reason || usually ? (
    <Act small opens={{ id: `why-${card.id}`, open: reasons }} onPress={() => setReasons(!reasons)}>
      {reasons ? w.hide : w.why}
    </Act>
  ) : null;
  const block = desk.content.sections[card.section]?.block;
  // A line of the plan is written on the card; a table's is written where the section opens.
  const byHand = block === 'text' || block === 'list';
  const ways: Record<PointCard['asks'], ReactNode> = {
    words: null,
    number: (
      <>
        <Second small onPress={() => onChange(card)} landing={`do:${card.id}`}>
          {w.number.change}
        </Second>
        <Act small waiting={busy} onPress={() => void points.refuse(card, w.number.reason)}>
          {w.number.keep}
        </Act>
      </>
    ),
    gap: (
      <>
        <Second small onPress={() => (card.code === 'empty_section' ? onChange(card) : onFill(card))} landing={`do:${card.id}`}>
          {card.code === 'empty_section' ? w.write : pluralise(locale, w.fill, card.open)}
        </Second>
        {no}
      </>
    ),
    register: (
      <>
        {isRegisterPlan(kind) && (entry || leads) ? (
          <Second small href={registerHref(PLAN_REGISTER[kind], entry ?? undefined)}>
            {entry ? w.entry : w.register}
          </Second>
        ) : null}
        {no}
      </>
    ),
    date: (
      <>
        <Second small href={PAGE_HREF.schedule}>
          {w.schedule}
        </Second>
        {no}
      </>
    ),
    change: (
      <>
        <Second small onPress={() => (byHand ? setForm('write') : onChange(card))} landing={`do:${card.id}`}>
          {block === 'list' && !card.entryId ? w.write : w.change}
        </Second>
        {no}
        {more}
      </>
    ),
  };
  const said = (
    <>
      <NoteName id={card.id}>{title}</NoteName>
      {card.asks === 'number' ? <NumberBody card={card} desk={desk} /> : null}
      {card.asks === 'change' && fix ? <Quiet ofPlan>{fix}</Quiet> : null}
      <Unfolds open={reasons} id={`why-${card.id}`}>
        {reason ? <Quiet ofPlan>{reason}</Quiet> : null}
        {usually ? <Quiet ofPlan>{interpolate(planPageWords(language).point.usually, { words: usually })}</Quiet> : null}
      </Unfolds>
      {unverified.length ? <Quiet>{interpolate(unverified.length > 1 ? w.unverifiedMany : w.unverified, { values: joinList(locale, unverified) })}</Quiet> : null}
    </>
  );
  return (
    <View>
      {card.asks === 'words' && words ? <Ready card={card} words={words} language={language} points={points} busy={busy} ways={[no, more]} said={said} /> : <Asked ways={ways[card.asks]}>{said}</Asked>}
      {notSaved}
    </View>
  );
}

function NumberBody({ card, desk }: { card: PointCard; desk: Desk }) {
  const { locale } = useLook();
  const w = planPageWords(locale).point.number;
  const [at] = entryClauses(card, desk);
  const source = clauseSource(locale, at);
  return (
    <Words as="note" balance={false} style={{ marginTop: 4 }}>
      {w.body}
      {source ? (
        <>
          {' '}
          <SourceLink source={{ ...source, label: interpolate(w.read, { clause: locale === 'en' ? source.label.charAt(0).toLowerCase() + source.label.slice(1) : source.label }) }} />
        </>
      ) : null}
    </Words>
  );
}

/** The words that would settle it, ready to add. Where a figure is missing that no record gives, it is asked for in its own place. */
function Ready({ card, words, language, points, busy, ways, said }: { card: PointCard; words: string; language: 'en' | 'ar'; points: Points; busy: boolean; ways: readonly ReactNode[]; said: ReactNode }) {
  const { c, locale } = useLook();
  const { gap } = useSheet();
  const w = planPageWords(locale).point;
  const cut = roundBlank(words);
  const [given, setGiven] = useState('');
  const [asked, setAsked] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const help = useId();
  const add = () => {
    if (!cut || given.trim()) {
      void points.add(card, cut ? filledIn(words, given) : words);
      return;
    }
    setAsked(true);
    input.current?.focus();
  };
  return (
    <Asked
      ways={
        <>
          <Second small waiting={busy} onPress={add} landing={`do:${card.id}`}>
            {w.add}
          </Second>
          {ways}
        </>
      }
      help={
        cut ? (
          <Words as="small" id={help} tone={asked && !given.trim() ? 'ink' : 'mute'} weight={asked && !given.trim() ? '600' : '500'} style={{ marginTop: 8 }}>
            {asked && !given.trim() ? w.first : w.yours}
          </Words>
        ) : null
      }
    >
      {said}
      <View onPointerUp={cut ? () => input.current?.focus() : undefined} style={{ flexDirection: 'row', columnGap: 8, marginTop: 8, paddingVertical: 9, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: gap === null ? c.raised : c.fill }}>
        <Words as="note" weight="600" hidden>
          +
        </Words>
        <View style={{ flex: 1, minWidth: 0 }}>
          <InPlan language={language}>
            {cut ? (
              <Words as="note" balance={false}>
                {cut.before}
                <Blank ref={input} value={given} onChange={setGiven} onSubmit={add} label={w.blank} described={help} />
                {cut.after}
              </Words>
            ) : (
              <Words as="note" balance={false}>
                {words}
              </Words>
            )}
          </InPlan>
        </View>
      </View>
    </Asked>
  );
}

function Blank({ ref, value, onChange, onSubmit, label, described }: { ref: Ref<ComponentRef<typeof TextInput>>; value: string; onChange: (words: string) => void; onSubmit: () => void; label: string; described: string }) {
  const { c, focusRing, letters, scale } = useLook();
  const [on, setOn] = useState(false);
  const size = letters('note', { weight: '600' });
  const wide = Math.max(34, value.length * 9 + 8) * scale;
  return (
    <TextInput
      ref={ref}
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      maxLength={GIVEN}
      inputMode="text"
      aria-label={label}
      {...domProps({ 'aria-describedby': described })}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      selectionColor={c.focus}
      style={[
        size,
        { width: wide, height: size.lineHeight, marginHorizontal: 3, padding: 0, textAlign: 'center', color: c.ink, borderBottomWidth: 2, borderColor: on ? c.focus : c.ink, borderRadius: 2 },
        web({ outlineStyle: 'none', backgroundColor: 'transparent', boxShadow: on ? `0 0 0 ${focusRing}px ${c.focus}` : undefined, verticalAlign: 'baseline' }),
      ]}
    />
  );
}

interface FormProps {
  card: PointCard;
  /** The point, by its plan and its card, for what is written about it. */
  about: string;
  title: string;
  points: Points;
  busy: boolean;
  /** That the last press wasn't kept, for beside the button that was pressed. */
  notSaved: ReactNode;
  onBack: () => void;
}

/** Why it doesn't apply, typed in the card's own place. */
function Refuse({ card, about, title, points, busy, notSaved, onBack }: FormProps) {
  const { locale, m } = useLook();
  const w = planPageWords(locale).point.refuse;
  const draft = useDraft('planPoint', `${about} no`, '');
  const reason = draft.written;
  const [asked, setAsked] = useState(false);
  const save = async () => {
    if (!reason.trim()) return setAsked(true);
    if (await points.refuse(card, reason.trim())) draft.letGo();
  };
  return (
    <View>
      <NoteName id={card.id}>{title}</NoteName>
      <View style={{ marginTop: 10 }}>
        <Brought of={draft} />
        <Field label={card.asks === 'date' ? w.stays : w.label} kind="lines" focused value={reason} onChange={(said) => draft.write(said.slice(0, REASON))} help={w.help} error={asked && !reason.trim() ? m.secondOpinion.reasonRequired : null} />
      </View>
      <Ways>
        <Second small waiting={busy} onPress={() => void save()}>
          {w.keep}
        </Second>
        <Act small onPress={onBack}>
          {w.back}
        </Act>
      </Ways>
      {notSaved}
    </View>
  );
}

/** The plan's own words, changed or added to on the card, where Deputy says what is missing and has no words for it. */
function Write({ card, about, title, desk, points, busy, notSaved, onBack }: FormProps & { desk: Desk }) {
  const { locale } = useLook();
  const w = planPageWords(locale).point;
  const value = desk.content.sections[card.section];
  const was = value?.block === 'text' ? value.text : value?.block === 'list' ? (value.items.find((i) => i.id === card.entryId)?.text ?? null) : null;
  const { title: section } = sectionWordsIn(locale, desk.page.kind, card.section);
  const label = interpolate(w.writeIn, { section });
  const form = useWrittenOver('planPoint', about, desk.version.rowVersion, { words: was ?? '' }, { words: { label: section, said: was } });
  const { words } = form.draft;
  const most = value?.block === 'text' ? LIMITS.text : LIMITS.item;
  const same = words.trim() === (was ?? '').trim();
  const save = async () => {
    // Where they are in the plan already and only the answer wasn't kept, the answer is given once more.
    if ((same && !notSaved) || !words.trim()) return onBack();
    // What somebody else wrote there is shown before it is written over.
    if (form.version < desk.version.rowVersion) return form.refused();
    if (await (was === null ? points.add(card, words.trim()) : points.change(card, words.trim()))) form.done();
  };
  return (
    <View>
      <NoteName id={card.id}>{title}</NoteName>
      <View style={{ marginTop: 10 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        <Field label={label} kind="lines" focused value={words} onChange={(said) => form.set({ words: said.slice(0, most) })} help={card.points[0]?.fix ?? undefined} />
        {form.under('words')}
      </View>
      <Ways>
        <Second small waiting={busy} onPress={() => void save()}>
          {was === null ? w.add : w.keep}
        </Second>
        <Act small onPress={onBack}>
          {w.refuse.back}
        </Act>
      </Ways>
      {notSaved ?? (form.why ? <NotSaved error={null} why={form.why} /> : null)}
    </View>
  );
}

function Answered({ card, points, desk, why }: PointNoteProps) {
  const { locale } = useLook();
  const { me } = useSession();
  const w = planPageWords(locale).point;
  const [first] = card.points;
  if (!first) return null;
  const { response, reason, respondedBy, respondedOn } = first;
  const kept = card.asks === 'number' && response === 'dismissed' && (reason === planPageWords('en').point.number.reason || reason === planPageWords('ar').point.number.reason);
  const did = response === 'dismissed' ? (kept ? w.done.kept : card.asks === 'date' ? w.done.left : w.done.no) : card.asks === 'words' ? w.done.added : card.asks === 'gap' || card.asks === 'register' ? w.done.filled : w.done.changed;
  const failed = points.failed?.card === card.id ? points.failed.error : null;
  const other = respondedBy && respondedBy !== me.user.name;
  return (
    <View>
      <Done words={did} undo={desk.editable || desk.page.fromRegister ? () => void points.undo(card) : undefined} landing={`note:${card.id}`} />
      {reason && !kept ? (
        <Words as="note" tone="mute" record="whole" balance={false}>
          {reason}
        </Words>
      ) : null}
      {other && respondedOn ? (
        <Words as="small" tone="mute">
          {interpolate(w.by, { name: personName(locale, respondedBy), date: slipDay({ locale, today: desk.version.updatedOn }, respondedOn) })}
        </Words>
      ) : null}
      {failed ? <NotSaved error={failed} why={why(failed)} /> : null}
    </View>
  );
}
