/** Which of the server's answers to a change are felt in the hand. The change's own page has nothing to do for it. */
import { loggerLink } from '@trpc/client';
import type { AppRouter, AppRouterOutputs } from '@almodeer/server/router';
import { vibrate, type Moment } from '../kit/vibrate';

type Path = { [Part in keyof AppRouterOutputs & string]: `${Part}.${keyof AppRouterOutputs[Part] & string}` }[keyof AppRouterOutputs & string];
type Said = Record<string, unknown> | undefined;
const always = () => true;
const accepted = (said: Said) => said?.outcome === 'accepted';
const signed = (said: Said) => said?.outcome === 'signed';

/** An approval, or somebody's acceptance. What was sent back or declined is recorded without a word to the hand. */
const RECORDS: Partial<Record<Path, (said: Said) => boolean>> = {
  'plans.approve': always,
  'reports.approve': always,
  'changes.approve': always,
  'outgoing.approve': always,
  'closurePack.approve': always,
  'notHeard.approveMessage': always,
  'acceptance.record': (said) => (said?.answer as Said)?.kind === 'accepted',
  'acceptance.countAsAccepted': always,
  'backlog.accept': accepted,
  'backlog.recordAcceptance': accepted,
  'sprintReview.answer': accepted,
  'sprintReview.recordAnswer': accepted,
  'changes.outcome': signed,
  'outgoing.outcome': signed,
  'closurePack.recordAnswer': (said) => said?.signed === true,
};

/** Changes that nobody pressed for. */
export const UNSEEN: ReadonlySet<string> = new Set<Path>([
  'today.prepare',
  'dates.prepare',
  'since.open',
  'commitments.prepareDrafts',
  'people.refresh',
  'privateReview.prepare',
  'conversation.keepPlace',
  'conversation.dropFile',
]);

/** `status` is the one a refusal came with, and null where the server did what was asked. Someone who isn't signed in was not refused, and a fault of ours is no refusal. */
export function momentOf(path: string, said: unknown, status: number | null): Moment | null {
  if (status === null) return RECORDS[path as Path]?.(said as Said) ? 'recorded' : null;
  return status >= 400 && status < 500 && status !== 401 && !UNSEEN.has(path) ? 'refused' : null;
}

/** Marks a change that goes once more by itself where somebody changed its record meanwhile. */
export const goesAgain = { context: { goesAgain: true } } as const;

/** Hears every answer to a change on its way back. A question, and an answer that never came, are passed over. */
export const felt = () =>
  loggerLink<AppRouter>({
    enabled: ({ direction }) => direction === 'down',
    logger: (op) => {
      if (op.direction !== 'down' || op.type !== 'mutation') return;
      const failed = op.result instanceof Error ? ((op.result.data as { httpStatus?: number } | undefined)?.httpStatus ?? 0) : null;
      if (failed === 409 && op.context.goesAgain) return;
      const moment = momentOf(op.path, op.input, failed);
      if (moment) vibrate(moment);
    },
  });
