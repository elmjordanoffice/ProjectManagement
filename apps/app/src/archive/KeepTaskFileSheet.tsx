/**
 * A task's file, for the managers (docs/knowledge-and-archive.md section 5.3): open its task, or keep it
 * in the archive, which makes an archive file of the same stored file with a kind, lifecycle, description
 * and sharing of its own and a link back to its task. The file stays on its task, and the index then lists
 * it once, as the archive's file.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ARCHIVE_FILE_KINDS, defaultLifecycle, FILE_LIFECYCLES_SET, MAX_DESCRIPTION, type ArchiveFileKind, type SettableLifecycle } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, RadioGroup, Sheet, Switch, Text, TextField, useToast } from '../ui';
import { ArchiveIcon } from '../ui/icons';
import { useArchiveRefresh, type ArchiveItem } from './data';
import { TagsField } from './TagsField';

export function KeepTaskFileSheet({ item, onClose, onOpenTask, projectTags, orgTags }: { item: ArchiveItem; onClose: () => void; onOpenTask: () => void; projectTags: string[]; orgTags: string[] }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const w = t.m.archive;
  const image = /\.(png|jpe?g)$/i.test(item.fileName ?? '');
  const [kind, setKind] = useState<ArchiveFileKind>(image ? 'photo' : 'deliverable');
  const [lifecycle, setLifecycle] = useState<SettableLifecycle>(defaultLifecycle(image ? 'photo' : 'deliverable'));
  const [title, setTitle] = useState((item.fileName ?? item.title).replace(/\.[a-z0-9]{2,5}$/i, ''));
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [roles, setRoles] = useState<('team' | 'sponsor' | 'observer')[]>([]);
  // A PDF may be a scan, which, like a picture, is found by its description alone: the bytes say which, before it is kept.
  const pdf = /\.pdf$/i.test(item.fileName ?? '');
  const kindOf = useQuery(trpc.archive.taskFileKind.queryOptions({ attachmentId: item.id }, { enabled: pdf }));
  const [refusedForDescription, setRefusedForDescription] = useState(false);
  const scan = kindOf.data?.textState === 'scan';
  const describedOnly = image || scan || kindOf.data?.textState === 'image' || refusedForDescription;
  const keep = useMutation(
    trpc.archive.keepTaskFile.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(w.keep.kept);
        onClose();
      },
      onError: (e) => {
        if (e.message === 'descriptionNeeded') setRefusedForDescription(true);
        else toast.error(w.add.errors.failed);
      },
    }),
  );
  const needsDescription = (describedOnly || (pdf && kindOf.isPending)) && !description.trim();
  const descriptionWords = describedOnly ? (image || kindOf.data?.textState === 'image' ? w.keep.pictureDescription : w.keep.scanDescription) : w.add.descriptionHint;
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.keep.title}
      description={w.keep.note}
      detent="full"
      footer={
        <>
          <Button label={w.file.openTask} onPress={onOpenTask} />
          <Button
            label={w.keep.action}
            variant="primary"
            icon={ArchiveIcon}
            disabled={!title.trim() || needsDescription}
            loading={keep.isPending}
            onPress={() => keep.mutate({ attachmentId: item.id, kind, title: title.trim(), lifecycle, description: description.trim() || null, tags, roles })}
          />
        </>
      }
    >
      <Text variant="body" autoDirection>
        {item.taskName ? `${w.kinds.task_files} · ${item.taskName}` : w.kinds.task_files}
      </Text>
      <RadioGroup
        label={w.add.kind}
        value={kind}
        options={ARCHIVE_FILE_KINDS.filter((k) => k !== 'signed_copy').map((k) => ({ value: k, label: w.fileKinds[k] }))}
        onChange={(k) => {
          setKind(k);
          setLifecycle(defaultLifecycle(k));
        }}
      />
      <TextField label={w.add.titleField} value={title} onChangeText={setTitle} maxLength={200} />
      <RadioGroup label={w.add.lifecycle} value={lifecycle} options={FILE_LIFECYCLES_SET.map((l) => ({ value: l, label: w.lifecycle[l] }))} onChange={setLifecycle} />
      <TextField
        label={describedOnly ? `${w.add.description} ${w.keep.needed}` : w.add.description}
        help={descriptionWords}
        error={refusedForDescription && !description.trim() ? w.add.errors.description_needed : null}
        value={description}
        onChangeText={setDescription}
        maxLength={MAX_DESCRIPTION}
        multiline
      />
      <TagsField value={tags} onChange={setTags} project={projectTags} organisation={orgTags} />
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {w.add.sharing}
        </Text>
        {(['team', 'sponsor', 'observer'] as const).map((r) => (
          <Switch key={r} row label={w.add.roles[r]} value={roles.includes(r)} onChange={(on) => setRoles(on ? [...roles, r] : roles.filter((x) => x !== r))} />
        ))}
      </View>
    </Sheet>
  );
}
