/**
 * The Library, with the organisation's lessons beside it: one field over all of it, its tags, its kinds. While something is
 * looked for the page is one list of whatever says it.
 */
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View, type TextInput } from 'react-native';
import type { KnowledgeKind } from '@almodeer/domain';
import { foundAbout, joinList, knowledgePageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Col, Cols, Filter, Heading, Showing, Stuck, useFound, useLanding, useLook, usePage, Words } from '../../kit';
import { FindBox, NoCover } from '../../kit/sheet';
import { Target } from '../../kit/Target';
import type { OrgLesson } from '../data';
import { FilterPanel } from './panels';
import { Grid, KindBlock, LARGE, LargeBlock, LessonRows, useKindWords } from './Things';
import type { Address } from './useAddress';
import { found, isNarrowed, KINDS, narrowed, newest, tagsOf, thingsOf, waysToNarrow, WHOLE, type Thing, type ThingKind } from './ways';
import type { LibraryItem } from '../data';

const COLUMNS: Record<'three' | 'two' | 'one', readonly (readonly ThingKind[])[]> = {
  three: [['guide', 'template_file'], ['contact', 'client_question'], ['term', 'lesson']],
  two: [['guide', 'template_file', 'lesson'], ['contact', 'client_question', 'term']],
  one: [['guide', 'template_file', 'contact', 'client_question', 'term', 'lesson']],
};
/** The kinds whose empty pages wait for the first of them. */
const WAIT = ['guide', 'term', 'template_file'] as const;

type Shown = ThingKind | 'due' | 'all';

export interface LibraryProps {
  lessons: readonly OrgLesson[];
  items: readonly LibraryItem[];
  /** The lessons that stand over the Library already, because they fit the open project. */
  above: ReadonlySet<string>;
  today: string;
  address: Address;
  onOpen: (id: string) => void;
  onAdd: (kind: KnowledgeKind | null) => void;
}

export function Library({ lessons, items, above, today, address, onOpen, onAdd }: LibraryProps) {
  const { layout, locale, scale } = useLook();
  const words = knowledgePageWords(locale);
  const w = words.library;
  const kinds = useKindWords();
  const phone = layout === 'phone';
  const land = useLanding();
  const { at, looking, put, type } = address;
  const find = useRef<ComponentRef<typeof TextInput>>(null);
  const [filtering, setFiltering] = useState(false);
  const all = thingsOf(lessons, items);
  const tags = tagsOf(all);
  const ways = waysToNarrow(lessons);
  const canNarrow = Object.values(ways).some((of) => of.length > 0);
  const isWhole = !isNarrowed(at.narrow);
  const due = all.filter((t) => 'item' in t && t.item.due);
  const of = (kind: ThingKind | 'due') => (kind === 'due' ? due : all.filter((t) => t.is === kind));
  const choose = (kind: ThingKind | null) => {
    put({ kind, narrow: WHOLE });
    land('kinds');
  };
  const add = (
    <Act landing="add" onPress={() => onAdd(null)}>
      {w.add}
    </Act>
  );
  const shape = { today, onOpen };

  const hits = looking ? found(all, at.words, at.tag) : [];
  const about = joinList(locale, [at.words.trim(), at.tag].filter((x, i, xs): x is string => !!x && xs.indexOf(x) === i));
  const says = foundAbout(locale, about, hits.length);
  useFound(looking ? about : '', says);

  let body: ReactNode;
  if (looking) {
    body = (
      <View style={{ marginTop: phone ? 32 : 44, gap: 24 }}>
        <Words as="title" heading={1}>
          {says}
        </Words>
        {hits.length ? <Grid of={hits} label={says} labelled {...shape} /> : <Words tone="mute">{words.found.noneHow}</Words>}
        {phone ? (
          <Acts>
            {add}
          </Acts>
        ) : null}
      </View>
    );
  } else if (!all.length) body = <Waits onAdd={onAdd} />;
  else {
    const kind = at.kind && of(at.kind).length ? at.kind : null;
    const listed = kind === 'lesson' ? narrowed(newest(of('lesson')).flatMap((t) => ('lesson' in t ? [t.lesson] : [])), at.narrow) : [];
    const showing = { label: w.kinds, kinds: [{ id: 'all' as const, words: w.everything }, ...KINDS.map((k) => ({ id: k, words: kinds.all(k), count: of(k).length })), { id: 'due' as const, words: w.due, count: due.length }], chosen: kind ?? ('all' as const) };
    const pick = (k: Shown) => put({ kind: k === 'all' ? null : k, narrow: WHOLE });
    body = (
      <>
        {phone ? (
          <View style={{ marginTop: 8 }}>
            <Stuck>
              <Showing groups={[{ ...showing, onChoose: (k) => pick(k as Shown) }]} more={canNarrow ? { words: words.filter.open, on: Object.values(at.narrow).filter(Boolean).length, onPress: () => setFiltering(true) } : undefined} />
            </Stuck>
          </View>
        ) : (
          <View style={{ marginTop: 28 }}>
            <Filter<Shown> {...showing} onChoose={pick} />
          </View>
        )}
        <View style={{ marginTop: phone ? 16 : 32 }}>
          {kind === 'lesson' ? (
            <>
              {isWhole ? null : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 20, marginBottom: 6 }}>
                  <Words as="name" heading={3}>
                    {listed.length ? pluralise(locale, words.found.lessons, listed.length) : words.filter.none}
                  </Words>
                  <Act small onPress={() => (put({ narrow: WHOLE }), land('filter'))}>
                    {words.filter.clear}
                  </Act>
                </View>
              )}
              <LessonRows of={listed} label={kinds.all('lesson')} today={today} />
            </>
          ) : kind ? (
            <Grid of={kind === 'due' ? due : newest(of(kind))} label={kind === 'due' ? w.due : kinds.all(kind)} labelled={kind === 'due'} {...shape} />
          ) : (
            <Everything of={of} above={above} lessons={lessons.length} onKind={choose} {...shape} />
          )}
        </View>
      </>
    );
  }

  return (
    <View>
      {looking ? null : (
        <View style={{ marginBottom: 14 }}>
          <Heading>{w.title}</Heading>
        </View>
      )}
      {all.length ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: scale >= 1.5 ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 20, rowGap: 12 }}>
            <FindBox ref={find} words={{ label: w.find, hint: w.hint, short: w.short, clear: w.clear }} value={at.words} onChange={type} />
            {canNarrow && !looking && !phone ? (
              <Act small landing="filter" on={!isWhole} onPress={() => setFiltering(true)}>
                {isWhole ? words.filter.open : words.filter.on}
              </Act>
            ) : null}
            {phone ? null : <View style={{ marginStart: 'auto' }}>{add}</View>}
          </View>
          {tags.length ? (
            <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', columnGap: 22, marginTop: 10 }}>
              {phone ? null : (
                <Words as="note" tone="mute">
                  {w.tags}
                </Words>
              )}
              <View style={{ flexShrink: 1 }}>
                <Filter small label={w.tags} kinds={tags.map((tag) => ({ id: tag, words: tag }))} chosen={at.tag ?? ''} onChoose={(tag) => put({ tag: tag === at.tag ? null : tag })} />
              </View>
            </View>
          ) : null}
        </>
      ) : null}
      {body}
      {phone && !looking && all.length ? (
        <View style={{ marginTop: 36 }}>
          <Acts>{add}</Acts>
        </View>
      ) : null}
      {filtering ? <FilterPanel lessons={lessons} now={at.narrow} onNarrow={(narrow) => (put({ kind: 'lesson', narrow }), setFiltering(false))} onClose={() => setFiltering(false)} /> : null}
    </View>
  );
}

/** Every kind that holds something, each in a place of its own. */
function Everything({ of, above, lessons, onKind, ...shape }: { of: (kind: ThingKind) => Thing[]; above: ReadonlySet<string>; lessons: number; onKind: (kind: ThingKind) => void; today: string; onOpen: (id: string) => void }) {
  const { layout, locale } = useLook();
  const { wide } = usePage();
  const w = knowledgePageWords(locale).library;
  const phone = layout === 'phone';
  if (KINDS.some((k) => of(k).length > LARGE))
    return (
      <Cols apart={40}>
        {KINDS.filter((k) => of(k).length).map((k) => (
          <Col key={k} of={4} narrow={6}>
            <LargeBlock kind={k} of={of(k)} onOpen={shape.onOpen} onAll={() => onKind(k)} />
          </Col>
        ))}
      </Cols>
    );
  const columns = COLUMNS[phone ? 'one' : wide ? 'three' : 'two'].map((kinds) => kinds.filter((k) => of(k).length)).filter((kinds) => kinds.length);
  const shown = of('lesson').filter((t) => above.has(t.id)).length;
  return (
    <Cols apart={40}>
      {columns.map((kinds) => (
        <Col key={kinds[0]} of={4} narrow={6}>
          <View style={{ gap: phone ? 32 : 40 }}>
            {kinds.map((k) =>
              k === 'lesson' && shown ? (
                <KindBlock key={k} kind={k} of={[]} onAll={() => onKind(k)} {...shape}>
                  <View>
                    <Words>{pluralise(locale, w.above, shown)}</Words>
                    <Acts>
                      <Act small onPress={() => onKind(k)}>
                        {pluralise(locale, w.asList, lessons)}
                      </Act>
                    </Acts>
                  </View>
                </KindBlock>
              ) : (
                <KindBlock key={k} kind={k} of={of(k)} onAll={() => onKind(k)} {...shape} />
              ),
            )}
          </View>
        </Col>
      ))}
    </Cols>
  );
}

/** The first day: three empty pages where a guide, a term and a form will stand. Each is the way to add one. */
function Waits({ onAdd }: { onAdd: (kind: KnowledgeKind | null) => void }) {
  const { layout, locale } = useLook();
  const w = knowledgePageWords(locale).library;
  const kinds = useKindWords();
  const width = layout === 'phone' ? 100 : 140;
  return (
    <View style={{ gap: 24 }}>
      <Words tone="mute">{w.empty}</Words>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout === 'phone' ? 12 : 24 }}>
        {WAIT.map((kind) => (
          <Target key={kind} to={{ onPress: () => onAdd(kind) }} style={{ width, gap: 8 }}>
            {({ hovered }) => (
              <>
                <NoCover heard width={width} strong={hovered}>
                  {kinds.one(kind)}
                </NoCover>
                <Words as="note" tone="mute">
                  {w.waits[kind]}
                </Words>
              </>
            )}
          </Target>
        ))}
      </View>
      <Acts>
        <Act landing="add" onPress={() => onAdd(null)}>
          {w.add}
        </Act>
      </Acts>
    </View>
  );
}
