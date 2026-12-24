import type { ReactNode } from 'react';
import { View } from 'react-native';
import { IMPACT_WORDS, LIKELIHOOD_WORDS, riskNeedsAttention, type RiskPoint } from '@almodeer/domain';
import { interpolate, type RiskPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Stone } from '../../drawings';
import { Facts, Heading, Row, Rows, Target, useLook, usePage, Words } from '../../kit';
import { heardAs } from '../../kit/Heard';
import type { Entry } from '../data';
import type { EntrySays } from './columns';
import type { Placed } from './table';
import { stoneOf } from './view';

const FIVE = [1, 2, 3, 4, 5] as const;
/** The rating alone, as the project's own rule reads it: everything else about the risk is in order. */
const needs = (likelihood: number, impact: number) =>
  riskNeedsAttention({ status: 'open', likelihood: likelihood as RiskPoint, impact: impact as RiskPoint, ownerOnProject: true, response: 'yes', reviewOn: '9999-12-31' }, '2000-01-01');
/** The least a place needs for a risk's name to be read in it, and for a finger to press one risk and not the next. */
const NAMED = 148;
const PRESSED = 44;
/** The map is no wider than this where it holds numbers. */
const NUMBERS = 560;

interface MapProps {
  placed: readonly Placed[];
  three: readonly Entry[];
  unrated: readonly Entry[];
  w: RiskPageWords;
  says: EntrySays;
  onOpen: (id: string) => void;
}

/** The open risks where they stand, five by five, each by its name. Where a place is too small for names it holds their numbers, and the names stand under the map, where they are pressed if the places are too small for that as well. */
export function RiskMap({ placed, three, unrated, w, says, onOpen }: MapProps) {
  const { m, layout, scale } = useLook();
  const { width } = usePage();
  const named = (width - 120 * scale) / 5 >= NAMED * scale;
  const over = placed.filter((x) => needs(x.likelihood, x.impact)).length;
  const listed = (label: string, of: readonly Entry[], end?: (e: Entry) => ReactNode) => (
    <Rows label={label}>
      {of.map((e) => (
        <Row key={e.id} mark={<Stone state={stoneOf(e)} />} name={e.title} plain note={<Facts of={[e.label, says.state(e).under]} />} end={end?.(e)} open={{ onPress: () => onOpen(e.id) }} />
      ))}
    </Rows>
  );
  const aside = [
    { id: 'three', title: w.map.three, of: three },
    { id: 'unrated', title: w.map.unrated, of: unrated },
  ].filter((x) => x.of.length > 0);
  return (
    <View style={{ gap: layout === 'phone' ? 28 : 36, paddingTop: 12 }}>
      {placed.length ? (
        <View role="group" aria-label={w.mapSaid(placed.length, over)}>
          <Grid placed={placed} width={width} named={named} says={says} w={w} onOpen={onOpen} words={{ likelihood: LIKELIHOOD_WORDS.map((x) => m.registerPages.likelihood[x]), impact: IMPACT_WORDS.map((x) => m.registerPages.impact[x]), axes: { likelihood: m.registerPages.fields.likelihood, impact: m.registerPages.fields.impact } }} />
        </View>
      ) : (
        <Words tone="mute">{w.map.none}</Words>
      )}
      {placed.length && !named ? <View style={{ maxWidth: 640 }}>{listed(m.registerPages.kindsPlural.risk, placed.map((x) => x.e))}</View> : null}
      {aside.map((x) => (
        <View key={x.id} style={{ maxWidth: 640 }}>
          <Heading size="name">{x.title}</Heading>
          <View style={{ marginTop: 6 }}>{listed(x.title, x.of)}</View>
        </View>
      ))}
    </View>
  );
}

interface GridProps extends Pick<MapProps, 'placed' | 'says' | 'w' | 'onOpen'> {
  width: number;
  named: boolean;
  words: { likelihood: string[]; impact: string[]; axes: { likelihood: string; impact: string } };
}

function Grid({ placed, width, named, says, w, onOpen, words }: GridProps) {
  const { c, layout, scale } = useLook();
  const phone = layout === 'phone';
  const side = (named ? 120 : phone ? 84 : 112) * Math.min(scale, 1.5);
  const pressed = named || (Math.min(width, NUMBERS) - side) / 5 >= PRESSED;
  const twoEnds = phone || scale >= 1.4;
  const dashed = { borderStyle: 'dashed', borderColor: c.control } as const;
  const end = (said: string, strong = false) => (
    <Words as="small" weight={strong ? '600' : '400'} tone={strong ? 'ink' : 'mute'}>
      {said}
    </Words>
  );
  return (
    <View style={{ maxWidth: named ? undefined : NUMBERS }}>
      <View style={{ flexDirection: 'row', marginBottom: 8 }}>{end(words.axes.likelihood, true)}</View>
      {[...FIVE].reverse().map((likelihood) => (
        <View key={likelihood} style={{ flexDirection: 'row' }}>
          <View style={{ width: side, paddingEnd: 12, justifyContent: 'center', alignItems: 'flex-end' }}>
            <Words as="small" tone="mute" align="end">
              {words.likelihood[likelihood - 1]}
            </Words>
          </View>
          <View style={[{ flex: 1, flexDirection: 'row', borderStartWidth: 1.5, borderColor: c.planned }, likelihood === 1 ? { borderBottomWidth: 1.5 } : null]}>
            {FIVE.map((impact) => {
              const here = placed.filter((x) => x.likelihood === likelihood && x.impact === impact);
              const over = needs(likelihood, impact);
              return (
                <View
                  key={impact}
                  style={[
                    { flex: 1, flexBasis: 0, minWidth: 0, minHeight: named ? 76 : 56, padding: named ? 6 : 3, gap: 2, justifyContent: 'center', alignItems: here.length && named ? 'stretch' : 'center' },
                    // The line goes round what needs attention, from place to place.
                    over && (impact === 1 || !needs(likelihood, impact - 1)) ? { ...dashed, borderStartWidth: 1.25 } : null,
                    over && likelihood > 1 && !needs(likelihood - 1, impact) ? { ...dashed, borderBottomWidth: 1.25 } : null,
                  ]}
                >
                  {here.length ? here.map(({ e }) => <InPlace key={e.id} e={e} named={named} pressed={pressed} w={w} says={says} onOpen={onOpen} />) : <View aria-hidden style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.planned }} />}
                </View>
              );
            })}
          </View>
        </View>
      ))}
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        <View style={{ width: side }} />
        {twoEnds ? (
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
            {end(words.impact[0]!)}
            <View style={{ marginStart: 'auto' }}>{end(words.impact[4]!)}</View>
          </View>
        ) : (
          words.impact.map((said) => (
            <View key={said} style={{ flex: 1, alignItems: 'center' }}>
              {end(said)}
            </View>
          ))
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 4 }}>{end(words.axes.impact, true)}</View>
      <Words as="note" tone="mute" style={{ marginTop: 10 }}>
        {w.map.over}
      </Words>
    </View>
  );
}

/** One risk in its place: its name where there is room for it, and its number where there isn't. */
function InPlace({ e, named, pressed, w, says, onOpen }: { e: Entry; named: boolean; pressed: boolean } & Pick<MapProps, 'w' | 'says' | 'onOpen'>) {
  const { c, locale } = useLook();
  const said = interpolate(w.map.heard, { name: e.title, state: says.text.state(e) });
  // What is seen is part of what is heard, so a person who speaks to their computer can say it.
  const heard = heardAs(named || !e.label ? said : `${e.label}${locale === 'ar' ? '، ' : ', '}${said}`);
  const holds = (
    <>
      {heard.words}
      <View aria-hidden style={{ height: 18, justifyContent: 'center' }}>
        <Stone state={stoneOf(e)} />
      </View>
      {named ? (
        <Words as="note" weight="500" record="whole" hidden style={{ flex: 1 }}>
          {e.title}
        </Words>
      ) : (
        <Words as="small" weight="600" piece hidden>
          {e.label ?? ''}
        </Words>
      )}
    </>
  );
  if (!pressed)
    return (
      <View aria-label={heard.label} style={{ alignItems: 'center', gap: 1, paddingVertical: 4 }}>
        {holds}
      </View>
    );
  return (
    <Target
      to={{ onPress: () => onOpen(e.id) }}
      aria-label={heard.label}
      style={({ hovered }) => ({ minWidth: PRESSED, minHeight: PRESSED, flexDirection: named ? 'row' : 'column', alignItems: named ? 'flex-start' : 'center', justifyContent: named ? 'flex-start' : 'center', gap: named ? 8 : 1, paddingHorizontal: named ? 8 : 0, paddingVertical: named ? 8 : 4, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
    >
      {holds}
    </Target>
  );
}
