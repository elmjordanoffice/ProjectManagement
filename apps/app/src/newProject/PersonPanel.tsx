import { useState } from 'react';
import { View } from 'react-native';
import { Choices, Field, Go, Panel, useLook, Words } from '../kit';
import { useSession } from '../state/session';
import { useSpots } from '../task/spots';
import { peopleProblems, PERSON_ROLES, type PersonProblem, type PersonRow } from './form';
import { useStart, type Start } from './start';

export const problemWords = (w: Start['w'], problem: PersonProblem): string =>
  ({ personNeedsName: w.person.needsName, emailInvalid: w.person.emailWrong, duplicateEmail: w.person.emailTwice, clientNeeded: w.refused.clientNeeded })[problem];

/** Someone who is added to the project, or changed: their name, how to reach them, and what they do here. */
export function PersonPanel({ person, isNew, onKeep, onClose }: { person: PersonRow; isNew: boolean; onKeep: (person: PersonRow) => void; onClose: () => void }) {
  const { m } = useLook();
  const { w, form } = useStart();
  const { me } = useSession();
  const { spot, goTo } = useSpots();
  const [now, setNow] = useState(person);
  const [left, setLeft] = useState(false);
  const p = w.person;
  // Judged with everybody else on the list, whose addresses count as well.
  const problem = peopleProblems({ ...form, people: [...form.people.filter((x) => x.key !== now.key), now] }, me.user)[now.key];
  const wrongEmail = problem === 'emailInvalid' || problem === 'duplicateEmail';
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={isNew ? w.people.add : person.name.trim() || w.people.add}
      named={!isNew}
      foot={
        <Go wide notYet={problem ? problemWords(w, problem) : null} missing={() => goTo(problem === 'personNeedsName' ? 'name' : problem === 'clientNeeded' ? 'role' : 'email')} onPress={() => onKeep(now)}>
          {isNew ? p.add : p.keep}
        </Go>
      }
    >
      <View style={{ gap: 22 }}>
        <View ref={spot('name')}>
          <Field label={p.name} value={now.name} onChange={(name) => setNow({ ...now, name })} />
        </View>
        <View ref={spot('email')}>
          <Field
            label={p.email}
            kind="email"
            value={now.email}
            onChange={(email) => {
              setLeft(false);
              setNow({ ...now, email });
            }}
            onLeave={() => setLeft(true)}
            help={p.emailHelp}
            error={wrongEmail && left ? problemWords(w, problem) : null}
          />
        </View>
        <Field label={p.job} value={now.roleTitle} onChange={(roleTitle) => setNow({ ...now, roleTitle })} />
        <View ref={spot('role')}>
          <Words as="note" weight="600" hidden style={{ marginBottom: 6 }}>
            {p.role}
          </Words>
          <Choices label={p.role} across="whole" chosen={now.role} onChoose={(role) => setNow({ ...now, role })} choices={PERSON_ROLES.map((id) => ({ id, words: m.projectRoles[id], note: m.projectRoleHints[id] }))} />
        </View>
      </View>
    </Panel>
  );
}
