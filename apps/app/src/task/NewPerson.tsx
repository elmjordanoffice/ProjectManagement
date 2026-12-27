/**
 * Somebody who isn't on the project yet, put onto it from the work they are to do: they have it as soon as they are added,
 * whether they have accepted or not. The invitation of whoever will sign in is shown next, as on Team and roles.
 */
import { Loading, NotLoaded, Panel, type PanelProps } from '../kit/parts';
import { land } from '../kit/parts/landing';
import { usePlanActions } from '../plan/actions';
import { AddPanel } from '../team/AddPanel';
import { InvitationPanel } from '../team/InvitationPanel';
import { useTeam, useTeamWords } from '../team/useTeam';
import { useTaskPage } from './useTask';

export function NewPerson({ named, within }: { named: string; within: Pick<PanelProps, 'back' | 'sub'> }) {
  const { snapshot, task, change, close, go } = useTaskPage();
  const actions = usePlanActions();
  const w = useTeamWords(snapshot.today);
  const { read, error, retry } = useTeam({ ahead: false });
  if (!read)
    return (
      <Panel open {...within} onClose={close} title={w.adding.title}>
        {error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'rows', count: 3 }]} />}
      </Panel>
    );
  return (
    <AddPanel
      parties={read.parties}
      named={named}
      within={within}
      w={w}
      onClose={close}
      onAdded={({ personId, invitationId }) => {
        go(invitationId ? { at: 'invited', id: invitationId } : { at: 'who' });
        void change('who', () => actions.assign(task, personId, 100)).then((done) => done && !invitationId && land('who'));
      }}
    />
  );
}

export function Invited({ id, back }: { id: string; back: NonNullable<PanelProps['back']> }) {
  const { snapshot, close } = useTaskPage();
  const w = useTeamWords(snapshot.today);
  const { read } = useTeam({ ahead: false });
  return read ? <InvitationPanel id={id} read={read} back={back} w={w} onClose={close} /> : null;
}
