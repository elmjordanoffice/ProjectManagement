import { useState } from 'react';
import { View } from 'react-native';
import { benefitAmount, benefitCame, benefitPageWords, benefitWhen, interpolate, isolate, isolateName, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { Act, Acts, Lines, Row, Rows, Second, Tile, TileActs, useRest, Words } from '../kit';
import { composeStory, timelineOf, type Happened } from './compose';
import type { BenefitSeen } from './contract';

/** How many periods stand under each other before the earlier ones wait to be asked for. */
const SHOWN = 8;

/** Where each value came from: the latest period first, each with who recorded it, from what, and what was corrected or withdrawn. */
export function Came({ seen: { today, benefit, history }, at, onCorrect }: { seen: BenefitSeen; at: SlipReader; /** For whoever records its values, once there is one to correct. */ onCorrect: (() => void) | undefined }) {
  const { locale } = at;
  const { history: w, page } = benefitPageWords(locale);
  const [all, setAll] = useState(false);
  const rest = useRest();
  const story = composeStory(history);
  const shown = all || story.length <= SHOWN + 1 ? story : story.slice(0, SHOWN);
  // A value that has a bar of its own needs no second figure here.
  const drawn = new Set(timelineOf(benefit, today).places.flatMap(({ value, for: on }) => (value === undefined ? [] : [on])));
  const { measure } = benefit;
  const said = (one: Happened): string => {
    const value = (of: string) => benefitAmount(locale, of, measure);
    const day = slipDay(at, one.on);
    if (one.is === 'withdrawn') return interpolate(w.withdrawn, { value: value(one.value), date: day });
    if (one.is === 'recorded') return benefitCame(at, one);
    return interpolate(one.reason ? w.was : w.wasNoReason, { value: one.was === null ? '–' : value(one.was), date: day, reason: isolate(one.reason ?? '') });
  };
  return (
    <Tile name={w.title}>
      <View style={{ marginTop: 4, gap: 14 }}>
        {story.length ? (
          <Rows label={w.title}>
            {shown.map(({ id, kind, for: on, value, happened }) => {
              const period = benefitWhen(at, measure.every, on);
              return (
                <Row
                  key={id}
                  landing={`came:${id}`}
                  plain
                  name={<>{kind === 'starting' ? interpolate(w.before, { period }) : period}</>}
                  note={<Lines of={happened.flatMap((one) => [[said(one), one.by && isolateName(locale, one.by)].filter(Boolean).join(' · '), 'note' in one && one.note ? isolate(one.note) : null])} />}
                  end={value !== null && !drawn.has(on) ? benefitAmount(locale, value, measure) : undefined}
                />
              );
            })}
          </Rows>
        ) : (
          <Words tone="mute">{w.none}</Words>
        )}
        {shown.length < story.length ? (
          <Acts>
            <Act small onPress={() => rest(`came:${story[shown.length]!.id}`, () => setAll(true))}>
              {pluralise(locale, w.more, story.length - shown.length)}
            </Act>
          </Acts>
        ) : null}
      </View>
      {onCorrect ? (
        <TileActs>
          <Second onPress={onCorrect}>{page.correct}</Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}
