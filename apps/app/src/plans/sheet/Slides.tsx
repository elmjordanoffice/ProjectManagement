/**
 * The slides, as slides: each a card in a slide's own shape, its words set at a slide's size, with who it is from, the
 * project and its number at the foot. What isn't on the slide stands under it: the clauses it rests on, a value to check,
 * and that it holds more than a slide has room for.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@almodeer/domain';
import { interpolate, kickoffPageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Ground, useLanding, useLook, Words, type TargetNode } from '../../kit';
import { afterPress } from '../../kit/afterPress';
import { useLettersCame } from '../../kit/lettersCame';
import { Speaks } from '../../kit/look';
import { useSheet } from '../../kit/Paper';
import { useTurns } from '../../kit/parts/Unfolds';
import { OnInk, Typed } from '../../kit/sheet';
import { wideIn } from '../../kit/wide';
import { held, scriptOf } from '../../kit/Words';
import { domProps, web } from '../../ui/web';
import { newId } from '../data';
import { MOST, slidesOf, withSlides, type Slide } from '../kickoffContent';
import type { KickoffDesk } from '../useKickoffPaper';
import { CitesList, useCites } from './Cites';
import { Pencil } from './Pencil';
import { CLOSER, saidOn, slideSet, type SlideSet, type Step } from './slideSet';

const GAP = 28;
/** With letters larger than this a slide is as tall as its words, however many. */
const LARGEST = 1.4;

interface SlidesProps {
  desk: KickoffDesk;
  /** Who they are from, and the project, at the foot of each. */
  from: string;
  project: string;
  /** Typed over where they stand. Elsewhere a slide opens to be changed. */
  inPlace: boolean;
  onOpen: ((slide: string) => void) | undefined;
  /** Words that no source gives: they stand on a line of ink. */
  marked: readonly string[];
  /** What is asked about a slide. */
  asks: (slide: Slide) => ReactNode;
}

export function Slides({ desk, inPlace, onOpen, asks, ...all }: SlidesProps) {
  const { layout } = useLook();
  const { words: room, reader } = useSheet();
  const land = useLanding();
  const slides = slidesOf(desk.kept);
  const write = (next: Slide[]) => desk.write('slides', withSlides(next));
  const put = (id: string, next: Partial<Slide>) => write(slides.map((s) => (s.id === id ? { ...s, ...next } : s)));
  // The first opens the meeting, and is as wide as the two beside each other under it.
  const width = (i: number) => (layout === 'desktop' && i ? (room - GAP) / 2 : room);
  return (
    <View>
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: layout === 'phone' ? 20 : GAP }}>
        {slides.map((slide, i) => (
          <OneSlide key={slide.id} {...all} slide={slide} number={i + 1} width={width(i)} inPlace={inPlace} onOpen={onOpen && (() => onOpen(slide.id))} onPut={(next) => put(slide.id, next)} asks={asks(slide)} />
        ))}
      </View>
      {onOpen && slides.length < MOST.slides ? (
        <View style={{ marginTop: 20 }}>
          <Acts>
            <Act
              small
              landing="slide:add"
              onPress={() => {
                const id = newId();
                write([...slides, { id, title: '', points: [], refs: [] }]);
                if (inPlace) land(`slide:${id}`);
                else onOpen?.(id);
              }}
            >
              {kickoffPageWords(reader).edit.add}
            </Act>
          </Acts>
        </View>
      ) : null}
    </View>
  );
}

interface OneProps extends Pick<SlidesProps, 'from' | 'project' | 'inPlace' | 'marked'> {
  slide: Slide;
  number: number;
  width: number;
  onOpen: (() => void) | undefined;
  onPut: (next: Partial<Slide>) => void;
  asks: ReactNode;
}

interface Measured {
  /** The size of the letters it was measured in. */
  of: number;
  height: number;
}

/** What the pencil takes beside a title, with the room before it: it stands a little past the words' own edge. */
const PENCIL = 44;

/** How wide the longest word of a title is, in sizes of its letters. */
function useLongest(title: string): number {
  const look = useLook();
  const came = useLettersCame();
  const size = 100;
  return Math.max(...held(look, title).split(' ').map((word) => wideIn(word, { ...look.letters('lead', { weight: '600', script: scriptOf(word, look) }), fontSize: size, letterSpacing: look.locale === 'ar' ? 0 : size * CLOSER }, came))) / size;
}

/** Whether the words fit, in which letters, and how tall each of them is. */
function useFit(slide: Slide, width: number, beside: number) {
  const { locale, scale } = useLook();
  const word = useLongest(slide.title);
  const said = saidOn(slide);
  /** What was on the slide, this wide, when it had to be set smaller. */
  const [over, setOver] = useState<{ width: number; said: number } | null>(null);
  const [title, setTitle] = useState<Measured>({ of: 0, height: 0 });
  const [lines, setLines] = useState<Measured>({ of: 0, height: 0 });
  const step: Step = over?.width === width && said >= over.said ? 1 : 0;
  const set = slideSet(width, scale, step, locale, { word, beside });
  const measured = title.of === set.title.fontSize && (!slide.points.length || lines.of === set.line.fontSize);
  const tall = title.height + (slide.points.length ? set.gap + lines.height : 0);
  const fits = !measured || tall * set.own <= set.room + 1;
  useEffect(() => {
    if (!fits && !step) setOver({ width, said });
  }, [fits, step, width, said]);
  return { set, title: title.height, setTitle: (height: number) => setTitle({ of: set.title.fontSize, height }), setLines: (height: number) => setLines({ of: set.line.fontSize, height }), full: !fits && step === 1 };
}

function OneSlide({ slide, number, width, from, project, inPlace, onOpen, marked, onPut, asks }: OneProps) {
  const { layout, lift, locale, scale } = useLook();
  const list = useId();
  const { reader } = useSheet();
  const land = useLanding();
  const [near, setNear] = useState(false);
  const [writing, setWriting] = useState(false);
  const inside = useRef(false);
  const [whole, setWhole] = useState(false);
  const box = useRef<TargetNode>(null);
  const turn = useTurns(box, whole, setWhole);
  /** How far down each point ends. */
  const [ends, setEnds] = useState<readonly number[]>([]);
  const { set, title: titled, setTitle, setLines, full } = useFit(slide, width, onOpen ? PENCIL : 0);
  const w = kickoffPageWords(locale).outline;
  const at = String(number);
  const { id, title, points } = slide;
  const point = (i: number) => `point:${id}:${i}`;
  // A phone's letters are a little larger than its slide's own, so there one that isn't too full may be taller. Whoever writes on it sees all of it.
  const grows = scale > LARGEST || (set.loose && !full);
  const shaped = !grows && !whole && !writing;
  const over = full && shaped ? points.filter((_, i) => titled + set.gap + (ends[i] ?? 0) > set.room + 1).length : 0;
  return (
    <View role="listitem" aria-label={interpolate(w.slide, { number: at })} style={{ width }}>
      <Ground
        of="raised"
        onPointerEnter={() => setNear(true)}
        onPointerLeave={() => setNear(false)}
        onFocus={() => {
          inside.current = true;
          setWriting(inPlace);
        }}
        // It shuts once the press that left it has landed: what stands under it would go up with its foot.
        onBlur={() => {
          inside.current = false;
          afterPress(() => inside.current || setWriting(false));
        }}
        style={[
          { borderRadius: 4, boxShadow: lift, paddingTop: set.margin.top, paddingBottom: set.margin.bottom, paddingHorizontal: set.margin.side },
          shaped ? { height: set.height } : { minHeight: set.height },
        ]}
      >
        <View ref={box} style={{ flexGrow: 1, flexShrink: shaped ? 1 : 0, minHeight: 0, justifyContent: full ? 'flex-start' : 'space-between', rowGap: set.gap }}>
          <View onLayout={(e) => setTitle(e.nativeEvent.layout.height)} style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {inPlace ? (
                <Typed
                  as="lead"
                  label={interpolate(w.heading, { number: at })}
                  value={title}
                  onChange={(said) => onPut({ title: said })}
                  placeholder={w.begin}
                  weight="600"
                  style={set.title}
                  most={LIMITS.cell}
                  landing={`slide:${id}`}
                  marked={marked}
                  onEnter={(before, after) => {
                    onPut({ title: before, points: after || !points.length ? [after, ...points].slice(0, MOST.points) : points });
                    land(point(0));
                  }}
                />
              ) : (
                <Words as="lead" heading={2} balance={false} grows={1} style={set.title}>
                  <OnInk words={title} of={marked} />
                </Words>
              )}
            </View>
            {onOpen ? (
              <View style={{ height: set.title.lineHeight, justifyContent: 'center' }}>
                <Pencil label={interpolate(kickoffPageWords(reader).edit.slide, { number: at })} shown={!inPlace || near || writing} onPress={onOpen} landing={`pencil:${id}`} />
              </View>
            ) : null}
          </View>
          {points.length ? (
            <View id={list} role="list" onLayout={(e) => setLines(e.nativeEvent.layout.height)} style={{ flexShrink: 0, rowGap: set.between }}>
              {points.map((said, i) => (
                <View
                  key={i}
                  role="listitem"
                  onLayout={({ nativeEvent: { layout: place } }) => {
                    const end = place.y + place.height;
                    setEnds((was) => (was[i] === end ? was : Object.assign([...was], { [i]: end })));
                  }}
                  // What there is no room for is left out for everyone, until the slide is opened whole.
                  style={over && i >= points.length - over ? [{ opacity: 0 }, web({ visibility: 'hidden' })] : null}
                >
                  <Mark of={set} />
                  <View style={{ paddingStart: set.mark }}>
                    {inPlace ? (
                      <Typed
                        label={interpolate(w.point, { number: at, point: String(i + 1) })}
                        value={said}
                        onChange={(now) => onPut({ points: points.map((p, n) => (n === i ? now : p)) })}
                        placeholder={w.write}
                        style={set.line}
                        most={LIMITS.item}
                        landing={point(i)}
                        marked={marked}
                        onEnter={(before, after) => {
                          if ((!before && !after) || points.length >= MOST.points) return;
                          onPut({ points: [...points.slice(0, i), before, after, ...points.slice(i + 1)] });
                          land(point(i + 1));
                        }}
                        onEmptied={() => {
                          onPut({ points: points.filter((_, n) => n !== i) });
                          land(i ? point(i - 1) : `slide:${id}`);
                        }}
                        onLeave={() => {
                          if (!said.trim()) onPut({ points: points.filter((_, n) => n !== i) });
                        }}
                      />
                    ) : (
                      <Words balance={false} grows={1} style={set.line}>
                        <OnInk words={said} of={marked} />
                      </Words>
                    )}
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 16, paddingTop: set.over }}>
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', columnGap: set.foot.fontSize }}>
            <Words as="small" weight="600" grows={1} style={set.foot}>
              {from}
            </Words>
            <Words as="small" tone="mute" grows={1} style={set.foot}>
              {project}
            </Words>
          </View>
          <Words as="small" weight="600" tone="mute" figures grows={1} hidden style={set.foot}>
            {at}
          </Words>
        </View>
      </Ground>
      <Under refs={slide.refs} asks={asks} spaced={layout !== 'phone'}>
        {full || whole ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4 }}>
            <Words as="note" weight="600">
              {kickoffPageWords(reader).outline.full}
            </Words>
            {over || (whole && !grows) ? (
              <Act small opens={{ id: list, open: whole }} onPress={turn}>
                {whole ? kickoffPageWords(reader).outline.less : pluralise(reader, kickoffPageWords(reader).outline.more, over)}
              </Act>
            ) : null}
          </View>
        ) : null}
      </Under>
    </View>
  );
}

/** The short line at the start of a point. */
function Mark({ of: { line, mark } }: { of: SlideSet }) {
  const { c } = useLook();
  const thick = Math.max(1, Math.round(line.fontSize / 12));
  return <View aria-hidden style={{ position: 'absolute', top: Math.round((line.lineHeight - thick) / 2), start: 0, width: mark * 0.52, height: thick, backgroundColor: c.control }} />;
}

/** What is said of a slide, in the reader's own language: it is no part of the slide. */
function Under({ refs, asks, spaced, children }: { refs: Slide['refs']; asks: ReactNode; spaced: boolean; children: ReactNode }) {
  const { reader } = useSheet();
  const cites = useCites()(refs);
  if (!children && !asks && !cites.length) return null;
  const dir = reader === 'ar' ? 'rtl' : 'ltr';
  return (
    <Speaks language={reader}>
      <View {...domProps({ lang: reader, dir })} style={{ direction: dir, rowGap: 10, paddingTop: spaced ? 12 : 10 }}>
        {children}
        {asks}
        <CitesList refs={refs} across />
      </View>
    </Speaks>
  );
}
