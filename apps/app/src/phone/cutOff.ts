/** Whether to say that there is no connection. A browser knows it for certain, and it is said at once. */
export const useCutOff = (online: boolean): boolean => !online;
