import { formatDate, headlines } from '@almodeer/i18n';
import { View } from 'react-native';
import { Brief, LargeThing, Nothing, useInFrame, useLook } from '../kit';
import { useCreateAccess } from '../newProject/data';
import { useShell } from '../shell/ShellContext';

/** Today for someone who is on no project yet: how the first one starts, for whoever may start it. */
export function NoProjects() {
  const { layout, locale, m } = useLook();
  const { openNewProject } = useShell();
  const creates = useCreateAccess().data?.canCreate === true;
  const now = new Date();
  useInFrame({ name: m.nav.spaces.today });
  return (
    <Brief
      name={m.nav.spaces.today}
      beside={formatDate(locale, now, 'full', 'local')}
      home
      end={layout === 'phone' ? <View /> : undefined}
      top={
        <>
          <LargeThing says={headlines.portfolio.none({ locale, today: now.toISOString().slice(0, 10) })} />
          <View style={{ marginTop: 16 }}>
            <Nothing words={creates ? m.projects.newProject.noProjectsBody : m.overview.noProjectsBody} start={creates ? { words: m.projects.newProject.title, onPress: openNewProject } : undefined} />
          </View>
        </>
      }
    />
  );
}
