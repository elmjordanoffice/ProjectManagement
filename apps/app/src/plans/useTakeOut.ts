/** Taking a line or a slide out of a paper: it is said, and can be put back where it was. */
import type { SectionValue } from '@almodeer/domain';
import { useLook } from '../kit';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { without } from './putting';
import type { PlanWriter } from './writer';

interface Paper {
  at: PlanWriter['at'];
  write: (section: string, value: SectionValue) => void;
  flush: () => Promise<boolean>;
}

export function useTakeOut({ at, write, flush }: Paper): (section: string, id: string, said: string) => void {
  const { m } = useLook();
  const say = useSaid();
  const did = useDid();
  return (section, id, said) => {
    const value = at(section);
    if (!value) return;
    const { back } = without(value, id);
    // The section as it is by then: what was typed in it since stays.
    const change = async (to: (now: SectionValue) => SectionValue) => {
      write(section, to(at(section) ?? value));
      if (!(await flush())) throw new Error('notSaved');
    };
    const out = (now: SectionValue) => without(now, id).value;
    write(section, out(value));
    say.success(said, { label: m.plan.undo, run: did(said, () => change(back), () => change(out)) });
  };
}
