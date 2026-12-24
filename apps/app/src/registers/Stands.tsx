import { View } from 'react-native';
import { correctionWords } from '@almodeer/i18n';
import { Act, useLook, Words } from '../kit';
import type { Correction } from './useCorrection';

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
        <View style={{ alignItems: 'flex-start', marginTop: heard ? 0 : 6 }}>
          {heard ? null : (
            <Words as="small" tone="mute">
              {help(key)}
            </Words>
          )}
          <Act small said={w.takeSaid(named[key].label)} onPress={() => letGo(key)}>
            {w.take}
          </Act>
        </View>
      ) : null,
    why: news ? w.changed({ both: labels(news.both), theirs: labels(news.theirs) }) : undefined,
  };
}

export type Stands<D extends object> = ReturnType<typeof useStands<D>>;
