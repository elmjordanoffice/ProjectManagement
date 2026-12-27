/**
 * "Add the contract's milestones" on the Schedule (docs/delivery-and-agile.md section 4.6), for the managers, once a
 * milestone of the contract with a date is confirmed and not yet on the Schedule. The panel lists each milestone with its
 * date and clause; one that the contract dates by a rule is listed apart, to be added once its rule gives a date. Adding
 * is one change, and its undo takes them all back out. Nothing comes from a fact not confirmed.
 *
 * Where go-live is then on a Schedule none of whose work leads to it, the panel offers the last of that work to come before
 * it, in one press, or any other. It is never linked by itself.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate, interpolate, pluralise, unlinkedDates, unlinkedWords, waitForText, type ScheduleWords } from '@almodeer/i18n';
import { Diamond } from '../drawings/marks';
import { Act, Go, NotSaved, Panel, Row, Rows, Second } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { usePlanActions } from './actions';
import { usePlan } from './data';
import { lastWork } from './lastWork';
import { useSaid } from './said';
import { useTaskSheet } from './TaskSheet';

function useContractMilestones() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  return useQuery(trpc.newProject.contractMilestones.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages })).data;
}

type Offered = NonNullable<ReturnType<typeof useContractMilestones>>;

function AddPanel({ data, onClose }: { data: Offered; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = m.projects.milestones;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const say = useSaid();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const plan = usePlan().data;
  const actions = usePlanActions();
  const sheet = useTaskSheet();
  const [added, setAdded] = useState(false);
  const toAdd = data.offered.filter((x) => !x.added);
  const refresh = () => Promise.all([qc.invalidateQueries(trpc.plan.pathFilter()), qc.invalidateQueries(trpc.newProject.contractMilestones.queryFilter())]);
  const why = (e: unknown) => (errorCode(e) === 'changedElsewhere' ? m.projects.settings.changedElsewhere : saveErrorText({ m }, e));
  const undo = useMutation({
    mutationFn: (tasks: { taskId: string; version: number }[]) => client.transfer.undoImport.mutate({ projectId, tasks }),
    onSuccess: async () => {
      await refresh();
      say.success(w.undone);
    },
    onError: async (e) => {
      await refresh();
      say.error(why(e));
    },
  });
  const add = useMutation({
    mutationFn: () => client.newProject.addContractMilestones.mutate({ projectId, factIds: toAdd.map((x) => x.factId) }),
    meta: { saysWhy: true },
    onSuccess: async (r) => {
      await refresh();
      const now = qc.getQueryData(trpc.plan.get.queryKey({ projectId }));
      if (now && lastWork(now)) setAdded(true);
      else onClose();
      say.success(pluralise(locale, w.added, r.tasks.length), { label: w.undo, run: () => undo.mutate(r.tasks) });
    },
    onError: () => void refresh(),
  });
  const link = useMutation({
    mutationFn: (ends: { predecessorId: string; successorId: string }) => actions.addLink(ends),
    onSuccess: (made) => made && onClose(),
  });
  const last = added && plan ? lastWork(plan) : null;
  // The milestones were taken back out meanwhile, or somebody else linked go-live.
  const settled = added && !last;
  useEffect(() => {
    if (settled) onClose();
  }, [settled, onClose]);
  if (settled) return null;
  const keyDate = plan?.keyDate;
  if (last && keyDate) {
    const u = unlinkedWords(locale);
    return (
      <Panel
        open
        onClose={onClose}
        title={u.title}
        foot={
          <View style={{ gap: 10 }}>
            <Go wide waiting={link.isPending} onPress={() => link.mutate({ predecessorId: last.id, successorId: keyDate.taskId })}>
              {waitForText(locale, last.name)}
            </Go>
            <Second
              wide
              onPress={() => {
                onClose();
                sheet.open(keyDate.taskId, undefined, 'order');
              }}
            >
              {u.act}
            </Second>
          </View>
        }
      >
        <View style={{ gap: 14 }} testID="contract-milestones">
          <Words>{unlinkedDates(locale, { contract: { date: keyDate.deadline, source: keyDate.source }, unlinked: keyDate.unlinked })}</Words>
          <Words>{u.until}</Words>
        </View>
      </Panel>
    );
  }
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      foot={
        toAdd.length ? (
          <>
            {add.error ? <NotSaved error={add.error} why={why(add.error)} /> : null}
            <Go wide waiting={add.isPending} onPress={() => add.mutate()}>
              {pluralise(locale, w.addCount, toAdd.length)}
            </Go>
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 22 }} testID="contract-milestones">
        <Words>{toAdd.length ? (data.client ? interpolate(w.body, { party: data.client.name }) : w.bodyNoClient) : w.nothing}</Words>
        <Rows label={w.title}>
          {data.offered.map((x) => (
            <Row
              key={x.factId}
              mark={<Diamond state="promised" />}
              name={x.name}
              note={[formatDate(locale, x.date, 'long'), x.clause ? interpolate(w.clause, { clause: x.clause }) : null].filter(Boolean).join(' · ')}
              end={
                x.added ? (
                  <Words as="note" tone="mute">
                    {w.onSchedule}
                  </Words>
                ) : undefined
              }
            />
          ))}
        </Rows>
        {data.needsRule.length ? (
          <View style={{ gap: 8 }}>
            <Words weight="600" heading={3}>
              {w.needsRule}
            </Words>
            <Words as="note" tone="mute">
              {w.needsRuleBody}
            </Words>
            <Rows label={w.needsRule}>
              {data.needsRule.map((x) => (
                <Row key={x.factId} name={x.name} plain />
              ))}
            </Rows>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

/** One line over the Schedule, while a confirmed milestone of the contract with a date isn't on it yet. */
export function ContractMilestonesOffer({ w }: { w: ScheduleWords }) {
  const data = useContractMilestones();
  const [open, setOpen] = useState(false);
  const missing = data?.offered.filter((x) => !x.added).length ?? 0;
  if (!data || (!missing && !open)) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
      {missing ? <Words as="note">{w.count(w.offer.say, missing)}</Words> : null}
      {missing ? (
        <Act small onPress={() => setOpen(true)}>
          {w.count(w.offer.go, missing)}
        </Act>
      ) : null}
      {open ? <AddPanel data={data} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}
