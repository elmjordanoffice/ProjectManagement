/**
 * What stands beside a draft, for its managers alone: where its words come from, what the records have done since, and what
 * must be settled before it is approved. Only what waits for an answer is a card, and only that is counted.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { deputyDoneWords, formatDate, inMarks, interpolate, isolate, isolateName, joinList, personName, pluralise, reportPaperWords, typedFigure, type Locale, type Messages } from '@almodeer/i18n';
import { Act, Acts, Demo, NotSaved, Second, Unfolds, useEnded, useLanding, useLook, useTell, Words, type PartNote } from '../../kit';
import { NoteCard } from '../../kit/sheet';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import type { LaidBlock, LaidReport, ManagedReport } from '../data';
import { useReportRefusal } from '../page/refusals';
import type { ReportPaper } from '@almodeer/domain';
import type { Held } from './HeldBack';
import { keysOf, partName } from './parts';
import { OPENING } from './ReportSheet';
import { putOf, type BlockKey, type Change, type ReportSteps } from './useReportSteps';

/** What a part holds that its reader gets only when a manager says so, with the words of each line. */
interface Aside extends Held {
  entries: { id: string; text: string }[];
}

export function asideOf(b: LaidBlock): Aside | null {
  const entries = b.lines.flatMap((l) => (l.flagged && l.recordId ? [{ id: l.recordId, text: l.text }] : []));
  return b.flag ? { whole: true, entries: [] } : entries.length ? { whole: false, entries } : null;
}

const signed = (key: string, of: Aside) => `${key}:${of.entries.map((e) => e.id).join()}`;

/** What must be settled before the report is approved, in the sheet's own order. */
export function useToSettle(page: ManagedReport, laid: LaidReport, paper: ReportPaper) {
  // A decision to give something of ours is made for this report as it stands, and written into it when it is approved: a report
  // that is opened again asks only what was never answered.
  const [settled, setSettled] = useState<readonly string[]>([]);
  const settle = (key: string) => setSettled((was) => [...was, key]);
  const words = page.words[laid.language];
  const stale = page.status === 'draft' && page.deputy && !!words?.stale && !settled.includes(OPENING);
  // What the opening is silent on, as it stands: written anew, it is read again.
  const silent = page.notes.unsaid[laid.language] ?? [];
  const silence = `unsaid:${silent.map((w) => w.id).join()}:${words?.summary?.text ?? ''}`;
  const unsaid = settled.includes(silence) ? [] : silent;
  const asides = new Map(laid.blocks.flatMap((b) => { const of = asideOf(b); return of ? [[b.key as string, of] as const] : []; }));
  const isSettled = (key: string) => {
    const of = asides.get(key);
    return !!of && (settled.includes(signed(key, of)) || (of.whole ? [key] : of.entries.map((e) => e.id)).every((id) => page.includedOnPurpose.includes(id)));
  };
  const waits = page.status !== 'draft' ? [] : [...(stale || unsaid.length ? [OPENING] : []), ...keysOf(paper).filter((key) => asides.has(key) && !isSettled(key))];
  return { waits, stale, unsaid, leaveUnsaid: () => settle(silence), asides, isSettled, settle, send: (key: string) => { const of = asides.get(key); if (of) settle(signed(key, of)); } };
}
export type ToSettle = ReturnType<typeof useToSettle>;

/** Why it couldn't be taken out, if this is what was to go. The note of another part doesn't say it as well. */
export const stays = (set: ReportSteps['set'], ...changes: Change[]) => changes.map((c) => set.of(putOf(c, false)).error).find(Boolean) ?? null;

export interface DraftNotesProps {
  page: ManagedReport;
  laid: LaidReport;
  paper: ReportPaper;
  steps: ReportSteps;
  settling: ToSettle;
  onWords: () => void;
  onAdd: () => void;
  /** Takes a part or a line out, says so, and keeps the way back. */
  onOut: (change: Change, name: string) => void;
}

export function useDraftNotes(props: DraftNotesProps): (keys: readonly string[]) => PartNote | undefined {
  const { page, laid, settling, steps } = props;
  const { locale, m } = useLook();
  const refused = useReportRefusal();
  const ended = page.ended[laid.language];
  useEnded(page.drafting, ended ? deputyDoneWords(locale).report[ended] : null);
  if (page.status !== 'draft' || !page.actions.edit) return () => undefined;
  return (keys) => {
    if (keys[0] === OPENING) return { asks: settling.waits.includes(OPENING), words: <Opening {...props} /> };
    const lines = keys.flatMap((key) => quietLines(locale, props, key));
    const later = keys.flatMap((key) => laterLines(page, key));
    const asks = keys.filter((key) => settling.waits.includes(key));
    const held = keys.filter((key) => laid.blocks.find((b) => b.key === key)?.leftOut);
    const gone = keys.some((key) => laid.blocks.find((b) => b.key === key) === undefined) ? page.removed : [];
    // A budget that nobody entered isn't one of the things marked as ours.
    const share = held.some((key) => key !== 'budget') && page.entryChoices.length > 0;
    // Left out from the part's own menu. A card says it itself.
    const failed = stays(steps.set, ...keys.filter((key) => !asks.includes(key)).map((key) => ({ of: 'block' as const, key: key as BlockKey })));
    if (!asks.length && !lines.length && !later.length && !gone.length && !share && !failed) return undefined;
    return {
      asks: asks.length > 0,
      words: (
        <View style={{ rowGap: 14 }}>
          {failed ? <NotSaved error={failed} why={refused(failed)} /> : null}
          {asks.map((key) => (
            <OursAlone key={key} id={key} of={settling.asides.get(key)!} {...props} />
          ))}
          {later.length ? (
            <Folds rest={later.slice(1)}>
              <Quiet>{later[0]}</Quiet>
            </Folds>
          ) : null}
          {[...lines, ...leftOut(locale, m, gone)].map((line) => (
            <Quiet key={line}>{line}</Quiet>
          ))}
          {share ? (
            <Acts>
              <Act small onPress={props.onAdd}>
                {reportPaperWords(locale).note.share}
              </Act>
            </Acts>
          ) : null}
        </View>
      ),
    };
  };
}

export const Quiet = ({ children }: { children: ReactNode }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

/** One of several lines that say the same of different work, and the others behind a press. */
export function Folds({ rest, children }: { rest: readonly string[]; children: ReactNode }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  return (
    <View style={{ rowGap: 6 }}>
      {children}
      <Unfolds open={all} style={{ rowGap: 6 }}>
        {rest.map((line) => (
          <Quiet key={line}>{line}</Quiet>
        ))}
      </Unfolds>
      {rest.length && !all ? (
        <Acts>
          <Act small onPress={() => setAll(true)}>
            {pluralise(locale, reportPaperWords(locale).before.later.more, rest.length)}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

export const SHARED = ['risks', 'issues'] as const;

/** What a client's report carries of our registers was marked safe by a person, for any report: before it is approved it is seen once more. */
export function goesWith(key: string, page: ManagedReport, laid: LaidReport, paper: ReportPaper): string[] {
  if (page.audience !== 'client' || !SHARED.some((s) => s === key)) return [];
  const ids = laid.blocks.find((b) => b.key === key)?.lines.flatMap((l) => (l.recordId && !l.flagged ? [l.recordId] : [])) ?? [];
  return paper.parts.flatMap((p) => (p.kind === 'rows' && p.blocks.includes(key) ? p.rows : [])).filter((r) => r.id && ids.includes(r.id)).map((r) => inMarks(r.name));
}

/** How the plan has moved: each piece of work in the part that comes later than the day its reader is given. */
const laterLines = (page: ManagedReport, key: string): string[] => (page.notes.blocks.find((n) => n.block === key)?.notes ?? []).flatMap((n) => (n.is === 'later' ? [n.text] : []));

/** What else is only worth knowing of a part: what of ours goes with it, and what a person changed by hand. */
function quietLines(locale: Locale, { page, laid, paper, settling }: DraftNotesProps, key: string): string[] {
  const { note: w, before } = reportPaperWords(locale);
  const names = goesWith(key, page, laid, paper);
  const said = page.notes.blocks.find((n) => n.block === key)?.notes ?? [];
  return [
    ...(names.length ? [`${pluralise(locale, before.goes[key as (typeof SHARED)[number]], names.length)} ${pluralise(locale, before.goes.safe, names.length, { names: joinList(locale, names) })}`] : []),
    ...(settling.isSettled(key) ? [w.included] : []),
    // The column says once, at its head, that nothing in it is in the report.
    ...said.flatMap((n) => (n.is === 'outside' || n.is === 'later' ? [] : [n.text])),
    ...typedLines(locale, laid, key),
  ];
}

/** The figures of a part that a person changed by hand, each with what the records say. */
export const typedLines = (locale: Locale, laid: LaidReport, key: string): string[] =>
  (laid.blocks.find((b) => b.key === key)?.figures ?? []).filter((f) => f.edited).map((f) => typedFigure(locale, { value: f.value, by: f.edited!.by, counted: f.computedText }));

/** "Left out by Layla Haddad: Issues, Decisions." */
export function leftOut(locale: Locale, m: Messages, gone: ManagedReport['removed']): string[] {
  const by = [...new Set(gone.map((r) => r.by))];
  return by.map((name) => interpolate(reportPaperWords(locale).note.left, { name: personName(locale, name), parts: gone.filter((r) => r.by === name).map((r) => partName(m, r.key)).join(locale === 'ar' ? '، ' : ', ') }));
}

/** Something that is marked as ours, or not for the whole team. It goes only on a manager's word. */
export function OursAlone({ id, of, page, laid, settling, onOut, steps }: { id: string; of: Aside } & DraftNotesProps) {
  const { locale, m } = useLook();
  const w = reportPaperWords(locale).note;
  const land = useLanding();
  const refused = useReportRefusal();
  const reason = page.flagged.reason ?? 'internal';
  const block = laid.blocks.find((b) => b.key === id)!;
  const part = page.parts.added.find((p) => (p === 'burndown' ? 'sprints' : 'releases') === id);
  const change: Change = part && !of.whole ? { of: 'part', key: part } : of.whole ? (part ? { of: 'part', key: part } : { of: 'block', key: id as BlockKey }) : { of: 'entry', ids: of.entries.map((e) => e.id) };
  const failed = stays(steps.set, change, { of: 'block', key: id as BlockKey });
  const go = () => {
    land('approve');
    settling.send(id);
  };
  return (
    <NoteCard id={id} title={`${partName(m, id)}: ${w.aside[reason]}`} body={w.asideBody[reason]}>
      {/* Where the part holds others as well, the card says which of them it is. */}
      {(block.lines.length > of.entries.length ? of.entries : []).map((e) => (
        <Words key={e.id} as="note" record="whole" style={{ marginBottom: 6 }}>
          {e.text}
        </Words>
      ))}
      <Acts>
        <Second small onPress={go}>
          {w.include}
        </Second>
        <Act small waiting={steps.set.isPending} onPress={() => onOut(change, block.heading)}>
          {w.out}
        </Act>
      </Acts>
      {failed ? <NotSaved error={failed} why={refused(failed)} /> : null}
    </NoteCard>
  );
}

/** Who wrote the words the report opens with, and what to do with them. */
export function Opening({ page, laid, paper, steps: { write }, settling, onWords }: DraftNotesProps) {
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.note;
  const tell = useTell();
  const refused = useReportRefusal();
  const has = page.words[laid.language];
  const none = !has || (!has.summary && has.points.length === 0);
  const again = () => write.mutate(undefined, { onSuccess: () => tell(words.told.writing) });
  const done = deputyDoneWords(locale).report;
  // While Deputy is at work a manager can still write them: what a person writes stays, and Deputy's come too late for it.
  const writing = page.drafting || write.isPending ? <Quiet>{`${w.writing} ${done.own}`}</Quiet> : null;
  const unwritten = page.ended[laid.language] === 'failed' ? <Quiet>{done.failed}</Quiet> : null;
  const failed = write.error ? <NotSaved error={write.error} why={refused(write.error)} /> : null;
  // What the opening is silent on, each with its day, whichever card says it.
  const silent = settling.unsaid.map((p) => (
    <Words key={p.id} as="note" record="whole" style={{ marginBottom: 6 }}>
      {interpolate(w.unsaid.line, { name: isolate(p.name), due: formatDate(locale, p.due, 'long') })}
    </Words>
  ));
  if (settling.stale)
    return (
      <NoteCard id={OPENING} title={w.stale.title} body={w.stale.body}>
        {silent}
        {writing ?? unwritten}
        <Acts>
          {writing ? null : (
            <Second small onPress={again}>
              {w.again}
            </Second>
          )}
          <Act
            small
            onPress={() => {
              settling.settle(OPENING);
              if (settling.unsaid.length) settling.leaveUnsaid();
            }}
          >
            {w.stale.keep}
          </Act>
          <Act small onPress={onWords} landing="words">
            {w.change}
          </Act>
        </Acts>
        {failed}
      </NoteCard>
    );
  if (writing)
    return (
      <View>
        {writing}
        <Acts>
          <Act small onPress={onWords} landing="words">
            {none ? w.write : w.change}
          </Act>
        </Acts>
      </View>
    );
  const all = none ? [] : [has.summary, ...has.points].flatMap((x) => (x ? [x] : []));
  const hand = all.filter((x) => x.origin && x.origin !== 'deputy');
  const by = hand.find((x) => x.by)?.by ?? null;
  const deputys = hand.length < all.length;
  const wrote = !deputys && by ? interpolate(w.wroteOwn, { name: personName(locale, by) }) : by ? interpolate(w.wrotePart, { name: personName(locale, by) }) : w.wrote;
  const whose = (
    <>
      <Quiet>
        {none ? (paper.head ? w.noneButSaid : w.none) : wrote} {has?.handWritten && deputys ? <Demo /> : null}
      </Quiet>
      {has && !none && has.dropped > 0 ? <Quiet>{pluralise(locale, w.kept, has.dropped)}</Quiet> : null}
      {unwritten}
    </>
  );
  if (silent.length)
    return (
      <View style={{ rowGap: 14 }}>
        <NoteCard id={OPENING} title={w.unsaid.title} body={w.unsaid.body}>
          {silent}
          <Acts>
            <Second small onPress={onWords} landing="words">
              {w.change}
            </Second>
            <Act small onPress={settling.leaveUnsaid}>
              {w.unsaid.keep}
            </Act>
          </Acts>
          {failed}
        </NoteCard>
        <View>{whose}</View>
      </View>
    );
  return (
    <View>
      {whose}
      <Acts>
        <Act small onPress={onWords} landing="words">
          {none ? w.write : w.change}
        </Act>
        {page.deputy ? (
          <Act small onPress={again}>
            {none ? w.ask : w.again}
          </Act>
        ) : null}
      </Acts>
      {failed}
    </View>
  );
}

/** Puts something in the report or takes it out, says it, and keeps the way back. */
export function useInOrOut(steps: ReportSteps): (change: Change, name: string, adds: boolean, done?: () => void) => void {
  const { locale, m } = useLook();
  const w = reportPaperWords(locale).told;
  const did = useDid();
  const say = useSaid();
  return (change, name, adds, done) =>
    steps.set.mutate(
      { change, adds },
      {
        onSuccess: () => {
          const said = interpolate(adds ? w.in : w.out, { part: isolateName(locale, name) });
          say.success(said, { label: m.plan.undo, run: did(said, () => steps.later.set(change, !adds), () => steps.later.set(change, adds)) });
          done?.();
        },
      },
    );
}
