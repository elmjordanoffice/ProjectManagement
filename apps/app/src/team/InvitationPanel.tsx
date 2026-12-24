import { useState } from 'react';
import { Linking, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { corners } from '@almodeer/tokens';
import type { TeamPageWords } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Act, Acts, Go, NotSaved, Panel, Second, useLook, useTell, Words } from '../kit';
import { edge } from '../kit/edge';
import { useSession } from '../state/session';
import { dayOf } from './Crew';
import { faceOf, mailTo, useInviteActs, type TeamRead } from './useTeam';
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
export function InvitationPanel({ of, read, w, onClose }: { of: Invitation | null; read: Pick<TeamRead, 'parties' | 'me'>; w: TeamPageWords; onClose: () => void }) {
  const { c, m } = useLook();
  const tell = useTell();
  const { me, project } = useSession();
  const { handed, withdraw } = useInviteActs();
  const [copied, setCopied] = useState(false);
  const [uncopied, setUncopied] = useState(false);
  const [sure, setSure] = useState(false);
  if (!of) return null;
  const l = w.link;
  const whose = whoseIs(of, read.parties);
  // The first time it is handed on is the one that is kept.
  const hand = () => (of.handedOn || handed.isPending ? undefined : handed.mutate(of.id));
  const copy = () =>
    void Clipboard.setStringAsync(of.link).then(
      () => (setCopied(true), setUncopied(false), tell(l.copied), hand()),
      () => setUncopied(true),
    );
  const until = dayOf(of.expiresAt);
  const mail = () => {
    void Linking.openURL(mailTo(of.email, w.mailOf({ from: me.user.name, project: project?.name ?? '', link: of.link, until })));
    hand();
  };
  const gone = () => withdraw.mutate(of.id, { onSuccess: () => (onClose(), tell(l.withdrawn)) });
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
    <Panel open onClose={onClose} title={whose?.person.name ?? of.email} named sub={part} foot={foot}>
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
          <View style={[{ borderRadius: corners.field, paddingVertical: 12, paddingHorizontal: 14 }, edge(c.control)]}>
            <Words as="note" record="whole">
              {of.link}
            </Words>
          </View>
          <Words as="note" tone="mute" style={{ marginTop: 8 }}>
            {w.untilOf(until)}
          </Words>
          {told || copied ? null : (
            <Words as="note" tone="mute" style={{ marginTop: 4 }}>
              {l.untold}
            </Words>
          )}
          {uncopied ? (
            <Words as="note" weight="600" style={{ marginTop: 8 }}>
              {l.uncopied}
            </Words>
          ) : null}
          {handed.error ? (
            <View style={{ marginTop: 8 }}>
              <NotSaved error={handed.error} />
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}
