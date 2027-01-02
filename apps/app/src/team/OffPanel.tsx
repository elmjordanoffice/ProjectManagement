import { View } from 'react-native';
import type { TeamPageWords } from '@almodeer/i18n';
import { Go, NotSaved, Panel, useTell, Words } from '../kit';
import { errorCode } from '../lib/trpc';
import { useCrewActs } from './useTeam';
import type { Invitation, Member } from './view';

/**
 * Takes somebody off this project, after saying what that ends and what stays. Whoever can sign in loses it at once and can be
 * invited again; whoever can't leaves altogether, as long as nothing here carries their name.
 */
export function OffPanel({ person, sent, w, onBack, onClose }: { person: Member; /** Their open invitation, which stops working. */ sent: Invitation | null; w: TeamPageWords; onBack: () => void; onClose: () => void }) {
  const tell = useTell();
  const { takeOff } = useCrewActs();
  const o = w.off;
  const why = errorCode(takeOff.error);
  const off = () => void takeOff.mutateAsync({ personId: person.id }).then(() => (onClose(), tell(w.offOf(person.name))), () => undefined);
  const says = person.hasAccount ? [o.access, o.stays, o.again] : [o.unsigned, ...(sent ? [o.invitation] : [])];
  return (
    <Panel
      open
      step="off"
      onClose={onClose}
      back={{ words: w.correcting.title, onPress: onBack }}
      title={w.takeOffOf(person.name)}
      foot={
        <>
          {takeOff.error ? <NotSaved error={takeOff.error} why={why && why in o.refused ? w.refusedOffOf(why as keyof typeof o.refused, person.name) : undefined} /> : null}
          <Go wide waiting={takeOff.isPending} onPress={off}>
            {o.act}
          </Go>
        </>
      }
    >
      <View style={{ gap: 12, paddingBottom: 12 }}>
        {says.map((line) => (
          <Words key={line}>{line}</Words>
        ))}
      </View>
    </Panel>
  );
}
