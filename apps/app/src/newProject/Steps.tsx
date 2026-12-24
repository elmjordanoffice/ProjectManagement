import { View } from 'react-native';
import { formatNumber, interpolate } from '@almodeer/i18n';
import { edge, Target, useLook, Words } from '../kit';
import { heardAs } from '../kit/Heard';
import { Icon } from '../ui/Icon';
import { CheckIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import type { Step } from './draft';
import { useStart } from './start';

export const STEPS: readonly Step[] = ['contract', 'details', 'people'];
const MARK = 24;

/** What a step is called: a project with no contract says so where the contract would be. */
export function useStepName(): (step: Step) => string {
  const { w, draft, form } = useStart();
  return (step) => (step === 'contract' && draft.step !== 'contract' && !form.files.length ? w.step.none : w.step[step]);
}

/** The three steps and where the person is. One that is done is the way back to it. */
export function Steps() {
  const { c, layout, locale } = useLook();
  const { w, draft, form, go } = useStart();
  const nameOf = useStepName();
  const at = STEPS.indexOf(draft.step);
  return (
    <View role="navigation" aria-label={w.steps} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: layout === 'desktop' ? 28 : 18, flexShrink: 1 }}>
      {STEPS.map((step, i) => {
        const done = i < at;
        const here = i === at;
        // Without a contract the first step has nothing to tick.
        const ticked = done && (step !== 'contract' || form.files.length > 0);
        const heard = heardAs(done ? interpolate(w.back, { step: nameOf(step) }) : null);
        const inside = (hovered: boolean) => (
          <>
            {heard.words}
            <View style={[{ width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: here ? c.ink : done ? c.fill : undefined }, here || done ? null : edge(c.control)]}>
              {ticked ? (
                <Icon icon={CheckIcon} weight="bold" size={12} color={c.ink} />
              ) : (
                <Words as="small" weight="600" hidden tone={here ? 'paper' : done ? 'ink' : 'mute'}>
                  {formatNumber(locale, i + 1)}
                </Words>
              )}
            </View>
            <Words weight={here ? '600' : '400'} tone={here ? 'ink' : 'mute'} hidden={heard.hidden} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
              {nameOf(step)}
            </Words>
          </>
        );
        const style = { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 } as const;
        return done ? (
          <Target key={step} to={{ onPress: () => go(step) }} aria-label={heard.label} style={style}>
            {({ hovered }) => inside(hovered)}
          </Target>
        ) : (
          <View key={step} {...domProps({ 'aria-current': here ? 'step' : undefined })} style={style}>
            {inside(false)}
          </View>
        );
      })}
    </View>
  );
}
