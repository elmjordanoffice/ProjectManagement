import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import captured from '../answers/p1-today.json';
import { Refused, served, type Answers } from '../served';

/** What the demo project's server said to its manager on 10 March 2027. */
interface Said {
  'projects.list': AppRouterOutputs['projects']['list'];
  'matters.list': AppRouterOutputs['matters']['list'];
  'commitments.list': AppRouterOutputs['commitments']['list'];
  'plan.get': AppRouterOutputs['plan']['get'];
}
const said = captured as unknown as Said & Answers;
const page = (over: Answers = {}) => served({ at: '/today', answers: { ...said, ...over } }, Today);

export default {
  trouble: page(),
  loading: page({ 'matters.list': undefined }),
  failed: page({ 'matters.list': new Refused('INTERNAL_SERVER_ERROR') }),
};
