/**
 * What an item of each kind is made of, as it is typed: only its own kind's fields, its tags, the day it is checked again and
 * the files it goes with. What is typed is a draft (`drafts/`), and what somebody else changed in the item meanwhile stands under
 * the field it is in.
 */
import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { KNOWLEDGE_FIELDS, KNOWLEDGE_LIMITS, REVIEWED_KINDS, type KnowledgeInput, type KnowledgeKind, type KnowledgeLink } from '@almodeer/domain';
import { allOf, documentsPageWords, formatDate, joinList, knowledgePageWords, shownOfLine } from '@almodeer/i18n';
import { dropped } from '../../documents/AddPanel';
import { Brought } from '../../drafts/Brought';
import { Named, TagsField, Ticks } from '../../documents/FileFields';
import { tagsOf, tagWaits } from '../../documents/tags';
import { Act, Acts, DayField, Field, Loading, useLanding, useLook, useRest, useTell, Words } from '../../kit';
import { Chosen, DropPlace } from '../../kit/sheet';
import { changedDay, dayOrNone } from '../../lib/dates';
import { pickDocument, type PickedFile } from '../../lib/files';
import { whyNotTaken } from '../../lib/readErrorText';
import { useTRPC } from '../../lib/trpc';
import { useStands, type Named as NamedFields, type Stands } from '../../registers/Stands';
import { useCorrection } from '../../registers/useCorrection';
import type { ItemDetail } from '../data';
import { fieldOf } from './Things';
import { uploadTemplate, type FileFacts } from './upload';
import { EMPTY, fieldsOf, lacks, type Typed } from './ways';

/** How many files are offered before the rest are asked for. */
const FILES = 4;

/** What is typed, with the template's file and the files it goes with, and a tag that isn't added yet. */
interface Written extends Typed {
  tag: string;
  file: FileFacts | null;
  links: readonly KnowledgeLink[];
}
const NONE: Written = { ...EMPTY, tag: '', file: null, links: [] };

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
    tag: '',
    reviewOn: item.reviewOn ?? '',
    file: item.kind === 'template_file' ? (item.fields as unknown as FileFacts) : null,
    links: links.flatMap((l) => (l.reads && l.targetId ? [{ type: l.type, id: l.targetId }] : [])),
  };
}

export function useItemForm(kind: KnowledgeKind, detail: ItemDetail | null) {
  const correction = useCorrection<Written>('libraryItem', detail?.item.id ?? `new ${kind}`, detail?.item.version ?? 0, detail ? writtenOf(detail) : NONE);
  const { draft: typed, stands } = correction;
  const reviewed = REVIEWED_KINDS.includes(kind);
  const linked = kind === 'guide' || kind === 'client_question';
  const inputOf = (of: Written): KnowledgeInput => ({
    kind,
    title: kind === 'term' ? of.english.trim() || of.arabic.trim() : of.title.trim(),
    body: kind === 'contact' ? '' : of.body.trim(),
    fields: fieldsOf(kind, of, of.file),
    tags: tagsOf(of),
    reviewOn: (reviewed && dayOrNone(of.reviewOn)) || null,
    links: linked ? [...of.links] : [],
  });
  const { email, phone } = KNOWLEDGE_FIELDS.contact.shape;
  const changed = changedDay(correction.changed, 'reviewOn', stands);
  return {
    kind,
    typed,
    reviewed,
    linked,
    type: correction.set,
    lacks: lacks(kind, typed, typed.file !== null),
    wrong: { email: kind === 'contact' && !!typed.email.trim() && !email.safeParse(typed.email.trim()).success, phone: kind === 'contact' && !!typed.phone.trim() && !phone.safeParse(typed.phone.trim()).success, reviewOn: reviewed && dayOrNone(typed.reviewOn) === undefined, tag: tagWaits(typed) },
    input: inputOf(typed),
    /** What it says without what was typed. Nothing where its file was replaced: the page can't put the one before back. */
    was: 'file' in changed ? null : inputOf(stands),
    /** Nothing typed differs from what it says already. */
    same: Object.keys(changed).length === 0,
    correction,
    /** What was typed has been kept, or let go. */
    done: correction.done,
  };
}
export type ItemForm = ReturnType<typeof useItemForm>;

/** What each field is called for an item of this kind. */
function useLabels(kind: KnowledgeKind): Record<keyof Written, string> {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale).add;
  return {
    title: kind === 'contact' ? w.person : kind === 'client_question' ? w.question : w.name,
    body: { guide: w.body, term: w.meaning, client_question: w.answer, template_file: w.describe, contact: '' }[kind],
    english: w.english,
    arabic: w.arabic,
    organisation: w.organisation,
    roleTitle: w.role,
    email: w.email,
    phone: w.phone,
    askAbout: w.ask,
    client: w.client,
    tags: documentsPageWords(locale).tags.label,
    tag: documentsPageWords(locale).tags.label,
    reviewOn: w.review,
    file: m.knowledge.library.fields.file,
    links: w.links,
  };
}

/** A field's name without what is said of it after, such as that it may stay empty. */
const bare = (label: string) => label.replace(/\s*\([^)]*\)$/, '');

/** What somebody else changed in the item while the person was writing, under the field it is in. */
export function useItemStands(form: ItemForm, { links }: ItemDetail): Stands<Written> {
  const { locale } = useLook();
  const labels = useLabels(form.kind);
  const now = form.correction.stands;
  const said: Record<keyof Written, string> = {
    ...now,
    tags: joinList(locale, [...now.tags]),
    reviewOn: now.reviewOn && formatDate(locale, now.reviewOn, 'long'),
    file: now.file?.fileName ?? '',
    links: joinList(locale, links.flatMap((l) => (l.reads && l.label ? [l.label] : []))),
  };
  return useStands<Written>(form.correction, Object.fromEntries((Object.keys(said) as (keyof Written)[]).map((key) => [key, { label: bare(labels[key]), said: said[key].trim() || null }])) as NamedFields<Written>);
}

export function ItemFields({ form, tags, stands }: { form: ItemForm; /** The tags in use. */ tags: string[]; stands?: Stands<Written> }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).add;
  const labels = useLabels(form.kind);
  const { kind, typed, type } = form;
  const field = (key: Exclude<keyof Typed, 'tags' | 'reviewOn'>, most: number, { help, ...more }: { help?: string; kind?: 'lines' | 'email'; error?: string | null } = {}) => (
    <View key={key}>
      <Field label={labels[key]} value={typed[key]} onChange={(text) => type({ [key]: text.slice(0, most) })} help={stands?.help(key) ?? help} {...more} />
      {stands?.under(key, true)}
    </View>
  );
  const part = (key: 'tags' | 'reviewOn' | 'links' | 'file', of: ReactNode) => (
    <View key={key}>
      {of}
      {stands?.under(key)}
    </View>
  );
  const { title, body, short, askAbout } = KNOWLEDGE_LIMITS;
  return (
    <View style={{ gap: 24 }}>
      <Brought of={form.correction} changed={form.correction.clashes.length > 0} />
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
      {kind === 'template_file' ? [part('file', <TemplateFile form={form} />), field('title', title), field('body', body.template_file, { kind: 'lines' })] : null}
      {part('tags', <TagsField form={{ of: typed, put: type }} tags={{ project: [], organisation: tags }} />)}
      {form.reviewed ? part('reviewOn', <DayField label={labels.reviewOn} help={w.reviewHelp} value={typed.reviewOn} onChange={(reviewOn) => type({ reviewOn })} />) : null}
      {form.linked ? part('links', <Files form={form} />) : null}
    </View>
  );
}

/** The template itself. It is sent as soon as it is chosen, and names the item where nothing did. */
function TemplateFile({ form }: { form: ItemForm }) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale).add;
  const land = useLanding();
  const tell = useTell();
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const send = async (picked: PickedFile | null) => {
    if (!picked) return;
    setError(null);
    setSending(picked.name);
    const sent = await uploadTemplate(picked);
    setSending(null);
    if ('error' in sent) return setError(whyNotTaken(m, { tooLarge: w.tooLarge, failed: w.noFile }, sent.error, sent.refused));
    const { kept } = sent;
    // It may take a while: a name given meanwhile stays.
    form.type((now) => ({ file: kept, ...(now.title.trim() ? null : { title: kept.fileName.replace(/\.[a-z0-9]+$/i, '') }) }));
    tell(kept.fileName);
    land('template');
  };
  const choose = () => void pickDocument(['*/*']).then(send);
  const name = form.typed.file?.fileName;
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
            {error}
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
  const rest = useRest();
  const files = useQuery(trpc.knowledge.linkable.queryOptions());
  // Those that were chosen when the list came stay first, so none moves under the finger.
  const { links } = form.typed;
  const [first] = useState(() => new Set(links.map((l) => l.id)));
  if (!files.data) return null;
  const sorted = [...files.data.files].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
  const shown = all ? sorted : sorted.slice(0, Math.max(FILES, first.size));
  const cut = all ? shownOfLine(locale, sorted.length, files.data.count) : null;
  const flip = (file: string) => form.type({ links: links.some((l) => l.id === file) ? links.filter((l) => l.id !== file) : [...links, { type: 'source_document', id: file }] });
  const full = links.length >= KNOWLEDGE_LIMITS.links;
  return (
    <Named title={w.add.links} note={sorted.length ? w.add.linksNote : w.add.noLinks}>
      <View id={id}>
        {sorted.length ? <Ticks label={w.add.links} of={shown.map((f) => ({ id: f.id, words: f.title, record: true, note: f.project, on: links.some((l) => l.id === f.id), off: full && !links.some((l) => l.id === f.id) }))} onFlip={flip} /> : null}
      </View>
      {shown.length < sorted.length ? (
        <Acts>
          <Act small opens={{ id, open: false }} onPress={() => rest(`tick:${sorted[shown.length]!.id}`, () => setAll(true))}>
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
