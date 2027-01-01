import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { seesEveryProject } from '@almodeer/domain';
import { formatDate, interpolate, isolateName, organisationPageWords, pluralise } from '@almodeer/i18n';
import { Face } from '../drawings/marks';
import { Facts, Field, Go, Row, Rows, useFound, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useHere } from '../shell/usePlaces';
import { Section, Sections } from '../settings/Section';
import { useShut, useTurn } from '../state/goOn';
import { useSession } from '../state/session';
import { Area, Read } from './Area';
import type { People as Those, Someone } from './data';
import { InvitationPanel, InvitePanel } from './Invite';
import { faceIn, PersonPanel } from './PersonPanel';

/** From this many people on, a name is found by writing it. */
const FINDS = 12;

/** Organisation, Members: who is in it, what each may do and the projects they are on. Never anyone's activity or workload. */
export function People() {
  const { locale } = useLook();
  const people = useQuery(useTRPC().organisation.members.queryOptions());
  const [inviting, setInviting] = useState(false);
  const turn = useTurn(inviting, setInviting);
  const w = organisationPageWords(locale).people;
  return (
    <>
      <Area page="members" end={people.data ? <Go onPress={() => setInviting(true)}>{w.invite}</Go> : undefined}>
        <Read of={people}>{(data) => <Everyone people={data} />}</Read>
      </Area>
      {people.data ? <InvitePanel open={inviting} onClose={() => turn(false)} /> : null}
    </>
  );
}

function Everyone({ people }: { people: Those }) {
  const { locale, m } = useLook();
  const { org } = useSession();
  const { people: w } = organisationPageWords(locale);
  const { memberList: old, members: membersOf, guests: guestsOf } = m.projects.organisation;
  const { members, guests, invitations } = people;
  const [find, setFind] = useHere('find', '');
  const [open, setOpen] = useState<string | null>(null);
  const asked = find.trim().toLocaleLowerCase();
  const found = <T extends { name?: string; email: string }>(all: readonly T[]) => all.filter(({ name = '', email }) => `${name} ${email}`.toLocaleLowerCase().includes(asked));
  const [ours, theirs, waiting] = [found(members), found(guests), found(invitations)];
  useFound(asked, ours.length + theirs.length + waiting.length);
  const person = [...members, ...guests].find(({ userId }) => userId === open);
  const invitation = invitations.find(({ id }) => id === open);
  const close = useShut(open, setOpen);
  return (
    <>
      {members.length + guests.length > FINDS ? (
        <View style={{ maxWidth: 420, marginTop: 12, marginBottom: 24 }}>
          <Field label={w.find} placeholder={w.find} unlabelled kind="search" value={find} onChange={setFind} />
        </View>
      ) : null}
      <Sections>
        {waiting.length ? (
          <Section list name={w.invited} note={w.invitedNote}>
            <Rows label={w.invited}>
              {waiting.map(({ id, email, role, worksUntil }) => (
                <Row key={id} face={<Face size="small" />} name={email} note={<Facts of={[m.orgRoles[role], interpolate(w.linkUntil, { date: formatDate(locale, worksUntil, 'long') })]} />} open={{ onPress: () => setOpen(id) }} caret />
              ))}
            </Rows>
          </Section>
        ) : null}
        {ours.length ? (
          <Section list name={pluralise(locale, membersOf, members.length)}>
            <Rows label={m.projects.organisation.pages.members}>
              {ours.map((one) => (
                <PersonRow key={one.userId} one={one} onOpen={() => setOpen(one.userId)} />
              ))}
            </Rows>
          </Section>
        ) : null}
        {theirs.length ? (
          <Section list name={pluralise(locale, guestsOf, guests.length)} note={old.guestsBody}>
            <Rows label={old.guestsTitle}>
              {theirs.map((one) => (
                <PersonRow key={one.userId} one={one} onOpen={() => setOpen(one.userId)} />
              ))}
            </Rows>
          </Section>
        ) : null}
        {ours.length + theirs.length + waiting.length ? null : <Words tone="mute">{interpolate(w.nobodyFound, { words: isolateName(locale, find.trim()) })}</Words>}
      </Sections>
      {person ? <PersonPanel key={person.userId} person={person} myRole={people.myRole} listed={people.projectCreation === 'listed'} onClose={close} /> : null}
      {invitation ? <InvitationPanel key={invitation.id} invitation={invitation} organisation={org.name} onClose={close} /> : null}
    </>
  );
}

function PersonRow({ one, onOpen }: { one: Someone; onOpen: () => void }) {
  const { locale, m } = useLook();
  const { people: w } = organisationPageWords(locale);
  const guest = one.role === 'guest';
  const { projects } = one;
  // One project is told by its name with the role on it; of several, how many, and the panel names them.
  const on = projects.length ? pluralise(locale, w.onProjects, projects.length) : seesEveryProject(one.role) ? w.everyProject : w.noProject;
  return (
    <Row
      face={<Face {...faceIn(one)} size="small" />}
      name={one.name}
      note={projects.length === 1 ? <Facts of={[isolateName(locale, projects[0]!.name), m.projectRoles[projects[0]!.role]]} /> : on}
      end={
        <Words as="note" tone={one.role === 'member' || guest ? 'mute' : 'ink'} weight="500">
          {one.me ? `${w.you} · ${m.orgRoles[one.role]}` : m.orgRoles[one.role]}
        </Words>
      }
      open={{ onPress: onOpen }}
      caret
    />
  );
}
