/**
 * The task that stands open over the page in this tab. Its address doesn't name it (`TaskSheet.tsx`), so where a session runs
 * out the way back asks here. In memory alone: it goes with the tab, and with the load that every sign-out makes.
 */
let over: string | null = null;

export const setOverPage = (taskId: string | null): void => void (over = taskId);

/** An address of this page, with that task named as a link names one. */
export const withOverPage = (address: string): string => (over === null ? address : `${address}${address.includes('?') ? '&' : '?'}task=${over}`);
