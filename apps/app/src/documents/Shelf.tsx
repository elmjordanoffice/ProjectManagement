/** Every file on its shelf: a small project's by whose they are, a larger one's by what they are. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { PLAN_KINDS } from '@almodeer/domain';
import { documentsPageWords, fileMonth, fileOn, fileOnLines, formatNumber, interpolate, namesItsDay, plansLine, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Acts, Heading, Lands, useLook, usePage, useRest, Words, type Press } from '../kit';
import { Cover, Filed, FiledRow, fit } from '../kit/sheet';
import { inOrder, monthsOf, shelvesOf, upTo, type Held, type Shelf } from './held';
import type { Shelved } from './useShelf';

export interface OnShelf {
  of: Shelved;
  /** Where a file opens; null where it holds nothing for this reader. */
  open: (f: Held) => Press | null;
}

/** The covers of a line: how many stand on it, and how wide each is. On a phone, or in large letters, they are rows. */
function useLine() {
  const { layout, scale } = useLook();
  const { width } = usePage();
  const rows = layout === 'phone' || scale >= 1.5;
  return { rows, ...fit(width, (layout === 'tablet' ? 112 : 158) * Math.max(1, scale * 0.9), LINE), total: width };
}
const LINE = 20;
/** As wide as so many covers of a line. */
const across = (files: number, n: number, width: number): number | '100%' => (files >= n ? '100%' : Math.floor(width) * files + LINE * (files - 1));

/** A cover this narrow has no room under it for a month's whole name. */
const NARROW = 150;

/** `under`: the heading they stand under, which a file whose state it names doesn't say again. */
function useNotes(of: Shelved, { brief = false, under }: { brief?: boolean; under?: string | undefined } = {}) {
  const { locale } = useLook();
  const at = { locale, today: of.today };
  const w = documentsPageWords(locale);
  /** Its state with no day: it has none yet, or its name says it. */
  const plain = (f: Held): string | null => (f.toGo ? w.state[f.toGo] : namesItsDay(f.name, f.on) ? w.state[f.state] : null);
  const lines = (f: Held): readonly string[] => {
    const state = plain(f);
    if (under === w.state[f.state]) return [slipDay(at, f.on, brief)];
    return state ? [state] : fileOnLines(at, f.state, f.on, brief);
  };
  return {
    lines: (f: Held): readonly string[] => (f.shared ? lines(f) : [w.reading.notShared]),
    line: (f: Held): readonly string[] => (f.shared ? [...(f.about ? [f.about] : []), under === w.state[f.state] ? slipDay(at, f.on) : (plain(f) ?? fileOn(at, f.state, f.on))] : [w.reading.notShared]),
  };
}

export function Files({ of, open, files, under }: OnShelf & { files: readonly Held[]; under?: string }) {
  const { rows, width } = useLine();
  const { c, scale } = useLook();
  const notes = useNotes(of, { brief: width < NARROW * scale, under });
  if (rows) {
    return (
      <View role="list">
        {files.map((f, i) => (
          <Lands key={f.id} at={`file:${f.id}`} role="listitem" style={i ? { borderTopWidth: 1, borderTopColor: c.hair } : null}>
            <FiledRow cover={() => <Cover {...of.cover(f)} photo={f.photo} width={56} />} name={f.name} record={f.record} notes={notes.line(f)} to={open(f)} />
          </Lands>
        ))}
      </View>
    );
  }
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: LINE, rowGap: 24 }}>
      {files.map((f) => (
        <Lands key={f.id} at={`file:${f.id}`} role="listitem">
          <Filed width={Math.floor(width)} cover={() => <Cover {...of.cover(f)} photo={f.photo} width={Math.floor(width)} peek />} name={f.name} record={f.record} notes={notes.lines(f)} heard={f.shared ? f.about : null} to={open(f)} />
        </Lands>
      ))}
    </View>
  );
}

/** How many of a kind stand on its shelf before the rest are a press away. */
const MOST = 6;

/** Groups under each other, or beside each other where they are small. */
function Groups({ children }: { children: ReactNode }) {
  const { layout } = useLook();
  const { rows } = useLine();
  return <View style={{ flexDirection: rows ? 'column' : 'row', flexWrap: rows ? 'nowrap' : 'wrap', columnGap: LINE, rowGap: layout === 'phone' ? 36 : 44 }}>{children}</View>;
}

/** The files of one kind, stage or month, with how many there are. A small group is as wide as its files. */
function Group({ of, open, name, count, files, end }: OnShelf & { name: string; count: number; files: readonly Held[]; end?: ReactNode }) {
  const { locale } = useLook();
  const { rows, n, width } = useLine();
  return (
    <View role="region" aria-label={name} style={{ width: rows || count > MOST ? '100%' : across(Math.max(2, files.length), n, width) }}>
      <View style={{ marginBottom: rows ? 4 : 14 }}>
        <Heading size="name" end={end}>
          {name}
          {count ? (
            <Words weight="500" tone="mute">
              {'  '}
              {formatNumber(locale, count)}
            </Words>
          ) : null}
        </Heading>
      </View>
      {files.length ? (
        <Files of={of} open={open} files={files} under={name} />
      ) : (
        <Words as="note" tone="mute">
          {documentsPageWords(locale).nothing}
        </Words>
      )}
    </View>
  );
}

/** By what they are, or by stage. */
export function Shelves({ of, open, files, by, onAll }: OnShelf & { files: readonly Held[]; by: 'kind' | 'stage'; onAll: (id: Shelf | string) => void }) {
  const { layout, locale } = useLook();
  const { rows, n } = useLine();
  const w = documentsPageWords(locale);
  const names: Record<string, string> = by === 'kind' ? w.kinds : w.stages;
  return (
    <Groups>
      {shelvesOf(files, by, layout === 'tablet').map(({ id, files: all }) => {
        const shown = all.length > MOST ? all.slice(0, rows ? 3 : Math.max(3, n)) : all;
        const every = interpolate(w.all, { count: formatNumber(locale, all.length) });
        return (
          <Group
            key={id}
            of={of}
            open={open}
            name={names[id]!}
            count={all.length}
            files={shown}
            end={
              all.length > shown.length ? (
                <Act small landing={`all:${id}`} onPress={() => onAll(id)} said={`${every}: ${names[id]}`}>
                  {every}
                </Act>
              ) : undefined
            }
          />
        );
      })}
    </Groups>
  );
}

/** Our own plans are told apart by their names, not by their pages, so they are rows: the page small, its name and its day. */
function Plans({ of, open, files }: OnShelf & { files: readonly Held[] }) {
  const { c, layout, locale, scale } = useLook();
  const { width } = usePage();
  const w = documentsPageWords(locale);
  const notes = useNotes(of);
  const n = layout === 'phone' || scale >= 1.5 ? 1 : width >= 900 ? 3 : 2;
  const gap = 32;
  const now = files.filter((f) => f.state !== 'replaced');
  return (
    <View>
      <Heading end={<Act small href="/plan/plans">{w.shelf.charter}</Act>}>{w.shelf.plans}</Heading>
      <Words as="note" tone="mute" style={{ marginTop: 4 }}>
        {plansLine(locale, now.filter((f) => f.state === 'approved').length, now.filter((f) => f.state === 'draft').length)}
      </Words>
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, marginTop: 16 }}>
        {files.map((f) => (
          <View key={f.id} role="listitem" style={{ width: n === 1 ? '100%' : Math.floor((width - (n - 1) * gap) / n), borderTopWidth: 1, borderTopColor: c.hair }}>
            <FiledRow high={80} cover={() => <Cover {...of.cover(f)} width={40} />} name={f.name} notes={notes.line(f)} to={open(f)} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** The order Charter and plans has them in. */
const planAt = (f: Held) => PLAN_KINDS.findIndex((kind) => kind === f.item.subKind);

/** A small project's files: our plans, what went out, the rest, and what was sent in the conversation. */
export function SmallShelf({ of, open, files, manages }: OnShelf & { files: readonly Held[]; manages: boolean }) {
  const { layout, locale } = useLook();
  const w = documentsPageWords(locale);
  const plans = files.filter((f) => f.shelf === 'plans').sort((a, b) => planAt(a) - planAt(b) || (b.item.version ?? 0) - (a.item.version ?? 0));
  const ours = files.filter((f) => f.item.type === 'outgoing');
  const waiting = inOrder(ours.filter((f) => f.state === 'draft' || f.toGo));
  const gone = inOrder(ours.filter((f) => !waiting.includes(f)));
  const rest = inOrder(files.filter((f) => f.shelf !== 'plans' && f.shelf !== 'talk' && f.item.type !== 'outgoing'));
  const talk = inOrder(files.filter((f) => f.shelf === 'talk'));
  const { rows, n, width } = useLine();
  // Short groups share a line, each as wide as its files.
  const part = (title: string, all: readonly Held[], none?: string): ReactNode =>
    all.length || none ? (
      <View key={title} style={rows || !all.length ? { width: '100%' } : { width: across(Math.max(2, all.length), n, width) }}>
        <Heading>{title}</Heading>
        <View style={{ marginTop: all.length ? 16 : 6 }}>{all.length ? <Files of={of} open={open} files={all} under={title} /> : <Words tone="mute">{none}</Words>}</View>
      </View>
    ) : null;
  return (
    <View style={{ gap: layout === 'phone' ? 36 : 44 }}>
      {plans.length ? <Plans of={of} open={open} files={plans} /> : null}
      <View style={{ flexDirection: rows ? 'column' : 'row', flexWrap: rows ? 'nowrap' : 'wrap', columnGap: LINE, rowGap: layout === 'phone' ? 36 : 44 }}>
        {part(w.shelf.waiting, waiting)}
        {part(w.shelf.sent, gone, manages ? w.shelf.nothingSent : undefined)}
        {part(w.shelf.other, rest)}
        {part(w.kinds.talk, talk)}
      </View>
    </View>
  );
}

/** The newest first, month by month: a few lines, and then the rest. */
export function Newest({ of, open, files, all, onAll }: OnShelf & { files: readonly Held[]; all: boolean; onAll: () => void }) {
  const { locale } = useLook();
  const { rows, n } = useLine();
  const w = documentsPageWords(locale);
  const months = monthsOf(files);
  const sorted = months.flatMap((m) => m.files);
  const most = upTo(months, rows ? 12 : n * 3, rows ? 4 : n);
  const shown = all || sorted.length <= most + 1 ? sorted : sorted.slice(0, most);
  const rest = useRest();
  return (
    <View style={{ gap: 28 }}>
      <Groups>
        {months
          .map((m) => ({ ...m, here: m.files.filter((f) => shown.includes(f)) }))
          .filter((m) => m.here.length)
          .map((m) => (
            <Group key={m.month} of={of} open={open} name={fileMonth({ locale, today: of.today }, m.month)} count={m.files.length} files={m.here} />
          ))}
      </Groups>
      {shown.length < sorted.length ? (
        <Acts>
          <Act onPress={() => rest(`file:${sorted[shown.length]!.id}`, onAll)}>{pluralise(locale, w.rest, sorted.length - shown.length)}</Act>
        </Acts>
      ) : null}
    </View>
  );
}
