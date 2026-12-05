import type { Messages } from '@almodeer/i18n';
import type { IconComponent } from '../ui/Icon';
import { FilesIcon, HandshakeIcon, HouseIcon, PathIcon, UsersThreeIcon } from '../ui/icons';

export type Section = 'today' | 'path' | 'promises' | 'people' | 'sources';

export interface NavItem {
  key: Section;
  href: '/' | '/path' | '/promises' | '/people' | '/sources';
  icon: IconComponent;
  label: (m: Messages) => string;
}

export const NAV: NavItem[] = [
  { key: 'today', href: '/', icon: HouseIcon, label: (m) => m.nav.today },
  { key: 'path', href: '/path', icon: PathIcon, label: (m) => m.nav.path },
  { key: 'promises', href: '/promises', icon: HandshakeIcon, label: (m) => m.nav.promises },
  { key: 'people', href: '/people', icon: UsersThreeIcon, label: (m) => m.nav.people },
  { key: 'sources', href: '/sources', icon: FilesIcon, label: (m) => m.nav.sources },
];

export function sectionFor(pathname: string): Section {
  if (pathname.startsWith('/path')) return 'path';
  if (pathname.startsWith('/promises')) return 'promises';
  if (pathname.startsWith('/people')) return 'people';
  if (pathname.startsWith('/sources')) return 'sources';
  return 'today';
}
