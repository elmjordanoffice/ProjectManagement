import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Easing, View } from 'react-native';
import { postFrame, postShapes, type PostPiece, type PostShare } from '@almodeer/charts';
import { postLaneSaid, postLaneWords, postSaid, slipWords, type PostLaneWords, type SlipBit } from '@almodeer/i18n';
import { formOf, movement } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { PostProps } from './contract';
import { useLaid, type Pen, type PenRoom } from './pen';
import { Bits, Said } from './said';
import { blend, seenBefore, shareOf } from './shares';

const curve = Easing.bezier(...movement.curve);

/** The shares as they are drawn now: on the way from what the person last saw, once there is something to see. */
function useTravel(from: readonly PostShare[], to: readonly PostShare[], ready: boolean): readonly PostShare[] {
  const { still } = useLook();
  const [drawn, setDrawn] = useState(from);
  const at = useRef(from);
  useEffect(() => {
    if (!ready) return;
    const start = at.current.length === to.length ? at.current : to;
    let first: number | null = null;
    const step = (now: number) => {
      first ??= now;
      const gone = still ? 1 : Math.min(1, (now - first) / movement.bend);
      at.current = blend(start, to, curve(gone));
      setDrawn(at.current);
      if (gone < 1 && JSON.stringify(start) !== JSON.stringify(to)) frame = requestAnimationFrame(step);
    };
    let frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, ready, still]);
  return still || drawn.length !== to.length ? to : drawn;
}

/** A lane's words are shorter on a phone. */
type Piece = PostPiece & { brief: boolean };

/** What we promised, as one line: time, money and work are each measured to it as a share of their own promise. */
export function Post({ lanes, before = lanes }: PostProps) {
  const { locale } = useLook();
  const key = JSON.stringify([lanes, before]);
  const { words, to, from } = useMemo(() => {
    const [now, was] = JSON.parse(key) as [PostProps['lanes'], PostProps['lanes']];
    return { words: now.map((lane) => postLaneWords(locale, lane)), to: now.map(shareOf), from: seenBefore(now, was) };
  }, [key, locale]);
  const lay = useCallback(
    (room: PenRoom, pen: Pen<Piece>) => {
      const brief = formOf('post', room.width, room.scale) === 0;
      return { of: words, ...postFrame(to, room, { width: (piece) => pen.width({ ...piece, brief }), height: (piece, w) => pen.height({ ...piece, brief }, w) }) };
    },
    [to, words],
  );
  const write = useCallback((piece: Piece) => <LaneWords piece={piece} words={words} />, [words]);
  const { onSize, laid, unseen } = useLaid(lay, write, key);
  const shares = useTravel(from, to, laid !== null);
  const shapes = laid && laid.bars.length === shares.length ? postShapes(laid, shares) : null;
  return (
    <Measured onSize={onSize}>
      <Drawing
        said={postSaid(locale, lanes)}
        draw={() => ({
          height: laid?.height ?? 0,
          under: shapes ? <Shapes of={shapes.under} /> : null,
          over: shapes ? <Shapes of={shapes.over} /> : null,
          labels: (laid?.labels ?? []).map(({ piece, ...label }) => ({
            ...label,
            // No mark comes near a word here, so none stands on a patch, which would show where a light falls on the tile.
            bare: true,
            // A lane is heard whole, at its name.
            silent: piece.is !== 'name',
            words:
              piece.is === 'name' ? (
                <Said words={postLaneSaid(locale, laid!.of[piece.lane]!)}>
                  <LaneWords piece={{ ...piece, brief: laid!.narrow }} words={laid!.of} />
                </Said>
              ) : (
                <LaneWords piece={{ ...piece, brief: laid!.narrow }} words={laid!.of} />
              ),
          })),
        })}
      />
      {unseen}
    </Measured>
  );
}

function LaneWords({ piece, words }: { piece: Piece; words: readonly PostLaneWords[] }) {
  const { locale } = useLook();
  if (piece.is === 'head') {
    return (
      <Words as="note" weight="600" piece>
        {slipWords(locale).post.head}
      </Words>
    );
  }
  const { brief } = piece;
  const lane = words[piece.lane]!;
  switch (piece.is) {
    case 'name':
      return brief ? (
        <Words as="note" tone="mute" piece>
          {lane.name}
        </Words>
      ) : (
        <Words weight="600" piece>
          {lane.name}
        </Words>
      );
    case 'promise':
      return (
        <Words as={brief ? 'small' : 'note'} weight="600" align="end" piece>
          {lane.promise}
        </Words>
      );
    case 'used':
      return (
        <Words as={brief ? 'small' : 'note'} weight="400" tone="mute" balance>
          {brief ? lane.usedBrief : lane.used}
        </Words>
      );
    case 'says': {
      const [says, also] = brief ? [lane.saysBrief, lane.alsoBrief] : [lane.says, lane.also];
      return (
        <View>
          <Words as="title">
            {lane.large.words}
          </Words>
          {says.length ? <Apart as="note" of={says} rest={says.some(({ strong }) => strong) ? 'ink' : 'mute'} /> : null}
          {also.length ? <Apart as={brief ? 'small' : 'note'} of={also} /> : null}
        </View>
      );
    }
  }
}

/** A figure and what it rests on: on one line while both fit, and else what it rests on starts the next. */
function Apart({ of, as, rest }: { of: readonly SlipBit[]; as: 'note' | 'small'; rest?: 'ink' | 'mute' }) {
  const parts = [of.filter(({ strong }) => strong), of.filter(({ strong }) => !strong).map((bit) => ({ ...bit, words: bit.words.trim() }))].filter((part) => part.length);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 4, alignItems: 'baseline' }}>
      {parts.map((part, i) => (
        <Bits key={i} as={as} rest={rest} of={part} balance />
      ))}
    </View>
  );
}
