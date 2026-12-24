/** What a manager can change of a file, each in a panel of its own whose action waits until something has changed. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { ARCHIVE_FILE_KINDS, FILE_LIFECYCLES_SET, STAGES, type SettableLifecycle, type Stage } from '@almodeer/domain';
import { documentsPageWords, filePageWords, interpolate, isolateName } from '@almodeer/i18n';
import { ARCHIVE_TYPES, uploadArchiveFile, useArchiveRefresh, type ArchiveFile } from '../../archive/data';
import { Acts, Choices, DayField, Field, Go, NotSaved, Panel, PickField, useLanding, useLook, useTell, Words } from '../../kit';
import { Chosen, DropPlace } from '../../kit/sheet';
import { pickDocument, type PickedFile } from '../../lib/files';
import { dropped } from '../AddPanel';
import { ROLES, StateChoice, TagsField, Ticks, useKeptFields, WordsField, type Role } from '../FileFields';
import type { Seer } from './seers';
import { SeerFace } from './SeerFace';
import { detailsOf, type FileChange, type FileSteps } from './useFileSteps';

interface Change {
  title: string;
  steps: FileSteps;
  /** What is chosen now, and what stood before; nothing while they are the same. */
  to: FileChange | null;
  was: FileChange | null;
  go: string;
  said: string;
  /** What is missing before it can be kept. */
  needs?: string | null;
  onClose: () => void;
  children: ReactNode;
}

function ChangePanel({ title, steps, to, was, go, said, needs = null, onClose, children }: Change) {
  const { locale } = useLook();
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      foot={
        <>
          {steps.error ? <NotSaved error={steps.error} /> : null}
          <Acts>
            <Go waiting={steps.isPending} notYet={needs ?? (to ? null : filePageWords(locale).same)} onPress={() => to && steps.mutate({ to, was, said }, { onSuccess: onClose })}>
              {go}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        {children}
      </View>
    </Panel>
  );
}

interface Of {
  f: ArchiveFile;
  steps: FileSteps;
  onClose: () => void;
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function SeersPanel({ f, seers, steps, onClose }: Of & { seers: readonly Seer[] }) {
  const { locale } = useLook();
  const w = filePageWords(locale).who;
  const before = f.sharing ?? { roles: [], parties: [] };
  const [on, setOn] = useState<readonly string[]>([...before.roles, ...before.parties]);
  const isRole = (id: string): id is Role => (ROLES as readonly string[]).includes(id);
  const now = { is: 'sharing' as const, roles: on.filter(isRole), parties: on.filter((id) => !isRole(id)) };
  const changed = !same(now.roles, before.roles) || !same(now.parties, before.parties);
  return (
    <ChangePanel title={w.title} steps={steps} to={changed ? now : null} was={{ is: 'sharing', roles: before.roles.filter(isRole), parties: before.parties }} go={w.save} said={w.saved} onClose={onClose}>
      <View>
        <Ticks label={w.title} of={seers.map((s) => ({ id: s.id, words: s.name, record: s.record, face: <SeerFace of={s} />, note: s.note, on: on.includes(s.id) }))} onFlip={(id) => setOn(on.includes(id) ? on.filter((x) => x !== id) : [...on, id])} />
        <Words as="note" tone="mute" style={{ marginTop: 14 }}>
          {w.lose}
        </Words>
      </View>
    </ChangePanel>
  );
}

export function WordsPanel({ f, steps, onClose }: Of) {
  const { locale } = useLook();
  const w = filePageWords(locale).what;
  const before = detailsOf(f);
  const form = useKeptFields(before.kind, { description: before.description ?? '' });
  const said = form.of.description.trim() || null;
  // A scan and a picture are found by these words alone, so they are never left without them.
  const needed = f.textState === 'scan' || f.textState === 'image';
  return (
    <ChangePanel
      title={w.title}
      steps={steps}
      to={said === before.description ? null : { ...before, description: said }}
      was={before}
      go={w.saveWords}
      said={w.savedWords}
      needs={needed && !said ? documentsPageWords(locale).add.linesFirst : null}
      onClose={onClose}
    >
      <WordsField form={form} needed={needed} />
    </ChangePanel>
  );
}

export function TagsPanel({ f, tags, steps, onClose }: Of & { tags: { project: string[]; organisation: string[] } }) {
  const { locale } = useLook();
  const w = filePageWords(locale).what;
  const form = useKeptFields('other', { tags: f.tags });
  return (
    <ChangePanel title={w.tags} steps={steps} to={same(form.of.tags, f.tags) ? null : { is: 'tags', tags: form.of.tags }} was={{ is: 'tags', tags: f.tags }} go={w.saveTags} said={w.savedTags} onClose={onClose}>
      <TagsField form={form} tags={tags} />
    </ChangePanel>
  );
}

/** Its name, what kind of file it is, the date it carries and the stage of the project it belongs to. */
export function DetailsPanel({ f, steps, onClose }: Of) {
  const { locale } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).details;
  const before = detailsOf(f);
  const [now, setNow] = useState(before);
  const put = (some: Partial<typeof before>) => setNow({ ...now, ...some });
  const title = now.title.trim();
  const changed = title !== before.title || now.kind !== before.kind || now.datedOn !== before.datedOn || now.stage !== before.stage;
  // A signed copy stays one, and nothing else becomes one: it is added beside the paper it is a copy of.
  const kinds = ARCHIVE_FILE_KINDS.filter((k) => (k === 'signed_copy') === (before.kind === 'signed_copy'));
  return (
    <ChangePanel title={w.title} steps={steps} to={changed ? { ...now, title } : null} was={before} go={w.save} said={interpolate(w.saved, { name: isolateName(locale, title) })} needs={title ? null : page.add.named} onClose={onClose}>
      <Field label={page.add.name} value={now.title} onChange={(v) => put({ title: v.slice(0, 200) })} />
      {kinds.length > 1 ? <PickField label={page.add.what} groups={[kinds.map((id) => ({ id, words: page.what[id] }))]} chosen={now.kind} onChoose={(kind) => put({ kind })} /> : null}
      <DayField label={w.date} value={now.datedOn ?? ''} onChange={(v) => put({ datedOn: v || null })} />
      <View style={{ gap: 8 }}>
        <Words as="note" weight="600">
          {w.stage}
        </Words>
        <Choices<Stage> label={w.stage} choices={STAGES.map((id) => ({ id, words: page.stages[id] }))} chosen={now.stage} onChoose={(stage) => put({ stage })} />
      </View>
    </ChangePanel>
  );
}

export function StatePanel({ f, steps, onClose }: Of) {
  const { locale } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).state;
  const before = (FILE_LIFECYCLES_SET as readonly string[]).includes(f.lifecycle) ? (f.lifecycle as SettableLifecycle) : null;
  const [now, setNow] = useState(before);
  return (
    <ChangePanel
      title={w.title}
      steps={steps}
      to={now && now !== before ? { is: 'state', lifecycle: now } : null}
      was={before && { is: 'state', lifecycle: before }}
      go={w.save}
      said={now ? interpolate(w.saved, { name: isolateName(locale, f.title), state: page.state[now] }) : ''}
      onClose={onClose}
    >
      <Words as="note" tone="mute">
        {w.note}
      </Words>
      <Choices label={w.title} choices={FILE_LIFECYCLES_SET.map((id) => ({ id, words: page.state[id] }))} chosen={now} onChoose={setNow} />
    </ChangePanel>
  );
}

/** The next version of a file: it takes this one's name, its tags and its readers, and this one stays as it was. */
export function VersionPanel({ f, onAdded, onClose }: { f: ArchiveFile; onAdded: (id: string) => void; onClose: () => void }) {
  const { locale, m, layout } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).next;
  const tell = useTell();
  const land = useLanding();
  const refresh = useArchiveRefresh();
  const form = useKeptFields(detailsOf(f).kind);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [refused, setRefused] = useState<{ words: string; needsWords: boolean } | null>(null);
  const picture = !!file && /\.(png|jpe?g|heic)$/i.test(file.name);
  const needsWords = picture || !!refused?.needsWords;
  const said = form.of.description.trim();
  const take = (picked: PickedFile | null) => {
    if (!picked) return;
    setFile(picked);
    setRefused(null);
    land('chosen');
  };
  const choose = () => void pickDocument(ARCHIVE_TYPES).then(take);
  const send = useMutation({
    mutationFn: async () => {
      const r = await uploadArchiveFile(f.projectId, file!, { lifecycle: form.of.lifecycle, tags: [], roles: [], parties: [], description: said, supersedes: f.id });
      if (r.ok) return r.id;
      setRefused({ words: m.archive.add.errors[r.error], needsWords: r.error === 'description_needed' });
      // The page behind it then shows the newer version, and the way to it.
      if (r.error === 'already_replaced') await refresh();
      return null;
    },
    onSuccess: async (id) => {
      if (!id) return;
      await refresh();
      tell(w.added);
      onAdded(id);
    },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {send.error ? <NotSaved error={send.error} /> : null}
          <Acts>
            <Go waiting={send.isPending} notYet={!file ? page.add.first : refused && !refused.needsWords ? refused.words : needsWords && !said ? page.add.linesFirst : null} onPress={() => send.mutate()}>
              {w.go}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Words as="note" tone="mute">
          {w.note}
        </Words>
        {file ? (
          <Chosen name={file.name} change={page.add.change} landing="chosen" onChange={choose} />
        ) : (
          <DropPlace words={layout === 'desktop' ? page.add.drop : page.add.tap} let={page.add.let} kinds={page.add.kinds} onPress={choose} onDrop={(x) => take(dropped(x))} landing="chosen" />
        )}
        {refused ? (
          <View role="alert">
            <Words as="note" weight="600" tone="lateInk">
              {refused.words}
            </Words>
          </View>
        ) : null}
        <StateChoice form={form} />
        <WordsField form={form} needed={needsWords} />
      </View>
    </Panel>
  );
}
