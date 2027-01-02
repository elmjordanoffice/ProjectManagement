import { beforeEach, describe, expect, it } from 'vitest';
import { tab } from '../tab';
import { keepLasting, lastingOf } from './lasting';
import { UndoHistory, type Rows, type UndoStep } from './undo';

const [ORG, ME, PROJECT] = ['org-1:project-a', 'layla', 'project-a'];
const plain: UndoStep = { before: null, after: null, revert: async () => null };
/** Three tasks that came in together, and come in again as others. */
const brought = (): UndoStep => {
  let rows: Rows = [{ taskId: 'a', version: 1 }];
  return { ...plain, page: 'schedule', rows: () => rows, reapply: async () => ((rows = [{ taskId: 'b', version: 1 }]), null) };
};
const opened = (who = ME) => {
  const history = new UndoHistory();
  history.enter(ORG);
  keepLasting(history, ORG, who, PROJECT);
  return history;
};
const kept = () => lastingOf(ME, PROJECT);

describe('the last change, once the page is loaded again', () => {
  beforeEach(() => tab.forget());

  it('is there with its words and its page while it is what brought rows in, and nobody else’s', () => {
    const history = opened();
    expect(kept()).toBeNull();
    history.name(history.push(ORG, brought())!, '3 tasks added');
    expect(kept()).toEqual({ rows: [{ taskId: 'a', version: 1 }], words: '3 tasks added', page: 'schedule' });
    expect([lastingOf('hana', PROJECT), lastingOf(ME, 'project-b')]).toEqual([null, null]);
  });

  it('is not while another change came after it, and is again once that one is undone', () => {
    const history = opened();
    history.push(ORG, brought());
    history.push(ORG, plain);
    expect(kept()).toBeNull();
    history.take(ORG);
    expect(kept()?.rows).toEqual([{ taskId: 'a', version: 1 }]);
  });

  it('goes when it is undone, and comes back with its new rows when it is made again', async () => {
    const history = opened();
    history.push(ORG, brought());
    const step = history.take(ORG)!;
    history.reverted(ORG, step, await step.revert(null));
    expect(kept()).toBeNull();
    const again = history.takeRedo(ORG)!;
    history.reapplied(ORG, again, await again.reapply!(null));
    expect(kept()?.rows).toEqual([{ taskId: 'b', version: 1 }]);
  });
});
