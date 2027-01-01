import { View } from 'react-native';
import { unlinkedDates, unlinkedOfThem } from '@almodeer/i18n';
import { calendarDaysBetween, type Matter, type MilestoneWithoutWork } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { DatedRow, Go, LeadFoot, LeadLine, NotSaved, Rows, Second, Third, Tile, TileActs, useLook, Words, type SecondProps } from '../../kit';
import { useWaits } from '../../plan/waits';
import { useDayPage, useSays } from '../day';
import { dueDay } from '../due';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';
import { spoken } from '../says';

type UnlinkedMatter = Extract<Matter, { kind: 'unlinked' }>;

/** As many of them as a tile names, the soonest first. The sentence over them says how many there are, and the panel has them all. */
const NAMED = 3;

/**
 * What can be done about them: one that a task fits gets it put before it in one press, and any other opens where that is chosen.
 * Several open in a panel, each with the same.
 */
function useActs(matter: UnlinkedMatter): { first: SecondProps | null; leave: SecondProps | null; error: unknown } {
  const { locale } = useLook();
  const { acts, day, open, openTask, say, visit } = useDayPage();
  const [one, ...others] = matter.milestones;
  const said = useWaits(day.plan.data).find(({ taskId }) => taskId === one!.taskId);
  const { busy, error } = visit.of(matter.key);
  const { act } = unlinkedOfThem(locale, matter.milestones);
  const leave = leaving(matter, { acts, say });
  const first = (): SecondProps | null => {
    if (others.length) return { children: act, onPress: () => open('waits') };
    if (said?.wait) return { children: said.wait.words, onPress: () => void visit.act(matter.key, said.wait!.quietly), waiting: busy };
    if (said?.way) return { children: said.way.words, ...('href' in said.way ? { href: said.way.href } : { onPress: said.way.onPress }) };
    // Without the plan nothing says which task fits. The milestone itself still opens.
    return day.plan.isError ? { children: act, ...openTask(one!.taskId) } : null;
  };
  return { first: first(), leave: leave && { children: leave.words, onPress: () => (busy ? undefined : void visit.act(matter.key, leave.does)) }, error };
}

/** Which they are and what the contract asks of each, how late one is that nobody has, and what the plan can't say meanwhile. */
function Which({ matter }: { matter: UnlinkedMatter }) {
  const { locale } = useLook();
  const { day, say, today } = useDayPage();
  const said = useWaits(day.plan.data);
  const [one, ...others] = matter.milestones;
  const late = ({ due }: MilestoneWithoutWork) => {
    const days = calendarDaysBetween(due, today);
    return days > 0 ? (
      <Words as="note" tone="lateInk" weight="600">
        {say.late(days, true)}
      </Words>
    ) : null;
  };
  const until = (
    <Words tone="mute" balance>
      {unlinkedOfThem(locale, matter.milestones).until}
    </Words>
  );
  if (!others.length) {
    const dates = said.find(({ taskId }) => taskId === one!.taskId)?.dates ?? unlinkedDates(locale, { contract: { date: one!.due, source: one!.source, other: one!.otherDue, off: one!.off } }, today);
    return (
      <View style={{ marginTop: 12, gap: 6 }}>
        <Words>{dates}</Words>
        {late(one!)}
        {until}
      </View>
    );
  }
  const shown = matter.milestones.slice(0, NAMED);
  return (
    <View style={{ marginTop: 12, gap: 10 }}>
      <Rows>
        {shown.map((one) => (
          <DatedRow key={one.taskId} when={dueDay(one)} today={today} two={shown.some((m) => m.otherDue !== null)} name={one.name} note={late(one)} />
        ))}
      </Rows>
      {until}
    </View>
  );
}

/** Milestones of the contract that no work leads to (docs/reports-and-sponsor.md section 6.3), all of them as one thing in hand. */
export function UnlinkedLead({ matter }: { matter: UnlinkedMatter }) {
  const { layout } = useLook();
  const says = spoken(useSays()(matter));
  const { first, leave, error } = useActs(matter);
  return (
    <Tile tone="lead" size="lead">
      <HandSays>
        <LeadLine words={says} />
        <Which matter={matter} />
      </HandSays>
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot>
        {first ? <Go arrow wide={layout === 'phone'} {...first} /> : null}
        {leave ? <Third {...leave} /> : null}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** The same behind it. */
export function UnlinkedTile({ matter, size }: { matter: UnlinkedMatter; size: TileSize }) {
  const says = spoken(useSays()(matter));
  const { first, leave, error } = useActs(matter);
  return (
    <Tile name={says} size={size}>
      <Which matter={matter} />
      {error ? <NotSaved error={error} /> : null}
      <TileActs>
        {first ? <Second {...first} /> : null}
        {leave ? <Third {...leave} /> : null}
      </TileActs>
    </Tile>
  );
}
