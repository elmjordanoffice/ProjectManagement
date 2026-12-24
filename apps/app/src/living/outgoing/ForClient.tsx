import { View } from 'react-native';
import { Face } from '../../drawings';
import { Words } from '../../kit';
import { usePeople } from '../../screens/hooks';
import { initialsOf } from '../../ui';

/** Who at the client it is for: a fact, read from the project's people. */
export function ForClient() {
  const people = usePeople().data;
  const person = people?.parties.flatMap((p) => p.people).find((p) => p.projectRole === 'client_rep');
  if (!person) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, marginTop: 18 }}>
      <Face initials={initialsOf(person.name)} side="client" size="small" />
      <View style={{ flexShrink: 1 }}>
        <Words as="note" weight="600" record>
          {person.name}
        </Words>
        {person.roleTitle ? (
          <Words as="note" tone="mute" record>
            {person.roleTitle}
          </Words>
        ) : null}
      </View>
    </View>
  );
}
