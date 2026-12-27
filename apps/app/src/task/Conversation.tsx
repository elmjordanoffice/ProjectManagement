import { SaidOf, useSaidOf } from '../conversation/SaidOf';
import { Fold } from './parts';
import { useTaskPage } from './useTask';

/** Where the team's conversation speaks of it, for whoever reads that. The way to a message closes the panel over it. */
export function ConversationFold() {
  const { task, close } = useTaskPage();
  const said = useSaidOf({ type: 'plan_task', id: task.id });
  if (!said) return null;
  return (
    <Fold id="conversation" title={said.w.title} note={said.note}>
      <SaidOf of={said} before={close} />
    </Fold>
  );
}
