import { useRouter } from 'expo-router';
import { isolateName, settingsPageWords } from '@almodeer/i18n';
import { Filter, useInFrame, useLook, Workbench } from '../kit';
import { useSeesPlan } from '../plan/data';
import { NoPage } from '../shell/NoPage';
import { useSession } from '../state/session';
import { ProjectView } from './project/ProjectView';
import { Yours } from './Yours';

/** The two views of Settings, each at an address of its own. */
const VIEWS = { yours: '/settings', project: '/settings/project' } as const;
type View = keyof typeof VIEWS;

/** Settings: a person's own, and the open project's for those who read its plan. Nothing here has a Save: a value takes effect as it is left. */
export function Settings({ view }: { view: View }) {
  const { m } = useLook();
  const { project } = useSession();
  const reads = useSeesPlan() && project !== null;
  if (view === 'project' && !reads) return <NoPage name={m.settings.title} back={{ words: m.nav.spaces.today, href: '/today' }} />;
  return <Opened view={view} project={reads ? project.name : null} />;
}

function Opened({ view, project }: { view: View; project: string | null }) {
  const { locale, m } = useLook();
  const w = settingsPageWords(locale);
  const router = useRouter();
  useInFrame({ name: m.settings.title });
  return (
    <Workbench
      name={m.settings.title}
      views={
        project ? (
          <Filter<View>
            label={w.whose}
            kinds={[
              { id: 'yours', words: w.yours },
              { id: 'project', words: isolateName(locale, project) },
            ]}
            chosen={view}
            onChoose={(id) => router.replace(VIEWS[id])}
          />
        ) : undefined
      }
      flow
    >
      {view === 'yours' ? <Yours /> : <ProjectView />}
    </Workbench>
  );
}
