import { useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { correctionWords } from '@almodeer/i18n';
import type { DraftKind } from '../drafts/names';
import { Act, landOver, useLook, Words } from '../kit';
import { errorCode } from '../lib/trpc';
import { useCorrection, type Correction } from './useCorrection';

/** What a panel calls each of its fields, and what the record says there now, in words; null for nothing. */
export type Named<D extends object> = Record<keyof D, { label: string; said: string | null }>;

/**
 * What stands in the record now, under a field that somebody else changed while the person was writing, and a press that
 * takes it. `help` is for a field that says it itself, so that it is heard with the field.
 */
export function useStands<D extends object>(correction: Pick<Correction<D>, 'clashes' | 'letGo' | 'news'>, named: Named<D>) {
  const { locale } = useLook();
  const w = correctionWords(locale);
  const { clashes, letGo, news } = correction;
  const help = (key: keyof D) => (clashes.includes(key) ? w.now(named[key].said) : undefined);
  const labels = (of: readonly (keyof D)[]) => of.map((key) => named[key].label);
  return {
    help,
    /** Under a field: `heard`, where the field says it already, leaves the press. */
    under: (key: keyof D, heard = false) =>
      clashes.includes(key) ? (
        <Under says={heard ? undefined : help(key)} said={w.takeSaid(named[key].label)} words={w.take} onTake={() => letGo(key)} />
      ) : null,
    why: news ? w.changed({ both: labels(news.both), theirs: labels(news.theirs) }) : undefined,
  };
}

/** The press goes once what stands is taken, so the keyboard goes to the field that holds it now. */
function Under({ says, said, words, onTake }: { says: string | undefined; said: string; words: string; onTake: () => void }) {
  const node = useRef<ComponentRef<typeof View>>(null);
  return (
    <View ref={node} style={{ alignItems: 'flex-start', marginTop: says ? 6 : 0 }}>
      {says ? (
        <Words as="small" tone="mute">
          {says}
        </Words>
      ) : null}
      <Act
        small
        said={said}
        onPress={() => {
          onTake();
          landOver(node.current);
        }}
      >
        {words}
      </Act>
    </View>
  );
}

export type Stands<D extends object> = ReturnType<typeof useStands<D>>;

/** Both at once, for a panel that writes over one record: what is written, and what stands under it where somebody else changed that. */
export function useWrittenOver<D extends object>(kind: DraftKind, record: string | null, version: number, now: D, named: Named<D>) {
  const correction = useCorrection(kind, record, version, now);
  return {
    ...correction,
    ...useStands(correction, named),
    /** For a change that the server refused: where somebody else's came first, the person is told what it was. */
    failed: (error: unknown) => {
      if (errorCode(error) === 'changedElsewhere') correction.refused();
    },
  };
}

export type WrittenOver<D extends object> = ReturnType<typeof useWrittenOver<D>>;
