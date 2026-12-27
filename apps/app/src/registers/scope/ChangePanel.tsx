import { useRef } from 'react';
import { itemTitle } from '@almodeer/domain';
import { byHandWords, interpolate, isolateName } from '@almodeer/i18n';
import type { FindClause } from '../../contract/byHand/useClause';
import { asItem, ChangeFact } from '../../contract/facts/FactPanels';
import { useSaying, type Fact } from '../../contract/facts/useFacts';
import { useLook } from '../../kit';
import type { Back, ScopeActs } from './contract';

/** A deliverable that was added by hand, changed: every field of it, and its clause. */
export function ChangePanel({ name, fact, find, acts, onClose, onDone }: { name: string; fact: Fact; find: FindClause; acts: Pick<ScopeActs, 'change'>; onClose: () => void; onDone: (words: string, back?: Back) => void }) {
  const { locale } = useLook();
  const back = useRef<Back>(undefined);
  const said = useRef(name);
  const saying = useSaying(async ({ version }, verdict) => {
    if (verdict.action !== 'correct') return;
    const { action: _correct, ...to } = verdict;
    back.current = await acts.change({ ...fact, version }, to);
    said.current = itemTitle({ ...asItem(fact), fields: to.fields } as ReturnType<typeof asItem>);
  });
  return <ChangeFact fact={fact} of={saying} title={name} find={find} onClose={onClose} onDone={() => onDone(interpolate(byHandWords(locale).changed, { name: isolateName(locale, said.current) }), back.current)} />;
}
