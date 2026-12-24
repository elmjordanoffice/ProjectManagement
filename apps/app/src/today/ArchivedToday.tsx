import { headlines } from '@almodeer/i18n';
import { View } from 'react-native';
import { useBenefitsDue } from '../benefits/data';
import { Act, Acts, Brief, LargeThing, Pile, useInFrame, useLook } from '../kit';
import { useSession } from '../state/session';
import { DayProvider, useDayPage } from './day';
import { useDay, type Day } from './dayData';
import { Panels } from './Panels';
import { AsidePart, NoDay, SmallFoot } from './was/Parts';
import { valueDue } from './sponsor/sponsor';

/**
 * Today on an archived project (docs/knowledge-and-archive.md section 3.1): it is read-only and nothing is prepared. Benefits
 * are measured after a project closes, so the values due from the reader are the one thing it may ask for.
 */
export function ArchivedToday({ projectId, on }: { projectId: string; on: string }) {
  const { m } = useLook();
  const { projects } = useSession();
  const read = useDay(projectId, { plan: false, matters: false });
  const due = useBenefitsDue(projectId);
  const project = projects.find((p) => p.id === projectId)!;
  if (!due.data) return <NoDay name={m.nav.spaces.today} read={due} />;
  const day: Day = { ...read, list: { project, role: project.myRole ?? 'observer', today: due.data.today, matters: due.data.lines.map(valueDue), later: [], comingUp: [], people: 0 } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay on={on} />
      <Panels />
    </DayProvider>
  );
}

function TheDay({ on }: { on: string }) {
  const { layout, locale, m } = useLook();
  const { go, me, say, today, visit } = useDayPage();
  useInFrame({ name: m.nav.spaces.today });
  const above = { marginTop: layout === 'phone' ? 28 : 36 };
  return (
    <Brief
      name={say.greet(new Date().getHours(), me)}
      beside={say.day(today)}
      home
      end={layout === 'phone' ? <View /> : undefined}
      top={
        <>
          <LargeThing says={headlines.project.archived({ locale, today }, { on })} />
          {visit.shown.length ? (
            <View style={above}>
              <Pile>
                {visit.shown.map((matter, i) => (
                  <AsidePart key={matter.key} matter={matter} lead={i === 0} />
                ))}
              </Pile>
            </View>
          ) : null}
          <View style={above}>
            <Acts>
              <Act {...go({ href: '/plan/documents' })}>{m.archive.archiving.readArchive}</Act>
            </Acts>
          </View>
          {/* The reader's own private reviews stay theirs to read and delete (docs/foresight.md section 9.5). */}
          <SmallFoot since={false} />
        </>
      }
    />
  );
}
