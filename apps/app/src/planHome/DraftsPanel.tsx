/**
 * What waits for a manager in the registers (docs/spaces-and-registers.md section 8): each kind of draft with the way to where
 * it is confirmed and how much of Deputy's drafting was kept, then the changes proposed to what is confirmed already. A change
 * is never written into a record by itself: it is read here beside the record as it stands, and made or set aside by a person.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { formatNumber, keptDroppedText, pluralise, sourceLabel, type Messages } from '@almodeer/i18n';
import { Demo, Facts, Field, Go, Heading, Lines, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Second, useLook, useTell, Words } from '../kit';
import { httpStatus, useTRPC } from '../lib/trpc';
import { useEntry, useRefreshRegisters, type DraftKind, type Proposal, type VisibleDraftingState } from '../registers/data';
import { DRAFT_HREF, DRAFT_PLACES, type DraftPlace } from '../registers/registerHref';
import { entryChangeLines, rowChangeLines, type ChangeLine } from '../registers/words';
import { usePeople } from '../screens/hooks';
import { useShut } from '../state/goOn';
import { DeputyStone } from '../ui';

/** The count of Deputy's drafting each kind of draft is told with. Lessons and checks are only composed by Almodeer. */
const COUNTED: Partial<Record<DraftPlace, DraftKind>> = { risk: 'risk', assumption: 'assumption', issue: 'issue', dependency: 'dependency', benefit: 'benefit', stakeholder: 'stakeholder', letter: 'matrix', message: 'message' };

const kindsIn = ({ drafts }: VisibleDraftingState) => DRAFT_PLACES.map((kind) => ({ kind, n: drafts[kind] })).filter(({ n }) => n > 0);

/** What code kept of Deputy's drafts of that kind; nothing where Deputy drafts none. */
const keptOf = ({ counts }: VisibleDraftingState, kind: DraftPlace) => COUNTED[kind] && counts[COUNTED[kind]];

/** How many drafts wait to be confirmed, of every kind. */
export const waitingIn = (state: VisibleDraftingState): number => kindsIn(state).reduce((all, { n }) => all + n, 0);

const originOf = (m: Messages, origin: Proposal['origin']) => ({ deputy: m.registerPages.proposals.fromDeputy, code: m.registerPages.proposals.fromCode, plan: m.registerPages.proposals.fromPlan })[origin];

interface Props {
  open: boolean;
  state: VisibleDraftingState;
  proposals: readonly Proposal[];
  onClose: () => void;
}

export function DraftsPanel({ open, state, proposals, onClose }: Props) {
  const { m } = useLook();
  const [at, setAt] = useState<string | null>(null);
  const reading = proposals.find(({ id }) => id === at);
  const close = () => (setAt(null), onClose());
  const back = useShut(at, setAt);
  if (reading) return <One key={reading.id} open={open} proposal={reading} byHand={state.deputy.handWritten} onClose={close} onBack={back} />;
  // Said once for all that Deputy drafted here.
  const deputys = kindsIn(state).some(({ kind }) => keptOf(state, kind)) || proposals.some(({ origin }) => origin === 'deputy');
  const demo =
    state.deputy.handWritten && deputys ? (
      <Words as="note" tone="mute">
        {m.registerPages.drafts.byDeputy} <Demo />
      </Words>
    ) : undefined;
  return (
    <Panel open={open} onClose={close} title={m.drafting.waitingTitle} sub={demo} step="all">
      <All state={state} proposals={proposals} onOpen={setAt} />
    </Panel>
  );
}

function All({ state, proposals, onOpen }: Pick<Props, 'state' | 'proposals'> & { onOpen: (id: string) => void }) {
  const { locale, m } = useLook();
  const d = m.drafting;
  const p = m.registerPages.proposals;
  const rows = kindsIn(state);
  const { deputy } = state;
  // Deputy's mark stands before what it drafted, and the names keep one edge.
  const marks = rows.some(({ kind }) => keptOf(state, kind));
  return (
    <View testID="plan-drafts">
      {deputy.running || deputy.failed ? (
        <View style={{ marginBottom: 14 }}>
          <Words tone={deputy.running ? 'mute' : undefined}>{deputy.running ? d.drafting : d.failed}</Words>
        </View>
      ) : null}
      {rows.length ? (
        <Rows label={pluralise(locale, d.drafts, waitingIn(state))}>
          {rows.map(({ kind, n }) => {
            const of = keptOf(state, kind);
            return (
              <View key={kind} testID={COUNTED[kind] && `kept-dropped-${COUNTED[kind]}`}>
                <Row
                  mark={marks ? of ? <DeputyStone size={14} /> : <View style={{ width: 14 }} /> : undefined}
                  name={<Words weight="600">{d.kinds[kind]}</Words>}
                  note={of ? keptDroppedText(locale, of.kept, of.dropped) : undefined}
                  end={formatNumber(locale, n)}
                  caret
                  open={{ href: DRAFT_HREF[kind] }}
                />
              </View>
            );
          })}
        </Rows>
      ) : proposals.length ? null : (
        <Words tone="mute">{d.nothingWaiting}</Words>
      )}
      {proposals.length ? (
        <View style={{ marginTop: rows.length ? 28 : 0 }}>
          <Heading size="name">{p.title}</Heading>
          <Rows label={p.title}>
            {proposals.map((one) => (
              <Row
                key={one.id}
                name={one.subject}
                note={<Lines of={[originOf(m, one.origin), one.outOfDate ? p.outOfDate : one.reason && <Words key="reason" record={3}>{one.reason}</Words>]} />}
                caret
                open={{ onPress: () => onOpen(one.id) }}
              />
            ))}
          </Rows>
        </View>
      ) : null}
    </View>
  );
}

/** One change beside the record it is proposed to, and the two answers to it. */
function One({ open, proposal, byHand, onClose, onBack }: { open: boolean; proposal: Proposal; byHand: boolean; onClose: () => void; onBack: () => void }) {
  const { locale, m } = useLook();
  const p = m.registerPages.proposals;
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useRefreshRegisters();
  const [why, setWhy] = useState('');
  const [missing, setMissing] = useState(false);
  const [stale, setStale] = useState(proposal.outOfDate);
  const apply = useMutation(
    trpc.registers.applyProposal.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async ({ outcome }) => {
        await refresh();
        if (outcome !== 'applied') return setStale(true);
        tell(p.applied);
        onBack();
      },
    }),
  );
  const leave = useMutation(
    trpc.registers.setAsideProposal.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async () => {
        await refresh();
        tell(m.registerPages.drafts.setAsideDone);
        onBack();
      },
    }),
  );
  // A change can be to set the record itself aside, which needs a reason of the manager's own.
  const aside = proposal.action === 'set_aside';
  const make = () => {
    if (apply.isPending || leave.isPending) return;
    const reason = why.trim().slice(0, 500);
    if (aside && !reason) return setMissing(true);
    apply.mutate({ proposalId: proposal.id, reason: aside ? reason : null });
  };
  const failed = apply.error ?? leave.error;
  return (
    <Panel
      open={open}
      onClose={onClose}
      title={proposal.subject}
      named
      sub={<Words as="note" tone="mute">{originOf(m, proposal.origin)} {proposal.origin === 'deputy' && byHand ? <Demo /> : null}</Words>}
      back={{ words: m.drafting.waitingTitle, onPress: onBack }}
      step={proposal.id}
      foot={
        <>
          {failed ? <NotSaved error={failed} why={httpStatus(failed) === 409 ? m.registerPages.form.changedElsewhere : undefined} /> : null}
          {stale ? null : (
            <Go wide onPress={make} waiting={apply.isPending}>
              {aside ? p.toSetAside : p.apply}
            </Go>
          )}
          <Second wide onPress={() => !leave.isPending && !apply.isPending && leave.mutate({ proposalId: proposal.id })} waiting={leave.isPending}>
            {p.setAside}
          </Second>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        {proposal.reason ? <Words record="whole">{proposal.reason}</Words> : null}
        {stale ? <Words weight="600">{p.outOfDate}</Words> : null}
        {aside ? (
          stale ? null : (
            <View style={{ gap: 12 }}>
              <Words tone="mute">{m.registerPages.sheet.setAsideBody}</Words>
              <Field label={m.registerPages.sheet.reason} value={why} onChange={(to) => (setWhy(to), setMissing(false))} onSubmit={make} error={missing ? m.gapChecks.reasonRequired : null} />
            </View>
          )
        ) : (
          <Change proposal={proposal} />
        )}
        {proposal.ofReader ? <Words tone="mute">{p.ofReader}</Words> : null}
        {proposal.refs.map((ref) => (
          <Words key={`${ref.kind}${ref.id}`} as="note" tone="mute" record="whole">
            {sourceLabel(locale, ref)}
          </Words>
        ))}
      </View>
    </Panel>
  );
}

/** Read against the row as it is now: an entry whole, and any other in the columns the change is to. */
function Change({ proposal }: { proposal: Proposal }) {
  const { locale, m } = useLook();
  const entry = useEntry(proposal.subjectTable === 'register_entry' ? proposal.subjectId : null);
  const people = usePeople();
  const names = useMemo(() => new Map((people.data?.parties ?? []).flatMap((party) => [[party.id, party.name] as const, ...party.people.map((one) => [one.id, one.name] as const)])), [people.data]);
  // Until the names have come, whoever a change is to can't be said, and is not called nobody.
  const failed = [people, entry].find((one) => one.isError && !one.data);
  if (failed) return <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!people.data || (proposal.subjectTable === 'register_entry' && !entry.data)) return <Loading blocks={[{ kind: 'rows', count: 2 }]} />;
  return <Beside of={entry.data ? entryChangeLines({ m, locale }, entry.data.entry, proposal.changes ?? {}, names) : rowChangeLines({ m, locale }, proposal, names)} />;
}

/** Each part of the change, what it says now and what it would say. */
function Beside({ of }: { of: readonly ChangeLine[] }) {
  const { m } = useLook();
  const p = m.registerPages.proposals;
  return of.map(({ key, label, now, proposed }) => (
    <View key={key} style={{ gap: 8 }}>
      {label ? <Heading size="name">{label}</Heading> : null}
      {[
        [p.now, now],
        [p.proposed, proposed],
      ].map(([title, words]) => (
        <View key={title}>
          <Words as="note" tone="mute">
            {title}
          </Words>
          <Words record="whole" weight={title === p.proposed ? '600' : '400'}>
            {words}
          </Words>
        </View>
      ))}
    </View>
  ));
}
