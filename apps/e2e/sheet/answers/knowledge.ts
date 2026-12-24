/** What the demo's server said of Knowledge on 10 March 2027, to the patient portal's project manager: three lessons of the project that closed before it, and the Library's six items. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/p4-knowledge.json';
import type { Answers } from '../served';
import { project } from './reports';

export type Lessons = AppRouterOutputs['lessons']['organisation'];
export type Lesson = Lessons['lessons'][number];
export type Offers = AppRouterOutputs['lessons']['offers'];
export type Offer = Offers['offers'][number];
export type Library = AppRouterOutputs['knowledge']['library'];
export type Item = Library['items'][number];
export type Detail = AppRouterOutputs['knowledge']['item'];

export const { lessons, offers, library, keepers, linkable } = captured as unknown as {
  lessons: Lessons;
  offers: Offers;
  library: Library;
  keepers: AppRouterOutputs['knowledge']['keepers'];
  linkable: AppRouterOutputs['knowledge']['linkable'];
};

export const knowledge: Answers = { ...project, 'lessons.organisation': lessons, 'lessons.offers': offers, 'knowledge.library': library, 'knowledge.keepers': keepers, 'knowledge.linkable': linkable };
