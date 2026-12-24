/** Deputy's work on a plan (drafting, a second opinion, a kick-off draft) is under way. Kept free of React so pure modules can use it. */
export const isRunning = (status: string | null | undefined): boolean => status === 'queued' || status === 'running';
