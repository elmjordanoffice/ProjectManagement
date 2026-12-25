/**
 * What the team channel holds of a record, on the record's own page (docs/conversation.md sections 5.3 and 6.4): the message
 * it came from, the words it was made from for whoever keeps them, and the latest messages that name it. It is one part on the
 * page of a task, a decision, an entry and a document, each in its own frame. Only whoever reads both the channel and the record
 * is told that there is anything: nobody else's page asks.
 */
import { Fragment, useId, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { MESSAGE_RECORDS, readsTeamChannel, RECORD_TABLES, type MessageRecord, type RecordTable } from '@almodeer/domain';
import { saidOfWords, type SaidOfWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Done, NotLoaded, NotSaved, Panel, Rows, Second, Target, Unfolds, useLanding, useLook, Words, type MenuWay } from '../kit';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useProject } from '../screens/hooks';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { lineOf } from './record';
import { Bar, Quoted } from './Saying';

export interface RecordOf {
  type: RecordTable | MessageRecord;
  id: string;
}

type Came = NonNullable<AppRouterOutputs['conversationRecords']['fromChannel']['from']>;
type Naming = AppRouterOutputs['conversation']['mentionedOn']['messages'];

export interface SaidOfRecord {
  w: SaidOfWords;
  projectId: string;
  /** The messages it came from, in the order they were written. */
  from: readonly { id: string; on: string }[];
  /** The words it was made from. */
  came: Came | null;
  /** The latest messages that name it, the newest first, without those it came from. */
  naming: Naming;
  /** What is seen of it while it is folded. */
  note: string;
  failed: { error: unknown; retry: () => void } | null;
}

const isIn = <T extends string>(list: readonly T[], type: string): type is T => (list as readonly string[]).includes(type);
/** The conversation says "not found" of a record that is not for this reader, and of itself. */
const unread = (read: { isError: boolean; error: unknown; data: unknown }) => read.isError && !read.data && errorCode(read.error) !== 'notFound';

/** What was said of a record; null where nothing was, and for whoever doesn't read the channel. `sentIn`: the message a file was kept from, which the file itself knows. */
export function useSaidOf({ type, id }: RecordOf, sentIn: { messageId: string; on: string } | null = null): SaidOfRecord | null {
  const { locale } = useLook();
  const trpc = useTRPC();
  const { org, project, projectRole } = useSession();
  const today = useProject().data?.today;
  const projectId = project && readsTeamChannel({ orgRole: org.role, projectRole }) ? project.id : null;
  const made = useQuery(trpc.conversationRecords.fromChannel.queryOptions(projectId && isIn(RECORD_TABLES, type) ? { projectId, type, recordId: id } : skipToken));
  const named = useQuery(trpc.conversation.mentionedOn.queryOptions(projectId && isIn(MESSAGE_RECORDS, type) ? { projectId, record: { type, id } } : skipToken));
  const w = useMemo(() => (today ? saidOfWords(locale, today) : null), [locale, today]);
  if (!w || !projectId) return null;
  const came = made.data?.from ?? null;
  const from = [...(sentIn ? [{ id: sentIn.messageId, on: sentIn.on }] : []), ...(came?.messages ?? [])];
  const naming = (named.data?.messages ?? []).filter((one) => !from.some((m) => m.id === one.id));
  const [latest] = naming;
  const last = from.at(-1);
  const lost = [made, named].filter(unread);
  if (!last && !latest && !lost.length) return null;
  return {
    w,
    projectId,
    from,
    came,
    naming,
    note: last ? w.fromShort(last.on) : latest ? w.by(whoSaid(latest), latest.onDay) : w.unread,
    failed: lost.length ? { error: lost[0]!.error, retry: () => lost.forEach((read) => void read.refetch()) } : null,
  };
}

const whoSaid = (one: Naming[number]) => (one.said ? one.saidBy : one.author);

/** Goes to a message in the project's conversation, whichever project is open meanwhile. */
function useWayTo(projectId: string, before?: () => void) {
  const { setProject } = useSession();
  return (messageId: string) => ({
    href: `/run/conversation?message=${messageId}`,
    before: () => {
      setProject(projectId, { stay: true });
      before?.();
    },
  });
}

/** All of it, under whatever its page calls it by. `before` is done first on the way to a message: a panel closes. */
export function SaidOf({ of, before }: { of: SaidOfRecord; before?: () => void }) {
  const { w, from, came, naming, failed } = of;
  const { locale } = useLook();
  const to = useWayTo(of.projectId, before);
  // Two messages of one day are one line: the later of them says the thing, the other what it answers.
  const days = [...new Map(from.map((m) => [m.on, m.id])).entries()];
  const [trpc, client, cache] = [useTRPC(), useTRPCClient(), useQueryClient()];
  /** Those whose words were taken off while the page was open: it says so in their place. */
  const [taken, setTaken] = useState<ReadonlySet<string>>(new Set());
  const kept = came?.kept.filter((k) => k.quotes.length || taken.has(k.proposalId)) ?? [];
  const takeOff = async (proposalId: string) => {
    await client.conversationRecords.dropQuotes.mutate({ projectId: of.projectId, proposalId });
    setTaken((had) => new Set([...had, proposalId]));
    await cache.invalidateQueries(trpc.conversationRecords.pathFilter());
  };
  return (
    <View style={{ gap: 20, maxWidth: 640, alignSelf: 'stretch' }}>
      {days.length ? (
        <View style={{ gap: 12 }}>
          <Acts>
            {days.map(([on, id]) => (
              <Act key={id} small {...to(id)}>
                {w.from(on)}
              </Act>
            ))}
          </Acts>
          {kept.map((k) =>
            taken.has(k.proposalId) ? <Done key={k.proposalId} words={w.taken} landing={k.proposalId} /> : <Kept key={k.proposalId} w={w} of={k} onTakeOff={came?.mayDropQuotes ? () => takeOff(k.proposalId) : null} />,
          )}
        </View>
      ) : null}
      {naming.length ? (
        <View style={{ gap: 4 }}>
          {days.length ? <Over>{w.names}</Over> : null}
          <Rows label={w.names}>
            {naming.map((one) => {
              const words = lineOf(locale, one, w.closed);
              return (
                <Target key={one.id} to={to(one.id)} style={{ alignSelf: 'stretch', paddingVertical: 10 }}>
                  {({ hovered }) => (
                    <Bar by={w.by(whoSaid(one), one.onDay)} words={words} hovered={hovered}>
                      <Words as="note" record={3} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                        {words}
                      </Words>
                    </Bar>
                  )}
                </Target>
              );
            })}
          </Rows>
        </View>
      ) : null}
      {failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : null}
    </View>
  );
}

const Over = ({ children }: { children: ReactNode }) => (
  <Words as="note" weight="600" balance={false}>
    {children}
  </Words>
);

/** The words it was made from, as they stood: what the message says since, or that it is gone, changes nothing in them. */
function Kept({ w, of, onTakeOff }: { w: SaidOfWords; of: Came['kept'][number]; /** Takes them off the record, for whoever may. */ onTakeOff: (() => Promise<void>) | null }) {
  const id = useId();
  const land = useLanding();
  const [asks, setAsks] = useState(false);
  const { busy, error, save } = useSaving();
  return (
    <View>
      {of.made ? <Over>{w.words}</Over> : null}
      {of.quotes.map((q) => (
        <Fragment key={`${q.messageId} ${q.words}`}>
          {q.asked || q.reason ? (
            <Words as="small" tone="mute" style={{ marginTop: 8 }}>
              {q.asked ? w.asked : w.reason}
            </Words>
          ) : null}
          <Quoted by={w.by(q.by?.name ?? null, q.on)} words={q.words} people={q.people} records={q.records} />
        </Fragment>
      ))}
      <Words as="small" tone="mute" style={{ marginTop: 10 }}>
        {of.made ? w.wordsHelp : w.linkedOnly}
      </Words>
      {onTakeOff ? (
        <>
          <Act small onPress={() => setAsks(!asks)} opens={{ id, open: asks }} landing={of.proposalId}>
            {w.takeOff}
          </Act>
          <Unfolds open={asks} id={id}>
            <View style={{ gap: 4, paddingTop: 8 }}>
              <Over>{w.takeOffQuestion}</Over>
              <Words as="note" tone="mute">
                {w.takeOffBody}
              </Words>
              {error ? <NotSaved error={error} /> : null}
              <View style={{ marginTop: 8 }}>
                <Acts>
                  <Second onPress={() => save(() => onTakeOff().then(() => land(of.proposalId)))} waiting={busy}>
                    {w.takeThem}
                  </Second>
                  <Act small onPress={() => (setAsks(false), land(of.proposalId))}>
                    {w.keepThem}
                  </Act>
                </Acts>
              </View>
            </View>
          </Unfolds>
        </>
      ) : null}
    </View>
  );
}

/** For a page that is a sheet of paper and shows nothing beside it: a way in its menu, and what it opens. */
export function useSaidPanel(record: RecordOf): { ways: MenuWay[]; panel: ReactNode } {
  const said = useSaidOf(record);
  const [open, setOpen] = useState<true | null>(null);
  const shut = useShut(open, setOpen);
  return {
    ways: said ? [{ words: said.w.title, onPress: () => setOpen(true) }] : [],
    panel:
      said && open ? (
        <Panel open onClose={shut} title={said.w.title}>
          <SaidOf of={said} />
        </Panel>
      ) : null,
  };
}
