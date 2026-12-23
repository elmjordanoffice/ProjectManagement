import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Face } from '../../drawings';
import { Act, Cols, CountRow, DatedRow, Facts, Heading, Loading, Locked, NotLoaded, Row, Rows, useLook, Words } from '../../kit';
import { addCalendarDays } from '@almodeer/domain';
import type { Commitment } from '../../commitments/data';
import { usePeoplePrompts } from '../../commitments/peoplePrompts';
import { faceOf, sideOf } from '../faces';
import type { Lead } from './leading';
import { useDayPage } from '../day';
import { StandupAgain } from '../Parts';
import { canStart, underWay } from './ready';
import { comingRow, laterThing } from './rows';

/** How far ahead a task is still "now": the week begins with it. */
const SOON = 7;

/** What falls in the next two weeks, dated, each opening what it is. */
export function ComingUp() {
  const { locale, m } = useLook();
  const { day, me, say, today, go } = useDayPage();
  const inPlan = new Map(day.work.data?.commitments.map((c) => [c.taskId, c]));
  const rows = (day.list!.comingUp ?? []).map((row) => comingRow(row, { locale, m, say, me, today, planned: 'taskId' in row ? inPlan.get(row.taskId) : undefined }));
  if (!rows.length) return null;
  const two = rows.some((row) => row.when.or);
  return (
    <View>
      <Heading>{say.parts.coming}</Heading>
      <Rows>
        {rows.map((row) => (
          <DatedRow key={row.id} when={row.when} today={today} two={two} name={row.record ?? <Words weight="500">{row.words}</Words>} who={row.who} note={row.note} open={go(row.opens)} />
        ))}
      </Rows>
    </View>
  );
}

function Counts({ halves }: { halves: boolean }) {
  const { m } = useLook();
  const { day, say, go } = useDayPage();
  const rows = (day.list!.later ?? []).map((row) => laterThing(row, { m, say }));
  const list = (part: typeof rows) => (
    <Rows>
      {part.map((row) => (
        <CountRow key={row.id} count={row.count} words={row.words} open={go({ href: row.href })} />
      ))}
    </Rows>
  );
  if (!halves || rows.length < 2) return list(rows);
  // Read down the first half and then the second, so the order holds for a reader and for the keyboard alike.
  const half = Math.ceil(rows.length / 2);
  return (
    <Cols apart={0}>
      <Half>{list(rows.slice(0, half))}</Half>
      <Half>{list(rows.slice(half))}</Half>
    </Cols>
  );
}

const Half = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, minWidth: 0 }}>{children}</View>;

/** Work with no date, a count and the way in each. */
export function Spare({ heading, beside = true }: { heading: string; /** In two halves where there is room for them. */ beside?: boolean }) {
  const { layout, scale } = useLook();
  const { day } = useDayPage();
  if (!day.list!.later?.length) return null;
  return (
    <View>
      <Heading>{heading}</Heading>
      <Counts halves={beside && layout !== 'phone' && scale < 1.6} />
    </View>
  );
}

/** On a day with nothing late: what can begin, what is under way, or what comes after the first facts. */
export function NextUp({ lead }: { lead: Lead }) {
  const { me, day, say, today, openTask } = useDayPage();
  if (lead.kind === 'facts' || lead.kind === 'contract') return <Spare heading={say.parts.after} beside={false} />;
  const { work } = day;
  if (work.isError && !work.data) return <NotLoaded error={work.error} onRetry={() => void work.refetch()} />;
  if (!work.data) return <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />;
  const { commitments, people } = work.data;
  const starts = lead.kind === 'met';
  const until = addCalendarDays(today, SOON);
  const rows: Commitment[] = starts ? canStart(commitments, today, (on) => on <= until) : underWay(commitments);
  if (!rows.length) return null;
  const byId = new Map(people.map((p) => [p.id, p]));
  return (
    <View>
      <Heading>{starts ? say.parts.start : say.parts.underWay}</Heading>
      <Rows>
        {rows.map((c) => {
          const owner = c.owners.map((o) => byId.get(o.personId)).find((p) => p !== undefined);
          const who = faceOf(owner && { name: owner.name, side: sideOf(owner.partyKind) }, me);
          const name = who.name ? (
            <Words key="who" as="note" tone="mute" record>
              {who.name}
            </Words>
          ) : null;
          return (
            <Row
              key={c.taskId}
              face={<Face {...who} size="small" />}
              name={c.name}
              plain
              note={<Facts of={[...(name ? [name] : []), ...(starts ? [say.plannedFromDay(c.start)] : [])]} />}
              open={openTask(c.taskId)}
            />
          );
        })}
      </Rows>
    </View>
  );
}

/** What is for the manager alone stays folded, for a screen that is shared; the two small ways out stand beside it. */
export function Foot({ rule }: { rule: boolean }) {
  const { c, layout } = useLook();
  const { go, open, pm, say } = useDayPage();
  // Opening the page records any new prompt, in the project manager's own name, so the database says who may hold it.
  const prompts = usePeoplePrompts();
  const ways = (
    <>
      <Act small onPress={() => open('meeting')}>
        {say.foot.meeting}
      </Act>
      <Act small onPress={() => open('since')}>
        {say.foot.since}
      </Act>
      <StandupAgain />
    </>
  );
  return (
    <View style={{ marginTop: rule ? (layout === 'phone' ? 20 : 28) : 0, ...(rule ? { borderTopWidth: 1, borderColor: c.hair } : null) }}>
      <Locked end={ways}>
        <View style={{ paddingStart: 32 }}>
          <Rows>
            {pm ? <Row name={<Words weight="500">{say.foot.people}</Words>} note={prompts.loading || prompts.failed || prompts.list.length ? undefined : say.foot.nobody} open={{ onPress: () => open('people') }} caret /> : null}
            <Row name={<Words weight="500">{say.foot.reviews}</Words>} open={go({ href: '/today/review' })} caret />
          </Rows>
        </View>
      </Locked>
    </View>
  );
}
