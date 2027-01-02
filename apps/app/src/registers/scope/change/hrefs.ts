import type { ChangePart } from '@almodeer/domain';
import { PAGE_HREF } from '../../../shell/navOrder';

export const changeHref = (id: string) => `/plan/scope/changes/${id}`;

/** Where a part of a signed change is done, with the form for it open. */
export const carryHref = (part: ChangePart, id: string): string => `${{ dates: '/settings/project', fee: PAGE_HREF.contract, work: PAGE_HREF.schedule }[part]}?change=${id}`;
