import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { deliveredToYouText, doneText, interpolate, type CommitmentPageWords, type WaitWords } from '@almodeer/i18n';
import { Act, FootLinks, Go, PageHead, Second, Tile, TilePage, Unfolds, useLook, Words } from '../../kit';
import { None } from '../../kit/tiles/Tile';
import { joinList } from '../../plan/format';
import type { OwnCommitment, PartyCommitment, PartyData } from '../data';
import { heldUp, linkItem, linksBetween, mostUrgent, oweRows, partyDate, waitsForPieces, waitsOnItSentence, type LinkedRow, type RowLinks } from '../party';

export interface PartyListsProps {
  w: CommitmentPageWords;
  t: WaitWords;
  data: PartyData;
  /** What the reader has just said, by the piece's id: it stands in the button's place. */
  said: ReadonlyMap<string, string>;
  /** Asks how sure they are, or when a late one lands. */
  onSay: (c: OwnCommitment) => void;
  onExport: () => void;
  exportFailed: string | null;
  children?: ReactNode;
}

const RELATIONS = ['owes', 'owed'] as const;

/**
 * A client's or vendor's own page: what the project team waits for from their side, first because only there they can do
 * something, and what their side waits for. The team is never a name, and what we owe them is said with the day that was
 * promised, never as late.
 */
export function PartyLists({ w, t, data, said, onSay, onExport, exportFailed, children }: PartyListsProps) {
  const { m } = useLook();
  const { commitments, myPersonId, links, today } = data;
  const linked = linksBetween(commitments, links);
  // The page's one action is on what is the reader's own and needs them first.
  const askable = oweRows(commitments).filter((c) => !c.kept && !c.delivered && !heldUp(c, today) && c.owners.some((o) => o.personId === myPersonId));
  const first = mostUrgent(askable, myPersonId);
  const row = (c: PartyCommitment, i: number) => (
    <Row key={c.taskId} w={w} t={t} c={c} rule={i > 0} me={myPersonId} links={linked.get(c.taskId)} today={today} said={said.get(c.taskId) ?? null} ask={askable.some((a) => a.taskId === c.taskId) ? (c.taskId === first?.taskId ? 'go' : 'plain') : null} onSay={onSay} />
  );
  return (
    <>
      <TilePage head={<PageHead title={t.title} />}>
        {exportFailed ? (
          <View role="alert">
            <Words as="note" weight="600" tone="lateInk">
              {exportFailed}
            </Words>
          </View>
        ) : null}
        {RELATIONS.map((relation) => {
          const rows = commitments.filter((c) => c.relation === relation);
          const open = rows.filter((c) => !c.kept);
          return (
            <Tile key={relation} name={t.side[relation]} size="half" fits>
              {open.length > 0 ? <View role="list">{open.map(row)}</View> : <None>{t.nothing}</None>}
              <Kept words={(count) => t.kept(count)} rows={rows.filter((c) => c.kept)} row={(c) => row(c, 1)} />
            </Tile>
          );
        })}
        <FootLinks ways={commitments.length > 0 ? [{ words: w.tools.export, onPress: onExport }] : []} note={commitments.length > 0 ? undefined : m.commitments.partyEmptyBody} />
      </TilePage>
      {children}
    </>
  );
}

/** What was done already, folded under what is open. */
function Kept({ words, rows, row }: { words: (count: number) => string; rows: readonly PartyCommitment[]; row: (c: PartyCommitment) => ReactNode }) {
  const { c } = useLook();
  const id = useId();
  const [open, setOpen] = useState(false);
  if (rows.length === 0) return null;
  return (
    <View style={{ borderTopWidth: 1, borderColor: c.hair, paddingTop: 8 }}>
      <Act small opens={{ id, open }} onPress={() => setOpen(!open)}>
        {words(rows.length)}
      </Act>
      <Unfolds open={open} id={id} role="list">
        {rows.map(row)}
      </Unfolds>
    </View>
  );
}

interface RowProps {
  w: CommitmentPageWords;
  t: WaitWords;
  c: PartyCommitment;
  rule: boolean;
  me: string | null;
  links: RowLinks | undefined;
  today: string;
  said: string | null;
  /** What the reader can say about it: the page's one action, a plain one, or nothing. */
  ask: 'go' | 'plain' | null;
  onSay: (c: OwnCommitment) => void;
}

/** One commitment: its name, its day or how late theirs is, what comes before it, and what its owner said last. */
function Row({ w, t, c, rule, me, links, today, said, ask, onSay }: RowProps) {
  const { m, locale, c: colours } = useLook();
  const words = m.commitments;
  const own = c.relation === 'owes' ? c : null;
  const mine = own?.owners.find((o) => o.personId === me);
  const late = own?.overdue ? own.due : null;
  const items = (some: readonly LinkedRow[]) => joinList(locale, some.map((r) => linkItem(m, locale, r)));
  // Said only once they were asked to answer it (E168): of a delivery they weren't asked about the page says nothing.
  const delivered = c.delivered ? deliveredToYouText(locale, c.delivered, today) : null;
  const last = said ?? (mine?.expectedOn ? interpolate(w.expects, { date: w.longDay(mine.expectedOn) }) : mine?.confidence && mine.checkedOn ? interpolate(words.youSaid, { level: m.confidence[mine.confidence], date: w.day(mine.checkedOn) }) : null);
  const date = c.due ? partyDate(m, locale, { due: c.due, agreed: c.agreed, otherDue: c.otherDue }) : '';
  const facts = [late ? '' : date, own && !(mine && own.owners.length === 1) ? w.names(own.owners.map((o) => o.name)) : '', !own?.percentComplete || c.kept || delivered ? '' : w.percentDone(own.percentComplete)].filter(Boolean);
  const about = [
    delivered,
    last,
    // Their own work that can't start is told as waiting, and nothing is asked of them while the first piece is ours.
    own?.waitsToStart ? `${interpolate(w.waitsOnAlone, { what: waitsForPieces(locale, own) })}.${own.heldUpBy.length || !heldUp(own, today) ? '' : ` ${m.overview.guestNothingYet}`}` : null,
    !c.kept && !c.delivered && links?.after.length ? interpolate(words.linkWaitsOnYours, { items: items(links.after) }) : null,
    waitsOnItSentence(locale, { ...c, ...(c.relation === 'owes' ? { teamWaits: false } : null) } as PartyCommitment),
    mine?.note && !c.kept ? interpolate(words.yourNote, { note: mine.note }) : null,
  ].filter((line): line is string => line !== null);
  const says = last ? w.land.change : late ? t.side.give : w.party.how;
  const Press = ask === 'go' && !last ? Go : Second;
  return (
    <View role="listitem" style={{ paddingVertical: 16, borderTopWidth: rule ? 1 : 0, borderColor: colours.hair }}>
      <Words weight="600" record="whole" heading={3} tight>
        {c.name}
      </Words>
      <Words as="note" style={{ marginTop: 2 }}>
        {late || c.kept ? (
          <Words weight={late ? '600' : undefined} tone={late ? 'lateInk' : 'ink'}>
            {late ? w.lateBy(calendarDaysBetween(late, today)) : doneText(locale, c.doneOn, 'medium')}
          </Words>
        ) : null}
        {facts.map((part, i) => (
          <Words key={part} tone="mute">
            {i || late || c.kept ? ` · ${part}` : part}
          </Words>
        ))}
      </Words>
      {about.map((line) => (
        <Words key={line} as="note">
          {line}
        </Words>
      ))}
      {own && ask ? (
        <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
          <Press onPress={() => onSay(own)} landing={`say:${c.taskId}`} said={`${says}: ${c.name}`}>
            {says}
          </Press>
        </View>
      ) : null}
    </View>
  );
}
