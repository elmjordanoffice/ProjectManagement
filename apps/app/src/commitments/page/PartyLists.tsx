import { Fragment, useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { deliveredToYouText, doneText, interpolate, isolateName, type CommitmentPageWords, type WaitWords } from '@almodeer/i18n';
import { FootLinks, Go, PageHead, Second, Tile, TilePage, TileStack, Unfolds, useLook, Words } from '../../kit';
import { joinList } from '../../plan/format';
import type { OwnCommitment, PartyCommitment, PartyData } from '../data';
import { heldUp, linkItem, linksBetween, mostUrgent, oweRows, partyDate, waitsForPieces, waitsOnItSentence, type RowLinks } from '../party';
import { Opener } from './WaitParts';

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
  // What is late of theirs leads the page; while nothing is, the first press has the orange button where it stands.
  const lead = first?.overdue ? first.taskId : null;
  const row = (c: PartyCommitment, i: number, { led = false, top = false } = {}) => (
    <Row key={c.taskId} w={w} t={t} c={c} led={led} top={top} rule={i > 0} me={myPersonId} links={linked.get(c.taskId)} today={today} said={said.get(c.taskId) ?? null} ask={askable.some((a) => a.taskId === c.taskId) ? (led || (!lead && c.taskId === first?.taskId) ? 'go' : 'plain') : null} onSay={onSay} />
  );
  const list = (relation: (typeof RELATIONS)[number]) => {
    const rows = commitments.filter((c) => c.relation === relation);
    const open = rows.filter((c) => !c.kept);
    const led = open.find((c) => c.taskId === lead);
    const under = open.filter((c) => c !== led);
    const kept = rows.filter((c) => c.kept);
    const done = kept.length > 0 ? <Kept words={t.kept(kept.length)} bare={under.length === 0} rows={kept} row={(c) => row(c, 1)} /> : null;
    const lines = under.length > 0 ? <View role="list" aria-label={t.side[relation]}>{under.map((c, i) => row(c, i, { top: !!led && i === 0 }))}</View> : null;
    if (led)
      return (
        <TileStack key={relation} size="half">
          <Tile name={t.side[relation]} tone="lead">
            {row(led, 0, { led: true })}
          </Tile>
          {lines || done ? (
            <Tile>
              {lines}
              {done}
            </Tile>
          ) : null}
        </TileStack>
      );
    return (
      <Tile key={relation} name={t.side[relation]} tone={lines ? 'plain' : 'agreed'} size="half" fits>
        {lines ?? (
          <Words as="lead" weight="500" balance style={{ marginTop: 6 }}>
            {t.noneBetween[relation]}
          </Words>
        )}
        {done}
      </Tile>
    );
  };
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
        {RELATIONS.map(list)}
        <FootLinks ways={commitments.length > 0 ? [{ words: w.tools.export, onPress: onExport }] : []} note={commitments.length > 0 ? undefined : m.commitments.partyEmptyBody} />
      </TilePage>
      {children}
    </>
  );
}

/** What was done already, folded under what is open. */
function Kept({ words, bare, rows, row }: { words: string; /** Nothing stands over it. */ bare: boolean; rows: readonly PartyCommitment[]; row: (c: PartyCommitment) => ReactNode }) {
  const { c } = useLook();
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <View style={bare ? { marginTop: 12 } : { borderTopWidth: 1, borderColor: c.hair, paddingTop: 8 }}>
      <Opener words={words} id={id} open={open} onPress={() => setOpen(!open)} />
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
  /** On the dark tile, which has this one alone. */
  led: boolean;
  /** Nothing stands over it in its tile. */
  top: boolean;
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
function Row({ w, t, c, led, top, rule, me, links, today, said, ask, onSay }: RowProps) {
  const { m, locale, layout, c: colours } = useLook();
  const words = m.commitments;
  const own = c.relation === 'owes' ? c : null;
  const mine = own?.owners.find((o) => o.personId === me);
  const late = own?.overdue ? own.due : null;
  const wide = led && layout === 'phone';
  // Said only once they were asked to answer it (E168): of a delivery they weren't asked about the page says nothing.
  const delivered = c.delivered ? deliveredToYouText(locale, c.delivered, today) : null;
  const last = said ?? (mine?.expectedOn ? interpolate(w.expects, { date: w.longDay(mine.expectedOn) }) : mine?.confidence && mine.checkedOn ? interpolate(words.youSaid, { level: m.confidence[mine.confidence], date: w.day(mine.checkedOn) }) : null);
  const date = c.due ? partyDate(m, locale, { ...c, due: c.due }) : '';
  const whose = own && !(mine && own.owners.length === 1) ? w.names(own.owners.map((o) => o.name)) : '';
  const facts = [whose, !own?.percentComplete || c.kept || delivered ? '' : w.percentDone(own.percentComplete, whose !== '')].filter(Boolean);
  // Their own part that comes first stands on a line of its own. Where all of it waits for the project team itself, that is said once and not after each name.
  const before = c.kept || c.delivered ? [] : (links?.after ?? []);
  const aheadOfOurs = before.every((r) => r.waitsForTeam && !r.overdue && !r.deliveredOn);
  const ahead = before.length > 0 ? joinList(locale, before.map((r) => (aheadOfOurs ? isolateName(locale, r.name) : linkItem(m, locale, r)))) : null;
  // Its date first, then how late theirs is, as everywhere.
  const stands = [
    { words: c.kept ? doneText(locale, c.doneOn, 'medium') : '', tone: 'ink' as const },
    { words: date, tone: 'mute' as const },
    // Their pieces come without saying which is a milestone, and their Today says it of each as of a task.
    { words: late ? w.lateBy(calendarDaysBetween(late, today), false) : '', tone: 'lateInk' as const },
    ...facts.map((words) => ({ words, tone: 'mute' as const })),
  ].filter((part) => part.words);
  const about = [
    delivered,
    last,
    // Their own work that can't start is told as waiting, and nothing is asked of them while the first piece is ours.
    own?.waitsToStart ? `${interpolate(w.waitsOnAlone, { what: waitsForPieces(locale, own) })}.${own.heldUpBy.length || !heldUp(own, today) ? '' : ` ${m.overview.guestNothingYet}`}` : null,
    ahead ? t.yoursFirst(aheadOfOurs) : null,
    ahead,
    waitsOnItSentence(locale, { ...c, ...(c.relation === 'owes' ? { teamWaits: false } : null) } as PartyCommitment),
    mine?.note && !c.kept ? interpolate(words.yourNote, { note: mine.note }) : null,
  ].filter((line): line is string => line !== null);
  const says = last ? w.land.change : late ? t.side.give : w.party.how;
  const Press = ask === 'go' && !last ? Go : Second;
  return (
    <View role={led ? undefined : 'listitem'} style={led ? { marginTop: 10 } : { paddingTop: top ? 2 : 16, paddingBottom: 16, borderTopWidth: rule ? 1 : 0, borderColor: colours.hair }}>
      <Words as={led ? 'lead' : 'body'} weight={led ? '500' : '600'} record="whole" heading={3} tight={!led} balance={led}>
        {c.name}
      </Words>
      <Words as="note" tone="mute" style={{ marginTop: 2 }}>
        {stands.map((part, i) => (
          <Fragment key={part.words}>
            {i ? ' · ' : null}
            <Words tone={part.tone} weight={part.tone === 'lateInk' ? '600' : undefined}>
              {part.words}
            </Words>
          </Fragment>
        ))}
      </Words>
      {about.map((line) => (
        <Words key={line} as="note">
          {line}
        </Words>
      ))}
      {own && ask ? (
        <View style={{ marginTop: led ? 22 : 12, alignItems: wide ? undefined : 'flex-start' }}>
          <Press wide={wide} {...(led && !last ? { arrow: true } : null)} onPress={() => onSay(own)} landing={`say:${c.taskId}`} said={`${says}: ${c.name}`}>
            {says}
          </Press>
        </View>
      ) : null}
    </View>
  );
}
