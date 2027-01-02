/** What is said of a file that is only kept: what it is, its words, its date, its state, its tags, and who reads it. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ARCHIVE_FILE_KINDS, defaultLifecycle, FILE_LIFECYCLES_SET, MAX_DESCRIPTION, MAX_TAG_LENGTH, suggestTags, type ArchiveFileKind, type SettableLifecycle } from '@almodeer/domain';
import { documentsPageWords, interpolate } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Choices, DayField, edge, Field, Lands, OWN_INKS, PickField, Second, Target, useLanding, useLook, Words } from '../kit';
import { dayOrNone } from '../lib/dates';
import { Icon } from '../ui/Icon';
import { CheckIcon, XIcon } from '../ui/icons';
import { tagStops, type Tagged } from './tags';

export const ROLES = ['team', 'sponsor', 'observer'] as const;
export type Role = (typeof ROLES)[number];
/** A signed copy is added beside the paper it is a copy of, never by itself. */
const KINDS = ARCHIVE_FILE_KINDS.filter((k) => k !== 'signed_copy');

export interface KeptFields {
  kind: ArchiveFileKind;
  lifecycle: SettableLifecycle;
  /** Somebody chose its kind, or its state, so the file that comes doesn't. */
  kindChosen: boolean;
  stateChosen: boolean;
  title: string;
  /** The name its file gave it, which nobody typed. */
  named: string;
  /** As it was typed: `day` is what it says. */
  datedOn: string;
  description: string;
  tags: string[];
  /** One that is typed and not added yet. */
  tag: string;
  roles: Role[];
  parties: string[];
}

/**
 * What is said of a file that is about to be kept, a draft under what it is said of (`record`). The file itself is chosen again
 * where the panel was closed. What was only chosen, such as its kind, is there again with the words and not without them.
 */
export function useKeptFields<More extends object = object>(record: string, kind: ArchiveFileKind, known: Partial<KeptFields> = {}, more?: More) {
  const start = { kind, lifecycle: defaultLifecycle(kind), kindChosen: false, stateChosen: false, title: '', named: '', datedOn: '', description: '', tags: [], tag: '', roles: [], parties: [], ...known, ...more } as KeptFields & More;
  const { written, set, change, letGo, done, back } = useForm<KeptFields & More>('file', record, start, {
    holds: ({ title, named, datedOn, description, tags, tag, roles, parties }) => title.trim() !== named.trim() || [datedOn, description, tag].some((typed) => typed.trim() !== '') || [tags, roles, parties].some((all) => all.length > 0),
  });
  return {
    of: written,
    /** The day it is dated, as the server keeps it; undefined while what stands there is no day. */
    day: dayOrNone(written.datedOn),
    put: set,
    /** Goes by what stands there by then, for what comes a while after it was asked for. */
    change,
    letGo,
    done,
    back,
  };
}
export type KeptForm = Pick<ReturnType<typeof useKeptFields>, 'of' | 'put'>;

/** A name over what is chosen under it. */
export function Named({ title, note, children }: { title: string; note?: string | undefined; children: ReactNode }) {
  return (
    <View>
      <Words as="name" heading={3}>
        {title}
      </Words>
      {note ? (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {note}
        </Words>
      ) : null}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

export function KindField({ form: { of, put } }: { form: KeptForm }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale);
  return <PickField label={w.add.what} groups={[KINDS.map((id) => ({ id, words: w.what[id] }))]} chosen={of.kind} onChoose={(kind) => put({ kind, lifecycle: defaultLifecycle(kind), kindChosen: true, stateChosen: false })} />;
}

/** `needed`: it is found by these words alone, so it isn't kept without them. `now`: what it says since somebody else changed it. */
export function WordsField({ form: { of, put }, needed, now, error }: { form: { of: Pick<KeptFields, 'description'>; put: (some: { description: string }) => void }; needed: boolean; now?: string | undefined; error?: string | null }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale).add;
  const help = now ?? (needed ? w.linesHelp : undefined);
  return <Field kind="lines" label={w.lines} {...(help ? { help } : {})} error={error ?? null} value={of.description} onChange={(text) => put({ description: text.slice(0, MAX_DESCRIPTION) })} />;
}

export function StateFields({ form }: { form: KeptForm }) {
  const { m } = useLook();
  return (
    <>
      <DayField label={m.archive.add.date} value={form.of.datedOn} onChange={(datedOn) => form.put({ datedOn })} />
      <StateChoice form={form} />
    </>
  );
}

export function StateChoice({ form: { of, put } }: { form: KeptForm }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale);
  return (
    <View style={{ gap: 8 }}>
      <Words as="note" weight="600">
        {w.columns.state}
      </Words>
      <Choices label={w.columns.state} choices={FILE_LIFECYCLES_SET.map((id) => ({ id, words: w.state[id] }))} chosen={of.lifecycle} onChoose={(lifecycle) => put({ lifecycle, stateChosen: true })} />
    </View>
  );
}

export function ReaderFields({ form: { of, put }, parties }: { form: KeptForm; parties: readonly { id: string; name: string }[] }) {
  const { locale, m } = useLook();
  const w = documentsPageWords(locale).readers;
  const flip = <T extends string>(all: readonly T[], id: T): T[] => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);
  return (
    <Named title={w.title} note={w.note}>
      <Ticks
        label={w.title}
        of={[...ROLES.map((id) => ({ id, words: m.archive.add.roles[id], on: of.roles.includes(id) })), ...parties.map((p) => ({ id: p.id, words: p.name, record: true, on: of.parties.includes(p.id) }))]}
        onFlip={(id) => ((ROLES as readonly string[]).includes(id) ? put({ roles: flip(of.roles, id as Role) }) : put({ parties: flip(of.parties, id) }))}
      />
    </Named>
  );
}

/** Things that can each be on, a line between them, each box beside the first line of its words. `off`: it can't be chosen, and is as grey as a button that can't be pressed. */
export function Ticks({ label, of, onFlip }: { label: string; of: readonly { id: string; words: string; record?: boolean; /** Whose it is, where it is somebody: their face, 32 across. */ face?: ReactNode; on: boolean; off?: boolean; /** Why it is off, or whose it is. */ note?: string | undefined }[]; onFlip: (id: string) => void }) {
  const { c, letters, scale } = useLook();
  const size = 22 * Math.min(scale, 1.3);
  const first = (letters('body').lineHeight - size) / 2;
  return (
    <View role="group" aria-label={label}>
      {of.map(({ id, words, record = false, face, on, off = false, note }, i) => (
        <Lands key={id} at={`tick:${id}`} style={i ? { borderTopWidth: 1, borderTopColor: c.hair } : null}>
          <Target to={{ onPress: () => onFlip(id) }} off={off} role="checkbox" aria-checked={on} style={{ flexDirection: 'row', alignItems: note && !face ? 'flex-start' : 'center', gap: 12, minHeight: 48, paddingVertical: note && !face ? 11 : 8 }}>
            <View style={[{ width: size, height: size, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: note && !face ? first : 0 }, on ? [{ backgroundColor: c.ink }, OWN_INKS] : off ? { backgroundColor: c.fill } : edge(c.control)]}>{on ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.paper} /> : null}</View>
            {face}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Words weight="500" record={record} tone={off ? 'mute' : 'ink'}>
                {words}
              </Words>
              {note ? (
                <Words as="note" tone="mute">
                  {note}
                </Words>
              ) : null}
            </View>
          </Target>
        </Lands>
      ))}
    </View>
  );
}

/** Up to ten tags, none twice. What the project uses is offered first, then what the organisation does. */
export function TagsField({ form: { of, put }, tags }: { form: { of: Tagged; put: (some: { tags?: string[]; tag?: string }) => void }; tags: { project: string[]; organisation: string[] } }) {
  const { c, locale, m, layout } = useLook();
  const w = documentsPageWords(locale).tags;
  const e = m.archive.add.errors;
  const land = useLanding();
  const [wrong, setWrong] = useState<ReturnType<typeof tagStops>>(null);
  const add = (raw: string) => {
    const tag = raw.trim();
    if (!tag) return;
    const why = tagStops(of.tags, tag);
    setWrong(why);
    if (!why) put({ tags: [...of.tags, tag], tag: '' });
  };
  const offered = suggestTags(of.tag, tags.project, tags.organisation, [...of.tags]);
  return (
    <View style={{ gap: 12 }}>
      <Field
        label={w.label}
        help={w.help}
        error={wrong && e[wrong]}
        value={of.tag}
        onChange={(v) => (put({ tag: v.slice(0, MAX_TAG_LENGTH + 1) }), setWrong(null))}
        onSubmit={() => add(of.tag)}
        end={
          of.tag.trim() ? (
            <Act small onPress={() => add(of.tag)}>
              {w.add}
            </Act>
          ) : undefined
        }
      />
      {of.tags.length ? (
        <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {of.tags.map((tag) => (
            <View key={tag} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', paddingStart: 12, borderRadius: corners.field, backgroundColor: c.fill, maxWidth: '100%' }}>
              <Words as="note" record={1} style={{ flexShrink: 1 }}>
                {tag}
              </Words>
              <Target to={{ onPress: () => (put({ tags: of.tags.filter((t) => t !== tag) }), land('tags')) }} aria-label={interpolate(w.remove, { tag })} style={{ width: layout === 'phone' ? 44 : 36, height: layout === 'phone' ? 44 : 36, alignItems: 'center', justifyContent: 'center' }}>
                <Icon icon={XIcon} weight="bold" size={12} color={c.ink} />
              </Target>
            </View>
          ))}
        </View>
      ) : null}
      {offered.length ? (
        <View style={{ gap: 4 }}>
          <Words as="small" tone="mute">
            {w.before}
          </Words>
          <Acts>
            {offered.slice(0, 5).map((tag) => (
              <Second key={tag} small onPress={() => add(tag)}>
                {tag}
              </Second>
            ))}
          </Acts>
        </View>
      ) : null}
    </View>
  );
}
