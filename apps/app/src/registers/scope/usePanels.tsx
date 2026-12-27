import { useState, type ReactNode } from 'react';
import { byHandWords, interpolate, isolateName, scopePageWords } from '@almodeer/i18n';
import { AddFact } from '../../contract/byHand/AddFact';
import type { FindClause } from '../../contract/byHand/useClause';
import { useLook } from '../../kit';
import { useShut } from '../../state/goOn';
import { ExportPanel } from '../ExportPanel';
import { useSaid, type Back } from '../useSaid';
import { ChangePanel } from './ChangePanel';
import { CheckForm } from './CheckForm';
import type { ScopeActs, ScopeSeen } from './contract';
import { DeliverablePanel, RecordPanel } from './DeliverablePanel';
import { DraftsPanel } from './DraftsPanel';
import { ExcusePanel } from './ExcusePanel';
import { LinkPanel } from './LinkPanel';

/** What opens beside the deliverables, one at a time. */
export type ScopeOpen = { is: 'one' | 'link' | 'fine' | 'change'; id: string } | { is: 'add'; id: string | null } | { is: 'check'; id: string; check: string } | { is: 'new' | 'excuse' | 'drafts' | 'export' } | null;

/** `find` finds a clause for what is added by hand. */
export function usePanels(seen: ScopeSeen, acts: ScopeActs, find: FindClause, opens: ScopeOpen = null): { open: (what: ScopeOpen) => void; said: ReactNode; tell: (words: string, back?: Back) => void; panels: ReactNode } {
  const { locale } = useLook();
  const [now, open] = useState<ScopeOpen>(opens);
  const { tell, said } = useSaid('scope-said', acts.did);
  const w = scopePageWords(locale);
  const close = useShut(now, open);
  const done = (words: string, back?: Back) => tell(words, back, !close());
  const one = now && 'id' in now ? (seen.deliverables.find(({ id }) => id === now.id) ?? null) : null;
  const panel = () => {
    switch (now?.is) {
      case 'one':
        return one ? (
          <DeliverablePanel
            key={one.id}
            seen={seen}
            one={one}
            onClose={close}
            onAdd={() => open({ is: 'add', id: one.id })}
            onCheck={(check) => open({ is: 'check', id: one.id, check: check.id })}
            onLink={() => open({ is: 'link', id: one.id })}
            onChange={() => open({ is: 'change', id: one.id })}
            onAway={async (fact) => done(interpolate(byHandWords(locale).awayDone, { name: isolateName(locale, one.name) }), await acts.takeOff(fact))}
            onWork={(id) => {
              close();
              acts.openWork(id);
            }}
            onFine={() => open({ is: 'fine', id: one.id })}
            onAgain={async (kind) => {
              await acts.unexcuse(kind, one);
              done(kind === 'criteria' ? w.excuse.backDone : w.excuse.openBackDone);
            }}
          />
        ) : null;
      case 'new':
        return <AddFact kind="deliverable" find={find} add={acts.add} onClose={close} onDone={done} />;
      case 'change':
        return one?.fact ? <ChangePanel key={one.id} name={one.name} fact={one.fact} find={find} acts={acts} onClose={close} onDone={done} /> : null;
      case 'check': {
        const check = one?.steps.checks.find(({ id }) => id === now.check);
        return check ? <RecordPanel key={check.id} check={check} today={seen.today} acts={acts} onClose={close} onDone={() => done(w.one.saved)} /> : null;
      }
      case 'add':
        return <CheckForm key={now.id} seen={seen} on={one} acts={acts} onClose={close} onDone={done} />;
      case 'link':
        return one ? <LinkPanel key={one.id} seen={seen} one={one} acts={acts} onClose={close} onDone={done} /> : null;
      case 'fine':
        return one ? <ExcusePanel key={one.id} kind="openChecks" of={[one]} acts={acts} onClose={close} onDone={done} /> : null;
      case 'excuse':
        return <ExcusePanel kind="criteria" of={seen.deliverables.filter(({ steps, excused }) => !steps.done.criteria && !excused)} acts={acts} onClose={close} onDone={done} />;
      case 'drafts':
        return seen.drafts.length ? <DraftsPanel drafts={seen.drafts} acts={acts} onClose={close} onDone={done} /> : null;
      case 'export':
        return <ExportPanel open onClose={close} title={w.table.exportTitle} link={acts.exportLink} />;
      default:
        return null;
    }
  };
  return { open, said, tell, panels: panel() };
}
