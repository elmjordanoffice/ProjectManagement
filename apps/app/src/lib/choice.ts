/** Where this device keeps what a person chose last: the organisation, and in each one the project and Today's scope. */
import { keptKey } from './kept';

export const theirOrg = (userId: string) => keptKey(userId, 'none', 'org');
export const lastProject = (userId: string, orgId: string) => keptKey(userId, orgId, 'project');
export const lastScope = (userId: string, orgId: string) => keptKey(userId, orgId, 'todayScope');
