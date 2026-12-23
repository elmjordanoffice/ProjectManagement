/**
 * Who waits on the reader, for What matters now, Today's people card and Run's sentence alike
 * (docs/spaces-and-registers.md section 5). A commitment of the reader's that is itself held up is left
 * out: whoever comes after it waits for the work that holds it up, and the people who own that work are
 * the ones to act, so none of them is said to wait on the reader.
 */
import type { CommitmentsData } from './data';

/** Each person once, with the commitments of the reader's they wait on; `among` keeps to those, as Today and Run keep to what is late or at risk. */
export function waitingOnMe(data: Pick<CommitmentsData, 'mine' | 'commitments'>, among?: ReadonlySet<string>): { personId: string; taskIds: string[] }[] {
  const heldUp = new Set(data.commitments.filter((c) => c.heldUp).map((c) => c.taskId));
  return (data.mine?.waitingOnMe ?? []).flatMap((w) => {
    const taskIds = w.taskIds.filter((id) => !heldUp.has(id) && (!among || among.has(id)));
    return taskIds.length > 0 ? [{ personId: w.personId, taskIds }] : [];
  });
}
