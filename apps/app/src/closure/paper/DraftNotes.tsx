/**
 * What stands beside a draft pack, for its managers alone: who wrote its opening words, which files go with it, and what must be
 * settled before it is approved. Only what waits for an answer is a card, and only that is counted.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber } from '@almodeer/charts';
import { packLateBy, packMilestoneDone } from '@almodeer/domain';
import { closurePaperWords, deputyDoneWords, formatDate, formatNumber, inMarks, interpolate, isolateName, joinList, personName, pluralise, type Locale } from '@almodeer/i18n';
import { Act, Acts, Demo, NotSaved, Second, useEnded, useLanding, useLook, useTell, Words, type LineNote, type PartNote } from '../../kit';
import { NoteCard } from '../../kit/sheet';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import { useClosureList, usePack, type ManagerPack, type PackOffer } from '../data';
import { usePackRefusal } from '../refusals';
import { sinceReturned } from './beside';
import { itemName, partOf, shortName, type OpenLine, type SheetItem } from './facts';
import type { PartKey } from './PackSheet';
import { together, type PackSteps } from './usePackSteps';

export const OPENING = 'opening';
const NEW = 'new';
/** What was asked for and isn't recorded as paid: one question, whatever their number, at the part they stand in. */
const PAID = 'payments';

/**
 * What must be settled before the pack is approved, in the sheet's own order. A decision holds for the pack as it stands, and is
 * written into it when it is approved. A pack that is opened again asks only what it doesn't hold yet, and whether to go without a
 * signed copy that still isn't there.
 */
export function useToSettle(pack: ManagerPack, language: Locale) {
  const [settled, setSettled] = useState<readonly string[]>([]);
  const settle = (...keys: string[]) => setSettled((was) => [...was, ...keys]);
  const draft = pack.state === 'draft' && pack.actions.edit;
  const flagged = new Set(pack.flagged.map((f) => f.id));
  const letter = pack.documents.find((d) => d.language === language)?.letter;
  // While Deputy writes new words, that and what approving keeps are said, and there is nothing to settle.
  const stale = draft && pack.letter.deputy && !pack.letter.drafting && !!letter?.stale && !settled.includes(OPENING);
  const news = draft ? pack.sheet.items.filter((i) => flagged.has(i.id) && !settled.includes(i.id)) : [];
  const copies = draft ? pack.sheet.items.filter((i) => i.copyHeld === false && !settled.includes(`copy:${i.id}`)) : [];
  const lines = draft ? partOf(pack.sheet.open).shown.filter((l) => flagged.has(l.id) && !settled.includes(l.id)) : [];
  // The paper says nothing of a payment that isn't recorded, so whether there is one is settled before it goes.
  const since = new Set(pack.paidSince);
  const unpaid = draft && !settled.includes(PAID) ? partOf(pack.sheet.payments).shown.filter((p) => !p.paidOn) : [];
  // One recorded since the pack was put together is said first: with it in the pack, there may be nothing left to ask.
  const paid = unpaid.filter((p) => since.has(p.id));
  // The new files are one question, asked at the first of them.
  const first = news[0]?.id;
  const files = pack.sheet.items.flatMap((i) => [...(i.id === first ? [NEW] : []), ...(copies.includes(i) ? [`copy:${i.id}`] : [])]);
  const waits = [...(stale ? [OPENING] : []), ...files, ...(unpaid.length ? [PAID] : []), ...lines.map((l) => `line:${l.id}`)];
  return { waits, onlyFiles: waits.length === files.length, stale, news, copies, unpaid, paid, lines, settle };
}
export type ToSettle = ReturnType<typeof useToSettle>;

/** Where the way through what must be settled leads for each: the part or the line it stands at. */
export const spotOf = (settling: ToSettle, key: string): string => (key === NEW ? `file:${settling.news[0]?.id}` : key.startsWith('copy:') ? `file:${key.slice(5)}` : key);

/** What the pack was returned for that this one was made from, the file those words speak of while it is still the same one, and what is new since. */
export function useReturned(pack: ManagerPack) {
  const { locale } = useLook();
  const number = pack.preparedFrom;
  const was = useClosureList().data?.packs.find((p) => p.number === number);
  const before = usePack(number ? (was?.id ?? '') : '').data;
  if (!number) return null;
  const reason = was?.reason?.trim() || null;
  const since = before ? sinceReturned(locale, reason ?? '', pack.sheet.items, before.sheet.items, pack.covers) : null;
  return { number, reason, about: since?.about ?? null, fresh: since?.fresh ?? null };
}
type Returned = ReturnType<typeof useReturned>;

/** What the earlier pack was returned for, in the words of whoever returned it. */
function For({ returned: { number, reason } }: { returned: NonNullable<Returned> }) {
  const { locale } = useLook();
  const w = closurePaperWords(locale).note.from;
  return reason ? (
    <View style={{ rowGap: 2 }}>
      <Words as="note" weight="600">
        {interpolate(w.title, { k: formatNumber(locale, number) })}
      </Words>
      <Words as="note" record="whole">
        {inMarks(reason)}
      </Words>
    </View>
  ) : null;
}

/** At the head of a pack that was made from a returned one: what that was returned for, unless it stands beside the file it speaks of, and whether any file is another one since. */
export function MadeFrom({ returned }: { returned: NonNullable<Returned> }) {
  const { locale } = useLook();
  const w = closurePaperWords(locale).note.from;
  const { number, reason, about, fresh } = returned;
  const k = formatNumber(locale, number);
  return (
    <View style={{ marginTop: 14, rowGap: 2 }}>
      {reason && !about ? <For returned={returned} /> : <Quiet>{interpolate(w.plain, { k })}</Quiet>}
      {fresh ? <Quiet>{fresh.length ? interpolate(w.since, { k, what: joinList(locale, fresh.map((name) => isolateName(locale, name))) }) : interpolate(w.same, { k })}</Quiet> : null}
    </View>
  );
}

export interface DraftNotesProps {
  pack: ManagerPack;
  language: Locale;
  steps: PackSteps;
  settling: ToSettle;
  returned: Returned;
  offers: readonly PackOffer[] | null;
  /** They didn't come. */
  offersLost: ReactNode;
  onWords: () => void;
  onAdd: () => void;
  /** Why it was late. */
  onWhy: () => void;
  onBy: () => void;
  onCopy: (item: SheetItem) => void;
}

const Quiet = ({ children }: { children: ReactNode }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);
/** A note that is only worth knowing, and what it leads to. */
function Plain({ title, body, go, to, children }: { title: string; body?: string; go?: string; to?: { onPress: () => void } | { href: string }; /** Another way beside it. */ children?: ReactNode }) {
  return (
    <View>
      <Words as="note" weight="600">
        {title}
      </Words>
      {body ? <Quiet>{body}</Quiet> : null}
      {go && to ? (
        <Acts>
          <Act small {...to}>
            {go}
          </Act>
          {children}
        </Acts>
      ) : null}
    </View>
  );
}

export function useDraftNotes(props: DraftNotesProps): { parts: Partial<Record<PartKey | typeof OPENING, PartNote>>; file: (item: SheetItem) => LineNote | null; line: (line: OpenLine) => LineNote | null; gone: (part: 'payments' | 'open') => LineNote | null } {
  const { pack, language, settling, returned, offers, offersLost, steps, onAdd, onWhy, onBy } = props;
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.note;
  const party = isolateName(locale, pack.party);
  const refused = usePackRefusal(pack.party);
  const ended = pack.letter.ended[language];
  useEnded(pack.letter.drafting, ended ? deputyDoneWords(locale).pack[ended] : null);
  if (!pack.actions.edit) return { parts: {}, file: () => null, line: () => null, gone: () => null };
  const { sheet } = pack;
  const taken = [...partOf(sheet.payments).out, ...partOf(sheet.open).out];
  const out = (part: 'payments' | 'open') => taken.filter((l) => (sheet[part] ?? []).some((x) => x.id === l.id));
  const rest = offers?.filter((o) => !o.picked).length ?? 0;
  const named = (of: readonly { name: string }[]) => joinList(locale, of.map((m) => isolateName(locale, m.name)));
  const late = sheet.milestones.filter((m) => (packLateBy(m) ?? 0) > 0);
  const unsaid = late.filter((m) => !m.lateWhy);
  const done = sheet.milestones.filter(packMilestoneDone);
  const noDay = done.filter((m) => !m.doneOn);
  const unaccepted = done.filter((m) => m.acceptance.how === 'delivered' || m.acceptance.how === 'none');
  const asked = partOf(sheet.payments).shown;
  const left = dayNumber(sheet.answerBy) - dayNumber(pack.today);
  const { line: put } = steps;
  // A line left out from its part's own menu. One that has a card is said there.
  const stays = (lines: readonly { id: string }[]) => (put.error && !put.variables.back && lines.some((l) => l.id === put.variables.id) && !settling.lines.some((l) => l.id === put.variables.id) ? <NotSaved error={put.error} why={refused(put.error)} /> : null);
  const [payment, entry] = [stays(asked), stays(partOf(sheet.open).shown)];
  const parts: Partial<Record<PartKey | typeof OPENING, PartNote>> = {
    [OPENING]: { asks: settling.stale, words: <Opening {...props} /> },
    ...(late.length || noDay.length || unaccepted.length
      ? {
          delivered: {
            words: (
              <View style={{ rowGap: 14 }}>
                {unsaid.length ? (
                  <Plain title={interpolate(w.late.title, { what: named(unsaid) })} body={w.late.body} go={w.late.go} to={{ onPress: onWhy }}>
                    {rest ? (
                      <Act small onPress={onAdd}>
                        {w.late.add}
                      </Act>
                    ) : null}
                  </Plain>
                ) : late.length ? (
                  <Acts>
                    <Act small onPress={onWhy}>
                      {w.late.change}
                    </Act>
                  </Acts>
                ) : null}
                {noDay.length ? <Plain title={interpolate(w.noDay.title, { what: named(noDay) })} body={w.noDay.body} /> : null}
                {unaccepted.length ? <Plain title={interpolate(w.unaccepted.title, { what: named(unaccepted) })} body={w.unaccepted.body} /> : null}
              </View>
            ),
          },
        }
      : {}),
    ...(offers && (sheet.items.length || rest)
      ? {
          handed: {
            words: (
              <Plain
                title={sheet.items.length ? interpolate(w.files.some, { n: formatNumber(locale, sheet.items.length), all: formatNumber(locale, sheet.items.length + rest) }) : w.files.none}
                {...(sheet.items.length ? { body: w.files.tick } : {})}
                {...(rest ? { go: words.menu.add, to: { onPress: onAdd } } : {})}
              />
            ),
          },
        }
      : offersLost
        ? { handed: { words: offersLost } }
        : {}),
    ...(settling.unpaid.length || payment || out('payments').length
      ? {
          payments: {
            asks: settling.unpaid.length > 0,
            words: (
              <View style={{ rowGap: 14 }}>
                {settling.unpaid.length ? <Unpaid {...props} /> : null}
                {payment}
                <TakenOut lines={out('payments')} {...props} />
              </View>
            ),
          },
        }
      : {}),
    ...(entry || out('open').length
      ? {
          open: {
            words: (
              <View style={{ rowGap: 14 }}>
                {entry}
                <TakenOut lines={out('open')} {...props} />
              </View>
            ),
          },
        }
      : {}),
    certificate: { words: <Plain title={left > 0 ? pluralise(locale, w.days, left, { party }) : interpolate(w.today, { party })} go={w.date} to={{ onPress: onBy }} /> },
  };
  const file = (item: SheetItem): LineNote | null => {
    const asks = settling.news[0]?.id === item.id || settling.copies.some((x) => x.id === item.id);
    const newest = offers?.find((o) => o.picked && o.id === item.id)?.newestId ?? null;
    // Said beside the file it is of, until the next press there.
    const failed = steps.files.of(item.id).error ?? steps.newer.of(item.id).error;
    const said = returned?.about?.id === item.id;
    if (!asks && !newest && !failed && !said) return null;
    return {
      key: item.id,
      asks,
      words: (
        <View style={{ rowGap: 16 }}>
          {said ? <For returned={returned!} /> : null}
          {settling.news[0]?.id === item.id ? <News {...props} /> : null}
          {settling.copies.some((x) => x.id === item.id) ? <Copy item={item} {...props} /> : null}
          {newest ? <Newer item={item} newest={newest} {...props} /> : null}
          {failed ? <NotSaved error={failed} why={refused(failed)} /> : null}
        </View>
      ),
    };
  };
  const line = (l: OpenLine): LineNote | null => (settling.lines.some((x) => x.id === l.id) ? { key: l.id, asks: true, words: <OursAlone line={l} {...props} /> } : null);
  const gone = (part: 'payments' | 'open'): LineNote | null => (out(part).length ? { key: `gone:${part}`, words: <TakenOut whole lines={out(part)} {...props} /> } : null);
  return { parts, file, line, gone };
}

/** What a line that can be taken out is called: a payment request by its number, anything else by its own words. */
export const lineName = (locale: Locale, l: { number?: number; text?: string }): string => (l.number === undefined ? (l.text ?? '') : interpolate(closurePaperWords(locale).sheet.request, { n: formatNumber(locale, l.number) }));

/** Puts a file or a line in the pack or takes it out, says it, and keeps the way back. */
export function useInOrOut(steps: PackSteps) {
  const { locale, m } = useLook();
  const w = closurePaperWords(locale).told;
  const did = useDid();
  const say = useSaid();
  const told = (name: string, adds: boolean, undo: () => Promise<void>, redo: () => Promise<void>) => {
    const said = interpolate(adds ? w.in : w.out, { what: isolateName(locale, name) });
    say.success(said, { label: m.plan.undo, run: did(said, undo, redo) });
  };
  return {
    files: (items: readonly { type: SheetItem['type']; id: string }[], name: string, adds: boolean, done?: () => void) =>
      steps.files.mutate({ items, adds }, { onSuccess: () => { told(name, adds, () => steps.later.files(items, !adds), () => steps.later.files(items, adds)); done?.(); } }),
    line: (id: string, name: string, back: boolean) => steps.line.mutate({ id, back }, { onSuccess: () => told(name, back, () => steps.later.line(id, !back), () => steps.later.line(id, back)) }),
  };
}

/** What was asked for and isn't recorded as paid. The pack says nothing of it, so a manager records it first or says that there is none. */
function Unpaid({ settling, steps: { withPaid } }: DraftNotesProps) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.note.payments;
  const land = useLanding();
  const tell = useTell();
  const refused = usePackRefusal();
  const { unpaid, paid } = settling;
  const of = paid.length ? paid : unpaid;
  const names = of.map((p) => lineName(locale, p));
  const record = (id: string) => `/plan/documents/outgoing/${id}`;
  return (
    <NoteCard id={PAID} title={pluralise(locale, (paid.length ? w.since : w).title, of.length, { what: names[0]! })} body={paid.length ? w.since.body : pluralise(locale, w.body, of.length)}>
      {of.length > 1 && !paid.length
        ? of.map((p, i) => (
            <View key={p.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
              <Words as="note">{names[i]!}</Words>
              <Act small href={record(p.id)} said={`${w.go}: ${names[i]!}`}>
                {w.go}
              </Act>
            </View>
          ))
        : null}
      <Acts>
        {paid.length ? (
          <Second small waiting={withPaid.isPending} onPress={() => withPaid.mutate(undefined, { onSuccess: () => tell(words.told.fresh) })}>
            {words.menu.fresh}
          </Second>
        ) : of.length === 1 ? (
          <Second small href={record(of[0]!.id)}>
            {w.go}
          </Second>
        ) : null}
        <Act
          small
          onPress={() => {
            land('approve');
            settling.settle(PAID);
          }}
        >
          {paid.length ? words.note.leave : w.none}
        </Act>
      </Acts>
      {withPaid.error ? <NotSaved error={withPaid.error} why={refused(withPaid.error)} /> : null}
    </NoteCard>
  );
}

/** What was taken out of a part, by whom, and the way to put it back. */
function TakenOut({ lines, whole = false, steps }: { lines: readonly { id: string; out: string | null; number?: number; text?: string }[]; whole?: boolean } & DraftNotesProps) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const inOrOut = useInOrOut(steps);
  const refused = usePackRefusal();
  const { line: put } = steps;
  if (!lines.length) return null;
  return (
    <View style={{ rowGap: 10 }}>
      {whole ? <Quiet>{words.note.gone}</Quiet> : null}
      {lines.map((l) => {
        const name = lineName(locale, l);
        return (
          <View key={l.id}>
            <Words as="note" record>
              {name}
            </Words>
            <Quiet>{interpolate(words.sheet.taken, { name: personName(locale, l.out ?? '') })}</Quiet>
            <Acts>
              <Act small waiting={steps.line.isPending && steps.line.variables?.id === l.id} said={`${words.note.putBack}: ${name}`} onPress={() => inOrOut.line(l.id, name, true)}>
                {words.note.putBack}
              </Act>
            </Acts>
          </View>
        );
      })}
      {put.error && put.variables.back && lines.some((l) => l.id === put.variables.id) ? <NotSaved error={put.error} why={refused(put.error)} /> : null}
    </View>
  );
}

/** Files the party never had: the pack shares them, and only on a manager's word. */
function News({ pack, language, settling, steps }: DraftNotesProps) {
  const { locale } = useLook();
  const w = closurePaperWords(locale).note;
  const land = useLanding();
  const inOrOut = useInOrOut(steps);
  const { news } = settling;
  const names = news.map((i) => itemName(language, i, pack.covers[i.id]));
  const { isPending, error } = steps.files.of(together(news));
  const refused = usePackRefusal(pack.party);
  return (
    <NoteCard id={NEW} title={pluralise(locale, w.new.title, news.length, { party: isolateName(locale, pack.party) })} body={w.new.body}>
      {(news.length > 1 ? names : []).map((name) => (
        <Words key={name} as="note" record style={{ marginBottom: 6 }}>
          {name}
        </Words>
      ))}
      <Acts>
        <Second
          small
          onPress={() => {
            land('approve');
            settling.settle(...news.map((i) => i.id));
          }}
        >
          {w.new.send}
        </Second>
        <Act small waiting={isPending} onPress={() => inOrOut.files(news.map(({ type, id }) => ({ type, id })), names.join(locale === 'ar' ? '، ' : ', '), false)}>
          {w.new.out}
        </Act>
      </Acts>
      {/* Of one file alone it is said with what else there is about that file. */}
      {error && news.length > 1 ? <NotSaved error={error} why={refused(error)} /> : null}
    </NoteCard>
  );
}

/** A paper that both sides signed, whose signed copy nobody has added. */
function Copy({ item, settling, onCopy }: { item: SheetItem } & DraftNotesProps) {
  const { locale } = useLook();
  const w = closurePaperWords(locale).note.copy;
  const land = useLanding();
  const key = `copy:${item.id}`;
  return (
    <NoteCard id={key} title={interpolate(w.title, { name: isolateName(locale, shortName(locale, item)) })} body={interpolate(w.body, { date: formatDate(locale, item.datedOn, 'long') })}>
      <Acts>
        <Second small onPress={() => onCopy(item)}>
          {w.add}
        </Second>
        <Act
          small
          onPress={() => {
            land('approve');
            settling.settle(key);
          }}
        >
          {w.without}
        </Act>
      </Acts>
    </NoteCard>
  );
}

function Newer({ item, newest, pack, language, steps }: { item: SheetItem; newest: string } & DraftNotesProps) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const tell = useTell();
  return (
    <Plain
      title={interpolate(words.note.newer.title, { name: isolateName(locale, itemName(language, item, pack.covers[item.id])) })}
      go={words.note.newer.go}
      to={{ onPress: () => steps.newer.mutate({ itemId: item.id, newerId: newest }, { onSuccess: () => tell(words.told.newer) }) }}
    />
  );
}

/** An entry of the registers that nobody marked as safe to share outside. */
function OursAlone({ line, settling, steps }: { line: OpenLine } & DraftNotesProps) {
  const { locale } = useLook();
  const w = closurePaperWords(locale).note;
  const land = useLanding();
  const inOrOut = useInOrOut(steps);
  const refused = usePackRefusal();
  return (
    <NoteCard id={`line:${line.id}`} title={w.entry.title} body={w.entry.body}>
      <Acts>
        <Second
          small
          onPress={() => {
            land('approve');
            settling.settle(line.id);
          }}
        >
          {w.new.send}
        </Second>
        <Act small waiting={steps.line.isPending} onPress={() => inOrOut.line(line.id, line.text, false)}>
          {w.takeOut}
        </Act>
      </Acts>
      {steps.line.error && steps.line.variables.id === line.id ? <NotSaved error={steps.line.error} why={refused(steps.line.error)} /> : null}
    </NoteCard>
  );
}

/** Who wrote the words the pack opens with, and what to do with them. */
function Opening({ pack, language, steps: { write }, settling, onWords }: DraftNotesProps) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.note;
  const tell = useTell();
  const refused = usePackRefusal(pack.party);
  const { letter } = pack.documents.find((d) => d.language === language) ?? pack.documents[0]!;
  const again = () => write.mutate(undefined, { onSuccess: () => tell(words.told.writing) });
  // While Deputy is at work a manager can still write them: what a person writes stays, and Deputy's come too late for it.
  const writing = pack.letter.drafting || write.isPending ? <Quiet>{w.writing}</Quiet> : null;
  const unwritten = pack.letter.ended[language] === 'failed' ? <Quiet>{w.failed}</Quiet> : null;
  const failed = write.error ? <NotSaved error={write.error} why={refused(write.error)} /> : null;
  const { sentences } = letter;
  const by = sentences.find((s) => (s.origin === 'edited' || s.origin === 'added') && s.by)?.by ?? null;
  const code = sentences.every((s) => s.origin === 'code');
  const deputys = sentences.some((s) => s.origin === 'deputy' || s.origin === 'edited');
  const wrote = code ? w.code : by ? interpolate(deputys ? w.deputyPart : w.own, { name: personName(locale, by) }) : w.deputy;
  if (settling.stale)
    return (
      <NoteCard id={OPENING} title={w.stale.title} body={w.stale.body}>
        {/* Written again, the words that a person put there are gone, so whose they are is said first. */}
        {by ? <Quiet>{wrote}</Quiet> : null}
        {writing ?? unwritten}
        <Acts>
          {writing ? null : (
            <Second small onPress={again}>
              {w.again}
            </Second>
          )}
          <Act small onPress={() => settling.settle(OPENING)}>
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
            {w.change}
          </Act>
        </Acts>
      </View>
    );
  return (
    <View>
      <Quiet>
        {wrote} {letter.handWritten && deputys ? <Demo /> : null}
      </Quiet>
      {letter.dropped > 0 ? <Quiet>{w.dropped}</Quiet> : null}
      {unwritten}
      <Acts>
        <Act small onPress={onWords} landing="words">
          {w.change}
        </Act>
        {pack.letter.deputy ? (
          <Act small onPress={again}>
            {code ? w.write : w.again}
          </Act>
        ) : null}
      </Acts>
      {failed}
    </View>
  );
}
