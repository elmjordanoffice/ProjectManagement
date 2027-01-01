/**
 * Plan → People, its stakeholders (docs/spaces-and-registers.md sections 6.3 and 6.8; docs/ui/pages/roles.md section 11): who is told
 * what, how long each party has been silent and when they hear from us next; then how to deal with each person. The managers
 * keep it. The sponsor reads who has a stake and what goes out, and a team member the messages that name them.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { StakeholderPageWords } from '@almodeer/i18n';
import { calendarOf } from '../commitments/page/useSayWhen';
import { Countdown, Face } from '../drawings';
import { Act, Acts, AwaitedPanel, Band, Brief, Facts, Heading, LargeThing, Loading, Nothing, NotLoaded, Row, Rows, useInFrame, useLanding, useLook, useTell, Words } from '../kit';
import { own } from '../knowledge/words';
import { together, useLooked } from '../lib/looked';
import { usePlan } from '../plan/data';
import { useMessages, usePageViews, useStakeholders, type Item, type OpenGap, type StakeholderRow } from '../registers/data';
import { ExportOf } from '../registers/log/ExportOf';
import { ScheduleRowSheet } from '../reports/ScheduleRowSheet';
import { NothingYours } from '../shell/NoPage';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { useDid } from '../state/history';
import { PeopleViews } from '../team/PeopleViews';
import { Icon } from '../ui/Icon';
import { LockSimpleIcon } from '../ui/icons';
import { MessageForm, OpenMessage } from './MessagePanels';
import { AsidePanel, Refused } from './panelParts';
import { People, personOf } from './People';
import { OpenPerson, PersonForm, StandForm } from './PersonPanels';
import { Told } from './Told';
import { useStakeActs, useStakeholderWords, useStakes, type Kept, type StakeActs, type StakesRead } from './useStakes';
import { aheadOf, headlineFor, type Audience } from './view';
import { audienceName, nameOf, oftenOf } from './words';

export function Stakeholders() {
  const views = usePageViews('stakeholders');
  const { read, error, retry } = useStakes();
  // Nobody is sent away before it is known that the page isn't theirs.
  if (!views.offered.length && !views.waits && !views.failed) return <TheirsAlone />;
  if (read) return <Loaded read={read} />;
  return (
    <Framed waiting large={error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }]} />} />
  );
}

function TheirsAlone() {
  const { m } = useLook();
  return <NothingYours name={m.nav.team} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
}

function Framed({ large, locked, waiting, children }: { large: ReactNode; locked?: ReactNode; waiting?: boolean; children?: ReactNode }) {
  const { m } = useLook();
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  const name = m.nav.team;
  useInFrame({ name, back });
  return (
    <Brief name={name} end={locked} waiting={waiting} top={large} views={<PeopleViews shown="stakeholders" />}>
      {children}
    </Brief>
  );
}

/** What is open beside the page, over the record the address names. */
type Beside =
  | { what: 'plan'; to: string | null }
  | { what: 'message'; of: Item }
  | { what: 'add' }
  | { what: 'place' | 'stand'; of: StakeholderRow }
  | { what: 'aside'; table: 'stakeholder' | 'communication_item'; of: Item | StakeholderRow; name: string }
  | { what: 'days'; of: Item }
  | { what: 'export' };

function Loaded({ read }: { read: StakesRead }) {
  const { locale, m } = useLook();
  const archived = !!useSession().project?.archivedOn;
  const w = useStakeholderWords(read.today);
  const router = useRouter();
  const tell = useTell();
  const land = useLanding();
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  const acts = useStakeActs();
  const [beside, setBeside] = useState<Beside | null>(null);
  const answer = useNeeded(acts, w, (key) => land(`next:${key}`));
  const { manages, edits, audiences, people, messages, drafts } = read;
  const open = (id: string | undefined) => router.setParams({ entry: id });
  const close = useShut(beside, setBeside);
  const leave = useShut(entry ?? null, () => open(undefined));
  const says = headlineFor({ locale, today: read.today }, { manages, audiences, people: people.length, messages: messages.length, archived });
  const person = [...people, ...drafts.people].find((r) => r.id === entry) ?? null;
  const message = person ? null : ([...messages, ...drafts.messages].find((i) => i.id === entry) ?? null);
  const reading = together(useStakeholders(), useMessages());
  const looked = useLooked(entry ?? null, !!person || !!message, reading);
  const nothing = !audiences.length && !people.length && !drafts.people.length && !drafts.messages.length;
  // A team member reads the messages that name them, and nobody's place.
  const dealt = edits || people.length > 0;
  const kept = (words: string) => () => (close(), tell(words));
  /** As it stands now: somebody else may change it while its panel is open. */
  const live = <T extends { id: string }>(of: T, all: readonly T[]) => all.find((x) => x.id === of.id) ?? of;
  const personNow = (of: StakeholderRow) => live(of, [...people, ...drafts.people]);
  const messageNow = (of: Item) => live(of, [...messages, ...drafts.messages]);
  return (
    <>
      <Framed large={<LargeThing says={says} level={1} />} locked={manages ? <ManagersOnly w={w} /> : null}>
        {nothing && archived ? null : nothing ? (
          <Band>
            <Nothing words={w.empty} {...(edits ? { start: { words: w.add, onPress: () => setBeside({ what: 'add' }) } } : null)} />
          </Band>
        ) : (
          <>
            {audiences.length ? (
              <Band>
                {manages ? null : (
                  <View style={{ marginBottom: 6 }}>
                    <Heading>{people.length ? w.messages.all : w.messages.yours}</Heading>
                  </View>
                )}
                <Told
                  read={read}
                  w={w}
                  acts={{
                    open: (item) => open(item.id),
                    plan: (of) => setBeside({ what: 'plan', to: of.party?.id ?? null }),
                    day: (of) => setBeside({ what: 'days', of }),
                    ...answer,
                  }}
                />
                <View style={{ marginTop: 16 }}>
                  <Acts>
                    {edits ? (
                      <Act small onPress={() => setBeside({ what: 'plan', to: null })}>
                        {messages.length ? w.plan.another : w.plan.any}
                      </Act>
                    ) : null}
                    {messages.length ? (
                      <Act small href="/plan/stakeholders/table?view=messages">
                        {w.communication}
                      </Act>
                    ) : null}
                  </Acts>
                </View>
              </Band>
            ) : null}
            <Ahead read={read} w={w} />
            {dealt ? (
            <Band>
              <View style={{ gap: 48 }}>
                {edits ? <Drafts read={read} w={w} acts={acts} open={open} onAside={(aside) => setBeside({ what: 'aside', ...aside })} /> : null}
                <People read={read} w={w} open={open} onPlace={(of) => setBeside({ what: 'place', of })} onAdd={() => setBeside({ what: 'add' })} onExport={() => setBeside({ what: 'export' })} />
              </View>
            </Band>
            ) : null}
          </>
        )}
      </Framed>
      {person ? (
        <OpenPerson
          key={person.id}
          of={person}
          read={read}
          w={w}
          acts={acts}
          onClose={() => open(undefined)}
          onPlace={() => setBeside({ what: 'place', of: person })}
          onAssess={() => setBeside({ what: 'stand', of: person })}
          onAside={() => setBeside({ what: 'aside', table: 'stakeholder', of: person, name: nameOf(person) })}
          onMessage={(item) => open(item.id)}
        />
      ) : null}
      {message ? (
        <OpenMessage
          key={message.id}
          of={message}
          read={read}
          w={w}
          acts={acts}
          onClose={() => open(undefined)}
          onCorrect={() => setBeside({ what: 'message', of: message })}
          onAside={() => setBeside({ what: 'aside', table: 'communication_item', of: message, name: message.what })}
          onDay={() => setBeside({ what: 'days', of: message })}
        />
      ) : null}
      {looked === 'here' ? null : (
        <AwaitedPanel looked={looked} reading={reading} title={m.registerPages.pages.stakeholders} gone={m.common.notFound} blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} onClose={() => open(undefined)} />
      )}
      {/* Each opens over the person or the message it is of, so its key says what it is as well. */}
      {beside?.what === 'plan' ? <MessageForm key={`to ${beside.to}`} of={null} to={beside.to} read={read} w={w} acts={acts} onClose={close} onDone={kept(w.message.planned)} /> : null}
      {beside?.what === 'message' ? <MessageForm key={`message ${beside.of.id}`} of={messageNow(beside.of)} to={null} read={read} w={w} acts={acts} onClose={close} onDone={kept(w.saved)} /> : null}
      {beside?.what === 'add' ? <PersonForm of={null} read={read} w={w} acts={acts} onClose={close} onDone={kept(w.person.added)} /> : null}
      {beside?.what === 'place' ? <PersonForm key={`place ${beside.of.id}`} of={personNow(beside.of)} read={read} w={w} acts={acts} onClose={close} onDone={kept(w.saved)} /> : null}
      {beside?.what === 'stand' ? <StandForm key={`stand ${beside.of.id}`} of={personNow(beside.of)} w={w} acts={acts} onClose={close} onDone={kept(w.person.assessed)} /> : null}
      {beside?.what === 'aside' ? (
        <AsidePanel
          key={`aside ${beside.of.id}`}
          of={{ table: beside.table, id: beside.of.id, version: live<{ id: string; version: number }>(beside.of, [...people, ...drafts.people, ...messages, ...drafts.messages]).version }}
          name={beside.name}
          w={w}
          acts={acts}
          onClose={close}
          onDone={() => {
            close();
            tell(w.aside.done);
            if (entry === beside.of.id) leave();
          }}
        />
      ) : null}
      {beside?.what === 'days' ? <ScheduleRowSheet key={`days ${beside.of.id}`} row={beside.of} onClose={close} /> : null}
      <ExportOf open={beside?.what === 'export'} register="stakeholders" name={m.registerPages.names.stakeholders} onClose={close} />
    </>
  );
}

function ManagersOnly({ w }: { w: StakeholderPageWords }) {
  const { c } = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon icon={LockSimpleIcon} size={16} color={c.mute} />
      <Words as="note" tone="mute" piece>
        {w.managersOnly}
      </Words>
    </View>
  );
}

/** "None needed" in one press, with the words pressed as its reason, and the way back beside what took its place. */
function useNeeded(acts: StakeActs, w: StakeholderPageWords, land: (key: string) => void) {
  const { unneeded } = acts;
  const did = useDid();
  const tell = useTell();
  const keyOf = ({ unplanned, unneeded: answered }: Audience) => (unplanned ?? answered)?.key ?? '';
  return {
    waits: (of: Audience) => unneeded.of(keyOf(of)).isPending,
    failed: (of: Audience) => unneeded.of(keyOf(of)).error,
    unneeded: ({ key, target }: OpenGap, name: string) => {
      if (unneeded.of(key).isPending) return;
      const off = { key, reason: w.plan.none };
      unneeded.mutate(off, {
        onSuccess: () => {
          did(w.unneeded, () => unneeded.mutateAsync({ key, reason: null }), () => unneeded.mutateAsync(off));
          tell(`${w.unneeded}: ${name}`);
          land(target.kind === 'party' ? target.id : key);
        },
      });
    },
    needed: ({ key, unneeded: gap }: Audience) => {
      if (!gap || unneeded.of(gap.key).isPending) return;
      unneeded.mutate({ key: gap.key, reason: null }, { onSuccess: () => (tell(w.unplanned), land(key)) });
    },
  };
}

/** The days ahead that have a message on them, on one line, once there is more than one. */
function Ahead({ read, w }: { read: StakesRead; w: StakeholderPageWords }) {
  const { locale } = useLook();
  const plan = usePlan();
  const days = aheadOf(read.messages, read.nextOf, read.today);
  if (!days) return null;
  const calendar = plan.data ? calendarOf(plan.data.calendar.workingWeekdays, plan.data.calendar.holidays) : { isWorkday: () => true };
  const whom = (items: readonly Item[]) => [...new Set(items.map((i) => own(locale, audienceName(i) ?? i.what)))].join('\n');
  return (
    <Band>
      <Heading>{w.ahead}</Heading>
      <View style={{ marginTop: 16 }}>
        <Countdown today={read.today} until={days.at(-1)!.on} calendar={calendar} notes={days.map(({ on, items }) => ({ on, words: whom(items) }))} />
      </View>
    </Band>
  );
}

/** What was drafted from the contract or by Deputy and waits for a manager. */
function Drafts({ read, w, acts, open, onAside }: { read: StakesRead; w: StakeholderPageWords; acts: StakeActs; open: (id: string) => void; onAside: (of: { table: 'stakeholder' | 'communication_item'; of: Item | StakeholderRow; name: string }) => void }) {
  const { locale, m } = useLook();
  const tell = useTell();
  const { people, messages } = read.drafts;
  const n = people.length + messages.length;
  const { confirm, all } = acts;
  if (!n) return null;
  const from = (origin: string) => (origin === 'deputy' ? w.from.deputy : origin === 'contract' ? w.from.contract : w.from.other);
  const row = (table: 'stakeholder' | 'communication_item', of: Item | StakeholderRow, name: string, note: string | null, face?: ReactNode) => (
    <Row
      key={of.id}
      {...(face ? { face } : null)}
      name={name}
      note={<Facts of={[note, from(of.origin)]} />}
      open={{ onPress: () => open(of.id) }}
      acts={
        <>
          <Act small said={`${w.confirm}: ${name}`} waiting={confirm.of(of.id).isPending} onPress={() => one({ table, id: of.id, version: of.version })}>
            {w.confirm}
          </Act>
          <Act small said={`${w.notThis}: ${name}`} onPress={() => onAside({ table, of, name })}>
            {w.notThis}
          </Act>
          <Refused error={confirm.of(of.id).error} w={w} />
        </>
      }
    />
  );
  const one = (of: Kept) => {
    if (all.isError) all.reset();
    confirm.mutate(of, { onSuccess: () => tell(w.confirmed) });
  };
  const everything = () => all.mutate({ people, messages }, { onSuccess: () => tell(w.allConfirmedOf(n)) });
  return (
    <View style={{ maxWidth: 820 }}>
      <Heading
        end={
          n > 1 ? (
            <Act small waiting={all.isPending} onPress={everything}>
              {w.confirmAllOf(n)}
            </Act>
          ) : undefined
        }
      >
        {w.toConfirm}
      </Heading>
      <Refused error={all.error} w={w} />
      <Rows label={w.toConfirm}>
        {[
          ...messages.map((i) => row('communication_item', i, i.what, [own(locale, audienceName(i) ?? ''), oftenOf(locale, m, i.frequency)].filter(Boolean).join(locale === 'ar' ? '، ' : ', ') || null)),
          ...people.map((r) => {
            const who = personOf(read, r);
            return row('stakeholder', r, who.name, own(locale, r.partyName), <Face size="medium" initials={who.initials} side={who.side} />);
          }),
        ]}
      </Rows>
    </View>
  );
}
