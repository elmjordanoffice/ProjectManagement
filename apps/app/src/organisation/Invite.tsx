import { useState } from 'react';
import { Linking, View } from 'react-native';
import { formatDate, interpolate, isolate, isolateName, organisationPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Act, Acts, Choices, Facts, Field, Go, NotSaved, Panel, Second, useCopy, useLook, Words } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useSaid } from '../plan/said';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { INVITED_AS, useAreaRefresh, useRefusal, type Waiting } from './data';

/** An address with something on both sides of its @ and a dot after it. The server reads it again. */
const ADDRESS = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Inviting someone to the organisation, with a role and no project: who they are, then the link to give them. */
export function InvitePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Inviting onClose={onClose} /> : null;
}

function Inviting({ onClose }: { onClose: () => void }) {
  const { locale, m, layout } = useLook();
  const { org } = useSession();
  const client = useTRPCClient();
  const refresh = useAreaRefresh();
  const refusal = useRefusal();
  const { busy, error, save } = useSaving();
  const atPress = useGoOn();
  const [typed, setTyped] = useState('');
  const [left, setLeft] = useState(false);
  const [role, setRole] = useState<(typeof INVITED_AS)[number]>('member');
  const [made, setMade] = useState<Waiting | null>(null);
  const { people, invitation: w } = organisationPageWords(locale);
  const email = typed.trim();
  const whole = ADDRESS.test(email);
  const make = () => {
    const goOn = atPress();
    void save(async () => {
      const { id, link, worksUntil } = await client.organisation.invite.mutate({ email, role });
      await refresh();
      goOn(() => setMade({ id, link, worksUntil, email, role }), w.ready);
    });
  };
  if (made) return <InvitationPanel invitation={made} organisation={org.name} onClose={onClose} />;
  return (
    <Panel
      open
      step="who"
      fills={layout === 'phone'}
      onClose={onClose}
      title={people.invite}
      foot={
        <>
          {error ? <NotSaved error={error} why={refusal(error)} /> : null}
          <Go wide waiting={busy} notYet={whole ? null : w.emailFirst} onPress={make}>
            {w.make}
          </Go>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Field label={w.email} kind="email" focused value={typed} onChange={setTyped} onLeave={() => setLeft(true)} error={left && email && !whole ? w.emailWrong : null} />
        <View style={{ gap: 10 }}>
          <Words as="note" weight="600" heading={3}>
            {w.role}
          </Words>
          <Choices label={w.role} whole choices={INVITED_AS.map((id) => ({ id, words: m.orgRoles[id], note: people.roleDoes[id] }))} chosen={role} onChoose={setRole} />
        </View>
      </View>
    </Panel>
  );
}

/** An invitation that waits: its link, which the person who invited gives on themselves, and taking it back. */
export function InvitationPanel({ invitation: { id, email, role, link, worksUntil }, organisation, onClose }: { invitation: Waiting; organisation: string; onClose: () => void }) {
  const { locale, m, c } = useLook();
  const client = useTRPCClient();
  const refresh = useAreaRefresh();
  const say = useSaid();
  const { copy: put, byHand } = useCopy(true);
  const { busy, error, save } = useSaving();
  const w = organisationPageWords(locale).invitation;
  const date = formatDate(locale, worksUntil, 'long');
  const named = { organisation: isolateName(locale, organisation), link, date };
  const copy = () =>
    void put(link).then((ok) => {
      if (ok) say.success(w.copied);
    });
  const mail = () => void Linking.openURL(`mailto:${email}?subject=${encodeURIComponent(interpolate(w.subject, named))}&body=${encodeURIComponent(interpolate(w.body, named).replaceAll('\n', '\r\n'))}`).catch(() => undefined);
  const withdraw = () =>
    save(async () => {
      await client.invitations.revoke.mutate({ id });
      say.success(interpolate(w.withdrawn, { email: isolate(email) }));
      onClose();
      await refresh();
    });
  return (
    <Panel
      open
      step="link"
      onClose={onClose}
      title={w.ready}
      sub={<Facts of={[isolate(email), m.orgRoles[role]]} />}
      foot={
        <>
          <Go wide onPress={copy}>
            {w.copy}
          </Go>
          <Second wide onPress={mail}>
            {w.mail}
          </Second>
        </>
      }
    >
      <View style={{ gap: 16 }}>
        <Words>{interpolate(w.yours, { email: isolate(email) })}</Words>
        {byHand ?? (
          <View style={{ borderRadius: corners.choice, backgroundColor: c.quiet, padding: 14 }}>
            <Words as="note" record="whole">
              {link}
            </Words>
          </View>
        )}
        <Words as="note" tone="mute">
          {interpolate(organisationPageWords(locale).people.linkUntil, { date })}
        </Words>
        {error ? <NotSaved error={error} /> : null}
        <Acts>
          <Act onPress={busy ? () => undefined : withdraw}>{w.withdraw}</Act>
        </Acts>
      </View>
    </Panel>
  );
}
