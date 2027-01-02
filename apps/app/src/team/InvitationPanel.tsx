import { useState } from 'react';
import { Linking, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import type { TeamPageWords } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Act, Acts, AwaitedPanel, Go, NotSaved, Panel, Second, useCopy, useLook, useTell, Words, type PanelProps } from '../kit';
import { edge } from '../kit/edge';
import { useLooked } from '../lib/looked';
import { mailTo } from '../lib/mailTo';
import { useSession } from '../state/session';
import { dayOf } from './Crew';
import { faceOf, useInvitations, useInviteActs, type TeamRead } from './useTeam';
import type { Invitation, Member, Party } from './view';

/** Whom an invitation is for: somebody the project names, or an address alone. */
export function whoseIs(of: Invitation, parties: readonly Party[]): { person: Member; party: Party } | null {
  for (const party of parties) {
    const person = party.people.find((p) => p.email?.trim().toLowerCase() === of.email.toLowerCase());
    if (person) return { person, party };
  }
  return null;
}

/**
 * An invitation that waits: its link, to hand on by oneself, and the way to withdraw it. Until the link was copied or put in
 * an email it says that nobody has been told.
 */
export function InvitationPanel({ id, read, back, w, onClose }: { id: string; read: Pick<TeamRead, 'parties' | 'me'>; /** The way back, where it is one part of another panel. */ back?: PanelProps['back']; w: TeamPageWords; onClose: () => void }) {
  const { m } = useLook();
  const tell = useTell();
  const { me, project } = useSession();
  const invitations = useInvitations();
  const of = invitations.data?.find((i) => i.id === id);
  const looked = useLooked(id, invitations.data ? !!of : null, invitations);
  const { handed, withdraw } = useInviteActs();
  const [copied, setCopied] = useState(false);
  const { copy: put, byHand } = useCopy(true);
  const [sure, setSure] = useState(false);
  const l = w.link;
  // One that is withdrawn here is out of the list a moment before the panel closes.
  if (!of) return withdraw.isPending || withdraw.isSuccess ? null : <AwaitedPanel looked={looked} reading={invitations} title={l.open} gone={l.gone} blocks={[{ kind: 'title' }, { kind: 'rows', count: 2 }, { kind: 'button' }]} onClose={onClose} />;
  const whose = whoseIs(of, read.parties);
  // The first time it is handed on is the one that is kept.
  const hand = () => (of.handedOn || handed.isPending ? undefined : handed.mutate(of.id));
  const copy = () =>
    void put(of.link, l.copied).then((ok) => {
      if (!ok) return;
      setCopied(true);
      hand();
    });
  const until = dayOf(of.expiresAt);
  const mail = () => {
    void Linking.openURL(mailTo(of.email, w.mailOf({ from: me.user.name, project: project?.name ?? '', link: of.link, until })));
    hand();
  };
  const gone = () => void withdraw.mutateAsync(of.id).then(() => ((back?.onPress ?? onClose)(), tell(l.withdrawn)), () => undefined);
  const told = of.handedOn ? w.invitedOf(dayOf(of.handedOn), dayOf(new Date())) : null;
  const part = m.projectRoles[of.projectRole];
  const foot = sure ? (
    <View style={{ gap: 12 }}>
      <Words>{l.withdrawAsk}</Words>
      {withdraw.error ? <NotSaved error={withdraw.error} /> : null}
      <Acts>
        <Second landing="withdraw" waiting={withdraw.isPending} onPress={gone}>
          {l.withdraw}
        </Second>
        <Act onPress={() => setSure(false)}>{l.keep}</Act>
      </Acts>
    </View>
  ) : (
    <View style={{ gap: 12 }}>
      {handed.error ? <NotSaved error={handed.error} /> : null}
      {copied || of.handedOn ? (
        <Second wide landing="copy" onPress={copy}>
          {l.again}
        </Second>
      ) : (
        <Go wide landing="copy" onPress={copy}>
          {l.copy}
        </Go>
      )}
      <Acts>
        <Act onPress={mail}>{l.mail}</Act>
        <Act landing="withdraw" onPress={() => setSure(true)}>
          {l.withdraw}
        </Act>
      </Acts>
    </View>
  );
  return (
    <Panel open onClose={onClose} {...(back && { back })} title={whose?.person.name ?? of.email} named sub={part} foot={foot}>
      <View style={{ gap: 22, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {whose ? <Face {...faceOf(whose.person, whose.party.kind, read.me)} size="large" /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Words weight="600">{told ?? l.ready}</Words>
            {whose ? (
              <Words as="note" tone="mute" record>
                {of.email}
              </Words>
            ) : null}
            {of.partyName ? (
              <Words as="note" tone="mute" record>
                {of.partyName}
              </Words>
            ) : null}
          </View>
        </View>
        <View>
          <Words as="note" weight="600" style={{ marginBottom: 8 }}>
            {l.send}
          </Words>
          {byHand ?? <Written link={of.link} />}
          <Words as="note" tone="mute" style={{ marginTop: 8 }}>
            {w.untilOf(until)}
          </Words>
          {told || copied ? null : (
            <Words as="note" tone="mute" style={{ marginTop: 4 }}>
              {l.untold}
            </Words>
          )}
        </View>
      </View>
    </Panel>
  );
}

function Written({ link }: { link: string }) {
  const { c } = useLook();
  return (
    <View style={[{ borderRadius: corners.field, paddingVertical: 12, paddingHorizontal: 14 }, edge(c.control)]}>
      <Words as="note" record="whole">
        {link}
      </Words>
    </View>
  );
}
