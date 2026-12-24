/**
 * What an item of each kind is made of, as it is typed: only its own kind's fields, its tags, the day it is checked again and
 * the files it goes with. What is typed is a draft (`drafts/`), and what somebody else changed in the item meanwhile stands under
 * the field it is in.
 */
import { useId, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { KNOWLEDGE_FIELDS, KNOWLEDGE_LIMITS, REVIEWED_KINDS, type KnowledgeInput, type KnowledgeKind, type KnowledgeLink } from '@almodeer/domain';
import { allOf, formatDate, knowledgePageWords, shownOfLine } from '@almodeer/i18n';
import { dropped } from '../../documents/AddPanel';
import { Brought } from '../../drafts/Brought';
import { Named, TagsField, Ticks } from '../../documents/FileFields';
import { Act, Acts, DayField, Field, Loading, useGrows, useLanding, useLook, useTell, Words } from '../../kit';
import { Chosen, DropPlace } from '../../kit/sheet';
import { pickDocument, type PickedFile } from '../../lib/files';
import { useTRPC } from '../../lib/trpc';
import { useStands, type Named as FieldNames } from '../../registers/Stands';
import { useCorrection } from '../../registers/useCorrection';
import type { ItemDetail } from '../data';
import { fieldOf } from './Things';
import { uploadTemplate, type Stored } from './upload';
import { EMPTY, fieldsOf, lacks, type Typed } from './ways';

/** How many files are offered before the rest are asked for. */
const FILES = 4;

interface Written extends Typed {
  file: Stored | null;
  links: KnowledgeLink[];
}
const NOTHING: Written = { ...EMPTY, file: null, links: [] };

/** What the item holds now, for whoever changes it. */
function writtenOf({ item, links }: ItemDetail): Written {
  const text = (key: string) => fieldOf(item, key) ?? '';
  return {
    title: item.title,
    body: item.body,
    english: text('english'),
    arabic: text('arabic'),
    organisation: text('organisation'),
    roleTitle: text('roleTitle'),
    email: text('email'),
    phone: text('phone'),
    askAbout: text('askAbout'),
    client: text('client'),
    tags: item.tags,
    reviewOn: item.reviewOn ?? '',
    file: null,
    links: links.flatMap((l) => (l.reads && l.targetId ? [{ type: l.type, id: l.targetId }] : [])),
  };
}

export function useItemForm(kind: KnowledgeKind, detail: ItemDetail | null) {
  const { locale, m } = useLook();
  const { add: w, item: called } = knowledgePageWords(locale);
  const correction = useCorrection<Written>('libraryItem', detail?.item.id ?? `new ${kind}`, detail?.item.version ?? 0, detail ? writtenOf(detail) : NOTHING);
  const { draft: typed, stands: now, set } = correction;
  const names: FieldNames<Written> = {
    title: { label: kind === 'contact' ? w.person : kind === 'client_question' ? w.question : w.name, said: now.title },
    body: { label: kind === 'guide' ? w.body : kind === 'term' ? w.meaning : kind === 'client_question' ? w.answer : w.describe, said: now.body },
    english: { label: w.english, said: now.english },
    arabic: { label: w.arabic, said: now.arabic },
    organisation: { label: w.organisation, said: now.organisation },
    roleTitle: { label: w.role, said: now.roleTitle },
    email: { label: w.email, said: now.email },
    phone: { label: w.phone, said: now.phone },
    askAbout: { label: w.ask, said: now.askAbout },
    client: { label: w.client, said: now.client },
    tags: { label: called.tags, said: now.tags.join(' · ') },
    reviewOn: { label: w.review, said: now.reviewOn && formatDate(locale, now.reviewOn) },
    file: { label: m.knowledge.library.fields.file, said: detail && fieldOf(detail.item, 'fileName') },
    links: { label: w.links, said: detail && detail.links.flatMap((l) => (l.label ? [l.label] : [])).join(' · ') },
  };
  const stands = useStands(correction, names);
  const reviewed = REVIEWED_KINDS.includes(kind);
  const linked = kind === 'guide' || kind === 'client_question';
  const inputOf = (of: Written): KnowledgeInput => ({
    kind,
    title: kind === 'term' ? of.english.trim() || of.arabic.trim() : of.title.trim(),
    body: kind === 'contact' ? '' : of.body.trim(),
    fields: fieldsOf(kind, of, of.file ?? (detail ? { ...detail.item.fields } : null)),
    tags: [...of.tags],
    reviewOn: reviewed ? of.reviewOn || null : null,
    links: linked ? of.links : [],
  });
  const { email, phone } = KNOWLEDGE_FIELDS.contact.shape;
  return {
    kind,
    typed,
    names,
    stands,
    reviewed,
    linked,
    set,
    /** What was written earlier and is back, and whether the item says something else by now. */
    back: correction.back,
    changed: correction.clashes.length > 0,
    version: correction.version,
    refused: correction.refused,
    lacks: lacks(kind, typed, typed.file !== null || detail !== null),
    wrong: { email: kind === 'contact' && !!typed.email.trim() && !email.safeParse(typed.email.trim()).success, phone: kind === 'contact' && !!typed.phone.trim() && !phone.safeParse(typed.phone.trim()).success },
    input: inputOf(typed),
    was: inputOf(now),
    /** What was typed has been kept, or let go. */
    done: correction.done,
  };
}
export type ItemForm = ReturnType<typeof useItemForm>;

export function ItemFields({ form, tags, had }: { form: ItemForm; /** The tags in use. */ tags: string[]; /** The template file it holds now. */ had?: string | null }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).add;
  const { kind, typed, set, stands, names } = form;
  const field = (key: Exclude<keyof Typed, 'tags' | 'reviewOn'>, most: number, { help, ...more }: { help?: string; kind?: 'lines' | 'email'; error?: string | null } = {}) => (
    <View key={key}>
      <Field label={names[key].label} value={typed[key]} onChange={(text) => set({ [key]: text.slice(0, most) })} help={stands.help(key) ?? help} {...more} />
      {stands.under(key, true)}
    </View>
  );
  const { title, body, short, askAbout } = KNOWLEDGE_LIMITS;
  return (
    <View style={{ gap: 24 }}>
      <Brought of={form} changed={form.changed} />
      {kind === 'guide' ? [field('title', title), field('body', body.guide, { kind: 'lines', help: w.bodyHelp })] : null}
      {kind === 'term' ? [field('english', 120), field('arabic', 120), field('body', body.term, { kind: 'lines' })] : null}
      {kind === 'contact'
        ? [
            field('title', title),
            field('organisation', short),
            field('askAbout', askAbout, { help: w.askHelp }),
            field('roleTitle', short),
            field('email', 254, { kind: 'email', error: form.wrong.email ? w.badEmail : null }),
            field('phone', 40, { error: form.wrong.phone ? w.badPhone : null }),
          ]
        : null}
      {kind === 'client_question' ? [field('title', title, { kind: 'lines' }), field('client', short), field('body', body.client_question, { kind: 'lines' })] : null}
      {kind === 'template_file' ? [<TemplateFile key="file" form={form} had={had ?? null} />, field('title', title), field('body', body.template_file, { kind: 'lines' })] : null}
      <View>
        <TagsField form={{ of: { tags: [...typed.tags] }, put: set }} tags={{ project: [], organisation: tags }} />
        {stands.under('tags')}
      </View>
      {form.reviewed ? (
        <View>
          <DayField label={w.review} help={stands.help('reviewOn') ?? w.reviewHelp} value={typed.reviewOn} onChange={(reviewOn) => set({ reviewOn })} />
          {stands.under('reviewOn', true)}
        </View>
      ) : null}
      {form.linked ? (
        <View>
          <Files form={form} />
          {stands.under('links')}
        </View>
      ) : null}
    </View>
  );
}

/** The template itself. It is sent as soon as it is chosen, and names the item where nothing did. */
function TemplateFile({ form, had }: { form: ItemForm; had: string | null }) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale).add;
  const land = useLanding();
  const tell = useTell();
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<'tooLarge' | 'noFile' | null>(null);
  const send = async (picked: PickedFile | null) => {
    if (!picked) return;
    setError(null);
    setSending(picked.name);
    const kept = await uploadTemplate(picked);
    setSending(null);
    if (typeof kept === 'string') return setError(kept);
    // It may take a while: a name given meanwhile stays.
    form.set((now) => ({ file: kept, ...(now.title.trim() ? null : { title: kept.fileName.replace(/\.[a-z0-9]+$/i, '') }) }));
    tell(kept.fileName);
    land('template');
  };
  const choose = () => void pickDocument(['*/*']).then(send);
  const name = form.typed.file?.fileName ?? had;
  return (
    <View style={{ gap: 8 }}>
      <Words as="note" weight="600">
        {m.knowledge.library.fields.file}
      </Words>
      {sending ? (
        <Loading blocks={[{ kind: 'rows', count: 1 }]} />
      ) : name ? (
        <Chosen name={name} change={w.otherFile} landing="template" onChange={choose} />
      ) : (
        <DropPlace words={w.file} let={w.let} kinds={w.kinds} onPress={choose} onDrop={(file) => void send(dropped(file))} />
      )}
      {sending ? (
        <Words as="note" tone="mute">
          {w.sending}
        </Words>
      ) : null}
      {error ? (
        <View role="alert">
          <Words as="note" tone="lateInk">
            {w[error]}
          </Words>
        </View>
      ) : null}
    </View>
  );
}

/** Files of the reader's projects that it goes with, those it already does first. */
function Files({ form }: { form: ItemForm }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale);
  const trpc = useTRPC();
  const id = useId();
  const [all, setAll] = useState(false);
  const grows = useGrows();
  const files = useQuery(trpc.knowledge.linkable.queryOptions());
  // Those that were chosen when the list came stay first, so none moves under the finger.
  const { links } = form.typed;
  const [first] = useState(() => new Set(links.map((l) => l.id)));
  if (!files.data) return null;
  const sorted = [...files.data.files].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
  const shown = all ? sorted : sorted.slice(0, Math.max(FILES, first.size));
  const cut = all ? shownOfLine(locale, sorted.length, files.data.count) : null;
  const flip = (file: string) => form.set({ links: links.some((l) => l.id === file) ? links.filter((l) => l.id !== file) : [...links, { type: 'source_document', id: file }] });
  const full = links.length >= KNOWLEDGE_LIMITS.links;
  return (
    <Named title={w.add.links} note={sorted.length ? w.add.linksNote : w.add.noLinks}>
      <View id={id}>
        {sorted.length ? <Ticks label={w.add.links} of={shown.map((f) => ({ id: f.id, words: f.title, record: true, note: f.project, on: links.some((l) => l.id === f.id), off: full && !links.some((l) => l.id === f.id) }))} onFlip={flip} /> : null}
      </View>
      {shown.length < sorted.length ? (
        <Acts>
          <Act small opens={{ id, open: false }} onPress={() => grows(() => setAll(true))}>
            {allOf(locale, sorted.length)}
          </Act>
        </Acts>
      ) : null}
      {cut ? (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {cut}
        </Words>
      ) : null}
    </Named>
  );
}
