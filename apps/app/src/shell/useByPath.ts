/** What an address alone says of a page to the frame: the page above it on a phone, by its name, and the ground an old page stands on. */
import { usePathname } from 'expo-router';
import { runsProject } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';
import { useLook, type ByPath } from '../kit';
import { useSession } from '../state/session';
import { PAGES, SPACE_LOOK, useNav } from './nav';
import { NEW_PROJECT, phoneParent, type Parent } from './navOrder';

function nameOf(m: Messages, parent: Parent): string {
  switch (parent.kind) {
    case 'space':
      return SPACE_LOOK[parent.space].label(m);
    case 'page':
      return PAGES[parent.section].label(m);
    case 'organisation':
      return parent.page ? m.projects.organisation.pages[parent.page] : m.projects.organisation.title;
    case 'knowledge':
      return m.knowledge.title;
    case 'rowless':
      return m.rehearsal.title;
  }
}

export function useByPath(): ByPath {
  const { appearance, m } = useLook();
  const pathname = usePathname();
  const { projectRole } = useSession();
  const { spaces } = useNav();
  const parent = phoneParent(
    pathname,
    spaces.map((s) => ({ key: s.key, href: s.href, home: s.home, pages: s.pages.map((p) => p.key) })),
    runsProject(projectRole),
  );
  return { alone: pathname === NEW_PROJECT ? 'always' : undefined, back: parent ? { href: parent.href, words: nameOf(m, parent) } : null, quiet: appearance === 'light' };
}
