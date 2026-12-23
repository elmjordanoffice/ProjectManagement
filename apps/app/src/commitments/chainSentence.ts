import type { MergedChain } from '@almodeer/domain';
import { pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { joinList, taskName, taskNames } from '../plan/format';

/**
 * The chain's sentence: "Write the solution design document holds up 19 commitments." The names are
 * task names, quoted and isolated on an Arabic page (docs/design-system.md section 11). Two or more
 * are quoted in English too, so a name with its own "and" ("UX design and clickable prototype") is
 * never read as two: "“Write the solution design document” and “UX design” hold up 19 commitments."
 */
export function chainSentence(locale: Locale, m: Messages, chain: MergedChain, nameOf: (id: string) => string): string {
  const roots = chain.roots.map((r) => nameOf(r.taskId));
  return roots.length === 1
    ? pluralise(locale, m.commitments.chainHoldsUp, chain.downstream, { name: taskName(locale, roots[0]!) })
    : pluralise(locale, m.commitments.chainsHoldUp, chain.downstream, { names: locale === 'ar' ? taskNames(locale, roots) : joinList(locale, roots.map((r) => `“${r}”`)) });
}
