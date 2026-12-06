import { describe, expect, it } from 'vitest';
import { local } from './local';

describe('local settings without localStorage (iOS and Android)', () => {
  it('keeps a choice for as long as the app runs', () => {
    expect(typeof localStorage).toBe('undefined');
    local.set('org', 'org-2');
    local.set('project:org-2', 'project-b');
    expect(local.get('org')).toBe('org-2');
    expect(local.get('project:org-2')).toBe('project-b');
  });

  it('forgets a setting that is cleared', () => {
    local.set('justSignedIn', '1');
    local.set('justSignedIn', null);
    expect(local.get('justSignedIn')).toBeNull();
  });
});
