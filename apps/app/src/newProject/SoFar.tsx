import type { ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { approachName, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { corners, marks } from '@almodeer/tokens';
import { WayPicture } from '../approach/WayPicture';
import { Diamond, Face } from '../drawings';
import { edge, Ground, useLook, Words } from '../kit';
import { useTiled } from '../kit/tiles/look';
import { ToolTile } from '../kit/tiles/Tile';
import { faceOf } from '../today/faces';
import type { MatterPerson } from '@almodeer/domain';
import type { Form } from './draft';
import type { Start } from './start';

/** The project as far as it is known: what the steps make. */
export type SoFarFacts = Pick<Start, 'w' | 'way'> & { form: Form; manager: MatterPerson; me: string };

/** What the page leaves beside the steps (`Alone`), and what the tile keeps round its words. */
const ACROSS = 368;
const PAD = 28;

/** The tile beside the steps: its name, its days on their line, and what is settled. What isn't known yet is a grey bar. */
export function SoFar({ w, way, form, manager, me, held = false }: SoFarFacts & { /** Files are held over the page. */ held?: boolean }) {
  const { c, locale } = useLook();
  const { space } = useTiled();
  const name = form.name.trim();
  return (
    <View role="region" aria-label={w.soFar}>
      <ToolTile width={ACROSS - PAD * 2} pad={PAD} style={[{ borderRadius: space.radius, paddingVertical: PAD, gap: 26 }, held ? edge(c.ink, 2) : null]}>
        {held ? (
          <Words as="name" heading={2}>
            {w.contract.letGo}
          </Words>
        ) : name ? (
          <Words as="name" heading={2} record balance>
            {name}
          </Words>
        ) : (
          <Unknown said={w.unknown} wide />
        )}
        <Days w={w} start={form.startsOn} finish={form.finishesOn} />
        <View>
          <Fact name={w.client} unknown={w.unknown}>
            {form.client.trim() ? <Words weight="500" record="whole" align="end" style={{ flexShrink: 1 }}>{form.client.trim()}</Words> : null}
          </Fact>
          <Fact name={w.way} unknown={w.unknown}>
            {way ? (
              <>
                <WayPicture of={way} />
                <Words weight="500">{approachName(locale, way)}</Words>
              </>
            ) : null}
          </Fact>
          <Fact name={w.manager} unknown={w.unknown}>
            <Face {...faceOf(manager, me)} size="small" />
            <Words weight="500" record="whole" style={{ flexShrink: 1 }}>
              {manager.name}
            </Words>
          </Fact>
        </View>
      </ToolTile>
    </View>
  );
}

/** The same where nothing stands beside the steps, once it has a name: one line of it. */
export function SoFarLine({ w, form }: Pick<SoFarFacts, 'w' | 'form'>) {
  const { locale } = useLook();
  const name = form.name.trim();
  if (!name) return null;
  const day = (on: string | null) => (on ? formatDate(locale, on, 'short') : null);
  const [from, to] = [day(form.startsOn), day(form.finishesOn)];
  const inOrder = from && to && form.startsOn! <= form.finishesOn!;
  return (
    <Ground of="quiet" role="region" aria-label={w.soFar} style={{ borderRadius: corners.choice, paddingVertical: 12, paddingHorizontal: 18, marginBottom: 24 }}>
      <Words weight="500" record>
        {name}
      </Words>
      {inOrder ? (
        <Words as="note" tone="mute">
          {interpolate(w.dates, { from, to })}
        </Words>
      ) : null}
    </Ground>
  );
}

/** From the start to the contract's date, with how long that is on the line between them. */
function Days({ w, start, finish }: Pick<Start, 'w'> & { start: string | null; finish: string | null }) {
  const { c, locale } = useLook();
  const between = start && finish && finish >= start ? calendarDaysBetween(start, finish) + 1 : null;
  const line = <View style={{ flex: 1, height: marks.line.plan, backgroundColor: c.planned }} />;
  // A day that isn't known yet has no diamond.
  const mark = (on: string | null) => (on ? <Diamond state="promised" /> : <View style={{ width: 14, height: marks.line.pace, borderRadius: marks.line.pace / 2, backgroundColor: c.planned }} />);
  const long = between === null ? null : between < 14 ? pluralise(locale, w.days, between) : pluralise(locale, w.weeks, Math.round(between / 7));
  const end = (name: string, on: string | null, align: 'start' | 'end') => (
    <View style={{ flexShrink: 1, alignItems: align === 'end' ? 'flex-end' : 'flex-start' }}>
      {on ? (
        <Words weight="600" align={align}>
          {formatDate(locale, on, 'dayMonth')}
        </Words>
      ) : (
        <Unknown said={w.unknown} />
      )}
      <Words as="note" tone="mute" align={align}>
        {name}
      </Words>
    </View>
  );
  return (
    <View style={{ gap: 8 }}>
      <View aria-hidden={long ? undefined : true} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {mark(start)}
        {line}
        {long ? (
          <>
            <Words as="note" tone="mute" style={{ paddingHorizontal: 6 }}>
              {long}
            </Words>
            {line}
          </>
        ) : null}
        {mark(finish)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
        {end(w.start, start, 'start')}
        {end(w.finish, finish, 'end')}
      </View>
    </View>
  );
}

function Fact({ name, unknown, children }: { name: string; unknown: string; children: ReactNode }) {
  const { c, scale } = useLook();
  const over = scale >= 1.6;
  return (
    <View style={{ flexDirection: over ? 'column' : 'row', alignItems: over ? 'flex-start' : 'center', justifyContent: 'space-between', columnGap: 16, rowGap: 4, minHeight: 54, paddingVertical: 8, borderTopWidth: 1, borderColor: c.hair }}>
      <Words as="note" tone="mute">
        {name}
      </Words>
      <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 }}>{children ?? <Unknown said={unknown} />}</View>
    </View>
  );
}

/** Something that isn't known yet: a bar where it will stand, and the words for whoever hears the page. */
function Unknown({ said, wide = false }: { said: string; wide?: boolean }) {
  const { c, scale } = useLook();
  return <View role="img" accessible aria-label={said} style={{ width: wide ? '70%' : 92 * scale, height: 10 * scale, marginVertical: 6 * scale, borderRadius: corners.field, backgroundColor: c.fill }} />;
}
