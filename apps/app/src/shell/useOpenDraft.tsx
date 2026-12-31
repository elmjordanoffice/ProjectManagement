/**
 * One draft in Deputy's panel (docs/ui/pages/sheets-states.md section 8): its words, whose they were and who owns it, then it is
 * recorded in the person's own name or set aside. Setting it aside is undone here; what was recorded is an entry, and stays one.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DEFAULT_LESSON_SCOPE, LESSON_SCOPES, type LessonScope } from '@almodeer/domain';
import { clausePlace, deputyDraftWords, interpolate, isolateName, type DeputyDraftWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, ChangedMeanwhile, Choices, Done, Fact, Field, Go, Loading, NotLoaded, NotSaved, PickField, Quote, Second, SourceCard, Sources, useLook, Words, type OpenDraft } from '../kit';
import { Round } from '../kit/parts/Choosing';
import { httpStatus, useTRPC, useTRPCClient } from '../lib/trpc';
import { refLabel } from '../plans/refLabel';
import { useEntry, useRefreshRegisters, type EntryDetail } from '../registers/data';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { usePeople } from '../screens/hooks';
import { useDid } from '../state/history';
import { quotedIn } from '../today/quoted';
import { PencilSimpleIcon } from '../ui/icons';
import { aboutOf, before, corrected, holds, ownersOf, saidBy, waitsFor, type Change, type WaitingDraft } from './deputyDraft';

const NOBODY = 'nobody';
/** What a press did takes the place of the press, and the keyboard stays there. */
const SETTLED = 'draft-settled';

interface Standing {
  /** The draft all of this is about. */
  id: string | null;
  editing: boolean;
  /** Who was just chosen, until the server has said so. */
  owner?: string | null;
  scope: LessonScope;
  /** What was done with it, while it is still open. */
  did: { how: 'recorded' | 'aside'; undo?: () => void } | null;
  failed: 'elsewhere' | { error: unknown } | null;
}
/** What the person writes in place of its words, null for nothing yet, and the words it had when they began. */
interface Rewritten {
  words: string | null;
  began: string;
}
const AS_IT_IS: Rewritten = { words: null, began: '' };
const rewrites = { holds: ({ words, began }: Rewritten) => words !== null && words.trim() !== began.trim() };

const fresh = (id: string | null): Standing => ({ id, editing: false, scope: DEFAULT_LESSON_SCOPE, did: null, failed: null });

export function useOpenDraft({ open, today, next, onOpen, onBack, onLeave, onTask }: {
  open: WaitingDraft | null;
  today: string;
  next: WaitingDraft | null;
  onOpen: (draft: WaitingDraft) => void;
  onBack: () => void;
  /** A page takes the place of this one: over a page the panel goes. */
  onLeave: (() => void) | undefined;
  onTask: (id: string) => void;
}): OpenDraft | null {
  const { locale, m } = useLook();
  const w = deputyDraftWords(locale, today);
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const refresh = useRefreshRegisters();
  const did = useDid();
  const id = open?.id ?? null;
  const read = useEntry(id);
  const people = usePeople();
  const [state, setState] = useState(() => fresh(id));
  if (state.id !== id) setState(fresh(id));
  const at = state.id === id ? state : fresh(id);
  // An answer that comes once another draft is open says nothing about that one.
  const set = (about: string, change: Partial<Standing>) => setState((was) => (was.id === about ? { ...was, ...change } : was));
  const form = useForm('draftWords', id, AS_IT_IS, rewrites);
  const quiet = { meta: { saysWhy: true } };
  const correct = useMutation(trpc.registers.correct.mutationOptions(quiet));
  const confirm = useMutation(trpc.registers.confirm.mutationOptions(quiet));
  const aside = useMutation(trpc.registers.setAside.mutationOptions(quiet));
  if (!open || !id) return null;

  const said = w.of(open.kind);
  const back = { words: w.back, onPress: onBack };
  const shell = { title: said.kind, step: id, back };
  const entry = read.data?.entry;
  if (!read.data || !entry) {
    return { ...shell, children: read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} /> };
  }
  const detail = read.data;
  /** The draft as it now is, at once; every list and count that holds it, behind it. */
  const reread = async () => {
    void refresh();
    await qc.invalidateQueries(trpc.registers.entry.queryFilter({ entryId: id }));
  };
  const failed = async (error: unknown) => {
    const theirs = httpStatus(error) === 409;
    if (theirs) await reread();
    set(id, { failed: theirs ? 'elsewhere' : { error } });
  };
  /** Changes one thing about it. It can be taken back while nobody has changed that same thing since. */
  const change = async (to: Change, words: string) => {
    set(id, { failed: null });
    try {
      const saved = await correct.mutateAsync(corrected(entry, to));
      did(words, async () => {
        const { entry: now } = await client.registers.entry.query({ entryId: id });
        await correct.mutateAsync(corrected(now, before(entry, to), holds(now, to) ? now.version : saved.version));
        await reread();
      });
      await reread();
      return true;
    } catch (error) {
      await failed(error);
      return false;
    }
  };
  const row = { table: 'register_entry' as const, id, version: entry.version };
  const record = async () => {
    set(id, { failed: null });
    try {
      await confirm.mutateAsync({ ...row, ...(open.kind === 'lesson' ? { scope: at.scope } : null) });
      set(id, { did: { how: 'recorded' } });
      void refresh();
    } catch (error) {
      await failed(error);
    }
  };
  const setAside = async () => {
    set(id, { failed: null });
    try {
      await aside.mutateAsync({ ...row, reason: null });
      const undo = did(said.wasAside, async () => {
        const { version } = await client.registers.putBack.mutate({ entryId: id });
        // It is a draft again at once, at the version it has now: what is pressed next is made against that.
        qc.setQueryData(trpc.registers.entry.queryKey({ entryId: id }), (was) => was && { ...was, entry: { ...was.entry, state: 'draft' as const, version } });
        set(id, { did: null });
        await reread();
      });
      set(id, { did: { how: 'aside', undo } });
      void refresh();
    } catch (error) {
      await failed(error);
    }
  };

  const { words, began } = form.written;
  const editing = entry.state === 'draft' && !at.did && (at.editing || words !== null || !!form.back);
  const written = words ?? entry.title;
  // Somebody else gave it other words since these were begun.
  const elsewhere = words !== null && began !== entry.title && written.trim() !== entry.title;
  const leave = () => {
    form.letGo();
    set(id, { editing: false, failed: null });
  };
  /** `seen` once the person chose theirs over what it says now. */
  const keep = async (seen = false) => {
    const title = written.trim();
    if (elsewhere && !seen) return set(id, { failed: 'elsewhere' });
    if (!title || title === entry.title || (await change({ title }, w.changed))) leave();
  };
  const trouble = at.failed === 'elsewhere' ? (
    <Words as="note" weight="600">
      {entry.state === 'draft' ? w.elsewhere : w.gone}
    </Words>
  ) : at.failed ? (
    <NotSaved error={at.failed.error} />
  ) : null;
  const goesOn = next ? (
    <Acts>
      <Second onPress={() => onOpen(next)}>{w.next}</Second>
    </Acts>
  ) : null;

  if (editing && (at.failed === 'elsewhere' || (elsewhere && form.back))) {
    return { ...shell, step: `${id} words`, fills: true, children: <ChangedMeanwhile who={null} theirs={entry.title} yours={written.trim()} onKeep={(which) => (which === 'theirs' ? leave() : void keep(true))} /> };
  }
  if (editing) {
    return {
      ...shell,
      step: `${id} words`,
      fills: true,
      foot: (
        <>
          {trouble}
          <Acts>
            <Go onPress={() => void keep()} waiting={correct.isPending}>
              {w.keep}
            </Go>
            <Act onPress={leave}>{w.leave}</Act>
          </Acts>
        </>
      ),
      children: (
        <View style={{ gap: 12 }}>
          <Brought of={form} />
          <Field label={w.words} kind="lines" focused value={written} onChange={(next) => form.set({ words: next, began: words === null ? entry.title : began })} />
        </View>
      ),
    };
  }

  const settled = at.did ? (
    <>
      <Done words={at.did.how === 'recorded' ? said.recorded : said.wasAside} undo={at.did.undo} landing={SETTLED} />
      {goesOn}
    </>
  ) : entry.state !== 'draft' ? (
    <>
      <Words as="note" weight="600">
        {w.gone}
      </Words>
      {goesOn}
    </>
  ) : null;
  return {
    ...shell,
    foot: settled ?? (
      <>
        {trouble}
        <Acts>
          <Go onPress={() => void record()} waiting={confirm.isPending} landing={SETTLED}>
            {said.record}
          </Go>
          <Act onPress={() => void setAside()} waiting={aside.isPending} landing={SETTLED}>
            {said.aside}
          </Act>
        </Acts>
        <Words as="small" tone="mute">
          {w.writtenBy(entry.origin)}
        </Words>
      </>
    ),
    children: (
      <OneDraft
        detail={detail}
        w={w}
        parties={people.data?.parties ?? []}
        onTask={onTask}
        onLeave={onLeave}
        onWords={
          settled
            ? null
            : () => set(id, { editing: true, failed: null })
        }
        owner={at.owner === undefined ? (entry.owner?.id ?? null) : at.owner}
        onOwner={
          settled
            ? null
            : (owner) => {
                if (correct.isPending) return;
                set(id, { owner: owner?.id ?? null });
                void change({ ownerId: owner?.id ?? null }, w.ownerIs(owner?.words ?? null)).then(() => set(id, { owner: undefined }));
              }
        }
        end={
          open.kind === 'lesson' && !settled ? (
            <View style={{ marginTop: 26, gap: 10 }}>
              <Words as="note" weight="600" heading={4}>
                {m.knowledge.scope.question}
              </Words>
              <Choices
                label={m.knowledge.scope.question}
                whole
                choices={LESSON_SCOPES.map((scope) => ({ id: scope, words: m.knowledge.scope[scope], note: scope === 'organisation' ? m.knowledge.scope.organisationLine : m.knowledge.scope.projectLine }))}
                chosen={at.scope}
                onChoose={(scope) => set(id, { scope })}
              />
            </View>
          ) : null
        }
      />
    ),
  };
}

/** The draft as it stands: its words, where they come from, who owns it and what it is about. */
function OneDraft({ detail, w, parties, owner, onWords, onOwner, onTask, onLeave, end }: {
  detail: EntryDetail;
  w: DeputyDraftWords;
  parties: Parameters<typeof ownersOf>[0];
  owner: string | null;
  onWords: (() => void) | null;
  onOwner: ((owner: { id: string; words: string } | null) => void) | null;
  onTask: (id: string) => void;
  onLeave: (() => void) | undefined;
  end: ReactNode;
}) {
  const { entry } = detail;
  const said = saidBy(detail);
  const about = aboutOf(detail);
  const waits = waitsFor(entry, parties);
  const owners = ownersOf(parties, entry.owner);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Words as="title" heading={3} record="whole" landing style={{ flex: 1 }}>
          {entry.title}
        </Words>
        {onWords ? (
          <View style={{ marginTop: -6, marginEnd: -12 }}>
            <Round icon={PencilSimpleIcon} label={w.change} onPress={onWords} size={18} />
          </View>
        ) : null}
      </View>
      {entry.description ? (
        <Words record="whole" balance={false} style={{ marginTop: 10 }}>
          {entry.description}
        </Words>
      ) : null}
      {said ? <Said said={said} w={w} onLeave={onLeave} /> : null}
      <View style={{ marginTop: 22 }}>
        {onOwner ? (
          <PickField
            fact
            label={w.owner}
            groups={[...owners, [{ id: NOBODY, words: w.nobody }]]}
            chosen={owner ?? NOBODY}
            onChoose={(id) => {
              if (id !== (owner ?? NOBODY)) onOwner(owners.flat().find((o) => o.id === id) ?? null);
            }}
          />
        ) : (
          <Fact label={w.owner} words={entry.owner?.name ?? w.nobody} record={!!entry.owner} />
        )}
        {waits ? <Fact label={w.waitsFor} words={waits} record /> : null}
        {about ? <Fact label={w.about} words={about.name} record open={{ onPress: () => onTask(about.id) }} /> : null}
      </View>
      {end}
      <View style={{ marginTop: 14 }}>
        <Act small href={registerHref(ENTRY_PLACE[entry.kind], entry.id)} before={onLeave}>
          {w.open}
        </Act>
      </View>
    </View>
  );
}

/** Whose words it was drafted from, with the words. */
function Said({ said, w, onLeave }: { said: NonNullable<ReturnType<typeof saidBy>>; w: DeputyDraftWords; onLeave: (() => void) | undefined }) {
  const { locale, m } = useLook();
  if (said.kind === 'named') {
    return (
      <Words as="note" tone="mute" style={{ marginTop: 18 }}>
        {w.fromSource(refLabel(locale, m, said.label))}
      </Words>
    );
  }
  if (said.kind !== 'quote') {
    return (
      <View style={{ marginTop: 18, gap: 6 }}>
        <Words as="note" tone="mute">
          {said.kind === 'checkin' ? w.fromCheckin(said.person, said.on) : w.fromComment(said.person, said.on)}
        </Words>
        <Quote of={{ before: said.words, key: '', after: '', language: said.language }} />
      </View>
    );
  }
  const q = said.quote;
  const source = { id: q.citationId, label: clausePlace(locale, q.clauseRef, q.documentTitle) ?? q.documentTitle };
  const title = isolateName(locale, q.documentTitle);
  return (
    <Sources
      card={({ onClose }) => (
        <SourceCard
          source={source}
          place={interpolate(m.day.source.place, { title, page: String(q.page) })}
          quote={quotedIn(q.passageText, q.quote, q.language)}
          ways={[{ words: m.day.source.read, href: `/plan/documents/${q.documentId}?${new URLSearchParams({ passage: q.passageId, quote: q.quote })}`, before: onLeave }]}
          onClose={onClose}
        />
      )}
    >
      <View style={{ marginTop: 18 }}>
        <Quote of={{ before: '', key: q.quote, after: '', language: q.language }} source={source} />
      </View>
    </Sources>
  );
}
