/** The outline of a deck: each slide in its own frame with its number, its title and what it says, as the deck will have them. */
import { useState } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@almodeer/domain';
import { interpolate, kickoffPageWords } from '@almodeer/i18n';
import { Act, Acts, edge, Noted, useLanding, useLook, Words, type LineNote } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { OnInk, Typed } from '../../kit/sheet';
import { newId } from '../data';
import { MOST, slidesOf, withSlides, type Slide } from '../kickoffContent';
import type { KickoffDesk } from '../useKickoffPaper';
import { CitesList } from './Cites';
import { Pencil } from './Pencil';

/** The least a slide is wide, in the reader's own size of text, for two to stand beside each other. */
const FRAME = 240;
const GAP = 16;

interface SlidesProps {
  desk: KickoffDesk;
  /** Typed over where they stand. Elsewhere a slide opens to be changed. */
  inPlace: boolean;
  onOpen: ((slide: string) => void) | undefined;
  /** Words that no source gives: they stand on a line of ink. */
  marked: readonly string[];
  /** What is said beside a slide. */
  note: (slide: Slide) => LineNote[];
}

export function Slides({ desk, inPlace, onOpen, marked, note }: SlidesProps) {
  const { scale } = useLook();
  const { words: room, reader } = useSheet();
  const land = useLanding();
  const slides = slidesOf(desk.kept);
  const across = room / scale >= FRAME * 2 + GAP ? 2 : 1;
  const wide = (room - GAP * (across - 1)) / across;
  const write = (next: Slide[]) => desk.write('slides', withSlides(next));
  const put = (id: string, next: Partial<Slide>) => write(slides.map((s) => (s.id === id ? { ...s, ...next } : s)));
  const rows = Array.from({ length: Math.ceil(slides.length / across) }, (_, i) => slides.slice(i * across, (i + 1) * across));
  return (
    <View>
      <View role="list" style={{ rowGap: GAP }}>
        {rows.map((row, at) => (
          <Noted key={row[0]!.id} listed notes={row.flatMap(note)}>
            <View style={{ flexDirection: 'row', columnGap: GAP }}>
              {row.map((slide, i) => (
                <Frame key={slide.id} slide={slide} number={at * across + i + 1} width={wide} inPlace={inPlace} onOpen={onOpen && (() => onOpen(slide.id))} marked={marked} onPut={(next) => put(slide.id, next)} />
              ))}
            </View>
          </Noted>
        ))}
      </View>
      {onOpen && slides.length < MOST.slides ? (
        <View style={{ marginTop: 14 }}>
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

interface FrameProps {
  slide: Slide;
  number: number;
  width: number;
  inPlace: boolean;
  onOpen: (() => void) | undefined;
  marked: SlidesProps['marked'];
  onPut: (next: Partial<Slide>) => void;
}

function Frame({ slide, number, width, inPlace, onOpen, marked, onPut }: FrameProps) {
  const { c, letters, locale, scale } = useLook();
  const { reader } = useSheet();
  const land = useLanding();
  const [near, setNear] = useState(false);
  const w = kickoffPageWords(locale).outline;
  const at = String(number);
  const { id, title, points, refs } = slide;
  const line = letters('note').lineHeight;
  const point = (i: number) => `point:${id}:${i}`;
  return (
    <View
      role="listitem"
      aria-label={interpolate(w.slide, { number: at })}
      onPointerEnter={() => setNear(true)}
      onPointerLeave={() => setNear(false)}
      onFocus={() => setNear(true)}
      onBlur={() => setNear(false)}
      // As a slide stands, with a sheet's corners, and taller where its words need it.
      style={[{ width, minHeight: (width * 9) / 16, borderRadius: 4, paddingTop: 14, paddingBottom: 14, paddingHorizontal: 16 }, edge(c.hair)]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 20 * scale }}>
        <Words as="small" weight="600" tone="mute" figures>
          {at}
        </Words>
        {onOpen ? <Pencil label={interpolate(kickoffPageWords(reader).edit.slide, { number: at })} line="small" shown={!inPlace || near} onPress={onOpen} landing={`pencil:${id}`} /> : null}
      </View>
      <View style={{ marginTop: 4 }}>
        {inPlace ? (
          <Typed
            label={interpolate(w.heading, { number: at })}
            value={title}
            onChange={(words) => onPut({ title: words })}
            placeholder={w.begin}
            weight="600"
            most={LIMITS.cell}
            landing={`slide:${id}`}
            marked={marked}
            onEnter={(before, after) => {
              onPut({ title: before, points: after || !points.length ? [after, ...points].slice(0, MOST.points) : points });
              land(point(0));
            }}
          />
        ) : (
          <Words weight="600" balance={false}>
            <OnInk words={title} of={marked} />
          </Words>
        )}
      </View>
      {points.length ? (
        <View role="list" style={{ marginTop: 6, rowGap: 6 }}>
          {points.map((words, i) => (
            <View key={i} role="listitem">
              <View aria-hidden style={{ position: 'absolute', top: line / 2 - 1, start: 0, width: 7 * Math.min(scale, 1.4), height: 1.5, backgroundColor: c.control }} />
              <View style={{ paddingStart: 15 * Math.min(scale, 1.4) }}>
                {inPlace ? (
                  <Typed
                    as="note"
                    label={interpolate(w.point, { number: at, point: String(i + 1) })}
                    value={words}
                    onChange={(said) => onPut({ points: points.map((p, n) => (n === i ? said : p)) })}
                    placeholder={w.write}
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
                      if (!words.trim()) onPut({ points: points.filter((_, n) => n !== i) });
                    }}
                  />
                ) : (
                  <Words as="note" balance={false}>
                    <OnInk words={words} of={marked} />
                  </Words>
                )}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {refs.length ? (
        <View style={{ marginTop: 'auto', paddingTop: 10 }}>
          <CitesList refs={refs} across />
        </View>
      ) : null}
    </View>
  );
}
