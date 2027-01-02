import { useState } from 'react';
import { View } from 'react-native';
import { canInviteToProject, invitationInput, isGuestProjectRole, orgRoleFrom, orgRoleForProjectInvite, ROLES_FROM, type ProjectRole } from '@almodeer/domain';
import type { TeamPageWords } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Act, Choices, Facts, Field, Go, NotSaved, Panel, useLook, Words } from '../kit';
import { errorCode } from '../lib/trpc';
import { rolesOf } from '../people/roleLine';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { Asks } from '../stakeholders/panelParts';
import { faceOf, useInviteActs } from './useTeam';
import { sidesFor, type Expired, type Member, type Party } from './view';

/** What is asked most comes first. */
const ORDER: readonly ProjectRole[] = ['team', 'co_manager', 'sponsor', 'client_rep', 'vendor_rep', 'observer', 'manager'];

/** What a face with a name and a part beside it needs. With less, what stands at the row's end goes under them. */
const NAMED = 160;

const onlyOne = (of: readonly Party[]): Party | null => (of.length === 1 ? of[0]! : null);

interface InvitePanelProps {
  parties: readonly Party[];
  /** Somebody the project already names. */
  start: Member | null;
  /** Their last invitation, which ran out unused: the new one begins with its address, its part and its side. */
  again?: Expired | undefined;
  /** Whoever reads this adds people themselves (AddPanel), so it invites this person alone. */
  adds: boolean;
  w: TeamPageWords;
  onClose: () => void;
  onMade: (id: string) => void;
}

/**
 * Invites somebody to the project with a part in it. Nothing is emailed: whoever invites gets a link and sends it, so nothing
 * reaches anyone unless a person hands it on. Somebody the project names already comes from the side they stand on, and the
 * address they are invited at is theirs from then on.
 */
export function InvitePanel({ parties, start, again, adds, w, onClose, onMade }: InvitePanelProps) {
  const { m, scale } = useLook();
  const { orgRole, projectRole, project, me } = useSession();
  const a = w.asking;
  const [who, setWho] = useState(start);
  const home = who ? (parties.find((p) => p.people.some((x) => x.id === who.id)) ?? null) : null;
  // Somebody can't speak for a client or a vendor that the project doesn't have.
  const roles = (home ? ROLES_FROM[home.kind] : ORDER).filter((r) => canInviteToProject({ orgRole, projectRole }, r) && (!isGuestProjectRole(r) || sidesFor(r, parties).length > 0));
  const [email, setEmail] = useState(start?.email ?? again?.email ?? '');
  const [chosen, setRole] = useState<ProjectRole | null>(null);
  const role = chosen ?? roles.find((r) => r === again?.projectRole) ?? roles[0]!;
  const sides = home ? [] : sidesFor(role, parties);
  const [side, setSide] = useState<string | null>(again?.partyId ?? null);
  // Where the part leaves one side to come from, nobody is asked which.
  const from = home ?? sides.find((p) => p.id === side) ?? onlyOne(sides);
  const [tried, setTried] = useState(false);
  const { make } = useInviteActs();
  const atPress = useGoOn();
  const input = {
    email,
    orgRole: home ? orgRoleFrom(home.kind, role) : orgRoleForProjectInvite(role, !!from && from.kind !== 'internal'),
    projectId: project!.id,
    projectRole: role,
    partyId: from?.id,
    ...(who && home ? { personId: who.id } : null),
  };
  const parsed = invitationInput.safeParse(input);
  const wrong = parsed.success ? [] : parsed.error.issues.map((i) => i.path[0]);
  const code = errorCode(make.error);
  const refused = code === null ? null : ({ alreadyMember: a.member, alreadyInvited: a.already, guestNeedsParty: a.guest, representsThem: a.represents, duplicate: w.adding.taken }[code] ?? null);
  const emailWrong = tried && wrong.includes('email') ? (email.trim() ? a.invalid : a.missing) : refused;
  const sideWrong = tried && sides.length > 0 && !from ? a.choose : null;
  const press = () => {
    setTried(true);
    if (!parsed.success || (sides.length > 0 && !from) || make.isPending) return;
    const goOn = atPress();
    void make.mutateAsync(parsed.data).then(({ id }) => goOn(() => onMade(id), w.link.ready), () => undefined);
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={a.title}
      foot={
        <View style={{ gap: 10 }}>
          {make.error && !refused ? <NotSaved error={make.error} /> : null}
          <Go wide onPress={press} waiting={make.isPending}>
            {a.make}
          </Go>
          <Words as="small" tone="mute">
            {a.note}
          </Words>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        {who && home ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: NAMED * scale, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Face {...faceOf(who, home.kind, me.user.email)} size="large" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Words as="name" heading={3} record>
                  {who.name}
                </Words>
                <Facts of={rolesOf(m, who)} />
              </View>
            </View>
            {adds ? null : (
              <Act small onPress={() => (setWho(null), setEmail(''), setRole(null), make.reset())}>
                {a.else}
              </Act>
            )}
          </View>
        ) : null}
        {who?.guestOnOurs ? <Words>{w.guests.invite}</Words> : null}
        <Field
          label={a.email}
          kind="email"
          value={email}
          onChange={(v) => {
            setEmail(v);
            if (make.error) make.reset();
          }}
          onSubmit={press}
          focused={!who}
          error={emailWrong}
          help={a.emailFor}
        />
        <Asks label={a.role}>
          <Choices
            whole
            label={a.role}
            choices={roles.map((r) => ({ id: r, words: m.projectRoles[r], note: w.seesOf(r, (home ?? onlyOne(sidesFor(r, parties)))?.name ?? null) }))}
            chosen={role}
            onChoose={(r) => (setRole(r), setSide(null), make.error ? make.reset() : undefined)}
          />
        </Asks>
        {sides.length > 1 ? (
          <Asks label={a.company} error={sideWrong}>
            <Choices whole label={a.company} choices={sides.map((p) => ({ id: p.id, words: p.name, note: w.sides[p.kind] }))} chosen={from?.id ?? null} onChoose={setSide} />
          </Asks>
        ) : null}
      </View>
    </Panel>
  );
}
