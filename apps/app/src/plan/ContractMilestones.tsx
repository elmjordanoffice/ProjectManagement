/**
 * "Add the contract's milestones" «إضافة معالم العقد» on Plan → Schedule (docs/delivery-and-agile.md
 * section 4.6), for the managers, once a milestone of the contract with a date is confirmed and not
 * yet on the Schedule. A preview lists each milestone with its date and clause, owed to the client;
 * one that the contract dates by a rule is listed apart, to be added once its rule gives a date.
 * Adding is one change, and its undo takes them all back out. Nothing comes from a fact not confirmed.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Sheet, Tag, Text, useToast } from '../ui';
import { DiamondIcon } from '../ui/icons';

function useContractMilestones() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  return useQuery(trpc.newProject.contractMilestones.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

function AddSheet({ data, onClose }: { data: NonNullable<ReturnType<typeof useContractMilestones>['data']>; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.projects.milestones;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const toast = useToast();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const toAdd = data.offered.filter((m) => !m.added);
  const refresh = () => Promise.all([qc.invalidateQueries(trpc.plan.pathFilter()), qc.invalidateQueries(trpc.newProject.contractMilestones.queryFilter())]);
  const undo = useMutation({
    mutationFn: (tasks: { taskId: string; version: number }[]) => client.transfer.undoImport.mutate({ projectId: project!.id, tasks }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.undone);
    },
    onError: async (e) => {
      await refresh();
      toast.error(errorCode(e) === 'changedElsewhere' ? t.m.projects.settings.changedElsewhere : saveErrorText(t, e));
    },
  });
  const add = useMutation({
    mutationFn: () => client.newProject.addContractMilestones.mutate({ projectId: project!.id, factIds: toAdd.map((m) => m.factId) }),
    onSuccess: async (r) => {
      await refresh();
      onClose();
      toast.success(pluralise(t.locale, w.added, r.tasks.length), { label: w.undo, run: () => undo.mutate(r.tasks) });
    },
    onError: async (e) => {
      await refresh();
      toast.error(errorCode(e) === 'changedElsewhere' ? t.m.projects.settings.changedElsewhere : saveErrorText(t, e));
    },
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={data.client ? interpolate(w.body, { party: data.client.name }) : w.bodyNoClient}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          {toAdd.length > 0 ? <Button label={pluralise(t.locale, w.addCount, toAdd.length)} variant="primary" loading={add.isPending} block={phone} onPress={() => add.mutate()} /> : null}
        </>
      }
    >
      <View style={{ gap: space[4] }} testID="contract-milestones">
        {toAdd.length === 0 ? <Text variant="body">{w.nothing}</Text> : null}
        <View role="list" aria-label={w.title} style={{ gap: space[2] }}>
          {data.offered.map((m) => (
            <View key={m.factId} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body" weight="500" autoDirection>
                  {m.name}
                </Text>
                <Text variant="footnote" tone="muted">
                  {[formatDate(t.locale, m.date, 'long'), m.clause ? interpolate(w.clause, { clause: m.clause }) : null].filter(Boolean).join(' · ')}
                </Text>
              </View>
              {m.added ? <Tag label={w.onSchedule} outline /> : null}
            </View>
          ))}
        </View>
        {data.needsRule.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {w.needsRule}
            </Text>
            <Text variant="footnote" tone="muted">
              {w.needsRuleBody}
            </Text>
            <View role="list" aria-label={w.needsRule} style={{ gap: space[1] }}>
              {data.needsRule.map((m) => (
                <Text key={m.factId} role="listitem" variant="body" autoDirection>
                  {m.name}
                </Text>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

/** The offer above the Schedule, while a confirmed milestone of the contract with a date is not on it yet. */
export function ContractMilestonesOffer() {
  const t = useTheme();
  const w = t.m.projects.milestones;
  const milestones = useContractMilestones();
  const [open, setOpen] = useState(false);
  const data = milestones.data;
  if (!data || !data.offered.some((m) => !m.added)) return null;
  return (
    <Card padding={space[4]}>
      <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'stretch' : 'center', gap: space[3] }}>
        <Text variant="body" style={{ flex: t.layout === 'phone' ? undefined : 1 }}>
          {data.client ? interpolate(w.body, { party: data.client.name }) : w.bodyNoClient}
        </Text>
        <Button label={w.add} icon={DiamondIcon} onPress={() => setOpen(true)} />
      </View>
      {open ? <AddSheet data={data} onClose={() => setOpen(false)} /> : null}
    </Card>
  );
}
