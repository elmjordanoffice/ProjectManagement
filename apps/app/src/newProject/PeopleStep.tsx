import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { headlines, interpolate, isolate, personName } from '@almodeer/i18n';
import type { MatterPerson } from '@almodeer/domain';
import { Face } from '../drawings';
import { Act, Acts, Field, Heading, LargeThing, Menu, Row, Rows, Toggle, useLook, Words } from '../kit';
import { LEVEL } from '../kit/parts/Buttons';
import { Warning } from '../kit/parts/Warning';
import { useSession } from '../state/session';
import { faceOf } from '../today/faces';
import { nextKey } from './choose';
import { peopleProblems, PERSON_ROLES, sideOfRole, type PersonRole, type PersonRow } from './form';
import { PersonPanel, problemWords } from './PersonPanel';
import { useStart } from './start';
import { APART, Out, Word } from './Word';

type Side = ReturnType<typeof sideOfRole>;

/** Who manages the project: the person who starts it, or the member they name. */
export function useManager(): MatterPerson {
  const { setup, form } = useStart();
  const { me } = useSession();
  const named = setup.members.find((member) => member.id === form.managerId);
  return { name: named?.name ?? me.user.name, side: 'internal' };
}

/** The third step: the people of either side, each with what they do here. */
export function PeopleStep() {
  const { locale } = useLook();
  const { me } = useSession();
  const { w, setup, form, sprints, set, go } = useStart();
  const [open, setOpen] = useState<PersonRow | null>(null);
  const mine = form.managerId === null;
  const p = w.people;
  const add = (role: PersonRole) => setOpen({ key: nextKey(), name: '', email: '', roleTitle: '', role });
  const keep = (person: PersonRow) => {
    set({ people: form.people.some((x) => x.key === person.key) ? form.people.map((x) => (x.key === person.key ? person : x)) : [...form.people, person] });
    setOpen(null);
  };
  const people = (side: Side) => (mine ? form.people.filter((x) => sideOfRole(x.role) === side) : []);
  const problems = peopleProblems(form, me.user);
  const row = (person: PersonRow) => <PersonLine key={person.key} person={person} problem={problems[person.key] ? problemWords(w, problems[person.key]!) : null} onOpen={() => setOpen(person)} />;
  return (
    <>
      <LargeThing says={headlines.newProject.people({ locale, today: setup.today })} landing="step" />
      <SideOf name={form.ourParty} label={p.ours} onName={(ourParty) => set({ ourParty })} onAdd={mine ? () => add('team') : null}>
        <Rows label={form.ourParty.trim() || p.ours}>
          <Manager />
          {people('ours').map(row)}
        </Rows>
      </SideOf>
      {mine ? (
        <SideOf name={form.client} label={p.theirs} onName={(client) => set({ client })} onAdd={form.client.trim() ? () => add('client_rep') : null} under={sprints ? <Part /> : null}>
          {people('theirs').length ? (
            <Rows label={form.client.trim() || p.theirs}>{people('theirs').map(row)}</Rows>
          ) : form.client.trim() ? null : (
            <Words as="note" tone="mute">
              {p.noClient}
            </Words>
          )}
        </SideOf>
      ) : null}
      {form.finishesOn ? null : (
        <View style={{ marginTop: 28, gap: 4 }}>
          <Words>{p.noDate}</Words>
          <Acts>
            <Act onPress={() => go('details')}>{p.setDate}</Act>
          </Acts>
        </View>
      )}
      <Words as="note" tone="mute" style={{ marginTop: 28 }}>
        {mine ? p.quiet : <HandsOver />}
      </Words>
      {open ? <PersonPanel key={open.key} person={open} isNew={!form.people.some((x) => x.key === open.key)} onKeep={keep} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function HandsOver() {
  const { locale } = useLook();
  const { w, hasContract } = useStart();
  return <Words>{interpolate(hasContract ? w.people.handsContract : w.people.handsOver, { name: personName(locale, useManager().name) })}</Words>;
}

/** Whether the client plans the sprints with us. */
function Part() {
  const { w, form, set } = useStart();
  const on = form.clientPart === 'with_client';
  return (
    <View style={{ marginTop: 8 }}>
      <Toggle label={w.people.part} note={on ? w.people.partOn : w.people.partOff} on={on} onChange={(to) => set({ clientPart: to ? 'with_client' : 'our_side' })} />
    </View>
  );
}

/** A side of the project under its own name, which can be changed there. */
function SideOf({ name, label, onName, onAdd, under, children }: { name: string; /** What it is called while it has no name. */ label: string; onName: (name: string) => void; onAdd: (() => void) | null; under?: ReactNode; children: ReactNode }) {
  const { w } = useStart();
  const [writing, setWriting] = useState<string | null>(null);
  const keep = () => {
    if (writing?.trim()) onName(writing.trim());
    setWriting(null);
  };
  const named = name.trim();
  return (
    <View role="region" aria-label={named || label} style={{ marginTop: 36, gap: 4 }}>
      {writing === null ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
          <View style={{ flexShrink: 1 }}>
            <Heading size="name">{named ? <Words record="whole">{named}</Words> : label}</Heading>
          </View>
          {named ? (
            <Act small said={`${w.people.rename}: ${isolate(named)}`} onPress={() => setWriting(name)}>
              {w.people.rename}
            </Act>
          ) : null}
        </View>
      ) : (
        <View>
          <Field label={label} value={writing} onChange={setWriting} onSubmit={keep} focused />
          <Acts>
            <Act onPress={keep}>{w.people.keep}</Act>
          </Acts>
        </View>
      )}
      {children}
      {writing === null && (onAdd || !named) ? (
        <Acts>
          {onAdd ? (
            <Act said={interpolate(w.people.addTo, { side: isolate(named || label) })} onPress={onAdd}>
              {w.people.add}
            </Act>
          ) : null}
          {named ? null : <Act onPress={() => setWriting(name)}>{w.people.nameIt}</Act>}
        </Acts>
      ) : null}
      {under}
    </View>
  );
}

/** Who manages it. An owner or an administrator may name someone else, who then adds the rest. */
function Manager() {
  const { w, setup, form, set } = useStart();
  const { me } = useSession();
  const manager = useManager();
  const p = w.people;
  const groups = [
    form.managerId ? [{ words: p.me, onPress: () => set({ managerId: null }) }] : [],
    setup.members.map((member) => ({ words: isolate(member.name), note: isolate(member.email), on: member.id === form.managerId, onPress: () => set({ managerId: member.id }) })),
  ];
  return (
    <Row
      face={<Face {...faceOf(manager, me.user.name)} size="phone" />}
      name={manager.name}
      note={p.managerIs}
      end={
        setup.namesManager && setup.members.length ? (
          <Menu
            label={p.choose}
            groups={groups}
            button={(way) => (
              <Act ends {...way}>
                {p.someoneElse}
              </Act>
            )}
          />
        ) : undefined
      }
    />
  );
}

/** Someone on the list: their name opens what is known of them, and their role changes where it stands. */
function PersonLine({ person, problem, onOpen }: { person: PersonRow; problem: string | null; onOpen: () => void }) {
  const { m } = useLook();
  const { w, form, set, takeOff } = useStart();
  const name = person.name.trim() || w.person.name;
  const role = (to: PersonRole) => set({ people: form.people.map((x) => (x.key === person.key ? { ...x, role: to } : x)) });
  return (
    <Row
      face={<Face {...faceOf({ name, side: sideOfRole(person.role) === 'theirs' ? 'client' : 'internal' }, '')} size="phone" />}
      name={name}
      open={{ onPress: onOpen }}
      note={
        <View style={[LEVEL, { gap: 2, maxWidth: '100%', paddingTop: APART }]}>
          <View style={[LEVEL, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 }]}>
            <Word said={interpolate(w.people.role, { name })} groups={[PERSON_ROLES.map((to) => ({ words: m.projectRoles[to], note: m.projectRoleHints[to], on: to === person.role, onPress: () => role(to) }))]}>
              {m.projectRoles[person.role]}
            </Word>
            {person.email.trim() ? (
              <Words as="note" tone="mute" record="whole" style={{ flexShrink: 1, minWidth: 0 }}>
                {person.email.trim()}
              </Words>
            ) : null}
          </View>
          {problem ? (
            <View role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
              <Warning beside="note" size={16} />
              <Words as="note" style={{ flexShrink: 1 }}>
                {problem}
              </Words>
            </View>
          ) : null}
        </View>
      }
      end={<Out label={interpolate(w.people.takeOff, { name })} onPress={() => takeOff(person)} />}
    />
  );
}
