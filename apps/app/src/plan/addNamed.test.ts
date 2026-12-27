import { describe, expect, it } from 'vitest';
import type { PlanActions } from './actions';
import { addNamed } from './addNamed';

const actions = (addTask: PlanActions['addTask']) => ({ addTask }) as PlanActions;

describe('a piece added by its name', () => {
  it('is answered once the server has it, though the page never ends reading the plan again', async () => {
    const id = await addNamed(
      actions((_, _refused, added) => {
        added?.('one');
        return new Promise(() => undefined);
      }),
      { name: 'Agree the icons' },
    );
    expect(id).toBe('one');
  });

  it('is thrown with the reason when it is refused', async () => {
    const why = new Error('no');
    const asked = addNamed(
      actions(async (_, refused) => {
        refused?.(why);
        return null;
      }),
      { name: 'Agree the icons' },
    );
    await expect(asked).rejects.toBe(why);
  });
});
