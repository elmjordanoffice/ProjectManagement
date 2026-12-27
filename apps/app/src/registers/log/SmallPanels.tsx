import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { groupGaps, type RaidKind } from '@almodeer/domain';
import { commentMeta, commentReaders, formatDate, interpolate, isolateName, type RiskPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useDraft, useForm } from '../../drafts/useDraft';
import { Face } from '../../drawings';
import { Act, Acts, Field, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, useLanding, useLook, useTell, Words } from '../../kit';
import { faultOf, saveErrorText } from '../../lib/readErrorText';
import { toChoose } from '../../lib/toChoose';
import { httpStatus, useTRPCClient } from '../../lib/trpc';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { NOTHING_SAID, useComments, useRefreshStatus } from '../../status/data';
import { useDismissGaps, useGaps, useReopenGap, type Entry, type GapList, type OpenGap } from '../data';
import { gapLine, groupLine } from '../gapWords';
import { Failed } from './Part';
import { ownersOf, peopleOf } from './pick';
import type { EntryChanges, LogPage } from './useLog';
import { lacksWho } from './view';

interface Small {
  page: LogPage;
  w: RiskPageWords;
  onClose: () => void;
}

interface GiveProps extends Small {
  e: Entry;
  changes: EntryChanges;
  /** Opens it for that entry again, as it stands by then, from any page. */
  onAgain: (id: string) => void;
}

/** Names who answers for an entry, or who can check it. One press gives it to them. */
export function GivePanel({ e, ...rest }: Omit<GiveProps, 'e'> & { e: Entry | null }) {
  return e ? <Give key={e.id} e={e} {...rest} /> : null;
}

function Give({ e, page, w, changes, onClose, onAgain }: GiveProps) {
  const { locale, m } = useLook();
  const tell = useTell();
  const atPress = useGoOn();
  const checks = lacksWho(e) === 'verifier';
  const people = toChoose(checks ? peopleOf(page.parties) : ownersOf(page.parties));
  const { isPending, error } = changes.give.of(e.id);
  const give = (id: string, name: string) => {
    // One of this entry's is on its way. Another entry's holds nobody up, and what became of each is said.
    if (isPending) return;
    const goOn = atPress();
    void changes.give.mutateAsync(checks ? { of: e, fields: { whoCanConfirm: id } } : { of: e, entry: { ownerPersonId: id } }).then(
      () => {
        onClose();
        tell(interpolate(checks ? w.checkerGiven : w.ownerGiven, { name: w.person(name) }));
      },
      (why: unknown) => {
        const changed = httpStatus(why) === 409;
        const what = interpolate(checks ? w.checkerFailed : w.ownerFailed, { name: w.person(name), entry: isolateName(locale, e.title) });
        const refused = ['notFound', 'notAllowed'].includes(faultOf(why));
        // While the panel stands there it says so itself. What somebody else changed is looked at before it is written over.
        goOn(() => undefined, `${what} ${changed ? w.changedFirst : saveErrorText({ m }, why)}`, 'error', refused ? undefined : () => (changed ? onAgain(e.id) : give(id, name)));
      },
    );
  };
  return (
    <Panel open onClose={onClose} title={checks ? w.whoChecks : w.whoOwns} about={e.title}>
      <Rows label={checks ? w.whoChecks : w.whoOwns}>
        {people.map((p) => (
          <Row key={p.id} face={<Face size="small" initials={p.initials} side={p.side} />} name={p.name} plain open={{ onPress: () => give(p.id, p.name) }} />
        ))}
      </Rows>
      <Failed error={error} w={w} />
    </Panel>
  );
}

/** Sets an entry aside: it leaves every list, and why stays in the project's history. */
export function AsidePanel({ e, ...rest }: Omit<AsideProps, 'e'> & { e: AsideProps['e'] | null }) {
  return e ? <Aside key={e.id} e={e} {...rest} /> : null;
}

interface AsideProps extends Omit<Small, 'page'> {
  e: Pick<Entry, 'id' | 'version' | 'title'>;
  changes: EntryChanges;
  onDone: (id: string) => void;
}

function Aside({ e, w, changes, onClose, onDone }: AsideProps) {
  const reason = useDraft('entryAside', e.id, '');
  const why = reason.written;
  const tell = useTell();
  const { aside } = changes;
  const { isPending, error } = aside.of(e.id);
  const press = () => {
    if (isPending) return;
    void aside
      .mutateAsync(
        { of: e, reason: why.trim() || null },
        {
          onSuccess: () => {
            onClose();
            tell(w.asideDone);
            onDone(e.id);
          },
        },
      )
      .then(reason.letGo, () => undefined);
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.asidePanel.title}
      about={e.title}
      foot={
        <View style={{ gap: 10 }}>
          <Failed error={error} w={w} />
          <Go wide onPress={press} waiting={isPending}>
            {w.asidePanel.save}
          </Go>
        </View>
      }
    >
      <Words tone="mute">{w.asidePanel.body}</Words>
      <View style={{ marginTop: 20, gap: 12 }}>
        <Brought of={reason} />
        <Field kind="lines" label={w.asidePanel.reason} value={why} onChange={reason.write} />
      </View>
    </Panel>
  );
}

const MOST = 2000;

/** What the people who read an entry have said about it. The panel says exactly who they are. */
export function CommentsPanel({ e, w, onClose }: { e: Entry | null; w: RiskPageWords; onClose: () => void }) {
  const { project } = useSession();
  return e && project ? <Thread key={e.id} name={e.title} of={{ projectId: project.id, subjectType: 'register_entry', subjectId: e.id }} w={w} onClose={onClose} /> : null;
}

function Thread({ of, name, w, onClose }: { name: string; w: RiskPageWords; of: { projectId: string; subjectType: 'register_entry'; subjectId: string }; onClose: () => void }) {
  const { m, locale } = useLook();
  const c = m.sponsor.comments;
  const thread = useComments(of);
  const client = useTRPCClient();
  const refresh = useRefreshStatus();
  const tell = useTell();
  const form = useForm('thread', of.subjectId, NOTHING_SAID);
  const { body } = form.written;
  const box = `comment ${of.subjectId}`;
  const land = useLanding();
  /** The box is under everything that was said, so whoever answers one of them is taken to it. */
  const answer = (to: string | null) => {
    form.set({ to });
    land(box);
  };
  const add = useMutation({
    meta: { saysWhy: true },
    mutationFn: () => client.comments.add.mutate({ ...of, replyTo: to?.id ?? null, body: body.trim().slice(0, MOST) }).then(form.letGo),
    onSuccess: async () => {
      await refresh();
      tell(w.commented);
    },
  });
  const said = thread.data?.comments ?? [];
  const byId = new Map(said.map((x) => [x.id, x]));
  const over = byId.get(form.written.to ?? '');
  const to = over ? { id: over.id, name: over.authorName } : null;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={c.heading}
      about={name}
      foot={
        thread.data?.canWrite ? (
          <View style={{ gap: 10 }}>
            {add.error ? <NotSaved error={add.error} /> : null}
            <Go wide onPress={() => add.mutate()} waiting={add.isPending} notYet={body.trim() ? null : to ? c.replyFirst : c.first} missing={() => land(box)}>
              {to ? c.reply : c.add}
            </Go>
          </View>
        ) : undefined
      }
    >
      {thread.isError && !thread.data ? <NotLoaded error={thread.error} onRetry={() => void thread.refetch()} /> : null}
      {thread.isPending ? <Loading blocks={[{ kind: 'rows', count: 3 }]} /> : null}
      {thread.data && !said.length ? <Words tone="mute">{c.none}</Words> : null}
      {said.length ? (
        <Rows label={c.heading}>
          {said.map((x) => {
            const over = x.replyTo ? byId.get(x.replyTo) : undefined;
            return (
              <View key={x.id} role="listitem" style={{ paddingVertical: 14, paddingStart: over ? 20 : 0 }}>
                {over ? (
                  <Words as="note" tone="mute">
                    {interpolate(c.replyingTo, { name: over.authorName })}
                  </Words>
                ) : null}
                <Words record="whole">{x.body}</Words>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
                  <Words as="note" tone="mute">
                    {commentMeta(locale, x)}
                  </Words>
                  {!x.mine && thread.data?.canWrite ? (
                    <Act small said={interpolate(c.replyLabel, { name: x.authorName })} onPress={() => answer(x.id)}>
                      {c.reply}
                    </Act>
                  ) : null}
                </View>
              </View>
            );
          })}
        </Rows>
      ) : null}
      {thread.data?.canWrite ? (
        <View style={{ marginTop: 20, gap: 8 }}>
          <Brought of={form} sends />
          <Field landing={box} kind="lines" label={to ? interpolate(c.replyLabel, { name: to.name }) : c.label} help={commentReaders(locale, { kind: 'risk' })} value={body} onChange={(words) => form.set({ body: words })} />
          {to ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Act small onPress={() => answer(null)}>
                {c.cancelReply}
              </Act>
            </View>
          ) : null}
        </View>
      ) : null}
    </Panel>
  );
}

const RAID_REGISTERS: readonly string[] = ['risks', 'issues', 'assumptions', 'dependencies'];
export const gapsIn = (list: GapList | undefined, id: string | null): OpenGap[] => (list?.open ?? []).filter((g) => g.target.kind === 'entry' && RAID_REGISTERS.includes(g.register) && (!id || g.target.id === id));

/**
 * What the log lacks, or what one entry does: each gap in words, the way to it, and "Not needed here" with a reason. A
 * date that has passed is put right on the entry and never said away. What was said to be not needed can be checked again.
 */
export function GapsPanel({ open, id, w, onClose, onOpen }: { open: boolean; /** One entry's, or null for all. */ id: string | null; w: RiskPageWords; onClose: () => void; onOpen: (id: string, kind: RaidKind) => void }) {
  const list = useGaps();
  return (
    <Panel open={open} onClose={onClose} title={id ? w.gaps.title : w.gaps.allTitle}>
      {list.isError && !list.data ? <NotLoaded error={list.error} onRetry={() => void list.refetch()} /> : null}
      {list.data ? <Gaps list={list.data} id={id} w={w} onOpen={(at, kind) => (onClose(), onOpen(at, kind))} /> : list.isPending ? <Loading blocks={[{ kind: 'rows', count: 3 }]} /> : null}
    </Panel>
  );
}

function Gaps({ list, id, w, onOpen }: { list: GapList; id: string | null; w: RiskPageWords; onOpen: (id: string, kind: RaidKind) => void }) {
  const { m, locale } = useLook();
  const { project } = useSession();
  const tell = useTell();
  const [failed, setFailed] = useState(false);
  const money = { currency: list.currency, minorDigits: list.minorDigits };
  const [asking, setAsking] = useState<string | null>(null);
  const [why, setWhy] = useState('');
  const [missing, setMissing] = useState(false);
  const dismiss = useDismissGaps(
    () => {
      setAsking(null);
      setWhy('');
      tell(w.gaps.done);
    },
    () => setFailed(true),
  );
  const reopen = useReopenGap(
    () => undefined,
    () => setFailed(true),
  );
  const open = gapsIn(list, id);
  // A date that has passed comes first, then the same finding of several entries as one.
  const groups = groupGaps([...open.filter((g) => !g.dismissible), ...open.filter((g) => g.dismissible)]);
  const gone = list.dismissed.filter((g) => RAID_REGISTERS.includes(g.register) && (!id || (g.target.kind === 'entry' && g.target.id === id)));
  const keep = (items: readonly OpenGap[]) => {
    const reason = why.trim().slice(0, 500);
    if (!reason) return setMissing(true);
    if (!project || dismiss.isPending) return;
    setFailed(false);
    dismiss.mutate({ projectId: project.id, reason, items: items.filter((g) => g.dismissible).map((g) => ({ check: g.check as Exclude<OpenGap['check'], 'risk_review_due' | 'issue_review_due' | 'dependency_overdue'>, key: g.key })) });
  };
  return (
    <View>
      {groups.length ? (
        <Rows label={w.gaps.title}>
          {groups.map((g) => {
            const key = g.items[0]!.key;
            const one = g.items.length === 1 ? g.items[0]! : null;
            const mayGo = g.items.some((x) => x.dismissible);
            return (
              <View key={key} role="listitem" style={{ paddingVertical: 14 }}>
                <Words weight="500">{groupLine(m, locale, g, money)}</Words>
                {one?.earlier ? (
                  <Words as="note" tone="mute">
                    {interpolate(m.gapChecks.earlier, { name: one.earlier.by, date: formatDate(locale, one.earlier.on), reason: one.earlier.reason })}
                  </Words>
                ) : null}
                {one ? null : (
                  <View style={{ marginTop: 4 }}>
                    {g.items.map((x) => (
                      <View key={x.key} style={{ alignItems: 'flex-start' }}>
                        <Act small onPress={() => x.target.kind === 'entry' && onOpen(x.target.id, x.target.entryKind as RaidKind)}>
                          {gapLine(m, locale, x, money)}
                        </Act>
                      </View>
                    ))}
                  </View>
                )}
                <Acts>
                  {one && !id ? (
                    <Act small onPress={() => one.target.kind === 'entry' && onOpen(one.target.id, one.target.entryKind as RaidKind)}>
                      {w.gaps.open}
                    </Act>
                  ) : null}
                  {mayGo && asking !== key ? (
                    <Act small onPress={() => (setAsking(key), setMissing(false), setWhy(''))}>
                      {one ? w.gaps.not : w.gaps.some}
                    </Act>
                  ) : null}
                </Acts>
                {asking === key ? (
                  <View style={{ marginTop: 10, gap: 12 }}>
                    <Field focused label={w.gaps.why} value={why} onChange={(v) => (setWhy(v), setMissing(false))} onSubmit={() => keep(g.items)} error={missing ? m.gapChecks.reasonRequired : null} />
                    <Go wide onPress={() => keep(g.items)} waiting={dismiss.isPending}>
                      {w.gaps.keep}
                    </Go>
                  </View>
                ) : null}
              </View>
            );
          })}
        </Rows>
      ) : (
        <Words tone="mute">{w.gaps.none}</Words>
      )}
      {failed ? <NotSaved /> : null}
      {gone.length ? (
        <View style={{ marginTop: 28 }}>
          <Words as="note" weight="600" heading={3}>
            {w.gaps.dismissed}
          </Words>
          <Rows label={w.gaps.dismissed}>
            {gone.map((g) => (
              <View key={g.key} role="listitem" style={{ paddingVertical: 14, alignItems: 'flex-start' }}>
                <Words>{gapLine(m, locale, g, money)}</Words>
                <Words as="note" tone="mute" record="whole">
                  {g.answer.reason}
                </Words>
                <Words as="note" tone="mute">
                  {interpolate(w.gaps.by, { name: w.person(g.answer.by), date: formatDate(locale, g.answer.on) })}
                </Words>
                <Act small onPress={() => project && !reopen.isPending && (setFailed(false), reopen.mutate({ projectId: project.id, check: g.check as Parameters<typeof reopen.mutate>[0]['check'], key: g.key }))}>
                  {w.gaps.again}
                </Act>
              </View>
            ))}
          </Rows>
        </View>
      ) : null}
    </View>
  );
}
