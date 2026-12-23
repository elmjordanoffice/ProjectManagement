/** Which pictures are taken: every page as it opens and every state that is its own drawing, with each size, language and look at least once on every page. */
export const all = (add) => {
  const on = (size, page, list) => { for (const [state, lang = 'en', look = 'light', more] of list) add(page, state, size, lang, look, more); }; const first = { first: true };
  on('desktop', 'schedule', [[null], ['now'], ['table'], ['chosen'], ['path', 'en', 'dark'], ['moved'], ['empty'], [null, 'ar'], ['now', 'ar'], ['table', 'ar', 'dark']]);
  on('tablet', 'schedule', [[null], ['now', 'ar'], ['table']]);
  on('phone', 'schedule', [[null, 'en', 'light', first], ['whole'], ['now', 'en', 'light', first], ['now', 'ar', 'dark', first], ['phase'], ['nowphase', 'ar', 'dark'], ['shift', 'en', 'light', first], ['shift', 'ar', 'dark', first], ['empty', 'en', 'light', first]]);
  on('desktop', 'tasks', [[null], ['list'], ['load', 'en', 'dark'], ['load', 'ar'], ['mine'], ['told'], ['list', 'ar'], ['olddone']]);
  on('tablet', 'tasks', [[null], ['load'], ['list', 'ar', 'dark']]);
  on('phone', 'tasks', [[null, 'en', 'dark', first], ['todo', 'ar'], ['list'], ['mine'], ['load'], ['load', 'ar', 'dark']]);
  on('desktop', 'sprint', [[null], ['left'], ['standup'], ['told'], [null, 'ar', 'dark'], ['standup', 'ar']]); on('tablet', 'sprint', [[null], ['left']]); on('phone', 'sprint', [[null, 'ar'], ['done'], ['left'], ['told']]);
  on('desktop', 'planning', [[null], ['chosen', 'ar'], ['over', 'en', 'dark']]); on('tablet', 'planning', [['chosen']]); on('phone', 'planning', [[null], ['inside', 'ar', 'dark', first]]);
  on('desktop', 'commitments', [[null], ['tariq', 'ar', 'dark'], ['yousef'], ['holding'], ['say'], ['list'], ['party', 'ar'], ['clear']]);
  on('tablet', 'commitments', [[null], ['holding'], ['party']]);
  on('phone', 'commitments', [[null], ['tariq', 'ar', 'dark'], ['holding'], ['list'], ['party', 'ar'], ['say', 'en', 'light', first]]);
  on('desktop', 'register', [[null], ['owed', 'ar'], ['record'], ['none'], ['log'], ['log', 'ar', 'dark'], ['many'], ['many', 'ar', 'light', { at: [0, 1500] }], ['chosen', 'en', 'dark']]);
  on('tablet', 'register', [[null], ['log']]); on('phone', 'register', [[null, 'en', 'light', { tall: 1800 }], ['owed', 'ar'], ['log', 'en', 'dark'], ['record', 'en', 'light', first]]);
  on('desktop', 'whatif', [[null], ['later', 'en', 'dark'], ['pace'], ['compare'], [null, 'ar'], ['compare', 'ar', 'dark']]);
  on('tablet', 'whatif', [[null], ['compare'], [null, 'ar', 'dark']]);
  on('phone', 'whatif', [[null, 'en', 'light', first], ['whole'], ['later', 'ar', 'dark', first], ['pace', 'ar'], ['compare'], ['try', 'en', 'light', first]]);
};
