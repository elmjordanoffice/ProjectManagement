import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { Go, LeadFoot, LeadLine, NotSaved, Second, Sides, Third, Tile, TileActs, useLook, Words, type LeadFootProps, type SecondProps, type Way } from '../../kit';
import { AsideBody } from '../AsideParts';
import type { AsideMatter } from '../aside';
import { useDayPage, useSays } from '../day';
import { HandEnds, HandSays } from '../hand/Parts';
import { leaving } from '../leave';
import { spoken } from '../says';

/** Where a matter about a record stands: in hand on the dark tile, or behind it on one of its own. */
export type Placed = { lead: true } | { lead: false; size: TileSize };

interface RecordTileProps {
  matter: AsideMatter;
  place: Placed;
  /** What can be done with it where it stands. The first is the page's one orange action. */
  acts: readonly SecondProps[];
  /** The way to the record itself, which is what there is to do while there is nothing else. None where the first act is that way. */
  record?: Way;
  /** What the last press failed with, where no panel says it. */
  error: unknown;
  /** What was done about it already, where it stays on the page. */
  told?: string | undefined;
  /** Who has it, on the dark tile. */
  behind?: LeadFootProps['behind'];
  /** What else is known of it, on the dark tile. */
  children?: ReactNode;
}

const recordAct = ({ words, ...way }: Way): SecondProps => ({ ...way, children: words });

/** A matter about one record: its name, its day, what is known of it, and what can be done with it without leaving the page. */
export function RecordTile({ matter, place, acts: does, record, error, told, behind, children }: RecordTileProps) {
  const { layout } = useLook();
  const { acts, say, visit } = useDayPage();
  const says = spoken(useSays()(matter));
  const wide = layout === 'phone';
  const itself = record && recordAct(record);
  const [first, ...more] = does.length || !itself ? does : [itself];
  const opens = first === itself ? undefined : itself;
  const leave = leaving(matter, { acts, say });
  const { busy } = visit.of(matter.key);
  const said = (
    <>
      {told ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {told}
        </Words>
      ) : null}
      {error ? <NotSaved error={error} /> : null}
    </>
  );
  const later = leave ? <Third onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does))}>{leave.words}</Third> : null;
  if (!place.lead) {
    return (
      <Tile size={place.size} name={says} open={opens && record}>
        <Sides
          acts={
            <>
              {said}
              <TileActs>
                {first ? <Second {...first} /> : null}
                {more.map((act) => (
                  <Third key={act.children} {...act} />
                ))}
                {later}
              </TileActs>
            </>
          }
        >
          <AsideBody matter={matter} lead={false} />
        </Sides>
      </Tile>
    );
  }
  // What only opens keeps together where the row is too narrow for all.
  const rest = (
    <>
      {opens ? more.length ? <Third {...opens} /> : <Second wide={wide} {...opens} /> : null}
      {later}
    </>
  );
  return (
    <Tile tone="lead" size="lead">
      <HandSays>
        <LeadLine words={says} />
        <AsideBody matter={matter} lead>
          {children}
        </AsideBody>
      </HandSays>
      {said}
      <LeadFoot behind={behind}>
        {first ? <Go arrow wide={wide} {...first} /> : null}
        {more.map((act) => (
          <Second key={act.children} wide={wide} {...act} />
        ))}
        {wide ? rest : <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{rest}</View>}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}
