import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import {
  PROJECT_ROLES,
  canInviteToProject,
  invitationInput,
  isGuestProjectRole,
  orgRoleForProjectInvite,
  type PartyKind,
  type ProjectRole,
} from '@almodeer/domain';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, RadioGroup, Sheet, Text, TextField, useToast } from '../ui';
import { CopyIcon } from '../ui/icons';

interface Party {
  id: string;
  name: string;
  kind: PartyKind;
}

/** Which parties someone in a role can represent. */
function partiesFor(role: ProjectRole, parties: Party[]): Party[] {
  if (role === 'client_rep') return parties.filter((p) => p.kind === 'client');
  if (role === 'vendor_rep') return parties.filter((p) => p.kind === 'vendor' || p.kind === 'partner');
  if (role === 'observer') return parties;
  return [];
}

/**
 * Invites someone to the project with a role. Nothing is emailed: the inviter gets a link and sends
 * it themselves, so nothing reaches anyone outside without the person choosing to send it.
 */
export function InviteSheet({
  open,
  onClose,
  projectId,
  parties,
  start,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  parties: Party[];
  /** Someone already on a party, invited from their person sheet (UX-18): their address and side are filled in. */
  start?: { email: string; partyId: string };
}) {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const session = useSession();
  const startParty = start ? parties.find((p) => p.id === start.partyId) : undefined;
  // A person on the client's side is invited as its representative, a vendor's or partner's as theirs; anyone else to the team.
  const sideRole: ProjectRole = startParty?.kind === 'client' ? 'client_rep' : startParty?.kind === 'vendor' || startParty?.kind === 'partner' ? 'vendor_rep' : 'team';
  const startRole: ProjectRole = canInviteToProject({ orgRole: session.orgRole, projectRole: session.projectRole }, sideRole) ? sideRole : 'team';
  const [email, setEmail] = useState(start?.email ?? '');
  const [role, setRole] = useState<ProjectRole>(startRole);
  const [partyId, setPartyId] = useState<string | null>(startParty && startRole !== 'team' ? startParty.id : null);
  const [errors, setErrors] = useState<{ email?: string; party?: string }>({});
  const [link, setLink] = useState<string | null>(null);

  const roles = useMemo(
    () => PROJECT_ROLES.filter((r) => canInviteToProject({ orgRole: session.orgRole, projectRole: session.projectRole }, r)),
    [session.orgRole, session.projectRole],
  );
  const choosable = partiesFor(role, parties);
  const party = choosable.find((p) => p.id === partyId) ?? null;

  const create = useMutation(
    trpc.invitations.create.mutationOptions({
      onSuccess: async (result) => {
        setLink(result.link);
        await qc.invalidateQueries(trpc.invitations.list.queryFilter());
      },
      onError: (e) => {
        const code = errorCode(e);
        if (code === 'alreadyMember') setErrors({ email: t.m.invite.alreadyMember });
        else if (code === 'alreadyInvited') setErrors({ email: t.m.invite.alreadyInvited });
        else if (code === 'guestNeedsParty') setErrors({ email: t.m.invite.guestNeedsParty });
        else toast.error(saveErrorText(t, e));
      },
    }),
  );

  const reset = () => {
    setEmail('');
    setRole('team');
    setPartyId(null);
    setErrors({});
    setLink(null);
    create.reset();
  };
  const close = () => {
    reset();
    onClose();
  };

  const submit = () => {
    const external = party ? party.kind !== 'internal' : false;
    const input = {
      email,
      orgRole: orgRoleForProjectInvite(role, external),
      projectId,
      projectRole: role,
      partyId: party?.id,
    };
    const parsed = invitationInput.safeParse(input);
    const next: typeof errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email') next.email = t.m.invite.invalidEmail;
        if (issue.path[0] === 'partyId') next.party = t.m.invite.chooseParty;
      }
    }
    if (choosable.length > 0 && !party) next.party = t.m.invite.chooseParty;
    setErrors(next);
    if (next.email || next.party || !parsed.success) return;
    create.mutate(parsed.data);
  };

  const copy = async () => {
    if (!link) return;
    await Clipboard.setStringAsync(link);
    toast.success(t.m.team.linkCopied);
  };

  if (link) {
    return (
      <Sheet
        open={open}
        onClose={close}
        title={t.m.invite.readyTitle}
        description={interpolate(t.m.invite.readyBody, { email: email.trim().toLowerCase() })}
        footer={
          <>
            <Button label={t.m.common.done} onPress={close} block={t.layout === 'phone'} />
            <Button label={t.m.team.copyLink} icon={CopyIcon} variant="primary" onPress={() => void copy()} block={t.layout === 'phone'} />
          </>
        }
      >
        <Card padding={space[3]} style={{ backgroundColor: t.c.surface }}>
          <Text variant="footnote" lang="en" selectable>
            {link}
          </Text>
        </Card>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t.m.invite.title}
      description={t.m.invite.body}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={close} block={t.layout === 'phone'} />
          <Button label={t.m.invite.submit} variant="primary" onPress={submit} loading={create.isPending} block={t.layout === 'phone'} />
        </>
      }
    >
      <TextField
        label={t.m.invite.email}
        help={t.m.invite.emailHelp}
        error={errors.email}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
        }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        inputMode="email"
        onSubmitEditing={submit}
      />
      <RadioGroup
        label={t.m.invite.role}
        value={role}
        onChange={(r) => {
          setRole(r);
          setPartyId(partiesFor(r, parties)[0]?.id ?? null);
          setErrors((e) => ({ ...e, party: undefined }));
        }}
        options={roles.map((r) => ({ value: r, label: t.m.projectRoles[r], hint: t.m.projectRoleHints[r] }))}
      />
      {choosable.length > 0 ? (
        <View style={{ gap: space[1] }}>
          <RadioGroup
            label={t.m.invite.party}
            value={party?.id ?? null}
            onChange={(id) => {
              setPartyId(id);
              setErrors((e) => ({ ...e, party: undefined }));
            }}
            error={errors.party}
            options={choosable.map((p) => ({ value: p.id, label: p.name, hint: t.m.partyKinds[p.kind] }))}
          />
          {isGuestProjectRole(role) ? (
            <Text variant="footnote" tone="muted">
              {t.m.invite.partyHelp}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
