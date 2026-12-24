import { useState } from 'react';
import { View } from 'react-native';
import { seesEveryProject, type OrgRole } from '@almodeer/domain';
import { interpolate, organisationPageWords } from '@almodeer/i18n';
import { Face } from '../drawings/marks';
import { Act, Acts, Choices, Go, NotSaved, Panel, Row, Rows, Toggle, useLook, Words, type Person } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { faceOf } from '../today/faces';
import { ROLES, useAreaRefresh, useRefusal, type GivenRole, type Someone } from './data';

interface PersonPanelProps {
  person: Someone;
  myRole: OrgRole;
  /** Only the members the organisation chose create projects. */
  listed: boolean;
  onClose: () => void;
}

/** Someone of the organisation as a drawing takes them: a guest stands on the side they come from. */
export function faceIn({ name, me, role, projects }: Someone): Person {
  const on = (project: Someone['projects'][number]['role']) => projects.some((one) => one.role === project);
  return faceOf({ name, side: role !== 'guest' ? 'internal' : on('client_rep') ? 'client' : on('vendor_rep') ? 'vendor' : 'other' }, me ? name : '');
}

/** One person: the projects they are on, and what an owner or an administrator may change of their place in the organisation. */
export function PersonPanel(props: PersonPanelProps) {
  const [removing, setRemoving] = useState(false);
  return removing ? <Remove {...props} onBack={() => setRemoving(false)} /> : <See {...props} onRemove={() => setRemoving(true)} />;
}

function See({ person, myRole, listed, onClose, onRemove }: PersonPanelProps & { onRemove: () => void }) {
  const { locale, m } = useLook();
  const client = useTRPCClient();
  const refresh = useAreaRefresh();
  const refusal = useRefusal();
  const say = useSaid();
  const did = useDid();
  const { busy, error, save } = useSaving();
  const { userId, name, email, role, me, projects } = person;
  const [chosen, setChosen] = useState<OrgRole>(role);
  const w = organisationPageWords(locale).people;
  const guest = role === 'guest';
  // An owner is changed only by another owner, and nobody changes or removes themselves.
  const mine = !me && (role !== 'owner' || myRole === 'owner');
  const asked = !guest && listed && (role === 'member' || role === 'portfolio_lead');

  /** Makes a change, reads the page again, and says what it did with the way back. */
  const change = (words: string, make: () => Promise<unknown>, back: () => Promise<unknown>) =>
    save(async () => {
      const [on, off] = [make, back].map((act) => () => act().then(refresh)) as [() => Promise<unknown>, () => Promise<unknown>];
      await on();
      say.success(words, { label: m.plan.undo, run: did(words, off, on) });
    });
  const give = (to: GivenRole) => client.organisation.setRole.mutate({ userId, role: to });
  const may = (on: boolean) => client.organisation.setMayCreate.mutate({ userId, on });

  return (
    <Panel
      open
      step="see"
      onClose={onClose}
      title={name}
      named
      mark={<Face {...faceIn(person)} />}
      sub={email}
      foot={
        chosen !== role ? (
          <>
            {error ? <NotSaved error={error} why={refusal(error)} /> : null}
            <Go wide waiting={busy} onPress={() => change(interpolate(m.projects.organisation.memberList.roleChanged, { name, role: m.orgRoles[chosen] }), () => give(chosen as GivenRole), () => give(role as GivenRole))}>
              {w.saveRole}
            </Go>
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 26 }}>
        <View style={{ gap: 4 }}>
          <Words as="note" weight="600" heading={3}>
            {w.projects}
          </Words>
          {projects.length ? (
            <Rows label={w.projects}>
              {projects.map((project) => (
                <Row key={project.id} plain name={project.name} note={m.projectRoles[project.role]} />
              ))}
            </Rows>
          ) : (
            <Words tone="mute">{seesEveryProject(role) ? w.everyProject : w.noProject}</Words>
          )}
        </View>
        {guest ? null : (
          <View style={{ gap: 10 }}>
            <Words as="note" weight="600" heading={3}>
              {w.role}
            </Words>
            {mine ? (
              <Choices<OrgRole> label={w.role} across="whole" choices={ROLES.filter((one) => one !== 'owner' || myRole === 'owner').map((id) => ({ id, words: m.orgRoles[id], note: w.roleDoes[id] }))} chosen={chosen} onChoose={setChosen} />
            ) : (
              <View>
                <Words weight="500">{m.orgRoles[role]}</Words>
                <Words as="note" tone="mute">
                  {me ? w.yourself : w.ownerOnly}
                </Words>
              </View>
            )}
          </View>
        )}
        {asked ? <Toggle label={w.mayCreate} on={person.listed} onChange={(on) => change(interpolate(on ? w.mayNow : w.mayNot, { name }), () => may(on), () => may(!on))} /> : null}
        {mine ? (
          <Acts>
            <Act onPress={onRemove}>{w.remove}</Act>
          </Acts>
        ) : null}
      </View>
    </Panel>
  );
}

/** Taking someone out of the organisation. It can't be undone from here: they would be invited again. */
function Remove({ person: { userId, name }, onClose, onBack }: PersonPanelProps & { onBack: () => void }) {
  const { locale, m } = useLook();
  const client = useTRPCClient();
  const refresh = useAreaRefresh();
  const refusal = useRefusal();
  const say = useSaid();
  const { busy, error, save } = useSaving();
  const old = m.projects.organisation.memberList;
  const remove = () =>
    save(async () => {
      await client.organisation.removeMember.mutate({ userId });
      say.success(interpolate(old.removed, { name }));
      onClose();
      await refresh();
    });
  return (
    <Panel
      open
      step="remove"
      onClose={onClose}
      back={{ words: name, onPress: onBack }}
      title={interpolate(old.removeTitle, { name })}
      foot={
        <>
          {error ? <NotSaved error={error} why={refusal(error)} /> : null}
          <Go wide waiting={busy} onPress={remove}>
            {interpolate(organisationPageWords(locale).people.removeName, { name })}
          </Go>
        </>
      }
    >
      <Words>{interpolate(old.removeBody, { name })}</Words>
    </Panel>
  );
}
