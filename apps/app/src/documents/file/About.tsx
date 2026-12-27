/** What is known of a file, beside its pages, in the order people ask: who can see it, what it is, where it is used, how it came here. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { documentsPageWords, fileSize, filePageWords, formatNumber, interpolate, isolate, isolateName, slipDay } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import type { ArchiveFile } from '../../archive/data';
import { packName } from '../../closure/paper/facts';
import { Stone } from '../../drawings';
import { Act, Acts, Row, Rows, useLook, Words, type Press } from '../../kit';
import { SaidOf, useSaidOf } from '../../conversation/SaidOf';
import type { Seer } from './seers';
import { SeerFace } from './SeerFace';

export type Changing = 'seers' | 'words' | 'tags' | 'details' | 'state' | 'version';

export const formatOf = (contentType: string | null) =>
  !contentType
    ? ('other' as const)
    : contentType === 'application/pdf'
      ? ('pdf' as const)
      : contentType.includes('wordprocessingml')
        ? ('word' as const)
        : contentType.includes('spreadsheetml')
          ? ('excel' as const)
          : contentType.includes('presentationml')
            ? ('powerpoint' as const)
            : contentType.startsWith('image/')
              ? ('picture' as const)
              : ('other' as const);

function Known({ title, acts, children }: { title: string; acts?: ReactNode; children: ReactNode }) {
  return (
    <View>
      <Words as="name" heading={2}>
        {title}
      </Words>
      <View style={{ marginTop: 8 }}>{children}</View>
      {acts ? <Acts>{acts}</Acts> : null}
    </View>
  );
}

const Mute = ({ children }: { children: string }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

function WhoSees({ seers, onChange }: { seers: readonly Seer[]; onChange: (() => void) | null }) {
  const { locale } = useLook();
  const w = filePageWords(locale).who;
  const on = seers.filter((s) => s.sees);
  return (
    <Known title={w.title} acts={onChange ? <Act small landing="seers" onPress={onChange}>{w.change}</Act> : null}>
      {on.length ? (
        <View role="list" style={{ rowGap: 12, marginBottom: 8 }}>
          {on.map((s) => (
            <View key={s.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
              <SeerFace of={s} />
              <View style={{ flexShrink: 1 }}>
                <Words as="note" weight="600" record={s.record}>
                  {s.name}
                </Words>
                {s.note ? <Mute>{s.note}</Mute> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <Mute>{on.length ? w.managers : w.only}</Mute>
    </Known>
  );
}

function WhatItIs({ f, today, onWords, onTags }: { f: ArchiveFile; today: string; onWords: (() => void) | null; onTags: (() => void) | null }) {
  const { c, locale, m } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).what;
  const kind = page.what[f.kind as keyof typeof page.what] ?? m.documentKinds[f.kind as keyof typeof m.documentKinds];
  const about = [kind, f.stage ? interpolate(w.stage, { stage: page.stages[f.stage] }) : null, f.datedOn ? interpolate(w.dated, { date: slipDay({ locale, today }, f.datedOn) }) : null].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
  const unread = f.textState === 'scan' ? w.scan : f.textState === 'image' ? w.picture : null;
  return (
    <Known
      title={w.title}
      acts={
        onWords && onTags ? (
          <>
            <Act small landing="tags" onPress={onTags}>
              {f.tags.length ? w.changeTags : w.addTag}
            </Act>
            <Act small landing="words" onPress={onWords}>
              {f.description ? w.words : w.say}
            </Act>
          </>
        ) : null
      }
    >
      {f.description ? <Words record="whole">{f.description}</Words> : onWords ? <Mute>{w.none}</Mute> : null}
      <View style={{ marginTop: f.description || onWords ? 4 : 0 }}>
        <Mute>{about}</Mute>
        {unread ? <Mute>{onTags && !f.tags.length ? `${unread} ${w.tagHelps}` : unread}</Mute> : null}
      </View>
      {f.tags.length ? (
        <View role="list" aria-label={w.tags} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {f.tags.map((tag) => (
            <View key={tag} role="listitem" style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: corners.field, backgroundColor: c.fill, maxWidth: '100%' }}>
              <Words as="note" record={1}>
                {tag}
              </Words>
            </View>
          ))}
        </View>
      ) : null}
    </Known>
  );
}

/** How far a pack that holds it has got, by its day where there is one. */
function packStands(f: ArchiveFile['packs'][number], w: ReturnType<typeof filePageWords>['used'], day: (on: string) => string): string {
  if (f.state === 'draft' || f.state === 'approved') return w.notSent;
  if (f.state === 'returned' && f.answeredOn) return interpolate(w.returned, { date: day(f.answeredOn) });
  if ((f.state === 'accepted' || f.state === 'signed') && f.answeredOn) return interpolate(w.handed, { date: day(f.answeredOn) });
  return f.sentOn ? interpolate(w.sent, { date: day(f.sentOn) }) : w.notSent;
}

interface Used {
  key: string;
  name: string;
  /** A name somebody gave it. */
  record?: boolean;
  note: string;
  open: Press;
}

function WhereUsed({ of }: { of: readonly Used[] }) {
  const { locale } = useLook();
  const w = filePageWords(locale).used;
  return (
    <Known title={w.title}>
      <View style={{ marginTop: -6 }}>
        <Rows label={w.title}>
          {of.map((u) => (
            <Row key={u.key} name={u.record ? u.name : <>{u.name}</>} note={u.note} open={u.open} caret />
          ))}
        </Rows>
      </View>
    </Known>
  );
}

function HowItCame({ f, today, onVersion }: { f: ArchiveFile; today: string; onVersion: (() => void) | null }) {
  const { locale } = useLook();
  const page = documentsPageWords(locale);
  const w = filePageWords(locale).came;
  const day = (on: string) => slipDay({ locale, today }, on);
  const by = (words: string, name: string) => interpolate(words, { name: isolateName(locale, name) });
  const at = f.versions.find((v) => v.id === f.id)?.number ?? 1;
  const others = f.versions.filter((v) => v.id !== f.id);
  const { lifecycle } = f;
  const steps = [
    f.addedOn ? { words: f.addedBy ? by(w.added, f.addedBy) : w.addedNobody, on: f.addedOn } : null,
    f.lifecycleBy && f.lifecycleOn && lifecycle !== 'on_task' && lifecycle !== 'in_conversation' && lifecycle !== 'cancelled' ? { words: by(lifecycle === 'replaced' ? w.replaced : w.marked[lifecycle], f.lifecycleBy), on: f.lifecycleOn } : null,
  ].filter((s) => s !== null);
  const { formats } = filePageWords(locale);
  return (
    <Known title={w.title} acts={onVersion ? <Act small landing="version" onPress={onVersion}>{w.add}</Act> : null}>
      <View role="list">
        {steps.map((s) => (
          <View key={s.words} role="listitem" style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 7, paddingVertical: 6 }}>
            <View style={{ marginTop: 6 }}>
              <Stone state="done" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Mute>{s.words}</Mute>
              <Mute>{day(s.on)}</Mute>
            </View>
          </View>
        ))}
      </View>
      <Mute>{f.size === null ? `${interpolate(w.other, { k: formatNumber(locale, at) })}${locale === 'ar' ? '، ' : ', '}${formats[formatOf(f.contentType)]}` : interpolate(w.is, { k: formatNumber(locale, at), format: formats[formatOf(f.contentType)], size: fileSize(locale, f.size) })}</Mute>
      {others.length ? (
        <View style={{ marginTop: 6 }}>
          <Rows label={w.others}>
            {others.map((v) => (
              <Row
                key={v.id}
                name={<>{interpolate(w.other, { k: formatNumber(locale, v.number) })}</>}
                note={[page.state[v.lifecycle], v.addedOn ? interpolate(w.since, { date: day(v.addedOn) }) : null].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')}
                open={{ href: `/plan/documents/${v.id}` }}
                caret
              />
            ))}
          </Rows>
        </View>
      ) : null}
    </Known>
  );
}

export function About({ f, seers, noSeers, today, two, onChange, onTask }: { f: ArchiveFile; seers: readonly Seer[] | null; /** What stands in their place while they are read, or where they couldn't be. */ noSeers: ReactNode; today: string; /** In two columns, where it stands under the pages on a tablet. */ two: boolean; onChange: ((what: Changing) => void) | null; onTask: (id: string) => void }) {
  const { locale } = useLook();
  const w = filePageWords(locale).used;
  const day = (on: string) => slipDay({ locale, today }, on);
  const newest = f.versions.at(-1)?.id === f.id || !f.versions.length;
  const { signedCopyOf, fromTask } = f;
  const used: Used[] = [
    ...f.packs.map((p) => ({ key: p.id, name: packName(locale, p.number), note: packStands(p, w, day), open: { href: `/report/stages/closure/${p.id}` } })),
    ...(signedCopyOf ? [{ key: signedCopyOf.id, name: interpolate(w.signed, { paper: isolate(signedCopyOf.label) }), note: '', open: { href: `/plan/documents/outgoing/${signedCopyOf.id}` } }] : []),
    ...(fromTask ? [{ key: fromTask.id, name: fromTask.name, record: true, note: w.task, open: { onPress: () => onTask(fromTask.id) } }] : []),
  ];
  const talk = useSaidOf({ type: 'source_document', id: f.id }, f.fromConversation);
  const on = (what: Changing) => (onChange ? () => onChange(what) : null);
  const parts = [
    seers ? (
      <WhoSees key="who" seers={seers} onChange={on('seers')} />
    ) : noSeers ? (
      <Known key="who" title={filePageWords(locale).who.title}>
        {noSeers}
      </Known>
    ) : null,
    <WhatItIs key="what" f={f} today={today} onWords={on('words')} onTags={on('tags')} />,
    used.length ? <WhereUsed key="used" of={used} /> : null,
    talk ? (
      <Known key="talk" title={talk.w.title}>
        <SaidOf of={talk} />
      </Known>
    ) : null,
    <HowItCame key="came" f={f} today={today} onVersion={newest ? on('version') : null} />,
  ].filter((p) => p !== null);
  if (!two) return <View style={{ rowGap: 32 }}>{parts}</View>;
  return (
    <View style={{ flexDirection: 'row', columnGap: 40 }}>
      {[0, 1].map((side) => (
        <View key={side} style={{ flex: 1, minWidth: 0, rowGap: 32 }}>
          {parts.filter((_, i) => i % 2 === side)}
        </View>
      ))}
    </View>
  );
}
