import { View } from 'react-native';
import { formatNumber } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Face, type FaceProps } from '../drawings/marks';
import { useGround } from './Ground';
import { useLook } from './look';
import { Words } from './Words';

/** The gap that a face cuts around itself out of the one it lies over. */
export const FACE_CUT = 2;
/** How far one face lies over the next. With its cut it stops short of the widest two letters, a W and an M, so both letters of each stay whole. */
const OVER = 3;
const SIZE = marks.face.close;

export interface FaceRowProps {
  people: readonly (Pick<FaceProps, 'initials' | 'side' | 'photo'> & { id: string })[];
  /** How many stand there before the rest is a number. */
  most?: number;
  /** Whoever else there is, beside the people given. */
  more?: number;
  /** The colour under them, where they stand on a pane that lays it itself. */
  ground?: string;
}

/** Several people on one line, each face a little over the one before it. Their names, or how many they are, stand beside them in words. */
export function FaceRow({ people, most = people.length, more = 0, ground }: FaceRowProps) {
  const { c, letters, locale } = useLook();
  const under = useGround();
  const place = (first: boolean) => ({ borderRadius: SIZE / 2, boxShadow: `0px 0px 0px ${FACE_CUT}px ${ground ?? under}`, marginStart: first ? 0 : -OVER }) as const;
  const rest = more + Math.max(0, people.length - most);
  return (
    <View aria-hidden style={{ flexDirection: 'row' }}>
      {people.slice(0, most).map(({ id, initials, side, photo }, i) => (
        <View key={id} style={place(i === 0)}>
          <Face initials={initials} side={side} photo={photo} size="close" />
        </View>
      ))}
      {rest ? (
        <View style={[place(people.length === 0), { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', backgroundColor: c.faceUs }]}>
          <Words hidden as="small" weight="600" grows={1} style={{ color: c.onFaceUs, fontFamily: letters('small', { weight: '600', script: 'en' }).fontFamily, fontSize: 13, lineHeight: 16, writingDirection: 'ltr' }}>
            {`+${formatNumber(locale, rest)}`}
          </Words>
        </View>
      ) : null}
    </View>
  );
}
