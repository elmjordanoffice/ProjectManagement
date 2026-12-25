import { afterEach, expect, it, vi } from 'vitest';

/** One browser: what the device keeps is there for every tab, and what a tab holds is its own. */
const store = () => {
  const held = new Map<string, string>();
  return { getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value) };
};
const device = store();
async function tab(own = store()) {
  vi.resetModules();
  vi.stubGlobal('localStorage', device);
  vi.stubGlobal('sessionStorage', own);
  return import('./choice');
}

afterEach(() => vi.unstubAllGlobals());

it('opens what somebody just joined, in a tab that stood in their own organisation, and in those opened later', async () => {
  const own = store();
  const { here } = await tab(own);
  here.setOrg('noor', 'personal');
  here.setChoices('noor', { personal: { project: null, scope: 'all' } });
  // The invitation's link is opened in the same tab, which loads the app anew.
  const { openJoined } = await tab(own);
  openJoined('noor', 'sarab', 'qpp');
  const after = await tab(own);
  expect(after.here.org('noor')).toBe('sarab');
  expect(after.here.choices('noor')).toEqual({ personal: { project: null, scope: 'all' }, sarab: { project: 'qpp', scope: 'all' } });
  const another = await tab();
  expect(another.here.org('noor')).toBeNull();
  expect(another.lastChosen('noor', 'sarab')).toEqual({ project: 'qpp', scope: 'all' });
});

it('opens the second project of an organisation the tab is in already, and not the one that stood open', async () => {
  const { here, openJoined } = await tab();
  here.setOrg('omar', 'sarab');
  here.setChoices('omar', { sarab: { project: 'qpp', scope: 'project' } });
  openJoined('omar', 'sarab', 'dlv');
  expect(here.choices('omar').sarab).toEqual({ project: 'dlv', scope: 'project' });
  // Asked to the organisation alone, they stay on the project that is open.
  openJoined('omar', 'sarab', null);
  expect(here.choices('omar').sarab).toEqual({ project: 'dlv', scope: 'project' });
});
