/**
 * Stages (docs/ui/pages/roles.md section 15): how much of the stage the project is in is still open, the way from start to
 * close with every check on it, and under it the checks of one stage, each with what would settle it. A manager sets the
 * stage, so it is said as the management stage. Whoever isn't given the checks has the path alone.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, managementStage, stagesHeadline, stagesPageWords } from '@almodeer/i18n';
import { Band, Brief, LargeThing, NotLoaded, useInFrame, useLook, Words } from '../kit';
import { useSaid } from '../registers/useSaid';
import { CheckList, type CheckOpen } from './CheckList';
import { countOf, itemsOf } from './compose';
import type { Shown, StagesActs, StagesSeen } from './contract';
import { Path } from './Path';

export interface StagesViewProps {
  seen: StagesSeen;
  acts: StagesActs;
  opens?: { stage?: Shown; check?: CheckOpen } | undefined;
}

export function StagesView({ seen, acts, opens }: StagesViewProps) {
  const { locale, m, layout, scale } = useLook();
  const w = stagesPageWords(locale);
  const name = m.stagesPage.title;
  useInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  const [chosen, setChosen] = useState<Shown | null>(opens?.stage ?? null);
  const { tell, said } = useSaid('stage-moved');
  const phone = layout === 'phone';
  const { checks, stage } = seen;
  const known = checks === 'unread' ? null : checks;
  const shown = chosen ?? stage;
  const at = { locale, today: seen.today };
  // Large letters leave no room for it beside the page's name on a phone.
  const under = phone && scale >= 1.25;
  const standing = known ? (
    <Words as="note" tone="mute">
      {managementStage(locale, stage)}
    </Words>
  ) : null;
  return (
    <Brief
      name={name}
      end={under ? undefined : standing}
      ends={checks ? 'quiet' : 'paper'}
      top={
        <>
          <LargeThing says={stagesHeadline(at, stage, known && countOf(itemsOf(known, stage)))} />
          {under && standing ? <View style={{ marginTop: 6 }}>{standing}</View> : null}
          {known ? null : (
            <Words tone="mute" style={{ marginTop: phone ? 10 : 16 }}>
              {w.aims[stage]}
            </Words>
          )}
          <View style={{ marginTop: phone ? 20 : 40 }}>
            <Path now={stage} checks={known} chosen={shown} onChoose={setChosen} />
          </View>
          {said ? <View style={{ marginTop: 16 }}>{said}</View> : null}
        </>
      }
    >
      {checks ? (
        <Band ground="quiet">
          {known ? (
            <CheckList
              key={shown}
              seen={seen}
              checks={known}
              shown={shown}
              acts={acts}
              onMoved={(to, back) => {
                setChosen(null);
                tell(interpolate(w.moved, { stage: m.stages[to] }), async () => {
                  await back();
                });
              }}
              opens={opens?.check}
            />
          ) : (
            <NotLoaded error={null} onRetry={acts.retry} />
          )}
        </Band>
      ) : null}
    </Brief>
  );
}
