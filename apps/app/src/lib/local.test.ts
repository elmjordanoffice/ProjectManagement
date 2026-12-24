import { describe, expect, it } from 'vitest';
import { keptKey } from './kept';
import { local } from './local';

describe('what is kept by a name without localStorage (iOS and Android)', () => {
  it('stays for as long as the app runs', () => {
    expect(typeof localStorage).toBe('undefined');
    local.set(keptKey('layla', 'none', 'org'), 'org-2');
    local.set(keptKey('layla', 'org-2', 'project'), 'project-b');
    expect(local.get(keptKey('layla', 'none', 'org'))).toBe('org-2');
    expect(local.get(keptKey('layla', 'org-2', 'project'))).toBe('project-b');
  });

  it('is gone once it is cleared', () => {
    local.set('justSignedIn', '1');
    local.set('justSignedIn', null);
    expect(local.get('justSignedIn')).toBeNull();
  });

  it('is gone for everybody but one, or for everybody, and what says nothing of anybody stays', () => {
    const [hers, his] = [keptKey('layla', 'qpp', 'letter.questions'), keptKey('omar', 'qpp', 'letter.questions')];
    local.set('locale', 'ar');
    local.set(hers, 'Dear Dana');
    local.set(his, 'Dear Salma');
    local.forgetAll((key) => key.startsWith('kept.layla.'));
    expect([local.get('locale'), local.get(hers), local.get(his)]).toEqual(['ar', 'Dear Dana', null]);
    local.forgetAll();
    expect([local.get('locale'), local.get(hers)]).toEqual(['ar', null]);
  });
});
