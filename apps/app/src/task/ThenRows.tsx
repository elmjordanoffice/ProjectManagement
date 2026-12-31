import { useMemo } from 'react';
import { Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { pastDates } from '../schedule/work';
import { FaceOf, Heading } from './parts';
import { thenBy } from './then';
import { useTaskPage } from './useTask';
import { ownersOf } from './view';

/** "Then, by the Schedule": what a day does to the pieces that wait, the next one and the next date in the contract. */
export function ThenRows({ on }: { on: string }) {
  const { w, snapshot, calendar, task, byId } = useTaskPage();
  const rows = useMemo(() => thenBy(snapshot, calendar, task.id, on), [snapshot, calendar, task.id, on]);
  const g = w.give;
  return (
    <>
      <Heading>{g.then}</Heading>
      {rows.length ? (
        <Rows label={g.then}>
          {rows.map((row) => {
            const next = byId.get(row.taskId)!;
            const [owner] = ownersOf(next, snapshot, null);
            const late = pastDates(row.to, next.deadlines.map((d) => d.date), w.schedule, next.milestone);
            const also = row.also && byId.get(row.also.taskId);
            return (
              <Row
                key={row.taskId}
                face={<FaceOf name={owner?.name ?? null} side={owner?.side} />}
                name={next.name}
                plain
                note={also ? w.named(g.also, also.name, { date: w.day(row.also!.on) }) : undefined}
                end={
                  <>
                    <Words as="note" weight="600" align="end" piece>
                      {w.day(row.long ? row.from : row.to)}
                    </Words>
                    {row.long && row.to !== row.from ? (
                      <Words as="note" tone="mute" align="end" piece>
                        {w.fill(g.to, { date: w.day(row.to) })}
                      </Words>
                    ) : null}
                    {late ? (
                      <Words as="note" tone="lateInk" align="end">
                        {late}
                      </Words>
                    ) : null}
                  </>
                }
              />
            );
          })}
        </Rows>
      ) : (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {g.nothing}
        </Words>
      )}
    </>
  );
}
