/**
 * What an item of each kind is made of, as it is typed: only its own kind's fields, its tags, the day it is checked again and
 * the files it goes with. What is typed is kept until it is saved, also when the panel is closed.
 */
import { useId, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { KNOWLEDGE_FIELDS, KNOWLEDGE_LIMITS, REVIEWED_KINDS, type KnowledgeInput, type KnowledgeKind, type KnowledgeLink } from '@almodeer/domain';
import { allOf, knowledgePageWords, shownOfLine } from '@almodeer/i18n';
import { dropped } from '../../documents/AddPanel';
import { Named, TagsField, Ticks } from '../../documents/FileFields';
import { Act, Acts, DayField, Field, Loading, useLanding, useLook, useRest, useTell, Words } from '../../kit';
import { Chosen, DropPlace } from '../../kit/sheet';
import { pickDocument, type PickedFile } from '../../lib/files';
import { useTRPC } from '../../lib/trpc';
import { useDraft } from '../../task/drafts';
import type { ItemDetail } from '../data';
import { fieldOf } from './Things';
import { uploadTemplate, type Stored } from './upload';
import { EMPTY, fieldsOf, lacks, type Typed } from './ways';

/** How many files are offered before the rest are asked for. */
const FILES = 4;

interface Written {
  typed: Typed;
  file: Stored | null;
  links: KnowledgeLink[];
}

/** What the item holds now, for whoever changes it. */
function writtenOf({ item, links }: ItemDetail): Written {
  const text = (key: string) => fieldOf(item, key) ?? '';
  return {
    typed: { title: item.title, body: item.body, english: text('english'), arabic: text('arabic'), organisation: text('organisation'), roleTitle: text('roleTitle'), email: text('email'), phone: text('phone'), askAbout: text('askAbout'), client: text('client'), tags: item.tags, reviewOn: item.reviewOn ?? '' },
    file: null,
    links: links.flatMap((l) => (l.reads && l.targetId ? [{ type: l.type, id: l.targetId }] : [])),
  };
}

export function useItemForm(kind: KnowledgeKind, detail: ItemDetail | null) {
  const [draft, write] = useDraft(`library:${detail?.item.id ?? `new:${kind}`}`);
  const start: Written = detail ? writtenOf(detail) : { typed: EMPTY, file: null, links: [] };
  const now: Written = draft ? (JSON.parse(draft) as Written) : start;
  const { typed, file, links } = now;
  const put = (some: Partial<Written>) => write(JSON.stringify({ ...now, ...some }));
  const reviewed = REVIEWED_KINDS.includes(kind);
  const linked = kind === 'guide' || kind === 'client_question';
  const inputOf = (of: Written): KnowledgeInput => ({
    kind,
    title: kind === 'term' ? of.typed.english.trim() || of.typed.arabic.trim() : of.typed.title.trim(),
    body: kind === 'contact' ? '' : of.typed.body.trim(),
    fields: fieldsOf(kind, of.typed, of.file ?? (detail ? { ...detail.item.fields } : null)),
    tags: [...of.typed.tags],
    reviewOn: reviewed ? of.typed.reviewOn || null : null,
    links: linked ? of.links : [],
  });
  const { email, phone } = KNOWLEDGE_FIELDS.contact.shape;
  return {
    kind,
    typed,
    file,
    links,
    reviewed,
    linked,
    put,
    type: (some: Partial<Typed>) => put({ typed: { ...typed, ...some } }),
    lacks: lacks(kind, typed, file !== null || detail !== null),
    wrong: { email: kind === 'contact' && !!typed.email.trim() && !email.safeParse(typed.email.trim()).success, phone: kind === 'contact' && !!typed.phone.trim() && !phone.safeParse(typed.phone.trim()).success },
    input: inputOf(now),
    was: inputOf(start),
    /** What was typed has been kept, or let go. */
    done: () => write(''),
  };
}
export type ItemForm = ReturnType<typeof useItemForm>;

export function ItemFields({ form, tags, had }: { form: ItemForm; /** The tags in use. */ tags: string[]; /** The template file it holds now. */ had?: string | null }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).add;
  const { kind, typed, type } = form;
  const field = (key: Exclude<keyof Typed, 'tags' | 'reviewOn'>, label: string, most: number, more: { help?: string; kind?: 'lines' | 'email'; error?: string | null; focused?: boolean } = {}) => (
    <Field key={key} label={label} value={typed[key]} onChange={(text) => type({ [key]: text.slice(0, most) })} {...more} />
  );
  const { title, body, short, askAbout } = KNOWLEDGE_LIMITS;
  return (
    <View style={{ gap: 24 }}>
      {kind === 'guide' ? [field('title', w.name, title), field('body', w.body, body.guide, { kind: 'lines', help: w.bodyHelp })] : null}
      {kind === 'term' ? [field('english', w.english, 120), field('arabic', w.arabic, 120), field('body', w.meaning, body.term, { kind: 'lines' })] : null}
      {kind === 'contact'
        ? [
            field('title', w.person, title),
            field('organisation', w.organisation, short),
            field('askAbout', w.ask, askAbout, { help: w.askHelp }),
            field('roleTitle', w.role, short),
            field('email', w.email, 254, { kind: 'email', error: form.wrong.email ? w.badEmail : null }),
            field('phone', w.phone, 40, { error: form.wrong.phone ? w.badPhone : null }),
          ]
        : null}
      {kind === 'client_question' ? [field('title', w.question, title, { kind: 'lines' }), field('client', w.client, short), field('body', w.answer, body.client_question, { kind: 'lines' })] : null}
      {kind === 'template_file' ? [<TemplateFile key="file" form={form} had={had ?? null} />, field('title', w.name, title), field('body', w.describe, body.template_file, { kind: 'lines' })] : null}
      <TagsField form={{ of: { tags: [...typed.tags] }, put: type }} tags={{ project: [], organisation: tags }} />
      {form.reviewed ? <DayField label={w.review} help={w.reviewHelp} value={typed.reviewOn} onChange={(reviewOn) => type({ reviewOn })} /> : null}
      {form.linked ? <Files form={form} /> : null}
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
    form.put({ file: kept, typed: { ...form.typed, title: form.typed.title.trim() || kept.fileName.replace(/\.[a-z0-9]+$/i, '') } });
    tell(kept.fileName);
    land('template');
  };
  const choose = () => void pickDocument(['*/*']).then(send);
  const name = form.file?.fileName ?? had;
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
  const rest = useRest();
  const files = useQuery(trpc.knowledge.linkable.queryOptions());
  // Those that were chosen when the list came stay first, so none moves under the finger.
  const [first] = useState(() => new Set(form.links.map((l) => l.id)));
  if (!files.data) return null;
  const sorted = [...files.data.files].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
  const shown = all ? sorted : sorted.slice(0, Math.max(FILES, first.size));
  const cut = all ? shownOfLine(locale, sorted.length, files.data.count) : null;
  const flip = (file: string) => form.put({ links: form.links.some((l) => l.id === file) ? form.links.filter((l) => l.id !== file) : [...form.links, { type: 'source_document', id: file }] });
  const full = form.links.length >= KNOWLEDGE_LIMITS.links;
  return (
    <Named title={w.add.links} note={sorted.length ? w.add.linksNote : w.add.noLinks}>
      <View id={id}>
        {sorted.length ? <Ticks label={w.add.links} of={shown.map((f) => ({ id: f.id, words: f.title, record: true, note: f.project, on: form.links.some((l) => l.id === f.id), off: full && !form.links.some((l) => l.id === f.id) }))} onFlip={flip} /> : null}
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
