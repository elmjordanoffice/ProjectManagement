import { useState, type ReactNode } from 'react';
import type { ContractItemKind } from '@almodeer/domain';
import { byHandWords } from '@almodeer/i18n';
import { Act, Menu, Second, useLook } from '../../kit';
import { useSaid } from '../../registers/useSaid';
import { useShut } from '../../state/goOn';
import { useDid } from '../../state/history';
import { AddFact } from './AddFact';
import { useByHand } from './useByHand';
import { useFindClause } from './useFindClause';

/** What we owe each other, then its dates and money, then what it is. */
const KINDS: readonly (readonly ContractItemKind[])[] = [
  ['deliverable', 'acceptance_criterion', 'obligation'],
  ['milestone', 'payment_term', 'penalty'],
  ['scope', 'party', 'agreement'],
];

export interface AddingByHand {
  /** The button that lists what can be added. */
  way: ReactNode;
  /** The same as the quiet button beside a page's orange one. */
  second: ReactNode;
  /** What was added last, with its Undo, where the page keeps it. */
  said: ReactNode;
  panel: ReactNode;
}

/** Adding a fact of any kind by hand, for a page of the contract. It is held where the page doesn't change with what is added, so that what was done stays said. */
export function useAddByHand(deliverables: readonly string[]): AddingByHand {
  const { locale } = useLook();
  const w = byHandWords(locale);
  const [kind, setKind] = useState<ContractItemKind | null>(null);
  const { add } = useByHand();
  const find = useFindClause();
  const { tell, said } = useSaid('added-by-hand', useDid());
  const shut = useShut(kind, setKind);
  const groups = KINDS.map((kinds) => kinds.map((id) => ({ words: w.kinds[id], onPress: () => setKind(id) })));
  return {
    way: <Menu label={w.add} groups={groups} button={(way) => <Act {...way}>{w.add}</Act>} />,
    second: <Menu label={w.add} groups={groups} button={(way) => <Second {...way}>{w.add}</Second>} />,
    said,
    panel: kind ? <AddFact key={kind} kind={kind} deliverables={deliverables} find={find} add={add} onClose={shut} onDone={(words, back) => tell(words, back, !shut())} /> : null,
  };
}
