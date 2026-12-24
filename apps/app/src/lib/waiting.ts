/** What of a query the page that waits for it needs. */
interface Wait {
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** What a page waits for: nothing of it is drawn until all of it is there, and what failed is asked for again. */
export const waiting = (waits: readonly Wait[], there: boolean) => ({
  failed: there ? null : (waits.find((one) => one.isError)?.error ?? null),
  retry: () => waits.filter((one) => one.isError).forEach((one) => void one.refetch()),
});

/** Whether part of it has yet to be answered for the first time. What failed and is asked again waits in its own place, so the page isn't taken away for it. */
export const unanswered = (asked: readonly { isLoading: boolean; isFetched: boolean }[]) => asked.some((one) => one.isLoading && !one.isFetched);
