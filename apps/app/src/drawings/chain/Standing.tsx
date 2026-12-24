import type { ReactNode } from 'react';
import { View } from 'react-native';
import { layStanding } from '@almodeer/charts';
import { firstName } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { Icon } from '../../ui/Icon';
import { ArrowRightIcon, ArrowUpIcon } from '../../ui/icons';
import { Drawing } from '../Drawing';
import { Face } from '../marks';
import { Shapes } from '../Shapes';
import type { StandingProps } from './contract';
import { placed, useWorkRoom } from './shared';

/** Everybody by influence and interest, and the way to deal with someone that each part of it stands for. */
export function Standing({ said, people, words }: StandingProps) {
  const { c } = useLook();
  const roomOf = useWorkRoom();
  const byId = new Map(people.map((p) => [p.id, p]));
  const say = (key: string): ReactNode => {
    if (key === 'influence' || key === 'interest')
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: key === 'interest' ? 'flex-end' : 'flex-start' }}>
          {key === 'influence' ? <Icon icon={ArrowUpIcon} size={13} color={c.mute} /> : null}
          <Words as="small" tone="mute">
            {words[key]}
          </Words>
          {key === 'interest' ? <Icon icon={ArrowRightIcon} directional size={13} color={c.mute} /> : null}
        </View>
      );
    return (
      <Words as="small" weight="600">
        {words[key as keyof typeof words]}
      </Words>
    );
  };
  return (
    <Drawing
      said={said}
      draw={(room) => {
        const laid = layStanding(roomOf(room), people);
        const face = marks.face.medium * room.scale;
        return {
          height: laid.height,
          over: <Shapes of={laid.shapes} />,
          labels: placed(laid.places, say, (key) => key === 'influence' || key === 'interest'),
          press: laid.people.map(({ id, s, y, w }) => {
            const { who, open } = byId.get(id)!;
            const wide = Math.min(w, face * 1.5);
            return (
              <Target key={id} to={open} aria-label={who.name} style={{ position: 'absolute', start: s - wide / 2, top: y, width: wide, alignItems: 'center', gap: 2 }}>
                {({ hovered }) => (
                  <>
                    <Face size="medium" initials={who.initials} side={who.side} {...(who.photo ? { photo: who.photo } : {})} />
                    <Words as="small" weight="600" align="center" record piece style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                      {firstName(who.name)}
                    </Words>
                  </>
                )}
              </Target>
            );
          }),
        };
      }}
    />
  );
}
