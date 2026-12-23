import { describe, expect, it } from 'vitest';
import type { ReadinessItem } from '@almodeer/domain';
import { en } from '@almodeer/i18n';
import { clearLink, readyToMove } from './readinessNext';

const item = (extra: Partial<ReadinessItem>) => ({ key: 'k', status: 'missing', ...extra }) as unknown as ReadinessItem;

describe('where each readiness item is cleared', () => {
  it('opens the plan, the reading or the team, worded for the link', () => {
    expect(clearLink(en, item({ plan: 'charter' } as Partial<ReadinessItem>))).toEqual({ href: '/plan/plans/charter', label: 'Open the charter' });
    expect(clearLink(en, item({ reason: 'facts_waiting' } as Partial<ReadinessItem>))).toEqual({ href: '/plan/documents/review', label: 'Review the facts' });
    expect(clearLink(en, item({ reason: 'issues_open' } as Partial<ReadinessItem>))?.href).toBe('/plan/documents/review?tab=issues');
    expect(clearLink(en, item({ reason: 'sponsor_missing' } as Partial<ReadinessItem>))?.href).toBe('/plan/team');
  });

  it('has no link for an item that is ready, or that only the project manager’s mark clears', () => {
    expect(clearLink(en, item({ status: 'ready', plan: 'charter' } as Partial<ReadinessItem>))).toBeNull();
    expect(clearLink(en, item({ reason: 'needs_your_mark' } as Partial<ReadinessItem>))).toBeNull();
  });
});

describe('whether the stage is ready to move on', () => {
  const lists = (...statuses: string[]) => [{ stage: 'initiating', items: statuses.map((status) => item({ status } as Partial<ReadinessItem>)) }];

  it('names the next stage once every item is ready or does not apply', () => {
    expect(readyToMove(lists('ready', 'not_applicable'), 'initiating')).toBe('planning');
    expect(readyToMove(lists('ready', 'missing'), 'initiating')).toBeNull();
  });

  it('is null while the list is unknown or empty, and after the last stage', () => {
    expect(readyToMove(undefined, 'initiating')).toBeNull();
    expect(readyToMove(lists(), 'initiating')).toBeNull();
    expect(readyToMove([{ stage: 'closing', items: [item({ status: 'ready' } as Partial<ReadinessItem>)] }], 'closing')).toBeNull();
  });
});
