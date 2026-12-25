import { useState, type ReactNode } from 'react';
import { useLanding, useLook, useTell, type Did } from '../../kit';
import { ExportPanel } from '../../registers/ExportPanel';
import { useShut } from '../../state/goOn';
import type { BudgetActs, BudgetOpen, BudgetSeen, OnDone } from './contract';
import { CostForm, CostPanel } from './CostPanels';
import { ImportPanel } from './ImportPanel';
import { LineForm, LinePanel } from './LinePanels';

/** Where the page says what was just done, with its way back. */
export const DONE = 'budget-done';

/** What a panel did, and the part of the page it belongs to. */
export type BudgetDid = Did & { at: 'lines' | 'costs' };

/** What opens beside the budget, one at a time, and what the last of them did. */
export function usePanels(seen: BudgetSeen, acts: BudgetActs, opens: BudgetOpen): { open: (what: BudgetOpen) => void; did: BudgetDid | null; panels: ReactNode } {
  const { m } = useLook();
  const land = useLanding();
  const tell = useTell();
  const [now, open] = useState<BudgetOpen>(opens);
  const [did, setDid] = useState<BudgetDid | null>(null);
  const { lines, costs } = seen.page;
  const close = useShut(now, open);
  const doneAt =
    (at: BudgetDid['at']): OnDone =>
    (words, back) => {
      // Taken back, from here or with Ctrl+Z, its words go, and the app says so.
      const undone = () => back!().finally(() => setDid((last) => (last?.words === words ? null : last)));
      setDid({ at, words, undo: back && acts.did(words, undone) });
      if (close()) land(DONE);
      else tell(words);
    };
  const done = doneAt('costs');
  const given = { seen, acts, onClose: close };
  const line = now && 'id' in now ? lines.find(({ id }) => id === now.id) : undefined;
  const cost = now && 'id' in now ? costs.find(({ id }) => id === now.id) : undefined;
  const panel = () => {
    switch (now?.is) {
      case 'line':
        return line ? <LinePanel key={line.id} {...given} line={line} onChange={() => open({ is: 'changeLine', id: line.id })} onAddCost={() => open({ is: 'newCost', line: line.id })} onCost={(id) => open({ is: 'cost', id })} /> : null;
      case 'changeLine':
        return line ? <LineForm key={line.id} {...given} line={line} onDone={doneAt('lines')} /> : null;
      case 'newLine':
        return <LineForm {...given} line={null} onDone={doneAt('lines')} />;
      case 'cost':
        return cost ? <CostPanel key={cost.id} {...given} cost={cost} onChange={() => open({ is: 'changeCost', id: cost.id })} onLine={(id) => open({ is: 'line', id })} onDone={done} /> : null;
      case 'changeCost':
        return cost ? <CostForm key={cost.id} {...given} cost={cost} onLine={null} onDone={done} /> : null;
      case 'newCost':
        return <CostForm {...given} cost={null} onLine={now.line ?? null} onDone={done} />;
      case 'import':
        return <ImportPanel {...given} first={now.file} onAddLine={() => open({ is: 'newLine' })} onDone={done} />;
      case 'export':
        return <ExportPanel open onClose={close} title={m.money.budget.exportTitle} link={acts.exportLink} />;
      default:
        return null;
    }
  };
  return { open, did, panels: panel() };
}
