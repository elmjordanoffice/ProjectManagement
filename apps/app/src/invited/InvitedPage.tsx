/**
 * What an invited person opens (docs/ui/pages/sheets-states.md section 10): who asks and as what, the one way in, and the
 * project beside it. The same words stand for somebody who belongs nowhere yet and has invitations waiting.
 */
import { useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { headlines, invitedPageWords } from '@almodeer/i18n';
import { Face } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Act, Go, Second } from '../kit/parts/Buttons';
import { LargeThing } from '../kit/parts/LargeThing';
import { NotSaved } from '../kit/parts/States';
import { Words } from '../kit/Words';
import { openJoined } from '../lib/choice';
import { errorCode, useTRPC } from '../lib/trpc';
import { endSession, type Me } from '../state/session';
import { useTheirLook } from '../state/theirLook';
import { useDocumentTitle } from '../ui/web';
import { initialsOf } from '../ui/initials';
import { Alone, Card, OnGround, Pair, Ways } from './Alone';

type Pending = Me['pending'][number];
type Headline = Parameters<typeof LargeThing>[0]['says'];

function useInvitedWords() {
  const { locale } = useLook();
  return invitedPageWords(locale);
}

type Form = keyof typeof headlines.invitation;

/** The page's large words, which are the tab's title too. None of them says a date, so no day is needed. */
function useSays(form: Form, n = 1): Headline {
  const { locale, m } = useLook();
  const says = headlines.invitation[form]({ locale, today: '' }, { n });
  useDocumentTitle(says.lines.join(' ').replaceAll('\u00a0', ' '), m.common.appName);
  return says;
}

function useAccept(invitation: Pending, userId: string) {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation(
    trpc.invitations.accept.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async ({ orgId }) => {
        openJoined(userId, orgId, invitation.projectId);
        // The organisation just joined opens next. SessionProvider forgets the answers kept for the one open before,
        // ahead of any page, so its projects never show under the new name.
        await qc.invalidateQueries(trpc.me.get.queryFilter());
        router.replace('/');
      },
    }),
  );
}

/** The server's words for an invitation that has ended, was withdrawn or was accepted by now. Accepting it again can't work. */
const OVER: ReadonlySet<string | null> = new Set(['noLongerValid', 'notFound']);

/** One invitation. `leave` is the other thing to do about it, and `only` whether it is the one the page is about. `onOver`: it can't be accepted any more, and goes from the page as that is read again. */
function Offer({ me, of, only, heading, leave, onOver }: { me: Me; of: Pending; only: boolean; heading?: ReactNode; leave: ReactNode; onOver?: () => void }) {
  const w = useInvitedWords();
  const { layout } = useLook();
  const accept = useAccept(of, me.user.id);
  const why = accept.error ? errorCode(accept.error) : null;
  const project = of.projectName && of.projectRole ? { name: of.projectName, role: of.projectRole } : null;
  const Join = only ? Go : Second;
  const join = () => accept.mutate({ id: of.id }, { onError: (error) => (OVER.has(errorCode(error)) ? onOver?.() : undefined) });
  return (
    <Pair
      says={
        <View style={{ gap: layout === 'phone' ? 20 : 32 }}>
          {heading}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Face initials={initialsOf(of.invitedByName)} side="us" size="large" />
            <View style={{ flexShrink: 1 }}>
              <Words weight="500">{w.invitesYou(of.invitedByName)}</Words>
              <Words tone="mute">{project ? w.as[project.role] : w.asIn[of.orgRole]}</Words>
            </View>
          </View>
        </View>
      }
      about={
        <Card>
          <Words as="title" heading={2} record>
            {project?.name ?? of.orgName}
          </Words>
          {project ? (
            <>
              <Words as="note" tone="mute" style={{ marginTop: 2 }}>
                {w.ofOrganisation(of.orgName)}
              </Words>
              <Words style={{ marginTop: 20 }}>{w.sees[project.role]}</Words>
            </>
          ) : null}
        </Card>
      }
      acts={
        <View style={{ gap: 14 }}>
          <Ways>
            <Join wide={layout === 'phone'} waiting={accept.isPending} said={only ? undefined : w.joinTo(project ? w.join : w.joinOrganisation, project?.name ?? of.orgName)} onPress={join}>
              {project ? w.join : w.joinOrganisation}
            </Join>
            {leave}
          </Ways>
          {why === 'notAllowed' || OVER.has(why) ? (
            <View role="alert">
              {/* The database keeps a client's or a vendor's representative a guest of the organisation. */}
              <Words weight="500">{why === 'notAllowed' ? w.guestOf(of.invitedByName) : w.over}</Words>
            </View>
          ) : accept.error ? (
            <NotSaved error={accept.error} />
          ) : null}
          <Words as="note" tone="mute">
            {w.untilDay(of.expiresAt)}
          </Words>
        </View>
      }
    />
  );
}

/** An invitation opened by its link, for the account it was sent to. */
export function Received({ me, invitation }: { me: Me; invitation: Pending }) {
  useTheirLook(me.user);
  const w = useInvitedWords();
  const says = useSays(invitation.projectName ? 'open' : 'organisation');
  return (
    <Alone who={me.user.name}>
      <Offer me={me} of={invitation} only heading={<LargeThing says={says} />} leave={me.organisations.length > 0 ? <Act href="/">{w.notNow}</Act> : <SignOut />} />
    </Alone>
  );
}

/** Somebody who belongs nowhere yet: whatever waits for them, or signing out where this isn't the account they meant to use. */
export function Waiting({ me }: { me: Me }) {
  useTheirLook(me.user);
  const one = me.pending.length === 1 ? me.pending[0] : undefined;
  const says = useSays(!one ? 'several' : one.projectName ? 'open' : 'organisation', me.pending.length);
  const w = useInvitedWords();
  const [over, setOver] = useState(false);
  return (
    <Alone who={me.user.name}>
      {one ? null : (
        <OnGround>
          <LargeThing says={says} />
        </OnGround>
      )}
      {over ? (
        <OnGround>
          <View role="alert">
            <Words weight="500">{w.over}</Words>
          </View>
        </OnGround>
      ) : null}
      {me.pending.map((invitation) => (
        <Offer key={invitation.id} onOver={() => setOver(true)} me={me} of={invitation} only={!!one} heading={one ? <LargeThing says={says} /> : undefined} leave={one ? <SignOut /> : null} />
      ))}
      {one ? null : (
        <OnGround>
          <SignOut />
        </OnGround>
      )}
    </Alone>
  );
}

function SignOut() {
  const w = useInvitedWords();
  const [leaving, setLeaving] = useState(false);
  return (
    <Act
      waiting={leaving}
      onPress={() => {
        setLeaving(true);
        void endSession();
      }}
    >
      {w.signOut}
    </Act>
  );
}

/**
 * A link that opens nothing for this account. Which of the reasons it is isn't said, because that would tell a stranger
 * something about somebody else's invitation. That theirs was withdrawn is said to whom it was sent, and so is that it ended while
 * it stood open here (`over`), and an address that the sign-in didn't confirm is the reader's own matter.
 */
export function Shut({ me, back, over = null }: { me: Me; /** Where another account comes back to. */ back: string; over?: 'withdrawn' | 'meanwhile' | null }) {
  useTheirLook(me.user);
  const { layout } = useLook();
  const w = useInvitedWords();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const says = useSays('shut');
  const another = async () => {
    setLeaving(true);
    await endSession();
    const to = `/sign-in?next=${encodeURIComponent(back)}` as const;
    // A browser loads the app anew for it, so nothing that the account before had open is left in the tab.
    if (Platform.OS === 'web') window.location.replace(to);
    else router.replace(to);
  };
  return (
    <Alone who={me.user.name}>
      <Pair
        says={
          <View style={{ gap: 16 }}>
            <LargeThing says={says} />
            <Words style={{ maxWidth: 480 }}>{over ? { withdrawn: w.withdrawn, meanwhile: w.over }[over] : me.user.emailVerified ? w.shut : w.unconfirmedAt(me.user.email)}</Words>
          </View>
        }
        about={
          <Card>
            <Words as="note" tone="mute">
              {w.account}
            </Words>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 }}>
              <Face initials={initialsOf(me.user.name)} side="you" size="medium" />
              <View style={{ flexShrink: 1 }}>
                <Words weight="600" record>
                  {me.user.name}
                </Words>
                <Words as="note" tone="mute" record="whole">
                  {me.user.email}
                </Words>
              </View>
            </View>
          </Card>
        }
        acts={
          <Ways>
            {over ? (
              <Second wide={layout === 'phone'} href="/">
                {w.toApp}
              </Second>
            ) : (
              <>
                <Second wide={layout === 'phone'} waiting={leaving} onPress={() => void another()}>
                  {w.another}
                </Second>
                <Act href="/">{w.toApp}</Act>
              </>
            )}
          </Ways>
        }
      />
    </Alone>
  );
}
