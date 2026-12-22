import type { LayoutClass } from '@almodeer/tokens';
import type { Opened } from './contract';

/** What stands open: something over the page, and Deputy's panel, which a desktop has beside it. */
export interface Standing {
  over: Exclude<Opened, 'deputy'>;
  deputy: boolean;
}

/** What stands open once something is opened, or what is uppermost is closed (null). */
export function opening(now: Standing, what: Opened, layout: LayoutClass): Standing {
  if (what === 'deputy') return { over: null, deputy: true };
  if (what === null) return now.over ? { ...now, over: null } : { over: null, deputy: false };
  return { over: what, deputy: now.deputy && layout === 'desktop' };
}
