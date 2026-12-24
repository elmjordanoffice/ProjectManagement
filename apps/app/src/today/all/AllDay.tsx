import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { allDayWords, dayWords, headlines } from '@almodeer/i18n';
import { Stones } from '../../drawings';
import { Band, Brief, Heading, LargeThing, Loading, NotLoaded, useInFrame, useLook, Words } from '../../kit';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { Ends } from '../Ends';
import { TodaySources } from '../TodaySources';
import { useVisit } from '../visit';
import { beganThisWeek, handledLast, placeOf, visitOf, type RowAt } from './across';
import { MatterRow, type OverList } from './List';
import { OverTheList } from './MatterPanel';
import { Rest } from './Rest';
import { useAllDay } from './useAllDay';

/**
 * Today over all of the reader's projects (docs/ui/house-style.md section 8): everything that needs them in one list, by
 * day, whichever project it stands on; then how the projects stand, and what is quieter. What is done here is done on one
 * project at a time, and the row says which.
 */
export function AllDay() {
  const of = useAllDay();
  if (of.loading || !of.today) return <NotYet of={of} />;
  return <TheDay of={of} today={of.today} />;
}

/** The lists aren't here: on their way, or not to be had. The bones are the shape of the rows. */
function NotYet({ of }: { of: ReturnType<typeof useAllDay> }) {
  const { layout, m } = useLook();
  const phone = layout === 'phone';
  const name = m.todayAll.allProjects;
  useInFrame({ name });
  const rows = Array.from({ length: phone ? 4 : 6 }, () => ({ kind: 'drawing' as const, height: phone ? 84 : 56 }));
  return <Brief name={name} home waiting top={of.loading ? <Loading blocks={[{ kind: 'large' }, ...rows, { kind: 'drawing', height: 200 }]} /> : <NotLoaded error={of.error} onRetry={of.againAll} />} />;
}

function TheDay({ of, today }: { of: ReturnType<typeof useAllDay>; today: string }) {
  const { layout, locale, m } = useLook();
  const { me } = useSession();
  const phone = layout === 'phone';
  const at = useMemo<RowAt>(() => ({ locale, m, today, say: dayWords(locale, today), all: allDayWords(locale, today) }), [locale, m, today]);
  const { all, say } = at;
  const visit = useVisit(of.matters, useDid());
  const [over, setOver] = useState<OverList | null>(null);
  const shut = useCallback(() => setOver(null), []);
  const name = m.todayAll.allProjects;
  useInFrame({ name });
  const projects = new Map(of.projects.map((p) => [p.id, { id: p.id, name: p.name, role: p.myRole }]));
  const mine = new Map(of.projects.map((p) => [p.id, visitOf(visit, p.id)]));
  const rows = handledLast(visit);
  const { open } = visit;
  const lost = of.lost.map((p) => p.name);
  const words = { locale, today };
  const says = lost.length
    ? headlines.all.partial(words, { n: open.length })
    : open.length
      ? headlines.all.needs(words, { n: open.length, on: new Set(open.map((one) => placeOf(one.key).projectId)).size })
      : beganThisWeek(of.projects, today)
        ? headlines.all.first(words, { n: of.projects.length })
        : headlines.all.clear(words);
  const yours = all.projectsOf(of.projects.length);
  const news = new Set(of.digests.filter((d) => d.since).map((d) => d.project.id));
  return (
    <TodaySources questions={visit.questions} today={today}>
      <Brief
        name={name}
        beside={say.day(today)}
        home
        ends="paper"
        // Its words are the large thing's, so the line has the stones alone.
        end={<Stones of={open.map((one) => one.state)} />}
        top={
          <>
            <LargeThing says={says} />
            {lost.length ? (
              <View style={{ marginTop: phone ? 12 : 16 }}>
                {all.lostOf(lost).map((line) => (
                  <Words key={line} tone="mute">
                    {line}
                  </Words>
                ))}
              </View>
            ) : null}
            {rows.length ? (
              <View role="list" aria-label={name} style={{ marginTop: 32 }}>
                {rows.map((matter, i) => {
                  const { projectId, key } = placeOf(matter.key);
                  const own = mine.get(projectId)!;
                  return <MatterRow key={matter.key} matter={own.shown.find((one) => one.key === key)!} project={projects.get(projectId)!} visit={own} at={at} me={me.user.name} first={i === 0} open={setOver} />;
                })}
              </View>
            ) : null}
          </>
        }
      >
        <Band ground="quiet">
          <View role="region" aria-label={yours}>
            <Heading>{yours}</Heading>
            <View style={{ marginTop: 16 }}>
              <Ends of={of.projects} today={today} label={yours} noteOf={(id) => (news.has(id) ? all.changes : null)} lostOf={(id) => (of.lost.some((p) => p.id === id) ? () => of.again(id) : null)} />
            </View>
          </View>
        </Band>
        <Rest of={of} today={today} at={at} matters={visit.shown} open={setOver} />
        <OverTheList over={over} visitOf={(id) => mine.get(id)!} onClose={shut} />
      </Brief>
    </TodaySources>
  );
}
