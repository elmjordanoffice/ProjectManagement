/**
 * Adding a file to the archive (docs/knowledge-and-archive.md section 5.1), for the managers: the file,
 * what it is, its title and date, its lifecycle (Received for correspondence, Draft for a deliverable),
 * a description (needed for a scan or a picture, which are found by it), tags, and who reads it (none
 * by default). The same sheet adds a version, which keeps the old one's kind, title, tags and sharing,
 * and attaches a sent document's signed copy, which sits beside its frozen copy.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { ARCHIVE_FILE_KINDS, defaultLifecycle, FILE_LIFECYCLES_SET, MAX_DESCRIPTION, type ArchiveFileKind, type SettableLifecycle } from '@almodeer/domain';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { pickDocument, type PickedFile } from '../lib/files';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, Icon, RadioGroup, Sheet, Switch, Text, TextField, useToast } from '../ui';
import { UploadSimpleIcon } from '../ui/icons';
import { ARCHIVE_TYPES, uploadArchiveFile, useArchiveRefresh } from './data';
import { TagsField } from './TagsField';

export type AddMode = { kind: 'file' } | { kind: 'version'; of: { id: string; title: string } } | { kind: 'signed'; of: { id: string; label: string } };

const ROLES = ['team', 'sponsor', 'observer'] as const;

export function AddFileSheet({
  open,
  onClose,
  projectId,
  mode,
  parties,
  projectTags,
  orgTags,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  mode: AddMode;
  parties: { id: string; name: string }[];
  projectTags: string[];
  orgTags: string[];
  onAdded?: (id: string) => void;
}) {
  const t = useTheme();
  const w = t.m.archive.add;
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const phone = t.layout === 'phone';
  const [file, setFile] = useState<PickedFile | null>(null);
  const [kind, setKind] = useState<ArchiveFileKind>('correspondence');
  const [lifecycle, setLifecycle] = useState<SettableLifecycle>('received');
  const [title, setTitle] = useState('');
  const [datedOn, setDatedOn] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [chosenParties, setChosenParties] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plain = mode.kind === 'file';

  const close = () => {
    setFile(null);
    setTitle('');
    setDatedOn('');
    setDescription('');
    setTags([]);
    setRoles([]);
    setChosenParties([]);
    setError(null);
    onClose();
  };
  const choose = async () => {
    const picked = await pickDocument(ARCHIVE_TYPES);
    if (!picked) return;
    setFile(picked);
    setError(null);
    if (!title) setTitle(picked.name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' '));
  };
  const submit = async () => {
    if (!file) return setError(w.choose);
    setBusy(true);
    const fields =
      mode.kind === 'file'
        ? { kind, lifecycle, title, datedOn: datedOn || null, tags, roles, parties: chosenParties, description }
        : mode.kind === 'version'
          ? { lifecycle, tags: [], roles: [], parties: [], description, supersedes: mode.of.id }
          : { tags: [], roles, parties: chosenParties, description, signedCopyOf: mode.of.id };
    const result = await uploadArchiveFile(projectId, file, fields);
    setBusy(false);
    if (!result.ok) return setError(w.errors[result.error]);
    await refresh();
    toast.success(w.added);
    onAdded?.(result.id);
    close();
  };
  const heading = mode.kind === 'version' ? w.versionTitle : mode.kind === 'signed' ? w.signedTitle : w.title;
  const note = mode.kind === 'version' ? interpolate(w.versionNote, { title: mode.of.title }) : mode.kind === 'signed' ? w.signedNote : w.sharingHint;
  const toggle = (list: string[], set: (v: string[]) => void, id: string, on: boolean) => set(on ? [...list, id] : list.filter((x) => x !== id));

  return (
    <Sheet
      open={open}
      onClose={close}
      title={heading}
      description={note}
      detent="full"
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={close} block={phone} />
          <Button
            label={mode.kind === 'version' ? w.saveVersion : mode.kind === 'signed' ? w.saveSigned : w.save}
            variant="primary"
            icon={UploadSimpleIcon}
            onPress={() => void submit()}
            loading={busy}
            block={phone}
          />
        </>
      }
    >
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {w.file}
        </Text>
        <View
          style={{
            flexDirection: phone ? 'column' : 'row',
            alignItems: phone ? 'stretch' : 'center',
            gap: space[3],
            padding: space[4],
            borderRadius: radius.m,
            borderWidth: 1,
            borderStyle: file ? 'solid' : 'dashed',
            borderColor: t.c.controlLine,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flex: phone ? undefined : 1 }}>
            <Icon icon={UploadSimpleIcon} size={24} color={t.c.ink} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body" weight="500" autoDirection numberOfLines={2}>
                {file ? file.name : w.fileHint}
              </Text>
            </View>
          </View>
          <Button label={w.choose} onPress={() => void choose()} block={phone} />
        </View>
      </View>
      {error ? (
        <Text variant="footnote" tone="danger" role="alert">
          {error}
        </Text>
      ) : null}
      {plain ? (
        <>
          <RadioGroup
            label={w.kind}
            value={kind}
            options={ARCHIVE_FILE_KINDS.filter((k) => k !== 'signed_copy').map((k) => ({ value: k, label: t.m.archive.fileKinds[k] }))}
            onChange={(k) => {
              setKind(k);
              setLifecycle(defaultLifecycle(k));
            }}
          />
          <TextField label={w.titleField} value={title} onChangeText={setTitle} maxLength={200} />
          <DateField label={w.date} value={datedOn} onChangeText={setDatedOn} />
        </>
      ) : null}
      {mode.kind !== 'signed' ? (
        <RadioGroup label={w.lifecycle} value={lifecycle} options={FILE_LIFECYCLES_SET.map((l) => ({ value: l, label: t.m.archive.lifecycle[l] }))} onChange={setLifecycle} />
      ) : null}
      <TextField label={w.description} help={w.descriptionHint} value={description} onChangeText={setDescription} maxLength={MAX_DESCRIPTION} multiline />
      {plain ? <TagsField value={tags} onChange={setTags} project={projectTags} organisation={orgTags} /> : null}
      {mode.kind !== 'version' ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {w.sharing}
          </Text>
          {ROLES.map((r) => (
            <Switch key={r} row label={w.roles[r]} value={roles.includes(r)} onChange={(on) => toggle(roles, setRoles, r, on)} />
          ))}
          {parties.map((p) => (
            <Switch key={p.id} row label={p.name} value={chosenParties.includes(p.id)} onChange={(on) => toggle(chosenParties, setChosenParties, p.id, on)} />
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}
