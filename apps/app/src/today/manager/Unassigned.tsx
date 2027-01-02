import { View } from 'react-native';
import type { Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { Act, Facts, Go, LeadFoot, LeadLine, NotSaved, Row, Rows, Second, Third, Tile, TileActs, useLook, Words, type SecondProps } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { NOBODY } from '../../tasks/filters';
import { useDayPage, useSays } from '../day';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';
import { howItStands, NAMED } from '../nobody';
import { spoken } from '../says';

type UnassignedMatter = Extract<Matter, { kind: 'unassigned' }>;

/** The first of them opens where somebody is chosen. Once it has somebody, the next is the first. */
function useActs(matter: UnassignedMatter): { first: SecondProps; leave: SecondProps | null; error: unknown } {
  const { acts, openTask, say, visit } = useDayPage();
  const { busy, error } = visit.of(matter.key);
  const leave = leaving(matter, { acts, say });
  return {
    first: { children: say.giveOne(matter.work.length), ...openTask(matter.work[0]!.taskId, 'who') },
    leave: leave && { children: leave.words, onPress: () => (busy ? undefined : void visit.act(matter.key, leave.does)) },
    error,
  };
}

function Which({ matter: { work } }: { matter: UnassignedMatter }) {
  const { locale } = useLook();
  const { go, hand, openTask, say, today } = useDayPage();
  const more = work.length - NAMED;
  return (
    <View style={{ marginTop: 12 }}>
      <Rows>
        {work.slice(0, NAMED).map((one) => {
          const { words, late } = howItStands(one, { locale, say, today });
          return (
            <Row
              key={one.taskId}
              name={one.name}
              note={
                <Facts
                  of={[
                    <Words key="stands" as="note" tone={late ? 'lateInk' : 'mute'} weight={late ? '600' : undefined}>
                      {words}
                    </Words>,
                    one.had?.length ? say.wasWith(one.had) : null,
                  ]}
                />
              }
              open={openTask(one.taskId)}
            />
          );
        })}
      </Rows>
      {more > 0 ? (
        <Act small {...go({ href: `${PAGE_HREF.tasks}?people=${NOBODY}` })}>
          {hand.moreTasks(more)}
        </Act>
      ) : null}
    </View>
  );
}

/** Work that is to be done by now and that nobody has, all of it as one thing in hand. */
export function UnassignedLead({ matter }: { matter: UnassignedMatter }) {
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
export function UnassignedTile({ matter, size }: { matter: UnassignedMatter; size: TileSize }) {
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
