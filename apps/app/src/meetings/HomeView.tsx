import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayOf, type MeetingWords } from '@almodeer/i18n';
import { BeginTile, DatedRow, Facts, Go, LeadFoot, LeadLine, PageHead, Row, Rows, Second, Tile, TilePage, useLook, Words, type Press } from '../kit';
import { AheadTile } from './Ahead';
import { besides, leadOf, type HomeLead } from './home';
import { Slots } from './Slots';
import type { MeetingLine, MeetingsHome, ProposalLine } from './types';
import { faceOf } from './who';

export interface HomeViewProps {
  w: MeetingWords;
  home: MeetingsHome;
  /** The project is finished, so nothing new is proposed in it. */
  finished?: boolean;
  onPropose: () => void;
  /** Opens the list of everything that was. */
  onAllPast: () => void;
  children?: ReactNode;
}

/** How many past meetings stand on the page before the rest go behind it. */
const MOST = 4;

export const proposalHref = (id: string) => `/run/meetings/proposal/${id}`;
export const meetingHref = (id: string) => `/run/meetings/${id}`;

/** What the page says at its head: what needs the reader, by how much of it there is, or what lies ahead. */
function saysOf(w: MeetingWords, lead: HomeLead): string {
  if (lead.is === 'none') return lead.first ? w.says.first : w.says.none;
  if (lead.is === 'today') return lead.now && lead.n === 1 ? w.says.now : w.saysOf('today', lead.n);
  return w.saysOf(lead.is === 'next' ? 'booked' : lead.is === 'again' ? 'arranging' : lead.is, lead.n);
}

/** Every meeting of the project for one reader: what needs them or comes next, what is being arranged, the days ahead, and what has been. */
export function HomeView(props: HomeViewProps) {
  const { w, home, onPropose, children } = props;
  const { layout } = useLook();
  const phone = layout === 'phone';
  const lead = leadOf(home);
  const others = besides(home, lead);
  // One orange action on a page: where the dark tile has it, proposing a meeting stands back.
  const acts = lead.is !== 'next' && lead.is !== 'arranging';
  const Propose = acts ? Second : Go;
  const propose = home.proposes && lead.is !== 'none' ? <Propose onPress={onPropose}>{w.propose}</Propose> : null;
  return (
    <>
      <TilePage head={<PageHead title={saysOf(w, lead)} end={phone ? undefined : propose} />}>
        {lead.is === 'none' ? <Begin {...props} first={lead.first} /> : <Lead {...props} lead={lead} propose={phone ? propose : null} />}
        {others.length ? <Arranging w={w} of={others} /> : null}
        {home.coming.length || home.arranging.some((p) => p.offers.length) ? <AheadTile home={home} w={w} /> : null}
        {home.past.length ? <Past {...props} /> : null}
      </TilePage>
      {children}
    </>
  );
}

function Begin({ w, home, finished, onPropose, first }: HomeViewProps & { first: boolean }) {
  return <BeginTile words={finished && first ? w.begin.finished : home.proposes ? w.begin.propose : w.begin.invited}>{home.proposes ? <Go arrow onPress={onPropose}>{w.propose}</Go> : null}</BeginTile>;
}

/** What the dark tile says of a purpose: a person's own words, never cut, as it is what everybody decides by. */
function Purpose({ children }: { children: string }) {
  return (
    <Words as="title" heading={3} record="whole" style={{ marginTop: 18, maxWidth: 620 }}>
      {children}
    </Words>
  );
}

function Lead({ w, lead, propose }: HomeViewProps & { lead: Exclude<HomeLead, { is: 'none' }>; propose: ReactNode }) {
  if ('meeting' in lead) {
    const { meeting: m } = lead;
    const others = m.people.filter((p) => !p.me);
    const today = lead.is === 'today';
    return (
      <Tile tone="lead" size="lead">
        <LeadLine figure={w.clock(m.startsAt)} words={today ? w.leadToday(m.endsAt, lead.now) : w.leadDay(m.startsAt)} {...(today ? null : { open: { href: meetingHref(m.id), words: w.lead.open } })} />
        <Purpose>{m.purpose}</Purpose>
        <Words tone="mute" style={{ marginTop: 4 }}>
          <Facts of={[w.length((Date.parse(m.endsAt) - Date.parse(m.startsAt)) / 60_000), w.where(m)]} />
        </Words>
        <LeadFoot behind={others.length ? { people: others.slice(0, 4).map(faceOf), more: Math.max(0, others.length - 4) || undefined, words: w.withPeople(others) } : undefined}>
          {today ? m.joinUrl ? <Go arrow href={m.joinUrl}>{w.joinIn(m.provider)}</Go> : <Go arrow href={meetingHref(m.id)}>{w.lead.open}</Go> : null}
          {today && m.joinUrl ? <Second href={meetingHref(m.id)}>{w.lead.open}</Second> : null}
          {propose}
        </LeadFoot>
      </Tile>
    );
  }
  const { proposal: p } = lead;
  const open: Press = { href: proposalHref(p.id) };
  const agreed = lead.is === 'book' ? p.offers.find((o) => o.startsAt === p.agreed) : undefined;
  if (agreed)
    return (
      <Tile tone="lead" size="lead">
        <LeadLine figure={w.clock(agreed.startsAt)} words={w.agreedOn(agreed.startsAt)} />
        <Purpose>{p.purpose}</Purpose>
        <LeadFoot>
          <Go arrow {...open}>{w.bookAt(agreed.startsAt)}</Go>
          {propose}
        </LeadFoot>
      </Tile>
    );
  return (
    <Tile tone="lead" size="lead">
      <LeadLine words={lead.is === 'answer' ? w.asksWhen(p.proposedBy) : w.stateOf({ ...p, asks: null })} />
      <Purpose>{p.purpose}</Purpose>
      {p.offers.length ? <Slots w={w} offers={p.offers} /> : null}
      <LeadFoot>
        {lead.is === 'arranging' ? <Second {...open}>{p.offers.length ? w.seeTimes(p.offers.length) : w.lead.open}</Second> : <Go arrow {...open}>{lead.is === 'answer' ? w.lead.answer : w.lead.open}</Go>}
        {propose}
      </LeadFoot>
    </Tile>
  );
}

/** What else is being arranged, each with the one thing it waits for. */
function Arranging({ w, of }: { w: MeetingWords; of: readonly ProposalLine[] }) {
  return (
    <Tile size="beside" name={w.arranging}>
      <Rows label={w.arranging}>
        {of.map((p) => (
          <Row
            key={p.id}
            name={p.purpose}
            note={
              <Words as="note" tone={p.asks ? 'ink' : 'mute'} weight={p.asks ? '600' : undefined}>
                {w.stateOf(p)}
              </Words>
            }
            open={{ href: proposalHref(p.id) }}
            caret
          />
        ))}
      </Rows>
    </Tile>
  );
}

function Past({ w, home: { past, today, zone }, onAllPast }: HomeViewProps) {
  const rows = (of: readonly MeetingLine[]) => of.map((m) => <PastRow key={m.id} w={w} m={m} today={today} zone={zone} />);
  return (
    <Tile size="full" name={w.past}>
      <Rows label={w.past}>{rows(past.slice(0, MOST))}</Rows>
      {past.length > MOST ? (
        <View style={{ marginTop: 14, flexDirection: 'row' }}>
          <Second onPress={onAllPast}>{w.seeAllOf(past.length)}</Second>
        </View>
      ) : null}
    </Tile>
  );
}

export function PastRow({ w, m, today, zone }: { w: MeetingWords; m: MeetingLine; today: string; zone: string }) {
  const others = m.people.filter((p) => !p.me);
  return <DatedRow when={{ on: dayOf(m.startsAt, zone) }} today={today} name={m.purpose} note={m.status === 'cancelled' ? w.cancelled : others.length ? w.withPeople(others) : null} open={{ href: meetingHref(m.id) }} caret />;
}
