/** What the demo's two projects answered on 10 March 2027 about their files: the portal after its plans were drafted, and the lab app, which is closing. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/documents.json';
import type { Answers } from '../served';
import { said as contract } from './contract';

export interface Files {
  'projects.list': AppRouterOutputs['projects']['list'];
  'archive.items': AppRouterOutputs['archive']['items'];
  'archive.check': AppRouterOutputs['archive']['check'];
  'archive.exports': AppRouterOutputs['archive']['exports'];
  'archive.thumbnails': Record<string, string>;
  'shelf.covers': AppRouterOutputs['shelf']['covers'];
  'closurePack.list': AppRouterOutputs['closurePack']['list'];
  'contractPage.missing': AppRouterOutputs['contractPage']['missing'];
  'matters.questions': AppRouterOutputs['matters']['questions'];
  'projects.documents': AppRouterOutputs['projects']['documents'];
  'reading.state': AppRouterOutputs['reading']['state'];
  'search.find': AppRouterOutputs['search']['find'];
}
const all = captured as unknown as Record<'portal' | 'lab', Files> & { roles: Record<'yousef' | 'salma' | 'noura' | 'rami', Record<'portal' | 'lab', Partial<Files>>> };

const both = { 'archive.taskFileKind': { textState: 'text' } };
export const portal = { ...contract, ...all.portal, ...both } as unknown as Files & Answers;
const me = contract['me.get'] as { user: object };
/** The lab app alone, so it is the project that is open. */
export const lab = { 'me.get': { ...me, user: { ...me.user, name: 'Hana Aziz', email: 'hana@sarab.example' } }, 'status.finishes': contract['status.finishes'], ...all.lab, 'projects.list': all.lab['projects.list'].filter((p) => p.phase === 'closing'), 'search.find': { hits: [] }, ...both } as unknown as Files & Answers;
export const { roles } = all;
