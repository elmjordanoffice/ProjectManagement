import { View } from 'react-native';
import type { Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { DatedRow, Go, LeadFoot, LeadLine, NotSaved, Rows, Second, Third, Tile, TileActs, useLook, Words, type SecondProps } from '../../kit';
import { useDayPage, useSays } from '../day';
import { dueDay, inSchedule } from '../due';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';
import { spoken } from '../says';

type PastContractMatter = Extract<Matter, { kind: 'past_contract' }>;

/** As many of them as a tile names, the soonest due first. The line over them says how many there are, and the Schedule has them all. */
const NAMED = 3;

/** The first of them in the Schedule, among the work that comes before it. */
function useActs(matter: PastContractMatter): { first: SecondProps; leave: SecondProps | null; error: unknown } {
  const { acts, go, say, visit } = useDayPage();
  const { busy, error } = visit.of(matter.key);
  const leave = leaving(matter, { acts, say });
  return {
    first: { children: say.showPast(matter.milestones.length), ...go({ href: inSchedule(matter.milestones[0]!.taskId) }) },
    leave: leave && { children: leave.words, onPress: () => (busy ? undefined : void visit.act(matter.key, leave.does)) },
    error,
  };
}

/** The contract's day for each, and the later one that the plan has. */
function Which({ matter: { milestones } }: { matter: PastContractMatter }) {
  const { openTask, say, today } = useDayPage();
  const shown = milestones.slice(0, NAMED);
  return (
    <View style={{ marginTop: 12 }}>
      <Rows>
        {shown.map((one) => (
          <DatedRow
            key={one.taskId}
            when={dueDay(one)}
            today={today}
            two={shown.some((m) => m.otherDue !== null)}
            name={one.name}
            note={
              <Words as="note" tone="lateInk" weight="600">
                {say.plannedPast(one.planned, one.daysAfter)}
              </Words>
            }
            open={openTask(one.taskId)}
          />
        ))}
      </Rows>
    </View>
  );
}

/** Milestones that the plan itself puts after the contract's date for them, all of them as one thing in hand. */
export function PastContractLead({ matter }: { matter: PastContractMatter }) {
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
        <Go arrow wide={layout === 'phone'} {...first} />
        {leave ? <Third {...leave} /> : null}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** The same behind it. */
export function PastContractTile({ matter, size }: { matter: PastContractMatter; size: TileSize }) {
  const says = spoken(useSays()(matter));
  const { first, leave, error } = useActs(matter);
  return (
    <Tile name={says} size={size}>
      <Which matter={matter} />
      {error ? <NotSaved error={error} /> : null}
      <TileActs>
        <Second {...first} />
        {leave ? <Third {...leave} /> : null}
      </TileActs>
    </Tile>
  );
}
