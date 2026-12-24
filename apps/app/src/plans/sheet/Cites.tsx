/**
 * The clauses a plan's line stands on: numbers in the sheet's margin where it has the room, as a contract has its own, and
 * after the line's last word elsewhere. Whoever may read the contract opens them; for everyone else they are words.
 */
import { createContext, Fragment, useContext, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { PlanRef } from '@almodeer/domain';
import { clausePlace } from '@almodeer/i18n';
import { clauseSource } from '../../contract/clauses';
import { HEARD, SourceLink, useLook, Words, type Source } from '../../kit';
import { Margin, useMargin } from '../../kit/sheet';
import { clauseIn } from '../refLabel';
import type { ClausesOf } from '../useClauses';

const Clauses = createContext<ClausesOf>(() => []);
/** Gives every line under it the clauses that its sources were read from. */
export const ClausesFrom = Clauses.Provider;

export interface Cite {
  label: string;
  /** As the margin has it: "4.3". */
  short: string;
  source: Source | null;
}

/** Each clause once, in the order the line's sources name them. */
export function useCites(): (refs: readonly PlanRef[]) => Cite[] {
  const { locale } = useLook();
  const clausesOf = useContext(Clauses);
  return (refs) => {
    const by = new Map<string, Cite>();
    for (const ref of refs) {
      const ats = clausesOf(ref.id);
      for (const at of ats) {
        const source = clauseSource(locale, at);
        if (source && !by.has(source.label)) by.set(source.label, { label: source.label, short: at.clause ?? source.label, source });
      }
      const said = ats.length ? null : clauseIn(ref.label);
      const label = said && clausePlace(locale, said.clause, said.title);
      if (said && label && !by.has(label)) by.set(label, { label, short: said.clause, source: null });
    }
    return [...by.values()];
  };
}

function One({ of, short = false, stacked = false }: { of: Cite; short?: boolean; stacked?: boolean }) {
  if (of.source) return <SourceLink source={of.source} short={short ? of.short : undefined} stacked={stacked} />;
  return (
    <Words as="small" tone="mute" piece>
      {short ? (
        <>
          <Text style={HEARD}>{of.label}</Text>
          <Text aria-hidden>{of.short}</Text>
        </>
      ) : (
        of.label
      )}
    </Words>
  );
}

/** After the last word, inside the same words. */
export function CitesAfter({ refs }: { refs: readonly PlanRef[] }) {
  return useCites()(refs).map((c, i) => (
    <Fragment key={c.label}>
      {/* Two of them stand a little further from each other than from the words. */}
      {i ? '  ' : ' '}
      <One of={c} />
    </Fragment>
  ));
}

/** Each on a line of its own, or beside each other under the words. */
export function CitesList({ refs, across = false }: { refs: readonly PlanRef[]; across?: boolean }) {
  const cites = useCites()(refs);
  if (!cites.length) return null;
  return (
    <View style={across ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 6 } : { alignItems: 'flex-end', rowGap: 6 }}>
      {cites.map((c) => (
        <One key={c.label} of={c} />
      ))}
    </View>
  );
}

/** In the margin beside a line, which is as wide as the sheet's words. */
export function CitesBeside({ refs, line }: { refs: readonly PlanRef[]; line: number }) {
  const margin = useMargin();
  const cites = useCites()(refs);
  if (!margin || !cites.length) return null;
  return (
    <Margin line={line}>
      {cites.map((c) => (
        <One key={c.label} of={c} short stacked={cites.length > 1} />
      ))}
    </Margin>
  );
}

/** Words with the clauses that prove them after the last one, where the margin has no room for them. */
export function useAfter(): (refs: readonly PlanRef[]) => ReactNode {
  const margin = useMargin();
  return (refs) => (margin ? null : <CitesAfter refs={refs} />);
}
