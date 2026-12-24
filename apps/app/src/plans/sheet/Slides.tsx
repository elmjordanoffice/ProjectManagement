/**
 * The outline of a deck: slides under each other, each in a slide's own shape and all of one size, with its title, what it
 * says, and its number in the corner. One that holds more than it has room for says how many points are left.
 */
import { useId, useState } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@almodeer/domain';
import { interpolate, kickoffPageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Ground, Noted, useLanding, useLook, Words, type LineNote } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { OnInk, Typed } from '../../kit/sheet';
import { web } from '../../ui/web';
import { newId } from '../data';
import { MOST, slidesOf, withSlides, type Slide } from '../kickoffContent';
import type { KickoffDesk } from '../useKickoffPaper';
import { CitesList } from './Cites';
import { Pencil } from './Pencil';

/** A slide this wide in the reader's own size of text has room for a page's own words. A narrower one has a note's. */
const ROOMY = 440;
/** With letters larger than this no slide's words fit its shape, and it is as tall as they are. */
const LARGEST = 1.4;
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
  const write = (next: Slide[]) => desk.write('slides', withSlides(next));
  const put = (id: string, next: Partial<Slide>) => write(slides.map((s) => (s.id === id ? { ...s, ...next } : s)));
  return (
    <View>
      <View role="list" style={{ rowGap: GAP }}>
        {slides.map((slide, i) => (
          <Noted key={slide.id} listed notes={note(slide)}>
            <Frame slide={slide} number={i + 1} width={room} roomy={room / scale >= ROOMY} inPlace={inPlace} onOpen={onOpen && (() => onOpen(slide.id))} marked={marked} onPut={(next) => put(slide.id, next)} />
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
  roomy: boolean;
  inPlace: boolean;
  onOpen: (() => void) | undefined;
  marked: SlidesProps['marked'];
  onPut: (next: Partial<Slide>) => void;
}

function Frame({ slide, number, width, roomy, inPlace, onOpen, marked, onPut }: FrameProps) {
  const { c, letters, locale, scale } = useLook();
  const list = useId();
  const { reader } = useSheet();
  const land = useLanding();
  const [near, setNear] = useState(false);
  const [whole, setWhole] = useState(false);
  const [room, setRoom] = useState(Infinity);
  /** How far down each point ends. */
  const [ends, setEnds] = useState<readonly number[]>([]);
  const w = kickoffPageWords(locale).outline;
  const at = String(number);
  const { id, title, points, refs } = slide;
  const words = roomy ? 'body' : 'note';
  const line = letters(words).lineHeight;
  const point = (i: number) => `point:${id}:${i}`;
  const shaped = scale <= LARGEST && !whole;
  const over = shaped ? points.filter((_, i) => (ends[i] ?? 0) > room + 1).length : 0;
  const pad = roomy ? 32 : 18;
  return (
    <Ground
      of="quiet"
      role="listitem"
      aria-label={interpolate(w.slide, { number: at })}
      onPointerEnter={() => setNear(true)}
      onPointerLeave={() => setNear(false)}
      onFocus={() => setNear(true)}
      onBlur={() => setNear(false)}
      style={[{ width, borderRadius: 6, paddingTop: roomy ? 28 : 12, paddingBottom: roomy ? 20 : 10, paddingHorizontal: pad }, shaped ? { height: Math.round((width * 9) / 16) } : { minHeight: Math.round((width * 9) / 16) }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {inPlace ? (
            <Typed
              as={roomy ? 'name' : 'body'}
              label={interpolate(w.heading, { number: at })}
              value={title}
              onChange={(said) => onPut({ title: said })}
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
            <Words as={roomy ? 'name' : 'body'} weight="600" balance={false}>
              <OnInk words={title} of={marked} />
            </Words>
          )}
        </View>
        {onOpen ? <Pencil label={interpolate(kickoffPageWords(reader).edit.slide, { number: at })} line={roomy ? 'name' : 'body'} shown={!inPlace || near} onPress={onOpen} landing={`pencil:${id}`} /> : null}
      </View>
      <View style={shaped ? { flex: 1, minHeight: 0, overflow: 'visible' } : null} onLayout={(e) => shaped && setRoom(e.nativeEvent.layout.height)}>
        {points.length ? (
          <View id={list} role="list" style={{ paddingTop: roomy ? 14 : 6, rowGap: roomy ? 8 : 5 }}>
            {points.map((said, i) => (
              <View
                key={i}
                role="listitem"
                onLayout={({ nativeEvent: { layout } }) => {
                  const end = layout.y + layout.height;
                  setEnds((was) => (was[i] === end ? was : Object.assign([...was], { [i]: end })));
                }}
                // What there is no room for is left out for everyone, until the slide is opened whole.
                style={over && i >= points.length - over ? web({ visibility: 'hidden' }) : null}
              >
                <View aria-hidden style={{ position: 'absolute', top: line / 2 - 1, start: 0, width: 7 * Math.min(scale, 1.4), height: 1.5, backgroundColor: c.control }} />
                <View style={{ paddingStart: (roomy ? 18 : 15) * Math.min(scale, 1.4) }}>
                  {inPlace ? (
                    <Typed
                      as={words}
                      label={interpolate(w.point, { number: at, point: String(i + 1) })}
                      value={said}
                      onChange={(now) => onPut({ points: points.map((p, n) => (n === i ? now : p)) })}
                      placeholder={w.write}
                      most={LIMITS.item}
                      landing={point(i)}
                      marked={marked}
                      onEnter={(before, after) => {
                        if ((!before && !after) || points.length >= MOST.points) return;
                        setWhole(true);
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
                    <Words as={words} balance={false}>
                      <OnInk words={said} of={marked} />
                    </Words>
                  )}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: over || whole ? 'center' : 'flex-end', columnGap: 16, paddingTop: roomy ? 10 : 4 }}>
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 4 }}>
          {over || whole ? (
            <Act small opens={{ id: list, open: whole }} onPress={() => setWhole(!whole)}>
              {whole ? w.less : pluralise(locale, w.more, over)}
            </Act>
          ) : null}
          <View style={{ flexShrink: 1 }}>
            <CitesList refs={refs} across />
          </View>
        </View>
        <Words as="small" weight="600" tone="mute" figures aria-hidden>
          {at}
        </Words>
      </View>
    </Ground>
  );
}
