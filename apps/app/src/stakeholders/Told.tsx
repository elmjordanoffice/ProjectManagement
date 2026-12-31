import type { ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import type { StakeholderPageWords } from '@almodeer/i18n';
import { LastWord } from '../drawings';
import { Act, Acts, Done, Facts, Go, Lines, NotSaved, Row, Rows, useLook, usePage, Words } from '../kit';
import type { Item, OpenGap } from '../registers/data';
import type { StakesRead } from './useStakes';
import { lacks, leading, outside, soonest, toDate, undatedAs, type Audience } from './view';
import { oftenOf } from './words';

export interface ToldActs {
  open: (item: Item) => void;
  plan: (of: Audience) => void;
  /** Gives a report its days, or other days. */
  day: (item: Item) => void;
  unneeded: (gap: OpenGap, name: string) => void;
  needed: (of: Audience) => void;
  /** The party whose answer is being kept, and why the last one wasn't. */
  /** Whether the last answer about one of them is on its way, and what it failed with. */
  waits: (of: Audience) => boolean;
  failed: (of: Audience) => unknown;
}

/** The three columns, in the parts of twelve: what they are told, their last word, the next message. */
const PARTS = [5, 3, 4].map((of) => `${(of / 12) * 100}%` as const);

/** Everyone the project tells something, or should: what they are told, how long they have been silent, and when they hear from us next. */
export function Told({ read, w, acts }: { read: StakesRead; w: StakeholderPageWords; acts: ToldActs }) {
  const { c, layout, scale } = useLook();
  const { wide } = usePage();
  const { manages } = read;
  const columns = manages && wide && layout !== 'phone' && scale < 1.4;
  // What the page's own line is about stands under it: whom nothing is planned for yet.
  const audiences = manages ? leading(read.audiences) : read.audiences;
  const missing = audiences.find(lacks);
  const row = (a: Audience, i: number) => {
    const first = a === missing;
    const next = manages ? <Next of={a} first={first} read={read} w={w} acts={acts} /> : null;
    if (columns)
      return (
        <View key={a.key} role="listitem" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.hair }}>
          <View style={{ width: PARTS[0], paddingTop: 16, paddingBottom: 20, paddingEnd: 28 }}>
            <Whom of={a} read={read} w={w} onOpen={acts.open} />
          </View>
          {/* Its edge is today, one line through every row. */}
          <View style={{ width: PARTS[1], paddingTop: 14, borderEndWidth: 2, borderColor: c.today }}>
            <Since of={a} read={read} w={w} />
          </View>
          <View style={{ width: PARTS[2], paddingTop: 18, paddingBottom: 20, paddingStart: 28 }}>{next}</View>
        </View>
      );
    return (
      <View key={a.key} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: 18, gap: 12 }}>
        <Whom of={a} read={read} w={w} onOpen={acts.open} />
        <Since of={a} read={read} w={w} own />
        {next}
      </View>
    );
  };
  return (
    <View>
      {columns ? <Heads w={w} /> : null}
      <View role="list" aria-label={w.heads.owed}>
        {audiences.map(row)}
      </View>
    </View>
  );
}

function Heads({ w }: { w: StakeholderPageWords }) {
  const head = (words: string) => (
    <Words as="small" tone="mute">
      {words}
    </Words>
  );
  return (
    <View aria-hidden style={{ flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 8 }}>
      <View style={{ width: PARTS[0] }}>{head(w.heads.owed)}</View>
      <View style={{ width: PARTS[1], flexDirection: 'row', justifyContent: 'flex-end', gap: 28, paddingEnd: 12 }}>
        {head(w.heads.since)}
        <Words as="small" weight="600" tone="today" piece>
          {w.today}
        </Words>
      </View>
      <View style={{ width: PARTS[2], paddingStart: 28 }}>{head(w.heads.next)}</View>
    </View>
  );
}

function Whom({ of, read, w, onOpen }: { of: Audience; read: StakesRead; w: StakeholderPageWords; onOpen: ToldActs['open'] }) {
  const { locale, m } = useLook();
  const { party, group, messages } = of;
  const kind = party ? w.kinds[party.kind as keyof typeof w.kinds] ?? null : null;
  // The contract gives the client's report two rhythms, so the question stands with the report.
  const asked = party?.kind === 'client' && read.twoRhythms ? (messages.find((item) => item.kind === 'report')?.id ?? null) : null;
  return (
    <View>
      {party || group ? (
        <Words as="name" heading={2} record balance>
          {party?.name ?? group!}
        </Words>
      ) : (
        <Words as="name" heading={2}>
          {w.messages.noAudience}
        </Words>
      )}
      {kind ? (
        <Words as="note" tone="mute" style={{ marginTop: 2 }}>
          {kind}
        </Words>
      ) : null}
      {messages.length ? (
        <View style={{ marginTop: 6, marginBottom: -8 }}>
          <Rows label={party?.name ?? group ?? w.messages.noAudience}>
            {messages.map((item) => (
              <Row key={item.id} name={item.what} plain note={<Facts of={[oftenOf(locale, m, item.frequency), read.clauseOf(item)]} />} open={{ onPress: () => onOpen(item) }} landing={`message:${item.id}`} acts={item.id === asked ? <HowOften w={w} /> : null} />
            ))}
          </Rows>
        </View>
      ) : null}
    </View>
  );
}

/** The question the contract leaves open about a report, and the way to where it is settled. */
function HowOften({ w }: { w: StakeholderPageWords }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
      <Words as="note">{w.often}</Words>
      <Act small href="/plan/contract" said={`${w.settle}: ${w.often}`}>
        {w.settle}
      </Act>
    </View>
  );
}

/** A tick for each day since anyone there gave a word. Our own side is not counted. */
function Since({ of, read, w, own = false }: { of: Audience; read: StakesRead; w: StakeholderPageWords; own?: boolean }) {
  if (!read.heard || !of.party || !outside(of.party)) return null;
  const on = read.heard.get(of.party.id) ?? null;
  const days = on ? calendarDaysBetween(on, read.today) : null;
  const words = days === null ? w.never : days ? (own ? w.lastOf : w.sinceOf)(days, on!) : w.heardToday;
  return (
    <View style={{ gap: 6 }}>
      {days ? <LastWord days={days} said={own ? words : `${w.heads.since}: ${words}`} own={own} /> : null}
      <Words as="note" tone="mute" align={own ? 'start' : 'end'} hidden={!!days} style={own ? undefined : { paddingEnd: 12 }}>
        {words}
      </Words>
    </View>
  );
}

/** The next message that has a day, or why none has, and the one thing to do about it. */
function Next({ of, first, read, w, acts }: { of: Audience; first: boolean; read: StakesRead; w: StakeholderPageWords; acts: ToldActs }) {
  const { locale, m, layout } = useLook();
  const { messages, unplanned, unneeded, party } = of;
  const name = party?.name ?? of.group ?? '';
  const error = acts.failed(of);
  const failed = error ? <NotSaved error={error} /> : null;
  const said = (words: string, whom: string) => ({ children: words, said: `${words}${whom}` });
  const landing = `next:${of.key}`;
  const next = soonest(messages, read.nextOf);
  const one = (words: ReactNode, under?: ReactNode, does?: ReactNode) => (
    <View>
      <Words weight="600">{words}</Words>
      {under}
      {does ? <View style={{ marginTop: 2 }}>{does}</View> : null}
      {failed}
    </View>
  );
  const dayOf = (item: Item) => (read.edits && item.kind === 'report' ? <Acts><Act small landing={landing} {...said(read.dated(item) ? w.plan.days : w.plan.day, `: ${item.what}`)} onPress={() => acts.day(item)} /></Acts> : null);
  if (next)
    return one(
      w.day(next.on),
      messages.length > 1 ? (
        <Words as="note" tone="mute" record="longer">
          {next.item.what}
        </Words>
      ) : null,
      dayOf(next.item),
    );
  if (messages.length) {
    const why = undatedAs(messages, read.notice);
    const dates = toDate(messages, read.nextOf);
    const often = messages.map((item) => (read.notice(item) ? null : oftenOf(locale, m, item.frequency))).find(Boolean);
    return one(why === 'event' ? w.onEvent : why === 'timing' ? w.noTiming : (often ?? w.noDay), why === 'rhythm' && often ? <Lines of={[w.noDay]} /> : null, dates ? dayOf(dates) : null);
  }
  if (unneeded)
    return (
      <View>
        <Done words={w.unneeded} landing={landing} {...(read.edits ? { undo: () => acts.needed(of) } : null)} />
        {failed}
      </View>
    );
  const planned = said(first ? w.plan.first : w.plan.one, w.toOf(name));
  const none = unplanned ? <Act small {...said(w.plan.none, w.forOf(name))} landing={landing} waiting={acts.waits(of)} onPress={() => acts.unneeded(unplanned, name)} /> : null;
  return one(
    w.unplanned,
    null,
    read.edits ? (
      first ? (
        <View style={{ marginTop: 6 }}>
          <Acts>
            <Go {...planned} wide={layout === 'phone'} onPress={() => acts.plan(of)} />
            {none}
          </Acts>
        </View>
      ) : (
        <Acts>
          {none}
          <Act small {...planned} onPress={() => acts.plan(of)} />
        </Acts>
      )
    ) : null,
  );
}
