/** What a manager can change of a file, each in a panel of its own whose action waits until something has changed. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { ARCHIVE_FILE_KINDS, FILE_LIFECYCLES_SET, STAGES, type SettableLifecycle, type Stage } from '@almodeer/domain';
import { documentsPageWords, filePageWords, formatDate, interpolate, isolate, isolateName, joinList } from '@almodeer/i18n';
import { ARCHIVE_TYPES, uploadArchiveFile, useArchiveRefresh, type ArchiveFile } from '../../archive/data';
import { Brought } from '../../drafts/Brought';
import { Acts, Choices, DayField, Field, Go, NotSaved, Panel, PickField, useLanding, useLook, useTell, Words } from '../../kit';
import { Chosen, DropPlace } from '../../kit/sheet';
import { changedDay, dayOrNone } from '../../lib/dates';
import { pickDocument, type PickedFile } from '../../lib/files';
import { saveErrorText, whyNotTaken } from '../../lib/readErrorText';
import { useWrittenOver, type WrittenOver } from '../../registers/Stands';
import { useGoOn } from '../../state/goOn';
import { saidOf } from '../../state/useLost';
import { dropped } from '../AddPanel';
import { ROLES, StateChoice, TagsField, Ticks, useKeptFields, WordsField, type Role } from '../FileFields';
import { isWriting } from '../picked';
import { tagsOf, tagWaits } from '../tags';
import { alike, detailsOf, type FileChange, type FileDetails } from './change';
import type { Seer } from './seers';
import { SeerFace } from './SeerFace';
import type { FileSteps } from './useFileSteps';

interface Change<D extends object> {
  f: ArchiveFile;
  title: string;
  steps: FileSteps;
  /** What is chosen, over what the file says now. */
  form: WrittenOver<D>;
  /** What a change is once it is sent, from all of it and from the part that is new. */
  as: (all: D, part: Partial<D>) => FileChange | null;
  go: string;
  said: string;
  /** What is missing before it can be kept. */
  needs?: string | null;
  onClose: () => void;
  children: ReactNode;
}

function ChangePanel<D extends object>({ f, title, steps, form, as, go, said, needs = null, onClose, children }: Change<D>) {
  const { locale } = useLook();
  const part = form.changed;
  const before = Object.fromEntries(Object.keys(part).map((key) => [key, form.stands[key as keyof D]])) as Partial<D>;
  const to = Object.keys(part).length ? as(form.draft, part) : null;
  const save = () => to && void steps.mutateAsync({ to, was: as(form.stands, before), version: form.version, said }, { onSuccess: onClose, onError: form.failed }).then(form.done, () => undefined);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      about={f.title}
      foot={
        <>
          {steps.error ? <NotSaved error={steps.error} why={form.why} /> : null}
          <Acts>
            <Go waiting={steps.isPending} notYet={needs ?? (to ? null : filePageWords(locale).same)} onPress={save}>
              {go}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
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

const isRole = (id: string): id is Role => (ROLES as readonly string[]).includes(id);

export function SeersPanel({ f, seers, steps, onClose }: Of & { seers: readonly Seer[] }) {
  const { locale } = useLook();
  const w = filePageWords(locale).who;
  const before = f.sharing ?? { roles: [], parties: [] };
  const sees = [...before.roles, ...before.parties].sort();
  const names = seers.flatMap((s) => (sees.includes(s.id) ? [s.name] : []));
  const form = useWrittenOver('file', `${f.id} sees`, f.version, { sees }, { sees: { label: w.title, said: names.length ? joinList(locale, names) : null } });
  const on = form.draft.sees;
  return (
    <ChangePanel f={f} title={w.title} steps={steps} form={form} as={(all) => ({ is: 'sharing', roles: all.sees.filter(isRole), parties: all.sees.filter((id) => !isRole(id)) })} go={w.save} said={w.saved} onClose={onClose}>
      <View>
        <Ticks
          label={w.title}
          of={seers.map((s) => ({ id: s.id, words: s.name, record: s.record, face: <SeerFace of={s} />, note: s.note, on: on.includes(s.id) }))}
          onFlip={(id) => form.set({ sees: (on.includes(id) ? on.filter((x) => x !== id) : [...on, id]).sort() })}
        />
        {form.under('sees')}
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
  const add = documentsPageWords(locale).add;
  const form = useWrittenOver('file', `${f.id} words`, f.version, { description: f.description ?? '' }, { description: { label: add.lines, said: f.description } });
  // A scan and a picture are found by these words alone, so they are never left without them.
  const needed = f.textState === 'scan' || f.textState === 'image';
  return (
    <ChangePanel
      f={f}
      title={w.title}
      steps={steps}
      form={form}
      as={({ description }) => ({ is: 'details', description: description.trim() || null })}
      go={w.saveWords}
      said={w.savedWords}
      needs={needed && !form.draft.description.trim() ? add.linesFirst : null}
      onClose={onClose}
    >
      <View>
        <WordsField form={{ of: form.draft, put: form.set }} needed={needed} now={form.help('description')} />
        {form.under('description', true)}
      </View>
    </ChangePanel>
  );
}

export function TagsPanel({ f, tags, steps, onClose }: Of & { tags: { project: string[]; organisation: string[] } }) {
  const { locale, m } = useLook();
  const w = filePageWords(locale).what;
  const form = useWrittenOver('file', `${f.id} tags`, f.version, { tags: f.tags, tag: '' }, { tag: { label: w.tags, said: null }, tags: { label: w.tags, said: f.tags.length ? joinList(locale, f.tags.map((tag) => isolate(tag))) : null } });
  const waits = tagWaits(form.draft);
  return (
    <ChangePanel f={f} title={f.tags.length ? w.changeTags : w.addTag} steps={steps} form={form} as={(all) => ({ is: 'tags', tags: tagsOf(all) })} needs={waits && m.archive.add.errors[waits]} go={w.saveTags} said={w.savedTags} onClose={onClose}>
      <View>
        {/* The same tags in another order are no change. */}
        <TagsField form={{ of: form.draft, put: ({ tags: next, ...some }) => form.set({ ...some, ...(next ? { tags: alike(next, f.tags) ? f.tags : next } : {}) }) }} tags={tags} />
        {form.under('tags')}
      </View>
    </ChangePanel>
  );
}

/** Its name, what kind of file it is, the date it carries and the stage of the project it belongs to. */
export function DetailsPanel({ f, steps, onClose }: Of) {
  const { locale, m } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).details;
  const { description: _description, ...before } = detailsOf(f);
  // Its date stays as it was typed; what is sent is the day it says.
  const written = useWrittenOver<Omit<FileDetails, 'description'>>('file', `${f.id} details`, f.version, before, {
    title: { label: page.add.name, said: f.title },
    kind: { label: page.add.what, said: page.what[before.kind] },
    datedOn: { label: w.date, said: f.datedOn && formatDate(locale, f.datedOn, 'long') },
    stage: { label: w.stage, said: page.stages[before.stage] },
  });
  const form = { ...written, changed: changedDay(written.changed, 'datedOn', written.stands) };
  const { draft: now, set } = form;
  const title = now.title.trim();
  // A signed copy stays one, and nothing else becomes one: it is added beside the paper it is a copy of.
  const kinds = ARCHIVE_FILE_KINDS.filter((k) => (k === 'signed_copy') === (before.kind === 'signed_copy'));
  return (
    <ChangePanel
      f={f}
      title={w.title}
      steps={steps}
      form={form}
      as={(_all, part) => ({ is: 'details', ...part, ...(part.title === undefined ? null : { title: part.title.trim() }) })}
      go={w.save}
      said={interpolate(w.saved, { name: isolateName(locale, title) })}
      needs={!title ? page.add.named : dayOrNone(now.datedOn) === undefined ? m.dates.rule.errors.anchorDate : null}
      onClose={onClose}
    >
      <View>
        <Field label={page.add.name} help={form.help('title')} value={now.title} onChange={(v) => set({ title: v.slice(0, 200) })} />
        {form.under('title', true)}
      </View>
      {kinds.length > 1 ? (
        <View>
          <PickField label={page.add.what} groups={[kinds.map((id) => ({ id, words: page.what[id] }))]} chosen={now.kind} onChoose={(kind) => set({ kind })} />
          {form.under('kind')}
        </View>
      ) : null}
      <View>
        <DayField label={w.date} value={now.datedOn ?? ''} onChange={(v) => set({ datedOn: v || null })} />
        {form.under('datedOn')}
      </View>
      <View style={{ gap: 8 }}>
        <Words as="note" weight="600">
          {w.stage}
        </Words>
        <Choices<Stage> label={w.stage} choices={STAGES.map((id) => ({ id, words: page.stages[id] }))} chosen={now.stage} onChoose={(stage) => set({ stage })} />
        {form.under('stage')}
      </View>
    </ChangePanel>
  );
}

export function StatePanel({ f, steps, onClose }: Of) {
  const { locale } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).state;
  const before = (FILE_LIFECYCLES_SET as readonly string[]).includes(f.lifecycle) ? (f.lifecycle as SettableLifecycle) : null;
  const form = useWrittenOver<{ state: SettableLifecycle | null }>('file', `${f.id} state`, f.version, { state: before }, { state: { label: w.title, said: page.state[f.lifecycle] } });
  const { state } = form.draft;
  return (
    <ChangePanel
      f={f}
      title={w.title}
      steps={steps}
      form={form}
      as={(all) => all.state && { is: 'state', lifecycle: all.state }}
      go={w.save}
      said={state ? interpolate(w.saved, { name: isolateName(locale, f.title), state: page.state[state] }) : ''}
      onClose={onClose}
    >
      <Words as="note" tone="mute">
        {w.note}
      </Words>
      <View>
        <Choices label={w.title} choices={FILE_LIFECYCLES_SET.map((id) => ({ id, words: page.state[id] }))} chosen={state} onChoose={(to) => form.set({ state: to })} />
        {form.under('state')}
      </View>
      {f.lifecycle === 'signed' && state && state !== 'signed' ? <Words as="note">{interpolate(w.unsigned, { state: page.state[state] })}</Words> : null}
    </ChangePanel>
  );
}

/** The next version of a file: it takes this one's name, its tags and its readers, and this one stays as it was. */
export function VersionPanel({ f, onAdded, onClose }: { f: ArchiveFile; onAdded: (id: string) => void; onClose: () => void }) {
  const { locale, m, layout } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).next;
  const atPress = useGoOn();
  const tell = useTell();
  const land = useLanding();
  const refresh = useArchiveRefresh();
  const form = useKeptFields(`${f.id} next`, detailsOf(f).kind);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [refused, setRefused] = useState<{ words: string; needsWords: boolean; again: boolean } | null>(null);
  const picture = !!file && /\.(png|jpe?g|heic)$/i.test(file.name);
  const needsWords = picture || !!refused?.needsWords;
  const said = form.of.description.trim();
  const take = (picked: PickedFile | null) => {
    if (!picked) return;
    setFile(picked);
    setRefused(null);
    if (!isWriting()) land('chosen');
  };
  const choose = () => void pickDocument(ARCHIVE_TYPES).then(take);
  const send = useMutation({
    mutationFn: async () => {
      const goOn = atPress();
      // Pressed again after an upload that was cut off: what was said of that one is over.
      setRefused((was) => (was?.again ? null : was));
      const r = await uploadArchiveFile(f.projectId, file!, { lifecycle: form.of.lifecycle, tags: [], roles: [], parties: [], description: said, supersedes: f.id });
      if (r.ok) {
        form.letGo();
        return r.id;
      }
      const words = r.unanswered ? saveErrorText({ m }, r.unanswered) : whyNotTaken(m, m.archive.add.errors, r.error, r.refused);
      goOn(() => setRefused({ words, needsWords: r.error === 'description_needed', again: r.error === 'failed' && !r.refused }), saidOf(locale, file!.name, words), 'error');
      // The page behind it then shows the newer version, and the way to it; or whether this one is there after all. The button
      // doesn't wait for that: with the reason said, a second press is heard at once.
      if (r.error === 'already_replaced' || r.error === 'duplicate' || r.unanswered) void refresh();
      return null;
    },
    onMutate: atPress,
    onSuccess: async (id, _given, goOn) => {
      if (!id) return;
      await refresh();
      goOn(() => {
        tell(w.added);
        onAdded(id);
      }, w.added);
    },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      about={f.title}
      foot={
        <>
          {send.error ? <NotSaved error={send.error} /> : null}
          <Acts>
            <Go waiting={send.isPending} notYet={!file ? page.add.first : refused && !refused.needsWords && !refused.again ? refused.words : needsWords && !said ? page.add.linesFirst : null} onPress={() => send.mutate()}>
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
        <Brought of={form} />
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
