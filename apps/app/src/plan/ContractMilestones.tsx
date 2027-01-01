/**
 * "Add the contract's milestones" on the Schedule (docs/delivery-and-agile.md section 4.6), for the managers, once a
 * milestone of the contract with a date is confirmed and not yet on the Schedule. The panel lists each milestone with its
 * date and clause; one that the contract dates by a rule is listed apart, to be added once its rule gives a date. Adding
 * is one change, and its undo takes them all back out. Nothing comes from a fact not confirmed.
 *
 * Where go-live is then on a Schedule none of whose work leads to it, the panel offers the last of that work to come before
 * it, in one press, or any other. It is never linked by itself. What was added is said there, with its undo, since the page behind
 * is out of reach; and by the page once the panel closes.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clauseNumber, formatDate, interpolate, pluralise, unlinkedWords, type ScheduleWords } from '@almodeer/i18n';
import { Diamond } from '../drawings/marks';
import { Act, Done, Go, NotSaved, Panel, Row, Rows, Second } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { usePlan } from './data';
import { useGoLiveWaits } from './waits';
import { lastWork } from './lastWork';
import { useSaid } from './said';

function useContractMilestones() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  return useQuery(trpc.newProject.contractMilestones.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

type Offered = NonNullable<ReturnType<typeof useContractMilestones>['data']>;

function AddPanel({ data, onClose }: { data: Offered; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = m.projects.milestones;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const say = useSaid();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const waits = useGoLiveWaits(usePlan().data);
  const [added, setAdded] = useState<{ words: string; undo: () => void } | null>(null);
  const toAdd = data.offered.filter((x) => !x.added);
  const refresh = () => Promise.all([trpc.plan.pathFilter(), trpc.dates.pathFilter(), trpc.newProject.contractMilestones.queryFilter()].map((of) => qc.invalidateQueries(of)));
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
      const did = { words: pluralise(locale, w.added, r.tasks.length), undo: () => undo.mutate(r.tasks) };
      if (now && lastWork(now)) return setAdded(did);
      onClose();
      say.success(did.words, { label: w.undo, run: did.undo });
    },
    onError: () => void refresh(),
  });
  // Go-live waits for something now, or the milestones were taken back out.
  const settled = !!added && !waits?.wait;
  useEffect(() => {
    if (settled) onClose();
  }, [settled, onClose]);
  if (settled) return null;
  if (added && waits?.wait && waits.way && 'onPress' in waits.way) {
    const { title, dates, wait, way } = waits;
    const leave = () => {
      onClose();
      say.success(added.words, { label: w.undo, run: added.undo });
    };
    return (
      <Panel
        open
        onClose={leave}
        title={title}
        foot={
          <View style={{ gap: 10 }}>
            <Go wide waiting={wait.waiting} onPress={() => void wait.onPress().then(onClose)}>
              {wait.words}
            </Go>
            <Second
              wide
              onPress={() => {
                leave();
                way.onPress();
              }}
            >
              {way.words}
            </Second>
          </View>
        }
      >
        <View style={{ gap: 14 }} testID="contract-milestones">
          <Done words={added.words} undo={undo.isPending ? undefined : added.undo} />
          <Words>{dates}</Words>
          <Words>{unlinkedWords(locale).until}</Words>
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
              note={[formatDate(locale, x.date, 'long'), x.clause ? interpolate(w.clause, { clause: clauseNumber(x.clause) }) : null].filter(Boolean).join(' · ')}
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

/** The confirmed milestones of the contract with a date that the Schedule doesn't have yet, and the panel that adds them. Null until they come; whoever can't add them has none. */
export function useNotInSchedule(): { dates: Offered['offered'] | null; add: () => void; panel: ReactNode } {
  const { data, isLoading } = useContractMilestones();
  const [open, setOpen] = useState(false);
  return { dates: data?.offered.filter((x) => !x.added) ?? (isLoading ? null : []), add: () => setOpen(true), panel: open && data ? <AddPanel data={data} onClose={() => setOpen(false)} /> : null };
}

/** One line over the Schedule, while one of them isn't on it yet. */
export function ContractMilestonesOffer({ w }: { w: ScheduleWords }) {
  const { dates, add, panel } = useNotInSchedule();
  const missing = dates?.length ?? 0;
  if (!missing && !panel) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
      {missing ? <Words as="note">{w.count(w.offer.say, missing)}</Words> : null}
      {missing ? (
        <Act small onPress={add}>
          {w.count(w.offer.go, missing)}
        </Act>
      ) : null}
      {panel}
    </View>
  );
}
