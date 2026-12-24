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
import { Act, Acts, Choices, Field, Go, Lands, NotSaved, Panel, PickField, useLanding, useLook, useRest, useTell, Words } from '../kit';
import { Chosen, DropPlace } from '../kit/sheet';
import { pickDocument, uploadDocument, type PickedFile } from '../lib/files';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { KindField, Named, ReaderFields, StateFields, TagsField, useKeptFields, WordsField } from './FileFields';

/** What is being added: the contract, a file it names, or something else, which may be known to be a meeting's minutes. */
export type Adding = { is: 'contract' } | { is: 'named'; file: string } | { is: 'other'; kind?: 'minutes' };
export interface Added {
  id: string;
  name: string;
  read: boolean;
}

const MOST = 50 * 1024 * 1024;
const WORDED = /\.(pdf|docx)$/i;
const PICTURE = /\.(png|jpe?g|heic)$/i;
const READ_KINDS = DOCUMENT_KINDS.filter((k): k is Exclude<DocumentKind, 'answer' | 'contract'> => k !== 'answer' && k !== 'contract');
const nameFrom = (file: string) => (file.split(/[\\/]/).pop() ?? file).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_\s]+/g, ' ').trim().slice(0, 200);

/** A file that a browser let go on the page, as the chooser gives it. */
export const dropped = (file: File): PickedFile => ({ name: file.name, size: file.size, file, uri: '', mimeType: file.type || null });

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
  const [name, setName] = useState(first && adding.is === 'other' ? nameFrom(first.name) : '');
  const [given, setGiven] = useState(name);
  const [read, setRead] = useState<'yes' | 'no' | null>(adding.is === 'other' && !adding.kind ? null : 'yes');
  const [kind, setKind] = useState<(typeof READ_KINDS)[number]>((adding.is === 'other' && adding.kind) || 'annex');
  const [more, setMore] = useState(false);
  const rest = useRest();
  const form = useKeptFields('correspondence');
  const [refused, setRefused] = useState<{ words: string; open?: string; needsWords?: boolean; again?: boolean } | null>(null);
  const readable = !file || WORDED.test(file.name);
  // Only words can be read, so a picture is kept whatever was chosen.
  const reads = adding.is === 'contract' || (readable && read === 'yes');
  const picture = !!file && PICTURE.test(file.name);
  const needsWords = !reads && (picture || !!refused?.needsWords);

  const take = (picked: PickedFile | null) => {
    if (!picked) return;
    setFile(picked);
    setRefused(picked.size !== null && picked.size > MOST ? { words: m.upload.tooLarge } : null);
    const next = nameFrom(picked.name);
    // A name somebody typed is never replaced by a file's.
    if (!name.trim() || name === given) setName(next);
    setGiven(next);
    if (PICTURE.test(picked.name)) form.put({ kind: 'photo', lifecycle: 'received' });
    land('chosen');
  };
  const choose = () => void pickDocument(adding.is === 'contract' ? undefined : ARCHIVE_TYPES).then(take);

  const send = useMutation({
    mutationFn: async (): Promise<Added | null> => {
      if (!file || !project) return null;
      // Pressed again after an upload that was cut off: what was said of that one is over.
      setRefused((was) => (was?.again ? null : was));
      const title = adding.is === 'named' ? adding.file : adding.is === 'contract' ? '' : name.trim();
      const said = named ?? (title || nameFrom(file.name));
      if (reads) {
        const r = await uploadDocument(project.id, file, adding.is === 'contract' ? 'contract' : adding.is === 'named' ? 'annex' : kind, title, { read: true });
        if (r.ok) return { id: r.id, name: said, read: true };
        const errors = { no_file: m.upload.noFile, too_large: m.upload.tooLarge, unsupported: m.upload.unsupported, duplicate: m.upload.duplicate, not_allowed: m.common.notAllowed, failed: m.upload.failed };
        setRefused({ words: errors[r.error], again: r.error === 'failed', ...(r.error === 'duplicate' && r.documentId ? { open: `/plan/documents/${r.documentId}` } : {}) });
        return null;
      }
      const { of, day } = form;
      const about = needsWords || of.description ? { description: of.description } : {};
      const r = await uploadArchiveFile(project.id, file, { kind: named ? 'correspondence' : of.kind, title, lifecycle: of.lifecycle, datedOn: day ?? null, tags: of.tags, roles: of.roles, parties: of.parties, ...about });
      if (r.ok) return { id: r.id, name: said, read: false };
      setRefused({ words: m.archive.add.errors[r.error], needsWords: r.error === 'description_needed', again: r.error === 'failed' });
      return null;
    },
    onSuccess: async (added) => {
      if (!added) return;
      await Promise.all([refresh(), qc.invalidateQueries(trpc.reading.pathFilter()), qc.invalidateQueries(trpc.contractPage.pathFilter()), qc.invalidateQueries(trpc.shelf.pathFilter())]);
      tell(interpolate(w.go.added, { file: isolate(added.name) }));
      onAdded(added);
    },
  });

  const wait = !file
    ? w.add.first
    : refused && !refused.needsWords && !refused.again
      ? refused.words
      : adding.is === 'other' && !name.trim()
        ? w.add.named
        : needsWords && !form.of.description.trim()
          ? w.add.linesFirst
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
        {adding.is === 'other' ? <Field label={w.add.name} value={name} onChange={(v) => setName(v.slice(0, 200))} /> : null}
        {adding.is !== 'contract' ? (
          readable ? (
            <Named title={asks.read} note={asks.note}>
              <Choices label={asks.read} choices={(['yes', 'no'] as const).map((id) => ({ id, words: asks[id] }))} chosen={read} onChoose={setRead} />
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
            onChoose={setKind}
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
