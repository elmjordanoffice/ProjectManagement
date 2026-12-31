/**
 * The closure pack as its reader gets it (docs/ui/pages/paper.md section 3): what was delivered and accepted, what is handed over,
 * what was asked for, what is still open, and the certificate to sign on. Everyone gets the same sheet. A draft's own notes stand
 * beside it, and whoever answers it sees their name on the certificate before they do.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { clauseLabel, closurePaperWords, dueDayText, formatDate, formatMoneyMinor, formatNumber, formatPercent, interpolate, isolateName, joinList, messages, packItemGiven, personName, pluralise, type Locale } from '@almodeer/i18n';
import { Diamond } from '../../drawings/marks';
import { LateDays } from '../../drawings/terms';
import { Noted, Part, Target, useLook, Words, type LineNote, type PartNote, type Press } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { Cover, coverHeight, Filed, FiledRow, fit, Letterhead, SheetFoot, SheetTitle, type Spots } from '../../kit/sheet';
import { TEXT_ROOM } from '../../kit/sheet/room';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { plainCover } from '../../documents/held';
import type { ManagerPack } from '../data';
import { askedInAll, itemName, lateBy, partOf, type Covers, type OpenLine, type Sheet, type SheetItem, type SheetMilestone, type SheetPayment } from './facts';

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
  covers: Covers;
  language: Locale;
  letter: readonly string[];
  answer: ManagerPack['answer'];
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

export function PackSheet({ sheet, covers, language, letter, answer, approval, signing = null, file, notes = {}, noteOfFile, noteOfLine, noteOfGone, menuOf, spot }: PackSheetProps) {
  const { layout } = useLook();
  const w = closurePaperWords(language).sheet;
  const headings = messages(language).closure.document;
  const payments = partOf(sheet.payments);
  const open = partOf(sheet.open);
  const parts: { key: PartKey; inside: ReactNode }[] = [
    { key: 'delivered', inside: <Delivered of={sheet.milestones} language={language} /> },
    { key: 'handed', inside: <Handed of={sheet.items} covers={covers} language={language} file={file} noteOf={noteOfFile} spot={spot} /> },
    ...(payments.there ? [{ key: 'payments' as const, inside: <Payments of={payments.shown} language={language} manager={sheet.manager?.name ?? null} /> }] : []),
    ...(open.there ? [{ key: 'open' as const, inside: <Open of={open.shown} language={language} noteOf={noteOfLine} spot={spot} /> }] : []),
    { key: 'certificate', inside: <Certificate sheet={sheet} language={language} answer={answer} approval={approval} signing={signing} /> },
  ];
  const gone = (['payments', 'open'] as const).filter((key) => !(key === 'payments' ? payments : open).there).flatMap((key) => noteOfGone?.(key) ?? []);
  return (
    <>
      <Letterhead from={sheet.from} project={sheet.project} />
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

/** How late a thing was: counted to the day it was delivered, never to the day it was accepted. */
function lateWords(language: Locale, late: number): string {
  const w = closurePaperWords(language).sheet;
  return late === 0 ? w.onTime : pluralise(language, late > 0 ? w.late : w.early, Math.abs(late));
}

/** Where the contract gives a day, or each of its two. */
const places = (language: Locale, clauses: readonly (string | null | undefined)[]): string | null => joinList(language, clauses.flatMap((c) => (c ? [clauseLabel(language, c)] : []))) || null;

function Delivered({ of, language }: { of: readonly SheetMilestone[]; language: Locale }) {
  const w = closurePaperWords(language).sheet;
  return (
    <View style={{ rowGap: 28 }}>
      {of.map((m) => {
        const late = lateBy(m);
        const accepted = m.acceptance.how !== 'delivered' && m.acceptance.how !== 'none' ? m.acceptance : null;
        return (
          <View key={m.id}>
            <Words weight="600" record style={{ marginBottom: 6 }}>
              {m.name}
            </Words>
            {late !== null ? (
              <View style={{ marginBottom: 8 }}>
                <LateDays due={m.dueOn!} done={m.doneOn!} accepted={accepted?.on ?? null} words={lateWords(language, late)} said={interpolate(w.said, { name: isolateName(language, m.name), late: lateWords(language, late) })} />
              </View>
            ) : null}
            <Key
              of={[
                ...(m.dueOn ? [{ mark: 'due' as const, words: w.due, lines: [dueDayText(language, m.dueOn, m.dueOr?.on).replaceAll(' ', '\u00a0'), places(language, [m.clause, m.dueOr?.clause])] }] : []),
                m.doneOn ? { mark: 'live' as const, words: w.live, lines: [day(language, m.doneOn)] } : { mark: null, words: m.done ? w.noDay : w.notDone, lines: [] },
                ...(accepted ? [{ mark: 'accepted' as const, words: accepted.how === 'deemed' ? w.deemed : w.accepted, lines: [accepted.on ? day(language, accepted.on) : null, accepted.clause ? clauseLabel(language, accepted.clause) : null, accepted.by ? personName(language, accepted.by) : null] }] : m.doneOn || m.done ? [{ mark: null, words: w.noAcceptance, lines: [] }] : []),
              ]}
            />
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

const WANT = 128;
const GAP = 16;
/** A page's width where files are rows, and the tick that says it goes with the pack. */
const SMALL = 56;
const TICK = 26;

function Handed({ of, covers, language, file, noteOf, spot }: { of: readonly SheetItem[]; covers: Covers; language: Locale; file: PackSheetProps['file']; noteOf: PackSheetProps['noteOfFile']; spot: PackSheetProps['spot'] }) {
  const { c, layout, scale } = useLook();
  const { words } = useSheet();
  const w = closurePaperWords(language).sheet;
  if (of.length === 0) return <Words>{w.noFiles}</Words>;
  const states = { ...messages(language).archive.lifecycle, ...w.lifecycle } as Record<string, string>;
  const shown = of.map((item) => {
    const cover = covers[item.id];
    const held = file(item);
    const missing = item.copyHeld === false;
    const state = item.kind === 'signed_copy' ? w.lifecycle.signedCopy : packItemGiven(item) ? w.lifecycle.given : (states[item.lifecycle] ?? '');
    return {
      item,
      held,
      name: itemName(language, item, cover),
      cover: cover ?? plainCover(language, { name: itemName(language, item, cover) }),
      notes: [
        interpolate(w.day, { state, date: day(language, item.datedOn, true) }),
        ...(item.version && item.versions && item.versions > 1 ? [interpolate(messages(language).closure.document.itemVersion, { k: formatNumber(language, item.version), n: formatNumber(language, item.versions) })] : []),
        ...(missing ? [w.copyMissing] : []),
      ],
      note: noteOf?.(item) ?? null,
    };
  });
  if (layout === 'phone' || scale >= 1.5)
    return (
      <Noted role="list">
        {shown.map(({ item, held, name, cover, notes, note }, i) => (
          <Noted key={item.id} ref={spot?.(`file:${item.id}`)} role="listitem" notes={note ? [note] : []} style={i ? { borderTopWidth: 1, borderColor: c.hair } : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <FiledRow cover={() => <Cover of={cover} width={SMALL} peek />} name={name} record notes={notes} waits={held.waits} to={held.to} />
              </View>
              {held.leave ? <Tick name={name} onPress={held.leave} /> : null}
            </View>
          </Noted>
        ))}
      </Noted>
    );
  const { n, width } = fit(words, WANT, GAP);
  const lines = Array.from({ length: Math.ceil(shown.length / n) }, (_, i) => shown.slice(i * n, i * n + n));
  return (
    <Noted role="list" style={{ paddingTop: 6, rowGap: 22 }}>
      {lines.map((line) => (
        <Noted key={line[0]!.item.id} listed notes={line.flatMap((f) => (f.note ? [{ at: coverHeight(width, true) + 12 + 10, ...f.note }] : []))}>
          <View style={{ flexDirection: 'row', columnGap: GAP }}>
            {line.map(({ item, held, name, cover, notes }) => (
              <View key={item.id} ref={spot?.(`file:${item.id}`)} role="listitem" style={{ width }}>
                <Filed cover={() => <Cover of={cover} width={width} peek />} name={name} record notes={notes} waits={held.waits} to={held.to} width={width} />
                {held.leave ? (
                  <View style={{ position: 'absolute', top: 0, start: 0 }}>
                    <Tick name={name} onPress={held.leave} over={{ width, height: coverHeight(width, true), side: cover.language === language ? 'end' : 'start' }} />
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </Noted>
      ))}
    </Noted>
  );
}

/** A file that goes with the pack. Pressed, it stays out. Over a page the whole page is pressed. */
function Tick({ name, onPress, over }: { name: string; onPress: () => void; over?: { width: number; height: number; /** Clear of the page's first words, which start on the other side. */ side: 'start' | 'end' } }) {
  const { c } = useLook();
  const mark = (
    <View style={{ width: TICK, height: TICK, borderRadius: TICK / 2, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', ...(over ? { position: 'absolute', top: -9, ...(over.side === 'end' ? { end: -9 } : { start: -9 }) } : null) }}>
      <Icon icon={CheckIcon} size={14} weight="bold" color={c.paper} />
    </View>
  );
  return (
    <Target to={{ onPress }} role="checkbox" aria-checked aria-label={name} style={over ? { width: over.width, height: over.height } : { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      {mark}
    </Target>
  );
}

const Amount = ({ language, minor, digits, currency }: { language: Locale; minor: string; digits: number; currency: string }) => (
  <Words weight="600" piece>
    {formatMoneyMinor(language, minor, digits, currency)}
  </Words>
);

function Payments({ of, language, manager }: { of: readonly SheetPayment[]; language: Locale; manager: string | null }) {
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
                <Words as="note">{p.paidOn ? interpolate(w.paid, { date: day(language, p.paidOn) }) : w.notPaid}</Words>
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
      {of.some((p) => !p.paidOn) ? (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {manager ? interpolate(w.ifPaid, { name: personName(language, manager) }) : w.ifPaidAnyone}
        </Words>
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

function Certificate({ sheet, language, answer, approval, signing }: Pick<PackSheetProps, 'sheet' | 'language' | 'answer' | 'approval'> & { signing: NonNullable<PackSheetProps['signing']> | null }) {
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
      {accepted ? null : (
        <Words weight="600" style={{ marginTop: 28 }}>
          {interpolate(w.answerBy, { date: day(language, sheet.answerBy) })}
        </Words>
      )}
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
