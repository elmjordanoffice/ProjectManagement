/**
 * Adding to the backlog (docs/delivery-and-agile.md section 6.2): a story, bug or task with its epic
 * and acceptance criteria, at the top of "Not in a sprint"; a team member adds a bug, at the foot of
 * the backlog. An epic is added by name. On a phone the sheet is a full page with its action at the
 * foot, within thumb reach.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, RadioGroup, Sheet, TextField, useToast } from '../ui';
import { sprintsErrorText, useRefreshSprints, type BacklogPage } from './data';
import { criteriaLines } from './words';

type Kind = 'story' | 'bug' | 'task';

export function AddItemSheet({ open, onClose, page }: { open: boolean; onClose: () => void; page: BacklogPage }) {
  const t = useTheme();
  const w = t.m.sprints.backlog.add;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const kinds = page.can.add;
  const onlyBug = kinds.length === 1 && kinds[0] === 'bug';
  const [kind, setKind] = useState<Kind>(kinds[0] ?? 'story');
  const [name, setName] = useState('');
  const [epic, setEpic] = useState<string>(page.epics[0]?.id ?? 'none');
  const [criteria, setCriteria] = useState('');
  const phase = page.phases[0]?.id ?? null;
  const add = useMutation({
    mutationFn: () =>
      client.backlog.add.mutate({
        projectId: project!.id,
        kind,
        name: name.trim(),
        parentId: epic === 'none' ? (page.approach === 'hybrid' ? phase : null) : epic,
        criteria: criteriaLines(criteria),
      }),
    onSuccess: async () => {
      await refresh();
      toast.success(onlyBug ? w.addedFoot : w.addedTop);
      setName('');
      setCriteria('');
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const phone = t.layout === 'phone';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={onlyBug ? w.titleBug : w.title}
      width={560}
      detent={phone ? 'full' : undefined}
      footer={<Button label={w.submit} variant="primary" block={phone} disabled={!name.trim()} loading={add.isPending} onPress={() => add.mutate()} />}
    >
      <View style={{ gap: space[4] }}>
        {onlyBug ? null : <RadioGroup<Kind> label={w.kind} value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k, label: t.m.agile.kinds[k] }))} />}
        <TextField label={w.name} placeholder={w.namePlaceholder} value={name} onChangeText={setName} maxLength={300} autoFocus />
        <RadioGroup<string>
          label={w.epic}
          value={epic}
          onChange={setEpic}
          options={[...page.epics.map((e) => ({ value: e.id, label: e.name })), { value: 'none', label: w.noEpic }]}
        />
        <TextField label={w.criteria} help={w.criteriaHelp} value={criteria} onChangeText={setCriteria} multiline maxLength={4000} />
      </View>
    </Sheet>
  );
}

export function AddEpicSheet({ open, onClose, page }: { open: boolean; onClose: () => void; page: BacklogPage }) {
  const t = useTheme();
  const w = t.m.sprints.backlog.addEpic;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [name, setName] = useState('');
  const add = useMutation({
    mutationFn: () => client.backlog.add.mutate({ projectId: project!.id, kind: 'epic', name: name.trim(), parentId: page.approach === 'hybrid' ? (page.phases[0]?.id ?? null) : null, criteria: [] }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.added);
      setName('');
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  return (
    <Sheet open={open} onClose={onClose} title={t.m.agile.backlog.addEpic} width={480} footer={<Button label={w.submit} variant="primary" disabled={!name.trim()} loading={add.isPending} onPress={() => add.mutate()} />}>
      <TextField label={w.name} value={name} onChangeText={setName} maxLength={300} autoFocus />
    </Sheet>
  );
}
