/**
 * The closure pack as its reader gets it (docs/ui/pages/paper.md section 3): what was delivered and accepted, what is handed over,
 * what was asked for, what is still open, and the certificate to sign on. Everyone gets the same sheet. A draft's own notes stand
 * beside it, and whoever answers it sees their name on the certificate before they do.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { packGroups, packLateBy } from '@almodeer/domain';
import { clauseLabel, closurePaperWords, dayOffInFull, dueDayText, formatDate, formatMoneyMinor, formatNumber, formatPercent, interpolate, isolateName, joinList, messages, packGapText, packItemGiven, personName, type Locale } from '@almodeer/i18n';
import { Diamond } from '../../drawings/marks';
import { Noted, Part, Target, useLook, Words, type LineNote, type PartNote, type Press } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { Cover, FiledRow, Letterhead, SheetFoot, SheetTitle, type Spots } from '../../kit/sheet';
import { TEXT_ROOM } from '../../kit/sheet/room';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { plainCover } from '../../documents/held';
import type { ManagerPack } from '../data';
import { askedInAll, itemName, partOf, type Covers, type OpenLine, type Sheet, type SheetItem, type SheetMilestone, type SheetPayment } from './facts';

export type PartKey = 'delivered' | 'handed' | 'payments' | 'open' | 'certificate';

export interface FileOnSheet {
  /** What a press on its name opens, or takes. */
  to: Press | null;
  /** Why it can't be taken: it changed since, or it is gone. */
  waits?: string | null;
  /** In a draft, its tick is pressed to leave it out. */
  leave?: (() => void) | undefined;
}

export interface PackSheetProps {
  sheet: Sheet;
  /** The logo of whoever hands over, as it is on the pack's own files. */
  logo: ManagerPack['logo'];
  covers: Covers;
  language: Locale;
  letter: readonly string[];
  answer: ManagerPack['answer'];
  /** Whether it says by when it is to be answered, until it is: not to whoever holds its link once the project is archived. */
  asks?: boolean;
  approval: { by: string; on: string } | null;
  /** Whoever answers it here: their name and role stand on the certificate in outline, and what they type under Exceptions with it. */
  signing?: { name: string; role: string | null; exceptions: string } | null;
  file: (item: SheetItem) => FileOnSheet;
  /** What stands beside a draft, for its managers alone. */
  notes?: Partial<Record<PartKey | 'opening', PartNote | undefined>>;
  noteOfFile?: (item: SheetItem) => LineNote | null;
  noteOfLine?: (line: OpenLine) => LineNote | null;
  /** What a part says where the pack has no such part, because every line of it was taken out. */
  noteOfGone?: (part: 'payments' | 'open') => LineNote | null;
  menuOf?: (part: PartKey, heading: string) => ReactNode;
  spot?: Spots['spot'];
}

const day = (language: Locale, on: string, brief = false) => formatDate(language, on, brief ? 'medium' : 'long').replaceAll(' ', '\u00a0');
/** A clause inside a sentence. */
const under = (language: Locale, clause: string) => (language === 'en' ? clauseLabel(language, clause).replace(/^[A-Z]/, (c) => c.toLowerCase()) : clauseLabel(language, clause));

export function PackSheet({ sheet, logo, covers, language, letter, answer, asks = true, approval, signing = null, file, notes = {}, noteOfFile, noteOfLine, noteOfGone, menuOf, spot }: PackSheetProps) {
  const { layout } = useLook();
  const w = closurePaperWords(language).sheet;
  const headings = messages(language).closure.document;
  const payments = partOf(sheet.payments);
  const open = partOf(sheet.open);
  const parts: { key: PartKey; inside: ReactNode }[] = [
    { key: 'delivered', inside: <Delivered of={sheet.milestones} language={language} /> },
    { key: 'handed', inside: <Handed of={sheet.items} covers={covers} language={language} file={file} noteOf={noteOfFile} spot={spot} /> },
    ...(payments.there ? [{ key: 'payments' as const, inside: <Payments of={payments.shown} language={language} /> }] : []),
    ...(open.there ? [{ key: 'open' as const, inside: <Open of={open.shown} language={language} noteOf={noteOfLine} spot={spot} /> }] : []),
    { key: 'certificate', inside: <Certificate sheet={sheet} language={language} answer={answer} asks={asks && !answer} approval={approval} signing={signing} /> },
  ];
  const gone = (['payments', 'open'] as const).filter((key) => !(key === 'payments' ? payments : open).there).flatMap((key) => noteOfGone?.(key) ?? []);
  return (
    <>
      <Letterhead from={sheet.from} project={sheet.project} logo={logo} />
      <SheetTitle>{headings.heading}</SheetTitle>
      <View style={{ marginTop: 6 }}>
        <Words tone="mute">{interpolate(w.numbered, { k: formatNumber(language, sheet.number), date: day(language, sheet.preparedOn) })}</Words>
        <Words tone="mute">{interpolate(w.for, { party: isolateName(language, sheet.to) })}</Words>
        {sheet.agreement ? <Words tone="mute">{interpolate(headings.agreement, { agreement: isolateName(language, sheet.agreement) })}</Words> : null}
      </View>
      {letter.length || notes.opening ? (
        <Noted ref={spot?.('opening')} notes={notes.opening ? [{ key: 'opening', at: 'name', ...notes.opening }] : []} style={{ marginTop: layout === 'phone' ? 24 : 32 }}>
          {letter.length ? (
            <Words as="name" weight="400" record="whole" balance={false}>
              {letter.join(' ')}
            </Words>
          ) : (
            <View style={{ height: 24 }} />
          )}
        </Noted>
      ) : null}
      {parts.map(({ key, inside }, i) => (
        <Part key={key} ref={spot?.(key)} {...(notes[key] ? { note: notes[key] } : {})}>
          <Heading n={formatNumber(language, i + 1)} end={menuOf?.(key, headings.sections[key])}>
            {headings.sections[key]}
          </Heading>
          <Noted style={{ marginTop: 10 }}>{inside}</Noted>
        </Part>
      ))}
      {gone.length ? (
        <Noted notes={gone}>
          <View style={{ height: 1 }} />
        </Noted>
      ) : null}
      <SheetFoot by={messages(language).exports.preparedWith}>
        {approval ? interpolate(w.approved, { name: personName(language, approval.by), date: day(language, approval.on) }) : interpolate(w.prepared, { name: personName(language, sheet.preparedBy), date: day(language, sheet.preparedOn) })}
      </SheetFoot>
    </>
  );
}

/** A numbered part. Its number stands in the sheet's margin where there is one, and before the words elsewhere. */
function Heading({ n, end, children }: { n: string; end?: ReactNode; children: string }) {
  const { layout, scale } = useLook();
  const { title } = useSheet();
  const margin = layout === 'desktop' && scale <= TEXT_ROOM;
  const number = (
    <Words as="name" weight="400" tone="mute" piece>
      {n}
    </Words>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 10 }}>
      {margin ? <View style={{ position: 'absolute', start: -36, width: 24, alignItems: 'flex-end' }}>{number}</View> : number}
      <Words as="name" heading={title === 1 ? 2 : 3} landing style={{ flex: 1 }}>
        {children}
      </Words>
      {end ? <View style={{ marginVertical: -9, marginEnd: -8 }}>{end}</View> : null}
    </View>
  );
}

/** Where the contract gives a day, or each of its two. */
const places = (language: Locale, clauses: readonly (string | null | undefined)[]): string | null => joinList(language, clauses.flatMap((c) => (c ? [clauseLabel(language, c)] : []))) || null;

/**
 * What was delivered: each with the day it was due, the day it came and the day it was accepted. What isn't recorded with us stands in
 * no line of a paper that leaves; the draft's notes ask the managers about it.
 */
function Delivered({ of, language }: { of: readonly SheetMilestone[]; language: Locale }) {
  const w = closurePaperWords(language).sheet;
  return (
    <View style={{ rowGap: 28 }}>
      {of.map((m) => {
        const late = packLateBy(m);
        const { how, on, by, clause } = m.acceptance;
        const accepted = how !== 'delivered' && how !== 'none';
        return (
          <View key={m.id}>
            <Words weight="600" record style={{ marginBottom: 6 }}>
              {m.name}
            </Words>
            <Key
              of={[
                ...(m.dueOn ? [{ mark: 'due' as const, words: w.due, lines: [m.dueOff ? dayOffInFull(language, m.dueOff) : dueDayText(language, m.dueOn, m.dueOr?.on).replaceAll(' ', '\u00a0'), places(language, [m.clause, m.dueOr?.clause])] }] : []),
                m.doneOn ? { mark: 'live' as const, words: w.live, lines: [day(language, m.doneOn), late === null ? null : packGapText(language, late, !!m.clause)] } : { mark: null, words: m.done ? w.live : w.notDone, lines: [] },
                ...(accepted ? [{ mark: 'accepted' as const, words: how === 'deemed' ? w.deemed : w.accepted, lines: [on ? day(language, on) : null, clause ? clauseLabel(language, clause) : null, how === 'app' && by ? personName(language, by) : null] }] : []),
              ]}
            />
            {m.lateWhy ? (
              <Words record="whole" balance={false} style={{ marginTop: 8 }}>
                {m.lateWhy}
              </Words>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

interface KeyItem {
  mark: 'due' | 'live' | 'accepted' | null;
  words: string;
  lines: readonly (string | null)[];
}

/** What the marks are, each with its day: beside each other where the sheet has the room, and down the page elsewhere. */
function Key({ of }: { of: readonly KeyItem[] }) {
  const { c, letters, scale } = useLook();
  const { words } = useSheet();
  const across = words >= 460 * scale;
  const line = letters('note').lineHeight;
  const mark = (is: KeyItem['mark']) =>
    is === null ? null : (
      <View aria-hidden style={{ width: 14, height: line, alignItems: 'center', justifyContent: 'center' }}>
        {is === 'live' ? <View style={{ width: 2.5, height: 14, backgroundColor: c.ink }} /> : <Diamond state={is === 'due' ? 'promised' : 'met'} r={5} />}
      </View>
    );
  return (
    <View role="list" style={{ flexDirection: across ? 'row' : 'column', columnGap: 16, rowGap: 6 }}>
      {of.map((k) => {
        const lines = k.lines.filter((l): l is string => !!l);
        return (
          <View key={k.words} role="listitem" style={[{ flexDirection: 'row', columnGap: 8 }, across ? { flex: 1, minWidth: 0 } : null]}>
            {mark(k.mark)}
            <View style={[{ flex: 1, minWidth: 0 }, across || !lines.length ? null : { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }]}>
              <Words as="note" weight="600" style={across || !lines.length ? null : { minWidth: 76 * scale }}>
                {k.words}
              </Words>
              {lines.map((l) => (
                <Words key={l} as="note" tone="mute" record>
                  {l}
                </Words>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A file's first page beside its name, and the tick that says it goes with the pack. */
const SMALL = 56;
const TICK = 26;

/** What is handed over, by what it is for: what the party can use, what both sides signed, what was billed, and what was written. */
function Handed({ of, covers, language, file, noteOf, spot }: { of: readonly SheetItem[]; covers: Covers; language: Locale; file: PackSheetProps['file']; noteOf: PackSheetProps['noteOfFile']; spot: PackSheetProps['spot'] }) {
  const { c } = useLook();
  const { title } = useSheet();
  const w = closurePaperWords(language).sheet;
  const doc = messages(language).closure.document;
  if (of.length === 0) return <Words>{w.noFiles}</Words>;
  const states = { ...messages(language).archive.lifecycle, ...w.lifecycle } as Record<string, string>;
  const row = (item: SheetItem, first: boolean) => {
    const held = file(item);
    const note = noteOf?.(item);
    const name = itemName(language, item, covers[item.id]);
    const state = item.kind === 'signed_copy' ? w.lifecycle.signedCopy : packItemGiven(item) ? w.lifecycle.given : (states[item.lifecycle] ?? '');
    const notes = [
      interpolate(w.day, { state, date: day(language, item.datedOn, true) }),
      ...(item.version && item.versions && item.versions > 1 ? [interpolate(doc.itemVersion, { k: formatNumber(language, item.version), n: formatNumber(language, item.versions) })] : []),
    ];
    return (
      <Noted key={item.id} ref={spot?.(`file:${item.id}`)} role="listitem" notes={note ? [note] : []} style={first ? undefined : { borderTopWidth: 1, borderColor: c.hair }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <FiledRow cover={() => <Cover of={covers[item.id] ?? plainCover(language, { name })} width={SMALL} peek />} name={name} record notes={notes} waits={held.waits} to={held.to} />
          </View>
          {held.leave ? <Tick name={name} onPress={held.leave} /> : null}
        </View>
      </Noted>
    );
  };
  const groups = packGroups(of);
  return (
    <Noted>
      {groups.map(({ group, items }, i) => (
        <Noted key={group} style={{ marginTop: i ? 24 : 0 }}>
          {groups.length > 1 ? (
            <Words as="note" weight="600" tone="mute" heading={title === 1 ? 3 : 4}>
              {doc.groups[group]}
            </Words>
          ) : null}
          <Noted role="list">{items.map((item, j) => row(item, j === 0))}</Noted>
        </Noted>
      ))}
    </Noted>
  );
}

/** A file that goes with the pack. Pressed, it stays out. */
function Tick({ name, onPress }: { name: string; onPress: () => void }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} role="checkbox" aria-checked aria-label={name} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: TICK, height: TICK, borderRadius: TICK / 2, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon icon={CheckIcon} size={14} weight="bold" color={c.paper} />
      </View>
    </Target>
  );
}

const Amount = ({ language, minor, digits, currency }: { language: Locale; minor: string; digits: number; currency: string }) => (
  <Words weight="600" piece>
    {formatMoneyMinor(language, minor, digits, currency)}
  </Words>
);

/** What was asked for. One that is recorded as paid says so. Of another nothing is said: the party may well have paid it. */
function Payments({ of, language }: { of: readonly SheetPayment[]; language: Locale }) {
  const { c, scale } = useLook();
  const w = closurePaperWords(language).sheet;
  if (of.length === 0) return <Words>{w.noPayments}</Words>;
  const all = askedInAll(of);
  // With larger letters the sum follows its request.
  const line = { flexDirection: scale >= 1.5 ? 'column' : 'row', columnGap: 24, rowGap: 4 } as const;
  return (
    <View>
      <View role="list">
        {of.map((p, i) => {
          const date = day(language, p.sentOn);
          return (
            <View key={p.id} role="listitem" style={[line, { paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.hair }]}>
              <View style={{ flex: scale >= 1.5 ? undefined : 1, minWidth: 0 }}>
                <Words>{interpolate(w.request, { n: formatNumber(language, p.number) })}</Words>
                <Words as="note" tone="mute">
                  {[p.percentage === null ? null : interpolate(w.percent, { percent: formatPercent(language, p.percentage / 100) }), isolateName(language, p.instalment.replace(/[.\s]+$/, ''))].filter(Boolean).join(': ')}
                </Words>
                <Words as="note" tone="mute">
                  {p.clause ? interpolate(w.requestedUnder, { date, clause: under(language, p.clause) }) : interpolate(w.requested, { date })}
                </Words>
                {p.paidOn ? <Words as="note">{interpolate(w.paid, { date: day(language, p.paidOn) })}</Words> : null}
              </View>
              <Amount language={language} minor={p.amountMinor} digits={p.digits} currency={p.currency} />
            </View>
          );
        })}
      </View>
      {all ? (
        <View style={[line, { paddingVertical: 12, borderTopWidth: 1, borderColor: c.ink }]}>
          <Words weight="600" style={{ flex: scale >= 1.5 ? undefined : 1 }}>
            {w.all}
          </Words>
          <Amount language={language} {...all} />
        </View>
      ) : null}
    </View>
  );
}

function Open({ of, language, noteOf, spot }: { of: readonly OpenLine[]; language: Locale; noteOf: PackSheetProps['noteOfLine']; spot: PackSheetProps['spot'] }) {
  const { c } = useLook();
  const w = closurePaperWords(language).sheet;
  if (of.length === 0) return <Words>{w.nothingOpen}</Words>;
  return (
    <Noted role="list">
      {of.map((l, i) => {
        const note = noteOf?.(l);
        const said = l.on && l.type !== 'entry' ? interpolate(w.open[l.type], { date: dueDayText(language, l.on, l.or) }) : null;
        return (
          <Noted key={l.id} ref={spot?.(`line:${l.id}`)} role="listitem" notes={note ? [note] : []} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
            <Words record="whole" balance={false}>
              {l.text}
            </Words>
            {said ? (
              <Words as="note" tone="mute">
                {said}
              </Words>
            ) : null}
          </Noted>
        );
      })}
    </Noted>
  );
}

function Certificate({ sheet, language, answer, asks, approval, signing }: Pick<PackSheetProps, 'sheet' | 'language' | 'answer' | 'approval'> & { asks: boolean; signing: NonNullable<PackSheetProps['signing']> | null }) {
  const { scale } = useLook();
  const { words } = useSheet();
  const all = messages(language);
  const doc = all.closure.document;
  const w = closurePaperWords(language).sheet;
  const across = words >= 460 * scale;
  const accepted = answer?.outcome === 'signed' ? answer : null;
  const inApp = accepted?.via === 'app';
  // On paper both sides leave their hand and the day. In the app the day says itself.
  const here = !!signing || inApp;
  const manager = sheet.manager;
  const theirs: SignLine[] = inApp
    ? [{ words: doc.name, said: accepted.by }, { words: doc.role, said: accepted.role }, { words: w.accept, said: interpolate(w.inApp, { date: day(language, accepted.on) }) }]
    : accepted
      ? [{ words: w.signed, said: interpolate(w.onPaper, { date: day(language, accepted.on) }) }]
      : signing
        ? [{ words: doc.name, said: signing.name, outline: true }, { words: doc.role, said: signing.role, outline: true }, { words: w.accept }]
        : [{ words: doc.name }, { words: doc.role }, { words: doc.signature }, { words: doc.date }];
  const ours: SignLine[] = [
    { words: doc.name, said: manager?.name },
    { words: doc.role, said: manager && (manager.role ?? all.projectRoles.manager) },
    ...(here || accepted ? (approval ? [{ words: w.approve, said: interpolate(w.inApp, { date: day(language, approval.on) }) }] : []) : [{ words: doc.signature }, { words: doc.date }]),
  ];
  const side = (name: string, lines: readonly SignLine[]) => (
    <View testID="pack-signature" style={{ flexGrow: 1, flexShrink: 1, flexBasis: across ? 0 : undefined, minWidth: 0 }}>
      <Words weight="600" record>
        {name}
      </Words>
      {lines.map((l) => (
        <Signed key={l.words} {...l} />
      ))}
    </View>
  );
  return (
    <View>
      <Words balance={false}>{interpolate(doc.certificate, { party: isolateName(language, sheet.to) })}</Words>
      {accepted ? (
        <Words balance={false} style={{ marginTop: 10 }}>
          {accepted.reason ? interpolate(w.withExceptions, { what: isolateName(language, accepted.reason) }) : w.noExceptions}
        </Words>
      ) : (
        <Signed words={doc.exceptions} said={signing?.exceptions.trim() || null} outline />
      )}
      <View style={{ flexDirection: across ? 'row' : 'column', columnGap: 32, rowGap: 28, marginTop: 24 }}>
        {side(sheet.to, theirs)}
        {side(sheet.from, ours)}
      </View>
      {asks ? (
        <Words weight="600" style={{ marginTop: 28 }}>
          {interpolate(w.answerBy, { date: day(language, sheet.answerBy) })}
        </Words>
      ) : null}
    </View>
  );
}

interface SignLine {
  words: string;
  said?: string | null | undefined;
  /** It isn't signed yet: whoever answers sees what will stand there. */
  outline?: boolean;
}

/** One line to sign on. What is written on it in outline turns to ink as it is sent. */
function Signed({ words, said, outline = false }: SignLine) {
  const { c, still } = useLook();
  const waits = outline && !!said;
  const was = useRef(waits);
  const [from] = useState(() => (waits ? 0.62 : 1));
  const ink = useSharedValue(from);
  useEffect(() => {
    if (was.current === waits) return;
    was.current = waits;
    ink.set(still ? (waits ? 0.62 : 1) : withTiming(waits ? 0.62 : 1, { duration: 200 }));
  }, [ink, still, waits]);
  const turned = useAnimatedStyle(() => ({ opacity: ink.get() }));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, paddingTop: 22, paddingBottom: 6, borderBottomWidth: 1, borderStyle: waits ? 'dashed' : 'solid', borderColor: c.planned }}>
      <Words as="note" tone="mute">
        {words}
      </Words>
      {said ? (
        <Animated.View style={[{ flexShrink: 1 }, turned]}>
          <Words as="note" weight="600" record balance={false}>
            {said}
          </Words>
        </Animated.View>
      ) : null}
    </View>
  );
}
