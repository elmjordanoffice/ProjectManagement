import { deliveredToYouText, doneText, interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { View } from 'react-native';
import { Face } from '../../drawings';
import { Act, Acts, Go, Nothing, useLook, Workbench, Words, type Person } from '../../kit';
import { initialsOf } from '../../ui/initials';
import { joinList } from '../../plan/format';
import type { PartyCommitment, PartyData } from '../data';
import { daysBetween, heldUp, linkItem, linksBetween, mostUrgent, partyDate, waitingSentence, waitsOnBesides, waitsOnItSentence, type LinkedRow, type RowLinks } from '../party';

export interface PartyViewProps {
  w: CommitmentPageWords;
  data: PartyData;
  /** Which company's page it is. */
  side: 'client' | 'vendor';
  /** What the reader has just said, by the piece's id: it stands in the button's place. */
  said: ReadonlyMap<string, string>;
  /** Asks how sure they are, or when a late one lands. */
  onSay: (c: PartyCommitment) => void;
  onExport: () => void;
  exporting: boolean;
  exportFailed: string | null;
  children?: React.ReactNode;
}

const RELATIONS = ['owes', 'owed', 'waits_on'] as const;

/** A client's or vendor's own page: what their side owes, what is owed to it and what its people wait on. Who waits on it outside their side is the project team, never a name. */
export function PartyView({ w, data, side, said, onSay, onExport, exporting, exportFailed, children }: PartyViewProps) {
  const { m } = useLook();
  const words = m.commitments;
  const { commitments, myPersonId, links, today } = data;
  const linked = linksBetween(commitments, links);
  const partyName = data.partyName ?? words.yourSide;
  // The page's one action is on what is the reader's own and needs them first.
  const askable = commitments.filter((c) => c.relation === 'owes' && !c.kept && !c.delivered && !heldUp(c, today) && c.owners.some((o) => o.personId === myPersonId));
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
                    <PartyRow key={c.taskId} w={w} c={c} face={c.owners[0] ? { initials: initialsOf(c.owners[0].name), side: c.owners[0].personId === myPersonId ? 'you' : c.owners[0].partyName === data.partyName ? side : 'us' } : null} rows={commitments} me={myPersonId} links={linked.get(c.taskId)} today={today} said={said.get(c.taskId) ?? null} ask={askable.includes(c) ? (c === first ? 'go' : 'act') : null} onSay={() => onSay(c)} />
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
  /** Its owner's. */
  face: { initials: string; side: Person['side'] } | null;
  /** Every row of the page, by which their own side's earlier work is told from the project team's. */
  rows: readonly PartyCommitment[];
  me: string | null;
  links: RowLinks | undefined;
  today: string;
  said: string | null;
  /** What the reader can say about it: the page's one action, a plain one, or nothing. */
  ask: 'go' | 'act' | null;
  onSay: () => void;
}

/** One commitment: how it stands, what it waits for from either side, who waits on it, and what its owner said last. */
function PartyRow({ w, c, face, rows, me, links, today, said, ask, onSay }: PartyRowProps) {
  const { m, locale, layout, c: colours } = useLook();
  const words = m.commitments;
  const phone = layout === 'phone';
  const mine = c.owners.find((o) => o.personId === me);
  // Their own side's work that earlier work holds up is told as waiting, with nothing asked of them.
  const waits = c.relation === 'owes' && heldUp(c, today);
  const items = (some: readonly LinkedRow[]) => joinList(locale, some.map((r) => linkItem(m, locale, r)));
  const before = links ? waitsOnBesides(c, links, today) : [];
  // Said only once they were asked to answer it (E168): of a delivery they weren't asked about the page says nothing.
  const delivered = c.delivered ? deliveredToYouText(locale, c.delivered, today) : null;
  const about = [
    waits ? waitingSentence(m, locale, c, rows) : null,
    before.some((r) => !r.yours) ? interpolate(words.linkWaitsOn, { items: items(before.filter((r) => !r.yours)) }) : null,
    before.some((r) => r.yours) ? interpolate(words.linkWaitsOnYours, { items: items(before.filter((r) => r.yours)) }) : null,
    links?.holdsUp.length ? interpolate(words.linkHoldsUp, { items: items(links.holdsUp) }) : null,
    waitsOnItSentence(locale, c),
  ].filter((line): line is string => line !== null);
  const last = said ?? (mine?.expectedOn ? interpolate(w.expects, { date: w.longDay(mine.expectedOn) }) : mine?.confidence && mine.checkedOn ? interpolate(words.youSaid, { level: m.confidence[mine.confidence], date: w.day(mine.checkedOn) }) : null);
  const name = last ? w.land.change : c.overdue ? w.say : w.party.how;
  const key = `say:${c.taskId}`;
  const action =
    ask && (
      <View style={{ alignItems: phone ? 'stretch' : 'flex-end', gap: 4 }}>
        {ask === 'go' && !last ? (
          <Go onPress={onSay} wide={phone} landing={key}>
            {name}
          </Go>
        ) : (
          <Acts>
            <Act small onPress={onSay} landing={key} said={`${name}: ${c.name}`}>
              {name}
            </Act>
          </Acts>
        )}
      </View>
    );
  return (
    <View role="listitem" style={{ flexDirection: phone ? 'column' : 'row', gap: phone ? 10 : 20, paddingVertical: 16, borderBottomWidth: 1, borderColor: colours.hair }}>
      <View style={{ flexDirection: 'row', gap: 12, flex: phone ? undefined : 1, minWidth: 0 }}>
        <Face size="small" side={face?.side ?? 'none'} {...(face ? { initials: face.initials } : null)} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Words weight="600" record="whole" heading={3}>
            {c.name}
          </Words>
          <Words as="note">
            <Words weight={c.overdue ? '600' : undefined} tone={c.overdue ? 'lateInk' : 'ink'}>
              {c.kept ? doneText(locale, c.doneOn, 'medium') : c.overdue && c.due ? w.lateBy(daysBetween(c.due, today)) : c.due ? partyDate(m, locale, { due: c.due, agreed: c.agreed, otherDue: c.otherDue }) : ''}
            </Words>
            <Words tone="mute">{[c.overdue && c.due ? partyDate(m, locale, { due: c.due, agreed: c.agreed, otherDue: c.otherDue }) : '', w.names(c.owners.map((o) => o.name)), c.kept || delivered ? '' : w.percentDone(c.percentComplete)].filter(Boolean).map((part, i) => (i || c.overdue || c.due ? ` · ${part}` : part)).join('')}</Words>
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
          {last ? (
            <Words as="note" weight="600">
              {last}
            </Words>
          ) : null}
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
