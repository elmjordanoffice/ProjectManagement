/** What the demo's server said of a closed project's kept files on 10 March 2027: a scan, a photo, a guide, a signed copy, and the scan as the sponsor reads it. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/p4-files.json';
import type { Answers } from '../served';
import { around } from './outgoing';

export type Check = AppRouterOutputs['archive']['check'];
export type File = AppRouterOutputs['archive']['file'];

const all = captured as unknown as {
  files: Record<'acceptance-certificate' | 'go-live-day' | 'user-guide' | 'cr-1-signed', File>;
  sponsor: File;
  project: AppRouterOutputs['projects']['get'];
  people: AppRouterOutputs['projects']['people'];
  items: AppRouterOutputs['archive']['items'];
  check: Check;
};
export const files = { scan: all.files['acceptance-certificate'], photo: all.files['go-live-day'], guide: all.files['user-guide'], signed: all.files['cr-1-signed'], sponsor: all.sponsor };
/** The project's checks before it is archived, as its managers read them. */
export const { check } = all;

export const project: Answers = { ...around, 'projects.get': all.project, 'projects.people': all.people, 'archive.items': all.items };
