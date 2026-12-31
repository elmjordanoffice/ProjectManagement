import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { clauseLabel, partsWords, riskPageWords, type RehearsalPageWords } from '@almodeer/i18n';
import { Clause } from '../../contract/clauses';
import { Cascade, HowFar, useCascadeList } from '../../drawings';
import { Act, ListPanel, useLook, Words, type Person } from '../../kit';
import { useTaskSheet } from '../../plan/TaskSheet';
import { againSaid, LateAgain } from '../../registers/log/LateAgain';
import { clauseNamed } from './items';
import type { Picture } from './picture';
import { betweenOf, datesOf, monthsRound, storyOf } from './reach';
import type { RoomPage } from './usePage';

/** What an open way to fail does to the dates, drawn. */
export function Moves({ of, tried, rested, page, w, who }: { of: Picture; tried: boolean; /** What its days rest on is said over it. */ rested: boolean; page: RoomPage; w: RehearsalPageWords; who: (id: string) => Person | null }) {
  const { locale } = useLook();
  if (of.kind === 'reach') return <Reach of={of} tried={tried} rested={rested} page={page} w={w} who={who} />;
  if (of.kind === 'wait') {
    const risk = riskPageWords(locale, page.today);
    const again = againSaid(of.of, risk);
    return (
      <>
        <LateAgain of={of.of} lesson={of.lesson} due={page.plan?.tasks.find((t) => t.id === of.of.task.id)?.due ?? null} today={page.today} w={risk} />
        {again ? <Words style={{ marginTop: 18, maxWidth: 640 }}>{again}</Words> : null}
      </>
    );
  }
  return (
    <>
      <HowFar
        today={page.today}
        rows={of.rows.map((r, i) => ({
          id: `${i}`,
          what: r.what,
          due: r.due,
          source: <Named name={r.source} page={page} fall={w.inContract} />,
          goLive: r.goLive,
          lands: [{ on: r.plan, words: w.toPlan }, ...(r.pace && r.pace !== r.plan ? [{ on: r.pace, words: w.atPace }] : [])],
        }))}
      />
      {of.of === 'holidays' ? (
        <Words tone="mute" style={{ marginTop: 18, maxWidth: 640 }}>
          {w.everyDay}
        </Words>
      ) : null}
    </>
  );
}

/** A clause that opens its words where the page holds them, and its name alone where it doesn't. */
function Named({ name, page, fall }: { name: string | null; page: RoomPage; fall: string }) {
  const { locale } = useLook();
  const at = clauseNamed(name, page.quotes);
  return at ? (
    <Clause at={at} first />
  ) : (
    <Words as="note" tone="mute">
      {name ? clauseLabel(locale, name) : fall}
    </Words>
  );
}

function Reach({ of, tried, rested, page, w, who }: { of: Extract<Picture, { kind: 'reach' }>; tried: boolean; rested: boolean; page: RoomPage; w: RehearsalPageWords; who: (id: string) => Person | null }) {
  const { layout, locale } = useLook();
  const phone = layout === 'phone';
  const [listed, setListed] = useState(false);
  const task = useTaskSheet();
  const rows = useMemo(() => (phone ? datesOf(storyOf(of.rows)) : storyOf(of.rows)), [phone, of.rows]);
  const over = useMemo(() => monthsRound(rows, page.today), [rows, page.today]);
  const list = useCascadeList({
    today: page.today,
    tried,
    groups: [{ id: 'all', title: '', rows: of.rows.map((r) => ({ ...r, who: r.who.flatMap((id) => who(id) ?? []), open: { onPress: () => (setListed(false), task.open(r.id)) } })) }],
  });
  const between = betweenOf(of.rows.map((r) => (tried ? r : { ...r, tried: null })));
  return (
    <>
      <Words weight="600" heading={3} style={{ marginBottom: 6 }}>
        {rested ? w.moves : w.movesToPlan}
      </Words>
      <Cascade today={page.today} over={over} rows={rows} tried={tried} onList={() => setListed(true)} />
      <View style={{ marginTop: phone ? 6 : 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24 }}>
        <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
          {phone && between ? w.betweenOf(between) : rows.some((r) => !r.due) ? w.measured : ''}
        </Words>
        <Act small={phone} onPress={() => setListed(true)}>
          {partsWords(locale).asList}
        </Act>
      </View>
      <ListPanel open={listed} onClose={() => setListed(false)} {...list} />
    </>
  );
}
