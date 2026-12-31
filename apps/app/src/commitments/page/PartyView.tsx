import { calendarDaysBetween } from '@almodeer/domain';
import { deliveredToYouText, doneText, interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { View } from 'react-native';
import { Face, Stone } from '../../drawings';
import { Act, Acts, Go, Nothing, useLook, Workbench, Words } from '../../kit';
import { initialsOf } from '../../ui/initials';
import { joinList } from '../../plan/format';
import type { OwnCommitment, PartyCommitment, PartyData } from '../data';
import { heldUp, linkItem, linksBetween, mostUrgent, oweRows, partyDate, waitsForPieces, waitsOnItSentence, type LinkedRow, type RowLinks } from '../party';

export interface PartyViewProps {
  w: CommitmentPageWords;
  data: PartyData;
  /** Which company's page it is. */
  side: 'client' | 'vendor';
  /** What the reader has just said, by the piece's id: it stands in the button's place. */
  said: ReadonlyMap<string, string>;
  /** Asks how sure they are, or when a late one lands. */
  onSay: (c: OwnCommitment) => void;
  onExport: () => void;
  exporting: boolean;
  exportFailed: string | null;
  children?: React.ReactNode;
}

const RELATIONS = ['owes', 'owed'] as const;

/**
 * A client's or vendor's own page: what their side owes and what is owed to it. Who waits on it outside their side is the
 * project team, never a name; what it waits for from us is how many deliveries; and what we owe them is said with the day
 * that was promised, never as late.
 */
export function PartyView({ w, data, side, said, onSay, onExport, exporting, exportFailed, children }: PartyViewProps) {
  const { m } = useLook();
  const words = m.commitments;
  const { commitments, myPersonId, links, today } = data;
  const linked = linksBetween(commitments, links);
  const partyName = data.partyName ?? words.yourSide;
  // The page's one action is on what is the reader's own and needs them first.
  const askable = oweRows(commitments).filter((c) => !c.kept && !c.delivered && !heldUp(c, today) && c.owners.some((o) => o.personId === myPersonId));
  const first = mostUrgent(askable, myPersonId);
  return (
    <Workbench
      name={w.title}
      flow
      end={
        commitments.length ? (
          <Act small onPress={onExport} waiting={exporting}>
            {w.tools.export}
          </Act>
        ) : null
      }
    >
      {exportFailed ? (
        <View role="alert">
          <Words as="note" weight="600" tone="lateInk">
            {exportFailed}
          </Words>
        </View>
      ) : null}
      {commitments.length === 0 ? (
        <Nothing words={words.partyEmptyBody} />
      ) : (
        RELATIONS.map((relation) => {
          const rows = commitments.filter((c) => c.relation === relation);
          return (
            <View key={relation} style={{ marginTop: 28 }}>
              <Words as="name" heading={2} style={{ marginBottom: 4 }}>
                {words.partyGroups[relation]}
              </Words>
              {rows.length === 0 ? (
                <Words as="note" tone="mute">
                  {interpolate(words.partyNothing[relation], { party: partyName })}
                </Words>
              ) : (
                <View role="list" aria-label={words.partyGroups[relation]}>
                  {rows.map((c) => (
                    <PartyRow key={c.taskId} w={w} c={c} me={myPersonId} side={side} links={linked.get(c.taskId)} today={today} said={said.get(c.taskId) ?? null} ask={askable.some((a) => a.taskId === c.taskId) ? (c.taskId === first?.taskId ? 'go' : 'act') : null} onSay={onSay} />
                  ))}
                </View>
              )}
            </View>
          );
        })
      )}
      {children}
    </Workbench>
  );
}

interface PartyRowProps {
  w: CommitmentPageWords;
  c: PartyCommitment;
  me: string | null;
  side: 'client' | 'vendor';
  links: RowLinks | undefined;
  today: string;
  said: string | null;
  /** What the reader can say about it: the page's one action, a plain one, or nothing. */
  ask: 'go' | 'act' | null;
  onSay: (c: OwnCommitment) => void;
}

/** One commitment: how it stands, what comes before it from either side, who waits on it, and what its owner said last. */
function PartyRow({ w, c, me, side, links, today, said, ask, onSay }: PartyRowProps) {
  const { m, locale, layout, c: colours } = useLook();
  const words = m.commitments;
  const phone = layout === 'phone';
  /** Theirs, with who has it and what they said of it: nothing of the kind is sent of ours. */
  const own = c.relation === 'owes' ? c : null;
  const owner = own?.owners[0];
  const mine = own?.owners.find((o) => o.personId === me);
  const late = own?.overdue ? own.due : null;
  const items = (some: readonly LinkedRow[]) => joinList(locale, some.map((r) => linkItem(m, locale, r)));
  // Said only once they were asked to answer it (E168): of a delivery they weren't asked about the page says nothing.
  const delivered = c.delivered ? deliveredToYouText(locale, c.delivered, today) : null;
  const about = [
    // Their own work that can't start is told as waiting, and nothing is asked of them while the first piece is ours.
    own?.waitsToStart ? `${interpolate(w.waitsOnAlone, { what: waitsForPieces(locale, own) })}.${own.heldUpBy.length || !heldUp(own, today) ? '' : ` ${m.overview.guestNothingYet}`}` : null,
    !c.kept && !c.delivered && links?.after.length ? interpolate(words.linkWaitsOnYours, { items: items(links.after) }) : null,
    links?.next.length ? interpolate(late ? words.linkHoldsUp : words.linkWaitsForThis, { items: items(links.next) }) : null,
    waitsOnItSentence(locale, c),
  ].filter((line): line is string => line !== null);
  const last = said ?? (mine?.expectedOn ? interpolate(w.expects, { date: w.longDay(mine.expectedOn) }) : mine?.confidence && mine.checkedOn ? interpolate(words.youSaid, { level: m.confidence[mine.confidence], date: w.day(mine.checkedOn) }) : null);
  const name = last ? w.land.change : late ? w.say : w.party.how;
  const key = `say:${c.taskId}`;
  const date = c.due ? partyDate(m, locale, { due: c.due, agreed: c.agreed, otherDue: c.otherDue }) : '';
  const facts = [late ? date : '', own && !(mine && own.owners.length === 1) ? w.names(own.owners.map((o) => o.name)) : '', !own?.percentComplete || c.kept || delivered ? '' : w.percentDone(own.percentComplete)].filter(Boolean);
  const action =
    own && ask ? (
      <View style={{ alignItems: phone ? 'stretch' : 'flex-end', gap: 4 }}>
        {ask === 'go' && !last ? (
          <Go onPress={() => onSay(own)} wide={phone} landing={key}>
            {name}
          </Go>
        ) : (
          <Acts>
            <Act small onPress={() => onSay(own)} landing={key} said={`${name}: ${c.name}`}>
              {name}
            </Act>
          </Acts>
        )}
      </View>
    ) : null;
  return (
    <View role="listitem" style={{ flexDirection: phone ? 'column' : 'row', gap: phone ? 10 : 20, paddingVertical: 16, borderBottomWidth: 1, borderColor: colours.hair }}>
      <View style={{ flexDirection: 'row', gap: 12, flex: phone ? undefined : 1, minWidth: 0 }}>
        {own ? <Face size="small" side={!owner ? 'none' : owner.personId === me ? 'you' : side} {...(owner ? { initials: initialsOf(owner.name) } : null)} /> : (
          // A face is a person, and nobody of ours is named to them: what is owed stands as itself, done or not.
          <View style={{ width: marks.face.small, alignItems: 'center', paddingTop: 5 }}>
            <Stone state={c.kept ? 'done' : 'open'} />
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Words weight="600" record="whole" heading={3}>
            {c.name}
          </Words>
          <Words as="note">
            <Words weight={late ? '600' : undefined} tone={late ? 'lateInk' : 'ink'}>
              {c.kept ? doneText(locale, c.doneOn, 'medium') : late ? w.lateBy(calendarDaysBetween(late, today)) : date}
            </Words>
            <Words tone="mute">{facts.map((part, i) => (i || late || date ? ` · ${part}` : part)).join('')}</Words>
            {last ? (
              <>
                {' · '}
                <Words weight="600">{last}</Words>
              </>
            ) : null}
          </Words>
          {delivered ? (
            <Words as="note" weight="600">
              {delivered}
            </Words>
          ) : null}
          {about.map((line) => (
            <Words key={line} as="note">
              {line}
            </Words>
          ))}
          {mine?.note && !c.kept ? (
            <Words as="note" tone="mute" record="whole">
              {interpolate(words.yourNote, { note: mine.note })}
            </Words>
          ) : null}
        </View>
      </View>
      {action}
    </View>
  );
}
