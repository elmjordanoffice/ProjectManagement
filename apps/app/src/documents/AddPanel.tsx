/**
 * Adding a file. The contract and what it names are read by Deputy unless someone says otherwise; anything else is asked
 * about, because a letter with dates is worth reading and a photo isn't. A file that is only kept says what it is.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DOCUMENT_KINDS, type DocumentKind } from '@almodeer/domain';
import { clauseLabel, documentsPageWords, interpolate, isolate } from '@almodeer/i18n';
import { ARCHIVE_TYPES, uploadArchiveFile, useArchiveRefresh } from '../archive/data';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Choices, Field, Go, Lands, NotSaved, Panel, PickField, useLanding, useLook, useRest, useTell, Words } from '../kit';
import { Chosen, DropPlace } from '../kit/sheet';
import { pickDocument, uploadDocument, type PickedFile } from '../lib/files';
import { saveErrorText, whyNotTaken } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { saidOf } from '../state/useLost';
import { KindField, Named, ReaderFields, StateFields, TagsField, useKeptFields, WordsField } from './FileFields';
import { isPicture, isWriting, nameFrom, withFile } from './picked';
import { tagsOf, tagWaits } from './tags';

/** What is being added: the contract, a file it names, or something else, which may be known to be a meeting's minutes. */
export type Adding = { is: 'contract' } | { is: 'named'; file: string } | { is: 'other'; kind?: 'minutes' };
export interface Added {
  id: string;
  name: string;
  read: boolean;
}

const MOST = 50 * 1024 * 1024;
const WORDED = /\.(pdf|docx)$/i;
/** What a file that is only kept is taken for, until somebody says what it is. */
const BEGINS = 'correspondence';
const READ_KINDS = DOCUMENT_KINDS.filter((k): k is Exclude<DocumentKind, 'answer' | 'contract'> => k !== 'answer' && k !== 'contract');

/** A file that a browser let go on the page, as the chooser gives it. */
export const dropped = (file: File): PickedFile => ({ name: file.name, size: file.size, file, uri: '', mimeType: file.type || null });

/** Why a file wasn't added. `again`: it can be tried as it is. */
interface Refusal {
  words: string;
  open?: string;
  needsWords?: boolean;
  again?: boolean;
}

export interface AddPanelProps {
  adding: Adding;
  /** Already let go on the page. */
  first?: PickedFile | null;
  parties: readonly { id: string; name: string }[];
  tags: { project: string[]; organisation: string[] };
  /** Whether the project has its contract: until then what is read is most likely that. */
  hasContract: boolean;
  /** Deputy is set up here. Without it the app copies out the dates that a file writes, and nothing else. */
  deputy: boolean;
  onAdded: (added: Added) => void;
  onClose: () => void;
}

export function AddPanel({ adding, first = null, parties, tags, hasContract, deputy, onAdded, onClose }: AddPanelProps) {
  const { locale, m, layout } = useLook();
  const w = documentsPageWords(locale);
  const { alone } = w.add;
  const asks = deputy ? { read: w.add.read, note: adding.is === 'named' ? w.add.readAnnex : w.add.readAny, only: w.add.readOnly, contract: w.add.contract, yes: w.add.yes, no: w.add.no } : { ...alone, note: alone.any, no: w.add.no };
  const trpc = useTRPC();
  const qc = useQueryClient();
  const tell = useTell();
  const land = useLanding();
  const refresh = useArchiveRefresh();
  const { project } = useSession();
  const named = adding.is === 'named' ? clauseLabel(locale, adding.file) : null;
  const [file, setFile] = useState<PickedFile | null>(first);
  const rest = useRest();
  const starts = first && adding.is === 'other' ? nameFrom(first.name) : '';
  const asked = adding.is === 'other' ? (adding.kind ?? null) : null;
  const form = useKeptFields(`new ${adding.is === 'named' ? adding.file : (asked ?? adding.is)}`, BEGINS, { title: starts, named: starts }, { read: (adding.is === 'other' && !asked ? null : 'yes') as 'yes' | 'no' | null, as: (asked ?? 'annex') as (typeof READ_KINDS)[number] });
  const { title: name, read, as: kind, datedOn, tags: chosen, tag, roles, parties: readers } = form.of;
  // What was typed under "More" is seen when it is back.
  const [more, setMore] = useState(() => [datedOn, tag].some((typed) => typed.trim() !== '') || [chosen, roles, readers].some((all) => all.length > 0));
  const [refused, setRefused] = useState<Refusal | null>(null);
  /** The line broke before an answer about this file came, so it may be there already. */
  const [unsure, setUnsure] = useState(false);
  const atPress = useGoOn();
  const readable = !file || WORDED.test(file.name);
  // Only words can be read, so a picture is kept whatever was chosen.
  const reads = adding.is === 'contract' || (readable && read === 'yes');
  const picture = !!file && isPicture(file.name);
  const needsWords = !reads && (picture || !!refused?.needsWords);

  const take = (picked: PickedFile | null) => {
    if (!picked) return;
    setFile(picked);
    setUnsure(false);
    setRefused(picked.size !== null && picked.size > MOST ? { words: m.upload.tooLarge } : null);
    form.change((now) => withFile(now, picked.name, BEGINS));
    if (!isWriting()) land('chosen');
  };
  const choose = () => void pickDocument(adding.is === 'contract' ? undefined : ARCHIVE_TYPES).then(take);

  const reread = () => Promise.all([refresh(), qc.invalidateQueries(trpc.reading.pathFilter()), qc.invalidateQueries(trpc.contractPage.pathFilter()), qc.invalidateQueries(trpc.shelf.pathFilter())]);
  const send = useMutation({
    mutationFn: async (): Promise<Added | null> => {
      if (!file || !project) return null;
      const goOn = atPress();
      // Pressed again after an upload that was cut off: what was said of that one is over.
      setRefused((was) => (was?.again ? null : was));
      const title = adding.is === 'named' ? adding.file : adding.is === 'contract' ? '' : name.trim();
      const said = named ?? (title || nameFrom(file.name));
      const refuse = (why: Refusal) => (goOn(() => setRefused(why), saidOf(locale, said, why.words), 'error'), null);
      /** Whether it is there after all shows in the page behind. Sent again, one that is there already is known by the server. */
      const lost = (unanswered: unknown) => (setUnsure(true), void reread(), refuse({ words: saveErrorText({ m }, unanswered), again: true }));
      const added = (id: string): Added => (form.letGo(), { id, name: said, read: reads });
      if (reads) {
        const r = await uploadDocument(project.id, file, adding.is === 'contract' ? 'contract' : adding.is === 'named' ? 'annex' : kind, title, { read: true, again: unsure });
        if (r.ok) return added(r.id);
        if (r.unanswered) return lost(r.unanswered);
        const errors = { no_file: m.upload.noFile, too_large: m.upload.tooLarge, unsupported: m.upload.unsupported, duplicate: m.upload.duplicate, not_allowed: m.common.notAllowed, failed: m.upload.failed };
        return refuse({ words: whyNotTaken(m, errors, r.error, r.refused), again: r.error === 'failed' && !r.refused, ...(r.error === 'duplicate' && r.documentId ? { open: `/plan/documents/${r.documentId}` } : {}) });
      }
      const { of, day } = form;
      const about = needsWords || of.description ? { description: of.description } : {};
      const r = await uploadArchiveFile(project.id, file, { kind: named ? 'correspondence' : of.kind, title, lifecycle: of.lifecycle, datedOn: day ?? null, tags: tagsOf(of), roles: of.roles, parties: of.parties, ...about });
      if (r.ok) return added(r.id);
      if (r.unanswered) return lost(r.unanswered);
      return refuse({ words: whyNotTaken(m, m.archive.add.errors, r.error, r.refused), needsWords: r.error === 'description_needed', again: r.error === 'failed' && !r.refused });
    },
    onMutate: atPress,
    onSuccess: async (added, _given, goOn) => {
      if (!added) return;
      await reread();
      const words = interpolate(w.go.added, { file: isolate(added.name) });
      goOn(() => {
        tell(words);
        onAdded(added);
      }, words);
    },
  });

  const waits = tagWaits(form.of);
  const wait = !file
    ? w.add.first
    : refused && !refused.needsWords && !refused.again
      ? refused.words
      : adding.is === 'other' && !name.trim()
        ? w.add.named
        : needsWords && !form.of.description.trim()
          ? w.add.linesFirst
          : !reads && waits
            ? m.archive.add.errors[waits]
            : !reads && form.day === undefined
              ? m.dates.rule.errors.anchorDate
              : null;
  const title = adding.is === 'contract' ? w.go.contract : named ? interpolate(w.go.add, { file: named }) : w.go.file;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      foot={
        <>
          {send.error ? <NotSaved error={send.error} /> : null}
          <Acts>
            <Go waiting={send.isPending} notYet={adding.is === 'other' && file && read === null && readable ? asks.read : wait} onPress={() => send.mutate()}>
              {w.add.go}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Brought of={form} />
        {file ? (
          <Chosen name={file.name} change={w.add.change} landing="chosen" onChange={choose} />
        ) : (
          <DropPlace words={layout === 'desktop' ? w.add.drop : w.add.tap} let={w.add.let} kinds={adding.is === 'contract' ? w.add.words : w.add.kinds} onPress={choose} onDrop={(f) => take(dropped(f))} landing="chosen" />
        )}
        {refused ? (
          <View role="alert" style={{ gap: 4 }}>
            <Words as="note" weight="600" tone="lateInk">
              {refused.words}
            </Words>
            {refused.open ? (
              <Acts>
                <Act small href={refused.open} before={onClose}>
                  {w.add.open}
                </Act>
              </Acts>
            ) : null}
          </View>
        ) : null}
        {adding.is === 'contract' ? (
          <Words as="note" tone="mute">
            {asks.contract}
          </Words>
        ) : null}
        {adding.is === 'other' ? <Field label={w.add.name} value={name} onChange={(v) => form.put({ title: v.slice(0, 200) })} /> : null}
        {adding.is !== 'contract' ? (
          readable ? (
            <Named title={asks.read} note={asks.note}>
              <Choices label={asks.read} choices={(['yes', 'no'] as const).map((id) => ({ id, words: asks[id] }))} chosen={read} onChoose={(to) => form.put({ read: to })} />
            </Named>
          ) : (
            <Words as="note" tone="mute">
              {asks.only}
            </Words>
          )
        ) : null}
        {adding.is === 'other' && readable && read === 'yes' ? (
          <PickField
            label={w.add.what}
            groups={[(hasContract ? READ_KINDS : (['contract', ...READ_KINDS] as const)).map((id) => ({ id, words: w.what[id] }))] as { id: (typeof READ_KINDS)[number]; words: string }[][]}
            chosen={kind}
            onChoose={(to) => form.put({ as: to })}
          />
        ) : null}
        {adding.is === 'other' && !reads && (read === 'no' || !readable) ? (
          <>
            <KindField form={form} />
            <WordsField form={form} needed={needsWords} />
            {more ? (
              <Lands at="more-fields" style={{ gap: 24 }}>
                <StateFields form={form} />
                <TagsField form={form} tags={tags} />
                <ReaderFields form={form} parties={parties} />
              </Lands>
            ) : (
              <Acts>
                <Act small onPress={() => rest('more-fields', () => setMore(true))}>
                  {w.add.more}
                </Act>
              </Acts>
            )}
          </>
        ) : null}
        {needsWords && adding.is === 'named' ? <WordsField form={form} needed /> : null}
      </View>
    </Panel>
  );
}
