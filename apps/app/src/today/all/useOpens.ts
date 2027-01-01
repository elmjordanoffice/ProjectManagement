import { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import type { Press } from '../../kit';
import { useTaskSheet } from '../../plan/TaskSheet';
import { PAGE_HREF } from '../../shell/navOrder';
import { useSession } from '../../state/session';
import type { TaskPart } from '../../task/useTask';

export interface OpensOf {
  href: (to: string) => Press;
  /** The project's own Today, with one of its panels open where the address asks for it. */
  today: (query?: string) => Press;
  task: (taskId: string, part?: TaskPart) => Press;
}

/** What a line of one project opens from here. Its project becomes the one the pages behind it are of. */
export function useOpens(): (projectId: string) => OpensOf {
  const router = useRouter();
  const sheet = useTaskSheet();
  const { setProject } = useSession();
  return useCallback(
    (projectId) => {
      const href = (to: string): Press => ({
        onPress: () => {
          setProject(projectId, { stay: true });
          router.push(to as Href);
        },
      });
      return { href, today: (query = '') => href(`${PAGE_HREF.today}${query}`), task: (taskId, part) => ({ onPress: () => sheet.open(taskId, projectId, part) }) };
    },
    [router, setProject, sheet],
  );
}
