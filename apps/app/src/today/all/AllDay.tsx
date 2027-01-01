import { useCallback, useMemo, useState } from 'react';
import { allDayWords, dayWords, headlines } from '@almodeer/i18n';
import { GroupHeading, PageHead, Tile, TilePage, useLook, useInFrame } from '../../kit';
import { useAsk } from '../../shell/useAsk';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { Ends } from '../Ends';
import { NoDay } from '../Parts';
import { spoken } from '../says';
import { TodaySources } from '../TodaySources';
import { useVisit } from '../visit';
import { beganThisWeek, placeOf, visitOf, type RowAt } from './across';
import { FirstTile, OthersTile, useWholeList, type MatterOf, type OverList } from './List';
import { OverTheList } from './MatterPanel';
import { Rest } from './Rest';
import { useAllDay } from './useAllDay';

/**
 * Today over all of the reader's projects (docs/one-today.md): everything that needs them, by day, whichever
 * project it stands on, the first of it in the dark tile; then where the projects are heading, and what is quieter. What is
 * done here is done on one project at a time, and each thing says which.
 */
export function AllDay() {
  const { m } = useLook();
  const of = useAllDay();
  if (of.loading || !of.today) return <NoDay name={m.todayAll.allProjects} read={{ isError: !of.loading, error: of.error, refetch: of.againAll }} />;
  return <TheDay of={of} today={of.today} />;
}

function TheDay({ of, today }: { of: ReturnType<typeof useAllDay>; today: string }) {
  const { layout, locale, m } = useLook();
  const { me } = useSession();
  const at = useMemo<RowAt>(() => ({ locale, m, today, say: dayWords(locale, today), all: allDayWords(locale, today) }), [locale, m, today]);
  const { all, say } = at;
  const visit = useVisit(of.matters, useDid());
  const [over, setOver] = useState<OverList | null>(null);
  const shut = useCallback(() => setOver(null), []);
  const list = useWholeList();
  useInFrame({ name: m.todayAll.allProjects });
  const ask = useAsk();
  const projects = new Map(of.projects.map((p) => [p.id, { id: p.id, name: p.name, role: p.myRole }]));
  const mine = new Map(of.projects.map((p) => [p.id, visitOf(visit, p.id)]));
  const [first, ...others] = visit.shown.map((matter): MatterOf => {
    const { projectId, key } = placeOf(matter.key);
    const own = mine.get(projectId)!;
    return { matter: own.shown.find((one) => one.key === key)!, project: projects.get(projectId)!, visit: own, at, me: me.user.name, open: setOver };
  });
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
  const date = say.day(today);
  const uncounted = all.lostOf(lost).join('\n');
  const phone = layout === 'phone';
  const beside = others.length > 0 && !list.whole;
  return (
    <TodaySources questions={visit.questions} today={today}>
      <TilePage
        // On a phone the first thing to do stands above the tab bar, so the page's line is one line there and its rest stands before the day.
        head={
          phone ? (
            <PageHead on={today} title={says.lines[0]!} line={lost.length ? all.notLoaded(lost) : [says.lines[1], say.weekday(today)].filter(Boolean).join(' · ')} onAsk={ask} />
          ) : (
            <PageHead on={today} title={spoken(says)} line={lost.length ? `${date}\n${uncounted}` : say.under(say.greet(new Date().getHours(), me.user.name), date)} onAsk={ask} />
          )
        }
      >
        {first ? <FirstTile of={first} size={beside ? 'lead' : 'full'} /> : null}
        <OthersTile of={others} size={beside ? 'beside' : 'full'} {...list} />
        {first ? <GroupHeading>{yours}</GroupHeading> : null}
        <Tile size="full" name={first ? say.tiles.goLive : yours} under={phone && lost.length ? uncounted : undefined}>
          <Ends of={of.projects} today={today} label={yours} noteOf={(id) => (news.has(id) ? all.changes : null)} lostOf={(id) => (of.lost.some((p) => p.id === id) ? () => of.again(id) : null)} />
        </Tile>
        <Rest of={of} today={today} at={at} matters={visit.shown} open={setOver} />
      </TilePage>
      <OverTheList over={over} visitOf={(id) => mine.get(id)!} onOpen={setOver} onClose={shut} />
    </TodaySources>
  );
}
