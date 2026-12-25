import type { ReactNode } from 'react';
import { View } from 'react-native';
import { benefitName, benefitPageWords, benefitSentence, benefitWhen, interpolate, isolateName, joinList, type SlipReader } from '@almodeer/i18n';
import { Face } from '../drawings';
import type { TileSize } from '@almodeer/tokens';
import { Tile, useLook, Words } from '../kit';
import { initialsOf } from '../ui/initials';
import type { Answerer, BenefitSeen } from './contract';
import { useLetter } from './useLetter';

/** Who answers for a benefit, with a way to write to them, and the deliverables it rests on. */
export function Owner({ seen: { benefit, owner, letterKept }, at, size, ways, children }: { seen: BenefitSeen; at: SlipReader; size: TileSize; /** What can be done while nobody does. */ ways: ReactNode; children: ReactNode }) {
  const w = benefitPageWords(at.locale).owner;
  return (
    <Tile size={size} name={w.title}>
      <View style={{ marginTop: 10, gap: 12 }}>
        {owner ? (
          <Someone key={owner.id} owner={owner} benefit={benefit} kept={letterKept} at={at} />
        ) : (
          <>
            <Words tone="mute">{w.none}</Words>
            {ways}
          </>
        )}
        {benefit.restsOn.length ? (
          <Words as="note" tone="mute" balance>
            {interpolate(w.rests, { deliverables: joinList(at.locale, benefit.restsOn.map((name) => isolateName(at.locale, name))) })}
          </Words>
        ) : null}
        {children}
      </View>
    </Tile>
  );
}

function Someone({ owner, benefit, kept, at }: { owner: Answerer; benefit: BenefitSeen['benefit']; kept: BenefitSeen['letterKept']; at: SlipReader }) {
  const { scale } = useLook();
  const { locale } = at;
  const { owner: w, letter: l } = benefitPageWords(locale);
  const { measure, words, title, baseline, latest, targetDate, start, due } = benefit;
  const person = { name: owner.name, initials: initialsOf(owner.name), side: owner.me ? ('you' as const) : ('us' as const) };
  const letter = {
    subject: benefitName(title),
    body: [
      interpolate(l.greeting, { name: owner.name }),
      benefitSentence(locale, { measure: words.measure ?? title, baseline, latest, targetDate, m: measure, start }),
      due[0] ? interpolate(l.due, { period: benefitWhen(at, measure.every, due[0]) }) : l.ask,
      l.thanks,
    ].join('\n\n'),
  };
  const { button, panel } = useLetter(kept, w.message, person, letter);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 10 }}>
      <Face initials={person.initials} side={person.side} />
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110 * scale }}>
        <Words weight="600" record>
          {owner.name}
        </Words>
        {owner.role ? (
          <Words as="note" tone="mute" record>
            {owner.role}
          </Words>
        ) : null}
      </View>
      {owner.me ? null : button}
      {panel}
    </View>
  );
}
